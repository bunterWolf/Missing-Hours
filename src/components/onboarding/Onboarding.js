// Claude Design: onboarding canvas (docs/design/onboarding/), not in Figma. Flow: spec 5.4 and 5.5.
// The main process decides which screen shows (get-onboarding-state, onboarding-show, onboarding-done);
// the screens here move on through the intro and the macOS permission steps.
import React, { useEffect, useRef, useState } from 'react';
import { ipcRenderer } from 'electron';
import { IntroLocal, IntroRecorded, IntroWelcome } from './IntroSteps';
import { AutostartChoice, AutostartStoreHint } from './AutostartStep';
import { PermissionEnable, PermissionRequest, PermissionRestart } from './PermissionSteps';
import './Onboarding.css';

// A failed call is logged and gives undefined; the screen then stays where it is.
async function invoke(channel, ...args) {
  try {
    return await ipcRenderer.invoke(channel, ...args);
  } catch (error) {
    console.error(`Onboarding: ${channel} failed:`, error);
    return undefined;
  }
}

/**
 * The onboarding state for App.js: `checked` is false until the main process answered, `state` is
 * { screen, platform, autostart, macosListName } or null (no onboarding: the day view). If the state
 * cannot be read (the store did not start), the app shows the day view as before the onboarding.
 * onFinished runs when the onboarding ends (recording started, or the permission is back).
 */
export function useOnboarding(onFinished) {
  const [state, setState] = useState(undefined);
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;

  useEffect(() => {
    let active = true;
    // screen: the one the main process just pushed (it has already switched to it).
    const load = async (screen) => {
      try {
        const next = await ipcRenderer.invoke('get-onboarding-state');
        const shown = screen || next.screen;
        if (active) setState(shown ? { ...next, screen: shown } : null);
      } catch (error) {
        console.error('Could not read the onboarding state, showing the day view:', error);
        if (active) setState((current) => (current === undefined ? null : current));
      }
    };
    const onShow = (event, screen) => load(screen);
    const onDone = () => {
      setState(null);
      onFinishedRef.current?.();
    };
    load();
    ipcRenderer.on('onboarding-show', onShow);
    ipcRenderer.on('onboarding-done', onDone);
    return () => {
      active = false;
      ipcRenderer.removeListener('onboarding-show', onShow);
      ipcRenderer.removeListener('onboarding-done', onDone);
    };
  }, []);

  const update = (changes) => setState((current) => (current ? { ...current, ...changes } : current));
  const finish = () => {
    setState(null);
    onFinishedRef.current?.();
  };
  return { checked: state !== undefined, state, update, finish };
}

export default function Onboarding({ state, update, finish }) {
  // True once this window asked macOS to open System Settings (M2 goes on when the window is back).
  const settingsOpened = useRef(false);
  const go = (screen) => update({ screen });

  const requestPermission = async () => {
    settingsOpened.current = true;
    await invoke('screen-permission-request');
  };
  const openSettings = async () => {
    settingsOpened.current = true;
    await invoke('screen-permission-open-settings');
  };

  // O4: the intro is done; autostart: the answer on O4 (none in the Microsoft Store package). Then the
  // Mac without the permission goes on to M1, everything else starts recording (O4's buttons are the
  // consent to it, as "Start Tracking" in the Store package).
  const completeIntro = async (autostart) => {
    const action = await invoke('onboarding-intro-done', autostart === undefined ? undefined : { autostart });
    if (action === 'continueToPermission') {
      go('m1');
    } else if (action === 'startTracking' && (await invoke('onboarding-start-tracking')) === true) {
      finish(); // false: recording did not start, stay here
    }
  };

  switch (state.screen) {
    case 'o1':
      return <IntroWelcome key="o1" onNext={() => go('o2')} />;
    case 'o2':
      return <IntroRecorded key="o2" onNext={() => go('o3')} />;
    case 'o3':
      return <IntroLocal key="o3" isMac={state.platform === 'darwin'} onNext={() => go('o4')} />;
    case 'o4':
      return state.autostart === 'store' ? (
        <AutostartStoreHint
          key="o4"
          onStart={() => completeIntro()}
          onOpenStartupApps={() => invoke('open-startup-apps-settings')}
        />
      ) : (
        <AutostartChoice key="o4" isMac={state.platform === 'darwin'} onChoose={completeIntro} />
      );
    case 'm1':
    case 'm1b':
      return (
        <PermissionRequest
          key={state.screen}
          renew={state.screen === 'm1b'}
          onRequest={async () => {
            await requestPermission();
            go('m2');
          }}
        />
      );
    case 'm2':
      return (
        <PermissionEnable
          key="m2"
          macosListName={state.macosListName}
          settingsOpened={settingsOpened}
          getStatus={() => invoke('screen-permission-status')}
          onEnabled={() => go('m3')}
          onReopen={openSettings}
          onAdd={requestPermission}
        />
      );
    case 'm3':
      return <PermissionRestart key="m3" onRelaunch={() => invoke('app-relaunch')} />;
    default:
      return null;
  }
}
