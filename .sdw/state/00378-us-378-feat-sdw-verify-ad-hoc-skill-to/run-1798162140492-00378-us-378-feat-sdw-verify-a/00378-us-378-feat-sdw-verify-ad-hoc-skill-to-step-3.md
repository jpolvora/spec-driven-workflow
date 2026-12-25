# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00378-us-378-feat-sdw-verify-ad-hoc-skill-to
- **Run ID:** run-1798162140492-00378-us-378-feat-sdw-verify-a
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Generated At:** 2026-12-25T01:29:12.961Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 13
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00378-us-378-feat-sdw-verify-ad-hoc-skill-to — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4, AC5 | `tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs`<br>`tests/sdw_yolo.test.cjs`<br>`tests/sdw_verify.test.cjs` |
| task-1-impl | 00378-us-378-feat-sdw-verify-ad-hoc-skill-to — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4, AC5 | `skills/sdw-router/SKILL.md`<br>`skills/sdw-router/scripts/sdw_router.cjs`<br>`skills/sdw-router/references/routing_table.md`<br>`skills/sdw-doctor/scripts/sdw_doctor.cjs`<br>`skills/sdw-doctor/references/checks.md` |
| task-2-test | 00378-us-378-feat-sdw-verify-ad-hoc-skill-to — Test Authoring (Workflows & Integration) | task-1-impl | AC6, AC7, AC8, AC9 | inferred |
| task-2-impl | 00378-us-378-feat-sdw-verify-ad-hoc-skill-to — Workflows & Integration | task-2-test | AC6, AC7, AC8, AC9 | `scripts/build-site.cjs`<br>`docs/llms.txt`<br>`docs/index.html`<br>`references/verify_protocol.md` |
| task-3-test | 00378-us-378-feat-sdw-verify-ad-hoc-skill-to — Test Authoring (Task 3) | task-2-impl | AC10, AC11, AC12, AC13 | inferred |
| task-3-impl | 00378-us-378-feat-sdw-verify-ad-hoc-skill-to — Task 3 | task-3-test | AC10, AC11, AC12, AC13 | `skills/sdw-verify/references/verify_protocol.md`<br>`skills/sdw-verify/evals/evals.json`<br>`.sdw/config.json` |
| task-4-impl | 00378-us-378-feat-sdw-verify-ad-hoc-skill-to — Ordered Step 1 | task-3-impl | all | `skills/sdw-verify/SKILL.md`<br>`package.json`<br>`references/verify_protocol.md` |
| task-5-impl | 00378-us-378-feat-sdw-verify-ad-hoc-skill-to — Exact Files Overflow | task-4-impl | all | `README.md`<br>`FEATURES.md`<br>`GLOSSARY.md`<br>`AGENTS.md` |

## Exact Files Coverage

| Path | Assigning Tasks | Status | Waiver Reason |
|---|---|---|---|
| `skills/sdw-verify/SKILL.md` | task-4-impl | assigned | - |
| `skills/sdw-verify/references/verify_protocol.md` | task-3-impl | assigned | - |
| `skills/sdw-verify/evals/evals.json` | task-3-impl | assigned | - |
| `tests/sdw_verify.test.cjs` | task-1-test | assigned | - |
| `skills/sdw-router/scripts/sdw_router.cjs` | task-1-impl | assigned | - |
| `skills/sdw-router/SKILL.md` | task-1-impl | assigned | - |
| `skills/sdw-router/references/routing_table.md` | task-1-impl | assigned | - |
| `skills/sdw-doctor/scripts/sdw_doctor.cjs` | task-1-impl | assigned | - |
| `skills/sdw-doctor/references/checks.md` | task-1-impl | assigned | - |
| `scripts/build-site.cjs` | task-2-impl | assigned | - |
| `README.md` | task-5-impl | assigned | - |
| `FEATURES.md` | task-5-impl | assigned | - |
| `GLOSSARY.md` | task-5-impl | assigned | - |
| `AGENTS.md` | task-5-impl | assigned | - |
| `docs/llms.txt` | task-2-impl | assigned | - |
| `docs/index.html` | task-2-impl | assigned | - |
| `tests/sdw_site.test.cjs` | task-1-test | assigned | - |
| `tests/sdw_site_interactions.test.cjs` | task-1-test | assigned | - |
| `tests/sdw_yolo.test.cjs` | task-1-test | assigned | - |
| `.sdw/config.json` | task-3-impl | assigned | - |
| `package.json` | task-4-impl | assigned | - |

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-4-impl | - |
| 2 | task-3-impl | - |
| 3 | task-3-impl | - |
| 4 | task-1-impl | - |
| 5 | task-1-impl | - |
| 6 | task-2-impl | - |
| 7 | task-1-test | - |
| 8 | task-1-impl | - |

## Task Context Prompts

### Context Prompt: `00378-task-1-test` — 00378-us-378-feat-sdw-verify-ad-hoc-skill-to — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00378-us-378-feat-sdw-verify-ad-hoc-skill-to". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall provide an ad-hoc sdw-verify skill under skills/sdw-verify that a developer, tester, or product owner can invoke manually against the current branch without wiring it into sdw-run, sdw-batch, or any automated pipeline step.
- AC2: When invoked with a specification input, the sdw-verify skill shall inspect the current branch and assess whether each acceptance criterion, invariant, and edge case is implemented and actually works, grounding every finding in concrete code, test, or command evidence.
- AC3: While inspecting or executing verification, the sdw-verify skill shall read the specification, code, tests, and commands without modifying the specification, branch, registry, or git history.
- AC4: The sdw-verify skill shall generate a fresh dynamic adversarial verification plan for each run from the specification and observed implementation, naming hypotheses, probe areas, proposed checks or experiments, and expected failure signals.
- AC5: When the generated plan is ready, the sdw-verify skill shall present it to the user and wait for explicit approval before executing any adversarial probe, allowing the user to approve, adjust, trim, or decline the plan.

Architectural Approach:
Goal: deliver an ad-hoc `sdw-verify` skill that a developer, tester, or product owner can run manually against the current branch with a specification input to adversarially verify whether the specification was implemented and whether the behavior actually works, then propose evidence-backed follow-up work through `sdw-spec`.

Test Plan:
Invoking `sdw-verify` without a readable specification input fails with a clear message and executes no probes.
```

### Context Prompt: `00378-task-1-impl` — 00378-us-378-feat-sdw-verify-ad-hoc-skill-to — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00378-us-378-feat-sdw-verify-ad-hoc-skill-to". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall provide an ad-hoc sdw-verify skill under skills/sdw-verify that a developer, tester, or product owner can invoke manually against the current branch without wiring it into sdw-run, sdw-batch, or any automated pipeline step.
- AC2: When invoked with a specification input, the sdw-verify skill shall inspect the current branch and assess whether each acceptance criterion, invariant, and edge case is implemented and actually works, grounding every finding in concrete code, test, or command evidence.
- AC3: While inspecting or executing verification, the sdw-verify skill shall read the specification, code, tests, and commands without modifying the specification, branch, registry, or git history.
- AC4: The sdw-verify skill shall generate a fresh dynamic adversarial verification plan for each run from the specification and observed implementation, naming hypotheses, probe areas, proposed checks or experiments, and expected failure signals.
- AC5: When the generated plan is ready, the sdw-verify skill shall present it to the user and wait for explicit approval before executing any adversarial probe, allowing the user to approve, adjust, trim, or decline the plan.

Architectural Approach:
Goal: deliver an ad-hoc `sdw-verify` skill that a developer, tester, or product owner can run manually against the current branch with a specification input to adversarially verify whether the specification was implemented and whether the behavior actually works, then propose evidence-backed follow-up work through `sdw-spec`.

Test Plan:
Invoking `sdw-verify` without a readable specification input fails with a clear message and executes no probes.
```

### Context Prompt: `00378-task-2-test` — 00378-us-378-feat-sdw-verify-ad-hoc-skill-to — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00378-us-378-feat-sdw-verify-ad-hoc-skill-to". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC6: If the user declines the plan or does not explicitly approve it, then the sdw-verify skill shall execute no probes and report that verification did not run.
- AC7: While executing approved probes, the sdw-verify skill shall keep the inspected branch, specification, registry, and git history unchanged, running any mutating probe only in an isolated temporary copy or worktree.
- AC8: The sdw-verify skill shall produce a report containing confirmed findings, unverified items, quality or adversarial observations, and suggested follow-up fixes or specifications, clearly separating evidence-backed findings from uncertainty.
- AC9: When reporting completes, the sdw-verify skill shall interactively ask the user which findings to convert and require an explicit per-finding choice between an SCM issue and a local specification authored through sdw-spec.

Architectural Approach:
Goal: deliver an ad-hoc `sdw-verify` skill that a developer, tester, or product owner can run manually against the current branch with a specification input to adversarially verify whether the specification was implemented and whether the behavior actually works, then propose evidence-backed follow-up work through `sdw-spec`.

Test Plan:
Invoking `sdw-verify` without a readable specification input fails with a clear message and executes no probes.
```

### Context Prompt: `00378-task-2-impl` — 00378-us-378-feat-sdw-verify-ad-hoc-skill-to — Workflows & Integration

```markdown
You are implementing Task 2 for "00378-us-378-feat-sdw-verify-ad-hoc-skill-to". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC6: If the user declines the plan or does not explicitly approve it, then the sdw-verify skill shall execute no probes and report that verification did not run.
- AC7: While executing approved probes, the sdw-verify skill shall keep the inspected branch, specification, registry, and git history unchanged, running any mutating probe only in an isolated temporary copy or worktree.
- AC8: The sdw-verify skill shall produce a report containing confirmed findings, unverified items, quality or adversarial observations, and suggested follow-up fixes or specifications, clearly separating evidence-backed findings from uncertainty.
- AC9: When reporting completes, the sdw-verify skill shall interactively ask the user which findings to convert and require an explicit per-finding choice between an SCM issue and a local specification authored through sdw-spec.

Architectural Approach:
Goal: deliver an ad-hoc `sdw-verify` skill that a developer, tester, or product owner can run manually against the current branch with a specification input to adversarially verify whether the specification was implemented and whether the behavior actually works, then propose evidence-backed follow-up work through `sdw-spec`.

Test Plan:
Invoking `sdw-verify` without a readable specification input fails with a clear message and executes no probes.
```

### Context Prompt: `00378-task-3-test` — 00378-us-378-feat-sdw-verify-ad-hoc-skill-to — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00378-us-378-feat-sdw-verify-ad-hoc-skill-to". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC10: If the user selects no findings or chooses to create nothing, then the sdw-verify skill shall create no SCM issue, local specification, commit, push, or pull request.
- AC11: The sdw-verify skill shall rely on LLM reasoning and context management in a normal agent session, with no mandatory deterministic probe scripts, rigid report schema, CLI exit-code contract, or network credential dependency.
- AC12: The sdw-verify skill shall follow the repository three-tier skill standard, with a Tier 1 SKILL.md of at most 120 lines that announces its load, reads its version from package.json, references sdw-rules, links references/verify_protocol.md, and ships valid evals/evals.json.
- AC13: When sdw-verify is added, the repository shall register it in sdw-router and sdw-doctor and document it in README.md, FEATURES.md, GLOSSARY.md, AGENTS.md, docs/llms.txt, and docs/index.html, regenerating the skills-data island with node scripts/build-site.cjs.

Architectural Approach:
Goal: deliver an ad-hoc `sdw-verify` skill that a developer, tester, or product owner can run manually against the current branch with a specification input to adversarially verify whether the specification was implemented and whether the behavior actually works, then propose evidence-backed follow-up work through `sdw-spec`.

Test Plan:
Invoking `sdw-verify` without a readable specification input fails with a clear message and executes no probes.
```

### Context Prompt: `00378-task-3-impl` — 00378-us-378-feat-sdw-verify-ad-hoc-skill-to — Task 3

```markdown
You are implementing Task 3 for "00378-us-378-feat-sdw-verify-ad-hoc-skill-to". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC10: If the user selects no findings or chooses to create nothing, then the sdw-verify skill shall create no SCM issue, local specification, commit, push, or pull request.
- AC11: The sdw-verify skill shall rely on LLM reasoning and context management in a normal agent session, with no mandatory deterministic probe scripts, rigid report schema, CLI exit-code contract, or network credential dependency.
- AC12: The sdw-verify skill shall follow the repository three-tier skill standard, with a Tier 1 SKILL.md of at most 120 lines that announces its load, reads its version from package.json, references sdw-rules, links references/verify_protocol.md, and ships valid evals/evals.json.
- AC13: When sdw-verify is added, the repository shall register it in sdw-router and sdw-doctor and document it in README.md, FEATURES.md, GLOSSARY.md, AGENTS.md, docs/llms.txt, and docs/index.html, regenerating the skills-data island with node scripts/build-site.cjs.

Architectural Approach:
Goal: deliver an ad-hoc `sdw-verify` skill that a developer, tester, or product owner can run manually against the current branch with a specification input to adversarially verify whether the specification was implemented and whether the behavior actually works, then propose evidence-backed follow-up work through `sdw-spec`.

Test Plan:
Invoking `sdw-verify` without a readable specification input fails with a clear message and executes no probes.
```

### Context Prompt: `00378-task-4-impl` — 00378-us-378-feat-sdw-verify-ad-hoc-skill-to — Ordered Step 1

```markdown
You are implementing ordered step 1 for "00378-us-378-feat-sdw-verify-ad-hoc-skill-to". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 1): **Create the Tier 1 skill entrypoint.** Author `skills/sdw-verify/SKILL.md` with frontmatter `name: sdw-verify`, a one-line `description` describing manual ad-hoc adversarial verification, and `invocation_names` containing `sdw-verify`; add the H1, the load announcement `> When this skill is loaded, output "sdw-verify loaded."`, the version directive reading `version` from `package.json` as `v<version>`, a `sdw-rules` reference (`../sdw-rules/SKILL.md`), and a link to `references/verify_protocol.md`. Keep the file at or below 120 lines and free of repository-root harness document tokens. Done when: `node scripts/verify_skills.cjs verify` recognizes `sdw-verify` with a valid Tier 1 entrypoint and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` reports zero violations.

Architectural Approach:
Goal: deliver an ad-hoc `sdw-verify` skill that a developer, tester, or product owner can run manually against the current branch with a specification input to adversarially verify whether the specification was implemented and whether the behavior actually works, then propose evidence-backed follow-up work through `sdw-spec`.

Test Plan:
Invoking `sdw-verify` without a readable specification input fails with a clear message and executes no probes.
```

### Context Prompt: `00378-task-5-impl` — 00378-us-378-feat-sdw-verify-ad-hoc-skill-to — Exact Files Overflow

```markdown
You are implementing the declared Exact files assigned to the overflow task for "00378-us-378-feat-sdw-verify-ad-hoc-skill-to": README.md, FEATURES.md, GLOSSARY.md, AGENTS.md

Architectural Approach:
Goal: deliver an ad-hoc `sdw-verify` skill that a developer, tester, or product owner can run manually against the current branch with a specification input to adversarially verify whether the specification was implemented and whether the behavior actually works, then propose evidence-backed follow-up work through `sdw-spec`.

Test Plan:
Invoking `sdw-verify` without a readable specification input fails with a clear message and executes no probes.
```


## Worktree Policy

- **Worktree policy:** effective (source=parallel-dag; root=.sdw/worktrees)
