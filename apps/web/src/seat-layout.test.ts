import { describe, expect, it } from "vitest";
import { seatLayout } from "./seat-layout";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

describe("seatLayout (#124)", () => {
  it("2 players centres the opponent", () => {
    const l = seatLayout(ids(2), "p1", null);
    expect(l.density).toBe("centred");
    expect(l.seats.map((s) => s.id)).toEqual(["p2"]);
  });
  it("4 opponents get full seats", () => {
    const l = seatLayout(ids(5), "p1", "p3");
    expect(l.density).toBe("full");
    expect(l.seats.every((s) => s.expanded)).toBe(true);
  });
  it("3 players keep full seats", () => {
    expect(seatLayout(ids(3), "p1", null).density).toBe("full");
  });
  it("9 opponents get compact seats and the active one expands", () => {
    const l = seatLayout(ids(10), "p1", "p4");
    expect(l.density).toBe("compact");
    expect(l.seats.filter((s) => s.expanded).map((s) => s.id)).toEqual(["p4"]);
  });
  it("a tapped compact seat expands too", () => {
    const l = seatLayout(ids(6), "p1", "p2", ["p5"]);
    expect(l.seats.filter((s) => s.expanded).map((s) => s.id)).toEqual(["p2", "p5"]);
  });
  it("order follows turn order", () => {
    expect(seatLayout(ids(5), "p3", null).seats.map((s) => s.id)).toEqual(["p4", "p5", "p1", "p2"]);
  });
});
