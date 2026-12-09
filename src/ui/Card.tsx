import { View, type ViewProps } from 'react-native';

import { makeStyles } from './theme';
import { layout, radius, space } from './tokens';

export type CardTone = 'tonal' | 'outlined' | 'hero' | 'accent' | 'plain';
export type CardContainer = 'teal' | 'mind' | 'amber' | 'severe';

type Props = ViewProps & {
  /**
   * tonal: white layer, no border (default). outlined: with a hairline. hero: big 28dp card in a
   * container colour (see `container`). accent: solid teal. plain: older name for outlined.
   */
  tone?: CardTone;
  container?: CardContainer;
};

const useStyles = makeStyles((c) => ({
  card: { borderRadius: radius.md, padding: layout.card - space.xs, gap: space.md },
  tonal: { backgroundColor: c.surface },
  outlined: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border },
  accent: { backgroundColor: c.teal },
  hero: { borderRadius: radius.lg, padding: layout.card, gap: space.md },
  teal: { backgroundColor: c.tealContainer },
  mind: { backgroundColor: c.mindContainer },
  amber: { backgroundColor: c.amberContainer },
  severe: { backgroundColor: c.severeContainer },
}));

export function Card({ tone = 'tonal', container = 'teal', style, ...rest }: Props) {
  const styles = useStyles();
  const kind = tone === 'plain' ? 'outlined' : tone;
  return (
    <View
      {...rest}
      style={[
        styles.card,
        styles[kind === 'hero' ? 'hero' : kind],
        kind === 'hero' && styles[container],
        style,
      ]}
    />
  );
}
