# Area — general
<!-- sdw-constitution:managed area:general -->
## Current state

<!-- sdw-constitution:agent-state area:general -->
<!-- synthesized-through: 103 -->
`general` collects cross-cutting execution controls that no single `sdw-*` skill token
owns: branching, specification metadata, test discipline, quality evaluation, harness
dispatch, and model configuration.

- Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and
  environment-lane repositories, with post-merge synchronization keeping the work branch
  current after a pull request merges.
- Specification revisions are versioned files: the numeric prefix and slug stay stable
  while a `v-NN` token versions each revision, and the registry points at the latest
  version.
- Specification priority is validated frontmatter projected into a registry column, so
  `list` ordering answers which specification comes next deterministically.
- During implementation, focused checks for the touched files replace repeated
  full-suite runs; the full suite runs at the gates that require it, keeping evidence
  honest without burning tokens.
- Checkpoint commits verify the checked-out branch equals the run feature branch
  recorded in run state before committing, so accepted task work cannot land on the
  wrong branch when a shared checkout switches.
- DAG planning refuses to invent target files: a synthesized slice naming a path that
  does not exist in the repository is rejected before dispatch instead of sending a
  worker to create a nonsense file.
- Test and implementation work are segregated into separate context-fenced subagents
  with non-overlapping scope fences when testing features are enabled, and
  `enableTestingFeatures` turns test generation, execution gates, and segregation off
  together for lightweight projects.
- Step 5 conformance scoring uses an LLM judge fenced to acceptance criteria plus diff,
  with fresh-context subagent judging as the default mode and an external judge command
  or host judging selectable; Step 7 review likewise runs as a fresh-context subagent
  with a local autonomous fix loop.
- Harness adapters make subagent dispatch agent-agnostic: environment facts drive spawn,
  prompt delivery, and report collection across OpenCode, Claude Code, Cursor,
  Antigravity, DeepSeek Harness (`dsh`, auto-detected via its `DSH_USER_AGENT_SUFFIX`
  `dsh-profile/` marker and dispatched as `dsh headless`), and plain terminal CLIs while
  core state stays in portable files. CLI dispatch uses each vendor's verified headless
  shape: `opencode run` with `-m` and `--variant` for effort, `claude -p`, Cursor
  `agent -p --trust --force`, and Antigravity `agy -p` with `--model` and `--effort`,
  every command carrying the shared prompt instruction text with shell-escaped quotes.
- `llmConfig` selects model, provider, and effort per agent role (orchestration,
  implementation, judging, review, fixing, shipping, retro, refinement, and test
  authoring), with canonical model validation through `sdw-config check` against the
  harness catalog and `current` valid for every role as the inheriting default.
- Skill evals give every product skill executable invocation cases: a deterministic
  validator checks eval files and case content, and the packaging gate calls that
  validator so a missing or malformed eval cannot pass verification.
- DAG planning is complexity-gated: oversized slices carry a split advisory and a
  parallelizable flag instead of silently growing into one mega-task.
- Multi-agent parallel features run as sandboxed runs merged back by a coordinator
  merge into the integration lane.
- The fixer brief carries the `verification.passed` evidence schema `fix-finish`
  requires, and the review-fix fence accepts regression test files even when the
  fixer envelope omitted them.
- Constitution area inference keys on area signals, never incidental title keywords.
- Run state reflects a successful direct ship and merge instead of remaining failed.
- Spec and brief quality is the first review lever: invariant-rich specs, an
  implementer same-class sweep, adversarial tests, and fixer re-audit target a
  review pass in one or two rounds.
- A fault-injection gate proves authored tests can fail for the right reason before
  implementation relies on them.
- After a sandboxed run is promoted, the operator is asked whether to remove the
  promoted sandbox files.
- The default conformance gate is `scoreMin: 9`.
- The review loop sweeps proactively: fixer prompts carry a same-class sweep brief
  and reviewer prompts carry a defect-class hint.
- `autoCleanUpFeatureBranchesAfterMergedPR` deletes merged feature branches after
  the post-merge sync, never protected branches.
- `llmConfig` efforts accept `low`, `medium`, `high`, `xhigh`, `max`, and `default`
  across schemas, the validator, and dispatch envelopes.
- Ship convergence tolerates older `gh` versions without `pr checks --json` support
  through fallback polling.
- Task dispatch prompts carry spec-prefixed task ids (00126), so a rendered
  prompt file stays self-describing outside its run context.
- Harness auto-detection resolves canonical ids (`antigravity`, `claude-code`,
  `opencode`, `cursor`, `dsh`, `generic`, plus `muse` and `cursor-sdk`) through
  aliases, by precedence antigravity > dsh > claude-code > cursor-sdk > cursor >
  opencode > muse > generic (00133).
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
| 00137 | fix: PR-check wait job must terminate on empty/malformed check rollup, not loop unbounded |
<!-- /sdw-constitution:managed -->
