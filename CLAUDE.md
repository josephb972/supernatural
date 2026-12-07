# CLAUDE.md: Lumen

Read this and `PROGRESS.md` at the start of every session, then continue with the next unchecked item. The build sequence lives in `PROMPTS.md`; the design concept lives in `design/concept/` (live: https://claude.ai/artifact/PP114tnLgnTQ51N36viLHg).

## Product brief

Lumen is a mobile app for a person with several physical and mental health conditions (chronic pain, fatigue, anxiety). It is for personal use first.

Core jobs:

1. **Track pain daily**: location, type, strength 0-10, duration, triggers, notes (voice input allowed).
2. **Track mood and mental state.**
3. **Daily check-in** (energy, body, mind, each 1-5) that re-plans her calendar into Rest / Gentle / Steady / Full days (the concept also shows a "Good" mode between Steady and Full). Items are **moved, never deleted**.
4. **Medical passport**: conditions, medication, allergies, care team, emergency contact, plus a one-page summary she can show any specialist.
5. **Patterns**: pain vs energy vs sleep vs mood over time.

## Design principles

- **Kind**: no streak guilt, no shame wording ("you missed", "you failed", "overdue"). Everything is optional and skippable.
- **Accessible**: large touch targets (minimum 48px), hyperlegible font (Atkinson Hyperlegible), high contrast (text pairs at least 4.5:1), colour is never the only signal (use shape, pattern, text), respects system font scaling and reduce-motion, every interactive element has an accessibility label and role.
- **Calm**: warm neutral palette, little motion, one primary action per screen.
- **One-handed, bad-day friendly**: primary actions in thumb reach, fewer taps, forgiving input, nothing required that is not essential.
- **Fast**: a pain log takes under 30 seconds; saving must work with only region + strength.

Design tokens (from the concept): background `#F7F2EA`, ink `#1E2A32`, muted `#55616B`, teal `#1F5F63`, amber `#F2B84B`, mind purple `#5B4B8A`, severe `#C2410C`, border `#E3DACB`.

## Safety rules

- Lumen is **NOT a medical device**. It supports; it does not diagnose, treat, or replace her doctors. Say so in store copy and in-app about text.
- **Never diagnose.** Pattern insights are observations ("we noticed"), never causal or medical claims ("this causes").
- **Never give or change medication advice.** Medication features record and remind only.
- **Crisis handling**: if any text (note, voice, companion chat) mentions self-harm or suicide, show crisis resources and the emergency contact calmly and prominently, in a non-judgemental tone. Never block saving the entry.
- Flare mode and "When to seek urgent help" show the local emergency number.

## Privacy rules

- Health data **stays on the device by default**. Anything leaving the device is explicit opt-in, previewed, and minimal.
- **No analytics or telemetry on health data.** Crash reporting must contain no health data.
- **No health data in logs**, test fixtures from real data, or error messages. Use synthetic seed data only.
- Data is never trapped: full export to and import from a single JSON file.
- Secrets (API keys) never ship in the app; any cloud call goes through a thin backend proxy.
- Store only what a feature needs (calendar: ids and titles needed for the plan, nothing more).

## Coding conventions

- Stack (decided in docs/decisions/0001-platform.md): Expo + React Native + TypeScript (strict), expo-router, expo-sqlite (offline-first), Jest + React Native Testing Library.
- Layout: `app/`, `src/features/{checkin,plan,pain,insights,passport}`, `src/db`, `src/ui`, `src/lib`.
- Domain logic (plan engine, insights rules) is **pure, deterministic TypeScript** with table-driven tests; UI stays thin.
- Typed repository layer over SQLite; migrations for every schema change.
- No colour-only meaning, no hard-coded colours outside design tokens, no magic numbers for touch targets.
- User-facing strings are plain, short, kind; keep them centralised for review.
- Tests: React Native Testing Library 14 is async (`await render(...)`, `await fireEvent...`). Group containers (radiogroup) are not `accessible`, so children stay reachable by screen readers.
- Control outlines use `colors.controlBorder` (3:1), never `colors.border` (decorative only).
- Lint, typecheck and tests must pass before every commit.

## How we work

1. **Plan first**: for anything non-trivial, show the plan (approaches, trade-offs, files touched) before writing code.
2. **Small commits**: commit after every working step with a clear message.
3. **Tests with every feature**, including an accessibility test for screens.
4. **Update `PROGRESS.md`** after each step.
5. **Wait for the user's go** before moving to the next prompt in `PROMPTS.md`. Do not start the next phase until the current "Done when" check passes.
6. Ask only questions that block progress; otherwise proceed with sensible defaults and state them.
7. When the user corrects something, add the missing constraint here so it never recurs.
8. **No AI features for now (owner decision).** Do not build or propose the Claude companion (Phase 5), any call to an AI service, or any feature that sends health text off the device. Revisit only if the owner asks.
