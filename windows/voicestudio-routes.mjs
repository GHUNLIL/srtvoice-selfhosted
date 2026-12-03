import { spawn } from 'node:child_process';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { createVoiceStudio, validateVoiceStudioSettings } from './voicestudio.mjs';

function fail(status, message) {
  throw Object.assign(new Error(message), {status});
}

async function launchInstalledStudio() {
  if (process.platform !== 'win32') fail(409, '请打开本机 VoiceStudio，然后点击连接。');
  const programs = [process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Programs'), process.env.ProgramFiles].filter(Boolean);
  for (const folder of programs) {
    for (const name of ['VoiceStudio', 'voicestudio-electron']) {
      const exe = join(folder, name, 'VoiceStudio.exe');
      if (!(await stat(exe).catch(() => null))?.isFile()) continue;
      const app = spawn(exe, [], {cwd:join(folder, name), detached:true, stdio:'ignore'});
      await new Promise((resolve, reject) => {
        app.once('spawn', resolve);
        app.once('error', () => reject(Object.assign(new Error('启动失败，请从开始菜单打开 VoiceStudio。'), {status:409})));
      });
      app.unref();
      return Response.json({message:'已打开 VoiceStudio，等它就绪后点击「连接并保存」。'});
    }
  }
  fail(404, '未在常用位置找到 VoiceStudio。已安装请从开始菜单打开，再点击连接。');
}

export function desktopVoiceStudio(db) {
  db.prepare('CREATE TABLE IF NOT EXISTS voice_studio_connection(id INTEGER PRIMARY KEY CHECK(id=1), port INTEGER NOT NULL, api_key TEXT NOT NULL)').run();
  let saved = db.prepare('SELECT port,api_key AS apiKey FROM voice_studio_connection WHERE id=1').first();
  let client = saved ? createVoiceStudio(saved) : undefined;
  let revision = 0;
  const summary = () => ({enabled:!!saved, port:saved?.port ?? 3900, hasApiKey:!!saved?.apiKey});

  function requireClient() {
    if (!client) fail(409, '请先在引擎管理中连接本机 VoiceStudio。');
    return client;
  }

  return {
    async connection(request, signal) {
      const path = new URL(request.url).pathname;
      if (path === '/api/voicestudio/launch' && request.method === 'POST') return launchInstalledStudio();
      if (path.endsWith('/catalog') && request.method === 'GET') {
        const connection = summary();
        const catalog = await requireClient().catalog(signal);
        return Response.json({...connection, ...catalog});
      }
      if (path !== '/api/voicestudio') fail(405, '请求方式无效。');
      if (request.method === 'GET') return Response.json(summary());
      if (request.method !== 'POST') fail(405, '请求方式无效。');
      const data = await request.json().catch(() => fail(400, '连接配置格式无效。'));
      if (!Number.isInteger(data?.port) || data.port < 1 || data.port > 65535)
        fail(400, '请输入 1 到 65535 的本机服务端口。');
      const apiKey = data.apiKey === undefined ? (saved?.port === data.port ? saved.apiKey : '') : data.apiKey;
      if (typeof apiKey !== 'string' || /[^\x21-\x7e]/.test(apiKey) || apiKey.length > 4096)
        fail(400, 'API 密钥格式无效。');
      const next = {port:data.port, apiKey};
      const nextClient = createVoiceStudio(next);
      const current = ++revision;
      const catalog = await nextClient.catalog(signal);
      signal.throwIfAborted();
      if (current !== revision) fail(409, '连接设置已更新，请刷新。');
      db.prepare('INSERT OR REPLACE INTO voice_studio_connection(id,port,api_key) VALUES(1,?,?)').bind(next.port, next.apiKey).run();
      saved = next;
      client = nextClient;
      return Response.json({...summary(), ...catalog});
    },

    async importProfile(request, signal) {
      const active = requireClient();
      const body = await request.formData().catch(() => fail(400, '无法读取参考声音文件。'));
      const wav = body.get('ref_audio');
      const name = body.get('name');
      const language = body.get('language') || 'ja';
      const transcript = body.get('ref_text') || '';
      if (typeof name !== 'string' || !name.trim() || name.trim().length > 120)
        fail(400, '请为参考声音填写 1 到 120 个字符的名称。');
      if (!(wav instanceof Blob) || wav.size < 44 || wav.size > 20 * 1024 * 1024)
        fail(400, '请选择 20 MiB 以内的 WAV 参考声音。');
      const head = Buffer.from(await wav.slice(0,12).arrayBuffer());
      if (head.toString('ascii',0,4) !== 'RIFF' || head.toString('ascii',8,12) !== 'WAVE')
        fail(400, '所选文件不是 WAV 音频。');
      if (typeof language !== 'string' || !/^[a-z]{2}$/.test(language) ||
          typeof transcript !== 'string' || transcript.length > 4000) fail(400, '参考声音的语言或文本无效。');
      const form = new FormData();
      form.set('kind', 'clone');
      form.set('name', name.trim());
      form.set('ref_audio', wav, 'reference.wav');
      form.set('language', language);
      if (transcript) form.set('ref_text', transcript);
      const profile = await active.importProfile(form, signal);
      return Response.json({profile}, {status:201});
    },

    settings(input) {
      requireClient();
      return {engine:'voicestudio', ...validateVoiceStudioSettings(input), port:saved.port};
    },

    synthesize(params, signal) {
      const active = requireClient();
      if (params.port !== saved.port) fail(409, '此任务使用的 VoiceStudio 端口已更改，请重新选择参考声音并提交。');
      return active.synthesize(params, signal);
    },
  };
}
