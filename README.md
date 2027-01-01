# Spec-Driven Workflow (SDW)

[![Website](https://img.shields.io/badge/Website-jpolvora.github.io-00a8e8)](https://jpolvora.github.io/spec-driven-workflow/)
[![Version](https://img.shields.io/badge/Version-v0.32.0-2563eb)](https://github.com/jpolvora/spec-driven-workflow/releases/tag/v0.32.0)
[![Agentic Code Review](https://github.com/jpolvora/spec-driven-workflow/actions/workflows/agentic-code-review.yml/badge.svg)](https://github.com/jpolvora/spec-driven-workflow/actions/workflows/agentic-code-review.yml)
[![Node](https://img.shields.io/badge/Node-22.20%2B-339933)](package.json)

> **Spec in. Verified PR out.** A deterministic, zero-dependency framework for spec-driven development with AI coding agents. Every specification moves through an 8-step `sdw-run` pipeline where named gates decide whether work advances.

**[Product Website](https://jpolvora.github.io/spec-driven-workflow/)** · **[Constitution](https://jpolvora.github.io/spec-driven-workflow/constitution.html)** · **[Release v0.32.0](https://github.com/jpolvora/spec-driven-workflow/releases/tag/v0.32.0)** · **[Features](FEATURES.md)** · **[Glossary](GLOSSARY.md)** · **[Changelog](CHANGELOG.md)**

| At a glance | |
|---|---|
| Version | **v0.32.0** ([package.json](package.json)) |
| Skills | **20** `sdw-*` skills, installable with `npx skills` |
| Pipeline | `sdw-run`: 8 gated steps (explicit `--turbo` short path for small fixes) |
| Quality gate | Per-criterion conformance score (default minimum **9/10**) + code review |
| Runtime | Zero runtime dependencies; **Node.js 22.20+** standard library only |
| SCM | GitHub or Azure DevOps (or `none` for local-only) |
| Agents | OpenCode, Claude Code, Cursor, Codex, Antigravity, dsh |

---

## Quickstart

Requires **Node.js 22.20 or later**. Run from your project root:

```bash
# Project scope (recommended): installs the 20 sdw-* skills into ./.agents/skills/
npx skills add jpolvora/spec-driven-workflow --all

# Global scope (user-level across all projects); use $HOME/.agents/skills/
# for the commands below instead of .agents/skills/
npx skills add jpolvora/spec-driven-workflow -g --all

# Initialize the .sdw/ workspace (project-scope commands; for a global
# install use the $HOME/.agents/skills/ equivalents, e.g.
# node $HOME/.agents/skills/sdw-config/scripts/sdw_config.cjs init)
node .agents/skills/sdw-config/scripts/sdw_config.cjs init

# Optional: route skills at session start (read-only plan; apply only after
# confirmation; skipping is supported)
node .agents/skills/sdw-config/scripts/sdw_config.cjs autoload-plan

# Verify installation and workspace health
node .agents/skills/sdw-doctor/scripts/sdw_doctor.cjs check
```

`sdw-config init` creates `.sdw/config.json` (persisting the detected `skillsRoot` for project-local installs; global installs omit `skillsRoot` and auto-detect `$HOME/.agents/skills/` at runtime, so no absolute path is committed), `.sdw/config.schema.json`, and `.sdw/directory-structure.md`, and creates `.sdw/specs/index.specs.md` when absent; existing config/schema/structure files are preserved unless `--force`, and an existing index is preserved even with `--force`. The `--all` install adds exactly the 20 discoverable `sdw-*` skills (both repository-internal skills under `.agents/skills/`, `sdw-release` and `ws-memo`, carry `metadata.internal: true` and are not exposed by default skill discovery), and it may also create optional per-agent link folders such as `.claude/skills/` (or the equivalent folder for your agent) containing links to the installed skills; those per-agent links are optional, are not a second copy of the skills, and can be removed if your agent does not use them. This repository intentionally has no committed `skills-lock.json`: `.agents/skills/` here holds repository-internal skills (`sdw-release` and `ws-memo`) rather than `npx skills add` installs, so `npx skills list` reports them as `untracked` by design.

The install does not require an audit bypass flag: skills.sh shows its audit findings (Snyk/Socket) for review, and the install proceeds; those findings flag capabilities these skills use by design (running local Node scripts, reading and writing project files).

Then create a spec in `.sdw/specs/` (via `sdw-spec`) and invoke `/sdw-run` to execute it end to end.

---

## Documentation & Resources

| Resource | Purpose |
|---|---|
| [Product Website](https://jpolvora.github.io/spec-driven-workflow/) | Interactive skill catalog, install copy buttons, and workflow overview |
| [Product Constitution](https://jpolvora.github.io/spec-driven-workflow/constitution.html) | Generated current-state rollup across all implemented specs |
| [FEATURES.md](FEATURES.md) | Full capability breakdown and architecture showcase |
| [GLOSSARY.md](GLOSSARY.md) | Authoritative vocabulary (spec, backlog, task, gate, sandbox) |
| [CHANGELOG.md](CHANGELOG.md) | Append-only delivery and release history |
| [AGENTS.md](AGENTS.md) | Contributor rules, PR checklist, and local review dry run |

---

## How It Works (8 Steps)

By default, an SDW agent investigates and proposes a plan before changing files; unattended execution runs only through an explicitly invoked skill or command.

| # | Step | What happens |
|---|---|---|
| 1 | Spec Ingestion | Turns a human spec or tracker issue into an agent-ready spec (skipped if already formatted) |
| 2 | Grilling & Refinement | Resolves decision gaps against project context and read-only `sdw-memory` hints; writes `{slug}-step-2.md` |
| 3 | DAG Planning | Decomposes scope and risks into atomic tasks (supports opt-in `enableParallelDAG`) |
| 4 | Subagent Dispatch & Implementation | Runs isolated workers (sequential default, or parallel wave worktrees) with evidence gates, affected-test selection (`--full-tests` forces the full suite), and opt-in fault injection (`verification.faultInjectionEnabled`, catalog `verification.faultInjectionCatalog`, default `.sdw/faults.json`) |
| 5 | Conformance Scoring | Fresh LLM judge scores each AC and mapped risk against the diff; below `scoreMin` (default 9/10) loops back |
| 6 | Delivery Commit | Runs secrets scan (`sdw-security-checks`) and creates a scoped commit only when gates pass |
| 7 | Code Review | `sdw-code-review` reviews the diff and delegates surgical fixes to `sdw-fixer` in a loop |
| 8 | Ship PR | `sdw-ship-pr` runs pre-PR gates, opens the PR, converges review threads, and reconciles fixed traps |

**Key guardrails:**
- **The spec is the contract:** EARS acceptance criteria in versioned files drive implementation, scoring, and review.
- **Fail-closed gates:** missing/malformed verdicts or unmapped `NS<n>`/`INV<n>` risks block delivery; `sdw-rules audit-skills` inventories skill budgets and explicit-step compliance.
- **Evidence, not claims:** `task finish` verifies schema-validated evidence and `riskEvidence` pointers against a dispatch hash baseline.
- **Lean context:** Tier 1 `SKILL.md` entrypoints stay ≤ ~150 lines (`sdw-rules` ≤ 80) with progressive disclosure.
- **Auditable runs:** step artifacts live under `.sdw/state/{slug}/{runId}/`; interrupted runs resume cleanly.
- **Queue & turbo:** `sdw-batch` queues multiple single-spec runs; explicit `sdw-run --turbo` skips Steps 3, 5, and 7 for small fixes while keeping tests, security, and Step 8 gates (review delegates to CI).

---

## Installing Skills (`npx skills`)

List all discoverable skills (**20** total: the `sdw-*` skills):

```bash
npx skills add jpolvora/spec-driven-workflow --list
```

| Skill | Purpose |
|---|---|
| `sdw-router` | Always-autoloaded front-door router dispatching prompts to the right skill |
| `sdw-config` | Initializes, syncs, and validates `.sdw/` (`init`, `sync`, `check`, `parse`) |
| `sdw-cleanup` | Working-tree hygiene scan with confirmed, reversible cleanup of disposable artifacts, named stashes, merged branches, and worktree subtrees |
| `sdw-doctor` | Installation and workspace health checker (upstream, local, global, hybrid) |
| `sdw-spec` | Spec authoring, grilling, EARS validation, issue import/create, and index sync |
| `sdw-run` | End-to-end 8-step delivery orchestrator for one specification |
| `sdw-batch` | Multi-spec queue delegating to `sdw-run` (supports `--loop` and priority reordering) |
| `sdw-retro` | Post-run retrospective signals and improvement candidates |
| `sdw-monitor` | Read-only snapshot, watch, NDJSON, and `--until` monitor for active runs/batches |
| `sdw-yolo` | Confirmation-gated workflow-skip fast path for small ad-hoc edits |
| `sdw-rules` | Shared behavioral rules, simplicity guardrails, `doctor`, and `audit-skills` |
| `sdw-security-checks` | Pre-commit secrets, credentials, machine-path, and PII leak scanner |
| `sdw-code-review` | Standalone working-tree review and fix planning (Step 7 authority) |
| `sdw-fixer` | Shared findings intake, scoring, and surgical remediation |
| `sdw-memory` | Central knowledge wrapper (`classify`, `query`, `record`, `consolidate`) |
| `sdw-ship-pr` | Pre-PR gates, push, PR creation, review convergence, optional merge |
| `sdw-changelog` | Appends delivery records to `CHANGELOG.md` |
| `sdw-project` | Optional Product Constitution rollup (`bootstrap`, `update`, `check`) |
| `sdw-verify` | Manual ad-hoc adversarial verification of a spec against the current branch |
| `sdw-watch-verify` | Read-only parallel watcher probing merged PRs in `/tmp` and feeding `sdw-batch --loop` |

### Install options & lifecycle

```bash
# Interactive selection
npx skills add jpolvora/spec-driven-workflow

# Target specific skills or agents
npx skills add jpolvora/spec-driven-workflow -s sdw-spec,sdw-run -a opencode -y
npx skills add jpolvora/spec-driven-workflow -g -s sdw-spec,sdw-run -y

# Check, update, or remove installed skills
npx skills list           # add -g for global
npx skills check
npx skills update
npx skills remove sdw-run
```

> Contributor commands below use canonical paths (`skills/<name>/scripts/*.cjs`). Consumer installs via `npx skills` use `.agents/skills/<name>/scripts/*.cjs`.

---

## CLI Usage Reference

### Using `sdw-router`

```bash
node skills/sdw-router/scripts/sdw_router.cjs route "<prompt>" [--json]
node skills/sdw-router/scripts/sdw_router.cjs scan [--json]
node skills/sdw-router/scripts/sdw_router.cjs doctor [--json]
```

### Using `sdw-config`

```bash
node skills/sdw-config/scripts/sdw_config.cjs init [--root <path>] [--force]
# Optional session-start autoload: read-only plan (apply after confirmation; skipping is supported)
node skills/sdw-config/scripts/sdw_config.cjs autoload-plan [--root <path>] [--json]
# Next step: verify the installation with sdw-doctor check (following section)
node skills/sdw-config/scripts/sdw_config.cjs sync [--root <path>] [--json]
node skills/sdw-config/scripts/sdw_config.cjs check [--root <path>] [--models <catalogFile>] [--json]
node skills/sdw-config/scripts/sdw_config.cjs parse [--root <path>] [--json]
```

### Using `sdw-doctor`

```bash
node skills/sdw-doctor/scripts/sdw_doctor.cjs check [--json]
node skills/sdw-doctor/scripts/sdw_doctor.cjs test
```

### Using `sdw-spec`

```bash
node skills/sdw-spec/scripts/sdw_spec.cjs new "<requirements>"
node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<spec>.md
node skills/sdw-spec/scripts/sdw_spec.cjs status <slug> awaiting-approval
node skills/sdw-spec/scripts/sdw_spec.cjs sync
node skills/sdw-spec/scripts/sdw_spec.cjs list
```

### Using `sdw-run`

```bash
node skills/sdw-run/scripts/sdw_run.cjs run .sdw/specs/<spec>.md [--push] [--turbo] [--full-tests]
node skills/sdw-run/scripts/sdw_run.cjs run .sdw/specs/<spec>.md --dry-run
node skills/sdw-run/scripts/sdw_run.cjs run .sdw/specs/<spec>.md --second-pass
node skills/sdw-run/scripts/sdw_run.cjs run .sdw/specs/<spec>.md --sandbox
node skills/sdw-run/scripts/sdw_run.cjs resume [--run-id <runId>]
node skills/sdw-run/scripts/sdw_run.cjs status
```

Sandbox helpers: `sandbox list`, `sandbox report --run-id <id>`, `sandbox promote --run-id <id> [--dry-run]`, `sandbox clean --run-id <id>`.

### Using `sdw-batch`

```bash
node skills/sdw-batch/scripts/sdw_batch.cjs run <spec1.md> <spec2.md> ... [--turbo] [--loop] [--continue-on-error]
node skills/sdw-batch/scripts/sdw_batch.cjs resume [batchId] [--loop]
node skills/sdw-batch/scripts/sdw_batch.cjs status [batchId]
```

`--loop` discovers open tracker issues at each iteration boundary, imports and validates them, and reorders pending items by priority (`urgent` > `high` > `mid` > `low`).

### Using `sdw-verify` & `sdw-watch-verify`

```text
/sdw-verify .sdw/specs/<spec>.md          # read-only inspection + approved probe plan
/sdw-watch-verify [batchId]               # manual approval before filing issues (default)
/sdw-watch-verify [batchId] --auto        # automatic issue filing feeding sdw-batch --loop
```

### Using `sdw-ship-pr`, `sdw-code-review`, `sdw-fixer`, `sdw-security-checks`

```bash
# PR gates, publishing, review convergence, optional merge
node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --head <branch> --base <base> [--push] [--poll-pr] [--merge]

# Deep working-tree review and surgical fixes
node skills/sdw-code-review/scripts/sdw_code_review.cjs run [--fix] [--dry-run] [--json]

# Shared findings remediation
node skills/sdw-fixer/scripts/sdw_fixer.cjs run --findings findings.json --report result.json

# Secrets, machine-path, and PII leak scan
node skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan [--staged] [--json]
```

### Using `sdw-memory`, `sdw-retro`, `sdw-changelog`

```bash
node skills/sdw-memory/scripts/sdw_memory.cjs query "<topic>" --kind trap --limit 5 --json
node skills/sdw-memory/scripts/sdw_memory.cjs record --kind trap --title "..." --avoid "..." --action "..."
node skills/sdw-retro/scripts/retro.cjs run --transcript <path> --json
node skills/sdw-changelog/scripts/append_changelog.cjs --prompt "<intent>" --done "<work>" --result "<outcome>" --agent <id> --json
```

---

## Repository Layout

```text
spec-driven-workflow/
├── skills/          # Canonical source for all 20 product skills (installed to .agents/skills/)
├── .sdw/            # Consumer workspace template (config.json, specs/, memory/, state/)
├── docs/            # Static product website & generated constitution.html (GitHub Pages)
├── tests/           # Durable product validation suite (tests/*.test.cjs)
├── scripts/         # Repo tooling (build-site.cjs, verify_skills.cjs, append_changelog.cjs)
├── bin/             # Local agentic code review dry run
└── .github/         # CI, review, release, site-deploy workflows & branch rulesets
```

---

## Testing & Local Code Review Dry Run

```bash
nvm use                                                          # Node 22 default from .nvmrc
npm test                                                         # durable product suite (tests/*.test.cjs)
node skills/sdw-run/scripts/conformance_tests.cjs audit --check  # corpus ceiling & classification gate
node skills/sdw-rules/scripts/sdw_rules.cjs doctor               # skill budget & purity audit
node skills/sdw-rules/scripts/sdw_rules.cjs audit-skills         # duplication & explicit-step audit
npm run review:dry                                               # local agentic PR review (needs OPENCODE_API_KEY)
```

Durable regression tests live in `tests/`. Change-scoped spec conformance tests live under `tests/conformance/{specSlug}/` during a run (executed by Step 4 and `sdw-ship-pr`, never `npm test` or CI) and are promoted or retired at delivery.

---

## Versioning & Releases

- Current version: **0.32.0** ([`package.json`](package.json), mirrored in [`package-lock.json`](package-lock.json)).
- Tags follow `vMAJOR.MINOR.PATCH` and trigger [`.github/workflows/release.yml`](.github/workflows/release.yml) to validate specs, run `npm test`, verify packaging, and publish the GitHub Release.
- Branch flow: `feature/*` → `develop` → `master` (protected by [`.github/rulesets/`](.github/rulesets/)).

```bash
npm test
git tag v0.32.0
git push origin v0.32.0
```

## License & Contribution

Licensed under the ISC License; see [LICENSE](LICENSE). Maintained under the Spec-Driven Workflow initiative. See [AGENTS.md](AGENTS.md) for contributor guidelines and PR checks.
