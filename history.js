// Older versions kept finished WAVs in a user-specific IndexedDB store.
// Only open an existing history for the signed-in account; read blobs on demand.
(async () => {
  const name = document.documentElement.dataset.history;
  if (!name || !window.indexedDB) return;
  const panel = byId('localHistory');
  const list = byId('localList');
  const urls = new Set();
  let db, loading = false;
  function reset() {
    for (const url of urls) URL.revokeObjectURL(url);
    urls.clear();
    list.replaceChildren();
  }
  function execute(mode, action) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('finished', mode);
      const request = action(tx.objectStore('finished'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = tx.onerror = () => reject(tx.error);
    });
  }
  function display(record) {
    const entry = taskShell(record.name);
    entry.status.textContent = historyVoiceLabel(record.voiceLabel);
    const url = URL.createObjectURL(record.audio);
    urls.add(url);
    const player = element('audio');
    player.controls = true;
    player.preload = 'none';
    player.src = url;
    const download = element('a', '', '下载 WAV');
    download.href = url;
    download.download = record.name.replace(/\.srt$/i, '') + '.wav';
    entry.actions.append(download);
    entry.row.append(player);
    if (record.terms) {
      const details = element('details');
      details.append(element('summary', '', '发布说明'));
      renderVoiceTerms(details, record.terms);
      entry.row.append(details);
    }
    list.append(entry.row);
  }
  try {
    if (indexedDB.databases && !(await indexedDB.databases()).some(info => info.name === name)) return;
    db = await new Promise((resolve, reject) => {
      const request = indexedDB.open(name);
      // Browsers without indexedDB.databases() must probe. Avoid creating an empty history.
      request.onupgradeneeded = () => request.transaction.abort();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    if (!db.objectStoreNames.contains('finished') || !(await execute('readonly', store => store.count()))) return;
    panel.hidden = false;
    panel.addEventListener('toggle', async () => {
      if (!panel.open) { reset(); return; }
      if (loading || list.childElementCount) return;
      loading = true;
      try {
        const records = await execute('readonly', store => store.getAll());
        if (panel.open) records.sort((a, b) => b.created - a.created).forEach(display);
      } catch { notice('暂时无法读取本机配音记录。'); }
      finally { loading = false; }
    });
    byId('clearLocalBtn').onclick = async () => {
      if (!confirm('删除此浏览器中当前账户的旧配音记录？')) return;
      try {
        await execute('readwrite', store => store.clear());
        panel.open = false;
        panel.hidden = true;
        reset();
      } catch { notice('暂时无法清理本机配音记录。'); }
    };
  } catch { /* The account has no accessible legacy database. */ }
})();
