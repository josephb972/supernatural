import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import type { ScaleValue } from './ScalePills';
import { makeStyles, useTheme } from './theme';
import { sunLevels } from './tokens';

type Props = {
  value: ScaleValue | null;
  onChange: (value: ScaleValue) => void;
};

const STAGE_H = 150;
const VB_W = 320;
const CX = VB_W / 2;
const ARC_R = 118;
const RAY_BOX = 260;
const RAY_COUNT = 24;

/**
 * A half sun on the horizon that brightens, grows and speeds up with the level (1 to 5).
 * A picture of the answer, set by tapping or dragging across it. The numbered buttons beside it
 * carry the accessible controls, so this is hidden from screen readers. Motion stops when the
 * phone's reduce-motion setting is on.
 */
export function SunScale({ value, onChange }: Props) {
  const level = value ?? 3;
  const look = sunLevels[level - 1]!;
  const styles = useStyles();
  const { colors } = useTheme();
  const [spin] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(0));
  const [reduce, setReduce] = useState(true);
  const [width, setWidth] = useState(VB_W);

  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((r) => live && setReduce(r));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      live = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (reduce) {
      spin.setValue(0);
      pulse.setValue(0);
      return;
    }
    const spinLoop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: (110 - level * 18) * 1000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: (9 - level) * 500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: (9 - level) * 500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    spinLoop.start();
    pulseLoop.start();
    return () => {
      spinLoop.stop();
      pulseLoop.stop();
    };
  }, [reduce, level, spin, pulse]);

  const discR = 30 + level * 5;
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + level * 0.03] });

  const pick = (x: number) => {
    const n = Math.min(5, Math.max(1, Math.ceil((x / Math.max(1, width)) * 5)));
    onChange(n as ScaleValue);
  };

  return (
    <Pressable
      testID="sun-scale"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onPress={(e) => pick(e.nativeEvent.locationX)}
      onTouchMove={(e) => pick(e.nativeEvent.locationX)}
      style={styles.stage}
    >
      <Svg width="100%" height={STAGE_H} viewBox={`0 0 ${VB_W} ${STAGE_H}`} style={styles.fill}>
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={look.skyTop} />
            <Stop offset="1" stopColor={look.skyBottom} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={VB_W} height={STAGE_H} fill="url(#sky)" />
      </Svg>

      <Animated.View
        pointerEvents="none"
        style={[styles.glow, { opacity: 0.25 + level * 0.12, transform: [{ scale }] }]}
      >
        <Svg width={RAY_BOX} height={RAY_BOX} viewBox="0 0 100 100">
          <Circle cx="50" cy="50" r={20 + level * 5} fill={look.glow} opacity={0.5} />
          <Circle cx="50" cy="50" r={14 + level * 4} fill={look.glow} opacity={0.5} />
        </Svg>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.rays,
          { opacity: level === 1 ? 0.2 : 0.3 + level * 0.12, transform: [{ rotate }] },
        ]}
      >
        <Svg width={RAY_BOX} height={RAY_BOX} viewBox="-50 -50 100 100">
          {Array.from({ length: RAY_COUNT }, (_, k) => {
            const a = (k / RAY_COUNT) * Math.PI * 2;
            const r0 = discR * 0.38 + 4;
            const r1 = r0 + 6 + level * 5;
            return (
              <Line
                key={k}
                x1={Math.cos(a) * r0}
                y1={Math.sin(a) * r0}
                x2={Math.cos(a) * r1}
                y2={Math.sin(a) * r1}
                stroke={look.sun}
                strokeWidth={1 + level * 0.5}
                strokeLinecap="round"
              />
            );
          })}
        </Svg>
      </Animated.View>

      <Svg
        width="100%"
        height={STAGE_H}
        viewBox={`0 0 ${VB_W} ${STAGE_H}`}
        style={styles.fill}
        pointerEvents="none"
      >
        <Circle cx={CX} cy={STAGE_H} r={discR} fill={look.sun} />
        <Path
          d={`M0 ${STAGE_H - 1.5} H${VB_W}`}
          stroke={colors.ink}
          strokeWidth={3}
          opacity={0.35}
        />
        {[1, 2, 3, 4, 5].map((n) => {
          const a = ((180 - (n - 1) * 45) * Math.PI) / 180;
          const x = Math.min(VB_W - 16, Math.max(16, CX + ARC_R * Math.cos(a)));
          const y = Math.min(STAGE_H - 16, STAGE_H - 4 - ARC_R * Math.sin(a));
          const on = n <= level;
          const here = n === level;
          return (
            <Circle
              key={n}
              cx={x}
              cy={y}
              r={here ? 13 : 8}
              fill={on ? look.sun : colors.surface}
              stroke={colors.ink}
              strokeWidth={here ? 4 : 2}
            />
          );
        })}
      </Svg>
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  stage: {
    height: STAGE_H,
    borderTopLeftRadius: 160,
    borderTopRightRadius: 160,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    overflow: 'hidden',
    backgroundColor: c.border,
  },
  fill: { position: 'absolute', left: 0, top: 0 },
  glow: { position: 'absolute', left: '50%', marginLeft: -RAY_BOX / 2, top: STAGE_H - RAY_BOX / 2 },
  rays: { position: 'absolute', left: '50%', marginLeft: -RAY_BOX / 2, top: STAGE_H - RAY_BOX / 2 },
}));
