import { isComplete } from "./card";
import type { View } from "./types";

/**
 * The Durham map (#62, #163, #242): an illustration, not geographic data. x runs west to east and
 * y north to south, roughly like the city. West column: the Eno at the top, then Duke and Old West
 * Durham, with Brightleaf level with Downtown, Durham Station below it and Forest Hills at the
 * south-west. Middle column: North Durham, Walltown and Trinity Park above Downtown, with
 * American Tobacco directly south of it. East column: East Durham beside Downtown, Hayti to the
 * south-east and RTP at the bottom. Landmark and Icon pins sit near the places they are named for.
 */
export const MAP_SIZE = { width: 520, height: 870 };

export interface Tile {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A drawing for a pin; each is a few strokes in a 16 by 16 box. */
export type Glyph =
  | "tower"
  | "dome"
  | "hall"
  | "field"
  | "tree"
  | "bridge"
  | "clock"
  | "stack"
  | "arch"
  | "bull"
  | "stage"
  | "cross";

export interface Pin {
  /** The Landmark or Icon card id in `content/durham.json`. */
  card: string;
  /** The card's name, as the map labels it. */
  name: string;
  /** The district it is pinned in, near where it really is. */
  district: string;
  x: number;
  y: number;
  glyph: Glyph;
}

const TILE_W = 140;
const PIN_STEP = 66;
/** Where each district sits (its top-left corner), and the pins in it: card id, name and drawing. */
const PLACES: readonly {
  id: string;
  pins: readonly (readonly [card: string, name: string, glyph: Glyph])[];
}[] = [
  {
    id: "the-eno",
    pins: [
      ["eno-river-state-park", "Eno River State Park", "tree"],
      ["eno-river-footbridge", "Eno River Footbridge", "bridge"],
    ],
  },
  {
    id: "north-durham",
    pins: [
      ["duke-homestead", "Duke Homestead", "hall"],
      ["stagville", "Stagville", "hall"],
    ],
  },
  {
    id: "duke",
    pins: [
      ["duke-chapel", "Duke Chapel", "tower"],
      ["cameron-indoor-stadium", "Cameron Indoor Stadium", "dome"],
      ["sarah-p-duke-gardens", "Sarah P. Duke Gardens", "tree"],
      ["duke-lemur-center", "Duke Lemur Center", "tree"],
    ],
  },
  {
    id: "trinity-park",
    pins: [
      ["museum-of-life-and-science", "Museum of Life and Science", "dome"],
      ["durham-central-park", "Durham Central Park", "tree"],
    ],
  },
  {
    id: "east-durham",
    pins: [
      ["golden-belt", "Golden Belt", "stack"],
      ["rock-quarry-park", "Rock Quarry Park", "tree"],
    ],
  },
  {
    id: "walltown",
    pins: [["the-water-tower", "The Water Tower", "tower"]],
  },
  {
    id: "downtown",
    pins: [
      ["durham-county-courthouse", "Durham County Courthouse", "hall"],
      ["carolina-theatre", "Carolina Theatre", "stage"],
      ["durham-farmers-market", "Durham Farmers' Market", "hall"],
      ["hill-building", "Hill Building", "tower"],
    ],
  },
  {
    id: "brightleaf",
    pins: [
      ["old-bull-durham-factory", "Old Bull Durham Factory", "stack"],
      ["major-the-bull", "Major the Bull", "bull"],
    ],
  },
  {
    id: "old-west-durham",
    pins: [
      ["erwin-mill", "Erwin Mill", "stack"],
      ["maplewood-cemetery", "Maplewood Cemetery", "cross"],
    ],
  },
  {
    id: "transit",
    pins: [["durham-station-clock", "Durham Station Clock", "clock"]],
  },
  {
    id: "american-tobacco",
    pins: [
      ["dbap", "DBAP", "field"],
      ["dpac", "DPAC", "stage"],
      ["the-smokestack", "The Smokestack", "stack"],
    ],
  },
  {
    id: "forest-hills",
    pins: [["bennett-place", "Bennett Place", "hall"]],
  },
  {
    id: "hayti",
    pins: [
      ["hayti-heritage-center", "Hayti Heritage Center", "hall"],
      ["hayti-gateway", "Hayti Gateway", "arch"],
      ["pauli-murray-center", "Pauli Murray Center", "hall"],
      ["durham-athletic-park", "Durham Athletic Park", "field"],
    ],
  },
  {
    id: "rtp",
    pins: [],
  },
];

/**
 * Three columns, west to east, each stacked north to south from its own start. A number in `ids`
 * leaves that much extra space before the next tile.
 */
const COLUMNS: readonly { x: number; y: number; ids: readonly (string | number)[] }[] = [
  {
    x: 20,
    y: 20,
    ids: ["the-eno", "duke", "old-west-durham", "brightleaf", "transit", "forest-hills"],
  },
  {
    x: 210,
    y: 30,
    ids: ["north-durham", "walltown", "trinity-park", "downtown", "american-tobacco"],
  },
  { x: 370, y: 380, ids: ["east-durham", 52, "hayti", "rtp"] },
];
const ROW = 54;
const GAP = 22;
const heightOf = (p: (typeof PLACES)[number]) =>
  Math.max(72, 56 + Math.ceil(p.pins.length / 2) * ROW);

export const TILES: readonly Tile[] = COLUMNS.flatMap((col) => {
  let y = col.y;
  return col.ids.flatMap((id) => {
    if (typeof id === "number") {
      y += id;
      return [];
    }
    const place = PLACES.find((p) => p.id === id) as (typeof PLACES)[number];
    const tile = { id, x: col.x, y, w: TILE_W, h: heightOf(place) };
    y += tile.h + GAP;
    return [tile];
  });
});

/** One pin for each Landmark and Icon card, named on the map as the card names it. */
export const PINS: readonly Pin[] = PLACES.flatMap((p) => {
  const t = TILES.find((x) => x.id === p.id) as Tile;
  const cols = Math.min(p.pins.length, 2);
  const rows = Math.ceil(p.pins.length / cols);
  return p.pins.map(([card, name, glyph], i) => ({
    card,
    name,
    district: p.id,
    glyph,
    x: t.x + t.w / 2 + ((i % cols) - (cols - 1) / 2) * PIN_STEP,
    y: t.y + t.h - 40 - (rows - 1 - Math.floor(i / cols)) * ROW,
  }));
});

export interface Holder {
  player: string;
  have: number;
  size: number;
  /** A complete set by the engine's rule (§3.5): enough cards and at least one property. */
  full: boolean;
}

/**
 * Who has cards in each district, from public tableaux only. A player with several sets of a
 * district is shown by their best: a complete one, else the one with the most cards. Complete
 * holders come first, then the most cards.
 */
export function districtHolders(view: View): Record<string, Holder[]> {
  const out: Record<string, Holder[]> = {};
  for (const p of view.players) {
    const best = new Map<string, Holder>();
    for (const set of p.tableau) {
      const mine: Holder = {
        player: p.id,
        have: set.cards.length,
        size: view.districts[set.district]?.setSize ?? 0,
        full: isComplete(set, view),
      };
      const was = best.get(set.district);
      if (!was || (mine.full && !was.full) || (mine.full === was.full && mine.have > was.have))
        best.set(set.district, mine);
    }
    for (const [district, holder] of best) out[district] = [...(out[district] ?? []), holder];
  }
  for (const list of Object.values(out))
    list.sort((a, b) => Number(b.full) - Number(a.full) || b.have - a.have);
  return out;
}

/** The text for one holder: "Ana 2/3", or "Ana complete". */
export const holderText = (h: Holder, name: string) =>
  `${name} ${h.full ? "complete" : `${h.have}/${h.size}`}`;

/** The Landmark and Icon cards built on any visible district, by card id (the pins to light). */
export function litCards(view: View): Set<string> {
  const out = new Set<string>();
  for (const p of view.players)
    for (const set of p.tableau)
      for (const inst of [set.landmark, set.icon]) {
        const id = inst ? view.cards[inst]?.id : undefined;
        if (id) out.add(id);
      }
  return out;
}
