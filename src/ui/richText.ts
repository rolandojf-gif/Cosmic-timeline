// Exponents written with superscript characters, as format.ts and the texts
// do, split into plain runs and exponents in ordinary digits.

const SUPERSCRIPT = '⁻⁰¹²³⁴⁵⁶⁷⁸⁹';
const PLAIN = '−0123456789';

export interface TextPart {
  readonly text: string;
  readonly exponent: boolean;
}

export function splitExponents(text: string): readonly TextPart[] {
  const parts: TextPart[] = [];
  for (const run of text.split(new RegExp(`([${SUPERSCRIPT}]+)`))) {
    if (run === '') continue;
    const exponent = SUPERSCRIPT.includes(run[0]!);
    parts.push({
      exponent,
      text: exponent ? [...run].map((c) => PLAIN[SUPERSCRIPT.indexOf(c)]).join('') : run,
    });
  }
  return parts;
}
