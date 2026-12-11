import { loadRuleset, parseContent } from "@bull-city-blocks/engine";
import durham from "../../../content/durham.json" with { type: "json" };
import base from "../../../rulesets/base.json" with { type: "json" };
import { artUrl } from "./card-art";
import type { Card, View } from "./types";

/** The cards the landing page shows (#183), by id. Change a list to change the picture. */
export const HERO_CARDS = [
  "durham-station-clock",
  "carolina-theatre",
  "watts-st",
  "buchanan-blvd",
  "rent-trinity-park-forest-hills",
] as const;

/** One small card picture for each of the three turn steps: draw and play, mind your bank, finish districts. */
export const STEP_ART = ["walk-off-win", "cash-5", "durham-county-courthouse"] as const;

/** One for each way to play: by link, with bots, house rules. */
export const WAY_ART = ["food-truck-rodeo", "swap-meet", "hostile-takeover"] as const;

const parsedContent = parseContent(durham);
const parsedRules = loadRuleset("base", [base]);

/** What `CardFace` reads from a room, built from the files in the repository (no server needed). */
export function landingView(): Pick<View, "districts" | "rules"> {
  if (!parsedContent.ok || !parsedRules.ok)
    throw new Error("the base rules or the content didn't load");
  return {
    districts: Object.fromEntries(parsedContent.value.districts.map((d) => [d.id, d])),
    rules: parsedRules.value,
  } as unknown as Pick<View, "districts" | "rules">;
}

/** A card from the content by id, or undefined when the id is not there (the page then skips it). */
export const landingCard = (id: string): Card | undefined =>
  (durham.cards as unknown as Card[]).find((c) => c.id === id);

/** The picture of a card, or undefined when it has no art file (the page then shows no picture). */
export const landingPicture = (id: string): string | undefined => artUrl(id);
