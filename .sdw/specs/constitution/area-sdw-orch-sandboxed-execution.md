# Area — sdw-orch-sandboxed-execution
<!-- sdw-constitution:managed area:sdw-orch-sandboxed-execution -->
## Current state

`sdw-orch` advertises `--dry-run` as "validate specs and display the execution plan without executing", but the flag has no pipeline-level effect. It is parsed, forwarded to `sdw-ship-pr` in Step 8, and otherwise ignored: `run <spec> --dry-run` executes Steps 1–4, writes run state and step artifacts, generates the DAG, and dispatches `task-1` with exit code 4. The help text promises a guarantee the code does not honor, and the same flag means something different in batch mode, where spec 005 AC9 and its test enforce a side-effect-free plan. An operator who wants to observe a full delivery without touching the real checkout has no safe way to do it: the only isolation today is per-task worktrees in `command` mode, which cover Step 4 alone.

This specification separates the two intents that the single flag conflates:

1. **`--dry-run` becomes plan-only on `run`,** matching the existing batch contract: validate the specification, print the execution plan, create no state, no artifacts, no branch, no clone, and exit 0. The help text and documentation are corrected to describe exactly that.
2. **`--sandbox` executes the whole pipeline against an isolated local clone.** A shallow single-branch `git clone --no-local --depth 1 --single-branch` of the current `HEAD` into `{sandboxDir}/{runId}/repo` (`sandboxDir` defaults to `.sdw/sandbox`), a dedicated `sdw-sandbox/{runId}` branch, `origin` removed so no push can reach the source repository, Step 8 invoked without push and with `sdw-ship-pr --dry-run`, and run state and artifacts confined to the clone. The source checkout is never modified: not by commits, not by state files, not by specification index updates.
3. **A collected report and an explicit cleanup proposal.** Metadata in `{sandboxDir}/{runId}/sandbox.json`, a generated `{sandboxDir}/{runId}/report.md` with step, task, gate, score, commit, and diff facts, and `sandbox list`, `sandbox report`, and `sandbox clean` subcommands. Nothing is deleted automatically; after every invocation the CLI prints the cleanup command.

The isolation is a filesystem and git-history boundary, not a security sandbox: a worker can still run arbitrary commands, and a determined process can write outside the clone. The design removes the remote, forces delivery off, and prints absolute sandbox paths so that accidental pollution of the source tree is prevented by construction rather than by trust.

### Design Intent

The value of a sandboxed run is that the operator can watch a real delivery — real code, real tests, real commits, real report — and still keep the working checkout untouched and the remote unchanged. A worktree would share the source object database and leave a branch behind; a local clone gives complete git separation, a single directory to delete, and no cleanup of worktree registrations. Because the clone is cheap (`--local` hardlinks immutable objects), the isolation cost is one checkout per run. The clone is deliberately cut from the committed `HEAD`: uncommitted edits are excluded and the run records that fact instead of silently importing them, so the sandbox is reproducible from a commit. Everything that could mutate the outside world — push, pull request, SCM review polling — is disabled in sandbox mode, and the run state records the sandbox so a later reader can tell an isolated run from a real one.

## Delivered by

| Prefix | Slug |
|---|---|
| 00029 | 00029-sdw-orch-sandboxed-execution |
<!-- /sdw-constitution:managed -->
