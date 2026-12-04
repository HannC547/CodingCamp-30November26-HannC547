# Implementation Plan

## Source Documents

- **Design**: `.kiro/specs/todo-list-website/design.md`
- **Requirements**: `.kiro/specs/todo-list-website/requirements.md`

## [1] Project Structure and Page Skeleton

- [ ] 1.1 Create `index.html` with the four sections (greeting header, timer section, todo section, links section), linking `css/style.css` and loading `js/app.js` with `defer`. Decide whether to replace or rename the existing empty `CoCamp_hannch547.html` (e.g., copy its name in as the entry point or switch to `index.html`).
- [ ] 1.2 Create `css/` directory with exactly one `style.css`, and `js/` directory with exactly one `app.js`. Confirm the folder rules: one CSS file, one JS file.

## [2] Storage and Utility Layer

- [ ] 2.1 Implement the `Storage` helper in `app.js`: `read(key, fallback)` with try/catch JSON parsing, `write(key, value)` with try/catch, `remove(key)`, using the `cocamp.` key namespace. Verify corrupt/missing data returns the fallback (Requirement 8).
- [ ] 2.2 Implement utilities: `generateId()` (`crypto.randomUUID()` with fallback) and `escapeHtml(text)` escaping `< > & " '`. Verify `escapeHtml("<img>")` returns escaped text.

## [3] Greeting (Requirement 1)

- [ ] 3.1 Implement `Greeting.start()` and `Greeting.render()` in `app.js`: a 1-second interval updating time, date, and the greeting via the `getGreeting(hour)` mapping (05–11 morning, 12–17 afternoon, 18–22 evening, else night).
- [ ] 3.2 Style the greeting header in `style.css`: clear typography, visual hierarchy per NFR-3.

## [4] Focus Timer (Requirement 2)

- [ ] 4.1 Implement `FocusTimer` in `app.js` with `start()`, `stop()`, `reset()`, `render()`, a single interval handle, `formatTime()` (`mm:ss`), a double-start guard, and a completion state at 00:00.
- [ ] 4.2 Add Start/Stop/Reset button markup and styles; wire click handlers.

## [5] To-Do List (Requirements 3, 4, 5)

- [ ] 5.1 Implement `TodoList` state and rendering in `app.js`: load from `cocamp.tasks` on init, render list with done styling (strikethrough), escape all task text.
- [ ] 5.2 Implement `add(text)`, `edit(id, newText)`, `toggleDone(id)`, `remove(id)` with validation (non-empty, ≤200 chars, trimmed), each persisting via `Storage.write` and re-rendering. Inline edit UI (e.g., edit button swapping in an input).
- [ ] 5.3 Add todo form markup (input `maxlength="200"`, Add button / Enter submit) and an inline hint for invalid input; style the list per NFR-3.

## [6] Quick Links (Requirements 6, 7)

- [ ] 6.1 Implement `QuickLinks` in `app.js`: load from `cocamp.links`, `add(name, url)` with `normalizeUrl` (prepend `https://` to bare domains; reject non-http(s)), `remove(id)`, persistence on every mutation, links opening with `target="_blank" rel="noopener noreferrer"`.
- [ ] 6.2 Add link form (name `maxlength="50"`, URL field) and link button styling; add a remove affordance per link.

## [7] App Bootstrap and Cross-Browser Polish

- [ ] 7.1 Implement `App.init()` on `DOMContentLoaded`: load state, start greeting, reset timer, render lists, bind all events. Confirm no console errors on a clean first run.
- [ ] 7.2 Finalize `style.css` for overall visual hierarchy and responsiveness (NFR-1, NFR-3): minimal, clean layout.

## [8] Manual Verification Checklist

- [ ] 8.1 Greeting: confirm all four greetings across hours, clock ticks each second, date shown (Requirement 1).
- [ ] 8.2 Timer: start/stop/resume/reset cycle, `mm:ss` display, stops at 00:00, no double-interval (Requirement 2).
- [ ] 8.3 Tasks: add, edit, toggle done, delete; reload page and confirm persistence (Requirements 3, 4).
- [ ] 8.4 Validation: empty and whitespace-only tasks rejected with inline hint; over-length capped (Requirement 5).
- [ ] 8.5 Links: add `https://` URL, add bare domain (normalized), reject `javascript:` URL, delete, reload persistence (Requirements 6, 7).
- [ ] 8.6 XSS: add a task and link named `<img src=x onerror=alert(1)>`; confirm literal text rendering (Requirement 7).
- [ ] 8.7 Corrupt storage: set `cocamp.tasks` to invalid JSON, reload, confirm empty-list start with no errors (Requirement 8).
- [ ] 8.8 Browsers: repeat persistence and interaction checks in Chrome, Firefox, and Edge (Requirement 9).
- [ ] 8.9 Structure: confirm exactly one CSS file in `css/` and one JS file in `js/`, clean readable code, fast load (Requirement 9).

## Verification List

- All requirements 1–9 verified via the manual checklist in section 8 (per NFR-1, no automated test setup is used).
- `validate_spec_format` passes on all three spec documents.
