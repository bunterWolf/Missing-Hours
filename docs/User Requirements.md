
### Activity Tracking
- The user must be able to automatically record their computer usage with the application in order to review their activities.
- The user must be able to see which applications and documents they have worked with, to better understand their actual work activities.
- The user must be able to see how long they have used specific programs to better understand their time distribution.
- The user must be able to identify inactivity periods through the application in order to distinguish between breaks and actual working time.
- The user must be able to view which Teams meetings they attended to reconstruct their workday.
- The user must be able to see how long each Teams meeting lasted to understand how their time was spent.
- The user must be able to pause and resume activity tracking within the application.

### Activity Overview & Navigation
- The user must be able to navigate between different days to view past activities.
- The user must be able to view their daily routine in a simplified format for a quick overview of their activities, meaning:
  - The user must see the primary application used along with its window title, as this is key to identifying the task.
  - The user must see the primary application usage displayed in 15-minute time blocks for clarity.
  - The user must see consecutive identical entries grouped as a single combined item.
  - The user must be able to view the duration of each entry.
  - The user should be able to see when and for how long they attended Teams meetings.
  - The user should see the titles of the listed Teams meetings.
  - The user should be able to identify periods of inactivity.
  - The user should see only one activity at any given point in time, prioritized as follows: Teams meetings > inactivity > active program window.
  - The user should see inactivity and active Teams meetings rounded to the nearest 5 minutes.
- The user must see date labels in intuitive formats (e.g. “Today”, “Yesterday”) to easily navigate between relevant time periods.
- The user must see time durations in a user-friendly format (e.g. “2h 15m”) to quickly grasp the length of activities.
- The user must be able to see for each day how long tracking was active, how much time was spent actively working, and how much was inactive.
- The user should be able to select several blocks of a day and see their total duration, so they don't have to add them up when filling in a time sheet. Escape, a double-click on one block (selects only that block) and changing the day reset the selection.

### Onboarding & Permission
- The user must see, before anything is recorded, what the application does, what it records (program and window title, never keystrokes, clicks or screen content) and that the data stays on their computer, and must agree explicitly (start tracking) before recording begins.
- The user must be asked during the onboarding whether the application should start with the computer (autostart), and the answer must be applied. In the Microsoft Store package, where Windows starts the application already, the user must be told so and where to turn it off.
- The user who already uses the application must not see the onboarding after an update, and recording must not stop because of it.
- On macOS, the user must be guided through granting the "Screen Recording" permission (needed to read window titles; no image is recorded), and nothing is recorded until it is granted.
- On macOS, the user must be told when macOS takes the permission away and be led back to granting it. Their earlier entries stay.
- The user must see all onboarding texts in their language, fully visible, in a window of fixed size.

### Data Management & Privacy
- The user must be able to rely on the application to automatically save their activity data, eliminating the need for manual saves.
- The user must be able to access activity data from the past 30 days to identify medium-term usage patterns.
- The user must be able to trust that the application stores data locally only, to ensure their privacy is maintained.

### System Behavior
- The user must be able to trust that the application does not slow down their computer, so their normal workflow is not disrupted.
- The user must be able to retrieve their data unchanged after a system crash or restart, to avoid losing information.
- The user must be able to trust that the application resumes tracking automatically after sleep mode, to ensure no activities are missed.
- The user must be able to use the application across different operating systems (Windows, macOS, Linux) to remain independent of their preferred OS.
- The user must see the application in their Windows display language (English, German, French, Spanish, Italian, Portuguese (Brazil), Dutch, Polish, Japanese, Korean, Simplified and Traditional Chinese; otherwise English), with dates, times and durations as they are used in their region, so they can read their day without translating it. Every text must be fully visible in every language.

### Data Portability
- ~~The user MUST be able to relocate their data storage folder (e.g. to a Google Drive folder) in order to synchronize their data across multiple devices and get a complete picture of their digital activities.~~
  Dropped in `0.0.2-beta.11`: the storage location can no longer be chosen. A folder chosen in an older version stays in use.
