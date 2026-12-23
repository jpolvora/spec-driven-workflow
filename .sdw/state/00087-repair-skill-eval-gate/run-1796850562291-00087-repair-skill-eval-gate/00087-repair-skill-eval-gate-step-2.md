# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00087-repair-skill-eval-gate
- **Run ID:** run-1796850562291-00087-repair-skill-eval-gate
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-09T21:09:22.997Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| concurrency_and_ordering | How should task execution ordering be scheduled? | (Recommended) Execute sequentially by default, parallelizing only independent DAG tasks | Recommended default |
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 2
- **Gaps Resolved:** 2

## Technical Blueprint

- **Architectural Approach:** Keep one deterministic gate per rule. A rule that matters for packaging belongs in the exported verification API, not only in a CLI branch. A rule that matters for eval content belongs in the validator, so hand-authored content cannot drift again without a failing test. Judge freshness is a property of the verdict artifact, not of how long a provider throttled the subagent.
- **Test Plan:** A fixture root with a skill directory and no `evals/evals.json` makes `verifySkills()` return `ok: false`.
- **Target Files:**
  - `scripts/validate_evals.cjs`
  - `skills/sdw-doctor/references/evals.md`
  - `scripts/verify_skills.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `tests/sdw_packaging.test.cjs`
  - `skills/sdw-batch/evals/evals.json`
  - `skills/sdw-changelog/evals/evals.json`
  - `skills/sdw-code-review/evals/evals.json`
  - `skills/sdw-config/evals/evals.json`
  - `skills/sdw-doctor/evals/evals.json`
  - `skills/sdw-fixer/evals/evals.json`
  - `skills/sdw-memory/evals/evals.json`
  - `skills/sdw-retro/evals/evals.json`
  - `skills/sdw-router/evals/evals.json`
  - `skills/sdw-rules/evals/evals.json`
  - `skills/sdw-run/evals/evals.json`
  - `skills/sdw-security-checks/evals/evals.json`
  - `skills/sdw-ship-pr/evals/evals.json`
  - `skills/sdw-spec/evals/evals.json`
  - `tests/sdw_evals.test.cjs`
  - `tests/sdw_run_judge_timeout.test.cjs`
  - `evals/evals.json`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00087-repair-skill-eval-gate
title: "Repair Skill-Eval Gate and Eval Content Defects"
source: local
type: bugfix
status: draft
specDate: 2026-12-09
---
# Specification — Repair Skill-Eval Gate and Eval Content Defects

## Description

Spec 00086 delivered per-skill eval files, a deterministic validator, and a packaging gate, but its review and retro recorded defects that leave the gate weaker than the contract it claims to enforce.

The exported `verifySkills()` function never calls the eval validator, so programmatic callers that gate packaging, including the repository's own packaging tests, still return `ok: true` for a tree with a missing or malformed eval file. The validator does not require an eval case prompt to name its skill, so 14 of 28 authored cases cannot be traced to a real invocation. Several second cases carry assertions that their prompt cannot trigger, so those cases cannot be scored against their own scenario. The id gate is stricter than the wording of AC6 and the stricter rule is documented only in a reference file. Separately, `score submit` measures judge freshness by wall-clock time since dispatch, so a valid verdict is zeroed when the judge waits on a provider quota before writing it.

This specification repairs the gate placement, tightens eval authoring rules in the validator, corrects the drifted cases, states the id rule once, and makes judge freshness depend on the verdict file rather than elapsed time.

### Design Intent

Keep one deterministic gate per rule. A rule that matters for packaging belongs in the exported verification API, not only in a CLI branch. A rule that matters for eval content belongs in the validator, so hand-authored content cannot drift again without a failing test. Judge freshness is a property of the verdict artifact, not of how long a provider throttled the subagent.

## Acceptance Criteria

- AC1: When the `verifySkills()` function is called, the system shall validate the skill eval files and append every eval violation to the returned errors before returning.
- AC2: When `verifySkills()` returns, the system shall report the validated eval file count and skill count in its result.
- AC3: When `scripts/validate_evals.cjs` validates an eval case, the system shall require the case prompt to contain at least one entry from that skill's `invocation_names`.
- AC4: Where a skill dispatches subagents, the system shall require at least one eval assertion in that skill's eval file to name the resolved dispatch-envelope model or `current`.
- AC5: The system shall require every second eval case to carry assertions that its own prompt and expected output can trigger.
- AC6: The system shall require eval case ids to be unique integers that start at 1 and run consecutively.
- AC7: When `score submit` receives a judge verdict file newer than the current judge dispatch, the system shall accept the verdict even when elapsed wall-clock time exceeds the judge timeout.
- AC8: If the judge verdict file is missing or older than the current judge dispatch, then the system shall fail closed and record the timeout reason.
- AC9: The system shall document the invocation-name rule, the consecutive-id rule, and the assertable-case rule in `skills/sdw-doctor/references/evals.md`.

## Notes

### Defects being repaired

| ID | Defect | Fix location |
|----|--------|--------------|
| CR-001 | `validateEvals` runs only in `main()`, so exported `verifySkills()` returns a clean result for a tree with missing evals | `scripts/verify_skills.cjs` |
| CR-002 | 14 eval cases name no invocation entry; subagent skills assert no envelope model | `scripts/validate_evals.cjs`, `skills/*/evals/evals.json` |
| CR-003 | AC6 says "starting at 1"; the gate and doctor reference require consecutive ids | `skills/sdw-doctor/references/evals.md`, spec 00086 AC6 wording left as history |
| CR-004 | Second-case assertions test behaviours their prompt cannot trigger | `skills/*/evals/evals.json`, listed below |
| Timer | `score submit` zeroes a fresh verdict when a quota wait exceeds the dispatch timeout | `skills/sdw-run/scripts/sdw_run.cjs` |

### Gate placement (CR-001)

Move the eval-validation block from `main()` into `verifySkills()` before its return value is built, so the exported API and the CLI share one gate. `main()` keeps only printing. `tests/sdw_packaging.test.cjs` already gates through `verifySkills()`, so a regression test can assert that a fixture root with a missing eval file returns `ok: false` from the API, not only from the CLI.

### Invocation rule (CR-002)

Every case prompt must contain at least one of the skill's `invocation_names` entries as a literal substring. The bare skill name is always an entry, so the minimal fix is to name the skill in the prompt, for example `Record this sdw-changelog entry for the completed delivery.` The validator reads `invocation_names` from the skill's `SKILL.md` frontmatter; when a skill declares none, the folder name is the fallback entry.

Cases that currently name no invocation entry:

| Skill | Case |
|-------|------|
| `sdw-batch` | 2 |
| `sdw-changelog` | 1, 2 |
| `sdw-config` | 1 |
| `sdw-doctor` | 2 |
| `sdw-memory` | 2 |
| `sdw-retro` | 2 |
| `sdw-router` | 1, 2 |
| `sdw-rules` | 1, 2 |
| `sdw-run` | 2 |
| `sdw-security-checks` | 2 |
| `sdw-spec` | 2 |

### Envelope rule (CR-002)

The subagent-dispatching skills are `sdw-batch`, `sdw-code-review`, `sdw-fixer`, `sdw-retro`, `sdw-run`, and `sdw-ship-pr`. Each eval file gains at least one assertion that the skill honors the model and effort resolved in its dispatch envelope, or `current` when the envelope omits them.

### Assertable second cases (CR-004)

Rewrite each second case so every assertion is triggered by that case's prompt. Cases needing repair:

| Skill | Assertions to drop or retarget |
|-------|--------------------------------|
| `sdw-batch` | already-completed reconciliation, `--continue-on-error` |
| `sdw-changelog` | duplicate-block skip, default changelog path |
| `sdw-code-review` | debugger/TODO/secret scan inventory |
| `sdw-config` | missing `.sdw` remediation, skillsRoot precedence |
| `sdw-memory` | no-backend no-op, consolidation counts |
| `sdw-retro` | transcript exclusion, artifact absences |
| `sdw-router` | tied-confidence clarification, missing-directory error, bugfix routing |
| `sdw-run` | `--dry-run`, sandbox, `--second-pass` |
| `sdw-security-checks` | `--skip-security`, `--fail-on medium` |
| `sdw-ship-pr` | approved-path commit scoping, single-merge rule |
| `sdw-spec` | `--force` override, status-path recital |

Each repaired case keeps at least three assertions, so the minimum-coverage gate still passes.

### Judge freshness (Timer)

`score submit` currently compares `Date.now() - dispatchedAt` with `scoring.judgeTimeoutMs` and fails closed when it exceeds the timeout. A judge blocked on a provider quota writes a valid verdict after the window and is zeroed.

New rule: read the verdict file's mtime. When the verdict is newer than `dispatchedAt`, accept it and record a warning when elapsed time exceeded the timeout. When the verdict is missing, unreadable, or older than `dispatchedAt`, keep the current fail-closed path, score 0, and `reimplemented_needed` state with `judgeTimedOut: true`. The re-dispatch path through `resume` keeps working.

### Changed files

- `scripts/verify_skills.cjs`
- `scripts/validate_evals.cjs`
- `skills/sdw-run/scripts/sdw_run.cjs`
- `skills/sdw-doctor/references/evals.md`
- `skills/sdw-batch/evals/evals.json`
- `skills/sdw-changelog/evals/evals.json`
- `skills/sdw-code-review/evals/evals.json`
- `skills/sdw-config/evals/evals.json`
- `skills/sdw-doctor/evals/evals.json`
- `skills/sdw-fixer/evals/evals.json`
- `skills/sdw-memory/evals/evals.json`
- `skills/sdw-retro/evals/evals.json`
- `skills/sdw-router/evals/evals.json`
- `skills/sdw-rules/evals/evals.json`
- `skills/sdw-run/evals/evals.json`
- `skills/sdw-security-checks/evals/evals.json`
- `skills/sdw-ship-pr/evals/evals.json`
- `skills/sdw-spec/evals/evals.json`
- `tests/sdw_evals.test.cjs`
- `tests/sdw_packaging.test.cjs`
- `tests/sdw_run_judge_timeout.test.cjs`

## Out of Scope

| Feature | Reason |
|---------|--------|
| LLM eval runner or automated scoring | Evals stay data-only; judging free-form output needs a host and a scoring contract |
| Bulk eval generator | The workflow-skills regenerator trap still applies; cases stay hand-authored |
| Rewriting spec 00086 acceptance criteria | Delivered specs stay as history; this spec states the stricter rules in live documentation |
| Retiring the paused runs from the 00086 retro | Run-state cleanup is operator work, not product behaviour |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |

| concurrency_and_ordering | Execute sequentially by default, parallelizing only independent DAG tasks | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Invocation detection | Literal substring of any `invocation_names` entry, folder-name fallback | Deterministic, needs no NLP, and every skill lists its bare name | Yes |
| Envelope assertion shape | Any assertion naming `model`, `effort`, or `current` | Keeps the check simple without prescribing wording | Yes |
| Second-case repair | Rewrite assertions to match the prompt, never weaken the prompt | Preserves the edge-path intent while making the case scorable | Yes |
| Id rule | Consecutive 1..N stays the gate; documentation states it explicitly | The stricter rule is already tested and prevents silent gaps | Yes |
| Judge freshness | Verdict mtime versus dispatch timestamp | Proves the verdict belongs to the current dispatch without trusting wall clock | Yes |
| Threshold change | Reuse `scoring.judgeTimeoutMs` | No new config key; only the measurement changes | Yes |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Eval inventory | 14 eval files with 2 cases each exist under `skills/*/evals/` | List the files on disk |
| Gate entry points | `verifySkills()` is exported and used by packaging tests | Read `scripts/verify_skills.cjs` and `tests/sdw_packaging.test.cjs` |
| Judge dispatch record | `state.steps[5].output.dispatchedAt` exists | Read `skills/sdw-run/scripts/sdw_run.cjs` |
| Test runner | Node 22 suite runs with the built-in test runner | Run `npm test` |
| Authoring standard | The specification passes authoring validation | Run the sdw-spec validator in authoring mode |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `node scripts/validate_evals.cjs` prints `Validated <N> eval files across <M> skills`; `--json` keeps `{ ok, files, skills, errors }`.
- `verifySkills({ root })` returns `ok: false` and an `evals` entry when a fixture root omits an eval file.
- `score submit` accepts a fresh verdict and prints a warning when elapsed time exceeded the timeout.
- `npm test` reports the new judge-timeout case and the packaging API gate.

### Negative & Failing Test Scenarios

- A fixture root with a skill directory and no `evals/evals.json` makes `verifySkills()` return `ok: false`.
- An eval case whose prompt omits the skill name fails with `missing invocation`.
- A subagent skill whose eval file has no envelope assertion fails with `missing envelope assertion`.
- An eval file with duplicate, zero, or non-integer ids fails with `invalid id`.
- A verdict file with an mtime earlier than `dispatchedAt` fails closed with score 0.
- A fresh verdict submitted after the timeout is accepted and records a warning.
```
