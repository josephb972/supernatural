import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from './icons';
import { Text } from './Text';
import { colors, MIN_TOUCH, radius, space } from './tokens';

type Props<T extends string> = {
  label: string;
  options: readonly { value: T; label: string; hint?: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** A drop-down list: shows the choice, opens the options below it, closes after a pick. */
export function Dropdown<T extends string>({ label, options, value, onChange }: Props<T>) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <View style={styles.wrap}>
      <Text size="small" tone="muted">
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label ?? ''}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((o) => !o)}
        style={styles.field}
      >
        <Text bold style={styles.grow}>
          {current?.label}
        </Text>
        <Icon name={open ? 'chevronUp' : 'chevronDown'} size={20} color={colors.ink} />
      </Pressable>
      {open && (
        <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.list}>
          {options.map((o) => {
            const on = o.value === value;
            return (
              <Pressable
                key={o.value}
                accessibilityRole="radio"
                accessibilityLabel={o.hint ? `${o.label}, ${o.hint}` : o.label}
                accessibilityState={{ checked: on }}
                onPress={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                style={[styles.option, on && styles.on]}
              >
                <Text bold={on} tone={on ? 'onTeal' : 'ink'}>
                  {o.label}
                </Text>
                {o.hint && (
                  <Text size="small" tone={on ? 'onTeal' : 'muted'}>
                    {o.hint}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs },
  field: {
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderWidth: 2,
    borderColor: colors.controlBorder,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
  },
  grow: { flex: 1 },
  list: {
    borderWidth: 2,
    borderColor: colors.controlBorder,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  option: {
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  on: { backgroundColor: colors.teal },
});
