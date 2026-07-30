export function createLimiter(maxConcurrency = Infinity) {
  if (!Number.isFinite(maxConcurrency) || maxConcurrency <= 0) {
    maxConcurrency = Infinity;
  }

  let active = 0;
  const queue = [];

  const next = () => {
    if (active >= maxConcurrency) return;
    const job = queue.shift();
    if (!job) return;
    active++;
    job();
  };

  return function limit(fn) {
    return new Promise((resolve, reject) => {
      const run = () => {
        Promise.resolve()
          .then(fn)
          .then(resolve, reject)
          .finally(() => {
            active--;
            next();
          });
      };

      queue.push(run);
      next();
    });
  };
}
