// One sheet for everything that is read on demand: at the side on wide
// screens, from below on phones. It does not block the page: time can still
// be moved with the timeline while it is open.

import { button, el, setText } from './dom';

export type SheetName = 'details' | 'interpretations' | 'menu';

export interface SheetPage {
  readonly body: HTMLElement;
  /** Extra controls next to Close. */
  readonly actions?: readonly HTMLElement[];
}

export interface Sheet {
  readonly element: HTMLElement;
  readonly open: SheetName | null;
  show(name: SheetName): void;
  close(): boolean;
  toggle(name: SheetName): void;
  setTexts(titles: Readonly<Record<SheetName, string>>, close: string): void;
}

export function createSheet(pages: Readonly<Record<SheetName, SheetPage>>, onChange: (open: SheetName | null) => void): Sheet {
  let open: SheetName | null = null;
  let titles: Readonly<Record<SheetName, string>> | null = null;
  let opener: HTMLElement | null = null;

  const title = el('h2', { class: 'sheet-title', id: 'sheet-title', tabindex: '-1' });
  const actions = el('div', { class: 'sheet-actions' });
  const closeButton = button('text-button', () => close());
  const body = el('div', { class: 'sheet-body' });
  const element = el(
    'aside',
    { class: 'sheet', id: 'sheet', 'aria-labelledby': 'sheet-title', 'data-own-scroll': '' },
    el('div', { class: 'sheet-head' }, title, actions, closeButton),
    body,
  );
  element.inert = true;

  function show(name: SheetName): void {
    if (open === null) opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    open = name;
    const page = pages[name];
    body.replaceChildren(page.body);
    actions.replaceChildren(...(page.actions ?? []));
    if (titles) setText(title, titles[name]);
    element.dataset['page'] = name;
    element.inert = false;
    element.classList.add('open');
    body.scrollTop = 0;
    title.focus({ preventScroll: true });
    onChange(open);
  }
  function close(): boolean {
    if (open === null) return false;
    open = null;
    const hadFocus = element.contains(document.activeElement);
    element.classList.remove('open');
    element.inert = true;
    if (hadFocus) opener?.focus({ preventScroll: true });
    onChange(null);
    return true;
  }

  return {
    element,
    get open() { return open; },
    show,
    close,
    toggle(name) {
      if (open === name) close();
      else show(name);
    },
    setTexts(next, closeText) {
      titles = next;
      if (open) setText(title, next[open]);
      setText(closeButton, closeText);
    },
  };
}
