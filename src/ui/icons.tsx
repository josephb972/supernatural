import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useTheme } from './theme';

/**
 * One coherent icon set (Material Community Icons, bundled with the app, works offline).
 * Outline glyphs are used wherever one exists, for a calm, rounded look.
 * The font is preloaded in the root layout via `iconFont`.
 */
const GLYPH = {
  // navigation and actions
  sun: 'weather-sunny',
  calendar: 'calendar-month-outline',
  chart: 'chart-line',
  passport: 'card-account-details-outline',
  plus: 'plus',
  minus: 'minus',
  check: 'check',
  checkCircle: 'check-circle',
  circleOutline: 'checkbox-blank-circle-outline',
  close: 'close',
  back: 'arrow-left',
  forward: 'arrow-right',
  chevronDown: 'chevron-down',
  chevronUp: 'chevron-up',
  chevronRight: 'chevron-right',
  edit: 'pencil-outline',
  share: 'share-variant-outline',
  more: 'dots-vertical',
  undo: 'undo',
  trash: 'trash-can-outline',
  download: 'download-outline',
  upload: 'upload-outline',
  // effort kinds
  effortPhysical: 'run',
  effortAttention: 'head-lightbulb-outline',
  effortEmotional: 'heart-outline',
  effortRest: 'sofa-outline',
  // pain types
  painSharp: 'flash-outline',
  painBurning: 'fire',
  painAching: 'waves',
  // passport sections
  conditions: 'heart-pulse',
  medication: 'pill',
  allergies: 'alert-circle-outline',
  careTeam: 'account-group-outline',
  emergency: 'phone-outline',
  // settings and system
  settings: 'cog-outline',
  bell: 'bell-outline',
  lock: 'shield-lock-outline',
  info: 'information-outline',
  moon: 'weather-night',
  themeAuto: 'theme-light-dark',
  mood: 'emoticon-outline',
  note: 'clipboard-pulse-outline',
  clock: 'clock-outline',
  timer: 'timer-outline',
  bed: 'bed-outline',
} as const satisfies Record<string, keyof typeof MaterialCommunityIcons.glyphMap>;

export type IconName = keyof typeof GLYPH;
export const ICON_NAMES = Object.keys(GLYPH) as IconName[];

/** Spread into `useFonts` so icons never flash as blanks. */
export const iconFont = MaterialCommunityIcons.font;

type Props = { name: IconName; size?: number; color?: string };

/** Decorative icons (hidden from screen readers; the label next to them carries the meaning). */
export function Icon({ name, size = 24, color }: Props) {
  const { colors } = useTheme();
  return (
    <MaterialCommunityIcons
      name={GLYPH[name]}
      size={size}
      color={color ?? colors.ink}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
