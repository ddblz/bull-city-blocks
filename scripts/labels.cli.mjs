// CI entry point for the label workflow (WORKFLOW §4). Usage: node scripts/labels.cli.mjs
// Reads the webhook payload at GITHUB_EVENT_PATH, plus GITHUB_EVENT_NAME, GITHUB_REPOSITORY and
// GH_TOKEN (the built-in GITHUB_TOKEN). For workflow_dispatch, ISSUES lists issues like "87 94 95".
// Reads and writes labels with `gh api` (REST only).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { closedIssues, labelChanges } from "./labels.ts";

const { GITHUB_EVENT_PATH, GITHUB_EVENT_NAME, GITHUB_REPOSITORY, ISSUES = "" } = process.env;
const payload = JSON.parse(readFileSync(GITHUB_EVENT_PATH, "utf8"));

const gh = (...args) => execFileSync("gh", ["api", ...args], { encoding: "utf8" });
const base = `repos/${GITHUB_REPOSITORY}/issues`;

/** Labels and state of each issue. Skips any that can't be read (a PR number, a typo). */
function readIssues(numbers) {
  const issues = {};
  for (const n of numbers) {
    try {
      const issue = JSON.parse(gh(`${base}/${n}`));
      if (issue.pull_request) continue; // a PR, not an issue
      issues[n] = { labels: issue.labels.map((l) => l.name), state: issue.state };
    } catch {
      console.log(`#${n}: not readable, skipped`);
    }
  }
  return issues;
}

let event;
if (GITHUB_EVENT_NAME === "issues") {
  const { issue, label } = payload;
  event = {
    type: "labeled",
    issue: issue.number,
    label: label.name,
    issues: readIssues([issue.number]),
  };
} else if (GITHUB_EVENT_NAME === "workflow_dispatch") {
  const numbers = ISSUES.split(/[\s,#]+/)
    .filter(Boolean)
    .map(Number);
  event = { type: "cleanup", issues: readIssues(numbers) };
} else {
  const pr = payload.pull_request;
  event = {
    type: "pull_request",
    action: payload.action,
    merged: pr.merged === true,
    state: pr.state,
    body: pr.body,
    issues: readIssues(closedIssues(pr.body)),
  };
}

const changes = labelChanges(event);
for (const { issue, add, remove } of changes) {
  if (add.length > 0) {
    gh("-X", "POST", `${base}/${issue}/labels`, ...add.flatMap((l) => ["-f", `labels[]=${l}`]));
  }
  for (const label of remove) {
    gh("-X", "DELETE", `${base}/${issue}/labels/${encodeURIComponent(label)}`);
  }
  console.log(`#${issue}: +[${add.join(", ")}] -[${remove.join(", ")}]`);
}
if (changes.length === 0) console.log("No label changes.");
