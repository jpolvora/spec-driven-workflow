# Area — llm-judge-conformance-scoring
<!-- sdw-constitution:managed area:llm-judge-conformance-scoring -->
## Current state

Replace the static evidence-count conformance score formula in sdw-orch Step 5 (score_evaluator.cjs: round(verifiedAcs/totalAcs*10)) with an LLM-judge assessment. The judge runs in its own fenced context containing only the spec acceptance criteria and the generated code diff, never cumulative transcripts. Judge model selection is fully configurable and optional: model name, provider, effort, and API endpoint, all defaulting to the current agent model instance. Include a configurable criticity level from permissive to strict to perfectionist. The judge emits a deterministic 0-10 score plus per-AC verdicts with evidence references. Keep fail-closed behavior (0 ACs scores 0) and the existing scoreMin threshold gate.

### Design Intent

Static evidence counting measures traceability, not correctness: it cannot tell whether the generated code actually satisfies an acceptance criterion. An LLM judge comparing the spec against the generated diff assesses semantic conformance directly. Judge bias is contained by fencing its context to criteria plus diff (never cumulative transcripts), by requiring per-AC verdicts with evidence references that humans and downstream steps can audit, and by making criticity configurable so consumers choose their strictness.

## Delivered by

| Prefix | Slug |
|---|---|
| 00027 | 00027-llm-judge-conformance-scoring |
<!-- /sdw-constitution:managed -->
