import { createHash } from 'node:crypto';
import { openAsBlob } from 'node:fs';
import { mkdtemp, mkdir, readdir, writeFile, rm, open, stat, utimes } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { cloudCatalog } from './cloud-catalog.mjs';
import { readFile } from 'node:fs/promises';

export async function createModelCache(env) {
  if (!env.AIVIS_CACHE_STATE) return;
  const endpoint = new URL(env.AIVIS_URL);
  const near = endpoint.hostname === '127.0.0.1' || endpoint.origin === 'http://aivis:10101';
  if (endpoint.protocol !== 'http:' || !near || env.AIVIS_MODE === 'cloud')
    throw Error('The model cache requires a local or Compose AivisSpeech engine.');
  const manifest = JSON.parse(await readFile(new URL('./aivis-models.json',import.meta.url),'utf8'));
  const models = new Map(manifest.map(row=>[row.uuid,row]));
  const state = env.AIVIS_CACHE_STATE;
  await mkdir(state,{recursive:true,mode:0o700});
  const speakers = cloudCatalog.map(([,version,uuid,name,entries])=>({
    speaker_uuid:uuid,name,version,styles:entries.map(([id,,name])=>({id,name}))
  }));
  const fail = message => Object.assign(new Error(message),{status:503});
  async function ensure(model, signal) {
    const item = models.get(model);
    if (!item) throw fail('此角色还没有可安装的已核对版本。');
    const list = await fetch(new URL('/speakers',endpoint),{signal:AbortSignal.any([signal,AbortSignal.timeout(20000)])});
    if (!list.ok) throw fail('配音引擎正在启动，请稍后重试。');
    const installed = await list.json();
    const expected = cloudCatalog.find(row=>row[0]===model);
    if (installed.some(ch=>ch.speaker_uuid===expected[2] && ch.version===item.version)) {
      const now = new Date();
      try { await utimes(join(state, model), now, now); }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
      return;
    }

    if (env.authorizeAivisDownload) await env.authorizeAivisDownload(model);

    // Only remove models this cache marked as its own. Operator-installed voices remain pinned.
    const ids = (await readdir(state)).filter(id => models.has(id) && id !== model);
    const managed = await Promise.all(ids.map(async id => ({
      id, lastUsed: (await stat(join(state, id))).mtimeMs,
    })));
    managed.sort((a, b) => a.lastUsed - b.lastUsed);
    // Three files can run concurrently. Keep all three of their models on disk.
    while (managed.length >= 3) {
      const {id} = managed.shift();
      const res=await fetch(new URL('/aivm_models/'+id+'/uninstall',endpoint),{method:'DELETE',signal});
      await res.body?.cancel();
      if(!res.ok && res.status!==404) throw fail('服务器暂时无法腾出音色缓存空间。');
      await rm(join(state,id),{force:true});
    }
    // Stream to disk. A single voice can exceed 250 MB.
    const scratch=await mkdtemp(join(tmpdir(),'srtvoice-model-'));
    try {
      const path=join(scratch,'model.aivmx');
      const url='https://api.aivis-project.com/v1/aivm-models/'+model+'/download?model_type=AIVMX';
      const timeout=AbortSignal.any([signal,AbortSignal.timeout(240000)]);
      const remote=await fetch(url,{signal:timeout});
      if (!remote.ok || !remote.body) throw fail('音色下载暂不可用，请稍后重试。');
      const hash=createHash('sha256');
      const out=await open(path,'wx');
      let bytes=0;
      try {
        for await (const part of remote.body) {
          bytes+=part.length;
          if (bytes>item.bytes) throw fail('音色版本已更新，等待核对后开放。');
          hash.update(part);
          await out.writeFile(part);
        }
      } finally { await out.close(); }
      if (bytes!==item.bytes || hash.digest('hex')!==item.sha256) throw fail('音色校验失败，请稍后重试。');
      const body=new FormData();
      body.append('file',await openAsBlob(path),'model.aivmx');
      await writeFile(join(state,model),'',{mode:0o600});
      const res=await fetch(new URL('/aivm_models/install',endpoint),{method:'POST',body,signal:timeout});
      await res.body?.cancel();
      if(!res.ok) throw fail('音色安装失败。请确认引擎允许安装，或在引擎内手动导入此模型。');
    } finally { await rm(scratch,{recursive:true,force:true}); }
  }
  return {speakers,ensure};
}
