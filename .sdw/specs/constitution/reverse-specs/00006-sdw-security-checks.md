---
id: "00006"
slug: "00006-sdw-security-checks"
title: "sdw-security-checks reverse specification"
source: "local"
status: "draft"
specDate: "2026-12-18"
type: "feature"
---
# sdw-security-checks reverse specification

`sdw-security-checks` is a deterministic, standard-library-only pre-commit scanner for
secrets, credentials, and PII, run before delivery and review-fix commits when enabled.

- Configuration reads `securityChecksEnabled` from `.sdw/config.json` (default `false`);
while disabled, automated gates bypass the scan, and manual audits still run at any
time.
- `scan` inventories the working tree ignore-aware, excluding `node_modules` and `.git`;
`scan --staged` scans only added lines of the staged diff; `--json` emits a
machine-readable report.
- Exit `0` means clean or warnings only and the commit may proceed; exit `1` reports
blocking findings; exit `2` is a scanner failure that fails closed and blocks the
commit.
- HIGH findings block commits: private keys, AWS access keys, GitHub and Slack tokens,
`sk-...` API keys, database connection strings with passwords, and unencrypted
sensitive files such as `.env`, `credentials.json`, and `id_rsa`.
- MEDIUM findings are advisory warnings, covering bearer tokens and `.pem`/`.key`
certificate files, and block only when `--fail-on medium` is specified.
- Gitignore advisories flag tracked or untracked repositories missing recommended
patterns for `.env`, `*.pem`, and `credentials.json`.
- Reports name file path, line number, pattern type, and severity without exposing raw
secret values.
- Legitimate false positives in fixtures or examples carry a `# pragma: allowlist
secret` suppression on the line; hardcoded secrets are replaced with environment
variables or configuration references, and an operator bypass via `--skip-security` is
recorded in run state.

Goal: `sdw-security-checks` is a deterministic, standard-library-only pre-commit scanner for

Why: The Product Constitution records the current behavior of sdw-security-checks.

User-visible change: `sdw-security-checks` is a deterministic, standard-library-only pre-commit scanner for

Scope: Current-state behavior recorded in the Product Constitution for sdw-security-checks.

Out of scope: Superseded behavior, history, and implementation details not recorded in the Product Constitution.

Human-owned decisions: The Product Constitution for sdw-security-checks is the current-state source of truth.

## Implementation Plan

Provenance: experimentally generated from the Product Constitution.

### Design Intent

Establish a self-contained current-state specification for sdw-security-checks that a builder can use without the original material.

### Steps

1. Preserve the current-state behavior recorded in this specification as the acceptance target for a builder.
   Done when: the delivered behavior matches the current-state description and acceptance criteria.
2. Have a builder produce the recorded behavior as a separate deliverable, keeping this specification's acceptance criteria satisfied.
   Done when: the acceptance criteria and negative scenarios pass.
3. Keep the generated specification authoring-valid through validation.
   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` reports PASS.

Exact files and symbols:
- `skills/sdw-spec/scripts/validate_spec.cjs`

### Acceptance criteria

- When the `sdw-security-checks` skill is loaded, the system shall output "sdw-security-checks loaded."
- The system shall support an optional `securityChecksEnabled` boolean property in `.sdw/config.json` that defaults to `false`.
- If `securityChecksEnabled` holds a non-boolean value, then the system shall fail configuration validation with a non-zero exit code.
- While `securityChecksEnabled` is `false`, the system shall skip the pre-commit security gate without interrupting the workflow.
- When the orchestrator creates a review-fix commit while `securityChecksEnabled` is `true`, the system shall run the leak scan before staging or committing.
- If the leak scan reports HIGH severity findings, then the system shall block the commit and return a non-zero exit code.
- If the leak scanner cannot execute, then the system shall block the commit instead of reporting a clean result.
- When the leak scan reports MEDIUM severity findings, the system shall print them as warnings and allow the commit.
- The system shall implement the scanner using Node.js 22 standard library modules only, excluding external binaries such as ripgrep.
- Where `--skip-security` is supplied to the orchestrator, the system shall bypass the pre-commit security gate and record the bypass in the run state file.
- The system shall report each finding with file path, line number, pattern type, and severity without printing raw secret values.
- The system shall provide reference documentation cataloging secret patterns, sensitive file types, PII patterns, and the `allowlist secret` suppression pragma.
- Where the scan runs in staged mode, the system shall restrict detection to content staged for commit.
- The system shall register the `securityChecksEnabled` key in `.sdw/config.schema.json` and the configuration reference documentation.
- Where `--json` is supplied to the scanner, the system shall emit a machine-readable report of findings and exit status.
- Where the tracked repository omits recommended secret ignore patterns from `.gitignore`, the system shall emit advisory warnings without blocking.

### Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Business rules

- Security scans fail closed on detected secrets or leaks and name the offending file without printing secret values. Disabled security checks skip scanning and report the skip without changing unrelated workflow behavior. Scans respect git-tracked and explicitly configured paths inside the project root.

### Features / behavior

- Provides a deterministic standard-library-only pre-commit scanner for secrets and sensitive leaks. Runs as a configurable gate before task acceptance or delivery.

### Data & state

- Scans staged diffs and repository paths in memory; persists no security findings state, and honors `securityChecksEnabled` in `.sdw/config.json`.

### Configuration

- `securityChecksEnabled` boolean in `.sdw/config.json`; `--skip-security` bypasses the gate for an explicit run.

### Interfaces

- `node skills/sdw-security-checks/scripts/sdw_security_checks.cjs` CLI used by the sdw-run security gate.

### Constraints

- Node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies. Scanning never transmits repository contents off the machine.

### Vocabulary

- **Security check**: deterministic pre-commit scan for secrets and leaks.
- **Security gate**: refusal path that blocks acceptance or delivery when checks fail.

### Acceptance Criteria

- AC1: When the `sdw-security-checks` skill is loaded, the system shall output "sdw-security-checks loaded.".
- AC2: The system shall support an optional `securityChecksEnabled` boolean property in `.sdw/config.json` that defaults to `false`.
- AC3: If `securityChecksEnabled` holds a non-boolean value, then the system shall fail configuration validation with a non-zero exit code.
- AC4: While `securityChecksEnabled` is `false`, the system shall skip the pre-commit security gate without interrupting the workflow.
- AC5: When the orchestrator creates a review-fix commit while `securityChecksEnabled` is `true`, the system shall run the leak scan before staging or committing.
- AC6: If the leak scan reports HIGH severity findings, then the system shall block the commit and return a non-zero exit code.
- AC7: If the leak scanner cannot execute, then the system shall block the commit instead of reporting a clean result.
- AC8: When the leak scan reports MEDIUM severity findings, the system shall print them as warnings and allow the commit.
- AC9: The system shall implement the scanner using Node.js 22 standard library modules only, excluding external binaries such as ripgrep.
- AC10: Where `--skip-security` is supplied to the orchestrator, the system shall bypass the pre-commit security gate and record the bypass in the run state file.
- AC11: The system shall report each finding with file path, line number, pattern type, and severity without printing raw secret values.
- AC12: The system shall provide reference documentation cataloging secret patterns, sensitive file types, PII patterns, and the `allowlist secret` suppression pragma.
- AC13: Where the scan runs in staged mode, the system shall restrict detection to content staged for commit.
- AC14: The system shall register the `securityChecksEnabled` key in `.sdw/config.schema.json` and the configuration reference documentation.
- AC15: Where `--json` is supplied to the scanner, the system shall emit a machine-readable report of findings and exit status.
- AC16: Where the tracked repository omits recommended secret ignore patterns from `.gitignore`, the system shall emit advisory warnings without blocking.
- AC17: The sdw-security-checks system shall security scans fail closed on detected secrets or leaks and name the offending file without printing secret values. Disabled security checks skip scanning and report the skip without changing unrelated workflow behavior. Scans respect git-tracked and explicitly configured paths inside the project root.
- AC18: The sdw-security-checks system shall provides a deterministic standard-library-only pre-commit scanner for secrets and sensitive leaks. Runs as a configurable gate before task acceptance or delivery.
- AC19: The sdw-security-checks system shall scans staged diffs and repository paths in memory; persists no security findings state, and honors `securityChecksEnabled` in `.sdw/config.json`.
- AC20: The sdw-security-checks system shall `securityChecksEnabled` boolean in `.sdw/config.json`; `--skip-security` bypasses the gate for an explicit run.
- AC21: The sdw-security-checks system shall `node skills/sdw-security-checks/scripts/sdw_security_checks.cjs` CLI used by the sdw-run security gate.
- AC22: The sdw-security-checks system shall node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies. Scanning never transmits repository contents off the machine.
- AC23: The sdw-security-checks system shall security check: deterministic pre-commit scan for secrets and leaks.
- AC24: The sdw-security-checks system shall security gate: refusal path that blocks acceptance or delivery when checks fail.
- AC25: The sdw-security-checks system shall current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- AC26: The sdw-security-checks system shall binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Invariants & Edge Cases

- Producers: the reverse-specs command generates this file from the Product Constitution bundle alone.
- Consumers: human experimenters reading the generated specifications.
- Ordering keys: router area order determines local numbering, with the project architecture specification first when present.
- Legacy data: summary-only constitution bundles still convert, with missing detail marked as gaps.
- Multi-attempt sequences: a repeated run without the force flag refuses untouched, and forced regeneration swaps only after successful generation.

### Negative scenarios

- A broken constitution link is reported as a gap and conversion continues from the readable remainder.
- A non-empty output directory without the force flag is refused untouched.
- A generated specification that fails authoring validation aborts before the output directory swap.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
