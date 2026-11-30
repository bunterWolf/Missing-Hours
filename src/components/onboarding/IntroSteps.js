// Claude Design: onboarding canvas O1-O3 (all platforms), start animation from intro-prototype.dc.html
import React, { useLayoutEffect, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import OnboardingStep, { HelpLink, StepHeading } from './OnboardingStep';
import { AppIcon, LaptopLock, TimelineExcerpt, WindowSketch } from './Illustrations';

// The start animation begins with the icon large in the middle of the window. Where that is depends
// on the layout (text lengths differ per language), so it is measured before the first paint.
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

// O1: what the app does.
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
      <AppIcon className="wm-onboarding-icon" />
    </span>
  );
  return (
    <OnboardingStep motion="intro" page={1} action={{ label: t('onboarding.next'), onClick: onNext }}>
      <StepHeading before={icon} title={t('onboarding.o1.title')} text={t('onboarding.o1.text')} />
      <TimelineExcerpt />
    </OnboardingStep>
  );
}

// O2: what is recorded, and what never is.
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

// O3: where it stays. The button starts recording (Windows, or a Mac with the permission) or leads to
// the permission screens (startTracking: which of the two).
export function IntroLocal({ startTracking, onDone, onOpenSourceCode }) {
  const { t } = useTranslation();
  const footnote = (
    <p className="wm-onboarding-help wm-onboarding-footnote text-m-default">
      <Trans i18nKey="onboarding.o3.openSource" components={{ github: <HelpLink onClick={onOpenSourceCode} /> }} />
    </p>
  );
  return (
    <OnboardingStep
      page={3}
      action={{ label: t(startTracking ? 'onboarding.startTracking' : 'onboarding.next'), onClick: onDone }}
      footnote={footnote}
    >
      <StepHeading title={t('onboarding.o3.title')} text={t('onboarding.o3.text')} />
      <LaptopLock />
    </OnboardingStep>
  );
}
