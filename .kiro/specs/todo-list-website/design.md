# Design Document: Todo-List Website

## Overview

The Todo-List Website is a client-side-only single-page productivity dashboard that greets the user with a time-based greeting and live clock, provides a 25-minute focus timer, a full CRUD to-do list, and a quick-links panel of favorite websites. It is built with plain HTML, one CSS file, and one vanilla JavaScript file. All user data (tasks and links) is persisted in the browser Local Storage API, so no backend server is required. The app must run as a standalone page or inside a browser extension context in Chrome, Firefox, and Edge.

The design follows a modular but single-file JavaScript structure: one `App` entry point that wires four independent feature modules (Greeting, Focus Timer, To-Do List, Quick Links) to a shared Local Storage persistence layer. Each module owns a section of the DOM, keeps its state in memory, and writes through to Local Storage on every mutation so data survives page reloads.

## Architecture

The application is a single HTML page with four feature sections. JavaScript is organized as feature modules sharing one storage helper. No build step, no frameworks, no network calls (except opening links in new tabs).

```mermaid
graph TD
    HTML[index.html] --> CSS[css/style.css]
    HTML --> JS[js/app.js]

    subgraph JS [app.js — single JavaScript file]
        APP[App bootstrap / init]
        APP --> G[Greeting module]
        APP --> T[Focus Timer module]
        APP --> L[To-Do List module]
        APP --> Q[Quick Links module]
        G --> S[Storage helper]
        T --> S
        L --> S
        Q --> S
    end

    S --> LS[(localStorage)]
    DOM[DOM sections] --> G
    DOM --> T
    DOM --> L
    DOM --> Q
```

### Key runtime flows

1. **Page load**: `App.init()` runs, each module reads its saved state from Local Storage, renders its section, and the greeting module starts a clock interval.
2. **User action**: an event handler in a module mutates in-memory state, immediately persists to Local Storage, and re-renders only that module's section.
3. **Timer**: the focus timer uses `setInterval` (1 tick/second) while running; stop keeps elapsed time, reset clears it.

## Sequence Diagrams

### Main flow: page load and rendering

```mermaid
sequenceDiagram
    participant U as User
    participant B as Browser
    participant A as App.init()
    participant S as Storage helper
    participant LS as localStorage

    U->>B: Opens page
    B->>A: DOMContentLoaded
    A->>S: read("cocamp.tasks")
    S->>LS: getItem
    LS-->>S: JSON string or null
    S-->>A: tasks[]
    A->>S: read("cocamp.links")
    S-->>A: links[]
    A->>A: render greeting + start clock
    A->>A: render timer, task list, links
    A-->>B: Fully rendered dashboard
```

### Task lifecycle: add, edit, complete, delete

```mermaid
sequenceDiagram
    participant U as User
    participant L as To-Do module
    participant S as Storage helper
    participant LS as localStorage

    U->>L: types task text, presses Enter / Add
    L->>L: validate text non-empty
    L->>L: create task {id, text, done:false}
    L->>S: write("cocamp.tasks", tasks)
    S->>LS: setItem(JSON)
    L->>L: re-render list
    U->>L: clicks edit, saves new text
    L->>S: write(...)
    U->>L: toggles checkbox
    L->>S: write(...)
    U->>L: clicks delete
    L->>L: remove by id
    L->>S: write(...)
    L->>L: re-render list
```

### Focus timer flow

```mermaid
sequenceDiagram
    participant U as User
    participant T as Timer module
    participant DOM as Timer display

    U->>T: clicks Start
    T->>T: setInterval(1000ms)
    loop each second while remaining > 0
        T->>T: remaining--
        T->>DOM: update mm:ss
    end
    U->>T: clicks Stop (pause)
    T->>T: clearInterval, keep remaining
    U->>T: clicks Reset
    T->>T: clearInterval, remaining = 25:00
    T->>DOM: update 25:00
    T->>T: when remaining = 0: stop, notify user
```

## Components and Interfaces

All modules live in one file `js/app.js` and are exposed on a single namespace or via plain functions. Interfaces below are JavaScript signatures.

### Component 1: Storage helper

**Purpose**: Thin, safe wrapper around `localStorage` with JSON (de)serialization and default values.

```javascript
const Storage = {
  /** Read a JSON value from localStorage; return fallback if missing/corrupt. */
  read(key, fallback),

  /** Serialize value to JSON and write to localStorage. */
  write(key, value),

  /** Remove a key from localStorage. */
  remove(key)
};
```

**Responsibilities**:
- Own all `localStorage.getItem` / `setItem` / `removeItem` calls.
- Catch parse/serialization failures and return fallback rather than throwing.
- Namespace keys under a `cocamp.` prefix to avoid collisions.

### Component 2: Greeting module

**Purpose**: Show live time, date, and a time-of-day greeting.

```javascript
const Greeting = {
  /** Start the clock; update time/date/greeting every second. */
  start(),

  /** Render the greeting based on current hour (see algorithm below). */
  render()
};
```

**Responsibilities**:
- Update clock display every second via `setInterval`.
- Derive greeting from hour: 05–11 "Good morning", 12–17 "Good afternoon", 18–22 "Good evening", otherwise "Good night".

### Component 3: Focus Timer module

**Purpose**: 25-minute countdown timer with start, stop (pause), and reset.

```javascript
const FocusTimer = {
  /** Remaining seconds; 1500 = 25 * 60. */
  remainingSeconds, // number

  /** Start or resume the countdown. */
  start(),

  /** Pause the countdown, keeping remaining time. */
  stop(),

  /** Reset to 1500 seconds and stop. */
  reset(),

  /** Render mm:ss into the timer display. */
  render()
};
```

**Responsibilities**:
- Own a single `setInterval` handle; never leak intervals.
- Guard against double-start (ignore start when already running).
- Announce completion (visual state, no blocking dialogs required).

### Component 4: To-Do List module

**Purpose**: Full CRUD task management with Local Storage persistence.

```javascript
const TodoList = {
  /** In-memory tasks array, source of truth, mirrored to storage. */
  tasks, // Array<Task>

  /** Add a task; returns the created Task. */
  add(text),

  /** Edit a task's text by id. Returns true on success. */
  edit(id, newText),

  /** Toggle a task's done flag by id. */
  toggleDone(id),

  /** Remove a task by id. */
  remove(id),

  /** Re-render the task list into the DOM. */
  render()
};
```

**Responsibilities**:
- Validate input (non-empty after trim, max length 200).
- Generate unique ids (`crypto.randomUUID()` with fallback).
- Persist after every mutation.

### Component 5: Quick Links module

**Purpose**: Manage and render buttons that open favorite sites in a new tab.

```javascript
const QuickLinks = {
  /** In-memory links array. */
  links, // Array<Link>

  /** Add a link {name, url}. Normalizes url to https:// if scheme missing. */
  add(name, url),

  /** Remove a link by id. */
  remove(id),

  /** Re-render link buttons. */
  render()
};
```

**Responsibilities**:
- Open links with `target="_blank" rel="noopener noreferrer"`.
- Validate URL (must start with `http://` or `https://` after normalization).
- Persist after every mutation.

## Data Models

### Task

```javascript
/** A single to-do task. */
// @typedef {Object} Task
// @property {string} id        — unique id, e.g. crypto.randomUUID()
// @property {string} text      — task description, 1..200 chars, trimmed
// @property {boolean} done     — completion flag
// @property {string} createdAt — ISO 8601 timestamp
```

**Validation rules**:
- `text` non-empty after trim, at most 200 characters.
- `done` strictly boolean.
- `id` unique within the tasks array.

### Link

```javascript
/** A quick link button. */
// @typedef {Object} Link
// @property {string} id   — unique id
// @property {string} name — display label, 1..50 chars
// @property {string} url  — absolute URL starting with http:// or https://
```

**Validation rules**:
- `name` non-empty after trim, at most 50 characters.
- `url` starts with `http://` or `https://`; if the user typed a bare domain, `https://` is prepended automatically.

### Local Storage keys

| Key | Type | Content |
|---|---|---|
| `cocamp.tasks` | JSON array of Task | To-do list |
| `cocamp.links` | JSON array of Link | Quick links |

The timer is intentionally not persisted; it resets to 25:00 on each page load.

## Algorithmic Pseudocode

### Greeting selection

```pascal
ALGORITHM getGreeting(hour)
INPUT: hour — integer 0..23 (current local hour)
OUTPUT: greeting — string

BEGIN
  IF hour >= 5 AND hour < 12 THEN
    RETURN "Good morning"
  ELSE IF hour >= 12 AND hour < 18 THEN
    RETURN "Good afternoon"
  ELSE IF hour >= 18 AND hour < 23 THEN
    RETURN "Good evening"
  ELSE
    RETURN "Good night"
  END IF
END
```

**Preconditions**: `hour` is an integer in [0, 23].
**Postconditions**: Returns exactly one of the four greeting strings; every hour value maps to exactly one greeting.

### Focus timer tick

```pascal
ALGORITHM timerTick()
INPUT: none (operates on FocusTimer.remainingSeconds, interval handle)
OUTPUT: none (mutates timer state and DOM display)

BEGIN
  ASSERT isRunning = true

  remainingSeconds ← remainingSeconds − 1

  IF remainingSeconds ≤ 0 THEN
    remainingSeconds ← 0
    stop()            // clearInterval
    render()
    notifyCompletion()  // visual "Time is up!" state
    RETURN
  END IF

  render()   // update mm:ss display
END
```

**Preconditions**: an interval is active and `remainingSeconds > 0`.
**Postconditions**: display shows `remainingSeconds` formatted as `mm:ss`; when it reaches 0 the interval is cleared exactly once.

**Loop invariant**: at every tick, `0 ≤ remainingSeconds ≤ 1500` and the displayed time equals `remainingSeconds` in mm:ss form.

### Task list CRUD

```pascal
ALGORITHM addTask(text)
INPUT: text — raw string from input field
OUTPUT: created Task, or rejection

BEGIN
  trimmed ← TRIM(text)
  IF LENGTH(trimmed) = 0 OR LENGTH(trimmed) > 200 THEN
    RETURN rejection   // ignore or show inline hint
  END IF

  task ← { id: generateId(), text: trimmed, done: false, createdAt: NOW() }
  tasks.ADD(task)
  Storage.write("cocamp.tasks", tasks)
  render()
  RETURN task
END
```

```pascal
ALGORITHM editTask(id, newText)
INPUT: id — task id; newText — raw string
OUTPUT: boolean success

BEGIN
  trimmed ← TRIM(newText)
  IF LENGTH(trimmed) = 0 OR LENGTH(trimmed) > 200 THEN
    RETURN false
  END IF

  FOR each task IN tasks DO
    IF task.id = id THEN
      task.text ← trimmed
      Storage.write("cocamp.tasks", tasks)
      render()
      RETURN true
    END IF
  END FOR

  RETURN false   // id not found
END
```

```pascal
ALGORITHM removeTask(id)
INPUT: id — task id
OUTPUT: none

BEGIN
  tasks ← FILTER tasks WHERE task.id ≠ id
  Storage.write("cocamp.tasks", tasks)
  render()
END
```

**Loop invariants** (edit/remove): every task processed before the current one retains its value; after the loop, all task ids remain unique.

### Quick link URL normalization

```pascal
ALGORITHM normalizeUrl(rawUrl)
INPUT: rawUrl — string typed by user
OUTPUT: valid absolute URL, or rejection

BEGIN
  u ← TRIM(rawUrl)
  IF u STARTS WITH "http://" OR u STARTS WITH "https://" THEN
    RETURN u
  END IF

  u ← "https://" + u      // prepend scheme for bare domains

  IF u IS a syntactically valid URL (starts with https:// and has a non-empty host) THEN
    RETURN u
  ELSE
    RETURN rejection
  END IF
END
```

**Preconditions**: `rawUrl` is a non-empty string.
**Postconditions**: returned value starts with `http://` or `https://`; rejected input produces no stored link.

### App bootstrap

```pascal
ALGORITHM App.init()
INPUT: none (runs on DOMContentLoaded)
OUTPUT: none

BEGIN
  TodoList.tasks  ← Storage.read("cocamp.tasks", [])
  QuickLinks.links ← Storage.read("cocamp.links", [])

  Greeting.start()      // clock interval, 1s
  FocusTimer.reset()    // 1500s, not running
  TodoList.render()
  QuickLinks.render()
  bindEventListeners()  // buttons, forms, list events
END
```

**Preconditions**: DOM is fully parsed (script loaded with `defer` or at end of body).
**Postconditions**: all four sections rendered from persisted state; all user inputs wired.

## Key Functions with Formal Specifications

### `formatTime(totalSeconds)`

```javascript
function formatTime(totalSeconds) // -> "mm:ss"
```

**Preconditions**: `totalSeconds` is an integer in [0, 3599].
**Postconditions**: returns a 5-character string `mm:ss` where `mm` is zero-padded minutes and `ss` zero-padded seconds; `formatTime(1500) === "25:00"`.

### `generateId()`

```javascript
function generateId() // -> unique string
```

**Preconditions**: none.
**Postconditions**: returns a string unique among currently live ids; uses `crypto.randomUUID()` when available, otherwise a timestamp + random suffix.

### `Storage.read(key, fallback)`

```javascript
function read(key, fallback)
```

**Preconditions**: `key` is a non-empty string.
**Postconditions**: returns the parsed JSON value at `key`, or `fallback` when the key is missing or the stored value fails to parse. Never throws.

### `escapeHtml(text)`

```javascript
function escapeHtml(text) // -> safe string
```

**Preconditions**: `text` is a string.
**Postconditions**: returned string contains no raw `<`, `>`, `&`, `"`, or `'` characters; safe to inject via `innerHTML`.

## Example Usage

```javascript
// --- To-Do list ---
TodoList.add("Finish coding camp challenge");   // creates and persists task
TodoList.toggleDone(taskId);                    // marks done, strikethrough style
TodoList.edit(taskId, "Finish and deploy");     // updates text
TodoList.remove(taskId);                        // deletes permanently

// --- Quick links ---
QuickLinks.add("MDN", "https://developer.mozilla.org");
QuickLinks.add("GitHub", "github.com"); // normalized to https://github.com
QuickLinks.remove(linkId);

// --- Focus timer ---
FocusTimer.start();  // begins 25:00 countdown
FocusTimer.stop();   // pauses, keeps remaining time
FocusTimer.reset();  // back to 25:00, stopped

// --- Greeting (automatic) ---
// 09:30 → "Good morning", 14:00 → "Good afternoon",
// 20:00 → "Good evening", 01:00 → "Good night"
```

```html
<!-- index.html structure (single page, four sections) -->
<body>
  <header id="greeting-section">
    <h1 id="greeting">Good morning</h1>
    <p id="clock">09:30:00</p>
    <p id="date">Monday, 30 November 2026</p>
  </header>

  <section id="timer-section">
    <div id="timer-display">25:00</div>
    <button id="timer-start">Start</button>
    <button id="timer-stop">Stop</button>
    <button id="timer-reset">Reset</button>
  </section>

  <section id="todo-section">
    <form id="todo-form">
      <input id="todo-input" maxlength="200" placeholder="Add a task..." />
      <button type="submit">Add</button>
    </form>
    <ul id="task-list"></ul>
  </section>

  <section id="links-section">
    <form id="link-form">
      <input id="link-name" maxlength="50" placeholder="Name" />
      <input id="link-url" placeholder="https://..." />
      <button type="submit">Add Link</button>
    </form>
    <div id="link-list"></div>
  </section>

  <link rel="stylesheet" href="css/style.css" />
  <script src="js/app.js" defer></script>
</body>
```

## Correctness Properties

- **Persistence**: after any mutation, `JSON.parse(localStorage["cocamp.tasks"])` equals the in-memory `tasks` array; same for `cocamp.links`. Reloading the page yields the identical task and link lists.
- **Greeting totality**: for every hour `h ∈ [0,23]`, `getGreeting(h)` returns exactly one of the four greeting strings, and the mapping is deterministic.
- **Timer bounds**: `0 ≤ FocusTimer.remainingSeconds ≤ 1500` at all times; the display always equals `formatTime(remainingSeconds)`; no interval is active when the timer is stopped or reset.
- **Id uniqueness**: at any moment, all ids within `tasks` are pairwise distinct, and all ids within `links` are pairwise distinct.
- **Task validation**: every stored task satisfies `1 ≤ text.length ≤ 200` (after trim) and `typeof done === "boolean"`.
- **Link URL safety**: every stored link URL starts with `http://` or `https://`; link anchors carry `rel="noopener noreferrer"` and open in a new tab.
- **XSS safety**: all user-provided text (task text, link name, URL) is escaped via `escapeHtml` before insertion into the DOM.
- **Storage robustness**: corrupt or missing Local Storage data never throws; the app starts with empty defaults.
- **Idempotent rendering**: calling `render()` any number of times produces the same DOM output for the same state.

## Error Handling

### Empty/invalid task input

**Condition**: user submits an empty or whitespace-only task, or text over 200 chars (input is capped by `maxlength`).
**Response**: the add is ignored; an inline hint "Please enter a task" is shown; no data is written.
**Recovery**: hint clears on next input.

### Corrupt Local Storage data

**Condition**: `JSON.parse` of `cocamp.tasks` or `cocamp.links` throws.
**Response**: `Storage.read` catches the error and returns `[]`.
**Recovery**: the app starts with an empty list and overwrites the corrupt value on the next mutation.

### Storage unavailable (e.g., private mode limits, extension sandbox)

**Condition**: `localStorage.setItem` throws (quota or access denied).
**Response**: wrap writes in try/catch; the app continues to work in-memory for the session; a non-blocking console warning is logged.
**Recovery**: full functionality except persistence.

### Timer double-start

**Condition**: user clicks Start while the timer is running.
**Response**: `start()` returns early; no second interval is created.
**Recovery**: none needed; countdown continues normally.

### Invalid link URL

**Condition**: URL field is empty or cannot be normalized to an absolute http(s) URL.
**Response**: add is rejected with an inline hint; no data written.
**Recovery**: hint clears on next input.

## Testing Strategy

Per NFR-1, no test setup is required. Verification is manual, checklist-based:

- **Greeting**: change system clock (or inspect) to confirm all four greetings and that the clock updates each second.
- **Timer**: start, stop, resume, reset; confirm display format `mm:ss` and that it stops at `00:00`.
- **To-Do**: add, edit, toggle done, delete; reload the page and confirm tasks survive; confirm empty/over-long input rejected.
- **Quick Links**: add a link with and without `https://`; confirm it opens in a new tab; delete; reload to confirm persistence.
- **Compatibility**: repeat the persistence and interaction checks in Chrome, Firefox, and Edge.
- **Injection**: add a task named `<img src=x onerror=alert(1)>` and confirm it renders as literal text.

## Performance Considerations

- No frameworks, no build step, no network requests: initial load is three small static files.
- The only intervals are the greeting clock (1s, updates three text nodes) and the timer tick while running (1s, updates one text node).
- Each module re-renders only its own list/section on mutation; lists are expected to stay small (tens of items), so full-list re-render is fast with no perceptible lag.
- Local Storage writes are synchronous and small (a few KB); fine for per-mutation persistence.

## Security Considerations

- All user-entered text is HTML-escaped before DOM insertion to prevent stored XSS (tasks and link names/URLs are attacker-controllable via Local Storage).
- Quick links open with `target="_blank" rel="noopener noreferrer"` to prevent reverse tab-nabbing.
- Stored link URLs are restricted to `http://`/`https://` schemes to block `javascript:` URLs.
- No secrets, cookies, or network calls exist in the app.

## Dependencies

- None. Plain HTML, CSS, and vanilla JavaScript (ES2020-level features such as `crypto.randomUUID` are guarded with a fallback). No external libraries, CDNs, fonts, or build tools.

## File Layout (per folder rules)

```
/
├── index.html
├── css/
│   └── style.css        # the only CSS file
└── js/
    └── app.js           # the only JavaScript file
```

The existing `CoCamp_hannch547.html` is currently empty; it can either be renamed/replaced by `index.html` or kept as the entry file, as long as it references exactly one CSS file in `css/` and one JS file in `js/`.
