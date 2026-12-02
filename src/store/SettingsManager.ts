import * as path from 'path';
import * as fs from 'fs';
import { writeFileAtomicSync } from './writeFileAtomic';
import { app } from 'electron';
import { DataRetention, DEFAULT_DATA_RETENTION, isValidRetentionDays } from './DataRetention';

// Erscheinungsbild: 'system' folgt dem Betriebssystem (Electron nativeTheme.themeSource)
export type ThemeMode = 'system' | 'light' | 'dark';
export const THEME_MODES: ThemeMode[] = ['system', 'light', 'dark'];

// Die Struktur der Settings
export interface AppSettings {
  // Legacy: the folder for the activity file could be chosen in older versions. A path saved then
  // stays in use (no UI to change it any more) so that data in that folder never disappears.
  activityStoreDirPath: string | null; // null = Standard (userData)
  allowPrerelease: boolean;
  autoLaunchEnabled: boolean; // Neue Eigenschaft für Auto-Start
  themeMode: ThemeMode;
  onboardingIntroDone: boolean; // O1-O4 einmal ganz durchgeklickt
  onboardingCompleted: boolean; // Onboarding fertig (Windows: nach O4, Mac: Freigabe war da)
  dataRetentionEnabled: boolean; // Ältere Tracking-Daten automatisch löschen
  dataRetentionDays: number; // ... nach so vielen Tagen (heute mitgezählt), siehe DataRetention.ts
}

/**
 * Verwaltet die Anwendungseinstellungen, die in einer settings.json gespeichert werden
 */
export class SettingsManager {
  private settingsFilePath: string;
  private settings: AppSettings;
  private settingsFileExisted = false;
  private onboardingFieldsLoaded = false;

  constructor() {
    // Settings-Datei im userData-Verzeichnis speichern
    this.settingsFilePath = path.join(app.getPath('userData'), 'settings.json');
    
    // Standardeinstellungen
    this.settings = {
      activityStoreDirPath: null,
      allowPrerelease: false,
      autoLaunchEnabled: false, // Standard: Auto-Start deaktiviert
      themeMode: 'system',
      onboardingIntroDone: false,
      onboardingCompleted: false,
      dataRetentionEnabled: DEFAULT_DATA_RETENTION.enabled,
      dataRetentionDays: DEFAULT_DATA_RETENTION.days
    };

    // Lade Einstellungen aus der Datei, wenn sie existiert
    this.loadSettings();
  }

  /**
   * Lädt die Einstellungen aus der settings.json Datei
   */
  private loadSettings(): void {
    try {
      if (fs.existsSync(this.settingsFilePath)) {
        this.settingsFileExisted = true;
        const fileContent = fs.readFileSync(this.settingsFilePath, 'utf8');
        const parsedSettings = JSON.parse(fileContent);
        
        // Nur bekannte Einstellungen übernehmen
        if (typeof parsedSettings === 'object' && parsedSettings !== null) {
          // activityStoreDirPath (kann string oder null sein)
          if ('activityStoreDirPath' in parsedSettings) {
            this.settings.activityStoreDirPath = parsedSettings.activityStoreDirPath;
          }
          
          // allowPrerelease (boolean)
          if ('allowPrerelease' in parsedSettings && 
              typeof parsedSettings.allowPrerelease === 'boolean') {
            this.settings.allowPrerelease = parsedSettings.allowPrerelease;
          }
          
          // autoLaunchEnabled (boolean)
          if ('autoLaunchEnabled' in parsedSettings && 
              typeof parsedSettings.autoLaunchEnabled === 'boolean') {
            this.settings.autoLaunchEnabled = parsedSettings.autoLaunchEnabled;
          }

          // themeMode ('system' | 'light' | 'dark')
          if (THEME_MODES.includes(parsedSettings.themeMode)) {
            this.settings.themeMode = parsedSettings.themeMode;
          }

          // Onboarding (beide boolean)
          if (typeof parsedSettings.onboardingIntroDone === 'boolean' &&
              typeof parsedSettings.onboardingCompleted === 'boolean') {
            this.onboardingFieldsLoaded = true;
          }
          if (typeof parsedSettings.onboardingIntroDone === 'boolean') {
            this.settings.onboardingIntroDone = parsedSettings.onboardingIntroDone;
          }
          if (typeof parsedSettings.onboardingCompleted === 'boolean') {
            this.settings.onboardingCompleted = parsedSettings.onboardingCompleted;
          }

          // Automatisches Löschen: ein ungültiger Wert fällt auf den Standard zurück (30 Tage)
          if (typeof parsedSettings.dataRetentionEnabled === 'boolean') {
            this.settings.dataRetentionEnabled = parsedSettings.dataRetentionEnabled;
          }
          if (isValidRetentionDays(parsedSettings.dataRetentionDays)) {
            this.settings.dataRetentionDays = parsedSettings.dataRetentionDays;
          }
        }
        
        console.log(`[Settings] Einstellungen geladen: ${JSON.stringify(this.settings)}`);
      } else {
        console.log('[Settings] Keine settings.json gefunden, verwende Standardeinstellungen');
      }
    } catch (error) {
      console.error('[Settings] Fehler beim Laden der Einstellungen:', error);
      // Bei einem Fehler werden die Standardeinstellungen beibehalten
    }
  }

  /**
   * Speichert die aktuellen Einstellungen in die settings.json Datei
   */
  private saveSettings(): void {
    try {
      const dirPath = path.dirname(this.settingsFilePath);
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
      }
      
      writeFileAtomicSync(this.settingsFilePath, JSON.stringify(this.settings, null, 2));
      console.log('[Settings] Einstellungen gespeichert');
    } catch (error) {
      console.error('[Settings] Fehler beim Speichern der Einstellungen:', error);
    }
  }

  /**
   * Ermittelt den vollen Pfad zur activity-store.json
   */
  getActivityStoreFilePath(): string {
    const baseDir = this.settings.activityStoreDirPath || app.getPath('userData');
    return path.join(baseDir, 'chronflow-activity-store.json');
  }

  /**
   * Gibt den aktuellen Wert für allowPrerelease zurück
   */
  getAllowPrerelease(): boolean {
    return this.settings.allowPrerelease;
  }

  /**
   * Setzt einen neuen Wert für allowPrerelease
   * @param allow Ob Beta-Versionen erlaubt sind
   */
  setAllowPrerelease(allow: boolean): void {
    this.settings.allowPrerelease = allow;
    this.saveSettings();
  }

  /**
   * Gibt zurück, ob Auto-Start aktiviert ist
   */
  getAutoLaunchEnabled(): boolean {
    return this.settings.autoLaunchEnabled;
  }

  /**
   * Setzt einen neuen Wert für autoLaunchEnabled
   * @param enabled Ob Auto-Start aktiviert sein soll
   */
  setAutoLaunchEnabled(enabled: boolean): void {
    this.settings.autoLaunchEnabled = enabled;
    this.saveSettings();
  }

  /**
   * Gibt das gewählte Erscheinungsbild zurück
   */
  getThemeMode(): ThemeMode {
    return this.settings.themeMode;
  }

  /**
   * Setzt das Erscheinungsbild
   * @param mode 'system', 'light' oder 'dark'
   */
  setThemeMode(mode: ThemeMode): void {
    this.settings.themeMode = mode;
    this.saveSettings();
  }

  getOnboardingIntroDone(): boolean {
    return this.settings.onboardingIntroDone;
  }

  setOnboardingIntroDone(value: boolean): void {
    this.settings.onboardingIntroDone = value;
    this.saveSettings();
  }

  getOnboardingCompleted(): boolean {
    return this.settings.onboardingCompleted;
  }

  setOnboardingCompleted(value: boolean): void {
    this.settings.onboardingCompleted = value;
    this.saveSettings();
  }

  /** Beide Onboarding-Flags mit einem Schreibvorgang setzen (Start: sonst zwei Schreibvorgänge je Start). */
  setOnboardingFlags(flags: { introDone: boolean; completed: boolean }): void {
    this.settings.onboardingIntroDone = flags.introDone;
    this.settings.onboardingCompleted = flags.completed;
    this.saveSettings();
  }

  /** Automatisches Löschen älterer Tage: an/aus und wie viele Tage bleiben. */
  getDataRetention(): DataRetention {
    return { enabled: this.settings.dataRetentionEnabled, days: this.settings.dataRetentionDays };
  }

  /** Speichert das automatische Löschen; ungültige Tage werden abgelehnt (false). */
  setDataRetention(retention: DataRetention): boolean {
    if (typeof retention.enabled !== 'boolean' || !isValidRetentionDays(retention.days)) return false;
    this.settings.dataRetentionEnabled = retention.enabled;
    this.settings.dataRetentionDays = retention.days;
    this.saveSettings();
    return true;
  }

  /** Existierte settings.json beim Laden? (bestehender Nutzer) */
  hadSettingsFile(): boolean {
    return this.settingsFileExisted;
  }

  /** Standen beide Onboarding-Felder als boolean in der Datei? (dann nicht erneut migrieren) */
  hasOnboardingFields(): boolean {
    return this.onboardingFieldsLoaded;
  }
}
