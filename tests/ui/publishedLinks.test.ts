import { describe, expect, it } from 'vitest';
import { detectLocale, LOCALES, MESSAGES } from '../../src/i18n';
import {
  accelerationOnset, createCosmology, JULIAN_YEAR, matterLambdaEquality, PLANCK2018_DERIVED,
} from '../../src/physics';
import { createTimeScale, EPOCHS, resolveEpochs, type EpochId } from '../../src/timeline';
import { initialPositionFromUrl } from '../../src/ui/urlState';
import { panelView } from '../../src/ui/view';

const cosmology = createCosmology();
const epochs = resolveEpochs(cosmology, EPOCHS);
const scale = createTimeScale(epochs.map(e => e.anchor));
const context = {
  cosmology, epochs,
  milestones: {
    acceleration: accelerationOnset(cosmology).t,
    darkEnergy: matterLambdaEquality(cosmology).t,
  },
  lastScattering: cosmology.timeAtRedshift(PLANCK2018_DERIVED.zStar.value),
};

// Keep the public examples independent of the alias map and the URL builder.
const slugs = {
  planck: 'planck', inflation: 'inflacion', reheating: 'recalentamiento', quarks: 'quarks',
  hadrons: 'hadrones', nucleosynthesis: 'nucleosintesis', recombination: 'recombinacion',
  darkAges: 'edad-oscura', firstStars: 'primeras-estrellas', reionization: 'reionizacion',
  milkyWay: 'via-lactea', solarSystem: 'sistema-solar', earth: 'tierra', today: 'hoy',
} satisfies Record<EpochId | 'reheating', string>;

function openLink(query: string) {
  const pos = initialPositionFromUrl(query, epochs, scale);
  expect(pos.explicit).toBe(true);
  const locale = detectLocale(query);
  const t = scale.timeAt(pos.u);
  return { t, ...panelView(context, t, locale, MESSAGES[locale]).ticker };
}

describe.each(LOCALES)('published links in %s', locale => {
  const m = MESSAGES[locale];
  it.each(Object.keys(slugs) as (keyof typeof slugs)[])('displays the correct name for %s', id => {
    const expected = id === 'reheating' ? m.epochs.inflation.reheatingName : m.epochs[id].name;
    for (const slug of new Set([id, slugs[id]])) {
      expect(openLink('?lang=' + locale + '&epoch=' + slug).epochName).toBe(expected);
    }
  });

  it.each([
    ['solarSystem', '290917665985873400'],
    ['earth', '291779188465873400'],
  ] as const)('lands on the model anchor for %s from seconds', (id, seconds) => {
    const view = openLink('?lang=' + locale + '&t=' + seconds);
    expect(view.t).toBe(epochs.find(e => e.id === id)!.anchor);
    expect(view.epochName).toBe(m.epochs[id].name);
  });

  it('displays 738,000 years during recombination', () => {
    const view = openLink('?lang=' + locale + '&t=23289508800000');
    expect(view.t / JULIAN_YEAR).toBeCloseTo(738000, 6);
    expect(view.time).toBe(locale === 'es' ? '738.000 años' : '738,000 years');
    expect(view.epochName).toBe(m.epochs.recombination.name);
  });
});

it('accepts accents, spaces and mixed case without a language parameter', () => {
  expect(openLink('?epoch=V%C3%8DA+L%C3%81CTEA').epochName).toBe(MESSAGES.en.epochs.milkyWay.name);
});
