// Agrupem les peticions que arriben durant una lectura en una sola lectura posterior.
export function queueProgressRefresh() {
  let running: Promise<void> | undefined;
  let queued: Promise<void> | undefined;

  function start(read: () => Promise<void>) {
    const operation = Promise.resolve().then(read);
    running = operation;
    function finish() {
      if (!queued) running = undefined;
    }
    void operation.then(finish, finish);
    return operation;
  }

  return (read: () => Promise<void>) => {
    if (!running) return start(read);
    if (!queued) {
      function next() {
        // Llegim l'estat que hi hagi en aquest moment, també si ha fallat la lectura anterior.
        queued = undefined;
        return start(read);
      }
      queued = running.then(next, next);
    }
    return queued;
  };
}
