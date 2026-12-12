// What the panel shows for an instant, as strings. Pure, so that the rules
// (no values in the speculative tier, labels, significant figures, everyday
// comparisons) are tested
// without a browser.

import { fill, type Locale, type Messages } from '../i18n';
import {
  ASTRONOMICAL_UNIT,
  BBN_HELIUM_MASS_FRACTION,
  BBN_HYDROGEN_MASS_FRACTION,
  CELSIUS_ZERO_K,
  CMB_ANISOTROPY_FRACTION,
  CMB_ANISOTROPY_MICROKELVIN,
  ELECTROWEAK_CROSSOVER_GEV,
  INFLATION_ENERGY_UPPER_BOUND_GEV,
  LIGHT_YEAR,
  NEUTRON_FREEZE_OUT_GEV,
  PLANCK_TEMPERATURE_K,
  SUN_CENTRAL_TEMPERATURE_K,
  SUN_SURFACE_TEMPERATURE_K,
  gevToKelvin,
  type Cosmology,
} from '../physics';
import { CMB_CONTRAST_EXAGGERATION } from '../scene/visualMap';
import {
  COMPARISON_SOURCES,
  MODEL_SOURCES,
  SOURCES,
  epochIndexAt,
  evidenceLevel,
  type EvidenceLevel,
  type ResolvedEpoch,
  type Source,
} from '../timeline';
import {
  formatCelsius,
  formatCount,
  formatDate,
  formatDuration,
  formatHubble,
  formatLength,
  formatNumber,
  formatPercent,
  formatTemperature,
  formatThermalEnergy,
  roundSignificant,
} from './format';

/** Above this temperature [K] the panel also gives k_B·T (≈ 1 keV). */
const THERMAL_ENERGY_FROM_K = 1e7;

export interface Context {
  readonly cosmology: Cosmology;
  readonly epochs: readonly ResolvedEpoch[];
  /** Times [s] of the dark-energy milestones quoted in the text for today. */
  readonly milestones: { readonly acceleration: number; readonly darkEnergy: number };
  /** Time [s] of last scattering (z*): before it, no light from the instant reaches us. */
  readonly lastScattering: number;
}

/** From this temperature [K] on, °C and K are indistinguishable: compare with the Sun instead. */
const HOT_FROM_K = 1e4;

function humanTemperature(kelvin: number, locale: Locale, m: Messages): string {
  if (kelvin >= HOT_FROM_K) {
    const core = kelvin >= SUN_CENTRAL_TEMPERATURE_K;
    return fill(m.panel.temperatureHot, {
      degrees: formatCount(kelvin, locale, m.units),
      ratio: formatCount(kelvin / (core ? SUN_CENTRAL_TEMPERATURE_K : SUN_SURFACE_TEMPERATURE_K), locale, m.units),
      reference: core ? m.panel.sunCore : m.panel.sunSurface,
    });
  }
  const celsius = formatCelsius(kelvin, locale);
  return kelvin < CELSIUS_ZERO_K
    ? fill(m.panel.temperatureCold, { celsius, kelvin: formatNumber(kelvin, locale) })
    : fill(m.panel.temperatureCelsius, { celsius });
}

/** A line of the main layer: a value in everyday terms. */
export interface HumanRow {
  readonly key: 'temperature' | 'composition' | 'distances' | 'observedRegion' | 'expansion' | 'light';
  readonly label: string;
  readonly text: string;
}

/** A row of the technical layer: the exact value and what it means. */
export interface TechnicalRow {
  readonly key: 'temperature' | 'redshift' | 'scaleFactor' | 'hubble' | 'hubbleRadius' | 'observedRegion';
  readonly label: string;
  readonly value: string;
  readonly meaning: string | null;
}

export interface SpeculativeView {
  readonly badge: string;
  readonly badgeSub: string;
  readonly stateLabel: string;
  readonly state: string;
  readonly tempLabel: string;
  readonly temperature: string;
  readonly forcesLabel: string;
  readonly forces: string;
  readonly limitLabel: string;
  readonly limit: string;
}

export interface TickerView {
  readonly cosmicTimeLabel: string;
  readonly time: string;
  readonly lookbackLabel: string | null;
  readonly lookback: string | null;
  readonly epochLabel: string;
  readonly epochName: string;
  readonly evidenceLevel: EvidenceLevel;
  readonly evidenceLabel: string;
  readonly keyDataLabel: string;
  readonly keyData: string;
  readonly sceneLicenceLabel: string;
  readonly sceneLicence: string;
  readonly sceneLicenceHint: string;
}

export interface FlashCardView {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly meta: string;
  readonly milestoneLabel: string;
  readonly closeLabel: string;
}

export interface PanelView {
  readonly epochIndex: number;
  readonly time: string;
  readonly lookback: string | null;
  readonly epochName: string;
  readonly evidence: string;
  readonly evidenceLevel: EvidenceLevel;
  readonly evidenceLabel: string;
  readonly sceneLicence: string;
  readonly interval: string | null;
  readonly illustrative: string | null;
  readonly description: string;
  /** Observations dated inside the epoch, each with its own sources. */
  readonly landmarks: readonly { readonly text: string; readonly sources: readonly Source[] }[];
  readonly sources: readonly Source[];
  /** Main layer; null in the speculative tier, where the model gives no values. */
  readonly human: readonly HumanRow[] | null;
  /** Technical layer; null in the speculative tier. */
  readonly technical: readonly TechnicalRow[] | null;
  readonly tier: string;
  readonly tierKey: 'speculative' | 'extrapolated' | 'observed';
  readonly tierBadge: string;
  readonly speculative: SpeculativeView | null;
  readonly modelSources: readonly Source[];
  readonly comparisonSources: readonly Source[];
  /** aria-valuetext of the control. */
  readonly valueText: string;
  readonly ticker: TickerView;
  readonly flashCard: FlashCardView | null;
}

export function buildSpeculativeView(t: number, tEW: number, locale: Locale, m: Messages): SpeculativeView {
  const spec = m.speculative;
  const upperBound = formatTemperature(gevToKelvin(INFLATION_ENERGY_UPPER_BOUND_GEV), locale, m.units);
  let phase: { state: string; temp: string; forces: string; limit: string };

  if (t < 1e-36) {
    phase = {
      state: spec.planck.state,
      temp: fill(spec.planck.temp, {
        temp: formatTemperature(PLANCK_TEMPERATURE_K, locale, m.units),
      }),
      forces: spec.planck.forces,
      limit: fill(spec.planck.limit, {
        energy: formatThermalEnergy(PLANCK_TEMPERATURE_K, locale, m.units),
      }),
    };
  } else if (t < 1e-32) {
    phase = {
      state: spec.inflation.state,
      temp: spec.inflation.temp,
      forces: spec.inflation.forces,
      limit: fill(spec.inflation.limit, { upperBound }),
    };
  } else if (t <= 1e-28) {
    const bbnTempK = gevToKelvin(NEUTRON_FREEZE_OUT_GEV);
    phase = {
      state: spec.reheating.state,
      temp: fill(spec.reheating.temp, {
        bbnTemp: formatTemperature(bbnTempK, locale, m.units),
        bbnEnergy: formatThermalEnergy(bbnTempK, locale, m.units),
        upperBound,
      }),
      forces: spec.reheating.forces,
      limit: fill(spec.reheating.limit, { upperBound }),
    };
  } else {
    phase = {
      state: spec.primordialPlasma.state,
      temp: fill(spec.primordialPlasma.temp, {
        tempLow: formatTemperature(gevToKelvin(ELECTROWEAK_CROSSOVER_GEV), locale, m.units),
        upperBound,
      }),
      forces: spec.primordialPlasma.forces,
      limit: fill(spec.primordialPlasma.limit, { upperBound }),
    };
  }

  return {
    badge: spec.badge,
    badgeSub: spec.badgeSub,
    stateLabel: spec.stateLabel,
    state: phase.state,
    tempLabel: spec.tempLabel,
    temperature: phase.temp,
    forcesLabel: spec.forcesLabel,
    forces: phase.forces,
    limitLabel: spec.limitLabel,
    limit: phase.limit,
  };
}

const MODEL_SOURCE_LIST: readonly Source[] = MODEL_SOURCES.map((id) => SOURCES[id]);
const COMPARISON_SOURCE_LIST: readonly Source[] = COMPARISON_SOURCES.map((id) => SOURCES[id]);
const tEwCache = new WeakMap<Cosmology, number>();
const landmarkCache = new WeakMap<Context, Map<string, readonly { readonly text: string; readonly sources: readonly Source[] }[]>>();

function electroweakTime(cosmology: Cosmology): number {
  let cached = tEwCache.get(cosmology);
  if (cached === undefined) {
    cached = cosmology.timeAtTemperature(gevToKelvin(ELECTROWEAK_CROSSOVER_GEV));
    tEwCache.set(cosmology, cached);
  }
  return cached;
}

export function panelView(context: Context, t: number, locale: Locale, m: Messages): PanelView {
  const { cosmology, epochs, milestones } = context;
  const duration = (seconds: number): string => formatDuration(seconds, locale, m.units);
  const epochIndex = epochIndexAt(epochs, t);
  const resolved = epochs[epochIndex]!;
  const { epoch } = resolved;
  const text = m.epochs[epoch.id];
  const state = cosmology.stateAt(t);

  const time = duration(t);
  const lookbackSeconds = cosmology.age - t;
  const lookback = lookbackSeconds > 0 ? duration(lookbackSeconds) : null;

  const tEW = electroweakTime(cosmology);

  let epochName = text.name;
  let rawDescription = text.description;
  let intervalText: string | null =
    resolved.start !== resolved.end
      ? fill(m.panel.interval, { start: duration(resolved.start), end: duration(resolved.end) })
      : null;

  if (epoch.id === 'inflation') {
    if (t < 1e-32) {
      epochName = text.name;
      rawDescription = text.description;
      intervalText = fill(m.panel.interval, { start: duration(1e-36), end: duration(1e-32) });
    } else if (t <= 1e-28) {
      epochName = m.epochs.inflation.reheatingName ?? text.name;
      rawDescription = m.epochs.inflation.reheatingDescription ?? text.description;
      intervalText = fill(m.panel.interval, { start: duration(1e-32), end: duration(1e-28) });
    } else {
      epochName = m.epochs.inflation.primordialPlasmaName ?? text.name;
      rawDescription = m.epochs.inflation.primordialPlasmaDescription ?? text.description;
      intervalText = fill(m.panel.interval, { start: duration(1e-28), end: duration(tEW) });
    }
  }

  const hFrac = formatPercent(BBN_HYDROGEN_MASS_FRACTION, locale);
  const heFrac = formatPercent(BBN_HELIUM_MASS_FRACTION, locale);
  const ewTemp = formatCount(gevToKelvin(ELECTROWEAK_CROSSOVER_GEV), locale, m.units);
  const cmbExaggeration = formatNumber(CMB_CONTRAST_EXAGGERATION, locale);
  const cmbFraction = formatNumber(CMB_ANISOTROPY_FRACTION, locale);
  const cmbMicrokelvin = formatNumber(CMB_ANISOTROPY_MICROKELVIN, locale);

  const description = fill(rawDescription, {
    acceleration: duration(cosmology.age - milestones.acceleration),
    darkEnergy: duration(cosmology.age - milestones.darkEnergy),
    ewTemp,
    hFrac,
    heFrac,
    cmbFraction,
  });

  let ctxLandmarks = landmarkCache.get(context);
  if (!ctxLandmarks) {
    ctxLandmarks = new Map();
    landmarkCache.set(context, ctxLandmarks);
  }
  const lmKey = `${locale}:${epochIndex}`;
  let landmarks = ctxLandmarks.get(lmKey);
  if (!landmarks) {
    landmarks = resolved.landmarks.map((landmark) => {
      const landmarkText = (m.landmarks as Readonly<Record<string, { name: string; description: string }>>)[
        landmark.id
      ];
      if (!landmarkText) throw new Error(`no text for landmark ${landmark.id}`);
      let zStr = '—';
      if (landmark.source.at.kind === 'redshift') {
        zStr = formatNumber(landmark.source.at.z, locale);
      } else {
        const p = cosmology.stateAt(landmark.time).physical;
        if (p !== null) {
          zStr = formatNumber(1 / p.a - 1, locale);
        }
      }
      return {
        text: fill(m.panel.landmark, {
          name: landmarkText.name,
          z: zStr,
          time: duration(landmark.time),
          description: fill(landmarkText.description, {
            date: landmark.source.recordAsOf ? formatDate(landmark.source.recordAsOf, locale) : '',
          }),
        }),
        sources: landmark.source.sources.map((id) => SOURCES[id]),
      };
    });
    ctxLandmarks.set(lmKey, landmarks);
  }

  let human: HumanRow[] | null = null;
  let technical: TechnicalRow[] | null = null;
  if (state.physical !== null) {
    const p = state.physical;
    const count = (x: number): string => formatCount(x, locale, m.units);
    const stretch = 1 / p.a;
    const doubling = Math.LN2 / p.hubble;

    human = [
      { key: 'temperature', label: m.panel.temperatureLabel, text: humanTemperature(p.temperatureK, locale, m) },
    ];
    if (epoch.id === 'nucleosynthesis') {
      human.push({
        key: 'composition',
        label: m.panel.compositionLabel,
        text: fill(m.panel.compositionBbn, { hFrac, heFrac }),
      });
    }
    // Today the factors are 1: nothing to say.
    if (roundSignificant(stretch) > 1) {
      human.push({ key: 'distances', label: m.panel.distancesLabel, text: fill(m.panel.distances, { factor: count(stretch) }) });
    }
    human.push({
      key: 'observedRegion',
      label: m.panel.observedRegion,
      text:
        p.observedRegionRadius < LIGHT_YEAR
          ? fill(m.panel.regionNear, {
              km: count(p.observedRegionRadius / 1e3),
              ratio: count(p.observedRegionRadius / ASTRONOMICAL_UNIT),
            })
          : formatLength(p.observedRegionRadius, locale, m.units),
    });
    human.push({ key: 'expansion', label: m.panel.expansionLabel, text: fill(m.panel.expansion, { time: duration(doubling) }) });
    if (t < context.lastScattering) {
      human.push({ key: 'light', label: m.panel.lightLabel, text: m.panel.lightOpaque });
    } else if (roundSignificant(stretch) > 1) {
      human.push({ key: 'light', label: m.panel.lightLabel, text: fill(m.panel.lightStretched, { factor: count(stretch) }) });
    }

    const factor = formatNumber(stretch, locale);
    const zStr = formatNumber(p.z, locale);
    // Today 1 + z = 1/a = 1: the meaning line would say nothing.
    const stretched = roundSignificant(stretch) > 1;
    const redshiftMeaning = !stretched
      ? null
      : zStr === factor
        ? m.panel.redshiftMeaningHighZ
        : fill(m.panel.redshiftMeaning, { factor });
    technical = [
      {
        key: 'temperature',
        label: m.panel.temperature,
        value: formatTemperature(p.temperatureK, locale, m.units),
        meaning:
          p.temperatureK >= THERMAL_ENERGY_FROM_K
            ? fill(m.panel.thermalEnergy, { energy: formatThermalEnergy(p.temperatureK, locale, m.units) })
            : null,
      },
      { key: 'redshift', label: m.panel.redshift, value: zStr, meaning: redshiftMeaning },
      {
        key: 'scaleFactor',
        label: m.panel.scaleFactor,
        value: formatNumber(p.a, locale),
        meaning: stretched ? fill(m.panel.scaleFactorMeaning, { factor }) : null,
      },
      {
        key: 'hubble',
        label: m.panel.hubble,
        value: formatHubble(p.hubble, locale, m.units),
        meaning: fill(m.panel.hubbleMeaning, { time: duration(doubling) }),
      },
      {
        key: 'hubbleRadius',
        label: m.panel.hubbleRadius,
        value: formatLength(p.hubbleRadius, locale, m.units),
        meaning: m.panel.hubbleRadiusMeaning,
      },
      {
        key: 'observedRegion',
        label: m.panel.observedRegion,
        value: formatLength(p.observedRegionRadius, locale, m.units),
        meaning: fill(m.panel.observedRegionMeaning, {
          today: formatLength(cosmology.observableRadiusToday, locale, m.units),
        }),
      },
    ];
  }

  let tickerItemKey: keyof typeof m.ticker.items = 'today';
  if (epoch.id === 'inflation') {
    if (t < 1e-32) tickerItemKey = 'inflation';
    else if (t <= 1e-28) tickerItemKey = 'reheating';
    else tickerItemKey = 'primordialPlasma';
  } else if (epoch.id in m.ticker.items) {
    tickerItemKey = epoch.id as keyof typeof m.ticker.items;
  }
  const keyData = fill(m.ticker.items[tickerItemKey], { hFrac, heFrac });
  const sceneLicence = fill(m.licences.inScene[tickerItemKey], {
    hFrac,
    heFrac,
    cmbExaggeration,
    cmbFraction,
    cmbMicrokelvin,
  });
  const evLevel = evidenceLevel(epoch.evidence);
  const evLabel = m.evidenceLevels[evLevel];

  const ticker: TickerView = {
    cosmicTimeLabel: m.ticker.cosmicTime,
    time,
    lookbackLabel: lookback !== null ? m.ticker.lookback : null,
    lookback,
    epochLabel: m.ticker.epoch,
    epochName,
    evidenceLevel: evLevel,
    evidenceLabel: evLabel,
    keyDataLabel: m.ticker.keyData,
    keyData,
    sceneLicenceLabel: m.licences.sceneLabel,
    sceneLicence,
    sceneLicenceHint: m.licences.sceneClickHint,
  };

  let milestoneId: keyof typeof m.flash.items | null = null;
  if (epoch.id === 'inflation' && t >= 1e-32 && t <= 1e-28) {
    milestoneId = 'reheating';
  } else if (epoch.id === 'hadrons') {
    milestoneId = 'hadrons';
  } else if (epoch.id === 'nucleosynthesis') {
    milestoneId = 'nucleosynthesis';
  } else if (epoch.id === 'recombination') {
    milestoneId = 'recombination';
  } else if (epoch.id === 'firstStars') {
    milestoneId = 'firstStars';
  } else if (epoch.id === 'milkyWay') {
    milestoneId = 'milkyWay';
  } else if (epoch.id === 'solarSystem') {
    milestoneId = 'solarSystem';
  } else if (epoch.id === 'earth') {
    milestoneId = 'earth';
  } else if (epoch.id === 'today') {
    milestoneId = 'today';
  }

  const flashMeta = (() => {
    if (state.physical === null) return time;
    const p = state.physical;
    if (p.temperatureK >= 1000) return `${time} · ${formatTemperature(p.temperatureK, locale, m.units)}`;
    if (p.z >= 0.05) return `${time} · z = ${formatNumber(p.z, locale)}`;
    return time;
  })();

  const flashCard: FlashCardView | null = milestoneId
    ? {
        id: milestoneId,
        title: m.flash.items[milestoneId].title,
        detail: fill(m.flash.items[milestoneId].detail, { hFrac, heFrac }),
        meta: flashMeta,
        milestoneLabel: m.flash.milestone,
        closeLabel: m.flash.close,
      }
    : null;

  return {
    epochIndex,
    time,
    lookback,
    epochName,
    evidence: m.evidence[epoch.evidence],
    evidenceLevel: evLevel,
    evidenceLabel: evLabel,
    sceneLicence,
    interval: intervalText,
    illustrative: epoch.illustrativeAnchor ? m.panel.illustrative : null,
    description,
    landmarks,
    sources: epoch.sources.map((id) => SOURCES[id]),
    human,
    technical,
    tier: m.tier[state.tier],
    tierKey: state.tier,
    tierBadge: m.meta.tierBadges[state.tier],
    speculative: state.physical === null ? buildSpeculativeView(t, tEW, locale, m) : null,
    modelSources: MODEL_SOURCE_LIST,
    comparisonSources: COMPARISON_SOURCE_LIST,
    valueText: fill(m.control.valueText, { time, epoch: epochName }),
    ticker,
    flashCard,
  };
}
