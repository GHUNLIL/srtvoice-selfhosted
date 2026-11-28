import assert from 'node:assert/strict';
import test from 'node:test';
import { createAivisQueue } from '../deploy/vps/aivis-memory.mjs';
import { characterSpeech } from '../worker/character.mjs';
import { cloudCatalog } from '../deploy/vps/cloud-catalog.mjs';

const endpoint = 'http://aivis:10101';

test('three 12-cue files rotate after eight cues and only switch five times', async t => {
  const checked = [], unloaded = [], synthesized = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    unloaded.push(new URL(url).pathname.split('/')[2]);
    return new Response(null, {status:204});
  });
  const queue = createAivisQueue(endpoint, {ensure: async model => { checked.push(model); }});
  async function file(model) {
    const session = queue.createSession();
    try {
      for (let i = 0; i < 12; i++) {
        await session.withModel(model, undefined, () => synthesized.push(model));
        await new Promise(resolve => setImmediate(resolve));
      }
    } finally { session.close(); }
  }
  await Promise.all(['a','b','c'].map(file));
  assert.deepEqual(checked, ['a','b','c','a','b','c']);
  assert.deepEqual(unloaded, ['a','b','c','a','b']);
  assert.equal(synthesized.join(''), 'aaaaaaaa'+'bbbbbbbb'+'cccccccc'+'aaaa'+'bbbb'+'cccc');
});

test('an idle file yields to a preview and cancellation removes waiting requests', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, {status:204}));
  const queue = createAivisQueue(endpoint);
  const session = queue.createSession();
  try {
    await session.withModel('a', undefined, () => 'first');
    const cancelled = new AbortController();
    const waiting = queue('c', cancelled.signal, () => assert.fail('cancelled preview ran'));
    cancelled.abort();
    await assert.rejects(waiting, {name:'AbortError'});
    assert.equal(await queue('b', undefined, () => 'preview'), 'preview');
  } finally { session.close(); }
});

test('cancelled engine inference completes before the next model unloads it', async t => {
  const voices = cloudCatalog.slice(0, 2);
  const speakers = voices.map(([,version,uuid,name,styles]) => ({
    version, speaker_uuid:uuid, name, styles:styles.map(([id,,name]) => ({id,name})),
  }));
  const queue = createAivisQueue(endpoint);
  const env = {AIVIS_URL:endpoint, aivisCache:{speakers}, withAivisModel:queue};
  const started = Promise.withResolvers(), finish = Promise.withResolvers();
  const phases = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const path = new URL(url).pathname;
    if (path === '/audio_query') return Response.json({speedScale:1});
    if (path.endsWith('/unload')) {
      phases.push('unload');
      return new Response(null, {status:204});
    }
    assert.equal(path, '/synthesis');
    phases.push('synthesis');
    if (phases.length === 1) {
      started.resolve();
      await Promise.race([finish.promise, new Promise((_, reject) =>
        options.signal.addEventListener('abort', () => reject(options.signal.reason), {once:true}))]);
    }
    return new Response(new Uint8Array(32), {headers:{'Content-Type':'audio/wav'}});
  });
  const file = queue.createSession();
  const first = new AbortController();
  const cue = i => ({engine:'aivis', style:voices[i][4][0][0], text:'こんにちは。'});
  const running = characterSpeech({...env, withAivisModel:file.withModel}, cue(0), first.signal);
  const rejection = assert.rejects(running, {name:'AbortError'});
  await started.promise;
  first.abort();
  file.close();
  const preview = characterSpeech(env, cue(1), new AbortController().signal);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(phases, ['synthesis']);
  finish.resolve();
  await rejection;
  await (await preview).arrayBuffer();
  assert.deepEqual(phases, ['synthesis','unload','synthesis']);
});
