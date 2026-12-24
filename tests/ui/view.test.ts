// What the panel shows: values only where the model applies, and the right texts.

import { describe, expect, it } from 'vitest';
import { MESSAGES } from '../../src/i18n';
import {
  ASTRONOMICAL_UNIT,
  ELECTROWEAK_CROSSOVER_GEV,
  LIGHT_YEAR,
  PLANCK2018_DERIVED,
  SUN_CENTRAL_TEMPERATURE_K,
  accelerationOnset,
  createCosmology,
  gevToKelvin,
  matterLambdaEquality,
} from '../../src/physics';
import { EPOCHS, resolveEpochs } from '../../src/timeline';
import { panelView, type Context, type PanelView } from '../../src/ui/view';

const cosmology = createCosmology();
const epochs = resolveEpochs(cosmology, EPOCHS);
const context: Context = {
  cosmology,
  epochs,
  milestones: {
    acceleration: accelerationOnset(cosmology).t,
    darkEnergy: matterLambdaEquality(cosmology).t,
  },
  lastScattering: cosmology.timeAtRedshift(PLANCK2018_DERIVED.zStar.value),
};
const at = (id: string) => epochs.find((e) => e.id === id)!.anchor;
const human = (view: PanelView, key: string) => view.human!.find((r) => r.key === key)?.text;
const technical = (view: PanelView, key: string) => view.technical!.find((r) => r.key === key)!;

describe('panel view', () => {
  it('shows no physical values in the speculative tier', () => {
    const tEW = cosmology.timeAtTemperature(gevToKelvin(ELECTROWEAK_CROSSOVER_GEV));
    for (const t of [at('planck'), at('inflation'), tEW * 0.9]) {
      const view = panelView(context, t, 'es', MESSAGES.es);
      expect(view.human).toBeNull();
      expect(view.technical).toBeNull();
      expect(view.tier).toBe(MESSAGES.es.tier.speculative);
    }
  });

  it('shows the model values, with the approved label, from the electroweak crossover on', () => {
    for (const id of ['quarks', 'recombination', 'today']) {
      const view = panelView(context, at(id), 'en', MESSAGES.en);
      expect(view.human!.map((r) => r.label)).toContain('Radius of the region we observe today');
      expect(view.technical!.map((r) => r.label)).toContain('Radius of the region we observe today');
    }
  });

  it('gives today: no lookback, z = 0 and the current radius', () => {
    const view = panelView(context, cosmology.age, 'en', MESSAGES.en);
    expect(view.lookback).toBeNull();
    expect(view.time).toBe('13.8 billion years');
    expect(technical(view, 'redshift').value).toBe('0');
    expect(technical(view, 'observedRegion').value).toBe('46.2 billion light-years');
    expect(human(view, 'observedRegion')).toBe('46.2 billion light-years');
    expect(view.description).toContain('6.14 billion years ago');
    // Factors of one say nothing: no distances or light lines, no meaning for z and a.
    expect(human(view, 'distances')).toBeUndefined();
    expect(human(view, 'light')).toBeUndefined();
    expect(technical(view, 'redshift').meaning).toBeNull();
    expect(technical(view, 'scaleFactor').meaning).toBeNull();
  });

  it('gives recombination its model values in Spanish', () => {
    const view = panelView(context, at('recombination'), 'es', MESSAGES.es);
    expect(view.time).toBe('372.000 años');
    expect(technical(view, 'temperature').value).toBe('2970 K');
    expect(technical(view, 'redshift').value).toBe('1090');
    expect(view.valueText).toBe('372.000 años, Recombinación');
  });
});

describe('main layer, in everyday terms', () => {
  it('compares very hot temperatures with the centre of the Sun', () => {
    const view = panelView(context, at('hadrons'), 'es', MESSAGES.es);
    expect(human(view, 'temperature')).toBe('1,82 billones de grados, 116.000 veces la temperatura del centro del Sol');
    // The ratio is the model temperature over the sourced reference.
    const T = cosmology.stateAt(at('hadrons')).physical!.temperatureK;
    expect(Math.round(T / SUN_CENTRAL_TEMPERATURE_K / 1000)).toBe(116);
  });

  // ~10¹² K: "billones" in Spanish (long scale), "trillion" in English (short scale).
  it('names the hadron-epoch temperature with each language scale', () => {
    const es = panelView(context, at('hadrons'), 'es', MESSAGES.es);
    const en = panelView(context, at('hadrons'), 'en', MESSAGES.en);
    expect(human(es, 'temperature')).toBe('1,82 billones de grados, 116.000 veces la temperatura del centro del Sol');
    expect(human(en, 'temperature')).toBe('1.82 trillion degrees, 116,000 times the temperature at the centre of the Sun');
    expect(human(es, 'distances')).toBe('Todo estaba 1,27 billones de veces más cerca que hoy.');
    expect(human(en, 'distances')).toBe('Everything was 1.27 trillion times closer than today.');
  });

  it('uses words, not scientific notation, at every instant with model values', () => {
    const tEW = cosmology.timeAtTemperature(gevToKelvin(ELECTROWEAK_CROSSOVER_GEV));
    for (const locale of ['es', 'en'] as const) {
      for (let i = 0; i <= 400; i++) {
        const t = tEW * (cosmology.age / tEW) ** (i / 400);
        const view = panelView(context, t, locale, MESSAGES[locale]);
        if (view.human === null) continue;
        expect(view.time, `${locale} t = ${t}`).not.toContain('×');
        for (const row of view.human) expect(row.text, `${locale} t = ${t} ${row.key}`).not.toContain('×');
      }
    }
  });

  it('gives degrees Celsius once the temperature is everyday-sized', () => {
    const view = panelView(context, at('recombination'), 'es', MESSAGES.es);
    expect(human(view, 'temperature')).toBe('2700 °C');
    expect(human(view, 'distances')).toBe('Todo estaba 1090 veces más cerca que hoy.');
    expect(human(view, 'expansion')).toBe('Al ritmo de ese instante, las distancias se duplicarían en 434.000 años.');
    expect(human(view, 'light')).toBe('La luz que sale de aquí nos llega hoy estirada 1090 veces.');
  });

  it('measures cold temperatures from absolute zero too', () => {
    const view = panelView(context, at('firstStars'), 'es', MESSAGES.es);
    expect(human(view, 'temperature')).toBe('−202 °C, a 70,9 grados del cero absoluto');
  });

  it('says no light reaches us from before last scattering', () => {
    for (const id of ['quarks', 'hadrons', 'nucleosynthesis']) {
      const view = panelView(context, at(id), 'en', MESSAGES.en);
      expect(human(view, 'light'), id).toBe(MESSAGES.en.panel.lightOpaque);
    }
    const after = panelView(context, context.lastScattering * 1.01, 'en', MESSAGES.en);
    expect(human(after, 'light')).not.toBe(MESSAGES.en.panel.lightOpaque);
  });

  it('never uses astronomical units or megaparsecs', () => {
    for (const locale of ['es', 'en'] as const) {
      for (const e of epochs) {
        const view = panelView(context, e.anchor, locale, MESSAGES[locale]);
        for (const row of view.human ?? []) {
          expect(row.text, `${locale} ${e.id} ${row.key}`).not.toMatch(/\b(ua|au|Mpc)\b/);
        }
      }
    }
  });

  it('pairs each technical factor with its everyday reading', () => {
    const view = panelView(context, at('firstStars'), 'en', MESSAGES.en);
    expect(technical(view, 'redshift')).toMatchObject({ value: '25', meaning: 'Light arrives stretched 1 + z = 26 times.' });
    expect(technical(view, 'scaleFactor').meaning).toContain('1/a = 26 times');
    expect(technical(view, 'hubble').meaning).toContain('135 million years');
  });
});

describe('radius of the region we observe today', () => {
  it('is a(t) times the radius today at every stop, in both layers', () => {
    for (const e of epochs) {
      const p = cosmology.stateAt(e.anchor).physical;
      if (p === null) continue;
      expect(p.observedRegionRadius / (p.a * cosmology.observableRadiusToday), e.id).toBeCloseTo(1, 12);
    }
  });

  // Rolando's report: at z = 25 the panel seemed to show "1.78 billion light-years / 2300 au".
  // They belong to two different stops: 2300 au is the radius at the hadron stop.
  it('shows one distance per instant: 1.78 billion light-years at z = 25', () => {
    const view = panelView(context, at('firstStars'), 'es', MESSAGES.es);
    expect(technical(view, 'redshift').value).toBe('25');
    expect(human(view, 'observedRegion')).toBe('1,78 mil millones de años luz');
    expect(technical(view, 'observedRegion').value).toBe('1,78 mil millones de años luz');
  });

  it('uses km and the Earth-Sun distance when the region is smaller than a light-year', () => {
    const view = panelView(context, at('hadrons'), 'es', MESSAGES.es);
    expect(human(view, 'observedRegion')).toBe('344 mil millones de km, unas 2300 veces la distancia de la Tierra al Sol');
    expect(technical(view, 'observedRegion').value).toBe('2300 ua');
    const r = cosmology.stateAt(at('hadrons')).physical!.observedRegionRadius;
    expect(r).toBeLessThan(LIGHT_YEAR);
    expect(Math.round(r / ASTRONOMICAL_UNIT / 100)).toBe(23);
  });

  it('converts between astronomical units and light-years consistently', () => {
    // IAU: 1 au = 149 597 870 700 m; 1 ly = c × Julian year ≈ 63 241 au.
    expect(LIGHT_YEAR / ASTRONOMICAL_UNIT).toBeCloseTo(63_241.08, 1);
    // 1.78 billion light-years is about 1.1 × 10¹⁴ au, not 2300.
    expect((1.78e9 * LIGHT_YEAR) / ASTRONOMICAL_UNIT).toBeGreaterThan(1e14);
  });

  it('says when an anchor is illustrative', () => {
    for (const e of epochs) {
      const view = panelView(context, e.anchor, 'es', MESSAGES.es);
      expect(view.illustrative !== null, e.id).toBe(e.epoch.illustrativeAnchor);
    }
  });

  it('keeps firstStars free of out-of-interval observed galaxies and lists them inside reionization', () => {
    const starsView = panelView(context, at('firstStars'), 'en', MESSAGES.en);
    expect(starsView.landmarks).toHaveLength(0);

    const reionView = panelView(context, at('reionization'), 'en', MESSAGES.en);
    expect(reionView.landmarks).toHaveLength(2);
    expect(reionView.landmarks[0]!.text).toContain('MoM-z14 (z = 14.4');
  });

  it('cites each observed galaxy with its own source, not the epoch source', () => {
    const view = panelView(context, at('reionization'), 'en', MESSAGES.en);
    expect(view.landmarks.map((l) => l.sources.map((s) => s.url))).toEqual([
      ['https://arxiv.org/abs/2505.11263'],
      ['https://doi.org/10.1038/s41586-024-07860-9'],
    ]);
  });

  it('differentiates inflation, reheating and primordial plasma phases within the early universe', () => {
    const tInflation = 1e-34;
    const tReheating = 5.23e-31;
    const tPrimordial = 5.15e-12; // 5.15 picoseconds

    const viewInflation = panelView(context, tInflation, 'es', MESSAGES.es);
    expect(viewInflation.epochName).toBe('Inflación');
    expect(viewInflation.interval).toBe('Intervalo: de 1 × 10⁻³⁶ s a 1 × 10⁻³² s');

    const viewReheating = panelView(context, tReheating, 'es', MESSAGES.es);
    expect(viewReheating.epochName).toBe('Recalentamiento: Big Bang caliente');
    expect(viewReheating.interval).toBe('Intervalo: de 1 × 10⁻³² s a 1 × 10⁻²⁸ s');

    const viewPrimordial = panelView(context, tPrimordial, 'es', MESSAGES.es);
    expect(viewPrimordial.epochName).toBe('Plasma primordial');
    expect(viewPrimordial.interval).toBe('Intervalo: de 1 × 10⁻²⁸ s a 9,35 picosegundos');
  });

  it('provides structured theoretical frontier information in the speculative tier', () => {
    const viewPlanck = panelView(context, at('planck'), 'es', MESSAGES.es);
    expect(viewPlanck.speculative).not.toBeNull();
    expect(viewPlanck.speculative!.badge).toBe('Frontera de la física teórica');
    expect(viewPlanck.speculative!.state).toContain('no existe aún una teoría confirmada de gravedad cuántica');
    expect(viewPlanck.speculative!.temperature).toContain('escala dimensional');

    const viewReheat = panelView(context, 5.23e-31, 'es', MESSAGES.es);
    expect(viewReheat.speculative).not.toBeNull();
    expect(viewReheat.speculative!.state).toContain('Termalización homogénea');
    expect(viewReheat.speculative!.temperature).not.toContain('1 × 10²⁷ K');
    expect(viewReheat.speculative!.temperature).toContain('nucleosíntesis');

    const viewQuarks = panelView(context, at('quarks'), 'es', MESSAGES.es);
    expect(viewQuarks.speculative).toBeNull();
  });
});

describe('main view (story, figures, tier badges)', () => {
  it('gives time, epoch and key fact for the main view', () => {
    const viewToday = panelView(context, cosmology.age, 'es', MESSAGES.es);
    expect(viewToday.time).toBe('13,8 mil millones de años');
    expect(viewToday.epochName).toBe('Hoy');
    expect(viewToday.keyData).toContain('energía oscura');

    const viewPlanck = panelView(context, at('planck'), 'en', MESSAGES.en);
    expect(viewPlanck.epochName).toBe('Planck epoch');
    expect(viewPlanck.keyData).toContain('no confirmed theory of quantum gravity');
    expect(viewPlanck.keyData).not.toMatch(/quantum foam/i);
  });

  it('leads with the milestone where there is one, and with the key fact elsewhere', () => {
    const viewReheat = panelView(context, 1e-30, 'es', MESSAGES.es);
    expect(viewReheat.milestone).not.toBeNull();
    expect(viewReheat.milestone!.id).toBe('reheating');
    expect(viewReheat.milestone!.title).toBe('El Big Bang caliente');

    const viewRecomb = panelView(context, at('recombination'), 'en', MESSAGES.en);
    expect(viewRecomb.milestone).not.toBeNull();
    expect(viewRecomb.milestone!.id).toBe('recombination');
    expect(viewRecomb.milestone!.title).toBe('Recombination and first light');

    const viewDarkAges = panelView(context, at('darkAges'), 'es', MESSAGES.es);
    expect(viewDarkAges.milestone).toBeNull();
    expect(viewDarkAges.lede).toBe(viewDarkAges.keyData);
    expect(viewReheat.lede).toBe(viewReheat.milestone!.detail);
  });

  it('provides correct tier badges across all regimes', () => {
    const viewSpec = panelView(context, at('planck'), 'es', MESSAGES.es);
    expect(viewSpec.tierKey).toBe('speculative');
    expect(viewSpec.tierBadge).toBe('Frontera teórica');

    const viewExtrap = panelView(context, at('quarks'), 'es', MESSAGES.es);
    expect(viewExtrap.tierKey).toBe('extrapolated');
    expect(viewExtrap.tierBadge).toBe('Física de aceleradores');

    const viewObs = panelView(context, at('recombination'), 'es', MESSAGES.es);
    expect(viewObs.tierKey).toBe('observed');
    expect(viewObs.tierBadge).toBe('Régimen observacional');
  });

  it('exposes a 3-level evidence label that agrees with the full one at every stop', () => {
    for (const locale of ['es', 'en'] as const) {
      for (const e of epochs) {
        const view = panelView(context, e.anchor, locale, MESSAGES[locale]);
        expect(view.evidence.toLowerCase()).toContain(view.evidenceLabel.toLowerCase());
      }
    }
    expect(panelView(context, at('planck'), 'es', MESSAGES.es).evidenceLevel).toBe('speculative');
    expect(panelView(context, at('quarks'), 'es', MESSAGES.es).evidenceLevel).toBe('inferred');
    expect(panelView(context, at('firstStars'), 'en', MESSAGES.en).evidenceLevel).toBe('inferred');
    expect(panelView(context, at('recombination'), 'en', MESSAGES.en).evidenceLevel).toBe('observed');
  });

  it('provides an interpolated in-scene visual licence for every stop and sub-phase', () => {
    const instants = [...epochs.map((e) => e.anchor), 5.23e-31, 5.15e-12];
    for (const locale of ['es', 'en'] as const) {
      for (const t of instants) {
        const view = panelView(context, t, locale, MESSAGES[locale]);
        expect(view.sceneLicence.length).toBeGreaterThan(20);
        expect(view.sceneLicence).not.toMatch(/[{}]/);
      }
    }
    expect(panelView(context, at('recombination'), 'en', MESSAGES.en).sceneLicence).toContain('10,000x');
    expect(panelView(context, at('today'), 'en', MESSAGES.en).sceneLicence).toContain('not a real galaxy map');
    expect(panelView(context, at('milkyWay'), 'es', MESSAGES.es).sceneLicence).toContain('reionización');
  });

  it('shows BBN 75% H / 25% He and deuterium bottleneck directly in the UI', () => {
    const esView = panelView(context, at('nucleosynthesis'), 'es', MESSAGES.es);
    expect(human(esView, 'composition')).toMatch(/75\s*%.*hidrógeno.*25\s*%.*helio/);
    expect(human(esView, 'composition')).toContain('cuello de botella del deuterio');
    expect(esView.keyData).toMatch(/75\s*%.*25\s*%/);
    expect(esView.milestone!.detail).toMatch(/75\s*%.*25\s*%/);

    const enView = panelView(context, at('nucleosynthesis'), 'en', MESSAGES.en);
    expect(human(enView, 'composition')).toMatch(/75\s*%.*hydrogen.*25\s*%.*helium/);
    expect(enView.description).toContain('deuterium bottleneck');
    expect(enView.keyData).toMatch(/75\s*%.*25\s*%/);
  });

  it('avoids z / 1 + z redundancy at recombination while keeping 1 + z elsewhere', () => {
    const recomb = panelView(context, at('recombination'), 'en', MESSAGES.en);
    const zRow = technical(recomb, 'redshift');
    expect(zRow.value).toBe('1,090');
    expect(zRow.meaning).not.toContain('1,090');
    expect(zRow.meaning).not.toContain('1090');
    expect(zRow.meaning).toContain('1 + z');

    const reion = panelView(context, at('reionization'), 'en', MESSAGES.en);
    const reionZ = technical(reion, 'redshift');
    expect(reionZ.meaning).toContain('1 + z');
    expect(reionZ.meaning).toContain('8.82');
  });

  it('enforces cosmological fidelity wording across quarks, hadrons, inflation and solarSystem', () => {
    const quarksEs = panelView(context, at('quarks'), 'es', MESSAGES.es);
    const quarksEn = panelView(context, at('quarks'), 'en', MESSAGES.en);
    expect(quarksEs.description).toContain('1,85 mil billones');
    expect(quarksEs.description).not.toMatch(/hirviente/i);
    expect(quarksEn.description).toContain('1.85 quadrillion');
    expect(quarksEn.description).not.toMatch(/boiling/i);

    for (const locale of ['es', 'en'] as const) {
      const hadrons = panelView(context, at('hadrons'), locale, MESSAGES[locale]);
      for (const text of [hadrons.description, hadrons.keyData, hadrons.milestone!.detail]) {
        expect(text).not.toMatch(/thermal drop|descenso térmico|grumos|clumps/i);
      }
      expect(MESSAGES[locale].licences.plasma.detail).not.toMatch(/thermal drop|descenso térmico/i);
      const inflation = panelView(context, at('inflation'), locale, MESSAGES[locale]);
      expect(inflation.description).not.toMatch(/hebras|strands|bands|bandas/i);
      expect(MESSAGES[locale].callout.solarSystemSub).not.toMatch(/ori[oó]n/i);
      const solar = panelView(context, at('solarSystem'), locale, MESSAGES[locale]);
      expect(solar.description).toMatch(/hipótesis|hypothesis/i);
      expect(solar.keyData).toMatch(/hipótesis|hypothesis/i);
    }
  });

  it('keeps three figures on screen, with the figure apart from its unit', () => {
    const recombination = panelView(context, at('recombination'), 'es', MESSAGES.es).hud;
    expect(recombination.time).toEqual({ value: '372.000', unit: 'años' });
    expect(recombination.temperature).toEqual({ value: '2970', unit: 'K' });
    expect(recombination.distances).toEqual({ value: '1090', unit: 'veces menores que hoy' });

    const quarks = panelView(context, at('quarks'), 'en', MESSAGES.en).hud;
    expect(quarks.temperature).toEqual({ value: '1.85', unit: 'quadrillion\u00a0K' });
    expect(panelView(context, cosmology.age, 'es', MESSAGES.es).hud).toEqual({
      time: { value: '13,8', unit: 'mil millones de años' },
      temperature: { value: '2,73', unit: 'K' },
      distances: { value: '1', unit: 'vez las de hoy' },
    });
  });

  it('gives only the time where the model has no values', () => {
    for (const t of [at('planck'), at('inflation'), 1e-30, 1e-20]) {
      const { hud } = panelView(context, t, 'es', MESSAGES.es);
      expect(hud.time.value).toMatch(/\d/);
      expect(hud.temperature).toBeNull();
      expect(hud.distances).toBeNull();
    }
  });

  it('gives inflation, reheating and the plasma after it their own text', () => {
    const key = (t: number) => panelView(context, t, 'es', MESSAGES.es).storyKey;
    expect(key(at('inflation'))).toBe('inflation');
    expect(key(1e-32)).toBe('reheating');
    expect(key(1e-20)).toBe('primordialPlasma');
    for (const e of epochs) expect(key(e.anchor)).toBe(e.id);
  });
});
