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
// The scene shows one universe that changes state, always from inside:
//   foam, sheets, ignition   the speculative tier: Planck, inflation, reheating
//   plasma                   opaque light, from the quarks to the last fog
//   firstLight               the fog tears open and the oldest light shows
//   gas and points           one matter field, neutral and dark first, then lit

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
/** colour: the reheating glare, a warm white. */
export const REHEAT_COLOUR: Triple = [1.0, 0.96, 0.88];

/** brightness: the glow fades in between the Draper point and this temperature [K]. */
export const GLOW_FULL_FROM_K = 2970;

/** plasma: reheating catches fire, flares and settles between these log10 t [s] (illustrative). */
export const REHEAT_SPARK_FROM = -32.35;
export const REHEAT_LIT_AT = -32;
export const REHEAT_PEAK_FROM = -31.2;
export const REHEAT_PEAK_TO = -30.4;
export const REHEAT_SETTLED = -26;
/** brightness: radiance of the opaque plasma. */
const PLASMA_LEVEL = 1.45;
/** plasma: radiance of the glare at its peak. */
export const REHEAT_FLASH = 1;

/** cmbContrast: factor by which the synthetic CMB anisotropy contrast is exaggerated (~1e4 vs ~1e-5 real). */
export const CMB_CONTRAST_EXAGGERATION = 1e4;

/**
 * haze: the fog starts to tear this fraction of its age before last scattering
 * and clears over the factor below in 1 + z. Both are chosen.
 */
export const FOG_LEAD = 0.12;
export const HAZE_CLEARING_FACTOR = 1.5;
/** haze: how much fog is left at the stop. */
export const FOG_AT_STOP = 0.5;

/** density: cells per axis of the field, and particles drawn in each. */
export const FIELD_DESKTOP = 128;
export const FIELD_MOBILE = 64;
export const COPIES_DESKTOP = 4;
export const COPIES_MOBILE = 2;
export const PARTICLES_DESKTOP = COPIES_DESKTOP * FIELD_DESKTOP ** 3;
export const PARTICLES_MOBILE = COPIES_MOBILE * FIELD_MOBILE ** 3;

/** Fraction of the Milky Way to Solar System log interval spent approaching. */
export const LOCAL_APPROACH_SHARE = 0.85;

/** transitions: duration of a step between instants [s], with ease-in-out. */
export const TRANSITION_SECONDS = 1.75;

/** motion: with no interaction, the scene stays alive this long before resting [s]. */
export const DRIFT_SECONDS = 20;

// ---------------------------------------------------------------------------

/** Linear RGB of the gas at low, middle and high density, and the tint of distance. */
export interface GasPalette {
  readonly low: Triple;
  readonly mid: Triple;
  readonly high: Triple;
  readonly far: Triple;
}
/** Linear RGB of the points, by density, and of the ones in a filament. */
export interface MatterPalette {
  readonly low: Triple;
  readonly mid: Triple;
  readonly high: Triple;
  readonly thread: Triple;
}

export type MediumId = 'foam' | 'sheets' | 'ignition' | 'plasma' | 'firstLight' | 'gas';

/** What the scene draws at an instant. All values are normalised or dimensionless. */
export interface VisualState {
  /** Speculative tier: no model values, an abstract field. */
  readonly speculative: boolean;

  /** Share of each medium, drawn in this order, each over the ones before. */
  readonly media: Readonly<Record<MediumId, number>>;

  /** Planck foam: how far the start of inflation has pulled it out. */
  readonly stretch: number;
  /** Inflation: how smooth the sheets have become. */
  readonly sheetCalm: number;
  /** Reheating: share of the field on fire, and the even glare that follows. */
  readonly ignite: number;
  readonly flash: number;

  /** sRGB hue of the light, brightest channel 1. */
  readonly colour: Triple;
  /** Radiance of the opaque plasma. */
  readonly intensity: number;
  /** Threads (0) closing into droplets (1) as quarks are confined. */
  readonly confined: number;
  /** Turbulence (0) giving way to quiet clouds (1). */
  readonly calm: number;
  /** Glints while nuclei form. */
  readonly sparks: number;

  /** sRGB hues of the hot and cold patches of last scattering. */
  readonly cmbHot: Triple;
  readonly cmbCold: Triple;
  readonly cmbLevel: number;
  /** Fog left in front of the last-scattering surface: 1 while the universe is opaque. */
  readonly fog: number;

  /** Brightness of the gas volume. */
  readonly gasLevel: number;
  readonly gasPalette: GasPalette;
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

  /** Brightness of the points, and of the halos relative to them. */
  readonly matterLevel: number;
  readonly haloLevel: number;
  /** Gain on the density contrast; higher while the real one is still low. */
  readonly matterGain: number;
  /** 1 for the young web, whose light is spread by density more strongly. */
  readonly matterYoung: number;
  readonly matterSoft: number;
  readonly matterPalette: MatterPalette;
  readonly galaxiesVisible: number;
  readonly dFirstStars: number;

  /** Camera approach and illustrative orbit, independent of cosmic growth. */
  readonly orbitPhase: number;
  readonly solarDisc: number;
  readonly protoEarth: number;

  readonly exposure: number;
  readonly bloomStrength: number;
  /** Colourfulness after tone mapping. */
  readonly saturation: number;
  /** Darkening of the corners. */
  readonly vignette: number;
}

export interface VisualMap {
  visualState(t: number): VisualState;
  /** How many times distances grow from the first instant with model values to today (1/a). */
  readonly growth: number;
}

/** Whether the instant shows anything computed from the cosmic web. */
export const needsCosmicWeb = (s: Pick<VisualState, 'media' | 'galaxiesVisible'>): boolean =>
  s.media.gas > 0 || s.galaxiesVisible > 0;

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
  far: mixTriple(a.far, b.far, f),
});
/** 0 at `from`, 1 at `to`, eased; either order. */
const between = (x: number, from: number, to: number): number => smoothstep((x - from) / (to - from));

/** colour: the gas in the dark ages, with the first stars, as the web draws itself, and today. */
export const DARK_GAS: GasPalette = { low: [0.010, 0.010, 0.028], mid: [0.045, 0.050, 0.115], high: [0.17, 0.15, 0.27], far: [0.55, 0.65, 1.0] };
export const YOUNG_GAS: GasPalette = { low: [0.008, 0.020, 0.055], mid: [0.030, 0.115, 0.32], high: [0.35, 0.65, 1.15], far: [0.40, 0.55, 1.0] };
export const WEB_GAS: GasPalette = { low: [0.020, 0.012, 0.070], mid: [0.13, 0.070, 0.38], high: [0.80, 0.42, 0.95], far: [0.45, 0.45, 1.0] };
export const LATE_GAS: GasPalette = { low: [0.012, 0.009, 0.022], mid: [0.13, 0.070, 0.12], high: [0.95, 0.56, 0.36], far: [0.60, 0.50, 0.85] };
/** colour: the points, from emptied regions to knots. */
export const MATTER_PALETTE: MatterPalette = {
  low: [0.014, 0.015, 0.0375],
  mid: [0.0274, 0.0164, 0.0347],
  high: [0.023, 0.0166, 0.0102],
  thread: [0.030, 0.0176, 0.0104],
};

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
  const tEW = cosmology.timeAtTemperature(gevToKelvin(ELECTROWEAK_CROSSOVER_GEV));
  const zStar = PLANCK2018_DERIVED.zStar.value;
  const tRecombination = anchorOf('recombination');
  const lnTAt = (id: ResolvedEpoch['id']): number => Math.log(cosmology.stateAt(anchorOf(id)).physical!.temperatureK);
  const lnTHadrons = lnTAt('hadrons');
  const lnTNuclei = lnTAt('nucleosynthesis');
  const tNuclei = anchorOf('nucleosynthesis');
  const tStars = anchorOf('firstStars');
  const tMilkyWay = anchorOf('milkyWay');
  const tSolar = anchorOf('solarSystem');
  const tEarth = anchorOf('earth');

  const growthFactor = createGrowthFactor(PLANCK2018.omegaM);
  const starsState = cosmology.stateAt(tStars).physical;
  if (!starsState) throw new Error('visualMap: first stars outside the model');
  const dFirstStars = growthFactor(starsState.a);

  const NO_MEDIA: Record<MediumId, number> = { foam: 0, sheets: 0, ignition: 0, plasma: 0, firstLight: 0, gas: 0 };
  const EARLY_LOOK = { exposure: 1.1, bloomStrength: 0.45, saturation: 1.42, vignette: 0.3 } as const;
  const LATER = {
    cmbHot: SATURATION_SRGB,
    cmbCold: SATURATION_SRGB,
    cmbLevel: 0,
    fog: 1,
    gasLevel: 0,
    gasPalette: DARK_GAS,
    gasFloor: 0,
    gasPower: 1,
    gasOpacity: 0,
    gasDetail: 0,
    growthD: 0,
    ionizedFraction: 0,
    reionBubbles: 0,
    matterLevel: 0,
    haloLevel: 0,
    matterGain: 1,
    matterYoung: 1,
    matterSoft: 1,
    matterPalette: MATTER_PALETTE,
    galaxiesVisible: 0,
    dFirstStars,
    orbitPhase: 0,
    solarDisc: 0,
    protoEarth: 0,
  } as const;

  /** The speculative tier: only time moves the image, no physical value is implied. */
  function speculativeState(t: number): VisualState {
    const lg = Math.log10(Math.max(t, 1e-45));
    const settled = between(lg, REHEAT_PEAK_TO, REHEAT_SETTLED);
    return {
      ...LATER,
      ...EARLY_LOOK,
      speculative: true,
      media: {
        ...NO_MEDIA,
        foam: lg < -36.05 ? 1 : 0,
        sheets: lg < REHEAT_LIT_AT ? between(lg, -37.6, -36.05) : 0,
        ignition: settled < 1 ? between(lg, REHEAT_SPARK_FROM - 0.1, REHEAT_SPARK_FROM + 0.1) : 0,
        plasma: between(lg, REHEAT_PEAK_TO, REHEAT_SETTLED - 1),
      },
      stretch: between(lg, -39.5, -36.05),
      sheetCalm: between(lg, -36, REHEAT_SPARK_FROM),
      ignite: between(lg, REHEAT_SPARK_FROM, REHEAT_LIT_AT),
      flash: REHEAT_FLASH * between(lg, REHEAT_LIT_AT, REHEAT_PEAK_FROM) * (1 - settled) ** 3,
      colour: mixTriple(REHEAT_COLOUR, SATURATION_SRGB, settled),
      intensity: PLASMA_LEVEL + 1.2 * (1 - settled),
      confined: 0,
      calm: 0,
      sparks: 0,
      bloomStrength: EARLY_LOOK.bloomStrength + 0.25 * between(lg, REHEAT_LIT_AT, REHEAT_PEAK_FROM) * (1 - settled),
    };
  }

  return {
    growth: 1 / cosmology.scaleFactorAtTime(tEW),
    visualState(t) {
      const p = cosmology.stateAt(t).physical;
      if (p === null) return speculativeState(t);
      const T = p.temperatureK;
      const lnT = Math.log(T);
      const D = growthFactor(p.a);

      // --- Light. Opaque until last scattering (z*); then the fog clears.
      const torn = between(t, (1 - FOG_LEAD) * tRecombination, tRecombination);
      const cleared = smoothstep(Math.log((1 + zStar) / (1 + p.z)) / Math.log(HAZE_CLEARING_FACTOR));
      const fog = t < tRecombination ? mix(1, FOG_AT_STOP, torn) : FOG_AT_STOP * (1 - cleared);
      // Below the Draper point a black body does not glow visibly.
      const visible = smoothstep(Math.log(T / DRAPER_POINT_K) / Math.log(GLOW_FULL_FROM_K / DRAPER_POINT_K));
      const opaque = p.z >= zStar;

      // --- Gas. It takes over as the afterglow fades below visibility.
      const ignited = t >= tStars;
      const lnD = Math.log(Math.max(D, 1e-4));
      const lateness = between(lnD, Math.log(dFirstStars), 0);
      const starlight = smoothstep(Math.log(Math.max(t / tStars, 1)) / Math.log(3));
      // Dark ages: progress is logarithmic in time, up to the first stars.
      const dark = clamp01(Math.log(t / tRecombination) / Math.log(tStars / tRecombination));
      const gasShare = t > tRecombination ? 1 - visible : 0;
      const web = between(lnD, Math.log(dFirstStars), Math.log(0.16));
      const late = between(lnD, Math.log(0.2), Math.log(0.8));
      // While the web is being woven, gas and points step back: galaxies lead.
      const weaving = web * (1 - late);
      const gasPalette = mixPalette(
        mixPalette(mixPalette(DARK_GAS, YOUNG_GAS, ignited ? mix(0.6, 1, starlight) : 0.6 * smoothstep((dark - 0.6) / 0.4)), WEB_GAS, web),
        LATE_GAS,
        late,
      );

      // --- Reionization (Planck 2018 VI, Lewis 2008): once the gas is neutral.
      const ionizedFraction = opaque || fog > 0.25 ? 0 : reionizationFraction(p.z);
      const bubbles = Math.max(0, 4 * ionizedFraction * (1 - ionizedFraction));

      // --- Local views: a gradual approach in log time, then the orbit.
      const approachRaw = Math.log(t / tMilkyWay) / Math.log(tSolar / tMilkyWay);
      const approach = smoothstep((approachRaw - (1 - LOCAL_APPROACH_SHARE)) / LOCAL_APPROACH_SHARE);
      const orbitPhase = smoothstep((t - tSolar) / (tEarth - tSolar));
      const solarDisc = approach * (1 - orbitPhase);
      const protoEarth = orbitPhase * (1 - smoothstep((t - tEarth) / (cosmology.age - tEarth)));
      // The surroundings dim behind the nearby bodies.
      const surroundings = 1 - 0.65 * solarDisc - 0.94 * protoEarth;
      const matterYoung = 1 - smoothstep((D - 0.2) / 0.6);

      const firstLight = t < tRecombination ? between(t, (1 - FOG_LEAD) * tRecombination, (1 - 0.4 * FOG_LEAD) * tRecombination) : gasShare < 1 ? 1 : 0;
      const after = gasShare;
      return {
        speculative: false,
        media: {
          ...NO_MEDIA,
          plasma: t < tRecombination && firstLight < 1 ? 1 : 0,
          firstLight,
          gas: gasShare,
        },
        stretch: 1,
        sheetCalm: 1,
        ignite: 1,
        flash: 0,
        colour: clampedBlackbodySrgb(T),
        intensity: visible * PLASMA_LEVEL,
        // Follows the temperature through a smooth crossover: no step.
        confined: between(lnT, lnTHadrons + Math.log(6), lnTHadrons),
        calm: between(lnT, lnTHadrons - Math.log(3), lnTNuclei + Math.log(3)),
        sparks: Math.exp(-((Math.log(t / tNuclei) / 1.6) ** 2)),
        cmbHot: clampedBlackbodySrgb(T * 1.3),
        cmbCold: clampedBlackbodySrgb(T * 0.75),
        cmbLevel: t > (1 - FOG_LEAD) * tRecombination ? visible : 0,
        fog,
        gasLevel: gasShare * surroundings * (1 - 0.25 * weaving) * mix(mix(1.1, 1.5, dark), 1.25, lateness),
        gasPalette,
        gasFloor: mix(mix(-1.6, -0.7, dark), 0.25, lateness),
        gasPower: mix(mix(1.3, 2.1, dark), 2.6, lateness) + 0.5 * weaving,
        gasOpacity: mix(mix(7, 8, dark), 5, lateness),
        gasDetail: mix(mix(0.8, 1.3, dark), 0.5, lateness),
        growthD: D,
        ionizedFraction,
        reionBubbles: bubbles < 1e-3 ? 0 : bubbles,
        matterLevel: ignited ? (2 - lateness) * (1.6 - 0.6 * smoothstep((D - 0.05) / 0.5)) * mix(1, 1.4, matterYoung) * mix(0.55, 1, starlight) * (1 - 0.6 * weaving) * surroundings : 0,
        haloLevel: 0.6 - 0.1 * lateness,
        matterGain: 1 + 7 * (1 - smoothstep((D - 0.05) / 0.25)),
        matterYoung,
        matterSoft: 1 - smoothstep((D - 0.05) / 0.35),
        matterPalette: MATTER_PALETTE,
        galaxiesVisible: ignited ? 1 - 0.9 * protoEarth : 0,
        dFirstStars,
        orbitPhase,
        solarDisc,
        protoEarth,
        exposure: mix(EARLY_LOOK.exposure, 1.15, after),
        bloomStrength: mix(EARLY_LOOK.bloomStrength, 0.3, after),
        saturation: mix(EARLY_LOOK.saturation, 1.35, after),
        vignette: mix(EARLY_LOOK.vignette, 0.38, after),
      };
    },
  };
}
