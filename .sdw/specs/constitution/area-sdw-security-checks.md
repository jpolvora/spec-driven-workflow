# Area — sdw-security-checks
<!-- sdw-constitution:managed area:sdw-security-checks -->
<!-- sdw-constitution:agent-state area:sdw-security-checks -->
<!-- synthesized-through: 193 -->
## Current state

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

## Acceptance criteria

- AC2: When the `sdw-security-checks` skill is loaded, the system shall output "sdw-security-checks loaded."
- AC3: The system shall support an optional `securityChecksEnabled` boolean property in `.sdw/config.json` that defaults to `false`.
- AC4: If `securityChecksEnabled` holds a non-boolean value, then the system shall fail configuration validation with a non-zero exit code.
- AC5: While `securityChecksEnabled` is `false`, the system shall skip the pre-commit security gate without interrupting the workflow.
- AC7: When the orchestrator creates a review-fix commit while `securityChecksEnabled` is `true`, the system shall run the leak scan before staging or committing.
- AC8: If the leak scan reports HIGH severity findings, then the system shall block the commit and return a non-zero exit code.
- AC9: If the leak scanner cannot execute, then the system shall block the commit instead of reporting a clean result.
- AC10: When the leak scan reports MEDIUM severity findings, the system shall print them as warnings and allow the commit.
- AC11: The system shall implement the scanner using Node.js 22.20+ standard library modules only, excluding external binaries such as ripgrep.
- AC12: Where `--skip-security` is supplied to the orchestrator, the system shall bypass the pre-commit security gate and record the bypass in the run state file.
- AC13: The system shall report each finding with file path, line number, pattern type, and severity without printing raw secret values.
- AC14: The system shall provide reference documentation cataloging secret patterns, sensitive file types, PII patterns, and the `allowlist secret` suppression pragma.
- AC15: Where the scan runs in staged mode, the system shall restrict detection to content staged for commit.
- AC16: The system shall register the `securityChecksEnabled` key in `.sdw/config.schema.json` and the configuration reference documentation.
- AC17: Where `--json` is supplied to the scanner, the system shall emit a machine-readable report of findings and exit status.
- AC18: Where the tracked repository omits recommended secret ignore patterns from `.gitignore`, the system shall emit advisory warnings without blocking.

## Architecture & stack

- Current stack choice: Node.js >=22.20.0; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

## Business rules

Security scans fail closed on detected secrets or leaks and name the offending file without printing secret values.
Disabled security checks skip scanning and report the skip without changing unrelated workflow behavior.
Scans respect git-tracked and explicitly configured paths inside the project root.

## Features / behavior

Provides a deterministic standard-library-only pre-commit scanner for secrets and sensitive leaks.
Runs as a configurable gate before task acceptance or delivery.

## Data & state

Scans staged diffs and repository paths in memory; persists no security findings state, and honors `securityChecksEnabled` in `.sdw/config.json`.

## Configuration

`securityChecksEnabled` boolean in `.sdw/config.json`; `--skip-security` bypasses the gate for an explicit run.

## Interfaces

`node skills/sdw-security-checks/scripts/sdw_security_checks.cjs` CLI used by the sdw-run security gate.

## Constraints

Node.js >=22.20.0 standard library only with zero runtime npm dependencies.
Scanning never transmits repository contents off the machine.

## Vocabulary

- **Security check**: deterministic pre-commit scan for secrets and leaks.
- **Security gate**: refusal path that blocks acceptance or delivery when checks fail.

<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00009 | SDW Security Checks Skill — Configurable Pre-Commit Secrets & Leak Gate |
| 00385 | feat(sdw-security-checks,sdw-ship-pr,sdw-run): add privacy redaction and commit/push/PR leak gates |
<!-- /sdw-constitution:managed -->
