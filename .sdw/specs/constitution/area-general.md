# Area — general
<!-- sdw-constitution:managed area:general -->
<!-- sdw-constitution:agent-state area:general -->
<!-- synthesized-through: 584 -->
## Current state

`general` collects cross-cutting execution controls that no single `sdw-*` skill owns: branching policy, specification metadata, test discipline, conformance evaluation, harness dispatch, model configuration, skill verification, and shared CI/site hygiene. Together, these contracts govern how specifications are authored, validated, executed across isolated workers, evaluated for quality, and shipped consistently across supported agent harnesses and repositories.

Across a delivery lifecycle, configuration defaults resolve deterministically from `.sdw/config.schema.json` while explicit repository settings stay untouched. Branching presets map trunk, Git Flow, and environment-lane workflows onto explicit work and integration lanes, with optional post-merge fast-forwarding and protected-branch cleanup. Specification metadata supports versioned `v-NN` revision files and validated `priority` ordering, while DAG planning refuses to invent nonexistent target files, enforces complexity-gated slicing, and optionally splits independent work into parallel waves.

Quality enforcement separates concerns across context-fenced roles: test authoring and implementation are segregated when testing features are enabled, workers run focused checks during iteration while gates run affected or full test suites as configured, and an opt-in fault-injection gate proves tests can fail for the right reason. Conformance scoring delegates to a fenced LLM judge (default `scoreMin: 9`), and code review runs in a fresh context with proactive same-class defect sweeps. Harness adapters and `llmConfig` keep dispatch agent-agnostic across OpenCode, Claude Code, Cursor, Antigravity, DeepSeek Harness (`dsh`), and generic terminal CLIs, including the `opencode-agy` multi-agent profile mixing OpenCode and Antigravity agents per role under `enableMultiAgent`. CI pull-request review runs through the reusable `jpolvora/agentic-code-reviewers/.github/workflows/review-remote.yml@release` workflow with a `review`-named merge-gate job keeping the required branch check context stable and engine-independent.

Surrounding ecosystem areas plug into these shared guarantees: `sdw-verify` locates merged pull request context through the configured SCM provider, reads threads and comments read-only, classifies findings (`still-open`, `resolved-in-pr`, `intentional-decision`, `duplicate`, `inconclusive`), and suppresses cited non-`still-open` findings from follow-up suggestions while preserving history compatibility. `sdw-watch-verify` ships as a read-only watcher skill for verification loops, and the static site renders a dedicated constitution page linked from the main page. PR CI unit tests run without `GITHUB_TOKEN`, paired with an auth-independent guard in `tests/sdw_config.test.cjs` that catches live-root `sdw_config.cjs check` invocations (including derived `__dirname`/`__filename` roots and simple alias chains), while constitution `synthesized-through` markers are asserted as monotonic lower bounds rather than exact equalities. `sdw-cleanup` resolves runner dispatch `evidenceFile` paths through symlinks and fails closed to `keep` when a segment is dangling, unreadable, or escapes `stateDir` or the project root; durable `ship-pr` log regression tests isolate missing-run-state cases (asserting `disposable` via the registry-completed fallback without a blocker, `warn` for pending/unknown, and `keep` when paused or batch-blocked).

## Architecture & stack

- Current stack choice: Node.js >=22.20.0 with CommonJS `.cjs` modules and standard-library APIs only (with `@opencode/cli` for local review/dispatch tooling); this stack is replaceable by an equivalent runtime and module format.
- Binding observable contracts: CLI surfaces, configuration schema defaults and validation rules, file-based state and artifact formats, dispatch envelope contracts, exit codes, and harness-agnostic adapter behavior must remain observable on any rebuild.
- Shared helper boundaries: `pinHarness` isolates marker-only test environments deterministically, `conformance_tests.cjs` enforces fail-closed symlink discovery, and a single adapter registry drives canonical harness IDs, aliases, detection precedence, dispatch formatting, and the `harness.adapter` schema enum.
- Single-source configuration defaults: runtime configuration defaults derive directly from `.sdw/config.schema.json` rather than a duplicated hardcoded table, and both schema copies stay byte-identical.

## Business rules

- Explicit configuration values always override schema defaults and presets; `sdw-config sync` adds absent defaulted properties without overwriting existing values.
- Work lanes supply feature branch start points and post-merge sync destinations, while integration lanes target pull requests and reviews. Protected branches (`develop`, `main`, `master`, `staging`, configured work/integration branches, the default branch, `release/*`, and `hotfix/*`) are never deleted during post-merge cleanup.
- Specification priority defaults to `mid` when frontmatter omits `priority`; priority ordering lists non-archived rows `urgent`, `high`, `mid`, `low` (breaking ties by ascending numeric prefix) ahead of archived rows, while explicit maintainer ordering overrides computed priority order.
- Test and implementation roles remain segregated with non-overlapping scope fences when `enableTestingFeatures` and `implementation.segregateTests` are both enabled; disabling `enableTestingFeatures` suppresses test authoring, segregation, test gates, and `verification.testCommand` requirements together.
- Conformance scoring fails closed at `0/10` when a specification has zero acceptance criteria, the judge is unavailable, or a verdict is malformed; `scoreMin` defaults to `9` while explicit configured thresholds remain honored verbatim.
- Checkpoint commits verify that the checked-out branch equals the run feature branch recorded in run state before committing, refusing mismatches and detached `HEAD` without dropping task dispatch state.
- DAG planning never invents a target path from the specification slug; missing fallback paths and specs with neither existing paths nor declared `New files` fail before dispatch.
- Turbo size guardrails default to 15 acceptance criteria and 6 target files, resolve through one shared path, and are snapshotted into batch manifests at creation so mid-batch edits never alter in-flight queues.
- Harness detection prefers explicit `harness.adapter` configuration over auto-detection, and running-session environment markers over persistent install markers.
- Constitution descriptive prose stands alone without copying specification passages or requiring original specification files for reconstruction; delivered code confirms declared concrete surfaces and never originates undocumented features.
- Risk traceability chains mapped `NS<n>`/`INV<n>` bullets through `riskEvidence` gates at task finish, per-risk judge verdicts, and verified `riskChecks` entries in passed review reports.
- `autoload-apply` refuses targets that contain semantic references without markers, absolute paths, paths escaping the project root, unknown flags, or unresolved skills roots, leaving files untouched.

## Features / behavior

- **Branching and post-merge cleanup:** `branching.strategy` supports `trunk`, `github`, `develop`, `gitflow`, and `gitlab` (default `trunk`), naming feature branches `{branching.featurePrefix}{specSlug}`. Optional `updateWorkBranch` fetches and fast-forwards before branching (warning and continuing when dirty trees block checkout or update). After an observed `MERGED` pull request, `syncWorkBranchAfterMerge` fast-forwards the work branch (pushing when `pushSyncedWorkBranch` is `true`, or recording `branchingSync.status` as `blocked` on conflicts/dirt without failing delivery), and `autoCleanUpFeatureBranchesAfterMergedPR` deletes only non-protected head branches once sync succeeds.
- **Specification versioning and priority:** Creating a revision writes `000NN-v01-slug.md` leaving the original untouched, while the registry points at the latest version. Validated `priority` frontmatter (`urgent`, `high`, `mid`, `low`) projects into a registry column for deterministic ordering.
- **Focused verification and affected-file selection:** Task and fixer prompts require focused checks for touched files during iteration, never full-suite obligations before reporting. When `verification.testScope` resolves to `affected` (announced default) with `runAllTests` enabled, during-run gates select affected tests and widen to the full suite on shared-infrastructure deltas, empty selections with production edits, overly broad selections, dynamic `require()`/`import()` specifiers in code (ignoring strings and comments), or selector errors. Step 8 still runs the full suite once under `runAllTests`. `--full-tests` forces the full suite at Step 4 and locks into run state.
- **Fault injection:** Standalone `fault_injection.cjs` applies cataloged faults inside an isolated copy of `--root`, verifies byte-identical restoration via SHA-256 hashes, exposes `node_modules` read-only via a symlink/junction unlinked before cleanup, and proves tests can fail for the right reason without mutating the working tree.
- **LLM judging and fresh-context review:** Step 5 supports `scoring.judgeMode` values `"subagent"` (default), `"command"`, and `"host"`, configurable `scoring.judgeCriticity` (`permissive`, `strict`, `perfectionist`), and fenced prompts containing requirements, diff, touched files, and `sdw-rules` evaluation guidance. Step 7 supports `codeReview.mode` values `"subagent"` (default), `"cli"`, and `"command"` with `codeReview.maxIterations` (default `5`), pairing a read-only reviewer subagent with a separate scoped fixer subagent; both prompts carry defect-class and bounded same-class sweep guidance, and fixer briefs carry the `verification.passed` evidence contract while review-fix fences accept regression test files.
- **Harness adapters and model configuration:** Auto-detection resolves canonical ids (`antigravity`, `claude-code`, `opencode`, `cursor`, `dsh`, `generic`, plus `muse` and `cursor-sdk`) through aliases and precedence. CLI dispatches use verified headless shapes with shell-escaped prompt instructions: `opencode run -m <model>#<effort>` (omitting `-m` for `current`), `claude -p`, Cursor `agent -p --trust --force`, Antigravity `agy -p` with `--model`/`--effort`, and `dsh headless` (detected strictly from `DSH_USER_AGENT_SUFFIX` starting with `dsh-profile/`, without passing the model as a CLI flag). `llmConfig` configures role models and efforts (`low`, `medium`, `high`, `xhigh`, `max`, `default`) with `current` as the inheriting default, named profiles (the built-in `default`, `opencode-cheaper`, `opencode-max`, and `antigravity`, plus custom keys such as this repository's `opencode` and `opencode-agy`) selectable via `activeProfile`, and canonical catalog validation via `sdw-config check`.
- **Complexity-gated DAGs and parallel waves:** Specifications classify as `low`, `standard`, or `complex` using configurable `dag.maxUnits` (default `5`), `dag.maxAcsPerUnit` (default `5`), and `dag.maxFilesPerUnit` (default `3`), snapshotted per run. Plans exceeding the cap refuse with a split proposal. Opt-in `enableParallelDAG` (default `false`) and `parallelDagMinAcs` (default `6`) compute wave levels and pairwise disjointness flags; task prompt headers display `<specNumber>-<taskId>` while run state, CLI flags, evidence, and filenames retain bare canonical task ids.
- **Skill evals and packaging verification:** Every product skill directory ships an `evals/evals.json` declaring `skill_name`, at least two consecutive-ID cases starting at `1`, and at least three non-empty assertions per case (plus dispatch-model assertions for subagent-dispatching skills). `scripts/validate_evals.cjs` and `scripts/verify_skills.cjs verify` fail packaging on any eval violation.
- **Consumer install, autoload, and constitution site:** `sdw-config init` persists `{projectRoot}`-relative `skillsRoot` for local/canonical installs, omits it for global installs, and initializes `.sdw/specs/index.specs.md` when absent. `autoload-plan` detects `marker`, `semantic`, or `none` references, and `autoload-apply` inserts or idempotently updates a single canonical marker block after confirmation. `sdw-config check` warns on `autoload-not-configured` in consumer roots without failing. Repository-only skills under `.agents/skills/` (such as `sdw-release` and `ws-memo`) declare `metadata.internal: true` so default `npx skills` consumer discovery exposes only the 20 shipped `sdw-*` skills (unless `INSTALL_INTERNAL_SKILLS=1` is set). `sdw-project reverse-specs` converts a constitution bundle into authoring-valid specifications fenced under `{areasDir}/reverse-specs`, and `scripts/build-site.cjs` generates `docs/constitution.html` alongside the skills-data island.
- **Multi-agent sandboxes and ship ergonomics:** Parallel features run in isolated sandboxes promoted sequentially by a coordinator merge, with an interactive post-promote cleanup prompt defaulting to `no` on `ship-ready` outcomes. Ship convergence falls back to polling on older `gh` versions lacking `pr checks --json`.
- **Working-tree hygiene (`sdw-cleanup`):** Scans git status, worktrees, and sandboxes read-only, classifying every path as `disposable`, `needs-commit`, `warn`, or `keep` without mutating files. Confirmed cleanup writes a hashed plan artifact and re-scans before deleting, refusing stale plans or newly appearing in-scope paths, while stash/restore and merged-branch deletion remain reversible and protected-branch safe. `sdw-batch`, `sdw-run` sandbox teardown, and worktree cleanup all route deletions through `cleanup_core.cjs`. SCM-created receipts resolve in strict order—authoritative existing direct `specSlug`/`slug`, then numeric `(provider, id)` fallthrough, then unique case-insensitive `title`/`itemTitle`—marking only unblocked `completed`/`archived` matches `disposable`. When canonical run state is already absent, pre-existing terminal runner records (missing `evidenceFile` and empty/absent run dir) and ship-pr logs whose run id uniquely resolves to an unblocked `completed` or `archived` specification also classify `disposable` via a fail-safe registry-completed fallback. Durable regression subtests in `tests/sdw_auto_cleanup_feature_branches.test.cjs` pin all four state-artifact classifiers, symlink confinement, deterministic scan JSON, and stale-plan refusal while staying within the test-corpus ceiling.

## Data & state

- Configuration and schema: `.sdw/config.json`, `.sdw/config.schema.json`, and its mirror `skills/sdw-config/references/config.schema.json`, plus `.sdw/specs/index.specs.md` and `.sdw/specs/constitution*.md`.
- Run and batch state: `.sdw/state/` stores run state (including `branchingSync`, `state.verification`, `state.dag`, `state.turboFallback`, and per-task branch refusal records in `steps[4].tasks[taskId]`), batch manifests (snapshotting `policy` and per-item `modeDecision`), and step artifacts.
- Skill evaluation and fault catalogs: `skills/<skill>/evals/evals.json` stores executable skill eval cases; `.sdw/faults.json` stores dogfood fault-injection definitions.
- Generated site artifacts: `docs/index.html` embeds the regenerated skills-data island, and `docs/constitution.html` is rendered from constitution sources during `node scripts/build-site.cjs`.
- Legacy compatibility: run states lacking `state.verification`, `state.dag`, or turbo limit fields read default values (`affected`, `5/5/3`, `15/6`) and resume normally; existing configs with explicit `scoreMin` or `low|medium|high` effort values remain valid without forced migration.

## Configuration

- `branching`: `strategy` (`trunk`, `github`, `develop`, `gitflow`, `gitlab`; default `trunk`), `featurePrefix`, `workBranch`, `integrationBranch`, `updateWorkBranch`, `syncWorkBranchAfterMerge`, and `pushSyncedWorkBranch`; `autoCleanUpFeatureBranchesAfterMergedPR` (default `false`).
- `enableTestingFeatures` (boolean), `implementation.segregateTests`, `verification.testScope` (`affected` default or `full`), `verification.affectedTestCommand`, `verification.testCommand`, `runAllTests`, and `verification.faultInjectionEnabled` / `verification.faultInjectionCatalog`.
- `scoreMin` (integer 0–10, default `9`), `scoring.judgeMode` (`subagent`, `command`, `host`), `scoring.judgeModel`, `scoring.judgeEffort`, `scoring.judgeCriticity` (`permissive`, `strict`, `perfectionist`).
- `codeReview.mode` (`subagent`, `cli`, `command`), `codeReview.maxIterations` (default `5`), `codeReview.model`, `codeReview.effort`, `codeReview.command`.
- `harness.adapter` (`auto`, `antigravity`, `claude-code`, `opencode`, `cursor`, `dsh`, `generic`, plus `muse` and `cursor-sdk`), `harness.subagent.defaultModel`, `harness.subagent.defaultEffort`.
- `llmConfig` role keys (`implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, `refine`, with legacy `orch` role removed in favor of `enableMultiAgent` and per-role agents), efforts (`low`, `medium`, `high`, `xhigh`, `max`, `default`), `availableModels`, `profiles`, and `activeProfile` (including `opencode-agy`).
- `dag.maxUnits` (default `5`), `dag.maxAcsPerUnit` (default `5`), `dag.maxFilesPerUnit` (default `3`), `enableParallelDAG` (default `false`), `parallelDagMinAcs` (default `6`).
- `turboGuardrailMaxAcs` (default `15`), `turboGuardrailMaxTargetFiles` (default `6`), `constitution.enabled`, `constitution.file`, `constitution.areasDir`, `constitution.splitLines`, and `skillsRoot`.

## Interfaces

- Configuration and diagnostics: `sdw-config init`, `sdw-config sync`, `sdw-config check [--models <path>]`, `autoload-plan`, `autoload-apply`, and `sdw-doctor check`.
- Planning and dispatch flags: `dag preview [--json]`, `--harness <name>`, `--review-max-iterations`, `--full-tests`, `--turbo`, `--turbo-forced`, and `task finish`.
- Evaluation and verification tools: `scripts/validate_evals.cjs [--json]` (reporting `ok`, `files`, `skills`, `errors`), `scripts/verify_skills.cjs verify`, `sdw-rules doctor`, `skills/sdw-run/scripts/fault_injection.cjs [--json]` (exit `0` all faults detected, `1` at least one undetected, `2` invalid fault or isolation failure), and `skills/sdw-run/scripts/conformance_tests.cjs` (exit `2` on broken or escaping symlinks).
- Constitution and site generation: `sdw-project bootstrap`, `sdw-project update --spec <slug>`, `sdw-project check [--strict]`, `sdw-project reverse-specs [--force] [--root <path>] [--json]`, and `node scripts/build-site.cjs`.
- Verification and review skills: `sdw-verify` read-only merged-PR thread adjudication and `sdw-watch-verify` watcher guidance.

## Constraints

- Node.js >=22.20.0 with CommonJS `.cjs` modules and standard-library APIs only; zero runtime npm dependencies.
- All persisted paths remain portable project-relative paths (or `{projectRoot}` tokens) inside the project root; no absolute OS paths are committed to config or templates.
- Writes during constitution folding, reverse-specs generation, and fault-injection restoration are atomic or isolated so failures never corrupt existing files or dirty working trees.
- Product skill `SKILL.md` files carry no repository-root harness document tokens (`AGENTS.md`, `README.md`, `GLOSSARY.md`, `FEATURES.md`), and `sdw-spec` scanners ignore `constitution/` and `reverse-specs/` directories.
- PR CI unit tests execute without `GITHUB_TOKEN`, and live-root `sdw_config.cjs check` invocations are blocked in tests by the auth-independent guard in `tests/sdw_config.test.cjs`.

## Vocabulary

- **general**: Cross-cutting constitution area covering branching, specification metadata, test discipline, evaluation, harness dispatch, model configuration, and shared repository gates.
- **work lane**: Configured branch where feature branches start and where the repository returns for post-merge synchronization.
- **integration lane**: Configured target branch where pull requests merge and review diffs compare.
- **harness instruction file**: Consumer instruction file (such as `AGENTS.md` or `CLAUDE.md`) loaded by an agent harness at session start.
- **autoload block**: Single canonical marker-delimited reference block inserted and updated idempotently by `autoload-apply`.
- **conformance gate**: Step 5 LLM-judge threshold check (default `scoreMin: 9`) gating delivery commit progression.
- **fault injection**: Opt-in verification technique that applies seeded mutations in an isolated copy to prove tests fail for the right reason.
- **reverse-specs**: Experimental bundle-only specification generation written strictly under `{areasDir}/reverse-specs`.

<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00027 | LLM-Judge Conformance Scoring |
| 00040 | SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync |
| 00041 | Versioned spec files for creation, editing, and drift repair |
| 00042 | Reduce repeated full test suite runs during task implementation |
| 00063 | Orchestrator checkpoint commits must verify the run branch |
| 00069 | DAG planning must not invent target files |
| 00072 | Specification priority ordering: validated priority frontmatter, registry column, and deterministic list ordering |
| 00073 | Test and Implementation Agent Segregation in Orchestrator Dispatch |
| 00074 | Configurable Testing Features Toggle to Enable or Disable Test Generation, Execution, and Subagent Segregation |
| 00075 | Fresh-Context Subagent Judge for Qualitative Conformance and Code Quality Evaluation |
| 00076 | Fresh-Context Subagent Code Review and Local Autonomous Fix Loop |
| 00078 | SDW Harness Adapters and Agent-Agnostic Subagent Dispatch |
| 00085 | feat: llm model configuration per agent role (llmConfig) |
| 00086 | Skill Evals — Per-Skill Evaluation Cases and Validation Gate |
| 00087 | Repair Skill-Eval Gate and Eval Content Defects |
| 00088 | LLM Model Canonical-Name Validation |
| 00091 | feat: add dsh harness adapter and refresh official CLI dispatch parameters |
| 00096 | fix: ship convergence fails on older gh without `pr checks --json` support |
| 00097 | [00030] SDW Complexity-Gated DAG Planning with Split Advisory and Parallelizable Flag |
| 00098 | Brainstorm: multi-agent parallel features via sandboxes plus a coordinator merge to develop |
| 00101 | Run state status stays failed after successful direct ship and merge |
| 00102 | Review-fix fence rejects regression test files omitted from fixer envelope |
| 00103 | Fixer brief omits verification.passed evidence schema required by fix-finish |
| 00104 | Constitution area inference misassigns specs by incidental title keywords |
| 00105 | Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit |
| 00106 | Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs) |
| 00112 | After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files |
| 00114 | Website: dedicated page rendering the current constitution, linked from the main page |
| 00116 | Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018) |
| 00117 | Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches |
| 00118 | Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only) |
| 00124 | Add xhigh, max, and default effort options to llmConfig |
| 00126 | Prefix generated task prompt ids with the spec number (e.g. 00124-task-1-impl) |
| 00133 | Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix |
| 00134 | feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution |
| 00135 | feat: experimental reverse-specs generated only from constitution |
| 00137 | fix: PR-check wait job must terminate on empty/malformed check rollup, not loop unbounded |
| 00140 | chore: verify and remove stale memo traps already fixed (batch, DAG, spec-index, gh, delivery) |
| 00144 | docs(website): SDW text tutorial guide covering all features and workflows (video-ready) |
| 00147 | feat: check, analyze and adapt project for Node 22, 24 and 26 compatibility (22+) |
| 00152 | affected-file test selection foundation: config, selector module, and during-run gates (split 00151-a of issue 235) |
| 00153 | affected-file test selection completion worker prompts full-tests flag and docs (split 00151-b of issue 235) |
| 00155 | harness autoload refusals doctor warning snippet single-source and install docs (split 00145-b of issue 215) |
| 00157 | autoload apply insertion idempotence and already-configured guard (split 00154-b of issue 215) |
| 00158 | docs: reposition README/website around SDD + TDD with professional guardrails; drop workflow-skills remake framing |
| 00166 | Spec template: full title on top, human prose, and one Implementation Plan area; remove legacy format compatibility and make the constitution format-independent |
| 00170 | configurable turbo guardrail limits: resolution, validation, and enforcement (split 00159-a of issue 232) |
| 00171 | configurable turbo guardrail limits: manifest snapshot, run-state recording, docs and tests (split 00159-b of issue 232) |
| 00198 | Website: add a left menu with topics to the constitution page |
| 00199 | Evaluate Gemini Helium and Hydrogen models for SDW compatibility, improve agy CLI harness and auto-detection, and suggest low-cost high-benefit llmConfig profiles |
| 00200 | Add named LLM configuration profiles (default, opencode, antigravity) and top-level activeProfile selector in config.json |
| 00201 | Add opencode-cheaper and opencode-max builtin LLM profiles (custom profiles resolve since 00200) |
| 00203 | bin/review-dry-run.cjs: sync local dry-run with agentic-code-reviewers PR review workflow |
| 00205 | feat(sdw-monitor): add opt-in --capture-errors mode, fail-open emitter, and skill error hooks |
| 00207 | enhance(docs): sticky constitution left menu and floating go-to-top button |
| 00208 | chore(repo): track .sdw/state run artifacts in git and stop ignoring them |
| 00222 | chore(specs): retire or migrate legacy spec-invalid and spec-unregistered doctor findings |
| 00224 | feat(repo): add repository-local sdw-release skill for automated version releases |
| 00378 | feat(sdw-verify): ad-hoc skill to adversarially verify a spec against the current branch and propose follow-up work |
| 00399 | chore(skills): audit and simplify all skills for weaker-model adherence, source-of-truth reuse, and sdw-verify fidelity |
| 00406 | Add 2-tier harness testing split with a central pinHarness helper |
| 00407 | Segregate change-scoped spec conformance tests from the product validation suite |
| 00410 | Remove orch role and add enableMultiAgent and per-role agent config |
| 00414 | Fix pinHarness isConfigLike misclassifying marker-only env objects as config |
| 00418 | Fix conformance_tests.cjs silently skipping symlinks instead of failing closed with exit 2 |
| 00420 | Enforce spec invariants, negative scenarios, and reference sweeps in authoring and run gates |
| 00421 | Fix opencode run command format in sdw_runner.cjs and harness_adapters.cjs (use -m model#variant instead of --variant) |
| 00423 | Reject symlinked conformance root and spec directories that escape the project |
| 00427 | Add a technical run datasheet section to generated pull-request bodies |
| 00431 | Reject risk bullets that cite nonexistent acceptance-criteria ids |
| 00433 | Remove stale opencode `--variant` docs and refresh constitution after the `model#effort` fix |
| 00434 | Reduce overall test suite size to durable product-quality coverage and segregate legacy pre-00407 tests |
| 00436 | Keep Run datasheet Step 8 status and total duration accurate across retries and PR reuse |
| 00437 | Normalize Run datasheet duration rounding to avoid 1m 60s |
| 00445 | Fix Run datasheet dispatch and step durations from persisted state timestamps |
| 00446 | Retire 58 legacy test files flagged by conformance_tests audit (follow-up to #434) |
| 00449 | Fix corpus audit test-case extraction counting regex .test() calls and string literals |
| 00448 | Complete spec 00434 test-suite reduction and segregation so audit --check passes |
| 00468 | Add multi-agent dispatch watchdog, stale-process detection, and recovery policy to sdw-runner |
| 00470 | Bring full npm test under 00448 runtime ceiling and sync documented timing |
| 00473 | Reject scalar JSON artifacts in sdw_runner completed_unterminated harvest |
| 00474 | Propagate evidence artifact paths through sdw_run multi-agent dispatch callers |
| 00475 | Expose watchdog state-dir, evidence, and runner flags in the sdw-yolo plan CLI |
| 00465 | Sync area-general constitution marker and prose so sdw_project check clears general drift |
| 00453 | Preserve Step 8 startedAt and final datasheet timing across persistShipState |
| 00466 | Fix extractTestCases regex-literal and comment-trivia edge cases |
| 00467 | Use test#<index> fallback for dynamic template-literal test names |
| 00439 | Prevent --loop validation or commit failures from leaving orphan specs that are silently skipped on resume |
| 00471 | Persist sdw-verify plan, execution history, and report under a configurable verifyDir |
| 00464 | Restore durable context-compaction guardrail tests and remove stale references |
| 00461 | Fix 00216 feasibility study authoring validation failure |
| 00462 | Reconcile go/no-go draft OpenCode probe path with contract-only validator |
| 00463 | Preserve reproducible 00216 spike contextChecks evidence |
| 00456 | Promote sdw-watch-verify to a shipped product skill with router, docs, site, and constitution coverage |
| 00500 | bug(consumer-install): Quickstart install fails verification — skillsRoot default, missing specs index, sdw-release broken link, skills.sh audit block |
| 00505 | fix(tests): Replace brittle exact synthesized-through equality checks in sdw_site_interactions.test.cjs with monotonic lower-bound checks |
| 00516 | fix(tests): Make PR CI catch live-root sdw_config check invocations before merge |
| 00518 | feat(sdw-verify): Use merged PR threads and comments as context to adjudicate verification findings |
| 00521 | fix(tests): Close derived-root and fail-closed gaps in the 00516 live-root guard |
| 00531 | feat(sdw-cleanup): Add working-tree hygiene scan with confirmed, reversible cleanup actions |
| 00159 | feat(config): make turbo size guardrail limits configurable (turboGuardrailMaxAcs, turboGuardrailMaxTargetFiles) |
| 00483 | Sync area-general constitution marker after 00453 fold reintroduces drift |
| 00538 | fix(sdw-cleanup): fall back to provider/id when scm-created receipt direct specSlug is missing |
| 00539 | fix(sdw-cleanup): resolve pre-existing terminal runner/ship leftovers when run state files are absent |
| 00540 | test(sdw-cleanup): add durable regression coverage for 00535 state-artifact classifiers |
| 00548 | fix(sdw-cleanup): resolve runner evidenceFile through symlinks before disposable classification |
| 00547 | test(sdw-cleanup): isolate missing-run-state ship-pr log case and align 00540 AC2 with 00539 fallback |
| 00564 | chore(sdw-release): relocate sdw-release to .agents/skills/sdw-release/ with metadata.internal: true |
| 00584 | chore(ci): adopt agentic-code-reviewers reusable review-remote.yml@release workflow |
<!-- /sdw-constitution:managed -->
