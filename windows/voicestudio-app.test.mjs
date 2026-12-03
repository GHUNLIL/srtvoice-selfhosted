import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { createDesktop } from './app.mjs';

// A VoiceStudio 0.5.8-compatible HTTP fixture with two distinct voices.
// The generated constant PCM makes it possible to verify which voice reached each WAV.
function voiceWave(level) {
  const frames = 12000;
  const wav = Buffer.alloc(44 + frames * 2);
  wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(48000, 24); wav.writeUInt32LE(96000, 28); wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(frames * 2, 40);
  for (let i = 44; i < wav.length; i += 2) wav.writeInt16LE(level, i);
  return wav;
}

async function session(directory) {
  const desktop = await createDesktop({dataDir:directory, manager:{list:async () => [], close:async () => {}}});
  const link = desktop.launchUrl();
  const origin = new URL(link).origin;
  const launch = await fetch(link, {redirect:'manual'});
  assert.equal(launch.status, 303);
  const cookie = launch.headers.get('set-cookie').split(';')[0];
  const request = (path, json) => fetch(origin + path, {
    method:json === undefined ? 'GET' : 'POST',
    headers:{Origin:origin, Cookie:cookie, 'Content-Type':'application/json'},
    body:json === undefined ? undefined : JSON.stringify(json),
  });
  return {desktop, request};
}

test('desktop connects to VoiceStudio, persists a private key and renders each queued SRT with its selected profile', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'srtvoice-profile-'));
  const key = randomUUID();
  const models = ['voxcpm2', 'confucius4-tts'];
  const names = ['voiceone', 'voicetwo'];
  const profiles = names.map((id, i) => ({id, name:'朗读员 ' + (i + 1), language:'Japanese', kind:'clone', audio_url:'/profiles/' + id + '/audio', ref_audio_path:id + '.wav'}));
  const requests = [];
  const upstream = createServer(async (req, res) => {
    const send = (status, data) => {
      res.writeHead(status, {'Content-Type':'application/json'});
      res.end(JSON.stringify(data));
    };
    if (req.headers.authorization !== 'Bearer ' + key) return send(401, {detail:'Invalid API key'});
    if (req.url === '/health') return send(200, {status:'ok', version:'0.5.8'});
    if (req.url === '/v1/models') return send(200, {object:'list', data:models.map(id => ({
      id, object:'model', owned_by:'voicestudio', voicestudio:{kind:'tts', alias_for_active_engine:false},
    }))});
    if (req.url === '/profiles') return send(200, profiles);
    if (req.url.startsWith('/profiles/')) {
      const profile = profiles.find(item => req.url === '/profiles/' + item.id);
      return send(profile ? 200 : 404, profile || {detail:'Profile not found'});
    }
    if (req.url !== '/v1/audio/speech' || req.method !== 'POST') return send(404,{detail:'Not found'});
    let body = '';
    for await (const chunk of req) body += chunk;
    const data = JSON.parse(body);
    requests.push(data);
    if (!models.includes(data.model) || !names.includes(data.voice) || data.response_format !== 'wav')
      return send(400, {detail:'Invalid speech request'});
    res.writeHead(200, {'Content-Type':'audio/wav'});
    res.end(voiceWave(data.voice === names[0] ? 4600 : -4200));
  });
  await new Promise(resolve => upstream.listen(0, '127.0.0.1', resolve));
  let current;
  t.after(async () => {
    await current?.desktop.close();
    if (upstream.listening) await new Promise(resolve => upstream.close(resolve));
    await rm(directory, {recursive:true, force:true});
  });

  current = await session(directory);
  const port = upstream.address().port;
  const initial = await (await current.request('/api/voicestudio')).json();
  assert.equal(initial.enabled, false);
  const rejected = await current.request('/api/voicestudio', {port, apiKey:'incorrect'});
  assert.ok(!rejected.ok);
  assert.equal((await (await current.request('/api/voicestudio')).json()).enabled, false);
  const connect = await current.request('/api/voicestudio', {port, apiKey:key});
  assert.ok(connect.ok, 'connection status ' + connect.status);
  const catalog = await connect.json();
  assert.equal(JSON.stringify(catalog).includes(key), false);
  assert.deepEqual(new Set(catalog.models.map(m => m.id)), new Set(models));
  assert.deepEqual(catalog.profiles.map(p => p.id).sort(), names);

  await current.desktop.close();
  current = await session(directory);
  const saved = await (await current.request('/api/voicestudio')).json();
  assert.equal(saved.enabled, true);
  assert.equal(saved.port, port);
  assert.equal(saved.hasApiKey, true);
  assert.equal(JSON.stringify(saved).includes(key), false);
  assert.equal((await current.request('/api/voicestudio/catalog')).status, 200);
  const settings = names.map((profile, i) => ({
    engine:'voicestudio', model:models[i], profile, language:'ja', rate:0, voiceLabel:profiles[i].name,
  }));
  const preview = await current.request('/api/character-tts', {...settings[0], text:'試聴です。'});
  assert.equal(preview.status, 200);
  const previewWav = Buffer.from(await preview.arrayBuffer());
  assert.equal(previewWav.toString('ascii', 0, 4), 'RIFF');
  assert.ok(previewWav.readInt16LE(80) > 0);

  const jobs = [];
  for (let i = 0; i < settings.length; i++) {
    const response = await current.request('/api/jobs', {
      filename:'file' + i + '.srt', clientId:randomUUID(), settings:settings[i],
      srt:'1\n00:00:00,500 --> 00:00:01,500\n' + (i === 0 ? '最初の声。' : '次の声。'),
    });
    assert.equal(response.status, 202);
    jobs.push((await response.json()).job.id);
  }
  let rows;
  for (let i = 0; i < 150; i++) {
    rows = (await (await current.request('/api/jobs')).json()).jobs;
    if (rows.length === 2 && rows.every(row => ['done','failed'].includes(row.status))) break;
    await delay(40);
  }
  assert.deepEqual(rows.map(row => row.error), ['', '']);
  assert.deepEqual(rows.map(row => row.status), ['done', 'done']);
  for (let i = 0; i < jobs.length; i++) {
    const download = await current.request('/api/jobs/' + jobs[i] + '/download');
    assert.equal(download.status, 200);
    const wav = Buffer.from(await download.arrayBuffer());
    assert.equal(wav.readUInt32LE(24), 22050);
    assert.equal(wav.length, 44 + Math.round(1.5 * 22050) * 2);
    assert.equal(wav.readInt16LE(44 + 5000 * 2), 0);
    assert.equal(Math.sign(wav.readInt16LE(44 + 12000 * 2)), i ? -1 : 1);
  }
  assert.deepEqual(new Set(requests.map(call => call.input)), new Set(['試聴です。', '最初の声。', '次の声。']));
  assert.ok(requests.every(call => ['ja', 'Japanese'].includes(call.language)));
  assert.deepEqual(new Set(requests.map(call => call.model + '/' + call.voice)),
    new Set(settings.map(job => job.model + '/' + job.profile)));

  await new Promise(resolve => upstream.close(resolve));
  const offline = await current.request('/api/character-tts', {...settings[0], text:'接続確認。'});
  assert.ok(!offline.ok);
  const detail = await offline.json();
  assert.match(detail.error, /VoiceStudio/i);
  assert.equal(detail.error.includes(key), false);
});

