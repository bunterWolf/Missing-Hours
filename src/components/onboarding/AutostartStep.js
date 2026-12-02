// Claude Design: onboarding canvas O4 "Autostart je Vertriebsweg" (artboard "Onboarding übersicht").
// choice: Windows download and both Mac builds ask; the two buttons are the consent the Mac App Store
// requires (guideline 2.4.5 iii) and differ only in color. store: the Microsoft Store package starts
// with Windows already (its startup task), so O4 only says so and links to the "Startup apps" page.
import React from 'react';
import { Trans, useTranslation } from 'react-i18next';
import Button from '../ui/Button';
import Icon from '../ui/Icon';
import OnboardingStep, { HelpLink, StepHeading, useBusy } from './OnboardingStep';

export function AutostartChoice({ isMac, onChoose }) {
  const { t } = useTranslation();
  const [busy, run] = useBusy();
  const title = <Trans i18nKey={isMac ? 'onboarding.o4.titleMac' : 'onboarding.o4.titlePc'} components={{ br: <br /> }} />;
  return (
    <OnboardingStep bodyClassName="wm-onboarding-body--top" page={4}>
      <StepHeading title={title} text={t('onboarding.o4.text')} />
      <div className="wm-onboarding-choice">
        <Button variant="primary" className="wm-onboarding-choice-button" label={t('onboarding.o4.useAutostart')}
          onClick={() => run(() => onChoose(true))} disabled={busy} />
        <Button variant="tonal" className="wm-onboarding-choice-button" label={t('onboarding.o4.skipAutostart')}
          onClick={() => run(() => onChoose(false))} disabled={busy} />
      </div>
      <p className="wm-onboarding-caption text-m-default">{t('onboarding.o4.changeLater')}</p>
    </OnboardingStep>
  );
}

// The link opens Windows' "Startup apps" page; Trans puts the link text in as children.
function StartupAppsLink({ onClick, children }) {
  return (
    <HelpLink className="wm-onboarding-link--strong" onClick={onClick}>
      {children}
      <Icon name="open_external" size={12} className="wm-onboarding-link-icon" />
    </HelpLink>
  );
}

export function AutostartStoreHint({ onStart, onOpenStartupApps }) {
  const { t } = useTranslation();
  return (
    <OnboardingStep bodyClassName="wm-onboarding-body--top" page={4} action={{ label: t('onboarding.startTracking'), onClick: onStart }}>
      <StepHeading
        title={<Trans i18nKey="onboarding.o4.storeTitle" components={{ br: <br /> }} />}
        text={t('onboarding.o4.storeText')}
      />
      <p className="wm-onboarding-caption text-m-default">
        <Trans i18nKey="onboarding.o4.storeHint" components={{ open: <StartupAppsLink onClick={onOpenStartupApps} /> }} />
      </p>
    </OnboardingStep>
  );
}
