import { createHash } from 'node:crypto';
import { access, mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { isIP } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import worker from '../../worker/pages.mjs';
import { setupDB } from '../../worker/accounts.mjs';
import { openDatabase } from './sqlite.mjs';
import { publicAssets, setHtmlAttributes } from './assets.mjs';
import { createAivisCloud } from './aivis-cloud.mjs';
import { createJobs } from './jobs.mjs';
import { gatewayOrigin } from '../../worker/pay.mjs';
import { createModelCache } from './aivis-cache.mjs';
import { createAivisQueue } from './aivis-memory.mjs';

const loopbackHosts = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);
function readOrigin(value) {
  const url = new URL(value);
  const local = loopbackHosts.has(url.hostname);
  if (url.href !== url.origin + '/' || (url.protocol !== 'https:' && !(local && url.protocol === 'http:'))) {
    throw new Error('Use an HTTPS origin without a path, or HTTP on localhost.');
  }
  return url;
}

const publicOrigin = readOrigin(process.env.PUBLIC_ORIGIN || 'http://localhost:8787');
const trustProxy = process.env.TRUST_PROXY === '1';
const listenHost = process.env.HOST || '127.0.0.1';
const assetsDir = resolve(process.env.ASSETS_DIR || fileURLToPath(new URL('../../public', import.meta.url)));
const databasePath = resolve(process.env.DB_PATH || 'data/srt.sqlite');


const aivisCloud = createAivisCloud(process.env);
const aivisCache = !aivisCloud && process.env.AIVIS_URL ? await createModelCache(process.env) : undefined;

async function readBody(request) {
  if (request.method !== 'POST') return;
  const limit = request.url.split('?',1)[0] === '/api/jobs' ? 4 * 1024 * 1024 : 64 * 1024;
  const tooLarge = () => Object.assign(new Error('请求内容过大。'), { status: 413 });
  if (Number(request.headers['content-length']) > limit) throw tooLarge();
  let length = 0;
  const chunks = [];
  // Keep the socket writable after rejecting an over-limit chunked body.
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > limit) throw tooLarge();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, length);
}

function requestHeaders(message) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(message.headers)) {
    if (typeof value === 'string') headers.set(name, value);
  }
  const forwarded = trustProxy ? headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() : null;
  const peer = forwarded && isIP(forwarded) ? forwarded : message.socket.remoteAddress;
  headers.set('cf-connecting-ip', peer || 'local');
  return headers;
}

await access(join(assetsDir, 'index.html'));
process.umask(0o077);
await mkdir(dirname(databasePath), { recursive: true });
const db = openDatabase(databasePath);
const env = {
  ...process.env,
  PUBLIC_ORIGIN: publicOrigin.origin,
  DB: db,
  voicevoxVersions: process.env.VOICEVOX_VERSIONS_FILE
    ? JSON.parse(await readFile(process.env.VOICEVOX_VERSIONS_FILE, 'utf8'))
    : undefined,
  ASSETS: publicAssets(assetsDir),
  withAivisModel: !aivisCloud && process.env.AIVIS_URL ? createAivisQueue(process.env.AIVIS_URL,aivisCache) : undefined,
  aivisCloud, aivisCache,
  AIVIS_URL: aivisCloud ? 'https://api.aivis-project.com' : process.env.AIVIS_URL,
  PAY_BASE_URL: gatewayOrigin(process.env.PAY_BASE_URL),
  setHtmlAttributes,
  paymentMD5: text => createHash('md5').update(text).digest('hex')
};
await setupDB(db, env);
env.jobs = await createJobs({db, env, directory: join(dirname(databasePath), 'jobs')});

async function handle(request, signal) {
  const method = request.method;
  if (request.url === '/healthz' && (method === 'HEAD' || method === 'GET')) {
    return new Response('ok', { headers: { 'Cache-Control': 'no-store' } });
  }
  if (!['HEAD', 'GET', 'POST'].includes(method)) return new Response(null, { status: 405 });
  const host = request.headers.host?.toLowerCase();
  const origin = publicOrigin;
  if (host !== origin.host) return new Response(null, { status: 421 });
  if (!request.url.startsWith('/') || request.url.includes('#')) return new Response(null, { status: 400 });
  const url = new URL(origin.origin + request.url);
  const headers = requestHeaders(request);
  const body = await readBody(request);
  return worker.fetch(new Request(url, { method, headers, body, signal }), env);
}

const speechLimit = Number(process.env.REQUEST_CONCURRENCY || 2);
if (!Number.isInteger(speechLimit) || speechLimit < 1 || speechLimit > 32)
  throw new Error('REQUEST_CONCURRENCY must be an integer from 1 to 32.');
let activeSpeech = 0;
const server = createServer(async (request, outgoing) => {
  const isSpeech = request.method === 'POST' &&
    request.url.split('?',1)[0] === '/api/character-tts';
  if (isSpeech && activeSpeech >= speechLimit) {
    outgoing.writeHead(429, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Retry-After':'3'});
    outgoing.end(JSON.stringify({error:'当前配音任务较多，请稍后重试。'}));
    return;
  }
  if (isSpeech) activeSpeech++;
  const controller = new AbortController();
  outgoing.on('close', () => {
    if (!outgoing.writableFinished) controller.abort();
  });
  try {
    const response = await handle(request, controller.signal);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (!response.body || request.method === 'HEAD') {
      await response.body?.cancel();
      outgoing.end();
    } else {
      await pipeline(Readable.fromWeb(response.body), outgoing);
    }
  } catch (error) {
    if (outgoing.destroyed) return;
    if (outgoing.headersSent) return outgoing.destroy();
    const status = error.status || 500;
    outgoing.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'close'
    });
    outgoing.end(JSON.stringify({ error: status === 413 ? error.message : '服务暂不可用，请稍后重试。' }));
  } finally {
    if (isSpeech) activeSpeech--;
  }
});
server.requestTimeout = 30_000;
server.headersTimeout = 15_000;
server.listen(Number(process.env.PORT || 8787), listenHost, () => {
  console.info('SRT Voice listening on port ' + server.address().port);
});
let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  const drained = new Promise(resolve => server.close(resolve));
  await Promise.all([drained, env.jobs.stop()]);
  db.close();
}
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, shutdown);
