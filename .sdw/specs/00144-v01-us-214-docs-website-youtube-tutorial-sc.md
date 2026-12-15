---
id: "214"
slug: 00144-v01-us-214-docs-website-youtube-tutorial-sc
title: "docs(website): YouTube tutorial screenplay + website How-to guide (implement later)"
source: github
sourceIssue: 214
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/214
type: feature
status: draft
specDate: 2026-12-15
---
# Specification — docs(website): YouTube tutorial screenplay + website How-to guide (implement later)

## Part 1 — For humans

Goal: Give SDW one honest, shootable tutorial script and a later website How-to page built from that same script, so a developer already using an AI coding agent sees a written specification go in and a verified pull request come out, with named gates deciding each advance.

Why: Developers using an AI coding agent often improvise one-off prompts with no shared contract and no named gates, so delivery rests on chance and a single chat thread. Issue #214 therefore preserves one source with two gated uses: a shootable 28 to 34 minute screenplay for presenting SDW, and a later website How-to page converted from that same screenplay, so narration, chapters, transcript, commands, vocabulary, and version references stay one truth instead of drifting apart.

User-visible change: A presenter now has a recordable script (Scenes 1 to 14, chapters 00:00 to 30:30) with recording prep, fallbacks, and presenter references held behind the scenes. Later, website visitors gain a linked tutorial destination with the published video, a full transcript, the chapter list, and a modes decision aid. This revision itself adds no recorded video and no website page; it makes the reading path clear, human summary first and the executor brief below.

Scope: The preserved issue body under Description (§1 to §10) in full: video framing and timestamps in §1, recording preflight and the CSV-export demo spec in §2, the screenplay in §3, presenter references in §4 to §7, the website implementation brief in §8, the say-this-not-that corrections in §9, and follow-up video seeds in §10. The Evidence in the preserved sections ties the demo shape (one small feature shown twice, full run and turbo) to the website brief's chapter order, modes table, and transcript; the §8 website build is described here as later gated work and gets its own stage in Area 2.

Out of scope: shooting footage on camera during this authoring pass.

Human-owned decisions: The presenter owns the recording take, the final chapter timestamps adjusted to the cut, approval of §3 SAY lines as the transcript source, and publication of the video before its URL enters the website. The demo spec author owns replacing its fifth placeholder criterion with a real rule or deleting it. The website implementer owns the page shape choice following the constitution-page precedent. Command freshness stays a same-day check against README before website work starts.

## Part 2 — For the implementing agent

### Steps

1. Treat the preserved issue body (§1 to §10 under `## Description`) as the single source text: record §3 Scene 1 to Scene 14 SAY lines near-verbatim where quoted, and convert those same SAY lines later into website copy and transcript. Keep scenes self-contained so the edit order stays flexible.
   Done when: every quoted line planned for the take traces to §3, and the §1 chapter timestamps (00:00 to 30:30) match scene order with adjustments recorded against the final cut.
2. Finish the §2.1 and §2.2 recording preflight in a throwaway consumer repository: the demo app builds and tests green, real tokens, keys, and personal paths stay off screen (crop or blur `gh auth status` output), the terminal is 14pt or larger with a visible prompt, the editor is limited to the demo app, `.sdw/specs/`, `.sdw/config.json`, and `.sdw/state/<runId>/` artifacts, unrelated tabs and notifications are closed, and one complete pre-recorded full `sdw-run` is retained for playback with the turbo run ready live at 20:30.
   Done when: the §2.1 checklist is walked end to end on the demo machine, `npm test` is green in the demo app, and `.sdw/state/<runId>/` artifacts from the pre-recorded run exist.
3. Prepare the §2.3 demo spec ("Add CSV export to the orders list") for the demo app before the take: Export CSV button, `orders.csv` download, id/customer/total/status columns, header-only CSV when zero visible orders, and the real fifth rule substituted for the placeholder or the placeholder criterion deleted. Brief the presenter that 4 to 5 criteria deliberately fit both the full path and the turbo guardrail (at most 15 criteria, at most 6 resolved target files).
   Done when: a read-through of the demo spec finds zero placeholder criteria (preserved criterion AC14) and the §2.4 fallback table sits beside the script.
4. Record Scenes 1 to 14 (§3) in chapter order (hook, what SDW is, install, workspace tour, writing the spec, router and rules, the 8-step `sdw-run` pipeline with a safe live `--dry-run`, quality gates, modes compared, the 15 skills, use cases, config knobs, myths, recap), using §2.4 fallbacks when a live step stalls: disclose pre-recorded playback on screen, cut to retained artifacts for judge or grilling pauses, and retake a scene after an off-screen fix when a command fails.
   Done when: all 14 scenes exist in take order, timestamps are set from §1 and adjusted to the final cut, and any disclosed playback or retake is noted in the take log.
5. Keep presenter references behind the scenes: §4 skill catalog (15 `sdw-*` skills grouped in Scene 10, plus discoverable `ws-memo`), §5 modes cheat sheet, §6 expanded use cases, §9 say-this-not-that corrections, and §10 follow-up seeds stay off the main take. Copy every spoken command only from §7 (verified against `README.md`), use `GLOSSARY.md` nouns verbatim, state the canonical-repo `node skills/...` versus consumer `node .agents/skills/...` path note once, and read `version` from `package.json`, spoken as "the current release".
   Done when: a command-by-command diff of the take script against §7 and `README.md` shows zero invented flags, and a vocabulary sweep finds zero banned synonyms (backlog of stories, ticket, rehearsal, fast mode).
6. Hold the §8 website stage at its definition of ready: the published video URL exists, §3 SAY lines are approved as transcript source, and §7 commands are re-verified against `README.md` on the implementation day. Until that gate closes, the embed stays empty and the URL stays unpublished in copy.
   Done when: the three gate items are checked with dated evidence, or website work is explicitly deferred in the delivery note.
7. Build the §8 tutorial destination in that later stage: a dedicated generated page linked from the main navigation in `docs/index.html` (constitution-page precedent, parked page-shape choice), containing the published video embed, the §1 chapter list, and the install block copied from the existing install section (project and global variants, init, doctor); write copy in the §8 AC2 order, add the transcript from §3 SAY lines with per-chapter timestamp headings, and add the modes-at-a-glance aid (dry-run preview, sandbox rehearse, turbo quick fix, batch queue, second-pass drift repair, full default) linking each mode to its chapter.
   Done when: the built page shows the navigation link, embed, chapter list, install block, transcript headings matching YouTube timestamps, and six modes-at-a-glance chapter links.
8. Keep website integrity in the same change: every command matches §7 verbatim with consumer paths (`.agents/skills/...`) by default plus a one-line canonical-repo path note, the modes table states the turbo guardrail (at most 15 criteria, at most 6 resolved target files, skips only Steps 3, 5, and 7) and retained tests, security, and Step 8 with dry-run creating nothing and sandbox running in an isolated clone, vocabulary follows `GLOSSARY.md` (spec index, spec as document, sandbox as clone, score as per-criterion conformance), canonical detail is linked (README quickstart and `sdw-run` contract, `FEATURES.md`, `GLOSSARY.md`, constitution page) rather than duplicated, and version references are generated from `package.json` by the site build.
   Done when: page review against §7, `README.md`, `GLOSSARY.md`, and `package.json` finds zero flags absent from README, zero invented URLs, and zero hardcoded versions in new copy.
9. Run the site build process for the website stage: when skill catalog data changes, regenerate the skills-data island with `node scripts/build-site.cjs` (never hand-edit the island), then run both site tests, and keep `docs/index.html` plus the new page copy in sync with `README.md` and `FEATURES.md` in the same change.
   Done when: `node scripts/build-site.cjs` completes, both site tests pass, and a sync read of page copy against `README.md` and `FEATURES.md` shows no stale claim.

Acceptance criteria AC1 to AC32 live once, as EARS lines, in the preserved `## Acceptance Criteria` section below; that Area 2 list is normative and Area 1 carries no criterion list.

Exact files and symbols: preserved `## Description` §1 to §10 (screenplay §3, command cheat sheet §7, website brief §8), `README.md` quickstart and `sdw-run` contract, `FEATURES.md`, `GLOSSARY.md`, `package.json` `version`, `docs/index.html` (main navigation, install section, constitution-page precedent), `scripts/build-site.cjs` skills-data island, `tests/sdw_site.test.cjs`, `tests/sdw_site_interactions.test.cjs`, demo surfaces `.sdw/specs/`, `.sdw/config.json`, `.sdw/state/<runId>/`, command anchors `sdw-run` (Steps 1 to 8, `--dry-run`, `--turbo`, `--sandbox`, batch, `--second-pass`), `sdw-doctor check`, `gh auth status`.

Invariants & edge cases (full normative text in the preserved `## Invariants & Edge Cases` below): producers are the presenter recording package, the throwaway demo repository with its retained run artifacts, the later website implementer and site build, and `package.json` for versions; consumers are recording viewers, website and transcript readers, and the §8 implementer. Ordering keys are §1 timestamps, §3 scene order, and the §8 in-order copy list. Legacy inputs (`docs/index.html`, constitution page, skills-data island, `README.md`, `FEATURES.md`, `GLOSSARY.md`) are read, never migrated; the island is regenerated by `node scripts/build-site.cjs`. Failure-after-success follows §2.4: name the failed command verbatim, stop, fix off camera, retake the scene, and narrate a gate failing closed.

Negative scenarios (full text in the preserved `### Negative & Failing Test Scenarios` below):

- The demo spec retains its placeholder criterion at take time (preserved AC14, AC15): the recording gate fails until the real fifth rule replaces it or the placeholder is deleted.
- A live command fails on camera: expect the presenter to name the error verbatim, stop, fix off camera, and retake the scene (§2.4), rather than editing around the failure.
- Tutorial copy invents a video URL, shows a flag absent from `README.md`, or hardcodes a version (preserved AC19, AC24, AC27): page review fails until the published URL, the §7-verbatim command, and the `package.json`-generated version replace it.
- Skill catalog data changes and the island stays stale: expect the site tests to fail; regenerate with `node scripts/build-site.cjs` (never hand-edit the island) and re-run both site tests.

### Validation commands

- Spec authoring: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00144-v01-us-214-docs-website-youtube-tutorial-sc.md`
- Recording stage: walk the §2.1 checklist, confirm demo `npm test` green, and confirm `.sdw/state/<runId>/` artifacts exist for the pre-recorded full run.
- Website stage only, when skill catalog data changes: `node scripts/build-site.cjs` (regenerates the skills-data island; never hand-edit the island).
- Website stage only: `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`

## Description

# YouTube tutorial screenplay for presenting this project, plus the website "How-to / Guide" to implement from it later

> **How to use this issue (read first)**
>
> 1. **For recording:** §3 is the shootable screenplay. Record from it verbatim where lines are in quotes.
>    §1, §2 and the appendices are prep, chapters, and fallback notes.
> 2. **For the website (later, separate implementation):** §8 is the implementable brief.
>    Nothing in this issue writes anything to the project or to `docs/` yet.
>    Whoever implements §8 converts the screenplay into website copy, embeds the
>    published video, and keeps README / FEATURES / GLOSSARY / site in sync.
> 3. **Vocabulary is authoritative in `GLOSSARY.md`.** Use its nouns verbatim on camera:
>    say "spec index (backlog)" once, then "spec index". Never call the backlog a sprint queue.
> 4. **Do not hardcode the version on camera.** Read `version` from `package.json` at record time
>    (v0.13.0 at the time of writing) and say "the current release".

---

## 1. Video at a glance

| Item | Value |
|---|---|
| Working title | *Spec in. Verified PR out. A tour of Spec-Driven Workflow (SDW)* |
| Target length | 28 to 34 minutes recorded; publish with the chapter timestamps in §2 |
| Audience | Developers already using an AI coding agent (OpenCode, Claude Code, Cursor, Codex, Antigravity, dsh) who want repeatable, gated delivery instead of one-off prompts |
| One promise to repeat | "A written specification goes in; a verified pull request comes out; only named gates decide whether work advances." |
| Demo shape | One small feature, shown twice: full `sdw-run` path (narrated playback of a pre-recorded run plus live `--dry-run`) and `--turbo` quick-fix path (live, if time allows) |
| Canonical commands | §7 cheat sheet only. Do not invent flags on camera. |

### Chapter timestamps (set these in YouTube Studio; adjust to the final cut)

| Time | Chapter |
|---|---|
| 00:00 | The problem: prompt-and-hope coding |
| 01:30 | What SDW is: spec in, verified PR out |
| 03:00 | Install in one minute (project vs global) |
| 05:00 | Tour the `.sdw/` workspace and the spec index |
| 07:30 | Write the contract: a spec with EARS acceptance criteria |
| 10:00 | The router and the rules: who is allowed to act, and when |
| 12:00 | The full 8-step `sdw-run` pipeline, step by step |
| 17:30 | Quality gates: judge score, security scan, review, PR convergence |
| 20:30 | Modes compared: full, turbo, dry-run, sandbox, batch, second-pass |
| 23:30 | The 15 skills as one delivery system |
| 25:30 | Five use cases, five modes |
| 27:30 | Config knobs that matter (and the ones to leave alone) |
| 29:00 | Myths and anti-patterns |
| 30:30 | Recap, links, and what to watch next |

---

## 2. Recording preflight (do all of this before pressing record)

### 2.1 Demo repository

- [ ] Record in a **throwaway consumer repository**, not in this canonical repo.
      Consumers install to `.agents/skills/`; this repo develops in `skills/`.
      Showing the consumer shape avoids confusing the two.
- [ ] The demo app is tiny and already builds and tests green before the take
      (for example a small Node app with one list page and `npm test`).
- [ ] No real tokens, keys, or personal paths anywhere on screen. Check `gh auth status` output is cropped or blurred.
- [ ] Terminal: 14pt or larger, dark on light or light on dark consistently, prompt visible, no chat sidebar stealing half the frame.
- [ ] Editor shows only: the demo app, `.sdw/specs/`, `.sdw/config.json`, `.sdw/state/<runId>/` artifacts. Close unrelated tabs and notifications.
- [ ] Pre-record one complete full `sdw-run` of the §2.3 spec and keep its
      `.sdw/state/` artifacts. A live full run has judge and review pauses;
      narrating the playback is honest if you say so on camera, and it keeps the video on length.
- [ ] Have the turbo run ready to fire live (small spec, same demo app) as the payoff at 20:30.

### 2.2 Accounts and tools visible on camera

- Node.js 22.20 or later (`node --version` on screen once, in the install scene only).
- `npx skills` reachable; GitHub CLI authenticated if the PR scene is shown live, otherwise show the pre-recorded PR.
- One agent harness you actually use. Name it once ("I am recording in OpenCode") and add that SDW is harness-agnostic.

### 2.3 The demo spec (paste and adapt file names to the demo app)

Title: `Add CSV export to the orders list`

```markdown
## Description

A signed-in user can export the orders list they currently see as a CSV file.
```

### 2.4 Fallbacks if a live step stalls

| Stall | Say this | Do this |
|---|---|---|
| Judge pause (Step 5 waits for a verdict) | "This pause is the design. The score is submitted separately, fenced to the criteria and the diff." | Cut to the pre-recorded scoring artifact `{slug}-step-5.md`. |
| Grilling question appears (Step 2) | "A decision gap the spec left open. Interactive mode asks; unattended mode records a default." | Answer once, show `{slug}-step-2.md`, move on. |
| CI/review not finished (Step 8) | "Convergence waits; it does not guess. Two clean checks, then threads resolve." | Show the PR from the pre-recorded run. |
| Command fails on camera | Name the error verbatim. Do not edit around it. | Stop, fix off camera, retake that scene. A gate failing closed is a feature you can narrate. |

---

## 3. Screenplay

Conventions: **ON SCREEN** = what the viewer sees. **SAY** = speak (quoted lines are verbatim-safe). **DO** = terminal action. Keep each scene self-contained so scenes can be reordered in the edit.

### Scene 1 (00:00) Hook: prompt-and-hope

- **ON SCREEN:** A chat prompt `"add CSV export"` and an agent editing files with no spec visible.
- **SAY:** "You have watched an AI agent write plausible code in forty seconds, and then spent forty minutes finding out what it actually built. The problem is not the model. The problem is that nothing was ever agreed: no contract, no criteria, no evidence."
- **SAY:** "Spec-Driven Workflow, SDW, fixes the agreement. You write a specification once. A deterministic pipeline implements it, proves it with evidence, scores it against your criteria, reviews it, and ships a pull request. Spec in. Verified PR out."
- **DO:** Cut to the website hero (`docs/index.html`): "Spec in. Verified PR out."

### Scene 2 (01:30) What SDW is, in SDW's own words

- **ON SCREEN:** Three cards from the website features section: "The spec is the contract", "Fail-closed gates", "Evidence, not claims".
- **SAY:** "Three ideas carry the whole framework. One: the spec is the contract, acceptance criteria in EARS form, the list everything later is scored against. Two: gates fail closed. A missing score, a failed test, a secret in the diff, each one stops the pipeline instead of waving weak work through. Three: evidence, not claims. Every task ends with a structured report corroborated against a hash baseline captured at dispatch, so inherited edits never count as done."
- **SAY:** "And the sentence I will repeat all video: a specification is a document, not an order. Registering a spec, approving it, even finishing it, never authorizes the next change. Only an explicit instruction to implement does. That one rule prevents most agent accidents."
- **ON SCREEN:** `GLOSSARY.md` terms: spec, backlog = `.sdw/specs/index.specs.md`, task, gate, sandbox.
- **SAY:** "SDW is opinionated about words. Its backlog is the spec index file, not a sprint queue. Its sandbox is a local git clone, not a security boundary. Its gate is a deterministic check, not a human nod. The glossary is one page; read it before your first run."

### Scene 3 (03:00) Install in one minute

- **ON SCREEN:** Empty demo repo terminal.
- **DO:**

  ```bash
  node --version   # 22.20 or later
  npx skills add jpolvora/spec-driven-workflow --all
  node .agents/skills/sdw-config/scripts/sdw_config.cjs init
  node .agents/skills/sdw-doctor/scripts/sdw_doctor.cjs check
  ```

- **SAY:** "Node 22.20 or later, then one install command. Fifteen `sdw-*` skills plus `ws-memo`, sixteen discoverable skills in total. Project scope installs into `./.agents/skills/` and versions with your project. Add `-g` and the same skills install once globally for every repo on this machine. That global-plus-local-`.sdw/` shape is what SDW calls hybrid mode."
- **SAY:** "Runtime cost is zero: no npm dependencies, Node 22 standard library only. Then `init` creates the `.sdw/` workspace, and `sdw-doctor check` proves the installation before anything else runs. If doctor is red, fix the installation; do not start a pipeline on a broken harness."
- **ON SCREEN:** Doctor output, green. Point at the mode it detected (consumer-local, consumer-global, hybrid, or upstream).

### Scene 4 (05:00) Tour the workspace

- **ON SCREEN:** File tree: `.sdw/config.json`, `.sdw/specs/index.specs.md`, one spec file, `.sdw/state/`.
- **SAY:** "Four places matter. `config.json` is your project's knobs, schema-validated. `specs/` holds one Markdown file per specification, numbered `NNNNN-slug`. `index.specs.md` is the registry, SDW's backlog: every spec, its lifecycle status, `pending`, `completed`, or `archived`. And `state/` will collect human-readable artifacts for every run, so an interrupted run can be inspected and resumed."
- **DO:** `node .agents/skills/sdw-spec/scripts/sdw_spec.cjs list` (consumer path) and open the index.
- **SAY:** "Notice the two statuses, because mixing them up causes real confusion. The registry status says where a spec sits in its lifecycle. The header status inside the file, `draft` through `implemented`, says how authored it is. Neither one is permission to build."

### Scene 5 (07:30) Write the contract

- **ON SCREEN:** The §2.3 demo spec being created and validated.
- **DO:**

  ```bash
  node .agents/skills/sdw-spec/scripts/sdw_spec.cjs new "Add CSV export to the orders list"
  node .agents/skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<spec>.md
  node .agents/skills/sdw-spec/scripts/sdw_spec.cjs sync
  ```

  (In the canonical repo the same scripts run from `node skills/...` instead of `node .agents/skills/...`.)

- **SAY:** "Criteria are written in EARS, five sentence patterns: ubiquitous, event-driven, state-driven, optional-feature, and unwanted-behavior. 'When the user activates Export CSV, the system shall download...' is event-driven. 'If there are no visible orders, then...' is the unwanted-behavior case, and a spec without a negative case is not finished."
- **SAY:** "Around the criteria sit the parts agents usually improvise: Out of Scope says what this spec deliberately does not include; Assumptions names defaults and whether a human confirmed them; Definition of Ready lists what must be true before execution, with a verification method each. The validator enforces the shape deterministically. It is a lint, not an opinion."
- **SAY:** "One feature per spec. If a draft sprawls across domains, split it by feature before writing criteria. A sprawling spec is the earliest warning sign you will see in this whole workflow."

### Scene 6 (10:00) Router and rules: who may act, and when

- **ON SCREEN:** Prompt examples routed live:

  ```bash
  node skills/sdw-router/scripts/sdw_router.cjs route "write a spec for CSV export"
  node skills/sdw-router/scripts/sdw_router.cjs route "implement spec 00123"
  node skills/sdw-router/scripts/sdw_router.cjs route "fix the button color"
  ```

- **SAY:** "The router is the front door. It reads intent and dispatches: configuration questions to `sdw-config`, spec work to `sdw-spec`, implementation to `sdw-run`, queues to `sdw-batch`. Explicit invocations like `/sdw-run` win immediately. Tying scores ask you to choose. And ordinary coding prompts pass through untouched. A router that hijacks every sentence would be worse than none."
- **ON SCREEN:** `interaction_modes.md` mode table (read-only; explicit action; destructive confirm; ambiguous plan-then-confirm; invoked skill unattended).
- **SAY:** "Underneath sits `sdw-rules`, a short skill that prevents two failure modes: acting without authorization, and holding a questionnaire when the order was explicit. Read-only questions just get answered. Clear non-destructive orders just execute. Ambiguous requests get a short plan, two or three options, a recommendation, and a confirmation gate. And an invoked skill runs its own contract unattended, because invoking it was the approval."
- **SAY:** "Simplicity first, surgical scope, evidence before completion. If you remember one behavior from this video, make it this: the agent proposes before it changes anything you did not explicitly order."

### Scene 7 (12:00) The full 8-step `sdw-run` pipeline

- **ON SCREEN:** The pipeline diagram (website "How it works" or README mermaid). Narrate over the pre-recorded run's artifacts; run `--dry-run` live between steps.
- **DO (live, safe):**

  ```bash
  node .agents/skills/sdw-run/scripts/sdw_run.cjs run .sdw/specs/<spec>.md --dry-run
  ```

- **SAY (per step, one breath each):**

  1. "Step 1, ingestion. A human spec or a tracker issue becomes an agent-ready specification; already-formatted specs skip it."
  2. "Step 2, refinement, also called grilling. A decision-tree walk hunts underspecified logic: bounds, failures, persistence. Resolved gaps and the technical blueprint persist as `{slug}-step-2.md`. Interactive mode asks you; unattended mode records defaults."
  3. "Step 3, planning. Scope and risk become a DAG: atomic tasks, each with covered criteria, target files, and dependencies, persisted as `{slug}-step-3.md`. Target files come only from paths the spec names or declares new; the pipeline never invents a path from the slug."
  4. "Step 4, implementation. Exactly one task at a time. `task next` emits a self-sufficient brief, `task finish` demands schema-validated evidence, and corroboration checks the diff against the dispatch hash baseline. Build and test gates run when every task is accepted."
  5. "Step 5, scoring. An LLM judge, fenced to your criteria plus the diff, never the transcript, returns per-criterion verdicts. Below the configured minimum, default nine out of ten, work loops back. A missing or malformed verdict fails closed at zero."
  6. "Step 6, delivery commit. Only when every gate passes, after a secrets scan, one structured commit lands: `feat(<slug>)`. No gate, no commit."
  7. "Step 7, code review. `sdw-code-review` reads the whole diff against simplicity and surgical-diff rules, writes an executable fix plan, `{slug}-step-7.md`, and applies surgical fixes in a loop."
  8. "Step 8, ship. `sdw-ship-pr` runs pre-PR gates, pushes, opens or reuses the pull request against your integration branch, and converges review threads: fix, push, then, and only then, resolve with a comment citing the fix commit."

- **SAY:** "State persists in `.sdw/state/{runId}.state.json`. Close the laptop mid-run; `status` shows where you are, `resume` continues the same run. Pauses are first-class: dispatch and judgment pause with exit codes the host agent drives."
- **ON SCREEN:** `{slug}-step-2.md`, `-step-3.md`, `-step-5.md`, `-step-7.md` in sequence. Zoom on one artifact only; do not read all four.

### Scene 8 (17:30) Quality gates, zoomed

- **ON SCREEN:** Step 5 scoring artifact, then a secrets-scan finding (redacted), then an open PR thread resolving.
- **SAY:** "Three gates deserve their own minute. First, the judge. Score is `round(verified / total * 10)` over per-criterion verdicts, with a criticity setting, permissive, strict, or perfectionist. It judges the diff, not the worker's story about the diff."
- **SAY:** "Second, secrets. `sdw-security-checks` scans before commit with the standard library only. High-confidence findings, keys, tokens, private keys, block the commit. Reports redact the secret itself. Scanner failure also blocks; fail closed means fail closed."
- **SAY:** "Third, convergence. Review threads are never resolved before the fix is pushed. Checks must be seen twice, clean, with a settle between snapshots, so a slow CI run cannot be mistaken for a passed one. And the fixer never approves its own work: review and remediation stay separate skills."

### Scene 9 (20:30) Modes compared (the comparison table scene)

- **ON SCREEN:** Table below. Fill one row per mode as you narrate. Run the turbo dry-run live:

  ```bash
  node .agents/skills/sdw-run/scripts/sdw_run.cjs run .sdw/specs/<spec>.md --dry-run --turbo
  ```

- **SAY:** "Same state machine, six honest ways to drive it. The full path is the default. Everything else is an explicit, recorded choice, never inferred from how urgent your message sounds."

| Mode | Invocation | What changes | What never changes |
|---|---|---|---|
| Full (default) | `sdw-run run <spec>` | All 8 steps: DAG, judge, local review | Tests, security, Step 8 gates |
| Turbo | `sdw-run run <spec> --turbo` | Skips Steps 3, 5, 7 with reason `turbo`; one synthetic task; size guardrail at most 15 criteria and 6 target files; Step 2-lite auto-resolves gaps; evidence must map every criterion to an existing file; PR body discloses review delegated to CI | Steps 4, 6, 8 verbatim; mode locked at creation |
| Plan-only dry run | `run <spec> --dry-run` | Validates and prints the plan; creates no state, artifacts, branches, or clones | Nothing executes |
| Sandbox | `run <spec> --sandbox`, then `sandbox report` / `sandbox promote` / `sandbox clean` | Full pipeline in a shallow local clone, push and SCM forced off; promotion merges back and re-runs gates, judge, and review on the real branch | Promotion never pushes or opens a PR |
| Batch queue | `sdw-batch run <spec1> <spec2> ...` | Each spec runs as its own single `sdw-run`, sequentially; per-spec turbo via `turboBatch: auto/on/off` or batch `--turbo` | A batch never runs second-pass refinement |
| Second-pass | `sdw-run run <spec> --second-pass` | Re-audits a delivered spec: fills missing or drifted criteria, simplifies in scope, always writes `{slug}-refine.md`, commits only on change | Explicit single-spec call only |

- **SAY:** "Dry-run is a preview, sandbox is a rehearsal. Turbo is a waiver with a paper trail: three steps recorded skipped, usually because CI and the retained PR loop carry the review. Urgency words never select it. If you want turbo, type `--turbo`."
- **SAY:** "Two more axes, quickly. Implementation mode: `subagent`, the default, where the host spawns one worker per task envelope; or `command`, where the orchestrator runs a configured subprocess. And interaction: interactive grilling versus unattended defaults. Pick per project in config, per run on the command line."
- **DO (optional beat):** `sdw-run --sandbox` on the demo spec; show `sandbox report`; cut before promotion. Say: "Notice the real checkout did not move."

### Scene 10 (23:30) The 15 skills as one system

- **ON SCREEN:** Website skills catalog. Search-filter as you go ("review", "memory") to show it is browsable, then group on screen with annotations.
- **SAY:** "Fifteen skills, but think in five groups, not fifteen names."

| Group | Skills | Job in one line |
|---|---|---|
| Front door and rules | `sdw-router`, `sdw-rules` | Dispatch intent; plan-before-change, simplicity, surgical scope |
| Workspace trust | `sdw-config`, `sdw-doctor`, `sdw-project` | Scaffold and validate `.sdw/`; prove the install; maintain the optional Product Constitution rollup from implemented specs only |
| The contract | `sdw-spec` | Author, grill, validate EARS, import from GitHub or Azure DevOps, sync the index, archive |
| Delivery chain | `sdw-run`, `sdw-batch`, `sdw-ship-pr`, `sdw-code-review`, `sdw-fixer` | Orchestrate 8 steps; queue specs; ship and converge PRs; review deeply; remediate findings surgically |
| Safety and learning | `sdw-security-checks`, `sdw-memory`, `sdw-retro`, `sdw-changelog` | Block secret leaks; record traps, gaps, patterns, errors through one wrapper; report run friction without changing code; append delivery history |

- **SAY:** "Each skill is three tiers: a lean `SKILL.md` of at most about 120 lines, references loaded on demand, and deterministic Node scripts with pass/fail exit codes. That is why context stays free for your code: the rules are mostly scripts, not prose you re-read every turn."
- **DO (one command each, fast cuts):**

  ```bash
  node skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan --staged --json
  node skills/sdw-memory/scripts/sdw_memory.cjs query "gate repair" --kind trap --limit 5 --json
  node skills/sdw-code-review/scripts/sdw_code_review.cjs run
  ```

### Scene 11 (25:30) Five use cases, five modes

- **ON SCREEN:** Numbered use-case cards. Advance one per use case; do not re-show code.

1. **New feature, solo maintainer.** Full `sdw-run`. "One spec, full gates, PR to your integration branch. This is the default demo you just watched."
2. **Hotfix, three files, tests exist.** `--turbo`. "Explicit flag, guardrail passes, evidence maps every criterion, CI reviews. The waiver is recorded, not remembered."
3. **Tracker-driven work.** Import a GitHub issue or Azure DevOps work item with `sdw-spec import`, validate, then order implementation explicitly. "The issue becomes a spec; the spec still does not authorize itself."
4. **Brownfield drift.** `--second-pass` on a delivered spec. "Audit criteria against the code as it is today, fill the drift, simplify inside the same scope, report always."
5. **Backlog week.** `sdw-batch run` over the queue, `turboBatch: auto` for the small items. "Sequential single runs, pauses at dispatch and judgment, harness-change notices between items, `--continue-on-error` only if you accept the failure policy."
6. **Regulated or nervous change.** `--sandbox` first, `sandbox report`, then `sandbox promote` when a human agrees. "Rehearse the whole pipeline where it cannot touch the remote, then promote under fresh gates."

- **SAY:** "Pick the mode by risk and size, not by mood. When in doubt, full path plus dry-run first. Dry-run costs nothing and tells you the plan before anything moves."

### Scene 12 (27:30) Config knobs that matter

- **ON SCREEN:** `.sdw/config.json` in the demo repo. Highlight only these keys; scroll past the rest.
- **SAY:** "Five knobs you will actually touch. `scoreMin`, the conformance minimum, nine by default. `verification.buildCommand` and `testCommand`, your project's proof commands. `scmProvider`: `github`, `ado` (Azure DevOps), or `none` for local-only work. `branching.strategy`: `trunk`, `github`, `develop`, `gitflow`, or `gitlab`, resolving your work lane and integration lane. And `llmConfig`, per-role models for orchestrator, implementer, judge, reviewer, fixer, each defaulting to `current`, meaning inherit the host agent."
- **SAY:** "Leave the rest at schema defaults until a run teaches you why you need it. `sdw-config check` validates against the schema and canonical model names; `sync` adds missing keys without overwriting yours. Configuration is a contract too: a typo should fail loudly at check time, not mysteriously at Step 5."
- **ON SCREEN:** `constitution.enabled` line. "Optional, off by default: `sdw-project` maintains a current-state rollup, `constitution.md`, derived only from implemented specs, and the website builds a dedicated page from it. Specs stay immutable history; the constitution is the reading surface that supersedes them."

### Scene 13 (29:00) Myths and anti-patterns

- **ON SCREEN:** Myth / truth list, one at a time.

| Myth | Truth to say on camera |
|---|---|
| "The spec is approved, so start coding." | A spec is a document, not an order. Implementation needs an explicit instruction. |
| "Backlog means scheduled." | The backlog is the spec index. Registered means filed, not queued for delivery. |
| "Urgency means turbo." | Turbo is flag-only, explicit, recorded. Urgency wording never selects it. |
| "Dry-run rehearses the run." | Dry-run executes nothing. A real isolated execution is the sandbox. |
| "Score 9 means 90 percent tested." | Score is per-criterion verdicts over criteria and diff. Coverage is your test suite's job. |
| "The agent said done." | Done is a gate board: evidence corroborated, tests green, score passed, secrets clean, threads converged. |

- **SAY:** "If a step ever cannot prove itself, SDW prefers stopping to improvising. That preference is the product."

### Scene 14 (30:30) Recap and call to action

- **ON SCREEN:** Website hero, then README quickstart, then chapter list.
- **SAY:** "Spec in, verified PR out. One contract file, eight steps, gates that fail closed, artifacts you can audit, and modes for hotfixes, queues, rehearsals, and second passes."
- **SAY:** "Install with `npx skills add jpolvora/spec-driven-workflow --all`, run `sdw-config init`, then `sdw-doctor check`. Write one small spec badly on purpose, validate it, fix it, and run the dry-run. That is the whole on-ramp."
- **SAY:** "Links below: the website, the README quickstart, the feature showcase, and the glossary. Next video in this series goes deeper on one layer at a time: spec authoring and grilling, then the judge and evidence gates, then batch, sandbox, and promotion. Thanks for watching; go write the contract first."

---

## 4. Skills catalog (presenter reference; §3 Scene 10 is the on-camera version)

| Skill | Say this one-liner on camera if asked |
|---|---|
| `sdw-router` | Always-loaded front door: routes intent to a skill, or passes through. |
| `sdw-rules` | Plan before change, explicit authorization, simplicity, surgical scope, verification. |
| `sdw-config` | `init` / `sync` / `check` / `parse` for the `.sdw/` workspace and `config.json`. |
| `sdw-doctor` | Read-only installation and workspace health across upstream, local, global, hybrid modes; sandbox smoke test via `test`. |
| `sdw-spec` | Authoring, EARS validation, grilling, tracker import, index sync, status, archive. |
| `sdw-run` | The 8-step orchestrator for exactly one specification; full default, explicit `--turbo` short path. |
| `sdw-batch` | Queue of specs, each delegated to its own single `sdw-run`; manifest, pause/resume, harness-reload signal. |
| `sdw-ship-pr` | Pre-PR gates, push, PR create/reuse, review convergence, opt-in settle-gated merge, post-merge lane sync. |
| `sdw-code-review` | Standalone deep working-tree review with executable fix plans; also Step 7 inside `sdw-run`. |
| `sdw-fixer` | Shared remediation: validate a findings batch, score deterministically, sweep defect-class siblings, edit surgically, report learned traps. Never self-approves. |
| `sdw-security-checks` | Zero-dependency secrets scanner; high findings block commits; reports redact secret values. |
| `sdw-memory` | Single wrapper for traps, gaps, patterns, errors; vault first (`ws-memo`), local traps table offline. |
| `sdw-retro` | Post-run friction signals (`leftover_run`, `repeated_run_invocation`, `transcript_unreadable`); reports, never edits code. |
| `sdw-changelog` | Append-only Prompt / Done / Result entries below `# Changelog`; idempotent. |
| `sdw-project` | Optional Product Constitution: bootstrap, incremental update per delivered spec, drift check; off by default. |

Also on camera, once: "The recommended install adds a sixteenth discoverable skill, `ws-memo`, the memory vault CLI behind `sdw-memory`."

---

## 5. Modes cheat sheet (presenter reference)

| Question the viewer asks | Answer with |
|---|---|
| "Can I just preview it?" | `--dry-run`. Nothing is created. |
| "Can I rehearse without touching the repo?" | `--sandbox`, then `sandbox report`; `sandbox promote` only after review. |
| "Can I go faster on a tiny fix?" | `--turbo`, explicitly. Guardrail: at most 15 criteria, 6 target files. Steps 3, 5, 7 waived and recorded; Step 8 retained. |
| "Can I run the whole backlog?" | `sdw-batch run <spec...>`; `--continue-on-error` is a policy choice, not a default. |
| "The delivered spec drifted. Now what?" | `--second-pass` (single spec only). Report always; commit only on change. |
| "Interactive or unattended?" | Interactive asks at grilling and judgment pauses; unattended records defaults. Invoking a skill is itself the approval for its contract. |
| "Subagent or command workers?" | `implementation.mode: subagent` (default, one worker per envelope) or `command` (configured subprocess per task, token substitution, sanitized env). |
| "GitHub, Azure DevOps, or neither?" | `scmProvider: github | ado | none` (ado is Azure DevOps). One provider contract; `none` is local-only and honest about it. |
| "Which branch does the PR target?" | `branching.integrationBranch` from your strategy preset; explicit lanes override presets. |

Interaction modes (Scene 6) in one breath: read-only questions are answered with no confirmation; explicit non-destructive orders execute; destructive actions confirm unless explicitly ordered; ambiguous requests get investigate, plan, confirm; invoked skills run unattended within their contract.

---

## 6. Use cases expanded (presenter reference; Scene 11 is the on-camera cut)

1. **Solo new feature (full path).** Trigger: explicit order naming the spec. Flow: validate, dry-run, `sdw-run run`. Watch for: Step 5 loop below `scoreMin` is rework guidance, not failure theatre; fix criteria or code, then resubmit.
2. **Small hotfix (turbo).** Trigger: `--turbo` typed by a human. Flow: Step 2-lite, guardrail, one synthetic task, evidence-completeness gate, Steps 6 and 8 unchanged. Watch for: oversized specs refuse before dispatch; remedy is a full run or a split spec. Batch equivalent: `turboBatch: auto` falls back to full at Step 3 instead of halting the queue.
3. **Tracker import.** Trigger: a GitHub issue or Azure DevOps work item. Flow: `sdw-spec import` scaffolds the spec with an Invariants & Edge Cases section for stateful work; validate; order implementation separately. Watch for: imported criteria can be malformed after checklist synthesis; read them before anybody runs anything.
4. **Shipment hardening (ship-pr standalone).** Trigger: a branch exists, no pipeline was used. Flow: `sdw-ship-pr --push --poll-pr` runs gates, creates/reuses the PR, converges threads via `sdw-fixer`. Watch for: threads resolve only after the fix push; no findings plus dead CI is `review_pending`, not a pass.
5. **Queue week (batch).** Trigger: several ready specs. Flow: manifest `.sdw/state/batch-{batchId}.json`, sequential delegation, harness-reload notice when skills changed under the queue. Watch for: completed items reconcile instead of re-running; a merge-requested-but-unmerged item pauses as `awaiting_merge`.
6. **Second pass (drift repair).** Trigger: delivered spec, code has moved. Flow: audit each criterion against code, tests, config, docs; implement gaps; simplify in scope; `{slug}-refine.md` always. Watch for: never via batch; no commit means no Step 8.
7. **Rehearsal (sandbox).** Trigger: risky spec, shared repo, first rollout. Flow: shallow clone, `origin` removed, full run inside, `sandbox report`, human decision, `sandbox promote` re-runs gates, judge, and review on the merged delta. Watch for: promotion fails closed on dirty trees, non-ancestor bases, excluded paths, diverged sandbox branches.

---

## 7. Command cheat sheet (verified against README; copy from here, not memory)

```bash
# Install and verify (consumer project)
npx skills add jpolvora/spec-driven-workflow --all
node .agents/skills/sdw-config/scripts/sdw_config.cjs init
node .agents/skills/sdw-doctor/scripts/sdw_doctor.cjs check

# Global variant: add -g to the npx command. Project scope: ./.agents/skills/.

# Spec lifecycle (canonical-repo paths shown; consumers swap skills/ for .agents/skills/)
node skills/sdw-spec/scripts/sdw_spec.cjs new "<requirements>"
node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<spec>.md
node skills/sdw-spec/scripts/sdw_spec.cjs status <slug> awaiting-approval
node skills/sdw-spec/scripts/sdw_spec.cjs sync
node skills/sdw-spec/scripts/sdw_spec.cjs list

# Router
node skills/sdw-router/scripts/sdw_router.cjs scan
node skills/sdw-router/scripts/sdw_router.cjs route "<prompt>"
node skills/sdw-router/scripts/sdw_router.cjs doctor

# Run: full, turbo, dry-run, sandbox, batch, second-pass, resume
node skills/sdw-run/scripts/sdw_run.cjs run .sdw/specs/<spec>.md [--push] [--dry-run] [--turbo] [--sandbox] [--second-pass]
node skills/sdw-run/scripts/sdw_run.cjs resume [--run-id <runId>]
node skills/sdw-run/scripts/sdw_run.cjs status
node skills/sdw-run/scripts/sdw_run.cjs sandbox report --run-id <runId>
node skills/sdw-run/scripts/sdw_run.cjs sandbox promote --run-id <runId>
node skills/sdw-batch/scripts/sdw_batch.cjs run <spec1.md> <spec2.md> ... [--continue-on-error]
node skills/sdw-batch/scripts/sdw_batch.cjs resume [batchId]

# Quality loop, standalone
node skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan --staged --json
node skills/sdw-code-review/scripts/sdw_code_review.cjs run
node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --head <branch> --push --poll-pr
node skills/sdw-fixer/scripts/sdw_fixer.cjs run --findings findings.json --report result.json [--dry-run]
node skills/sdw-memory/scripts/sdw_memory.cjs query "<topic>" --kind trap --limit 5 --json
node skills/sdw-rules/scripts/sdw_rules.cjs doctor
node skills/sdw-doctor/scripts/sdw_doctor.cjs test

# Tests in this repository
nvm use && npm test
```

Presenter warning, say once: "Canonical repo paths are `node skills/...`. In your own project after `npx skills`, the same scripts live under `node .agents/skills/...`. Same names, same contracts."

---

## 8. Website implementation brief (later; this issue is the source)

When this issue is implemented, the website gains a tutorial destination built
from §3. Suggested shape, following the existing constitution-page precedent
(a dedicated generated page linked from the main page):

- [ ] AC1: The site shall present a "How-to / Tutorial" destination linked from
  the main page navigation, containing the published video embed (URL filled
  in only after the video is published; never invent a video URL), the chapter
  list from §1, and the install command block copied from the existing install
  section (project and global variants, init, doctor).
- [ ] AC2: The tutorial copy shall cover, in order: the problem hook, what SDW
  is, install, workspace tour, writing a spec (EARS, Definition of Ready, Out
  of Scope), router and interaction modes, the 8-step pipeline, quality gates,
  the modes table (full, turbo, dry-run, sandbox, batch, second-pass), the
  15-skill catalog grouped as in §4, use cases, config knobs, and myths.
- [ ] AC3: The modes table on the website shall state the turbo guardrail
  (at most 15 acceptance criteria, at most 6 resolved target files), that turbo
  skips only Steps 3, 5, and 7, that tests, security, and Step 8 are retained,
  and that dry-run creates nothing while sandbox executes in an isolated clone.
- [ ] AC4: Every command shown shall match §7 verbatim, with consumer paths
  (`.agents/skills/...`) by default and a one-line note giving canonical-repo
  paths. No flag shall appear on the site that is not in README.
- [ ] AC5: Vocabulary shall follow `GLOSSARY.md`: backlog means the spec index
  file; a spec is a document, not an order; sandbox is a local clone, not a
  security boundary; score is per-criterion conformance, not test coverage.
- [ ] AC6: The tutorial shall link, not duplicate, the canonical detail:
  README quickstart and `sdw-run` contract, FEATURES.md showcase, GLOSSARY.md,
  and the constitution page. Version references shall be generated from
  `package.json` by the site build, never hardcoded in new copy.
- [ ] AC7 (process): If skill catalog data changes, regenerate the skills-data
  island with `node scripts/build-site.cjs` (never hand-edit the island), then
  run `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs`.
  Keep `docs/index.html` / new page copy in sync with README and FEATURES in
  the same change.
- [ ] AC8: The page shall include a transcript or full-text version of the
  screenplay narration for accessibility and search, derived from §3 SAY lines,
  with headings per chapter matching the YouTube timestamps.
- [ ] AC9: The page shall include a "modes at a glance" decision aid: preview
  (dry-run), rehearse (sandbox), quick fix (turbo), queue (batch), drift repair
  (second-pass), default (full), each one line, linking to the matching chapter.

Out of scope for the website implementation:

| Feature | Reason |
|---|---|
| Filming or editing the video | This issue scripts it; recording is a presenter task with its own checklist (§2). |
| Live auto-running demos on the website | Pages stay static; demos are the video and the reader's own terminal. |
| Embedding analytics or a video platform SDK | Plain iframe embed of the published video only. |
| Duplicating FEATURES.md wholesale | Tutorial is a guided path; FEATURES remains the exhaustive reference. |

Definition of ready for the website work: video published URL available,
§3 SAY lines approved as transcript source, §7 commands re-verified against
README on the implementation day (flags drift faster than prose).

---

## 9. Appendix: say this, not that (60-second on-camera corrections)

| Instead of | Say | Why |
|---|---|---|
| backlog of stories | spec index (`index.specs.md`) | Glossary: the registry file, not a sprint queue. |
| ticket / story | specification (spec) | One validated Markdown contract per file. |
| the agent decided to start | the maintainer ordered implementation | A spec is a document, not an order. |
| rehearsal | sandbox (isolated clone) | Dry-run is plan-only; sandbox is the real isolated run. |
| fast mode / urgent mode | `--turbo` short path (explicit flag) | Recorded waiver of Steps 3, 5, 7 only. |
| code coverage score | conformance score (per-criterion verdicts) | Judge is fenced to criteria plus diff. |
| it passed review | threads converged after push (or `review_pending`) | Vacuous convergence is not a passed review. |
| AI plugin | skill (`SKILL.md` + scripts) | Three-tier package, deterministic anchors. |

## 10. Appendix: follow-up videos this script plants

1. "Write a spec a judge can score": EARS drills, grilling rounds, Definition of Ready done right.
2. "Inside Step 5": judge fencing, criticity settings, the re-implementation loop, split-judge for truncated diffs.
3. "Sandbox, promote, ship": rehearsal to PR without touching the remote early.
4. "Batch week": queue management, `turboBatch: auto`, harness-reload signals, awaiting-merge reconciliation.
5. "Memory that pays rent": traps, gaps, patterns through `sdw-memory`; retro signals into follow-up specs.

---

*End of screenplay source. Record from §3; implement the website from §8; verify every command against §7 and README on the day.*

## Evidence

- Issue #214 frames two distinct uses: §3 is the shootable screenplay for recording (quoted lines verbatim where lines are in quotes), while §8 is the implementable website brief for a later, separate implementation; nothing in the issue writes anything to the project or to `docs/` yet.
- §1 fixes the working title (*Spec in. Verified PR out. A tour of Spec-Driven Workflow (SDW)*), the 28 to 34 minute target length with chapter timestamps, the audience (developers already using an AI coding agent who want repeatable, gated delivery), the repeated promise (a written specification goes in, a verified pull request comes out, only named gates decide whether work advances), the demo shape (one small feature twice: full `sdw-run` and `--turbo`), and the rule that canonical commands come from §7 only with no invented flags on camera.
- §2 gives the recording preflight and demo spec (CSV export for the orders list), §2.4 gives fallbacks for stalled live steps, and §4 to §7 give presenter references: the 15-skill catalog plus `ws-memo`, the modes cheat sheet, expanded use cases, and the command cheat sheet verified against README.
- §8 defines the later website destination (its AC1 to AC9), its out-of-scope table (filming, live demos, analytics/SDK embeds, wholesale FEATURES duplication), and its definition of ready (published video URL available, §3 SAY lines approved as transcript source, §7 commands re-verified against README on the implementation day).
- Vocabulary is authoritative in `GLOSSARY.md`: say "spec index (backlog)" once, then "spec index", and never call the backlog a sprint queue. The version is never hardcoded on camera: read `version` from `package.json` at record time (v0.13.0 at the time of writing) and say "the current release".

## Impact

Recording produces a presenter asset only; viewers get a guided path whose commands, vocabulary, and version references cannot silently drift from README, `GLOSSARY.md`, and `package.json`. The later website implementation (separate, gated below) adds a static tutorial destination with transcript to the site named in §8, and must keep `docs/`, README, and FEATURES in sync in that change. This spec stage changes no SDW runtime behavior, skill, config, or run state: the demo runs in a throwaway consumer repository, and no `docs/` page is written yet.

## Proposed fix

1. Treat the issue body preserved under Description as the single source: §3 is recorded verbatim where lines are in quotes, scenes stay self-contained so they can be reordered in the edit, and §1, §2, and the appendices are prep, chapters, and fallback notes under the §1 title, audience, promise, 28 to 34 minute length, and chapter timestamps (00:00 to 30:30).
2. Complete the §2 recording preflight before pressing record: throwaway consumer repository (not the canonical repo, whose consumers install to `.agents/skills/` while this repo develops in `skills/`), a tiny demo app already building and testing green, no real tokens/keys/personal paths on screen (crop or blur `gh auth status`), readable terminal, editor limited to the demo app and `.sdw/` surfaces, one complete pre-recorded full `sdw-run` with retained `.sdw/state/` artifacts, and a turbo run ready to fire live at 20:30; show Node 22.20 or later once in the install scene, `npx skills` reachable, and one named harness with SDW stated as harness-agnostic (§2.1, §2.2).
3. Prepare the §2.3 demo spec ("Add CSV export to the orders list") for the demo app: Export CSV button, `orders.csv` download, id/customer/total/status columns, header-only CSV when no visible orders, the real fifth rule replacing or deleting the AC5 placeholder before recording, and the presenter note that 4 to 5 criteria deliberately fit both the full path and the turbo guardrail; keep the §2.4 fallbacks (judge pause, grilling question, unfinished CI/review, verbatim command failure with off-camera fix and retake).
4. Record Scenes 1 to 14 (§3) in chapter order: prompt-and-hope hook, what SDW is in SDW vocabulary, one-minute install, workspace tour, writing the EARS contract, router and interaction modes, the full 8-step `sdw-run` pipeline with a live safe `--dry-run`, quality gates zoomed (judge, secrets, PR convergence), modes compared, the 15 skills as one system, use cases, config knobs, myths and anti-patterns, and recap with links.
5. Use §4 (15 `sdw-*` skills grouped in Scene 10, plus the sixteenth discoverable `ws-memo`), §5 (modes cheat sheet), §6 (expanded use cases), §9 (say-this-not-that corrections), and §10 (five follow-up video seeds) only as presenter references behind the on-camera scenes, never as separate on-camera reading.
6. Hold vocabulary, version, and command integrity everywhere: `GLOSSARY.md` nouns verbatim (spec index, sandbox as local clone, gate as deterministic check), `version` read from `package.json` and spoken as "the current release", and commands copied from §7 (verified against README) with the canonical-repo `node skills/...` versus consumer `node .agents/skills/...` path note stated once.
7. In the later website implementation only, build the §8 tutorial destination: a How-to / Tutorial destination linked from main page navigation containing the published video embed (URL filled in only after publication, never invented), the §1 chapter list, and the install command block (project and global variants, init, doctor) copied from the existing install section.
8. In that later implementation, write tutorial copy in the §8 AC2 order (problem hook, what SDW is, install, workspace tour, writing a spec with EARS/Definition of Ready/Out of Scope, router and interaction modes, 8-step pipeline, quality gates, modes table, grouped 15-skill catalog, use cases, config knobs, myths), state the turbo guardrail and retained gates plus dry-run-versus-sandbox semantics in the modes table, include the §3-derived transcript with per-chapter timestamp headings, and add the modes-at-a-glance decision aid linking each mode to its chapter.
9. In that later implementation, keep website integrity: every command matches §7 verbatim with consumer paths by default and a canonical-repo path note, no flag absent from README, `GLOSSARY.md` vocabulary (spec index, spec as document not order, sandbox as clone not security boundary, score as per-criterion conformance not coverage), links instead of duplication to README/`sdw-run` contract, FEATURES.md, `GLOSSARY.md`, and the constitution page, and version references generated from `package.json` by the site build.
10. In that later implementation, follow the §8 process rule: if skill catalog data changes, regenerate the skills-data island with `node scripts/build-site.cjs` (never hand-edit the island), run `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs`, and keep `docs/index.html` / new page copy in sync with README and FEATURES in the same change; start only when the §8 definition of ready holds (published URL, approved SAY transcript source, §7 re-verified that day).

### Design Intent

One source, two gated uses: the screenplay is shot from §3 now and converted to website copy later from the same text, so narration, transcript, chapters, commands, vocabulary, and version cannot drift into separate truths. The website step is deliberately separated and gated on the published video and same-day command re-verification rather than invented at authoring time.

### Prior Work Sweep

Surfaces named in the issue and reviewed for this rewrite: `docs/index.html` (hero "Spec in. Verified PR out.", features section, install section, and the dedicated constitution-page precedent §8 tells the website work to follow), README quickstart and the §7 cheat sheet (verified against README, copy from there not memory), FEATURES.md showcase, `GLOSSARY.md` terms, `package.json` as the version source, the 15 `sdw-*` skills plus `ws-memo` catalogued in §4, `scripts/build-site.cjs` skills-data island generation, `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs`, and the `sdw-run` mode contracts summarized in §5 and Scene 9 (`--turbo`, `--dry-run`, `--sandbox`, batch, `--second-pass`). The memory history hint for spec 00114 (website dedicated page) corroborates the dedicated-page precedent; the issue states the website gains this destination only when §8 is later implemented, so no tutorial page exists to reuse yet.

## Acceptance Criteria

- AC1: The recording shall use a throwaway consumer repository instead of the canonical SDW repository.
- AC2: The demo app shall build and test green before the recording take begins.
- AC3: The recording shall keep real tokens, keys, and personal paths off screen.
- AC4: When `gh auth status` output would be visible, the recording setup shall crop or blur that output.
- AC5: The recording terminal shall be at least 14pt with a visible prompt, consistent contrast, and no chat sidebar covering half the frame.
- AC6: The editor during recording shall show only the demo app, `.sdw/specs/`, `.sdw/config.json`, and `.sdw/state/<runId>/` artifacts.
- AC7: The presenter shall close unrelated editor tabs and notifications before recording.
- AC8: The recording package shall include one complete pre-recorded full `sdw-run` of the demo spec with its `.sdw/state/` artifacts retained.
- AC9: The recording setup shall have a turbo run ready to fire live on the same demo app at 20:30.
- AC10: The demo specification shall require an Export CSV button above the orders list.
- AC11: When the user activates Export CSV in the demo app, the demo system shall download `orders.csv` with one row per visible order.
- AC12: The demo CSV shall include the columns id, customer, total, and status.
- AC13: If there are no visible orders in the demo app, then the demo system shall download a CSV containing only the header row.
- AC14: While the demo specification is prepared for recording, the author shall replace the AC5 placeholder with the real fifth demo rule or delete AC5 before recording.
- AC15: The recording shall never present a placeholder acceptance criterion on camera.
- AC16: When turbo is introduced on camera, the presenter shall state that 4 to 5 demo criteria deliberately fit the full path and the turbo guardrail of at most 15 criteria and 6 target files.
- AC17: When the website tutorial is implemented later, the site shall present a How-to / Tutorial destination linked from the main page navigation.
- AC18: The tutorial page shall contain the published video embed, the §1 chapter list, and the install command block copied from the existing install section.
- AC19: If no published video URL is available, then the tutorial page shall not invent a video URL.
- AC20: The tutorial copy shall cover, in order, the problem hook, what SDW is, install, workspace tour, writing a spec with EARS, Definition of Ready, and Out of Scope, router and interaction modes, the 8-step pipeline, quality gates, the modes table, the grouped 15-skill catalog as in §4, use cases, config knobs, and myths.
- AC21: The modes table on the website shall state the turbo guardrail of at most 15 acceptance criteria and at most 6 resolved target files and that turbo skips only Steps 3, 5, and 7.
- AC22: The modes table on the website shall state that tests, security, and Step 8 are retained, dry-run creates nothing, and sandbox executes in an isolated clone.
- AC23: The tutorial page shall show every command matching §7 verbatim with consumer paths by default and a one-line canonical-repo path note.
- AC24: If a flag does not appear in README, then the tutorial page shall not show that flag.
- AC25: The tutorial vocabulary shall follow `GLOSSARY.md`: backlog means the spec index file, a spec is a document not an order, sandbox is a local clone not a security boundary, and score is per-criterion conformance not test coverage.
- AC26: The tutorial page shall link to the README quickstart and `sdw-run` contract, FEATURES.md, `GLOSSARY.md`, and the constitution page instead of duplicating canonical detail.
- AC27: Where a version reference appears, the tutorial build shall generate it from `package.json` and never hardcode versions in new copy.
- AC28: If skill catalog data changes, then the implementer shall regenerate the skills-data island with `node scripts/build-site.cjs` and never hand-edit the island.
- AC29: When the website tutorial is implemented, the implementer shall run `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs`.
- AC30: When the website tutorial is implemented, the implementer shall keep `docs/index.html` and new page copy in sync with README and FEATURES in the same change.
- AC31: The tutorial page shall include a transcript or full-text version of the narration derived from §3 SAY lines, with headings per chapter matching the YouTube timestamps.
- AC32: The tutorial page shall include a modes-at-a-glance decision aid: preview (dry-run), rehearse (sandbox), quick fix (turbo), queue (batch), drift repair (second-pass), and default (full), each linking to its matching chapter.

## Invariants & Edge Cases

- Producers: the presenter recording package produces the video from §3; the throwaway demo repository produces the pre-recorded full `sdw-run` and retained `.sdw/state/` artifacts; the later website implementer and site build produce the tutorial page, transcript, and regenerated skills-data island; `package.json` produces version references. This authoring stage has no SDW runtime producer because nothing writes `docs/` yet.
- Consumers: viewers of the recording, later website visitors and search/accessibility readers of the transcript, and the later implementer converting §3 SAY lines to copy consume the screenplay; `docs/index.html` and the new page consume README, FEATURES.md, `GLOSSARY.md`, and `package.json` as inputs; the presenter consumes pre-recorded run artifacts during playback scenes.
- Ordering keys: §1 chapter timestamps (00:00 to 30:30), §3 scene order, the §8 AC2 in-order copy list, and modes-at-a-glance chapter links define the ordering; timestamps are adjusted to the final cut per §1, and conflicts resolve in favour of the §3 scene sequence and the §8 in-order list.
- Legacy data: existing `docs/index.html` hero/features/install sections, the constitution page, the skills-data island, README, FEATURES.md, and `GLOSSARY.md` remain canonical inputs and are read, not migrated; the island is regenerated by `node scripts/build-site.cjs`, never hand-edited; no legacy spec or run state is migrated because recording happens in a throwaway consumer repository; the v0.13.0 snapshot in the issue is superseded by `package.json` at use time.
- Multi-attempt and failure-after-success sequences: a multi-attempt sequence uses the §2.4 fallbacks, and a failure-after-success sequence (a gate fails after earlier scenes or steps pass) is handled the same way: name a failed command verbatim, stop, fix off camera, retake that scene, and narrate a gate failing closed instead of editing around it; pre-recorded playback is disclosed on camera; re-implementing the website re-verifies §7 commands on that day instead of reusing stale flags.

## Notes

- Imported from github as item #214; rewritten 2026-12-15 to the current spec standard (EARS criteria, filled invariants, final Memory Reconciliation section). The issue body is preserved verbatim under Description; the demo-spec code fence in §2.3 is closed at the source truncation point so the following sections render.
- Nothing in this issue writes to the project or `docs/` yet: recording is a presenter task, and the website is a later separate implementation gated by the Definition of Ready below.
- The CSV criteria (AC10 to AC15) scope the demo app inside the throwaway consumer repository used for recording; they are not an SDW product feature.
- Canonical-repo commands run as `node skills/...` while consumer commands run as `node .agents/skills/...`; same names, same contracts (§7 presenter warning).
- The §10 follow-up videos are content seeds planted by the script, not deliverables of this specification.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only; zero new runtime dependencies.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Filming or editing the video | This issue scripts it; recording is a presenter task with its own checklist (§2) |
| Writing website or `docs/` pages in this stage | §8 is a later separate implementation; nothing writes `docs/` yet |
| Live auto-running demos on the website | Pages stay static; demos are the video and the reader's own terminal |
| Embedding analytics or a video platform SDK | Plain iframe embed of the published video only |
| Duplicating FEATURES.md wholesale | The tutorial is a guided path; FEATURES remains the exhaustive reference |
| Invented video URLs, non-README flags, or hardcoded versions | Explicitly prohibited: published URL only, §7/README flags only, versions generated from `package.json` |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Published video URL | Website embed stays gated until the video is published; never invent a URL | §8 AC1 fills the URL only after publication and the §8 definition of ready requires it available | n |
| Real fifth demo rule (demo AC5) | Replace the placeholder with the demo app's real fifth rule or delete AC5 before recording | Issue instruction: never record a placeholder | n |
| §3 SAY lines as transcript source | Treat §3 SAY lines as the transcript source pending approval on the implementation day | §8 definition of ready requires SAY lines approved as transcript source | n |
| Chapter timestamps | Use the §1 timestamps and adjust them to the final cut | §1 instructs setting these in YouTube Studio and adjusting to the final cut | n |
| Command freshness | Re-verify every §7 command against README on the implementation day | §8 definition of ready: flags drift faster than prose | n |
| Tutorial page shape | Follow the §8 suggested shape: a dedicated generated page linked from the main page, per the constitution-page precedent | §8 offers this shape following the existing constitution-page precedent; implementer may still decide otherwise | n |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Recording preflight | §2.1 checklist complete: throwaway repo, green demo app, secrets off screen, pre-recorded run retained, turbo run ready live | Walk the §2.1 checklist before the take |
| Demo spec placeholder resolved | No placeholder criterion remains in the demo spec | Read the demo spec before recording; AC5 replaced or deleted |
| Video URL and transcript approval | Published video URL available and §3 SAY lines approved as transcript source | Check the published video page and record presenter approval before website work |
| Commands, vocabulary, version freshness | §7 commands match README that day, `GLOSSARY.md` terms hold, versions come from `package.json` | Diff page and script commands against README/§7 on the implementation day |
| Later site build readiness | Skills-data island regenerated by `node scripts/build-site.cjs` when catalog data changes, both site tests pass | Run the build script and `tests/sdw_site.test.cjs` plus `tests/sdw_site_interactions.test.cjs` |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Validation returns PASS with the acceptance-criteria count for this file (`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00144-us-214-docs-website-youtube-tutorial-sc.md`).
- Recording observables: `node --version` shown once in the install scene, `sdw-doctor check` green, pre-recorded `sdw-run` artifacts (`.sdw/state/`) present for playback, and a live `--dry-run` between pipeline steps.
- Later website observables: the built page shows the linked destination, published embed, §1 chapter list, install block, transcript headings matching timestamps, and modes-at-a-glance links; `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs` pass.

### Negative & Failing Test Scenarios

- Demo spec still contains the AC5 placeholder at record time: expect the recording gate to fail until the real fifth rule replaces it or AC5 is deleted.
- A live command fails on camera: expect the presenter to name the error verbatim, stop, fix off camera, and retake that scene (§2.4), not edit around it.
- Tutorial copy invents a video URL, shows a flag absent from README, or hardcodes a version: expect page review to fail until the published URL, §7-verbatim command, and `package.json`-generated version replace it.
- Skill catalog data changes without regenerating the island: expect the site tests to fail; regenerate with `node scripts/build-site.cjs` (never hand-edit) and re-run both site tests.

## Memory Reconciliation

- Consulted: 2026-12-15, `sdw-memory query "00144 youtube tutorial website how-to dual-layer rewrite" --backend auto` returned 5 hints (memory-traps: 0, memory-files: consult-skipped, spec-memo: 0, constitution: 3 across the general/spec/run areas, history: 2 from the spec 00114 website dedicated-page fix-round prompts). No trap describes this screenplay/tutorial gap; the history hint corroborates the dedicated-page precedent used in the Prior Work Sweep and Step 7 above, and the consult-skipped files backend does not block authoring.
- Fixed by this spec: n/a because no active trap records this gap; the consult returned orientation context, not a defect record to retire.
- Not fixed: the constitution and history hints remain on their own backends; spec 00114 history is consumed as prior-work context only, because this stage scripts the tutorial and gates the website build (§8) on its definition of ready.
