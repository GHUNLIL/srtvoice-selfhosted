import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { open, rm, stat } from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';

const runFile = promisify(execFile);
const resolveProxy = [
  "$ErrorActionPreference='Stop'",
  '$target=[Uri]$env:SRTVOICE_DOWNLOAD_URL',
  '$proxy=[System.Net.WebRequest]::GetSystemWebProxy().GetProxy($target)',
  'if ($proxy -and $proxy -ne $target) { [Console]::Write($proxy.AbsoluteUri) }'
].join('\n');

async function proxyEnv(url, signal) {
  if (url.hostname === '127.0.0.1') return {};
  if (process.platform !== 'win32' || process.env.https_proxy || process.env.HTTPS_PROXY)
    return process.env;
  const command = join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const {stdout} = await runFile(command, ['-NoLogo','-NoProfile','-NonInteractive','-EncodedCommand',
    Buffer.from(resolveProxy, 'utf16le').toString('base64')], {
    env:{...process.env, SRTVOICE_DOWNLOAD_URL:url.href}, windowsHide:true, timeout:15000, signal,
  }).catch(() => ({stdout:''}));
  signal.throwIfAborted();
  return {HTTPS_PROXY:stdout.trim(), NO_PROXY:process.env.no_proxy || process.env.NO_PROXY};
}

export async function cachedBytes(path) {
  try { return (await stat(path)).size; }
  catch (e) { if (e.code === 'ENOENT') return 0; throw e; }
}

export async function verifyArchive(spec, path, signal) {
  const hash = createHash('sha256');
  let bytes = 0;
  for await (const chunk of createReadStream(path, {signal})) {
    bytes += chunk.length;
    hash.update(chunk);
  }
  if (bytes !== spec.downloadBytes || hash.digest('hex') !== spec.sha256) {
    await rm(path, {force:true});
    throw Error('安装包 SHA-256 校验失败。请重新下载与当前版本匹配的官方原包。');
  }
}

// Keep uploads separate from network partials until their checksums match.
export async function copyImport(spec, path, source, signal, update) {
  signal.throwIfAborted();
  const hash = createHash('sha256');
  const handle = await open(path, 'wx');
  let bytes = 0;
  const onAbort = () => source.destroy();
  signal.addEventListener('abort', onAbort, {once:true});
  try {
    signal.throwIfAborted();
    for await (const chunk of source.iterator({destroyOnReturn:false})) {
      signal.throwIfAborted();
      bytes += chunk.length;
      if (bytes > spec.downloadBytes) throw Error('安装包大小与当前引擎版本不符。');
      await handle.writeFile(chunk);
      hash.update(chunk);
      update(bytes, 'importing');
    }
    signal.throwIfAborted();
    if (bytes !== spec.downloadBytes) throw Error('安装包导入中断，请重新选择完整文件。');
    update(bytes, 'verifying');
    if (hash.digest('hex') !== spec.sha256)
      throw Object.assign(Error('安装包 SHA-256 校验失败。请重新选择与当前版本匹配的官方原包。'), {status:422});
  } finally {
    signal.removeEventListener('abort', onAbort);
    await handle.close();
  }
}

async function requestArchive(spec, file, offset, attempt, signal, progress, idleMs) {
  const stall = new AbortController();
  const transferSignal = AbortSignal.any([signal, stall.signal]);
  const timer = setTimeout(() => stall.abort(Error('连接或接收数据超时')), idleMs);
  let url = new URL(spec.url);
  // Revisit the release URL to get a fresh signed redirect on each retry.
  if (attempt > 0) url.searchParams.set('srtvoice_retry', String(Date.now()));
  try {
    for (let hop = 0; hop <= 5; hop++) {
      const transport = url.protocol === 'https:' ? https : http;
      const agent = new transport.Agent({proxyEnv:await proxyEnv(url, transferSignal)});
      let response;
      try {
        response = await new Promise((resolve, reject) => {
          const req = transport.get(url, {agent, signal:transferSignal, headers:{
            'User-Agent':'SRTVoiceStudio', 'Accept-Encoding':'identity', ...(offset ? {Range:'bytes=' + offset + '-'} : {})
          }}, resolve);
          req.once('error', reject);
        });
        timer.refresh();
        const status = response.statusCode;
        if ([301,302,303,307,308].includes(status) && response.headers.location) {
          const next = new URL(response.headers.location, url);
          if (next.protocol !== 'https:' && !(url.protocol === 'http:' && next.origin === url.origin))
            throw Error('下载地址重定向无效');
          url = next;
          continue;
        }
        if (status === 416 && offset) await rm(file, {force:true});
        if (status !== 200 && status !== 206) throw Error('HTTP ' + status);
        const start = status === 206 ? offset : 0;
        const lastByte = spec.downloadBytes - 1;
        if (status === 206 && response.headers['content-range'] !== 'bytes ' + start + '-' + lastByte + '/' + spec.downloadBytes)
          throw Error('服务器返回的断点范围不匹配');
        const length = response.headers['content-length'];
        if (length !== undefined && Number(length) !== spec.downloadBytes - start)
          throw Error('服务器返回的安装包大小不匹配');
        let bytes = start;
        const handle = await open(file, start ? 'a' : 'w');
        try {
          progress(bytes);
          for await (const chunk of response) {
            transferSignal.throwIfAborted();
            if (bytes + chunk.length > spec.downloadBytes) throw Error('服务器返回的数据超过安装包大小');
            await handle.writeFile(chunk);
            bytes += chunk.length;
            timer.refresh();
            progress(bytes);
          }
        } finally { await handle.close(); }
        if (bytes !== spec.downloadBytes) throw Error('下载提前中断');
        return;
      } finally {
        response?.destroy();
        agent.destroy();
      }
    }
    throw Error('下载重定向次数过多');
  } catch (error) {
    if (stall.signal.aborted) throw stall.signal.reason;
    throw error;
  } finally { clearTimeout(timer); }
}

export async function downloadArchive(spec, file, signal, update, {idleMs = 45000, retryMs = 1500} = {}) {
  const url = new URL(spec.url);
  if (!(url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === '127.0.0.1')) ||
      !/^[\da-f]{64}$/.test(spec.sha256) || !Number.isSafeInteger(spec.downloadBytes) || spec.downloadBytes < 1)
    throw Error('安装包描述不完整，请重新安装最新版应用。');
  const attempts = 3;
  for (let attempt = 0; attempt < attempts; attempt++) {
    signal.throwIfAborted();
    let offset = await cachedBytes(file);
    if (offset > spec.downloadBytes) { await rm(file); offset = 0; }
    if (offset === spec.downloadBytes) break;
    const prefix = attempt ? '正在重试（' + (attempt + 1) + '/' + attempts + '）。' : '';
    update(offset, prefix + (offset ? '正在连接并续传…' : '正在连接官方下载源…'));
    try {
      await requestArchive(spec, file, offset, attempt, signal, bytes => update(bytes, ''), idleMs);
      break;
    } catch (error) {
      signal.throwIfAborted();
      if (['ENOSPC','EACCES','EPERM','EROFS'].includes(error.code))
        throw Error('无法写入安装包，请检查磁盘空间和目录权限。');
      // Some system errors contain the signed redirect or proxy address.
      const cause = error.code && /^[A-Z0-9_]+$/.test(error.code) ? error.code :
        (/^(HTTP \d{3}|[\u3400-\u9fff]+)/.test(error.message) ? error.message : '网络连接中断');
      if (attempt === attempts - 1) throw Error('官方下载失败（' + cause + '）。可重试，或从官方链接下载后导入。');
      update(await cachedBytes(file), '下载中断（' + cause + '），即将重试…');
      await sleep(retryMs * (attempt + 1), undefined, {signal});
    }
  }
  update(spec.downloadBytes, '', 'verifying');
  await verifyArchive(spec, file, signal);
}
