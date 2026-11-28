(() => {
  const list = document.getElementById('enginesList');
  const panel = document.getElementById('enginesPanel');
  const message = document.getElementById('enginesMessage');
  const labels = {
    missing: '尚未安装', installed: '已安装', available: '已连接本机引擎', running: '运行中',
    downloading: '正在下载', extracting: '正在解压', starting: '正在启动', stopping: '正在停止', error: '出错'
  };
  let timer, previousAvailable, loading = false, busy = false;
  function later(delay) {
    clearTimeout(timer);
    if (!document.hidden) timer = setTimeout(refresh, delay);
  }
  async function act(entry, action, button) {
    if (busy) return;
    const size = entry.downloadBytes ? '，约 ' + (entry.downloadBytes / 1024 ** 3).toFixed(2) + ' GiB' : '';
    if (action === 'install' && !confirm('下载并安装 ' + entry.name + size + '？')) return;
    busy = true;
    button.disabled = true;
    message.textContent = '';
    try {
      const response = await fetch('/api/engines/' + entry.id + '/' + action, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action === 'install' ? {accepted:true} : {})
      });
      if (!response.ok) throw Error((await response.json()).error || '操作失败。');
    } catch (error) { message.textContent = error.message; }
    finally { busy = false; button.disabled = false; await refresh(); }
  }
  function row(entry) {
    const container = element('div', 'engine-row');
    const info = element('div');
    const title = element('strong', '', entry.name);
    const status = [labels[entry.status] || entry.status];
    if (entry.status === 'downloading' && Number.isFinite(entry.progress)) status.push(Math.round(entry.progress) + '%');
    if (entry.message) status.push(entry.message);
    info.append(title, element('small', '', status.join(' · ')));
    container.append(info);
    const actions = { missing: ['install','下载并安装'], installed: ['start','启动'], running: ['stop','停止'] };
    if (entry.status === 'error') actions.error = entry.installed ? ['start','重新启动'] : ['install','重新安装'];
    const choice = actions[entry.status];
    if (choice) {
      const button = element('button', '', choice[1]);
      button.type = 'button';
      button.onclick = () => act(entry, choice[0], button);
      container.append(button);
    }
    return container;
  }
  let snapshot;
  async function refresh() {
    if (loading || busy) return;
    loading = true;
    let delay = 6000;
    try {
      const response = await fetch('/api/engines', {cache:'no-store'});
      if (!response.ok) throw Error('暂时无法读取本机引擎状态。');
      const {engines} = await response.json();
      const next = JSON.stringify(engines);
      if (next !== snapshot) list.replaceChildren(...engines.map(row));
      snapshot = next;
      const available = engines.filter(e => ['running','available'].includes(e.status)).map(e => e.id).sort().join(',');
      if (previousAvailable === undefined && !available) panel.open = true;
      if (previousAvailable !== available) {
        previousAvailable = available;
        await loadCharacterCatalog();
        if (!available) document.getElementById('catalogNote').textContent = '请先在「本机配音引擎」中安装或启动引擎。';
      }
      if (engines.some(e => ['downloading','extracting','starting','stopping'].includes(e.status))) delay = 900;
    } catch (error) { message.textContent = error.message; }
    finally { loading = false; later(delay); }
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
      const size = Math.ceil(state.downloadBytes / 1024 ** 2);
      if (!confirm('这个音色需要下载模型「' + voiceNameZh('aivis', state.name) + '」，约 ' + size + ' MiB。是否从 AivisHub 下载并继续？')) return;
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
