---
id: "566"
slug: 00566-us-566-chore-sdw-rules-skills-raise-ski
title: "chore(sdw-rules,skills): raise SKILL.md budget from 120 to 150 lines, byte and word caps unchanged"
source: github
sourceIssue: 566
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/566
type: task
priority: high
status: implemented
specDate: 2026-12-30
---
# chore(sdw-rules,skills): raise SKILL.md budget from 120 to 150 lines, byte and word caps unchanged

**Goal:** Raise the Tier 1 `SKILL.md` line budget from 120 to 150 lines for every skill except `sdw-rules` (which keeps its 80-line cap) so large orchestrator skills can be wrapped into scannable steps, subheads, and separated prohibitions while keeping byte (32,768) and word (4,000) ceilings unchanged.

**Why:** Context cost is governed by bytes and words, not line breaks. The 120-line ceiling currently forces the two largest orchestrator skills to compress dense prose onto unreadable single lines: `sdw-run/SKILL.md` sits at 120/120 lines (27,443 bytes, 3,725/4,000 words, 18 lines over 60 words, longest line 429 words) and `sdw-ship-pr/SKILL.md` sits at 120/120 lines (16,138 bytes, 2,215/4,000 words, 9 lines over 60 words, longest line 213 words). Raising only the line cap lets those skills spend freed lines on structure at zero added token cost without weakening the 3-tier forcing function that keeps detail in `references/` and `templates/`.

**User-visible change:** No consumer-facing runtime behavior changes. Shipped `SKILL.md` files become easier to scan for humans and weaker models; `sdw-rules doctor`, `sdw-rules audit-skills`, `scripts/verify_skills.cjs`, `sdw-doctor check`, `sdw-fixer doctor`, and `sdw-memory doctor` enforce 150 lines for non-`sdw-rules` skills while keeping `sdw-rules` at 80 lines and keeping byte/word caps unchanged. Consumer discovery via `npx skills add . --list` still lists the exact 20 shipped `sdw-*` skills.

**Scope:** Update every active 120-line budget constant, fault-injection anchor, active documentation mention, site copy plus regenerated skills-data island, and existing pinning test assertions to 150 lines (leaving `sdw-rules` at 80 lines, bytes at 32,768, and words at 4,000); then rewrap the mega-lines in `skills/sdw-run/SKILL.md` and `skills/sdw-ship-pr/SKILL.md` using the freed line headroom without dropping any explicit-step rubric item or exceeding pre-pass byte/word baselines.

### Out of Scope

- Changing `skillMdMaxBytes` (32,768), `skillMdMaxWords` (4,000), or `rulesSkillMdMaxLines` (80).
- Splitting `sdw-run` or `sdw-ship-pr` into multiple skills.
- Frontmatter/metadata conformance decisions owned by #565 (`00565-us-565-chore-skills-package-audit-and-f`), or revisiting #564 (`sdw-release` relocation, already merged on `develop`).
- Modifying historical specification bodies under `.sdw/specs/` (immutable records) or adding new top-level `test()` calls or new `tests/*.test.cjs` files.

**Human-owned decisions:**
1. Raise lines only (120 to 150) for non-`sdw-rules` skills; keep `sdw-rules` at 80 lines, `skillMdMaxBytes` at 32,768, and `skillMdMaxWords` at 4,000. Any word-cap adjustment belongs in a separate specification backed by `audit-skills` trend data.
2. Freed lines buy readability structure, not content stuffing: rewrap `sdw-run/SKILL.md` and `sdw-ship-pr/SKILL.md` in the same delivery while preserving every explicit-step rubric item and keeping bytes/words at or below pre-pass baselines (apart from cap-value mentions).
3. Sequencing: #564 (`sdw-release` relocation) is already merged on `develop` (`ad20baa3`); this specification (#566) carries `priority: high` and lands **before** #565 so #565 rebases its verifier updates onto the 150-line budget. Deliver exclusively through the worktree-isolated orchestrator or batch queue rather than ad-hoc edits in a checkout another session is actively using.

## Implementation Plan

### Design Intent

Replace the 120-line Tier 1 ceiling with 150 lines across every active verifier, fault catalog anchor, documentation pin, and test assertion while keeping `sdw-rules` at 80 lines and leaving byte/word ceilings untouched, then spend the freed lines to rewrap unreadable single-line paragraphs in `sdw-run/SKILL.md` and `sdw-ship-pr/SKILL.md` into structured lines of at most ~60 words.

### Prior Work Sweep

- **#188 (closed):** Reduced `sdw-run/SKILL.md` line count at the v0.11.0 baseline. This specification intentionally trades line count back up to 150 for scannable structure while holding byte and word caps constant, superseding #188 for the line cap only.
- **Spec 00399 (`audit-skills`):** Established `SKILL_AUDIT_BUDGETS` (`skillMdMaxLines: 120`, `rulesSkillMdMaxLines: 80`, `skillMdMaxBytes: 32768`, `skillMdMaxWords: 4000`) in `skills/sdw-rules/scripts/sdw_rules.cjs` and the canonical map in `skills/sdw-rules/references/skill_source_of_truth.md`. Baseline captured via `node skills/sdw-rules/scripts/sdw_rules.cjs audit-skills --json` (20 skills, all passing):
  - `skills/sdw-run/SKILL.md`: 120 lines, 27,443 bytes, 3,725 words (18 lines > 60 words; longest line 429 words at L89).
  - `skills/sdw-ship-pr/SKILL.md`: 120 lines, 16,138 bytes, 2,215 words (9 lines > 60 words; longest line 213 words at L87).
  - `skills/sdw-rules/SKILL.md`: 80 lines, 6,989 bytes, 891 words (0 lines > 60 words; longest line 55 words at L38).
  - Other skills currently containing >60-word lines (candidates only if they fit cleanly within 150 lines without content growth): `sdw-batch` (75 lines, 9 over 60, max 341), `sdw-project` (99 lines, 11 over 60, max 245), `sdw-verify` (67 lines, 7 over 60, max 206), `sdw-spec` (105 lines, 7 over 60, max 147), `sdw-fixer` (55 lines, 2 over 60, max 97), `sdw-yolo` (37 lines, 1 over 60, max 88), `sdw-config` (115 lines, 1 over 60, max 72).
- **#564 (merged on `develop` at `ad20baa3`, PR #567):** Relocated `sdw-release` to `.agents/skills/sdw-release/` with `metadata.internal: true`, settling the 20 canonical skills under `skills/`. No overlap remains with #564.
- **#565 (draft, `.sdw/specs/00565-us-565-chore-skills-package-audit-and-f.md`):** Audits frontmatter/metadata and `package.json` conformance and touches `scripts/verify_skills.cjs`, `skills/sdw-rules/scripts/sdw_rules.cjs`, and `skills/sdw-doctor/scripts/sdw_doctor.cjs`. This spec (#566) lands first; #565 rebases onto it.
- **Spec 00434 (test corpus ceiling):** `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` reports `87` top-level `tests/*.test.cjs` files and `1,938` `test()` calls (`0` unexplained candidates; ceiling `100` files / `1,938` `test()` calls). Because the `test()` call count is already at the `1,938` ceiling, all test updates in this spec MUST edit existing `test()` blocks in place without adding any new top-level `test()` call or new `tests/*.test.cjs` file.
- **Fault injection catalog (`.sdw/faults.json`):** Entry `disable-doctor-line-budget` anchors on `"lineCount > 120"` in `skills/sdw-rules/scripts/sdw_rules.cjs` and tests detection via `tests/sdw_rules.test.cjs`; updating `cmdDoctor` requires updating that anchor in lockstep so fault injection keeps passing.

### Steps

1. **Verify baseline inventory and metrics**
   Confirm the repo-wide pin inventory by grep (excluding `.sdw/specs/`, `.sdw/state/`, `.sdw/changelog/`, `package-lock.json`, and `tests/fixtures/`) and capture pre-edit `audit-skills --json` baseline metrics (lines, bytes, words, and >60-word line counts) for `sdw-run` and `sdw-ship-pr`.
   - Done when: every active 120-line code, fault-catalog, doc, site, and test pin matches the verified list below and pre-edit baselines are recorded in task evidence.

2. **Update enforcement scripts, fault anchor, docs, and site copy**
   - In `skills/sdw-rules/scripts/sdw_rules.cjs`: set `SKILL_AUDIT_BUDGETS.skillMdMaxLines` from `120` to `150` (keep `rulesSkillMdMaxLines: 80`, `skillMdMaxBytes: 32768`, `skillMdMaxWords: 4000` unchanged). In `cmdDoctor`, compute `const maxLines = skillName === 'sdw-rules' ? SKILL_AUDIT_BUDGETS.rulesSkillMdMaxLines : SKILL_AUDIT_BUDGETS.skillMdMaxLines;` and enforce `if (lineCount > maxLines)` with a violation message naming `maxLines` (`80` for `sdw-rules`, `150` for all other skills).
   - In `scripts/verify_skills.cjs`: enforce `const maxLines = skillName === 'sdw-rules' ? 80 : 150;` in `verifySkills` with an error message naming `maxLines`.
   - In `skills/sdw-doctor/scripts/sdw_doctor.cjs`: update `SKILL_LINE_LIMIT` from `120` to `150` (keep `RULES_LINE_LIMIT = 80`).
   - In `skills/sdw-fixer/scripts/sdw_fixer.cjs` (`cmdDoctor`) and `skills/sdw-memory/scripts/sdw_memory.cjs` (`cmdDoctor`): update their self-check `SKILL.md` line caps from `120` to `150`.
   - In `.sdw/faults.json`: update `disable-doctor-line-budget` `anchor` from `"lineCount > 120"` to `"lineCount > maxLines"` (matching `sdw_rules.cjs`) and update its `requirement` text to reference 150 lines.
   - Update active documentation mentions (`skills/sdw-rules/SKILL.md`, `skills/sdw-rules/references/skill_source_of_truth.md`, `skills/sdw-rules/references/product_guarantees.md`, `skills/sdw-doctor/SKILL.md`, `skills/sdw-doctor/references/checks.md`, `skills/sdw-router/references/consumer_agents_setup.md`, `AGENTS.md`, `README.md`, `FEATURES.md`, `docs/tutorial.html`, `docs/index.html` line 207), keeping `skills/sdw-rules/SKILL.md` at or below 80 lines.
   - Done when: `node skills/sdw-rules/scripts/sdw_rules.cjs audit-skills --json` reports `skillMdMaxLines: 150`, `rulesSkillMdMaxLines: 80`, `skillMdMaxBytes: 32768`, `skillMdMaxWords: 4000`, and `doctor`, `verify_skills`, `sdw-doctor check`, and `fault_injection.cjs` all pass.

3. **Update existing pinning tests in place (zero new `test()` calls or test files)**
   Update the existing assertions and fixtures inside the 8 pinning test files listed below (modifying existing `test()` blocks only — never adding a new top-level `test()` call or new `tests/*.test.cjs` file, so the corpus stays at `87` files / `1,938` `test()` calls):
   - In `tests/sdw_skills_audit.test.cjs`: assert exact budget values (`skillMdMaxLines === 150`, `rulesSkillMdMaxLines === 80`, `skillMdMaxBytes === 32768`, `skillMdMaxWords === 4000`) inside the existing `00399 AC1` test, and inside the existing `00399 AC5` test prove the exact boundary (121-line non-`sdw-rules` skill passes, 151-line non-`sdw-rules` skill fails `skill_md_budget_exceeded`, 81-line `sdw-rules` skill fails `skill_md_budget_exceeded`, and >32,768 bytes or >4,000 words fail `skill_md_budget_exceeded`).
   - In `tests/sdw_rules.test.cjs`: update existing `Negative Scenario 2` test to prove boundary in `cmdDoctor` (121-line non-`sdw-rules` skill passes, 151-line non-`sdw-rules` skill fails `line_budget_exceeded`, and 81-line `sdw-rules` skill fails `line_budget_exceeded`).
   - In `tests/sdw_packaging.test.cjs`: update existing `AC5` test (`s.lineCount <= (s.name === 'sdw-rules' ? 80 : 150)`) and add boundary assertions inside that existing `test()` block proving `verifySkills` passes a 121-line non-`sdw-rules` fixture and fails a 151-line non-`sdw-rules` fixture and an 81-line `sdw-rules` fixture.
   - Update the 120-line assertions to 150 in `tests/sdw_router.test.cjs`, `tests/sdw_code_review.test.cjs`, `tests/sdw_config.test.cjs`, `tests/sdw_retro.test.cjs`, and `tests/sdw_security_checks.test.cjs`.
   - Done when: all focused pinning tests pass, boundary fixtures prove 121 pass / 151 fail / `sdw-rules` 81 fail / unchanged byte and word failures, and `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` passes at `87` files and `1,938` `test()` calls.

4. **Rewrap mega-lines in `sdw-run/SKILL.md` and `sdw-ship-pr/SKILL.md` and rebuild site island**
   - Rewrap the dense multi-sentence lines in `skills/sdw-run/SKILL.md` (baseline: 120 lines, 27,443 bytes, 3,725 words, 18 lines > 60 words, max 429 words) and `skills/sdw-ship-pr/SKILL.md` (baseline: 120 lines, 16,138 bytes, 2,215 words, 9 lines > 60 words, max 213 words) into clean headed/bulleted structure using the 150-line budget so no line exceeds ~60 words.
   - Preserve every explicit-step rubric item (intent, ordered steps, `Done when:` gates, exact commands, prohibitions, negative scenarios) and keep bytes and words at or below pre-pass baselines (word count growth allowed only for updated cap-value mentions in doc files, never from content stuffing). Keep every `SKILL.md` free of root harness doc tokens and `.agents/skills/` dependencies.
   - Regenerate the `docs/index.html` skills-data island with `node scripts/build-site.cjs` (never hand-edit the island) after all `SKILL.md` edits finish.
   - Done when: post-pass `audit-skills --json` passes with `sdw-run` and `sdw-ship-pr` within 150 lines, bytes/words at or below pre-pass baselines, zero rubric losses, zero lines over ~60 words in both rewrapped files, and `tests/sdw_site.test.cjs` + `tests/sdw_site_interactions.test.cjs` pass.

5. **Run full end-to-end validation and verify consumer discovery**
   Run all validation commands below, confirm zero unintended 120-line budget pins remain outside `.sdw/specs/`, and confirm `npx --yes skills add . --list` still discovers exactly the 20 shipped `sdw-*` skills.
   - Done when: every validation command exits `0` and `npx --yes skills add . --list` lists exactly the 20 canonical `sdw-*` skills.

### Exact files and symbols

**Enforcement scripts and fault catalog (6 files):**
- `skills/sdw-rules/scripts/sdw_rules.cjs`: `cmdDoctor` (L94 comment, L137–144 `lineCount > 120` -> `lineCount > maxLines` where `sdw-rules` uses `80` and others use `150`), `SKILL_AUDIT_BUDGETS` (L207–214 `skillMdMaxLines: 120` -> `150`; `rulesSkillMdMaxLines: 80`, `skillMdMaxBytes: 32768`, `skillMdMaxWords: 4000` unchanged).
- `scripts/verify_skills.cjs`: `verifySkills` (L154–156 `lines.length > 120` -> `lines.length > maxLines` where `sdw-rules` uses `80` and others use `150`).
- `skills/sdw-doctor/scripts/sdw_doctor.cjs`: `SKILL_LINE_LIMIT` (L37 `120` -> `150`; `RULES_LINE_LIMIT` L38 stays `80`; `checkSkill` L152–155 already branches on `skillName === 'sdw-rules'`).
- `skills/sdw-fixer/scripts/sdw_fixer.cjs`: `cmdDoctor` (L559 `lineCount > 120` -> `150`).
- `skills/sdw-memory/scripts/sdw_memory.cjs`: `cmdDoctor` (L1412 `content.split(/\r?\n/).length > 120` -> `150`).
- `.sdw/faults.json`: `faults[3]` (`disable-doctor-line-budget`, L28–34 `anchor: "lineCount > 120"` -> `"lineCount > maxLines"`, `requirement` text updated to 150 lines).

**Rewrap targets (2 files):**
- `skills/sdw-run/SKILL.md` (baseline: 120 lines, 27,443 bytes, 3,725 words, 18 lines > 60 words, longest line L89 at 429 words).
- `skills/sdw-ship-pr/SKILL.md` (baseline: 120 lines, 16,138 bytes, 2,215 words, 9 lines > 60 words, longest line L87 at 213 words).

**Documentation and site files (11 files; `GLOSSARY.md` verified clean with no 120 pin):**
- `skills/sdw-rules/SKILL.md` (L59 budget step text; file stays <= 80 lines).
- `skills/sdw-rules/references/skill_source_of_truth.md` (L14 `skillMdMaxLines` table row; L15–17 unchanged).
- `skills/sdw-rules/references/product_guarantees.md` (L20 3-Tier skills guarantee).
- `skills/sdw-doctor/SKILL.md` (L42 line budget mention).
- `skills/sdw-doctor/references/checks.md` (L27 `skill-line-budget` row).
- `skills/sdw-router/references/consumer_agents_setup.md` (L12 Tier 1 mention).
- `AGENTS.md` (L56 §3 Tier 1 budget).
- `README.md` (L89 Lean context bullet).
- `FEATURES.md` (L17, L44, L127, L205, L223).
- `docs/tutorial.html` (L93).
- `docs/index.html` (L207 copy + skills-data island regenerated via `node scripts/build-site.cjs`).

**Existing pinning tests updated in place — zero new `test()` calls or files (8 files, durable product validation suite):**
- `tests/sdw_skills_audit.test.cjs` (L60 `00399 AC1` budget assertions; L109–114 `00399 AC5` line/byte/word boundary checks).
- `tests/sdw_rules.test.cjs` (L180–194 `Negative Scenario 2` doctor line-budget boundary checks).
- `tests/sdw_packaging.test.cjs` (L125–136 `AC5` `verifySkills` line-budget assertions and boundary fixtures).
- `tests/sdw_router.test.cjs` (L12, L18, L55).
- `tests/sdw_code_review.test.cjs` (L31, L36).
- `tests/sdw_config.test.cjs` (L316, L442, L4303, L4307).
- `tests/sdw_retro.test.cjs` (L367).
- `tests/sdw_security_checks.test.cjs` (L35).

## Acceptance Criteria

- AC1: The system shall enforce a 150-line Tier 1 budget for every non-`sdw-rules` `SKILL.md` across `sdw-rules doctor`, `sdw-rules audit-skills`, `scripts/verify_skills.cjs`, `sdw-doctor check`, `sdw-fixer doctor`, and `sdw-memory doctor`, while keeping `sdw-rules` at 80 lines, `skillMdMaxBytes` at 32,768, and `skillMdMaxWords` at 4,000.
- AC2: The system shall rewrap the dense mega-lines in `skills/sdw-run/SKILL.md` and `skills/sdw-ship-pr/SKILL.md` so no line exceeds 60 words without dropping any explicit-step rubric item or exceeding pre-pass byte and word baselines.
- AC3: The system shall align every active budget pin across enforcement scripts, `.sdw/faults.json`, tests, skill references, `AGENTS.md`, `README.md`, `FEATURES.md`, `docs/tutorial.html`, and `docs/index.html` (with regenerated skills-data island) to 150 lines while exempting immutable historical specs under `.sdw/specs/`.
- AC4: When boundary fixtures are validated by `sdw-rules doctor`, `sdw-rules audit-skills`, and `scripts/verify_skills.cjs`, the system shall pass a 121-line non-`sdw-rules` skill and fail a 151-line non-`sdw-rules` skill, an 81-line `sdw-rules` skill, and any skill exceeding 32,768 bytes or 4,000 words.
- AC5: When `npx --yes skills add . --list` runs against the repository, the system shall discover exactly the 20 shipped `sdw-*` skills with internal skills excluded by default.

## Invariants & Edge Cases

- Producers: `skills/*/SKILL.md` files, `scripts/build-site.cjs` (producing the `docs/index.html` skills-data island), and `.sdw/faults.json` (`disable-doctor-line-budget` anchor).
- Consumers: `skills/sdw-rules/scripts/sdw_rules.cjs` (`cmdDoctor`, `cmdAuditSkills`), `scripts/verify_skills.cjs` (`verifySkills`), `skills/sdw-doctor/scripts/sdw_doctor.cjs` (`checkSkill`), `skills/sdw-fixer/scripts/sdw_fixer.cjs` (`cmdDoctor`), `skills/sdw-memory/scripts/sdw_memory.cjs` (`cmdDoctor`), `skills/sdw-run/scripts/fault_injection.cjs`, and `npx skills add . --list`.
- Ordering keys: `cmdAuditSkills` output ordering (sorted skill names, normalized duplicate text, locations) and `npx skills add . --list` skill discovery set remain deterministic across repeated runs (AC1, AC5).
- Legacy data: Existing consumer installs with skills authored at or below 120 lines remain valid under the 150-line cap without migration, and historical specification files under `.sdw/specs/` remain unmodified immutable records (AC1, AC3).
- Multi-attempt/failure-after-success sequences: Running `audit-skills`, `doctor`, `verify_skills`, `build-site.cjs`, and `fault_injection.cjs` repeatedly is idempotent and leaves no mutated fixtures on failure (AC1, AC3, AC4).
- Product-skill purity and 3-tier guarantee: Every shipped `skills/*/SKILL.md` stays self-contained (zero `.agents/skills/` or root harness document tokens `AGENTS.md`/`README.md`/`GLOSSARY.md`/`FEATURES.md`), and Tier 1 byte/word ceilings (32,768 bytes / 4,000 words) plus `sdw-rules` 80-line cap remain unchanged (AC1, AC2).
- Test corpus ceiling: Top-level `tests/*.test.cjs` remains at `87` files and `1,938` `test()` calls (`audit --check` exits `0`) by updating existing `test()` blocks in place rather than adding new `test()` calls or files (AC3, AC4).
- Serialization with #565: Because #564 is already merged on `develop` (`ad20baa3`), #566 lands before #565 so #565 rebases its frontmatter/metadata verifier work onto the 150-line constants without split-brain conflicts (AC1, AC3).

### Negative scenarios

- Raising `skillMdMaxBytes` above 32,768, raising `skillMdMaxWords` above 4,000, or raising `rulesSkillMdMaxLines` above 80 fails the exact budget assertions in `tests/sdw_skills_audit.test.cjs` and boundary checks (AC1, AC4).
- Using freed lines to add new content (exceeding pre-pass byte/word baselines) or leaving a >60-word mega-line in `skills/sdw-run/SKILL.md` or `skills/sdw-ship-pr/SKILL.md` or dropping an explicit-step rubric item fails `audit-skills` or post-pass metric verification (AC2).
- Updating the line cap in only one enforcement script (for example `sdw_rules.cjs` without `verify_skills.cjs` or `sdw_doctor.cjs`) or leaving `.sdw/faults.json` anchored on `"lineCount > 120"` fails boundary fixture checks or `fault_injection.cjs` (AC1, AC3, AC4).
- Editing `skills/*/SKILL.md` without regenerating `docs/index.html` via `node scripts/build-site.cjs` fails `tests/sdw_site.test.cjs` (AC3).
- Adding a new top-level `test()` call in `tests/*.test.cjs` breaches the `1,938` `test()` call ceiling and fails `conformance_tests.cjs audit --check` (AC4).
- Exposing an internal skill under `.agents/skills/` or breaking a canonical skill frontmatter causes `npx --yes skills add . --list` to diverge from the 20 shipped `sdw-*` skills (AC5).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00566-us-566-chore-sdw-rules-skills-raise-ski.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec .sdw/specs/00566-us-566-chore-sdw-rules-skills-raise-ski.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-skills`
- `node scripts/verify_skills.cjs verify`
- `node skills/sdw-doctor/scripts/sdw_doctor.cjs check`
- `node scripts/build-site.cjs`
- `node skills/sdw-run/scripts/fault_injection.cjs`
- `node --test tests/sdw_skills_audit.test.cjs tests/sdw_rules.test.cjs tests/sdw_packaging.test.cjs tests/sdw_router.test.cjs tests/sdw_code_review.test.cjs tests/sdw_config.test.cjs tests/sdw_retro.test.cjs tests/sdw_security_checks.test.cjs tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`
- `npx --yes skills add . --list`
- `npm test`

## Memory Reconciliation

- **Consulted:** `node skills/sdw-memory/scripts/sdw_memory.cjs query "00566 sdw-rules skill budget 120 150 audit-skills" --backend auto` returned 5 hints: `.sdw/specs/constitution/area-agent-entrypoints.md` (constitution), `ship-pr-needs-gh-json-checks` (traps), and historical remediation briefs for `00090` and `00087` (history).
- **Fixed by this spec:** Aligns the Tier 1 line budget documented in `sdw-rules` / `area-agent-entrypoints` and enforced by `doctor`, `audit-skills`, `verify_skills`, `sdw-doctor`, `sdw-fixer`, `sdw-memory`, and `.sdw/faults.json` to 150 lines (keeping `sdw-rules` at 80 lines and byte/word caps unchanged) and rewraps `sdw-run/SKILL.md` and `sdw-ship-pr/SKILL.md` mega-lines.
- **Not fixed:** `ship-pr-needs-gh-json-checks` (`gh >= 2.60` prerequisite for PR review polling) is an unrelated SCM tooling constraint outside this line-budget task; frontmatter/metadata conformance stays owned by #565.
