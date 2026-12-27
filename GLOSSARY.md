# SDW Glossary — Concepts & Vocabulary

Spec-Driven Workflow is **opinionated**: the words below mean what this project says they mean, even when the software industry uses the same word differently. When a term is ambiguous, this file wins. Industry synonyms are listed for recognition only — they are not interchangeable.

> **The one rule that matters most:** a specification is a document, not an order. Registering a spec, describing it, reviewing it, or planning it never authorizes implementation. Only an explicit user instruction to implement does.

---

## 1. Documents & Lifecycle

| Term | SDW meaning | Also called / not to be confused with |
|---|---|---|
| **Spec-Driven Workflow (SDW)** | This framework: skills, specifications, deterministic tooling, and the 8-step orchestrator that turn written requirements into delivered code. | *SDW*. Not a generic "AI workflow" and not a ticket system. |
| **Spec-Driven Development (SDD)** | The practice SDW automates: a written specification is the contract, and EARS acceptance criteria in one versioned file drive implementation, scoring, and review. | *SDD*. Not a document template alone and not ticket tracking; the spec is normative and the code traces back to it. |
| **Test-Driven Development (TDD)** | The practice SDW fences around implementation: tests back the spec's criteria, worker evidence is corroborated against the diff, and build/test gates plus a fail-closed conformance score decide advancement. | *TDD*. Not "write tests after the fact" and not coverage percentage; the AC is the promise and the test is the evidence. |
| **Specification (spec)** | A single canonical Markdown file at `.sdw/specs/NNNNN-<slug>.md` containing YAML frontmatter, Description, Design Intent, EARS acceptance criteria, Notes, Out of Scope, Assumptions, Definition of Ready, and Validation notes. | *Spec*, *feature spec*. Not a user story, not an issue, not a PRD page in a wiki. |
| **Spec slug** | The stable identifier `NNNNN-kebab-case-name` used in the file name, index row, run state, and branch names. | *Slug*, *spec id*. Not a ticket number. |
| **Spec prefix** | The zero-padded five-digit number (`00001`, `00002`, …) that orders specs and prefixes the slug. | *Number*, *NNNNN*. |
| **Priority** | The optional frontmatter key `priority` with the closed values `high`, `medium`, and `low`; an absent key reads as `medium` and an unknown value fails validation. It is projected into the registry `Priority` column and rendered by `sdw-spec list --order=priority` (high, then medium, then low, ties by numeric prefix, archived rows last). | *Rank*, *ordering*. Never an implementation order: an explicit maintainer order overrides it. |
| **Backlog (SDW)** | **The specification registry file** `.sdw/specs/index.specs.md`. It keeps every spec stored on the filesystem and its metadata: slug, title, status, priority, source, spec date, validation health, archival date. | *Spec index*, *registry*, *catalog*, *spec ledger*. **Not** a product backlog, sprint backlog, or capacity plan — priority is the validated `high`/`medium`/`low` ranking field defined below, not sprint or capacity semantics. |
| **In the backlog / registered** | The spec file exists on disk **and** has a row in the registry. Registering is a filing action: it schedules nothing and authorizes nothing. | *Registered*, *indexed*, *filed*. Not "queued for delivery". |
| **Deferred spec** | A registered spec the maintainer does not intend to implement now. Deferral is expressed in prose or in the spec's Notes; it is not a lifecycle status. | *Parked*, *backlog idea*, *tracked but not scheduled*. Not "cancelled". |
| **Registry status** | The lifecycle value in the registry row. Supported values are `pending` (authored, not delivered), `completed` (implemented, verified, PR prepared), and `archived` (retired). | *Index status*, *lifecycle state*. Separate from the `priority` ranking column, and not an authorization or the spec header status. |
| **Spec status** | The `status:` value in a spec's YAML frontmatter: `draft` (needs refinement), `awaiting-approval` (grilled, awaiting sign-off), `ready-to-implement` (approved, may be ordered), `implemented` (delivered), `abandoned` (dropped but kept). | *Header status*, *authoring status*. Not the registry status and never an implementation authorization. |
| **Archived spec** | A completed spec retired from active development. It stays on disk and in the registry but `sdw-run run` refuses it unless overridden. | *Retired*. Not deleted and not "done twice". |
| **Acceptance Criterion (AC)** | One atomic, testable requirement written in EARS form (`AC1`, `AC2`, …). The AC list is the contract the orchestrator scores and the reviewer checks. | *AC*, *criterion*, *requirement*. Not an "acceptance test" (the test is the evidence, the AC is the promise). |
| **Mapped risk** | A testable bullet under `### Negative scenarios` (`NS1`, `NS2`, …) or `## Invariants & Edge Cases` (`INV1`, `INV2`, …), numbered in document order, that references at least one `AC<n>` (or carries `waived because <reason>`). Authoring validation fails closed with `negative-unmapped` / `invariant-unmapped` for an unmapped labeled bullet on a tracker spec still being authored; mapped risks become verification obligations in task prompts, evidence, the Step 5 judge verdict, and the Step 7 review. | *Risk obligation*, *NS/INV bullet*. Not every bullet: structural topic scaffolding and unlabeled legacy specs are not mapped risks. |
| **EARS** | Easy Approach to Requirements Syntax: the five allowed sentence patterns for ACs — ubiquitous, event-driven, state-driven, optional-feature, unwanted-behavior. | *EARS syntax*. Not plain prose requirements. |
| **Definition of Ready (DoR)** | A table stating what must be true before the spec can be executed, with a verification method per item. | *DoR*, *readiness gates*. Not a Definition of Done. |
| **Out of Scope** | A `Feature` / `Reason` table that names what the spec deliberately does **not** include. | *Non-goals*, *exclusions*. Not a wish list. |
| **Assumptions & Open Questions** | A table of defaults the spec depends on, why they were chosen, and whether the maintainer confirmed them. | *Assumptions*, *open questions*. Not decisions already made elsewhere. |
| **Validation & Observation Notes** | The spec section holding telemetry/observable signals and at least one negative or failing test scenario. | *Observation notes*, *negative scenarios*. Not a test plan for the whole repo. |
| **Spec validator** | The deterministic checker (`validate_spec.cjs`) that enforces frontmatter, section order, EARS form, required tables, and mapped-risk traceability (`negative-unmapped` / `invariant-unmapped`). `--mode=authoring` is the standard gate. | *Validator*, *lint*. Not an LLM review. |
| **Spec authoring** | Writing, importing, validating, indexing, or archiving specifications. Pure documentation work. | *Spec work*, *registration*. **Never** implementation authorization. |
| **Dual-layer specification** | One canonical specification file led by its full title as the H1, with plain human prose directly below it and the agent area under `## Implementation Plan`. Pre-change specifications fail validation until the user orders `rewrite the spec using the dual-layer spec format`. | *Canonical spec*, *two-area spec*. Not two files; no legacy fallback or automatic migration exists. |
| **Human area** | The content between the H1 title and `## Implementation Plan`: plain human prose covering goal, why, user-visible change, scope, out of scope, and human-owned decisions. It introduces no normative statement of its own. | *Area 1*, *for humans*. Not a second acceptance-criteria list; the normative criteria live once, in the agent area. |
| **Agent area (`## Implementation Plan`)** | The content after the exact `## Implementation Plan` heading: the executor brief with ordered steps and `Done when:` gates, exact files and symbols, EARS acceptance criteria, invariants and edge cases, negative scenarios, and exact validation commands. It is normative on conflict with the human area. | *Area 2*, *executor brief*, *implementation plan*. Not a separate document; it lives in the same file, after the human area. |
| **Product Constitution** | The mutable, always-current rollup of the product maintained by `sdw-project` from implemented specifications alone: a router file (`constitution.file`, default `{specsDir}/constitution.md`) with an area index and implemented-spec ledger, plus optional `{areasDir}/area-<slug>.md` subfiles when the router exceeds `constitution.splitLines`. Enabled only via `constitution.enabled: true`; while disabled it does not exist. | *Constitution*, *current-state document*, *project rollup*. **Not** a specification: it carries no `NNNNN-` prefix, has no registry row, and `sdw-spec` scanners never mistake it (or the `constitution/` directory) for a spec. Specifications stay immutable history; the constitution is the reading surface that supersedes them. |

---

## 2. Orchestration & Delivery

| Term | SDW meaning | Also called / not to be confused with |
|---|---|---|
| **Orchestrator (`sdw-run`)** | The skill and CLI that drives a spec through the 8-step pipeline using deterministic state transitions. | *Pipeline runner*. Not an autonomous agent that decides on its own to start. |
| **Run** | One orchestrated execution of one specification, identified by `run-<timestamp>-<slug>` and persisted in `.sdw/state/<runId>.state.json`. | *Execution*, *session*. Not a chat conversation. |
| **Step** | One of the eight fixed pipeline stages: 1 derivation, 2 refinement, 3 DAG generation, 4 implementation, 5 scoring, 6 delivery commit, 7 code review, 8 PR preparation. | *Stage*, *phase*. Not a task. |
| **Refinement (grilling)** | Step 2's decision-tree walk that surfaces gaps (input bounds, failure recovery, persistence) and either resolves them with defaults or asks the user. | *Grilling*, *gap analysis*, *blueprint*. Not code review. |
| **Second pass (refinement)** | An explicit re-run of a delivered specification (`--second-pass`, alias `--refine`) that audits every acceptance criterion against the delivered code, tests, configuration, and documentation, implements what is missing or drifted, then simplifies inside the same scope. | *Refine*, *revisit*. Not Step 2 grilling, not a re-implementation, and never part of a batch. |
| **Turbo (short path)** | An explicit per-run waiver (`sdw-run --turbo`) of Steps 3 (DAG), 5 (judge), and 7 (local review), recorded in run state with reason `turbo`; one synthetic task, a size guardrail, and an evidence-completeness gate replace them while Step 8 runs verbatim. Turbo forces Step 4 sequential dispatch even when `enableParallelDAG` is true. | *Fast path*, *quick fix mode*. Not the default, never inferred from urgency wording, and never a waiver of tests, security, or Step 8 gates. |
| **Workflow skip (`sdw-yolo`)** | An explicit, opt-in fast path (`/sdw-yolo <prompt>`) for small, ad-hoc requests that skips `sdw-spec`, `sdw-run`, `sdw-code-review`, and `sdw-ship-pr` only after showing a plan, skipped-workflow list, and responsibility notice and receiving explicit confirmation; zero edits, commits, pushes, or workflow dispatches occur before confirmation. | *Yolo mode*, *skip workflow*. Not `sdw-run --turbo`, never `sdw-skip`, and never waives the safety floor (unowned working-tree edits remain protected; secrets are never exposed). |
| **Ad-hoc verification (`sdw-verify`)** | A manually invoked, LLM-driven adversarial verification of a specification against the current branch: read-only inspection, a fresh dynamic plan approved explicitly before any probe, isolation of mutating probes, an evidence-backed report separating confirmed findings from unverified items, and optional interactive per-finding follow-up routing through `sdw-spec`. It is not a pipeline stage and creates nothing without explicit user choice. | *Manual verification*, *adversarial verification*. Not `sdw-run` Step 5 scoring, not `sdw-code-review`, and never an automated gate. |
| **DAG** | The directed acyclic graph of implementation tasks generated in Step 3 from the spec's acceptance criteria and target files. | *Task graph*, *execution plan*. Not a workflow diagram of the 8 steps. |
| **Task** | One unit of implementation work inside the DAG (`task-1`, `task-2`, …), with its own title, covered ACs, target files, and dependencies. | *Work item*, *slice*. Not a step, not a subtask of a step. |
| **Dispatch** | Handing a ready task to a worker by emitting a self-sufficient prompt and evidence path. Sequential dispatch (the default) emits one envelope at a time; opt-in parallel DAG dispatch emits one envelope per co-dispatchable task in a wave, each bound to its own worktree. | *Hand-off*, *envelope emission*. Not parallel by default. |
| **Parallel DAG dispatch** | The opt-in Step 4 mode enabled by `enableParallelDAG: true` (default `false`) that co-dispatches one envelope per independent ready wave task, each in its own worktree, and joins them before the next wave. Tasks are co-dispatchable only with pairwise disjoint `targetFiles` and `coveredAcs`, no dependency between them, no shared generated/index file, and never a test/implementation pair. Below `parallelDagMinAcs` (default `6`) the planner skips parallel calculation with reason `small-work`. The dispatch record tracks an active-task set; `task finish` accepts any active wave task and serializes cherry-pick integration one task at a time in finish-invocation order (wave disjointness makes the final tree order-independent). Other sequential fallbacks are `sandbox`, `turbo`, `no-worktrees`, `no-git`, and dispatch-time `worktree-creation-failed`; `sdw-config check` rejects non-boolean `enableParallelDAG` and non-integer/negative `parallelDagMinAcs` values naming the key. | *Wave co-dispatch*, *parallel Step 4*. Not command mode, not across specifications, and never in the primary tree. |
| **Envelope** | The dispatch record printed by `task next`: run id, task id, prompt path, evidence path, AC ids, dependencies, harness adapter with resolved model and effort, worker brief, finish command, plus optional `worktree`, `worktreeBranch`, and `fallbackReason`. | *Brief*, *dispatch record*. Not the prompt itself. |
| **Prompt template** | A static dispatch-prompt fragment under `skills/sdw-run/templates/`, loaded at render time by `prompt_templates.cjs`; conditionals, loops, and section ordering stay in the builder scripts. | *Template fragment*. Not consumer-editable and not a Tier 2 reference. |
| **Worker / subagent** | The agent instance that implements one dispatched task and returns an evidence file. | *Worker*, *subagent*, *implementer*. Not the orchestrator. |
| **Host agent** | The agent the human talks to. It runs the CLI, spawns one worker per envelope (one envelope sequentially or one per co-dispatchable wave task under parallel DAG dispatch), and submits evidence. | *Parent agent*, *host*. Not a vendor-specific runtime. |
| **Evidence** | The JSON report a worker writes for its task: `taskId`, required `status`, covered `acIds`, `filesChanged`, executed `tests`, `summary`; an already-satisfied task adds optional `noChange: true` plus `noChangeReason` with empty `filesChanged`. Only `success` is accepted. | *Task evidence*, *worker report*. Not a test log and not a transcript. |
| **Risk evidence** | The per-risk pointers that close a mapped risk: `riskEvidence` in task evidence maps every mapped risk id to a resolvable project-relative test or file pointer (full and turbo `task finish` reject naming uncovered ids), the judge verdict carries a per-risk verdict with evidence, and a passed Step 7 report carries a verified `riskChecks` entry per mapped risk. | *Risk pointer*, *risk verdict*. Not AC evidence: complete AC coverage never substitutes for a missing risk pointer. |
| **Corroboration / baseline** | Verifying that a task's claimed files actually changed after the dispatch, using a content hash baseline captured at dispatch. | *Baseline check*, *staleness check*. Not a trust statement. |
| **Gate** | A deterministic quality check that must pass before advancing: build, test suite, secret scan, evidence validation. | *Quality gate*, *verification gate*. Not a code review opinion. |
| **Product validation suite** | The durable regression tests in top-level `tests/` executed by the configured product test command (`npm test`, `node --test tests/*.test.cjs`), the Step 8 ship gate, and CI. A test belongs here when it would still be valid after rewriting the implementation without changing the external contract. | *Product suite*, *product tests*. Not `tests/conformance/**`, and not every test a delivered spec authored: change-scoped tests enter only when promoted at disposition. |
| **Spec conformance suite** | The change-scoped tests under `tests/conformance/{specSlug}/` that validate one spec and the agent's work during its run. They run only through the deterministic conformance command (`verification.conformanceTestCommand`, default `node --test {files}`), the Step 4 `gates.conformance` gate, and the ship `conformance` gate, and every file is promoted into the product validation suite or retired before Step 8 passes. | *Conformance tests*, *change-scoped tests*. Not the product validation suite, not historical CI tests, and not the conformance score. |
| **Conformance score** | A 0–10 judgment of how well the delivered diff satisfies the acceptance criteria, produced by an LLM judge fenced to the ACs plus the diff. | *Score*, *conformance*. Not test coverage and not a percentage of ACs. |
| **Judge** | The model invocation that returns the score plus per-AC verdicts. Configurable through `scoring.*`; fails closed at 0/10 when unavailable. | *LLM judge*, *evaluator*. Not the reviewer. |
| **Re-implementation loop** | The Step 5 cycle that re-runs implementation when the score is below `scoreMin` (default 9/10). | *Score loop*, *retry loop*. Not an infinite retry. |
| **Delivery commit** | The Step 6 commit (`feat(<slug>): …`) containing only the accepted files plus the spec index update, after gates and the secret scan pass. | *Delivery*, *scoped commit*. Not a merge. |
| **Ship / shipping** | The `sdw-ship-pr` skill: pre-PR gates, branch push, PR creation or reuse, review convergence, and optional merge. | *PR shipping*, *delivery*. Not the same as the delivery commit. |
| **Review convergence** | Polling CI and review threads, fixing findings, pushing, and resolving threads with a comment that cites the fix commit. | *Review loop*, *thread resolution*. Not a re-review by the author. |
| **Fixer (`sdw-fixer`)** | The shared remediation skill: validates a findings batch, scores it, consults defect-class knowledge through `sdw-memory`, applies surgical edits at finding and verified sibling lines, and reports fixed, skipped, and learned. | *Remediator*, *auto-fix*. Not the reviewer; it never self-approves. |
| **Findings batch** | The JSON array passed to `sdw-fixer`: `file`, `line`, `rule`, `evidence`, optional `severityHint`. Built from review threads, review findings, or verification failures. | *Fix batch*, *findings file*. Not a report and not an evidence file. |
| **Run state** | The JSON file recording step status, tasks, evidence, scores, delivery, and errors for one run. | *State file*, *run record*. Not the spec index. |
| **Artifact** | A human-readable Markdown file persisted under the run's state directory for steps 2, 3, 5, 7, and dispatch prompts. | *Step artifact*, *report*. Not a build artifact. |

---

## 3. Isolation, Modes & Execution Styles

| Term | SDW meaning | Also called / not to be confused with |
|---|---|---|
| **Plan-only dry run** | `--dry-run` on `run` or a batch: validate the spec(s) and print the plan; create no state, artifacts, branches, or clones. | *Plan*, *preview*. Not a rehearsal and not a sandbox. |
| **Sandbox** | An isolated shallow single-branch clone under `{sandboxDir}/{runId}/repo` where a full pipeline run executes with push and SCM delivery forced off; sandbox runs force Step 4 sequential dispatch even when `enableParallelDAG` is true. | *Isolated run*, *clone*, *jail*. Not a security boundary, it is filesystem and git isolation. |
| **Feature branch** | The opt-in `{branching.featurePrefix}{specSlug}` branch created when `useFeatureBranches` is enabled (default prefix `feature/`). | *Working branch*. Not a sandbox and not a release branch. |
| **Branching strategy** | The `branching.strategy` preset (`trunk`, `github`, `develop`, `gitflow`, `gitlab`) that resolves the work lane, the integration lane, the pre-start update, and the post-merge synchronization; explicit `branching` keys override the preset. | *Branch model*, *branch topology*. Not the `useFeatureBranches` master switch. |
| **Work lane** | `branching.workBranch`: the branch where feature branches start and where the repository returns after delivery. `null`, or a lane equal to the integration lane, means the checked-out branch (trunk behavior). | *Development lane*, *Base lane*. Not the same as the checked-out branch when a distinct lane is configured. |
| **Integration lane** | `branching.integrationBranch`: the branch that receives the pull request merge and the target of `sdw-ship-pr`'s PR base and `sdw-code-review`'s review base. `null` means auto-detect from `origin/HEAD`. | *Target branch*, *PR base*. Not the work lane. |
| **Post-merge sync** | The `sdw-ship-pr` step that switches to the work lane, fast-forwards it to the integration lane, and optionally pushes it after a `MERGED` pull request; its outcome is `branchingSync` (`synced` or `blocked`) in run state. | *Branch sync*, *lane fast-forward*. Not a merge, not a rebase, and never rewrites history. |
| **Worktree** | A second working tree for a task at `.sdw/worktrees/{runId}/{taskId}` on branch `task/{runId}/{taskId}`, used in `implementation.mode: command` when `useWorktrees` is enabled and for opt-in parallel DAG subagent dispatch when worktrees are effective. Accepted work is cherry-picked into the primary tree and the worktree and branch are removed; a cherry-pick conflict preserves the worktree. Sequential subagent dispatch uses the primary tree. | *Git worktree*. Not a clone; it shares the repository object database. |
| **Batch queue** | Sequential execution of several specs (`run spec1 spec2 …`) with one manifest, one pause per dispatch, and a failure policy. | *Batch*, *queue*. Not parallel execution. |
| **Unattended mode** | Batch execution that resolves grilling gaps with defaults and never stops between specs. | *Autonomous batch*. Not "no authorization needed". |
| **Implementation mode** | `subagent` (default: host spawns one worker per task) or `command` (the orchestrator runs a configured subprocess per task). | *Execution mode*. Not the implementation itself. |

---

## 4. Packaging & Environments

| Term | SDW meaning | Also called / not to be confused with |
|---|---|---|
| **Product** | Everything this project ships under `skills/` — the skills, their `references/`, and their Tier 3 `scripts/` (deterministic scripts or placeholders for LLM-only skills) — as installed by consumers. Product code serves consumers on any harness and must not depend on this repository's development environment. | *SDW product*, *shipped skills*. Not the development harness (`.agents/skills/`, `AGENTS.md`, repository-root docs) and not a consumer's local `.sdw/` workspace. |
| **Canonical repository** | This project's checkout, where `skills/` is the source of truth and `.sdw/` is the consumer template. | *SDW repo*, *upstream*. Not a consumer workspace. |
| **Upstream** | This repository as the canonical SDW source: where skills are authored, validated, and released from. `sdw-doctor` reports `upstream` mode when it runs here. | *Main repo*, *source of truth*, *canonical checkout*. Not a consumer project, not the global install, and not a published release. |
| **Consumer project** | Any repository that installs SDW skills and owns its `.sdw/` workspace. | *Consumer*, *target repo*. Not the canonical repo. |
| **Skills root** | The directory where skills are installed: `{projectRoot}/skills` (canonical), `{projectRoot}/.agents/skills` (project-local), or `$HOME/.agents/skills` (shared). | *Install root*, *skills directory*. |
| **Hybrid mode** | Skills installed once globally under `$HOME/.agents/skills` and shared across projects, while each project keeps its own `.sdw/`. | *Global install*. Not a remote service. |
| **Harness-agnostic** | No dependency on a specific agent runtime, vendor, IDE, or proprietary API; everything works through files, CLI, and standard formats. | *Agent-agnostic*, *vendor-neutral*. Not "works without an agent". |
| **Skill** | A reusable package with `SKILL.md` (Tier 1 instructions), optional `references/*.md` (Tier 2), and deterministic `scripts/*.cjs` (Tier 3); an LLM-only skill such as `sdw-verify` follows the same layout with a Tier 3 placeholder and no deterministic script contract. | *Agent skill*. Not a plugin and not a prompt fragment. |
| **Skill audit (`audit-skills`)** | The deterministic per-skill inventory from `sdw-rules`: size/verbosity metrics for `SKILL.md`, references, templates, and scripts against configured budgets, semantic-duplication findings, and the explicit-step rubric verdict. Exit `0` passes, `1` fails. | *Skill inventory*, *verbosity audit*. Not `sdw-doctor check` (installation health) and not `doctor` (Tier 1 budgets/purity only). |
| **Source of truth (skill content)** | The single canonical owner named for a duplicated instruction in `skills/sdw-rules/references/skill_source_of_truth.md`; other copies reference it, or are allowlisted `keep-intentionally` with a reason when weaker-model point-of-use repetition is required. | *Canonical owner*. Not the upstream repository and not a copy that drifted. |
| **Explicit-step rubric** | The per-skill checklist the audit enforces: explicit intent, ordered steps, Done-when gates, exact commands, prohibitions, and negative scenarios. A skill missing any item fails `audit-skills`. | *Adherence rubric*. Not a style guide. |
| **Router (`sdw-router`)** | The always-loaded dispatcher that maps intent to a skill or passes through. | *Front door*, *dispatcher*. Not the orchestrator. |
| **Harness instruction file** | A consumer project's agent instruction file that a harness loads at session start (for example `AGENTS.md`, `CLAUDE.md`, or `.cursor/rules/*.mdc`); the file that receives the optional autoload block when the consumer confirms placement. | *Instruction file*. Not SDW-owned guidance and not a machine-global loader file beyond the project. |
| **Autoload block** | The marked (`sdw-autoload:start` / `sdw-autoload:end`) router snippet inserted into a harness instruction file by `sdw-config autoload-apply` after explicit confirmation; a rerun replaces only the block body. A hand-written semantic router reference without markers is not an autoload block and is never rewritten by SDW. | *Marker block*, *session-start routing block*. Not a hand-written router reference. |
| **Config (`.sdw/config.json`)** | The per-project settings file, validated against `config.schema.json`. | *Workspace config*. Not agent preferences. |
| **LLM profile (`profiles`)** | A named 9-role model and effort preset under top-level `profiles` in `.sdw/config.json`. Built-in presets are `default` (all `"current"`), `opencode-cheaper` (the cheap OpenCode Go recipe: `opencode-go/beam-contributor`/`high` for most roles, `opencode-go/subq-savant-1.5` for judge and refine), `opencode-max` (the maximum-intelligence OpenCode Go recipe: `opencode-go/muse-ember-1.1`, `opencode-go/deepseek-v4.1-flash`, and `opencode-go/hy4-flash` at pinned efforts), and `antigravity`; custom profiles (custom keys such as `opencode-power`) accept any valid 9-role object with no code change. There is no `opencode` builtin; a consumer-defined `profiles.opencode` key is a custom profile and remains user data. | *Model profile*, *provider preset*. Not a non-LLM config overlay; `profiles` scopes strictly to the 9 LLM roles. |
| **Active profile (`activeProfile`)** | The top-level string selector in `.sdw/config.json` (schema default `"default"`) that chooses which entry under `profiles` (for example `opencode-cheaper`, `opencode-max`, or a custom profile) resolves all 8 worker role models (`implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, `refine`) from the next dispatch; the orchestrator is always the current host agent and is not a configured role, including a mid-session edit. Explicit non-`"current"` `llmConfig.<role>` entries override it. | *Selected profile*. Not auto-switched by `detectHarness()`; selection is always explicit. |
| **Multi-agent mode (`enableMultiAgent`)** | Top-level boolean in `.sdw/config.json` (schema default `false`). When `true`, each role entry (`llmConfig.<role>` or `profiles.<name>.<role>`) may set `agent` (canonical harness adapter) beside `model` and `effort`; `sdw-config check` validates each role's model against its resolved agent, defaulting an omitted `agent` to the current host harness. When `false`, single-harness `activeProfile` validation applies. | *Per-role agent routing*. Not per-role `model` alone; there is no `orch` role to configure. |

---

## 5. Rules, Memory & Authorization

| Term | SDW meaning | Also called / not to be confused with |
|---|---|---|
| **Rules skill (`sdw-rules`)** | The shared behavioral rules: think before acting, simplicity first, surgical changes, empirical verification, and explicit authorization. | *Behavioral rules*. Not a style guide. |
| **Explicit authorization** | A direct user instruction to implement, edit, delete, move, or otherwise change the project. It is the **only** valid trigger for changes. | *Implementation order*, *go-ahead*. Not a topic statement, not a registered spec, not an approved design, not a passing test. |
| **Plan-before-change (planning mode)** | The default interaction for analysis, opinion, exploration, or ambiguous requests: read-only investigation, then a short plan with options, tradeoffs, and a recommendation, then **explicit confirmation** before any file changes. | *Planning loop*, *proposal*. Not a plan written after the work. |
| **Confirmation gate** | The explicit approval step that closes a plan. Silence, an emoji, or an unrelated "ok" is not approval; approval covers only the plan shown. | *Approval*, *go-ahead*. Not a question the agent answers for itself. |
| **Unattended mode** | Execution of an explicitly invoked skill or command whose own instructions are the approved plan; no per-step confirmation, but uncovered destructive steps still stop for approval. | *Autonomous execution*, *skill mode*. Not permission to widen scope. |
| **User gate / clarification gate** | A deliberate stop that asks the user to choose between explicit options, with a recommended default. | *Question gate*, *approval gate*. Not a retry. |
| **Trap** | A durable, searchable lesson about a mistake that must not repeat: scenario, what not to do, what to do instead. Recorded through `sdw-memory`: the vault when reachable, `.sdw/memory/traps.md` as the offline fallback. | *Anti-regression trap*, *lesson*. Not an in-repo TODO. |
| **Decision** | A durable architecture record: what was chosen, why, the rules that follow, and rejected alternatives. Stored in the memory vault. | *ADR*, *decision record*. Not a commit message. |
| **Memory vault** | Out-of-repo working memory managed through `spec-memo` / `ws-memo` (`bootstrap`, `search`, `upsert`). | *Vault*, *memory*. Not `MEMORY.md`, not `.agents/plans/`. |
| **Memory skill (`sdw-memory`)** | The single contract for product knowledge: `classify`, `query`, `record`, `consolidate`, `doctor` over pluggable backends, with the vault first and the local traps file as offline fallback. | *Knowledge wrapper*, *memory API*. Not the vault itself; it routes to it. |

---

## 6. Words SDW deliberately redefines

| Word | Common industry meaning | SDW meaning (authoritative here) |
|---|---|---|
| **Backlog** | Prioritized list of stories/tickets awaiting a sprint | The registry file `.sdw/specs/index.specs.md`; its `Priority` column ranks authored specs, with no sprint, capacity, or scheduling semantics |
| **Spec** | A ticket, a product requirement doc, or a QA test plan | A validated Markdown contract with EARS ACs and readiness tables |
| **Task** | Any to-do item | One DAG unit with AC ids, target files, and dependencies |
| **Step** | A generic phase | One of eight fixed pipeline stages with deterministic exit criteria |
| **Gate** | A human approval checkpoint | A deterministic check (build/test/secret scan/evidence) |
| **Evidence** | Any supporting material | A structured JSON report corroborated against a dispatch baseline |
| **Sandbox** | A security boundary or disposable environment | A shallow git clone that keeps the source checkout and remote untouched |
| **Status** | A generic workflow state | Either the registry lifecycle value or the spec header authoring value; neither is an authorization |
| **Worker** | A person or process | An agent instance executing exactly one dispatched task |
| **Ledger** | Accounting book | (Planned, not implemented) an acceptance-criteria evidence record per run |

---

## 7. Rules for using this vocabulary

1. **Do not substitute synonyms silently.** Say "spec index (backlog)" at most once; then use one term consistently.
2. **"Backlog" never means "scheduled".** A registered spec is inert until the maintainer explicitly orders its implementation.
3. **"Pending" never means "approved".** It is a lifecycle value, not an authorization.
4. **"Dry run" never means "rehearsal".** It prints a plan and executes nothing; a real isolated execution is a **sandbox**.
5. **New terms enter through this file.** If a concept needs a name, add it here before using it in specs, skills, or docs.

---

## 8. Maintenance

- Owner: maintainers of the Spec-Driven Workflow repository.
- Update this file in the same change that introduces or renames a concept.
- Keep entries short: one definition, one "also called", one "not to be confused with".
- When this glossary and a skill disagree, the skill's executable contract wins for behavior and this glossary wins for vocabulary; fix both in the same commit.
