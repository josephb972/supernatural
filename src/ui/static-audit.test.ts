/** Static checks that run in CI: house rules from CLAUDE.md that are easy to break by accident. */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(__dirname, '..', '..');

function files(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.(ts|tsx)$/.test(n)) out.push(p);
  }
  return out;
}
const rel = (p: string) => relative(ROOT, p);
const source = [...files(join(ROOT, 'src')), ...files(join(ROOT, 'app'))].filter(
  (f) => !/\.test\.tsx?$/.test(f) && !f.includes('testing'),
);

describe('design rules', () => {
  it('has no hard-coded colours outside the design tokens', () => {
    const bad = source
      .filter((f) => !f.endsWith('src/ui/tokens.ts') && !f.endsWith('src/ui/contrast.ts'))
      .filter((f) =>
        /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-fA-F])/.test(
          readFileSync(f, 'utf8').replace(/\/\/.*$/gm, ''),
        ),
      )
      .map(rel);
    expect(bad).toEqual([]);
  });

  it('reads colours from the theme, never the fixed light palette, outside the design system', () => {
    // Printed output (the PDF summary), the device calendar colour and the pre-theme placeholder
    // are the only places the fixed palette is right.
    const allowed = [
      'src/features/passport/summaryHtml.ts',
      'src/lib/calendar/expo.ts',
      'src/lib/placeholder-screen.tsx',
    ];
    const bad = source
      .filter((f) => !rel(f).startsWith('src/ui/') && !allowed.includes(rel(f)))
      .filter((f) => !/\.test\.tsx?$/.test(f))
      .filter((f) => {
        const text = readFileSync(f, 'utf8');
        return (
          /import\s*\{[^}]*\bcolors\b[^}]*\}\s*from\s*'@\/ui(\/tokens)?'/.test(text) ||
          /import\s*\{[^}]*\bcolors\b[^}]*\}\s*from\s*'\.\.?\/ui\/tokens'/.test(text)
        );
      })
      .map(rel);
    expect(bad).toEqual([]);
  });

  it('has no magic touch-target sizes: heights of 40 to 47 are always a mistake', () => {
    const bad = source
      .filter((f) =>
        /(minHeight|height|minWidth|width):\s*(4[0-7])\b/.test(readFileSync(f, 'utf8')),
      )
      .map(rel);
    expect(bad).toEqual([]);
  });

  it('keeps shame and guilt wording out of every strings file', () => {
    const words =
      /\b(missed|you failed|failed to|overdue|streak|you forgot|you should have|too late|behind schedule|lazy)\b/i;
    const bad = source
      .filter((f) => /strings\.ts$/.test(f))
      .filter((f) => words.test(readFileSync(f, 'utf8')))
      .map(rel);
    expect(bad).toEqual([]);
  });

  it('never writes health text to logs or the console', () => {
    const bad = source
      .filter((f) => /\bconsole\.(log|info|warn|error|debug)\b/.test(readFileSync(f, 'utf8')))
      .map(rel);
    expect(bad).toEqual([]);
  });

  it('lets text scale with the system font size (no maxFontSizeMultiplier below 2)', () => {
    const bad = source
      .filter(
        (f) =>
          /maxFontSizeMultiplier=\{?\s*(1(\.\d+)?)\s*\}?/.test(readFileSync(f, 'utf8')) ||
          /allowFontScaling=\{false\}/.test(readFileSync(f, 'utf8')),
      )
      .map(rel);
    expect(bad).toEqual([]);
  });

  it('has no analytics, tracking or crash-reporting packages (health data must never be telemetry)', () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>;
    };
    const banned =
      /sentry|firebase|crashlytics|amplitude|mixpanel|segment|bugsnag|appcenter|datadog|posthog|adjust|appsflyer|branch|facebook|google-analytics|clarity|logrocket|instabug/i;
    expect(Object.keys(pkg.dependencies).filter((d) => banned.test(d))).toEqual([]);
  });

  it('animates only in the half-sun and in motion.ts, and both honour reduce-motion', () => {
    for (const f of ['src/ui/SunScale.tsx', 'src/ui/motion.ts']) {
      const src = readFileSync(join(ROOT, f), 'utf8');
      expect(src).toMatch(/isReduceMotionEnabled/);
      expect(src).toMatch(/reduceMotionChanged/);
    }
    const bad = source
      .filter((f) => !f.endsWith('src/ui/SunScale.tsx') && !f.endsWith('src/ui/motion.ts'))
      .filter((f) =>
        /\b(Animated\.|LayoutAnimation|react-native-reanimated|withTiming|withSpring)\b/.test(
          readFileSync(f, 'utf8'),
        ),
      )
      .map(rel);
    expect(bad).toEqual([]);
  });

  it('every TextInput in the app sets maxFontSizeMultiplier and an accessibilityLabel', () => {
    const bad: string[] = [];
    for (const f of source) {
      const src = readFileSync(f, 'utf8');
      for (const m of src.matchAll(/<TextInput[\s\S]*?\/>/g)) {
        if (!/accessibilityLabel=/.test(m[0]) || !/maxFontSizeMultiplier=/.test(m[0]))
          bad.push(rel(f));
      }
    }
    expect(bad).toEqual([]);
  });
});
