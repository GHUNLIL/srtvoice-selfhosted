function packageSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 ** 2) return (bytes / 1024).toFixed(1) + ' KiB';
  return (bytes / 1024 ** 2).toFixed(1) + ' MiB';
}

async function confirmPackageDownload(title, description) {
  const dialog = document.getElementById('downloadConfirm');
  if (dialog.open) return false;
  document.getElementById('downloadTitle').textContent = title;
  document.getElementById('downloadDescription').textContent = description;
  dialog.returnValue = '';
  const closed = new Promise(resolve => dialog.addEventListener('close', resolve, {once:true}));
  dialog.showModal();
  await closed;
  return dialog.returnValue === 'accept';
}

(() => {
  const list = document.getElementById('enginesList');
  const panel = document.getElementById('enginesPanel');
  const message = document.getElementById('enginesMessage');
  const labels = {
    missing:'尚未安装', installed:'已安装', available:'已连接本机引擎', running:'运行中',
    downloading:'正在下载', importing:'正在导入', verifying:'正在校验安装包', extracting:'正在解压',
    starting:'正在启动', stopping:'正在停止', error:'操作失败'
  };
  const pendingLabels = {install:'正在连接下载源…', import:'正在导入安装包…', start:'正在启动…', stop:'正在停止…'};
  const active = new Set(['downloading','importing','verifying','extracting','starting','stopping']);
  const rows = new Map();
  let timer, loading = false, revision = 0, previousAvailable;

  function later(delay) {
    clearTimeout(timer);
    if (!document.hidden) timer = setTimeout(refresh, delay);
  }

  function render(row) {
    const entry = row.entry;
    const phase = entry.status;
    const received = entry.receivedBytes || 0;
    const total = entry.downloadBytes;
    const transfer = phase === 'downloading' || phase === 'importing';
    const canInstall = phase === 'missing' || (phase === 'error' && !entry.installed);
    row.node.dataset.status = phase;
    let status = labels[phase] || phase;
    if (row.pending && (!active.has(phase) || row.pending === 'stop')) status = pendingLabels[row.pending];
    else if (transfer && total) status += ' · ' + packageSize(received) + ' / ' + packageSize(total) + '（' + Math.floor(received * 100 / total) + '%）';
    else if (canInstall && received && total) status += ' · 已保存 ' + packageSize(received) + ' / ' + packageSize(total);
    row.status.textContent = status;
    row.detail.textContent = row.error || entry.message || '';
    row.progress.hidden = !transfer;
    if (transfer && total) {
      row.progress.max = total;
      row.progress.value = received;
    }
    let action, label;
    if (canInstall) {
      action = 'install';
      label = received ? '继续下载' : phase === 'error' ? '重试下载' : '下载并安装';
    } else if (phase === 'installed' || phase === 'error') {
      action = 'start';
      label = '启动';
    } else if (phase === 'running' || phase === 'downloading') {
      action = 'stop';
      label = phase === 'downloading' ? '暂停下载' : '停止';
    }
    row.primary.hidden = !action;
    row.primary.dataset.action = action || '';
    row.primary.textContent = label || '';
    row.primary.disabled = !!row.pending;
    row.offline.hidden = !canInstall && phase !== 'downloading';
    row.importButton.hidden = !canInstall;
    row.importButton.disabled = !!row.pending;
    row.link.hidden = !entry.downloadUrl;
    if (entry.downloadUrl) row.link.href = entry.downloadUrl;
  }

  async function act(row, action, file) {
    if (row.pending || !action) return;
    const entry = row.entry;
    if (action === 'install') {
      const ok = await confirmPackageDownload('下载 ' + entry.name, '安装包大小约 ' + packageSize(entry.downloadBytes) + '。下载完成后将自动校验、解压并启动引擎。');
      if (!ok || row.pending || row.primary.dataset.action !== action) return;
    }
    row.error = '';
    if (file && file.size !== entry.downloadBytes) {
      row.error = '所选文件为 ' + packageSize(file.size) + '，此版本的安装包应为 ' + packageSize(entry.downloadBytes) + '。请从「浏览器下载」获取完整原包。';
      render(row);
      return;
    }
    row.pending = action;
    render(row);
    later(0);
    try {
      const response = await fetch('/api/engines/' + entry.id + '/' + action, {
        method:'POST',
        headers:{'Content-Type': file ? 'application/octet-stream' : 'application/json'},
        body:file || JSON.stringify(action === 'install' ? {accepted:true} : {})
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || '操作失败，请重试。');
      row.entry = result.engine;
    } catch (error) {
      row.error = error instanceof TypeError ? '无法连接本机配音服务，请重新打开工作台。' : error.message;
    } finally {
      revision++;
      row.pending = '';
      render(row);
      later(0);
    }
  }

  function createRow(entry) {
    const node = document.getElementById('engineRow').content.firstElementChild.cloneNode(true);
    node.dataset.engineId = entry.id;
    node.querySelector('strong').textContent = entry.name;
    const row = {
      node, status:node.querySelector('.engine-status'), detail:node.querySelector('.engine-detail'),
      progress:node.querySelector('progress'), primary:node.querySelector('.engine-action'),
      offline:node.querySelector('.engine-offline'), link:node.querySelector('a'),
      importButton:node.querySelector('[data-action=import]')
    };
    row.progress.setAttribute('aria-label', entry.name + ' 安装包传输进度');
    const input = node.querySelector('input');
    row.primary.onclick = () => act(row, row.primary.dataset.action);
    row.importButton.onclick = () => input.click();
    input.onchange = () => {
      const file = input.files[0];
      input.value = '';
      if (file) void act(row, 'import', file);
    };
    list.append(node);
    rows.set(entry.id, row);
    return row;
  }

  async function refresh() {
    if (loading) return;
    loading = true;
    const observed = revision;
    try {
      const response = await fetch('/api/engines', {cache:'no-store', signal:AbortSignal.timeout(15000)});
      if (!response.ok) throw Error();
      const {engines} = await response.json();
      if (observed !== revision) return;
      message.textContent = '';
      for (const entry of engines) {
        const row = rows.get(entry.id) || createRow(entry);
        row.entry = entry;
        render(row);
      }
      const available = engines.filter(e => ['running','available'].includes(e.status)).map(e => e.id).sort().join(',');
      if (previousAvailable === undefined && !available) panel.open = true;
      if (previousAvailable !== available) {
        previousAvailable = available;
        void loadCharacterCatalog().then(() => {
          if (previousAvailable === '') document.getElementById('catalogNote').textContent = '请先在「本机配音引擎」中安装或启动引擎。';
        });
      }
    } catch {
      message.textContent = '暂时无法读取本机引擎状态，正在重试。';
    } finally {
      loading = false;
      const working = [...rows.values()].some(row => row.pending || active.has(row.entry.status));
      later(observed !== revision ? 0 : working ? 800 : 6000);
    }
  }

  panel.addEventListener('toggle', () => { if (panel.open) later(0); });
  document.addEventListener('visibilitychange', () => later(0));
  void refresh();
})();

async function desktopVoiceAction(button, action) {
  const selected = selectedVoice();
  if (!selected || button.disabled) return;
  if (selected.engine !== 'aivis') return action();
  button.disabled = true;
  try {
    const response = await fetch('/api/models/aivis?style=' + selected.style.id, {cache:'no-store'});
    const state = await response.json();
    if (!response.ok) throw Error(state.error || '无法核对音色模型。');
    if (selected !== selectedVoice()) return;
    if (state.needsDownload) {
      const ok = await confirmPackageDownload('下载音色模型', '「' + voiceNameZh('aivis', state.name) + '」约 ' + packageSize(state.downloadBytes) + '。确认后将从 AivisHub 下载并继续配音。');
      if (!ok || selected !== selectedVoice()) return;
      const saved = await fetch('/api/models/aivis', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({style:selected.style.id, accepted:true})
      });
      if (!saved.ok) throw Error('未能保存模型下载设置，请重试。');
    }
    if (selected === selectedVoice()) await action();
  } catch (error) { notice(error.message); }
  finally { updateActionButtons(); }
}

(() => {
  const panel = byId('vsFields');
  const connection = byId('vsConnection');
  const catalog = byId('vsCatalog');
  const port = byId('vsPort');
  const key = byId('vsKey');
  const clearKey = byId('vsClearKey');
  const status = byId('vsStatus');
  const model = byId('vsModel');
  const profile = byId('vsProfile');
  const language = byId('vsLanguage');
  const referenceLanguage = byId('vsReferenceLanguage');
  const profileForm = byId('vsProfileForm');
  const reference = byId('vsReference');
  const instructions = byId('vsInstructions');
  const languageNames = new Intl.DisplayNames(['zh-CN'], {type:'language'});
  const samples = {
    ja:'窓の向こうに、海が見えます。', zh:'推开窗，就能看见远处的大海。',
    en:'Open the window and you can see the sea.', ko:'창문을 열면 바다가 보입니다.',
    de:'Vom Fenster aus kann man das Meer sehen.', fr:'De la fenêtre, on aperçoit la mer.',
    es:'Desde la ventana se ve el mar.', id:'Laut terlihat dari jendela.',
    it:'Dalla finestra si vede il mare.', th:'มองเห็นทะเลจากหน้าต่าง',
    pt:'Da janela, dá para ver o mar.', ru:'Из окна видно море.',
    ms:'Laut dapat dilihat dari tingkap.', vi:'Từ cửa sổ có thể nhìn thấy biển.',
    ar:'يمكن رؤية البحر من النافذة.', my:'ပြတင်းပေါက်ကနေ ပင်လယ်ကို မြင်ရတယ်။',
    da:'Fra vinduet kan man se havet.', nl:'Vanuit het raam zie je de zee.',
    fi:'Ikkunasta näkyy meri.', el:'Από το παράθυρο φαίνεται η θάλασσα.',
    he:'מהחלון אפשר לראות את הים.', hi:'खिड़की से समुद्र दिखाई देता है।',
    km:'ពីបង្អួចអាចមើលឃើញសមុទ្រ។', lo:'ແນມອອກໄປທາງປ່ອງຢ້ຽມເຫັນທະເລ.',
    no:'Fra vinduet kan man se havet.', pl:'Z okna widać morze.',
    sw:'Bahari inaonekana kupitia dirishani.', sv:'Från fönstret ser man havet.',
    tl:'Mula sa bintana ay makikita ang dagat.', fil:'Mula sa bintana ay makikita ang dagat.',
    tr:'Pencereden denizi görebilirsiniz.', uk:'З вікна видно море.'
  };
  let models = [];
  let busy = false;

  function current() {
    if (busy || catalog.hidden || !model.value || !profile.value || !language.value) return;
    const name = [model.selectedOptions[0].text, profile.selectedOptions[0].text, language.selectedOptions[0].text].join(' · ');
    return {
      engine:'voicestudio', name, example:samples[language.value],
      settings:{model:model.value, profile:profile.value, language:language.value,
        ...(model.value === 'voxcpm2' && instructions.value.trim() ? {instructions:instructions.value.trim()} : {})}
    };
  }
  desktopPicker = {id:'voicestudio', name:'VoiceStudio', panel, current};
  byId('presetVoiceFields').after(panel);
  if (![...engineFilter.options].some(option => option.value === desktopPicker.id)) {
    engineFilter.add(new Option(desktopPicker.name, desktopPicker.id));
    engineFilter.options[0].text = '全部预设引擎';
  }
  engineFilter.disabled = false;

  function selectStudio() {
    engineFilter.value = desktopPicker.id;
    filterVoices();
  }
  byId('chooseVoiceStudio').onclick = () => {
    selectStudio();
    panel.scrollIntoView({block:'center'});
    (catalog.hidden ? port : model).focus({preventScroll:true});
  };

  function fill(select, options, preferred, empty) {
    select.replaceChildren(...(options.length ? options : [new Option(empty, '')]));
    if (options.some(option => option.value === preferred)) select.value = preferred;
    select.disabled = !options.length;
  }
  function languagesFor(select, codes, preferred) {
    const ordered = [...new Set(['ja', 'zh', 'en', ...codes])].filter(code => codes.includes(code));
    fill(select, ordered.map(code => new Option(languageNames.of(code), code)), preferred || 'ja', '暂无可用语言');
  }
  function updateLanguages() {
    const selected = models.find(item => item.id === model.value);
    languagesFor(language, selected?.languages || [], language.value);
    byId('vsStyle').hidden = model.value !== 'voxcpm2';
  }
  model.onchange = () => { updateLanguages(); showSelectedVoice(); };
  profile.onchange = language.onchange = showSelectedVoice;
  instructions.oninput = resetSample;

  function showConfig(data) {
    port.value = data.port;
    clearKey.checked = false;
    key.value = '';
    key.disabled = false;
    key.placeholder = data.hasApiKey ? '已保存，留空沿用' : '本机默认可留空';
    byId('vsClearKeyLabel').hidden = !data.hasApiKey;
  }
  clearKey.onchange = () => {
    key.disabled = clearKey.checked;
    if (clearKey.checked) key.value = '';
  };

  function showCatalog(data, preferredProfile) {
    models = data.models;
    fill(model, models.map(item => new Option(item.name, item.id)), model.value, '请先在 VoiceStudio 安装模型');
    fill(profile, data.profiles.map(item => new Option(item.name, item.id)), preferredProfile || profile.value, '请添加参考声音');
    updateLanguages();
    languagesFor(referenceLanguage, Object.keys(samples).filter(code => code !== 'fil'), referenceLanguage.value);
    catalog.hidden = false;
    connection.open = false;
    byId('vsNewProfile').open = !data.profiles.length;
    const notes = ['已连接 VoiceStudio。'];
    if (!models.length) notes.push('请在 VoiceStudio 的模型目录安装引擎，然后刷新。');
    if (!data.profiles.length) notes.push('添加参考录音后即可使用这个声音。');
    status.textContent = notes.join('');
  }

  async function api(path, init) {
    const response = await fetch('/api/voicestudio' + path, {cache:'no-store', ...init});
    const data = await response.json();
    if (!response.ok) throw Error(data.error || '操作失败，请重试。');
    return data;
  }

  async function perform(message, operation, connectionRequest = false) {
    if (busy) return;
    busy = true;
    status.textContent = message;
    const buttons = [byId('vsConnect'), byId('vsLaunch'), byId('vsRefresh'), byId('vsSaveProfile')];
    for (const button of buttons) button.disabled = true;
    updateActionButtons();
    try { await operation(); }
    catch (error) {
      if (connectionRequest) {
        catalog.hidden = true;
        connection.open = true;
      }
      status.textContent = error instanceof TypeError ? '无法连接本机工作台。请重新打开程序。' : error.message;
    } finally {
      busy = false;
      for (const button of buttons) button.disabled = false;
      if (engineFilter.value === desktopPicker.id) showSelectedVoice();
    }
  }
  byId('vsLaunch').onclick = () => perform('正在打开 VoiceStudio…', async () => {
    const data = await api('/launch', {method:'POST', headers:{'Content-Type':'application/json'}, body:'{}'});
    status.textContent = data.message;
  });
  byId('vsConnectForm').onsubmit = event => {
    event.preventDefault();
    void perform('正在连接 VoiceStudio…', async () => {
      const settings = {port:Number(port.value)};
      if (key.value || clearKey.checked) settings.apiKey = key.value;
      const data = await api('', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(settings)});
      showConfig(data);
      showCatalog(data);
    }, true);
  };
  byId('vsRefresh').onclick = () => perform('正在读取模型与音色…', async () => {
    showCatalog(await api('/catalog'));
  }, true);

  reference.onchange = () => {
    if (reference.files[0] && !byId('vsProfileName').value.trim()) {
      byId('vsProfileName').value = reference.files[0].name.replace(/\.wav$/i, '');
    }
  };
  profileForm.onsubmit = event => {
    event.preventDefault();
    const file = reference.files[0];
    if (!file || file.size > 20 * 1024 * 1024 || !file.size) {
      status.textContent = '请选择 20 MiB 以内的 WAV 录音。';
      return;
    }
    void perform('正在保存参考声音…', async () => {
      const data = await api('/profiles', {method:'POST', body:new FormData(profileForm)});
      // The profile is already saved. Avoid a duplicate upload if refreshing the catalogue fails.
      profileForm.reset();
      byId('vsNewProfile').open = false;
      const saved = data.profile;
      profile.add(new Option(saved.name, saved.id));
      profile.value = saved.id;
      profile.disabled = false;
      status.textContent = '参考声音已保存。';
      const refreshed = await api('/catalog');
      showCatalog(refreshed, saved.id);
    });
  };
  void perform('正在读取连接设置…', async () => {
    const config = await api('');
    showConfig(config);
    if (config.enabled) showCatalog(await api('/catalog'));
    else status.textContent = '请连接已打开的 VoiceStudio。';
  }, true);
})();
