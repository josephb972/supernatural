# Device test script (accessibility, one thumb, bad day)

Do this on a real phone with a development build, once per release candidate. Tick each line. Nothing here can be checked in the cloud.

## Setup
- [ ] Install the build. Turn on **TalkBack** (Android) or **VoiceOver** (iOS). Later repeat with the font size at maximum and display size at largest.
- [ ] Use only one hand, thumb only, holding the phone as you would in bed.

## For every screen (Today, Plan, Pain log, Patterns, Passport, Summary, Clinician mode, Reminders, Calendar explainer, Flare mode)
- [ ] Swipe through every element: each is announced with a sensible name and role, in a sensible order.
- [ ] Headings can be jumped between.
- [ ] Nothing is cut off at the largest font size; nothing overlaps; you can still reach every button.
- [ ] Every button can be hit with the thumb without hitting a neighbour.
- [ ] Nothing relies on colour alone (try greyscale mode).
- [ ] Nothing flashes or moves.

## Flows (time them; aim for the targets)
- [ ] Log a pain entry: region, quick strength, save. Target under 30 seconds.
- [ ] Morning check-in to plan. Target under 15 seconds.
- [ ] Switch to Rest on the Plan and undo a move.
- [ ] Turn on Flare mode, use each of the three buttons, the breathing exercise, and call the emergency contact (cancel the call).
- [ ] Add a medication reminder, receive it, press Taken, Skip and Snooze.
- [ ] Unlock the passport (fingerprint or face), create and share the PDF, open it.
- [ ] Deny every permission (calendar, notifications, biometrics): the app still works.
- [ ] Airplane mode: everything works.

## UI revamp checks (Prompt 7.1, added in Phase A)
- [ ] Material icons show (no blank squares or "?") on the first launch after install.
- [ ] Evening and Light palettes look right on the phone (use /dev/gallery in a dev build and the Theme switch).
- [ ] Bottom sheet: drag handle look, scrim tap closes it, the Android back button closes it, TalkBack reads the title first.
- [ ] Snackbar is announced by TalkBack without stealing focus.
- [ ] Navigation bar items are reachable with TalkBack and read "selected".
- [ ] With "Remove animations" on, the bottom sheet appears without sliding and the Snackbar without fading.
- [ ] Font size at 200%: nothing in /dev/gallery is clipped (nav labels shrink, the type scale grows).

### Added in Phases B to G (all unverified on a real Android phone)
- [ ] Today: greeting, hero card and Next up read in a sensible TalkBack order (app bar, hero, Next up, Quick log, Flare switch). Done on Next up announces the Snackbar Undo.
- [ ] Check-in: Next / Back / Skip stay above the system navigation bar; the half-sun works with TalkBack swipe up/down; the screen closes then Plan opens.
- [ ] Plan: the "Now" marker and Done checkboxes read in order; the mode switch stacks vertically at 200% font; the Add sheet opens above the keyboard with Add / Cancel reachable.
- [ ] Pain log: the sticky Save bar stays above the keyboard when the note is focused; "Add details" announces expanded/collapsed; Save works with only region and strength.
- [ ] Patterns: the chart is readable in Evening; "Show the numbers" works with TalkBack.
- [ ] Passport: the Call button dials the emergency contact; the passport still blocks screenshots (FLAG_SECURE) and the app switcher.
- [ ] Settings > Appearance: Match phone / Light / Evening change the look at once and survive a restart; Match phone follows the phone's dark mode switch.
- [ ] Gentle vibration (expo-haptics, needs a NEW dev build): a light tick on choosing a value, a firmer one on saving; none with "Remove animations" on or with the switch off.
- [ ] Edge-to-edge: status bar and navigation bar icons contrast in both themes; no content under the system bars; the Fab sits above the navigation bar.
- [ ] Predictive back (Android 14+, enabled in app.config): back gesture peeks the previous screen on stacks and closes sheets; nothing flashes white in Evening.
- [ ] Screen transitions are a short fade; with "Remove animations" there is no transition at all.
- [ ] Adaptive icon: the monochrome (themed) icon looks right on Android 13+; the splash colour matches the background in both themes.

## Record
Date, phone model, OS version, build number, what failed. Put failures in PROGRESS.md.
