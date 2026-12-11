# Area — scm-provider-selection
<!-- sdw-constitution:managed area:scm-provider-selection -->
## Current state

SCM integration in SDW is currently implicit and permissive. `.sdw/config.json` carries a single `scmCodeReviewEnabled` boolean, `skills/sdw-spec/scripts/scm_provider_contract.cjs` exposes a `createScmProvider(providerName)` factory that accepts several aliases (`gh`, `az`, `azure-devops`, `azure_devops`), and `sdw-orch` step 8 enables PR polling from the boolean alone. Nothing prevents an agent from reaching for whichever CLI happens to exist on the machine, and nothing declares which SCM the operator actually wants to use.

This specification introduces the explicit provider selector `scmProvider` in `.sdw/config.json`:

```json
{
  "scmProvider": "none",
  "scmCodeReviewEnabled": false
}
```

- `none` (default): SCM integration is disabled. Every SCM-dependent operation is skipped or ignored where applicable, and the skip is reported to the user. The workflow proceeds with local-only behavior; no CLI is probed for execution beyond the capability report.
- `ado`: only the Azure DevOps implementation of the unified SCM contract is used, exclusively through the `az` CLI — importing and fetching issues/user stories (`az boards`) and polling pull request review comments (`az repos`). The `gh` CLI is never invoked.
- `github`: only the GitHub implementation is used, exclusively through the `gh` CLI — importing and loading specifications from issues and querying pull request results. The `az` CLI is never invoked.

The orchestrator (`sdw-orch`) resolves the provider at run start, honors it in step 8 PR/review polling, and records the resolution in run state. Preconditions are checked before any SCM call: the CLI must be installed and authenticated. When the configured provider is unavailable, the system reports an actionable error to the user and never installs, authenticates, reconfigures, auto-replaces, or auto-fixes anything, and never falls back to the other provider.

### Design Intent

Make SCM usage explicit, deterministic, and boring: one key selects exactly one provider, one CLI per provider, and absence of a working provider degrades into a reported skip instead of improvisation. The safe default `none` means existing consumers and public clones never trigger credentialed CLI calls, while the strict one-provider rule removes ambiguity about which story tracker or PR system is authoritative. Capability checks are report-only by design — resolving environment problems is the operator's decision, not the agent's.

## Delivered by

| Prefix | Slug |
|---|---|
| 00012 | 00012-scm-provider-selection |
<!-- /sdw-constitution:managed -->
