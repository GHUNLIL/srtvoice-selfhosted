function characterParts(text){
  const chunks=[];
  const maxLength=240;
  let current=[];
  for(const phrase of text.match(/[^。！？、，,.!?]+[。！？、，,.!?]*|[。！？、，,.!?]+/gu) || []){
    const chars=Array.from(phrase);
    if(current.length && current.length+chars.length>maxLength){
      chunks.push(current.join(''));
      current=[];
    }
    for(let i=0;i<chars.length;i+=maxLength){
      const fragment=chars.slice(i,i+maxLength);
      if(fragment.length===maxLength)chunks.push(fragment.join(''));
      else current.push(...fragment);
    }
  }
  if(current.length)chunks.push(current.join(''));
  return chunks.filter(part=>part.trim());
}
async function onlineSpeech(text,settings,signal){
  const channels=[];
  for(const part of characterParts(text)){
    const timeout = {voicestudio:900000, aivis:300000}[settings.engine] || 90000;
    const requestSignal=AbortSignal.any([signal,AbortSignal.timeout(timeout)]);
    const body={text:part,rate:settings.rate,engine:settings.engine,style:settings.style};
    if (settings.engine === 'voicestudio') {
      Object.assign(body, {model:settings.model, profile:settings.profile, language:settings.language});
      if (settings.instructions) body.instructions = settings.instructions;
    }
    const res=await fetch('/api/character-tts',{method:'POST',signal:requestSignal,
      headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    if(!res.ok){
      const error=await res.json().catch(()=>({}));
      throw new Error(error.error || '音色合成失败（状态码 '+res.status+'）。');
    }
    const context=new OfflineAudioContext(1,1,SAMPLE_RATE);
    const decoded=await context.decodeAudioData(await res.arrayBuffer());
    channels.push(Int16Array.from(decoded.getChannelData(0),v=>Math.round(Math.max(-1,Math.min(1,v))*32767)));
  }
  const samples=new Int16Array(channels.reduce((sum,chunk)=>sum+chunk.length,0));
  let offset=0;
  for(const channel of channels){samples.set(channel,offset);offset+=channel.length;}
  return samples;
}

const voiceSelect = byId('voiceSelect');
const voiceSearch = byId('voiceSearch');
const genderFilter = byId('genderFilter');
const engineFilter = byId('engineFilter');
let voices = new Map();
let preferredVoiceKey = '';
let catalogRequest;
let desktopPicker;

function selectedVoice() {
  if (desktopPicker && engineFilter.value === desktopPicker.id) return desktopPicker.current();
  return voices.get(voiceSelect.value);
}

function selectedTerms(character, style) {
  return {credit:style.credit ?? character.credit, note:character.note, terms:character.terms};
}

function selectedExample() {
  const voice = selectedVoice();
  return {name:voice.name, text:voice.example || '窓を開けると、遠くの丘まで見えます。今日は歩いて出かけましょう。'};
}

function updateActionButtons() {
  const ready = !converting && !!selectedVoice();
  byId('sampleBtn').disabled = !ready;
  byId('submitBtn').disabled = !ready || !byId('srtFiles').files.length;
}

function showSelectedVoice() {
  const voice = selectedVoice();
  const terms = byId('voiceTerms');
  terms.replaceChildren();
  byId('characterCredit').hidden = !voice?.character;
  if (voice?.character) renderVoiceTerms(terms,selectedTerms(voice.character,voice.style));
  updateActionButtons();
  document.dispatchEvent(new Event('voicechange'));
}

function normalized(value) {
  return value.normalize('NFKC').trim().toLowerCase();
}

function filterVoices() {
  if (desktopPicker) {
    const external = engineFilter.value === desktopPicker.id;
    byId('presetVoiceFields').hidden = external;
    genderFilter.parentElement.hidden = external;
    desktopPicker.panel.hidden = !external;
    if (external) { showSelectedVoice(); return; }
  }
  const previous = voiceSelect.value;
  const query = normalized(voiceSearch.value);
  const words = query ? query.split(/\s+/) : [];
  const matches = Array.from(voices.values()).filter(voice =>
    (!genderFilter.value || voice.gender === genderFilter.value) &&
    (!engineFilter.value || voice.engine === engineFilter.value) &&
    words.every(word => voice.searchText.includes(word))
  );
  const options = matches.map(voice => new Option(voice.label,voice.key));
  const emptyMessage = voices.size ? '没有匹配音色，请调整筛选条件' : '暂无可用音色';
  voiceSelect.replaceChildren(...(options.length ? options : [new Option(emptyMessage,'')]));
  voiceSelect.disabled = !matches.length;
  if (matches.some(voice => voice.key === preferredVoiceKey)) voiceSelect.value = preferredVoiceKey;
  else if (matches.some(voice => voice.key === previous)) voiceSelect.value = previous;
  byId('voiceCount').textContent = matches.length === voices.size ? '共 ' + voices.size + ' 种' : matches.length + ' / ' + voices.size + ' 种';
  showSelectedVoice();
}

function showCatalog(engines) {
  const previousEngine = engineFilter.value;
  const options = [new Option(desktopPicker ? '全部预设引擎' : '全部引擎','')];
  const entries = [];
  for (const id of ['aivis','voicevox','nemo','kokoro']) {
    const engine = engines.find(item => item.id === id);
    if (!engine?.characters.length) continue;
    const engineName = engineNameZh(id,engine.name);
    options.push(new Option(engineName,id));
    for (const character of engine.characters) {
      const characterName = voiceNameZh(id,character.name);
      for (const style of character.styles) {
        const styleName = styleNameZh(style.name);
        const gender = voiceGender(id,character.name,characterName,style);
        const name = [engineName,characterName,styleName].join(' · ');
        const label = [characterName,styleName,gender,engineName].join(' · ');
        entries.push({
          key:id+':'+style.id, engine:id, character, style, gender, label, name,
          searchText:normalized([label,character.name,style.name,engine.name].join(' '))
        });
      }
    }
  }
  if (desktopPicker) options.push(new Option(desktopPicker.name,desktopPicker.id));
  voices = new Map(entries.map(voice => [voice.key,voice]));
  engineFilter.replaceChildren(...options);
  if (options.some(option => option.value === previousEngine)) engineFilter.value = previousEngine;
  for (const control of [engineFilter,genderFilter,voiceSearch]) control.disabled = !entries.length;
  if (desktopPicker) engineFilter.disabled = false;
  filterVoices();
}

async function loadCharacterCatalog() {
  catalogRequest?.abort();
  const request = new AbortController();
  catalogRequest = request;
  const retry = byId('retryCatalog');
  const note = byId('catalogNote');
  retry.hidden = true;
  note.textContent = '正在载入音色…';
  try {
    const response = await fetch('/api/character-voices',{
      signal:AbortSignal.any([request.signal,AbortSignal.timeout(15000)]), cache:'no-store'
    });
    if (!response.ok) throw new Error();
    const {engines,unavailable=[]} = await response.json();
    if (request.signal.aborted) return;
    showCatalog(engines);
    note.textContent = voices.size ? '' : '配音引擎暂不可用。';
    if (unavailable.length) {
      const names = unavailable.map(name => engineNameZh(legacyEngines[name],name));
      note.textContent = '暂未载入：' + names.join('、') + '。';
    }
    retry.hidden = voices.size > 0 && !unavailable.length;
  } catch {
    if (request.signal.aborted) return;
    if (!voices.size) showCatalog([]);
    note.textContent = '暂时无法读取音色目录。';
    retry.hidden = false;
  }
}

voiceSelect.addEventListener('change',() => {
  preferredVoiceKey = voiceSelect.value;
  showSelectedVoice();
});
voiceSearch.addEventListener('input',filterVoices);
engineFilter.addEventListener('change',filterVoices);
genderFilter.addEventListener('change',filterVoices);
byId('retryCatalog').addEventListener('click',loadCharacterCatalog);
loadCharacterCatalog();
