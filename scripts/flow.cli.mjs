// Issue-to-PR loop helpers. Usage: pnpm flow <issue N | status | guard-push | open N [options]>
// REST only, through `gh api` (GraphQL and `gh pr` / `gh issue` are refused in cloud sessions).
// Never merges, approves or changes settings, and never reads or prints a token.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import {
  checkIssue,
  countUnresolved,
  evaluateGuardPush,
  evaluateStatus,
  pickPullRequest,
  planOpen,
} from "./flow.ts";

const run = (cmd, args) =>
  execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const git = (...args) => run("git", args).trim();
// `{owner}`, `{repo}` and `{branch}` are filled in by gh from the checkout.
const api = (path, ...flags) => JSON.parse(run("gh", ["api", path, ...flags]));

const USAGE = `Usage: pnpm flow <command>
  issue <N>       check issue N is open and ready, print it, add in-progress
  status          PR state, checks, mergeable, review comments (non-zero if merged/closed)
  guard-push      run before every push: fails on a merged/closed PR or a branch behind main
  open <N> [--summary <text>]... [--follow-up <text>]... [--title <text>] [--dry-run]`;

function currentBranch() {
  try {
    return git("symbolic-ref", "--short", "HEAD");
  } catch {
    return null;
  }
}

function branchPr(branch) {
  if (!branch) return null;
  const prs = api(`repos/{owner}/{repo}/pulls?state=all&per_page=100&head={owner}:${branch}`);
  const found = pickPullRequest(prs);
  return found ? api(`repos/{owner}/{repo}/pulls/${found.number}`) : null;
}

function readThreads(number) {
  try {
    return api(`repos/{owner}/{repo}/pulls/${number}/ccr/review_threads`);
  } catch {
    return null;
  }
}

function fetchMain() {
  git("fetch", "--quiet", "origin", "main");
}

function finish({ ok, message }) {
  console.log(message);
  return ok ? 0 : 1;
}

function parseOpenArgs(args) {
  const opts = { summary: [], followUps: [], dryRun: false, title: undefined };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--summary") opts.summary.push(args[++i]);
    else if (a === "--follow-up") opts.followUps.push(args[++i]);
    else if (a === "--title") opts.title = args[++i];
    else throw new Error(`Unknown option ${a}`);
  }
  return opts;
}

function issueNumber(arg) {
  const n = Number(arg);
  if (!Number.isInteger(n) || n < 1)
    throw new Error(`Expected an issue number, got "${arg ?? ""}".`);
  return n;
}

function main([command, ...args]) {
  switch (command) {
    case "issue": {
      const n = issueNumber(args[0]);
      const result = checkIssue(api(`repos/{owner}/{repo}/issues/${n}`));
      if (result.ok && result.addInProgress) {
        api(`repos/{owner}/{repo}/issues/${n}/labels`, "-X", "POST", "-f", "labels[]=in-progress");
      }
      return finish(result);
    }
    case "status": {
      const branch = currentBranch();
      const pr = branchPr(branch);
      const checks = pr
        ? api(`repos/{owner}/{repo}/commits/${pr.head.sha}/check-runs?per_page=100`).check_runs
        : [];
      return finish(
        evaluateStatus({
          branch: branch ?? "(detached HEAD)",
          pr,
          checks,
          unresolved: pr ? countUnresolved(readThreads(pr.number)) : null,
          localSha: git("rev-parse", "HEAD"),
        }),
      );
    }
    case "guard-push": {
      const branch = currentBranch();
      fetchMain();
      return finish(
        evaluateGuardPush({
          branch,
          pr: branchPr(branch),
          behindMain: Number(git("rev-list", "--count", "HEAD..origin/main")),
        }),
      );
    }
    case "open": {
      const n = issueNumber(args[0]);
      const opts = parseOpenArgs(args.slice(1));
      const branch = currentBranch();
      fetchMain();
      const base = git("merge-base", "origin/main", "HEAD");
      const plan = planOpen({
        issue: api(`repos/{owner}/{repo}/issues/${n}`),
        template: readFileSync(".github/pull_request_template.md", "utf8"),
        numstat: git("diff", "--numstat", "--no-renames", base, "HEAD"),
        branch,
        existingPr: branchPr(branch),
        summary: opts.summary,
        followUps: opts.followUps,
        title: opts.title,
      });
      if (!plan.ok) return finish(plan);
      console.log(plan.message);
      if (opts.dryRun) {
        console.log(`\nTitle: ${plan.title}\n\n${plan.body}`);
        return 0;
      }
      const guard = evaluateGuardPush({
        branch,
        pr: null,
        behindMain: Number(git("rev-list", "--count", "HEAD..origin/main")),
      });
      if (!guard.ok) return finish(guard);
      const pr = api(
        "repos/{owner}/{repo}/pulls",
        "-X",
        "POST",
        "-f",
        `title=${plan.title}`,
        "-f",
        `head=${branch}`,
        "-f",
        "base=main",
        "-f",
        `body=${plan.body}`,
      );
      console.log(`Opened PR #${pr.number}: ${pr.html_url}`);
      return 0;
    }
    default:
      console.log(USAGE);
      return command ? 1 : 0;
  }
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  const detail = error?.stderr?.toString().trim() || error?.message || String(error);
  console.error(`flow: ${detail}`);
  process.exitCode = 2;
}
