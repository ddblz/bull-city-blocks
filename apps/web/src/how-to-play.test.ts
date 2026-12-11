import { loadRuleset, parseContent } from "@bull-city-blocks/engine";
import { describe, expect, it } from "vitest";
import durham from "../../../content/durham.json" with { type: "json" };
import base from "../../../rulesets/base.json" with { type: "json" };
import rodeo from "../../../rulesets/rodeo-cap-4.json" with { type: "json" };
import { resolveRules } from "./config-form";
import { baseGuide, defaultGuide, howToPlay } from "./how-to-play";

const content = (() => {
  const c = parseContent(durham);
  if (!c.ok) throw new Error(c.error);
  return c.value;
})();
const files = [base, rodeo];
const guide = (id: string, overrides: Record<string, unknown> = {}) => {
  const r = resolveRules(files, id, overrides);
  if (!r.ok) throw new Error(r.error);
  return howToPlay(r.value, content);
};

describe("howToPlay (#77)", () => {
  it("base: the numbers in SPEC §3", () => {
    expect(guide("base")).toMatchObject({
      players: { min: 2, max: 10 },
      districtsToWin: 3,
      startingHand: 5,
      handLimit: 7,
      draw: 2,
      drawIfEmpty: 5,
      plays: 3,
      roundLimit: 60,
      landmark: 3,
      icon: 4,
      change: false,
      turnSeconds: 90,
      responseSeconds: 20,
    });
  });

  it("follows a ruleset with other numbers", () => {
    const g = guide("base", {
      districtsToWin: 4,
      "hand.limit": 9,
      playsPerTurn: 2,
      "upgrades.landmarkBonus": 5,
    });
    expect(g).toMatchObject({ districtsToWin: 4, handLimit: 9, plays: 2, landmark: 5 });
  });

  it("every district appears, with its set size and rent ladder from the content", () => {
    const g = guide("base");
    expect(g.districts.map((d) => d.id)).toEqual(content.districts.map((d) => d.id));
    expect(g.districts).toHaveLength(14);
    for (const d of g.districts) {
      const c = content.districts.find((x) => x.id === d.id);
      expect([d.name, d.setSize, d.rent]).toEqual([c?.name, c?.setSize, c?.rent]);
      expect(d.rent).toHaveLength(d.setSize);
    }
  });

  it("rent ladders take a ruleset's deck overrides", () => {
    const g = guide("base", { "deck.rent.hayti": [2, 3, 9] });
    expect(g.districts.find((d) => d.id === "hayti")?.rent).toEqual([2, 3, 9]);
  });

  it("Transit can't take upgrades", () => {
    const g = guide("base");
    expect(g.districts.filter((d) => !d.upgradable).map((d) => d.id)).toEqual(["transit"]);
  });

  it("lists the nine action cards, with their effect in the room's numbers", () => {
    const g = guide("base");
    expect(g.actions).toHaveLength(9);
    expect(g.actions.find((a) => a.name === "Food Truck Rodeo")?.text).toBe(
      "Every other player pays you $2.",
    );
    const capped = guide("rodeo-cap-4");
    expect(capped.actions.find((a) => a.name === "Food Truck Rodeo")?.text).toBe(
      "Every other player pays you $2. At most 4 players pay.",
    );
  });

  it("lists the seven pairs of districts that rent cards use", () => {
    expect(guide("base").pairs).toHaveLength(7);
    expect(guide("base").pairs[0]).toBe("Old West Durham and Walltown");
  });

  it("baseGuide reads the files in the repository, and matches base", () => {
    const r = loadRuleset("base", [base]);
    if (!r.ok) throw new Error(r.error);
    expect(baseGuide()).toEqual(howToPlay(r.value, content));
  });
});

describe("win-rule sentence (#251)", () => {
  it("§3.2 combo-win says districts plus builds reach the total, with both tiers", () => {
    const g = defaultGuide();
    expect(g.comboWin).toBe(true);
    expect(g.victory).toBe(
      "The first to 7 in total (5 at 7 to 10 players) complete districts and builds wins.",
    );
    expect(g.victory).not.toMatch(/3 (different |complete )*districts/);
  });
  it("§3.2 Classic says 3 complete districts", () => {
    const g = baseGuide();
    expect(g.comboWin).toBe(false);
    expect(g.victory).toBe("The first to complete 3 districts wins.");
  });
});
