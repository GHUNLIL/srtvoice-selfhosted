import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import test from 'node:test';
import { cachedBytes, copyImport, downloadArchive } from './download.mjs';
import { createEngineManager } from './engines.mjs';

const data = Buffer.from('first chunk, second chunk');
const spec = {downloadBytes:data.length, sha256:createHash('sha256').update(data).digest('hex')};

async function fixture(t, handler) {
  const dir = await mkdtemp(join(tmpdir(), 'srtvoice-transfer-'));
  t.after(() => rm(dir, {recursive:true, force:true}));
  const server = createServer(handler);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  });
  const file = join(dir, 'engine.part');
  const address = 'http://127.0.0.1:' + server.address().port + '/archive';
  const download = (update = () => {}, signal = new AbortController().signal, idleMs = 5000) =>
    downloadArchive({...spec, url:address}, file, signal, update, {idleMs, retryMs:1});
  return {dir, file, download};
}

test('an interrupted transfer times out, then resumes the exact byte range', async t => {
  const requests = [];
  const {download, file} = await fixture(t, (req, res) => {
    requests.push([req.url, req.headers.range]);
    if (requests.length === 1) {
      res.writeHead(200, {'Content-Length':data.length});
      res.write(data.subarray(0, 7)); // Leave the connection open to exercise the idle timeout.
    } else {
      res.writeHead(206, {'Content-Range':'bytes 7-' + (data.length - 1) + '/' + data.length});
      res.end(data.subarray(7));
    }
  });
  const phases = [];
  await download((bytes, message, phase) => phases.push(phase), undefined, 300);
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[0], ['/archive', undefined]);
  assert.match(requests[1][0], /srtvoice_retry=/);
  assert.equal(requests[1][1], 'bytes=7-');
  assert.deepEqual(await readFile(file), data);
  assert.ok(phases.includes('verifying'));
});

test('a paused download survives restart and handles servers ignoring Range', async t => {
  const ranges = [];
  const {download, file} = await fixture(t, (req, res) => {
    ranges.push(req.headers.range);
    res.writeHead(200, {'Content-Length':data.length});
    if (ranges.length === 1) res.write(data.subarray(0, 5));
    else res.end(data);
  });
  const c = new AbortController();
  await assert.rejects(download(bytes => { if (bytes === 5) c.abort(); }, c.signal), {name:'AbortError'});
  assert.equal(await cachedBytes(file), 5);
  await download();
  assert.deepEqual(await readFile(file), data);
  assert.deepEqual(ranges, [undefined, 'bytes=5-']);
  await download(); // A complete, verified cache never contacts the network again.
  assert.equal(ranges.length, 2);
});

test('a corrupt complete cache is rejected and the next download starts clean', async t => {
  let requests = 0;
  const {download, file} = await fixture(t, (req, res) => { requests++; res.end(data); });
  await writeFile(file, Buffer.alloc(data.length));
  await assert.rejects(download(), /SHA-256/);
  assert.equal(requests, 0);
  assert.equal(await cachedBytes(file), 0);
  await download();
  assert.equal(requests, 1);
  assert.deepEqual(await readFile(file), data);
});

test('offline import checks streamed bytes, size and SHA-256 while copying', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'srtvoice-import-'));
  t.after(() => rm(dir, {recursive:true, force:true}));
  const copy = (name, chunks, report = () => {}) => copyImport(spec, join(dir, name),
    Readable.from(chunks), new AbortController().signal, report);
  const stages = [];
  await copy('valid', [data.subarray(0, 4), data.subarray(4)], (bytes, phase) => stages.push([bytes, phase]));
  assert.deepEqual(await readFile(join(dir, 'valid')), data);
  assert.deepEqual(stages.at(-1), [data.length, 'verifying']);
  await assert.rejects(copy('short', [data.subarray(0, 4)]), /中断/);
  await assert.rejects(copy('excess', [data, data]), /大小/);
  await assert.rejects(copy('corrupt', [Buffer.alloc(data.length)]), {status:422});

  const manager = await createEngineManager({dataDir:dir});
  try {
    await assert.rejects(manager.importPackage('nemo', Readable.from([data]), data.length, new AbortController().signal), {status:422});
  } finally { await manager.close(); }
});
