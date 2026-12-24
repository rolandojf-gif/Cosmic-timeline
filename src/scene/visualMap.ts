// The only place where physical data become visual parameters, and the
// register of every declared visual licence.
//
// The licence line in the interface is generated from VISUAL_LICENCES, so an
// interpretation cannot reach the screen without being declared there. Each
// licence also has an entry in docs/licencias-visuales.md and its texts in
// i18n (`licences.<id>`), both checked by tests.
//
// Everything here is pure: no three.js, no DOM. The scene (scene.ts) only
// draws what visualState() returns, and every value it returns is either
// normalised or a small dimensionless number, never a, t, T or z.
//
// The scene is one medium that changes state:
//   light   opaque plasma, seen from inside; only its colour, brightness,
//           grain and tremor change (Planck to recombination)
//   patches the surface of last scattering, which recedes as light gets free
//   gas     the same matter field, neutral and dark first, then lit
//   points  the fine grain of filaments, and galaxies at the density peaks

import {
  DRAPER_POINT_K,
  ELECTROWEAK_CROSSOVER_GEV,
  PLANCK2018,
  PLANCK2018_DERIVED,
  gevToKelvin,
  reionizationFraction,
  type Cosmology,
} from '../physics';
import { createGrowthFactor } from '../physics/growth';
import type { ResolvedEpoch } from '../timeline';
import { blackbodySrgb, type Triple } from './blackbody';

export type LicenceId =
  | 'controlScale'
  | 'colour'
  | 'brightness'
  | 'haze'
  | 'plasma'
  | 'cmbContrast'
  | 'separation'
  | 'motion'
  | 'structure'
  | 'density'
  | 'peaks'
  | 'galaxySize'
  | 'camera'
  | 'pointer'
  | 'transitions'
  | 'grading'
  | 'reionizationBubbles'
  | 'milkyWayPin'
  | 'localView';

export const VISUAL_LICENCES: readonly LicenceId[] = [
  'controlScale',
  'colour',
  'brightness',
  'haze',
  'plasma',
  'cmbContrast',
  'separation',
  'motion',
  'structure',
  'density',
  'peaks',
  'galaxySize',
  'camera',
  'pointer',
  'transitions',
  'grading',
  'reionizationBubbles',
  'milkyWayPin',
  'localView',
];

// ---------------------------------------------------------------------------
// Licence parameters. Each constant below is a choice, not a datum; its
// licence id is named next to it and the licence text quotes it.

/** colour: above this temperature [K] the visible hue no longer changes (Rayleigh-Jeans limit). */
export const COLOUR_SATURATION_K = 1e6;
/** colour: neutral grey of the speculative tier, where there is no temperature to give a hue. */
export const SPECULATIVE_COLOUR: Triple = [0.93, 0.95, 1.0];
/** colour: the reheating peak, a near-white incandescence. */
export const REHEAT_COLOUR: Triple = [1.0, 0.98, 0.94];

/** brightness: the glow fades in between the Draper point and this temperature [K]. */
export const GLOW_FULL_FROM_K = 2970;
/** brightness: radiance at last scattering and at the electroweak crossover, linear in log T between. */
export const GLOW_AT_RECOMBINATION = 1.1;
export const GLOW_AT_ELECTROWEAK = 1.7;
/** brightness: radiance at the reheating peak. */
export const REHEAT_PEAK = 5;

/** plasma: contrast of the procedural grain in the Planck era, in the coldest and in the hottest plasma. */
export const PLANCK_GRAIN = 0.85;
export const COLD_GRAIN = 0.1;
export const HOT_GRAIN = 0.55;
/** plasma: the reheating flash peaks between these log10 t [s] (illustrative). */
export const REHEAT_PEAK_FROM = -32;
export const REHEAT_PEAK_TO = -29.5;

/** cmbContrast: factor by which the synthetic CMB anisotropy contrast is exaggerated (~1e4 vs ~1e-5 real). */
export const CMB_CONTRAST_EXAGGERATION = 1e4;

/** haze: after last scattering the fog clears over this factor in 1 + z. */
export const HAZE_CLEARING_FACTOR = 1.5;
/** haze: how much of the glow still veils the last-scattering surface at its stop. */
export const VEIL_AT_STOP = 0.2;

/** density: points drawn, on average (one in four of the 128³ and 64³ fields). */
export const PARTICLES_DESKTOP = 524_288;
export const PARTICLES_MOBILE = 131_072;

/** Fraction of each anchor age used for a short visual lead-in. */
export const FEATURE_LEAD = 0.05;
/** Fraction of the Milky Way to Solar System log interval spent approaching. */
export const LOCAL_APPROACH_SHARE = 0.85;

/** transitions: duration of a step between instants [s], with ease-in-out. */
export const TRANSITION_SECONDS = 1.75;

/** motion: with no interaction, the scene stays alive this long before resting [s]. */
export const DRIFT_SECONDS = 20;

// ---------------------------------------------------------------------------

/** Linear RGB of the gas at low, middle and high density. */
export interface GasPalette {
  readonly low: Triple;
  readonly mid: Triple;
  readonly high: Triple;
}

/** What the scene draws at an instant. All values are normalised or dimensionless. */
export interface VisualState {
  /** Speculative tier: no model values, an abstract field. */
  readonly speculative: boolean;

  /** sRGB hue of the light, brightest channel 1. */
  readonly colour: Triple;
  /** Radiance of the opaque plasma, 0 to REHEAT_PEAK. */
  readonly intensity: number;
  /** Share of the view filled by the opaque glow: 1 while the universe is opaque. */
  readonly haze: number;
  /** Contrast of the procedural grain. */
  readonly grain: number;
  /** log2 of the grain's angular frequency: it falls as inflation stretches it. */
  readonly grainScale: number;
  /** Speed of the grain's tremor, 0 to 1. */
  readonly shimmer: number;
  /** Bright threads of the hottest plasma, 0 to 1. */
  readonly spark: number;

  /** sRGB hues of the hot and cold patches of last scattering. */
  readonly cmbHot: Triple;
  readonly cmbCold: Triple;
  readonly cmbLevel: number;
  /** Distance of the last-scattering surface, in box units. */
  readonly horizon: number;

  /** Brightness of the gas volume. */
  readonly gasLevel: number;
  readonly palette: GasPalette;
  /** Contrast (in rms units) below which gas is not drawn. */
  readonly gasFloor: number;
  /** Exponent that turns contrast into light: low is mist, high is filaments. */
  readonly gasPower: number;
  readonly gasOpacity: number;
  /** Amount of procedural relief finer than the volume. */
  readonly gasDetail: number;
  /** Linear growth factor D(a). */
  readonly growthD: number;

  /** Fraction of cosmic hydrogen reionized after recombination (Planck tanh model), [0, 1]. */
  readonly ionizedFraction: number;
  /** Visibility of the neutral gas and its ionisation fronts, [0, 1]. */
  readonly reionBubbles: number;

  /** Brightness and softness of the points. */
  readonly matterLevel: number;
  readonly matterSoft: number;
  /** Exponent from density to light; higher while the contrast is still low. */
  readonly matterPower: number;
  readonly galaxiesVisible: number;
  readonly dFirstStars: number;

  /** Camera approach and illustrative orbit, independent of cosmic growth. */
  readonly orbitPhase: number;
  readonly solarDisc: number;
  readonly protoEarth: number;

  readonly bloomStrength: number;
  readonly bloomThreshold: number;
  /** Post-process saturation: 1 in the opaque plasma, so its black-body hue is untouched. */
  readonly saturation: number;
  /** Darkening of the corners; none in the opaque plasma, whose light has no edge. */
  readonly vignette: number;
}

export interface VisualMap {
  visualState(t: number): VisualState;
  /** How many times distances grow from the first instant with model values to today (1/a). */
  readonly growth: number;
}

/** Whether the instant shows anything computed from the cosmic web. */
export const needsCosmicWeb = (s: Pick<VisualState, 'gasLevel' | 'cmbLevel' | 'galaxiesVisible'>): boolean =>
  s.gasLevel > 0 || s.cmbLevel > 0 || s.galaxiesVisible > 0;

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const smoothstep = (x: number): number => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
const mix = (a: number, b: number, f: number): number => a + (b - a) * f;
const mixTriple = (a: Triple, b: Triple, f: number): Triple => [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)];
const mixPalette = (a: GasPalette, b: GasPalette, f: number): GasPalette => ({
  low: mixTriple(a.low, b.low, f),
  mid: mixTriple(a.mid, b.mid, f),
  high: mixTriple(a.high, b.high, f),
});
const arriving = (t: number, anchor: number): number => smoothstep(1 + (t - anchor) / (anchor * FEATURE_LEAD));

/** colour: neutral gas in the dark ages, gas lit by the first stars, and the web today. */
export const DARK_GAS: GasPalette = { low: [0.02, 0.021, 0.024], mid: [0.085, 0.09, 0.1], high: [0.2, 0.21, 0.235] };
export const YOUNG_GAS: GasPalette = { low: [0.02, 0.035, 0.055], mid: [0.055, 0.14, 0.3], high: [0.3, 0.56, 1.0] };
export const LATE_GAS: GasPalette = { low: [0.03, 0.026, 0.026], mid: [0.3, 0.21, 0.14], high: [1.0, 0.78, 0.52] };

const DRAPER_SRGB: Triple = blackbodySrgb(DRAPER_POINT_K);
const SATURATION_SRGB: Triple = blackbodySrgb(COLOUR_SATURATION_K);
const clampedBlackbodySrgb = (kelvin: number): Triple => {
  // Below the Draper point nothing glows visibly, and the colour-matching fit
  // is meaningless there, so the hue is held.
  if (kelvin <= DRAPER_POINT_K) return DRAPER_SRGB;
  if (kelvin >= COLOUR_SATURATION_K) return SATURATION_SRGB;
  return blackbodySrgb(kelvin);
};

export function createVisualMap(cosmology: Cosmology, epochs: readonly ResolvedEpoch[]): VisualMap {
  const anchorOf = (id: ResolvedEpoch['id']): number => {
    const epoch = epochs.find((e) => e.id === id);
    if (!epoch) throw new Error(`visualMap: no ${id} epoch`);
    return epoch.anchor;
  };
  const electroweakK = gevToKelvin(ELECTROWEAK_CROSSOVER_GEV);
  const tEW = cosmology.timeAtTemperature(electroweakK);
  const lgEW = Math.log10(tEW);
  const zStar = PLANCK2018_DERIVED.zStar.value;
  const recombinationK = PLANCK2018.TCMB0 * (1 + zStar);
  const tRecombination = anchorOf('recombination');
  const tStars = anchorOf('firstStars');
  const tMilkyWay = anchorOf('milkyWay');
  const tSolar = anchorOf('solarSystem');
  const tEarth = anchorOf('earth');

  const growthFactor = createGrowthFactor(PLANCK2018.omegaM);
  const starsState = cosmology.stateAt(tStars).physical;
  if (!starsState) throw new Error('visualMap: first stars outside the model');
  const dFirstStars = growthFactor(starsState.a);

  /** 0 at last scattering, 1 at the electroweak crossover, linear in log T. */
  const heatOf = (kelvin: number): number => clamp01(Math.log(kelvin / recombinationK) / Math.log(electroweakK / recombinationK));

  const NOTHING_LATE = {
    cmbHot: SPECULATIVE_COLOUR,
    cmbCold: SPECULATIVE_COLOUR,
    cmbLevel: 0,
    horizon: 0,
    gasLevel: 0,
    palette: DARK_GAS,
    gasFloor: 0,
    gasPower: 1,
    gasOpacity: 0,
    gasDetail: 0,
    growthD: 0,
    ionizedFraction: 0,
    reionBubbles: 0,
    matterLevel: 0,
    matterSoft: 1,
    matterPower: 1,
    galaxiesVisible: 0,
    dFirstStars,
    orbitPhase: 0,
    solarDisc: 0,
    protoEarth: 0,
  } as const;

  /** The speculative tier: only time moves the image, no physical value is implied. */
  function speculativeState(t: number): VisualState {
    const lg = Math.log10(Math.max(t, 1e-45));
    let colour: Triple = SPECULATIVE_COLOUR;
    let intensity: number;
    let grain: number;
    let grainScale: number;
    let shimmer: number;
    let spark = 0;
    let bloomStrength = 0.1;
    if (t < (1 - FEATURE_LEAD) * 1e-32) {
      // Planck: fine grey grain that slowly loses its agitation. Inflation: the
      // same grain stretched, equally in every direction, until it is smooth.
      const calm = smoothstep((lg + 43.3) / 7.3);
      const stretched = smoothstep((lg + 37.5) / 5.5);
      intensity = mix(mix(0.17, 0.12, calm), 0.035, stretched);
      grain = mix(mix(PLANCK_GRAIN, 0.7, calm), 0.22, stretched);
      grainScale = mix(mix(3.3, 2.8, calm), -1.2, stretched);
      shimmer = mix(mix(1, 0.6, calm), 0.05, stretched);
    } else {
      // Reheating: the whole field lights up at once, with no centre, and then
      // settles on the state of the plasma at the electroweak crossover.
      const lit = arriving(t, 1e-32);
      const x = clamp01((lg - REHEAT_PEAK_TO) / (lgEW - REHEAT_PEAK_TO));
      const cool = 1 - (1 - x) ** 3;
      colour = mixTriple(mixTriple(SPECULATIVE_COLOUR, REHEAT_COLOUR, lit), SATURATION_SRGB, cool);
      intensity = mix(mix(0.035, REHEAT_PEAK, lit), GLOW_AT_ELECTROWEAK, cool);
      grain = mix(mix(0.22, 0.16, lit), HOT_GRAIN, cool);
      grainScale = mix(mix(-1.2, 1, lit), 3.2, cool);
      shimmer = mix(0.05, 1, lit);
      spark = cool;
      bloomStrength = mix(0.1, 0.25, lit);
    }
    return {
      ...NOTHING_LATE,
      speculative: true,
      colour,
      intensity,
      haze: 1,
      grain,
      grainScale,
      shimmer,
      spark,
      bloomStrength,
      bloomThreshold: 1,
      saturation: 1,
      vignette: 0.12,
    };
  }

  return {
    growth: 1 / cosmology.scaleFactorAtTime(tEW),
    visualState(t) {
      const p = cosmology.stateAt(t).physical;
      if (p === null) return speculativeState(t);
      const T = p.temperatureK;
      const D = growthFactor(p.a);

      // --- Light. Opaque until last scattering (z*), then the fog clears.
      const heat = heatOf(T);
      const opaque = p.z >= zStar ? 1 : 1 - smoothstep(Math.log((1 + zStar) / (1 + p.z)) / Math.log(HAZE_CLEARING_FACTOR));
      // Below the Draper point a black body does not glow visibly.
      const visible = smoothstep(Math.log(T / DRAPER_POINT_K) / Math.log(GLOW_FULL_FROM_K / DRAPER_POINT_K));
      const intensity = visible * mix(GLOW_AT_RECOMBINATION, GLOW_AT_ELECTROWEAK, heat);
      // The patches show through the thinning glow just before their stop.
      const reveal = arriving(t, tRecombination);
      const haze = opaque * mix(1, VEIL_AT_STOP, reveal);

      // --- Gas. It takes over as the afterglow fades below visibility.
      const ignited = t >= tStars;
      const lateness = smoothstep(Math.log(Math.max(D, 1e-4) / dFirstStars) / Math.log(1 / dFirstStars));
      const sinceStars = Math.log(Math.max(t / tStars, 1));
      const starlight = smoothstep(sinceStars / Math.log(3));
      // Dark ages: progress is logarithmic in time, up to the first stars.
      const dark = clamp01(Math.log(t / tRecombination) / Math.log(tStars / tRecombination));
      const neutralGlow = t > tRecombination ? 1 - visible : 0;
      const palette = mixPalette(mixPalette(DARK_GAS, YOUNG_GAS, ignited ? mix(0.45, 1, starlight) : 0.45 * smoothstep((dark - 0.6) / 0.4)), LATE_GAS, lateness ** 2.6);

      // --- Reionization (Planck 2018 VI, Lewis 2008): once the gas is neutral.
      const ionizedFraction = opaque < 0.5 ? reionizationFraction(p.z) : 0;
      const bubbles = opaque < 0.5 ? Math.max(0, 4 * ionizedFraction * (1 - ionizedFraction)) : 0;

      // --- Local views: a gradual approach in log time, then the orbit.
      const approachRaw = Math.log(t / tMilkyWay) / Math.log(tSolar / tMilkyWay);
      const approach = smoothstep((approachRaw - (1 - LOCAL_APPROACH_SHARE)) / LOCAL_APPROACH_SHARE);
      const orbitPhase = smoothstep((t - tSolar) / (tEarth - tSolar));
      const solarDisc = approach * (1 - orbitPhase);
      const protoEarth = orbitPhase * (1 - smoothstep((t - tEarth) / (cosmology.age - tEarth)));
      // The surroundings dim behind the nearby bodies.
      const surroundings = 1 - 0.72 * solarDisc - 0.94 * protoEarth;

      return {
        speculative: false,
        colour: clampedBlackbodySrgb(T),
        intensity,
        haze,
        grain: mix(COLD_GRAIN, HOT_GRAIN, heat ** 1.5),
        grainScale: mix(0.6, 3.2, heat),
        shimmer: mix(0.06, 1, heat * heat),
        // Follows the temperature alone: the QCD crossover is smooth and leaves
        // no mark. Gone by the time nuclei form.
        spark: smoothstep((heat - 0.5) / 0.5) ** 1.2,
        cmbHot: clampedBlackbodySrgb(T * 1.3),
        cmbCold: clampedBlackbodySrgb(T * 0.75),
        cmbLevel: 0.78 * reveal * visible,
        horizon: mix(0.05, 0.4, reveal) + 0.08 * (1 - opaque),
        gasLevel: neutralGlow * mix(mix(1, 1.3, dark), 1.4, smoothstep(lateness * 2.6)) * surroundings,
        palette,
        gasFloor: mix(mix(-2, -0.9, dark), -0.5, smoothstep(lateness * 1.8)),
        gasPower: mix(mix(1.1, 1.9, dark), 3, smoothstep(lateness * 2.5)),
        gasOpacity: mix(mix(6, 6.5, dark), 4, smoothstep(lateness * 2.6)),
        gasDetail: mix(mix(1.8, 3.6, dark), 1.4, lateness ** 3),
        growthD: D,
        ionizedFraction,
        reionBubbles: bubbles < 1e-3 ? 0 : bubbles,
        matterLevel: ignited ? mix(0.4, 1, starlight) * Math.exp(mix(Math.log(30), Math.log(0.75), lateness ** 1.5)) * surroundings : 0,
        matterSoft: 1 - smoothstep((D - 0.05) / 0.35),
        matterPower: mix(5, 1.25, smoothstep((D - 0.05) / 0.45)),
        galaxiesVisible: ignited ? 1 - 0.9 * protoEarth : 0,
        dFirstStars,
        orbitPhase,
        solarDisc,
        protoEarth,
        bloomStrength: mix(mix(0.08, 0.35, heat), mix(0.42, 0.95, lateness), 1 - opaque),
        bloomThreshold: mix(1, mix(0.75, 0.25, lateness), 1 - opaque),
        saturation: mix(1, 1.08, 1 - opaque),
        vignette: mix(0.12, 0.4, 1 - opaque),
      };
    },
  };
}
