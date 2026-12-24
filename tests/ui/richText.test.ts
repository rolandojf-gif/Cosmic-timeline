import { expect, it } from 'vitest';
import { MESSAGES } from '../../src/i18n';
import { formatDuration, formatHubble } from '../../src/ui/format';
import { splitExponents } from '../../src/ui/richText';

it('turns the exponents of figures and units into plain digits', () => {
  expect(splitExponents(formatDuration(5.39e-44, 'es', MESSAGES.es.units))).toEqual([
    { text: '5,39 × 10', exponent: false },
    { text: '−44', exponent: true },
    { text: ' s', exponent: false },
  ]);
  expect(splitExponents(formatHubble(2.2e-18, 'en', MESSAGES.en.units)).filter((p) => p.exponent)).toEqual([
    { text: '−1', exponent: true },
    { text: '−1', exponent: true },
  ]);
});

it('leaves ordinary text alone', () => {
  expect(splitExponents('Recombinación')).toEqual([{ text: 'Recombinación', exponent: false }]);
  expect(splitExponents('')).toEqual([]);
});
