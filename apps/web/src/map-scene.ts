/**
 * The storybook scene behind the end-of-game map (#179). An illustration, not geographic data:
 * every position is fixed here (nothing is random at render time), so the map looks the same each
 * time. Districts sit roughly like Durham: the Eno and North Durham at the top, Duke in the west,
 * Downtown in the middle, Hayti and RTP in the south, East Durham on the east edge.
 */
export const SCENE = { width: 800, height: 600 };

export interface Area {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

// biome-ignore format: fixed scenery positions, kept compact
export const AREAS: readonly Area[] = [
  { id: "the-eno", x: 20, y: 60, w: 200, h: 110 },
  { id: "north-durham", x: 240, y: 60, w: 200, h: 110 },
  { id: "east-durham", x: 640, y: 90, w: 140, h: 150 },
  { id: "duke", x: 20, y: 190, w: 170, h: 160 },
  { id: "trinity-park", x: 210, y: 190, w: 150, h: 120 },
  { id: "walltown", x: 380, y: 190, w: 110, h: 120 },
  { id: "brightleaf", x: 500, y: 180, w: 120, h: 120 },
  { id: "american-tobacco", x: 640, y: 260, w: 140, h: 160 },
  { id: "downtown", x: 380, y: 320, w: 240, h: 140 },
  { id: "transit", x: 210, y: 330, w: 150, h: 100 },
  { id: "old-west-durham", x: 20, y: 370, w: 170, h: 120 },
  { id: "forest-hills", x: 210, y: 450, w: 150, h: 110 },
  { id: "hayti", x: 380, y: 475, w: 240, h: 115 },
  { id: "rtp", x: 640, y: 440, w: 140, h: 130 },
];

/** Roads and water, as SVG paths. */
export const ROADS = {
  river: "M0 38C120 52 220 24 340 40S600 56 800 34",
  creek: "M205 170C198 230 214 300 200 380S214 470 205 600",
  freeway: "M0 362C200 352 330 300 470 308S700 252 800 232",
  mainStreet: "M470 0C474 120 466 240 474 320S470 460 476 600",
  rail: "M0 500C180 486 300 520 440 466S640 420 800 430",
};
/** The lake sits between North Durham and East Durham. */
export const LAKE = { cx: 540, cy: 118, rx: 62, ry: 34 };

/** Trees (x, y) and little generic houses (x, y), placed in the gaps and the corners of districts. */
// biome-ignore format: fixed scenery positions, kept compact
export const TREES: readonly (readonly [number, number])[] = [
  [8, 150], [226, 120], [450, 88], [610, 170], [455, 250], [372, 300], [198, 368], [8, 340],
  [624, 330], [630, 470], [8, 520], [196, 520], [366, 540], [628, 590], [100, 585], [440, 590],
  [772, 60], [610, 75], [236, 180], [498, 306], [764, 250], [370, 460], [190, 440], [20, 30],
];
// biome-ignore format: fixed scenery positions, kept compact
export const HOUSES: readonly (readonly [number, number])[] = [
  [170, 330], [345, 288], [596, 440], [180, 478], [350, 420], [605, 300], [418, 168],
  [768, 430], [30, 480], [120, 170],
];

/** Fixed tilts, in degrees, handed out in turn so no two neighbours lean the same way. */
export const TILTS = [-4, 3, -2, 5, -5, 2] as const;

export interface Spot {
  x: number;
  y: number;
  /** The sticker's width; its height is three quarters of that. */
  w: number;
}

/** Where `n` stickers go in an area: centred under its name ribbon, in rows of up to four. */
export function spots(area: Area, n: number): Spot[] {
  const cols = n <= 1 ? 1 : area.w / area.h > 1.8 ? Math.min(n, 4) : 2;
  const rows = Math.ceil(n / cols);
  const w = Math.min(70, (area.w - 16) / cols - 6, (area.h - 40) / rows / 0.75 - 14);
  return Array.from({ length: n }, (_, i) => {
    const inRow = i >= (rows - 1) * cols ? n - (rows - 1) * cols : cols;
    const col = i % cols;
    const slot = (area.w - 12) / inRow;
    return {
      w,
      x: area.x + 6 + slot * (col + 0.5),
      y: area.y + 30 + ((area.h - 30) / rows) * (Math.floor(i / cols) + 0.5) + 2,
    };
  });
}
