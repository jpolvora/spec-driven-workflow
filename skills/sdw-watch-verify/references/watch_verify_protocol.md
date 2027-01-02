# sdw-watch-verify Protocol

`sdw-watch-verify` is a read-only watcher that runs in a second agent session while another session executes `sdw-batch` / `sdw-run`. It never touches the active checkout or `.git/worktrees`. It is the companion feeding `sdw-batch --loop`: issues filed for confirmed defects are imported and queued by a parallel `sdw-batch --loop` session at its next iteration boundary, so a defect found after a merged PR does not wait for a manual re-import.

## Modes

- **Manual mode (default):** `/sdw-watch-verify [batchId]` — watch read-only, probe each merged PR and open PRs of `failed` items in halted/finished batches in isolation, present a numbered findings report, and wait for explicit per-finding user approval before opening any GitHub issue.
- **Auto mode:** `/sdw-watch-verify [batchId] --auto` — pre-authorizes isolated `/tmp` adversarial probes and automatic GitHub issue creation for confirmed defects via `sdw-spec issue create --provider github`, using scratch files outside the repo and zero local repo writes; anchor every `--auto` run through `node skills/sdw-watch-verify/scripts/watch_verify.cjs` (`recordWatchState`, `guardReadOnlyCommand`, `withIsolatedProbe`), which records durable watcher state under `.sdw/verify/<batchId>.json` (`probed`, `unprobed`, `probeResults`, `filedIssues`) and isolates each probe in `/tmp/sdw-verify-*` with guaranteed cleanup.

## Event Waiting

Identify the active batch read-only. If the snapshot batch status is already terminal (`halted`, `completed`, `completed_with_errors`, or `failed`), skip event waiting (no transition event will fire) and go straight to the halted/finished open-PR sweep below. Otherwise watch continuously with `sdw-monitor` so a mid-batch halt is never masked by a single non-terminal `--until` filter:

```bash
node skills/sdw-monitor/scripts/sdw_monitor.cjs --once
node skills/sdw-batch/scripts/sdw_batch.cjs status <batchId>
node skills/sdw-monitor/scripts/sdw_monitor.cjs --watch --ndjson --interval 15 &  # background only; stop it on batch_finished before the sweep below (--watch never exits on its own)
```

React to `run_finished`, `batch_advanced`, and `batch_finished`, stopping the background watcher as soon as `batch_finished` fires (or a re-snapshot shows the batch terminal) before proceeding to the sweep below; `--watch` alone never exits and must not run in the foreground. Do not use a single `--until run_finished`/`--until batch_advanced` wait as the sole gate for a batch watch, because a failing run halts without either event. If a `--until` wait is used, restart it immediately after each advance, and on timeout (exit `124`) re-snapshot with `--once`: when the manifest is terminal, proceed directly to the open-PR sweep. Repeat until `batch_finished` (or `run_finished` for a single-spec run), then present a consolidated batch verification summary. A halted batch is terminal for watching: `batch_finished` also fires when the manifest becomes halted, and the halted-batch sweep below then runs before the summary.

## Isolated `/tmp` Verification With Cleanup

For each merged PR, fetch its metadata and diff read-only (`gh pr view <n> --json number,state,mergedAt,mergeCommit,files`, `gh pr diff <n>`), map every EARS acceptance criterion, invariant, and negative scenario from the delivered specification, and extract the exact merged commit outside the repository worktree through `withIsolatedProbe` from `skills/sdw-watch-verify/scripts/watch_verify.cjs`:

```js
const { withIsolatedProbe } = require('./skills/sdw-watch-verify/scripts/watch_verify.cjs');
await withIsolatedProbe({ ref: '<mergeSha>' }, async (dir) => { /* run probes with cwd=dir */ });
```

Run targeted adversarial probes in `dir`: the specification's validation commands, cross-harness determinism checks (`ANTIGRAVITY_AGENT=1`, `OPENCODE=1`, `env -i`), boundary and negative inputs, and non-regression invariants. `withIsolatedProbe` removes the isolated `/tmp/sdw-verify-*` directory unconditionally when the callback returns or throws, including probe failure and interruption (never a per-shell `mktemp`/`trap` pipeline, whose `EXIT` trap fires at the end of the creating shell invocation, before later probe calls in a separate harness process); the watched repository working tree remains untouched. Never use `git worktree add` inside the watched repo for verification; always isolate probes through `withIsolatedProbe`, which archives into `/tmp`.

## Halted/Finished Batch Open-PR Inspection

When a batch halts or finishes, enumerate `failed` items that reference an open pull request (item `prNumber`, in queue order) from the batch manifest. For each open PR, inspect read-only, in an isolated `/tmp` temp checkout: its checks (`gh pr checks <n>`), active review threads, and diff vs specification criteria (`gh pr diff <n>` compared with the spec's EARS ACs). Get the head with `gh pr view <n> --json headRefOid`, fetching it first if absent locally e.g. `git fetch origin pull/<n>/head`, then archive that PR head commit through `withIsolatedProbe` exactly as for a merged PR, and run the same targeted probes there. Re-running the watcher over a halted batch repeats this sweep read-only and idempotently.

## Report

Emit one structured report per merged PR, plus one section per open pull request found on a `failed` item at batch halt/end, carried alongside the merged PR verdicts in the consolidated batch verification summary so halted failures are never silently skipped:

- **Verdict** for the delivered specification.
- **Probe Results**: each probe, its command, and its observed outcome.
- **Confirmed Findings**: numbered, with file, symbol, severity, evidence, and a suggested fix.
- **Unverified Items**: anything the probes could not settle, kept separate from confirmed findings.

## Validated Issue Filing

Convert only confirmed defects into follow-up GitHub issues, never advisory-only observations or unverified items. Findings from an open PR route through the same manual/auto gates as merged-PR findings; probing an open PR never bypasses validation or approval and never edits the watched working tree.

- **Manual mode:** present the numbered findings list and create nothing until the user explicitly approves a finding.
- **Auto mode:** file one issue per confirmed defect with `node skills/sdw-spec/scripts/sdw_spec.cjs issue create --body-file <scratch-file-outside-repo> --provider github --json`, keeping the scratch body file outside the repo, and report each created issue URL.

Before filing, validate the scratch issue body (title, human prose, evidence sections) and fail closed without filing when validation fails. Attach an optional `priority` only when one is set: use one of `low`, `mid`, `high`, or `urgent` and emit `**Priority:** <level>` in the issue body (via `sdw-spec issue create` structured priority or the body marker), so a later import persists `priority: <level>`. Omitting `priority` is valid; never invent a marker when none is set.

Filed issues are the feed for the companion `sdw-batch --loop` session: at its next iteration boundary it discovers the open issues, imports them as specifications, and queues them without a manual re-import step.

## Prohibitions

- Never modify, stage, commit, checkout, reset, or stash files in the repository, and never mutate `.git/worktrees`, while another session is running.
- Never create local `.sdw/specs/` files or edit `index.specs.md` during watch-verify; follow-up work goes only to remote GitHub issues via `sdw-spec issue create`.
- Never file an issue whose body failed validation, and never invent a `**Priority:**` marker when no priority is set.
- Never silently skip a `failed` item that references an open PR at batch halt/end, and never edit the watched working tree while probing it.
- Read-only watcher boundary: never invoke mutating `sdw-run` or `sdw-batch` commands (`sdw-batch run`, `sdw-batch --loop`, `sdw-run`) from a watcher session; reject them through `node skills/sdw-watch-verify/scripts/watch_verify.cjs guard <command>` instead of replacing verification.
