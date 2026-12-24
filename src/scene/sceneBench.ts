// Capture hooks (?bench in the URL), for the scripts that photograph the scene.
// Nothing here runs unless ?bench is present.

export function benchRequested(search: string): boolean {
  return new URLSearchParams(search).has('bench');
}

export interface SceneBench {
  /** Resolves once every density volume and the points are on the GPU. */
  readonly ready: Promise<void>;
  /**
   * Draws one still frame at control position u, with the scene's own clock at
   * `seconds`, and returns it as a data URL.
   */
  capture(u: number, seconds?: number, type?: string, quality?: number): string;
}
