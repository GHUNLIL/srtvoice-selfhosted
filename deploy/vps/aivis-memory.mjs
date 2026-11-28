// Aivis keeps a synthesized model in memory until explicitly unloaded.
const batchSize = 8;
const batchMilliseconds = 20_000;
const nextCueGrace = 150;
const recheckMilliseconds = 60_000;

export function createAivisQueue(endpoint, cache) {
  const waiting = [];
  let running;
  let activeModel;
  let checkedAt = 0;
  let owner;
  let cues = 0;
  let batchStarted = 0;
  let idleTimer;

  function release() {
    clearTimeout(idleTimer);
    idleTimer = undefined;
    owner = undefined;
  }

  async function run(request) {
    const { model, signal, synthesize } = request;
    try {
      signal?.throwIfAborted();
      if (activeModel && activeModel !== model) {
        const path = new URL('/aivm_models/' + activeModel + '/unload', endpoint);
        const response = await fetch(path, {method:'POST', redirect:'error', signal:AbortSignal.timeout(15000)});
        await response.body?.cancel();
        if (!response.ok && response.status !== 404) throw Error('Aivis model unload failed');
        activeModel = undefined;
      }
      if (activeModel !== model || performance.now() - checkedAt >= recheckMilliseconds) {
        await cache?.ensure(model, signal);
        checkedAt = performance.now();
      }
      signal?.throwIfAborted();
      activeModel = model;
      const result = await synthesize();
      if (signal?.aborted && result instanceof Response) await result.body?.cancel();
      signal?.throwIfAborted();
      request.resolve(result);
    } catch (error) {
      checkedAt = -Infinity;
      release();
      request.reject(error);
    } finally {
      running = undefined;
      dispatch();
    }
  }

  function dispatch() {
    if (running) return;
    let next = 0;
    if (owner) {
      const same = waiting.findIndex(request => request.session === owner);
      const contention = waiting.some(request => request.session !== owner);
      if (contention && (cues >= batchSize || performance.now() - batchStarted >= batchMilliseconds)) {
        next = waiting.findIndex(request => request.session !== owner);
        release();
      } else if (same >= 0) {
        next = same;
      } else {
        // Workers send their next cue after receiving and fitting the previous WAV.
        // Never hold the engine indefinitely for a worker doing DSP or a cache hit.
        idleTimer ??= setTimeout(() => { release(); dispatch(); }, nextCueGrace);
        return;
      }
    }
    if (!waiting.length) return;
    const [request] = waiting.splice(next, 1);
    request.signal?.removeEventListener('abort', request.abort);
    clearTimeout(idleTimer);
    idleTimer = undefined;
    if (request.session !== owner) {
      owner = request.session;
      cues = 0;
      batchStarted = performance.now();
    }
    cues++;
    running = request;
    void run(request);
  }

  function enqueue(session, model, signal, synthesize) {
    if (signal?.aborted) return Promise.reject(signal.reason);
    if (waiting.length + Number(!!running) >= 12)
      return Promise.reject(Object.assign(Error('配音任务较多，请稍后重试。'), {status:503}));
    return new Promise((resolve, reject) => {
      const request = {session, model, signal, synthesize, resolve, reject};
      request.abort = () => {
        const position = waiting.indexOf(request);
        if (position < 0) return;
        waiting.splice(position, 1);
        reject(signal.reason);
        dispatch();
      };
      waiting.push(request);
      signal?.addEventListener('abort', request.abort, {once:true});
      dispatch();
    });
  }

  const withModel = (model, signal, synthesize) => enqueue(undefined, model, signal, synthesize);
  withModel.createSession = () => {
    const lifetime = new AbortController();
    return {
      withModel(model, signal, synthesize) {
        const combined = signal ? AbortSignal.any([signal, lifetime.signal]) : lifetime.signal;
        return enqueue(lifetime, model, combined, synthesize);
      },
      close() {
        lifetime.abort();
        if (owner === lifetime) release();
        dispatch();
      },
    };
  };
  return withModel;
}
