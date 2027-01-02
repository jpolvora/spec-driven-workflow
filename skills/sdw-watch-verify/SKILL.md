---
name: sdw-watch-verify
description: Watch an active sdw-batch/sdw-run session read-only in parallel, run isolated /tmp sdw-verify adversarial probes on each merged PR and on open PRs of failed items in halted/finished batches, and file follow-up GitHub issues (manual approval by default, or --auto).
invocation_names:
  - sdw-watch-verify
  - /sdw-watch-verify
---
# sdw-watch-verify

> When this skill is loaded, output "sdw-watch-verify loaded."
> Version: read `version` from `package.json` and render it as `v<version>`; never hardcode the version in this skill.

Read-only parallel watcher and verifier for an active `sdw-batch` / `sdw-run` session in a second agent session, without touching the active checkout or `.git/worktrees`. It is the companion feeding `sdw-batch --loop`: confirmed defects filed as issues are picked up by a parallel `sdw-batch --loop` session at its next iteration boundary.

> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md), [`sdw-monitor`](../sdw-monitor/SKILL.md), and [`sdw-verify`](../sdw-verify/SKILL.md). Never edit, stage, commit, checkout, stash, or mutate the repository working tree or `.git/worktrees` while watching.

## Invocation & Modes

- `/sdw-watch-verify [batchId]` — **Manual mode (default):** watch read-only, run isolated `/tmp` adversarial probes on each merged PR and on open PRs of `failed` items in halted/finished batches, present a numbered findings report, and **wait for explicit per-finding user approval** before opening any GitHub issue.
- `/sdw-watch-verify [batchId] --auto` — **Auto mode:** pre-authorizes isolated `/tmp` adversarial probes AND automatic GitHub issue creation for confirmed defects via `sdw-spec issue create --provider github` (using scratch files outside the repo, zero local repo writes); anchor every `--auto` run through `node skills/sdw-watch-verify/scripts/watch_verify.cjs` (`recordWatchState`, `guardReadOnlyCommand`, `withIsolatedProbe`), which records durable watcher state under `.sdw/verify/<batchId>.json` (`probed`, `unprobed`, `probeResults`, `filedIssues`) and isolates each probe in `/tmp/sdw-verify-*` with guaranteed cleanup.

## Steps

1. **Snapshot the active batch (read-only).**
   Run `node skills/sdw-monitor/scripts/sdw_monitor.cjs --once` (and optionally `node skills/sdw-batch/scripts/sdw_batch.cjs status <batchId>`) to identify the active batch, current spec, and open PRs.
   - Done when: active `batchId` and current item index are known. If the snapshot batch status is already terminal (`halted`, `completed`, `completed_with_errors`, or `failed`), skip Step 2 (no transition event will fire) and go straight to the Step 3 open-PR sweep.

2. **Watch for the next delivery event.**
   Start a continuous event stream in the background (`node skills/sdw-monitor/scripts/sdw_monitor.cjs --watch --ndjson --interval 15 &`) and react to `run_finished`, `batch_advanced`, and `batch_finished`; stop the watcher as soon as `batch_finished` fires (or a re-snapshot shows the batch terminal) before proceeding to Step 3, because `--watch` alone never exits (only `--until` self-terminates) and must not run in the foreground. Do not use a single `--until run_finished`/`--until batch_advanced` wait as the sole gate, because a failing run halts without either event. If a `--until` wait is used, restart it immediately after each advance, and on timeout (exit `124`) re-snapshot with `--once`: when the manifest is terminal, proceed directly to Step 3.
   - Done when: `run_finished`, `batch_advanced`, or `batch_finished` fires for a completed/merged item, `batch_finished` fires for a halted batch with `failed` items, or a re-snapshot shows the batch already terminal.

3. **Inspect the merged PR and spec (read-only); cover halted-batch open PRs.**
   Fetch the merged PR metadata and diff from GitHub (`gh pr view <n> --json number,state,mergedAt,mergeCommit,files`, `gh pr diff <n>`) and read the delivered specification under `.sdw/specs/` (or via `git show <mergeSha>:<specPath>`).
   - **Batch halt/end open-PR inspection:** when a batch halts or finishes, enumerate `failed` items that reference an open pull request (item `prNumber` in queue order) and, for each open PR, inspect its checks (`gh pr checks <n>`), active review threads, and diff vs specification criteria read-only in an isolated temp checkout under `/tmp` (get the head with `gh pr view <n> --json headRefOid`, fetching it first if absent locally e.g. `git fetch origin pull/<n>/head`, then archive that commit as in Step 4; never the watched working tree). Re-running this enumeration over a halted batch is read-only and idempotent.
   - Done when: `mergeSha`, changed files, and all EARS ACs, invariants, and negative scenarios are mapped, and any `failed` item with an open PR has its checks, review threads, and diff vs specification criteria mapped.

4. **Run isolated `/tmp` adversarial `sdw-verify` probes.**
   Extract the exact merged commit outside the repository worktree through `withIsolatedProbe` from `skills/sdw-watch-verify/scripts/watch_verify.cjs`, which archives the commit into an isolated `/tmp/sdw-verify-*` directory and removes that directory unconditionally when the callback returns or throws (never the manual pipeline `git archive <mergeSha> | tar -x -C "$VERIFY_DIR"` paired with `trap 'rm -rf "$VERIFY_DIR"' EXIT`: that `EXIT` trap fires at the end of the creating shell invocation, before later probe calls in a separate harness process):
   ```js
   const { withIsolatedProbe } = require('./skills/sdw-watch-verify/scripts/watch_verify.cjs');
   await withIsolatedProbe({ ref: '<mergeSha>' }, async (dir) => { /* run probes with cwd=dir */ });
   ```
   For an open PR from a `failed` item, get its head with `gh pr view <n> --json headRefOid` (fetching it first if absent locally, e.g. `git fetch origin pull/<n>/head`) and archive that head commit the same way through `withIsolatedProbe` instead of a merge commit. Execute targeted adversarial probes in `dir`: spec validation commands, cross-harness determinism (`ANTIGRAVITY_AGENT=1`, `OPENCODE=1`, `env -i`), boundary/negative inputs, and non-regression invariants.
   - Done when: all probes finish and the isolated probe directory is removed; repository working tree remains untouched.

5. **Report findings and route follow-up issues.**
   Emit a structured report per merged PR: Verdict, Probe Results, Confirmed Findings (numbered with file, symbol, severity, evidence, suggested fix), and Unverified Items. When summarizing a halted or finished batch, include a report section for each open pull request alongside merged PR verdicts in the consolidated batch verification summary, so halted failures are never silently skipped.
   - **Manual mode (default):** Present the numbered findings list (including findings from open PRs) and ask the user which findings to convert into GitHub issues (or skip). Create nothing until the user explicitly approves.
   - **Open-PR routing:** confirmed defects from an open PR follow the same manual/auto gates below as merged-PR findings; open-PR probing never bypasses those gates and never edits the watched working tree.
   - **`--auto` mode:** Automatically file one GitHub issue per confirmed defect using `node skills/sdw-spec/scripts/sdw_spec.cjs issue create --body-file <scratch-file-outside-repo> --provider github --json` and report each created issue URL. Validate the scratch issue body (title, prose, evidence sections) before `issue create` and fail closed without filing when validation fails. Never file issues for advisory-only observations or unverified items.
   - Attach an optional `priority` to each filed issue when one is set: use one of `low`, `mid`, `high`, or `urgent` and emit `**Priority:** <level>` in the issue body (via `sdw-spec issue create` structured priority or the body marker), so a later import persists `priority: <level>`. Omitting `priority` is valid; never invent a marker when none is set.
   - Done when: report is delivered and approved/auto issues are filed (or zero defects confirmed).

6. **Loop until `batch_finished`.**
   Repeat Steps 2–5 for each delivered item until the batch completes or halts, then present a consolidated batch verification summary. That summary must carry a section and verdict for each open pull request from a `failed` item alongside the merged pull request verdicts, so a halted batch never drops its open-PR failures. Filed issues feed the parallel `sdw-batch --loop` companion at its next boundary.
   - Done when: the consolidated summary is delivered and no watcher transition is still pending.

## Forbidden Actions

- Never modify, stage, commit, checkout, reset, or stash files in the repository while another session is running.
- Never run `git worktree add` inside the watched repo for verification (always isolate probes through `withIsolatedProbe`, which archives into `/tmp`).
- Never create local `.sdw/specs/` files or edit `index.specs.md` during watch-verify; follow-up work goes only to remote GitHub issues via `sdw-spec issue create`.
- Never file an issue whose body failed validation, and never convert an unverified or advisory-only observation into an issue.
- Never silently skip a `failed` item that references an open PR in the consolidated summary, and never edit the watched working tree or bypass the manual/auto gates when routing open-PR findings.
- Read-only watcher boundary: never invoke mutating `sdw-run` or `sdw-batch` commands (`sdw-batch run`, `sdw-batch --loop`, `sdw-run`) from a watcher session; reject them through `node skills/sdw-watch-verify/scripts/watch_verify.cjs guard <command>` instead of replacing verification.

## References

- Read-only watcher workflow, event waiting, isolated `/tmp` verification with cleanup, and validated issue filing: [`references/watch_verify_protocol.md`](references/watch_verify_protocol.md)
- Read-only session monitor and its `--until` lifecycle events: [`sdw-monitor`](../sdw-monitor/SKILL.md)
- Manual adversarial verification method wrapped by the probes: [`sdw-verify`](../sdw-verify/SKILL.md)
