# Anti-Patterns Catalog: Common LLM Overengineering Traps

This catalog details recurring pitfalls observed in LLM agent code and specifies concrete avoidance criteria.

---

## 1. Speculative Configurability
- **Symptom:** Adding 5 new options to `config.json` that were neither requested nor needed for the immediate acceptance criteria.
- **Why it hurts:** Inflates documentation, demands extra validation logic, increases testing matrix.
- **Directive:** Only add configuration properties explicitly requested in specifications. Default behaviors should be convention-based.

## 2. Inventing Unasked Subcommands / CLI Machinery
- **Symptom:** When asked to write a script that does X, creating an entire interactive CLI framework with 8 subcommands, colors, and spinners.
- **Why it hurts:** Unnecessary lines of code to maintain; breaks agnosticism.
- **Directive:** Implement only the subcommands defined in the specification. Use standard stdout/stderr and exit codes.

## 3. Class Hierarchies for Single-Use Logic
- **Symptom:** Creating `AbstractBaseHandler`, `DefaultHandlerFactory`, `HandlerRegistry` when only a single function is called.
- **Why it hurts:** Obscures data flow, burns tokens during context ingestion, complicates debugging.
- **Directive:** Prefer plain functions and standard CommonJS modules. Introduce abstractions only upon the third distinct concrete use case (Rule of Three).
- **Example:** a prefix transform implemented as a registry, an abstract base class, and one concrete transformer takes ~50 lines; the actual requirement is `function addPrefix(input, prefix = 'v1') { return \`${prefix}:${input}\`; }`. Write the two-line function.

## 4. Adjacent Code "Refactoring" / Formatting Drift
- **Symptom:** Modifying whitespace, sorting imports, or "modernizing" syntax in unrelated functions in the same file.
- **Why it hurts:** Pollutes `git diff`, makes code review painful, risks regressions in unrelated areas.
- **Directive:** Surgical diffs only. Touch strictly lines relevant to the current task.

## 5. Composite / Vague Acceptance Criteria
- **Symptom:** Authoring acceptance criteria like `The system shall do X, Y, and Z while handling errors gracefully.`
- **Why it hurts:** Hard to score deterministically (0–10); hides failure states.
- **Directive:** Atomic EARS criteria. One condition, one response, one verification method.

## 6. Acting Without Explicit Instruction
- **Symptom:** Treating a topic statement, observation, or design musing (e.g. "I am changing the way X handles Y") as authorization to implement, edit files, or commit, without the user ever issuing a command or approving a plan.
- **Why it hurts:** Produces unrequested work and irreversible side effects (commits, pushes, mutations); forces the user to review or revert actions they never asked for; erodes trust in agent autonomy boundaries.
- **Directive:** Act only on an explicit user command or an approved plan. When intent is ambiguous in any way, stop and ask for clarification first. Never infer authorization, and never decide on the user's behalf.

## 7. Tampering With Test Assertions
- **Symptom:** Modifying test files, weakening assertion values, or removing test cases when implementation fails.
- **Why it hurts:** Creates false green signals, introduces self-grading moral hazard, and violates the specification contract.
- **Directive:** Code implementers are strictly prohibited from modifying test assertions to force test passes. Satisfy tests exclusively through production code.

---

## Karpathy-gap entries

Adapted from Andrej Karpathy's coding guidelines (MIT, multica-ai/andrej-karpathy-skills).

## 8. Defensive Error Handling for Impossible Scenarios
- **Symptom:** Adding try/catch fallbacks, null guards, retries, or error branches for states the contract already excludes (an impossible-scenario), just in case they might occur.
- **Why it hurts:** Dead defensive branches hide real failures, inflate the diff, and force tests and reviewers to reason about paths that cannot happen.
- **Directive:** No error handling for contract-excluded impossible scenarios. Reserve validation for genuine boundary cases: values at the edge of what the contract admits (empty/oversized input, invalid enum, out-of-range index) where the caller can actually supply them. If a scenario cannot occur by contract, assert the invariant or leave it unhandled; see Directive 4.

## 9. Fixing a Bug Without Reproducing It First
- **Symptom:** Editing production code on a guessed cause, then declaring the bug fixed because the suite happens to pass.
- **Why it hurts:** Without a reproduction, there is no proof the fix addresses the defect, and the same bug can regress silently.
- **Directive:** Reproduce first. When `enableTestingFeatures: true`, add a new failing reproduction test that names the defect and watch it fail before fixing; new failing reproduction tests are allowed, while existing assertions stay immutable per Directive 8. When testing features are disabled, reproduce and verify manually or via CLI commands instead of a test file. Confirm the reproduction passes after the fix (Directive 6).

## 10. Refactoring Without a Green Baseline
- **Symptom:** Restructuring code first and running tests only afterwards, so a failure cannot be attributed to the refactor or to a pre-existing defect.
- **Why it hurts:** A red-after result is ambiguous; the refactor may have broken behavior or merely exposed an existing failure.
- **Directive:** Verify a green baseline before a refactor and the same green result after it. Run the focused checks on the untouched code first, refactor, then re-run them; any new failure is the refactor's to fix (Directive 6).

## 11. Trading Caution for Speed (and Misjudging Trivial Tasks)
- **Symptom:** Rushing through ambiguous or destructive steps to finish quickly, or applying full ceremony (plans, reproduction tests, baselines) to a trivially safe one-line change.
- **Why it hurts:** Speed-first handling skips the checks that catch real defects; ceremony-first handling wastes effort on changes whose risk does not justify it.
- **Directive:** Prefer caution over speed: slow down, verify, and ask when intent, scope, or blast radius is unclear. Exercise trivial-task judgment in the other direction: a trivial, reversible, clearly scoped change needs only its focused check, not a full reproduction/baseline ritual.

## 12. Task Prompts Without Verifiable Steps
- **Symptom:** Handing an agent a goal ("fix the parser", "clean this up") with no per-step check, so completion is declared on confidence rather than evidence.
- **Why it hurts:** Unverifiable tasks cannot be scored deterministically and drift; missing checks hide regressions until review.
- **Directive:** Phrase each task as ordered `step -> verify: <check>` pairs, one check per action, and loop until every check passes. Templates:
  - `reproduce the bug -> verify: a new test (or manual/CLI reproduction) fails for the stated reason`
  - `apply the smallest fix -> verify: the reproduction now passes`
  - `refactor the module -> verify: the green baseline before and after is unchanged`
  - `touch only the scoped files -> verify: the diff lists no out-of-scope paths`
