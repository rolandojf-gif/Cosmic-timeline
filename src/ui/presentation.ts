import type { Messages } from '../i18n';
import { el } from './dom';

export function secondaryView(panelOpen: boolean, hasMilestone: boolean, immersive: boolean) {
  if (immersive) return 'none';
  if (panelOpen) return 'science';
  return hasMilestone ? 'milestone' : 'none';
}

function icon(path: string) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS(svg.namespaceURI, 'path');
  line.setAttribute('d', path);
  svg.append(line);
  return svg;
}

export function createPresentation(root: HTMLElement, onHidden: (hidden: boolean) => void) {
  const eye = 'M2 12Q12 -3 22 12Q12 27 2 12Z M15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0';
  const hide = el('button', { type: 'button', class: 'view-toggle', 'aria-keyshortcuts': 'H' }, icon(eye));
  const restore = el('button', { type: 'button', class: 'view-toggle restore', 'aria-keyshortcuts': 'H Escape' }, icon(eye + ' M3 3L21 21'));
  const fullscreen = el('button', { type: 'button', class: 'view-toggle', 'aria-keyshortcuts': 'F' }, icon('M3 9V3H9 M15 3H21V9 M21 15V21H15 M9 21H3V15'));
  fullscreen.hidden = !document.fullscreenEnabled;
  restore.hidden = true;
  let labels: Messages['control'];
  let previousFocus: HTMLElement | null = null;

  function label(button: HTMLButtonElement, text: string) {
    button.setAttribute('aria-label', text);
    button.title = text;
  }

  function update(m: Messages['control']) {
    labels = m;
    label(hide, m.hideUi);
    label(restore, m.showUi);
    label(fullscreen, document.fullscreenElement ? m.exitFullscreen : m.fullscreen);
    fullscreen.setAttribute('aria-pressed', String(!!document.fullscreenElement));
  }

  function setHidden(hidden: boolean) {
    if (hidden === !restore.hidden) return;
    if (hidden && document.activeElement instanceof HTMLElement) previousFocus = document.activeElement;
    root.classList.toggle('immersive', hidden);
    hide.hidden = hidden;
    restore.hidden = !hidden;
    if (hidden) window.scrollTo(0, 0);
    onHidden(hidden);
    if (!hidden) previousFocus?.focus({ preventScroll: true });
  }

  async function toggleFullscreen() {
    if (fullscreen.hidden) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      label(fullscreen, labels.fullscreenFailed);
    }
  }

  document.addEventListener('fullscreenchange', () => {
    update(labels);
    // Browsers can consume Escape before the page receives keydown.
    if (!document.fullscreenElement) setHidden(false);
  });
  hide.onclick = () => setHidden(true);
  restore.onclick = () => setHidden(false);
  fullscreen.onclick = toggleFullscreen;

  return {
    hide, restore, fullscreen, update,
    get hidden() { return !restore.hidden; },
    handleKey(event: KeyboardEvent) {
      const key = event.key.toLowerCase();
      if (key === 'escape' && (!restore.hidden || document.fullscreenElement)) {
        setHidden(false);
        if (document.fullscreenElement) void toggleFullscreen();
      } else if (key === 'h') {
        if (!event.repeat) setHidden(!!restore.hidden);
      } else if (!event.shiftKey && key === 'f' && !fullscreen.hidden) {
        if (!event.repeat) void toggleFullscreen();
      } else return false;
      event.preventDefault();
      return true;
    },
  };
}
