/** Pure logic for `pnpm flow` (issue-to-PR loop helpers). No I/O here; see flow.cli.mjs. */
import { type DiffSize, MAX_CHANGED_LINES, measureDiff } from "./diff-size";

export interface Issue {
  number: number;
  title: string;
  body: string | null;
  state: string;
  labels: { name: string }[];
  pull_request?: unknown;
}

export interface PullRequest {
  number: number;
  state: string;
  merged?: boolean;
  merged_at?: string | null;
  html_url?: string;
  body?: string | null;
  head: { sha: string; ref?: string };
  mergeable?: boolean | null;
  mergeable_state?: string;
}

export interface CheckRun {
  name: string;
  status: string;
  conclusion: string | null;
}

export type PrState = "open" | "merged" | "closed";
export type Result = { ok: boolean; message: string };

const labelNames = (issue: Issue) => issue.labels.map((l) => l.name);

/** The issue's size: the `size:*` label, else the first word under "## Size". */
export function issueSize(issue: Issue): string {
  const label = labelNames(issue).find((n) => n.startsWith("size:"));
  if (label) return label.slice("size:".length);
  return /^## Size\s*\n+\s*(\S+)/m.exec(issue.body ?? "")?.[1] ?? "unknown";
}

export interface IssueCheck extends Result {
  addInProgress: boolean;
}

/** `flow issue N`: stops unless the issue is open, a real issue and labeled `ready`. */
export function checkIssue(issue: Issue): IssueCheck {
  const labels = labelNames(issue);
  const stop = (why: string): IssueCheck => ({
    ok: false,
    message: `Stop: #${issue.number} ${why}. Tell the owner and do nothing else.`,
    addInProgress: false,
  });
  if (issue.pull_request) return stop("is a pull request, not an issue");
  if (issue.state !== "open") return stop(`is ${issue.state}`);
  if (!labels.includes("ready")) return stop("does not have the `ready` label");
  const addInProgress = !labels.includes("in-progress");
  const lines = [
    `#${issue.number}: ${issue.title}`,
    `Size: ${issueSize(issue)}`,
    `Labels: ${labels.join(", ")}`,
    addInProgress ? "Added label: in-progress" : "Label in-progress was already set",
    "",
    issue.body ?? "",
  ];
  return { ok: true, message: lines.join("\n"), addInProgress };
}

export function prState(pr: PullRequest): PrState {
  if (pr.merged || pr.merged_at) return "merged";
  return pr.state === "open" ? "open" : "closed";
}

/** Picks the PR for a branch from a `state=all` listing: an open one wins, else the newest. */
export function pickPullRequest(prs: PullRequest[]): PullRequest | null {
  const open = prs.find((pr) => prState(pr) === "open");
  if (open) return open;
  return [...prs].sort((a, b) => b.number - a.number)[0] ?? null;
}

export interface ChecksSummary {
  passed: number;
  failed: number;
  running: number;
  failedNames: string[];
}

const PASSING = new Set(["success", "neutral", "skipped"]);

export function summarizeChecks(runs: CheckRun[]): ChecksSummary {
  const summary: ChecksSummary = { passed: 0, failed: 0, running: 0, failedNames: [] };
  for (const run of runs) {
    if (run.status !== "completed") summary.running++;
    else if (run.conclusion && PASSING.has(run.conclusion)) summary.passed++;
    else {
      summary.failed++;
      summary.failedNames.push(run.name);
    }
  }
  return summary;
}

/** Issue numbers a PR body closes (`Closes #N`, `Fixes #N`, `Resolves #N`). */
export function linkedIssues(body: string | null | undefined): number[] {
  const found = new Set<number>();
  for (const m of (body ?? "").matchAll(
    /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s*:?\s+#(\d+)/gi,
  )) {
    found.add(Number(m[1]));
  }
  return [...found].sort((a, b) => a - b);
}

/** Review threads as returned by the REST `ccr/review_threads` endpoint. `null` = unavailable. */
export function countUnresolved(threads: unknown): number | null {
  if (!Array.isArray(threads)) return null;
  return threads.filter((t) => {
    const x = (t ?? {}) as Record<string, unknown>;
    return !(x.isResolved ?? x.is_resolved ?? x.resolved);
  }).length;
}

export interface StatusInput {
  branch: string;
  pr: PullRequest | null;
  checks: CheckRun[];
  unresolved: number | null;
  localSha?: string;
}

/** `flow status`: ok only while the PR is open. Failing checks are reported, not an error. */
export function evaluateStatus(input: StatusInput): Result {
  const { branch, pr } = input;
  if (!pr) return { ok: false, message: `No pull request found for branch ${branch}.` };
  const state = prState(pr);
  const c = summarizeChecks(input.checks);
  const links = linkedIssues(pr.body);
  const lines = [
    `PR #${pr.number} (${branch}): ${state.toUpperCase()}${pr.html_url ? ` ${pr.html_url}` : ""}`,
    `Head: ${pr.head.sha.slice(0, 7)}${
      input.localSha && input.localSha !== pr.head.sha
        ? ` (local HEAD is ${input.localSha.slice(0, 7)}: unpushed or ahead)`
        : ""
    }`,
    `Checks: ${c.passed} passed, ${c.failed} failed, ${c.running} running${
      c.failedNames.length ? ` (failed: ${c.failedNames.join(", ")})` : ""
    }`,
    `Mergeable: ${pr.mergeable_state ?? (pr.mergeable == null ? "unknown" : String(pr.mergeable))}`,
    `Unresolved review comments: ${input.unresolved ?? "unknown"}`,
    `Linked issues: ${links.length ? links.map((n) => `#${n}`).join(", ") : "none"}`,
  ];
  if (state !== "open") {
    lines.push(`Stop: the PR is ${state}. Do not push to this branch; restart from main.`);
  }
  return { ok: state === "open", message: lines.join("\n") };
}

export interface GuardInput {
  branch: string | null;
  pr: PullRequest | null;
  /** Commits on origin/main that the branch does not have. */
  behindMain: number;
}

/** `flow guard-push`: run before every push. Collects every reason the push is unsafe. */
export function evaluateGuardPush(input: GuardInput): Result {
  const { branch, pr, behindMain } = input;
  const problems: string[] = [];
  if (!branch) problems.push("HEAD is detached: create a branch first");
  else if (branch === "main") problems.push("never push to main: work on a branch");
  if (pr && prState(pr) !== "open") {
    problems.push(
      `PR #${pr.number} for ${branch} is ${prState(pr)}: do not push more commits to it. ` +
        "Restart the branch from the latest origin/main (cherry-pick or rebase any unmerged " +
        "commits onto it) and open a new PR.",
    );
  }
  if (behindMain > 0) {
    problems.push(
      `${branch ?? "HEAD"} is ${behindMain} commit${behindMain === 1 ? "" : "s"} behind origin/main: ` +
        "merge origin/main into the branch (or restart it from main), then run guard-push again.",
    );
  }
  if (problems.length) {
    return {
      ok: false,
      message: `guard-push FAILED:\n${problems.map((p) => `- ${p}`).join("\n")}`,
    };
  }
  return {
    ok: true,
    message: `guard-push ok: ${branch} is up to date with main${pr ? ` and PR #${pr.number} is open` : ""}.`,
  };
}

/** The checkbox items under "## Acceptance criteria", as plain text. */
export function extractCriteria(body: string | null | undefined): string[] {
  const section = /^## Acceptance criteria[^\n]*\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(body ?? "");
  if (!section?.[1]) return [];
  return [...section[1].matchAll(/^\s*[-*]\s+\[[ xX]\]\s+(.+?)\s*$/gm)].map((m) => m[1] as string);
}

export interface BodyOptions {
  issueNumber: number;
  criteria: string[];
  summary?: string[] | undefined;
  followUps?: string[] | undefined;
}

const bullets = (items: string[]) => items.map((i) => `- ${i}`).join("\n");

/** Fills `.github/pull_request_template.md`: closes line, criteria as unchecked boxes, verification kept. */
export function buildPrBody(template: string, o: BodyOptions): string {
  let body = template.replace(/^Closes #\s*$/m, `Closes #${o.issueNumber}`);
  body = replaceSection(body, "Summary", o.summary?.length ? bullets(o.summary) : undefined);
  body = replaceSection(
    body,
    "Acceptance criteria",
    o.criteria.map((c) => `- [ ] ${c}`).join("\n"),
  );
  body = replaceSection(
    body,
    "Follow-ups (not done here)",
    o.followUps?.length ? bullets(o.followUps) : undefined,
  );
  return body;
}

/** Replaces a `## heading` section's content; with `undefined`, leaves the template text as is. */
function replaceSection(doc: string, heading: string, content: string | undefined): string {
  if (content === undefined) return doc;
  const start = doc.indexOf(`## ${heading}`);
  if (start < 0) return `${doc.trimEnd()}\n\n## ${heading}\n${content}\n`;
  const lineEnd = doc.indexOf("\n", start);
  const next = lineEnd < 0 ? -1 : doc.indexOf("\n## ", lineEnd);
  const head = doc.slice(0, lineEnd < 0 ? doc.length : lineEnd + 1);
  return `${head}${content}\n${next < 0 ? "" : `${doc.slice(next)}`}`;
}

export interface OpenInput {
  issue: Issue;
  template: string;
  numstat: string;
  branch: string | null;
  existingPr: PullRequest | null;
  summary?: string[] | undefined;
  followUps?: string[] | undefined;
  title?: string | undefined;
}

export type OpenPlan =
  | { ok: false; message: string }
  | { ok: true; message: string; title: string; body: string; size: DiffSize };

/** `flow open N`: builds the PR, or says why it must not be opened. */
export function planOpen(input: OpenInput): OpenPlan {
  const { issue, branch, existingPr } = input;
  const fail = (message: string): OpenPlan => ({ ok: false, message });
  if (!branch || branch === "main") return fail("Stop: open a PR from a branch, not main.");
  const issueCheck = checkIssue(issue);
  if (!issueCheck.ok) return fail(issueCheck.message);
  if (existingPr && prState(existingPr) === "open") {
    return fail(`Stop: PR #${existingPr.number} is already open for ${branch}.`);
  }
  const criteria = extractCriteria(issue.body);
  if (!criteria.length)
    return fail(`Stop: #${issue.number} has no acceptance criteria checkboxes.`);
  const size = measureDiff(input.numstat);
  if (!size.ok) {
    return fail(
      `Stop: the diff counts ${size.counted} changed lines, over the ${MAX_CHANGED_LINES}-line limit. ` +
        `Comment on #${issue.number} asking the owner to split it.`,
    );
  }
  const body = buildPrBody(input.template, {
    issueNumber: issue.number,
    criteria,
    summary: input.summary,
    followUps: input.followUps,
  });
  return {
    ok: true,
    title: input.title ?? issue.title,
    body,
    size,
    message: `Diff size: ${size.counted} counted lines (limit ${MAX_CHANGED_LINES}), ${size.excluded} excluded.`,
  };
}
