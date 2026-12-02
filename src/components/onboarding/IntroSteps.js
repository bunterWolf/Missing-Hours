// Claude Design: onboarding canvas O1-O3 (all platforms), artboards "Onboarding übersicht" and
// "Onboarding · kompletter Ablauf zum Durchklicken" (start animation of O1). O4: AutostartStep.js.
import React, { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import OnboardingStep, { StepHeading } from './OnboardingStep';
import { LaptopLock, LogoMark, WindowSketch } from './Illustrations';

// The start animation begins with the icon in the middle of the window. Where that is depends on the
// layout (text lengths differ per language), so it is measured before the first paint.
function useIconStartOffset(iconRef) {
  const [offset, setOffset] = useState(null);
  useLayoutEffect(() => {
    const box = iconRef.current?.getBoundingClientRect();
    if (!box) return;
    setOffset({
      x: window.innerWidth / 2 - (box.left + box.width / 2),
      y: window.innerHeight / 2 - (box.top + box.height / 2),
    });
  }, []);
  return offset;
}

// O1: what the app does. The logo waits in the middle of the window, moves up, then the texts fade in.
export function IntroWelcome({ onNext }) {
  const { t } = useTranslation();
  const iconRef = useRef(null);
  const offset = useIconStartOffset(iconRef);
  const icon = (
    <span
      ref={iconRef}
      className={`wm-onboarding-intro-icon${offset ? ' wm-onboarding-intro-icon--moving' : ''}`}
      style={offset ? { '--wm-onboarding-icon-from-x': `${offset.x}px`, '--wm-onboarding-icon-from-y': `${offset.y}px` } : undefined}
    >
      <LogoMark className="wm-onboarding-logo wm-onboarding-logo--large" />
    </span>
  );
  return (
    <OnboardingStep motion="intro" page={1} action={{ label: t('onboarding.next'), onClick: onNext }}>
      <StepHeading before={icon} title={t('onboarding.o1.title')} text={t('onboarding.o1.text')} />
    </OnboardingStep>
  );
}

// O2: what is recorded: only the app's name and the title of its window.
export function IntroRecorded({ onNext }) {
  const { t } = useTranslation();
  return (
    <OnboardingStep page={2} action={{ label: t('onboarding.next'), onClick: onNext }}>
      <StepHeading title={t('onboarding.o2.title')} text={t('onboarding.o2.text')} />
      <div className="wm-onboarding-figure">
        <WindowSketch />
        <p className="wm-onboarding-caption text-m-default">{t('onboarding.o2.never')}</p>
      </div>
    </OnboardingStep>
  );
}

// O3: where it stays (the Mac texts name the Mac).
export function IntroLocal({ isMac, onNext }) {
  const { t } = useTranslation();
  return (
    <OnboardingStep page={3} action={{ label: t('onboarding.next'), onClick: onNext }}>
      <LaptopLock />
      <StepHeading title={t(isMac ? 'onboarding.o3.titleMac' : 'onboarding.o3.title')} text={t('onboarding.o3.text')} />
      <p className="wm-onboarding-caption text-m-default">{t('onboarding.o3.retention')}</p>
    </OnboardingStep>
  );
}
