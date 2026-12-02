// Claude Design settings canvas: "Einstellungen · alle Vertriebswege und Zustände" (row
// "Ältere Tracking-Daten automatisch löschen", state "Kürzer stellen · Rückfrage"); not in Figma yet
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ipcRenderer } from 'electron';
import Button from '../ui/Button';
import Toggle from '../ui/Toggle';
import SettingRow from './SettingRow';
import './DataRetentionRow.css';

// Same range as MAX_RETENTION_DAYS in src/store/DataRetention.ts (three digits fit the field).
const MAX_DIGITS = 3;
// Splits the translated "After {{days}} days" around the field.
const FIELD_MARK = '\u0001';

// Whole days from 1; anything else (empty, 0) keeps the last saved value.
function parseDays(text) {
  const days = Number.parseInt(text, 10);
  return Number.isInteger(days) && days >= 1 ? days : null;
}

const toDate = (dateKey) => new Date(`${dateKey}T00:00:00`);

/**
 * Switch and number of days for the automatic deletion of older days. A change that deletes stored
 * days asks first; without "Delete now" the old setting stays.
 * @param {Function} onError - Shows an error message in the settings
 */
export default function DataRetentionRow({ onError }) {
  const { t } = useTranslation();
  const [saved, setSaved] = useState(null); // { enabled, days } as stored
  const [enabled, setEnabled] = useState(false);
  const [daysText, setDaysText] = useState('');
  // A setting that deletes days, waiting for "Delete now": { retention, dates }
  const [pending, setPending] = useState(null);
  // Only the answer to the latest change counts (a slow preview must not bring an old question back)
  const latestChange = useRef(0);

  useEffect(() => {
    ipcRenderer.invoke('get-data-retention')
      .then((retention) => {
        setSaved(retention);
        setEnabled(retention.enabled);
        setDaysText(String(retention.days));
      })
      .catch((error) => {
        console.error('Error loading the automatic deletion setting:', error);
        onError(t('errorLoadingSettings'));
      });
  }, []);

  const showSaved = (retention) => {
    latestChange.current += 1;
    setEnabled(retention.enabled);
    setDaysText(String(retention.days));
    setPending(null);
  };

  const save = async (retention) => {
    try {
      const result = await ipcRenderer.invoke('set-data-retention', retention);
      if (!result.success) throw new Error('rejected');
      setSaved(retention);
      showSaved(retention);
    } catch (error) {
      console.error('Error changing the automatic deletion:', error);
      showSaved(saved);
      onError(t('errorChangingDataRetention'));
    }
  };

  // Saves right away unless the new setting deletes stored days; then asks first.
  const apply = async (retention) => {
    if (retention.enabled === saved.enabled && retention.days === saved.days) {
      showSaved(saved);
      return;
    }
    const change = ++latestChange.current;
    try {
      const dates = await ipcRenderer.invoke('preview-data-retention', retention);
      if (change !== latestChange.current) return;
      if (dates.length > 0) {
        setPending({ retention, dates });
        return;
      }
    } catch (error) {
      console.error('Error checking the automatic deletion:', error);
      showSaved(saved);
      onError(t('errorChangingDataRetention'));
      return;
    }
    await save(retention);
  };

  const handleToggle = (on) => {
    setEnabled(on);
    apply({ enabled: on, days: saved.days });
  };

  const commitDays = () => {
    const days = parseDays(daysText);
    if (days === null) {
      showSaved(saved);
      return;
    }
    // Leaving the field for "Cancel" or "Delete now" must not ask again
    if (pending && pending.retention.enabled && pending.retention.days === days) return;
    setDaysText(String(days));
    apply({ enabled: true, days });
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter') commitDays(); // the field keeps the focus, as in the design
    // Back to the saved value; the field keeps the focus (a blur here would still see the typed text)
    if (event.key === 'Escape') showSaved(saved);
  };

  if (!saved) return null;

  const fieldDays = parseDays(daysText) ?? saved.days;
  const [before, after] = t('dataRetentionAfterDays', { count: fieldDays, days: FIELD_MARK }).split(FIELD_MARK);
  const range = pending && t('timeFormats.dayRange', {
    range: [toDate(pending.dates[0]), toDate(pending.dates[pending.dates.length - 1])],
  });

  return (
    <SettingRow
      control={<Toggle on={enabled} onChange={handleToggle} ariaLabel={t('dataRetention')} />}
      title={t('dataRetention')}
    >
      {enabled && (
        <label className="wm-retention-field text-m-primary">
          {before}
          <input
            className="wm-retention-input text-m-primary"
            type="text"
            inputMode="numeric"
            maxLength={MAX_DIGITS}
            value={daysText}
            aria-label={t('dataRetentionDaysLabel')}
            onChange={(event) => {
              latestChange.current += 1;
              setDaysText(event.target.value.replace(/\D/g, '').slice(0, MAX_DIGITS));
              setPending(null);
            }}
            onBlur={commitDays}
            onKeyDown={handleKeyDown}
          />
          {after}
        </label>
      )}
      {pending && (
        <div className="wm-retention-warning" role="alert">
          <span className="wm-retention-warning-text text-m-primary">
            {t('dataRetentionWarning', { count: pending.dates.length, range })}
          </span>
          <div className="wm-retention-warning-actions">
            <Button label={t('cancel')} onClick={() => showSaved(saved)} />
            <Button variant="danger" label={t('deleteNow')} onClick={() => save(pending.retention)} />
          </div>
        </div>
      )}
    </SettingRow>
  );
}
