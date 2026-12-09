import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Icon } from './icons';
import { useReducedMotion } from './motion';
import { makeStyles, useTheme } from './theme';
import { Text } from './Text';
import { elevation, layout, MIN_TOUCH, radius, space } from './tokens';

type Props = {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Sticky bar at the bottom (e.g. Save), always in thumb reach. */
  footer?: ReactNode;
};

const HANDLE_W = 36;
const HANDLE_H = 4;
const MAX_HEIGHT_SHARE = 0.92;

const useStyles = makeStyles((c) => ({
  scrim: { flex: 1, backgroundColor: c.scrim, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: c.surfaceLow,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    ...elevation.raised,
  },
  handle: {
    alignSelf: 'center',
    width: HANDLE_W,
    height: HANDLE_H,
    borderRadius: radius.pill,
    backgroundColor: c.controlBorder,
    marginTop: space.md,
  },
  footer: {
    padding: layout.screen,
    borderTopWidth: 1,
    borderTopColor: c.border,
    backgroundColor: c.surfaceLow,
    gap: space.sm,
  },
  close: {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));

const local = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: layout.screen,
    paddingRight: space.sm,
  },
  title: { flex: 1 },
  body: { padding: layout.screen, gap: space.lg },
  fill: {
    minHeight: MIN_TOUCH,
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});

/** Modal bottom sheet with a drag handle look, scrim, 28dp top corners and an optional sticky footer. */
export function BottomSheet({ visible, onClose, title, children, footer }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const { height } = useWindowDimensions();
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduced ? 'none' : 'slide'}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.scrim}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={onClose}
          style={local.fill}
        />
        <View style={[styles.sheet, { maxHeight: height * MAX_HEIGHT_SHARE }]}>
          <View style={styles.handle} importantForAccessibility="no-hide-descendants" />
          <View style={local.head}>
            <Text variant="title" accessibilityRole="header" style={local.title}>
              {title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Close ${title}`}
              onPress={onClose}
              style={styles.close}
            >
              <Icon name="close" color={colors.ink} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={local.body} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer && <View style={styles.footer}>{footer}</View>}
        </View>
      </View>
    </Modal>
  );
}
