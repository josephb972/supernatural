/**
 * Test helper for the accessibility audit (WCAG 2.2 AA plus Lumen's own rules). It looks at what
 * a screen reader would see: every interactive element needs a name and a big enough target.
 */
import { screen } from '@testing-library/react-native';

import { MIN_TOUCH } from './tokens';

const INTERACTIVE = ['button', 'radio', 'checkbox', 'tab', 'link'] as const;
/**
 * Native switches size themselves. An `adjustable` element (the pain-strength readout) is a
 * screen-reader gesture target; its touch alternative is the + and - buttons, which are checked.
 */
const NATIVE_SIZED = ['switch', 'adjustable'] as const;

type El = { props: Record<string, any>; children?: unknown };

function flatStyle(el: El): { minHeight?: number; height?: number } {
  const raw =
    typeof el.props.style === 'function' ? el.props.style({ pressed: false }) : el.props.style;
  return Object.assign({}, ...[raw].flat(4).filter(Boolean));
}

function textOf(node: unknown): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  const n = node as { props?: { children?: unknown } };
  return textOf(n.props?.children);
}

export interface Finding {
  rule: 'name' | 'size';
  role: string;
  name: string;
  detail: string;
}

export function auditScreen(): Finding[] {
  const out: Finding[] = [];
  const roles = [...INTERACTIVE, ...NATIVE_SIZED];
  for (const role of roles) {
    for (const el of screen.queryAllByRole(role, { hidden: false }) as unknown as El[]) {
      const label = String(el.props.accessibilityLabel ?? '').trim() || textOf(el).trim();
      if (!label)
        out.push({
          rule: 'name',
          role,
          name: '(none)',
          detail: 'interactive element has no accessible name',
        });
      if ((NATIVE_SIZED as readonly string[]).includes(role)) continue;
      const st = flatStyle(el);
      const size = st.minHeight ?? st.height ?? 0;
      if (size < MIN_TOUCH) {
        out.push({
          rule: 'size',
          role,
          name: label,
          detail: `target is ${size}dp, needs at least ${MIN_TOUCH}dp`,
        });
      }
    }
  }
  for (const el of screen.queryAllByDisplayValue(/^/) as unknown as El[]) {
    const label = String(el.props.accessibilityLabel ?? '').trim();
    if (!label)
      out.push({
        rule: 'name',
        role: 'textbox',
        name: '(none)',
        detail: 'text field has no label',
      });
    const size = flatStyle(el).minHeight ?? flatStyle(el).height ?? 0;
    if (size < MIN_TOUCH)
      out.push({ rule: 'size', role: 'textbox', name: label, detail: `field is ${size}dp` });
  }
  return out;
}

/** Headings a screen reader can jump between. Every screen needs at least one. */
export function headings(): string[] {
  return (screen.queryAllByRole('header') as unknown as El[]).map((h) => textOf(h).trim());
}
