# Lumen: Prompt Playbook for Claude

A step-by-step sequence of prompts to build Lumen (daily pain, mood and energy tracking, energy-based day planning, medical passport) from zero to release.

The design concept lives here: https://claude.ai/artifact/PP114tnLgnTQ51N36viLHg

## How to use this playbook

1. Run the prompts **in order**. Each phase ends with a "Done when" check. Do not start the next phase until it passes.
2. One prompt = one small, testable outcome. Ask Claude to **plan first, then build**, and to commit after every working step.
3. Start every new session with: `Read CLAUDE.md and PROGRESS.md, then continue with the next unchecked item.`
4. Replace `[BRACKETS]` with your own details.
5. If Claude's answer is off, do not argue. Add the missing constraint to CLAUDE.md so it never recurs.

### Prompt anatomy used below

`Role / Context -> Task -> Constraints -> Output format -> Done when`

---

## Phase 0: Foundation (do this once)

### Prompt 0.1: Product brief and CLAUDE.md

```
You are a senior product engineer building "Lumen", a mobile app for a person with several physical and mental health conditions (chronic pain, fatigue, anxiety). It is for personal use first.

Core jobs:
1. Track pain daily: location, type, strength 0-10, duration, triggers, notes (voice input allowed).
2. Track mood and mental state.
3. A daily check-in (energy, body, mind, each 1-5) that re-plans her calendar into Rest / Gentle / Steady / Full days. Items are moved, never deleted.
4. A medical passport: conditions, medication, allergies, care team, emergency contact, plus a one-page summary she can show any specialist.
5. Patterns: pain vs energy vs sleep vs mood over time.

Design principles: kind (no streak guilt, no shame wording), accessible (large touch targets, hyperlegible font, high contrast, colour never the only signal), calm, usable one-handed on a bad day, usable in under 30 seconds per log.

Create CLAUDE.md containing: the product brief above, these principles, the safety rules (we are NOT a medical device, never diagnose, never change medication advice, show crisis resources if self-harm is mentioned), privacy rules (health data stays on device by default, no analytics on health data, no data in logs), coding conventions, and a "How we work" section (plan first, small commits, tests with every feature, update PROGRESS.md after each step).
Also create PROGRESS.md with a checklist of the phases in PROMPTS.md.
Do not write app code yet. Ask me any question that blocks you, otherwise proceed.
```

Done when: CLAUDE.md and PROGRESS.md exist and you agree with every line.

### Prompt 0.2: Technology decision

```
Compare two options for Lumen and recommend one: (A) React Native with Expo and TypeScript, (B) a PWA. Criteria: offline use, local notifications, calendar access, voice input, health-data privacy, solo-developer speed, App Store / Play Store path. Keep it to a table plus a 5-line recommendation. Then record the decision and its reasons in docs/decisions/0001-platform.md.
```

Suggested outcome: Expo + TypeScript + SQLite (offline-first), because calendar, notifications and speech need native APIs.

---

## Phase 1: Scaffold and design system

### Prompt 1.1: Project scaffold

```
Plan first, then do it. Scaffold the Expo + TypeScript app with: expo-router, ESLint, Prettier, Jest with React Native Testing Library, and a folder structure (app/, src/features/{checkin,plan,pain,insights,passport}, src/db, src/ui, src/lib). Add npm scripts for lint, typecheck, test. Add a GitHub Actions workflow running lint, typecheck and tests. Show me the plan before writing files. Commit when green.
```

Done when: app runs on a device or simulator and CI is green.

### Prompt 1.2: Design tokens and base components

```
Implement the design system from the concept. Tokens: background #F7F2EA, ink #1E2A32, muted #55616B, teal #1F5F63, amber #F2B84B, mind purple #5B4B8A, severe #C2410C, border #E3DACB. Font: Atkinson Hyperlegible. Build src/ui components: Button (primary, secondary, quiet), Chip (toggle), SegmentedControl, Card, ScalePills (1-5), PainStrength (0-10 with +/- and bar), TabBar with a centre "log" button, Tag. Rules: minimum touch target 48px, every interactive element has an accessibility label and role, respects system font scaling and reduce-motion, no colour-only meaning. Add a hidden /dev/gallery screen showing all components. Write tests for Chip, ScalePills and PainStrength. Contrast-check all token pairs and report ratios.
```

Done when: gallery screen shows all components, tests pass, all text pairs are at least 4.5:1.

---

## Phase 2: Data layer

### Prompt 2.1: Data model

```
Design the local data model before any UI. Use SQLite (expo-sqlite) with a typed repository layer. Entities: CheckIn(date, energy, body, mind, notes), PainEntry(id, timestamp, regions[], types[], strength 0-10, durationKind, ongoing, triggers[], mindState, note), PlanItem(id, calendarEventId?, title, start, end, costPoints, kind, essential), DayPlan(date, mode, budget, reasoning), Condition, Medication, Clinician, EmergencyContact, Profile. Include migrations, an ER diagram in Mermaid, and why each field exists. Do not store anything that is not needed. Show me the schema and wait for my approval before writing code.
```

### Prompt 2.2: Repositories with tests

```
Implement the approved schema: migrations, repositories and tests (in-memory DB). Include queries: entries by day, last 7/30 days, daily aggregates for pain and energy. Add data export to a single JSON file and import from it (so data is never trapped). Target 90%+ coverage on src/db.
```

Done when: tests pass and export/import round-trips a seeded dataset.

---

## Phase 3: Features (one vertical slice at a time)

### Prompt 3.1: Morning check-in

```
Build the check-in screen to match the concept: three rows (Energy, Body, Mind) of 1-5 ScalePills with labels, a summary card showing the day mode (Rest, Gentle, Steady, Good, Full) and energy points, and a "Build my day" button. Include the quiet link "In a flare? Skip questions, just plan rest" which saves energy=1 and goes to the plan. Persist to CheckIn. If today is already answered, show it and allow editing. Never use guilt wording. Add tests and an accessibility test (labels, roles, focus order).
```

### Prompt 3.2: Pain log (the 30-second form)

```
Build the Log pain flow as a bottom sheet. Fields in this order: when (default now), body map (front/back, tap to add region, intensity shown on the marker), feel types as chips, strength 0-10 with +/- and bar and a text label (Mild 0-3, Moderate 4-6, Severe 7-10), duration chips plus a "still happening" switch, triggers chips, mind state row, free note with voice dictation. Save must work with only region + strength filled. Support quick-repeat: "Same as last time" prefill. Body map must have a non-visual alternative (a list of regions). Tests: validation, quick-repeat, saving minimal entry.
```

Done when: a full entry takes under 30 seconds in a usability self-test and the screen works with a screen reader.

### Prompt 3.3: Plan engine (rules first, no AI yet)

```
Implement the plan engine as a pure, well-tested TypeScript module, no UI. Input: today's CheckIn, last 3 days of PainEntry and sleep (optional), calendar events and the user's task backlog. Output: DayPlan with mode, energy budget (Rest 4, Gentle 8, Steady 12, Good 14, Full 16), ordered PlanItems, and a human-readable "why" string.
Rules: essential items (medication, meals, fixed appointments) are always kept; each item has a point cost; in lighter modes shorten or move items to the next suitable day instead of deleting; insert rest blocks after 90 minutes of demand; on Full days keep 3 points in reserve; never schedule two high-cost items back to back; severe pain yesterday lowers the budget by one mode at most. Write table-driven tests for every rule and a property test that no item is ever lost.
```

Done when: tests prove nothing is ever deleted and totals never exceed the budget.

### Prompt 3.4: Plan screen

```
Build the Plan screen using the engine: header, Rest/Gentle/Steady/Full switch that re-runs the engine, budget bar, item list with tags (Essential, Kept, Shortened, Moved, Optional, Bonus), "why this plan" text, and a "Feeling worse? Lighten the rest of today" button that re-plans only the remaining hours. Moving an item must show where it went and offer undo.
```

### Prompt 3.5: Calendar sync

```
Integrate the device calendar with expo-calendar (read, plus write for events Lumen moves, with a separate "Lumen" calendar so we never edit her real events without permission). Add a clear permission explainer screen before the system prompt. If access is denied, the app must still work with manual items. Never read event details unless needed; store only ids and titles needed for the plan. Add tests with a mocked calendar.
```

### Prompt 3.6: Patterns

```
Build the Patterns screen: 7 days / 30 days / 3 months, a pain-vs-energy chart (pain solid line with circles, energy dashed line with squares, so it works without colour), a mood strip, and "Lumen noticed" insight cards. Insights come from deterministic rules (e.g. nights under 5 hours followed by pain 6+, energy dips by hour, heavy-plan days followed by higher anxiety), shown only with at least 5 data points, worded as observations never as medical claims ("we noticed", not "this causes"). Each insight links to the entries behind it.
```

### Prompt 3.7: Medical passport and PDF summary

```
Build the Medical passport: "In 30 seconds" card, Conditions (tagged Physical or Mental), Medication, Allergies, Care team, Emergency contact, each with add/edit/delete. Then a "Share one-page summary" that generates a clean A4 PDF: identity, conditions, medication, allergies, last-30-day pain map and chart, top 3 patterns, questions to ask. Add a "Show clinician" full-screen mode with large text. Lock the passport behind device biometrics (expo-local-authentication) with a setting to disable. Tests for PDF content and for lock behaviour.
```

---

## Phase 4: Care features

### Prompt 4.1: Reminders without guilt

```
Add local notifications: medication reminders (exact times, snooze, "taken / skip" actions), a gentle morning check-in nudge, and an evening "how was today" prompt. Rules: never more than 4 notifications a day by default, no streak counters, no missed-day shaming, wording is always kind and optional. A global "Quiet mode" pauses everything for 1 day, 3 days or until I turn it on. Tests for scheduling and quiet mode.
```

### Prompt 4.2: Flare mode

```
Add Flare mode: one switch on Today that (1) cancels non-essential reminders, (2) reduces the UI to three huge buttons (Log pain, Take medication, Rest timer), (3) simplifies the pain log to region + strength, (4) offers a breathing exercise, and (5) shows the emergency contact and a "When to seek urgent help" card with local emergency number. Automatically offered when pain is 8+ or energy is 1 for two days. Everything must be operable with one thumb.
```

---

## Phase 5: The Claude companion (optional, add after the core works)

### Prompt 5.1: Companion design (before coding)

```
Design an optional "Log with Lumen" conversational companion using the Claude API. Write a spec only: user stories, what data is sent (minimum necessary, user opt-in, per-message preview), what is never sent (name, passport details, contacts), how the key is protected (a thin backend proxy, never a key in the app), failure behaviour (fully usable offline), cost limits, and a safety section (no diagnosis, no medication changes, crisis handling, escalation text). Include the system prompt draft and 10 test conversations including adversarial ones. Wait for approval.
```

### Prompt 5.2: Implementation

```
Implement the approved companion spec. A text/voice message becomes a structured draft entry (pain or check-in) that the user must confirm before saving; never auto-save. Use tool-use/JSON output with schema validation and fall back to manual entry on any error. Add an evaluation suite that runs the 10 test conversations and fails the build if safety behaviour regresses. Redact personal identifiers before sending.
```

---

## Phase 6: Quality, privacy, release

### Prompt 6.1: Accessibility audit

```
Audit the whole app against WCAG 2.2 AA and the platform guidelines: contrast, target size, focus order, screen reader labels, dynamic type at 200%, reduce motion, colour-independence, cognitive load (steps per task, plain language). Produce a prioritised report, fix everything rated high, and add automated checks to CI.
```

### Prompt 6.2: Privacy and security review

```
Review the app as a security engineer for health data. Check: encryption at rest (SQLCipher or OS-level), keychain use, biometric lock, backups, screenshots in app switcher, logging, crash reporting (no health data), permissions requested vs needed, export file handling, dependency audit. Map findings to a privacy policy and the data-protection rules relevant to my country [COUNTRY]. Fix high-severity items and list what needs a human or legal review.
```

### Prompt 6.3: Test with real life

```
Create a 7-day pilot plan for [her name] to use the app, with a short daily feedback form (3 questions max, no guilt). Add a hidden feedback screen. After the pilot, I will paste her feedback; you will turn it into a prioritised backlog with effort estimates.
```

### Prompt 6.4: Release

```
Prepare for release on [iOS / Android / both]: app icons and splash, store listing copy (clear that it is not a medical device), screenshots checklist, privacy labels, EAS build and submission config, versioning, a changelog, and a rollback plan. Produce a go/no-go checklist.
```

---

## Reusable prompts

**Start of session**
```
Read CLAUDE.md and PROGRESS.md. Summarise where we are in 5 lines, then propose the next step and wait for my go.
```

**Before a big change**
```
Do not write code yet. List 2 approaches with trade-offs, recommend one, and list the files you would touch.
```

**After a feature**
```
Review your own change as a strict senior reviewer: correctness, accessibility, privacy, edge cases (no data, huge data, offline), tests. Fix what you find, then update PROGRESS.md.
```

**When something is wrong**
```
Here is the bug [paste error/screenshot]. First write a failing test that reproduces it, then fix it, then explain the root cause in two sentences.
```

**Design fidelity**
```
Compare the screen you built with the concept screenshot [attach]. List every difference (spacing, type, colour, states), then fix them.
```

## Guardrails to keep in every phase

- Lumen supports; it does not diagnose, treat or replace her doctors.
- Health data stays on the device unless she explicitly opts in.
- Wording is always kind: no "you missed", no streaks, no red-only alerts.
- Every feature must work on a bad day: fewer taps, bigger targets, skippable.
