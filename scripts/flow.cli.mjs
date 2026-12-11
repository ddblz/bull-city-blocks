// Issue-to-PR loop helpers. Usage: pnpm flow <issue N | status | guard-push | open N [options]>
// REST only, through `gh api` (GraphQL and `gh pr` / `gh issue` are refused in cloud sessions).
// Never merges, approves or changes settings, and never reads or prints a token.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import {
  checkIssue,
  countUnresolved,
  evaluateGuardPush,
  evaluateStatus,
  parseGhJson,
  pickPullRequest,
  planOpen,
} from "./flow.ts";

const run = (cmd, args) =>
  execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const git = (...args) => run("git", args).trim();
// `{owner}`, `{repo}` and `{branch}` are filled in by gh from the checkout.
const api = (path, ...flags) => {
  const call = [path, ...flags.filter((f) => /^-X$|^(GET|POST|PUT|PATCH|DELETE)$/.test(f))].join(
    " ",
  );
  let output;
  try {
    output = run("gh", ["api", path, ...flags]);
  } catch (error) {
    const detail = error?.stderr?.toString().trim() || error?.message || error;
    throw new Error(`gh api ${call} failed: ${detail}`);
  }
  return parseGhJson(call, output);
};

const USAGE = `Usage: pnpm flow <command>
  issue <N>       check issue N is open and ready, print it, add in-progress
  status          PR state, checks, mergeable, review comments (non-zero if merged/closed)
  guard-push      run before every push: fails on a merged/closed PR or a branch behind main
  open <N> [--summary <text>]... [--follow-up <text>]... [--dry-run]`;

const currentBranch = () => git("rev-parse", "--abbrev-ref", "HEAD").replace(/^HEAD$/, "") || null;

function branchPr(branch) {
  if (!branch) return null;
  const found = pickPullRequest(
    api(`repos/{owner}/{repo}/pulls?state=all&per_page=100&head={owner}:${branch}`),
  );
  return found ? api(`repos/{owner}/{repo}/pulls/${found.number}`) : null;
}

function unresolvedComments(number) {
  try {
    return countUnresolved(api(`repos/{owner}/{repo}/pulls/${number}/ccr/review_threads`));
  } catch {
    return null;
  }
}

function behindMain() {
  git("fetch", "--quiet", "origin", "main");
  return Number(git("rev-list", "--count", "HEAD..origin/main"));
}

function finish({ ok, message }) {
  console.log(message);
  return ok ? 0 : 1;
}

function issueNumber(arg) {
  const n = Number(arg);
  if (!Number.isInteger(n) || n < 1) throw new Error(`Expected an issue number, got "${arg}".`);
  return n;
}

function main([command, ...args]) {
  switch (command) {
    case "issue": {
      const n = issueNumber(args[0]);
      const result = checkIssue(api(`repos/{owner}/{repo}/issues/${n}`));
      if (result.addInProgress) {
        api(`repos/{owner}/{repo}/issues/${n}/labels`, "-X", "POST", "-f", "labels[]=in-progress");
      }
      return finish(result);
    }
    case "status": {
      const branch = currentBranch();
      const pr = branchPr(branch);
      const runs = pr
        ? api(`repos/{owner}/{repo}/commits/${pr.head.sha}/check-runs?per_page=100`)
        : {};
      const unresolved = pr ? unresolvedComments(pr.number) : null;
      return finish(
        evaluateStatus({
          branch: branch ?? "(detached HEAD)",
          pr,
          checks: runs.check_runs ?? [],
          unresolved,
        }),
      );
    }
    case "guard-push": {
      const branch = currentBranch();
      return finish(evaluateGuardPush({ branch, pr: branchPr(branch), behindMain: behindMain() }));
    }
    case "open": {
      const n = issueNumber(args[0]);
      const { values: opts } = parseArgs({
        args: args.slice(1),
        options: {
          summary: { type: "string", multiple: true },
          "follow-up": { type: "string", multiple: true },
          "dry-run": { type: "boolean" },
        },
      });
      const branch = currentBranch();
      const behind = behindMain(); // also fetches origin/main
      const existingPr = branchPr(branch);
      const guard = evaluateGuardPush({ branch, pr: existingPr, behindMain: behind });
      if (!guard.ok) return finish(guard);
      const plan = planOpen({
        issue: api(`repos/{owner}/{repo}/issues/${n}`),
        template: readFileSync(".github/pull_request_template.md", "utf8"),
        numstat: git(
          "diff",
          "--numstat",
          "--no-renames",
          git("merge-base", "origin/main", "HEAD"),
          "HEAD",
        ),
        branch,
        existingPr,
        summary: opts.summary,
        followUps: opts["follow-up"],
      });
      console.log(plan.message);
      if (!plan.ok) return 1;
      if (opts["dry-run"])
        return finish({ ok: true, message: `\nTitle: ${plan.title}\n\n${plan.body}` });
      const fields = { title: plan.title, head: branch, base: "main", body: plan.body };
      const flags = Object.entries(fields).flatMap(([k, v]) => ["-f", `${k}=${v}`]);
      let pr;
      try {
        pr = api("repos/{owner}/{repo}/pulls", "-X", "POST", ...flags);
      } catch (error) {
        // The PR may exist even though the response was lost: look before the user retries.
        const found = branchPr(branch);
        if (!found) throw error;
        console.error(`flow: ${error.message}`);
        pr = found;
        console.log("The PR already exists, so do not retry.");
      }
      console.log(`PR #${pr.number}: ${pr.html_url}`);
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
  console.error(`flow: ${error?.stderr?.toString().trim() || error?.message || error}`);
  process.exitCode = 2;
}
