// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stubBrowser, table } from "./test-dom";
import { YourRow } from "./YourRow";

afterEach(cleanup);
beforeEach(() => stubBrowser(false));

const row = (myTurn: boolean, changed: string[] = []) => {
  const { view } = table(() => {});
  return render(
    <YourRow
      player={view.viewer}
      view={view}
      extra={() => null}
      myTurn={myTurn}
      changed={changed}
    />,
  );
};

describe("your row shows the turn on the plate (#237)", () => {
  it("my plate shows Your turn and the row has no turn outline (#237)", () => {
    const { container } = row(true);
    expect(container.querySelector(".plate.is-turn")?.textContent).toBe("You");
    expect(container.querySelector(".turn-pill")?.textContent).toBe("Your turn");
    expect(container.querySelector(".your-row")?.className).toBe("your-row");
  });

  it("no pill and no highlight when it is not my turn (#237)", () => {
    const { container } = row(false);
    expect(container.querySelector(".turn-pill")).toBeNull();
    expect(container.querySelector(".plate.is-turn")).toBeNull();
  });

  it("a change in my sets does not outline the whole row (#237)", () => {
    const { container } = row(false, ["p1:bank"]);
    expect(container.querySelector(".your-row.is-changed")).toBeNull();
  });
});
