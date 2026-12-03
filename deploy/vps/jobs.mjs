import { mkdir, readdir, rename, rm, statfs } from 'node:fs/promises';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { characterSpeech } from '../../worker/character.mjs';
import { voicePolicies } from '../../worker/voice-policies.mjs';
import { json, problem } from '../../worker/accounts.mjs';
import { parseSrt } from './render-job.mjs';
import { archiveDownload, wavDownload, wavName } from './downloads.mjs';

const slots = 3;
const finished = "('done','failed','cancelled')";
const fields = 'id,filename,status,progress,error,created,settings';
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
function settingsFor(input, env) {
  let result;
  if (input?.engine === 'voicestudio' && env.voiceStudio) {
    result = env.voiceStudio.settings(input);
  } else {
    if (!input || !['voicevox', 'nemo', 'aivis', 'kokoro'].includes(input.engine) ||
        !Number.isSafeInteger(input.style) || input.style < 0) problem(400, '音色无效。');
    result = { engine: input.engine, style: input.style };
  }
  for (const [key, min, max] of [
    ['rate', -50, 100],
    ['pitch', -50, 50],
    ['volume', -50, 50],
  ]) {
    const v = input[key] ?? 0;
    if (!Number.isInteger(v) || v < min || v > max) problem(400, '配音参数超出范围。');
    result[key] = v;
  }
  for (const key of ['natural', 'stretch', 'smart']) result[key] = input[key] === true;
  if ([result.natural, result.stretch, result.smart].filter(Boolean).length > 1)
    problem(400, '请选择一种时间轴模式。');
  result.voiceLabel = typeof input.voiceLabel === 'string' ? input.voiceLabel.slice(0, 200) : '';
  return result;
}
const termsByStyle = new Map();
for (const [engine, speakers] of Object.entries(voicePolicies)) {
  for (const policy of Object.values(speakers)) {
    for (const style of policy.styles) {
      termsByStyle.set(engine + '/' + style, {
        credit: policy.styleCredits?.[style] ?? policy.credit,
        terms: policy.terms,
        note: policy.note,
      });
    }
  }
}
function view(row) {
  const { settings, ...job } = row;
  const { engine, style, voiceLabel } = JSON.parse(settings);
  return { ...job, voiceLabel, voiceTerms: termsByStyle.get(engine + '/' + style) };
}

function renderInWorker(row, target, signal, env, onProgress) {
  return new Promise((resolve, reject) => {
    const settings = JSON.parse(row.settings);
    const thread = new Worker(new URL('./render-job.mjs', import.meta.url), {
      workerData: { type: 'render', settings, srt: row.srt, target },
    });
    const session = settings.engine === 'aivis' ? env.withAivisModel?.createSession?.() : null;
    const speechEnv = session ? { ...env, withAivisModel: session.withModel } : env;
    let result = false,
      failure;
    const abort = () => {
      void thread.terminate();
    };
    signal.addEventListener('abort', abort, { once: true });
    thread.on('error', (error) => {
      failure = error;
    });
    thread.on('exit', () => {
      session?.close();
      signal.removeEventListener('abort', abort);
      if (result) resolve();
      else reject(failure || Error('配音任务中断。'));
    });
    thread.on('message', async (msg) => {
      if (msg.error) {
        failure = Error(msg.error);
        return;
      }
      if (msg.done) {
        result = true;
        return;
      }
      if (signal.aborted) return;
      if (Number.isInteger(msg.progress)) {
        onProgress(msg.progress);
        return;
      }
      try {
        const params = { ...settings, text: msg.text };
        const response = settings.engine === 'voicestudio' && env.voiceStudio
          ? await env.voiceStudio.synthesize(params, signal)
          : await characterSpeech(speechEnv, params, signal);
        const wave = await response.arrayBuffer();
        if (!signal.aborted) thread.postMessage({ wave }, [wave]);
      } catch (e) {
        if (!signal.aborted)
          thread.postMessage({ error: e.status ? e.message : '语音引擎暂时无法生成音频。' });
      }
    });
    if (signal.aborted) abort();
  });
}

export async function createJobs({ db, env, directory, render = renderInWorker }) {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  // Only one scheduler may operate a data volume. SQLite releases this OS lock on process exit.
  const lock = new DatabaseSync(join(directory, 'scheduler.sqlite'));
  try {
    lock.exec('BEGIN EXCLUSIVE');
  } catch {
    lock.close();
    throw Error('另一个配音队列正在使用此数据目录。');
  }
  const sql = (query, ...args) => db.prepare(query).bind(...args);
  const retention = Number(env.JOB_RETENTION_DAYS ?? 7);
  if (!Number.isInteger(retention) || retention < 1 || retention > 365)
    throw Error('JOB_RETENTION_DAYS must be 1–365');
  sql(
    `CREATE TABLE IF NOT EXISTS dubbing_jobs(id TEXT PRIMARY KEY,uid INTEGER NOT NULL,client TEXT NOT NULL,filename TEXT NOT NULL,srt TEXT NOT NULL,settings TEXT NOT NULL,status TEXT NOT NULL,progress INTEGER NOT NULL DEFAULT 0,error TEXT NOT NULL DEFAULT '',created INTEGER NOT NULL DEFAULT(unixepoch()),ended INTEGER, UNIQUE(uid,client))`,
  ).run();
  sql('CREATE INDEX IF NOT EXISTS jobs_owner ON dubbing_jobs(uid,created)').run();
  sql('CREATE INDEX IF NOT EXISTS jobs_state ON dubbing_jobs(status)').run();
  const active = new Map();
  let stopping = false;
  sql("UPDATE dubbing_jobs SET status='queued', progress=0 WHERE status='running'").run();
  for (const filename of await readdir(directory)) {
    const match = /^([\da-f-]{36})\.(wav|part)$/.exec(filename);
    if (
      match &&
      (match[2] === 'part' ||
        !sql("SELECT 1 FROM dubbing_jobs WHERE id=? AND status='done'", match[1]).first())
    )
      await rm(join(directory, filename), { force: true });
  }
  async function discard(rows) {
    if (!rows.length) return;
    // Remove DB entries synchronously before awaiting disk, so new uploads cannot be swept accidentally.
    db.batch(rows.map((r) => sql('DELETE FROM dubbing_jobs WHERE id=?', r.id)));
    for (const { id } of rows) await rm(join(directory, id + '.wav'), { force: true });
  }
  function expire() {
    return discard(
      sql(
        'SELECT id FROM dubbing_jobs WHERE status IN ' + finished + ' AND ended < unixepoch()-?',
        retention * 86400,
      ).all().results,
    );
  }
  await expire();
  const timer = setInterval(
    () => expire().catch(() => console.error('Job file cleanup failed')),
    3600000,
  );
  timer.unref();
  async function execute(row, controller) {
    const part = join(directory, row.id + '.part'),
      dest = join(directory, row.id + '.wav');
    try {
      const disk = await statfs(directory);
      if (disk.bavail * disk.bsize < 256 * 1024 * 1024)
        throw Error('服务器存储空间不足，请清理已完成的任务。');
      if (env.prepareJob) await env.prepareJob(JSON.parse(row.settings).engine, controller.signal);
      controller.signal.throwIfAborted();
      await render(row, part, controller.signal, env, (p) =>
        sql("UPDATE dubbing_jobs SET progress=? WHERE id=? AND status='running'", p, row.id).run(),
      );
      controller.signal.throwIfAborted();
      await rename(part, dest);
      controller.signal.throwIfAborted();
      sql(
        "UPDATE dubbing_jobs SET status='done', progress=100, srt='', ended=unixepoch() WHERE id=?",
        row.id,
      ).run();
    } catch (e) {
      await Promise.all([rm(part, { force: true }), rm(dest, { force: true })]);
      if (stopping)
        sql(
          "UPDATE dubbing_jobs SET status='queued', progress=0 WHERE id=? AND status='running'",
          row.id,
        ).run();
      else
        sql(
          "UPDATE dubbing_jobs SET status='failed', error=?, srt='', ended=unixepoch() WHERE id=? AND status='running'",
          String(e.message || '配音失败。').slice(0, 250),
          row.id,
        ).run();
    }
  }
  function pump() {
    while (!stopping && active.size < slots) {
      const row = sql(
        "UPDATE dubbing_jobs SET status='running' WHERE rowid=(SELECT rowid FROM dubbing_jobs WHERE status='queued' ORDER BY rowid LIMIT 1) RETURNING *",
      ).first();
      if (!row) return;
      const controller = new AbortController();
      const task = execute(row, controller).finally(() => {
        active.delete(row.id);
        pump();
      });
      active.set(row.id, { controller, task });
    }
  }
  pump();
  return {
    async stop() {
      stopping = true;
      clearInterval(timer);
      for (const { controller } of active.values()) controller.abort();
      await Promise.allSettled([...active.values()].map((a) => a.task));
      lock.close();
    },
    async handle(request, user) {
      const url = new URL(request.url),
        path = url.pathname,
        uid = user.id,
        method = request.method;
      if (path === '/api/jobs' && method === 'POST') {
        if (stopping) problem(503, '服务正在重启，请重新提交。');
        let body;
        try {
          body = await request.json();
        } catch {
          problem(400, '请求数据格式无效。');
        }
        if (
          !body ||
          typeof body.filename !== 'string' ||
          !/\.srt$/i.test(body.filename) ||
          body.filename.length > 240 ||
          /[\/\\\p{Cc}]/u.test(body.filename) ||
          typeof body.srt !== 'string' ||
          Buffer.byteLength(body.srt) > 2 * 1024 * 1024 ||
          !uuid.test(body.clientId ?? '')
        )
          problem(400, '请上传有效的 SRT 字幕，每个文件最多 2 MiB。');
        const existing = sql(
          'SELECT ' + fields + ' FROM dubbing_jobs WHERE uid=? AND client=?',
          uid,
          body.clientId,
        ).first();
        if (existing) return json({ job: view(existing) });
        const settings = settingsFor(body.settings, env);
        try {
          parseSrt(body.srt);
        } catch (e) {
          problem(400, e.message);
        }
        if (
          sql(
            "SELECT count(*) n FROM dubbing_jobs WHERE uid=? AND status IN ('queued','running')",
            uid,
          ).first().n >= 500
        )
          problem(429, '账号已有 500 个待处理任务，请稍后提交。');
        const row = sql(
          "INSERT INTO dubbing_jobs(id,uid,client,filename,srt,settings,status) VALUES(?,?,?,?,?,?,'queued') RETURNING " +
            fields,
          randomUUID(),
          uid,
          body.clientId,
          body.filename,
          body.srt,
          JSON.stringify(settings),
        ).first();
        pump();
        return json({ job: view(row) }, 202);
      }
      if (path === '/api/jobs' && method === 'GET')
        return json({
          jobs: sql('SELECT ' + fields + ' FROM dubbing_jobs WHERE uid=? ORDER BY rowid DESC', uid)
            .all()
            .results.map(view),
          concurrency: slots,
          retentionDays: retention,
        });
      if (path === '/api/jobs/clear' && method === 'POST') {
        await discard(
          sql('SELECT id FROM dubbing_jobs WHERE uid=? AND status IN ' + finished, uid).all().results,
        );
        return json({ ok: true });
      }
      if (path === '/api/jobs/archive' && method === 'GET') {
        const ids = url.searchParams.get('ids')?.split(',');
        if (ids && (ids.length > 500 || ids.some((id) => !uuid.test(id))))
          problem(400, '下载选择无效。');
        const rows = sql(
          "SELECT id,filename FROM dubbing_jobs WHERE uid=? AND status='done'" +
            (ids ? ' AND id IN (' + ids.map(() => '?').join(',') + ')' : '') +
            ' ORDER BY rowid LIMIT 501',
          uid,
          ...(ids || []),
        ).all().results;
        if (!rows.length) problem(404, '还没有可下载的音频。');
        if (rows.length > 500) problem(400, '请每次选择最多 500 个音频。');
        if (ids && rows.length !== new Set(ids).size) problem(404, '所选音频不存在或尚未完成。');
        return archiveDownload(directory, rows);
      }
      const match = /^\/api\/jobs\/([a-f0-9-]{36})\/(download|cancel)$/.exec(path);
      if (!match) problem(404, '任务不存在。');
      const row = sql(
        'SELECT ' + fields + ' FROM dubbing_jobs WHERE uid=? AND id=?',
        uid,
        match[1],
      ).first();
      if (!row) problem(404, '任务不存在。');
      if (match[2] === 'download' && ['GET', 'HEAD'].includes(method)) {
        if (row.status !== 'done') problem(409, '音频尚未生成。');
        return wavDownload(join(directory, row.id + '.wav'), wavName(row.filename), request);
      }
      if (match[2] === 'cancel' && method === 'POST') {
        sql(
          "UPDATE dubbing_jobs SET status='cancelled',srt='',ended=unixepoch() WHERE uid=? AND id=? AND status IN ('running','queued')",
          uid,
          row.id,
        ).run();
        active.get(row.id)?.controller.abort();
        return json({ ok: true });
      }
      problem(405, '请求方法无效。');
    },
  };
}
