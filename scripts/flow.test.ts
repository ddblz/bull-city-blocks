import { describe, expect, it } from "vitest";
import {
  buildPrBody,
  type CheckRun,
  checkIssue,
  countUnresolved,
  evaluateGuardPush,
  evaluateStatus,
  extractCriteria,
  type Issue,
  linkedIssues,
  type PullRequest,
  parseGhJson,
  pickPullRequest,
  planOpen,
  summarizeChecks,
} from "./flow";

const TEMPLATE = `Closes #

## Summary
<!-- 1–3 bullets -->

## Acceptance criteria
<!-- copy from the issue, check each off -->
- [ ]

## How it was verified
- [ ] \`pnpm lint && pnpm typecheck && pnpm test\` pass locally

## Follow-ups (not done here)
`;

const issue = (over: Partial<Issue> = {}): Issue => ({
  number: 104,
  title: "scripts: flow",
  state: "open",
  labels: [{ name: "ready" }, { name: "size:M" }],
  body: "## Why\nx\n\n## Acceptance criteria\n- [ ] first thing\n- [x] second thing\n\n## Test plan\n- [ ] not a criterion\n",
  ...over,
});

const pr = (over: Partial<PullRequest> = {}): PullRequest => ({
  number: 7,
  state: "open",
  merged: false,
  body: "Closes #104",
  head: { sha: "abcdef1234567" },
  mergeable_state: "clean",
  ...over,
});

const green: CheckRun[] = [
  { name: "lint", status: "completed", conclusion: "success" },
  { name: "test", status: "completed", conclusion: "success" },
];

describe("flow status", () => {
  it("reports an open PR with green checks as ok", () => {
    const r = evaluateStatus({ branch: "b", pr: pr(), checks: green, unresolved: 0 });
    expect(r.ok).toBe(true);
    expect(r.message).toContain("2 passed, 0 failed, 0 running");
    expect(r.message).toContain("Linked issues: 104");
  });

  it("status reports a merged PR and exits non-zero", () => {
    const r = evaluateStatus({
      branch: "b",
      pr: pr({ state: "closed", merged: true }),
      checks: green,
      unresolved: 0,
    });
    expect(r.ok).toBe(false);
    expect(r.message).toContain("MERGED");
  });

  it("reports a closed (unmerged) PR as not ok", () => {
    const r = evaluateStatus({
      branch: "b",
      pr: pr({ state: "closed" }),
      checks: [],
      unresolved: null,
    });
    expect(r.ok).toBe(false);
    expect(r.message).toContain("CLOSED");
  });

  it("is not ok when the branch has no PR", () => {
    expect(evaluateStatus({ branch: "b", pr: null, checks: [], unresolved: null }).ok).toBe(false);
  });

  it("status summarises mixed check results", () => {
    const runs: CheckRun[] = [
      ...green,
      { name: "types", status: "completed", conclusion: "failure" },
      { name: "sim", status: "in_progress", conclusion: null },
      { name: "docs", status: "completed", conclusion: "skipped" },
    ];
    expect(summarizeChecks(runs)).toEqual({ passed: 3, failed: 1, running: 1 });
    const r = evaluateStatus({ branch: "b", pr: pr(), checks: runs, unresolved: 2 });
    expect(r.ok).toBe(true);
    expect(r.message).toContain("3 passed, 1 failed, 1 running");
    expect(r.message).toContain("Unresolved review comments: 2");
  });
});

describe("extractCriteria headings", () => {
  it("parses ## Acceptance criteria", () => {
    expect(extractCriteria("## Acceptance criteria\n- [ ] a\n")).toEqual(["a"]);
  });
  it("parses ### Acceptance criteria", () => {
    expect(extractCriteria("### Acceptance criteria\n- [ ] a\n- [x] b\n")).toEqual(["a", "b"]);
  });
  it("returns nothing when the section is missing", () => {
    expect(extractCriteria("## Why\n- [ ] not a criterion\n")).toEqual([]);
  });
  it("ends the section at the next ## or ### heading", () => {
    expect(extractCriteria("### Acceptance criteria\n- [ ] a\n### Test plan\n- [ ] b\n")).toEqual([
      "a",
    ]);
    expect(extractCriteria("## Acceptance criteria\n- [ ] a\n### Test plan\n- [ ] b\n")).toEqual([
      "a",
    ]);
    expect(extractCriteria("### Acceptance criteria\n- [ ] a\n## Test plan\n- [ ] b\n")).toEqual([
      "a",
    ]);
  });
});

describe("helpers", () => {
  it("picks an open PR over a newer merged one, else the newest", () => {
    const merged = pr({ number: 9, state: "closed", merged: true });
    expect(pickPullRequest([merged, pr({ number: 1 })])?.number).toBe(1);
    expect(pickPullRequest([merged, pr({ number: 3, state: "closed" })])?.number).toBe(9);
    expect(pickPullRequest([])).toBeNull();
  });

  it("finds linked issues", () => {
    expect(linkedIssues("Closes #4\nfixes #2 and Resolves: #4")).toEqual([2, 4]);
    expect(linkedIssues(null)).toEqual([]);
  });

  it("counts unresolved review threads", () => {
    expect(countUnresolved([{ isResolved: true }, { isResolved: false }, {}])).toBe(2);
    expect(countUnresolved({ message: "nope" })).toBeNull();
  });
});

describe("flow guard-push", () => {
  it("passes for an open PR on a branch that is up to date", () => {
    expect(evaluateGuardPush({ branch: "b", pr: pr(), behindMain: 0 }).ok).toBe(true);
    expect(evaluateGuardPush({ branch: "b", pr: null, behindMain: 0 }).ok).toBe(true);
  });

  it("guard-push fails on a merged PR", () => {
    const r = evaluateGuardPush({
      branch: "b",
      pr: pr({ state: "closed", merged: true }),
      behindMain: 0,
    });
    expect(r.ok).toBe(false);
    expect(r.message).toContain("is merged");
    expect(r.message).toContain("Never reuse a branch whose PR is done");
  });

  it("guard-push fails on a closed PR", () => {
    const r = evaluateGuardPush({ branch: "b", pr: pr({ state: "closed" }), behindMain: 0 });
    expect(r.ok).toBe(false);
    expect(r.message).toContain("is closed");
  });

  it("guard-push fails when behind main", () => {
    const r = evaluateGuardPush({ branch: "b", pr: pr(), behindMain: 3 });
    expect(r.ok).toBe(false);
    expect(r.message).toContain("3 commits behind origin/main");
    expect(r.message).toContain("merge origin/main");
  });

  it("refuses main and a detached HEAD", () => {
    expect(evaluateGuardPush({ branch: "main", pr: null, behindMain: 0 }).ok).toBe(false);
    expect(evaluateGuardPush({ branch: null, pr: null, behindMain: 0 }).ok).toBe(false);
  });
});

describe("flow issue", () => {
  it("issue refuses an issue without ready", () => {
    const r = checkIssue(issue({ labels: [{ name: "draft" }] }));
    expect(r.ok).toBe(false);
    expect(r.addInProgress).toBe(false);
    expect(r.message).toContain("`ready`");
  });

  it("refuses closed issues and pull requests", () => {
    expect(checkIssue(issue({ state: "closed" })).ok).toBe(false);
    expect(checkIssue(issue({ pull_request: {} })).ok).toBe(false);
  });

  it("adds in-progress once", () => {
    const first = checkIssue(issue());
    expect(first.ok).toBe(true);
    expect(first.addInProgress).toBe(true);
    expect(first.message).toContain("Size: M");
    const again = checkIssue(issue({ labels: [{ name: "ready" }, { name: "in-progress" }] }));
    expect(again.addInProgress).toBe(false);
  });
});

describe("flow open", () => {
  const small = "10\t2\tscripts/flow.ts\n";
  const input = {
    issue: issue(),
    template: TEMPLATE,
    numstat: small,
    branch: "b",
    existingPr: null,
  };

  it("open copies the acceptance criteria as unchecked boxes", () => {
    expect(extractCriteria(issue().body)).toEqual(["first thing", "second thing"]);
    const plan = planOpen({ ...input, summary: ["adds flow"], followUps: ["tidy labels"] });
    if (!plan.ok) throw new Error(plan.message);
    expect(plan.body).toContain("Closes #104\n\n## Summary");
    expect(plan.body).toContain("- [ ] first thing\n- [ ] second thing\n");
    expect(plan.body).not.toContain("[x]");
    expect(plan.body).not.toContain("not a criterion");
    expect(plan.body).toContain("- adds flow");
    expect(plan.body).toContain("## Follow-ups (not done here)\n- tidy labels");
    expect(plan.body).toContain("- [ ] `pnpm lint && pnpm typecheck && pnpm test` pass locally");
  });

  it("keeps template text for sections it has nothing for", () => {
    expect(buildPrBody(TEMPLATE, { issueNumber: 1, criteria: ["a"] })).toContain(
      "<!-- 1–3 bullets -->",
    );
  });

  it("open refuses an oversized diff", () => {
    const plan = planOpen({
      ...input,
      numstat: "300\t101\tscripts/flow.ts\n900\t0\tdocs/SPEC.md\n",
    });
    expect(plan.ok).toBe(false);
    expect(plan.ok ? "" : plan.message).toContain("401 changed lines");
  });

  it("allows exactly 400 counted lines, ignoring excluded files", () => {
    const plan = planOpen({ ...input, numstat: "400\t0\ta.ts\n5000\t0\tscripts/x.test.ts\n" });
    expect(plan.ok).toBe(true);
  });

  it("refuses when a PR is already open, on main, or without ready", () => {
    expect(planOpen({ ...input, existingPr: pr() }).ok).toBe(false);
    expect(planOpen({ ...input, existingPr: pr({ state: "closed", merged: true }) }).ok).toBe(true);
    expect(planOpen({ ...input, branch: "main" }).ok).toBe(false);
    expect(planOpen({ ...input, issue: issue({ labels: [] }) }).ok).toBe(false);
    expect(planOpen({ ...input, issue: issue({ body: "no criteria" }) }).ok).toBe(false);
  });
});

describe("flow api output", () => {
  it("flow open reports an empty gh response", () => {
    expect(() => parseGhJson("repos/{owner}/{repo}/pulls -X POST", "")).toThrow(
      "gh api repos/{owner}/{repo}/pulls -X POST: empty response",
    );
    expect(() => parseGhJson("x", "  \n")).toThrow("empty response");
  });
  it("flow open reports a non-JSON gh response", () => {
    expect(() => parseGhJson("x", "<html>oops</html>")).toThrow("gh api x: response was not JSON");
  });
  it("parses a successful gh response", () => {
    expect(parseGhJson("x", '{"number":7}')).toEqual({ number: 7 });
  });
});
