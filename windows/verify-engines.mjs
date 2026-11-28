// Windows CI smoke test. Downloads only the upstream engines requested on the command line.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createEngineManager } from './engines.mjs';

const dataDir = await mkdtemp(join(tmpdir(), 'SRT Voice 中文-'));
const manager = await createEngineManager({dataDir});
try {
  for (const id of process.argv.slice(2)) {
    const before = (await manager.list()).find(engine => engine.id === id);
    assert.equal(before?.status, 'missing');
    await manager.install(id);
    const ready = await manager.ensure(id);
    assert.equal(ready.status, 'running', id + ' must run locally after installation');
    const url = 'http://127.0.0.1:' + ready.port;
    const list = await (await fetch(url + '/speakers')).json();
    const speaker = list.flatMap(person => person.styles).find(style => !style.type || ['talk', 'streaming_talk'].includes(style.type));
    assert.ok(speaker, 'installed model must expose a talk style');
    const query = await fetch(url + '/audio_query?' + new URLSearchParams({speaker:speaker.id, text:'こんにちは。'}), {method:'POST'});
    assert.equal(query.status, 200, await query.clone().text());
    const wav = await fetch(url + '/synthesis?speaker=' + speaker.id, {method:'POST', headers:{'Content-Type':'application/json'}, body:await query.text()});
    assert.equal(wav.status, 200);
    const body = Buffer.from(await wav.arrayBuffer());
    assert.equal(body.toString('ascii', 0, 4), 'RIFF');
    assert.equal(body.toString('ascii', 8, 12), 'WAVE');
    assert.ok(body.subarray(44).some(b => b > 0));
    await manager.stop(id);
    assert.equal((await manager.list()).find(engine => engine.id === id).status, 'installed');
    assert.equal((await manager.ensure(id)).status, 'running');
    await manager.stop(id);
    console.log(id + ' verified with ' + body.length + ' bytes of WAV, restart and shutdown.');
  }
} finally {
  await manager.close();
  await rm(dataDir, {recursive:true, force:true, maxRetries:5, retryDelay:250});
}
