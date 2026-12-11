// @vitest-environment jsdom
import { parseContent } from "@bull-city-blocks/engine";
import { DEFAULT_RULESET } from "@bull-city-blocks/room";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import durham from "../../../content/durham.json" with { type: "json" };
import base from "../../../rulesets/base.json" with { type: "json" };
import buildsWin from "../../../rulesets/builds-win.json" with { type: "json" };
import combo from "../../../rulesets/combo-win.json" with { type: "json" };
import rodeo from "../../../rulesets/rodeo-cap-4.json" with { type: "json" };
import { RulesScreen } from "./RulesScreen";

afterEach(cleanup);

const parsed = parseContent(durham);
if (!parsed.ok) throw new Error(parsed.error);
const content = parsed.value;
const files = [base, buildsWin, combo, rodeo];

function setup(over: Partial<Parameters<typeof RulesScreen>[0]> = {}) {
  const onConfigure = vi.fn();
  const props = {
    files,
    content,
    ruleset: "base",
    overrides: {},
    clock: false,
    host: true,
    onConfigure,
    ...over,
  };
  const view = render(<RulesScreen {...props} />);
  return { onConfigure, view, props };
}

it("choosing a preset sets the ruleset and clears overrides (#185)", () => {
  const { onConfigure } = setup({ overrides: { "hand.limit": 9 } });
  fireEvent.click(screen.getByRole("button", { name: /^Rodeo cap 4/ }));
  expect(onConfigure).toHaveBeenCalledWith({ ruleset: "rodeo-cap-4", overrides: {} });
});

it("the chosen preset is outlined and tagged, not just coloured (#185)", () => {
  setup({ ruleset: "builds-win" });
  const chosen = screen.getByRole("button", { name: /^Selected\s*Builds win/ });
  expect(chosen.getAttribute("aria-pressed")).toBe("true");
  expect(chosen.textContent).toContain("Selected");
  expect(screen.getByRole("button", { name: /^Classic/ }).textContent).not.toContain("Selected");
});

it("a stepper edit sends the override the Advanced form would, and both show it (#185)", () => {
  const { onConfigure } = setup();
  fireEvent.click(screen.getByRole("button", { name: "More: Hand limit" }));
  expect(onConfigure).toHaveBeenCalledWith({ overrides: { "hand.limit": 8 } });
  expect((screen.getByLabelText("Hand limit") as HTMLInputElement).value).toBe("8");
  expect((screen.getByLabelText("Hand · limit (advanced)") as HTMLInputElement).value).toBe("8");
  expect(screen.getByText(/Was: 7/)).toBeTruthy();
  expect(screen.getByText("Your own mix")).toBeTruthy();
});

it("a rent cap sets both targets at once (#185)", () => {
  const { onConfigure } = setup();
  fireEvent.click(screen.getByLabelText("Up to 4"));
  expect(onConfigure).toHaveBeenCalledWith({
    overrides: { "actions.foodTruckRodeo.maxTargets": 4, "rent.pair.maxTargets": 4 },
  });
});

it("undo restores the preset value, and Reset clears the mix (#185)", () => {
  const { onConfigure } = setup({ overrides: { "hand.limit": 9, playsPerTurn: 4 } });
  expect(screen.getByText(/2 differences from Classic/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Undo Hand limit" }));
  expect(onConfigure).toHaveBeenLastCalledWith({ overrides: { playsPerTurn: 4 } });
  expect(screen.getByText(/1 difference from Classic/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Reset to Classic" }));
  expect(onConfigure).toHaveBeenLastCalledWith({ overrides: {} });
  expect(screen.queryByText("Your own mix")).toBeNull();
});

it("the turn clock is a switch on the room's clock, not an override (#185)", () => {
  const { onConfigure } = setup();
  fireEvent.click(screen.getByRole("switch", { name: "Turn clock" }));
  expect(onConfigure).toHaveBeenCalledWith({ clock: true });
});

it("an invalid value stays visible with the room's error (#185)", () => {
  setup({ error: "playsPerTurn must be positive" });
  const input = screen.getByLabelText("Plays per turn") as HTMLInputElement;
  fireEvent.change(input, { target: { value: "0" } });
  expect(input.value).toBe("0");
  expect(screen.getByRole("alert").textContent).toBe("playsPerTurn must be positive");
});

it("guest sees no controls (#185)", () => {
  setup({ host: false, ruleset: "builds-win", overrides: { "hand.limit": 9 } });
  expect(screen.queryAllByRole("spinbutton")).toEqual([]);
  expect(screen.queryAllByRole("switch")).toEqual([]);
  expect(screen.queryByText("Advanced")).toBeNull();
  expect(screen.queryByText(/Save as a variant/)).toBeNull();
  expect(screen.queryByRole("button", { name: /Undo/ })).toBeNull();
  expect(screen.getByText("Your game")).toBeTruthy();
  expect(screen.getByText(/Hand limit: 9/)).toBeTruthy();
  expect(screen.getByText("Selected")).toBeTruthy();
});

it("the panel has no Back or Use-these-rules buttons: edits apply as they are made (#233)", () => {
  setup();
  expect(screen.queryByRole("button", { name: "Back to lobby" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Use these rules" })).toBeNull();
});

it("pricier upgrades and 5 wilds are not offered as cards (#233)", () => {
  setup();
  expect(screen.queryByRole("button", { name: /Pricier upgrades/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /Wild Rent 5/ })).toBeNull();
  expect(screen.getByRole("button", { name: /^Cutthroat/ })).toBeTruthy();
});

it("the recommended card is first and selected for a new room (#218)", () => {
  setup({ ruleset: DEFAULT_RULESET });
  const cards = screen.getAllByRole("button", { pressed: true });
  expect(cards).toHaveLength(1);
  const [first] = screen.getAllByRole("button").filter((b) => b.classList.contains("preset"));
  expect(first).toBe(cards[0]);
  expect(first?.textContent).toContain("Recommended");
  expect(first?.textContent).toContain("Selected");
});

it("classic is still offered, second, and works as before (#218)", () => {
  const { onConfigure } = setup({ ruleset: DEFAULT_RULESET });
  const cards = screen.getAllByRole("button").filter((b) => b.classList.contains("preset"));
  expect(cards[1]?.textContent).toMatch(/^Classic/);
  fireEvent.click(cards[1] as HTMLElement);
  expect(onConfigure).toHaveBeenCalledWith({ ruleset: "base", overrides: {} });
});

it("an existing room keeps its ruleset: its card stays selected (#218)", () => {
  setup({ ruleset: "builds-win" });
  expect(screen.getByRole("button", { name: /^Selected\s*Builds win/ })).toBeTruthy();
  expect(screen.getByRole("button", { name: /^Combo win/ }).getAttribute("aria-pressed")).toBe(
    "false",
  );
});

it("combo-win shows a total stepper, not districts to win (#228)", () => {
  const { onConfigure } = setup({ ruleset: "combo-win" });
  expect(screen.queryByLabelText("Districts to win")).toBeNull();
  expect((screen.getByLabelText("Total to win") as HTMLInputElement).value).toBe("7");
  fireEvent.click(screen.getByRole("button", { name: "More: Total to win" }));
  expect(onConfigure).toHaveBeenCalledWith({ overrides: { "win.total": 8 } });
  expect((screen.getByLabelText("Total to win") as HTMLInputElement).value).toBe("8");
});

it("builds-win shows a builds stepper (#228)", () => {
  setup({ ruleset: "builds-win" });
  expect(screen.queryByLabelText("Districts to win")).toBeNull();
  expect((screen.getByLabelText("Builds to win") as HTMLInputElement).value).toBe("3");
});

it("classic keeps districts to win (#228)", () => {
  setup();
  expect((screen.getByLabelText("Districts to win") as HTMLInputElement).value).toBe("3");
  expect(screen.queryByLabelText("Total to win")).toBeNull();
});

it("each rules section can be folded away, and starts open (#233)", () => {
  setup();
  for (const title of ["Start from", "Tune it", "Your game"]) {
    const details = screen.getByText(title).closest("details") as HTMLDetailsElement;
    expect(details.open).toBe(true);
    fireEvent.click(screen.getByText(title));
  }
  expect(screen.getByText("Advanced").closest("details")?.open).toBe(false);
});

it("Advanced uses the same steppers and switches as Tune it (#233)", () => {
  const { onConfigure } = setup();
  fireEvent.click(screen.getByRole("button", { name: "More: Hand · limit (advanced)" }));
  expect(onConfigure).toHaveBeenCalledWith({ overrides: { "hand.limit": 8 } });
  expect(screen.getAllByRole("switch", { name: /\(advanced\)$/ }).length).toBeGreaterThan(0);
});

it("stepper shows tier text at 8 players (#249)", () => {
  setup({ ruleset: "combo-win" });
  expect(screen.getByRole("note").textContent).toContain("At 7 to 10 players the target is 5.");
});

it("no tier text when the ruleset has no tiers (#249)", () => {
  setup({ ruleset: "builds-win" });
  expect(screen.queryByRole("note")).toBeNull();
});

it("win.total edit mirrors stepper, both ways (#249)", () => {
  setup({ ruleset: "combo-win" });
  const adv = () => screen.getByLabelText("Win · total (advanced)") as HTMLInputElement;
  const step = () => screen.getByLabelText("Total to win") as HTMLInputElement;
  expect(adv().value).toBe("7");
  fireEvent.change(adv(), { target: { value: "9" } });
  expect(step().value).toBe("9");
  fireEvent.click(screen.getByRole("button", { name: "Fewer: Total to win" }));
  expect(adv().value).toBe("8");
});

it("guests see the tier in words, with no controls (#249)", () => {
  setup({ ruleset: "combo-win", host: false });
  expect(screen.queryByLabelText("Total to win")).toBeNull();
  expect(screen.getByText(/5 at 7 to 10 players/)).toBeTruthy();
});
