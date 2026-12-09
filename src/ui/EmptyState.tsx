import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Path, Rect } from 'react-native-svg';

import { Button } from './Button';
import { useTheme } from './theme';
import { Text } from './Text';
import { layout, space } from './tokens';

type Props = {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
};

const ART_W = 160;
const ART_H = 96;

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: space.md,
    paddingVertical: layout.section,
    paddingHorizontal: layout.screen,
  },
  center: { textAlign: 'center' },
});

/** A small sun over a hill (decorative), one kind sentence and at most one action. */
export function EmptyState({ title, body, actionLabel, onAction }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <Svg
        width={ART_W}
        height={ART_H}
        viewBox="0 0 160 96"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Defs>
          <ClipPath id="art">
            <Rect width={160} height={96} rx={28} />
          </ClipPath>
        </Defs>
        <Rect width={160} height={96} rx={28} fill={colors.surfaceHigh} />
        <Circle cx={104} cy={38} r={20} fill={colors.amber} clipPath="url(#art)" />
        <Path
          d="M0 96 C24 52 64 44 96 66 C120 80 144 70 160 62 L160 96 Z"
          fill={colors.tealContainer}
          clipPath="url(#art)"
        />
        <Path
          d="M0 96 C30 74 70 70 100 84 C124 94 146 88 160 84 L160 96 Z"
          fill={colors.tealText}
          opacity={0.55}
          clipPath="url(#art)"
        />
      </Svg>
      <Text variant="title" accessibilityRole="header" style={styles.center}>
        {title}
      </Text>
      <Text tone="muted" style={styles.center}>
        {body}
      </Text>
      {actionLabel && onAction && <Button title={actionLabel} variant="tonal" onPress={onAction} />}
    </View>
  );
}
