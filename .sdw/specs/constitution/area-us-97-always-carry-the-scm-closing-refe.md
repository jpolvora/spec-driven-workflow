# Area — us-97-always-carry-the-scm-closing-refe
<!-- sdw-constitution:managed area:us-97-always-carry-the-scm-closing-refe -->
## Current state

Specs imported through `sdw-spec import --provider github|azure-devops` must always produce a pull request that closes the originating tracker item. Spec [00051](00051-issue-linkage-imported-scm-issues-close-.md) established the linkage, but it only carries two frontmatter values: `id` and `source`.

That is sufficient when the imported item belongs to the same repository that receives the pull request, as verified on `jpolvora/wzp` PR #12 (`Closes #11` closed issue #11 on squash merge). It is not sufficient for the general import case, and four defects follow from the same root cause: the import never records where the item came from.

1. **Cross-repository items** render `Closes #11`, which targets issue 11 in the pull request's repository, not the repository that owns the imported item. GitHub supports `Closes owner/repo#11`, but no formatter emits it because the origin repository is not persisted.
2. **Duplicate suppression misses qualified forms.** `CLOSING_KEYWORD_LINE` in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` matches `(Closes|Fixes|Resolves)\s+(AB)?#\d+` only, so a body that already contains `Closes owner/repo#11` receives a second closing line.
3. **Azure DevOps identity is unrecorded.** `Fixes AB#<id>` assumes the pull request lives in the same organization as the imported work item; the import records neither `organization` nor `project`.
4. **The gate is open by default.** `resolveIssueLink()` yields no keyword for a missing id or unsupported provider and shipping proceeds, so a tracker-driven delivery can ship a pull request that never closes its source item.

The change persists the provider coordinates at import time and makes `sdw-ship-pr` build the closing reference from those coordinates. The scope is the import writer, the pull request body assembly, the closing-line matcher, frontmatter validation, the two provider references, and their tests. Nothing else in the delivery pipeline changes.

Affected surfaces:

- `skills/sdw-spec/scripts/spec_creator.cjs` (`importRemoteSpec`, `synthesizeCanonicalSpec`)
- `skills/sdw-spec/scripts/providers/github.cjs` and `providers/ado.cjs` (normalized item)
- `skills/sdw-spec/scripts/validate_spec.cjs` (optional frontmatter keys)
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`resolveIssueLink`, `ISSUE_CLOSING_KEYWORDS`, `CLOSING_KEYWORD_LINE`, `buildPrBody`, `appendClosingKeyword`, pre-PR gate board)
- `skills/sdw-spec/references/scm_contract.md` and `skills/sdw-ship-pr/references/ship_protocol.md`
- `tests/sdw_scm_provider.test.cjs`, `tests/sdw_spec.test.cjs`, `tests/sdw_ship_pr.test.cjs`

### Design Intent

A tracker id that is recorded without its coordinates is ambiguous metadata. The provider already closes items when a merged pull request names them, so the product must record the item's location once, at import, and emit the richest reference that location supports. Resolving the pull request's own repository at ship time would add a network call and a failure mode; persisting `sourceRepo` removes both. The closing reference becomes a pure function of persisted spec frontmatter.

### Prior Work Sweep

- Spec [00051](00051-issue-linkage-imported-scm-issues-close-.md) defined the current behavior: `resolveIssueLink()` reads `id` and `source`, `appendClosingKeyword()` strips then appends one line, and a missing keyword is not a gate.
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` lines 89-97 hold the keyword map and the matcher; lines 112-130 read `id`/`source`; line 186 returns an explicit `--body` unchanged; lines 1155-1156 throw pre-PR gate failures before push.
- `skills/sdw-spec/scripts/spec_creator.cjs` `importRemoteSpec` writes `id: String(item.id)` and `source: item.source`, and deduplicates imports by `id`.
- `skills/sdw-spec/scripts/providers/github.cjs` already returns `url`; `providers/ado.cjs` returns `data.url` or `_links.html.href`, from which organization and project are derivable.
- Vault traps applied: `closing-keyword-needs-default-branch` (a closing reference is inert unless the pull request targets the default branch, so the gate reasons about presence, not merge outcome) and `spec-id-collides-with-issue-number` (`id` must stay the provider item id).
- `tests/sdw_ship_pr.test.cjs` already covers same-repo `Closes #N`; `tests/sdw_scm_provider.test.cjs` covers normalized provider output.

## Delivered by

| Prefix | Slug |
|---|---|
| 00080 | 00080-us-97-always-carry-the-scm-closing-refe |
<!-- /sdw-constitution:managed -->
