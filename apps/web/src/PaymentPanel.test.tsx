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
    const { getByText, getByRole, container } = panel(2, ["cash-3:1:1", "cash-5:1:1"]);
    fireEvent.click(getByText("Use suggestion"));
    expect(container.querySelector(".banner")?.textContent).toContain("overpaying by $1");
    fireEvent.click(getByRole("checkbox", { name: /^\$3/ }));
    fireEvent.click(getByRole("checkbox", { name: /^\$5/ }));
    expect(container.querySelector(".banner")?.textContent).toContain("Selected $5");
    expect(container.querySelector(".banner")?.textContent).toContain("overpaying by $3");
  });

  it("turning suggestions off removes the suggestion but not the cards", () => {
    const { container, getByLabelText } = panel(1, ["cash-1:1:1"]);
    fireEvent.click(getByLabelText("Show suggestions"));
    expect(container.querySelector(".suggested")).toBeNull();
    expect(container.querySelectorAll(".pay-cards li")).toHaveLength(1);
  });
});
