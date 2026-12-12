// Prominent horizontal ticker displaying cosmic time, current epoch,
// and key physical insight for the instant in a single cinematic bar.

import { el, setText } from './dom';
import type { TickerView } from './view';

export interface Ticker {
  readonly element: HTMLElement;
  setLicenceExpanded(expanded: boolean): void;
  update(ticker: TickerView): void;
}

export function createTicker(onLicenceClick?: () => void): Ticker {
  const timeLabel = el('span', { class: 'ticker-label' });
  const timeValue = el('span', { class: 'ticker-value' });
  const timeSub = el('span', { class: 'ticker-sub' });
  const timeCol = el('div', { class: 'ticker-col ticker-col-time' }, timeLabel, timeValue, timeSub);

  const epochLabel = el('span', { class: 'ticker-label' });
  const epochPulse = el('span', { class: 'ticker-pulse' });
  const epochName = el('span', { class: 'ticker-epoch-name' });
  const evidenceBadge = el('span', { class: 'evidence-badge' });
  const epochRow = el('div', { class: 'ticker-epoch-row' }, epochPulse, epochName, evidenceBadge);
  const epochCol = el('div', { class: 'ticker-col ticker-col-epoch' }, epochLabel, epochRow);

  const keyDataLabel = el('span', { class: 'ticker-label' });
  const keyDataText = el('span', { class: 'ticker-insight-text' });
  const keyDataCol = el('div', { class: 'ticker-col ticker-col-insight' }, keyDataLabel, keyDataText);

  const sceneLicenceLabel = el('span', { class: 'scene-licence-label' });
  const sceneLicenceText = el('span', { class: 'scene-licence-text' });
  const sceneLicenceBtn = el(
    'button',
    { type: 'button', class: 'scene-licence', 'aria-expanded': 'false' },
    sceneLicenceLabel,
    sceneLicenceText,
  );
  sceneLicenceBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onLicenceClick?.();
  });

  const element = el('div', { class: 'cosmic-ticker' }, timeCol, epochCol, keyDataCol, sceneLicenceBtn);

  let prevEpochName = '';
  let prevKeyData = '';

  function triggerHighlight(col: HTMLElement): void {
    col.classList.remove('ticker-flash');
    void col.offsetWidth; // Force reflow to restart animation
    col.classList.add('ticker-flash');
  }

  return {
    element,
    setLicenceExpanded(expanded) {
      sceneLicenceBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    },
    update(ticker) {
      setText(timeLabel, ticker.cosmicTimeLabel);
      setText(timeValue, ticker.time);
      if (ticker.lookback) {
        setText(timeSub, `${ticker.lookbackLabel}: ${ticker.lookback}`);
        timeSub.hidden = false;
      } else {
        timeSub.hidden = true;
      }

      setText(epochLabel, ticker.epochLabel);
      if (prevEpochName !== '' && ticker.epochName !== prevEpochName) {
        triggerHighlight(epochCol);
      }
      prevEpochName = ticker.epochName;
      setText(epochName, ticker.epochName);
      evidenceBadge.dataset['evidence'] = ticker.evidenceLevel;
      setText(evidenceBadge, ticker.evidenceLabel);

      setText(keyDataLabel, ticker.keyDataLabel);
      if (prevKeyData !== '' && ticker.keyData !== prevKeyData) {
        triggerHighlight(keyDataCol);
      }
      prevKeyData = ticker.keyData;
      setText(keyDataText, ticker.keyData);

      setText(sceneLicenceLabel, ticker.sceneLicenceLabel);
      setText(sceneLicenceText, ticker.sceneLicence);
      sceneLicenceBtn.title = ticker.sceneLicenceHint;
      sceneLicenceBtn.setAttribute('aria-label', `${ticker.sceneLicenceLabel}: ${ticker.sceneLicence}. ${ticker.sceneLicenceHint}`);
    },
  };
}
