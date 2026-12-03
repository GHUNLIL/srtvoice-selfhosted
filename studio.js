'use strict';

const SAMPLE_RATE = 22050;

function subtitleText(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] === 255 && bytes[1] === 254) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 254 && bytes[1] === 255) return new TextDecoder('utf-16be').decode(bytes);
  try { return new TextDecoder('utf-8', {fatal: true}).decode(bytes); }
  catch { return new TextDecoder('gb18030').decode(bytes); }
}

function trimNarrationEdges(source) {
  // Limit trimming to near-digital silence from TTS. Leave a margin for soft consonants.
  const limit = Math.round(SAMPLE_RATE*.125), margin = Math.round(SAMPLE_RATE*.008);
  let first = 0, last = source.length;
  while (first < limit && first < last && Math.abs(source[first]) <= 17) first++;
  while (last > source.length-limit && last > first && Math.abs(source[last-1]) <= 17) last--;
  return source.subarray(Math.max(0,first-margin), Math.min(source.length,last+margin));
}

// Estimate a representative voiced pitch for the Hz offset shown by the UI.
function basePitch(input) {
  const periods = [];
  const stride = Math.max(512, Math.floor(input.length / 20));
  for (let i = 0; i + 800 < input.length; i += stride) {
    let best = 0.65, period = 0;
    for (let lag = 55; lag < 300; lag++) {
      let cross = 0, a = 1, b = 1;
      for (let j = 0; j < 480; j += 4) {
        const x = input[i+j], y = input[i+j+lag];
        cross += x*y; a += x*x; b += y*y;
      }
      const score = cross / Math.sqrt(a*b) - lag * 0.00018;
      if (score > best) { best = score; period = lag; }
    }
    if (period) periods.push(SAMPLE_RATE / period);
  }
  periods.sort((a,b) => a-b);
  return periods[Math.floor(periods.length / 2)] || 165;
}

function resample(source, ratio) {
  const result = new Int16Array(Math.max(1, Math.round(source.length / ratio)));
  for (let i = 0; i < result.length; i++) {
    const pos = Math.min(i * ratio, source.length - 1);
    const left = Math.floor(pos);
    result[i] = source[left] + (pos-left) * (source[Math.min(left+1,source.length-1)]-source[left]);
  }
  return result;
}

// Waveform-similarity overlap-add keeps speech pitch stable as duration changes.
function fitDuration(source, length) {
  if (source.length === length) return source;
  const hop = Math.min(330, Math.floor(Math.min(source.length, length) / 4));
  if (hop < 8) return resample(source, source.length / length);
  const result = new Int16Array(length);
  result.set(source.subarray(0, hop*2));
  for (let out = hop; out < length; out += hop) {
    const count = Math.min(hop*2, length-out);
    const expected = Math.round(out * (source.length - hop*2) / (length-hop*2));
    const center = Math.min(source.length - count, expected);
    let best = center, score = -Infinity;
    const low = Math.max(0, center - 145), high = Math.min(source.length-count, center+145);
    for (let pos = low; pos <= high; pos += 3) {
      let dot = 0, power = 1;
      for (let j = 0; j < Math.min(count,hop); j += 5) {
        dot += result[out+j]*source[pos+j];
        power += source[pos+j]*source[pos+j];
      }
      const similarity = dot / Math.sqrt(power);
      if (similarity > score) { best = pos; score = similarity; }
    }
    for (let j = 0; j < count; j++) {
      const blend = Math.min(j / hop, 1);
      result[out+j] = result[out+j]*(1-blend) + source[best+j]*blend;
    }
  }
  return result;
}

class WaveTimeline {
  constructor() { this.pages = new Map(); this.length = 0; this.speechEnd = 0; }
  add(cue, source, settings) {
    const duration = cue.end - cue.start;
    if (settings.smart) {
      source = trimNarrationEdges(source);
      if (source.length > duration*2) throw new Error('第 ' + cue.n + ' 条字幕附近的旁白来不及读完，请缩短文字或延长时间。');
    }
    const start = settings.natural ? Math.max(cue.start,this.speechEnd) : cue.start;
    const length = settings.natural ? source.length : settings.stretch ? duration : Math.min(duration, source.length);
    if (start + length > SAMPLE_RATE * 3600 * 6) throw new Error('自然语速配音超过 6 小时，请拆分字幕。');
    if (settings.pitch) {
      const base = basePitch(source);
      source = resample(source, Math.max(0.35, (base + settings.pitch) / base));
    }
    const clip = fitDuration(source, length);
    const gain = 1 + settings.volume / 100;
    for (let i = 0; i < length;) {
      const time = start + i;
      const index = Math.floor(time / SAMPLE_RATE);
      const offset = time % SAMPLE_RATE;
      if (!this.pages.has(index)) this.pages.set(index, new Int16Array(SAMPLE_RATE));
      const page = this.pages.get(index);
      const count = Math.min(SAMPLE_RATE-offset, length-i);
      for (let j = 0; j < count; j++) {
        page[offset+j] = Math.max(-32768, Math.min(32767, page[offset+j] + gain*clip[i+j]));
      }
      i += count;
    }
    this.speechEnd = start + length;
    this.length = Math.max(this.length, cue.end, this.speechEnd);
  }
  wav() {
    const header = new ArrayBuffer(44);
    const v = new DataView(header);
    v.setUint32(0,0x52494646); v.setUint32(4,36+this.length*2,true);
    v.setUint32(8,0x57415645); v.setUint32(12,0x666d7420);
    v.setUint32(16,16,true); v.setUint16(20,1,true); v.setUint16(22,1,true);
    v.setUint32(24,SAMPLE_RATE,true); v.setUint32(28,SAMPLE_RATE*2,true);
    v.setUint16(32,2,true); v.setUint16(34,16,true); v.setUint32(36,0x64617461);
    v.setUint32(40,this.length*2,true);
    const parts = [header], silence = new Int16Array(SAMPLE_RATE);
    for (let start = 0; start < this.length; start += SAMPLE_RATE) {
      const page = this.pages.get(start / SAMPLE_RATE) || silence;
      parts.push(page.subarray(0, this.length-start));
    }
    return new Blob(parts, {type:'audio/wav'});
  }
}

const byId = id => document.getElementById(id);
let converting = false;
byId('srtFiles').addEventListener('change',event=>{
  const files=event.target.files;
  byId('fileSelection').textContent=files.length>1?'已选 '+files.length+' 个文件':files[0]?.name || '尚未选择';
  updateActionButtons();
});
function updateValue(id, output, unit, signed) {
  const value = Number(byId(id).value);
  byId(output).textContent = (signed && value >= 0 ? '+' : '') + value + unit;
}
function resetAdjustments() {
  for (const id of ['rateSlider','pitchSlider','volumeSlider']) {
    const slider = byId(id);
    slider.value = slider.defaultValue;
    slider.dispatchEvent(new Event('input'));
  }
}
function toggleAutoDl() {
  try { localStorage.setItem('autoDownload', byId('autoDlToggle').checked); } catch {}
}
function notice(text) {
  byId('notice').textContent = text;
  byId('notice').hidden = !text;
}

function element(tag, cls, label) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (label) node.textContent = label;
  return node;
}

const legacyEngines = {'AivisSpeech':'aivis','VOICEVOX':'voicevox','VOICEVOX Nemo':'nemo','Kokoro-82M':'kokoro'};
function historyVoiceLabel(label) {
  if(!label) return '';
  const [engine,role,style]=label.split(' · ');
  const id=legacyEngines[engine];
  return id && role && style ? [engineNameZh(id,engine),voiceNameZh(id,role),styleNameZh(style)].join(' · ') : label;
}
function renderVoiceTerms(parent, character){
  if(character.credit) parent.append('发布署名（请保留原文）· '+character.credit+'。 ');
  if(character.note) parent.append(character.note+' ');
  if(!/^https?:\/\//i.test(character.terms || '')) return;
  const link=document.createElement('a');
  link.href=character.terms;
  link.target='_blank';
  link.rel='noopener noreferrer';
  link.textContent='音色使用条款';
  parent.append(link);
}

function currentSettings() {
  const voice = selectedVoice();
  if (!voice) throw new Error('请先选择音色。');
  const mode = byId('speedModeSelect').value;
  return {
    engine: voice.engine, voiceLabel: voice.name,
    ...(voice.settings || {style: voice.style.id, voiceVersion: voice.character.version,
      voiceTerms: selectedTerms(voice.character, voice.style)}),
    natural: mode === 'natural', stretch: mode === '加速和减速', smart: mode === 'smart',
    rate: Number(byId('rateSlider').value), pitch: Number(byId('pitchSlider').value),
    volume: Number(byId('volumeSlider').value)
  };
}

let sampleController, sampleUrl;
function resetSample() {
  sampleController?.abort();
  const player = byId('sampleAudio');
  if (sampleUrl) {
    player.pause();
    player.removeAttribute('src');
    player.load();
    URL.revokeObjectURL(sampleUrl);
    sampleUrl = undefined;
  }
  player.hidden = true;
}

async function previewVoice() {
  resetSample();
  const controller = new AbortController();
  sampleController = controller;
  const button = byId('sampleBtn');
  button.textContent = '正在生成试听…';
  notice('');
  try {
    const settings = currentSettings();
    const samples = await onlineSpeech(selectedExample().text, settings, controller.signal);
    controller.signal.throwIfAborted();
    const timeline = new WaveTimeline();
    timeline.add({ start: 0, end: 5 * SAMPLE_RATE, n: 1 }, samples, settings);
    const player = byId('sampleAudio');
    sampleUrl = URL.createObjectURL(timeline.wav());
    player.src = sampleUrl;
    player.hidden = false;
    await player.play().catch(() => {});
  } catch (error) {
    if (!controller.signal.aborted) notice(error.message);
  } finally {
    if (sampleController === controller) button.textContent = '试听当前设置';
  }
}

document.addEventListener('voicechange', resetSample);
for (const id of ['rateSlider', 'pitchSlider', 'volumeSlider', 'speedModeSelect']) {
  byId(id).addEventListener('input', resetSample);
}
try { byId('autoDlToggle').checked = localStorage.getItem('autoDownload') === 'true'; } catch {}
