import { Pressable, StyleSheet, View } from 'react-native';

import { FadeIn } from './motion';
import { makeStyles } from './theme';
import { Text } from './Text';
import { elevation, MIN_TOUCH, radius, space } from './tokens';

type Props = {
  /** Plain, kind wording, e.g. "Moved to tomorrow." */
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
};

const useStyles = makeStyles((c) => ({
  bar: {
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
    paddingRight: space.sm,
    borderRadius: radius.sm,
    backgroundColor: c.ink,
    ...elevation.raised,
  },
  action: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: space.md },
  text: { color: c.background },
}));

const local = StyleSheet.create({
  grow: { flex: 1, paddingVertical: space.sm },
  underline: { textDecorationLine: 'underline' },
});

/** Short message with one optional action (usually Undo). Announced politely; never blocks. */
export function Snackbar({ message, actionLabel, onAction, onDismiss }: Props) {
  const styles = useStyles();
  return (
    <FadeIn>
      <View accessibilityLiveRegion="polite" style={styles.bar}>
        <Text style={[local.grow, styles.text]}>{message}</Text>
        {actionLabel && onAction && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            onPress={onAction}
            style={styles.action}
          >
            <Text bold style={[styles.text, local.underline]}>
              {actionLabel}
            </Text>
          </Pressable>
        )}
        {onDismiss && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss message"
            onPress={onDismiss}
            style={styles.action}
          >
            <Text bold style={styles.text}>
              OK
            </Text>
          </Pressable>
        )}
      </View>
    </FadeIn>
  );
}
