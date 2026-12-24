// Everything the scene needs from the cosmic web, in the order it becomes
// useful: the 128³ field, the points and galaxies drawn from it, and then the
// density volumes, one message per texture. Pure; normally runs in a worker.

import { createCosmicWeb, type WebOptions, type WebSpectrum } from './cosmicWeb';
import { densityPairs, type DensityPair } from './densityVolume';
import { createGalaxyField, type GalaxyField } from './galaxyField';
import { sampleParticles, type MatterParticles } from './matterParticles';

export interface CosmicWebRequest {
  readonly spectrum: WebSpectrum;
  readonly options: WebOptions;
  /** Points drawn, on average. */
  readonly particles: number;
  /** Growth factor at the first-stars anchor. */
  readonly dFirstStars: number;
}

export interface MatterField {
  readonly particles: MatterParticles;
  readonly galaxies: GalaxyField;
}

export type CosmicWebMessage =
  | { readonly kind: 'matter'; readonly matter: MatterField }
  | { readonly kind: 'density'; readonly density: DensityPair };

type Emit = (message: CosmicWebMessage, transfer: Transferable[]) => void;

/** The whole computation. */
export function buildCosmicWeb(request: CosmicWebRequest, emit: Emit): void {
  const web = createCosmicWeb(request.spectrum, request.options);
  const particles = sampleParticles(web, request.particles);
  const galaxies = createGalaxyField(web, request.dFirstStars);
  emit({ kind: 'matter', matter: { particles, galaxies } }, [
    particles.origin.buffer,
    particles.psi.buffer,
    particles.lambda.buffer,
    galaxies.origin.buffer,
    galaxies.psi.buffer,
    galaxies.traits.buffer,
  ]);
  for (const density of densityPairs(web.displacement, web.n)) {
    emit({ kind: 'density', density }, [density.data.buffer]);
  }
}
