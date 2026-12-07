import { Text as RNText, type TextProps } from 'react-native';

import { colors, fontFamily, fontSize, MAX_FONT_SCALE } from './tokens';

type Props = TextProps & {
  size?: keyof typeof fontSize;
  bold?: boolean;
  tone?: 'ink' | 'muted' | 'teal' | 'onTeal' | 'severe';
};

const toneColor = {
  ink: colors.ink,
  muted: colors.muted,
  teal: colors.teal,
  onTeal: colors.onTeal,
  severe: colors.severe,
} as const;

/** App text: hyperlegible font, scales with system font size (up to 200%). */
export function Text({ size = 'body', bold, tone = 'ink', style, ...rest }: Props) {
  return (
    <RNText
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      {...rest}
      style={[
        {
          fontFamily: bold ? fontFamily.bold : fontFamily.regular,
          fontSize: fontSize[size],
          color: toneColor[tone],
        },
        style,
      ]}
    />
  );
}
