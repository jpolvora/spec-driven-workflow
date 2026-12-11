# Area — skill-evals
<!-- sdw-constitution:managed area:skill-evals -->
## Current state

SDW ships 14 product skills, each a prompt contract with steps, gates, and prohibitions, but the repository has no executable evaluation cases that describe how an agent should behave when the skill is invoked. Documentation tests verify structure; they cannot state what a correct invocation looks like.

Add a hand-authored eval file to every product skill, following the eval structure used by the sibling workflow-skills package (reference example: the ws-ship-pr eval file, validated there by its own eval validator and schema test). Each case carries a realistic prompt, the expected observable output, and three assertions an operator or harness can check. A deterministic zero-dependency validator turns the evals into a packaging gate, so a missing or malformed eval file fails the packaging verification and therefore the existing CI and release checks.

The cases stay data-only. This specification does not add an LLM runner, a scoring model, or a generator that rewrites eval files.

### Design Intent

Keep eval coverage colocated with the skill it describes, so the skill owner edits the prompt contract and its evaluation cases in one place. Reuse the proven workflow-skills shape (`skill_name`, `evals[]` with `id`, `prompt`, `expected_output`, `assertions`) instead of inventing a new format. Reject a bulk generator on purpose: the workflow-skills memory note `2026-09-18-eval-regenerator-deletes-hand-evals` records 233 lines of hand-added cases lost when its generator was rerun, so SDW authors evals by hand and validates them mechanically.

## Delivered by

| Prefix | Slug |
|---|---|
| 00086 | 00086-skill-evals |
<!-- /sdw-constitution:managed -->
