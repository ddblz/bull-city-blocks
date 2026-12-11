// @vitest-environment jsdom

import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StackedHoldings } from "./StackedHoldings";
import css from "./stacked-holdings.css?raw";
import { setOf, stubBrowser, table } from "./test-dom";
import type { View } from "./types";

afterEach(cleanup);
beforeEach(() => stubBrowser(false));

/** p2 holds `sets` sets (two cards each, or a complete one first) of real districts, plus $2 in the bank. */
function view(sets: number, fullFirst = false): View {
  // Everything in a public bank, so the view lists every card.
  const probe = table(({ s, p3 }) => {
    p3.bank = [...s.deck];
    s.deck = [];
  }).view;
  const byDistrict = new Map<string, string[]>();
  for (const [id, c] of Object.entries(probe.cards)) {
    if (c.kind !== "property" || !c.district) continue;
    byDistrict.set(c.district, [...(byDistrict.get(c.district) ?? []), id]);
  }
  // A district first whose properties alone fill its set, so it can be shown complete.
  const picks = [...byDistrict.entries()]
    .sort(([a], [b]) => {
      const fits = (d: string) =>
        (byDistrict.get(d)?.length ?? 0) >= (probe.districts[d]?.setSize ?? 99) &&
        (probe.districts[d]?.setSize ?? 0) >= 3;
      return Number(fits(b)) - Number(fits(a));
    })
    .slice(0, sets);
  return table(({ p2, take }) => {
    p2.tableau = picks.map(([d, ids], i) =>
      setOf(
        d,
        take(fullFirst && i === 0 ? ids.slice(0, probe.districts[d]?.setSize) : ids.slice(0, 2)),
      ),
    );
    p2.bank = take(["cash-1:1:1", "cash-3:1:1"]);
  }).view;
}

/** The first two cards of p2's first set. */
const firstSet = (v: View) => v.players.find((p) => p.id === "p2")?.tableau[0]?.cards ?? [];

const pick = (can: (c: string) => boolean, onPick = vi.fn()) => ({
  can,
  why: () => "not allowed",
  outcome: (c: string) => `Take ${c}`,
  onPick,
});

describe("StackedHoldings", () => {
  it("one stack per set with count badge, plus the bank", () => {
    const { container } = render(<StackedHoldings view={view(6)} player="p2" />);
    expect(container.querySelectorAll(".block")).toHaveLength(7);
    expect(container.querySelectorAll(".block--bank")).toHaveLength(1);
    expect(container.querySelector(".block .badge")?.textContent).toMatch(/\d\/\d/);
  });
  it("FULL badge on complete set", () => {
    const { container } = render(<StackedHoldings view={view(2, true)} player="p2" />);
    expect(container.querySelector(".block.is-full .badge")?.textContent).toBe("FULL");
  });
  it("bank stack shows total", () => {
    const { container } = render(<StackedHoldings view={view(1)} player="p2" />);
    expect(container.querySelector(".block--bank .badge")?.textContent).toBe("$4");
  });
  it("ineligible card is disabled with reason", () => {
    const v = view(1);
    const [a] = firstSet(v);
    const { container } = render(
      <StackedHoldings view={v} player="p2" pick={pick((c) => c === a)} />,
    );
    const set = container.querySelector(".block:not(.block--bank)") as HTMLElement;
    expect(set.querySelectorAll("button.tile__button:disabled")).toHaveLength(1);
    expect(set.textContent).toContain("not allowed");
  });
  it("keyboard picks a card in a stack", () => {
    const onPick = vi.fn();
    const v = view(1);
    const [a, b] = firstSet(v);
    const { container } = render(
      <StackedHoldings view={v} player="p2" pick={pick((c) => c === a || c === b, onPick)} />,
    );
    const btn = container.querySelector<HTMLButtonElement>(`button[aria-label="Take ${b}"]`);
    btn?.focus();
    expect(document.activeElement).toBe(btn);
    fireEvent.click(btn as HTMLElement);
    expect(onPick).toHaveBeenCalledWith(b);
  });
  it("tapping a stack with one eligible card picks it; with several it fans", () => {
    const onPick = vi.fn();
    const v = view(1);
    const [a, b] = firstSet(v);
    const one = render(
      <StackedHoldings view={v} player="p2" pick={pick((c) => c === a, onPick)} />,
    );
    fireEvent.click(one.container.querySelector(".block__head") as HTMLElement);
    expect(onPick).toHaveBeenCalledWith(a);
    cleanup();
    const many = render(
      <StackedHoldings view={v} player="p2" pick={pick((c) => c === a || c === b)} />,
    );
    fireEvent.click(many.container.querySelector(".block__head") as HTMLElement);
    expect(many.container.querySelector(".block.is-fanned")).not.toBeNull();
  });
  it("worst case: 10 sets stay one stack each and every eligible card is reachable", () => {
    const { container } = render(
      <StackedHoldings view={view(10)} player="p2" pick={pick(() => true)} />,
    );
    expect(container.querySelectorAll(".block")).toHaveLength(11);
    expect(container.querySelectorAll("button.tile__button:not([disabled])")).toHaveLength(22);
  });
  it("css: stacks overlap and the grid wraps", () => {
    expect(css).toMatch(/\.block__cards > li \+ li\s*\{\s*margin-left: -/);
    expect(css).toMatch(/\.holdings\s*\{[^}]*flex-flow: row wrap/);
  });
});
