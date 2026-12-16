'use strict';

// Spec 00113 (issue 153), AC1-AC5: sdw-batch records a harness digest per
// delegation, detects harness-surface changes between a completed item and
// the next delegation, prints a reload notice, and records `harnessReload`
// on the next manifest item, its delegation handoff, its run state, and its
// Step 2 artifact. The batch and orchestrator protocols must state the
// host reload obligation in host-driven mode. An unchanged harness surface
// emits no notice and no `harnessReload` record field (AC4), and a
// harness-changing fake item followed by normal items fires exactly once
// (AC5).
//
// Red-phase contract for the implementation task: tests assert the public
// behavior only (manifest fields, notice line, delegation seam, sdw-run
// state/artifact, protocol text), never internal helper names.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');

// Deterministic judge stub so the cmdRun case passes Step 5 unattended.
require('./fixtures/judge_env.cjs').installJudgeEnv();

const HARNESS_FILE = 'skills/example/harness.cjs';
const NON_HARNESS_FILE = 'src/feature.txt';

function git(root, args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, `git ${args.join(' ')} failed: ${result.stderr}`);
  return String(result.stdout || '').trim();
}

function writeSpec(root, name, slug) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const file = path.join(specsDir, name);
  fs.writeFileSync(file, `---\nslug: ${slug}\ntitle: "${slug}"\n---\n# ${slug}\n\nFixture specification.\n\n## Implementation Plan\n\n## Acceptance Criteria\n\n- AC1: The system shall exist.\n`, 'utf8');
  return file;
}

function writeState(root, runId, status, extra = {}) {
  const stateDir = path.join(root, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify({
    runId,
    status,
    specSlug: extra.specSlug || 'fixture',
    deliveryCommit: extra.deliveryCommit || null,
    branch: extra.branch || 'develop'
  }, null, 2), 'utf8');
}

function mutateAndCommit(root, relPath, content, message) {
  const abs = path.join(root, relPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  git(root, ['add', '--', relPath]);
  git(root, ['commit', '-q', '-m', message]);
  return git(root, ['rev-parse', 'HEAD']);
}

function commitFiles(root, files, message) {
  for (const [relPath, content] of Object.entries(files)) {
    const abs = path.join(root, relPath);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, 'utf8');
    git(root, ['add', '--', relPath]);
  }
  git(root, ['commit', '-q', '-m', message]);
  return git(root, ['rev-parse', 'HEAD']);
}

// A git workspace whose harness surface (skills/, AGENTS.md) and one
// non-harness file (src/) are committed at HEAD0, with three queued specs.
function setupGitRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-harness-'));
  git(root, ['init', '-q']);
  git(root, ['config', 'user.name', 'SDW Tester']);
  git(root, ['config', 'user.email', 'tester@sdw.org']);
  git(root, ['config', 'commit.gpgsign', 'false']);
  const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
  const beta = writeSpec(root, '00002-beta.md', '00002-beta');
  const gamma = writeSpec(root, '00003-gamma.md', '00003-gamma');
  commitFiles(root, {
    [HARNESS_FILE]: "'use strict';\nmodule.exports = { version: 1 };\n",
    'AGENTS.md': '# Fixture instructions v1\n',
    [NON_HARNESS_FILE]: 'feature v1\n'
  }, 'initial fixture commit');
  const head0 = git(root, ['rev-parse', 'HEAD']);
  return { root, specs: [alpha, beta, gamma], head0 };
}

function captureLogs(fn) {
  const logs = [];
  const original = console.log;
  console.log = (...args) => logs.push(args.join(' '));
  try {
    return { result: fn(), logs };
  } finally {
    console.log = original;
  }
}

function readManifest(root) {
  return queue.loadManifest(queue.loadConfig(root));
}

function harnessNotices(logs) {
  return logs.filter(line => line.includes('Harness changed'));
}

function cleanup(root) {
  fs.rmSync(root, { recursive: true, force: true });
}

test('00113 AC1: a harness digest is recorded in the manifest per delegation and changes with the harness surface', () => {
  const { root, specs } = setupGitRepo();
  try {
    const digestAtDelegation = {};
    const { result } = captureLogs(() => queue.runBatch(specs.slice(0, 2), {
      root,
      noSync: true,
      _invoke: ({ runId, specPath }) => {
        // The digest must already be in the saved manifest when the
        // delegation happens, not only reconstructed after completion.
        const item = readManifest(root).queue[specPath.includes('alpha') ? 0 : 1];
        digestAtDelegation[item.slug] = item.harnessDigest;
        if (specPath.includes('alpha')) {
          commitFiles(root, {
            [HARNESS_FILE]: "'use strict';\nmodule.exports = { version: 2 };\n",
            [NON_HARNESS_FILE]: 'feature v2\n'
          }, 'alpha changes the harness');
        }
        writeState(root, runId, 'completed', { deliveryCommit: `commit-${specPath.includes('alpha') ? 1 : 2}` });
        return 0;
      }
    }));
    assert.equal(result, 0);

    for (const slug of ['00001-alpha', '00002-beta']) {
      assert.equal(typeof digestAtDelegation[slug], 'string', `${slug} records a harness digest at delegation time`);
      assert.match(digestAtDelegation[slug], /^[0-9a-f]{7,64}$/, `${slug} digest is a hex digest`);
    }
    assert.notEqual(
      digestAtDelegation['00002-beta'],
      digestAtDelegation['00001-alpha'],
      'the digest changes after the harness surface changed'
    );

    const manifest = readManifest(root);
    assert.equal(manifest.queue[0].harnessDigest, digestAtDelegation['00001-alpha'], 'the alpha digest persists unchanged after its delegation');
    assert.equal(manifest.queue[1].harnessDigest, digestAtDelegation['00002-beta'], 'the beta digest persists unchanged after its delegation');
  } finally {
    cleanup(root);
  }
});

test('00113 AC2+AC3: a harness change prints the notice and records harnessReload on the next item and its delegation', () => {
  const { root, specs } = setupGitRepo();
  try {
    let headAfterAlpha = null;
    const contexts = [];
    const reloadAtBetaDelegation = [];
    const { result, logs } = captureLogs(() => queue.runBatch(specs.slice(0, 2), {
      root,
      noSync: true,
      _invoke: (context) => {
        contexts.push(context);
        const { runId, specPath } = context;
        if (specPath.includes('alpha')) {
          headAfterAlpha = commitFiles(root, {
            [HARNESS_FILE]: "'use strict';\nmodule.exports = { version: 2 };\n",
            [NON_HARNESS_FILE]: 'feature v2\n'
          }, 'alpha changes the harness');
        } else {
          reloadAtBetaDelegation.push(readManifest(root).queue[1].harnessReload);
        }
        writeState(root, runId, 'completed', { deliveryCommit: 'done' });
        return 0;
      }
    }));
    assert.equal(result, 0);
    assert.ok(headAfterAlpha, 'fake alpha item committed its harness change');

    const expectedRecord = {
      previousSlug: '00001-alpha',
      changedFiles: [HARNESS_FILE],
      atHead: headAfterAlpha
    };

    // Exactly one notice, in the specified format, naming only the changed
    // harness file (the src/ change by the same item is not harness surface).
    assert.deepEqual(harnessNotices(logs), [
      `[sdw-batch] Harness changed by 00001-alpha: reload before next delegation: ${HARNESS_FILE}`
    ]);

    const manifest = readManifest(root);
    assert.deepEqual(manifest.queue[1].harnessReload, expectedRecord, 'harnessReload is recorded on the next manifest item');
    assert.equal(manifest.queue[0].harnessReload, undefined, 'no harnessReload is recorded on the item that changed the harness');
    assert.deepEqual(reloadAtBetaDelegation, [expectedRecord], 'harnessReload is already on the manifest when the next item is delegated');

    // The delegation handoff carries the record into the next run.
    assert.equal(contexts[0].harnessReload, undefined, 'the first delegation carries no harnessReload');
    assert.deepEqual(contexts[1].harnessReload, expectedRecord, 'the next delegation receives harnessReload');
  } finally {
    cleanup(root);
  }
});

test('00113 AC3: the reload record applies only to the immediate next item in a three-item sequence', () => {
  const { root, specs } = setupGitRepo();
  try {
    let headAfterAlpha = null;
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId, specPath }) => {
        if (specPath.includes('alpha')) {
          headAfterAlpha = mutateAndCommit(root, HARNESS_FILE, "'use strict';\nmodule.exports = { version: 2 };\n", 'alpha changes the harness');
        }
        writeState(root, runId, 'completed', { deliveryCommit: 'done' });
        return 0;
      }
    }));
    assert.equal(result, 0);

    assert.deepEqual(harnessNotices(logs), [
      `[sdw-batch] Harness changed by 00001-alpha: reload before next delegation: ${HARNESS_FILE}`
    ], 'exactly one notice is printed for the whole sequence');

    const manifest = readManifest(root);
    assert.deepEqual(manifest.queue[1].harnessReload, {
      previousSlug: '00001-alpha',
      changedFiles: [HARNESS_FILE],
      atHead: headAfterAlpha
    });
    assert.equal(manifest.queue[2].harnessReload, undefined, 'gamma gets no reload record: beta changed no harness file since its delegation');
    assert.equal(typeof manifest.queue[2].harnessDigest, 'string');
    assert.equal(manifest.queue[2].harnessDigest, manifest.queue[1].harnessDigest, 'an unchanged harness surface keeps the same digest');
  } finally {
    cleanup(root);
  }
});

test('00113 AC2+AC3: pause and resume neither duplicate nor rewrite the reload record', () => {
  const { root, specs } = setupGitRepo();
  try {
    let headAfterAlpha = null;
    let betaRunId = null;
    const first = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId, specPath }) => {
        if (specPath.includes('alpha')) {
          headAfterAlpha = mutateAndCommit(root, HARNESS_FILE, "'use strict';\nmodule.exports = { version: 2 };\n", 'alpha changes the harness');
          writeState(root, runId, 'completed', { deliveryCommit: 'alpha-done' });
          return 0;
        }
        betaRunId = runId;
        writeState(root, runId, 'paused');
        return 4;
      }
    }));
    assert.equal(first.result, 4, 'the queue pauses on beta');

    const pausedManifest = readManifest(root);
    const expectedBetaRecord = {
      previousSlug: '00001-alpha',
      changedFiles: [HARNESS_FILE],
      atHead: headAfterAlpha
    };
    assert.deepEqual(pausedManifest.queue[1].harnessReload, expectedBetaRecord, 'the reload record survives the pause in the manifest');
    assert.deepEqual(harnessNotices(first.logs).length, 1);

    // The harness changes again while beta is paused.
    const headDuringPause = mutateAndCommit(root, 'AGENTS.md', '# Fixture instructions v2\n', 'external harness change during pause');

    const resumedContexts = [];
    const second = captureLogs(() => queue.resumeBatch(pausedManifest.batchId, {
      root,
      noSync: true,
      _invoke: (context) => {
        resumedContexts.push(context);
        writeState(root, context.runId, 'completed', { deliveryCommit: 'done' });
        return 0;
      }
    }));
    assert.equal(second.result, 0);

    assert.equal(resumedContexts[0].runId, betaRunId, 'beta resumes its paused run instead of starting a new delegation');
    assert.equal(resumedContexts[0].resume, true);

    const manifest = readManifest(root);
    assert.deepEqual(manifest.queue[1].harnessReload, expectedBetaRecord, 'resuming beta keeps the original reload record verbatim');
    assert.equal(
      harnessNotices([...first.logs, ...second.logs]).filter(line => line.includes('00001-alpha')).length,
      1,
      'the alpha notice fires exactly once across pause and resume'
    );
    // The change made during beta's pause is detected against beta's own
    // delegation (not alpha's) when gamma is delegated.
    assert.deepEqual(manifest.queue[2].harnessReload, {
      previousSlug: '00002-beta',
      changedFiles: ['AGENTS.md'],
      atHead: headDuringPause
    });
    assert.deepEqual(harnessNotices(second.logs), [
      '[sdw-batch] Harness changed by 00002-beta: reload before next delegation: AGENTS.md'
    ]);
  } finally {
    cleanup(root);
  }
});

test('00113 AC2: a failed item does not trigger a harness-change notice for the next item', () => {
  const { root, specs } = setupGitRepo();
  try {
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      continueOnError: true,
      _invoke: ({ runId, specPath }) => {
        if (specPath.includes('alpha')) {
          mutateAndCommit(root, HARNESS_FILE, "'use strict';\nmodule.exports = { version: 2 };\n", 'failed alpha still changed the harness');
          writeState(root, runId, 'failed');
          return 1;
        }
        writeState(root, runId, 'completed', { deliveryCommit: 'done' });
        return 0;
      }
    }));
    assert.equal(result, 1, 'the queue finishes with errors');

    assert.deepEqual(harnessNotices(logs), [], 'detection is gated on a completed item: no notice names the failed alpha');
    const manifest = readManifest(root);
    assert.equal(manifest.queue[0].status, 'failed');
    assert.equal(manifest.queue[1].harnessReload, undefined, 'beta carries no reload record after a failed predecessor');
    assert.equal(manifest.queue[2].harnessReload, undefined, 'gamma carries no reload record either');
    assert.equal(typeof manifest.queue[1].harnessDigest, 'string', 'beta still records its delegation digest as the new baseline');
  } finally {
    cleanup(root);
  }
});

test('00113 AC3: a failure after the reload fired does not erase or re-fire the record', () => {
  const { root, specs } = setupGitRepo();
  try {
    let headAfterAlpha = null;
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      continueOnError: true,
      _invoke: ({ runId, specPath }) => {
        if (specPath.includes('alpha')) {
          headAfterAlpha = mutateAndCommit(root, HARNESS_FILE, "'use strict';\nmodule.exports = { version: 2 };\n", 'alpha changes the harness');
          writeState(root, runId, 'completed', { deliveryCommit: 'alpha-done' });
          return 0;
        }
        if (specPath.includes('beta')) {
          writeState(root, runId, 'failed');
          return 1;
        }
        writeState(root, runId, 'completed', { deliveryCommit: 'gamma-done' });
        return 0;
      }
    }));
    assert.equal(result, 1, 'the queue finishes with errors');

    assert.deepEqual(harnessNotices(logs), [
      `[sdw-batch] Harness changed by 00001-alpha: reload before next delegation: ${HARNESS_FILE}`
    ], 'the notice fires once, at beta delegation, and never again');

    const manifest = readManifest(root);
    assert.deepEqual(manifest.queue[1].harnessReload, {
      previousSlug: '00001-alpha',
      changedFiles: [HARNESS_FILE],
      atHead: headAfterAlpha
    }, 'the failed beta keeps the reload record it was delegated with');
    assert.equal(manifest.queue[2].harnessReload, undefined, 'gamma gets no record: the surface did not change since beta delegation');
    assert.equal(manifest.queue[2].harnessDigest, manifest.queue[1].harnessDigest);
  } finally {
    cleanup(root);
  }
});

test('00113 AC1+AC2: a legacy manifest without harness fields resumes without fabricating a digest or a notice', () => {
  const { root, specs } = setupGitRepo();
  try {
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs: specs.slice(0, 2), options: { batchId: 'batch-legacy' }, config });
    // Predates this feature: no harnessDigest/harnessReload anywhere, alpha
    // already ran to completion, beta is pending.
    manifest.queue[0].status = 'awaiting_implementation';
    manifest.queue[0].runId = 'run-legacy-alpha';
    manifest.status = 'paused';
    manifest.currentIndex = 0;
    queue.saveManifest(config, manifest);
    writeState(root, 'run-legacy-alpha', 'completed', { deliveryCommit: 'legacy-done' });

    const calls = [];
    const { result, logs } = captureLogs(() => queue.resumeBatch('batch-legacy', {
      root,
      noSync: true,
      _invoke: ({ runId, specPath }) => {
        calls.push(specPath);
        writeState(root, runId, 'completed', { deliveryCommit: 'beta-done' });
        return 0;
      }
    }));
    assert.equal(result, 0);
    assert.equal(calls.length, 1, 'only beta is delegated; the completed legacy alpha reconciles');
    assert.ok(calls[0].includes('beta'));

    assert.deepEqual(harnessNotices(logs), [], 'no-baseline legacy records produce no notice');
    const updated = queue.loadManifest(config, 'batch-legacy');
    assert.equal(updated.queue[0].status, 'completed');
    assert.equal(updated.queue[0].deliveryCommit, 'legacy-done');
    assert.equal(updated.queue[0].harnessDigest, undefined, 'the legacy alpha digest is not fabricated after the fact');
    assert.equal(updated.queue[1].harnessReload, undefined, 'beta gets the exact fallback: no reload record without a previous digest');
    assert.equal(typeof updated.queue[1].harnessDigest, 'string', 'beta records its own delegation digest as the baseline');
    assert.match(updated.queue[1].harnessDigest, /^[0-9a-f]{7,64}$/);
  } finally {
    cleanup(root);
  }
});

test('00113 AC1: a non-git workspace records the exact null digest fallback and never notices', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-harness-nogit-'));
  try {
    const specs = [
      writeSpec(root, '00001-alpha.md', '00001-alpha'),
      writeSpec(root, '00002-beta.md', '00002-beta')
    ];
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId }) => {
        writeState(root, runId, 'completed', { deliveryCommit: 'done' });
        return 0;
      }
    }));
    assert.equal(result, 0, 'a non-git workspace still completes the queue');
    assert.deepEqual(harnessNotices(logs), []);

    const manifest = readManifest(root);
    assert.equal(manifest.queue[0].harnessDigest, null, 'exact fallback when no HEAD exists: null, not a fabricated digest');
    assert.equal(manifest.queue[1].harnessDigest, null);
    assert.equal(manifest.queue[1].harnessReload, undefined);
  } finally {
    cleanup(root);
  }
});

test('00113 AC3: sdw-run records harnessReload in run state and renders it in the Step 2 artifact', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-run-harness-'));
  try {
    git(root, ['init', '-q']);
    git(root, ['config', 'user.name', 'SDW Tester']);
    git(root, ['config', 'user.email', 'tester@sdw.org']);
    git(root, ['config', 'commit.gpgsign', 'false']);
    sdwConfig.cmdInit({ root, force: true });
    fs.writeFileSync(path.join(root, '.gitignore'), '.sdw/state/*\n!.sdw/state/.gitkeep\n.sdw/worktrees/\n', 'utf8');
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'test-harness-reload', version: '1.0.0' }, null, 2), 'utf8');

    const slug = '00113-harness-reload-fixture';
    const specsDir = path.join(root, '.sdw', 'specs');
    const specPath = path.join(specsDir, `${slug}.md`);
    fs.writeFileSync(specPath, `---
id: null
slug: ${slug}
title: "Harness Reload Fixture ${slug}"
source: local

status: draft
specDate: 2026-12-13
---

# Harness Reload Fixture ${slug}

Fixture specification for the harness-reload run-state contract.
Affects file: skills/${slug}/scripts/worker.cjs

### Design Intent
Verify that a delegated harnessReload record reaches run state and Step 2.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall persist the harness reload record in run state.
- AC2: The system shall render the harness reload record in the Step 2 artifact.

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
`, 'utf8');

    git(root, ['add', '-A']);
    git(root, ['commit', '-q', '-m', 'initial fixture commit']);

    const harnessReload = {
      previousSlug: '00001-alpha',
      changedFiles: [HARNESS_FILE],
      atHead: '0123456789abcdef0123456789abcdef01234567'
    };
    const runId = `run-harness-reload-${Date.now()}`;
    const res = sdwRun.cmdRun({
      specPath,
      root,
      runId,
      skipSecurity: true,
      skipReview: true,
      unattended: true,
      harnessReload,
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: 'node -e "const fs = require(\'fs\'); const acs = process.env.SDW_AC_IDS ? process.env.SDW_AC_IDS.split(\',\').filter(Boolean) : [\'AC1\', \'AC2\']; fs.writeFileSync(\'artifact-task.txt\', \'done\'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({ taskId: process.env.SDW_TASK_ID, acIds: acs.length > 0 ? acs : [\'AC1\'], filesChanged: [\'artifact-task.txt\'], summary: \'done\' }));"'
      }
    });
    assert.equal(res, 0);

    const state = stateManager.loadRunState(root, runId);
    assert.deepEqual(state.harnessReload, harnessReload, 'run state carries the harnessReload record verbatim');

    const step2Abs = path.join(root, state.steps[2].artifact);
    assert.ok(fs.existsSync(step2Abs), 'the Step 2 artifact exists');
    const step2 = fs.readFileSync(step2Abs, 'utf8');
    assert.ok(step2.includes('00001-alpha'), 'the Step 2 artifact names the previous slug');
    assert.ok(step2.includes(HARNESS_FILE), 'the Step 2 artifact lists the changed harness file');
    assert.ok(step2.includes(harnessReload.atHead), 'the Step 2 artifact records the head the reload applies at');
  } finally {
    cleanup(root);
  }
});

test('00113 AC3: both protocols state the host reload obligation in host-driven mode', () => {
  const protocols = [
    path.join(__dirname, '..', 'skills', 'sdw-batch', 'references', 'batch_protocol.md'),
    path.join(__dirname, '..', 'skills', 'sdw-run', 'references', 'orchestrator_protocol.md')
  ];
  for (const file of protocols) {
    const content = fs.readFileSync(file, 'utf8');
    const obligationLines = content.split('\n').filter(line => line.includes('harnessReload'));
    assert.ok(obligationLines.length > 0, `${path.basename(file)} mentions harnessReload`);
    assert.ok(
      obligationLines.some(line => line.includes('host-driven') && /re-read|reload/i.test(line)),
      `${path.basename(file)} states that in host-driven mode the host must re-read/reload before the next delegation`
    );
  }
});

test('00113 AC4: an unchanged harness surface across three items emits no notice and no harnessReload record', () => {
  const { root, specs } = setupGitRepo();
  try {
    const contexts = [];
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: (context) => {
        contexts.push(context);
        writeState(root, context.runId, 'completed', { deliveryCommit: 'done' });
        return 0;
      }
    }));
    assert.equal(result, 0);

    // Exact silence: no harness-change notice anywhere in the whole run,
    // across every delegation boundary in the three-item sequence.
    assert.deepEqual(harnessNotices(logs), []);
    assert.deepEqual(logs.filter(line => line.includes('reload before next delegation')), []);
    assert.deepEqual(contexts.map(context => context.harnessReload), [undefined, undefined, undefined]);

    const manifest = readManifest(root);
    assert.equal(manifest.queue.length, 3);
    for (const item of manifest.queue) {
      assert.equal(item.harnessReload, undefined, `${item.slug} carries the exact fallback: no harnessReload field`);
      assert.equal(
        Object.prototype.hasOwnProperty.call(item, 'harnessReload'),
        false,
        `${item.slug} has no harnessReload property at all when the surface is unchanged`
      );
      assert.equal(typeof item.harnessDigest, 'string', `${item.slug} still records its delegation digest`);
    }
    assert.equal(manifest.queue[1].harnessDigest, manifest.queue[0].harnessDigest, 'beta reuses the unchanged digest');
    assert.equal(manifest.queue[2].harnessDigest, manifest.queue[0].harnessDigest, 'gamma reuses the unchanged digest');
  } finally {
    cleanup(root);
  }
});

test('00113 AC4: a non-harness-only change between items still emits no notice and no harnessReload record', () => {
  const { root, specs, head0 } = setupGitRepo();
  try {
    const contexts = [];
    let headAfterAlpha = null;
    const { result, logs } = captureLogs(() => queue.runBatch(specs.slice(0, 2), {
      root,
      noSync: true,
      _invoke: (context) => {
        contexts.push(context);
        if (context.specPath.includes('alpha')) {
          headAfterAlpha = mutateAndCommit(root, NON_HARNESS_FILE, 'feature v2\n', 'alpha changes only non-harness surface');
        }
        writeState(root, context.runId, 'completed', { deliveryCommit: 'done' });
        return 0;
      }
    }));
    assert.equal(result, 0);
    assert.notEqual(headAfterAlpha, head0, 'premise: HEAD moved between alpha delegation and beta delegation');

    assert.deepEqual(harnessNotices(logs), [], 'a HEAD move outside the harness surface is silent');
    assert.deepEqual(contexts.map(context => context.harnessReload), [undefined, undefined]);

    const manifest = readManifest(root);
    assert.equal(manifest.queue[1].harnessReload, undefined, 'beta carries the exact fallback: no harnessReload field');
    assert.equal(Object.prototype.hasOwnProperty.call(manifest.queue[1], 'harnessReload'), false);
    assert.equal(
      manifest.queue[1].harnessDigest,
      manifest.queue[0].harnessDigest,
      'the harness digest is unchanged by a non-harness-only commit'
    );
  } finally {
    cleanup(root);
  }
});

test('00113 AC5: a harness-changing fake item followed by normal items fires the notice/record exactly once, then stays silent', () => {
  const { root, specs } = setupGitRepo();
  try {
    const contexts = [];
    let headAfterAlpha = null;
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: (context) => {
        contexts.push(context);
        if (context.specPath.includes('alpha')) {
          headAfterAlpha = commitFiles(root, {
            [HARNESS_FILE]: "'use strict';\nmodule.exports = { version: 2 };\n",
            [NON_HARNESS_FILE]: 'feature v2\n'
          }, 'alpha changes the harness');
        }
        writeState(root, context.runId, 'completed', { deliveryCommit: 'done' });
        return 0;
      }
    }));
    assert.equal(result, 0);

    const expectedRecord = {
      previousSlug: '00001-alpha',
      changedFiles: [HARNESS_FILE],
      atHead: headAfterAlpha
    };
    assert.deepEqual(harnessNotices(logs), [
      `[sdw-batch] Harness changed by 00001-alpha: reload before next delegation: ${HARNESS_FILE}`
    ], 'exactly one notice for the crossing, naming only the changed harness file');

    assert.equal(contexts[0].harnessReload, undefined, 'the harness-changing item itself carries no record');
    assert.deepEqual(contexts[1].harnessReload, expectedRecord, 'the normal item after it receives the record');
    assert.equal(contexts[2].harnessReload, undefined, 'the following normal item carries no record');

    const manifest = readManifest(root);
    assert.equal(manifest.queue[0].harnessReload, undefined);
    assert.equal(Object.prototype.hasOwnProperty.call(manifest.queue[0], 'harnessReload'), false);
    assert.deepEqual(manifest.queue[1].harnessReload, expectedRecord, 'the record lands on the immediate next item');
    assert.equal(manifest.queue[2].harnessReload, undefined, 'gamma carries the exact fallback: no harnessReload field');
    assert.equal(Object.prototype.hasOwnProperty.call(manifest.queue[2], 'harnessReload'), false);
    assert.notEqual(manifest.queue[1].harnessDigest, manifest.queue[0].harnessDigest, 'the digest moved with the harness change');
    assert.equal(manifest.queue[2].harnessDigest, manifest.queue[1].harnessDigest, 'the digest is stable again after the crossing');
  } finally {
    cleanup(root);
  }
});
