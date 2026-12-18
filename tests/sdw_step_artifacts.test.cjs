'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const artifactWriter = require('../skills/sdw-run/scripts/artifact_writer.cjs');
const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const evidenceValidator = require('../skills/sdw-run/scripts/evidence_validator.cjs');

// Spec 027: wire the deterministic judge stub for unattended runs past Step 4.
require('./fixtures/judge_env.cjs').installJudgeEnv();

function setupTestRepo() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-art-test-'));
  execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.name "SDW Tester"', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.email "tester@sdw.org"', { cwd: tmpDir, stdio: 'ignore' });

  // Baseline SDW workspace
  sdwConfig.cmdInit({ root: tmpDir, force: true });
  fs.writeFileSync(path.join(tmpDir, '.gitignore'), '.sdw/state/*\n!.sdw/state/.gitkeep\n.sdw/worktrees/\n', 'utf8');

  // Initial commit
  fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ name: 'test-artifacts', version: '1.0.0' }, null, 2), 'utf8');
  execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git commit -m "initial commit"', { cwd: tmpDir, stdio: 'ignore' });

  return tmpDir;
}

function createDummySpec(repoRoot, slug) {
  const specsDir = path.join(repoRoot, '.sdw', 'specs');
  if (!fs.existsSync(specsDir)) fs.mkdirSync(specsDir, { recursive: true });

  const specPath = path.join(specsDir, `${slug}.md`);
  const content = `---
id: null
slug: ${slug}
title: "Step Artifacts Test ${slug}"
source: local

status: draft
specDate: 2026-10-19
---

# Step Artifacts Test ${slug}

Specification for step artifacts verification.
Affects file: skills/${slug}/scripts/worker.cjs

### Design Intent
Auditable intermediate artifacts for steps 2, 3, and 5.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall persist step artifacts in dedicated run directory.
- AC2: The system shall record artifact paths in run state.

## Notes
Implementation notes.

## Out of Scope
| Feature | Reason |
|---|---|
| None | None |

## Assumptions & Open Questions
| Assumption | Chosen default | Rationale | Confirmed |
|---|---|---|---|
| None | None | None | y |

## Definition of Ready (DoR)
| Readiness Item | Requirement | Verification Method |
|---|---|---|
| Ready | Valid | Check |

## Validation & Observation Notes
### Telemetry & Observable Signals
Artifacts written to disk.

### Negative & Failing Test Scenarios
- Scenario 1: Fails on invalid input.
`;

  fs.writeFileSync(specPath, content, 'utf8');
  return specPath;
}

test('sdw-step-artifacts - AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC12, AC13: Step 2, 3, 5 artifacts written and linked in state', () => {
  const repoRoot = setupTestRepo();
  try {
    const slug = '014-dummy-step-artifacts';
    const specPath = createDummySpec(repoRoot, slug);
    const runId = `run-${Date.now()}-${slug}`;

    const res = sdwRun.cmdRun({
      specPath,
      root: repoRoot,
      runId,
      skipSecurity: true,
      skipReview: true,
      unattended: true,
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: 'node -e "const fs = require(\'fs\'); const acs = process.env.SDW_AC_IDS ? process.env.SDW_AC_IDS.split(\',\').filter(Boolean) : [\'AC1\', \'AC2\']; fs.writeFileSync(\'artifact-task.txt\', \'done\'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({ taskId: process.env.SDW_TASK_ID, acIds: acs.length > 0 ? acs : [\'AC1\'], filesChanged: [\'artifact-task.txt\'], summary: \'done\' }));"'
      }
    });

    assert.strictEqual(res, 0);

    const state = stateManager.loadRunState(repoRoot, runId);

    // AC1 & AC6: artifactsDir recorded in state
    assert.ok(state.artifactsDir);
    assert.strictEqual(state.artifactsDir, `.sdw/state/${slug}/${runId}`);

    // AC5, AC6, AC7: Artifact paths relative with forward slashes
    const expectedStep2 = `.sdw/state/${slug}/${runId}/${slug}-step-2.md`;
    const expectedStep3 = `.sdw/state/${slug}/${runId}/${slug}-step-3.md`;
    const expectedStep5 = `.sdw/state/${slug}/${runId}/${slug}-step-5.md`;

    assert.strictEqual(state.steps[2].artifact, expectedStep2);
    assert.strictEqual(state.steps[3].artifact, expectedStep3);
    assert.strictEqual(state.steps[5].artifact, expectedStep5);

    // AC12: Steps 1, 4, 6, 7, 8 do not emit step artifacts
    assert.strictEqual(state.steps[1].artifact, null);
    assert.strictEqual(state.steps[4].artifact, null);
    assert.strictEqual(state.steps[6].artifact, null);
    assert.strictEqual(state.steps[7].artifact, null);
    assert.strictEqual(state.steps[8].artifact, null);

    // Verify files on disk
    const step2Abs = path.join(repoRoot, expectedStep2);
    const step3Abs = path.join(repoRoot, expectedStep3);
    const step5Abs = path.join(repoRoot, expectedStep5);

    assert.ok(fs.existsSync(step2Abs), 'Step 2 artifact must exist on disk');
    assert.ok(fs.existsSync(step3Abs), 'Step 3 artifact must exist on disk');
    assert.ok(fs.existsSync(step5Abs), 'Step 5 artifact must exist on disk');

    // AC2 & AC13: Step 2 contents
    const step2Content = fs.readFileSync(step2Abs, 'utf8');
    assert.ok(step2Content.includes('# Step 2 Artifact: Refinement Result'));
    assert.ok(step2Content.includes(`- **Specification Slug:** ${slug}`));
    assert.ok(step2Content.includes(`- **Run ID:** ${runId}`));
    assert.ok(step2Content.includes('## Decision Gaps & Resolutions'));
    assert.ok(step2Content.includes('## Decision Tree Walk'));
    assert.ok(step2Content.includes('## Refined Spec Snapshot'));

    // AC3 & AC13: Step 3 contents
    const step3Content = fs.readFileSync(step3Abs, 'utf8');
    assert.ok(step3Content.includes('# Step 3 Artifact: DAG Plan'));
    assert.ok(step3Content.includes('## Complexity Analysis'));
    assert.ok(step3Content.includes('## Task Decomposition'));
    assert.ok(step3Content.includes('## Task Context Prompts'));

    // AC4 & AC13: Step 5 contents
    const step5Content = fs.readFileSync(step5Abs, 'utf8');
    assert.ok(step5Content.includes('# Step 5 Artifact: Preliminary Implementation Report'));
    assert.ok(step5Content.includes('## Implementation Summary'));
    assert.ok(step5Content.includes('## Conformance Score'));
    assert.ok(step5Content.includes('## Verified Acceptance Criteria'));
    assert.ok(step5Content.includes('## Feedback'));
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('sdw-step-artifacts - AC8: Resumed run reuses existing artifacts directory from state', () => {
  const repoRoot = setupTestRepo();
  try {
    const slug = '014-resume-artifacts';
    const runId = `run-${Date.now()}-${slug}`;

    // Initialize state manually with custom artifactsDir
    const customArtifactsDir = `.sdw/state/${slug}/custom-dir-${runId}`;
    const state = stateManager.createRunState({
      root: repoRoot,
      slug,
      runId,
      artifactsDir: customArtifactsDir
    });

    assert.strictEqual(state.artifactsDir, customArtifactsDir);

    // Resumed load preserves artifactsDir
    const reloaded = stateManager.loadRunState(repoRoot, runId);
    assert.strictEqual(reloaded.artifactsDir, customArtifactsDir);

    // Writing an artifact via helper targets the custom directory
    const rel = artifactWriter.writeStep2Artifact({
      targetRoot: repoRoot,
      specSlug: slug,
      runId,
      grillingResult: { gaps: [] },
      effectiveSpecContent: '# Spec',
      artifactsDir: reloaded.artifactsDir
    });

    assert.ok(rel.includes(`custom-dir-${runId}`));
    assert.ok(fs.existsSync(path.join(repoRoot, rel)));
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('sdw-step-artifacts - AC9: Step re-execution overwrites artifact file deterministically', () => {
  const repoRoot = setupTestRepo();
  try {
    const slug = '014-overwrite-artifacts';
    const runId = `run-${Date.now()}-${slug}`;

    const rel1 = artifactWriter.writeStep5Artifact({
      targetRoot: repoRoot,
      specSlug: slug,
      runId,
      scoreReport: { score: 6, minScore: 8, passed: false, totalAcs: 2, verifiedCount: 1, failingCount: 1 },
      dagPlan: { tasks: [] }
    });

    const fileAbs = path.join(repoRoot, rel1);
    assert.ok(fs.readFileSync(fileAbs, 'utf8').includes('Score:** 6/10'));
    assert.ok(fs.readFileSync(fileAbs, 'utf8').includes('Result:** FAILED'));

    // Re-execute step 5 with passing score
    const rel2 = artifactWriter.writeStep5Artifact({
      targetRoot: repoRoot,
      specSlug: slug,
      runId,
      scoreReport: { score: 10, minScore: 8, passed: true, totalAcs: 2, verifiedCount: 2, failingCount: 0 },
      dagPlan: { tasks: [] }
    });

    assert.strictEqual(rel1, rel2);
    const updatedContent = fs.readFileSync(fileAbs, 'utf8');
    assert.ok(updatedContent.includes('Score:** 10/10'));
    assert.ok(updatedContent.includes('Result:** PASSED'));
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('sdw-step-artifacts - AC10: Persistence failure logs warning and records error without halting run', () => {
  const repoRoot = setupTestRepo();
  try {
    const slug = '014-failure-artifacts';
    const runId = `run-${Date.now()}-${slug}`;
    stateManager.createRunState({ root: repoRoot, slug, runId });

    // Target a completely invalid file path (e.g. invalid character or non-creatable path)
    let warned = false;
    const origWarn = console.warn;
    console.warn = (msg) => {
      if (msg && (msg.includes('Failed to persist step') || msg.includes('Artifact persistence warning'))) {
        warned = true;
      }
    };

    try {
      // In Windows/Node, passing an un-creatable directory structure or invalid path triggers catch block
      const invalidPath = path.join(repoRoot, '.sdw', 'state', slug, runId, '\0invalid.md');
      const res = artifactWriter.writeStep2Artifact({
        targetRoot: repoRoot,
        specSlug: slug,
        runId,
        artifactsDir: path.join(repoRoot, 'non-existent\0dir')
      });

      assert.strictEqual(res, null);
      assert.ok(warned);

      const state = stateManager.loadRunState(repoRoot, runId);
      assert.ok(state.errors.some(e => e.error.includes('Artifact persistence warning')));
      // Status not changed to failed by persistence warning alone
      assert.strictEqual(state.status, 'in_progress');
    } finally {
      console.warn = origWarn;
    }
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('00106 CR-001 regression: Step 5 artifact absent minScore renders Required Score 9/10, explicit 8 preserved', () => {
  const repoRoot = setupTestRepo();
  try {
    const slug = '00106-cr001-required-score';
    const runId = `run-${Date.now()}-${slug}`;

    const rel = artifactWriter.writeStep5Artifact({
      targetRoot: repoRoot,
      specSlug: slug,
      runId,
      scoreReport: { score: 8, passed: false, totalAcs: 5, verifiedCount: 4, failingCount: 1 },
      dagPlan: { tasks: [] }
    });
    assert.ok(rel, 'Step 5 artifact is persisted for an absent-minScore report');
    const absentContent = fs.readFileSync(path.join(repoRoot, rel), 'utf8');
    assert.ok(absentContent.includes('- **Required Score:** 9/10'), 'absent report minScore renders the 9/10 required score');
    assert.ok(!absentContent.includes('- **Required Score:** 8/10'), 'absent report minScore no longer renders the old 8/10 required score');

    const explicitRel = artifactWriter.writeStep5Artifact({
      targetRoot: repoRoot,
      specSlug: slug,
      runId,
      scoreReport: { score: 8, minScore: 8, passed: true, totalAcs: 5, verifiedCount: 4, failingCount: 1 },
      dagPlan: { tasks: [] }
    });
    assert.strictEqual(explicitRel, rel);
    const explicitContent = fs.readFileSync(path.join(repoRoot, explicitRel), 'utf8');
    assert.ok(explicitContent.includes('- **Required Score:** 8/10'), 'explicit report minScore 8 is rendered as-is');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

// 00126 US-185: rendered task prompt id prefix (display-only scope).
function renderPromptText({ specSlug, task }) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-prompt-prefix-'));
  try {
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: tmpDir,
      specSlug,
      runId: 'run-prompt-prefix',
      task,
      specAcs: []
    });
    return fs.readFileSync(rendered.promptFileAbs, 'utf8');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('00126 US-185 AC1: numeric-prefixed slug renders heading as <specNumber>-<taskId> (<specSlug>)', () => {
  const specSlug = '00124-us-179-llmconfig-xhigh-max-default-effort';
  const prompt = renderPromptText({
    specSlug,
    task: {
      id: 'task-1-impl',
      title: 'Implement',
      role: 'implementation',
      coveredAcs: ['AC1'],
      dependencies: [],
      targetFiles: ['skills/example/fixture.cjs']
    }
  });
  const heading = (prompt.match(/^# Implementation Task Prompt: .*$/m) || [])[0];
  assert.strictEqual(
    heading,
    '# Implementation Task Prompt: 00124-task-1-impl (00124-us-179-llmconfig-xhigh-max-default-effort)',
    'heading carries the spec number prefix on the canonical task id'
  );
});

test('00126 US-185 AC2: numeric-prefixed slug renders Task ID line as <specNumber>-<taskId>', () => {
  const prompt = renderPromptText({
    specSlug: '00124-us-179-llmconfig-xhigh-max-default-effort',
    task: {
      id: 'task-1-test',
      title: 'Author Tests',
      role: 'test_author',
      coveredAcs: ['AC1'],
      dependencies: [],
      targetFiles: ['tests/sdw_step_artifacts.test.cjs']
    }
  });
  assert.match(
    prompt,
    /^- \*\*Task ID:\*\* 00124-task-1-test$/m,
    'Task Context line shows the spec-number-prefixed task id'
  );
  assert.ok(
    !prompt.includes('- **Task ID:** task-1-test\n'),
    'Task ID field must not fall back to the bare canonical id under a numeric slug'
  );
});

test('00126 US-185 AC3: slug without a leading numeric segment renders the bare canonical task id', () => {
  const specSlug = 'us-185-task-prompt-spec-prefix-id';
  const prompt = renderPromptText({
    specSlug,
    task: {
      id: 'task-1-test',
      title: 'Author Tests',
      role: 'test_author',
      coveredAcs: ['AC1'],
      dependencies: [],
      targetFiles: ['tests/sdw_step_artifacts.test.cjs']
    }
  });
  const heading = (prompt.match(/^# Implementation Task Prompt: .*$/m) || [])[0];
  // Exact fallback values, pinned:
  assert.strictEqual(heading, `# Implementation Task Prompt: task-1-test (${specSlug})`);
  assert.match(prompt, /^- \*\*Task ID:\*\* task-1-test$/m);
  // No malformed prefix artifacts:
  assert.ok(!heading.includes('undefined'), 'no undefined segment leaks into the heading');
  assert.ok(!heading.startsWith('# Implementation Task Prompt: -'), 'no leading dash before the task id');
  assert.ok(!heading.includes('185-task-1-test'), 'no mid-slug digit segment is mistaken for a spec number');
  assert.ok(!prompt.includes('- **Task ID:** undefined-'), 'no undefined- prefix in the Task ID field');
});

// 00126 US-185 AC4/AC5/AC6: canonical identity surfaces stay bare while the
// rendered identifiers (prompt heading, Task ID line, Step 3 Context Prompt
// heading) carry the spec number prefix.
function renderPromptEnvelope({ specSlug, task, runId }) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-prompt-envelope-'));
  try {
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: tmpDir,
      specSlug,
      runId: runId || 'run-canonical-identity',
      task,
      specAcs: []
    });
    return {
      prompt: fs.readFileSync(rendered.promptFileAbs, 'utf8'),
      promptFileAbs: rendered.promptFileAbs,
      promptFileName: path.basename(rendered.promptFileAbs),
      evidenceFileName: path.basename(rendered.evidenceFileAbs)
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('00126 US-185 AC4, AC6: rendered prompt keeps canonical identity surfaces bare under a numeric-prefixed slug', () => {
  const specSlug = '00124-us-179-llmconfig-xhigh-max-default-effort';
  const taskId = 'task-1-impl';
  const env = renderPromptEnvelope({
    specSlug,
    task: {
      id: taskId,
      title: 'Implement',
      role: 'implementation',
      coveredAcs: ['AC1'],
      dependencies: [],
      targetFiles: ['skills/example/fixture.cjs']
    }
  });

  // Prompt/evidence filenames key on the bare canonical task id.
  assert.strictEqual(env.promptFileName, `task-${taskId}.prompt.md`, 'prompt filename stays canonical');
  assert.strictEqual(env.evidenceFileName, `task-${taskId}.evidence.json`, 'evidence filename stays canonical');
  assert.ok(
    env.prompt.includes(`task-${taskId}.evidence.json`),
    'Evidence File Destination renders the bare evidence filename'
  );
  assert.ok(
    !env.prompt.includes('00124-task-1-impl.evidence.json'),
    'no spec-number-prefixed evidence filename leaks into the prompt'
  );

  // The rendered `task finish --task` CLI value is the bare canonical id.
  assert.match(
    env.prompt,
    new RegExp(`task finish --run-id run-canonical-identity --task ${taskId} --evidence`),
    'finish command carries the bare --task value'
  );
  assert.ok(
    !env.prompt.includes('--task 00124-task-1-impl'),
    'no spec-number-prefixed --task CLI value is rendered'
  );

  // The evidence schema taskId field stays the bare canonical id.
  assert.ok(
    env.prompt.includes(`"taskId": "${taskId}"`),
    'evidence schema taskId stays canonical'
  );
  assert.ok(
    !env.prompt.includes('"taskId": "00124-task-1-impl"'),
    'no spec-number-prefixed evidence taskId is rendered'
  );
});

test('00126 US-185 AC4, AC6: rendered prompt keeps canonical identity surfaces bare under a slug without a numeric prefix', () => {
  const specSlug = 'us-185-task-prompt-spec-prefix-id';
  const taskId = 'task-1-test';
  const env = renderPromptEnvelope({
    specSlug,
    task: {
      id: taskId,
      title: 'Author Tests',
      role: 'test_author',
      coveredAcs: ['AC1'],
      dependencies: [],
      targetFiles: ['tests/sdw_step_artifacts.test.cjs']
    }
  });

  assert.strictEqual(env.promptFileName, `task-${taskId}.prompt.md`, 'prompt filename stays canonical');
  assert.strictEqual(env.evidenceFileName, `task-${taskId}.evidence.json`, 'evidence filename stays canonical');
  assert.ok(env.prompt.includes(`task-${taskId}.evidence.json`), 'Evidence File Destination renders the bare evidence filename');

  assert.match(
    env.prompt,
    new RegExp(`task finish --run-id run-canonical-identity --task ${taskId} --evidence`),
    'finish command carries the bare --task value'
  );
  assert.ok(!env.prompt.includes('--task undefined'), 'no undefined --task value');
  assert.ok(!env.prompt.includes('--task -'), 'no leading-dash --task value');

  assert.ok(env.prompt.includes(`"taskId": "${taskId}"`), 'evidence schema taskId stays canonical');
  assert.ok(!env.prompt.includes('"taskId": "undefined'), 'no undefined- evidence taskId');
  assert.ok(!env.prompt.includes('"taskId": "-'), 'no leading-dash evidence taskId');
});

test('00126 US-185 AC5: numeric-prefixed slug renders the Step 3 Context Prompt heading with the same <specNumber>-<taskId> as the dispatched prompt', () => {
  const repoRoot = setupTestRepo();
  try {
    const slug = '00126-us-185-task-prompt-spec-prefix-id';
    const runId = `run-${Date.now()}-${slug}`;
    const task = {
      id: 'task-1-impl',
      title: 'Implement',
      role: 'implementation',
      coveredAcs: ['AC1'],
      dependencies: [],
      targetFiles: ['skills/example/fixture.cjs'],
      contextPrompt: 'Implement the assigned acceptance criteria.'
    };

    // The dispatched prompt is the reference identifier.
    const prompt = renderPromptText({ specSlug: slug, task });
    const headingLine = (prompt.match(/^# Implementation Task Prompt: .*$/m) || [])[0] || '';
    const headingId = (headingLine.match(/^# Implementation Task Prompt: (\S+) \(/) || [])[1];
    assert.strictEqual(headingId, '00126-task-1-impl', 'dispatched prompt heading id is the prefixed identifier');

    const rel = artifactWriter.writeStep3Artifact({
      targetRoot: repoRoot,
      specSlug: slug,
      runId,
      dagPlan: { tasks: [task] }
    });
    assert.ok(rel, 'Step 3 artifact is persisted');
    const step3 = fs.readFileSync(path.join(repoRoot, rel), 'utf8');
    assert.ok(
      step3.includes(`### Context Prompt: \`${headingId}\` — ${task.title}`),
      `Step 3 Context Prompt heading uses the dispatched prompt identifier "${headingId}"`
    );
    assert.ok(
      step3.includes('### Context Prompt: `00126-task-1-impl` — Implement'),
      'Step 3 Context Prompt heading pins the exact <specNumber>-<taskId> value'
    );
    assert.ok(
      !step3.includes('### Context Prompt: `task-1-impl`'),
      'Step 3 Context Prompt heading must not fall back to the bare id under a numeric slug'
    );
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('00126 US-185 AC5, AC6: slug without a numeric prefix keeps the bare task id in the Step 3 Context Prompt heading', () => {
  const repoRoot = setupTestRepo();
  try {
    const slug = 'us-185-task-prompt-spec-prefix-id';
    const runId = `run-${Date.now()}-${slug}`;
    const task = {
      id: 'task-1-impl',
      title: 'Implement',
      role: 'implementation',
      coveredAcs: ['AC1'],
      dependencies: [],
      targetFiles: ['skills/example/fixture.cjs'],
      contextPrompt: 'Implement the assigned acceptance criteria.'
    };

    const rel = artifactWriter.writeStep3Artifact({
      targetRoot: repoRoot,
      specSlug: slug,
      runId,
      dagPlan: { tasks: [task] }
    });
    assert.ok(rel, 'Step 3 artifact is persisted');
    const step3 = fs.readFileSync(path.join(repoRoot, rel), 'utf8');
    // Exact fallback pinned:
    assert.ok(
      step3.includes('### Context Prompt: `task-1-impl` — Implement'),
      'non-numeric slug renders the bare canonical task id'
    );
    assert.ok(!step3.includes('undefined'), 'no undefined segment leaks into the heading');
    assert.ok(!step3.includes('### Context Prompt: `-task-1-impl`'), 'no leading dash before the task id');
    assert.ok(!step3.includes('185-task-1-impl'), 'no mid-slug digit segment is mistaken for a spec number');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('00126 US-185 AC4: executeTaskCommand exports bare SDW_TASK_ID and bare prompt/evidence paths under a numeric slug', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-taskid-env-'));
  try {
    const specSlug = '00124-us-179-llmconfig-xhigh-max-default-effort';
    const task = {
      id: 'task-1-impl',
      title: 'Implement',
      role: 'implementation',
      coveredAcs: ['AC1'],
      dependencies: [],
      targetFiles: ['skills/example/fixture.cjs']
    };
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: tmpDir,
      specSlug,
      runId: 'run-taskid-env',
      task,
      specAcs: []
    });

    const captureCommand = 'node -e "const fs = require(\'fs\'); fs.writeFileSync(\'env-capture.json\', JSON.stringify({ taskId: process.env.SDW_TASK_ID, promptFile: process.env.SDW_PROMPT_FILE, evidenceFile: process.env.SDW_EVIDENCE_FILE }))"';
    const res = implementationRunner.executeTaskCommand({
      config: { implementation: { command: captureCommand } },
      task,
      promptFile: rendered.promptFileAbs,
      evidenceFile: rendered.evidenceFileAbs,
      targetRoot: tmpDir,
      specSlug
    });
    assert.strictEqual(res.success, true, `command mode must succeed: ${res.error || ''}`);

    const captured = JSON.parse(fs.readFileSync(path.join(tmpDir, 'env-capture.json'), 'utf8'));
    assert.strictEqual(captured.taskId, 'task-1-impl', 'SDW_TASK_ID stays the bare canonical id');
    assert.strictEqual(path.basename(captured.promptFile), 'task-task-1-impl.prompt.md', 'SDW_PROMPT_FILE names the bare prompt file');
    assert.strictEqual(path.basename(captured.evidenceFile), 'task-task-1-impl.evidence.json', 'SDW_EVIDENCE_FILE names the bare evidence file');
    assert.strictEqual(path.basename(rendered.promptFileAbs), 'task-task-1-impl.prompt.md', 'rendered prompt file name stays canonical');
    assert.strictEqual(path.basename(rendered.evidenceFileAbs), 'task-task-1-impl.evidence.json', 'rendered evidence file name stays canonical');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00126 US-185 AC4, AC6: end-to-end run keeps run state keys, filenames, evidence taskId, and SDW_TASK_ID bare under a numeric slug', () => {
  const repoRoot = setupTestRepo();
  try {
    const slug = '014-ac4-canonical-identity';
    const specPath = createDummySpec(repoRoot, slug);
    const runId = `run-${Date.now()}-${slug}`;

    const res = sdwRun.cmdRun({
      specPath,
      root: repoRoot,
      runId,
      skipSecurity: true,
      skipReview: true,
      unattended: true,
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: 'node -e "const fs = require(\'fs\'); fs.writeFileSync(\'artifact-task.txt\', \'done\'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({ taskId: process.env.SDW_TASK_ID, acIds: [\'AC1\', \'AC2\'], filesChanged: [\'artifact-task.txt\'], summary: \'done\' }));"'
      }
    });
    assert.strictEqual(res, 0, 'unattended run must complete');

    const state = stateManager.loadRunState(repoRoot, runId);
    const step4Tasks = (state.steps && state.steps[4] && state.steps[4].tasks) || {};
    const stateKeys = Object.keys(step4Tasks);
    assert.ok(stateKeys.length > 0, 'run state records dispatched tasks');

    const dagTasks = (Array.isArray(state.dagTasks) && state.dagTasks.length > 0)
      ? state.dagTasks
      : ((state.steps[3] && state.steps[3].output && state.steps[3].output.tasks) || []);
    const canonicalIds = dagTasks.map(t => t.id);
    assert.ok(canonicalIds.length > 0, 'DAG plan records canonical task ids');

    const promptDir = path.join(repoRoot, '.sdw', 'state', slug, runId);
    const dirEntries = fs.readdirSync(promptDir);

    stateKeys.forEach((key) => {
      // Run state key is the canonical DAG id, never the displayed prefixed id.
      assert.ok(canonicalIds.includes(key), `run state key "${key}" is a canonical DAG task id`);
      assert.ok(!key.startsWith('014-'), `run state key "${key}" must not carry the spec number`);

      const promptAbs = path.join(promptDir, `task-${key}.prompt.md`);
      const evidenceAbs = path.join(promptDir, `task-${key}.evidence.json`);
      assert.ok(fs.existsSync(promptAbs), `prompt file for "${key}" keeps the canonical filename`);
      assert.ok(fs.existsSync(evidenceAbs), `evidence file for "${key}" keeps the canonical filename`);

      const evidence = JSON.parse(fs.readFileSync(evidenceAbs, 'utf8'));
      assert.strictEqual(evidence.taskId, key, 'evidence taskId field stays the bare canonical id');

      // SDW_TASK_ID flowed into the evidence written by the worker command.
      const validated = evidenceValidator.validateEvidenceFile(evidenceAbs, { expectedTaskId: key, projectRoot: repoRoot });
      assert.strictEqual(validated.valid, true, `bare taskId must validate: ${validated.errors.join('; ')}`);
      const prefixed = evidenceValidator.validateEvidenceFile(evidenceAbs, { expectedTaskId: `014-${key}`, projectRoot: repoRoot });
      assert.strictEqual(prefixed.valid, false, 'a spec-number-prefixed id must not match the canonical evidence taskId');
      assert.ok(
        prefixed.errors.some(e => e.includes(`expected "014-${key}"`)),
        `prefixed mismatch is reported against the canonical id: ${prefixed.errors.join('; ')}`
      );

      const promptText = fs.readFileSync(promptAbs, 'utf8');
      assert.ok(
        promptText.includes('the CLI accepts the evidence file and submits the task'),
        `command-mode prompt names the CLI as submitter for "${key}"`
      );
      assert.ok(
        !promptText.includes(`task finish --run-id ${runId}`),
        `command-mode prompt carries no runnable worker finish command for "${key}"`
      );
      assert.ok(!promptText.includes(`--task 014-${key}`), 'no spec-number-prefixed --task value is rendered');
    });

    assert.ok(
      dirEntries.every(name => !name.startsWith('task-014-')),
      `no spec-number-prefixed prompt/evidence file is written (${dirEntries.join(', ')})`
    );
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

// 00192 US-308 AC1: read-only fixture derived from a named consumer outside
// the new spec's own files. The real 00190-shaped stale assertion file
// (this file) references the basename of a production file that an earlier
// checkpoint changed; the selector must find it when it sits outside the
// dispatched task fence, and must leave a fenced sibling out. No fixture file
// is created or modified here.
test('00192 AC1: selector finds the real stale-assertion test by changed basename outside the task fence', () => {
  const helper = sdwRun.selectOutOfFenceTestCandidates;
  assert.equal(typeof helper, 'function', 'sdw_run must export selectOutOfFenceTestCandidates');
  const repoRoot = path.resolve(__dirname, '..');
  const staleRel = 'tests/sdw_step_artifacts.test.cjs';
  const fencedRel = 'tests/sdw_run_implementation.test.cjs';
  const candidates = helper({
    root: repoRoot,
    changedFiles: ['skills/sdw-run/scripts/implementation_runner.cjs'],
    taskFence: [fencedRel]
  });
  assert.ok(candidates.includes(staleRel),
    'the real test file referencing implementation_runner.cjs is selected as an out-of-fence candidate');
  assert.ok(!candidates.includes(fencedRel),
    'the fenced sibling is excluded even though it also references the changed basename');
});
