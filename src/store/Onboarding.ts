// Entscheidungsregeln des Onboardings (Spec §5.4). Rein, ohne Electron-Import, damit Main-Prozess
// und Tests dieselben Funktionen nutzen. Außerhalb von `darwin` ist `screenAccess` egal.

export type OnboardingScreen = 'o1' | 'o2' | 'o3' | 'm1' | 'm2' | 'm3' | 'm1b';
export type ScreenAccess = 'granted' | 'denied' | 'not-determined' | 'restricted' | 'unknown';

export interface OnboardingFlags {
  introDone: boolean;
  completed: boolean;
}

/**
 * Bestehende Nutzer überspringen das Onboarding: settings.json existiert oder es gibt schon
 * Aktivitätsdaten, und die Onboarding-Felder wurden noch nie gespeichert. Auf dem Mac gilt nur
 * `introDone`; `completed` heißt dort "die Freigabe war schon einmal da".
 */
export function migrateExistingUser(input: {
  platform: NodeJS.Platform;
  hadSettingsFile: boolean;
  hadActivityData: boolean;
  hasOnboardingFields: boolean;
  flags: OnboardingFlags;
}): OnboardingFlags {
  const { platform, hadSettingsFile, hadActivityData, hasOnboardingFields, flags } = input;
  if (hasOnboardingFields || !(hadSettingsFile || hadActivityData)) return flags;
  if (platform === 'darwin') return { introDone: true, completed: flags.completed };
  return { introDone: true, completed: true };
}

/**
 * Welcher Onboarding-Screen beim Start erscheint (`null` = Timeline). Liefert die ggf. angepassten
 * Flags zurück (Mac, Freigabe da, Intro gesehen: `completed` wird true); gespeichert wird hier nichts.
 */
export function resolveStart(input: {
  platform: NodeJS.Platform;
  flags: OnboardingFlags;
  screenAccess: ScreenAccess;
}): { screen: OnboardingScreen | null; flags: OnboardingFlags } {
  const { platform, flags, screenAccess } = input;
  if (platform !== 'darwin') {
    return { screen: flags.completed ? null : 'o1', flags };
  }
  if (!flags.introDone) return { screen: 'o1', flags };
  if (screenAccess === 'granted') {
    return { screen: null, flags: flags.completed ? flags : { ...flags, completed: true } };
  }
  return { screen: flags.completed ? 'm1b' : 'm1', flags };
}

/** Was der Knopf auf O3 tut: sofort aufzeichnen oder weiter zur Freigabe (nur Mac ohne Freigabe). */
export function o3Action(platform: NodeJS.Platform, screenAccess: ScreenAccess): 'startTracking' | 'continueToPermission' {
  return platform === 'darwin' && screenAccess !== 'granted' ? 'continueToPermission' : 'startTracking';
}

/** Darf aufgezeichnet werden? Vorher entsteht kein einziger Heartbeat. */
export function mayRecord(input: {
  platform: NodeJS.Platform;
  flags: OnboardingFlags;
  screenAccess: ScreenAccess;
  useMockData: boolean;
}): boolean {
  const { platform, flags, screenAccess, useMockData } = input;
  if (useMockData) return false;
  return platform === 'darwin' ? flags.completed && screenAccess === 'granted' : flags.completed;
}
