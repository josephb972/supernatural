import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors } from './tokens';

export type IconName =
  | 'sun'
  | 'calendar'
  | 'plus'
  | 'minus'
  | 'chart'
  | 'passport'
  | 'check'
  | 'chevronDown'
  | 'chevronUp';

type Props = { name: IconName; size?: number; color?: string };

/** Decorative icons (hidden from screen readers; the label carries the meaning). */
export function Icon({ name, size = 24, color = colors.ink }: Props) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {name === 'sun' && (
        <>
          <Circle cx="12" cy="12" r="4" />
          <Path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </>
      )}
      {name === 'calendar' && (
        <>
          <Rect x="3" y="5" width="18" height="16" rx="3" />
          <Path d="M3 10h18M8 3v4M16 3v4" />
        </>
      )}
      {name === 'plus' && <Path d="M12 5v14M5 12h14" />}
      {name === 'minus' && <Path d="M5 12h14" />}
      {name === 'chart' && (
        <>
          <Path d="M3 3v18h18" />
          <Path d="M7 15l4-5 3 3 5-7" />
        </>
      )}
      {name === 'passport' && (
        <>
          <Rect x="3" y="5" width="18" height="14" rx="3" />
          <Circle cx="9" cy="11" r="2" />
          <Path d="M6 16c.6-1.6 5.4-1.6 6 0M14 10h4M14 14h4" />
        </>
      )}
      {name === 'chevronDown' && <Path d="M6 9l6 6 6-6" />}
      {name === 'chevronUp' && <Path d="M6 15l6-6 6 6" />}
      {name === 'check' && <Path d="M5 13l4 4L19 7" />}
    </Svg>
  );
}
