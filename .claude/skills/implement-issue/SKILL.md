---
name: implement-issue
description: Implement one owner-approved GitHub issue end to end and open a PR. Use when the owner says /implement-issue N.
---

# Implement issue N

> GitHub GraphQL is unavailable in cloud sessions, so use the REST API through `gh api`.

1. Run `pnpm flow issue N`. It prints the issue, **stops** (non-zero) unless the issue is open and labeled `ready`, and adds the `in-progress` label once. If it stops, tell the owner and do nothing else.
2. Pick the branch (rule: `docs/WORKFLOW.md` §1). **One issue per branch, one branch per PR.**
   - If the session was given a branch (check `git branch --show-current`), use it. Do not create or push any other name.
   - Otherwise create `claude/issue-N-<slug>` from the latest `origin/main`.
   - Then check the branch is clean: run `git fetch origin main`, `git log --oneline origin/main..HEAD` and `pnpm flow guard-push`. **Stop and tell the owner** if the branch already holds commits that are not for issue N, or if `guard-push` fails (for example because the branch's PR is merged or closed). Do not stack on it. Start a new session, or a new branch from the latest `origin/main`, for the issue.
3. Read `CLAUDE.md`, then only the docs sections the issue references.
4. Implement with tests. Run `pnpm lint && pnpm typecheck && pnpm test` locally before pushing.
5. If the issue has the `variant` label: run `pnpm sim --base base --variant <id> --games 10000` and commit `reports/<id>.md`.
6. Check the diff size with `git diff --stat origin/main`. If it is over 400 lines, excluding lockfiles, `content/`, `reports/`, `docs/`, test files, fixtures and `*.css`, stop and comment on the issue asking to split it.
7. Run `pnpm flow guard-push` before **every** push; if it fails, do not push, and follow what it says. Then push with `git push -u origin <branch>`, and open the PR with `pnpm flow open N --summary '<what changed>' --follow-up '<anything else you noticed>'` (add `--dry-run` to preview). It fills in `.github/pull_request_template.md` (with `Closes #N` and the acceptance criteria as unchecked boxes), re-checks the diff size from step 6, and refuses over 400 counted lines.
8. Wait for CI and watch the PR with `pnpm flow status` (checks, mergeable state, unresolved review comments). It exits non-zero if the PR is merged or closed: stop pushing to that branch. On failure, fix, run `pnpm flow guard-push`, and push, **at most 2 times**. If it still fails, comment `blocked: <diagnosis>` with `gh api repos/{owner}/{repo}/issues/N/comments -F body=@<file>`, add the `blocked` label and stop.
9. When the PR is merged, this branch is finished. For the next issue, start a new session, or (if the environment lets you push more than one branch) create a new branch from the latest `origin/main`. Never push another issue's work to this branch. Open one PR per issue, with exactly one `Closes #N`.
10. Never merge, never approve, never push to `main`.
