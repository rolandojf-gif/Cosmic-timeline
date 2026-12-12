import { expect, it } from 'vitest';
import { secondaryView } from '../../src/ui/presentation';

it('keeps an open science drawer exclusive even on a milestone', () => {
  expect(secondaryView(true, true, false)).toBe('science');
  expect(secondaryView(true, false, false)).toBe('science');
});

it('leaves the scene clear on ordinary stops and offers just the milestone on others', () => {
  expect(secondaryView(false, true, false)).toBe('milestone');
  expect(secondaryView(false, false, false)).toBe('none');
});

it('suppresses even a pinned drawer and a milestone while immersed', () => {
  expect(secondaryView(true, true, true)).toBe('none');
  expect(secondaryView(false, true, true)).toBe('none');
});
