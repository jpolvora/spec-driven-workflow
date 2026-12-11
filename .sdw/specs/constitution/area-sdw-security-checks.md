# Area — sdw-security-checks
<!-- sdw-constitution:managed area:sdw-security-checks -->
## Current state

The SDW orchestrator creates git commits at two points in its state machine: the delivery commit (step 6) and the review-fix commit (step 7) inside the orchestrator script (canonical path `skills/sdw-orch/scripts/sdw_orch.cjs`, renamed by spec 004). Today neither path performs any secret, credential, or PII inspection, so a leak can be committed into history before the code review step ever runs.

This specification introduces `skills/sdw-security-checks/`, a new first-class SDW skill ported from the global user skill `ws-secrets-leak-review` (`$HOME/.agents/skills/ws-secrets-leak-review`). The port preserves the leak-audit methodology — high/medium/low confidence model, secret pattern catalog, sensitive file inventory, `.gitignore` advisories, and `allowlist secret` false-positive pragma — while conforming to SDW standards: three-tier progressive disclosure and Node.js 22 standard library only, with no external binary dependency such as ripgrep.

The feature is opt-in through a new optional configuration key `securityChecksEnabled` (`boolean`, default `false`) in `.sdw/config.json`. While the key is `false` the workflow behaves exactly as today. When the key is `true`, the orchestrator resolves the configuration and runs the deterministic scanner immediately before every commit it creates; HIGH findings block the commit, MEDIUM findings warn, and any scanner execution failure blocks by default (fail-closed) so a broken scan is never reported as clean. An explicit `--skip-security` flag provides an auditable operator override recorded in the run state.

### Design Intent

Concentrate all secret/leak guardrails into one reusable, deterministic gate instead of scattering prompt-level reminders across skills. Defaulting the key to `false` keeps existing consumers unaffected and avoids surprising friction, while the fail-closed semantics and `allowlist secret` pragma keep the gate trustworthy enough to enforce unconditionally wherever enabled. The stdlib-only scanner guarantees identical behavior on any machine that already has Node and git, matching the repository rule that packaged skills carry zero runtime dependencies.

## Delivered by

| Prefix | Slug |
|---|---|
| 00009 | 00009-sdw-security-checks |
<!-- /sdw-constitution:managed -->
