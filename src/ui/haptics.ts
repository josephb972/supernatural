/**
 * A light tick on choosing a value and on saving. It never fires when the phone asks for reduced
 * motion or when she has turned it off in Settings, and any failure is silent: a missing
 * vibration motor must never get in the way of logging.
 */
import * as Haptics from 'expo-haptics';
import { AccessibilityInfo } from 'react-native';

let enabled = true;
let reduced = false;
let watching = false;

function watch() {
  if (watching) return;
  watching = true;
  AccessibilityInfo.isReduceMotionEnabled()
    .then((v) => {
      reduced = v;
    })
    .catch(() => {});
  AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => {
    reduced = v;
  });
}

/** Turn ticks on or off (the Settings switch). */
export function setHapticsEnabled(on: boolean) {
  enabled = on;
}

/** The light tick. */
export function tick() {
  watch();
  if (!enabled || reduced) return;
  Haptics.selectionAsync().catch(() => {});
}

/** A slightly firmer tick for a saved entry. */
export function saved() {
  watch();
  if (!enabled || reduced) return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}
