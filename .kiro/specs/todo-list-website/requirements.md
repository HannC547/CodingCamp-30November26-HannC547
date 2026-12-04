# Requirements: Todo-List Website

## 1. Greeting

### Requirement 1.1: Time, date, and greeting display

**WHEN** the user opens the app **THEN** the system **SHALL** display the current time (updated every second), the current date, and a greeting selected by time of day: "Good morning" (05:00–11:59), "Good afternoon" (12:00–17:59), "Good evening" (18:00–22:59), or "Good night" (otherwise).

#### Scenario: Morning greeting

- **Given** the local time is 09:30
- **When** the page loads
- **Then** the greeting shows "Good morning", the clock shows the current time and updates each second, and the current date is displayed

#### Scenario: Night greeting

- **Given** the local time is 01:00
- **When** the page loads
- **Then** the greeting shows "Good night"

## 2. Focus Timer

### Requirement 2.1: 25-minute focus timer

**WHEN** the user interacts with the timer **THEN** the system **SHALL** provide a 25-minute countdown with Start (begins/resumes), Stop (pauses, keeping remaining time), and Reset (returns to 25:00 and stops) controls, displayed in `mm:ss` format.

#### Scenario: Start, stop, and reset

- **Given** the timer displays 25:00
- **When** the user clicks Start
- **Then** the countdown begins and the display updates every second
- **When** the user clicks Stop after 2 minutes
- **Then** the timer pauses at 23:00
- **When** the user clicks Reset
- **Then** the timer shows 25:00 and is not running

#### Scenario: Timer completion

- **Given** the timer is running and reaches 00:00
- **Then** the interval stops and a completion state is shown

## 3. To-Do List

### Requirement 3.1: Task persistence

**WHEN** any task is added, edited, toggled, or deleted **THEN** the system **SHALL** save the full task list to Local Storage under key `cocamp.tasks` so that tasks survive page reloads.

#### Scenario: Tasks survive reload

- **Given** the user has added three tasks
- **When** the page is reloaded
- **Then** the same three tasks with the same done states are displayed

### Requirement 3.2: Task CRUD

**WHEN** the user manages tasks **THEN** the system **SHALL** support adding a task, editing a task's text, marking a task done/undone, and deleting a task, with each change immediately reflected in the UI and storage.

#### Scenario: Complete task lifecycle

- **Given** the list contains "Write report"
- **When** the user marks it done, then edits it to "Write and send report", then deletes it
- **Then** each step updates the list immediately and persists

### Requirement 3.3: Task input validation

**WHEN** a task is added or edited **THEN** the system **SHALL** accept only non-empty text of at most 200 characters (after trimming), rejecting other input without writing data.

#### Scenario: Empty task rejected

- **Given** the task input contains only spaces
- **When** the user submits
- **Then** no task is created and an inline hint is shown

## 4. Quick Links

### Requirement 4.1: Quick link buttons with persistence

**WHEN** the user manages quick links **THEN** the system **SHALL** render buttons that open the linked site in a new tab and save the link list to Local Storage under key `cocamp.links`.

#### Scenario: Add and open a link

- **Given** the user adds a link named "MDN" with url "https://developer.mozilla.org"
- **When** the page is reloaded and the MDN button is clicked
- **Then** MDN opens in a new tab

### Requirement 4.2: Link URL safety

**WHEN** a link is added **THEN** the system **SHALL** store only URLs starting with `http://` or `https://` (prepending `https://` to bare domains) and render all user text HTML-escaped.

#### Scenario: Bare domain normalized

- **Given** the user enters "github.com"
- **When** the link is added
- **Then** it is stored as "https://github.com" and opens GitHub in a new tab

#### Scenario: Script URL rejected

- **Given** the user enters "javascript:alert(1)" as a URL
- **When** the link is added
- **Then** the link is rejected

## 5. Non-Functional and Technical Constraints

### Requirement 5.1: Robust client-side storage and simple setup

**WHEN** the app starts **THEN** it **SHALL** use only the browser Local Storage API for data (no backend), tolerate missing or corrupt stored data by starting with empty defaults, and require no build step or test setup.

#### Scenario: Corrupt storage recovers

- **Given** `cocamp.tasks` contains invalid JSON
- **When** the page loads
- **Then** the app starts with an empty task list without errors

### Requirement 5.2: Performance and compatibility

**WHEN** the user interacts with the app **THEN** the UI **SHALL** respond without noticeable lag, load as plain HTML/CSS/vanilla JavaScript (one CSS file in `css/`, one JS file in `js/`), and work in current versions of Chrome, Firefox, and Edge, standalone or as a browser extension.

#### Scenario: Cross-browser persistence

- **Given** tasks and links exist in Chrome
- **When** the app is used in Firefox and Edge
- **Then** all interactions and persistence behave the same
