import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';

import { createVoiceStudio, validateVoiceStudioSettings } from './voicestudio.mjs';

const selection = {model:'voxcpm2', profile:'a1a1a1a1', language:'ja'};
const profile = {id:selection.profile, name:'新しい声', language:'Japanese', audio_url:'/profiles/a1a1a1a1/audio?v=1'};

async function fixture(t, handler) {
  const server = createServer(handler);
  t.after(() => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)); });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return createVoiceStudio({port:server.address().port});
}

function json(res, value) {
  res.writeHead(200, {'Content-Type':'application/json'});
  res.end(JSON.stringify(value));
}

test('only installed explicit clone engines and playable saved profile IDs are shown', async t => {
  const adapter = await fixture(t, (req,res) => {
    assert.equal(req.headers.authorization, undefined);
    if (req.url === '/v1/models') return json(res, {data:[
      {id:'tts-1', voicestudio:{kind:'tts', alias_for_active_engine:true}},
      {id:'voxcpm2', voicestudio:{kind:'tts', alias_for_active_engine:false}},
      {id:'confucius4-tts', voicestudio:{kind:'stt', alias_for_active_engine:false}},
    ]});
    json(res, [profile, {...profile, id:'other', audio_url:null}, {...profile, id:'Alloy'}]);
  });
  const {models, profiles} = await adapter.catalog();
  assert.deepEqual(models.map(m => m.id), ['voxcpm2']);
  assert.ok(models[0].languages.includes('ja'));
  assert.deepEqual(profiles, [{id:selection.profile, name:profile.name, language:'Japanese'}]);
  for (const invalid of [{profile:'default'},{model:'tts-1'},{language:'zz'},
      {model:'confucius4-tts', instructions:'低く'},{instructions:'x'.repeat(1001)}]) {
    assert.throws(() => validateVoiceStudioSettings({...selection,...invalid}), {status:400});
  }
  assert.deepEqual(validateVoiceStudioSettings({...selection, instructions:' 低く '}), {...selection, instructions:'低く'});
});

test('a deleted or silent profile is rejected before any text is sent', async t => {
  let deleted = true;
  const adapter = await fixture(t, (req,res) => {
    assert.equal(req.url, '/profiles/' + profile.id);
    if (deleted) { res.writeHead(404); res.end(); }
    else json(res, {...profile, audio_url:null});
  });
  await assert.rejects(adapter.synthesize({...selection,text:'日本語'}), {status:409});
  deleted = false;
  await assert.rejects(adapter.synthesize({...selection,text:'日本語'}), {status:409});
});

test('VoxCPM2 style is forwarded and WAV rate changes even when the clone engine ignores speed', async t => {
  const frames = 1000;
  const wave = Buffer.alloc(44 + 2 * frames);
  wave.write('RIFF'); wave.writeUInt32LE(wave.length - 8, 4); wave.write('WAVEfmt ', 8);
  wave.writeUInt32LE(16, 16); wave.writeUInt16LE(1, 20); wave.writeUInt16LE(1, 22);
  wave.writeUInt32LE(22050, 24); wave.writeUInt32LE(44100, 28); wave.writeUInt16LE(2, 32);
  wave.writeUInt16LE(16, 34); wave.write('data', 36); wave.writeUInt32LE(frames * 2, 40);
  for (let i = 0; i < frames; i++) wave.writeInt16LE(Math.round(8000 * Math.sin(i/10)), 44 + 2*i);

  const adapter = await fixture(t, async (req,res) => {
    if (req.url.startsWith('/profiles/')) return json(res, profile);
    assert.equal(req.url, '/v1/audio/speech');
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const data = JSON.parse(Buffer.concat(chunks));
    assert.deepEqual(data, {model:selection.model, voice:selection.profile, language:'ja',
      instructions:'落ち着いて', input:'日本語', response_format:'wav'});
    res.writeHead(200, {'Content-Type':'audio/wav'}); res.end(wave);
  });
  const request = {...selection, text:'日本語', instructions:'落ち着いて'};
  const normal = Buffer.from(await (await adapter.synthesize(request)).arrayBuffer());
  assert.deepEqual(normal, wave);
  const spedUp = Buffer.from(await (await adapter.synthesize({...request,rate:100})).arrayBuffer());
  assert.equal(spedUp.readUInt32LE(40)/2, frames/2);
  assert.equal(spedUp.length, 44 + frames);
  assert.ok(spedUp.subarray(44).some(value => value !== 0));
});
