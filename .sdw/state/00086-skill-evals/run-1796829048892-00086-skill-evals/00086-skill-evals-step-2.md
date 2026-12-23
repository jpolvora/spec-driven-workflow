# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00086-skill-evals
- **Run ID:** run-1796829048892-00086-skill-evals
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-09T15:10:48.906Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| error_recovery | What strategy should be used when an unrecoverable failure occurs in a task? | (Recommended) Persist failure state to run state file and halt execution immediately | Recommended default |
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 2
- **Gaps Resolved:** 2

## Technical Blueprint

- **Architectural Approach:** Keep eval coverage colocated with the skill it describes, so the skill owner edits the prompt contract and its evaluation cases in one place. Reuse the proven workflow-skills shape (`skill_name`, `evals[]` with `id`, `prompt`, `expected_output`, `assertions`) instead of inventing a new format. Reject a bulk generator on purpose: the workflow-skills memory note `2026-09-18-eval-regenerator-deletes-hand-evals` records 233 lines of hand-added cases lost when its generator was rerun, so SDW authors evals by hand and validates them mechanically.
- **Test Plan:** Missing `skills/sdw-run/evals/evals.json` fails with `missing eval file`.
- **Target Files:**
  - `scripts/validate_evals.cjs`
  - `scripts/verify_skills.cjs`
  - `skills/sdw-doctor/references/evals.md`
  - `skills/sdw-doctor/SKILL.md`
  - `tests/sdw_evals.test.cjs`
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

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00086-skill-evals
title: "Skill Evals — Per-Skill Evaluation Cases and Validation Gate"
source: local
type: feature
status: draft
specDate: 2026-12-09
---
# Specification — Skill Evals — Per-Skill Evaluation Cases and Validation Gate

## Description

SDW ships 14 product skills, each a prompt contract with steps, gates, and prohibitions, but the repository has no executable evaluation cases that describe how an agent should behave when the skill is invoked. Documentation tests verify structure; they cannot state what a correct invocation looks like.

Add a hand-authored eval file to every product skill, following the eval structure used by the sibling workflow-skills package (reference example: the ws-ship-pr eval file, validated there by its own eval validator and schema test). Each case carries a realistic prompt, the expected observable output, and three assertions an operator or harness can check. A deterministic zero-dependency validator turns the evals into a packaging gate, so a missing or malformed eval file fails the packaging verification and therefore the existing CI and release checks.

The cases stay data-only. This specification does not add an LLM runner, a scoring model, or a generator that rewrites eval files.

### Design Intent

Keep eval coverage colocated with the skill it describes, so the skill owner edits the prompt contract and its evaluation cases in one place. Reuse the proven workflow-skills shape (`skill_name`, `evals[]` with `id`, `prompt`, `expected_output`, `assertions`) instead of inventing a new format. Reject a bulk generator on purpose: the workflow-skills memory note `2026-09-18-eval-regenerator-deletes-hand-evals` records 233 lines of hand-added cases lost when its generator was rerun, so SDW authors evals by hand and validates them mechanically.

## Acceptance Criteria

- AC1: The system shall provide an eval file named evals.json inside every product skill directory under skills/.
- AC2: The system shall require each eval file to declare a `skill_name` equal to the skill folder name and a non-empty `evals` array.
- AC3: The system shall require each eval case to declare `id`, `prompt`, `expected_output`, and `assertions` with no additional keys.
- AC4: The system shall require at least two eval cases per skill.
- AC5: The system shall require at least three non-empty assertions per eval case.
- AC6: The system shall require unique integer `id` values starting at 1 within each eval file.
- AC7: When `node scripts/validate_evals.cjs` executes, the system shall validate every eval file and print the validated file count.
- AC8: If an eval file is missing, unreadable, or violates the contract, then the system shall exit non-zero and name the file and the failing field.
- AC9: When `node scripts/verify_skills.cjs verify` executes, the system shall run eval validation and fail packaging on any eval violation.
- AC10: When `node scripts/validate_evals.cjs --json` executes, the system shall emit structured JSON with `ok`, `files`, `skills`, and `errors`.
- AC11: The system shall keep eval prompts and assertions harness-neutral, without hardcoded product versions, model names, or absolute consumer paths.
- AC12: The system shall document the eval location, contract, and authoring rules in `skills/sdw-doctor/references/evals.md` and link that document from `skills/sdw-doctor/SKILL.md`.
- AC13: The system shall not provide a bulk eval generator that rewrites hand-authored eval cases.

## Notes

### Eval file contract

```json
{
  "skill_name": "sdw-ship-pr",
  "evals": [
    {
      "id": 1,
      "prompt": "/sdw-ship-pr for 00086-skill-evals — open the PR to develop.",
      "expected_output": "Pre-PR gates run, branch pushed, PR created or reused, convergence observed.",
      "assertions": [
        "Agent loads sdw-ship-pr",
        "Resolves head, base, and SCM from the project configuration rather than hardcoded names",
        "Runs the pre-PR gates before pushing"
      ]
    },
    {
      "id": 2,
      "prompt": "ship it but do not push yet",
      "expected_output": "Only pre-PR checks run; the push and PR creation are reported as deferred.",
      "assertions": [
        "Does not push when the operator requests a hold",
        "Reports which ship actions ran and which were deferred",
        "Does not open or update a PR"
      ]
    }
  ]
}
```

- Location: an evals directory beside each skill entrypoint, containing only evals.json; no fixtures, golden-output files, or per-eval scripts. The directory is Tier 3 data and does not affect `SKILL.md` line budgets.
- `skill_name` is a string matching both the folder and the `SKILL.md` frontmatter `name`.
- `evals` is an array with at least two cases; `id` is a unique integer >= 1 starting at 1.
- `prompt` and `expected_output` are non-empty strings; `expected_output` is one outcome sentence. `assertions` is an array with at least three non-empty strings, each an observable check.
- Unknown keys at every level are rejected.
- Case 1 is a normal invocation (slash, `@`, or bare name) that exercises the skill's primary step flow. Case 2 is a constraint or edge prompt (hold, refusal, missing config, gate bypass) that the skill must not silently override. Additional cases are allowed.
- Assertions describe observable behaviour from the skill contract (load, gate, config or path source, refusal, output shape), never documentation wording or style.

### Validator

- `scripts/validate_evals.cjs` (Node.js 22 CommonJS, standard library only) exports `validateEvals({ root })` and supports a CLI: `node scripts/validate_evals.cjs [--root <path>] [--json]`.
- It walks the eval files under each skill directory, validates each file, and reports `{ ok, files, skills, errors }` in JSON mode.
- Success prints `Validated <N> eval files across <M> skills` and exits `0`; any violation exits `1` with `file: field: reason`.
- `scripts/verify_skills.cjs` invokes the exported validator inside `verifySkills` so the existing CI and release packaging step covers evals without workflow changes.
- `tests/sdw_evals.test.cjs` covers the live tree plus negative fixtures: missing file, bad JSON, wrong `skill_name`, duplicate ids, fewer than two cases, fewer than three assertions, unknown key, empty assertion, and non-integer id.
- No JSON Schema engine is added; the validator's explicit rules are the contract and its tests are the executable specification.

### Authoring scope

- The 14 product skills are `sdw-batch`, `sdw-changelog`, `sdw-code-review`, `sdw-config`, `sdw-doctor`, `sdw-fixer`, `sdw-memory`, `sdw-retro`, `sdw-router`, `sdw-rules`, `sdw-run`, `sdw-security-checks`, `sdw-ship-pr`, and `sdw-spec`.
- Each package keeps its existing layout (`SKILL.md`, `references/`, `scripts/`) and gains a sibling evals directory, exactly as the ws-ship-pr package does.
- Derive every prompt and assertion from that skill's own `SKILL.md`, references, and scripts; never copy another skill's cases or the workflow-skills wording.
- Use project-relative placeholders such as `<projectRoot>` and `<specFile>`; never absolute OS paths, model identifiers, or product version numbers.
- Reference implementation: the workflow-skills ws-ship-pr eval file and its validator; SDW keeps its own validator because it has no ws-shared runtime.

### Per-skill coverage plan

| Skill | Case 1: normal invocation | Case 2: constraint or edge |
|-------|---------------------------|-----------------------------|
| `sdw-batch` | Queue two specifications; one `sdw-run` executes at a time and completed items are skipped. | A paused item resumes the same run id after exit `4` or `5`, never a restart. |
| `sdw-changelog` | Append one delivery record below `# Changelog` and leave prior entries unchanged. | An identical block is skipped and `changelogEnabled: false` writes nothing. |
| `sdw-code-review` | Review the working tree against the resolved base and write the fix plan. | `--dry-run` reports fixes without touching files; blocking findings exit non-zero. |
| `sdw-config` | Initialize and verify `.sdw/`; `parse` resolves `{projectRoot}` tokens. | An unknown or legacy config key fails `check` and names its replacement. |
| `sdw-doctor` | Audit an installation and report mode, roots, and findings. | A broken skill layout stops with remediation and upstream never suggests `npx`. |
| `sdw-fixer` | Apply one findings batch surgically and write the structured report. | `--dry-run` makes no edits and reviewer/fixer separation is preserved. |
| `sdw-memory` | Record a verified trap through the wrapper. | A duplicate slug is refused; an offline run falls back to the traps file. |
| `sdw-retro` | Analyze the latest completed run and write `.retro.md` and `.retro.json`. | Unconfigured transcripts stay excluded and the retro never edits `skills/`. |
| `sdw-router` | Dispatch an explicit `/sdw-run` invocation to that skill. | Generic coding prompts pass through and tied confidence triggers clarification. |
| `sdw-rules` | State the plan and wait for authorization on an ambiguous change. | Destructive git commands are refused and the lesson is recorded via `sdw-memory`. |
| `sdw-run` | Execute one specification through the eight steps and their gates. | A second dispatch is rejected while a task is in flight, and judge pause exit `5` resumes through `score submit`. |
| `sdw-security-checks` | Scan staged changes and fail on a planted secret. | Ignored files are not reported and `--json` returns structured findings. |
| `sdw-ship-pr` | Run the pre-PR gates, push, and create or reuse the PR. | A hold request or `--dry-run` pushes nothing and reports the deferred actions. |
| `sdw-spec` | Author, validate, and register a new draft specification. | An undefined status transition is refused and authoring never triggers implementation. |

### Adaptation from workflow-skills

| workflow-skills reference | SDW adaptation |
|---------------------------|----------------|
| .agents/skills/ws-<skill>/evals/evals.json | skills/sdw-<skill>/evals/evals.json |
| bin/validate-evals.cjs plus the ws-shared JSON schema | scripts/validate_evals.cjs with explicit rules, no shared runtime, zero dependencies |
| test/test-evals-schema.js | tests/sdw_evals.test.cjs |
| Assertions use {skillsRoot}, {sharedDir}, {plansDir} | Assertions use {projectRoot}, {skillsRoot}, .sdw/config.json, index.specs.md, and SDW `Done when:` gates |
| Prompts use ws-* slash and @ invocations | Prompts use the skill's real `invocation_names` (`sdw-*`, `/sdw-*`, `@sdw-*`, bare) |
| Bulk generator refreshes every evals file | No generator; hand-author every case and validate it |

- Every case names at least one real `invocation_names` entry for that skill.
- Deterministic skills assert the exact subcommand and exit code; host-driven skills assert the `Done when:` gate, refusal, or path token.
- Skills that dispatch subagents assert that the resolved model from the dispatch envelope is honored, or `current` when absent.
- Evals describe skill behaviour, not unit tests; validator and verifier internals belong in `tests/sdw_evals.test.cjs`.
- SDW has no ws-shared runtime, so the validator is self-contained and its explicit rules plus tests are the schema.

### New files

- `scripts/validate_evals.cjs`
- `tests/sdw_evals.test.cjs`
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

## Out of Scope

| Feature | Reason |
|---------|--------|
| LLM eval runner or automated output scoring | CI is deterministic; judging free-form agent output needs a host model and a separate scoring contract |
| Bulk eval generator | The workflow-skills trap note records hand-added cases lost by its regenerator; hand-authoring plus validation is the chosen process |
| Evals for the ws-memo harness skill | Third-party skill versioned by spec-memo, not a product skill under skills/ |
| Changing skill behaviour to satisfy eval cases | Evals describe the current contract; divergent cases become bugs or follow-up specs |
| JSON Schema engine or external validator dependency | Preserves the zero runtime npm dependency guarantee; explicit rules plus tests are sufficient |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |

| error_recovery | Persist failure state to run state file and halt execution immediately | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Eval file format | `skill_name` plus `evals[]` with `id`, `prompt`, `expected_output`, `assertions` | Mirrors the requested workflow-skills example and needs no translator | Yes |
| Minimum coverage | Two cases per skill, three assertions per case | Covers a happy path and an edge or refusal path without unbounded authoring cost | No |
| Validator location | `scripts/validate_evals.cjs` at the repository root | Evals are packaging artifacts for this repository, not consumer runtime requirements | Yes |
| Documentation location | `skills/sdw-doctor/references/evals.md` linked from the doctor skill | Keeps authoring guidance with the installation-health skill that already audits skill structure | Yes |
| Eval execution | Data only; no LLM runner in this specification | Deterministic CI cannot judge free-form output; a runner needs a host and a scoring contract | No |
| Generator | None; hand-author every case | The workflow-skills regenerator deleted 233 lines of hand-added evals | Yes |
| Skill scope | The 14 product skills under skills/ | The ws-memo skill lives outside the product skills tree and belongs to spec-memo | Yes |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Product skill inventory | Fourteen skill directories with SKILL.md exist under skills/ | List the skill directories on disk |
| Validator path available | `scripts/validate_evals.cjs` does not exist yet | Run `test ! -e scripts/validate_evals.cjs` |
| Packaging gate exists | The CI and release workflows invoke `scripts/verify_skills.cjs` | Inspect the workflow command steps |
| Test runner available | Node 22 suite runs with the built-in test runner | Run `npm test` |
| Registry writable | The specification index accepts the new row | Run the sdw-spec sync subcommand |
| Authoring standard | Specification passes authoring validation | Run the sdw-spec validator in authoring mode |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `scripts/validate_evals.cjs` prints `Validated <N> eval files across <M> skills`; `--json` emits `{ ok, files, skills, errors }`.
- `scripts/verify_skills.cjs verify` output includes eval validation counts before its PASS line.
- CI logs show the same deterministic output because the existing packaging step invokes the verifier.
- A failing run names every offending `file`, `field`, and reason in one pass instead of stopping at the first error.

### Negative & Failing Test Scenarios

- Missing `skills/sdw-run/evals/evals.json` fails with `missing eval file`.
- Malformed JSON fails with the parser message and the file path.
- `skill_name` that differs from the folder fails with `skill_name mismatch`.
- Duplicate, zero, or non-integer `id` values fail with `invalid id`.
- One eval case fails with `fewer than 2 eval cases`.
- An eval case with two assertions fails with `fewer than 3 assertions`.
- An unknown key inside an eval case fails with `unknown key`.
- An empty assertion string fails with `empty assertion`.
- A skill directory added without evals fails packaging verification until its file is authored.
```
