# Area — us-100-sdw-spec-index-specs-md-round-tr
<!-- sdw-constitution:managed area:us-100-sdw-spec-index-specs-md-round-tr -->
## Current state

`spec_index.cjs` escapes pipes when writing index rows but splits on raw `|` when reading them, so any spec title containing `|` corrupts the 9-column row on the next `sync`/`status` rewrite — repeatedly, regressing every manual repair.

## Delivered by

| Prefix | Slug |
|---|---|
| 00082 | 00082-us-100-sdw-spec-index-specs-md-round-tr |
<!-- /sdw-constitution:managed -->
