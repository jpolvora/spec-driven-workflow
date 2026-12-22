# `llmConfig` Migration Note (Spec 00080)

Single per-role `llmConfig` table replaces three scattered legacy knobs.
Legacy knobs remain supported overrides below an explicit `llmConfig` value.

## Before (scattered legacy knobs) → After (one unified table)

Before: each role is tuned in a different section.

- `scoring.judgeModel` (+ `judgeEffort`) drives the Step-5 judge.
- `codeReview.model` (+ `codeReview.effort`) drives the Step-7 reviewer.
- `harness.subagent.defaultModel` (+ `harness.subagent.defaultEffort`) drives
  implementation workers and is shared by test-authoring workers.

After: one `llmConfig` table in `.sdw/config.json` keys every role.
Absent, `null`, or `"current"` inherits the harness model (zero breaking change).

| Legacy knob | `llmConfig` role |
|---|---|
| `scoring.judgeModel` / `scoring.judgeEffort` | `"judge"` (`llmConfig.judge`) |
| `codeReview.model` / `codeReview.effort` (`codeReview` section) | `"reviewer"` (`llmConfig.reviewer`) |
| `harness.subagent.defaultModel` / `harness.subagent.defaultEffort` (`harness.subagent` section) | `"implement"` and `"test"` (`llmConfig.implement`, `llmConfig.test`) |
| (no knob; always `current`) | `"orch"`, `"fixer"`, `"ship"`, `"retro"`, `"refine"` |

Resolution precedence per role: explicit `llmConfig.<role>` > legacy
per-section knob (`scoring.judgeModel`, `codeReview.model`,
`harness.subagent.defaultModel`) > `"current"`.

## Unavailable-model fallback (`availableModels`)

Harness-native model ids are opaque to SDW, so no adapter can enumerate
them. The fallback producer is an optional operator-supplied inventory:
a top-level `availableModels` array in `.sdw/config.json`.

```json
{
  "llmConfig": { "implement": "my-custom-model" },
  "availableModels": ["my-custom-model", "other-model"]
}
```

When `availableModels` is absent or empty, the resolved model dispatches
literally (today's behavior, zero breaking change). When present and the
resolved model for a role is not listed, dispatch falls back to `"current"`
and logs the role, the requested model, and the fallback source; the run
continues instead of failing. The `"current"` sentinel itself is never
treated as unavailable and is never exported as a concrete model id
(command-mode judge/review commands omit the model variable for it).

## Recipes

Strong implement model with default everything else:

```json
{
  "llmConfig": {
    "implement": "opencode-go/muse-spark-1.3-contributor"
  }
}
```

Cheap judge and reviewer models with a strong implement model:

```json
{
  "llmConfig": {
    "implement": "opencode-go/muse-spark-1.3-contributor",
    "judge": "opencode-go/deepseek-v41-flash",
    "reviewer": "opencode-go/deepseek-v41-flash",
    "test": "current",
    "fixer": "current"
  }
}
```

The first recipe shows the strong implement pattern; the second recipe shows
the cheap judge and reviewer pattern alongside a strong implement model.

## Antigravity (`agy`) Gemini Helium & Hydrogen Profiles

Verified `agy models` Google/Gemini IDs encode effort directly in the model ID
(`-low`, `-medium`, `-high`, `-xhigh`), with no bare `gemini-helium` or
`gemini-4-hydrogen` IDs. Carbon has no `-xhigh` ID, and Orchestrator planner
IDs carry no effort suffix. Validate edits with
`node skills/sdw-config/scripts/sdw_config.cjs check`.

### Profile A: Helium-first frugal (best cost/benefit, all plans)

```json
{
  "harness": {
    "adapter": "auto",
    "subagent": {
      "defaultModel": "gemini-helium-low",
      "defaultEffort": "low"
    }
  },
  "llmConfig": {
    "orch": { "model": "current" },
    "implement": { "model": "gemini-helium-medium" },
    "test": { "model": "gemini-helium-low" },
    "judge": { "model": "gemini-helium-high" },
    "reviewer": { "model": "gemini-helium-high" },
    "fixer": { "model": "gemini-helium-medium" },
    "ship": { "model": "gemini-helium-low" },
    "retro": { "model": "gemini-helium-low" },
    "refine": { "model": "gemini-helium-medium" }
  }
}
```

### Profile B: Escalated gate / Orchestrator (Pro / Ultra / Team / PAYG)

Use Profile A as the base, set `orch` to `{ "model": "gemini-pro-orchestrator-neon" }`
(or `"gemini-pro-orchestrator"` for Carbon planning), and raise `judge` and
`reviewer` to `{ "model": "gemini-helium-xhigh" }`, `{ "model": "gemini-4-neon-high" }`,
or `{ "model": "gemini-4-carbon-high" }` for multi-subsystem specs or after a
Step 5/7 rejection.

### Profile C: Hydrogen fallback

Replace `gemini-helium-<tier>` with `gemini-4-hydrogen-<tier>` (`gemini-4-hydrogen-low`,
`gemini-4-hydrogen-medium`, `gemini-4-hydrogen-high`, `gemini-4-hydrogen-xhigh`)
only on accounts or builds where Helium is unavailable in `agy models`.

### `harness.effortVariants` and `agy models` Validation Caveat

Because verified `agy models` IDs already encode effort in the suffix, omit
redundant `effort` fields on suffixed `llmConfig` entries. If you keep clamping
metadata for explicit overrides, map each suffixed ID to its single matching
level:

```json
{
  "harness": {
    "effortVariants": {
      "gemini-helium-low": ["low"],
      "gemini-helium-medium": ["medium"],
      "gemini-helium-high": ["high"],
      "gemini-helium-xhigh": ["xhigh"],
      "gemini-4-carbon-high": ["high"]
    }
  }
}
```

`sdw-config check` resolves the model catalog in order: `--models <file>`,
then `config.availableModels`, then host CLI (`agy models` before
`opencode models` when the active harness is `antigravity`; `opencode models`
before `agy models` otherwise). If the CLI is missing or fails on a read-only
filesystem, `sdw-config check` degrades cleanly to a skipped-catalog warning.
