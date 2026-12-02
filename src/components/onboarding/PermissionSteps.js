// Claude Design: onboarding canvas M1, M2, M3, M1b (macOS only); the flow is spec 5.5.
import React, { useEffect, useRef } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import OnboardingStep, { HelpLink, StepHeading } from './OnboardingStep';
import { LogoMark, MacosDialogSketch, MacosListSketch } from './Illustrations';
import { advancesOnPoll } from './permissionPoll';

// While M2 is open, how often to ask whether the switch was turned on.
const STATUS_POLL_MS = 2000;

// M1 (first time) and M1b (macOS took the permission away): why the permission is needed. M1 explains
// in small print why macOS asks for more than the app reads; M1b shows the logo and that nothing is lost.
export function PermissionRequest({ renew, onRequest }) {
  const { t } = useTranslation();
  const keys = renew ? 'onboarding.m1b' : 'onboarding.m1';
  return (
    <OnboardingStep bodyClassName="wm-onboarding-body--icon" action={{ label: t(`${keys}.button`), onClick: onRequest }}>
      {renew && <LogoMark className="wm-onboarding-logo" />}
      <StepHeading title={t(`${keys}.title`)} text={t(`${keys}.text`)} />
      {renew
        ? <p className="wm-onboarding-caption text-m-default">{t('onboarding.m1b.kept')}</p>
        : <p className="wm-onboarding-caption wm-onboarding-caption--small">{t('onboarding.m1.detail')}</p>}
    </OnboardingStep>
  );
}

// macOS 15 renamed the list (macosListName from get-onboarding-state).
const LIST_NAME_KEYS = { screen: 'onboarding.m2.listScreen', screenAndSystemAudio: 'onboarding.m2.listScreenAndAudio' };

// M2: turn on the switch in System Settings. Goes on by itself when macOS reports the permission
// (getStatus, changed to "granted" since M2 opened) or when the window comes back to the front after System Settings was opened
// (settingsOpened.current).
export function PermissionEnable({ macosListName, settingsOpened, getStatus, onEnabled, onReopen, onAdd }) {
  const { t } = useTranslation();
  const onEnabledRef = useRef(onEnabled);
  onEnabledRef.current = onEnabled;

  useEffect(() => {
    let done = false;
    const advance = () => {
      if (done) return;
      done = true;
      onEnabledRef.current();
    };
    const statusAtOpen = getStatus().catch(() => null);
    const poll = setInterval(async () => {
      if (advancesOnPoll(await statusAtOpen, await getStatus())) advance();
    }, STATUS_POLL_MS);
    // Only a return to the window counts, not the focus the window gets when it is shown.
    let away = settingsOpened.current && !document.hasFocus();
    const onBlur = () => { away = true; };
    const onFocus = () => { if (away && settingsOpened.current) advance(); };
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      done = true;
      clearInterval(poll);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const help = (
    // May wrap (the design wraps it in German): marked for the layout check, scripts/lib/layout-check.js.
    <p className="wm-onboarding-help wm-onboarding-help--wrapping text-m-default">
      <Trans i18nKey="onboarding.m2.help" components={{ reopen: <HelpLink onClick={onReopen} />, add: <HelpLink onClick={onAdd} /> }} />
    </p>
  );
  return (
    <OnboardingStep help={help}>
      <StepHeading title={t('onboarding.m2.title')} text={t('onboarding.m2.text')} />
      <MacosListSketch listName={t(LIST_NAME_KEYS[macosListName] || LIST_NAME_KEYS.screenAndSystemAudio)} />
    </OnboardingStep>
  );
}

// M3: macOS asks to quit and reopen; the help line restarts the app.
export function PermissionRestart({ onRelaunch }) {
  const { t } = useTranslation();
  const help = (
    <p className="wm-onboarding-help text-m-default">
      <Trans i18nKey="onboarding.m3.help" components={{ relaunch: <HelpLink onClick={onRelaunch} /> }} />
    </p>
  );
  return (
    <OnboardingStep help={help}>
      <StepHeading title={t('onboarding.m3.title')} text={t('onboarding.m3.text', { button: t('onboarding.m3.quitReopen') })} />
      <MacosDialogSketch />
    </OnboardingStep>
  );
}

