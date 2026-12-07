/** Guards the release configuration that the security and rollback plans depend on. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..');
const json = (p: string) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const app = json('app.json').expo;
const eas = json('eas.json');
const pkg = json('package.json');

const png = (p: string) => {
  const b = readFileSync(join(root, p));
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), colorType: b[25] };
};

describe('app config', () => {
  it('is a portrait, light, phone-only app with a version and build numbers', () => {
    expect(app.name).toBe('Lumen');
    expect(app.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(app.orientation).toBe('portrait');
    expect(app.userInterfaceStyle).toBe('light');
    expect(app.ios).toMatchObject({ supportsTablet: false });
    expect(typeof app.ios.buildNumber).toBe('string');
    expect(app.android.versionCode).toBeGreaterThanOrEqual(1);
  });

  it('keeps the protections the security review relies on', () => {
    expect(app.android.allowBackup).toBe(false);
    expect(app.plugins).toEqual(expect.arrayContaining([['expo-sqlite', { useSQLCipher: true }]]));
    for (const p of [
      'READ_EXTERNAL_STORAGE',
      'WRITE_EXTERNAL_STORAGE',
      'RECORD_AUDIO',
      'SYSTEM_ALERT_WINDOW',
    ]) {
      expect(app.android.blockedPermissions).toContain(`android.permission.${p}`);
    }
  });

  it('asks for permissions with kind, specific reasons', () => {
    const plugin = (name: string) =>
      app.plugins.find((p: unknown) => Array.isArray(p) && p[0] === name)?.[1];
    expect(plugin('expo-calendar').calendarPermission).toMatch(/never changes your own events/);
    expect(plugin('expo-local-authentication').faceIDPermission).toMatch(/private/);
  });

  it('has no over-the-air update service, no analytics and no crash reporting', () => {
    const deps = Object.keys(pkg.dependencies);
    expect(deps).not.toContain('expo-updates');
    expect(deps).not.toContain('expo-tracking-transparency');
    expect(app.updates).toBeUndefined();
  });
});

describe('icons and splash', () => {
  it('have the right sizes, and the iOS icon is opaque', () => {
    expect(png('assets/images/icon.png')).toMatchObject({ w: 1024, h: 1024 });
    expect(png('assets/images/icon.png').colorType).not.toBe(6); // 6 = with alpha; the store rejects transparency
    expect(png('assets/images/android-icon-foreground.png')).toMatchObject({ w: 512, h: 512 });
    expect(png('assets/images/android-icon-background.png')).toMatchObject({ w: 512, h: 512 });
    expect(png('assets/images/android-icon-monochrome.png')).toMatchObject({ w: 432, h: 432 });
    expect(png('assets/images/splash-icon.png').w).toBeGreaterThanOrEqual(200);
  });
});

describe('EAS config', () => {
  it('has development, preview and production profiles; production auto-increments and builds a bundle', () => {
    expect(Object.keys(eas.build)).toEqual(['development', 'preview', 'production']);
    expect(eas.build.production).toMatchObject({
      autoIncrement: true,
      android: { buildType: 'app-bundle' },
    });
    expect(eas.build.development.developmentClient).toBe(true);
    expect(eas.cli.appVersionSource).toBe('remote');
  });

  it('submits to a draft internal track first, never straight to production', () => {
    expect(eas.submit.production.android).toMatchObject({
      track: 'internal',
      releaseStatus: 'draft',
    });
  });
});

describe('store text', () => {
  const listing = readFileSync(join(root, 'docs/release/store-listing.md'), 'utf8');
  it('says Lumen is not a medical device, and makes no treatment claims', () => {
    expect(listing).toMatch(/not a medical device/i);
    expect(listing).not.toMatch(
      /(cures?|treats|clinically proven|reduces your pain|heals|diagnoses your)/i,
    );
    expect(listing).toMatch(/Health & Fitness/);
  });

  it('keeps the short descriptions within store limits', () => {
    const short = /Android short description \(80 chars\) \| (.+?) \|/.exec(listing)![1]!;
    const sub = /iOS subtitle \(30 chars\) \| (.+?) \|/.exec(listing)![1]!;
    expect(short.length).toBeLessThanOrEqual(80);
    expect(sub.length).toBeLessThanOrEqual(30);
    const keywords = /## Keywords[^\n]*\n`([^`]+)`/.exec(listing)![1]!;
    expect(keywords.length).toBeLessThanOrEqual(100);
  });
});
