import type { BodyRegion } from '@/db/models';

export type BodyView = 'front' | 'back';

export const MAP_WIDTH = 300;
export const MAP_HEIGHT = 612;

/** Smallest tappable marker. Same as the design-system touch minimum. */
export const MARKER = 48;

export interface Spot {
  region: BodyRegion;
  /** Centre of the tap target in map coordinates. */
  x: number;
  y: number;
  /** Optional wider target for big areas (chest, back). Never smaller than MARKER. */
  w?: number;
}

const CX = MAP_WIDTH / 2;
const L = 80; // person's side offsets from the centre line
const OUT = 112;

/**
 * Left/right are the person's own. Seen from the front, their left is on the viewer's right;
 * seen from the back, their left is on the viewer's left.
 */
function sided(
  part: 'shoulder' | 'arm' | 'hand' | 'hip' | 'thigh' | 'knee' | 'leg' | 'ankle' | 'foot',
  view: BodyView,
  y: number,
  dx: number,
): Spot[] {
  const leftX = view === 'front' ? CX + dx : CX - dx;
  const rightX = view === 'front' ? CX - dx : CX + dx;
  return [
    { region: `${part}_left` as BodyRegion, x: leftX, y },
    { region: `${part}_right` as BodyRegion, x: rightX, y },
  ];
}

export function spotsFor(view: BodyView): Spot[] {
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
