import { describe, expect, it } from "vitest";
import { builtCards, highlight } from "./map-builds";
import { setOf, table } from "./test-dom";

const game = () =>
  table(({ me, p2, take }) => {
    me.tableau = [
      setOf("hayti", take(["fayetteville-st:1:1", "lawson-st:1:1", "alston-ave:1:1"]), {
        landmark: take(["bennett-place:1:1"])[0] as string,
        icon: take(["hayti-gateway:1:1"])[0] as string,
      }),
      setOf("duke", [], {
        landmark: take(["sarah-p-duke-gardens:1:1"])[0] as string,
      }),
    ];
    p2.tableau = [
      setOf("east-durham", take(["angier-ave:1:1"]), {
        landmark: take(["golden-belt:1:1"])[0] as string,
      }),
    ];
  }).view;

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
