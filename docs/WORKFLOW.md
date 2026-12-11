# Development Workflow & Guardrails

> Status: **DRAFT v0.1, awaiting owner approval.**
>
> **Owner:** decides what to build, and approves every issue and every merge.
> **Claude:** drafts issues, implements, self-checks, reviews.

## 1. The loop

```mermaid
flowchart TD
  idea(["💡 Owner: idea / rule change"]) --> draft["Claude session: /draft-issue<br/>asks clarifying Qs, writes spec'd issue"]
  draft --> gate1{"🧑 Owner reviews issue"}
  gate1 -->|"feedback"| draft
  gate1 -->|"approve: add label 'ready'"| impl["Claude session: /implement-issue N<br/>branch → code → tests → sim report (if variant)"]
  impl --> pr["PR opened (template filled)"]
  pr --> ci["CI: lint · types · tests · diff-size · sim smoke"]
  ci -->|"fail (max 2 fix attempts)"| impl
  ci -->|"still failing"| stuck["Claude comments 'blocked' + stops"]
  ci -->|pass| review["Claude session: /review-pr N<br/>(fresh session, posts review comments)"]
  review --> gate2{"🧑 Owner reviews PR + Claude's review"}
  gate2 -->|"feedback comments"| impl
  gate2 -->|"approve + merge"| main[("main")]
  stuck --> gate2
```

There are two human gates, and nothing gets past them on its own:

- **Gate 1:** an issue isn't worked on until the owner adds the `ready` label.
- **Gate 2:** nothing reaches `main` without the owner's approval and a merge. Claude cannot merge.

### Branch rule: one issue, one session, one branch, one PR

Each PR has exactly one `Closes #N`. The 400-line limit and the review step both assume that.

- **Default: one session per issue.** A cloud session may only push to the branch it was given (for example `claude/<topic>`). `/implement-issue N` works on that branch and opens one PR from it.
- **Several issues in a row:** start a new session for each. Alternatively, in one session, start a new branch from the latest `origin/main` after each merge (`claude/issue-N-<slug>`), which only works where the environment allows pushing more than one branch.
- **Never** push to a branch whose PR is merged or closed, and never stack a second issue's commits on a branch. `pnpm flow guard-push` fails in both cases, and `pnpm flow open` runs the same check. `/implement-issue` also stops at the start if the branch already holds commits for another issue.
- Check the exit code of `pnpm flow guard-push` directly, as in `pnpm flow guard-push && git push -u origin <branch>`. Never pipe it through `tail`, `head` or similar: the pipe returns the last command's status, so a failure is lost and a stale branch can be pushed.
- **Pushable branches (owner setting):** sessions push to `claude/*` branches. No other pattern is configured, so `/implement-issue` never invents one. If the owner enables more patterns in the cloud environment, record them on this line.

## 2. Hard guardrails (enforced, not just requested)

The server-side settings behind these are in §7. `.claude/settings.json` is only a second line of defense.

| Guardrail | How it's enforced |
|---|---|
| No direct pushes to `main` | GitHub branch protection on `main`: pull request required and force pushes blocked. Claude acts through the owner's GitHub identity, so GitHub's "required approvals" can't be used: the owner's merge **is** the approval |
| Claude can't merge or approve | `.claude/settings.json` denies `gh pr merge`, approve and merge calls through `gh api`, pushes to `main`, and `DELETE` calls. Cloud sessions also can't change repo settings or branch protection; the GitHub proxy refuses those writes |
| CI must pass | The `main` ruleset requires the single `ci-gate` check (§7) |
| Small pull requests | CI fails when the diff is over **400 changed lines**, excluding lockfiles, `content/`, `reports/`, `docs/`, test files (`*.test.ts`), fixtures (`fixtures/`, `__fixtures__/`) and stylesheets (`*.css`) |
| No surprise dependencies | CI fails when `package.json` dependencies change unless the issue has the `deps-approved` label |
| No secrets in cloud sessions | The environment has no production credentials, and network access is limited to package registries and GitHub |
| Simulation runs are bounded | CI runs 500 games, and the CLI refuses to run more than 50,000 games without `--i-mean-it` |
| Findings stay current | A `variant` PR must add or update its row in `docs/FINDINGS.md`; `scripts/findings.test.ts` fails if a variant report has no row |

## 3. Cost controls

| Lever | Rule |
|---|---|
| One issue per session | Sessions start fresh, so long contexts don't pile up cost |
| Issue size | Issues must be **S** (≤ ~150 lines) or **M** (≤ ~400 lines). Anything bigger gets split by `/draft-issue` |
| Model choice | Implementation and fixes use the cheaper default model. The strongest model is used only for spec and architecture changes, or when the owner asks for it |
| Retry cap | 2 CI-fix attempts at most, then stop and comment `blocked:` with a diagnosis |
| Context is precomputed | `CLAUDE.md` and these docs tell the agent where things are, so it doesn't spend tokens exploring |
| Setup script | Dependencies install when the environment is built, not at the start of every session |
| Manual starts | The owner starts each implementation session manually. Scheduled automation comes later, once the owner opts in |

## 4. Issue lifecycle and labels

| Label | Meaning | Set by | Removed by |
|---|---|---|---|
| `draft` | Written by Claude, not yet approved | `/draft-issue` | The labels workflow, when `ready` is added |
| `ready` | Approved by the owner, OK to implement | Owner | The labels workflow, when the closing PR merges |
| `in-progress` | A session is working on it | The labels workflow, when a PR with `Closes #N` is opened, reopened or edited and #N is `ready` | The labels workflow, when that PR is merged or closed |
| `blocked` | The agent stopped and needs the owner | The agent (with its `blocked:` comment) | The labels workflow, when the closing PR merges; otherwise the owner |
| `variant` | Proposes a rule variant, so a simulation report is required | Whoever drafts the issue | Never |
| `deps-approved` | The owner allows dependency changes for this issue | Owner | Never |
| `size:S` / `size:M` | Size estimate | Whoever drafts the issue | Never |

`.github/workflows/labels.yml` keeps the working labels in step (logic in `scripts/labels.ts`; it uses only the built-in `GITHUB_TOKEN` and `gh api`). It reads every `Closes #N` in a PR body, so one PR can move several issues. Sessions can't delete labels, so removal is the workflow's job. It never touches `size:*`, `variant`, `deps-approved` or `bug`, and running it twice changes nothing.

| Event | Effect |
|---|---|
| PR opened, reopened or edited, with `Closes #N` | Adds `in-progress` to #N, only if #N is `ready` |
| PR merged | Removes `in-progress`, `ready`, `draft` and `blocked` from each closed issue |
| PR closed without merging | Removes `in-progress` from each linked issue |
| `ready` added to an issue | Removes `draft` |

**Why `pull_request`, not `pull_request_target`.** GitHub restricts `pull_request_target` on public repositories by default, so a workflow using it fails with `startup_failure` on every PR (it did, 11 times, until this was changed). The workflow runs on `pull_request` instead. All of this project's PRs are from branches in this repository, so its token has the permissions the workflow declares; a PR from a fork would get a read-only token and simply not be labelled. The job checks out the PR's *base* commit, so the script that runs with the write token comes from the base branch, never from the PR's own code. The alternative, an owner-set Actions policy that allows `pull_request_target`, was not chosen: it widens a security-sensitive setting for little gain.

**One-off cleanup.** Issues that were closed before the workflow worked still carry `in-progress`; the PR that fixed the trigger (#126) lists them. After the workflow is merged, the owner runs *Actions → Labels → Run workflow* with `issues` set to that list. That removes the working labels from those issues, and only if they are closed.

## 5. Commands (Claude Code skills in `.claude/skills/`)

| Command | Who runs it | What it does |
|---|---|---|
| `/draft-issue <idea>` | Owner | Asks up to 3 clarifying questions, then writes an issue using the template, with acceptance criteria and a test plan, and opens it with the `draft` label |
| `/implement-issue <N>` | Owner (starts the session) | Checks for the `ready` label, uses the session's branch (§1), implements, tests, runs a full simulation for `variant` issues, opens a pull request |
| `/review-pr <N>` | Owner (in a fresh session) | Reviews the pull request against the issue and the spec, then posts comments. It never approves |

## 6. Automation later (opt-in)

Each step requires the owner's go-ahead:

1. A scheduled task picks up the oldest `ready` issue once a day.
2. When a pull request opens, a review session starts automatically.
3. Auto-merge for `size:S` pull requests that touch only `rulesets/` and `reports/`.

## 7. Repository settings (owner only)

§2 lists the guardrails. This section is the **server-side** enforcement behind them. Only the owner can change these settings; Claude sessions are denied by design and must not try. `.claude/settings.json` is a second line of defense for the same rules, not the primary one: it blocks accidents, but a determined session can find a way around a command-pattern deny list, and a GitHub ruleset cannot be bypassed that way.

### 7.1 Ruleset on `main` (Settings → Rules → Rulesets → New branch ruleset)

| Setting | Value | Why |
|---|---|---|
| Target | Default branch (`main`), enforcement **Active** | A ruleset in "Evaluate" mode enforces nothing |
| Restrict deletions | On | `main` can't be deleted |
| Block force pushes | On | History on `main` can't be rewritten |
| Require a pull request before merging | On, **1 approval**, **Require review from Code Owners**, dismiss stale approvals on new commits | Nothing reaches `main` without the owner (`.github/CODEOWNERS`). Dismissing stale approvals stops a push after approval from slipping in |
| Require status checks to pass | Only **`ci-gate`**, with "Require branches to be up to date" on | One stable name. Adding, renaming or removing a CI job never silently drops it from the required set. A PR can't merge before CI has finished, because a pending or missing `ci-gate` blocks it |
| Bypass list | Empty | Not even the owner can push straight to `main` |

`ci-gate` (in `.github/workflows/ci.yml`) `needs` `check`, `diff-size`, `deps-gate` and `sim-smoke` and runs with `if: always()`. It fails unless all four finished `success`, so a failed, cancelled or skipped job turns it red. To add a CI check: add it to the workflow and to `ci-gate`'s `needs`. Don't touch the ruleset.

### 7.2 A separate GitHub identity for Claude sessions

Claude sessions must not use the owner's token. Otherwise GitHub treats the PR author and the approver as the same person, and "required approvals" can't separate them.

1. Create a GitHub App (preferred) or a machine user, for example `bull-city-blocks-claude`.
2. Install it on **this repository only**.
3. Permissions: Contents read & write, Pull requests read & write, Issues read & write, Metadata read. **No** Administration, no Actions/Workflows write, no merge or delete rights. With a machine user, give it **Write** (not Maintain or Admin) as a collaborator.
4. It must not be a code owner and must not be in the ruleset bypass list. Because the owner is the sole code owner, its approval can't count either.
5. Store its credentials as the cloud environment's GitHub credential, replacing the owner's token. Rotate them if exposed.

Result: a PR opened by Claude needs the owner's approval, and the Claude identity can't approve or merge it.

### 7.3 How the owner verifies each setting

Record the output in the PR that introduces the settings (not in the repo).

| Check | How | Expected |
|---|---|---|
| Ruleset active | `gh api repos/ddblz/bull-city-blocks/rulesets --jq '.[] \| {name, enforcement}'`, or the Rules settings page | `main` ruleset, `enforcement: active` |
| Rules in effect | `gh api repos/ddblz/bull-city-blocks/rules/branches/main --jq '.[].type'` | includes `deletion`, `non_fast_forward`, `pull_request`, `required_status_checks` |
| One required check | `gh api repos/ddblz/bull-city-blocks/rules/branches/main --jq '.[] \| select(.type=="required_status_checks") \| .parameters.required_status_checks[].context'` | exactly `ci-gate` |
| Direct push rejected | `git push origin HEAD:main` from a scratch clone, then the same with `--force` | Both rejected by GitHub |
| `ci-gate` goes red | Open a throwaway draft PR with a deliberate lint error | `check` fails, `ci-gate` fails, merge button blocked. Close the PR without merging |
| Can't merge before CI finishes | On any fresh PR, look at the merge box right after the push | Blocked while `ci-gate` is pending |
| Claude identity limits | A PR opened by the Claude identity | Merge blocked until the owner approves; the identity's own approval or merge attempt is rejected |
| App permissions | The App's settings page, or `gh api /repos/ddblz/bull-city-blocks/installation` as the App | Only the permissions listed in §7.2, installed on one repository |

## 8. Dependency updates

- `.github/dependabot.yml` keeps GitHub Actions up to date (weekly, one grouped PR). Third-party actions are pinned to a full commit SHA with the version in a trailing comment; Dependabot updates both.
- npm updates stay **manual**. Dependabot version PRs change `package.json`, which the `deps-gate` CI check rejects without a `deps-approved` issue, by design. Dependabot security alerts for npm are the owner's to turn on in the repository settings.
