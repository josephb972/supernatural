# Progress

Update after every step. Next unchecked item is where to continue.

## Phase 0: Foundation
- [x] 0.1 Product brief, CLAUDE.md, PROGRESS.md
- [x] 0.2 Technology decision (`docs/decisions/0001-platform.md`): Expo + TypeScript + SQLite

## Phase 1: Scaffold and design system
- [x] 1.1 Project scaffold (Expo, TypeScript, expo-router, lint, tests, CI). Pending: confirm CI green on GitHub and app runs on a device
- [x] 1.2 Design tokens and base components (gallery, contrast check). Pending: visual check of /dev/gallery on a device

## Phase 2: Data layer
- [x] 2.1 Data model (approved, docs/data-model.md)
- [x] 2.2 Repositories with tests, JSON export/import. Pending: expo-sqlite adapter (`src/db/expo.ts`) has not run on a device yet

## Phase 3: Features
- [x] 3.1 Morning check-in. Pending: visual and screen-reader check on a device
- [x] 3.2 Pain log (30-second form). Pending: 30-second usability self-test and screen-reader pass on a device
- [x] 3.3 Plan engine (pure, tested)
- [x] 3.4 Plan screen. Pending: visual and screen-reader check on a device
- [x] 3.5 Calendar sync. Pending: real device test of permissions and the Lumen calendar
- [ ] 3.6 Patterns
- [ ] 3.7 Medical passport and PDF summary

## Phase 4: Care features
- [ ] 4.1 Reminders without guilt
- [ ] 4.2 Flare mode

## Phase 5: Claude companion (optional)
- [ ] 5.1 Companion design spec (approved)
- [ ] 5.2 Implementation

## Phase 6: Quality, privacy, release
- [ ] 6.1 Accessibility audit
- [ ] 6.2 Privacy and security review
- [ ] 6.3 Real-life pilot
- [ ] 6.4 Release

## Log
- Phase 0.1: wrote CLAUDE.md and PROGRESS.md. No app code yet.
- Phase 0.2: recorded platform decision (Expo + TypeScript + SQLite, offline-first).
- Phase 1.1: Expo SDK 58 + expo-router scaffold, ESLint (with a11y rules), Prettier, Jest + RNTL, CI workflow. Local lint, typecheck, tests green; Android bundle exports. `.npmrc` sets legacy-peer-deps because eslint-plugin-react-native-a11y does not yet declare ESLint 9 support.
- Phase 1.2: tokens, Atkinson Hyperlegible, 9 base components, hidden /dev/gallery (dev builds only), contrast test + docs/contrast-report.md (all pairs pass, lowest text ratio 4.65:1). 56 tests green; Android bundle exports.
- Phase 2.1: wrote docs/data-model.md (ER diagram, SQL schema, field rationale, 8 decisions to approve). Stopped before 2.2 on purpose: the prompt requires approval before code.
- Phase 2.1: data model approved (all 8 decisions).
- Phase 2.2: migrations (user_version, transactional), 10 typed repositories, daily aggregates, JSON export/import (all-or-nothing, settings excluded), erase-all. 164 tests; src/db coverage 100% statements / 98.6% branches (CI enforces 90%). Tests run on real SQLite via node:sqlite. Plan items have no delete method (moved, never deleted).
- Phase 3.1: check-in screen on the Today tab (3 ScalePills rows, mode summary card, Build/Update my day, flare link saves energy=1, edits today's answer and keeps sleep/notes). Added `RepositoriesProvider` (injectable repos + clock; root layout opens the DB via `openLumen`, shows a kind message if it fails) and `src/features/plan/modes.ts` (mode names, budgets, copy; reused by the engine). Decisions: pills start pre-selected as in the concept (energy 2, body 2, mind 3) and nothing is saved until she taps a button; mode preview uses energy only (the engine in 3.3 adds pain and sleep). 181 tests. Not verified on a device: layout at large font scale, TalkBack/VoiceOver order, `openLumen` on a real phone.
- Phase 3.2: pain log as a form sheet (`/log`, `formSheet` at 92%): when (Now plus quick earlier choices), front/back SVG body map with intensity on markers, collapsible region list as the non-visual alternative (map is hidden from screen readers), feel chips, PainStrength, duration chips + still-happening switch, trigger chips, optional mind row, note. Saves with only region + strength (strength starts unset so we never record a value she did not give; Save explains kindly what is missing). "Same as last time" prefills everything except time and note. Crisis safety: `src/lib/crisis.ts` (detection errs towards showing help; "killing me" about pain is deliberately not flagged) + `CrisisNotice` (local emergency number, emergency contact, crisis line); it shows live while typing, saving is never blocked, and after saving the sheet stays open on a calm screen with the help. 251 tests, Android bundle exports. Decisions to review: help-line table (GB, IE, US, CA, AU, NZ, 112 fallback) needs your check; voice = the keyboard's microphone key (a Speak button focuses the note) because in-app recognition needs a native module and on some platforms sends audio to the cloud; per-region intensity is not in the form yet (markers show the entry strength; schema supports per-region). Not verified on a device: formSheet look, tap accuracy of the body map, TalkBack/VoiceOver, dictation, tel: links.
- Phase 3.3: `src/features/plan/engine.ts`, a pure deterministic `planDay(input)` (clock and midnight injected, input never mutated). Rules: mode from energy; severe pain (7+) yesterday lowers one mode at most (not with a chosen mode); essentials (medication, meals, items marked essential) always kept; budgets Rest 4 / Gentle 8 / Steady 12 / Good 14 / Full 16, Full keeps 3 in reserve; over budget: tasks are shortened (half cost and time), anything still not fitting is moved to the next day with its time of day (events are moved, never shortened; optional items go first, then tasks, then events); one bonus backlog task on Good/Full if it fits and has a slot; rest block after 90 minutes of demand; two high-cost (3+) items never back to back (shorten the first, else move the second, else a note when both are fixed); untimed items get a slot (09:00-20:00); a `why` string written as observations ("We noticed..."). Re-plans restore items it moved or shortened before, so switching mode always plans from the originals; `from` re-plans only the rest of today (for 3.4). 70 engine tests incl. a 600-case seeded property test (no item lost, budget holds, essentials kept, reserve kept, deterministic, no mutation). The property test found and fixed a bug (a task shortened then moved kept its halved cost). Decisions to review: if essentials alone exceed the budget they are all kept and the engine says so (so "never exceeds the budget" holds except in that case, by design); body and mind answers do not change the mode yet (only energy and pain, as the prompt says); sleep is only mentioned in the why text, not used to lower the mode; moved items go to `moveTo` (default next day), not a smart "next suitable day" yet.
- Phase 3.4: Plan tab: header, five-way mode switch (Rest/Gentle/Steady/Good/Full) that re-runs the engine, budget bar (always with text), kind "why this plan" card, item list with Essential/Kept/Shortened/Moved/Optional/Bonus tags and point costs, a "Moved, not lost" section showing where each item went (day and time) with Undo, and "Feeling worse? Lighten the rest of today" (one mode lighter, only hours still ahead; says kindly when already lightest). `service.buildPlan` loads data, runs the engine and stores the result: moved/shortened items via `planItems.place`, restored via `undo` (nothing is deleted), day plan saved; re-running is idempotent. Her choices (picked mode, lighten-from time, undone items) live in device-local settings per day (not in the JSON export). Undo pins the item (new engine input `pinned`: kept like an essential, never shortened or moved, counts toward the budget and is reported when it takes the day over budget). "Build my day" on the check-in clears her earlier manual choices. 347 tests; Android bundle exports. Decisions to review: five modes in the switch (the brief lists four; Good is in the concept and needed so energy 4 has a selection); bonus tasks and rest blocks are shown but not stored; there is still no way in the app to add items to a day (calendar sync arrives in 3.5), so on a real phone the plan shows only rest blocks until then. Not verified on a device: layout and large font scale, mode switch tap targets, screen-reader order, the whole flow on real SQLite.
- Phase 3.5: calendar sync behind a small `CalendarPort` (titles and times only; notes, places and guests are never read). `expo-calendar` adapter (`src/lib/calendar/expo.ts`, SDK 58 object API), in-memory fake for tests. Flow: a permission explainer sheet (`/calendar`) says what is read, kept and changed BEFORE the system prompt; "Not now" never shows the prompt. If allowed, today's timed events are imported as plan items (all-day skipped, de-duplicated by event id, cost 1 point per 30 minutes, max 4). When the plan moves an event, a copy goes into a separate "Lumen" calendar at the new time; the copy is updated or removed when the plan changes or she undoes; her own events are never edited or deleted. Denied, revoked or failing calendar never breaks the plan (gentle note only). Added manual items ("Add something to today": name, effort, must-happen switch) so the app is fully usable without a calendar. Tests: mocked calendar (service-level, adapter-level with jest.mock, screens). 387 tests; Android bundle exports; `expo-calendar` config plugin added to app.json (needs a dev build, not Expo Go). Decisions to review: original calendar events are not moved in her real calendar at all (only a Lumen copy); changes she makes to an event's time in her calendar after import are not picked up yet; only today is synced; the event-cost rule (1 point per 30 min).
