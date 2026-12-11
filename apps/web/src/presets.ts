import { DEFAULT_RULESET } from "@bull-city-blocks/room";

/** The rules screen's "Start from" cards (#185): one per ruleset in the Worker's registry. */
export interface Preset {
  /** A ruleset id from apps/worker/src/rulesets.ts. */
  id: string;
  name: string;
  blurb: string;
  /** A picture id for `artUrl` (content/art). */
  art: string;
}

export const PRESETS: readonly Preset[] = [
  {
    id: "combo-win",
    name: "Combo win",
    blurb:
      "Districts and builds add up: five in total win, and upgrades can go on unfinished sets.",
    art: "the-smokestack",
  },
  {
    id: "combo-win-3",
    name: "Total of 3 wins",
    blurb: "Districts and builds add up: 3 in total win, and upgrades can go on unfinished sets.",
    art: "the-smokestack",
  },
  {
    id: "combo-win-4",
    name: "Total of 4 wins",
    blurb: "Districts and builds add up: 4 in total win, and upgrades can go on unfinished sets.",
    art: "the-smokestack",
  },
  {
    id: "combo-win-5",
    name: "Total of 5 wins",
    blurb: "Districts and builds add up: 5 in total win, and upgrades can go on unfinished sets.",
    art: "the-smokestack",
  },
  {
    id: "combo-win-6",
    name: "Total of 6 wins",
    blurb: "Districts and builds add up: 6 in total win, and upgrades can go on unfinished sets.",
    art: "the-smokestack",
  },
  {
    id: "combo-win-7",
    name: "Total of 7 wins",
    blurb: "Districts and builds add up: 7 in total win, and upgrades can go on unfinished sets.",
    art: "the-smokestack",
  },
  {
    id: "base",
    name: "Classic",
    blurb: "Three complete districts win. The rules from the spec.",
    art: "downtown",
  },
  {
    id: "big-table",
    name: "Big table",
    blurb: "For 6 to 10 players: three decks at 8 or more, and Rodeo and pair rents hit at most 4.",
    art: "food-truck-rodeo",
  },
  {
    id: "builds-win",
    name: "Builds win",
    blurb: "Three Landmarks or Icons on complete districts win.",
    art: "old-bull-durham-factory",
  },
  {
    id: "cutthroat",
    name: "Cutthroat",
    blurb: "More steals and bigger hits. Same pace as Classic.",
    art: "hostile-takeover",
  },
  {
    id: "family-table",
    name: "Family table",
    blurb: "No steals or targeted attacks. Swap Meet trades stay.",
    art: "swap-meet",
  },
  {
    id: "quick-dash",
    name: "Quick dash",
    blurb: "Two complete districts win. A shorter game.",
    art: "durham-station-clock",
  },
  {
    id: "rodeo-cap-4",
    name: "Rodeo cap 4",
    blurb: "Food Truck Rodeo and pair rents hit at most 4 players.",
    art: "food-truck-rodeo",
  },
  {
    id: "slow-burn",
    name: "Slow burn",
    blurb: "Four complete districts win, and there is more cash in the deck.",
    art: "cash-5",
  },
  {
    id: "upgrade-rent-up",
    name: "Pricier upgrades",
    blurb: "Landmarks add $5 rent and Icons add $7.",
    art: "rent-hike",
  },
  {
    id: "wild-rent-5",
    name: "Wild Rent 5",
    blurb: "Five Wild Rent cards in the deck instead of three.",
    art: "wild-rent",
  },
];

/** The default's card is tagged "Recommended" (#218). */
export const isRecommended = (id: string): boolean => id === DEFAULT_RULESET;

/**
 * The cards in two short groups (#218): the recommended ruleset and Classic first, then every
 * other variant in list order. Order and grouping live here, not in the registry.
 */
export const PRESET_GROUPS: readonly { title: string; presets: readonly Preset[] }[] = [
  {
    title: "Recommended and Classic",
    presets: [DEFAULT_RULESET, "base"].flatMap((id) => PRESETS.filter((p) => p.id === id)),
  },
  {
    title: "More ways to play",
    presets: PRESETS.filter((p) => p.id !== DEFAULT_RULESET && p.id !== "base"),
  },
];

/** The preset for a ruleset id; a ruleset with no card still gets a name. */
export const presetFor = (id: string): Preset =>
  PRESETS.find((p) => p.id === id) ?? { id, name: id, blurb: "", art: "" };
