// M2 polls the permission status. A running app may keep the value it started with (macOS reports a change
// reliably only after a restart), so in the M1b flow (the app started with "granted") the poll would report
// "granted" at once and skip M2. Only a change to "granted" from another value, seen since M2 opened, counts.
// The return to the window after System Settings is a separate rule (PermissionEnable).
export function advancesOnPoll(statusAtOpen, status) {
  return status === 'granted' && statusAtOpen != null && statusAtOpen !== 'granted';
}
