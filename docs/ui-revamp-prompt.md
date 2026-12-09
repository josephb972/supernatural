# Lumen UI/UX revamp: design review and Claude Code prompt

Two parts: **A. Design review** (what to change and why, read by you) and **B. The prompt** (paste into Claude Code). Prompt B is Prompt 7.1 in the playbook; it follows `CLAUDE.md` (plan first, small commits, wait for go, tests with every step).

---

## A. Design review

### What works (keep)
- Warm neutral palette, Atkinson Hyperlegible, kind copy, "moved, never deleted".
- Half-sun sliders: the most distinctive element in the app. Make them the brand signature.
- Strict a11y rules, token discipline, 48dp targets, static audits in CI.

### What holds it back (found in the code)
1. **No home screen.** The Today tab is the check-in form. Every visit re-asks the question, even when she already answered. A good day-one app opens on *state*: how is today shaping up, what is next, what can I do in one tap.
2. **Flat hierarchy.** Every container is the same white card with a 1px border (`Card.tsx`). Nothing is bigger, calmer or more important than anything else. Modern Android (Material 3) uses tonal surface layers, big shape contrast and one hero per screen.
3. **iOS-flavoured navigation.** A raised "+" inside a 78dp bar with a background-coloured ring (`TabBar.tsx`) is not the Android pattern. Android 2025 expects a Material 3 navigation bar (pill indicator behind the icon, label below) plus a separate FAB.
4. **Plain headers.** Titles are body-scroll text. No large collapsing top app bar, so no sense of place and no scroll affordance.
5. **Thin icon set.** 9 hand-drawn icons. Plan items, effort kinds, passport sections, settings and pain types have no icons, so everything reads as text lists.
6. **One type size for emphasis.** `display` is only 30. No real hero numeral or headline. Hierarchy comes from bold only.
7. **Blank loading and weak empty states.** Screens return an empty `<View/>` while loading; empty lists are plain text.
8. **Light only, no low-glare option.** Pain and fatigue conditions often come with light sensitivity and night-time use. A dark theme is an accessibility feature here, not decoration.
9. **Plan reads like a list, not a day.** Step numbers and tags are correct, but there is no timeline rail, effort icon, or "now" anchor.
10. **Patterns lead with charts, not meaning.** First thing she should read is one calm sentence, then the chart as evidence.
11. **Android platform gaps.** `predictiveBackGestureEnabled: false`, no edge-to-edge handling, no haptics, no themed (monochrome) icon check on device.

### Inspiration (what to borrow, not copy)
| App / system | Borrow |
| --- | --- |
| Material 3 and M3 Expressive (Google) | Tonal surface containers, large top app bar, nav bar with pill indicator, big shape contrast (28dp hero cards), FAB, bottom sheets with drag handle |
| Google Calendar / Tasks | Calm day timeline with a "now" line; quiet colour; time on the left rail |
| Pixel Weather / Google Clock | One huge, friendly hero number or phrase per screen; very little chrome |
| How We Feel, Daylio | Check-in as a few big taps; colour plus shape per state; fast logging |
| Bearable | Symptom + factor logging with simple, scannable summaries |
| Headspace, Finch | Warm, non-judgemental tone; soft shapes; no streak pressure (we take the tone, never the streaks) |
| Apple Health Summary, Fitbit | Summary cards that lead with a sentence, then the chart |

Dynamic colour (Material You wallpaper colours) is deliberately **not** adopted: the teal/amber/purple identity and verified contrast pairs are part of the accessibility guarantee.

### Design direction: "Soft daylight"
- **Surfaces**: background `#F7F2EA`; three tonal layers (surfaceLow, surface, surfaceHigh) replace borders for separation. Borders stay only on interactive controls (`controlBorder`).
- **Shape**: 12 chips, 20 cards, 28 hero cards and sheets, pill buttons and nav indicator.
- **Type scale** (all `sp`, scales with system font): display 40, headline 28, title 22, body 16, label 14, caption 13. Atkinson 400 and 700 only.
- **One hero per screen**, one primary action per screen, secondary actions as tonal buttons or text.
- **Motion**: 150 to 250 ms fades and gentle height changes only; all of it off under reduce-motion. No looping animation.
- **Dark theme** "Evening": warm charcoal (not pure black), same hue family, every text pair re-verified at 4.5:1.

---

## B. The prompt (paste this into Claude Code)

````text
# Prompt 7.1: UI/UX revamp ("Soft daylight")

Role: act as a senior Android product designer and React Native engineer. Redesign Lumen's UI to feel like a modern, polished Material 3 Android app (think Google Calendar, Pixel Weather, Google Clock) while keeping Lumen's calm, kind, accessible identity. This is a visual and interaction refresh. Do NOT change domain logic, the data model, the plan engine, insight rules, or any privacy behaviour.

Read first: CLAUDE.md, PROGRESS.md, docs/ui-revamp-prompt.md (section A, the design review), design/concept/, src/ui/*, app/(tabs)/*, and each feature screen. Obey every rule in CLAUDE.md (kind wording, 48dp targets, 4.5:1 text contrast, 3:1 control outlines via colors.controlBorder, colour never the only signal, reduce-motion, font scaling to 200%, no hard-coded colours outside tokens, strings centralised, no AI features, no network calls, no analytics).

## Step 0: Plan first (stop and wait for my go)
Before writing code, show me:
1. A before/after audit of each screen (Today, Plan, Patterns, Passport, Pain log, Flare mode, Settings, Reminders, Calendar explainer, Summary, Clinician view) listing the specific changes.
2. The proposed token additions (see "Design system") and component list, with files touched.
3. Icon approach: compare (a) @expo/vector-icons Material icons (offline, bundled font) and (b) extending our react-native-svg `Icon`. Recommend one. It must work offline and add no network access.
4. Motion approach and how the "no animation APIs" static audit in src/ui/static-audit.test.ts will be updated deliberately (one allowed `motion.ts` helper that respects reduce-motion; nothing else may animate).
5. A phased delivery order (below) with a "Done when" check per phase.
Then WAIT for my go. After each phase: lint, typecheck and tests must pass, update PROGRESS.md, commit, and wait for my go before the next phase.

## Design system (Phase A)
Extend src/ui/tokens.ts (only place hex colours may live):
- Tonal surfaces: `surfaceLow` (just off the background), `surface`, `surfaceHigh` (tinted); `tealContainer`, `mindContainer`, `amberContainer`, `severeContainer` with matching `on*` colours. Pick values, then add every new text/background pair to the contrast test (text 4.5:1, UI 3:1) and docs/contrast-report.md.
- Shape: radius xs 12, sm 16, md 20, lg 28 (hero cards, sheets), pill.
- Type scale: display 40, headline 28, title 22, body 16, label 14, caption 13 as `sp` so system font size applies; extend `Text` with `variant` props (display, headline, title, body, label, caption). Never cap font scaling.
- Elevation: at most two levels (a soft shadow for FAB and sheets, none elsewhere). Prefer tonal layers to shadows.
- Spacing: keep the 4-point grid; screen padding 20, section gap 24, card padding 16 to 20.
- Dark theme "Evening": warm charcoal background (not #000), same hue family, `userInterfaceStyle: 'automatic'`, a manual override in Settings (System / Light / Evening). A theme provider and `useTheme()`; components read colours from the theme, never from hard-coded values. Every text pair re-verified in dark.

Components (each with a11y role and label, 48dp minimum, tests, and a section in the /dev/gallery):
- `TopAppBar`: large, collapses on scroll to a small bar (or a static large title if collapse hurts a11y at 200% font; justify). Optional back and one action.
- `NavigationBar`: Material 3 style, 4 destinations, 64x32 pill indicator behind the active icon, label always visible, 80dp tall plus safe-area inset. Remove the raised "+" from the bar.
- `Fab` (extended): "Log pain", bottom-right in thumb reach, above the nav bar on Today, Plan and Patterns; hides on Passport; respects safe area. One-handed friendly.
- `Card` variants: `tonal` (default, no border), `outlined`, `hero` (28dp radius, container colour), `accent`.
- `ListItem` (leading icon, title, supporting text, trailing), `SectionHeader`, `Badge`/`Tag` (shape + text, never colour only), `BottomSheet` (drag handle, scrim, 28dp top radius), `Snackbar` (kind wording, undo action), `EmptyState` (small SVG illustration drawn in tokens, one sentence, one action), `Skeleton` (static shapes, no shimmer under reduce-motion), `StatTile`, `ProgressRing` (always with text).
- Buttons: filled (primary, amber container with ink text), tonal, outlined, text. Keep PRIMARY_TOUCH 56. One filled button per screen.
- Icons: one coherent rounded set (24dp, 2dp stroke look) covering nav, effort kinds (physical, attention, emotional, rest), pain types, passport sections (conditions, medication, allergies, care team, emergency), settings, reminders, share, edit, add, close, check, chevrons.
- Haptics: light tick on selecting a scale value and on save, via expo-haptics, off when the system or app reduces motion or haptics are disabled.

## Screens (Phases B to F)
**B. Today (new home).** Replace the form-first screen with a home that shows state:
- Greeting by time of day (kind, short) and the date in the large top app bar.
- Hero card (28dp, tonal): if no check-in yet, "How are you today?" with a one-tap "Check in" (the sun sliders open as a full-screen, one-question-per-step flow: Energy, Body, Mind, each with the half-sun, a number and a word, big Next/Back, "Skip" always visible, progress shown as "1 of 3" text plus dots). If checked in, show today's mode as a large word with the day's points (ProgressRing with text), and a "Change how I feel" text button.
- "Next up" card: the next plan step with its effort icon and time of day, plus Done and Move actions (moved, never deleted).
- "Quick log" row of chips: Pain, Mood note, Medication taken, Rest. One tap opens the right sheet.
- A flare toggle as a calm tonal chip near the top (not hidden); flare mode keeps its three 96dp buttons and text-only breathing.
- Never show streaks, counts of days missed or anything that implies a gap.

**C. Plan.** A real day timeline: left rail with step numbers on a vertical line and a "now" marker (shape + text "Now"); each item a ListItem with effort icon, title, points, and a status Badge. Mode switch as an M3 segmented control (5 options, labels always visible, no truncation at 200% font; fall back to a vertical list when wide text won't fit). Budget as a ProgressRing or bar with text. "Moved, not lost" as a collapsible section with Undo in a Snackbar. Add item through the FAB-style "Add" action or BottomSheet.

**D. Pain log.** Keep the 30-second flow and region+strength-only save. Make it a BottomSheet with a sticky bottom action bar (Save always reachable by thumb, enabled with region + strength). Step 1 (always visible): body map + strength with the three quick choices and the 0 to 10 scale. "Add details" expands the rest (feel, duration, triggers, mind, note, voice) in an accordion, collapsed by default. Strength colours use the tonal ramp plus number and label. Crisis notice remains calm and prominent; saving is never blocked.

**E. Patterns.** Lead each card with one observational sentence ("We noticed...", never causal), then the chart as evidence, then "Show the numbers". Range chips (7 days, 30 days, 3 months). Chart restyle: rounded caps, tonal gridlines, direct labels, dashed vs solid plus marker shapes (already there). Empty state: "Patterns appear after a few days of check-ins. No rush."

**F. Passport, Settings, Reminders, Summary, Clinician.** Passport top: an ID-style hero card (name, emergency contact with a call button, allergies as badges). Sections as ListItems with icons and counts; "Show clinician" and "Share one-page summary" as the two clear actions. Settings grouped with SectionHeaders and icons (Appearance, Reminders, Privacy and data, About). Keep the not-a-medical-device text. Clinician view stays full-screen, high contrast, 30pt+.

## Android platform polish (Phase G)
- Edge-to-edge with correct insets; transparent status/navigation bars with correct icon contrast per theme (expo-status-bar, expo-system-ui).
- Enable predictive back (`predictiveBackGestureEnabled: true`) if expo-router supports it; verify sheets and stacks.
- Monochrome adaptive icon check; splash matches the background in both themes.
- Subtle, short screen transitions (fade through), none under reduce-motion.
- Keep FLAG_SECURE behaviour on passport screens.

## Quality bar and tests
- Every new or changed screen: a Jest + RNTL test (async RNTL 14 API), plus it must pass the existing accessibility audit (names, roles, 48dp, headings) in both themes.
- Add the new text/background pairs to the contrast test; none may fall below 4.5:1 (UI parts 3:1).
- Static audits must stay green: no hard-coded colours, no 40 to 47dp targets, no guilt wording, no console, no capped font scaling, TextInputs labelled. Update the animation audit only as agreed in Step 0.
- Layout checked at 100%, 130% and 200% system font on a small phone (360x640) and a large one; nothing clipped; primary action reachable by thumb.
- Screenshots: use the pre-installed Chromium/Playwright or Expo web preview to capture before/after for each screen in light and Evening themes, and attach them to docs/ui-revamp/ for my review. Say clearly what was NOT verified on a real Android device (TalkBack order, haptics, edge-to-edge, predictive back) and add them to docs/device-test-script.md.
- Synthetic seed data only; no health data in screenshots, logs or fixtures.

## Out of scope (do not do)
Dynamic (wallpaper) colour; streaks, badges or gamification; any AI feature; any network call or analytics; changes to the plan engine, insights rules, schema or export format; new permissions.

## Done when
1. All phases A to G are delivered and approved one by one.
2. Lint, typecheck, tests and CI are green; contrast report updated; accessibility audit passes in light and Evening.
3. Before/after screenshots exist for every screen.
4. PROGRESS.md and CHANGELOG.md updated; docs/device-test-script.md lists the new on-device checks.
Stop and wait for my go after Step 0 and after each phase.
````

---

## C. Suggested order and effort
| Phase | What | Why this order |
| --- | --- | --- |
| A | Tokens, theme provider, type scale, components, icons, gallery | Everything else builds on it |
| B | Today home and step-by-step check-in | Biggest daily impact |
| C | Plan timeline | Her core job |
| D | Pain log sheet with sticky Save | Speed on bad days |
| E | Patterns | Meaning before charts |
| F | Passport, Settings, Reminders | Mostly reuse of components |
| G | Android polish, dark theme QA | Needs a real phone |
