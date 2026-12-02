// Claude Design: onboarding canvas (artboards "Onboarding übersicht" and "Onboarding · kompletter
// Ablauf"), not in Figma. The pictures of the onboarding: the logo (O1, M1b), the window with its title
// (O2), laptop with lock (O3), the macOS list (M2) and the macOS dialog (M3).
import React from 'react';
import { useTranslation } from 'react-i18next';
import appIconUrl from '../../../resources/icon.png';
import './Illustrations.css';
import './MacosSketches.css';

export function AppIcon({ className }) {
  return <img src={appIconUrl} alt="" className={className} />;
}

// The logo mark of resources/icon-source/logo-hell.svg (cropped like the canvas); the eleven strokes
// take the text color (light and dark), the long one keeps the logo red (Illustrations.css).
const LOGO_STROKES = [
  [80, 46.11, 80, 32.55], [109.35, 63.05, 121.09, 56.27], [113.89, 80, 127.45, 80],
  [109.35, 96.95, 121.09, 103.73], [96.95, 109.35, 103.73, 121.09], [80, 113.89, 80, 127.45],
  [63.05, 109.35, 56.27, 121.09], [50.65, 96.95, 38.91, 103.73], [46.11, 80, 32.55, 80],
  [50.65, 63.05, 38.91, 56.27], [63.05, 50.65, 56.27, 38.91],
];

export function LogoMark({ className }) {
  const { t } = useTranslation();
  return (
    <svg className={`wm-illustration-logo ${className || ''}`.trim()} viewBox="22 16 116 116" role="img" aria-label={t('appTitle')}>
      {LOGO_STROKES.map(([x1, y1, x2, y2]) => <line key={`${x1}-${y1}`} x1={x1} y1={y1} x2={x2} y2={y2} />)}
      <line className="wm-illustration-logo-accent" x1="105.98" y1="34.99" x2="113.89" y2="21.3" />
    </svg>
  );
}

// O2: a spreadsheet window on a gray stage; only its title is highlighted, the content stays gray.
export function WindowSketch() {
  const { t } = useTranslation();
  const title = t('onboarding.o2.sampleWindowTitle');
  return (
    <div className="wm-illustration-stage" role="img" aria-label={t('onboarding.o2.imageLabel', { title })}>
      <div className="wm-illustration-window">
        <div className="wm-illustration-window-bar">
          <span className="wm-illustration-sheet-glyph" aria-hidden="true">
            <svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" /></svg>
          </span>
          <span className="wm-illustration-window-title text-m-primary">{title}</span>
        </div>
        <div className="wm-illustration-window-content"><i /><i /><i /></div>
      </div>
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
