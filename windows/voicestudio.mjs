import http from 'node:http';
import { Readable } from 'node:stream';
import { adjustVoiceStudioRate } from '../deploy/vps/render-job.mjs';

const models = [
  {id:'voxcpm2', name:'VoxCPM2', languages:'ar my zh da nl en fi fr de el he hi id it ja km ko lo ms no pl pt ru es sw sv tl th tr vi'.split(' ')},
  {id:'confucius4-tts', name:'Confucius4-TTS', languages:'zh en ja ko de fr es id it th pt ru ms vi'.split(' ')},
];
const aliases = new Set('default alloy ash ballad cedar coral echo fable marin nova onyx sage shimmer verse'.split(' '));
const problem = (status, message) => Object.assign(new Error(message), {status});
const validId = id => typeof id === 'string' && /^[a-z0-9][a-z0-9_.-]{0,127}$/i.test(id) && !aliases.has(id.toLowerCase());

export function validateVoiceStudioSettings(input) {
  const model = models.find(entry => entry.id === input?.model);
  if (!model || !validId(input.profile) || !model.languages.includes(input.language))
    throw problem(400, '请在 VoiceStudio 中选择可用模型、参考声音和配音语言。');
  const settings = {model:model.id, profile:input.profile, language:input.language};
  if (input.instructions !== undefined) {
    if (typeof input.instructions !== 'string' || input.instructions.length > 1000)
      throw problem(400, '请将语气描述控制在 1000 字以内。');
    const instructions = input.instructions.trim();
    if (instructions && model.id !== 'voxcpm2') throw problem(400, '此模型不支持语气描述。');
    if (instructions) settings.instructions = instructions;
  }
  return settings;
}

function profileRecord(row) {
  if (!validId(row?.id) || typeof row.name !== 'string' || !row.name.trim() ||
      typeof row.audio_url !== 'string' || !row.audio_url) return null;
  return {id:row.id, name:row.name, language:typeof row.language === 'string' ? row.language : ''};
}

export function createVoiceStudio({port = 3900, apiKey = ''} = {}) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw problem(400, 'VoiceStudio 端口必须在 1 到 65535 之间。');
  if (typeof apiKey !== 'string' || apiKey.length > 4096 || /[^\x21-\x7e]/.test(apiKey))
    throw problem(400, 'VoiceStudio 密钥格式无效。');

  // Native loopback HTTP avoids proxy settings, redirects, and fetch's fixed
  // five-minute wait for headers during a cold model download.
  async function call(path, signal, {body, audio = false} = {}) {
    const timeout = AbortSignal.timeout(audio ? 30 * 60_000 : body ? 5 * 60_000 : 10_000);
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
    combined.throwIfAborted();
    const headers = apiKey ? {Authorization:'Bearer ' + apiKey} : {};
    let content;
    if (body instanceof FormData) {
      const multipart = new Response(body);
      headers['Content-Type'] = multipart.headers.get('Content-Type');
      content = Readable.fromWeb(multipart.body);
    } else if (body) {
      content = Buffer.from(JSON.stringify(body));
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = content.length;
    }
    try {
      const response = await new Promise((resolve, reject) => {
        const req = http.request({hostname:'127.0.0.1', port, path, headers,
          method:body ? 'POST' : 'GET', signal:combined}, resolve);
        req.once('error', reject);
        if (content instanceof Readable) {
          req.once('close', () => content.destroy());
          content.once('error', err => req.destroy(err));
          content.pipe(req);
        } else req.end(content);
      });
      const success = response.statusCode >= 200 && response.statusCode < 300;
      const limit = success ? (audio ? 64 * 1024 ** 2 : 8 * 1024 ** 2) : 64 * 1024;
      const chunks = [];
      let length = 0;
      for await (const chunk of response) {
        length += chunk.length;
        if (length > limit) throw problem(502, 'VoiceStudio 返回的数据过大。');
        chunks.push(chunk);
      }
      const bytes = Buffer.concat(chunks, length);
      if (!success) {
        let info;
        try { info = JSON.parse(bytes.toString()); } catch {}
        const status = response.statusCode;
        if (status === 403 && (info?.error?.code === 'model_licence_not_accepted' ||
            /li[cs]en[cs]e/i.test(JSON.stringify(info || {}))))
          throw problem(403, '请先在 VoiceStudio 模型目录中确认所选模型的使用许可。');
        if (status === 401 || status === 403) throw problem(status, 'VoiceStudio 拒绝访问，请检查本地 API 密钥或授权设置。');
        if (status === 404 && path.startsWith('/profiles/'))
          throw problem(409, '所选 VoiceStudio 参考声音已删除，请重新选择。');
        if (status === 429 || status === 503) throw problem(503, 'VoiceStudio 正忙或模型尚未就绪，请稍后重试。');
        if (info?.error?.code === 'model_not_available' || info?.error?.code === 'model_not_found')
          throw problem(409, '所选模型当前不可用，请在 VoiceStudio 中检查安装状态。');
        if (status === 422 || status === 415 || status === 400)
          throw problem(400, 'VoiceStudio 拒绝了输入，请检查所选模型、参考音频和配音语言。');
        throw problem(502, 'VoiceStudio 请求失败（HTTP ' + status + '），请查看 VoiceStudio 日志。');
      }
      if (audio) {
        if (!/^audio\/(?:x-)?wav(?:e)?(?:;|$)/i.test(response.headers['content-type'] || ''))
          throw problem(502, 'VoiceStudio 未返回 WAV 音频。');
        return bytes;
      }
      try { return JSON.parse(bytes.toString()); }
      catch { throw problem(502, '本机服务返回的格式无效，请检查 VoiceStudio 的端口。'); }
    } catch (error) {
      signal?.throwIfAborted();
      if (timeout.aborted) throw problem(504, '等待 VoiceStudio 超时，请检查模型是否已就绪。');
      if (error.status) throw error;
      throw problem(503, '无法连接本机 VoiceStudio，请打开 VoiceStudio 并检查端口。');
    }
  }

  return {
    async catalog(signal) {
      const [available, records] = await Promise.all([call('/v1/models', signal), call('/profiles', signal)]);
      if (!Array.isArray(available?.data) || !Array.isArray(records)) throw problem(502, '无法识别 VoiceStudio 的模型或声音列表。');
      return {
        models:models.filter(model => available.data.some(entry => entry?.id === model.id &&
          entry.voicestudio?.kind === 'tts' && entry.voicestudio.alias_for_active_engine === false)),
        profiles:records.map(profileRecord).filter(Boolean),
      };
    },
    async importProfile(form, signal) {
      const record = profileRecord(await call('/profiles', signal, {body:form}));
      if (!record) throw problem(502, 'VoiceStudio 未返回可用的参考声音，请刷新声音列表。');
      return record;
    },
    async synthesize(input, signal) {
      const {model,profile,language,instructions} = validateVoiceStudioSettings(input);
      const {text,rate = 0} = input;
      if (typeof text !== 'string' || !text.trim() || Array.from(text).length > 1000 ||
          !Number.isInteger(rate) || rate < -50 || rate > 100)
        throw problem(400, '请检查配音文字和语速，单次合成限 1000 字。');
      // /v1/audio/speech treats an unknown profile ID as an engine preset.
      // Recheck the saved reference when a queued subtitle actually runs.
      const current = profileRecord(await call('/profiles/' + encodeURIComponent(profile), signal));
      if (current?.id !== profile) throw problem(409, '所选 VoiceStudio 声音缺少参考音频，请重新选择。');
      const wave = await call('/v1/audio/speech', signal, {audio:true, body:{
        model, voice:profile, language, instructions, input:text, response_format:'wav',
      }});
      let adjusted;
      try { adjusted = adjustVoiceStudioRate(wave, rate); }
      catch { throw problem(502, 'VoiceStudio 返回的 WAV 音频无法读取。'); }
      return new Response(adjusted, {headers:{'Content-Type':'audio/wav','Cache-Control':'no-store'}});
    },
  };
}
