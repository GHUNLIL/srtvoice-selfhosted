import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import test from 'node:test';
import { createJobs } from '../deploy/vps/jobs.mjs';
import { openDatabase } from '../deploy/vps/sqlite.mjs';
import { renderJob } from '../deploy/vps/render-job.mjs';

const source = '1\n00:00:00,500 --> 00:00:01,000\nこんにちは。\n';
const settings = { engine: 'voicevox', style: 3, rate: 0, pitch: 0, volume: 0 };
const submission = () => ({
  clientId: randomUUID(),
  filename: 'ナレーション.srt',
  srt: source,
  settings,
});
const upload = (queue, uid, body) =>
  call(queue, uid, '', body)
    .then((response) => response.json())
    .then((result) => result.job);
function call(queue, uid, path, data) {
  const req = new Request(
    'http://localhost/api/jobs' + path,
    data === undefined ? {} : { method: 'POST', body: JSON.stringify(data) },
  );
  return queue.handle(req, { id: uid });
}
async function until(check) {
  for (let count = 0; count < 300; count++) {
    if (await check()) return;
    await pause(10);
  }
  throw Error('Timed out waiting for job state');
}
function exampleWave() {
  const header = Buffer.alloc(44),
    samples = 2205;
  header.write('RIFF');
  header.writeUInt32LE(36 + samples * 2, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(22050, 24);
  header.writeUInt32LE(44100, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(samples * 2, 40);
  const pcm = Buffer.alloc(samples * 2);
  for (let i = 0; i < samples; i++) pcm.writeInt16LE(Math.round(5555 * Math.sin(i / 16)), i * 2);
  return Buffer.concat([header, pcm]);
}

test('global slots, FIFO, retry identity, interruption, ownership and ZIP contents', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'voice-jobs-'));
  const db = openDatabase(join(root, 'db.sqlite'));
  let queue;
  t.after(async () => {
    await queue?.stop();
    db.close();
    await rm(root, { recursive: true, force: true });
  });
  const started = [],
    gates = new Map();
  let simultaneous = 0,
    peak = 0;
  const render = async (row, path, signal) => {
    started.push(row.id);
    peak = Math.max(++simultaneous, peak);
    try {
      await new Promise((resolve, reject) => {
        gates.set(row.id, resolve);
        if (signal.aborted) reject(Error('stopped'));
        else signal.addEventListener('abort', () => reject(Error('stopped')), { once: true });
      });
      await writeFile(path, exampleWave());
    } finally {
      simultaneous--;
    }
  };
  const start = () => createJobs({ db, env: {}, directory: join(root, 'files'), render });
  queue = await start();
  await assert.rejects(start(), /队列/);
  const requests = Array.from({ length: 7 }, submission);
  const files = [];
  for (const [i, body] of requests.entries()) files.push(await upload(queue, (i % 2) + 1, body));
  const states = () =>
    db
      .prepare('SELECT status FROM dubbing_jobs ORDER BY rowid')
      .all()
      .results.map((row) => row.status);
  await until(() => gates.size === 3);
  assert.deepEqual(states(), ['running', 'running', 'running', 'queued', 'queued', 'queued', 'queued']);
  assert.equal((await upload(queue, 1, requests[0])).id, files[0].id);
  await assert.rejects(call(queue, 2, '/' + files[0].id + '/cancel', {}), { status: 404 });
  await call(queue, 1, '/' + files[6].id + '/cancel', {});
  gates.get(files[1].id)();
  await until(() => started.length === 4);
  assert.equal(started[3], files[3].id);
  assert.equal(peak, 3);
  await queue.stop();
  queue = null;
  assert.deepEqual(states(), ['queued', 'done', 'queued', 'queued', 'queued', 'queued', 'cancelled']);
  await rm(join(root, 'files', files[0].id + '.part'), { force: true });
  started.length = 0;
  gates.clear();
  queue = await start();
  await until(() => started.length === 3);
  assert.deepEqual(new Set(started), new Set([files[0].id, files[2].id, files[3].id]));
  await until(() => {
    for (const release of gates.values()) release();
    return states().filter((state) => state === 'done').length === 6;
  });
  assert.equal(peak, 3);
  const list = await (await call(queue, 1, '')).json();
  assert.equal(list.jobs.length, 4);
  assert.equal(list.jobs.find((job) => job.id === files[0].id).voiceTerms.credit, 'VOICEVOX:ずんだもん');
  assert.ok(db.prepare("SELECT count(*) AS n FROM dubbing_jobs WHERE srt<>''").first().n === 0);
  await assert.rejects(call(queue, 2, '/' + files[0].id + '/download'), { status: 404 });
  await assert.rejects(call(queue, 2, '/archive?ids=' + files[0].id), { status: 404 });
  const download = await call(queue, 1, '/' + files[0].id + '/download');
  assert.deepEqual(Buffer.from(await download.arrayBuffer()), exampleWave());
  const rangeReq = new Request('http://localhost/api/jobs/' + files[0].id + '/download?play=1', {
    headers: { Range: 'bytes=0-3' },
  });
  const partial = await queue.handle(rangeReq, { id: 1 });
  assert.equal(partial.status, 206);
  assert.equal(await partial.text(), 'RIFF');
  const archive = await call(queue, 1, '/archive');
  const compressed = join(root, 'archive.zip');
  await writeFile(compressed, Buffer.from(await archive.arrayBuffer()));
  const checked = JSON.parse(
    execFileSync(
      'python3',
      [
        '-c',
        [
          'import sys,zipfile,hashlib,json',
          'z=zipfile.ZipFile(sys.argv[1])',
          'assert z.testzip() is None',
          'assert all(z.read(f).startswith(b"RIFF") for f in z.namelist())',
          'print(json.dumps(z.namelist()))',
        ].join('\n'),
        compressed,
      ],
      { encoding: 'utf8' },
    ),
  );
  assert.deepEqual(checked, ['ナレーション.wav', 'ナレーション (2).wav', 'ナレーション (3).wav']);
  await call(queue, 1, '/clear', {});
  assert.equal((await (await call(queue, 2, '')).json()).jobs.length, 3);
});

test('renderer writes exact timeline, leading silence, overlapping cues and stretched speech', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'voice-wave-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const target = join(dir, 'out.wav'),
    progress = [];
  const overlapping = source + '\n2\n00:00:00,750 --> 00:00:01,500\nさようなら。';
  await renderJob({
    srt: overlapping,
    settings: { ...settings, stretch: true },
    target,
    speak: async () => exampleWave(),
    onProgress: (p) => progress.push(p),
  });
  const wav = await readFile(target);
  assert.equal(wav.length, 44 + 22050 * 1.5 * 2);
  assert.equal(wav.readUInt32LE(40), wav.length - 44);
  assert.ok(wav.subarray(44, 44 + 22050).every((b) => b === 0));
  assert.ok(wav.subarray(44 + 22050).some((b) => b !== 0));
  assert.deepEqual(progress, [49, 99]);
});

test('renderer copies matching mono PCM exactly, including an unaligned buffer view', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'voice-pcm-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const wave = exampleWave();
  const shared = Buffer.alloc(wave.length + 1);
  wave.copy(shared, 1);
  const variants = [wave.buffer.slice(wave.byteOffset, wave.byteOffset + wave.length), shared.subarray(1)];
  for (const [i, input] of variants.entries()) {
    const target = join(dir, i + '.wav');
    await renderJob({
      srt: '1\n00:00:00,000 --> 00:00:00,100\nテスト。',
      settings,
      target,
      speak: async () => input,
      onProgress() {},
    });
    assert.deepEqual(await readFile(target), wave);
  }
});
