// Upload files independently so a rejected file never blocks the rest of a batch.
const waitingUploads = [];
let activeUploads = 0;
const rows = new Map();
const autoDownloads = new Set();
const taskList = byId('taskList');
const queueNote = byId('queueNote');
let timer, syncing = false, revision = 0;
const activeStatus = status => status === 'running' || status === 'queued';

async function jobsRequest(path, data) {
  const options = { cache: 'no-store', signal: AbortSignal.timeout(90000) };
  if (data !== undefined) {
    options.method = 'POST';
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(data);
  }
  const response = await fetch('/api/jobs' + path, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || '任务请求失败（' + response.status + '）。');
  return payload;
}

function scheduleRefresh(delay) {
  clearTimeout(timer);
  if (!document.hidden) timer = setTimeout(refreshJobs, delay);
}

function taskUrl(job, operation) {
  return '/api/jobs/' + encodeURIComponent(job.id) + '/' + operation;
}

function taskShell(filename) {
  const row = element('div', 'task-item');
  const info = element('div', 'task-info');
  const status = element('span');
  const actions = element('div', 'task-actions');
  info.append(element('strong', '', filename), status);
  row.append(info, actions);
  return {row, status, actions};
}

function showJob(job, prepend = false) {
  let entry = rows.get(job.id);
  if (!entry) {
    entry = taskShell(job.filename);
    rows.set(job.id, entry);
    taskList[prepend ? 'prepend' : 'append'](entry.row);
  }
  const labels = {
    queued: '排队中', running: '正在配音', done: '配音完成',
    failed: '配音失败', cancelled: '已取消'
  };
  const progress = job.status === 'running' && Number.isFinite(job.progress) ? ' ' + job.progress + '%' : '';
  const detail = job.error || job.voiceLabel;
  entry.status.textContent = (labels[job.status] || job.status) + progress + (detail ? ' · ' + detail : '');
  const previous = entry.job;
  entry.job = job;
  if (previous?.status === job.status) return;

  entry.actions.replaceChildren();
  if (activeStatus(job.status)) {
    const button = element('button', '', '取消');
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        await jobsRequest('/' + encodeURIComponent(job.id) + '/cancel', {});
        revision++;
        await refreshJobs();
      } catch (error) {
        queueNote.textContent = error.message;
      } finally { button.disabled = false; }
    });
    entry.actions.append(button);
  }
  if (job.status !== 'done') {
    if (!activeStatus(job.status)) autoDownloads.delete(job.id);
    return;
  }
  const link = element('a', '', '下载 WAV');
  link.href = taskUrl(job, 'download');
  link.download = job.filename.replace(/\.srt$/i, '') + '.wav';
  const audio = element('audio');
  audio.setAttribute('aria-label', '试听 ' + job.filename);
  audio.controls = true;
  audio.preload = 'none';
  audio.src = link.href + '?play=1';
  entry.actions.append(link);
  entry.row.append(audio);
  if (job.voiceTerms) {
    const terms = element('details');
    terms.append(element('summary', '', '发布说明'));
    renderVoiceTerms(terms, job.voiceTerms);
    entry.row.append(terms);
  }
  if (autoDownloads.delete(job.id) && byId('autoDlToggle').checked) link.click();
}

let archiveSignature;
function updateArchiveLinks(done) {
  const signature = done.length <= 500 ? String(!!done.length) : done.map(job => job.id).join(',');
  if (signature === archiveSignature) return;
  archiveSignature = signature;
  const container = byId('archiveLinks');
  container.replaceChildren();
  if (!done.length) return;
  if (done.length <= 500) {
    const link = element('a', '', '打包下载已完成');
    link.href = '/api/jobs/archive';
    link.download = '';
    container.append(link);
    return;
  }
  // Limit explicit ID lists to a size browsers and reverse proxies can accept.
  for (let start = 0; start < done.length; start += 100) {
    const group = done.slice(start, start + 100);
    const link = element('a', '', '下载 ' + (start + 1) + '–' + (start + group.length));
    const query = new URLSearchParams({ids: group.map(job => job.id).join(',')});
    link.href = '/api/jobs/archive?' + query;
    link.download = '';
    container.append(link, ' ');
  }
}

function updateJobActions() {
  const jobs = Array.from(rows.values(), entry => entry.job);
  updateArchiveLinks(jobs.filter(job => job.status === 'done'));
  byId('clearHistoryBtn').disabled = !jobs.some(job => !activeStatus(job.status));
  byId('emptyQueue').hidden = !!jobs.length || !!byId('uploadList').childElementCount;
  byId('emptyQueue').textContent = '暂无配音任务';
}

async function refreshJobs() {
  if (syncing) return;
  syncing = true;
  const before = revision;
  let delay = 30000;
  try {
    const {jobs, retentionDays} = await jobsRequest('');
    if (Number.isInteger(retentionDays)) byId('retentionNote').textContent = ' 结果保留 ' + retentionDays + ' 天。';
    // A submission or deletion may finish while this list was in flight.
    if (before !== revision) { delay = 0; return; }
    const current = new Set(jobs.map(job => job.id));
    for (const [id, entry] of rows) {
      if (current.has(id)) continue;
      entry.row.remove();
      rows.delete(id);
      autoDownloads.delete(id);
    }
    // New submissions from another tab appear above older jobs, without moving active audio players.
    for (const job of [...jobs].reverse()) showJob(job, true);
    updateJobActions();
    queueNote.textContent = '';
    if (jobs.some(job => activeStatus(job.status))) delay = 2200;
  } catch (error) {
    queueNote.textContent = error.message + ' 将自动重试。';
    delay = 6000;
  } finally {
    syncing = false;
    scheduleRefresh(delay);
  }
}

byId('clearHistoryBtn').addEventListener('click', async () => {
  if (!confirm('删除此账户所有已结束任务及其音频？')) return;
  try {
    await jobsRequest('/clear', {});
    revision++;
    await refreshJobs();
  } catch (error) {
    queueNote.textContent = error.message;
  }
});

async function uploadFile(item) {
  item.status.textContent = '正在上传…';
  try {
    // UTF-16 files can be larger than their decoded UTF-8 subtitle text.
    if (item.file.size > 4 * 1024 * 1024 + 2) throw new Error('单个字幕超过 2 MiB，请拆分文件。');
    const srt = subtitleText(await item.file.arrayBuffer());
    if (new TextEncoder().encode(srt).length > 2 * 1024 * 1024) {
      throw new Error('单个字幕超过 2 MiB，请拆分文件。');
    }
    const {job} = await jobsRequest('', {
      filename: item.file.name, srt, settings: item.settings, clientId: item.clientId
    });
    revision++;
    if (byId('autoDlToggle').checked) autoDownloads.add(job.id);
    item.row.remove();
    showJob(job, true);
    scheduleRefresh(0);
  } catch (error) {
    item.status.textContent = '上传失败 · ' + error.message;
    const retry = element('button', '', '重新上传');
    retry.onclick = () => {
      item.actions.replaceChildren();
      item.status.textContent = '等待上传';
      waitingUploads.push(item);
      pumpUploads();
    };
    const dismiss = element('button', '', '移除');
    dismiss.onclick = () => { item.row.remove(); updateJobActions(); };
    item.actions.append(retry, dismiss);
  } finally {
    activeUploads--;
    pumpUploads();
    updateJobActions();
  }
}

function pumpUploads() {
  while (activeUploads < 3 && waitingUploads.length) {
    activeUploads++;
    void uploadFile(waitingUploads.shift());
  }
  converting = !!(activeUploads || waitingUploads.length);
  byId('submitBtn').textContent = converting ? '正在上传字幕…' : '开始配音';
  updateActionButtons();
}

function uploadId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

function submitFiles() {
  const input = byId('srtFiles');
  if (!input.files.length || !selectedVoice()) return;
  const settings = currentSettings();
  notice('');
  for (const file of input.files) {
    const entry = taskShell(file.name);
    entry.status.textContent = '等待上传';
    byId('uploadList').append(entry.row);
    const clientId = uploadId();
    waitingUploads.push({file, settings, clientId, ...entry});
  }
  input.value = '';
  input.dispatchEvent(new Event('change'));
  updateJobActions();
  pumpUploads();
}

window.addEventListener('beforeunload', event => {
  if (activeUploads || waitingUploads.length) event.preventDefault();
});
document.addEventListener('visibilitychange', () => scheduleRefresh(0));
window.addEventListener('pageshow', () => scheduleRefresh(0));
void refreshJobs();
