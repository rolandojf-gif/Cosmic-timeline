// Runs the cosmic-web worker and hands its results over as they arrive.
// Falls back to the main thread where workers are missing.

import { DENSITY_PAIRS, type DensityPair } from './densityVolume';
import { buildCosmicWeb, type CosmicWebMessage, type CosmicWebRequest, type MatterField } from './cosmicWebBuild';

export interface CosmicWebHandlers {
  readonly onMatter: (matter: MatterField) => void;
  readonly onDensity: (density: DensityPair) => void;
  readonly signal?: AbortSignal;
}

/** Resolves once every volume has been delivered. */
export function loadCosmicWeb(request: CosmicWebRequest, handlers: CosmicWebHandlers): Promise<void> {
  return new Promise((resolve, reject) => {
    const { signal } = handlers;
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    let received = 0;
    const deliver = (message: CosmicWebMessage): boolean => {
      if (message.kind === 'matter') handlers.onMatter(message.matter);
      else {
        handlers.onDensity(message.density);
        received++;
      }
      return received === DENSITY_PAIRS;
    };
    const runHere = (): void => {
      try {
        buildCosmicWeb(request, deliver);
        resolve();
      } catch (error) {
        reject(error);
      }
    };

    if (typeof Worker === 'undefined') {
      runHere();
      return;
    }
    let worker: Worker;
    try {
      worker = new Worker(new URL('./cosmicWeb.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      runHere();
      return;
    }
    const finish = (settle: () => void): void => {
      signal?.removeEventListener('abort', onAbort);
      worker.terminate();
      settle();
    };
    const onAbort = (): void => finish(() => reject(new DOMException('Aborted', 'AbortError')));
    signal?.addEventListener('abort', onAbort, { once: true });
    worker.onmessage = (event: MessageEvent<CosmicWebMessage>) => {
      try {
        if (deliver(event.data)) finish(resolve);
      } catch (error) {
        finish(() => reject(error));
      }
    };
    worker.onerror = (error) => finish(() => reject(error));
    worker.postMessage(request);
  });
}
