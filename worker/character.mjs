import {json,problem} from './accounts.mjs';
import {voicePolicies} from './voice-policies.mjs';

const characterEngines = [
  {id:'voicevox', name:'VOICEVOX', urlKey:'VOICEVOX_URL'},
  {id:'nemo', name:'VOICEVOX Nemo', urlKey:'NEMO_URL'},
  {id:'aivis', name:'AivisSpeech', urlKey:'AIVIS_URL'},
  {id:'kokoro', name:'Kokoro-82M', urlKey:'KOKORO_URL'}
];
// Cache only successfully validated catalogs.
const speakerCache = new Map();

async function engineFetch(engine, env, path, {method='GET', params, body, timeout=60000, signal}={}) {
  const endpoint = new URL(env[engine.urlKey].replace(/\/+$/, '') + '/' + path);
  endpoint.search = new URLSearchParams(params).toString();
  const headers = new Headers();
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  if (env.CHARACTER_ORIGIN_TOKEN) {
    const local = endpoint.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(endpoint.hostname);
    if (endpoint.protocol !== 'https:' && !local) problem(503, '配音引擎需要安全连接。');
    headers.set('Authorization', 'Bearer ' + env.CHARACTER_ORIGIN_TOKEN);
  }
  if (endpoint.protocol === 'https:' && env.CF_ACCESS_CLIENT_ID && env.CF_ACCESS_CLIENT_SECRET) {
    headers.set('CF-Access-Client-Id', env.CF_ACCESS_CLIENT_ID);
    headers.set('CF-Access-Client-Secret', env.CF_ACCESS_CLIENT_SECRET);
  }
  const deadline = AbortSignal.timeout(timeout);
  let res;
  try {
    res = await fetch(endpoint, {
      method, headers, redirect:'manual', body:body === undefined ? undefined : JSON.stringify(body),
      signal:signal ? AbortSignal.any([signal, deadline]) : deadline
    });
  } catch {
    problem(503, '暂时无法连接配音引擎，请稍后重试。');
  }
  if (!res.ok) {
    await res.body?.cancel();
    problem(502, '配音引擎请求失败（状态码 ' + res.status + '）。');
  }
  return res;
}

async function loadSpeakers(engine, env, signal, useCached) {
  const base = env[engine.urlKey];
  const cacheKey = engine.id;
  const saved = speakerCache.get(cacheKey);
  if (useCached && saved?.base === base && saved.expires > Date.now()) return saved.characters;
  try {
    const catalog = engine.id === 'aivis' && (env.aivisCloud || env.aivisCache);
    const speakers = catalog
      ? catalog.speakers
      : await (await engineFetch(engine, env, 'speakers', {timeout:10000, signal})).json();
    const characters = [];
    for (const speaker of speakers) {
      if (typeof speaker.name !== 'string' || !Array.isArray(speaker.styles)) continue;
      const policy = voicePolicies[engine.id]?.[speaker.speaker_uuid];
      if (!policy) continue;
      let version = speaker.version;
      if (engine.id === 'voicevox' && env.voicevoxVersions) {
        // Official VVMs may give a speaker separate talk and singing revisions.
        // Use the reviewed merge order only when the live identity and styles match.
        const known = env.voicevoxVersions[speaker.speaker_uuid];
        if (!known || known.name !== speaker.name || Object.keys(known.styles).length !== speaker.styles.length) continue;
        const matches = speaker.styles.every(style => {
          const expected = known.styles[style.id];
          return expected && expected[0] === style.name && expected[1] === (style.type ?? 'talk');
        });
        if (!matches || new Set(speaker.styles.map(style => style.id)).size !== speaker.styles.length) continue;
        version = known.version;
      }
      if (policy.version && policy.version !== version) continue;
      const styles = speaker.styles
        .filter(s => policy.styles.includes(s.id) && (s.type == null || s.type === 'talk' || s.type === 'streaming_talk') && typeof s.name === 'string')
        .map(({id,name}) => ({id,name,
          ...(policy.styleCredits?.[id] && {credit:policy.styleCredits[id]})
        }));
      if (styles.length) characters.push({name:speaker.name, uuid:speaker.speaker_uuid, version, styles,
        credit:policy.credit, terms:policy.terms, note:policy.note});
    }
    speakerCache.set(cacheKey, {base, characters, expires:Date.now()+60000});
    return characters;
  } catch (error) {
    speakerCache.delete(cacheKey);
    if (error.status) throw error;
    problem(502, '配音引擎返回了无效的音色清单。');
  }
}

export async function characterVoices(env, signal) {
  const configured = characterEngines.filter(engine => env[engine.urlKey]);
  const available = await Promise.allSettled(configured.map(async engine => ({
    id:engine.id, name:engine.name, characters:await loadSpeakers(engine, env, signal, false)
  })));
  const engines = available.filter(result => result.status === 'fulfilled' && result.value.characters.length)
    .map(result => result.value);
  const unavailable = configured.filter((_, i) => available[i].status === 'rejected' || !available[i].value.characters.length)
    .map(engine => engine.name);
  return json({engines, unavailable, ...(env.aivisCache && {onDemandAivis:true})});
}

export async function characterSpeech(env, {engine:id, style, text, rate=0}, signal) {
  const engine = characterEngines.find(candidate => candidate.id === id);
  if (!engine || !Number.isSafeInteger(style) || style < 0 || !Number.isInteger(rate) || rate < -50 || rate > 100 ||
      typeof text !== 'string' || !text.trim() || Array.from(text).length > 1000) {
    problem(400, '请检查引擎、音色和语速，单次合成限 1000 字。');
  }
  if (!env[engine.urlKey]) problem(503, '尚未配置所选配音引擎。');
  const speakers = await loadSpeakers(engine, env, signal, true);
  const selected = speakers.find(s => s.styles.some(item => item.id === style));
  if (!selected) problem(400, '所选角色风格已不可用，请重新选择。');
  if (id === 'aivis' && env.aivisCloud) return env.aivisCloud.synthesize(style,text,rate,signal);
  if (id === 'aivis' && env.withAivisModel) {
    const policy = voicePolicies.aivis[selected.uuid];
    return env.withAivisModel(policy.model, signal, () =>
      synthesize(engine, env, style, text, rate, signal, true));
  }
  return synthesize(engine, env, style, text, rate, signal);
}

async function synthesize(engine, env, style, text, rate, signal, localAivis = false) {
  const params = {speaker:style};
  const response = await engineFetch(engine, env, 'audio_query', {params:{...params,text}, method:'POST', signal});
  let query;
  try { query = await response.json(); } catch { problem(502, '配音引擎未返回有效的语音参数。'); }
  if (!Number.isFinite(query?.speedScale)) problem(502, '配音引擎未返回有效的语速参数。');
  query.speedScale *= 1 + rate / 100;
  signal?.throwIfAborted();
  // An Aivis inference runs on the engine even if the client disconnects.
  // Keep the model locked until its inference responds before serving another model.
  const speech = await engineFetch(engine, env, 'synthesis', {params, method:'POST', body:query, timeout:90000, signal:localAivis ? undefined : signal});
  if (!/^(?:audio\/(?:x-)?wav(?:e)?|application\/octet-stream)(?:;|$)/i.test(speech.headers.get('Content-Type') || '')) {
    await speech.body?.cancel();
    problem(502, '配音引擎未返回所需格式的音频。');
  }
  return new Response(speech.body, {headers:{'Content-Type':'audio/wav','Cache-Control':'no-store'}});
}
