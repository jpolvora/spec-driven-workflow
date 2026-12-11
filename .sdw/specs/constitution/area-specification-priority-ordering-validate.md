# Area — specification-priority-ordering-validate
<!-- sdw-constitution:managed area:specification-priority-ordering-validate -->
## Current state

Priority is currently informal metadata. Four specifications (`00059`, `00063`, `00069`, `00070`) carry `priority: high` in their frontmatter, but nothing reads it: `validate_spec.cjs` checks only the six required keys and ignores unknown ones, the registry table has no priority column, `registerSpec` and `sync` never project the value, and `list` prints prefix, slug, status, health, and title with no ordering signal. A maintainer asking "which specification is next?" must open the files and compare them by hand.

This specification makes priority a first-class, validated field and exposes it as a deterministic order. It covers four surfaces: frontmatter validation, registry projection, `list` ordering, and the vocabulary that currently denies the product has any priority model. The registry keeps its lifecycle meaning: priority ranks authored work, it does not schedule or authorize execution, and an explicit maintainer order still wins.

### Design Intent

The registry is SDW's backlog. A backlog that cannot state what comes first needs a separate note or a human memory, and both drift. A small closed enum stored in the spec file is enough: the spec remains the single source of truth, `sync` derives the registry column, and `list` renders the order on request without changing what existing callers see. Defaulting absent values to `medium` keeps every existing specification valid and gives a stable tie-break by numeric prefix.

### Prior Work Sweep

| Surface | Current behavior | Gap |
|---|---|---|
| `skills/sdw-spec/scripts/validate_spec.cjs` | Requires `id`, `slug`, `title`, `source`, `status`, `specDate`; extra keys pass unchecked | `priority` has no enum or default |
| `skills/sdw-spec/scripts/spec_index.cjs` | `readIndex` and `writeIndex` use a fixed 8-column table; `registerSpec` writes the known metadata | No priority field or column |
| `skills/sdw-spec/scripts/spec_sync.cjs` | Reconciles status, validation, and metadata; discovers untracked files | Priority is never read from frontmatter |
| `skills/sdw-spec/scripts/sdw_spec.cjs` | `list` prints `PREFIX`, `SLUG`, `STATUS`, `HEALTH`, `TITLE` in registry order | No ordering option or rank |
| `GLOSSARY.md` | Backlog row and redefinition table state SDW has no priority model | Contradicts the field this change introduces |
| `00059`, `00063`, `00069`, `00070` | Carry `priority: high` already | Must keep validating and gain a registry value without edits |

## Delivered by

| Prefix | Slug |
|---|---|
| 00072 | 00072-specification-priority-ordering-validate |
<!-- /sdw-constitution:managed -->
