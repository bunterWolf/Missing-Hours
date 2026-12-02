import React, { useState, useEffect, useRef } from 'react';
import { I18nextProvider } from 'react-i18next';
import Toolbar from './toolbar/Toolbar';
import Timeline from './timeline/Timeline';
import Footer from './footer/Footer';
import SettingsView from './settings/SettingsView';
import WindowTitleBar from './window/WindowTitleBar';
import Onboarding, { useOnboarding } from './onboarding/Onboarding';
import { ipcRenderer } from 'electron';
import i18n from '../i18n';
import { formatDuration as formatDurationIn } from '../i18n/duration';
import { toLocalDateKey } from './dateKey';
import { applyDayChange } from './dayChange';
import '../styles/tokens.css';
import '../styles/typography.css';
import '../styles/base.css';
import './App.css';

// How often the date navigation checks for a new day (a date comparison, cheap).
const DAY_CHANGE_CHECK_MS = 15 * 1000;

const App = () => {
  const [selectedDate, setSelectedDate] = useState(() => toLocalDateKey());
  // Always the currently shown date; lets async loads detect that they are stale.
  const selectedDateRef = useRef(selectedDate);
  selectedDateRef.current = selectedDate;
  
  const [activityData, setActivityData] = useState(null);
  const [availableDates, setAvailableDates] = useState([]);
  const availableDatesRef = useRef(availableDates);
  availableDatesRef.current = availableDates;
  // The day that is "today" for the date navigation; see checkDayChange.
  const todayRef = useRef(selectedDate);
  const [isTracking, setIsTracking] = useState(false);
  const [isMockData, setIsMockData] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  // True once init has loaded tracking state and interval (the timeline's first scroll waits for it).
  const [isInitialized, setIsInitialized] = useState(false);
  const [aggregationInterval, setAggregationInterval] = useState(15);
  // Which view fills the window below the title bar: the day timeline or the settings.
  const [view, setView] = useState('day'); // 'day' | 'settings'
  // The onboarding replaces both while it runs ('onboarding'); afterwards recording may have started.
  const onboarding = useOnboarding(() => {
    setView('day');
    ipcRenderer.invoke('get-tracking-status').then(setIsTracking, (error) => console.error('Error reading tracking status:', error));
  });
  // Nothing below the title bar until the main process said whether the onboarding shows.
  const shownView = !onboarding.checked ? null : onboarding.state ? 'onboarding' : view;

  // Duration in milliseconds as the UI shows it, in the UI language
  const formatDuration = (ms) => formatDurationIn(ms, i18n.t);

  // Handle date changes. Reads the ref, not the state: checkDayChange also calls it
  // from long-lived listeners.
  const handleDateChange = (newDate) => {
    if (newDate === selectedDateRef.current) return;
    selectedDateRef.current = newDate;
    // Drop the previous day's data so it is never shown under the new date.
    setActivityData(null);
    setIsLoading(true);
    setSelectedDate(newDate);
  };

  // The app stays open past midnight, usually asleep overnight. Without this the
  // view would stay on yesterday until a restart. Uses only refs and setters, so a
  // copy from any render can run in a long-lived listener.
  const checkDayChange = () => {
    const current = {
      today: todayRef.current,
      selectedDate: selectedDateRef.current,
      availableDates: availableDatesRef.current,
    };
    const next = applyDayChange(current, toLocalDateKey());
    if (next === current) return;
    todayRef.current = next.today;
    availableDatesRef.current = next.availableDates;
    setAvailableDates(next.availableDates);
    handleDateChange(next.selectedDate);
  };

  // Toggle tracking
  const toggleTracking = async () => {
    const newStatus = await ipcRenderer.invoke('toggle-tracking', !isTracking);
    setIsTracking(newStatus);
  };

  // Handle aggregation interval changes
  const handleIntervalChange = async (newInterval) => {
    try {
      await ipcRenderer.invoke('set-aggregation-interval', newInterval);
      setAggregationInterval(newInterval);
      // Reload data to reflect the new aggregation interval
      await loadActivityData();
    } catch (error) {
      console.error('Error changing aggregation interval:', error);
    }
  };

  // Load activity data for the selected date. Does not set isLoading itself: the
  // loading view replaces the timeline (and its scroll position), so only the
  // initial load and date changes show it. Background refreshes and interval
  // changes update the data in place.
  const loadActivityData = async () => {
    const requestedDate = selectedDate;
    // A response for a date that is no longer shown must not touch state (data or loading).
    const isStale = () => requestedDate !== selectedDateRef.current;
    try {
      const data = await ipcRenderer.invoke('get-day-data', requestedDate);
      if (!isStale()) setActivityData(data);
    } catch (error) {
      // Keep what is shown: a failed refresh of the same date must not blank the timeline
      // and footer. Data is already null on the initial load and after a date change.
      console.error('Error loading activity data:', error);
    } finally {
      if (!isStale()) setIsLoading(false);
    }
  };

  // Monitor user activity for inactivity detection
  useEffect(() => {
    // Listen for activity data updates
    ipcRenderer.on('activity-data-updated', (event, dateKey) => {
      checkDayChange();
      if (dateKey === selectedDate) {
        loadActivityData();
      }
    });
    
    // Cleanup listeners
    return () => {
      ipcRenderer.removeAllListeners('activity-data-updated');
    };
  }, [selectedDate]);

  // Initial setup
  useEffect(() => {
    const init = async () => {
      try {
        // Check if using mock data
        const mockDataStatus = await ipcRenderer.invoke('is-using-mock-data');
        setIsMockData(mockDataStatus);
        
        // Get tracking status
        const trackingStatus = await ipcRenderer.invoke('get-tracking-status');
        setIsTracking(trackingStatus);
        
        // Get available dates from backend
        const datesFromBackend = await ipcRenderer.invoke('get-available-dates');
        
        // Ensure today's date is always included
        const today = toLocalDateKey();
        const datesSet = new Set(datesFromBackend);
        datesSet.add(today);
        
        // Convert back to array and sort chronologically
        const allDates = Array.from(datesSet).sort();
        setAvailableDates(allDates);
        
        // Get current aggregation interval
        const interval = await ipcRenderer.invoke('get-aggregation-interval');
        if (interval) {
          setAggregationInterval(interval);
        }
        
        // Load initial data
        await loadActivityData();
      } catch (error) {
        console.error('Error during initialization:', error);
      } finally {
        setIsInitialized(true);
      }
    };
    
    init();
  }, []);

  // Notice a day change soon after waking up, also while tracking is paused (no data
  // updates then): timers run again after a sleep, focus covers the user coming back.
  useEffect(() => {
    const timer = setInterval(checkDayChange, DAY_CHANGE_CHECK_MS);
    window.addEventListener('focus', checkDayChange);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', checkDayChange);
    };
  }, []);

  // The automatic deletion removed days (settings or the daily cleanup): drop them from the date
  // navigation, and leave a deleted day for today.
  useEffect(() => {
    const handleDaysDeleted = (event, dateKeys) => {
      const deleted = new Set(dateKeys);
      const remaining = availableDatesRef.current.filter((date) => !deleted.has(date));
      availableDatesRef.current = remaining;
      setAvailableDates(remaining);
      if (deleted.has(selectedDateRef.current)) handleDateChange(todayRef.current);
    };
    ipcRenderer.on('activity-days-deleted', handleDaysDeleted);
    return () => ipcRenderer.removeListener('activity-days-deleted', handleDaysDeleted);
  }, []);

  // Reload data when selected date changes
  useEffect(() => {
    loadActivityData();
  }, [selectedDate]);

  // Compute summary information
  const getSummary = () => {
    if (!activityData || !activityData.aggregated || !activityData.aggregated.summary) {
      return { active: formatDuration(0), inactive: formatDuration(0), tracked: formatDuration(0) };
    }
    
    const { summary } = activityData.aggregated;
    
    return {
      active: formatDuration(summary.totalActiveDuration),
      inactive: formatDuration(summary.totalInactiveDuration),
      tracked: formatDuration(summary.activeTrackingDuration)
    };
  };

  const summary = getSummary();

  return (
    <I18nextProvider i18n={i18n}>
      <div className="wm-app">
        {shownView === null && <WindowTitleBar showSettings={false} canMaximize={false} />}

        {shownView === 'onboarding' && (
          <>
            <WindowTitleBar showSettings={false} canMaximize={false} platform={onboarding.state.platform} />
            <Onboarding state={onboarding.state} update={onboarding.update} finish={onboarding.finish} />
          </>
        )}

        {(shownView === 'day' || shownView === 'settings') && (
          <WindowTitleBar
            isSettingsOpen={view === 'settings'}
            onToggleSettings={() => setView(view === 'settings' ? 'day' : 'settings')}
          />
        )}

        {shownView === 'settings' && <SettingsView onBack={() => setView('day')} />}

        {shownView === 'day' && (
          <>
            <Toolbar
              selectedDate={selectedDate}
              availableDates={availableDates}
              onDateChange={handleDateChange}
              isTracking={isTracking}
              onToggleTracking={toggleTracking}
              aggregationInterval={aggregationInterval}
              onIntervalChange={handleIntervalChange}
            />

            <Timeline
              activityData={activityData}
              isLoading={isLoading}
              formatDuration={formatDuration}
              aggregationInterval={aggregationInterval}
              isTracking={isTracking}
              isInitialized={isInitialized}
              displayedDate={selectedDate}
            />

            <Footer
              summary={summary}
              isMockData={isMockData}
            />
          </>
        )}
      </div>
    </I18nextProvider>
  );
};

export default App; 