# Area — sdw-rules-skill
<!-- sdw-constitution:managed area:sdw-rules-skill -->
## Current state

The Spec-Driven Workflow (SDW) emphasizes token efficiency, deterministic execution, and eliminating prompt sediment. However, LLM agents have a tendency toward scope creep, silent inference of unrequested capabilities, speculative flexibility, and overengineering (such as creating 50 lines of machinery where 20 lines of standard code suffice).

This specification introduces `sdw-rules`, a centralized, shared skill under `skills/sdw-rules/`. It provides a canonical source of truth for behavioral principles and engineering constraints across the entire SDW ecosystem. Rather than duplicating rules across individual skills (`sdw-config`, `sdw-spec`, `sdw-orch`, `sdw-router`, `sdw-memory`), downstream skills reference `sdw-rules` to enforce disciplined development.

Inspired by Andrej Karpathy's coding observations (`karpathy-guidelines`), `ws-senior-developer`, and `ws-self-learning`, `sdw-rules` establishes four fundamental operational directives:
1. **Think & Ask Before Acting:** Never assume or expand scope silently. When architectural enhancements or opportunities arise, halt and present them to the user via interactive clarification using the host's question prompt mechanism (e.g. `ask_question` where supported) or a structured chat prompt, defaulting to the minimal requested scope.
2. **Simplicity First (YAGNI):** Write the minimum code required to satisfy acceptance criteria. Prohibit speculative abstractions, single-use helper modules, and unnecessary configuration options. If a solution takes 50 lines but could be done in 20, choose 20.
3. **Surgical Scope Enclosure:** Touch only what the task requires. Avoid modifying adjacent code, reformating working files, or refactoring functional logic.
4. **Empirical Goal-Driven Verification:** Transform every requirement into a verifiable check, test, or empirical pass/fail signal.

Additionally, `sdw-rules` incorporates a lightweight anti-regression trap log, recorded at project scope in `.sdw/traps.md` (with `references/traps_log.md` retained as the schema template), capturing real session friction and overengineering mistakes to prevent repeating them across future workflow runs.

### Design Intent

Establishes a single, reusable repository authority for agent discipline and minimalism. By consolidating anti-overengineering and scope enclosure directives into a Tier 1/Tier 2 skill layout, SDW preserves precious context window budget in orchestrators and subagents while providing a deterministic standard for lean, surgical implementations.

## Delivered by

| Prefix | Slug |
|---|---|
| 00008 | 00008-sdw-rules-skill |
<!-- /sdw-constitution:managed -->
