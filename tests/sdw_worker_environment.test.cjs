'use strict';

// Spec 00122 AC1 (issue #173, RETRO-104): every generated worker prompt must
// carry the worker-environment determinism contract explicitly, so host
// briefs no longer re-inject it per dispatch. Spec 00147 v02 (issue #222)
// widens the supported Node range to >=22.20.0 and keeps .nvmrc/nvm use as
// the recommended developer default:
//   1. a supported Node (>=22.20.0) with .nvmrc/nvm use as the recommended default,
//   2. inherited NODE_TEST_CONTEXT stripped for nested test invocations,
//   3. `memo` absence treated as a recorded skip, never a silent one.
// Producers named by the spec: implementation_runner.cjs (task/test/impl
// prompts) and its siblings score_evaluator.cjs (judge) and
// review_evaluator.cjs (reviewer/fixer), plus orchestrator_protocol.md
// Step 4. Assertions use proximity windows around each anchor token so the
// three clauses must co-locate in one environment block, not merely appear
// as unrelated mentions anywhere in the prompt.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');

const REPO_ROOT = path.join(__dirname, '..');

function windowsAround(text, anchorRe, before = 600, after = 900) {
  const re = new RegExp(anchorRe.source, anchorRe.flags.includes('g') ? anchorRe.flags : `${anchorRe.flags}g`);
  const windows = [];
  let match;
  while ((match = re.exec(text)) !== null) {
    const start = Math.max(0, match.index - before);
    const end = Math.min(text.length, match.index + match[0].length + after);
    windows.push(text.slice(start, end));
    if (match[0].length === 0) re.lastIndex += 1;
  }
  return windows;
}

function assertEnvironmentBlock(prompt, label) {
  assert.equal(typeof prompt, 'string', `${label}: prompt must be a string`);
  assert.ok(prompt.length > 0, `${label}: prompt must not be empty`);

  const nodeWindows = windowsAround(prompt, /\.nvmrc/);
  assert.ok(nodeWindows.length > 0, `${label}: prompt must name .nvmrc pinning`);
  assert.ok(
    nodeWindows.some((w) =>
      /(?:supported\s+Node|Node(?:\.js)?\s*(?:22\.20\+|>=?\s*22\.20(?:\.0)?))/i.test(w)
      && /recommended\s+(?:developer\s+)?default/i.test(w)
      && /(nvm\s+use|NVM_DIR|nvm\.sh)/.test(w)
    ),
    `${label}: environment block must name a supported Node with .nvmrc/nvm (nvm use) as the recommended default`
  );
  assert.ok(
    !nodeWindows.some((w) => /repo-pinned Node 22|Node 22 only/i.test(w)),
    `${label}: environment block must not pin dispatch to Node 22 exclusively`
  );

  const contextWindows = windowsAround(prompt, /NODE_TEST_CONTEXT/);
  assert.ok(contextWindows.length > 0, `${label}: prompt must mention NODE_TEST_CONTEXT`);
  assert.ok(
    contextWindows.some((w) => /nested/i.test(w) && /(unset|strip|delete|remove|clear|clean|not\s+(set|present|inherited))/i.test(w)),
    `${label}: environment block must require stripping inherited NODE_TEST_CONTEXT for nested test invocations`
  );

  const memoWindows = windowsAround(prompt, /\bmemo\b/gi);
  assert.ok(memoWindows.length > 0, `${label}: prompt must mention memo`);
  assert.ok(
    memoWindows.some((w) => /skip/i.test(w)
      && /(record|report|log)/i.test(w)
      && /(absent|absence|missing|unavailable|not\s+(found|on\s+PATH|available|present))/i.test(w)),
    `${label}: environment block must treat memo absence as a recorded skip (exact fallback), never a silent skip`
  );
}

// Neutral assigned-AC text: contains none of the tokens asserted above, so
// matches can only come from the generated environment block.
function renderTaskPrompt(role) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-worker-env-'));
  try {
    const task = {
      id: role === 'test_author' ? 'task-1-test' : 'task-1-impl',
      role,
      title: role === 'test_author' ? 'Author Tests' : 'Implement fixture',
      description: 'Work on the fixture.',
      coveredAcs: ['AC1'],
      dependencies: [],
      targetFiles: role === 'test_author' ? ['tests/fixture.test.cjs'] : ['skills/example/fixture.cjs']
    };
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: tmpDir,
      specSlug: '00122-worker-env-fixture',
      specPath: path.join(tmpDir, '.sdw', 'specs', '00122-worker-env-fixture.md'),
      runId: 'run-worker-env',
      task,
      specAcs: [{ id: 'AC1', text: 'The system shall persist a record.' }]
    });
    return fs.readFileSync(rendered.promptFileAbs, 'utf8');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('AC1: test-author task prompt carries the worker environment block (supported Node, clean NODE_TEST_CONTEXT, recorded memo skip)', () => {
  assertEnvironmentBlock(renderTaskPrompt('test_author'), 'test-author task prompt');
});

test('AC1: implementation task prompt carries the worker environment block (supported Node, clean NODE_TEST_CONTEXT, recorded memo skip)', () => {
  assertEnvironmentBlock(renderTaskPrompt('implementation'), 'implementation task prompt');
});

test('AC1: judge prompt carries the worker environment block (supported Node, clean NODE_TEST_CONTEXT, recorded memo skip)', () => {
  const bundle = scoreEvaluator.buildJudgePrompt({
    slug: 'worker-env-fixture',
    acs: [{ id: 'AC1', text: 'The system shall persist a record.' }],
    diff: { files: [], bytes: 0, truncated: false, text: '' }
  });
  assertEnvironmentBlock(bundle.prompt, 'judge prompt');
});

test('AC1: reviewer prompt carries the worker environment block (supported Node, clean NODE_TEST_CONTEXT, recorded memo skip)', () => {
  const prompt = reviewEvaluator.buildReviewerPrompt({
    slug: 'worker-env-fixture',
    runId: 'run-worker-env',
    diff: { files: [], bytes: 0, text: '' },
    touchedFiles: [],
    acs: [{ id: 'AC1', text: 'The system shall persist a record.' }],
    iteration: 1
  });
  assertEnvironmentBlock(prompt, 'reviewer prompt');
});

test('AC1: fixer prompt carries the worker environment block (supported Node, clean NODE_TEST_CONTEXT, recorded memo skip)', () => {
  const prompt = reviewEvaluator.buildFixerPrompt({
    slug: 'worker-env-fixture',
    runId: 'run-worker-env',
    iteration: 1,
    findings: [{
      id: 'CR-001',
      defectClass: 'fixture-defect',
      severity: 'warning',
      file: 'skills/example/fixture.cjs',
      line: 1,
      evidence: 'fixture evidence'
    }],
    targetFiles: ['skills/example/fixture.cjs']
  });
  assertEnvironmentBlock(prompt, 'fixer prompt');
});

test('AC1: orchestrator protocol Step 4 section states the worker environment contract', () => {
  const protocol = fs.readFileSync(
    path.join(REPO_ROOT, 'skills/sdw-run/references/orchestrator_protocol.md'),
    'utf8'
  );
  const start = protocol.indexOf('## 6. Sequential Subagent Dispatch');
  assert.ok(start !== -1, 'orchestrator_protocol.md must keep the Step 4 dispatch section');
  const end = protocol.indexOf('## 7.', start);
  assert.ok(end !== -1, 'orchestrator_protocol.md must keep the section after Step 4 dispatch');
  const step4 = protocol.slice(start, end);
  assertEnvironmentBlock(step4, 'orchestrator_protocol.md Step 4 section');
});
