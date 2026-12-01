import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rename, rm, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import { cachedBytes, copyImport, downloadArchive } from './download.mjs';

const directory = new URL('./vendor/', import.meta.url);
const readManifest = name => readFile(new URL(name, directory), 'utf8').then(JSON.parse);

async function probe(engine) {
  const kokoro = engine.id === 'kokoro';
  try {
    const url = 'http://127.0.0.1:' + engine.port + (kokoro ? '/speakers' : '/engine_manifest');
    const response = await fetch(url, {signal:AbortSignal.timeout(1500), redirect:'error'});
    if (!response.ok) { await response.body?.cancel(); return false; }
    const result = await response.json();
    if (!kokoro) return result.uuid === engine.uuid;
    return Array.isArray(result) && result.some(s => s.speaker_uuid === '8c88827b-1d15-5c76-bf25-3359bd50d728');
  } catch { return false; }
}

async function unpack(file, format, dest, binDir, signal) {
  await mkdir(dest);
  const sevenZip = format === '7z';
  const command = sevenZip ? join(binDir, 'runtime', '7zr.exe') : join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
  const args = sevenZip ? ['x', '-t7z', '-y', '-bd', '-bso0', '-o' + dest, file] : ['-xf', file, '-C', dest];
  await new Promise((resolve, reject) => {
    const extraction = spawn(command, args, {windowsHide:true, stdio:['ignore','ignore','pipe'], signal});
    let detail = '';
    extraction.stderr.on('data', chunk => { detail = (detail + chunk.toString()).slice(-400); });
    extraction.once('error', reject);
    extraction.once('close', code => code === 0 ? resolve() : reject(Error('解压失败（' + code + '）。' + detail.trim())));
  });
}

export async function createEngineManager({dataDir, binDir = process.cwd()}) {
  const manifests = await readManifest('speech-engines.json');
  try { manifests.push(await readManifest('kokoro.json')); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
  const root = join(dataDir, 'engines');
  const states = new Map(manifests.map(spec => [spec.id, {
    spec, location:join(root, spec.id + '-' + spec.version), archive:join(root, spec.id + '-' + spec.sha256 + '.part'),
    phase:'missing', receivedBytes:0, message:'',
  }]));
  let closed = false;
  const info = id => {
    const state = states.get(id);
    if (!state) throw Error('未知配音引擎。');
    return state;
  };
  const view = s => ({id:s.spec.id, name:s.spec.name, port:s.spec.port, version:s.spec.version,
    downloadUrl:s.spec.url, downloadBytes:s.spec.downloadBytes, receivedBytes:s.receivedBytes, installed:!!s.onDisk,
    progress:Math.min(100, Math.floor(100 * s.receivedBytes / s.spec.downloadBytes)), status:s.phase, message:s.message});
  const installed = s => stat(join(s.location, s.spec.executable)).then(f => f.isFile(), () => false);

  async function refresh(s) {
    if (s.task || s.closing) return view(s);
    const available = await probe(s.spec);
    const onDisk = await installed(s);
    const bytes = onDisk ? s.spec.downloadBytes : await cachedBytes(s.archive);
    if (s.task || s.closing) return view(s);
    s.onDisk = onDisk;
    s.receivedBytes = bytes;
    if (available) { s.phase = s.child ? 'running' : 'available'; s.message = ''; }
    else if (s.phase !== 'error') s.phase = onDisk ? 'installed' : 'missing';
    return view(s);
  }

  async function installFiles(s, signal, upload) {
    await mkdir(root, {recursive:true});
    const staging = await mkdtemp(join(root, '.install-' + s.spec.id + '-'));
    try {
      if (upload) {
        const incoming = join(staging, 'incoming');
        const inputSignal = AbortSignal.any([signal, upload.signal]);
        s.phase = 'importing';
        s.receivedBytes = 0;
        await copyImport(s.spec, incoming, upload.source, inputSignal, (bytes, phase) => {
          s.receivedBytes = bytes;
          s.phase = phase;
        });
        inputSignal.throwIfAborted();
        await rename(incoming, s.archive);
      } else {
        s.phase = 'downloading';
        await downloadArchive(s.spec, s.archive, signal, (bytes, message, phase = 'downloading') => {
          s.phase = phase;
          s.receivedBytes = bytes;
          s.message = message;
        });
      }
      signal.throwIfAborted();
      s.phase = 'extracting';
      s.message = '';
      upload?.ready.resolve(view(s));
      const extracted = join(staging, 'unpacked');
      await unpack(s.archive, s.spec.archive, extracted, binDir, signal);
      if (!(await stat(join(extracted, s.spec.executable))).isFile()) throw Error('安装包缺少引擎启动文件。');
      signal.throwIfAborted();
      try { await rename(extracted, s.location); }
      catch (error) { if (!await installed(s)) throw error; }
      await rm(s.archive, {force:true});
    } finally { await rm(staging, {force:true, recursive:true, maxRetries:4, retryDelay:150}); }
  }

  async function launch(s, signal) {
    s.phase = 'starting';
    const {spec} = s;
    const kokoro = spec.id === 'kokoro';
    s.message = spec.id === 'aivis' ? '正在启动艾维斯，首次启动时引擎还需从官方联网获取默认音色。' : '';
    const exe = join(s.location, spec.executable);
    const args = ['--host','127.0.0.1','--port', String(spec.port)];
    if (spec.id === 'aivis') args.push('--disable_sentry');
    if (kokoro) {
      args.unshift('-X','utf8','-m','uvicorn','server:app');
      args.push('--no-access-log');
    }
    const child = spawn(exe, args, {
      cwd:kokoro ? s.location : dirname(exe), windowsHide:true, stdio:'ignore',
      env:kokoro ? {...process.env, KOKORO_MODEL_DIR:join(s.location, 'models')} : spec.id === 'aivis'
        ? {...process.env, LOCALAPPDATA:join(dataDir, 'aivis-data'), APPDATA:join(dataDir, 'aivis-data')} : process.env,
    });
    s.child = child;
    let processError;
    const exited = new Promise(resolve => {
      child.once('error', e => { processError = e; });
      child.once('close', code => {
        processError ??= Error('引擎已退出（' + code + '）。检查所需运行库及端口后可重试。');
        if (s.child === child) {
          s.child = undefined;
          if (s.phase === 'running') { s.phase = 'error'; s.message = processError.message; }
        }
        resolve();
      });
    });
    s.exited = exited;
    try {
      // Aivis can download its publisher-provided default model on its first start.
      const deadline = Date.now() + 600_000;
      while (Date.now() < deadline) {
        signal.throwIfAborted();
        if (processError) throw processError;
        if (await probe(spec)) {
          signal.throwIfAborted();
          if (processError) throw processError;
          s.phase = 'running';
          s.message = '';
          return;
        }
        await sleep(500, undefined, {signal});
      }
      throw Error('引擎启动超时。首次启动艾维斯时需要联网下载默认音色。');
    } catch (e) {
      if (s.child === child) child.kill();
      await exited;
      throw e;
    }
  }

  function run(s, allowInstall, upload) {
    if (closed || s.closing) throw Error('引擎正在关闭。');
    if (s.task) return s.task;
    const controller = new AbortController();
    s.controller = controller;
    s.message = '';
    s.phase = upload ? 'importing' : allowInstall ? 'downloading' : 'starting';
    s.task = (async () => {
      if (await probe(s.spec)) {
        if (upload) throw Error('引擎已可用，无需导入。');
        s.phase = s.child ? 'running' : 'available';
        return;
      }
      if (!await installed(s)) {
        if (!allowInstall) throw Error('请先在「配音引擎」里点击下载，或打开官方引擎。');
        controller.signal.throwIfAborted();
        await installFiles(s, controller.signal, upload);
      } else if (upload) throw Error('引擎已经安装，无需重复导入。');
      s.onDisk = true;
      controller.signal.throwIfAborted();
      await launch(s, controller.signal);
    })().catch(e => {
      if (!controller.signal.aborted) {
        s.phase = 'error';
        s.message = e.message;
      }
      throw e;
    }).finally(() => { s.task = undefined; s.controller = undefined; });
    return s.task;
  }
  async function stop(id) {
    const s = info(id);
    if (s.closing) return s.closing;
    s.closing = (async () => {
      s.controller?.abort();
      await s.task?.catch(() => {});
      if (s.child) {
        s.phase = 'stopping';
        s.child.kill();
        await s.exited;
      }
      s.phase = await installed(s) ? 'installed' : 'missing';
      s.message = '';
    })();
    try { await s.closing; }
    finally { s.closing = undefined; }
    return refresh(s);
  }
  return {
    list:() => Promise.all([...states.values()].map(refresh)),
    start(id) { const s = info(id); run(s, false).catch(() => {}); return view(s); },
    install(id) { const s = info(id); run(s, true).catch(() => {}); return view(s); },
    async importPackage(id, source, length, signal) {
      const s = info(id);
      if (length !== s.spec.downloadBytes)
        throw Object.assign(Error('安装包大小与当前引擎版本不符。请从此引擎的官方链接下载原包。'), {status:422});
      if (s.task || s.closing) throw Error('引擎正在处理其他操作。请先暂停下载或等待当前操作完成。');
      const ready = Promise.withResolvers();
      run(s, true, {source, signal, ready}).catch(ready.reject);
      return ready.promise;
    },
    async ensure(id) { const s = info(id); await run(s, false); return view(s); },
    stop,
    async close() { closed = true; await Promise.all([...states.keys()].map(stop)); },
  };
}
