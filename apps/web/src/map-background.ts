/**
 * The background layer for both Durham maps (#244): roads, creeks and trails drawn behind the
 * districts. It is an illustration, not survey data: hand-simplified, by eye, from public maps, and
 * only the positions relative to Downtown are meant to be right. There are two frames because the
 * end-of-game scene (`map-scene.ts`, 800 by 600) and the in-game panel (`map-data.ts`, 520 by 870)
 * lay the districts out differently. Every line runs through the gaps between tiles, so it is
 * mostly seen between districts and never under a pin.
 */

export type FeatureKind = "highway" | "loop" | "water" | "trail";

export interface Shield {
  /** The number on the route shield. */
  label: string;
  x: number;
  y: number;
}

export interface Feature {
  /** Gives the test id `map-bg-<id>`. */
  id: string;
  /** The name the legend uses. */
  name: string;
  kind: FeatureKind;
  d: string;
  /** A small nudge, so a trail can run alongside its creek. */
  shift?: readonly [number, number];
  shield?: Shield;
}

/** Colours for a route shield: ink on warm cream (checked in the tests). Original art, no DOT marks. */
export const SHIELD = { fill: "#fff1cf", ink: "#1c1c18", edge: "#8a5a14" };

/** The legend, in the order it is read. Both frames draw the same eight features. */
export const LEGEND: readonly { id: string; name: string; kind: FeatureKind }[] = [
  { id: "nc-147", name: "NC 147 (Durham Freeway)", kind: "highway" },
  { id: "i-85", name: "I-85", kind: "highway" },
  { id: "us-15-501", name: "US 15-501", kind: "highway" },
  { id: "downtown-loop", name: "Downtown loop", kind: "loop" },
  { id: "eno-river", name: "Eno River", kind: "water" },
  { id: "ellerbe-creek", name: "Ellerbe Creek", kind: "water" },
  { id: "ellerbe-creek-trail", name: "Ellerbe Creek Trail", kind: "trail" },
  { id: "american-tobacco-trail", name: "American Tobacco Trail", kind: "trail" },
];

/** The in-game panel (MapPanel, 520 by 870): the gaps between the three columns of tiles. */
export const PANEL_BACKGROUND: readonly Feature[] = [
  {
    id: "nc-147",
    name: "NC 147",
    kind: "highway",
    d: "M520 850L382 850Q360 850 360 828L360 628Q360 606 338 606L214 606Q192 606 192 584L192 492Q192 480 203 480",
    shield: { label: "147", x: 192, y: 545 },
  },
  {
    id: "i-85",
    name: "I-85",
    kind: "highway",
    d: "M0 141L190 141C200 141 202 151 212 151L348 151C380 151 420 100 520 52",
    shield: { label: "85", x: 440, y: 92 },
  },
  {
    id: "us-15-501",
    name: "US 15-501",
    kind: "highway",
    d: "M0 858L158 858Q172 858 172 844L172 297Q172 283 186 283L348 283C400 283 450 230 520 196",
    shield: { label: "15", x: 172, y: 760 },
  },
  {
    id: "downtown-loop",
    name: "Downtown loop",
    kind: "loop",
    d: "M217 417L343 417Q357 417 357 431L357 585Q357 599 343 599L217 599Q203 599 203 585L203 431Q203 417 217 417Z",
  },
  {
    id: "eno-river",
    name: "Eno River",
    kind: "water",
    d: "M0 8C70 3 140 6 185 20C200 60 182 100 186 141",
  },
  {
    id: "ellerbe-creek",
    name: "Ellerbe Creek",
    kind: "water",
    d: "M215 8C260 14 330 10 360 30C366 80 356 130 362 200C370 250 440 260 520 250",
  },
  {
    id: "ellerbe-creek-trail",
    name: "Ellerbe Creek Trail",
    kind: "trail",
    d: "M215 8C260 14 330 10 360 30C366 80 356 130 362 200C370 250 440 260 520 250",
    shift: [8, 8],
  },
  {
    id: "american-tobacco-trail",
    name: "American Tobacco Trail",
    kind: "trail",
    d: "M262 782C262 810 300 830 346 866",
  },
];

/** The end-of-game scene (BuildsMap, 800 by 600). */
export const SCENE_BACKGROUND: readonly Feature[] = [
  {
    id: "nc-147",
    name: "NC 147",
    kind: "highway",
    d: "M633 600L633 528L633 482Q633 470 621 470L378 470Q366 470 366 458L366 400",
    shield: { label: "147", x: 633, y: 505 },
  },
  {
    id: "i-85",
    name: "I-85",
    kind: "highway",
    d: "M0 184L620 184Q630 184 630 174L630 74Q630 62 642 62L800 62",
    shield: { label: "85", x: 560, y: 184 },
  },
  {
    id: "us-15-501",
    name: "US 15-501",
    kind: "highway",
    d: "M200 600L200 196Q200 180 216 180Q230 180 230 166L230 62Q230 50 242 50L440 50C520 50 640 40 800 14",
    shield: { label: "15", x: 200, y: 280 },
  },
  {
    id: "downtown-loop",
    name: "Downtown loop",
    kind: "loop",
    d: "M396 315L604 315Q626 315 626 337L626 441Q626 463 604 463L396 463Q374 463 374 441L374 337Q374 315 396 315Z",
  },
  {
    id: "eno-river",
    name: "Eno River",
    kind: "water",
    d: "M0 22C60 44 140 12 222 30",
  },
  {
    id: "ellerbe-creek",
    name: "Ellerbe Creek",
    kind: "water",
    d: "M300 12C380 10 440 40 452 90C458 130 480 165 500 200C530 235 590 255 640 262S760 262 800 250",
  },
  {
    id: "ellerbe-creek-trail",
    name: "Ellerbe Creek Trail",
    kind: "trail",
    d: "M300 12C380 10 440 40 452 90C458 130 480 165 500 200C530 235 590 255 640 262S760 262 800 250",
    shift: [8, 6],
  },
  {
    id: "american-tobacco-trail",
    name: "American Tobacco Trail",
    kind: "trail",
    d: "M370 478L370 584Q370 596 384 596L800 596",
  },
];
