import { componentRegistration, loadDorseyComponent, validateDorseyManifest } from './dorseyRegistry.mjs';

// Imports already in flight are not forcibly removed from the browser module
// cache. Cancellation prevents queued work and discards speculative callbacks;
// it never claims to revoke downloaded code or abort an uncancellable import.
export function createDorseyPreloader({ loadComponent = loadDorseyComponent, connection = () => globalThis.navigator?.connection } = {}) {
  let queue = [], active = 0, limit = 0, generation = 0, manifest = null;
  const running = new Set();
  const cancelled = () => ({ status: 'cancelled' });
  function drain() {
    while (active < limit && queue.length) {
      const job = queue.shift();
      if (job.generation !== generation) { job.resolve(cancelled()); continue; }
      active++; running.add(job);
      Promise.resolve().then(() => job.generation === generation && !job.controller.signal.aborted ? loadComponent(job.component, { signal: job.controller.signal, speculative: !job.explicit }) : undefined).then(module => {
        job.resolve(job.generation === generation && !job.controller.signal.aborted ? { status: 'loaded', component: job.component, module } : cancelled());
      }, () => job.resolve(job.generation === generation && !job.controller.signal.aborted ? { status: 'failed', component: job.component } : cancelled())).finally(() => { active--; running.delete(job); drain(); });
    }
  }
  function cancel() { generation++; for (const job of queue) { job.controller.abort(); job.resolve(cancelled()); } queue = []; for (const job of running) job.controller.abort(); }
  function enqueue(component, explicit) {
    componentRegistration(component);
    return new Promise(resolve => { const job = { component, explicit, resolve, generation, controller: new AbortController() }; explicit ? queue.unshift(job) : queue.push(job); drain(); });
  }
  return {
    schedule(nextManifest) {
      validateDorseyManifest(nextManifest); cancel(); manifest = nextManifest;
      const network = connection() || {};
      limit = nextManifest.load_plan.preload_concurrency;
      if (network.saveData || ['slow-2g', '2g'].includes(network.effectiveType) || limit === 0) return Promise.resolve([]);
      return Promise.all(nextManifest.load_plan.preload.map(item => enqueue(item.component, false)));
    },
    prioritize(component, nextManifest = manifest) {
      validateDorseyManifest(nextManifest);
      const candidate = nextManifest.components.find(item => item.component === component && item.materialized);
      if (!candidate) { const error = new Error('La herramienta necesita una composición autorizada antes de cargarse.'); error.code = 'DORSEY_COMPONENT_NOT_MATERIALIZED'; return Promise.reject(error); }
      cancel(); manifest = nextManifest; limit = Math.max(1, nextManifest.load_plan.preload_concurrency); return enqueue(component, true);
    },
    cancel,
    status: () => ({ queued: queue.length, active, concurrency: limit, generation, transfer_cancellation_guaranteed: false }),
  };
}
