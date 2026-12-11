# Area — sdw-implement-initial-version
<!-- sdw-constitution:managed area:sdw-implement-initial-version -->
## Current state

The `sdw-implement` skill is an end-to-end workflow orchestrator that coordinates spec execution step-by-step. It manages session state persistence, dispatches and monitors subagents, resolves ambiguity through structured grilling, decomposes tasks into DAGs, validates code quality via conformance scoring, executes automated code reviews, and prepares pull requests with optional comment-resolution loops.

The architecture emphasizes simplicity, minimal token footprint, and deterministic progress tracking by using an isolated JSON state file for each run (`.sdw/state/{runId}.state.json`).

### Design Intent

Greenfield implementation for the Spec-Driven Workflow (SDW) initiative. It reworks prior complex orchestration approaches to leverage modern LLM capabilities with reduced prompt sediment, explicit state-machine transitions, and strict subagent context isolation.

## Delivered by

| Prefix | Slug |
|---|---|
| 00001 | 00001-sdw-implement-initial-version |
<!-- /sdw-constitution:managed -->
