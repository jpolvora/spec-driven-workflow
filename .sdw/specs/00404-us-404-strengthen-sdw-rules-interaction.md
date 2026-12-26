---
id: "404"
slug: 00404-us-404-strengthen-sdw-rules-interaction
title: "Strengthen sdw-rules interaction_modes.md to prevent unconsented file edits"
source: github
sourceIssue: 404
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/404
type: feature
status: implemented
specDate: 2026-12-26
---
# Strengthen sdw-rules interaction_modes.md to prevent unconsented file edits

**Goal:** Tighten `skills/sdw-rules/references/interaction_modes.md` so agents require explicit authorization before modifying repository files: an explicit file-edit order, an approved spec execution (`sdw-run`), or confirmed `sdw-yolo` fast-path consent.

**Why:** Even with `interaction_modes.md` loaded, an agent can misinterpret a follow-up requirement inside an issue-authoring or investigation conversation as an order to implement it immediately. For example, right after asking to create issue #403, describing desired behavior (`"all skills have to be routed ... add it to organized sdw-router routes"`) caused the agent to edit `skills/sdw-router/*` and `tests/sdw_router.test.cjs` without a spec or `sdw-yolo` confirmation.

**User-visible change:** Agents following `sdw-rules` pause and confirm (or update the issue/spec only) whenever a request describes desired repository changes without explicitly authorizing direct file edits, `sdw-run`, or `sdw-yolo`.

**Scope:** Edit `skills/sdw-rules/references/interaction_modes.md` (and keep `skills/sdw-rules/SKILL.md` consistent within its 80-line budget only if needed) plus any test verifying `sdw-rules` doc/doctor compliance.

**Out of scope:** Changing `sdw-router` routing logic (tracked separately in issue #403), changing `sdw-yolo` execution behavior, or modifying harness-specific root instructions.

**Human-owned decisions:** Confirm whether small single-file direct edits explicitly naming the exact file and literal change (row 2) should still execute without a plan prompt, while multi-file or workflow-level changes always require a spec (`sdw-run`), confirmed `sdw-yolo`, or explicit confirmation.

## Implementation Plan

### Ordered Steps

1. Review `skills/sdw-rules/references/interaction_modes.md` (§2 Mode selection, §3 Planning loop, §4 What counts as confirmation, §10 Anti-patterns, §11 Worked examples) and tighten the authorization prose to close the issue-context / requirement-description loophole.
   - Done when: §2 explicitly distinguishes read-only / issue-refinement / spec-scoping prompts from direct file-edit authorization, and states that modifying repository files requires either (a) explicit authorization to edit the named file directly, (b) an explicit `sdw-run` spec order, or (c) confirmed `sdw-yolo` workflow-skip consent.

2. Add a concrete anti-pattern and worked example to `skills/sdw-rules/references/interaction_modes.md` covering the exact failure mode: describing desired behavior after creating/discussing an issue (e.g., `"all skills have to be routed; map each skill and add it to sdw-router"`) must be treated as updating the issue/spec or asking whether to edit now vs. track in the issue—never as silent direct implementation.
   - Done when: §10 and §11 contain the anti-pattern and worked example using plain, harness-agnostic language.

3. Run `sdw-rules doctor` and relevant test checks to confirm `SKILL.md` stays within the 80-line budget and all product-skill guarantees pass.
   - Done when: `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits with code `0`.

### Exact Files and Symbols

- `skills/sdw-rules/references/interaction_modes.md` (§2 Mode selection, §4 What counts as confirmation, §10 Anti-patterns, §11 Worked examples)
- `skills/sdw-rules/SKILL.md` (read-only check; edit only if wording drifts, keeping ≤ 80 lines)

### Prior Work Sweep

- Checked `skills/sdw-rules/references/interaction_modes.md` (§2 row 2 allows direct execution for clear imperative orders without distinguishing requirement descriptions made during issue/spec conversations).
- Checked `skills/sdw-rules/SKILL.md` (line budget ≤ 80, currently 79 lines). No overlapping pending spec covers this wording refinement.

### Acceptance Criteria

- AC1: When a prompt describes desired repository changes during an investigation, issue-creation, or spec-authoring conversation without explicitly ordering direct file edits, `sdw-run`, or confirmed `sdw-yolo`, the guidance in `interaction_modes.md` shall instruct the agent to ask for confirmation (or update only the issue/spec) before modifying any repository file.
- AC2: The system shall retain a clear rule in `interaction_modes.md` §2 that explicit, non-destructive single-target edits explicitly authorized by the user still execute without unnecessary questionnaires.
- AC3: The system shall include an anti-pattern entry in `interaction_modes.md` §10 and a worked example in §11 illustrating the issue-scoping / requirement-description misinterpretation failure mode.
- AC4: When `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` is run, the system shall pass with `skills/sdw-rules/SKILL.md` within the 80-line budget.

## Invariants & Edge Cases

- **Two failure modes balance:** Fixing unconsented edits must not regress into the opposite failure mode (asking unnecessary questionnaires when the user explicitly orders a narrow non-destructive change like "rename `--dry-run`'s help text to X").
- **Product-skill self-containment:** `skills/sdw-rules/references/interaction_modes.md` must stay harness-agnostic and must not reference repository-root files (`AGENTS.md`, `README.md`, `GLOSSARY.md`).
- **Context persistence:** A conversation that starts in read-only or issue/spec mode stays non-mutating for repository files until the user explicitly authorizes file edits, invokes `sdw-run`, or confirms `sdw-yolo`.

### Negative scenarios

- User explicitly says `"rename the help text in foo.cjs line 12 to 'bar'"` → still executes directly without a redundant plan prompt.
- User explicitly says `"create an issue for X"` and follows up with `"also include Y and Z"` → must update the issue only and never modify repository files.
- User explicitly says `"check each skill and map their intents"` → read-only investigation only; never edits files.

### Validation commands

- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: n/a because this issue is filed directly from the live session failure and read-only inspection of `skills/sdw-rules/references/interaction_modes.md`.
- Fixed by this spec: n/a because this is a newly authored issue awaiting implementation.
- Not fixed: n/a because no repository files are modified during issue creation.
