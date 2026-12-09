/** Turns a Summary into one A4 page of HTML for printing to PDF. Every user string is escaped. */
import { layoutChart, CHART } from '@/features/insights/chartGeometry';
import {
  BACK_ONLY_REGIONS,
  MAP_HEIGHT,
  MAP_WIDTH,
  SILHOUETTE,
  outlineSpotsFor,
  type BodyView,
} from '@/features/pain/bodyMapLayout';
import { formatDate, formatDayLong } from '@/lib/dates';
import { colors } from '@/ui/tokens';

import type { Summary } from './summary';

export function esc(s: string | number | null | undefined): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const INK = colors.ink;
const MUTED = colors.muted;
const TEAL = colors.teal;
const BROWN = colors.movedDeep;
const FILL = colors.keptSoft;
const LINE = colors.controlBorder;
const WHITE = colors.surface;

/** Long notes are shortened on the page so it stays one page; the full text stays in the app. */
const short = (t: string, n = 70) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);

const more = (n: number) => (n > 0 ? `<li class="more">and ${n} more in the app</li>` : '');

function list(items: string[], moreCount: number, empty: string): string {
  if (items.length === 0) return `<p class="empty">${esc(empty)}</p>`;
  return `<ul>${items.map((i) => `<li>${i}</li>`).join('')}${more(moreCount)}</ul>`;
}

function silhouette(): string {
  return SILHOUETTE.map((s) => {
    const a = `fill="${FILL}" stroke="${LINE}" stroke-width="2"`;
    if (s.kind === 'circle') return `<circle cx="${s.cx}" cy="${s.cy}" r="${s.r}" ${a}/>`;
    if (s.kind === 'rect')
      return `<rect x="${s.x}" y="${s.y}" width="${s.width}" height="${s.height}" rx="${s.rx}" ${a}/>`;
    return `<ellipse cx="${s.cx}" cy="${s.cy}" rx="${s.rx}" ry="${s.ry}" ${a}/>`;
  }).join('');
}

/** Both figures show counts as numbers in circles, so they read in black and white. */
function painMap(s: Summary): string {
  const counts = new Map(s.pain.regions.map((r) => [r.region, r.count]));
  const back = new Set<string>(BACK_ONLY_REGIONS);
  const fig = (view: BodyView, title: string) => {
    const dots = outlineSpotsFor(view)
      .filter((sp) => (view === 'back' ? back.has(sp.region) : !back.has(sp.region)))
      .filter((sp) => counts.has(sp.region))
      .map((sp) => {
        const c = counts.get(sp.region)!;
        return `<circle cx="${sp.x}" cy="${sp.y}" r="22" fill="${TEAL}"/><text x="${sp.x}" y="${sp.y + 8}" font-size="24" font-weight="700" fill="${WHITE}" text-anchor="middle">${c}</text>`;
      })
      .join('');
    return `<figure><svg viewBox="0 0 ${MAP_WIDTH} ${MAP_HEIGHT}" width="78" aria-label="${esc(title)}">${silhouette()}${dots}</svg><figcaption>${esc(title)}</figcaption></figure>`;
  };
  return `<div class="maps">${fig('front', 'Front')}${fig('back', 'Back')}</div>`;
}

function chart(s: Summary): string {
  const L = layoutChart(s.series);
  const { w, h, left, right } = CHART;
  const poly = (r: { x: number; y: number }[], extra: string) =>
    `<polyline points="${r.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}" fill="none" ${extra} stroke-width="2"/>`;
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-height:42mm" aria-label="Pain and energy, last 30 days">
${L.gridY.map((g) => `<line x1="${left}" x2="${w - right}" y1="${g.y}" y2="${g.y}" stroke="${LINE}" stroke-width="1"/><text x="${left - 5}" y="${g.y + 4}" font-size="11" fill="${MUTED}" text-anchor="end">${g.value}</text>`).join('')}
${L.labels.map((l) => `<text x="${l.x.toFixed(1)}" y="${h - 8}" font-size="11" fill="${MUTED}" text-anchor="middle">${esc(l.text)}</text>`).join('')}
${L.energyRuns.map((r) => poly(r, `stroke="${BROWN}" stroke-dasharray="6 4"`)).join('')}
${L.painRuns.map((r) => poly(r, `stroke="${TEAL}"`)).join('')}
${L.energy.map((p) => (p ? `<rect x="${(p.x - 3).toFixed(1)}" y="${(p.y - 3).toFixed(1)}" width="6" height="6" fill="${WHITE}" stroke="${BROWN}" stroke-width="1.5"/>` : '')).join('')}
${L.pain.map((p) => (p ? `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="${TEAL}"/>` : '')).join('')}
</svg>`;
}

const row = (label: string, value: string) =>
  `<div class="id"><span class="k">${esc(label)}</span><span class="v">${value}</span></div>`;

export function summaryToHtml(s: Summary): string {
  const dob = s.dateOfBirth ? esc(formatDate(s.dateOfBirth)) : 'Not added';
  const emergency = s.emergency
    ? `${esc(s.emergency.name)}${s.emergency.relationship ? ` (${esc(s.emergency.relationship)})` : ''}, ${esc(s.emergency.phone)}`
    : 'Not added';

  const conditions = list(
    s.conditions.shown.map(
      (c) =>
        `<b>${esc(c.name)}</b> <span class="tag">${c.kind === 'mental' ? 'Mental' : 'Physical'}</span>${c.sinceYear ? ` since ${esc(c.sinceYear)}` : ''}${c.note ? `<br><span class="sub">${esc(short(c.note))}</span>` : ''}`,
    ),
    s.conditions.more,
    'None added yet.',
  );
  const meds = list(
    s.medications.shown.map(
      (m) =>
        `<b>${esc(m.name)}</b>${m.dose ? `, ${esc(m.dose)}` : ''}${m.scheduleNote ? `, ${esc(m.scheduleNote)}` : ''}${m.prescriber ? ` <span class="sub">(prescribed by ${esc(m.prescriber)})</span>` : ''}`,
    ),
    s.medications.more,
    'None added yet.',
  );
  const allergies = list(
    s.allergies.shown.map(
      (a) => `<b>${esc(a.substance)}</b>${a.reaction ? `: ${esc(a.reaction)}` : ''}`,
    ),
    s.allergies.more,
    'None added yet.',
  );
  const team = list(
    s.clinicians.shown.map(
      (c) =>
        `<b>${esc(c.name)}</b>${c.speciality ? `, ${esc(c.speciality)}` : ''}${c.practice ? `<br><span class="sub">${esc(c.practice)}${c.phone ? `, ${esc(c.phone)}` : ''}</span>` : c.phone ? `<br><span class="sub">${esc(c.phone)}</span>` : ''}`,
    ),
    s.clinicians.more,
    'None added yet.',
  );
  const patterns = s.patterns.length
    ? `<ol>${s.patterns.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>`
    : '<p class="empty">Not enough entries yet to point out a pattern.</p>';
  const questions = s.questions.shown.length
    ? `<ol>${s.questions.shown.map((q) => `<li>${esc(q)}</li>`).join('')}${more(s.questions.more)}</ol>`
    : '<div class="lines"><i></i><i></i><i></i></div>';
  const painLine = s.pain.entries
    ? `${s.pain.entries} entries on ${s.pain.days} days, highest ${s.pain.highest}/10.`
    : 'No pain entries in the last 30 days.';

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Health summary</title>
<style>
@page { size: A4; margin: 11mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: -apple-system, "Helvetica Neue", Arial, sans-serif; color: ${INK}; font-size: 8.5pt; line-height: 1.25; }
h1 { font-size: 17pt; margin: 0; }
h2 { font-size: 10pt; margin: 0 0 3px; color: ${TEAL}; text-transform: uppercase; letter-spacing: .04em; }
header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid ${TEAL}; padding-bottom: 4px; margin-bottom: 6px; }
header .date { color: ${MUTED}; }
.ids { display: grid; grid-template-columns: 1fr 1fr 1.4fr; gap: 6px; margin-bottom: 6px; }
.id .k { display: block; color: ${MUTED}; font-size: 7.5pt; text-transform: uppercase; }
.id .v { font-weight: 700; }
.cols { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 14px; }
section { break-inside: avoid; margin-bottom: 6px; }
ul, ol { margin: 0; padding-left: 14px; }
ul { list-style: none; padding-left: 0; }
li { margin-bottom: 2px; }
li.more, .empty, .sub { color: ${MUTED}; }
.tag { border: 1px solid ${MUTED}; border-radius: 8px; padding: 0 5px; font-size: 7.5pt; }
.maps { display: flex; gap: 10px; }
figure { margin: 0; text-align: center; }
figcaption { font-size: 7.5pt; color: ${MUTED}; }
.legend { color: ${MUTED}; font-size: 7.5pt; }
.lines i { display: block; border-bottom: 1px solid ${LINE}; height: 16px; }
footer { margin-top: 6px; border-top: 1px solid ${LINE}; padding-top: 3px; color: ${MUTED}; font-size: 7.5pt; }
</style></head><body>
<header><h1>${s.name ? `Health summary: ${esc(s.name)}` : 'Health summary'}</h1><span class="date">${esc(formatDayLong(s.today))}</span></header>
<div class="ids">${row('Date of birth', dob)}${row('Emergency contact', emergency)}${row('Allergies', s.allergies.shown.length ? esc(s.allergies.shown.map((a) => a.substance).join(', ') + (s.allergies.more ? ` and ${s.allergies.more} more` : '')) : 'None added yet')}</div>
<div class="cols">
<div>
<section><h2>Conditions</h2>${conditions}</section>
<section><h2>Medication</h2>${meds}</section>
</div>
<div>
<section><h2>Allergies</h2>${allergies}</section>
<section><h2>Care team</h2>${team}</section>
<section><h2>Pain, last 30 days</h2><p style="margin:0 0 3px">${esc(painLine)} Numbers show how many entries.</p>${painMap(s)}</section>
</div>
</div>
<div class="cols">
<section><h2>Pain and energy</h2>${chart(s)}<div class="legend">Solid line with circles: pain (worst each day). Dashed line with squares: energy (1 to 5, drawn at twice its value). Gaps mean not logged.</div></section>
<div>
<section><h2>Top patterns noticed</h2>${patterns}</section>
<section><h2>Questions to ask</h2>${questions}</section>
</div>
</div>
<footer>Prepared by the patient from their own records in Lumen. Observations only: this is not a medical record, a diagnosis or medical advice.</footer>
</body></html>`;
}
