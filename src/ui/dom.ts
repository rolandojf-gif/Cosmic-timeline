// Minimal element helper: the interface is plain DOM, without a framework.

import { splitExponents } from './richText';

type Attributes = Readonly<Record<string, string>>;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Attributes = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

export function button(className: string, onClick: () => void): HTMLButtonElement {
  const element = el('button', { type: 'button', class: className });
  element.addEventListener('click', onClick);
  return element;
}

/** Sets text only when it changes, so dragging does not churn the DOM. */
export function setText(element: Element, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

const shown = new WeakMap<Element, string>();

/**
 * Like setText, with exponents as <sup>: the fonts have no superscript digits
 * above three, and screen readers read the element better than the characters.
 */
export function setRich(element: Element, text: string): void {
  if (shown.get(element) === text) return;
  shown.set(element, text);
  element.replaceChildren(...rich(text));
}

export const rich = (text: string): (Node | string)[] =>
  splitExponents(text).map((part) => (part.exponent ? el('sup', {}, part.text) : part.text));

export function link(href: string, text: string): HTMLAnchorElement {
  return el('a', { href, target: '_blank', rel: 'noopener' }, text);
}
