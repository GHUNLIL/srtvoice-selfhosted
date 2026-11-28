import { open } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { crc32 } from 'node:zlib';
import { join } from 'node:path';

export function wavName(filename) {
  const base = filename
    .replace(/\.srt$/i, '')
    .replace(/[\\/:*?"<>|\x00-\x1f\x7f]/g, '_')
    .replace(/^[. ]+|[. ]+$/g, '');
  return (base || 'audio') + '.wav';
}
const disposition = (name, attachment = true) =>
  (attachment ? 'attachment' : 'inline') +
  "; filename*=UTF-8''" +
  encodeURIComponent(name).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16));

export async function wavDownload(path, name, request) {
  const file = await open(path, 'r');
  try {
    const { size } = await file.stat();
    const url = new URL(request.url);
    const headers = {
      'Content-Type': 'audio/wav',
      'Content-Disposition': disposition(name, !url.searchParams.has('play')),
      'Cache-Control': 'private, no-store',
      'Accept-Ranges': 'bytes',
    };
    let start = 0,
      end = size - 1;
    const range = request.headers.get('Range');
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (match && (match[1] || match[2])) {
        start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
        end = match[1] && match[2] ? Math.min(end, Number(match[2])) : end;
      }
      if (!match || (!match[1] && !match[2]) || !Number.isSafeInteger(start) || start > end) {
        await file.close();
        return new Response(null, {
          status: 416,
          headers: { ...headers, 'Content-Range': 'bytes */' + size },
        });
      }
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size;
    }
    headers['Content-Length'] = String(1 + end - start);
    if (request.method === 'HEAD') {
      await file.close();
      return new Response(null, { status: range ? 206 : 200, headers });
    }
    return new Response(Readable.toWeb(file.createReadStream({ start, end })), {
      status: range ? 206 : 200,
      headers,
    });
  } catch (e) {
    await file.close();
    throw e;
  }
}

// ZIP64 with stored PCM files and data descriptors. Audio bytes pass through once.
async function* zip(entries) {
  let offset = 0n;
  const directory = [];
  const used = new Set();
  for (const { file, size, name } of entries) {
    let path = name,
      index = 1;
    while (used.has(path.toLowerCase())) path = name.slice(0, -4) + ' (' + ++index + ').wav';
    used.add(path.toLowerCase());
    const label = Buffer.from(path),
      extra = Buffer.alloc(20);
    extra.writeUInt16LE(1);
    extra.writeUInt16LE(16, 2);
    extra.writeBigUInt64LE(BigInt(size), 4);
    extra.writeBigUInt64LE(BigInt(size), 12);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50);
    header.writeUInt16LE(45, 4);
    header.writeUInt16LE(0x808, 6);
    header.writeUInt16LE(33, 12);
    header.writeUInt32LE(0xffffffff, 18);
    header.writeUInt32LE(0xffffffff, 22);
    header.writeUInt16LE(label.length, 26);
    header.writeUInt16LE(extra.length, 28);
    const start = offset;
    const local = Buffer.concat([header, label, extra]);
    yield local;
    offset += BigInt(local.length);
    let crc = 0;
    for await (const bytes of file.createReadStream({ autoClose: false })) {
      crc = crc32(bytes, crc);
      yield bytes;
      offset += BigInt(bytes.length);
    }
    const desc = Buffer.alloc(24);
    desc.writeUInt32LE(0x08074b50);
    desc.writeUInt32LE(crc, 4);
    desc.writeBigUInt64LE(BigInt(size), 8);
    desc.writeBigUInt64LE(BigInt(size), 16);
    yield desc;
    offset += 24n;
    const record = Buffer.alloc(46);
    record.writeUInt32LE(0x02014b50);
    record.writeUInt16LE(45, 4);
    header.copy(record, 6, 4, 26);
    record.writeUInt32LE(crc, 16);
    record.writeUInt16LE(label.length, 28);
    record.writeUInt16LE(28, 30);
    record.writeUInt32LE(0xffffffff, 42);
    const ex = Buffer.alloc(28);
    extra.copy(ex);
    ex.writeUInt16LE(24, 2);
    ex.writeBigUInt64LE(start, 20);
    directory.push(Buffer.concat([record, label, ex]));
  }
  const centralStart = offset;
  for (const item of directory) {
    yield item;
    offset += BigInt(item.length);
  }
  const end = Buffer.alloc(56);
  end.writeUInt32LE(0x06064b50);
  end.writeBigUInt64LE(44n, 4);
  end.writeUInt16LE(45, 12);
  end.writeUInt16LE(45, 14);
  end.writeBigUInt64LE(BigInt(entries.length), 24);
  end.writeBigUInt64LE(BigInt(entries.length), 32);
  end.writeBigUInt64LE(offset - centralStart, 40);
  end.writeBigUInt64LE(centralStart, 48);
  const locator = Buffer.alloc(20);
  locator.writeUInt32LE(0x07064b50);
  locator.writeBigUInt64LE(offset, 8);
  locator.writeUInt32LE(1, 16);
  const classic = Buffer.alloc(22);
  classic.writeUInt32LE(0x06054b50);
  classic.fill(0xff, 8, 20);
  yield Buffer.concat([end, locator, classic]);
}
export async function archiveDownload(directory, rows) {
  const entries = [];
  const close = () => Promise.allSettled(entries.map((e) => e.file.close()));
  try {
    for (const r of rows) {
      const file = await open(join(directory, r.id + '.wav'), 'r');
      const item = { file, name: wavName(r.filename) };
      entries.push(item);
      item.size = (await file.stat()).size;
    }
  } catch (e) {
    await close();
    throw e;
  }
  const stream = Readable.from(zip(entries), { objectMode: false });
  stream.once('close', close);
  return new Response(Readable.toWeb(stream), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': 'attachment; filename="srtvoice.zip"',
      'Cache-Control': 'private, no-store',
    },
  });
}
