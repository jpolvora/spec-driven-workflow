# Anti-Regression Traps Log

Central repository log of behavioral and engineering traps to prevent repeating mistakes.

| Slug | Title | Layer | Avoid | Action | Date |
|---|---|---|---|---|---|
| no-unrequested-installers | Avoid inferring unrequested native installers | architecture | Adding native installer tooling without user prompt | Clarify via ask_question with minimal scope default | 2026-10-19 |
| single-use-abstractions | Prohibit speculative class factories | implementation | Creating complex registries or factories for single implementations | Use plain functions and CommonJS modules | 2026-10-19 |
| surgical-diff-hygiene | Avoid reformatting adjacent code | quality | Reformatting untouched functions or sorting unrelated imports | Confine diff strictly to lines required by task | 2026-10-19 |
| ship-pr-needs-gh-json-checks | sdw-ship-pr review polling needs gh >= 2.60 | tooling | Relying on distro gh (Debian trixie ships 2.46) for 'gh pr checks --json' | Upgrade gh to >= 2.60 before --poll-pr; 2.46 aborts convergence with 'unknown flag: --json' | 2026-11-04 |
| sdw-spec-import-duplicate-ac-section | sdw-spec import duplicates AC list when issue body already has an Acceptance cri | general | Importing a GitHub issue whose body contains its own AC1..ACn list and expecting authoring validation to pass unchanged | After import, remove the duplicate body AC block keeping the canonical Acceptance Criteria section, fix any mangled extracted AC (double sha | 2026-12-11 |
| ci-spec-validation-loop-excludes-constitution | CI authoring-validation loop must exclude constitution.md | general | Validating every .sdw/specs/*.md file as a specification without excluding constitution.md (and index.specs.md); the loop then fails on the  | Exclude constitution.md by basename in .github/workflows/ci.yml and release.yml validation loops, mirroring the spec scanners that only matc | 2026-12-11 |
| node22-pin-for-sdw-run-gates | Run sdw-run gates and tests under pinned Node 22, not host default Node 26 | general | Running npm test / sdw-run verification gates under the host default Node (v26): tests/sdw_retro zstd frame test fails there while passing o | Prefix every sdw-run/batch/test command with export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH (repo pins Node 22 in .nvmrc/engines) b | 2026-12-12 |
| overflow-unit-finish-empty-acids | Overflow DAG units cannot finish: coveredAcs [] rejected by evidence validator | general | Creating a DAG task with coveredAcs [] and no orderedStepNumber (or overflowUnit flag): task finish then rejects every evidence file (empty  | When a planner-generated unit owns no ACs, give it an explicit coverage key the finish validator accepts (orderedStepNumber for ordered-step | 2026-12-23 |
