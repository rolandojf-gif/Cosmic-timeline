// Web Worker for the cosmic web, so the page stays responsive meanwhile.

import { buildCosmicWeb, type CosmicWebRequest } from './cosmicWebBuild';

self.addEventListener('message', (event: MessageEvent<CosmicWebRequest>) => {
  // The buffers are transferred, not copied.
  buildCosmicWeb(event.data, (message, transfer) => (self as unknown as Worker).postMessage(message, transfer));
});
