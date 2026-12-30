---
id: "549"
slug: 00549-us-549-fix-sdw-run-deduplicate-multi-ag
title: "fix(sdw-run): deduplicate multi-agent preflight binary probes, raise timeout, and retry transient ETIMEDOUT"
source: github
sourceIssue: 549
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/549
type: feature
status: implemented
specDate: 2026-12-30
---
# fix(sdw-run): deduplicate multi-agent preflight binary probes, raise timeout, and retry transient ETIMEDOUT

Goal: Prevent unattended `sdw-batch` and `sdw-run` runs from failing spuriously on multi-agent CLI pre-flight probes when a large agent binary (such as `opencode`, ~274 MB) briefly exceeds the current 3-second cold-start probe timeout.
Why: During an unattended `sdw-batch --loop` run under `opencode-agy`, pre-flight failed twice with `role "implement" agent "opencode" CLI "opencode" is missing or unrunnable (probe failed at .../opencode)` and once also failed `role "test"` while other roles pointing to the exact same binary passed or succeeded on immediate retry (`opencode v2.7.0`, exit `0`). Inspection of `skills/sdw-run/scripts/sdw_runner.cjs` showed `PREFLIGHT_PROBE_TIMEOUT_MS = 3000` (line 18), `probeRunnable()` (lines 730-742) performing a single unretried `spawnSync(binaryPath, ['--version'], ...)` that discards `result.error.code`, and `runPreflight()` (lines 744-817) re-probing the exact same `binaryPath` separately for every role.
User-visible change: Multi-agent pre-flight probes each unique resolved `binaryPath` once per run, uses a resilient default timeout (`15000ms`), retries once on transient `ETIMEDOUT`, and includes the underlying error code/signal (for example `ETIMEDOUT` vs `ENOENT` vs `EACCES`) in any real failure message.
Scope: `skills/sdw-run/scripts/sdw_runner.cjs` (`PREFLIGHT_PROBE_TIMEOUT_MS`, `probeRunnable`, `runPreflight`), focused regression tests in the existing durable runner test suite `tests/sdw_run_dispatch.test.cjs`, keeping corpus ceiling intact.
Out of scope: Changing `llmConfig` resolution, skipping pre-flight checks, or altering worker dispatch timeouts.
Human-owned decisions: Keep pre-flight fail-closed for genuinely missing or non-executable binaries (`ENOENT`, `EACCES`, persistent timeout after retry).

## Description

Unattended `sdw-batch` runs halted twice on identical transient pre-flight failures against `/home/umbrel/.opencode/bin/opencode`:

1. Resuming `00548` into Step 5 failed pre-flight for role `implement` (`opencode`). Running `opencode --version` immediately afterward succeeded (`opencode v2.7.0`, exit `0`), and the retry passed.
2. Resuming `batch-1798610029013 --loop` into Step 8 failed pre-flight for roles `implement` and `test` on the exact same `opencode` binary path while other `opencode` roles did not fail; the immediate retry passed.

Root cause in `skills/sdw-run/scripts/sdw_runner.cjs`:
- Line 18: `const PREFLIGHT_PROBE_TIMEOUT_MS = 3000;` is too tight for cold-starting a ~274 MB binary under CPU/IO load.
- Lines 730-742: `probeRunnable()` runs one unretried `spawnSync(binaryPath, ['--version'], ...)` and collapses every error (including `ETIMEDOUT`) into boolean `false`, losing the diagnostic error code.
- Lines 744-817: `runPreflight()` invokes `probeRunnable()` once per role instead of caching probe outcomes per resolved `binaryPath`, multiplying latency and transient failure risk across all roles sharing the same binary.

### Design Intent

Make multi-agent pre-flight deterministic, fast, and resilient to transient cold-start timeouts while staying strictly fail-closed on genuinely missing or broken CLIs.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-run/scripts/sdw_runner.cjs` (`PREFLIGHT_PROBE_TIMEOUT_MS`, `probeRunnable`, `runPreflight`, `formatPreflightFailure`) directly.

### Steps

1. Update `skills/sdw-run/scripts/sdw_runner.cjs`:
   - Raise `PREFLIGHT_PROBE_TIMEOUT_MS` from `3000` to `15000`.
   - Return structured result details from `probeRunnable()` (e.g. `{ ok, errorCode, signal, timedOut }`) and retry once when `error.code === 'ETIMEDOUT'` before returning failure.
   - Cache probe results per resolved `binaryPath` inside `runPreflight()` so each unique binary is probed at most once per pre-flight call.
   - Include the specific failure reason (`ETIMEDOUT` after retry, `ENOENT`, `EACCES`, etc.) in the `runPreflight()` failure message.
   Done when: Two roles sharing the same `binaryPath` trigger only one `probe` call, a single transient `ETIMEDOUT` succeeds on retry, and a persistent failure reports its error code.
2. Add focused nested regression subtests in the existing runner test file (`tests/`) covering per-binary probe deduplication, single retry on transient `ETIMEDOUT`, persistent `ETIMEDOUT` failing closed with code reported, and `ENOENT`/`EACCES` failing immediately without retry.
   Done when: New subtests pass without exceeding the `conformance_tests.cjs audit --check` ceiling (87 files / 1,938 top-level test calls).

Exact files and symbols: `skills/sdw-run/scripts/sdw_runner.cjs` (`PREFLIGHT_PROBE_TIMEOUT_MS`, `probeRunnable`, `runPreflight`), `tests/sdw_run_dispatch.test.cjs`.

### Acceptance Criteria

- AC1: When `runPreflight()` checks multiple roles resolving to the same `binaryPath`, the system shall invoke `probeRunnable()` only once for that `binaryPath` and reuse the cached result in `skills/sdw-run/scripts/sdw_runner.cjs`.
- AC2: When `probeRunnable()` encounters a transient `ETIMEDOUT` on the first probe attempt, the system shall retry the probe once with `PREFLIGHT_PROBE_TIMEOUT_MS` (default `15000ms`) in `skills/sdw-run/scripts/sdw_runner.cjs` before failing.
- AC3: When a probe fails after retry or fails with a non-timeout error (`ENOENT`, `EACCES`), the system shall fail closed in `skills/sdw-run/scripts/sdw_runner.cjs` and include the underlying error code in the failure message.
- AC4: When adding regression tests for pre-flight probe deduplication and timeout retry, the system shall nest them inside an existing top-level test block in `tests/sdw_run_dispatch.test.cjs` so `conformance_tests.cjs audit --check` stays within the corpus ceiling.

## Invariants & Edge Cases

- Producers: `runPreflight()` in `skills/sdw-run/scripts/sdw_runner.cjs` is the sole producer of multi-agent pre-flight probe results for `sdw-run` and `sdw-batch`. (AC1, AC2, AC3)
- Consumers: `sdw_run.cjs` and `sdw_batch.cjs` consume `runPreflight()` return value `{ ok, skipped, enableMultiAgent, checked, failures }`. (AC1, AC3)
- Ordering keys: per-call `Map` keyed by resolved `binaryPath`; no cross-process persistent cache that could mask a newly removed binary. (AC1)
- Legacy data: `options.probe` seam and `options.probeTimeoutMs` override remain supported; callers receiving `ok`/`failures` keep the exact existing shape. (AC1, AC2, AC3)
- Multi-attempt and failure-after-success sequences: non-timeout errors (`ENOENT`, `EACCES`) fail immediately without retrying; persistent `ETIMEDOUT` fails closed after one retry; a cached failure for a `binaryPath` applies consistently to every role sharing that binary within the same pre-flight call. (AC1, AC2, AC3)

### Negative scenarios

- A role whose binary consistently returns `ETIMEDOUT` across both attempts must still fail pre-flight closed with `ETIMEDOUT` in the failure reason. (AC2, AC3)
- A role whose binary fails with `ENOENT` or `EACCES` must fail immediately without retrying and report the error code. (AC3)
- Multiple roles sharing the same `binaryPath` must not produce inconsistent pass/fail results within one `runPreflight()` call. (AC1)

### Validation commands

- `node --test tests/sdw_run_dispatch.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Out of Scope

| Feature | Reason |
|---------|--------|
| Disabling or bypassing pre-flight checks | Pre-flight must stay fail-closed for genuinely missing CLIs |
| Cross-run persistent probe caching | A newly uninstalled binary must still be detected immediately |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Default probe timeout | `15000ms` (up from `3000ms`) | Gives large binaries (~274 MB) headroom under cold-start/CPU load while failing promptly on real hangs | y |
| Retry count | `1` retry on `ETIMEDOUT` only | Recovers transient spikes without delaying `ENOENT`/`EACCES` | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Pre-flight failure messages include the underlying error code (`ETIMEDOUT`, `ENOENT`, `EACCES`, etc.) and retry status.
- Non-zero exit codes remain on persistent failures.

### Negative & Failing Test Scenarios

- Persistent `ETIMEDOUT` fails closed after 1 retry with error code. (AC2, AC3)
- `ENOENT`/`EACCES` fail immediately with no retry. (AC3)
- Shared `binaryPath` probed only once per `runPreflight()` call. (AC1)

## Memory Reconciliation

- Consulted: `skills/sdw-run/scripts/sdw_runner.cjs` lines 18 and 730-817 directly from this session's two observed pre-flight failures.
- Fixed by this spec: eliminates redundant per-role probing, 3s cold-start timeout flakes, and uninformative probe failure messages.
- Not fixed: n/a for unrelated `sdw-ship-pr` timeout tuning (handled separately via `verification.timeoutMs`).
