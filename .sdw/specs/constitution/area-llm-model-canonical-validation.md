# Area — llm-model-canonical-validation
<!-- sdw-constitution:managed area:llm-model-canonical-validation -->
## Current state

`llmConfig` accepts any non-empty string as a role model. A request such as "use deepseek 41 at default effort for test and judge" is written into `.sdw/config.json` without checking that `deepseek 41` is a real model ID, so the mistake surfaces later as a silent runtime fallback to `current` or as a dispatch that cannot resolve a model.

The canonical IDs come from the active harness catalog, `opencode models` on this host, which prints one `provider/model` ID per line. `current` is a deliberate default that keeps the host agent's selected model; it must stay valid for every role and must not be looked up in the catalog.

This specification adds a canonical-name check to `sdw-config check`, keeps catalog resolution deterministic and injectable, and states the rule in `sdw-rules` so a model change request validates before it is applied.

It also makes `.sdw/config.schema.json` the single source of configuration defaults: `sdw-config init` and a new `sdw-config sync` populate every key that declares a `default`, while `check` reports absent defaulted keys as warnings and never writes.

### Design Intent

Fail at configuration time, not at dispatch time. Keep the check deterministic for tests and CI by accepting an explicit catalog, shelling out only when that input is absent, and downgrading an unavailable catalog to a warning instead of a hard failure. Never invent model aliases: report the offending value and the catalog source so the operator can pick a real ID.

Keep defaults in one place. A hand-maintained `DEFAULT_CONFIG` table drifts from the schema, so `init` and `sync` derive defaults by walking the schema and only `init --force` or `sync` write them; `check` stays read-only.

## Delivered by

| Prefix | Slug |
|---|---|
| 00088 | 00088-llm-model-canonical-validation |
<!-- /sdw-constitution:managed -->
