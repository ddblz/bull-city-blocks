// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildsView } from "./__fixtures__/builds-view";
import { Districts } from "./Districts";
import { Seats } from "./Seats";
import { stubBrowser } from "./test-dom";
import type { View } from "./types";
import { YourRow } from "./YourRow";

afterEach(cleanup);
beforeEach(() => stubBrowser(false));

const withWin = (view: View, win: NonNullable<View["rules"]["win"]>): View => ({
  ...view,
  rules: { ...view.rules, win },
});
const combo = { require: "total", buildsToWin: 3, total: 7 } as NonNullable<View["rules"]["win"]>;
const nameOf = (id: string) => `Player ${id.slice(1)}`;
const mine = (view: View) => view.players.find((p) => p.id === "p1") as View["players"][number];
const row = (view: View) => <YourRow player="p1" view={view} extra={() => null} />;

describe("my own progress (#236)", () => {
  it("shows my own progress like an opponent's (#236)", () => {
    const view = withWin(buildsView(), combo);
    // p1: Hayti complete + Landmark + Icon, Duke Landmark = 1 district + 3 builds
    render(row(view));
    expect(screen.getByText("4/7 (1 district, 3 builds)")).toBeTruthy();
    cleanup();
    // the same tableau seen from a seat reads the same
    const asOpponent = { ...view, viewer: "p2" } as View;
    const { container } = render(<Seats view={asOpponent} nameOf={nameOf} awaited={null} />);
    expect(container.textContent).toContain("4/7 (1 district, 3 builds)");
  });

  it("§5 combo-win progress counts districts plus builds (#236)", () => {
    const view = withWin(buildsView(), combo);
    const { container } = render(row(view));
    expect(container.querySelector(".my-progress")?.getAttribute("title")).toBe(
      "Complete districts plus Landmark and Icon builds. 7 wins.",
    );
  });

  it("§3.2 Classic shows sets and builds-win shows builds (#236)", () => {
    const classic = buildsView();
    const { container, rerender } = render(row(classic));
    expect(container.querySelector(".my-progress")?.textContent).toBe("1/3 sets");
    rerender(row(withWin(classic, { require: "builds", buildsToWin: 3 })));
    expect(container.querySelector(".my-progress")?.textContent).toBe("2/3 builds");
    expect(container.querySelector(".my-progress")?.getAttribute("title")).toBe(
      "Landmark and Icon builds on complete districts. 3 wins.",
    );
  });

  it("the phone layout shows my progress with its words visible (#236)", () => {
    stubBrowser(true);
    const view = withWin(buildsView(), combo);
    const { container } = render(<Districts player={mine(view)} view={view} extra={() => null} />);
    expect(container.textContent).toContain("4/7 (1 district, 3 builds)");
    expect(container.querySelector(".my-progress__what")?.textContent).toContain("7 wins.");
  });
});
