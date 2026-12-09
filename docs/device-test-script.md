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

## Record
Date, phone model, OS version, build number, what failed. Put failures in PROGRESS.md.
