// ?diag=…: diagnostic switches that remove one part of the scene to find out
// what costs GPU time on a given machine. They change the image on purpose and
// are never on unless the URL asks for them. Several can be combined:
// ?diag=novolume,nobloom.
//
//   novolume    skip the raymarched medium
//   nomatter    skip the points
//   nogalaxies  skip the galaxies
//   nobloom     skip the bloom pyramid

export const DIAGNOSTICS = ['novolume', 'nomatter', 'nogalaxies', 'nobloom'] as const;
export type Diagnostic = (typeof DIAGNOSTICS)[number];

export function diagnosticsFromUrl(search: string): ReadonlySet<Diagnostic> {
  const raw = new URLSearchParams(search).get('diag') ?? '';
  const names = raw.split(',').map((s) => s.trim());
  return new Set(DIAGNOSTICS.filter((d) => names.includes(d)));
}
