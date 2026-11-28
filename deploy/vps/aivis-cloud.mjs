import { cloudCatalog } from './cloud-catalog.mjs';
import { problem } from '../../worker/accounts.mjs';

const api = 'https://api.aivis-project.com/v1';
const cacheMs = 60000;

export function createAivisCloud(env) {
  const mode = env.AIVIS_MODE || 'local';
  if (mode === 'local') return;
  if (mode !== 'cloud') throw new Error('AIVIS_MODE must be local or cloud.');
  const key = env.AIVIS_CLOUD_KEY?.trim();
  if (!key) throw new Error('AIVIS_CLOUD_KEY is required in cloud mode.');

  const lookup = new Map();
  const speakers = cloudCatalog.map(([model, version, uuid, name, entries]) => {
    const styles = entries.map(([id, local, name]) => {
      lookup.set(id, { model, version, uuid, local, name });
      return { id, name };
    });
    return { speaker_uuid:uuid, name, version, styles };
  });
  const verified = new Map();
  async function verifyRevision(voice, signal) {
    if (verified.get(voice.model) > Date.now()) return;
    let info;
    try {
      const response = await fetch(api + '/aivm-models/' + voice.model, {
        signal:AbortSignal.any([signal, AbortSignal.timeout(10000)]), redirect:'error'
      });
      if (!response.ok) { await response.body?.cancel(); throw Error(); }
      info = await response.json();
    } catch {
      problem(503, '暂时无法核对云端音色的版本，请稍后重试。');
    }
    // The cloud synthesis API accepts a model UUID but offers no revision selector.
    const speaker = info?.speakers?.find(item => item.aivm_speaker_uuid === voice.uuid);
    const modelRow = cloudCatalog.find(row => row[0] === voice.model);
    if (info?.aivm_model_uuid !== voice.model || info.visibility !== 'Public' ||
        !info.model_files?.length || !info.model_files.every(file => file.version === voice.version) ||
        !modelRow[4].every(([, local, name]) => speaker?.styles?.some(style => style.local_id === local && style.name === name))) {
      problem(503, '云端模型版本或音色清单已更新，需要重新核对。');
    }
    verified.set(voice.model, Date.now() + cacheMs);
  }

  async function synthesize(style, text, rate, signal) {
    const voice = lookup.get(style);
    if (!voice) problem(400, '所选风格不在云端配音目录中。');
    if (typeof text !== 'string' || !text.trim() || Array.from(text).length > 1000 ||
        !Number.isInteger(rate) || rate < -50 || rate > 100) problem(400, '配音文字或语速无效。');
    signal.throwIfAborted();
    await verifyRevision(voice, signal);
    let response;
    try {
      response = await fetch(api + '/tts/synthesize', {
        method:'POST', redirect:'error', signal:AbortSignal.any([signal, AbortSignal.timeout(90000)]),
        headers:{Authorization:'Bearer ' + key, 'Content-Type':'application/json'},
        body:JSON.stringify({ model_uuid:voice.model, speaker_uuid:voice.uuid, style_id:voice.local,
          text, use_ssml:false, speaking_rate:1 + rate/100, leading_silence_seconds:0,
          trailing_silence_seconds:0, output_format:'wav', output_sampling_rate:24000 })
      });
    } catch {
      problem(503, '暂时无法连接艾维斯云端语音。');
    }
    if (!response.ok || !/^(audio\/(x-)?wav(e)?|application\/octet-stream)(;|$)/i.test(response.headers.get('Content-Type') || '')) {
      await response.body?.cancel();
      if (response.status === 401 || response.status === 403) problem(503, '云端语音密钥无效或权限不足，请联系管理员。');
      if (response.status === 402) problem(503, '云端语音额度不足，请联系管理员。');
      if (response.status === 429) problem(429, '云端配音请求较多，请稍后再试。');
      problem(502, '云端语音未能生成音频，请稍后再试。');
    }
    return new Response(response.body, {headers:{'Content-Type':'audio/wav', 'Cache-Control':'no-store'}});
  }
  return { speakers, synthesize };
}
