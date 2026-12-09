/** Pure logic for the issue-label workflow (WORKFLOW §4). No I/O here; see labels.cli.mjs. */

export const IN_PROGRESS = "in-progress";
export const READY = "ready";
export const DRAFT = "draft";
export const BLOCKED = "blocked";
/** Labels that say "this is live". Only these are ever removed; every other label is left alone. */
export const WORKING_LABELS = [IN_PROGRESS, READY, DRAFT, BLOCKED] as const;

/** Labels (and state) of the issues an event can touch, keyed by issue number. */
type IssueState = { labels: readonly string[]; state?: "open" | "closed" };
type Issues = Readonly<Record<number, IssueState | undefined>>;

export type LabelEvent =
  /** A PR opened, reopened, edited or closed. `body` is the PR description. */
  | {
      type: "pull_request";
      action: "opened" | "reopened" | "edited" | "closed";
      merged: boolean;
      /** The PR's state now: an edit to an already-closed PR must not restart the work. */
      state: "open" | "closed";
      body: string | null;
      issues: Issues;
    }
  /** A label was added to an issue. */
  | { type: "labeled"; issue: number; label: string; issues: Issues }
  /** One-off cleanup (workflow_dispatch): clear the working labels from closed issues. */
  | { type: "cleanup"; issues: Issues };

export interface LabelChange {
  issue: number;
  add: string[];
  remove: string[];
}

/** Every distinct issue number named by a `Closes #N` / `Closed #N` / `Close #N`, ascending. */
export function closedIssues(prBody: string | null): number[] {
  const numbers = [...(prBody ?? "").matchAll(/\bclos(?:e|es|ed)\s+#(\d+)\b/gi)].map((m) =>
    Number(m[1]),
  );
  return [...new Set(numbers)].sort((a, b) => a - b);
}

/** What the event wants for one issue, before it is checked against the labels already there. */
function wanted(event: LabelEvent, issue: number): { add: string[]; remove: string[] } {
  const none = { add: [], remove: [] };
  const issueState = event.issues[issue];
  switch (event.type) {
    case "pull_request":
      if (event.action !== "closed") {
        // Opening a PR starts the work, but only on an issue the owner approved.
        return event.state === "open" && issueState?.labels.includes(READY)
          ? { add: [IN_PROGRESS], remove: [] }
          : none;
      }
      return { add: [], remove: event.merged ? [...WORKING_LABELS] : [IN_PROGRESS] };
    case "labeled":
      return event.label === READY ? { add: [], remove: [DRAFT] } : none;
    case "cleanup":
      return issueState?.state === "closed" ? { add: [], remove: [...WORKING_LABELS] } : none;
  }
}

/**
 * The label changes an event calls for, one entry per issue that actually changes.
 * Idempotent: an issue that already has the right labels gives no entry.
 */
export function labelChanges(event: LabelEvent): LabelChange[] {
  let targets: number[];
  if (event.type === "pull_request") targets = closedIssues(event.body);
  else if (event.type === "labeled") targets = [event.issue];
  else targets = Object.keys(event.issues).map(Number);

  const changes: LabelChange[] = [];
  for (const issue of targets) {
    const current = event.issues[issue]?.labels;
    if (current === undefined) continue; // not an issue we could read (a PR number, a typo)
    const { add, remove } = wanted(event, issue);
    const change = {
      issue,
      add: add.filter((l) => !current.includes(l)),
      remove: remove.filter((l) => current.includes(l)),
    };
    if (change.add.length > 0 || change.remove.length > 0) changes.push(change);
  }
  return changes;
}
