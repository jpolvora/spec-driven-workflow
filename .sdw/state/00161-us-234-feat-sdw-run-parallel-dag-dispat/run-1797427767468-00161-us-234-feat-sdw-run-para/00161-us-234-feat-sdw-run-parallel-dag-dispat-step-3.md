# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00161-us-234-feat-sdw-run-parallel-dag-dispat
- **Run ID:** run-1797427767468-00161-us-234-feat-sdw-run-para
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-16T13:29:37.464Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 12
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00161-us-234-feat-sdw-run-parallel-dag-dispat — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-1-impl | 00161-us-234-feat-sdw-run-parallel-dag-dispat — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-run/scripts/dag_planner.cjs`<br>`skills/sdw-run/scripts/state_manager.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/scripts/implementation_runner.cjs`<br>`skills/sdw-config/scripts/sdw_config.cjs` |
| task-2-test | 00161-us-234-feat-sdw-run-parallel-dag-dispat — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | `tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-2-impl | 00161-us-234-feat-sdw-run-parallel-dag-dispat — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `skills/sdw-config/references/config_spec.md`<br>`.sdw/config.json`<br>`skills/sdw-config/references/config.schema.json`<br>`.sdw/config.schema.json`<br>`.sdw/specs/index.specs.md` |
| task-3-test | 00161-us-234-feat-sdw-run-parallel-dag-dispat — Test Authoring (Task 3) | task-2-impl | AC7, AC8, AC9 | `tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-3-impl | 00161-us-234-feat-sdw-run-parallel-dag-dispat — Task 3 | task-3-test | AC7, AC8, AC9 | `skills/sdw-run/SKILL.md`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`docs/index.html`<br>`scripts/build-site.cjs`<br>`skills/sdw-rules/scripts/sdw_rules.cjs` |
| task-4-test | 00161-us-234-feat-sdw-run-parallel-dag-dispat — Test Authoring (Task 4) | task-3-impl | AC10, AC11, AC12 | `tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-4-impl | 00161-us-234-feat-sdw-run-parallel-dag-dispat — Task 4 | task-4-test | AC10, AC11, AC12 | `skills/sdw-run/scripts/sandbox.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00161-us-234-feat-sdw-run-parallel-dag-dispat.md`<br>`skills/sdw-memory/scripts/sdw_memory.cjs` |

## Exact Files Coverage

n/a: no Exact files declared

## Task Context Prompts

### Context Prompt: `00161-task-1-test` — 00161-us-234-feat-sdw-run-parallel-dag-dispat — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00161-us-234-feat-sdw-run-parallel-dag-dispat". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `enableParallelDAG` is absent or `false`, the system shall dispatch exactly one task at a time with `execMode: sequential`, byte-identical to today.
- AC2: When `enableParallelDAG` holds a non-boolean value, the `sdw-config check` command shall fail naming the key.
- AC3: When `enableParallelDAG` is `true` and a wave holds tasks with pairwise disjoint files, the `task next` command shall emit one envelope per task in the wave, each bound to its own worktree.

Architectural Approach:
Add parallel DAG dispatch to `sdw-run` Step 4: when the Step 3 plan proves a wave of tasks cannot affect each other, dispatch them concurrently to multiple subagents and join (integrate) all of their work before the next wave starts. The behavior is gated by a new top-level config key `enableParallelDAG` (boolean, default `false`); an absent or `false` key preserves today's sequential behavior exactly.

Test Plan:
`enableParallelDAG: "yes"` in config: `sdw-config check` exits non-zero naming `enableParallelDAG`, and no run starts.
```

### Context Prompt: `00161-task-1-impl` — 00161-us-234-feat-sdw-run-parallel-dag-dispat — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00161-us-234-feat-sdw-run-parallel-dag-dispat". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `enableParallelDAG` is absent or `false`, the system shall dispatch exactly one task at a time with `execMode: sequential`, byte-identical to today.
- AC2: When `enableParallelDAG` holds a non-boolean value, the `sdw-config check` command shall fail naming the key.
- AC3: When `enableParallelDAG` is `true` and a wave holds tasks with pairwise disjoint files, the `task next` command shall emit one envelope per task in the wave, each bound to its own worktree.

Architectural Approach:
Add parallel DAG dispatch to `sdw-run` Step 4: when the Step 3 plan proves a wave of tasks cannot affect each other, dispatch them concurrently to multiple subagents and join (integrate) all of their work before the next wave starts. The behavior is gated by a new top-level config key `enableParallelDAG` (boolean, default `false`); an absent or `false` key preserves today's sequential behavior exactly.

Test Plan:
`enableParallelDAG: "yes"` in config: `sdw-config check` exits non-zero naming `enableParallelDAG`, and no run starts.
```

### Context Prompt: `00161-task-2-test` — 00161-us-234-feat-sdw-run-parallel-dag-dispat — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00161-us-234-feat-sdw-run-parallel-dag-dispat". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall never co-dispatch tasks whose `targetFiles` overlap, whose dependencies relate them, or that form a test/impl pair.
- AC5: When `task finish` runs for a wave task, the system shall accept any active wave task, reject non-active ids, and serialize cherry-pick integration plus checkpoint tagging in deterministic order; a conflict shall halt preserving the worktree.
- AC6: When a turbo run records `enableParallelDAG: true`, the Step 4 dispatcher shall still execute the single synthetic task sequentially.

Architectural Approach:
Add parallel DAG dispatch to `sdw-run` Step 4: when the Step 3 plan proves a wave of tasks cannot affect each other, dispatch them concurrently to multiple subagents and join (integrate) all of their work before the next wave starts. The behavior is gated by a new top-level config key `enableParallelDAG` (boolean, default `false`); an absent or `false` key preserves today's sequential behavior exactly.

Test Plan:
`enableParallelDAG: "yes"` in config: `sdw-config check` exits non-zero naming `enableParallelDAG`, and no run starts.
```

### Context Prompt: `00161-task-2-impl` — 00161-us-234-feat-sdw-run-parallel-dag-dispat — Workflows & Integration

```markdown
You are implementing Task 2 for "00161-us-234-feat-sdw-run-parallel-dag-dispat". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The system shall never co-dispatch tasks whose `targetFiles` overlap, whose dependencies relate them, or that form a test/impl pair.
- AC5: When `task finish` runs for a wave task, the system shall accept any active wave task, reject non-active ids, and serialize cherry-pick integration plus checkpoint tagging in deterministic order; a conflict shall halt preserving the worktree.
- AC6: When a turbo run records `enableParallelDAG: true`, the Step 4 dispatcher shall still execute the single synthetic task sequentially.

Architectural Approach:
Add parallel DAG dispatch to `sdw-run` Step 4: when the Step 3 plan proves a wave of tasks cannot affect each other, dispatch them concurrently to multiple subagents and join (integrate) all of their work before the next wave starts. The behavior is gated by a new top-level config key `enableParallelDAG` (boolean, default `false`); an absent or `false` key preserves today's sequential behavior exactly.

Test Plan:
`enableParallelDAG: "yes"` in config: `sdw-config check` exits non-zero naming `enableParallelDAG`, and no run starts.
```

### Context Prompt: `00161-task-3-test` — 00161-us-234-feat-sdw-run-parallel-dag-dispat — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00161-us-234-feat-sdw-run-parallel-dag-dispat". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: When a run resumes, the system shall preserve the recorded parallel setting and any in-flight wave, and `dag preview --json` shall report resolved `execMode`, waves, and per-task `parallelizable` flags.
- AC8: When a run executes under `--sandbox` with `enableParallelDAG: true`, the Step 4 dispatcher shall dispatch sequentially (`execMode: sequential`, reason `sandbox`) exactly as when the key is `false`.
- AC9: When `enableParallelDAG` is `true` and no scope forbids worktrees, the run shall record worktrees effective with source `parallel-dag` and dispatch each parallel task inside its own worktree; parallel dispatch shall never occur in the primary tree.

Architectural Approach:
Add parallel DAG dispatch to `sdw-run` Step 4: when the Step 3 plan proves a wave of tasks cannot affect each other, dispatch them concurrently to multiple subagents and join (integrate) all of their work before the next wave starts. The behavior is gated by a new top-level config key `enableParallelDAG` (boolean, default `false`); an absent or `false` key preserves today's sequential behavior exactly.

Test Plan:
`enableParallelDAG: "yes"` in config: `sdw-config check` exits non-zero naming `enableParallelDAG`, and no run starts.
```

### Context Prompt: `00161-task-3-impl` — 00161-us-234-feat-sdw-run-parallel-dag-dispat — Task 3

```markdown
You are implementing Task 3 for "00161-us-234-feat-sdw-run-parallel-dag-dispat". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC7: When a run resumes, the system shall preserve the recorded parallel setting and any in-flight wave, and `dag preview --json` shall report resolved `execMode`, waves, and per-task `parallelizable` flags.
- AC8: When a run executes under `--sandbox` with `enableParallelDAG: true`, the Step 4 dispatcher shall dispatch sequentially (`execMode: sequential`, reason `sandbox`) exactly as when the key is `false`.
- AC9: When `enableParallelDAG` is `true` and no scope forbids worktrees, the run shall record worktrees effective with source `parallel-dag` and dispatch each parallel task inside its own worktree; parallel dispatch shall never occur in the primary tree.

Architectural Approach:
Add parallel DAG dispatch to `sdw-run` Step 4: when the Step 3 plan proves a wave of tasks cannot affect each other, dispatch them concurrently to multiple subagents and join (integrate) all of their work before the next wave starts. The behavior is gated by a new top-level config key `enableParallelDAG` (boolean, default `false`); an absent or `false` key preserves today's sequential behavior exactly.

Test Plan:
`enableParallelDAG: "yes"` in config: `sdw-config check` exits non-zero naming `enableParallelDAG`, and no run starts.
```

### Context Prompt: `00161-task-4-test` — 00161-us-234-feat-sdw-run-parallel-dag-dispat — Test Authoring (Task 4)

```markdown
You are authoring tests for Task 4 of "00161-us-234-feat-sdw-run-parallel-dag-dispat". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC10: When `enableParallelDAG` is `true` but worktrees are not effective (explicit `--no-worktrees`, sandbox, turbo, non-git workspace) or worktree creation fails, the system shall fall back to sequential dispatch and name the fallback reason on the run/dry-run console, `dag preview` text and `--json`, the Step 3 artifact, `status`, and the next dispatch output.
- AC11: When `enableParallelDAG` is `true` and the spec has fewer ACs than resolved `parallelDagMinAcs` (default 6), the planner shall skip parallel calculation, record `execMode: sequential` with reason `small-work`, mark every task `parallelizable: false`, and announce the fallback on the AC10 surfaces; at the threshold it shall evaluate normally, and a changed `parallelDagMinAcs` shall move the boundary without code change.
- AC12: When `parallelDagMinAcs` holds a non-integer or negative value, the `sdw-config check` command shall fail naming the key; when the key is absent, the resolved threshold shall be 6.

Architectural Approach:
Add parallel DAG dispatch to `sdw-run` Step 4: when the Step 3 plan proves a wave of tasks cannot affect each other, dispatch them concurrently to multiple subagents and join (integrate) all of their work before the next wave starts. The behavior is gated by a new top-level config key `enableParallelDAG` (boolean, default `false`); an absent or `false` key preserves today's sequential behavior exactly.

Test Plan:
`enableParallelDAG: "yes"` in config: `sdw-config check` exits non-zero naming `enableParallelDAG`, and no run starts.
```

### Context Prompt: `00161-task-4-impl` — 00161-us-234-feat-sdw-run-parallel-dag-dispat — Task 4

```markdown
You are implementing Task 4 for "00161-us-234-feat-sdw-run-parallel-dag-dispat". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC10: When `enableParallelDAG` is `true` but worktrees are not effective (explicit `--no-worktrees`, sandbox, turbo, non-git workspace) or worktree creation fails, the system shall fall back to sequential dispatch and name the fallback reason on the run/dry-run console, `dag preview` text and `--json`, the Step 3 artifact, `status`, and the next dispatch output.
- AC11: When `enableParallelDAG` is `true` and the spec has fewer ACs than resolved `parallelDagMinAcs` (default 6), the planner shall skip parallel calculation, record `execMode: sequential` with reason `small-work`, mark every task `parallelizable: false`, and announce the fallback on the AC10 surfaces; at the threshold it shall evaluate normally, and a changed `parallelDagMinAcs` shall move the boundary without code change.
- AC12: When `parallelDagMinAcs` holds a non-integer or negative value, the `sdw-config check` command shall fail naming the key; when the key is absent, the resolved threshold shall be 6.

Architectural Approach:
Add parallel DAG dispatch to `sdw-run` Step 4: when the Step 3 plan proves a wave of tasks cannot affect each other, dispatch them concurrently to multiple subagents and join (integrate) all of their work before the next wave starts. The behavior is gated by a new top-level config key `enableParallelDAG` (boolean, default `false`); an absent or `false` key preserves today's sequential behavior exactly.

Test Plan:
`enableParallelDAG: "yes"` in config: `sdw-config check` exits non-zero naming `enableParallelDAG`, and no run starts.
```

