import { describe, expect, it } from "vitest";
import { buildsView } from "./__fixtures__/builds-view";
import { builtCards, highlight } from "./map-builds";

const game = buildsView;

describe("builtCards (#179)", () => {
  it("built cards map to builder seat and district", () => {
    const builds = builtCards(game());
    expect(builds.map((b) => [b.card, b.kind, b.district, b.player, b.seat])).toEqual([
      ["bennett-place", "Landmark", "hayti", "p1", 1],
      ["hayti-gateway", "Icon", "hayti", "p1", 1],
      ["sarah-p-duke-gardens", "Landmark", "duke", "p1", 1],
      ["golden-belt", "Landmark", "east-durham", "p2", 2],
    ]);
    expect(builds[0]?.name).toBe("Bennett Place");
  });

  it("winner highlight picks the winner's builds", () => {
    const view = game();
    const hl = highlight(view, builtCards(view), "p1");
    expect(hl.builds.map((b) => b.card)).toEqual(["bennett-place", "hayti-gateway"]);
  });

  it("districts mode highlights complete districts", () => {
    const view = game();
    const hl = highlight(view, builtCards(view), "p1");
    expect(hl.districts).toEqual(["hayti"]);
  });

  it("a stalled game highlights nothing", () => {
    const view = game();
    expect(highlight(view, builtCards(view), null)).toEqual({ builds: [], districts: [] });
  });
});
