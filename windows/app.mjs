import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { openDatabase } from '../deploy/vps/sqlite.mjs';
import { createModelCache } from '../deploy/vps/aivis-cache.mjs';
import { cloudCatalog } from '../deploy/vps/cloud-catalog.mjs';
import { createAivisQueue } from '../deploy/vps/aivis-memory.mjs';
import { createJobs } from '../deploy/vps/jobs.mjs';
import { desktopVoiceStudio } from './voicestudio-routes.mjs';
import { characterSpeech, characterVoices } from '../worker/character.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const ids = new Set(['aivis', 'voicevox', 'nemo', 'kokoro']);
const localUser = Object.freeze({id: 1});
const secret = () => randomBytes(32).toString('hex');
const problem = (status, message) => Object.assign(new Error(message), {status});

async function studioPage() {
  const [studio, panel, script] = await Promise.all([
    readFile(join(root, 'public/index.html'), 'utf8'),
    readFile(new URL('./studio.html', import.meta.url), 'utf8'),
    readFile(new URL('./studio.js', import.meta.url), 'utf8'),
  ]);
  return studio
    .replace('<a href="/account">账户</a>', '<a href="#enginesPanel" onclick="document.getElementById(\'enginesPanel\').open=true">引擎管理</a>')
    .replace('</header>', () => '</header>' + panel)
    .replace('字幕上传后由服务器排队处理，可以关闭网页，稍后登录下载。', '字幕在这台电脑上按队列处理，最多同时处理 3 个。退出程序后，下次启动会继续。')
    .replace('onclick="previewVoice()"', 'onclick="desktopVoiceAction(this, previewVoice)"')
    .replace('onclick="submitFiles()"', 'onclick="desktopVoiceAction(this, submitFiles)"')
    .replace('删除此账户所有已结束任务及其音频？', '清理这台电脑上所有已结束任务及其音频？')
    .replace('</body>', () => '<script>' + script + '</script></body>');
}

async function readBody(input, limit = input.url === '/api/jobs' ? 4 * 1024 * 1024 : 64 * 1024) {
  const chunks = [];
  let bytes = 0;
  if (Number(input.headers['content-length']) > limit) throw problem(413, '提交的数据超过大小限制。');
  for await (const chunk of input.iterator({destroyOnReturn:false})) {
    bytes += chunk.length;
    if (bytes > limit) throw problem(413, '提交的数据超过大小限制。');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function createDesktop({dataDir, binDir = root, manager} = {}) {
  const directory = resolve(dataDir || join(process.env.LOCALAPPDATA || process.cwd(), 'SRTVoiceStudio'));
  await mkdir(directory, {recursive:true, mode:0o700});
  const html = await studioPage();
  if (!manager) {
    const { createEngineManager } = await import('./engines.mjs');
    manager = await createEngineManager({dataDir: directory, binDir});
  }
  const db = openDatabase(join(directory, 'studio.sqlite'));
  db.prepare('CREATE TABLE IF NOT EXISTS model_downloads (uuid TEXT PRIMARY KEY, revision TEXT NOT NULL)').run();
  const voiceStudio = desktopVoiceStudio(db);
  const env = {
    voiceStudio,
    voicevoxVersions: JSON.parse(await readFile(join(root, 'deploy/vps/voicevox-versions.json'), 'utf8'))
  };
  const manifest = JSON.parse(await readFile(join(root, 'deploy/vps/aivis-models.json'), 'utf8'));
  const models = new Map(manifest.map(model => [model.uuid, model]));
  const modelForStyle = new Map();
  for (const [model, , speaker, , styles] of cloudCatalog) {
    for (const [style] of styles) modelForStyle.set(style, {model, speaker});
  }
  function approved(model) {
    return db.prepare('SELECT revision FROM model_downloads WHERE uuid=?').bind(model.uuid).first()?.revision === model.sha256;
  }
  async function modelState(style, signal) {
    const selection = modelForStyle.get(style);
    if (!selection || !env.AIVIS_URL) throw problem(400, '请先启动艾维斯并选择有效音色。');
    const model = models.get(selection.model);
    if (approved(model)) return {needsDownload:false};
    const response = await fetch(env.AIVIS_URL + '/speakers', {
      signal:AbortSignal.any([signal,AbortSignal.timeout(10000)]), redirect:'error'
    });
    if (!response.ok) { await response.body?.cancel(); throw problem(503, '无法读取已安装音色。'); }
    const installed = await response.json();
    const found = installed.some(s => s.speaker_uuid === selection.speaker && s.version === model.version);
    return {needsDownload: !found, downloadBytes:model.bytes, name:model.name};
  }
  let cachePromise;
  let aivisEndpoint;
  async function updateEndpoint(entry) {
    if (!entry || !ids.has(entry.id)) return;
    const key = entry.id.toUpperCase() + '_URL';
    if (!['available','running'].includes(entry.status) || !Number.isSafeInteger(entry.port) || entry.port < 1 || entry.port > 65535) {
      delete env[key];
      return;
    }
    env[key] = 'http://127.0.0.1:' + entry.port;
    if (entry.id === 'aivis' && aivisEndpoint !== env[key]) {
      aivisEndpoint = env[key];
      cachePromise = createModelCache({
        AIVIS_URL: aivisEndpoint, AIVIS_CACHE_STATE:join(directory, 'model-cache'),
        authorizeAivisDownload(id) {
          if (!approved(models.get(id))) throw problem(409, '需要下载此角色，请先在工作台确认下载。');
        }
      });
      const cache = await cachePromise;
      env.aivisCache = cache;
      env.withAivisModel = createAivisQueue(aivisEndpoint, cache);
    }
  }
  async function refreshEngines() {
    const entries = await manager.list();
    await Promise.all(entries.map(updateEndpoint));
    if (aivisEndpoint) await cachePromise;
    return entries;
  }
  env.prepareJob = async (id, signal) => {
    signal.throwIfAborted();
    if (id === 'voicestudio') return;
    await updateEndpoint(await manager.ensure(id));
    if (id === 'aivis') await cachePromise;
    signal.throwIfAborted();
    if (!env[id.toUpperCase() + '_URL']) throw problem(503, '请先在本机安装并启动所选引擎。');
  };
  let jobs;
  try {
    await refreshEngines();
    jobs = await createJobs({db, env, directory:join(directory, 'jobs')});
  } catch (error) {
    db.close();
    await manager.close();
    throw error;
  }
  let origin, host, nonce, expires;
  const session = secret();
  const cookieName = 'srtvoice_' + randomBytes(8).toString('hex');
  const cookiePath = '/';
  function launchUrl() {
    nonce = secret();
    expires = Date.now() + 300000;
    return origin + '/launch/' + nonce;
  }
  async function route(input, signal) {
    const method = input.method;
    if (input.headers.host !== host || !input.url.startsWith('/') || input.url.startsWith('//')) throw problem(403, '本机地址无效。');
    const url = new URL(input.url, origin);
    if (url.origin !== origin) throw problem(403, '本机地址无效。');
    if (!['GET','HEAD','POST'].includes(method)) throw problem(405, '请求方式无效。');
    if (nonce && Date.now() <= expires && url.pathname === '/launch/' + nonce && method === 'GET') {
      nonce = null;
      return new Response(null, {status:303,headers:{
        Location:'/', 'Set-Cookie': cookieName + '=' + session + '; HttpOnly; SameSite=Strict; Path=' + cookiePath
      }});
    }
    const cookies = (input.headers.cookie || '').split(/;\s*/);
    if (!cookies.includes(cookieName + '=' + session)) throw problem(403, '请从桌面程序打开工作台。');
    if (input.headers['sec-fetch-site'] === 'cross-site') throw problem(403, '请从本机工作台操作。');
    let body;
    if (method === 'POST') {
      if (input.headers.origin !== origin) throw problem(403, '请从本机工作台提交。');
      if (url.pathname === '/api/voicestudio/profiles') {
        if (!/^multipart\/form-data\s*;/i.test(input.headers['content-type'] || '')) throw problem(415, '请选择参考声音 WAV 文件。');
        const bytes = await readBody(input, 20 * 1024 * 1024 + 64 * 1024);
        // VoiceStudio can spend several minutes preparing an uploaded voice.
        input.socket.setTimeout(0);
        const upload = new Request(url, {method, headers:input.headers, body:bytes, signal});
        return voiceStudio.importProfile(upload, signal);
      }
      const packageUpload = /^\/api\/engines\/(aivis|voicevox|nemo|kokoro)\/import$/.exec(url.pathname);
      if (packageUpload) {
        if (input.headers['content-type'] !== 'application/octet-stream')
          throw problem(415, '请选择下载完成的官方原包。');
        const length = Number(input.headers['content-length']);
        if (!Number.isSafeInteger(length) || length < 1) throw problem(411, '无法读取安装包大小。');
        try {
          const engine = await manager.importPackage(packageUpload[1], input, length, signal);
          return Response.json({engine}, {status:202});
        } catch (error) {
          input.resume();
          throw problem(error.status || 409, error.message || '安装包导入失败。');
        }
      }
      if (!/^application\/json(?:;|$)/i.test(input.headers['content-type'] || '')) throw problem(415, '请求格式无效。');
      body = await readBody(input);
    }
    const request = new Request(url, {method, body, headers:input.headers, signal});
    const path = url.pathname;
    if (path === '/api/voicestudio' || path === '/api/voicestudio/catalog' || path === '/api/voicestudio/launch') {
      return voiceStudio.connection(request, signal);
    }
    if (path === '/' && method === 'GET') return new Response(html, {headers:{'Content-Type':'text/html; charset=utf-8'}});
    if (path === '/api/models/aivis' && method === 'GET') {
      return Response.json(await modelState(Number(url.searchParams.get('style')), signal));
    }
    if (path === '/api/models/aivis' && method === 'POST') {
      let data;
      try { data = await request.json(); } catch { throw problem(400, '提交格式无效。'); }
      const selection = modelForStyle.get(data?.style);
      if (data?.accepted !== true || !selection) throw problem(400, '请在工作台确认所选角色的下载。');
      const model = models.get(selection.model);
      db.prepare('INSERT OR REPLACE INTO model_downloads(uuid,revision) VALUES(?,?)').bind(model.uuid,model.sha256).run();
      return Response.json({ok:true});
    }
    if (path === '/api/engines' && method === 'GET') return Response.json({engines: await refreshEngines()});
    const action = /^\/api\/engines\/(aivis|voicevox|nemo|kokoro)\/(start|install|stop)$/.exec(path);
    if (action && method === 'POST') {
      let data;
      try { data = await request.json(); } catch { throw problem(400, '请求格式无效。'); }
      const [, id, op] = action;
      if (op === 'install' && data?.accepted !== true) throw problem(400, '请先确认下载引擎。');
      try {
        const engine = await manager[op](id);
        await updateEndpoint(engine);
        return Response.json({engine});
      } catch (error) { throw problem(409, String(error?.message || '引擎操作失败。')); }
    }
    if (path === '/api/character-voices' && method === 'GET') {
      await refreshEngines();
      return characterVoices(env, signal);
    }
    if (path === '/api/character-tts' && method === 'POST') {
      let data;
      try { data = await request.json(); } catch { throw problem(400, '请输入有效的试听参数。'); }
      if (data?.engine === 'voicestudio') {
        // A cold model download or CPU inference can take several minutes.
        input.socket.setTimeout(0);
        return voiceStudio.synthesize({...data, ...voiceStudio.settings(data)}, signal);
      }
      if (!ids.has(data?.engine)) throw problem(400, '未知配音引擎。');
      await env.prepareJob(data.engine, signal);
      return characterSpeech(env, data, signal);
    }
    if (path === '/api/jobs' || path.startsWith('/api/jobs/')) return jobs.handle(request, localUser);
    throw problem(404, '页面不存在。');
  }
  const headers = {'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer',
    'X-Frame-Options':'DENY', 'Content-Security-Policy':"default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; media-src 'self' blob:; img-src data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
  const server = createServer(async (input, output) => {
    const controller = new AbortController();
    output.on('close', () => { if (!output.writableFinished) controller.abort(); });
    try {
      const response = await route(input, controller.signal);
      output.writeHead(response.status, {...headers, ...Object.fromEntries(response.headers)});
      if (input.method === 'HEAD' || !response.body) { await response.body?.cancel(); output.end(); }
      else await pipeline(Readable.fromWeb(response.body), output);
    } catch (error) {
      if (output.destroyed) return;
      if (output.headersSent) return output.destroy();
      output.writeHead(error.status || 500, {...headers,'Content-Type':'application/json; charset=utf-8'});
      output.end(JSON.stringify({error:error.status ? error.message : '本机服务暂时不可用。'}));
    }
  });
  // Official engine archives can be nearly 2 GB on slower local drives.
  server.requestTimeout = 15 * 60_000;
  server.setTimeout(90_000, socket => socket.destroy());
  server.headersTimeout = 15000;
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  host = '127.0.0.1:' + server.address().port;
  origin = 'http://' + host;
  let closing;
  function close() {
    if (closing) return closing;
    closing = (async () => {
      const drained = new Promise(resolve => server.close(resolve));
      server.closeAllConnections();
      await Promise.all([jobs.stop(),manager.close()]);
      await drained;
      db.close();
    })();
    return closing;
  }
  return {launchUrl, close};
}

async function main() {
  const args = process.argv.slice(2);
  const dirArg = args.indexOf('--data-dir');
  if (dirArg >= 0 && !args[dirArg + 1]) throw Error('--data-dir requires a path');
  const app = await createDesktop({dataDir:dirArg >= 0 ? args[dirArg + 1] : undefined});
  function open() { process.stdout.write(JSON.stringify({url:app.launchUrl()}) + '\n'); }
  open();
  if (args.includes('--stdio')) {
    const input = createInterface({input:process.stdin});
    input.on('line', line => { if (line.trim() === 'open') open(); else if (line.trim() === 'quit') input.close(); });
    input.on('close', () => {
      process.stdin.destroy();
      void app.close();
    });
  }
  for (const signal of ['SIGTERM','SIGINT']) process.once(signal, () => void app.close());
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main().catch(error => {console.error(error.message); process.exitCode = 1;});
}
