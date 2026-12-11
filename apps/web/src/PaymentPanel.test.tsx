// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PaymentPrompt as PaymentPanel } from "./ActionPrompt";
import { setOf, stubBrowser, table } from "./test-dom";

afterEach(cleanup);
beforeEach(() => {
  stubBrowser(false);
  localStorage.clear();
});

/** p1 owes `amount` to p2 and holds the given bank and a Duke set. */
function owing(amount: number, bank: string[], duke: string[] = []) {
  const t = table(({ me, take }) => {
    me.bank = take(bank);
    if (duke.length > 0) me.tableau = [setOf("duke", take(duke))];
  });
  t.state.phase = "pay";
  t.state.pending = [{ type: "debt", debtor: "p1", creditor: "p2", amount }];
  const view = { ...t.view, phase: "pay" as const, pending: t.state.pending };
  const payable = [...bank, ...duke];
  return { view, payable };
}

const panel = (amount: number, bank: string[], duke: string[] = [], onPlay = vi.fn()) => {
  const { view, payable } = owing(amount, bank, duke);
  return render(<PaymentPanel payable={payable} view={view} nameOf={(p) => p} onPlay={onPlay} />);
};

const strip = (c: HTMLElement) => c.querySelector(".action-prompt__strip")?.textContent ?? "";
const card = (c: HTMLElement, name: string) =>
  [...c.querySelectorAll<HTMLButtonElement>(".tile__button")].find((b) =>
    b.getAttribute("aria-label")?.includes(name),
  ) as HTMLButtonElement;

describe("the payment prompt (#101, #255)", () => {
  it("§3.4 cards are stickers in set stacks and the bank, each saying what it does", () => {
    const { container } = panel(1, ["cash-1:1:1", "cash-3:1:1"], ["erwin-rd:1:1"]);
    expect(container.querySelectorAll(".block").length).toBe(2);
    expect(card(container, "Erwin Rd").getAttribute("aria-label")).toMatch(/^Pay /);
    expect(container.querySelectorAll(".tile__button .card-face").length).toBe(3);
  });

  it("§3.4 the strip keeps a running total, and Pay waits until a card is picked", () => {
    const onPlay = vi.fn();
    const { getByText, container } = panel(2, ["cash-1:1:1", "cash-3:1:1"], [], onPlay);
    expect((getByText("Pay $0") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(card(container, "$1"));
    expect(strip(container)).toContain("short by $1");
    fireEvent.click(card(container, "$3"));
    expect(strip(container)).toContain("overpaying by $2");
    expect(card(container, "$3").getAttribute("aria-label")).toMatch(/^Keep /);
    fireEvent.click(getByText("Pay $4"));
    expect(onPlay).toHaveBeenCalledWith({
      type: "pay",
      player: "p1",
      cards: ["cash-1:1:1", "cash-3:1:1"],
    });
  });

  it("the payment suggests the exact card and Use suggestion selects it", () => {
    const { getByText, container } = panel(1, ["cash-1:1:1", "cash-3:1:1"]);
    fireEvent.click(getByText(/^Use suggestion/));
    expect(strip(container)).toContain("covers it exactly");
  });

  it("turning suggestions off removes the suggestion but not the cards", () => {
    const { container, getByLabelText, queryByText } = panel(1, ["cash-1:1:1"]);
    fireEvent.click(getByLabelText("Show suggestions"));
    expect(queryByText(/^Use suggestion/)).toBeNull();
    expect(container.querySelectorAll(".tile__button")).toHaveLength(1);
  });

  it("Pay stays visible with many cards: the strip and footer sit outside the scrolling body", () => {
    const many = Array.from({ length: 24 }, (_, i) => `cash-${i + 1}:1:1`);
    const { container } = panel(1, many);
    const body = container.querySelector(".action-prompt__body");
    for (const part of [".action-prompt__strip", ".action-prompt__foot"])
      expect(body?.contains(container.querySelector(part)), part).toBe(false);
    expect(container.querySelector(".action-prompt__foot button.primary")).not.toBeNull();
  });
});

describe("#238 minimizing the payment box", () => {
  it("its X says Minimize, calls onMinimize and plays nothing", () => {
    const onPlay = vi.fn();
    const onMinimize = vi.fn();
    const { view, payable } = owing(1, ["cash-1:1:1"]);
    const { getByRole } = render(
      <PaymentPanel
        payable={payable}
        view={view}
        nameOf={(p) => p}
        onPlay={onPlay}
        onMinimize={onMinimize}
      />,
    );
    fireEvent.click(getByRole("button", { name: "Minimize", hidden: true }));
    expect(onMinimize).toHaveBeenCalledOnce();
    expect(onPlay).not.toHaveBeenCalled();
  });
  it("keeps the picked cards when the caller owns the selection", () => {
    const { view, payable } = owing(1, ["cash-1:1:1"]);
    const props = { payable, view, nameOf: (p: string) => p, onPlay: vi.fn() };
    const { container } = render(
      <PaymentPanel {...props} selection={[["cash-1:1:1"], () => {}]} />,
    );
    expect(strip(container)).toContain("$1 of $1");
  });
});
