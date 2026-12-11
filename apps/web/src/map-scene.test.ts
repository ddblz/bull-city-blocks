import { describe, expect, it } from "vitest";
import { AREAS, SCENE } from "./map-scene";

const at = (id: string) => AREAS.find((a) => a.id === id) as (typeof AREAS)[number];

describe("end-of-game map layout (#242)", () => {
  it("areas are inside the scene and don't overlap", () => {
    for (const a of AREAS) {
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(a.y).toBeGreaterThanOrEqual(0);
      expect(a.x + a.w).toBeLessThanOrEqual(SCENE.width);
      expect(a.y + a.h).toBeLessThanOrEqual(SCENE.height);
    }
    for (const [i, a] of AREAS.entries())
      for (const b of AREAS.slice(i + 1)) {
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        expect(apart, `${a.id} and ${b.id}`).toBe(true);
      }
  });

  it("Brightleaf is west of Downtown and American Tobacco is south of it", () => {
    expect(at("brightleaf").x).toBeLessThan(at("downtown").x);
    expect(at("american-tobacco").y).toBeGreaterThan(at("downtown").y);
    expect(at("transit").y).toBeGreaterThan(at("downtown").y);
  });

  it("is laid out roughly like Durham: the Eno north, Duke west, East Durham east, RTP south", () => {
    expect(at("the-eno").y).toBeLessThan(at("downtown").y);
    expect(at("duke").x).toBeLessThan(at("downtown").x);
    expect(at("east-durham").x).toBeGreaterThan(at("downtown").x);
    expect(at("rtp").y).toBeGreaterThan(at("downtown").y);
  });
});
