import type { BodyRegion } from '@/db/models';

export type BodyView = 'front' | 'back';

export const MAP_WIDTH = 300;
export const MAP_HEIGHT = 612;

/** Smallest tappable marker. Same as the design-system touch minimum. */
export const MARKER = 48;

/** Zoom steps of the map. At 2x, a 48 dp target covers only 24 units of the drawing. */
export const ZOOM_LEVELS = [1, 2, 3] as const;
/** Small areas next to bigger ones (wrist, ribs) only get a target from this zoom on. */
export const DETAIL_ZOOM = 2;

export interface Spot {
  region: BodyRegion;
  /** Centre of the tap target in map coordinates. */
  x: number;
  y: number;
  /** Optional wider target for big areas (chest, back). Never smaller than MARKER. */
  w?: number;
  /** Only offered at this zoom or closer. Default 1 (always). */
  minZoom?: number;
}

const CX = MAP_WIDTH / 2;
const L = 80; // person's side offsets from the centre line
const OUT = 112;

/**
 * Left/right are the person's own. Seen from the front, their left is on the viewer's right;
 * seen from the back, their left is on the viewer's left.
 */
function sided(part: string, view: BodyView, y: number, dx: number): Spot[] {
  const leftX = view === 'front' ? CX + dx : CX - dx;
  const rightX = view === 'front' ? CX - dx : CX + dx;
  return [
    { region: `${part}_left` as BodyRegion, x: leftX, y },
    { region: `${part}_right` as BodyRegion, x: rightX, y },
  ];
}

/**
 * Positions on the simple outline drawn in the one-page PDF summary (see `SILHOUETTE`).
 * The app's own map uses the body drawings instead: see `spotsFor`.
 */
export function outlineSpotsFor(view: BodyView): Spot[] {
  const common: Spot[] = [
    { region: 'head', x: CX, y: 28 },
    { region: 'neck', x: CX, y: 128 },
    ...sided('shoulder', view, 140, L),
    ...sided('arm', view, 205, OUT),
    ...sided('hand', view, 290, OUT + 8),
    ...sided('hip', view, 300, 40),
    ...sided('thigh', view, 366, 38),
    ...sided('knee', view, 420, 38),
    ...sided('leg', view, 474, 36),
    ...sided('ankle', view, 526, 34),
    ...sided('foot', view, 578, 34),
  ];
  return view === 'front'
    ? [
        ...common,
        { region: 'jaw', x: CX, y: 78 },
        { region: 'chest', x: CX, y: 190, w: 96 },
        { region: 'abdomen', x: CX, y: 248, w: 96 },
      ]
    : [
        ...common,
        { region: 'upper_back', x: CX, y: 190, w: 96 },
        { region: 'lower_back', x: CX, y: 248, w: 96 },
      ];
}

/** A part that comes as a left and a right region, e.g. `knee` is `knee_left` and `knee_right`. */
type ImagePart =
  | 'shoulder'
  | 'upper_arm'
  | 'elbow'
  | 'forearm'
  | 'hand'
  | 'wrist'
  | 'ribs'
  | 'chest'
  | 'hip'
  | 'buttock'
  | 'thigh'
  | 'hamstring'
  | 'knee'
  | 'shin'
  | 'calf'
  | 'ankle'
  | 'foot';

/**
 * Positions on the neutral body drawings (`assets/body/neutral-front.webp` and `neutral-back.webp`).
 * Both drawings are cropped to the same 300 x 612 map, so these numbers are measured on the
 * pictures themselves. Each part is [y, distance from the centre line]. The front and back
 * drawings differ (thighs sit closer together from behind), so they have their own tables.
 * A test checks that no two 48 dp targets overlap. If the artwork is ever redrawn, re-measure
 * these and nothing else needs to change.
 */
const IMAGE_PARTS: Record<BodyView, Partial<Record<ImagePart, readonly [number, number]>>> = {
  front: {
    shoulder: [136, 68],
    chest: [184, 30],
    upper_arm: [184, 80],
    elbow: [232, 86],
    forearm: [280, 98],
    hand: [336, 96],
    wrist: [304, 97],
    ribs: [214, 50],
    hip: [284, 48],
    thigh: [348, 37],
    knee: [420, 38],
    shin: [478, 34],
    ankle: [540, 27],
    foot: [588, 35],
  },
  back: {
    shoulder: [136, 68],
    upper_arm: [184, 78],
    elbow: [232, 84],
    forearm: [280, 94],
    hand: [336, 94],
    wrist: [304, 95],
    ribs: [214, 50],
    buttock: [292, 40],
    hamstring: [372, 27],
    knee: [437, 27],
    calf: [490, 30],
    ankle: [540, 26],
    foot: [588, 36],
  },
};

/** Tap targets on the body drawings. Left/right are the person's own, as in `sided`. */
export function spotsFor(view: BodyView, zoom: number = 1): Spot[] {
  const parts = IMAGE_PARTS[view];
  const pairs = (Object.keys(parts) as ImagePart[]).flatMap((part) => {
    const [y, dx] = parts[part]!;
    const minZoom = DETAIL_PARTS.has(part) ? DETAIL_ZOOM : undefined;
    return sided(part, view, y, dx).map((sp) => (minZoom ? { ...sp, minZoom } : sp));
  });
  return withMidline(view, pairs).filter((sp) => (sp.minZoom ?? 1) <= zoom);
}

const DETAIL_PARTS: ReadonlySet<ImagePart> = new Set<ImagePart>(['wrist', 'ribs']);

function withMidline(view: BodyView, pairs: Spot[]): Spot[] {
  return view === 'front'
    ? [
        { region: 'head', x: CX, y: 32 },
        { region: 'jaw', x: CX, y: 80 },
        { region: 'neck', x: CX, y: 128 },
        { region: 'abdomen', x: CX, y: 232, w: 84 },
        { region: 'pelvis', x: CX, y: 284 },
        ...pairs,
      ]
    : [
        { region: 'head', x: CX, y: 32 },
        { region: 'neck', x: CX, y: 100 },
        { region: 'upper_back', x: CX, y: 186, w: 84 },
        { region: 'lower_back', x: CX, y: 240, w: 84 },
        ...pairs,
      ];
}

/** The simple body outline, as data so the screen and the PDF draw the same figure. */
export type Shape =
  | { kind: 'circle'; cx: number; cy: number; r: number }
  | { kind: 'rect'; x: number; y: number; width: number; height: number; rx: number }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number };

export const SILHOUETTE: readonly Shape[] = [
  { kind: 'circle', cx: 150, cy: 30, r: 28 },
  { kind: 'rect', x: 134, y: 56, width: 32, height: 60, rx: 10 },
  { kind: 'rect', x: 72, y: 112, width: 156, height: 200, rx: 44 },
  { kind: 'rect', x: 38, y: 124, width: 36, height: 180, rx: 18 },
  { kind: 'rect', x: 226, y: 124, width: 36, height: 180, rx: 18 },
  { kind: 'rect', x: 96, y: 300, width: 50, height: 250, rx: 24 },
  { kind: 'rect', x: 154, y: 300, width: 50, height: 250, rx: 24 },
  { kind: 'ellipse', cx: 116, cy: 580, rx: 24, ry: 14 },
  { kind: 'ellipse', cx: 184, cy: 580, rx: 24, ry: 14 },
];

/** Regions only drawn on the back view in the PDF map; the rest are drawn once on the front. */
export const BACK_ONLY_REGIONS = ['upper_back', 'lower_back'] as const;
