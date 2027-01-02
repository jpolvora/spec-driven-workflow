# Changelog

### [2027-01-02 01:59] Agent: agent
- **Prompt**: Release v0.32.2 (patch)
- **Done**: Merged fixes #598 (PR #601), #596 (PR #602), #595 (PR #603), and #597 (PR #604): filter untracked pending rows from staged index.specs.md blobs, skip already-authored on-disk specs during sdw-batch --loop resume, emit actionable stale synthesized-through hints from sdw-project update, and exempt pure read-only test steps from validate_spec.cjs area-conflict false positives.
- **Result**: v0.32.2 prepared on develop

### [2027-01-01 22:11] Agent: agent
- **Prompt**: Release v0.32.1 (patch): deliver fixes 00580, 00581, 00582, 00583, 00586, 00588 and CI chore 00584.
- **Done**: Bumped version to 0.32.1, updated README release badges and tag examples, appended changelog entry, regenerated site output via build-site.cjs. Includes: PR #585 (00580 direct Antigravity transcript_full.jsonl probe), PR #587 (00581 stdout JSON evidence recovery for judge/reviewer), PR #589 (00582 show-ref guard before git branch -D), PR #590 (00583 riskEvidence keys in generated task prompt evidence template), PR #591 (00584 adopt agentic-code-reviewers review-remote.yml@release), PR #592 (00586 remove stale conformance command from 00580), PR #593 (00588 remove stale conformance command from 00581).
- **Result**: Ready for v0.32.1 promotion PR to master, tag, and GitHub Release.

### [2026-12-31 21:53] Agent: agent
- **Prompt**: sdw-release
- **Done**: Released v0.32.0 (minor, features since v0.31.3): fully adapted claude-code harness in sdw-run/sdw-config (00571 / PR #574), fail-closed .sdw/config.json reload at each sdw-run/sdw-batch workflow boundary with schema and role-compatibility validation before any notice/dispatch (00572 / PR #575), abstracted agent runners behind a pluggable SdwRunnerBase with an explicit leaf registry and one implementation per agent CLI (00573 / PR #577), and included Exact-files new paths in writeSet declarations guarded by reason and role segregation (00576 / PR #578); bumped package.json, package-lock.json, and README version refs to 0.32.0 and rebuilt site output.
- **Result**: Version 0.32.0 prepared and validated on develop for promotion to master.

### [2026-12-30 22:01] Agent: agent
- **Prompt**: Release v0.31.3
- **Done**: Released v0.31.3 (patch): relocated repo-only sdw-release skill to .agents/skills/sdw-release/ with metadata.internal: true (00564 / PR #567), raised Tier 1 SKILL.md line budget from 120 to 150 lines with byte/word caps unchanged and rewrapped sdw-run/sdw-ship-pr mega-lines (00566 / PR #568), audited and hardened SKILL.md frontmatter/YAML parsing, package.json identity metadata, and conformance matrix across verify_skills/sdw-doctor/validate_evals/sdw-router/build-site (00565 / PR #569), and documented semver release bump enforcement in AGENTS.md.
- **Result**: Version 0.31.3 prepared and validated on develop for promotion to master.

### [2026-12-30 14:45] Agent: agent
- **Prompt**: Release v0.31.2
- **Done**: Released v0.31.2: fixed sdw-config DEFAULT_DIRECTORY_STRUCTURE template drift and sdw-project constitution router code-span stripping (00561 / PR #562, Closes #561); synced README, changelog, and site output for 0.31.2.
- **Result**: Version 0.31.2 prepared and validated on develop for promotion to master.

### [2026-12-30 17:07] Agent: agent
- **Prompt**: sdw-yolo docs sync, then release 0.31.1 (doc update)
- **Done**: Bumped version to 0.31.1 (patch, documentation only) and recorded the release since v0.31.0 (PR #559 / docs-sync-0311: synced README.md, AGENTS.md, FEATURES.md, GLOSSARY.md, docs/index.html, docs/tutorial.html, docs/llms.txt, constitution area sources, docs/constitution.html, and .sdw/directory-structure.md with shipped v0.31.0 behavior: 20-skill inventory, 8 configured roles, sdw-cleanup/sdw-monitor/sdw-yolo/sdw-verify/sdw-watch-verify routing, sdw-run pre-flight EXIT_<status> fail-closed probes, priority/profile/evals/review-ceiling corrections, corpus counts 87 files / 1,938 declarations). Known follow-ups: DEFAULT_DIRECTORY_STRUCTURE template in sdw_config.cjs and sdw-project update router code-span generator defect.
- **Result**: Release v0.31.1 prepared for promotion from develop to master

### [2026-12-30 16:12] Agent: agent
- **Prompt**: sdw-release
- **Done**: Bumped version to 0.31.0 and recorded the release since v0.30.0 (PR #551 / 00548: fix sdw-cleanup runner evidence resolution; PR #552 / 00549: fix sdw-run multi-agent deduplication; PR #554 / 00547: test sdw-cleanup missing-evidence isolation; PR #555 / 00553: docs correction for sdw-run 00549 behavior; PR #556 / 00550: remove hardcoded sdw-config root assumptions in tests; PR #557 / 00546: prepare skills package for clean consumer install, ISC LICENSE, cleaned package.json).
- **Result**: Release v0.31.0 prepared for promotion from develop to master

### [2026-12-29 17:53] Agent: agent
- **Prompt**: Release v0.30.0
- **Done**: Released v0.30.0: added sdw-cleanup working-tree hygiene skill (00531) with completed-artifact classifiers (00535), scm-created fallback resolution (00538), pre-existing runner/ship-pr registry fallback (00539), and durable regression suite (00540); adapted dsh headless/patch support in sdw-run and sdw-config (00536); bumped version to 0.30.0 and rebuilt site.
- **Result**: Version 0.30.0 prepared and validated on develop for promotion to master.

### [2026-12-28 13:34] Agent: agent
- **Prompt**: sdw-release
- **Done**: Bumped version to 0.29.0 and recorded the release since v0.28.0 (PR #532: shared render_constitution.cjs renderer, sdw-project render-html for consumer projects, constitution.strict config key making the sdw-ship-pr constitution hook run check --strict, and reader-first constitution guidance in sdw-run, sdw-ship-pr, and sdw-project update).
- **Result**: Release v0.29.0 prepared for promotion from develop to master

### [2026-12-28 13:12] Agent: agent
- **Prompt**: sdw-release
- **Done**: Bumped version to 0.28.0 and recorded the release since v0.27.1 (PR #529: added proseHygieneWarnings() in sdw-project check to flag raw ACn:/Criterion n: bullets and duplicate bullets inside agent-state blocks, updated constitution_format.md and sdw-project SKILL.md to a reader-first template without raw AC dumps, rewrote all 16 .sdw/specs/constitution/area-*.md files into concise present-tense prose from 3,527 down to 1,542 lines with 0 raw AC bullets and 0 duplicates, and regenerated docs/constitution.html and docs/index.html).
- **Result**: Release v0.28.0 prepared for promotion from develop to master

### [2026-12-28 12:45] Agent: agent
- **Prompt**: sdw-yolo refactor constitution page left menu into hierarchical topics and subtopics with + / - expand/collapse buttons, enhance, and release v0.27.1
- **Done**: Refactored writeConstitutionPage and markdownToHtml in scripts/build-site.cjs to group level-1 topics (larger bold .toc-topic) with nested level-2 subtopics (smaller indented muted .toc-subtopic) and accessible + / - expand/collapse buttons (.toc-toggle) using non-list div/button markup (preserving 00114 AC4 counts and 00198/00207 exact anchor order), added progressive-enhancement inline vanilla JS (hash/click auto-expand, initial collapse of non-active area groups), added subtests in tests/sdw_site_interactions.test.cjs within the 00434 corpus ceiling, bumped package.json/package-lock.json/README.md to 0.27.1, and rebuilt docs/constitution.html and docs/index.html.
- **Result**: Release v0.27.1 prepared for promotion from develop to master

### [2026-12-28 12:23] Agent: agent
- **Prompt**: sdw-release
- **Done**: Bumped version to 0.27.0 and recorded the release since v0.26.1 (PR #514 / 00510: guard unit tests from live sdw-config check auth dependencies; PR #519 / 00515: dispatch host-owned roles natively via host-subagent while routing external roles through cli-runner; PR #520 / 00516: catch live-root sdw_config check invocations in PR CI; PR #522 / 00518: use merged PR threads and comments in sdw-verify; PR #523 / 00521: close derived-root and fail-closed gaps in the live-root guard; PR #524 / 00511: stamp startedAt and completedAt on Step 7 code review records; PR #525 / 00513: exclude scratch draft files from sdw-retro find_session; PR #526 / 00512: deduplicate repeated same-round entries in sdw-retro; plus config updates for turbo auto mode guardrails and opencode-agy judge effort default).
- **Result**: Release v0.27.0 prepared for promotion from develop to master

### [2026-12-28 01:33] Agent: agent
- **Prompt**: Fix the release validation test's SCM auth dependency after the v0.26.0 tag workflow failed, then retry release as v0.26.1
- **Done**: Updated 00504 AC4/INV3 in tests/sdw_step7_review_round_integrity.test.cjs to validate a temporary config copy with scmProvider none (mirroring 00224/00377) so release CI no longer requires gh auth; bumped package.json, package-lock.json, and README.md to 0.26.1 and rebuilt docs/index.html. The v0.26.0 tag workflow (run 52218343373) failed before publishing, so no GitHub Release exists for v0.26.0; this retries via v0.26.1.
- **Result**: PASS: 00504 AC4/INV3 passes locally (13/13) with a clean unauthenticated HOME; release v0.26.1

### [2026-12-27 23:31] Agent: agent
- **Prompt**: sdw-release
- **Done**: Bumped version to 0.26.0 and recorded the release since v0.25.0 (PR #502: consumer-install quickstart fix and security-checks excludeStateDir; PR #503: dual status/progress tables for sdw-batch, sdw-run, and sdw-router; PR #506: Step 7 adversarial runtime probes with probes[] schema enforcement, reviewer upgraded to muse-ember-1.1 max, fixer set to gemini-helium-xhigh xhigh, and blocking Step 8 constitution drift gate; PR #507: monotonic synthesized-through lower-bound assertions in sdw_site_interactions.test.cjs)
- **Result**: Release v0.26.0 prepared for promotion from develop to master

### [2026-12-27 11:33] Agent: agent
- **Prompt**: sdw-release
- **Done**: Bumped version to 0.25.0 and recorded the release since v0.24.0 (254 commits: multi-agent dispatch watchdog, sdw-verify verifyDir history, four-level priority with loop reordering, sdw-watch-verify promotion to shipped skill, constitution marker syncs)
- **Result**: Release v0.25.0 prepared for promotion from develop to master

### [2026-12-26 11:13] Agent: deepseek-v4.1-flash
- **Prompt**: File a new enhancement issue to segregate change-scoped spec conformance tests from durable product validation tests
- **Done**: Created issue #407 using the sdw-spec remote issue create path after authoring validation passed (9 EARS ACs): two-suite model with tests/conformance/{specSlug}/ excluded from product discovery/affected selection, Step 4 gates.conformance, sdw-ship-pr pre-PR conformance and disposition gates, promote-or-retire delivery disposition, verification.conformanceTestCommand config, CI product-only product suite, and read-only inventory of existing spec-numbered tests. Included repo evidence: 201 test files, ~3,735 test calls, 87 added test files since 2026-12-15. No local spec or source files were modified.
- **Result**: PASS: issue #407 filed at https://github.com/jpolvora/spec-driven-workflow/issues/407; answer includes the recommended real-world separation model

### [2026-12-25 15:51] Agent: deepseek-v4.1-flash
- **Prompt**: Finish workspace maintenance, deliver security and effort-encoding specs via sdw-batch, and release
- **Done**: Committed imported specs 00376/00398, cleaned runtime state artifacts, pruned merged branches, and filed issue #399 for later skill audit. Delivered batch-1798218131070 2/2: 00385 PR #400 (privacy/redaction and branch/push/PR security gates, public visibility policy, run-state path normalization) and 00398 PR #401 (effort-variant encoding in dispatch references, prompts, and ship attribution). Fixed verification and public-scan gate blockers and one review thread. Bumped package.json, package-lock.json, and README.md to 0.23.0 and regenerated docs/index.html.
- **Result**: PASS: PRs #400 and #401 merged; batch completed 2/2; release v0.23.0

### [2026-12-25 00:22] Agent: deepseek-v4.1-flash
- **Prompt**: Fix the release validation test's SCM auth dependency after the v0.22.0 tag workflow failed, then retry release as v0.22.1
- **Done**: 00377 AC10 test now validates a temporary config copy with scmProvider none so release CI no longer requires gh auth; updated GitHub Actions checkout and setup-node to v7 (Node 24) across workflows to remove the Node 20 deprecation warnings; bumped package.json, package-lock.json, and README.md to 0.22.1 and rebuilt docs/index.html. The v0.22.0 tag workflow failed before publishing, so no GitHub Release exists for v0.22.0; this retries via v0.22.1.
- **Result**: PASS: AC10 passes locally with a clean unauthenticated HOME; release v0.22.1

### [2026-12-25 00:11] Agent: deepseek-v4.1-flash
- **Prompt**: Release v0.22.0 after batch-1798154624668 completed: 00377 fault-injection Step 4 gate and 00378 sdw-verify ad-hoc skill merged; 00376 refined pending not implemented
- **Done**: Delivered batch-1798154624668 (2/2): 00377 PR #381 merged (opt-in Step 4 fault-injection gate, config keys, node_modules isolation fix); 00378 PR #382 merged (ad-hoc sdw-verify skill, router/doctor registration, docs/site/evals/tests). Refined 00376 as pending without implementing. Bumped package.json, package-lock.json, README.md to 0.22.0 and regenerated docs/index.html.
- **Result**: PASS: batch-1798154624668 completed 2/2 with PRs #381/#382 merged; release v0.22.0

### [2026-12-24 22:33] Agent: deepseek-v4.1-flash
- **Prompt**: Deliver all pending SDW spec issues via sdw-batch and run a new release after the batch completes
- **Done**: Delivered batch-1798102760273 4/4: 00217 PR #373, 00216 PR #374, 00226 PR #375 (worktree overhaul), 00209 PR #379 (memory audit umbrella reconciliation with 6 owned traps archived, 24 archived-set preserved, 14 verified-fixed and 20 pending kept active, 30 out-of-scope active traps itemized). Reconciled 00209 PR merge locally and completed the batch; bumped package.json/package-lock.json/README.md to 0.21.0 and regenerated docs/index.html.
- **Result**: PASS: batch-1798102760273 completed 4/4 with all PRs merged and issue #340 closed; release v0.21.0

### [2026-12-24 09:39] Agent: deepseek-v4.1-flash
- **Prompt**: Fix the release validation test's SCM auth dependency after the v0.20.0 tag workflow failed, then retry release as v0.20.1
- **Done**: Spec 00224 AC6 test now validates a temporary config copy with scmProvider none so release CI no longer requires gh auth; bumped package.json, package-lock.json, and README.md to 0.20.1 and rebuilt docs/index.html. The v0.20.0 tag workflow failed before publishing, so no GitHub Release exists for v0.20.0; this retries via v0.20.1.
- **Result**: PASS: AC6 passes locally with a clean unauthenticated HOME; release v0.20.1

### [2026-12-24 09:14] Agent: deepseek-v4.1-flash
- **Prompt**: Implement issue #366 (spec 00224 repository-local sdw-release skill) via sdw-run full delivery and issue #367 (spec 00225 strictMode guardrail and sdw-spec grill/refine interview mode), then bump, promote, converge, merge, and release v0.20.0
- **Done**: Delivered 00224 (PR #370 merged, closes #366): repository-local .agents/skills/sdw-release/SKILL.md release sequence with AGENTS.md autoload and /sdw-release routing, plus gate fixes (stale test expectations, root permission-test guards, verification.timeoutMs 1200000, spec Exact-files wording); delivered 00225 (PR #369 merged, closes #367): strictMode config key default false with sdw-run spec-readiness guard and non-strict auto-ready transition, sdw-spec grill/refine interview command, tests and docs. Regenerated constitution (185 specs), synced package/package-lock/README/site to 0.20.0, recorded release changelog entry.
- **Result**: PASS: 00224 judge 10/10 (6/6 ACs), Step 7 review 0 blocking findings, CI test 22/24/26 and review green, PR #370 merged; 00225 PR #369 merged; release v0.20.0

### [2026-12-23 21:44] Agent: deepseek-v4.1-flash
- **Prompt**: Implement issues #338, #340, and #359 via sdw-batch in suggested order (00215, 00210, 00223), then bump, promote, converge, merge, release, and clean up
- **Done**: Delivered batch-1798067938389 (3/3, PRs #362/#363/#364 merged): 00215 dispatch identity provider inference for slashless Gemini models on antigravity, 00210 sdw-ship-pr --help and unknown-flag refusal, 00223 includeStateArtifacts config key with dedicated delivery complement commit, local no-PR fallback, force-add, review-scope exclusion, and custom stateDir/{skillsRoot} resolution across config, ship-pr, run, code-review, and fixer; refreshed the kimi-free opencode model catalog after subq-savant rename and archived fixed spec-memo traps. Tracked batch state artifacts and synced package/README/site to 0.19.0.
- **Result**: PASS: batch-1798067938389 completed 3/3; 00223 judge 10/10 (14/14 ACs), Step 7 review 0 findings; CI green for merged PRs; release v0.19.0

### [2026-12-23 13:55] Agent: deepseek-v4.1-flash
- **Prompt**: Deliver issues #350-#353 specs 00219, 00222, 00220, 00221 via import/refine/sdw-batch with monitor capture and retro, add AGENTS.md project-name rule, then bump, promote and release v0.18.1
- **Done**: Delivered batch-1798036445819 (PRs #356/#357/#358/#360 merged): 00219 sdw-retro aggregates local Step 7 review rounds and findings, 00222 sdw-doctor group-aware registration plus 163-entry dated legacy exemption with null allowlist fail-closed, 00220 Step 7 attempt-aware round integrity and duplicate-submit refusal, 00221 activeProfile/harness compatibility validation plus judge fallback provenance; added AGENTS.md package.json project-name rule, tracked batch state and monitor capture, and synced package/README/site to 0.18.1. Release also carries post-v0.18.0 deliveries 00212 (PR #355) and 00214 (PR #354).
- **Result**: PASS: batch-1798036445819 completed 4/4; CI green for merged PRs; sdw-retro rerun with captured events (0 candidates; 00221 recorded 2 step_failure events); release v0.18.1

### [2026-12-23 09:10] Agent: antigravity
- **Prompt**: Create the sdw-yolo skill (workflow skip with confirmation), deliver spec 00218 via full 8-step sdw-run, then bump and release v0.18.0
- **Done**: Delivered 00218 (PR #347 merged): new sdw-yolo skill (confirmation-gated plan, skipped-steps and responsibility notice, no edits before confirm), sdw-router yolo routing with word-boundary and negation guards, homeDir/ignoreGlobal forwarding fix in routePrompt, sdw-doctor, site, README, FEATURES, GLOSSARY and llms.txt sync (17 sdw-* skills, 18 discoverable), AGENTS.md harness activeProfile rule, tracked 00218 state artifacts, and bumped package/README/site to v0.18.0. Release also carries spec 00213 (PR #346, sdw-run task-finish error surface) and spec 00211 (PR #349, sdw-spec import dedupe and prefix-race guard).
- **Result**: PASS: judge 10/10, review 0 blocking (round 6/7), CI 4/4 green, PR #347 merged; release tag v0.18.0

### [2026-12-23 05:49] Agent: antigravity
- **Prompt**: Deliver split issue #331 specs 00204-00206 via full 8-step sdw-run on antigravity profile, commit valid state artifacts, and bump/release v0.17.0
- **Done**: Delivered 00204 (PR #339 merged: read-only sdw-monitor core, sdw-router integration, 16-skill site/docs/doctor sync), 00205 (PR #343 merged: opt-in --capture-errors mode, fail-open error_event_emitter.cjs, secret-redacted NDJSON dedup, cross-skill hooks, state.errors guards), and 00206 (PR #344 merged, closes #331: explicit --events and retro.events ingestion in sdw-retro and sdw-config schema/docs with traversal/symlink/redaction/markdown escaping). Preserved antigravity activeProfile (068ab253), updated 00201 AC8 and rename-guard state exclusion (Option A), filed issue #338, tracked 00204-00206 .sdw/state artifacts, fixed docs/llms.txt skill count (16/17), and bumped package/README/site to v0.17.0.
- **Result**: PASS: 00204/00205/00206 judges 10/10, reviews 0 blocking, CI green, PRs #339/#343/#344 merged, issue #331 closed; release tag v0.17.0

### [2026-12-23 01:42] Agent: deepseek-v4.1-flash
- **Prompt**: Import issue #333 and deliver refined spec 00207 via sdw-run full ship, then bump and release v0.16.11 and sync branches
- **Done**: Delivered spec 00207 (PR #335 merged): sticky constitution sidebar with viewport-bounded internal scrolling, sticky-safe overflow-x clip, accessible floating back-to-top control with always-visible choice, reduced-motion handling, reserved right gutter preventing content overlap, regenerated docs/constitution.html and site tests. Also removed kimi k3 from active profiles/catalog/builtin opencode-max, set explicit role llmConfig overrides (judge/fixer deepseek-v4.1-flash medium), raised scoreMin to 10, amended specs 00106/00201, filed issue #334, and bumped package/README/site to v0.16.11.
- **Result**: PASS: judge 10/10, review 0 blocking, CI test 22/24/26 green, PR #335 merged, issue #333 closed; release tag v0.16.11

### [2026-12-23 00:10] Agent: deepseek-v4.1-flash
- **Prompt**: Import pending GitHub issues and convert them to refined specs; set active opencode profile refine model effort to max
- **Done**: Imported open GitHub issue #333 as canonical dual-layer draft spec 00207-us-333-enhance-docs-sticky-constitution via sdw-spec import; #331 was already covered by specs 00204-00206. Refine-authoring subagent wrote the human prose and Implementation Plan (7 ordered steps, 8 EARS criteria matching the issue checklist, invariants, negative scenarios, validation commands, memory reconciliation). Synced index.specs.md and set profiles.opencode.refine.effort to max for opencode-go/deepseek-v4.1-flash.
- **Result**: PASS: 00207 authoring validation exit 0 (8 ACs); index registry row pending/PASS; sdw-config check llm_models_canonical PASS

### [2026-12-23 00:01] Agent: agent
- **Prompt**: Import and refine open GitHub issues into dual-layer specs, commit and push
- **Done**: Imported GitHub issue #331 and split it per Round 1 decisions into three canonical dual-layer awaiting-approval specs: 00204 (read-only sdw-monitor core and sdw-router), 00205 (opt-in --capture-errors, fail-open emitter reusing redactHistorySecrets, and skill hooks), and 00206 (sdw-retro --events and retro.events schema/defaults, carrying sourceIssue 331). Synced index.specs.md, validated all three with validate_spec.cjs --mode=authoring, and recorded the split decision in memo.
- **Result**: PASS on 00204 (8 ACs), 00205 (8 ACs), and 00206 (7 ACs); rules doctor 15/15 clean.

### [2026-12-22 23:30] Agent: deepseek-v4.1-flash
- **Prompt**: Deliver revived issue #222 (spec 00147-v02): widen Node compatibility to >=22.20.0 (22/24/26 transparent), update docs/site/AGENTS/README/CI, then ship, converge, merge, and release v0.16.10
- **Done**: Delivered spec 00147-v02 (PR #332 merged): widened `engines.node` and node_version_check fallback to `>=22.20.0`, kept `.nvmrc` 22 as the recommended default, added CI matrix 22/24/26, updated docs/constitution/site/AGENTS/README/FEATURES/tests, fixed Node 24/26 spec-reporter test-name parsing in fault_injection/out-of-fence probe, updated develop/master rulesets for matrix check contexts, regenerated docs site, and bumped package.json/package-lock to 0.16.10.
- **Result**: PASS (judge 10/10, review 0 blocking, CI matrix 22/24/26 green, PR #332 merged, released v0.16.10, issue #222 closed)

### [2026-12-22 21:42] Agent: muse-ember-1.1
- **Prompt**: Set llmConfig activeProfile to opencode, then sdw-batch the 3 new specs (full ship, converge, merge, release) and finish with sdw-retro
- **Done**: Delivered 00202 (dag_planner extraction/coverage fix, PR #328), 00203 (review dry-run/CI parity: repo-var timeout, PR-base target, unpinned @opencode/cli, documented local patch, PR #329), and 00201 (opencode-cheaper/opencode-max builtin profiles with repo custom opencode key kept, PR #330) via sdw-batch full mode, each judge 10/10 and converged with 0 review threads. Reviewer aligned to CI model (beam-contributor/high) and fixer to muse-ember-1.1/max mid-batch. Host manual fixes landed for the 00202 review-loop exhaustions (CR-501..CR-506, CR-706..CR-708 under raised ceilings), the 00203 AC4 bin unpin, and the overflow-unit finish gate. Restored turboBatch auto, bumped package.json/package-lock to 0.16.9, regenerated docs site.
- **Result**: PASS (batch-1797970630308 completed 3/3 in 5h25m; PR #328/#329/#330 MERGED; released v0.16.9)

### [2026-12-22 13:54] Agent: antigravity/gemini-helium
- **Prompt**: Deliver specs 00199 and 00200 via sdw-batch (full, ship, PR, converge, merge), update docs/website, and release v0.16.8
- **Done**: Merged PR #325 (00199: Gemini Helium/Hydrogen evaluation, agy CLI flags/effort-suffix dedup, Antigravity session evidence, agy models catalog fallback) and PR #326 (00200: activeProfile + default/opencode/antigravity profiles, active-only catalog validation, cmdParse effective merge, docs/website sync). Bumped package.json to 0.16.8 and regenerated docs site.
- **Result**: PASS (00199 10/10 PR #325 MERGED; 00200 10/10 PR #326 MERGED; released v0.16.8)

### [2026-12-22 12:45] Agent: antigravity/gemini-carbon
- **Prompt**: Create spec 00200 for named LLM configuration profiles (default, opencode, antigravity) and top-level activeProfile selector in config.json
- **Done**: Authored canonical spec 00200-add-named-llm-configuration-profiles-def covering activeProfile, profiles (default/opencode/antigravity), schema/init/sync integration, active-only catalog validation, and mid-session dispatch refresh; validated, audited, and synced index.specs.md
- **Result**: PASS (15 ACs, audit-spec zero findings, status draft, index synced)

### [2026-12-22 12:39] Agent: antigravity/gemini-helium
- **Prompt**: Fetch canonical agy/Google model IDs, update .sdw/config.json availableModels and llmConfig, and update spec 00199
- **Done**: Added 17 verified Google/Gemini IDs from live agy models to .sdw/config.json availableModels, set llmConfig to Profile A (Helium-first frugal with matched effort), and updated spec 00199 with effort-suffix deduplication (AC6) and live catalog data
- **Result**: PASS (spec 00199: 15 ACs, audit-spec zero findings; sdw-config llm_models_canonical PASS)

### [2026-12-22 12:30] Agent: antigravity/gemini-helium
- **Prompt**: Create spec 00199 evaluating Gemini Helium/Hydrogen models for SDW compatibility, agy CLI/auto-detection improvements, and low-cost high-benefit llmConfig profiles
- **Done**: Authored canonical spec 00199-evaluate-gemini-helium-and-hydrogen-mode with verified agy v1.5.27 findings, harness_adapters/sdw_config improvements, and Profiles A/B/C; validated and synced index.specs.md
- **Result**: PASS (14 ACs, status draft, index synced)

### [2026-12-21 06:05] Agent: deepseek-v4.1-flash
- **Prompt**: release v0.16.6: import issue #317 and deliver spec 00197 via sdw-batch, then bump and release
- **Done**: Delivered spec 00197 (issue #317, PR #320 merged): sdw-run Step 8 forwards sdw-ship-pr stderr live and announces the pollable ship-pr-<identity>.log path plus elapsed completion; ship-pr tees log/warn lines to the state-dir log file, scopes the implementation test-file prohibition to spec-declared regression tests, and adds finished/failed-after elapsed lines for long test-gate, review-fix, and fixer commands. Added backfill tests for 00194/00195 and new 00197 live-progress coverage; fixed the CI review newline defect (1cef38b). Bumped package.json/package-lock to 0.16.6, refreshed README version and tag example, regenerated docs site.
- **Result**: Spec 00197 judge 10/10, Step 7 clean, PR #320 converged and merged, batch completed 1/1; npm test 2486 pass, 0 fail, 1 skipped on Node 22; v0.16.6 release prepared for promotion to master and tag push.

### [2026-12-18 17:32] Agent: muse-ember-1.1
- **Prompt**: release
- **Done**: Released v0.16.4 with the spec 00193 GitHub adapter fix (issue #312, PR #313): sdw-ship-pr merged-PR observation now defers to an OPEN PR on the same head/base, requires headRefOid equality with current HEAD for the merged early exit, and the GitHub adapter selects the latest mergedAt merged row with headRefOid passthrough, so recurring develop-to-master release promotions run through the skill adapter instead of hand-rolled gh polling. Folded the stale area-sdw-ship-pr constitution prose (marker 142 to 155) in c40347e. Bumped package.json and package-lock.json from 0.16.3 to 0.16.4, refreshed README version and tagging example, regenerated docs site at 0.16.4.
- **Result**: Spec 00193 judge 10/10, clean Step 7 round 1, PR #313 merged and issue #312 closed; sdw-project check exit 0 with empty drift after the ship-pr area fold; npm test 2460 tests, 2459 pass, 0 fail, 1 skipped on Node 22; v0.16.4 promoted develop to master via sdw-ship-pr, tagged, and GitHub release published via release.yml

### [2026-12-18 15:21] Agent: muse-ember-1.1
- **Prompt**: update and commit reverse specs for later analysis. start release next v. sdw 0.16.3 next
- **Done**: Regenerated constitution reverse-specs with the fixed generator (17 specs, authoring-valid) and committed them with the area-sdw-batch reword (8f3bf34), excluding generated output from the 00188 HEAD-bundle test enumeration (5effc59). Delivered retro follow-ups from the 00190 retrospective: filed issues #307/#308, imported specs 00191/00192, and implemented both via full-mode batch batch-1797614276053 (00191 PR #309: command-mode prompt template rewrite fails closed on missing anchors; 00192 PR #310: pre-dispatch out-of-fence stale test probe with reviewer fix round). Bumped package.json and package-lock.json from 0.16.2 to 0.16.3, refreshed README version and tagging example, regenerated docs site at 0.16.3.
- **Result**: Both items judge 10/10; PRs #309 and #310 merged; npm test 2450 tests, 2449 pass, 0 fail, 1 skipped on Node 22; sdw-project check exit 0 with empty drift; v0.16.3 promoted develop to master, tagged, and GitHub release published via release.yml

### [2026-12-18 06:28] Agent: muse-ember-1.1
- **Prompt**: after converge/merge pr, import most 2 recent issues created/filed and sdw-batch run it them all (issues #300 and #301, specs 00189 and 00190)
- **Done**: Delivered batch batch-1797578875943 (2/2 full-mode items merged): spec 00189 (PR #304, issue #300) documents exactFileWaivers and conditional noChange/noChangeReason in every generated task prompt Evidence Schema with turbo acEvidence retained, host-only Step 3 waivers excluded, and a schema-completeness guard; spec 00190 (PR #305, issue #301) makes generated prompt submission ownership mode-aware (parent/host submits in subagent mode, CLI submits in command mode) with per-mode contract tests and golden hash pins reconciled. Bumped package.json and package-lock.json from 0.16.1 to 0.16.2, refreshed README version and tagging example, regenerated docs site footer at 0.16.2; constitution folds for both specs landed via ship hooks (check drift empty).
- **Result**: Both items judge 10/10 and clean Step 7 round 1, PRs #304 and #305 converged and merged; npm test 2429 tests, 2428 pass, 0 fail, 1 skipped on Node 22; sdw-project check exit 0; v0.16.2 promoted develop to master, tagged, and GitHub release published via release.yml

### [2026-12-18 02:59] Agent: muse-ember-1.1
- **Prompt**: next v will be 0.16.1 after this fix. import and sdw-run fix pr converge merge full ship and release (issue #299, spec 00188)
- **Done**: Delivered spec 00188 via full sdw-run (PR #302 merged): reverse-specs generated plan steps are now builder-scoped and carry no area-name tokens, so prohibition-bearing Area 1 prose survives authoring validation as an acceptance target while the Area 1/Area 2 conflict detector stays unchanged for hand-authored specs; regression coverage pins AC1-AC6 including the HEAD-bundle round trip, four prohibition variants, staging failure leaving previous output intact, and neutral provenance with no original-spec references. Filed follow-up issues #300 (task prompt evidence schema omits exactFileWaivers and noChange fields) and #301 (Finish Command contradicts subagent finish ownership) from defects hit during the run. Bumped package.json and package-lock.json from 0.16.0 to 0.16.1, refreshed README version and tagging example, regenerated docs site footer at 0.16.1; constitution bundle was already folded by the ship hook (check drift empty).
- **Result**: Judge 10/10, Step 7 clean round 1, PR #302 converged and merged; npm test 2410 tests, 2409 pass, 0 fail, 1 skipped on Node 22; sdw-project check exit 0; v0.16.1 promoted develop to master, tagged, and GitHub release published via release.yml

### [2026-12-18 01:35] Agent: muse-ember-1.1
- **Prompt**: update / regenerate constitution then commit, push, release (confirmed: full stale-prose refresh in 7 areas, prior develop-to-master release pattern at v0.16.0)
- **Done**: Refreshed stale constitution area prose from the specifications folded after each synthesized-through marker (general 131 to 133: configurable turbo guardrail limits with manifest policy snapshot; scm 133 to 135: two-layer SCM issue create and active-run routing with unavailable-SCM fallback; sdw-batch 124 to 125: queue Started/Ended/Elapsed timing; sdw-config 126 to 127: retro candidate keys published in both schema copies; sdw-run 134 to 149: role capability briefs, ordered-step DAG coverage, declared-target turbo counting, capped judge diff with Step 4 gate reuse, tree-hash Step 8 test-gate dedupe, Step 7 round-1 early stop, turbo regression-test persistence, per-dispatch llmConfig resolution, session-first harness detection; sdw-ship-pr 135 to 142: PR delivery summary without mid-sentence truncation or stale body, already-merged early exit; sdw-spec 116 to 147: single Invariants scaffold emission, issue-create title derived from body H1), superseded the stale harness precedence claim in general, ran a non-force bootstrap preserving all agent prose, and bumped package.json and package-lock.json from 0.15.0 to 0.16.0 with README version and tagging example refreshed and docs site footer plus constitution page regenerated via node scripts/build-site.cjs; no functional code changed since v0.15.0, so this release carries the refreshed constitution, docs, and version only
- **Result**: npm test 2403 tests, 2402 pass, 0 fail, 1 skipped on Node 22; sdw-project check exit 0 with empty drift (135 pre-existing spec-validation advisories on historical specs remain warnings); sdw-config check PASS; sdw-rules doctor 0 violations; verify_skills PASS; v0.16.0 promoted develop to master, tagged, and GitHub release published via release.yml

### [2026-12-18 00:00] Agent: muse-ember-1.1
- **Prompt**: after merged full shipped, prepare a release and ship it: bump version, PR, converge, merge (following full sdw-run delivery of spec 00187, issue 294)
- **Done**: Bumped package.json and package-lock.json from 0.14.0 to 0.15.0, refreshed README version and tagging example, regenerated docs site footer and constitution page, refreshed the constitution ledger via non-force bootstrap (stale-prose drift in 7 areas pre-existing, prose preservation by design); release closes batch batch-1797519924345 (spec 00185 PR #290, issue-create title derived from the body H1; spec 00183 PR #291, turbo runs persist spec-declared regression tests with fail-closed evidence gate; spec 00184 PR #292, per-dispatch llmConfig resolution honoring mid-session model changes from the next dispatch) and follow-ups spec 00186 (PR #295, turbo target-file resolution counts Exact-files declarations including root-level files) and spec 00187 (PR #296, harness detection prefers running-session evidence over installed-harness markers so subagents inherit the session harness); gap issues #293 and #294 filed from the batch retro and delivered as specs 00186 and 00187
- **Result**: npm test 2403 tests, 2402 pass, 0 fail, 1 skipped on Node 22; sdw-config check PASS; v0.15.0 promoted develop to master, tagged, and GitHub release published via release.yml

### [2026-12-15 16:16] Agent: muse-ember-1.1-free
- **Prompt**: after ending this batch, execute a merge to master/release bumping the version, so we release a new version today for consumers update
- **Done**: Bumped package.json and package-lock.json from 0.13.0 to 0.14.0, refreshed README version and tagging example, regenerated docs site footer and constitution page, folded newly merged specs into the constitution ledger via non-force bootstrap (stale-prose drift in 6 areas pre-existing, prose preservation by design); release closes dual-layer batch batch-1797324397187 (spec 00149 two-layer format imported and delivered first): spec 00140 (PR #230, stale memory traps cleanup turbo-verified), spec 00141 (PR #231, memory reconciliation at delivery), spec 00146 (PR #236, sdw-batch status queue table), spec 00152 (PR #238, affected-file test selection foundation: verification.testScope/affectedTestCommand, selector module, fail-closed fallbacks), spec 00153 (PR #239, affected selection completion: worker prompts focused-only, --full-tests run-state lock), spec 00156 (PR #240, sdw-config init hint + autoload-plan core flow), spec 00157 (PR #244, autoload-apply insertion/idempotence with fence/CRLF/symlink hardening), spec 00155 (PR #245, autoload refusals + check warning + snippet single-source + install docs/glossary), spec 00148 (PR #248, sdw-project init LLM-guided project creation with PRD review gate); specs 00151/00145 split per Step 3 cap into 00152/00153 and 00156/00157/00155; follow-up issues filed #232 (turbo guardrail config), #233 (SCM issue format/default during runs), #237 (DAG cap config), #241 (queue timing table), #247 (fix-finish verification gate + doctor purity scan)
- **Result**: npm test 1894 tests, 1893 pass, 0 fail, 1 skipped on Node 22; sdw-config check PASS (9 llmConfig roles canonical); v0.14.0 promoted develop to master, tagged, and GitHub release published via release.yml

### [2026-12-14 17:52] Agent: muse-ember-1.1-free
- **Prompt**: bump and release new version from the current implemented new merged PRs
- **Done**: Bumped package.json and package-lock.json from 0.12.0 to 0.13.0, refreshed README version and tagging example, regenerated docs site footer and constitution page; refreshed stale constitution area prose (general, sdw-retro, sdw-run, sdw-ship-pr, sdw-spec) with a non-force bootstrap (check clean); release includes spec 00129 (PR #198, sdw-retro session transcript finder searching OpenCode data directory roots), spec 00130 (PR #199, sdw-run prompt hash pins with portable checkout-independent identity), spec 00132 (PR #202, sdw-ship-pr convergence waits emit segmented progress logging), spec 00131 (PR #203, LLM-authored spec import: preparation-only script plus refine-model authoring), spec 00133 (PR #204, harness auto-detection canonical ids, aliases, precedence), and the grilled split specs 00134/00135 awaiting approval
- **Result**: npm test 1464 tests, 1463 pass, 0 fail, 1 skipped on Node 22; sdw-rules doctor and verify_skills PASS; sdw-project check clean; v0.13.0 promoted develop to master, tagged, and GitHub release published via release.yml

### [2026-12-13 17:27] Agent: opencode-go/gemini-4-argon
- **Prompt**: Update spec, docs, README, AGENTS, website and constitution; commit, bump version, push, PR, converge, merge, release; fix the sdw-ship-pr native-watch hang and raise agentic reviewer effort to high
- **Done**: Bumped package.json and package-lock.json from 0.11.0 to 0.12.0, refreshed README version and tagging example, regenerated docs site footer and constitution page; release includes spec 00127 (sdw-run dispatch prompt texts externalized to templates/*.md with byte-identical rendering, split-judge protocol moved to an on-demand reference, second-pass dedup), spec 00128 (native watch run association derived from the check rollup, per-run watch timeout bound, poll fallback when any watched run fails, Azure DevOps bounded poll fallback tied in, Gitea documented unsupported), spec 00126 implementation merged since v0.11.0 (PR #189), and the agentic code-review variant raised from low to high in CI variable, workflow fallback, and dry-run defaults
- **Result**: npm test 1400 tests, 1399 pass, 0 fail, 1 skipped on Node 22; sdw-rules doctor and verify_skills PASS; v0.12.0 promoted develop to master, tagged, and GitHub release published via release.yml

### [2026-12-13 15:33] Agent: muse-ember-1.1-free
- **Prompt**: Bump version and generate new release for consumers updating installs; update website and constitution page; check AGENTS.md and README.md
- **Done**: Bumped package.json and package-lock.json from 0.10.0 to 0.11.0, refreshed README version and tagging example, regenerated docs site footer and constitution page; folded missing implemented spec 00096 into the constitution ledger, refreshed stale area prose (general, scm, sdw-batch, sdw-retro, sdw-run, sdw-ship-pr) with a non-force bootstrap (check clean), and verified AGENTS.md/README.md carry no stale version or effort claims; release includes delivered specs 00117 (autoCleanUpFeatureBranchesAfterMergedPR), 00118 (proactive same-class review sweep), 00119 (split-judge completion), 00120 (resume re-drives ship convergence), 00121 (PR descriptions via REST), 00122 (worker environment determinism), 00123 (no-change task finish), 00124 (xhigh/max/default llmConfig efforts), 00125 (ship-pr resolution LLM attribution), the drafted ready-to-implement spec 00126 (#185 task prompt spec-prefix ids), and the llmConfig effort rebalance for the OpenCode Go allowance
- **Result**: npm test 1381 pass, 0 fail, 1 skipped on Node 22; site tests 45 pass, 1 skipped; sdw-project check clean; v0.11.0 promoted develop to master, tagged, and GitHub release published via release.yml

### [2026-12-12 00:54] Agent: muse-ember-1.1-free
- **Prompt**: Bump version, push, new release via develop to master promotion on GitHub
- **Done**: Bumped package.json and package-lock.json from 0.9.0 to 0.10.0, refreshed README version and tagging example, regenerated docs site footer; release includes sandbox promote landing spec 00083 in the real workspace (promote-eval judge/review, ship-ready, PR #124), dispatch envelope model/effort visibility with sandbox --root follow-ups (00094, PR #122), sandbox promote command with clone fence and post-merge gates/judge/review (00093, PR #123), and sdw-batch awaiting_merge reconciliation with synced-base delegation and recorded Step 8 merge outcomes (00095, PR #125)
- **Result**: npm test 905 pass, 0 fail, 1 skipped on Node 22; v0.10.0 promoted develop to master, tagged, and GitHub release published via release.yml

### [2026-12-11 17:13] Agent: muse-ember-1.1-free
- **Prompt**: Ship spec 00092 static site and update local review dry run to opencode-v2 Ember defaults
- **Done**: Replaced pinned opencode-ai 1.19.1 (v1) with @opencode/cli 2.5.1 (opencode2); bin/review-dry-run.cjs defaults to engine opencode-v2, model opencode-go/muse-ember-1.1-free, variant low with pinned v2 binary resolution; README/AGENTS/FEATURES synced
- **Result**: npm run review:dry now mirrors the CI PR review configuration; resolver smoke test confirms v2/Ember/low defaults and pinned 2.5.1 binary

### [2026-12-11 16:37] Agent: muse-ember-1.1-free
- **Prompt**: Bump version, PR to master and release version for clients updating
- **Done**: Bumped package.json and package-lock.json from 0.7.0 to 0.8.0 and refreshed the README packaging version and tagging example; the release includes the coarse-area constitution update with router agent-block precedence and CI spec-validation exclusion (spec 00090, PR #117), the dsh DeepSeek Harness adapter with CLI prompt escaping and convergence fixes (spec 00091, PR #118), the llmConfig full-object per-role effort form, product constitution enablement and bootstrap over implemented specs, feature/documentation/configuration updates, and the draft sdw-static-site spec (00092)
- **Result**: Suite 784/784 on Node 22; validate_evals 15 files across 15 skills; verify_skills PASS; sdw-rules doctor 0 violations; v0.8.0 tagged and published

### [2026-12-11 16:00] Agent: agent
- **Prompt**: regenerate/bootstrap constitution (second pass) because the feature was updated from previous version
- **Done**: Re-ran non-force sdw-project bootstrap over 59 implemented specs / 15 coarse areas (00089 first-pass areas superseded by 00090 update), audited each area Current state against its newest spec and current sdw_project.cjs, refreshed the sdw-project area prose with behaviors the first-pass text omitted (update without --spec folding all missing specs, update refusing ghost ledger rows with bootstrap as the rebuild path, router-first agent-block collection over orphan subfiles, Summary-lead-only fallback prose, --force overwriting identical files, non-force bootstrap pruning superseded areas, missing-marker stale-prose exemption), then ran a final non-force bootstrap
- **Result**: bootstrap preserved refreshed agent prose verbatim; sdw-project check clean (exit 0, no drift: 59 specs, 15 areas, synthesized-through current per area); sdw_project suites 66/66 and full npm test 772/772 on Node 22.23.5; changes left uncommitted in working tree

### [2026-12-11 14:20] Agent: muse-ember-1.1-free
- **Prompt**: Merge develop into master and release version 0.7.0 (following spec 00089 / GitHub issue #114 implementation)
- **Done**: Bumped package.json and package-lock.json from 0.6.0 to 0.7.0 and refreshed the README version badge, current-release line, and tagging example; the release includes the optional Product Constitution (new sdw-project skill with update/bootstrap/check, constitution config schema and validation, sdw-ship-pr delivery hook, sdw-router and sdw-rules wiring, spec 00089 via PR #115) and the per-role llmConfig reviewer/judge model configuration import
- **Result**: Suite 748/748 on Node 22; validate_evals 15 files across 15 skills; verify_skills PASS; sdw-rules doctor 0 violations; v0.7.0 tagged and published

### [2026-12-09 21:12] Agent: deepseek-v4.1-flash
- **Prompt**: Release version 0.6.0 from current develop
- **Done**: Bumped package.json and package-lock.json from 0.5.7 to 0.6.0 and refreshed the README version badge, current-release line, and tagging example; the release includes per-skill evals with a packaging gate and repaired eval content (00086, 00087), canonical llmConfig model validation with schema-default filling on init and sync (00088), the mtime-based judge freshness rule, and the gh statusCheckRollup fallback
- **Result**: Suite 701/701 on Node 22; validate_evals 14 files across 14 skills; verify_skills PASS; sdw-rules doctor 0 violations; sdw-doctor PASS 0 warnings; v0.6.0 tagged and published

### [2026-12-09 09:56] Agent: deepseek-v4.1-flash
- **Prompt**: Release version 0.5.7 updated with current develop
- **Done**: Bumped package.json and package-lock.json from 0.5.6 to 0.5.7 and refreshed the README version badge, current-release line, and tagging example; release includes package.json-sourced skill versions, the README landing-page fix, the opencode-v2 reviewer configuration, and the retro suggested-command fix
- **Result**: Suite 621/621 on Node 22; verify_skills PASS; sdw-rules doctor 0 violations; sdw-doctor PASS 0 warnings; v0.5.7 tagged and published

### [2026-12-09 09:47] Agent: deepseek-v4.1-flash
- **Prompt**: Remove hardcoded versions from skill bodies and reference the package.json version for the LLM to read and render
- **Done**: Removed the version key from all 14 skills/*/SKILL.md frontmatter and added a directive that reads version from package.json and renders v<version>; dropped the version requirement from sdw-doctor, resolved canonical skill versions from package.json in sdw-router, and made verify_skills reject hardcoded versions and require the directive; updated AGENTS.md authoring standard, doctor docs, and packaging/router tests
- **Result**: Suite 621/621 on Node 22; verify_skills PASS; sdw-rules doctor 0 violations; sdw-doctor PASS with 0 warnings

### [2026-12-09 09:32] Agent: deepseek-v4.1-flash
- **Prompt**: Reconfigure PR review actions to the latest agentic-code-reviewers with the opencode-v2 engine
- **Done**: Updated agentic-code-review.yml to default to opencode-v2 / opencode-go/beam-contributor / low through the SDW_CODE_REVIEW_* variables; removed the pinned OpenCode 1.19.1 install and the provider patch so the latest release runner resolves or installs its own CLI; updated AUTOMATION.md, spec 00011, and the workflow test; fixed the retro suggested-command defect reported by the previous review round
- **Result**: Suite 621/621 on Node 22; spec validation PASS; repository variables set to opencode-v2 / beam-contributor / low; branch pushed to re-run the review

### [2026-12-09 09:08] Agent: deepseek-v4.1-flash
- **Prompt**: Release version 0.5.6 from current develop: sync version, refresh docs, and make GitHub serve the root README
- **Done**: Bumped package.json and package-lock.json from 0.5.0 to 0.5.6; moved .github/README.md to .github/AUTOMATION.md so GitHub serves the root README as the landing page, updating spec 00011 and its test; refreshed the README architecture tree, 15-skill install inventory, sdw-retro/sdw-changelog usage, and a Versioning & Releases section; corrected the FEATURES roadmap to the two pending specs
- **Result**: Suite 621/621 on Node 22; spec validation PASS (20 ACs); sdw-rules doctor 0 violations; packaging verify PASS; v0.5.6 tagged and published

### [2026-11-21 23:59] Agent: agent
- **Prompt**: Release version 0.5.0 updated with current develop
- **Done**: Bumped version to 0.5.0 across package.json and package-lock.json, incorporating configurable testing features toggle (spec 00074, PR #89), enabling test generation/execution suppression when disabled, and zero work loss working tree preservation directives
- **Result**: Suite 504/504 passed; code review converged; ready for promotion PR into master and v0.5.0 release tag

### [2026-11-21 19:57] Agent: agent
- **Prompt**: Release version 0.4.0 updated with current develop
- **Done**: Bumped version to 0.4.0 across package.json and package-lock.json, incorporating Node 22 pin (PR #86) and test/implementation agent segregation in orchestrator dispatch (spec 00073, PR #87)
- **Result**: Suite 490/490 passed; doctor 0 violations across 14 skills; ready for promotion PR into master and v0.4.0 release tag

### [2026-10-29 09:36] Agent: deepseek-v4.1-flash
- **Prompt**: Promote develop to master
- **Done**: Recorded the promotion of specs 00041 (versioned spec files) and 00071 (autonomous delivery state sync, issue #81) plus the registry and update --force repairs; convergence on the promotion PR fixed the --force lifecycle reset, the foreign-table absorption in readTrailingBlock, and the silent registry-row skip in Step 6, then merged through PR #83 and fast-forwarded develop to the result
- **Result**: master = 16dac7d; checks promotion-guard, test, and review all passed; suite 464/464; no open review threads

### [2026-10-21 19:53] Agent: agent
- **Prompt**: Run spec 044: add .gitattributes and per-task checkpoint save in sdw-orch DAG
- **Done**: Added repo-root .gitattributes with text=auto and eol=lf pins, normalized the worktree to zero w/mixed, added a per-task scoped checkpoint commit plus sdw-checkpoint-{runId}-{taskId} tag on accepted task finish with --no-task-checkpoint opt-out, gated the save behind the pre-commit secret scan over the correct tree, and updated orchestrator_protocol.md, SKILL.md, and tests
- **Result**: Delivered in PR #34 (delivery commit 32571de, score 10/10, review converged); suite 405/405

### [2026-10-25 21:16] Agent: deepseek-v4.1-flash
- **Prompt**: Roll the product back to its optimal feature set after scoring the 20 latest specs (option A: reset to the lean point and replay the keeps)
- **Done**: Reset develop to c7b56fa (2026-10-22, PR #38), replayed spec 00059 and 00063, ported the spec 00069 target-file rule onto the lean planner, archived 12 reverted specs in the registry, and pinned markdown to LF so text assertions run on Windows
- **Result**: 68,176 to 35,750 lines in skills and tests (-48%), 814 to 442 tests, suite 442/442 in 47s, doctor PASS with 0 warnings; dropped the reporting, telemetry, fresh-verify, AC-ledger, batch-merge, per-role-model, issue-sync, and DAG-classifier clusters; pre-cut state at tag pre-cut-2026-10-25
### [2026-10-26 08:06] Agent: deepseek-v4.1-flash
- **Prompt**: Collapse the duplicate buildCommand/testCommand config keys to verification.*
- **Done**: Removed the flat keys from both schemas, config defaults, validation and every gate; sdw-orch and sdw-ship-pr now read erification.buildCommand and erification.testCommand only; loadConfig throws on a legacy flat key naming the replacement; config spec, orchestrator protocol and FEATURES updated
- **Result**: Promoted in PR #76 (merge a992a76, review thread on the silent legacy-key fallback fixed in d89af6d); suite 443/443
### [2026-10-27 09:48] Agent: deepseek-v4.1-flash
- **Prompt**: Rename the sdw-orch skill to sdw-run
- **Done**: Moved the skill to skills/sdw-run with the sdw_run.cjs entry script, rewrote 63 live files (610 mentions), dropped the orch, sdw-orchestrator, and implement aliases, moved the DAG fallback bucket to run, updated router, doctor, batch, config schema descriptions, docs, and directory structure, renamed 7 test files, and added a guard test that fails on any live reference to the retired name
- **Result**: Merged in PR #78 (merge 60ca9fa, delivery commit bc169a4, review converged with 0 threads); suite 446/446 in 51s, both doctors PASS
### [2026-10-27 14:32] Agent: deepseek-v4.1-flash
- **Prompt**: Promote develop to master
- **Done**: Merged origin/master back into develop to clear the out-of-date block, shipped develop to master through PR #79, waited out the two queued test runs after the skill's own merge attempt was refused by branch policy, then merged and fast-forwarded develop to the result
- **Result**: master = 397a3ed = develop, tree diff 0 lines; checks promotion-guard, test (two runs), and review all passed; suite 446/446 in 59.5s