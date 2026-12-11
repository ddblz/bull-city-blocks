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
  it("#254 the pay list is one stack summary per group, with a count badge", () => {
    const { container } = panel(1, ["cash-1:1:1", "cash-3:1:1"], ["erwin-rd:1:1"]);
    const groups = [...container.querySelectorAll(".pay-group")];
    expect(groups).toHaveLength(2);
    expect(groups.map((g) => g.querySelector("summary .badge")?.textContent)).toEqual(["2", "1"]);
  });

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

const ones = ["cash-1:1:1", "cash-1:1:2", "cash-1:1:3", "cash-1:1:4"];

describe("stacks and groups in the payment panel (#195)", () => {
  it("identical cards stack with a count", () => {
    const { container } = panel(2, ones);
    expect(container.querySelectorAll(".pay-stack")).toHaveLength(1);
    expect(container.querySelector(".pay-stepper")?.textContent).toContain("× 4");
  });

  it("stepper selects n of m", () => {
    const { container, getByLabelText } = panel(2, ones);
    const more = getByLabelText(/Pay one more/);
    fireEvent.click(more);
    fireEvent.click(more);
    expect(container.querySelector("output")?.textContent).toBe("pay 2 of 4");
    expect(container.querySelector(".banner")?.textContent).toContain("Selected $2");
    fireEvent.click(getByLabelText(/Pay one fewer/));
    expect(container.querySelector("output")?.textContent).toBe("pay 1 of 4");
  });

  it("suggestion fills the stacks", () => {
    const { container, getByText } = panel(2, ones);
    fireEvent.click(getByText("Use suggestion"));
    expect(container.querySelector("output")?.textContent).toBe("pay 2 of 4");
  });

  it("same move as individual picks", () => {
    const viaStack = vi.fn();
    const a = panel(2, ones, [], viaStack);
    fireEvent.click(a.getByLabelText(/Pay one more/));
    fireEvent.click(a.getByLabelText(/Pay one more/));
    fireEvent.click(a.getByText("Pay $2"));
    cleanup();
    const single = vi.fn();
    const { view } = owing(2, ones);
    const b = render(<PaymentPanel payable={ones} view={view} nameOf={(p) => p} onPlay={single} />);
    fireEvent.click(b.getByText("Use suggestion"));
    fireEvent.click(b.getByText("Pay $2"));
    expect(viaStack.mock.calls[0]?.[0]).toEqual(single.mock.calls[0]?.[0]);
    expect(viaStack.mock.calls[0]?.[0]).toEqual({
      type: "pay",
      player: "p1",
      cards: ones.slice(0, 2),
    });
  });

  it("groups show subtotals", () => {
    const { container } = panel(1, ["cash-1:1:1", "cash-3:1:1"], ["duke-1:1:1"]);
    const groups = [...container.querySelectorAll(".pay-group")];
    expect(groups[0]?.querySelector("summary")?.textContent).toContain("Bank, $4");
    expect(groups[0]?.hasAttribute("open")).toBe(true);
    expect(groups[1]?.hasAttribute("open")).toBe(false);
    expect(groups[1]?.querySelector("summary")?.textContent).toMatch(/set, \$\d+, 1 card/);
  });

  it("Pay stays visible with many cards", () => {
    const many = Array.from({ length: 24 }, (_, i) => `cash-${i + 1}:1:1`);
    const { container } = panel(1, many);
    const panelEl = container.querySelector(".pay-panel");
    expect(panelEl?.querySelector(":scope > .pay-list")).not.toBeNull();
    expect(panelEl?.querySelector(":scope > .banner")).not.toBeNull();
    expect(panelEl?.querySelector(":scope > button.primary")).not.toBeNull();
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
    expect(container.querySelector(".banner")?.textContent).toContain("Selected $1");
  });
});
