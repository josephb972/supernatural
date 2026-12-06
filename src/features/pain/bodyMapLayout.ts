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
