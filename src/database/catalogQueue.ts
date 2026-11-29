// Processa els punts pendents per lots i evita que dues tasques llegeixin el mateix lot alhora.
export function createCatalogQueue(resolveBatch: (country?: string) => Promise<boolean>) {
  let pending: Promise<unknown> = Promise.resolve();

  return async function processPending({ country, drain = false }: { country?: string; drain?: boolean } = {}) {
    let fullBatch: boolean;
    do {
      const batch = pending.then(() => resolveBatch(country));
      // Si falla un lot, la següent petició pot tornar a intentar-lo.
      pending = batch.catch(() => undefined);
      fullBatch = await batch;
    } while (fullBatch && drain);
  };
}
