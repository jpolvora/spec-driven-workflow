# Area — sdw-security-checks
<!-- sdw-constitution:managed area:sdw-security-checks -->
## Current state

<!-- sdw-constitution:agent-state area:sdw-security-checks -->
<!-- synthesized-through: 8 -->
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
<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00009 | SDW Security Checks Skill — Configurable Pre-Commit Secrets & Leak Gate |
<!-- /sdw-constitution:managed -->
