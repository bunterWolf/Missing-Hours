// Claude Design: onboarding canvas, window ".w2" (docs/design/onboarding/onboarding-screens.dc.html)
// One onboarding screen: the content in the middle, below it the footer with page dots and button
// (or a help line), on O3 a footnote under it. Motion as in intro-prototype.dc.html.
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../ui/Button';

const INTRO_PAGES = 3;

function PageDots({ page }) {
  const { t } = useTranslation();
  return (
    <div className="wm-onboarding-dots" role="img" aria-label={t('onboarding.pageOf', { current: page, total: INTRO_PAGES })}>
      {Array.from({ length: INTRO_PAGES }, (_, index) => (
        <span key={index} className={`wm-onboarding-dot${index + 1 === page ? ' wm-onboarding-dot--current' : ''}`} />
      ))}
    </div>
  );
}

// The button stays disabled while its action runs, so a double click does not run it twice.
function ActionButton({ label, onClick }) {
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  const run = async () => {
    setBusy(true);
    try {
      await onClick();
    } finally {
      if (mounted.current) setBusy(false);
    }
  };
  return <Button variant="primary" label={label} onClick={run} disabled={busy} />;
}

// motion: 'intro' (O1 at the start: texts fade in one after another, see IntroSteps) or 'slide'.
// page: 1-3 shows the page dots. action: { label, onClick } for the button. help: a line instead of it.
export default function OnboardingStep({ motion = 'slide', bodyClassName = '', page, action, help, footnote, children }) {
  return (
    <div className={`wm-onboarding wm-onboarding--${motion}`}>
      <div className={`wm-onboarding-body ${bodyClassName}`.trim()}>{children}</div>
      <div className={`wm-onboarding-footer${footnote ? ' wm-onboarding-footer--above-footnote' : ''}`}>
        {page ? <PageDots page={page} /> : action && <span />}
        {action && <ActionButton label={action.label} onClick={action.onClick} />}
        {help}
      </div>
      {footnote}
    </div>
  );
}

// Title and text of a screen.
export function StepHeading({ title, text, before }) {
  return (
    <div className="wm-onboarding-heading">
      {before}
      <h1 className="wm-onboarding-title text-xl-title">{title}</h1>
      <p className="wm-onboarding-text text-l-body">{text}</p>
    </div>
  );
}

// A link inside a help line: a real button that triggers IPC (no href, nothing is navigated).
export function HelpLink({ onClick, children }) {
  return (
    <button type="button" className="wm-onboarding-link" onClick={onClick}>
      {children}
    </button>
  );
}
