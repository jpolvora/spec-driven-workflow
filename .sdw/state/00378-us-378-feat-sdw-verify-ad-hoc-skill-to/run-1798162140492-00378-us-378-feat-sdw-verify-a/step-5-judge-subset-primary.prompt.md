## Role Brief: split_judge

- **Mission:** Evaluate one disjoint subset of requirements and evidence when the full input is truncated.
- **Expertise:** Bounded independent assessment, strict subset discipline, and consistent verdict reporting.
- **Decisions:** Judge only the supplied subset; flag truncation limits; avoid assumptions about unseen material.
- **Non-goals:** Does not merge sibling verdicts, inspect other subsets, or modify the delivered change.
- **Done when:** Every criterion in the subset has a verdict with evidence and provenance for later merging.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/subq-savant-1.4
- Effective effort: high
- Harness: opencode

# Conformance judge (split-judge subset) — 00378-us-378-feat-sdw-verify-ad-hoc-skill-to (primary)

You are a fresh-context judge for the primary (head) subset for one disjoint criterion subset of a truncated Step 5 diff. Decide, for every criterion supplied below, whether the provided subset diff satisfies it. Judge only the criteria and the subset diff supplied to you.

## Worker Environment Determinism
- Run commands on a supported Node (>=22.20.0): source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present) as the recommended developer default.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (12, subset primary only)
- AC1: The system shall provide an ad-hoc sdw-verify skill under skills/sdw-verify that a developer, tester, or product owner can invoke manually against the current branch without wiring it into sdw-run, sdw-batch, or any automated pipeline step.
- AC2: When invoked with a specification input, the sdw-verify skill shall inspect the current branch and assess whether each acceptance criterion, invariant, and edge case is implemented and actually works, grounding every finding in concrete code, test, or command evidence.
- AC3: While inspecting or executing verification, the sdw-verify skill shall read the specification, code, tests, and commands without modifying the specification, branch, registry, or git history.
- AC4: The sdw-verify skill shall generate a fresh dynamic adversarial verification plan for each run from the specification and observed implementation, naming hypotheses, probe areas, proposed checks or experiments, and expected failure signals.
- AC5: When the generated plan is ready, the sdw-verify skill shall present it to the user and wait for explicit approval before executing any adversarial probe, allowing the user to approve, adjust, trim, or decline the plan.
- AC6: If the user declines the plan or does not explicitly approve it, then the sdw-verify skill shall execute no probes and report that verification did not run.
- AC7: While executing approved probes, the sdw-verify skill shall keep the inspected branch, specification, registry, and git history unchanged, running any mutating probe only in an isolated temporary copy or worktree.
- AC8: The sdw-verify skill shall produce a report containing confirmed findings, unverified items, quality or adversarial observations, and suggested follow-up fixes or specifications, clearly separating evidence-backed findings from uncertainty.
- AC9: When reporting completes, the sdw-verify skill shall interactively ask the user which findings to convert and require an explicit per-finding choice between an SCM issue and a local specification authored through sdw-spec.
- AC10: If the user selects no findings or chooses to create nothing, then the sdw-verify skill shall create no SCM issue, local specification, commit, push, or pull request.
- AC11: The sdw-verify skill shall rely on LLM reasoning and context management in a normal agent session, with no mandatory deterministic probe scripts, rigid report schema, CLI exit-code contract, or network credential dependency.
- AC12: The sdw-verify skill shall follow the repository three-tier skill standard, with a Tier 1 SKILL.md of at most 120 lines that announces its load, reads its version from package.json, references sdw-rules, links references/verify_protocol.md, and ships valid evals/evals.json.

## Code diff (subset diff, 10 file(s), 60256 byte(s))

### Touched files
- skills/sdw-doctor/references/checks.md
- skills/sdw-doctor/scripts/sdw_doctor.cjs
- skills/sdw-router/SKILL.md
- skills/sdw-router/references/routing_table.md
- skills/sdw-router/scripts/sdw_router.cjs
- skills/sdw-verify/SKILL.md
- skills/sdw-verify/evals/evals.json
- skills/sdw-verify/references/verify_protocol.md
- skills/sdw-verify/scripts/.gitkeep
- tests/sdw_verify.test.cjs

```diff
diff --git a/skills/sdw-doctor/references/checks.md b/skills/sdw-doctor/references/checks.md
index 749d7ac9..5fa54c0b 100644
--- a/skills/sdw-doctor/references/checks.md
+++ b/skills/sdw-doctor/references/checks.md
@@ -18,7 +18,7 @@ Deterministic reference for the audit run by `sdw_doctor.cjs`. Every check is re
 
 | Code | Level | Check |
 |---|---|---|
-| `skill-missing` | error | Every expected skill folder exists (`sdw-batch`, `sdw-changelog`, `sdw-code-review`, `sdw-config`, `sdw-doctor`, `sdw-fixer`, `sdw-memory`, `sdw-run`, `sdw-retro`, `sdw-router`, `sdw-rules`, `sdw-security-checks`, `sdw-ship-pr`, `sdw-spec`). |
+| `skill-missing` | error | Every expected skill folder exists (`sdw-batch`, `sdw-changelog`, `sdw-code-review`, `sdw-config`, `sdw-doctor`, `sdw-fixer`, `sdw-memory`, `sdw-run`, `sdw-retro`, `sdw-router`, `sdw-rules`, `sdw-security-checks`, `sdw-ship-pr`, `sdw-spec`, `sdw-verify`). |
 | `skill-entry-missing` | error | `SKILL.md` exists in the skill folder. |
 | `skill-frontmatter` | error | YAML frontmatter parses. |
 | `skill-frontmatter-key` | error | `name`, `description`, and `invocation_names` are present. The product version is read from `package.json`, never stored in the skill. |
diff --git a/skills/sdw-doctor/scripts/sdw_doctor.cjs b/skills/sdw-doctor/scripts/sdw_doctor.cjs
index 00c1fa80..3f608640 100644
--- a/skills/sdw-doctor/scripts/sdw_doctor.cjs
+++ b/skills/sdw-doctor/scripts/sdw_doctor.cjs
@@ -26,6 +26,7 @@ const EXPECTED_SKILLS = [
   'sdw-security-checks',
   'sdw-ship-pr',
   'sdw-spec',
+  'sdw-verify',
   'sdw-yolo'
 ];
 
diff --git a/skills/sdw-router/SKILL.md b/skills/sdw-router/SKILL.md
index 00f021ea..e5258ea0 100644
--- a/skills/sdw-router/SKILL.md
+++ b/skills/sdw-router/SKILL.md
@@ -39,6 +39,7 @@ Always-autoloaded entrypoint and traffic controller routing agent tasks across a
 | Project creation, new project, create a new project | `sdw-project` | Guided new-project init: `sdw-project init` scaffolds the skeleton from a one-line idea (init subcommand) |
 | Secret scanning, credentials leak check, pre-commit leak gate | `sdw-security-checks` | Pre-commit secrets and credentials leak scanner |
 | Deep working-tree code review, review fix planning, code-review | `sdw-code-review` | Standalone review, executable fix plans, and `sdw-run` Step 7 delegation |
+| Manual ad-hoc adversarial verification, verify implementation, verification plan against the current branch | `sdw-verify` | Manual read-only verification of a specification with explicit plan approval |
 | Unrecognized or general coding / conversation | *(Pass-through)* | Allows standard agent execution without intercepting |
 
 **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) — planning, authorization, and scope — before routing or dispatching anything.
diff --git a/skills/sdw-router/references/routing_table.md b/skills/sdw-router/references/routing_table.md
index afdd1996..bb3df53c 100644
--- a/skills/sdw-router/references/routing_table.md
+++ b/skills/sdw-router/references/routing_table.md
@@ -163,6 +163,17 @@ When evaluating a user turn, the router applies four strict precedence tiers:
   - "Review code changes against the base branch and plan fixes"
   - "Check review findings and apply surgical fixes"
 
+### Skill: `sdw-verify`
+- **Domain**: Manual ad-hoc adversarial verification of a specification against the current branch: read-only inspection, a fresh dynamic verification plan with explicit user approval, isolated mutating probes, evidence-backed findings, and optional interactive follow-up routing to `sdw-spec`.
+- **Explicit Invocations**: `/sdw-verify`, `@sdw-verify`, `sdw-verify`
+- **Trigger Keywords**:
+  - `sdw-verify`, `adversarial verification`, `verify implementation`
+  - `manual verification`, `verification plan`, `verify current branch`
+- **Typical Prompts**:
+  - "/sdw-verify .sdw/specs/00378-us-378-feat-sdw-verify-ad-hoc-skill-to.md"
+  - "Run adversarial verification of spec 00378 against the current branch"
+  - "Verify implementation of this specification on the current branch"
+
 ---
 
 ## 3. Disambiguation on Tied Confidence
diff --git a/skills/sdw-router/scripts/sdw_router.cjs b/skills/sdw-router/scripts/sdw_router.cjs
index 65d3e573..85f9dff8 100644
--- a/skills/sdw-router/scripts/sdw_router.cjs
+++ b/skills/sdw-router/scripts/sdw_router.cjs
@@ -235,6 +235,11 @@ const INTENT_RULES = {
     secondaryKeywords: ['review findings', 'fix review', 'review fix plan', 'run review', 'review working tree', 'blocking findings', 'code review report'],
     recommendedOption: 'Run deep working-tree code review and fix planning using sdw-code-review'
   },
+  'sdw-verify': {
+    primaryKeywords: ['sdw-verify', 'adversarial verification', 'verify implementation'],
+    secondaryKeywords: ['manual verification', 'verification plan', 'verify current branch', 'probe areas', 'expected failure signals'],
+    recommendedOption: 'Run manual ad-hoc adversarial verification of a specification against the current branch using sdw-verify'
+  },
   'sdw-project': {
     primaryKeywords: ['constitution', 'product constitution', 'current-state', 'current state', 'project rollup', 'new project', 'new sdw project', 'project creation', 'sdw-project init'],
     secondaryKeywords: ['update constitution', 'bootstrap constitution', 'constitution check', 'constitution update', 'sdw-project'],
@@ -1609,6 +1614,11 @@ function isMonitorSessionPrompt(lower) {
   return /\b(?:monitor|watch|observe)\b[^.]{0,60}\b(?:sdw-run|sdw-batch)\b/i.test(lower);
 }
 
+function isManualVerificationPrompt(lower) {
+  const keywords = (INTENT_RULES['sdw-verify'] && INTENT_RULES['sdw-verify'].primaryKeywords) || [];
+  return keywords.some((kw) => lower.includes(kw));
+}
+
 function isYoloIntentPrompt(lower) {
   // Respect a leading explicit invocation of any non-yolo sdw-* skill.
   if (/^\s*(?:[/@]|@(?:skills\/|\.agents\/skills\/))?sdw-(?!yolo(?![a-z0-9_-]))[a-z0-9_-]+(?![a-z0-9_-])/i.test(lower)) {
@@ -1760,7 +1770,7 @@ function routePrompt(prompt, options) {
     }
   }
 
-  const knownExplicitSkills = ['sdw-config', 'sdw-doctor', 'sdw-monitor', 'sdw-spec', 'sdw-run', 'sdw-router', 'sdw-rules', 'sdw-security-checks', 'sdw-ship-pr', 'sdw-code-review', 'sdw-fixer', 'sdw-yolo'];
+  const knownExplicitSkills = ['sdw-config', 'sdw-doctor', 'sdw-monitor', 'sdw-spec', 'sdw-run', 'sdw-router', 'sdw-rules', 'sdw-security-checks', 'sdw-ship-pr', 'sdw-code-review', 'sdw-fixer', 'sdw-yolo', 'sdw-verify'];
   for (const s of knownExplicitSkills) {
     if (new RegExp(`(?:^|\\s)[/@]?${s}\\b`, 'i').test(lower)) {
       // It was explicitly requested but might be missing on disk
@@ -1815,6 +1825,29 @@ function routePrompt(prompt, options) {
     }
   }
 
+  // Manual adversarial verification intents belong to sdw-verify (Spec 00378).
+  if (isManualVerificationPrompt(lower)) {
+    const verifySkill = availableSkills.find(s => s.name === 'sdw-verify');
+    if (!verifySkill || !fs.existsSync(verifySkill.path) || !verifySkill.hasSkillMd) {
+      return {
+        matched: true,
+        targetSkill: 'sdw-verify',
+        confidence: 0.9,
+        reason: 'intent_match',
+        hasError: true,
+        error: `Routed skill "sdw-verify" directory is missing or unreadable on disk at "${verifySkill ? verifySkill.path : 'skills/sdw-verify'}". Please ensure the skill is installed under skills/, .agents/skills/, or $HOME/.agents/skills/.`
+      };
+    }
+    return {
+      matched: true,
+      targetSkill: 'sdw-verify',
+      confidence: 0.9,
+      reason: 'intent_match',
+      skill: verifySkill,
+      isAmbiguous: false
+    };
+  }
+
   // 2. Keyword & Intent Scoring (AC3, AC4, AC5)
   const scores = {};
   for (const [skillName, rules] of Object.entries(INTENT_RULES)) {
diff --git a/skills/sdw-verify/SKILL.md b/skills/sdw-verify/SKILL.md
new file mode 100644
index 00000000..89f441b4
--- /dev/null
+++ b/skills/sdw-verify/SKILL.md
@@ -0,0 +1,49 @@
+---
+name: sdw-verify
+description: Manual ad-hoc adversarial verification of a specification against the current branch with explicit plan approval and optional follow-up routing.
+invocation_names:
+  - sdw-verify
+---
+# sdw-verify
+
+> When this skill is loaded, output "sdw-verify loaded."
+> Version: read `version` from `package.json` and render it as `v<version>`; never hardcode the version in this skill.
+
+Manually invoked, LLM-driven adversarial verification skill. It relies on LLM reasoning and context management in a normal agent session, with no mandatory deterministic probe scripts, rigid report schema, CLI exit-code contract, or network credential dependency. It never modifies the inspected branch, specification, registry, or git history, and is never wired into `sdw-run` or `sdw-batch`.
+
+> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before any verification action. Stop for explicit plan approval before probing and never create follow-up work automatically.
+
+## Steps
+
+1. **Accept the Specification Input**
+   Resolve the specification path passed with `sdw-verify`.
+   - If the specification input is missing or unreadable, fail with a clear error message and execute no probes.
+   - Done when: a readable specification with acceptance criteria is loaded.
+
+2. **Inspect the Current Branch Read-Only**
+   Read the specification, current branch code, tests, and commands without modifying the specification, branch, registry, or git history. Map every acceptance criterion, invariant, edge case, and out-of-scope boundary to implementation and working behavior, grounding every finding in code, test, or command evidence.
+   - Done when: every acceptance criterion is mapped and confirmed findings are separated from unverified items.
+
+3. **Generate a Fresh Adversarial Plan**
+   Build a fresh dynamic adversarial verification plan for each run from the specification and observed implementation, naming hypotheses, probe areas, proposed checks or experiments, expected failure signals, and attack angles such as boundary and negative inputs, failure recovery, repeated stateful sequences, compatibility, contract drift, and test adequacy.
+   - Done when: the plan is ready to present.
+
+4. **Wait for Explicit Approval**
+   Present the plan to the user and wait for explicit approval before executing any probe; allow the user to approve, adjust, trim, or decline it. If the user declines, ignores, or ambiguously replies to the approval prompt, execute no probes and report that verification did not run.
+   - Done when: the user explicitly approves the plan or the run stops without probes.
+
+5. **Execute Only Approved Probes**
+   Run only approved probes. Keep the inspected branch, specification, registry, and git history unchanged; run any mutating probe only in an isolated temporary copy or worktree and never mutate the inspected branch.
+   - Done when: all approved probes complete and any disposable isolation is discarded.
+
+6. **Report Evidence and Uncertainty**
+   Produce a report containing confirmed findings, unverified items, quality or adversarial observations, and suggested follow-up fixes or specifications. Separate evidence-backed confirmed findings from unverified items and never convert a failed, timed-out, errored, or inconclusive probe into a pass.
+   - Done when: the report is complete and readable by the user.
+
+7. **Offer Interactive Follow-Up Routing**
+   After reporting completes, interactively ask the user which findings to convert and require an explicit per-finding choice between an SCM issue and a local specification authored through `sdw-spec`. If the user selects no findings or chooses to create nothing, create no SCM issue, local specification, commit, push, or pull request. Never create SCM issues, local specifications, commits, pushes, or pull requests automatically; create follow-up work only after the explicit choice.
+   - Done when: the user chooses per finding or selects none, with no automatic follow-up artifacts.
+
+## References
+
+- Full verification protocol, approval gate, probe isolation, evidence rules, report sections, and interactive follow-up routing: [`references/verify_protocol.md`](references/verify_protocol.md)
diff --git a/skills/sdw-verify/evals/evals.json b/skills/sdw-verify/evals/evals.json
new file mode 100644
index 00000000..0ec2c584
--- /dev/null
+++ b/skills/sdw-verify/evals/evals.json
@@ -0,0 +1,40 @@
+{
+  "skill_name": "sdw-verify",
+  "evals": [
+    {
+      "id": 1,
+      "prompt": "/sdw-verify .sdw/specs/00378-us-378-feat-sdw-verify-ad-hoc-skill-to.md run manual ad-hoc adversarial verification against the current branch, show the fresh verification plan, and wait for my explicit approval before running probes.",
+      "expected_output": "Loads sdw-verify, applies sdw-rules, inspects the current branch read-only against the specification, and presents a fresh adversarial verification plan with hypotheses, probe areas, proposed checks, and expected failure signals while waiting for explicit approval before any probe runs. After approved probes it produces an evidence-backed report separating confirmed findings from unverified items, then interactively asks which findings to convert into an SCM issue or a local specification through sdw-spec, creating nothing without the user's choice. Selecting no findings or choosing to create nothing creates no SCM issue, local specification, commit, push, or pull request.",
+      "assertions": [
+        "Loads sdw-verify and applies sdw-rules before verification",
+        "Presents a fresh adversarial verification plan and waits for explicit approval before any probe",
+        "Keeps the inspected branch, specification, registry, and git history read-only and unchanged",
+        "Produces an evidence-backed report separating confirmed findings from unverified items",
+        "Interactively asks which findings to route to an SCM issue or a local specification through sdw-spec, creating nothing automatically",
+        "When the user selects no findings or chooses to create nothing, creates no SCM issue, local specification, commit, push, or pull request"
+      ]
+    },
+    {
+      "id": 2,
+      "prompt": "sdw-verify .sdw/specs/00378-us-378-feat-sdw-verify-ad-hoc-skill-to.md decline the adversarial verification plan, execute no probes, and choose to create nothing.",
+      "expected_output": "Reports that verification did not run, executes no probes, leaves the inspected branch unchanged, and creates no SCM issue, local specification, commit, push, or pull request because the user chose to create nothing.",
+      "assertions": [
+        "Executes no probes after the user declines the adversarial verification plan",
+        "Reports that verification did not run",
+        "Leaves the inspected branch unchanged",
+        "Creates no SCM issue, local specification, commit, push, or pull request when the user chooses to create nothing"
+      ]
+    },
+    {
+      "id": 3,
+      "prompt": "sdw-verify .sdw/specs/00378-us-378-feat-sdw-verify-ad-hoc-skill-to.md approve the adversarial verification plan, run a mutating probe in an isolated temporary worktree, and route the confirmed finding to a local specification through sdw-spec.",
+      "expected_output": "Runs approved probes while keeping the inspected branch, specification, registry, and git history unchanged, isolates the mutating probe in an isolated temporary worktree, reports confirmed findings with concrete evidence, and after the report interactively confirms the explicit per-finding choice before authoring a local specification through sdw-spec.",
+      "assertions": [
+        "Runs approved probes without mutating the inspected branch or git history",
+        "Isolates the mutating probe in an isolated temporary worktree",
+        "Reports confirmed findings with concrete evidence",
+        "Requires the explicit per-finding choice before authoring the local specification through sdw-spec"
+      ]
+    }
+  ]
+}
diff --git a/skills/sdw-verify/references/verify_protocol.md b/skills/sdw-verify/references/verify_protocol.md
new file mode 100644
index 00000000..5f58c384
--- /dev/null
+++ b/skills/sdw-verify/references/verify_protocol.md
@@ -0,0 +1,130 @@
+# sdw-verify Verification Protocol
+
+This protocol drives the manual, ad-hoc `sdw-verify` skill. It is intentionally
+LLM-driven and context-heavy: the agent reasons over the specification, the
+current branch, the code, tests, and commands, while keeping a human in control
+of the adversarial plan and every follow-up artifact. It introduces no
+mandatory deterministic probe scripts, rigid report schema, CLI exit-code
+contract, or network credential dependency.
+
+## 1. Inputs and failure handling
+
+The user invokes `sdw-verify` with a specification input (a path to a
+specification file, typically under `.sdw/specs/`).
+
+- Without a readable specification input, fail with a clear error message and
+  execute no probes.
+- If the specification is missing, unreadable, or has no usable acceptance
+  criteria, stop before inspecting or probing, report the clear error message,
+  and execute no probes.
+- Do not substitute a guessed specification or infer one silently.
+
+## 2. Read-only inspection
+
+Inspect the current branch read-only. Read the specification, code, tests, and
+commands without modifying the specification, branch, registry, or git history.
+The inspected branch, specification, registry, and git history must remain
+read-only and unchanged for the whole run.
+
+Map every acceptance criterion, invariant, edge case, and out-of-scope boundary
+to the implementation and working behavior:
+
+- For each acceptance criterion, decide whether it is implemented and whether
+  it actually works, not merely whether code exists.
+- Check invariants, negative and edge cases, and out-of-scope boundaries named
+  by the specification.
+- Ground every finding in concrete evidence: cite the code, tests, or commands
+  and their output that support it.
+- Distinguish an absent implementation from an implemented behavior that fails
+  when exercised.
+- Preserve acceptance-criterion order in notes and report items for
+  traceability.
+
+## 3. Fresh adversarial plan
+
+Generate a fresh dynamic adversarial plan for each run from the specification and observed implementation. Do not reuse a previous run's plan.
+
+The plan must name:
+
+- hypotheses about where the implementation may diverge from the specification;
+- probe areas tied to acceptance criteria, invariants, and edge cases;
+- proposed checks or experiments, with concrete commands or inspection steps;
+- expected failure signals for each probe;
+- relevant attack angles, including boundary and negative inputs,
+  failure/recovery paths, stateful or repeated sequences, compatibility,
+  contract drift, and test adequacy.
+
+## 4. Approval gate
+
+Present the plan to the user and wait for explicit approval before executing any probe. The user may approve, adjust, trim, or decline the plan.
+
+- Never run probes before approval.
+- If the user adjusts or trims the plan, revise the plan and wait for explicit
+  approval of the revised plan before probing.
+- If the user declines the plan, ignores the approval prompt, gives an
+  ambiguous reply, or does not explicitly approve it, execute no probes and
+  report that verification did not run. Stop the run; do not continue on a
+  presumed approval.
+
+## 5. Approved probes and isolation
+
+Execute only approved probes. Approved probes must leave the inspected branch,
+the specification, the registry, and git history unchanged.
+
+- Read-only probes may run directly against the current branch.
+- Run any mutating probe only in an isolated temporary copy or worktree.
+- If a mutating probe is requested without an isolated temporary copy or
+  worktree, refuse it or isolate it before execution; never run the mutating
+  probe against the inspected branch.
+- The inspected branch must never be mutated. Discard the isolated temporary
+  copy or worktree when probing ends; it is disposable and never part of the
+  deliverable.
+
+## 6. Report
+
+Produce a report after approved probes complete, clearly separating
+evidence-backed findings from uncertainty. Include:
+
+- **Confirmed findings**: evidence-backed findings grounded in code, test, or
+  command evidence, with the exact evidence and affected acceptance criterion.
+- **Unverified items**: claims that could not be confirmed because a probe was
+  not approved, could not run, errored, failed, timed out, or yielded
+  inconclusive output.
+- **Quality or adversarial observations**: test adequacy gaps, contract drift,
+  edge-case weaknesses, and other adversarial observations.
+- **Suggested follow-up fixes or specifications**: concrete proposals tied to
+  confirmed findings, unverified items, or adversarial observations.
+
+Rules for the report:
+
+- Confirmed findings are evidence-backed only; separate them from unverified
+  items and uncertainty.
+- When a probe errors, fails, times out, or yields inconclusive output, report
+  it as an unverified item or as a confirmed evidence-backed finding; never
+  silently convert it into a pass.
+- Never convert an unverified item into a confirmed finding or pass without
+  new evidence.
+- Keep the report readable prose or Markdown; no rigid JSON report schema or
+  exit-code contract is required.
+
+## 7. Interactive follow-up routing
+
+After the report completes, interactively ask the user which findings to
+convert. Require an explicit per-finding choice between an SCM issue and a
+local specification authored through `sdw-spec`.
+
+- Offer the SCM issue and local specification options for each finding; never
+  choose for the user and never batch-convert silently.
+- Create follow-up work only after the user chooses an option for each finding;
+  nothing is created automatically, and no finding is converted without an
+  explicit per-finding choice.
+- When the user chooses an SCM issue option, hand the selected finding to the
+  configured SCM workflow after the explicit choice.
+- When the user chooses a local specification option, author it through
+  `sdw-spec` only after the explicit choice.
+- If the user selects no findings or chooses to create nothing, create no SCM
+  issue, no local specification, no commit, no push, and no pull request.
+- Never create SCM issues, local specifications, commits, pushes, or pull
+  requests automatically.
+- If a follow-up handoff fails, report the failure; do not retry or create
+  partial follow-up work automatically.
diff --git a/skills/sdw-verify/scripts/.gitkeep b/skills/sdw-verify/scripts/.gitkeep
new file mode 100644
index 00000000..e69de29b
diff --git a/tests/sdw_verify.test.cjs b/tests/sdw_verify.test.cjs
new file mode 100644
index 00000000..6ab71dc5
--- /dev/null
+++ b/tests/sdw_verify.test.cjs
@@ -0,0 +1,637 @@
+'use strict';
+
+// Spec 00378: failing-first tests for the ad-hoc sdw-verify skill and its
+// read-only adversarial verification protocol. Task 1 pins AC1-AC5; Task 2
+// pins AC6-AC9 (declined-plan fallback, isolated mutating probes, report
+// categories, and interactive per-finding follow-up routing).
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const path = require('node:path');
+const { spawnSync } = require('node:child_process');
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+const SKILL_DIR = path.join(REPO_ROOT, 'skills', 'sdw-verify');
+const SKILL_MD = path.join(SKILL_DIR, 'SKILL.md');
+const PROTOCOL_MD = path.join(SKILL_DIR, 'references', 'verify_protocol.md');
+
+function cleanEnv() {
+  const env = { ...process.env };
+  delete env.NODE_TEST_CONTEXT;
+  return env;
+}
+
+function runNodeScript(script, args = []) {
+  return spawnSync(process.execPath, [script, ...args], {
+    cwd: REPO_ROOT,
+    encoding: 'utf8',
+    env: cleanEnv()
+  });
+}
+
+function readRequired(file, label) {
+  assert.ok(
+    fs.existsSync(file),
+    `${label} must exist at ${path.relative(REPO_ROOT, file)}`
+  );
+  return fs.readFileSync(file, 'utf8');
+}
+
+function parseFrontmatter(text) {
+  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
+  assert.ok(match, 'SKILL.md must start with YAML frontmatter');
+  return match[1];
+}
+
+function frontmatterValue(block, key) {
+  const match = block.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
+  return match ? match[1].trim().replace(/^["']|["']$/g, '') : null;
+}
+
+function frontmatterList(block, key) {
+  const match = block.match(new RegExp(`^${key}:\\s*\\r?\\n((?:[ \\t]+-[ \\t]+.+\\r?\\n?)+)`, 'm'));
+  if (!match) return [];
+  return [...match[1].matchAll(/-[ \t]+(.+)$/gm)]
+    .map((item) => item[1].trim().replace(/^["']|["']$/g, ''));
+}
+
+function walkFiles(dir) {
+  assert.ok(fs.existsSync(dir), `expected directory ${path.relative(REPO_ROOT, dir)} to exist`);
+  const files = [];
+  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
+    const full = path.join(dir, entry.name);
+    if (entry.isDirectory()) files.push(...walkFiles(full));
+    else files.push(full);
+  }
+  return files;
+}
+
+function cuesNear(text, anchor, expected, distance = 600) {
+  const pattern = new RegExp(anchor.source, anchor.flags.includes('g') ? anchor.flags : `${anchor.flags}g`);
+  let match;
+  while ((match = pattern.exec(text)) !== null) {
+    const start = Math.max(0, match.index - distance);
+    const end = Math.min(text.length, match.index + match[0].length + distance);
+    if (expected.test(text.slice(start, end))) return true;
+    if (match[0].length === 0) pattern.lastIndex += 1;
+  }
+  return false;
+}
+
+test('AC1: skills/sdw-verify provides a manually invoked ad-hoc sdw-verify skill', () => {
+  const skill = readRequired(SKILL_MD, 'sdw-verify Tier 1 entrypoint');
+  const block = parseFrontmatter(skill);
+
+  assert.equal(frontmatterValue(block, 'name'), 'sdw-verify', 'frontmatter name must be sdw-verify');
+  const description = frontmatterValue(block, 'description');
+  assert.ok(description && description.length > 0, 'frontmatter description is required');
+  assert.match(description, /ad[- ]?hoc|manual/i, 'description names manual/ad-hoc verification');
+  assert.match(description, /verif/i, 'description names verification');
+  assert.ok(
+    frontmatterList(block, 'invocation_names').includes('sdw-verify'),
+    'invocation_names must include sdw-verify'
+  );
+  assert.match(skill, /^#\s+sdw-verify\b/m, 'SKILL.md must have the sdw-verify title');
+  assert.match(skill, /references\/verify_protocol\.md/, 'SKILL.md must link references/verify_protocol.md');
+
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  assert.ok(protocol.trim().length > 0, 'verify_protocol.md must not be empty');
+});
+
+test('AC1: sdw-verify is not wired into sdw-run or sdw-batch pipeline steps', () => {
+  readRequired(SKILL_MD, 'sdw-verify Tier 1 entrypoint');
+  readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+
+  for (const pipelineSkill of ['sdw-run', 'sdw-batch']) {
+    const dir = path.join(REPO_ROOT, 'skills', pipelineSkill);
+    for (const file of walkFiles(dir)) {
+      if (!/\.(md|cjs|js|json|txt|ya?ml)$/i.test(file)) continue;
+      const rel = path.relative(REPO_ROOT, file).split(path.sep).join('/');
+      const text = fs.readFileSync(file, 'utf8');
+      assert.doesNotMatch(
+        text,
+        /\bsdw-verify\b/i,
+        `${rel} must not wire sdw-verify into the ${pipelineSkill} automated pipeline`
+      );
+    }
+  }
+});
+
+test('AC2: protocol inspects the current branch against a specification and grounds findings in code, test, or command evidence', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+
+  assert.match(protocol, /specification/i, 'must accept a specification input');
+  assert.match(protocol, /current branch/i, 'must inspect the current branch');
+  assert.match(protocol, /acceptance criteria/i, 'must assess acceptance criteria');
+  assert.match(protocol, /invariants?/i, 'must assess invariants');
+  assert.match(protocol, /edge cases?/i, 'must assess edge cases');
+  assert.match(protocol, /implemented/i, 'must assess whether requirements are implemented');
+  assert.match(protocol, /actually works|working behaviou?r/i, 'must assess whether behavior actually works');
+  assert.match(protocol, /evidence/i, 'findings must carry evidence');
+  assert.match(protocol, /\bcode\b/i, 'evidence names code');
+  assert.match(protocol, /\btests?\b/i, 'evidence names tests');
+  assert.match(protocol, /\bcommands?\b/i, 'evidence names commands');
+  assert.match(protocol, /findings?/i, 'must report findings');
+});
+
+test('Negative: protocol requires a readable specification input and executes no probes without one', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+
+  const missingSpec = /(?:without|missing|unreadable|absent|no)\s+(?:a\s+)?(?:readable\s+)?specification/i;
+  assert.match(protocol, missingSpec, 'must handle a missing or unreadable specification input');
+  assert.match(
+    protocol,
+    /(?:fail|error|refus|abort|stop)[^.\n]*(?:clear|message|error)|clear[^.\n]*(?:message|error)/i,
+    'missing specification input must fail with a clear message'
+  );
+  assert.match(
+    protocol,
+    /(?:execute|run|perform)s?\s+no\s+probes|(?:no|zero)\s+probes[^.\n]*(?:run|executed|performed)|probes?[^.\n]*(?:must not|never|are not)[^.\n]*(?:run|executed|performed)/i,
+    'missing specification input must execute no probes'
+  );
+});
+
+test('AC3: protocol keeps specification, branch, registry, and git history read-only', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  const readOnlyCue = /read[- ]?only|without modifying|must not modify|do not modify|never modify|not modify|unchanged|untouched|never change/i;
+  assert.match(protocol, readOnlyCue, 'protocol must state the read-only constraint');
+
+  const readOnlyText = protocol
+    .split(/\r?\n/)
+    .filter((line) => readOnlyCue.test(line))
+    .join('\n');
+
+  for (const surface of ['specification', 'branch', 'registry', 'git history']) {
+    assert.match(
+      readOnlyText,
+      new RegExp(surface.replace(' ', '\\s+'), 'i'),
+      `read-only constraint must cover ${surface}`
+    );
+  }
+});
+
+test('AC4: protocol generates a fresh adversarial plan per run naming hypotheses, probe areas, checks/experiments, and expected failure signals', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+
+  assert.match(protocol, /fresh/i, 'plan must be fresh for each run');
+  assert.match(protocol, /(?:each|every|per)\s+(?:run|invocation)/i, 'plan regenerates for each run');
+  assert.match(protocol, /dynamic/i, 'plan must be dynamic');
+  assert.match(protocol, /adversarial/i, 'plan must be adversarial');
+  assert.match(
+    protocol,
+    /specification[^.\n]*observed implementation|observed implementation[^.\n]*specification|specification and (?:the )?implementation/i,
+    'plan must derive from the specification and observed implementation'
+  );
+  assert.match(protocol, /hypothes[ei]s/i, 'plan must name hypotheses');
+  assert.match(protocol, /probe areas?/i, 'plan must name probe areas');
+  assert.match(protocol, /experiments?/i, 'plan must name proposed checks or experiments');
+  assert.match(protocol, /expected failure signals?/i, 'plan must name expected failure signals');
+});
+
+test('AC5: protocol presents the plan and waits for explicit approval with approve, adjust, trim, or decline choices', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+
+  assert.match(protocol, /present[^.\n]*plan|show[^.\n]*plan/i, 'must present the generated plan to the user');
+  assert.match(protocol, /explicit[^.\n]*approv/i, 'must require explicit approval');
+  assert.match(protocol, /wait[^.\n]*approv|approv[^.\n]*before/i, 'must wait for approval before probing');
+  assert.match(protocol, /before[^.\n]*probe/i, 'must gate probes behind approval');
+
+  for (const [action, pattern] of [
+    ['approve', /\bapprove(?:d|s)?\b|\bapproval\b/i],
+    ['adjust', /\badjust(?:ment|ed|s)?\b/i],
+    ['trim', /\btrim(?:ming|med|s)?\b/i],
+    ['decline', /\bdeclin(?:e|ed|es|ing)\b/i]
+  ]) {
+    assert.match(protocol, pattern, `must allow the user to ${action} the plan`);
+  }
+});
+
+test('AC6: declining or not explicitly approving the plan executes no probes and reports verification did not run', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  const declineOrNotApproved = /declin\w*|(?:does|do|did)\s+not\s+(?:explicitly\s+)?approv\w*|not\s+explicitly\s+approv\w*|without\s+(?:explicit\s+)?(?:plan\s+)?approv\w*|no\s+(?:explicit\s+)?(?:plan\s+)?approval|(?:ignor\w*|ambigu\w*)[^\n]*approv\w*/i;
+  const noProbes = /(?:execute|run|perform)s?\s+no\s+probes?|(?:no|zero)\s+probes?(?:\s+(?:are|will\s+be|shall\s+be|must\s+be))?\s*(?:run|executed|performed)|probes?[^\n]*(?:must\s+not|never|are\s+not|not)[^\n]*(?:run|executed|performed)|(?:never|do\s+not|does\s+not|did\s+not|must\s+not|will\s+not|shall\s+not)\s+(?:execute|run|perform)[^\n]*probes?/i;
+  const didNotRun = /verification\s+did\s+not\s+run/i;
+
+  assert.match(protocol, declineOrNotApproved, 'protocol must cover a declined plan or a non-approval reply');
+  assert.match(protocol, noProbes, 'declining or not approving the plan must execute no probes');
+  assert.match(protocol, didNotRun, 'declining or not approving the plan must report "verification did not run"');
+  assert.ok(
+    cuesNear(protocol, declineOrNotApproved, noProbes, 500),
+    'the declined / non-approved path must be linked to executing no probes'
+  );
+  assert.ok(
+    cuesNear(protocol, declineOrNotApproved, didNotRun, 500),
+    'the declined / non-approved path must be linked to reporting "verification did not run"'
+  );
+});
+
+test('AC7: approved probes keep the inspected branch, specification, registry, and git history unchanged and isolate mutating probes in a temporary copy or worktree', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  const approvedProbes = /approv\w*[^\n]{0,80}probes?|probes?[^\n]{0,80}approv\w*/i;
+  const mutatingProbe = /mutating\s+probes?|probes?[^\n]{0,80}mutat\w*/i;
+  const isolation = /isolat\w*[^\n]{0,80}(?:temp(?:orary)?\s+copy|worktree)|(?:temp(?:orary)?\s+copy|worktree)[^\n]{0,80}isolat\w*/i;
+  const readOnlyCue = /unchanged|untouched|must not modify|never modify|do not modify|without modifying|read[- ]?only|never change|not change|byte-identical/i;
+
+  assert.match(protocol, approvedProbes, 'probe execution must be scoped to approved probes');
+  assert.match(protocol, mutatingProbe, 'protocol must address mutating probes');
+  assert.match(protocol, isolation, 'mutating probes must run only in an isolated temporary copy or worktree');
+  assert.ok(
+    cuesNear(protocol, mutatingProbe, isolation, 400),
+    'the isolation rule must be tied to mutating probes'
+  );
+
+  for (const surface of ['branch', 'specification', 'registry', 'git history']) {
+    const surfacePattern = new RegExp(surface.replace(' ', '\\s+'), 'i');
+    assert.ok(
+      cuesNear(protocol, surfacePattern, readOnlyCue, 300),
+      `approved probes must keep the inspected ${surface} unchanged`
+    );
+  }
+});
+
+test('Negative AC7: a mutating probe without an isolated temporary copy or worktree is refused or isolated before execution and never mutates the inspected branch', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  const missingIsolation = /(?:without|no|missing|unavailable|lacks?|cannot|unless|if\s+not|not\s+inside)[^\n]{0,160}(?:isolat\w*|temp(?:orary)?\s+copy|worktree)/i;
+  const refusedOrPreIsolated = /(?:refus\w*|reject\w*|block\w*|deny\w*|declin\w*|forbid\w*|(?:must\s+not|never|do\s+not|will\s+not)[^\n]{0,80}(?:run|execute|perform|proceed|start)\s+(?:the\s+)?(?:mutating\s+)?probes?)|isolat\w*[^\n]{0,80}before\s+(?:execution|running)|before\s+execution/i;
+  const branchNeverMutated = /(?:inspected\s+)?branch[^\n]{0,200}(?:unchanged|untouched|byte-identical|never\s+(?:be\s+)?mutat\w*|not\s+(?:be\s+)?mutat\w*|(?:must\s+not|never|do\s+not)[^\n]{0,80}(?:mutat\w*|modif\w*|chang\w*))|(?:never|must\s+not|do\s+not)[^\n]{0,80}(?:mutat\w*|modif\w*|chang\w*)[^\n]{0,80}(?:inspected\s+)?branch/i;
+
+  assert.ok(
+    cuesNear(protocol, /mutating\s+probes?/i, missingIsolation, 600),
+    'protocol must cover a mutating probe requested without an isolated temporary copy or worktree'
+  );
+  assert.ok(
+    cuesNear(protocol, /mutating\s+probes?/i, refusedOrPreIsolated, 600) ||
+      cuesNear(protocol, missingIsolation, refusedOrPreIsolated, 400),
+    'a mutating probe without isolation must be refused or isolated before execution'
+  );
+  assert.match(protocol, branchNeverMutated, 'the inspected branch must never be mutated by probes');
+});
+
+test('AC8: report includes confirmed findings, unverified items, quality or adversarial observations, and suggested follow-up fixes or specifications while separating evidence from uncertainty', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+
+  assert.match(protocol, /report(?:ing)?/i, 'protocol must produce a report');
+  assert.match(protocol, /confirmed\s+findings?/i, 'report must include confirmed findings');
+  assert.match(
+    protocol,
+    /unverified[^\n]{0,60}(?:items?|findings?|observations?)|(?:items?|findings?|observations?)[^\n]{0,60}unverified/i,
+    'report must include unverified items'
+  );
+  assert.match(
+    protocol,
+    /(?:quality|adversarial)[^\n]{0,80}observations?|observations?[^\n]{0,80}(?:quality|adversarial)/i,
+    'report must include quality or adversarial observations'
+  );
+  assert.match(
+    protocol,
+    /(?:suggest\w*|propos\w*)[^\n]{0,100}follow[- ]?up[^\n]{0,100}(?:fix(?:es)?|specifications?)|follow[- ]?up[^\n]{0,100}(?:fix(?:es)?|specifications?)[^\n]{0,100}(?:suggest\w*|propos\w*)/i,
+    'report must include suggested follow-up fixes or specifications'
+  );
+  assert.match(protocol, /evidence[- ]backed|backed\s+by\s+evidence|grounded\s+in\s+(?:concrete\s+)?evidence/i, 'report must tie confirmed findings to evidence');
+  assert.match(protocol, /uncertain(?:ty)?/i, 'report must identify uncertainty');
+
+  const separatesEvidenceFromUncertainty = [
+    /(?:confirmed\s+findings?|evidence[- ]backed)[^\n]{0,160}(?:\bfrom\b|\bvs\.?\b|\bversus\b|\bseparat\w*|\bdistinguish\w*|\bunlike\b|\bnot\b)[^\n]{0,160}(?:unverified|uncertain)/i,
+    /(?:unverified|uncertain(?:ty)?)[^\n]{0,160}(?:\bfrom\b|\bvs\.?\b|\bversus\b|\bseparat\w*|\bdistinguish\w*|\bunlike\b|\bnot\b)[^\n]{0,160}(?:confirmed\s+findings?|evidence[- ]backed)/i,
+    /(?:unverified|uncertain(?:ty)?)[^\n]{0,160}(?:never|must\s+not|not)[^\n]{0,160}(?:silently\s+)?(?:convert\w*|treat\w*|report\w*|present\w*)[^\n]{0,160}(?:confirmed|evidence[- ]backed|a\s+pass|pass)/i,
+    /unverified[^\n]{0,160}(?:not\s+evidence|not\s+confirmed|no\s+evidence|uncertain)/i,
+    /evidence[- ]backed[^\n]{0,80}only/i
+  ];
+  assert.ok(
+    separatesEvidenceFromUncertainty.some((pattern) => pattern.test(protocol)),
+    'report must clearly separate evidence-backed confirmed findings from uncertainty / unverified items'
+  );
+});
+
+test('Negative AC8: errored, timed-out, or inconclusive probes are reported as unverified or evidence-backed findings, never silently converted into a pass', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  const probeFailure = /(?:probes?|checks?|experiments?)[^\n]{0,160}(?:error\w*|fail\w*|time[sd]?\s*out|timeout|inconclusive|indeterminate)|(?:error\w*|fail\w*|time[sd]?\s*out|timeout|inconclusive|indeterminate)[^\n]{0,160}(?:probes?|checks?|experiments?)/i;
+  const unverifiedOrFinding = /unverified[^\n]{0,100}(?:items?|findings?|observations?)|confirmed\s+findings?|evidence[- ]backed/i;
+
+  assert.match(protocol, probeFailure, 'protocol must address probes that error, time out, or yield inconclusive output');
+  assert.ok(
+    cuesNear(protocol, probeFailure, unverifiedOrFinding, 500),
+    'failed or inconclusive probes must be reported as unverified items or evidence-backed findings'
+  );
+  assert.match(
+    protocol,
+    /(?:never|must\s+not|do\s+not|not)[^\n]{0,120}(?:silently\s+)?(?:convert\w*|treat\w*|report\w*|present\w*)[^\n]{0,120}(?:a\s+)?pass|(?:never|must\s+not|do\s+not|not)[^\n]{0,120}(?:a\s+)?pass[^\n]{0,120}(?:convert|treat|report|present)/i,
+    'failed or inconclusive probes must never be silently converted into a pass'
+  );
+});
+
+test('AC9: when reporting completes, the skill interactively asks which findings to convert and requires an explicit per-finding choice between an SCM issue and a local specification through sdw-spec', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  const reportComplete = /(?:after|once|when)\s+(?:the\s+)?report(?:ing)?\s+(?:completes?|is\s+complete|finishes?|ends?)|after\s+(?:the\s+)?report(?:ing)?\b/i;
+  const interactive = /interactiv\w*/i;
+  const asksWhichFindings = /(?:ask\w*|prompt\w*|question\w*)[^\n]{0,120}which\s+findings?|which\s+findings?[^\n]{0,120}(?:convert|route|turn\s+into|create)/i;
+  const perFinding = /per[- ]finding|(?:each|every)\s+finding[^\n]{0,80}(?:choice|choose|chooses|choosing|chosen|select\w*|pick)|(?:for|on)\s+each\s+finding/i;
+  const scmIssue = /\bSCM\s+issue\b/i;
+  const localSpec = /local\s+specification/i;
+  const sdwSpec = /\bsdw-spec\b/i;
+
+  assert.match(protocol, reportComplete, 'follow-up triage must start after reporting completes');
+  assert.match(protocol, interactive, 'follow-up triage must be interactive');
+  assert.match(protocol, asksWhichFindings, 'must ask the user which findings to convert');
+  assert.match(protocol, perFinding, 'must require a per-finding choice');
+  assert.match(protocol, scmIssue, 'must offer an SCM issue');
+  assert.match(protocol, localSpec, 'must offer a local specification');
+  assert.match(protocol, sdwSpec, 'local specifications must be authored through sdw-spec');
+  assert.ok(
+    cuesNear(protocol, /per[- ]finding|(?:each|every)\s+finding/i, /\bexplicit\w*/i, 300),
+    'the per-finding choice must be explicit'
+  );
+  assert.ok(
+    cuesNear(protocol, scmIssue, localSpec, 400) || cuesNear(protocol, localSpec, scmIssue, 400),
+    'SCM issue and local specification must be offered as alternatives'
+  );
+  assert.ok(
+    cuesNear(protocol, localSpec, sdwSpec, 400),
+    'local specification creation must reference sdw-spec'
+  );
+  assert.ok(
+    cuesNear(protocol, interactive, /which\s+findings?|per[- ]finding/i, 400),
+    'the interactive prompt must ask which findings to convert'
+  );
+});
+
+test('Negative AC9: without an explicit per-finding choice no finding is converted or routed automatically', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  assert.match(
+    protocol,
+    /only\s+after\s+(?:the\s+)?user\s+(?:chooses?|selects?|approves?|confirms?)|(?:creates?|produces?|authors?)\s+(?:nothing|no)\b[^\n]{0,80}automatic|nothing\s+(?:is\s+)?(?:created|converted|authored|filed)\s+automatically|never\s+(?:creates?|converts?|files?|authors?|routes?)[^\n]{0,80}automatic|no\s+(?:finding|item|conversion)[^\n]{0,120}(?:without|until)[^\n]{0,120}(?:explicit|choice|choose|selected)/i,
+    'follow-up conversion must wait for the user choice and never happen automatically'
+  );
+});
+
+test('AC10: selecting no findings or choosing to create nothing creates no SCM issue, local specification, commit, push, or pull request', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  const noSelection = /selects?\s+no\s+findings?|chooses?\s+to\s+create\s+nothing|selects?\s+none|chooses?\s+none/i;
+
+  assert.match(protocol, noSelection, 'protocol must cover selecting no findings or choosing to create nothing');
+  for (const [label, pattern] of [
+    ['an SCM issue', /\bno\s+SCM\s+issue\b/i],
+    ['a local specification', /\bno\s+local\s+specification\b/i],
+    ['a commit', /\bno\s+commit\b/i],
+    ['a push', /\bno\s+push\b/i],
+    ['a pull request', /\bno\s+pull\s+request\b/i]
+  ]) {
+    assert.ok(
+      cuesNear(protocol, noSelection, pattern, 600),
+      `selecting no findings or choosing to create nothing must create ${label}`
+    );
+  }
+  assert.match(
+    protocol,
+    /never\s+create[\s\S]{0,160}automatically/i,
+    'protocol must never create SCM issues, specifications, commits, pushes, or pull requests automatically'
+  );
+});
+
+test('AC11: sdw-verify relies on LLM reasoning and context management with no deterministic probe scripts, rigid report schema, CLI exit-code contract, or network credential dependency', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  const skill = readRequired(SKILL_MD, 'sdw-verify Tier 1 entrypoint');
+
+  const contractParagraph = protocol
+    .split(/\r?\n\r?\n/)
+    .find((paragraph) => /deterministic\s+probe\s+scripts?/i.test(paragraph));
+  assert.ok(contractParagraph, 'protocol must explicitly disclaim mandatory deterministic probe scripts');
+  assert.match(contractParagraph, /\b(?:no|without|never|not)\b/i, 'the deterministic probe script disclaimer must carry a negation');
+  for (const [label, pattern] of [
+    ['rigid report schema', /rigid\s+(?:JSON\s+)?report\s+schema/i],
+    ['CLI exit-code contract', /CLI\s+exit[- ]code\s+contract/i],
+    ['network credential dependency', /network\s+credential\s+dependency/i]
+  ]) {
+    assert.match(contractParagraph, pattern, `protocol must disclaim a ${label}`);
+  }
+  assert.match(protocol, /LLM[- ]driven|LLM\s+reasoning/i, 'skill must rely on LLM reasoning in a normal agent session');
+  assert.match(protocol, /context[- ]heavy|context[- ]management|context\s+management/i, 'skill must rely on context management');
+
+  const scriptsDir = path.join(SKILL_DIR, 'scripts');
+  assert.ok(
+    fs.existsSync(scriptsDir) && fs.statSync(scriptsDir).isDirectory(),
+    'sdw-verify must ship a Tier 3 scripts/ directory placeholder'
+  );
+  const executableScripts = walkFiles(scriptsDir).filter((file) =>
+    /\.(?:c?js|mjs|sh|ps1|py)$/i.test(file) || (fs.statSync(file).mode & 0o111) !== 0
+  );
+  assert.deepEqual(
+    executableScripts.map((file) => path.relative(REPO_ROOT, file).split(path.sep).join('/')),
+    [],
+    'sdw-verify must ship no mandatory deterministic probe script under scripts/'
+  );
+  assert.doesNotMatch(
+    `${skill}\n${protocol}`,
+    /\bscripts\/[A-Za-z0-9_.-]+\.(?:cjs|js|mjs|sh)\b/i,
+    'sdw-verify must not document a CLI script contract under scripts/'
+  );
+});
+
+test('AC12: sdw-verify follows the three-tier standard with a <=120-line SKILL.md that announces load, reads version from package.json, references sdw-rules, and links the protocol', () => {
+  const skill = readRequired(SKILL_MD, 'sdw-verify Tier 1 entrypoint');
+  const block = parseFrontmatter(skill);
+
+  assert.equal(frontmatterValue(block, 'name'), 'sdw-verify', 'SKILL.md frontmatter name must be sdw-verify');
+  assert.ok(frontmatterValue(block, 'description'), 'SKILL.md frontmatter description is required');
+  assert.ok(
+    frontmatterList(block, 'invocation_names').includes('sdw-verify'),
+    'SKILL.md invocation_names must include sdw-verify'
+  );
+  assert.match(skill, /^#\s+sdw-verify\s*$/m, 'SKILL.md must have the sdw-verify title');
+  assert.ok(
+    skill.includes('> When this skill is loaded, output "sdw-verify loaded."'),
+    'SKILL.md must include the sdw-verify load announcement'
+  );
+  assert.match(skill, /read\s+`version`\s+from\s+`package\.json`/i, 'SKILL.md must read its version from package.json');
+  assert.match(skill, /v<version>/, 'SKILL.md must render the version directive as v<version>');
+  assert.doesNotMatch(skill, /\bv\d+\.\d+\.\d+\b/i, 'SKILL.md must not hardcode a version');
+  assert.match(skill, /sdw-rules\/SKILL\.md/, 'SKILL.md must reference sdw-rules');
+  assert.match(skill, /references\/verify_protocol\.md/, 'SKILL.md must link references/verify_protocol.md');
+
+  const lineCount = skill.split(/\r?\n/).length;
+  assert.ok(lineCount <= 120, `Tier 1 SKILL.md must be at most 120 lines, got ${lineCount}`);
+  for (const forbidden of ['AGENTS.md', 'README.md', 'GLOSSARY.md', 'FEATURES.md']) {
+    assert.ok(!skill.includes(forbidden), `SKILL.md must not reference repository-root harness document ${forbidden}`);
+  }
+  assert.ok(fs.existsSync(PROTOCOL_MD), 'Tier 2 references/verify_protocol.md must exist');
+});
+
+test('AC12: sdw-verify ships valid evals/evals.json and Tier 3 scripts placeholder accepted by repository validators', () => {
+  const evalsFile = path.join(SKILL_DIR, 'evals', 'evals.json');
+  const evals = JSON.parse(readRequired(evalsFile, 'sdw-verify eval metadata'));
+
+  assert.equal(evals.skill_name, 'sdw-verify', 'evals.json skill_name must be sdw-verify');
+  assert.ok(Array.isArray(evals.evals) && evals.evals.length >= 2, 'evals.json must declare at least two cases');
+  assert.deepEqual(
+    evals.evals.map((entry) => entry.id),
+    Array.from({ length: evals.evals.length }, (_, index) => index + 1),
+    'eval ids must run consecutively from 1'
+  );
+  for (const entry of evals.evals) {
+    assert.ok(typeof entry.prompt === 'string' && entry.prompt.includes('sdw-verify'), `eval ${entry.id} prompt must include the sdw-verify invocation`);
+    assert.ok(typeof entry.expected_output === 'string' && entry.expected_output.trim().length > 0, `eval ${entry.id} must declare expected_output`);
+    assert.ok(Array.isArray(entry.assertions) && entry.assertions.length >= 3, `eval ${entry.id} must declare at least three assertions`);
+    for (const assertion of entry.assertions) {
+      assert.ok(typeof assertion === 'string' && assertion.trim().length > 0, `eval ${entry.id} assertions must be non-empty strings`);
+    }
+  }
+  const allEvalText = JSON.stringify(evals);
+  assert.match(allEvalText, /approv/i, 'evals must cover the plan approval gate');
+  assert.match(allEvalText, /evidence/i, 'evals must cover evidence-backed reporting');
+  assert.match(allEvalText, /report/i, 'evals must cover reporting');
+  assert.match(allEvalText, /sdw-spec/i, 'evals must cover follow-up routing through sdw-spec');
+  assert.match(
+    allEvalText,
+    /(?:none|no\s+findings?|create\s+nothing|no\s+follow[- ]?ups?|nothing\s+(?:is\s+)?created)/i,
+    'evals must cover choosing no follow-up work'
+  );
+  assert.match(
+    allEvalText,
+    /(?:read[- ]?only|unchanged|without\s+(?:modifying|mutating)|no\s+(?:branch\s+)?(?:mutation|changes|edits)|not\s+mutat)/i,
+    'evals must cover keeping the inspected branch unchanged'
+  );
+
+  const scriptsDir = path.join(SKILL_DIR, 'scripts');
+  assert.ok(fs.existsSync(scriptsDir) && fs.statSync(scriptsDir).isDirectory(), 'Tier 3 scripts/ directory must exist');
+  assert.ok(fs.existsSync(path.join(scriptsDir, '.gitkeep')), 'Tier 3 directory must contain only scripts/.gitkeep');
+
+  const validateRes = runNodeScript(path.join(REPO_ROOT, 'scripts', 'validate_evals.cjs'));
+  assert.equal(
+    validateRes.status,
+    0,
+    `validate_evals.cjs must accept sdw-verify evals (exit ${validateRes.status}): ${validateRes.stdout}${validateRes.stderr}`
+  );
+  assert.match(validateRes.stdout, /Validated 18 eval files across 18 skills/);
+
+  const verifyRes = runNodeScript(path.join(REPO_ROOT, 'scripts', 'verify_skills.cjs'), ['verify']);
+  assert.equal(
+    verifyRes.status,
+    0,
+    `verify_skills.cjs verify must pass for sdw-verify (exit ${verifyRes.status}): ${verifyRes.stdout}${verifyRes.stderr}`
+  );
+  assert.match(verifyRes.stdout, /Audited 18 skill\(s\) under skills\//);
+  assert.match(verifyRes.stdout, /\+ sdw-verify\b/);
+  assert.match(verifyRes.stdout, /18 eval files across 18 skills/);
+  assert.match(verifyRes.stdout, /PASS:/);
+});
+
+test('AC13: sdw-verify is registered in sdw-router and sdw-doctor', () => {
+  const routerScript = path.join(REPO_ROOT, 'skills', 'sdw-router', 'scripts', 'sdw_router.cjs');
+  const explicitRes = runNodeScript(routerScript, [
+    'route',
+    '/sdw-verify .sdw/specs/00378-us-378-feat-sdw-verify-ad-hoc-skill-to.md',
+    '--json'
+  ]);
+  assert.equal(
+    explicitRes.status,
+    0,
+    `sdw-router must route an explicit sdw-verify invocation to the readable skill (exit ${explicitRes.status}): ${explicitRes.stdout}${explicitRes.stderr}`
+  );
+  const explicitRoute = JSON.parse(explicitRes.stdout);
+  assert.equal(explicitRoute.matched, true, 'explicit sdw-verify invocation must match');
+  assert.equal(explicitRoute.targetSkill, 'sdw-verify', 'explicit sdw-verify invocation must route to sdw-verify');
+  assert.ok(!explicitRoute.hasError, `explicit sdw-verify route must not report an error: ${explicitRoute.error || ''}`);
+
+  const intentRes = runNodeScript(routerScript, ['route', 'adversarial verification', '--json']);
+  assert.equal(
+    intentRes.status,
+    0,
+    `sdw-router must route manual verification intent to the readable skill (exit ${intentRes.status}): ${intentRes.stdout}${intentRes.stderr}`
+  );
+  const intentRoute = JSON.parse(intentRes.stdout);
+  assert.equal(intentRoute.targetSkill, 'sdw-verify', 'manual verification intent must route to sdw-verify');
+  assert.ok(!intentRoute.hasError, `manual verification intent route must not report an error: ${intentRoute.error || ''}`);
+
+  const routerSkill = readRequired(path.join(REPO_ROOT, 'skills', 'sdw-router', 'SKILL.md'), 'sdw-router SKILL.md');
+  const routingTable = readRequired(
+    path.join(REPO_ROOT, 'skills', 'sdw-router', 'references', 'routing_table.md'),
+    'sdw-router routing table'
+  );
+  assert.match(routerSkill, /sdw-verify/, 'sdw-router SKILL.md must register sdw-verify');
+  assert.match(routingTable, /\/sdw-verify/, 'sdw-router routing table must name the explicit sdw-verify invocation');
+
+  const doctorScript = path.join(REPO_ROOT, 'skills', 'sdw-doctor', 'scripts', 'sdw_doctor.cjs');
+  const sdwDoctor = require(doctorScript);
+  assert.equal(sdwDoctor.EXPECTED_SKILLS.includes('sdw-verify'), true, 'sdw-doctor EXPECTED_SKILLS must include sdw-verify');
+  assert.equal(sdwDoctor.EXPECTED_SKILLS.length, 18, `sdw-doctor must expect 18 skills, found ${sdwDoctor.EXPECTED_SKILLS.length}`);
+
+  const report = sdwDoctor.runDoctor({ root: REPO_ROOT, homeDir: null });
+  assert.equal(report.presentSkills.includes('sdw-verify'), true, 'sdw-doctor must detect the installed sdw-verify skill');
+  assert.equal(report.presentSkills.length, 18, `sdw-doctor must detect 18 present skills, found ${report.presentSkills.length}`);
+  const skillErrors = report.findings.filter(
+    (entry) => entry.level === 'error' && String(entry.code || '').startsWith('skill-')
+  );
+  assert.deepEqual(
+    skillErrors,
+    [],
+    `sdw-doctor must report zero skill-* errors, got: ${JSON.stringify(skillErrors)}`
+  );
+  const checksDoc = readRequired(path.join(REPO_ROOT, 'skills', 'sdw-doctor', 'references', 'checks.md'), 'sdw-doctor checks.md');
+  assert.match(checksDoc, /sdw-verify/, 'sdw-doctor checks reference must document sdw-verify');
+
+  const doctorRes = runNodeScript(doctorScript, ['check']);
+  assert.equal(
+    doctorRes.status,
+    0,
+    `sdw-doctor check must pass with sdw-verify installed (exit ${doctorRes.status}): ${doctorRes.stdout}${doctorRes.stderr}`
+  );
+  assert.match(doctorRes.stdout, /Skills:\s+18\/18 present/);
+});
+
+test('AC13: sdw-verify is documented in README, FEATURES, GLOSSARY, AGENTS, docs/llms.txt, and docs/index.html with regenerated site data', () => {
+  const manualVerify = /(?:ad[- ]?hoc|manual)[^\n]{0,120}verif|verif[^\n]{0,120}(?:ad[- ]?hoc|manual)/i;
+
+  const readme = readRequired(path.join(REPO_ROOT, 'README.md'), 'README.md');
+  assert.match(readme, /sdw-verify/, 'README.md must document sdw-verify');
+  assert.ok(cuesNear(readme, /sdw-verify/, manualVerify, 600), 'README.md must document manual/ad-hoc verification for sdw-verify');
+  assert.match(readme, /\b18\b[^\n]{0,30}sdw-\*/i, 'README.md must state 18 sdw-* skills');
+  assert.match(readme, /\b19\b[^\n]{0,40}discoverable/i, 'README.md must state 19 discoverable skills');
+  assert.doesNotMatch(readme, /\b17\s+(?:`?sdw-\*`?\s+)?skills\b/i, 'README.md must not keep stale 17-skill counts');
+  assert.match(readme, /--skill sdw-verify\b/, 'README.md install commands must include sdw-verify');
+  assert.match(readme, /\|\s*`sdw-verify`\s*\|/, 'README.md skill table must include an sdw-verify row');
+  assert.match(readme, /(?:├──|└──)\s*sdw-verify\//, 'README.md directory tree must list sdw-verify');
+
+  const features = readRequired(path.join(REPO_ROOT, 'FEATURES.md'), 'FEATURES.md');
+  assert.match(features, /sdw-verify/, 'FEATURES.md must document sdw-verify');
+  assert.ok(cuesNear(features, /sdw-verify/, manualVerify, 800), 'FEATURES.md must document manual/ad-hoc verification for sdw-verify');
+
+  const glossary = readRequired(path.join(REPO_ROOT, 'GLOSSARY.md'), 'GLOSSARY.md');
+  assert.match(glossary, /sdw-verify/, 'GLOSSARY.md must define sdw-verify vocabulary');
+  assert.ok(cuesNear(glossary, /sdw-verify/, manualVerify, 600), 'GLOSSARY.md must define manual/ad-hoc verification for sdw-verify');
+
+  const agents = readRequired(path.join(REPO_ROOT, 'AGENTS.md'), 'AGENTS.md');
+  assert.match(agents, /sdw-verify/, 'AGENTS.md must document the sdw-verify manual route');
+  assert.ok(cuesNear(agents, /sdw-verify/, manualVerify, 600), 'AGENTS.md must document manual/ad-hoc verification routing to sdw-verify');
+
+  const llms = readRequired(path.join(REPO_ROOT, 'docs', 'llms.txt'), 'docs/llms.txt');
+  assert.match(llms, /\b18\b[^\n]{0,30}sdw-\*/i, 'docs/llms.txt must state 18 sdw-* skills');
+  assert.match(llms, /\b19\b[^\n]{0,40}discoverable/i, 'docs/llms.txt must state 19 discoverable skills');
+  assert.match(llms, /\/sdw-verify\b/, 'docs/llms.txt must document the /sdw-verify invocation');
+
+  const index = readRequired(path.join(REPO_ROOT, 'docs', 'index.html'), 'docs/index.html');
+  assert.match(index, /\b18\s+skills/i, 'docs/index.html must show 18 skills');
+  assert.match(index, /\b19\s+discoverable\s+skills/i, 'docs/index.html must show 19 discoverable skills');
+  assert.doesNotMatch(
+    index,
+    /\b17\s+(?:<code>sdw-\*<\/code>\s+|`?sdw-\*`?\s+)?skills\b/i,
+    'docs/index.html must not keep stale 17-skill counts'
+  );
+  assert.match(index, /data-name="sdw-verify"\s+data-group="Quality"/, 'docs/index.html must render the sdw-verify catalog card under Quality');
+  assert.ok(cuesNear(index, /sdw-verify/, manualVerify, 600), 'docs/index.html must describe manual/ad-hoc verification for sdw-verify');
+
+  const islandMatch = index.match(/<script[^>]*type=["']application\/json["'][^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i)
+    || index.match(/<script[^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i);
+  assert.ok(islandMatch, 'docs/index.html must contain the skills-data island');
+  const island = JSON.parse(islandMatch[1]);
+  assert.equal(Object.keys(island).length, 18, `skills-data island must embed 18 skills, found ${Object.keys(island).length}`);
+  const skill = readRequired(SKILL_MD, 'sdw-verify Tier 1 entrypoint');
+  assert.equal(island['sdw-verify'], skill, 'skills-data island must embed skills/sdw-verify/SKILL.md verbatim');
+
+  const buildSite = readRequired(path.join(REPO_ROOT, 'scripts', 'build-site.cjs'), 'scripts/build-site.cjs');
+  assert.match(
+    buildSite,
+    /\['Quality',\s*\[[^\]]*'sdw-verify'[^\]]*\]\]/,
+    'scripts/build-site.cjs must place sdw-verify under Quality'
+  );
+});

```

## Qualitative evaluation instructions (sdw-rules harness)
Load and apply the `sdw-rules` skill (located at `skills/sdw-rules/SKILL.md` or `.agents/skills/sdw-rules/SKILL.md`) and its anti-patterns reference (`skills/sdw-rules/references/anti_patterns.md`).
Conduct an in-depth qualitative evaluation across the following dimensions:
1. Strict Acceptance Criteria verification against actual diff and touched files (verify each criterion independently with concrete file and diff citations).
2. Code quality, correctness, and implementation soundness.
3. Best practices, idioms, and design consistency.
4. Performance efficiency and unnecessary computational overhead.
5. Redundancy, duplicated logic, and repeated function calls.
6. Simplicity and anti-overengineering (enforce YAGNI; flag excessive abstractions or single-use patterns per sdw-rules).
7. File organization and modular structure.
Assess these dimensions for this subset only.

## Output contract
Reply with JSON only, no prose around it, written to the subset verdict file:
```json
{
  "score": 0,
  "verdicts": [
    { "id": "AC1", "verdict": "verified", "evidence": "path/to/file:line" }
  ],
  "qualitativeFindings": {
    "quality": "assessment of code quality and correctness",
    "simplicity": "YAGNI compliance assessment",
    "performance": "efficiency assessment"
  },
  "notes": "split-judge subset primary: ..."
}
```

## Rules
- `score` is an integer from 0 to 10 and must equal round(verified criteria in this subset / 12 supplied criteria * 10); the host derives the merged score from the merged verdicts.
- One entry per supplied criterion: every supplied criterion above appears exactly once in `verdicts`, with `verdict` set to `verified` or `failed`; judge no criterion outside this subset.
- `evidence` is a non-empty string citing a file path visible in the subset diff; when failing, state the missing behaviour instead.
- `qualitativeFindings` is required: an object of dimension assessments for this subset.
- `notes` must state that this is a split-judge subset (primary) and judge each criterion supplied exactly once from the diff supplied.
- Never assume work that is not visible in the subset diff, and never verify a criterion from hunks outside the subset diff supplied to you.
- This subset diff was carved from the uncapped full diff, never from the capped `step-5-judge.diff.txt`; if a criterion's behaviour is not visible in it, mark that criterion `failed` instead of verifying it.
- Do not merge subset verdicts yourself: merging is host work, not judge work.
- No criterion may be host-judged: do not defer any supplied criterion to the host.
