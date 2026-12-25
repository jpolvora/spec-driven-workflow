---
id: "385"
slug: 00385-us-385-feat-sdw-security-checks-sdw-shi
title: "feat(sdw-security-checks,sdw-ship-pr,sdw-run): add privacy redaction and commit/push/PR leak gates"
source: github
sourceIssue: 385
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/385
type: feature
status: implemented
specDate: 2026-12-25
---
# feat(sdw-security-checks,sdw-ship-pr,sdw-run): add privacy redaction and commit/push/PR leak gates

Goal: Extend sdw-security-checks from a pre-commit credential regex scanner into a layered secrets and privacy gate that covers commits, push, branch diffs, PR metadata, and public-repo policy, with shared redaction across all outputs.
Why: The current scanner covers only a narrow set of credential patterns and sensitive filenames over the worktree or staged diff. It does not implement the PII patterns documented in its own catalog, does not detect developer-machine details such as absolute home paths, hostnames, usernames, git identity, or private IPs, does not scan branch history, commit metadata, branch names, or PR titles/bodies before push or PR creation, and has no public-repository visibility policy. Tracked .sdw/state artifacts already carry absolute machine paths, showing the gap is live rather than theoretical.
User-visible change: When security checks are enabled, blocking secret or privacy findings stop commits, pushes, and PR creation/update, including findings in existing branch commits, commit metadata, and PR title/body. Public repositories apply stricter blocking rules for personal identifiers and local-machine paths. Reports, logs, state artifacts, and generated PR bodies redact raw secrets and private values.
Scope: Scanner rule families for machine details, PII, and expanded credential stores; scanner modes for branch ranges, commit metadata, and PR metadata; shared redaction; sdw-ship-pr push/PR gates and public-repo policy; state artifact path normalization; docs, schema, and tests.
Out of scope: Revoking leaked keys automatically; rewriting repository history; provider push protection; third-party binaries such as gitleaks or trufflehog; scanning compiled or archived binaries.
Human-owned decisions: Existing tracked state artifacts containing absolute local paths (untrack vs history rewrite); whether to reuse securityChecksEnabled or add a separate privacyChecksEnabled/policy key; default blocking severity for PII versus machine details on private versus public repositories.

## Description

Implementation and lifecycle specification for feat(sdw-security-checks,sdw-ship-pr,sdw-run): add privacy redaction and commit/push/PR leak gates.

### Design Intent

Harden the existing deterministic, zero-dependency scanner contract instead of adding a parallel skill. Keep one rule catalog, one shared redaction path, fail-closed execution semantics, and one gate wiring shared by sdw-run and sdw-ship-pr. Make public-repo strictness derive from provider-observed visibility to avoid duplicate consumer configuration.

## Implementation Plan

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

### Steps

1. Extend the scanner rule families in skills/sdw-security-checks/scripts/sdw_security_checks.cjs for machine details (POSIX and Windows absolute home paths, hostnames, usernames, local git identity, private IPs, MAC addresses), PII (email, phone, CPF/CNPJ, credit-card Luhn), and expanded credential patterns and files (.npmrc, .netrc, .pypirc, kubeconfig, Terraform state, service-account JSON, npm/PyPI/GCP/Azure tokens) while preserving the allowlist pragma and existing exit-code contract.
   Done when: Fixture tests show each new rule family produces structured findings with file, line, type, and severity, and no raw value appears in output.
2. Add scanner modes for branch ranges and metadata: --base <ref>, --range <base..head>, commit message and author/committer scanning, branch name, staged/worktree coverage, and PR title/body input, with fail-closed behavior preserved.
   Done when: Scanner tests cover commits already present on a branch, commit metadata, deleted-path history in the range, PR metadata, and scanner failure exit code 2.
3. Wire a shared redaction helper through the scanner, sdw-code-review hunks, sdw-ship-pr logs and PR body generation, and run-state findings so raw secrets and private values are never emitted.
   Done when: Tests assert raw secret, email, and home-path values are absent from human output, JSON output, logs, state files, and PR bodies.
4. Add pre-push and pre-PR gates in skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs that inspect the branch range, commit metadata, branch name, and PR title/body before push and before PR create or update; resolve repository visibility through the configured SCM contract and enforce a stricter public-repo policy.
   Done when: Ship-pr tests prove a planted leak in branch history, commit metadata, or PR body blocks push/PR, public visibility triggers stricter policy, and private-repo behavior follows the configured policy.
5. Normalize machine-specific paths written into run-state artifacts and prompts (project-relative or {projectRoot}-style tokens), scan tracked state artifacts during project scans, and document remediation guidance for existing committed artifacts without modifying past commits.
   Done when: New state artifacts contain no absolute developer paths; repository scan reports existing absolute-path artifacts; remediation documentation is present.
6. Update SKILL.md, pattern_catalog.md, integration_contract.md, config schema/reference if a key is added, README, FEATURES, and docs site copy; fix the ship_protocol default for securityChecksEnabled to match the schema; add tests and regenerate docs/index.html with node scripts/build-site.cjs.
   Done when: Targeted tests, npm test, sdw-config check, sdw-rules doctor, and the site build/tests pass, and the documented default matches the schema.

Exact files and symbols: skills/sdw-security-checks/scripts/sdw_security_checks.cjs, skills/sdw-security-checks/SKILL.md, skills/sdw-security-checks/references/pattern_catalog.md, skills/sdw-security-checks/references/integration_contract.md, skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs, skills/sdw-ship-pr/references/ship_protocol.md, skills/sdw-run/scripts/state_manager.cjs, skills/sdw-code-review/scripts/sdw_code_review.cjs, tests/sdw_security_checks.test.cjs, tests/sdw_ship_pr.test.cjs

### Acceptance Criteria

- AC1: The scanner shall detect developer-machine details including absolute home paths, hostnames, usernames, local git identities, private IP addresses, and MAC addresses as structured findings.
- AC2: The scanner shall implement the PII patterns documented in pattern_catalog.md and expanded credential file and token patterns including common package-manager, cloud, and cluster credential stores.
- AC3: The scanner shall support branch-range and metadata scanning covering added lines across branch commits, commit messages, author and committer metadata, branch names, and PR title/body input.
- AC4: The sdw-ship-pr skill shall run the privacy and secret gate against the branch range, metadata, and PR title/body before push and before PR creation or update, blocking on findings that meet the configured policy.
- AC5: When the SCM provider reports a public repository, the system shall enforce stricter blocking rules for personal identifiers, absolute local paths, and PII without requiring separate consumer configuration.
- AC6: The system shall redact raw secret and private values from all reports, logs, state artifacts, and generated PR bodies, exposing only file, line, type, and severity in findings.
- AC7: The system shall write run-state artifacts and prompts using project-relative or {projectRoot}-style tokens instead of absolute developer-machine paths.
- AC8: The implementation shall preserve existing default-off behavior for consumers that have not enabled security checks and shall keep scanner execution failures fail-closed.
- AC9: The system shall keep documentation and schema defaults aligned on the securityChecksEnabled default and describe the new privacy rules, modes, and public-repo policy.

## Invariants & Edge Cases

- Producers: sdw-security-checks scanner produces findings; sdw-run and sdw-ship-pr invoke the gate; state_manager writes run-state artifacts; sdw-code-review generates hunk excerpts.
- Consumers: sdw-run commit gates, sdw-ship-pr push and PR gates, sdw-code-review reports, run-state evidence, and PR bodies consume scanner output and redaction.
- Ordering keys: scans run before commit, push, and PR create/update; PR metadata is scanned before it is sent; state artifacts are scanned after generation and before tracking.
- Legacy data: existing committed artifacts with absolute paths or PII are detected and reported but never rewritten or deleted automatically; existing allowlist pragma behavior remains valid.
- Multi-attempt and failure-after-success sequences: scanner execution failure stays fail-closed; redaction failures must not leak raw values; a blocked push or PR leaves branch state intact for remediation.

### Negative scenarios

- If a secret or personal detail present in an earlier commit on the branch passes the pre-push gate, branch-range coverage is incomplete.
- If a PR body or generated log emits an unredacted email, token, or absolute home path, redaction coverage is incomplete.
- If a public repository accepts personal email or absolute home paths under private-repo rules, the visibility policy failed.
- If a scanner error is treated as a clean result, fail-closed semantics failed.
- If consumers with security checks disabled begin blocking after this change, compatibility with the default-off configuration failed.

### Validation commands

- node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<spec>.md
- node skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan --json --root <fixture>
- node --test tests/sdw_security_checks.test.cjs
- node --test tests/sdw_ship_pr.test.cjs
- node skills/sdw-config/scripts/sdw_config.cjs check
- node skills/sdw-rules/scripts/sdw_rules.cjs doctor
- node scripts/build-site.cjs
- node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs
- npm test

## Out of Scope

| Feature | Reason |
|---------|--------|
| Revoking leaked keys automatically; rewriting repository history; provider push protection; third-party binaries such as gitleaks or trufflehog; scanning compiled or archived binaries. | Scope is bounded to this issue |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Dual-layer reuse | Reuse the existing two-layer spec format | One shared format avoids rework after import | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic command execution logs and structured console progress reports.
- Non-zero exit codes returned upon validation or verification failures.

### Negative & Failing Test Scenarios

- If a secret or personal detail present in an earlier commit on the branch passes the pre-push gate, branch-range coverage is incomplete.
- If a PR body or generated log emits an unredacted email, token, or absolute home path, redaction coverage is incomplete.
- If a public repository accepts personal email or absolute home paths under private-repo rules, the visibility policy failed.
- If a scanner error is treated as a clean result, fail-closed semantics failed.
- If consumers with security checks disabled begin blocking after this change, compatibility with the default-off configuration failed.

## Memory Reconciliation

- Consulted: the existing dual-layer spec authoring standard in skills/sdw-spec/scripts/validate_spec.cjs.
- Fixed by this spec: n/a because this body is a newly authored SCM issue.
- Not fixed: n/a because no defect is asserted by this issue body.
