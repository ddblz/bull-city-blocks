import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { closedIssues, type LabelEvent, labelChanges } from "./labels";

const issues = {
  1: { labels: ["ready", "draft", "size:S"], state: "open" as const },
  2: { labels: ["ready", "in-progress", "blocked", "variant", "deps-approved", "bug"] },
  3: { labels: ["draft"] },
  4: { labels: ["in-progress", "size:M"], state: "closed" as const },
  5: { labels: ["ready", "in-progress"], state: "open" as const },
};

type PrEvent = Extract<LabelEvent, { type: "pull_request" }>;
const pr = (over: Partial<PrEvent>): PrEvent => ({
  type: "pull_request",
  action: "opened",
  merged: false,
  state: "open",
  body: "Closes #1",
  issues,
  ...over,
});
const merged = (over: Partial<PrEvent>) =>
  pr({ action: "closed", merged: true, state: "closed", ...over });
const closedUnmerged = (over: Partial<PrEvent>) =>
  pr({ action: "closed", state: "closed", ...over });

describe("labelChanges", () => {
  it("a PR with Closes #N adds in-progress to a ready issue", () => {
    expect(labelChanges(pr({}))).toEqual([{ issue: 1, add: ["in-progress"], remove: [] }]);
    for (const action of ["reopened", "edited"] as const) {
      expect(labelChanges(pr({ action }))).toHaveLength(1);
    }
  });

  it("a PR does not start work on an issue that is not ready", () => {
    expect(labelChanges(pr({ body: "Closes #3" }))).toEqual([]);
  });

  it("editing a PR that is already closed does not restart the work", () => {
    expect(labelChanges(pr({ action: "edited", state: "closed" }))).toEqual([]);
  });

  it("a merged PR clears the working labels", () => {
    expect(labelChanges(merged({ body: "Closes #2" }))).toEqual([
      { issue: 2, add: [], remove: ["in-progress", "ready", "blocked"] },
    ]);
  });

  it("a PR closed unmerged only clears in-progress", () => {
    expect(labelChanges(closedUnmerged({ body: "Closes #2" }))).toEqual([
      { issue: 2, add: [], remove: ["in-progress"] },
    ]);
  });

  it("adding ready removes draft", () => {
    const event: LabelEvent = { type: "labeled", issue: 1, label: "ready", issues };
    expect(labelChanges(event)).toEqual([{ issue: 1, add: [], remove: ["draft"] }]);
    expect(labelChanges({ ...event, label: "draft" })).toEqual([]);
  });

  it("multiple Closes lines", () => {
    const body = "Closes #1\n\nAlso closes #5 and Closes #1 again, plus Closes #99";
    expect(closedIssues(body)).toEqual([1, 5, 99]);
    // #1 gains it, #5 already has it, #99 is unreadable and skipped.
    expect(labelChanges(pr({ body }))).toEqual([{ issue: 1, add: ["in-progress"], remove: [] }]);
    expect(labelChanges(merged({ body })).map((c) => c.issue)).toEqual([1, 5]);
  });

  it("no Closes line, or an empty body, gives no changes and no error", () => {
    for (const body of ["", null, "Closes #", "Related to #1"]) {
      expect(labelChanges(pr({ body }))).toEqual([]);
      expect(labelChanges(merged({ body }))).toEqual([]);
    }
  });

  it("already-correct labels give no changes", () => {
    expect(labelChanges(pr({ body: "Closes #5" }))).toEqual([]);
    const after = { 3: { labels: [] }, 1: { labels: ["size:S"] } };
    expect(labelChanges(merged({ body: "Closes #3 Closes #1", issues: after }))).toEqual([]);
    expect(labelChanges({ type: "labeled", issue: 1, label: "ready", issues: after })).toEqual([]);
  });

  it("other labels are never touched", () => {
    const protectedLabels = ["size:S", "size:M", "variant", "deps-approved", "bug"];
    const all = {
      7: {
        labels: [...protectedLabels, "ready", "draft", "in-progress", "blocked"],
        state: "closed" as const,
      },
      8: { labels: [...protectedLabels, "ready"] },
    };
    const events: LabelEvent[] = [
      merged({ body: "Closes #7", issues: all }),
      closedUnmerged({ body: "Closes #7", issues: all }),
      pr({ body: "Closes #8", issues: all }),
      { type: "labeled", issue: 7, label: "ready", issues: all },
      { type: "cleanup", issues: all },
    ];
    for (const event of events) {
      const changes = labelChanges(event);
      expect(changes.length).toBeGreaterThan(0);
      for (const change of changes) {
        for (const l of protectedLabels) {
          expect(change.add).not.toContain(l);
          expect(change.remove).not.toContain(l);
        }
      }
    }
  });

  it("cleanup clears working labels from closed issues only", () => {
    expect(labelChanges({ type: "cleanup", issues })).toEqual([
      { issue: 4, add: [], remove: ["in-progress"] },
    ]);
  });
});

describe("the labels workflow file", () => {
  const workflow = readFileSync(
    new URL("../.github/workflows/labels.yml", import.meta.url),
    "utf8",
  );
  // Strip comments, which explain why the other trigger isn't used.
  const code = workflow
    .split("\n")
    .filter((line) => !line.trim().startsWith("#"))
    .join("\n");

  it("§4 uses pull_request, not pull_request_target (blocked on public repos)", () => {
    expect(code).toMatch(/^ {2}pull_request:/m);
    expect(code).not.toContain("pull_request_target");
  });

  it("§4 checks out the PR's base commit, not its head", () => {
    expect(code).toContain("github.event.pull_request.base.sha");
    expect(code).not.toContain("pull_request.head");
  });
});
