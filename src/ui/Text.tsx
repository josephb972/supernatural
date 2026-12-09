import { Text as RNText, type TextProps } from 'react-native';

import { useTheme } from './theme';
import { fontFamily, fontSize, MAX_FONT_SCALE, typeScale, type TypeVariant } from './tokens';

export type TextTone =
  | 'ink'
  | 'muted'
  | 'teal'
  | 'mind'
  | 'onTeal'
  | 'onAmber'
  | 'severe'
  | 'onTealContainer'
  | 'onMindContainer'
  | 'onAmberContainer'
  | 'onSevereContainer';

type Props = TextProps & {
  /** Preferred: the Material 3 style type scale (display, headline, title, body, label, caption). */
  variant?: TypeVariant;
  /** Older size names, kept so existing screens keep working until they are redesigned. */
  size?: keyof typeof fontSize;
  bold?: boolean;
  tone?: TextTone;
};

const TONE_KEY = {
  ink: 'ink',
  muted: 'muted',
  teal: 'tealText',
  mind: 'mindText',
  onTeal: 'onTeal',
  onAmber: 'onAmber',
  severe: 'severeText',
  onTealContainer: 'onTealContainer',
  onMindContainer: 'onMindContainer',
  onAmberContainer: 'onAmberContainer',
  onSevereContainer: 'onSevereContainer',
} as const;

/** App text: hyperlegible font, scales with system font size (up to 200%). */
export function Text({ variant, size = 'body', bold, tone = 'ink', style, ...rest }: Props) {
  const { colors } = useTheme();
  const v = variant ? typeScale[variant] : null;
  const isBold = bold ?? v?.bold ?? false;
  return (
    <RNText
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      {...rest}
      style={[
        {
          fontFamily: isBold ? fontFamily.bold : fontFamily.regular,
          fontSize: v ? v.size : fontSize[size],
          color: colors[TONE_KEY[tone]],
        },
        v && { lineHeight: v.line },
        style,
      ]}
    />
  );
}
