/**
 * The only module (besides the half-sun) allowed to animate. Everything here does nothing
 * when the phone's "reduce motion" / "remove animations" setting is on.
 */
import { createElement, useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, type StyleProp, type ViewStyle } from 'react-native';

/** Short, gentle durations in ms. Nothing loops. */
export const motion = { fast: 150, normal: 220 } as const;

/** True while the system asks for reduced motion; follows changes live. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (alive) setReduced(v);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

/** Fades its value from 0 to 1 once on mount. With reduced motion it is simply 1. */
export function useFadeIn(duration: number = motion.normal): Animated.Value {
  const reduced = useReducedMotion();
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      value.setValue(1);
      return;
    }
    const anim = Animated.timing(value, { toValue: 1, duration, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [reduced, duration, value]);
  return value;
}

/** Wrapper that fades its children in once. Instant under reduced motion. */
export function FadeIn({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const opacity = useFadeIn();
  return createElement(Animated.View, { style: [style, { opacity }] }, children);
}
