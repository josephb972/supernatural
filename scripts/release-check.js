#!/usr/bin/env node
/**
 * Lists everything that still blocks a store release. Not part of CI (these are decisions for a
 * person, not bugs). Run: npm run release:check
 */
const fs = require('node:fs');
const crypto = require('node:crypto');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, p))).digest('hex');
const blockers = [];

const app = JSON.parse(read('app.json')).expo;
const eas = JSON.parse(read('eas.json'));

if (/example/i.test(app.android.package)) blockers.push(`Android package is a placeholder (${app.android.package}). Choose your own id.`);
if (/example/i.test(app.ios.bundleIdentifier)) blockers.push(`iOS bundle identifier is a placeholder (${app.ios.bundleIdentifier}).`);
if (/REPLACE/.test(JSON.stringify(eas.submit))) blockers.push('eas.json still has REPLACE_ values (App Store Connect app id).');

const TEMPLATE = new Set([
  '7a667804bb80a6a424a5daf18a2599c4f32237cf06fe78fc0de45dbb09e0eccf',
  '27b060a757a29038c9618586baa0ba3894dbe60d084c6059df497ff429c2d92f',
  '9e3d0315a33c6799de601dd34cd8bf8cc3a8d16f3bf75592baec2ceb7240b391',
]);
for (const f of ['icon.png', 'splash-icon.png', 'android-icon-foreground.png']) {
  if (TEMPLATE.has(sha(`assets/images/${f}`))) blockers.push(`assets/images/${f} is still the Expo template image.`);
}

for (const f of fs.readdirSync(path.join(root, 'docs/release'))) {
  const text = read(`docs/release/${f}`);
  const brackets = text.match(/\[[A-Z][^\]\n]{2,40}\]/g);
  if (brackets) blockers.push(`docs/release/${f} still has placeholders: ${[...new Set(brackets)].slice(0, 4).join(', ')}`);
}
if (/\[[A-Za-z][^\]\n]{2,40}\]/.test(read('docs/privacy-policy.md'))) blockers.push('docs/privacy-policy.md still has [bracketed] items to fill in.');

const checklist = read('docs/release/go-no-go.md');
const unticked = (checklist.match(/^- \[ \] \*\*BLOCKER\*\*/gm) || []).length;
if (unticked) blockers.push(`${unticked} BLOCKER item(s) in docs/release/go-no-go.md are not ticked.`);

if (blockers.length === 0) {
  console.log('No blockers found by this script. A person must still read docs/release/go-no-go.md.');
} else {
  console.log(`NO-GO: ${blockers.length} blocker(s)\n`);
  for (const b of blockers) console.log(`  - ${b}`);
  process.exitCode = 1;
}
