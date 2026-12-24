// Brings the scene in after the interface is up, and covers for it with still
// images whenever there is nothing live to show.

import type { Messages } from '../i18n';
import type { CosmicWebState, ParticleScene, SceneOptions } from '../scene/scene';
import { el, setText } from './dom';
import type { SceneStills } from './sceneStills';

export interface SceneHost {
  readonly element: HTMLElement;
  /** Short status line: what is missing from the image, and why. */
  readonly status: HTMLElement;
  readonly live: ParticleScene | null;
  load(): Promise<ParticleScene | null>;
  /** `needsWeb`: this instant shows structure that a worker is still computing. */
  update(needsWeb: boolean): void;
  setTexts(m: Messages): void;
}

type Problem = 'still' | 'loadFailed';

export function createSceneHost(
  stills: SceneStills,
  options: Omit<SceneOptions, 'onWebStateChange' | 'onContextChange'>,
): SceneHost {
  const element = el('div', { class: 'scene' }, stills.element);
  const status = el('p', { class: 'scene-status', role: 'status' });
  status.hidden = true;
  let live: ParticleScene | null = null;
  let settled = false;
  let problem: Problem = 'still';
  let web: CosmicWebState = 'loading';
  let contextLost = false;
  let needsWeb = false;
  let messages: Messages | null = null;

  function sync(): void {
    const waiting = needsWeb && web !== 'ready';
    stills.setActive(live === null || contextLost || waiting);
    if (!messages) return;
    const m = messages;
    const text = !settled
      ? null
      : live === null || contextLost
        ? problem === 'loadFailed'
          ? m.scene.loadFailed
          : m.view.still
        : !waiting
          ? null
          : web === 'error'
            ? m.scene.webFailed
            : m.scene.loadingWeb;
    status.hidden = text === null;
    setText(status, text ?? '');
  }

  return {
    element,
    status,
    get live() { return live; },
    async load() {
      const start = performance.now();
      try {
        const { createParticleScene } = await import('../scene/scene');
        live = createParticleScene({
          ...options,
          onWebStateChange(state) {
            web = state;
            sync();
          },
          onContextChange(lost) {
            contextLost = lost;
            sync();
          },
        });
      } catch (error) {
        console.error('cosmic-timeline: the scene failed to load', error);
        problem = 'loadFailed';
      }
      settled = true;
      if (live) {
        element.prepend(live.element);
        performance.measure('cosmic-timeline:scene', { start });
      }
      sync();
      return live;
    },
    update(next) {
      if (next === needsWeb) return;
      needsWeb = next;
      sync();
    },
    setTexts(m) {
      messages = m;
      sync();
    },
  };
}
