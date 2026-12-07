# Accessibility audit (Prompt 6.1)

Scope: the whole app as of Phase 5.1, against WCAG 2.2 AA, the iOS and Android accessibility guidelines, and Lumen's own rules in `CLAUDE.md` (48dp targets, colour never the only signal, plain kind language, one thumb).

**How this was done:** code review of every screen, the automated audit in CI (below), the contrast report, and the design rules. **What could not be done here:** there is no phone or screen reader in the cloud, so everything marked "device" needs a manual pass (TalkBack, VoiceOver, 200% font size, Switch Access / Voice Control). That is item A1 on the release checklist.

## Automated checks now in CI

| Check | Where | What it catches |
| --- | --- | --- |
| Every interactive element has a name and a 48dp target; every screen has headings | `__tests__/a11y-audit.test.tsx` (19 screen states) | Unnamed buttons, tiny targets, unlabelled fields. The audit itself is tested against a deliberately bad screen. |
| ESLint `react-native-a11y` rules as errors | `eslint.config.js` | Missing roles, bad state/value props, nested touchables |
| Contrast of every text and control pair | `src/ui/contrast.test.ts`, `docs/contrast-report.md` | Anything under 4.5:1 (text) or 3:1 (controls) |
| No hard-coded colours outside tokens | `src/ui/static-audit.test.ts` | Palette drift (the PDF, placeholder and calendar colour were found and fixed) |
| No target sizes of 40 to 47dp | same | "Almost 48" mistakes |
| No `maxFontSizeMultiplier` below 2, no `allowFontScaling={false}` | same | Text that will not grow |
| Every `TextInput` has a label and scales | same | Unlabelled fields |
| No guilt or shame wording in any `strings.ts` | same | "missed", "failed", "overdue", "streak", ... |
| No `console.*` | same | Health text in logs |
| No animation APIs | same | Reduce-motion has nothing to switch off |

## Findings

Priority: **High** = blocks someone from using the app, **Medium** = makes it harder, **Low** = polish.

### Fixed in this pass

| # | Priority | Finding | WCAG / rule | Fix |
| --- | --- | --- | --- | --- |
| 1 | High | Segmented controls (Plan mode, Patterns range, passport view) were 44dp tall, under Lumen's 48dp rule, on the screens used most on bad days | 2.5.8 (and house rule) | Raised to 48dp. The audit now fails below 48. |
| 2 | High | Setting pain to 8 took 8 taps on the + button; hard one-handed and slow | 2.5.1, cognitive load; "under 30 seconds" | Added Mild / Moderate / Severe quick choices; fine-tune with + and −. Region, quick choice, Save is now 3 taps. |
| 3 | High | Plan time column was a fixed 64dp: "09:00" is cut off at 200% text size | 1.4.4, 1.4.10 | Minimum width, no fixed width. |
| 4 | Medium | Bottom tab labels could be cut off at large text sizes (fixed-height bar) | 1.4.4 | Labels shrink to fit one line instead of clipping. Verify on device. |
| 5 | Medium | `userInterfaceStyle: automatic` while only a light palette exists: system dark mode would mix dark native controls with light screens | 1.4.3, 1.4.11 | Set to `light` until a tested dark palette exists. |
| 6 | Medium | Hard-coded hex colours in the PDF builder, a placeholder screen and the calendar adapter | house rule | Now use tokens; CI enforces it. |

### Reviewed and already good

- **Colour independence:** tags carry words; selected chips and pills show a check; pain strength is a number, a word and bar height; the chart uses solid vs dashed lines and circles vs squares and offers a text list; the mood strip shows numbers and bar height; "not logged" is a dash, not a colour; the body map shows numbers on markers.
- **Screen readers:** the body map is hidden from screen readers and the same regions are available as a list; the chart is a single labelled image with a spoken summary; the pain-strength control is an adjustable element; grouped facts are single labelled elements; alerts use the alert role; the breathing exercise announces only phase changes.
- **Label in Name (2.5.3):** every visible button text is contained in its accessible name ("Edit" → "Edit Sample medicine").
- **Motion:** no animation anywhere; the rest timer and breathing exercise are text only.
- **Plain, kind language:** short sentences; no timers that expire; nothing required except region + strength to save a pain entry.
- **Error messages:** plain English, say nothing is lost, never technical.
- **Steps per task:** log pain = 3 taps minimum; check-in = 1 tap to build the day (pre-selected defaults); flare mode = 1 tap to the three actions; add medication reminder time = 2 taps plus typing.

### Open (needs a device or a decision)

| # | Priority | Item | Why not fixed now |
| --- | --- | --- | --- |
| A1 | High | Manual pass with **TalkBack and VoiceOver** on: Today, Plan, Pain log, Passport, Reminders, Flare mode | Needs a phone. This is the largest remaining risk. |
| A2 | High | Manual pass at **200% font size** (and Android "display size: largest") on every screen | Layout cannot be measured in Jest. The audit script `docs/device-test-script.md` lists each screen. |
| A3 | Medium | After opening an inline form (add condition, add item), move screen-reader focus to its heading | Needs focus APIs and device testing to avoid stealing focus wrongly. |
| A4 | Medium | **Voice Control / Switch Access** pass (all targets reachable by name or switch) | Device. |
| A5 | Medium | Pain-log body map: markers are 48dp, but small regions near each other (hand / hip) are close; confirm no accidental taps with a real thumb | Device, real hands. |
| A6 | Low | Dark mode palette (with its own contrast report) | Design work; not needed for release. |
| A7 | Low | Haptic feedback for the rest timer end (optional, off by default) | Not required; avoid surprises on bad days. |
| A8 | Low | Check the date field wording ("year-month-day") with her; an on-screen date picker may be easier than typing | Needs user feedback from the pilot. |

## Result

All **High** findings that can be fixed without a device are fixed. Two High items (A1, A2) are device passes and are blockers on the go/no-go checklist.
