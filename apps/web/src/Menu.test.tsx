// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SpeedPopover } from "./LayDown";
import { LogDrawer, MenuDrawer } from "./Menu";
import { stubBrowser } from "./test-dom";

afterEach(cleanup);
beforeEach(() => stubBrowser(false));

/** A top-bar button that opens the menu, like the real one. */
function Harness(props: { onPref?: (p: object) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label="Menu" onClick={() => setOpen(true)}>
        Menu
      </button>
      {open && (
        <MenuDrawer
          room="ABCD"
          link="http://x/#/room/ABCD"
          changes={["Hand limit 8"]}
          ruleset="base"
          autoPass={false}
          autoPay
          onPref={props.onPref ?? (() => {})}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

describe("the menu and drawers (#115)", () => {
  it("the menu opens and closes and returns focus", () => {
    const { getByRole, queryByRole } = render(<Harness />);
    const opener = getByRole("button", { name: "Menu" });
    opener.focus();
    fireEvent.click(opener);
    const dialog = getByRole("dialog", { name: "Menu", hidden: true });
    expect(dialog.textContent).toContain("Room ABCD");
    expect(dialog.textContent).toContain("Hand limit 8");
    fireEvent(dialog, new Event("cancel", { cancelable: true })); // Esc
    expect(queryByRole("dialog", { hidden: true })).toBeNull();
    expect(document.activeElement).toBe(opener);
    fireEvent.click(opener);
    fireEvent.click(getByRole("button", { name: "Close", hidden: true }));
    expect(queryByRole("dialog", { hidden: true })).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("toggling Autopay sends setPref", () => {
    const onPref = vi.fn();
    const { getByRole, getByLabelText } = render(<Harness onPref={onPref} />);
    fireEvent.click(getByRole("button", { name: "Menu" }));
    const autopay = getByLabelText(/Autopay/, {}) as HTMLInputElement;
    expect(autopay.checked).toBe(true);
    expect((getByLabelText(/Auto-pass/) as HTMLInputElement).checked).toBe(false);
    fireEvent.click(autopay);
    expect(onPref).toHaveBeenCalledWith({ autoPay: false });
    fireEvent.click(getByLabelText(/Auto-pass/));
    expect(onPref).toHaveBeenCalledWith({ autoPass: true });
  });

  it("the log drawer lists the entries", () => {
    const entries = [
      { seq: 1, turn: 1, event: { type: "turnStarted", player: "p1", turn: 1, round: 1 } },
      { seq: 2, turn: 2, event: { type: "turnStarted", player: "p2", turn: 2, round: 1 } },
    ] as never;
    const ctx = {
      viewer: "p1",
      playerName: (p: string) => p,
      card: () => undefined,
      districtName: (d: string) => d,
    } as never;
    const { getByRole } = render(<LogDrawer entries={entries} ctx={ctx} onClose={() => {}} />);
    const dialog = getByRole("dialog", { name: "Log", hidden: true });
    expect(dialog.querySelectorAll("li")).toHaveLength(2);
  });

  it("the speed popover changes the speed", () => {
    const onSpeed = vi.fn();
    const { getByRole, getByLabelText, queryByRole } = render(
      <SpeedPopover
        busy
        holding={false}
        speed="normal"
        onSpeed={onSpeed}
        onSkip={() => {}}
        onContinue={() => {}}
      />,
    );
    expect(queryByRole("group")).toBeNull();
    fireEvent.click(getByRole("button", { name: "Playback speed" }));
    fireEvent.change(getByLabelText(/Speed/, { selector: "select" }), {
      target: { value: "fast" },
    });
    expect(onSpeed).toHaveBeenCalledWith("fast");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(queryByRole("group")).toBeNull();
  });
});
