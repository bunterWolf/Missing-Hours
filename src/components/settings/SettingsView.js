// Figma: Settings 84705:4120 (dark 84705:4351), toolbar 84699:2887; rows, autostart per build and the
// automatic deletion from the Claude Design settings canvas ("Einstellungen · alle Vertriebswege und Zustände")
import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ipcRenderer } from 'electron';
import Button from '../ui/Button';
import Toggle from '../ui/Toggle';
import SegmentedControl from '../ui/SegmentedControl';
import SettingRow from './SettingRow';
import DataRetentionRow from './DataRetentionRow';
import './SettingsView.css';

/**
 * App settings, shown instead of the day view.
 * @param {Function} onBack - Called when the user leaves the settings
 */
export default function SettingsView({ onBack }) {
  const { t } = useTranslation();
  const [allowPrerelease, setAllowPrerelease] = useState(false);
  const [autoLaunchEnabled, setAutoLaunchEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [appVersion, setAppVersion] = useState('');
  const [themeMode, setThemeMode] = useState('system');
  // Microsoft Store build: the Store handles updates, Windows handles autostart
  const [isWindowsStore, setIsWindowsStore] = useState(false);
  // Mac App Store build: the Store handles updates (no update or beta row), autostart works as usual
  const [isMacAppStore, setIsMacAppStore] = useState(false);
  // macOS (download and Mac App Store): the autostart text names the Mac
  const [isMac, setIsMac] = useState(false);

  // Lade aktuelle Einstellungen
  useEffect(() => {
    const loadSettings = async () => {
      try {
        setLoading(true);
        const settings = await ipcRenderer.invoke('get-settings');
        setAllowPrerelease(settings.allowPrerelease);
        setIsWindowsStore(settings.isWindowsStore === true);
        setIsMacAppStore(settings.isMacAppStore === true);
        setIsMac(settings.isMac === true);

        const autoLaunchSettings = await ipcRenderer.invoke('get-auto-launch-settings');
        setAutoLaunchEnabled(autoLaunchSettings.enabled);

        const version = await ipcRenderer.invoke('get-app-version');
        setAppVersion(version);

        setThemeMode(await ipcRenderer.invoke('get-theme-mode'));
      } catch (error) {
        console.error('Fehler beim Laden der Einstellungen:', error);
        setErrorMessage(t('errorLoadingSettings'));
      } finally {
        setLoading(false);
      }
    };

    loadSettings();
  }, [t]);

  // Store build: the user switches autostart in Windows Settings, so read the state again on return.
  useEffect(() => {
    if (!isWindowsStore) return undefined;
    const refresh = () => {
      ipcRenderer.invoke('get-auto-launch-settings')
        .then((result) => setAutoLaunchEnabled(result.enabled))
        .catch((error) => console.error('Fehler beim Lesen des Autostarts:', error));
    };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [isWindowsStore]);

  // Beta-Release-Einstellung ändern
  const handleToggleBetaReleases = async (checked) => {
    try {
      const result = await ipcRenderer.invoke('update-beta-release-setting', checked);
      if (result.success) {
        setAllowPrerelease(checked);
      } else {
        setErrorMessage(t('errorChangingBetaSetting'));
      }
    } catch (error) {
      console.error('Fehler beim Ändern der Beta-Release-Einstellung:', error);
      setErrorMessage(t('errorChangingBetaSetting'));
    }
  };

  // Auto-Start-Einstellung ändern
  const handleToggleAutoLaunch = async (checked) => {
    try {
      const result = await ipcRenderer.invoke('update-auto-launch-settings', checked);
      if (result.success) {
        setAutoLaunchEnabled(checked);
      } else {
        setErrorMessage(t('errorChangingAutoLaunchSetting'));
      }
    } catch (error) {
      console.error('Fehler beim Ändern der Auto-Start-Einstellung:', error);
      setErrorMessage(t('errorChangingAutoLaunchSetting'));
    }
  };

  // Erscheinungsbild ändern (Main setzt nativeTheme.themeSource; das CSS folgt über prefers-color-scheme)
  const handleThemeChange = async (mode) => {
    if (mode === themeMode) return;
    try {
      const result = await ipcRenderer.invoke('set-theme-mode', mode);
      if (result.success) {
        setThemeMode(mode);
      } else {
        setErrorMessage(t('errorChangingTheme'));
      }
    } catch (error) {
      console.error('Fehler beim Ändern des Erscheinungsbilds:', error);
      setErrorMessage(t('errorChangingTheme'));
    }
  };

  return (
    <section className="wm-settings">
      <header className="wm-settings-toolbar">
        <Button icon="arrow_back" onClick={onBack} ariaLabel={t('back')} title={t('back')} />
        <h1 className="wm-settings-title text-m-primary">{t('settings')}</h1>
      </header>

      <div className="wm-settings-content">
        {errorMessage && (
          <div className="wm-settings-error" role="alert">
            <span className="wm-settings-error-text text-m-primary">{errorMessage}</span>
            <Button label={t('close')} onClick={() => setErrorMessage('')} />
          </div>
        )}

        {loading ? (
          <div className="wm-settings-loading text-m-default">{t('loading')}</div>
        ) : (
          <>
            {isWindowsStore ? (
              <SettingRow
                title={t('autoLaunch')}
                description={t(autoLaunchEnabled ? 'autoLaunchStoreOn' : 'autoLaunchStoreOff')}
              >
                <Button
                  variant="tonal"
                  label={t('openWindowsSettings')}
                  trailingIcon="open_external"
                  onClick={() => ipcRenderer.invoke('open-startup-apps-settings')}
                />
              </SettingRow>
            ) : (
              <>
                <SettingRow
                  control={<Toggle on={autoLaunchEnabled} onChange={handleToggleAutoLaunch} ariaLabel={t('autoLaunch')} />}
                  title={t('autoLaunch')}
                  description={t(isMac ? 'autoLaunchDescriptionMac' : 'autoLaunchDescription')}
                />
                {!isMacAppStore && (
                  <SettingRow
                    control={<Toggle on={allowPrerelease} onChange={handleToggleBetaReleases} ariaLabel={t('betaReleases')} />}
                    title={t('betaReleases')}
                    description={t('betaDescription')}
                  />
                )}
              </>
            )}
            <DataRetentionRow onError={setErrorMessage} />
            <SettingRow title={t('appearance')}>
              <SegmentedControl
                className="wm-settings-appearance"
                ariaLabel={t('appearance')}
                value={themeMode}
                onChange={handleThemeChange}
                options={[
                  { value: 'system', label: t('themeSystem') },
                  { value: 'light', label: t('themeLight') },
                  { value: 'dark', label: t('themeDark') },
                ]}
              />
            </SettingRow>
          </>
        )}

        <div className="wm-settings-spacer" />

        {/* The domain is a name like the product name, so it is not translated. The main process
            opens the fixed URL in the browser ('open-website'); no data goes with it. */}
        <footer className="wm-settings-footer">
          <button
            type="button"
            className="wm-settings-website text-m-default"
            onClick={() => ipcRenderer.invoke('open-website')}
          >
            www.missing-hours.app
          </button>
          {appVersion && <span className="wm-settings-version text-m-default">{t('version')} {appVersion}</span>}
        </footer>
      </div>
    </section>
  );
}
