// Claude Design: onboarding canvas (docs/design/onboarding/onboarding-screens.dc.html), not in Figma.
// The pictures of the onboarding: timeline excerpt (O1), window with its title (O2), laptop with lock
// (O3), the macOS list (M2) and the macOS dialog (M3). Neutral glyphs, no logos of other companies.
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import appIconUrl from '../../../resources/icon.png';
import { eventPalette, readEventPaletteTokens } from '../timeline/eventColors';
import { useColorScheme } from '../timeline/useColorScheme';
import { formatDuration } from '../../i18n/duration';
import '../timeline/TimelineEvent.css';
import './Illustrations.css';
import './MacosSketches.css';

// Brand colors of the sample entries; the timeline computes the event colors from them as for real apps.
const SAMPLE_DOCUMENT_COLOR = '#2980e7'; // a word processor (figma-map check value "Word")
const SAMPLE_SHEET_COLOR = '#21a366'; // a spreadsheet
const HOUR_MS = 60 * 60 * 1000;

function useSamplePalettes() {
  const colorScheme = useColorScheme();
  // Token values change with the theme, so re-read them when the scheme flips.
  return useMemo(() => {
    const tokens = readEventPaletteTokens();
    return { document: eventPalette(SAMPLE_DOCUMENT_COLOR, tokens), sheet: eventPalette(SAMPLE_SHEET_COLOR, tokens) };
  }, [colorScheme]);
}

// Without a palette (invalid tokens) the entries keep the neutral style of the CSS, as in the timeline.
const eventColors = (palette) => (palette ? { background: palette.background, color: palette.text } : undefined);
const glyphColors = (palette) => (palette ? { background: palette.text, color: palette.background } : undefined);

const DocumentGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M4 2h5l3 3v9H4z" />
    <path d="M6.5 8.5h3.5M6.5 11h3.5" />
  </svg>
);

const SheetGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <rect x="2.5" y="3" width="11" height="10" rx="1" />
    <path d="M2.5 7h11M2.5 10h11M6.5 3v10" />
  </svg>
);

export function AppIcon({ className }) {
  return <img src={appIconUrl} alt="" className={className} />;
}

// One entry with the classes of the real timeline (TimelineEvent), placed in its grid cell.
function SampleEvent({ title, durationMs, palette, Glyph }) {
  const { t } = useTranslation();
  return (
    <div className="wm-illustration-event">
      <div className="wm-timeline-event wm-timeline-event--app" style={eventColors(palette)}>
        <div className="wm-timeline-event-inner">
          <div className="wm-timeline-event-header">
            <div className="wm-timeline-event-title-group">
              <span className="wm-illustration-glyph" style={glyphColors(palette)}><Glyph /></span>
              <span className="wm-timeline-event-title text-m-primary">{title}</span>
            </div>
            <span className="wm-timeline-event-duration text-m-primary tnum">{formatDuration(durationMs, t)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function AxisLabel({ hour }) {
  const { t } = useTranslation();
  const time = new Date();
  time.setHours(hour, 0, 0, 0);
  return (
    <span className="wm-illustration-axis text-m-default tnum">
      {t('timeFormats.time', { time })}
      <span className="wm-illustration-axis-dot" />
    </span>
  );
}

// O1: two entries of a day, the way the timeline shows them.
export function TimelineExcerpt() {
  const { t } = useTranslation();
  const palettes = useSamplePalettes();
  return (
    <div className="wm-illustration-timeline" role="img" aria-label={t('onboarding.o1.imageLabel')}>
      <AxisLabel hour={9} />
      <SampleEvent title={t('onboarding.o1.sampleDocument')} durationMs={HOUR_MS} palette={palettes.document} Glyph={DocumentGlyph} />
      <AxisLabel hour={10} />
      <SampleEvent title={t('onboarding.o1.sampleSheet')} durationMs={HOUR_MS / 2} palette={palettes.sheet} Glyph={SheetGlyph} />
    </div>
  );
}

// O2: a window; only its title is highlighted, the content stays gray.
export function WindowSketch() {
  const { t } = useTranslation();
  const palettes = useSamplePalettes();
  const title = t('onboarding.o2.sampleWindowTitle');
  return (
    <div className="wm-illustration-window" role="img" aria-label={t('onboarding.o2.imageLabel', { title })}>
      <div className="wm-illustration-window-bar">
        <span className="wm-illustration-glyph wm-illustration-glyph--small" style={glyphColors(palettes.document)}><DocumentGlyph /></span>
        <span className="wm-illustration-window-title text-m-primary" style={eventColors(palettes.document)}>{title}</span>
        <span className="wm-illustration-window-controls"><i /><i /><i /></span>
      </div>
      <div className="wm-illustration-window-content"><i /><i /><i /></div>
    </div>
  );
}

// O3
export function LaptopLock() {
  const { t } = useTranslation();
  return (
    <div className="wm-illustration-laptop" role="img" aria-label={t('onboarding.o3.imageLabel')}>
      <svg viewBox="0 0 72 56" aria-hidden="true">
        <rect x="10" y="6" width="52" height="34" rx="4" />
        <path d="M4 48h64" />
        <rect x="29" y="21" width="14" height="11" rx="2" />
        <path d="M32 21v-3a4 4 0 0 1 8 0v3" />
      </svg>
    </div>
  );
}

// Product names in the sketch are sample data, as in the design (no logos, gray squares).
function ListRow({ name, on = false }) {
  return (
    <div className="wm-illustration-row">
      <span className="wm-illustration-row-icon" />
      <span className="wm-illustration-row-name text-m-primary">{name}</span>
      <span className={`wm-illustration-switch${on ? ' wm-illustration-switch--on' : ''}`} />
    </div>
  );
}

// M2: the macOS list with the switch of Missing Hours turning on, in a loop.
export function MacosListSketch({ listName }) {
  const { t } = useTranslation();
  return (
    <div className="wm-illustration-panel" role="img" aria-label={t('onboarding.m2.imageLabel')}>
      <span className="wm-illustration-list-title text-m-default">{listName}</span>
      <div className="wm-illustration-list">
        <ListRow name="Zoom" on />
        <div className="wm-illustration-row wm-illustration-row--app">
          <AppIcon className="wm-illustration-row-icon" />
          <span className="wm-illustration-row-name text-m-primary">{t('appTitle')}</span>
          <span className="wm-illustration-switch wm-illustration-switch--animated" />
          <svg className="wm-illustration-cursor" viewBox="0 0 18 18" aria-hidden="true">
            <path d="M3 2l11 7-5 1.2L6.8 15z" />
          </svg>
        </div>
        <ListRow name="Slack" />
      </div>
    </div>
  );
}

// M3: the dialog macOS shows after the switch, its "Quit & Reopen" button pulsing.
export function MacosDialogSketch() {
  const { t } = useTranslation();
  const button = t('onboarding.m3.quitReopen');
  return (
    <div className="wm-illustration-panel wm-illustration-panel--center" role="img" aria-label={t('onboarding.m3.imageLabel', { button })}>
      <div className="wm-illustration-dialog">
        <AppIcon className="wm-illustration-dialog-icon" />
        <span className="wm-illustration-dialog-text text-m-primary">{t('onboarding.m3.dialogText')}</span>
        <div className="wm-illustration-dialog-buttons">
          <span className="wm-illustration-dialog-button wm-illustration-dialog-button--highlight text-m-primary">{button}</span>
          <span className="wm-illustration-dialog-button text-m-primary">{t('onboarding.m3.later')}</span>
        </div>
      </div>
    </div>
  );
}
