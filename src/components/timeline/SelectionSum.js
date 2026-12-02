// Claude Design canvas: artboard "Auswahl Kalkulation · Klick-Dummy" (pill "B · Ausgewählt" from
// "Auswahl-Pille · Text-Varianten"). Sum of the selected timeline blocks, at the bottom of the timeline.
import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from '../ui/Icon';
import './SelectionSum.css';

export default function SelectionSum({ count, duration, onClear }) {
  const { t } = useTranslation();
  const isShown = count > 0;
  // While the pill slides out it keeps showing the last selection instead of "0".
  const lastShownRef = useRef({ count, duration });
  if (isShown) lastShownRef.current = { count, duration };
  const shown = lastShownRef.current;

  return (
    <div className={'wm-selection-sum' + (isShown ? ' is-shown' : '')} role="status" aria-hidden={!isShown}>
      <span className="wm-selection-sum-label text-m-primary">
        {shown.count > 1 ? t('selectionCount', { count: shown.count }) : t('selectionSingle')}
      </span>
      <span className="wm-selection-sum-total text-m-primary tnum">{shown.duration}</span>
      <span className="wm-selection-sum-separator" />
      <button
        type="button"
        className="wm-selection-sum-clear"
        aria-label={t('clearSelection')}
        title={t('clearSelection')}
        tabIndex={isShown ? 0 : -1}
        onClick={onClear}
      >
        <Icon name="close" size={14} />
      </button>
    </div>
  );
}
