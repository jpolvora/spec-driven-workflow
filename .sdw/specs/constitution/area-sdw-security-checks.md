# Area — sdw-security-checks
<!-- sdw-constitution:managed area:sdw-security-checks -->
<!-- sdw-constitution:agent-state area:sdw-security-checks -->
<!-- synthesized-through: 193 -->
## Current state

`sdw-security-checks` is a deterministic, standard-library-only scanner for secrets, credentials, and PII leaks. It runs automatically before delivery commits (Step 6) and review-fix commits (Step 7) when `securityChecksEnabled` is `true`, and can also be run manually at any time regardless of configuration.

The scanner inspects working-tree files (ignore-aware, excluding `node_modules` and `.git`), staged diff additions (`--staged`), commit ranges (`--range`), or pull-request metadata (`--branch-name`, `--pr-title`, `--pr-body`). Findings classify into blocking HIGH severity and advisory MEDIUM severity, upgrading machine and PII findings to HIGH on public repositories without extra configuration. Reports identify file path, line number, pattern type, and severity without ever printing raw secret values.

Neighboring areas rely on its strict exit-code boundary: `sdw-config` validates `securityChecksEnabled`, `sdw-run` invokes the scanner as a pre-commit gate and records any `--skip-security` operator bypass in run state, and `sdw-ship-pr` invokes range and metadata leak checks before pushing or opening pull requests.

## Architecture & stack

- **Binding observable contracts:** the `sdw_security_checks.cjs scan` CLI surface and flags, `securityChecksEnabled` config key, exit codes (`0`, `1`, `2`), secret-redacted finding schema, `# pragma: allowlist secret` suppression syntax, and fail-closed scanner error behavior must remain observable across rebuilds.
- Current stack choice: Node.js >=22.20.0 (replaceable); implemented using CommonJS `.cjs` modules and standard-library regex scanning over git inventories with no external binaries such as `ripgrep`.

## Business rules

- Security checks fail closed: blocking findings exit `1`, and any scanner execution failure exits `2` and blocks the commit rather than reporting clean.
- When `securityChecksEnabled` is `false`, automated workflow gates skip the scan without interrupting execution; manual scans still run.
- Reports never print raw secret values—only file path, line number, pattern type, and severity.
- On public repositories (reported by SCM or via `--visibility public` / `--public-repo`), MEDIUM machine and PII findings automatically upgrade to HIGH and block.
- Gitignore advisories warn without blocking when `.env`, `*.pem`, or `credentials.json` patterns are missing.
- Legitimate false positives in fixtures or examples may carry `# pragma: allowlist secret` on the line; emergency bypass via `--skip-security` is recorded in run state.

## Features / behavior

- **Scan scopes:** supports ignore-aware worktree scanning, optional `--exclude-state-dir` for tracked pipeline state, `--staged` added-line diff scanning, `--range <base..head>` scanning (including added-then-deleted paths) with `--metadata`, and direct scanning of branch names and PR titles/bodies.
- **HIGH severity detection:** catches private keys, AWS access keys, GitHub and Slack tokens, `sk-...` API keys, database connection strings with passwords, npm/PyPI/GCP tokens, Luhn-valid credit-card numbers, absolute home paths, and unencrypted sensitive files (`.env`, `credentials.json`, `id_rsa`, `.npmrc`, `.netrc`, `.pypirc`, kubeconfig, `*.tfstate`, service-account JSON).
- **MEDIUM severity detection:** flags bearer tokens, generic credential assignments, `.pem`/`.key` certificate files, and machine/PII details on private repositories (private IPs, MAC addresses, hostnames, usernames, local git identity, email, phone, CPF/CNPJ); blocks only with `--fail-on medium` or public-repository upgrade.
- **Machine-readable output:** `--json` emits structured findings and exit status for automated gates.

## Data & state

- Scans working-tree files, staged diffs, git ranges, and PR metadata in memory; persists no findings database.
- Reads `securityChecksEnabled` from `.sdw/config.json`; bypasses via `--skip-security` are persisted by `sdw-run` in run state.

## Configuration

- `securityChecksEnabled`: optional boolean in `.sdw/config.json` (default `false`); non-boolean values fail `sdw-config check` with a non-zero exit code.
- `--skip-security`: operator flag bypassing the orchestrator gate and recording the bypass in run state.
- `--fail-on medium`, `--visibility public`, `--public-repo`: CLI policy controls tightening advisory findings to blocking.

## Interfaces

- `node skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan [--staged] [--exclude-state-dir] [--range <base..head>] [--metadata] [--branch-name <name>] [--pr-title <title>] [--pr-body <body>] [--fail-on medium] [--visibility public] [--public-repo] [--json]`
- Exit codes: `0` (clean or warnings only), `1` (blocking findings), `2` (scanner failure, fail closed).

## Constraints

- Node.js >=22.20.0 with CommonJS `.cjs` modules and standard-library APIs only; zero external binaries or runtime npm dependencies.
- Scanning runs entirely locally and never transmits repository contents off the machine.

## Vocabulary

- **Security check**: deterministic pre-commit or pre-push scan for secrets, credentials, and PII.
- **Security gate**: fail-closed refusal path blocking commits or pushes on exit `1` or `2`.
- **Suppression pragma**: inline `# pragma: allowlist secret` marker exempting a verified false positive.

<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00009 | SDW Security Checks Skill — Configurable Pre-Commit Secrets & Leak Gate |
| 00385 | feat(sdw-security-checks,sdw-ship-pr,sdw-run): add privacy redaction and commit/push/PR leak gates |
<!-- /sdw-constitution:managed -->
