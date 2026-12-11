# Area — repair-skill-eval-gate
<!-- sdw-constitution:managed area:repair-skill-eval-gate -->
## Current state

Spec 00086 delivered per-skill eval files, a deterministic validator, and a packaging gate, but its review and retro recorded defects that leave the gate weaker than the contract it claims to enforce.

The exported `verifySkills()` function never calls the eval validator, so programmatic callers that gate packaging, including the repository's own packaging tests, still return `ok: true` for a tree with a missing or malformed eval file. The validator does not require an eval case prompt to name its skill, so 14 of 28 authored cases cannot be traced to a real invocation. Several second cases carry assertions that their prompt cannot trigger, so those cases cannot be scored against their own scenario. The id gate is stricter than the wording of AC6 and the stricter rule is documented only in a reference file. Separately, `score submit` measures judge freshness by wall-clock time since dispatch, so a valid verdict is zeroed when the judge waits on a provider quota before writing it.

This specification repairs the gate placement, tightens eval authoring rules in the validator, corrects the drifted cases, states the id rule once, and makes judge freshness depend on the verdict file rather than elapsed time.

### Design Intent

Keep one deterministic gate per rule. A rule that matters for packaging belongs in the exported verification API, not only in a CLI branch. A rule that matters for eval content belongs in the validator, so hand-authored content cannot drift again without a failing test. Judge freshness is a property of the verdict artifact, not of how long a provider throttled the subagent.

## Delivered by

| Prefix | Slug |
|---|---|
| 00087 | 00087-repair-skill-eval-gate |
<!-- /sdw-constitution:managed -->
