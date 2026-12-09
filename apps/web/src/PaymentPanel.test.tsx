// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PaymentPanel } from "./Choices";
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

describe("the payment panel (#101)", () => {
  it("the payment panel suggests the exact card and Use suggestion selects it", () => {
    const onPlay = vi.fn();
    const { getByText, container } = panel(1, ["cash-1:1:1", "cash-3:1:1"], [], onPlay);
    expect(container.querySelector(".suggested")?.textContent).toContain(
      "Exact: $1 from your cash",
    );
    fireEvent.click(getByText("Use suggestion"));
    expect(container.querySelector(".banner")?.textContent).toContain(
      "Selected $1 (covers it exactly)",
    );
    fireEvent.click(getByText("Pay $1"));
    expect(onPlay).toHaveBeenCalledWith({ type: "pay", player: "p1", cards: ["cash-1:1:1"] });
  });

  it("shows the overpayment, and the player can still change the selection", () => {
    const { getByText, getByLabelText, container } = panel(2, ["cash-3:1:1", "cash-5:1:1"]);
    fireEvent.click(getByText("Use suggestion"));
    expect(container.querySelector(".banner")?.textContent).toContain("overpaying by $1");
    fireEvent.click(getByLabelText("Remove one $3"));
    fireEvent.click(getByLabelText("Add one $5"));
    expect(container.querySelector(".banner")?.textContent).toContain("Selected $5");
    expect(container.querySelector(".banner")?.textContent).toContain("overpaying by $3");
  });

  it("payable cards show as stacks with counts", () => {
    const bank = [
      "cash-1:1:1",
      "cash-1:1:2",
      "cash-1:1:3",
      "cash-2:1:1",
      "cash-2:1:2",
      "cash-3:1:1",
    ];
    const { container, getByLabelText, getByRole } = panel(2, bank, [
      "west-campus:1:1",
      "erwin-rd:1:1",
    ]);
    const stacks = [...container.querySelectorAll(".cash-stack")].map((s) => s.textContent);
    expect(stacks).toHaveLength(3); // 6 bank cards, 3 stacks
    expect(stacks[2]).toContain("$1 ×3");
    expect(container.querySelector('section.block[aria-label="Duke, 2/3"]')).toBeTruthy();
    fireEvent.click(getByLabelText("Add one $1"));
    fireEvent.click(getByLabelText("Add one $1"));
    expect(container.querySelector(".banner")?.textContent).toContain("Selected $2");
    // properties are reachable in the panel too
    fireEvent.click(getByRole("button", { name: /^West Campus/ }));
    expect(container.querySelector(".banner")?.textContent).toContain("Selected $6");
  });

  it("turning suggestions off removes the suggestion but not the stacks", () => {
    const { container, getByLabelText } = panel(1, ["cash-1:1:1"]);
    fireEvent.click(getByLabelText("Show suggestions"));
    expect(container.querySelector(".suggested")).toBeNull();
    expect(container.querySelectorAll(".cash-stack")).toHaveLength(1);
  });
});
