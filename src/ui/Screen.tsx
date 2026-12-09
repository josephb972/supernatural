import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { Fab } from './Fab';
import type { IconName } from './icons';
import { makeStyles } from './theme';
import { layout, space } from './tokens';

type Props = {
  children: ReactNode;
  /** Fixed bar above the content, usually a `TopAppBar`. */
  header?: ReactNode;
  /** Floating action button, bottom-right in thumb reach. At most one per screen. */
  fab?: { label: string; onPress: () => void; icon?: IconName };
  /** Fixed bar below the content (e.g. Next / Back), always in thumb reach. */
  footer?: ReactNode;
  /** Set false when the content scrolls by itself (a list, or flare mode). */
  scroll?: boolean;
};

/** Room under the content so the floating button never covers the last item. */
const FAB_CLEARANCE = 96;

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.background },
  content: { paddingHorizontal: layout.screen, paddingTop: space.sm, gap: layout.section },
  fill: { flex: 1 },
}));

/** The standard page: themed background, optional app bar, scrolling content, optional FAB. */
export function Screen({ children, header, footer, fab, scroll = true }: Props) {
  const styles = useStyles();
  return (
    <View style={styles.screen}>
      {header}
      {scroll ? (
        <ScrollView
          style={styles.fill}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: fab ? FAB_CLEARANCE : layout.section },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={styles.fill}>{children}</View>
      )}
      {footer}
      {fab && <Fab {...fab} />}
    </View>
  );
}
