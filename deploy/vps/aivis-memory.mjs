// Aivis caches every voice it synthesizes until the caller explicitly unloads it.
// Serialize model switches and keep the most recent voice warm for the next cue.
export function createAivisQueue(endpoint,cache) {
  let activeModel;
  let pending = 0;
  let tail = Promise.resolve();
  return function withModel(model, signal, synthesize) {
    if (pending >= 12) throw Object.assign(new Error('配音任务较多，请稍后重试。'), {status:503});
    pending++;
    const job = tail.then(async () => {
      signal?.throwIfAborted();
      if (activeModel && activeModel !== model) {
        const path = endpoint.replace(/\/+$/, '') + '/aivm_models/' + activeModel + '/unload';
        const result = await fetch(path, {method:'POST', redirect:'error', signal:AbortSignal.timeout(15000)});
        await result.body?.cancel();
        if (!result.ok && result.status !== 404) throw new Error('Aivis model unload failed');
      }
      await cache?.ensure(model,signal);
      activeModel = model;
      return synthesize();
    }).finally(() => { pending--; });
    tail = job.catch(() => {});
    return job;
  };
}
