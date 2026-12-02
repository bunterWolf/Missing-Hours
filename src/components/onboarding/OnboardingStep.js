// Claude Design: onboarding canvas, window ".w2" (docs/design/onboarding/onboarding-screens.dc.html)
// One onboarding screen: the content in the middle, below it the footer with page dots and button
// (or a help line). Motion as in the canvas click dummy ("Onboarding · kompletter Ablauf").
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../ui/Button';

const INTRO_PAGES = 4; // O1-O4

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

// [busy, run]: run(action) marks the screen busy until the action is done, so the buttons stay
// disabled meanwhile and a double click does not run an action twice.
export function useBusy() {
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  const run = async (action) => {
    setBusy(true);
    try {
      await action();
    } finally {
      if (mounted.current) setBusy(false);
    }
  };
  return [busy, run];
}

function ActionButton({ label, onClick }) {
  const [busy, run] = useBusy();
  return <Button variant="primary" label={label} onClick={() => run(onClick)} disabled={busy} />;
}

// motion: 'intro' (O1 at the start: texts fade in one after another, see IntroSteps) or 'slide'.
// page: 1-4 shows the page dots. action: { label, onClick } for the button. help: a line instead of it.
export default function OnboardingStep({ motion = 'slide', bodyClassName = '', page, action, help, children }) {
  return (
    <div className={`wm-onboarding wm-onboarding--${motion}`}>
      <div className={`wm-onboarding-body ${bodyClassName}`.trim()}>{children}</div>
      <div className="wm-onboarding-footer">
        {page ? <PageDots page={page} /> : action && <span />}
        {action && <ActionButton label={action.label} onClick={action.onClick} />}
        {help}
      </div>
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
export function HelpLink({ onClick, className = '', children }) {
  return (
    <button type="button" className={`wm-onboarding-link ${className}`.trim()} onClick={onClick}>
      {children}
    </button>
  );
}
