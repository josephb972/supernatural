import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from './icons';
import { makeStyles, useTheme } from './theme';
import { Text } from './Text';
import { layout, PRIMARY_TOUCH, radius, space } from './tokens';

type Props = {
  title: string;
  supporting?: string;
  /** Leading icon in a soft round container. */
  icon?: IconName;
  /** Anything shown on the right: a Tag, a count, a switch. */
  trailing?: ReactNode;
  /** Makes the whole row a button and shows a chevron (unless `trailing` is given). */
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

const ICON_BOX = 40;

const useStyles = makeStyles((c) => ({
  row: {
    minHeight: PRIMARY_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    paddingHorizontal: layout.card - space.xs,
    paddingVertical: space.md,
  },
  pressed: { backgroundColor: c.surfaceHigh, borderRadius: radius.md },
  iconBox: {
    width: ICON_BOX,
    height: ICON_BOX,
    borderRadius: radius.pill,
    backgroundColor: c.tealContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));

const local = StyleSheet.create({
  text: { flex: 1, gap: 2 },
});

/** One row of a list: leading icon, title, supporting text, trailing content. */
export function ListItem({
  title,
  supporting,
  icon,
  trailing,
  onPress,
  accessibilityLabel,
  accessibilityHint,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const body = (
    <>
      {icon && (
        <View style={styles.iconBox}>
          <Icon name={icon} size={22} color={colors.onTealContainer} />
        </View>
      )}
      <View style={local.text}>
        <Text bold>{title}</Text>
        {supporting && (
          <Text size="small" tone="muted">
            {supporting}
          </Text>
        )}
      </View>
      {trailing ?? (onPress && <Icon name="chevronRight" color={colors.muted} />)}
    </>
  );
  if (!onPress) return <View style={styles.row}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (supporting ? `${title}, ${supporting}` : title)}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}
