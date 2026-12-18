'use strict';

// Spec 00142 AC14-AC17: sdw-batch turboBatch auto/on/off selection, the batch
// --turbo override, manifest snapshotting, and invalid-value rejection.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');

function writeGitRepoSpec(root, acCount) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(path.join(root, 'src'), { recursive: true });
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(root, 'src', 'app.cjs'), '// baseline\n');
  const acs = Array.from({ length: acCount }, (_, i) => `- AC${i + 1}: The system shall handle case ${i + 1} in \`src/app.cjs\`.`);
  const spec = path.join(specsDir, '00001-snapshot.md');
  fs.writeFileSync(spec, `---\nslug: 00001-snapshot\n---\n# 00001-snapshot\n\nExercises snapshot guardrail enforcement.\n\n## Implementation Plan\n\n## Acceptance Criteria\n\n${acs.join('\n')}\n\n## Definition of Ready (DoR)\n\n| Readiness Item | Requirement | Verification Method |\n|----------------|-------------|---------------------|\n| Specification schema | YAML frontmatter and EARS acceptance criteria present | Run validate_spec.cjs in authoring mode |\n`, 'utf8');
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  execSync('git add .sdw src', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
  return spec;
}

function writeSpec(root, name, slug, acCount, extraText = '') {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const acs = Array.from({ length: acCount }, (_, i) => `- AC${i + 1}: The system shall handle case ${i + 1}.`);
  const file = path.join(specsDir, name);
  fs.writeFileSync(file, `---\nslug: ${slug}\n---\n# ${slug}\n\nFixture specification for ${slug}.\n\n## Implementation Plan\n\n## Acceptance Criteria\n\n${acs.join('\n')}\n\n${extraText}\n`, 'utf8');
  return file;
}

function writeConfig(root, config) {
  const dir = path.join(root, '.sdw');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');
}

function writeRunnerState(root, runId, extra = {}) {
  const stateDir = path.join(root, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify({
    runId,
    status: 'completed',
    specSlug: 'fixture',
    deliveryCommit: 'abc123',
    branch: 'develop',
    ...extra
  }, null, 2), 'utf8');
}

function setupRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-turbo-'));
}

// 00171: the durable surfaces (manifest policy and per-item modeDecision) carry
// the resolved limits. Accept either the shared-resolver field names or the
// config key names so the storage shape stays an implementation choice; the
// exact resolved values are asserted by every caller.
function recordedLimitsOf(record) {
  const source = record || {};
  return {
    acLimit: source.acLimit !== undefined ? source.acLimit : source.turboGuardrailMaxAcs,
    targetFileLimit: source.targetFileLimit !== undefined ? source.targetFileLimit : source.turboGuardrailMaxTargetFiles
  };
}

function stripPolicyLimits(manifest) {
  for (const key of ['acLimit', 'targetFileLimit', 'turboGuardrailMaxAcs', 'turboGuardrailMaxTargetFiles']) {
    delete manifest.policy[key];
  }
  return manifest;
}

test('AC14-AC17: resolveBatchTurboDecision applies CLI over snapshot over absent default with spec-text counts', () => {
  const root = setupRoot();
  try {
    fs.writeFileSync(path.join(root, 'target-a.cjs'), '// a\n');
    fs.writeFileSync(path.join(root, 'target-b.md'), '# b\n');
    // 00176 AC4: targets must be declared, so the fixture names them as Exact
    // files rather than in a free-text `Targets:` line. The count and mode
    // assertions below stay unchanged.
    const small = writeSpec(root, '00001-small.md', '00001-small', 3, 'Exact files and symbols: `target-a.cjs`, `target-b.md`.');
    const big = writeSpec(root, '00002-big.md', '00002-big', 16);
    const config = { root };

    const decide = (policy, spec) => queue.resolveBatchTurboDecision({
      config,
      manifest: { policy },
      item: { spec: path.relative(root, spec) }
    });

    assert.equal(queue.countSpecAcceptanceCriteria(fs.readFileSync(small, 'utf8')), 3);
    assert.equal(queue.countNamedExistingTargetFiles(fs.readFileSync(small, 'utf8'), root), 2);

    const autoSmall = decide({ turboBatch: 'auto', turboBatchPresent: true }, small);
    assert.deepEqual(
      { mode: autoSmall.mode, basis: autoSmall.basis, forced: autoSmall.forced, acCount: autoSmall.acCount },
      { mode: 'turbo', basis: 'config-auto', forced: false, acCount: 3 }
    );
    const autoBig = decide({ turboBatch: 'auto', turboBatchPresent: true }, big);
    assert.equal(autoBig.mode, 'full');
    assert.equal(autoBig.basis, 'config-auto');
    assert.equal(autoBig.acCount, 16);

    const onBig = decide({ turboBatch: 'on', turboBatchPresent: true }, big);
    assert.equal(onBig.mode, 'turbo');
    assert.equal(onBig.basis, 'config-on');
    assert.equal(onBig.forced, true);

    const cliWins = decide({ turboBatch: 'off', turboBatchPresent: true, turboCli: true }, big);
    assert.equal(cliWins.mode, 'turbo');
    assert.equal(cliWins.basis, 'cli-forced');

    const off = decide({ turboBatch: 'off', turboBatchPresent: true }, small);
    assert.equal(off.mode, 'full');
    assert.equal(off.basis, 'config-off');

    const absent = decide({}, small);
    assert.equal(absent.mode, 'full');
    assert.equal(absent.basis, 'config-absent');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC14/AC17: runBatch with turboBatch auto delegates small items turbo and large items full, recording modeDecision', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto' });
    const small = writeSpec(root, '00001-small.md', '00001-small', 2);
    const big = writeSpec(root, '00002-big.md', '00002-big', 16);
    const calls = [];
    const code = queue.runBatch([small, big], {
      root,
      noSync: true,
      _invoke: ({ runId, turboDecision }) => {
        calls.push({ runId, decision: turboDecision });
        writeRunnerState(root, runId);
        return 0;
      }
    });
    assert.equal(code, 0);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].decision.mode, 'turbo');
    assert.equal(calls[0].decision.basis, 'config-auto');
    assert.equal(calls[1].decision.mode, 'full');
    assert.equal(calls[1].decision.basis, 'config-auto');

    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.policy.turboBatch, 'auto', 'config snapshotted into the manifest');
    assert.equal(manifest.queue[0].modeDecision.mode, 'turbo');
    assert.equal(manifest.queue[1].modeDecision.mode, 'full');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC15/AC16: batch --turbo overrides an off config and forces every item', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'off' });
    const big = writeSpec(root, '00002-big.md', '00002-big', 20);
    const calls = [];
    const code = queue.runBatch([big], {
      root,
      noSync: true,
      turbo: true,
      _invoke: ({ runId, turboDecision }) => {
        calls.push(turboDecision);
        writeRunnerState(root, runId);
        return 0;
      }
    });
    assert.equal(code, 0);
    assert.equal(calls[0].mode, 'turbo');
    assert.equal(calls[0].basis, 'cli-forced');
    assert.equal(calls[0].forced, true);
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.policy.turboCli, true);
    assert.equal(manifest.policy.turboBatch, 'off', 'snapshot keeps the configured value alongside the CLI override');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC14: an auto item whose run records a Step 3 fallback finalizes modeDecision to auto-fallback', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto' });
    const small = writeSpec(root, '00001-small.md', '00001-small', 2);
    const code = queue.runBatch([small], {
      root,
      noSync: true,
      _invoke: ({ runId, turboDecision }) => {
        assert.equal(turboDecision.mode, 'turbo');
        writeRunnerState(root, runId, {
          mode: 'full',
          turboFallback: { acCount: 2, targetFileCount: 9, basis: 'auto-fallback' }
        });
        return 0;
      }
    });
    assert.equal(code, 0);
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.queue[0].modeDecision.mode, 'full');
    assert.equal(manifest.queue[0].modeDecision.basis, 'auto-fallback');
    assert.equal(manifest.queue[0].modeDecision.targetFileCount, 9);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC16/AC17: resume uses the creation snapshot, ignoring mid-batch config edits', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'off' });
    const first = writeSpec(root, '00001-first.md', '00001-first', 2);
    const second = writeSpec(root, '00002-second.md', '00002-second', 2);
    let delegated = 0;
    const firstRun = queue.runBatch([first, second], {
      root,
      noSync: true,
      _invoke: ({ runId }) => {
        delegated += 1;
        writeRunnerState(root, runId, { status: 'paused' });
        return 4;
      }
    });
    assert.equal(firstRun, 4, 'queue pauses on the dispatched item');

    writeConfig(root, { turboBatch: 'on' });
    const decisions = [];
    const resumed = queue.resumeBatch(null, {
      root,
      noSync: true,
      _invoke: ({ runId, turboDecision }) => {
        decisions.push(turboDecision);
        writeRunnerState(root, runId);
        return 0;
      }
    });
    assert.equal(resumed, 0);
    assert.ok(decisions.length >= 1, 'pending item delegated after resume');
    for (const decision of decisions) {
      assert.equal(decision.basis, 'config-off', 'snapshot decision survives the mid-batch config edit');
      assert.equal(decision.mode, 'full');
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('invalid turboBatch value fails batch start naming the key and allowed values', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'turbo' });
    const spec = writeSpec(root, '00001-small.md', '00001-small', 2);
    let invoked = false;
    assert.throws(
      () => queue.runBatch([spec], {
        root,
        noSync: true,
        _invoke: () => { invoked = true; return 0; }
      }),
      /invalid turboBatch "turbo".*auto, on, off/
    );
    assert.equal(invoked, false, 'nothing delegated on invalid config');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00170-turbo-guardrail-resolution-split-00159-a (AC1-AC4). TDD-red: the batch
// config reader still uses the hardcoded 15/6 constants and never validates the
// new keys, so the configured-limit and invalid-limit cases below fail today.
// ---------------------------------------------------------------------------

test('00170 AC1: absent guardrail keys keep the 15/6 auto boundary', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto' });
    const atLimit = writeSpec(root, '00001-at-limit.md', '00001-at-limit', 15);
    const pastLimit = writeSpec(root, '00002-past-limit.md', '00002-past-limit', 16);
    const decide = (spec) => queue.resolveBatchTurboDecision({
      config: queue.loadConfig(root),
      manifest: { policy: { turboBatch: 'auto', turboBatchPresent: true } },
      item: { spec: path.relative(root, spec) }
    });
    assert.equal(decide(atLimit).mode, 'turbo', '15 ACs still fit the absent-key default');
    assert.equal(decide(pastLimit).mode, 'full', '16 ACs still exceed the absent-key default');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00170 AC2: configured guardrail limits drive batch auto selection (16 ACs turbo, 21 ACs full)', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const within = writeSpec(root, '00001-within.md', '00001-within', 16);
    const beyond = writeSpec(root, '00002-beyond.md', '00002-beyond', 21);
    const calls = [];
    const code = queue.runBatch([within, beyond], {
      root,
      noSync: true,
      _invoke: ({ runId, turboDecision }) => {
        calls.push(turboDecision);
        writeRunnerState(root, runId);
        return 0;
      }
    });
    assert.equal(code, 0);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].mode, 'turbo', '16 ACs fit the configured 20 AC limit');
    assert.equal(calls[0].basis, 'config-auto');
    assert.equal(calls[1].mode, 'full', '21 ACs exceed the configured 20 AC limit');
    assert.equal(calls[1].basis, 'config-auto');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00170 AC3: forced batch paths bypass the configured guardrail and stay forced', () => {
  for (const scenario of [
    { name: 'turboBatch on', config: { turboBatch: 'on', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 }, cli: false, basis: 'config-on' },
    { name: 'batch --turbo', config: { turboBatch: 'off', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 }, cli: true, basis: 'cli-forced' }
  ]) {
    const root = setupRoot();
    try {
      writeConfig(root, scenario.config);
      const big = writeSpec(root, '00001-big.md', '00001-big', 21);
      const calls = [];
      const code = queue.runBatch([big], {
        root,
        noSync: true,
        turbo: scenario.cli,
        _invoke: ({ runId, turboDecision }) => {
          calls.push(turboDecision);
          writeRunnerState(root, runId);
          return 0;
        }
      });
      assert.equal(code, 0, `${scenario.name} still delegates`);
      assert.equal(calls[0].mode, 'turbo', `${scenario.name} bypasses the configured guardrail`);
      assert.equal(calls[0].basis, scenario.basis);
      assert.equal(calls[0].forced, true);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

test('CR-002: batch loadConfig exposes canonical flat limits only, not a nested turboGuardrailLimits alias', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const config = queue.loadConfig(root);
    assert.equal(config.turboGuardrailMaxAcs, 20);
    assert.equal(config.turboGuardrailMaxTargetFiles, 4);
    assert.equal(
      Object.prototype.hasOwnProperty.call(config, 'turboGuardrailLimits'),
      false,
      'loadConfig does not re-export a nested resolved-limits alias'
    );
    writeConfig(root, { turboBatch: 'auto', turboGuardrailLimits: { acLimit: 1, targetFileLimit: 1 } });
    const nestedOnly = queue.loadConfig(root);
    assert.equal(nestedOnly.turboGuardrailMaxAcs, 15, 'nested alias is ignored; default 15 applies');
    assert.equal(nestedOnly.turboGuardrailMaxTargetFiles, 6, 'nested alias is ignored; default 6 applies');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00170 AC4: an invalid guardrail limit fails batch start naming the key and delegates nothing', () => {
  const cases = [
    ['turboGuardrailMaxAcs', -1],
    ['turboGuardrailMaxAcs', 1.5],
    ['turboGuardrailMaxAcs', '15'],
    ['turboGuardrailMaxTargetFiles', -1],
    ['turboGuardrailMaxTargetFiles', 1.5],
    ['turboGuardrailMaxTargetFiles', '15']
  ];
  for (const [key, value] of cases) {
    const root = setupRoot();
    try {
      writeConfig(root, { turboBatch: 'auto', [key]: value });
      const spec = writeSpec(root, '00001-small.md', '00001-small', 2);
      let delegated = false;
      assert.throws(
        () => queue.runBatch([spec], {
          root,
          noSync: true,
          _invoke: () => { delegated = true; return 0; }
        }),
        new RegExp(key),
        `batch start rejects ${key}=${JSON.stringify(value)} naming the key`
      );
      assert.equal(delegated, false, 'nothing is delegated on invalid config');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

test('00170 AC4 negative: an invalid limit plus batch --turbo still fails closed naming the key', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxTargetFiles: -1 });
    const spec = writeSpec(root, '00001-small.md', '00001-small', 2);
    let delegated = false;
    assert.throws(
      () => queue.runBatch([spec], {
        root,
        noSync: true,
        turbo: true,
        _invoke: () => { delegated = true; return 0; }
      }),
      /turboGuardrailMaxTargetFiles/,
      'the forced switch does not bypass config validation'
    );
    assert.equal(delegated, false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00170 zero limit: 0 AC limit excludes positive-AC items from batch auto turbo and falls back to full', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 0, turboGuardrailMaxTargetFiles: 6 });
    const spec = writeSpec(root, '00001-one-ac.md', '00001-one-ac', 1);
    const calls = [];
    const code = queue.runBatch([spec], {
      root,
      noSync: true,
      _invoke: ({ runId, turboDecision }) => {
        calls.push(turboDecision);
        writeRunnerState(root, runId);
        return 0;
      }
    });
    assert.equal(code, 0);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].mode, 'full', 'a 1-AC item cannot fit a 0 AC auto limit');
    assert.equal(calls[0].basis, 'config-auto');
    assert.equal(calls[0].acCount, 1);
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.queue[0].modeDecision.mode, 'full');
    assert.equal(manifest.queue[0].modeDecision.basis, 'config-auto');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00171-turbo-guardrail-snapshot-docs-split-00159-b (AC1-AC2). TDD-red: the
// manifest policy and modeDecision do not yet carry the resolved limits, and
// resolveBatchTurboDecision still reads live config instead of the snapshot.
// ---------------------------------------------------------------------------

test('00171 AC1: the manifest policy snapshots the resolved guardrail limits at creation', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const spec = writeSpec(root, '00001-spec.md', '00001-spec', 2);
    const code = queue.runBatch([spec], {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeRunnerState(root, runId); return 0; }
    });
    assert.equal(code, 0);
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.deepEqual(
      recordedLimitsOf(manifest.policy),
      { acLimit: 20, targetFileLimit: 4 },
      'creation snapshots the configured limits, not the absent-key defaults'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 AC2: each item modeDecision carries the applied limits before delegation', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const small = writeSpec(root, '00001-small.md', '00001-small', 2);
    const medium = writeSpec(root, '00002-medium.md', '00002-medium', 16);
    const decisions = [];
    const code = queue.runBatch([small, medium], {
      root,
      noSync: true,
      _invoke: ({ runId, turboDecision }) => {
        decisions.push(turboDecision);
        writeRunnerState(root, runId);
        return 0;
      }
    });
    assert.equal(code, 0);
    assert.equal(decisions.length, 2);
    for (const decision of decisions) {
      assert.deepEqual(
        recordedLimitsOf(decision),
        { acLimit: 20, targetFileLimit: 4 },
        'the decision handed to sdw-run records the applied limits'
      );
    }
    const manifest = queue.loadManifest(queue.loadConfig(root));
    for (const item of manifest.queue) {
      assert.deepEqual(
        recordedLimitsOf(item.modeDecision),
        { acLimit: 20, targetFileLimit: 4 },
        'the persisted modeDecision records the applied limits'
      );
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 AC1: a mid-batch config edit leaves later items on the 20/4 snapshot', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const first = writeSpec(root, '00001-first.md', '00001-first', 2);
    const second = writeSpec(root, '00002-second.md', '00002-second', 16);
    const firstRun = queue.runBatch([first, second], {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeRunnerState(root, runId, { status: 'paused' }); return 4; }
    });
    assert.equal(firstRun, 4, 'first item pauses the queue');

    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 5, turboGuardrailMaxTargetFiles: 1 });
    const decisions = [];
    const resumed = queue.resumeBatch(null, {
      root,
      noSync: true,
      _invoke: ({ runId, turboDecision }) => {
        decisions.push(turboDecision);
        writeRunnerState(root, runId);
        return 0;
      }
    });
    assert.equal(resumed, 0);
    const sixteenAcs = decisions.find(decision => decision.acCount === 16);
    assert.ok(sixteenAcs, 'the 16-AC item was delegated after resume');
    assert.equal(
      sixteenAcs.mode,
      'turbo',
      '16 ACs still fit the snapshotted 20; the edited 5 must not apply mid-batch'
    );
    assert.deepEqual(
      recordedLimitsOf(sixteenAcs),
      { acLimit: 20, targetFileLimit: 4 },
      'the resumed item records the snapshot, not the edited config'
    );
    for (const decision of decisions) {
      assert.deepEqual(recordedLimitsOf(decision), { acLimit: 20, targetFileLimit: 4 });
    }
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.deepEqual(
      recordedLimitsOf(manifest.policy),
      { acLimit: 20, targetFileLimit: 4 },
      'the snapshot itself is unchanged by the mid-batch edit'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 AC1/AC4: a legacy manifest without limit fields resumes on exactly 15/6 despite an edited config', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto' });
    const first = writeSpec(root, '00001-first.md', '00001-first', 2);
    const fitsDefault = writeSpec(root, '00002-fits.md', '00002-fits', 10);
    const exceedsDefault = writeSpec(root, '00003-exceeds.md', '00003-exceeds', 16);
    const created = queue.runBatch([first, fitsDefault, exceedsDefault], {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeRunnerState(root, runId, { status: 'paused' }); return 4; }
    });
    assert.equal(created, 4);

    const config = queue.loadConfig(root);
    const manifest = queue.loadManifest(config);
    const legacy = stripPolicyLimits(manifest);
    fs.writeFileSync(queue.manifestFilePath(config, legacy.batchId), JSON.stringify(legacy, null, 2) + '\n', 'utf8');

    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 5, turboGuardrailMaxTargetFiles: 1 });
    const decisions = [];
    const resumed = queue.resumeBatch(null, {
      root,
      noSync: true,
      _invoke: ({ runId, turboDecision }) => {
        decisions.push(turboDecision);
        writeRunnerState(root, runId);
        return 0;
      }
    });
    assert.equal(resumed, 0);

    const fits = decisions.find(decision => decision.acCount === 10);
    const exceeds = decisions.find(decision => decision.acCount === 16);
    assert.ok(fits && exceeds, 'both remaining legacy items were delegated');
    assert.equal(fits.mode, 'turbo', '10 ACs fit the exact 15/6 legacy fallback, not the edited 5/1');
    assert.deepEqual(
      recordedLimitsOf(fits),
      { acLimit: 15, targetFileLimit: 6 },
      'legacy fallback pins the exact default limits'
    );
    assert.equal(exceeds.mode, 'full', '16 ACs exceed the exact 15 AC legacy fallback');
    assert.deepEqual(recordedLimitsOf(exceeds), { acLimit: 15, targetFileLimit: 6 });
    for (const decision of decisions) {
      assert.deepEqual(recordedLimitsOf(decision), { acLimit: 15, targetFileLimit: 6 });
    }
    const after = queue.loadManifest(queue.loadConfig(root));
    assert.equal(
      ['acLimit', 'targetFileLimit', 'turboGuardrailMaxAcs', 'turboGuardrailMaxTargetFiles']
        .some(key => Object.prototype.hasOwnProperty.call(after.policy, key)),
      false,
      'the legacy manifest policy is never rewritten with limit fields'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 AC2: auto-fallback finalization retains the applied limits beside post-run counts', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const small = writeSpec(root, '00001-small.md', '00001-small', 2);
    const code = queue.runBatch([small], {
      root,
      noSync: true,
      _invoke: ({ runId }) => {
        writeRunnerState(root, runId, {
          mode: 'full',
          turboFallback: { acCount: 2, targetFileCount: 9, basis: 'auto-fallback', acLimit: 20, targetFileLimit: 4 },
          steps: { 3: { output: { acCount: 2, targetFileCount: 9, acLimit: 20, targetFileLimit: 4 } } }
        });
        return 0;
      }
    });
    assert.equal(code, 0);
    const decision = queue.loadManifest(queue.loadConfig(root)).queue[0].modeDecision;
    assert.equal(decision.mode, 'full');
    assert.equal(decision.basis, 'auto-fallback');
    assert.equal(decision.targetFileCount, 9, 'post-run counts still update the finalized decision');
    assert.deepEqual(
      recordedLimitsOf(decision),
      { acLimit: 20, targetFileLimit: 4 },
      'finalization keeps the applied limits from the creation snapshot'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 AC1/AC2 sequence: repeated failing attempts keep the snapshot and recorded limits, then succeed', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const spec = writeSpec(root, '00001-spec.md', '00001-spec', 10);
    const first = queue.runBatch([spec], {
      root,
      noSync: true,
      _invoke: () => { throw new Error('attempt-one-failed'); }
    });
    assert.equal(first, 1);
    let item = queue.loadManifest(queue.loadConfig(root)).queue[0];
    assert.equal(item.error, 'attempt-one-failed', 'first distinct error is recorded');
    assert.deepEqual(recordedLimitsOf(item.modeDecision), { acLimit: 20, targetFileLimit: 4 });

    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 5, turboGuardrailMaxTargetFiles: 1 });
    const second = queue.resumeBatch(null, {
      root,
      noSync: true,
      _invoke: () => { throw new Error('attempt-two-failed'); }
    });
    assert.equal(second, 1);
    item = queue.loadManifest(queue.loadConfig(root)).queue[0];
    assert.equal(item.error, 'attempt-two-failed', 'a different error replaces the first on a new attempt');
    assert.deepEqual(recordedLimitsOf(item.modeDecision), { acLimit: 20, targetFileLimit: 4 });

    const decisions = [];
    const third = queue.resumeBatch(null, {
      root,
      noSync: true,
      _invoke: ({ runId, turboDecision }) => {
        decisions.push(turboDecision);
        writeRunnerState(root, runId);
        return 0;
      }
    });
    assert.equal(third, 0, 'a later successful attempt completes the queue');
    assert.equal(decisions.length, 1);
    assert.equal(decisions[0].mode, 'turbo', '10 ACs still fit 20 after two failures and a config edit');
    assert.deepEqual(recordedLimitsOf(decisions[0]), { acLimit: 20, targetFileLimit: 4 });
    item = queue.loadManifest(queue.loadConfig(root)).queue[0];
    assert.equal(item.status, 'completed');
    assert.deepEqual(recordedLimitsOf(item.modeDecision), { acLimit: 20, targetFileLimit: 4 });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 AC1/AC4: dry-run projects configured limits without writing a manifest (read-only input)', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const spec = writeSpec(root, '00001-spec.md', '00001-spec', 16);
    const logs = [];
    const orig = console.log;
    console.log = (...args) => logs.push(args.join(' '));
    let code;
    try {
      code = queue.runBatch([spec], { root, noSync: true, dryRun: true });
    } finally {
      console.log = orig;
    }
    assert.equal(code, 0);
    assert.match(logs.join('\n'), /turbo \(config-auto, ACs 16/, '16 ACs fit the configured 20 in the dry-run projection');
    const stateDir = path.join(root, '.sdw', 'state');
    const manifests = fs.existsSync(stateDir)
      ? fs.readdirSync(stateDir).filter(name => name.startsWith('batch-') && name.endsWith('.json'))
      : [];
    assert.deepEqual(manifests, [], 'the dry-run policy is a projection only and writes no manifest');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 CR-001 end-to-end: an edited config mid-batch cannot break the delegated Step 3 verdict against the snapshot', () => {
  const root = setupRoot();
  try {
    const spec = writeGitRepoSpec(root, 16);
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const configBefore = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs: [spec], options: { noSync: true }, config: configBefore });

    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 5, turboGuardrailMaxTargetFiles: 1 });
    const configAfter = queue.loadConfig(root);
    const code = queue.executeQueue(manifest, configAfter, { root, noSync: true });
    assert.equal(code, 4, 'the delegated auto item passes Step 3 on the 20/4 snapshot and pauses at dispatch');

    const item = queue.loadManifest(queue.loadConfig(root)).queue[0];
    assert.equal(item.modeDecision.mode, 'turbo');
    assert.deepEqual(recordedLimitsOf(item.modeDecision), { acLimit: 20, targetFileLimit: 4 });
    const state = stateManager.loadRunState(root, item.runId);
    assert.equal(state.mode, 'turbo');
    assert.equal(state.steps[3].status, 'skipped');
    assert.equal(state.steps[3].output.guardrail, 'pass');
    assert.equal(state.steps[3].output.acCount, 16);
    assert.equal(state.steps[3].output.acLimit, 20, 'the delegated run enforced the snapshot AC limit, not the live 5');
    assert.equal(state.steps[3].output.targetFileLimit, 4, 'the delegated run enforced the snapshot target-file limit, not the live 1');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 CR-001 end-to-end: a legacy manifest without limit fields delegates the 15/6 defaults, not live edits', () => {
  const root = setupRoot();
  try {
    const spec = writeGitRepoSpec(root, 10);
    writeConfig(root, { turboBatch: 'auto' });
    const configBefore = queue.loadConfig(root);
    const created = queue.createManifest({ specs: [spec], options: { noSync: true }, config: configBefore });
    const legacy = stripPolicyLimits(created);
    queue.saveManifest(configBefore, legacy);

    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 5, turboGuardrailMaxTargetFiles: 1 });
    const configAfter = queue.loadConfig(root);
    const code = queue.executeQueue(legacy, configAfter, { root, noSync: true });
    assert.equal(code, 4, 'the 10-AC legacy item passes Step 3 on the 15/6 defaults and pauses at dispatch');

    const item = queue.loadManifest(queue.loadConfig(root)).queue[0];
    assert.equal(item.modeDecision.mode, 'turbo');
    assert.deepEqual(recordedLimitsOf(item.modeDecision), { acLimit: 15, targetFileLimit: 6 });
    const state = stateManager.loadRunState(root, item.runId);
    assert.equal(state.steps[3].output.guardrail, 'pass');
    assert.equal(state.steps[3].output.acLimit, 15, 'the delegated run enforced the legacy 15 default, not the live 5');
    assert.equal(state.steps[3].output.targetFileLimit, 6, 'the delegated run enforced the legacy 6 default, not the live 1');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00176 AC4: the turbo auto target-file count includes only declared files
// (acceptance-criterion targets, ordered-step deliverables, declared new files,
// and exact-file declarations). Validation-command arguments, regeneration
// scripts and the specification file itself do not count unless declared.
// ---------------------------------------------------------------------------

const DECLARED_TARGET_PATHS = [
  'skills/widget/scripts/widget.cjs',
  'tests/widget.test.cjs',
  'docs/index.html',
  'scripts/build-site.cjs',
  'skills/sdw-rules/scripts/sdw_rules.cjs',
  'tests/sdw_site.test.cjs',
  'tests/sdw_site_interactions.test.cjs',
  'skills/sdw-spec/scripts/validate_spec.cjs'
];

function writeDeclaredTargetSpec(root, options = {}) {
  const slug = options.slug || '00175-shape';
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  for (const file of DECLARED_TARGET_PATHS) {
    const absolute = path.join(root, file);
    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    fs.writeFileSync(absolute, `// fixture ${file}\n`, 'utf8');
  }
  const acs = options.acs || [
    '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
    '- AC2: The system shall add exact-text tests in `tests/widget.test.cjs`.',
    '- AC3: The system shall keep the explicit-body path unchanged.',
    '- AC4: The system shall preserve the turbo disclosure.',
    '- AC5: The system shall bound the delivery summary.',
    '- AC6: The system shall preserve a caller-supplied body.'
  ];
  const orderedSteps = options.orderedSteps === undefined ? [
    '5. **Document the contract.** Update `docs/index.html` to describe the widget contract,',
    '   regenerate the skills-data island with `node scripts/build-site.cjs`, and run the site tests.',
    '   Done when: `node scripts/build-site.cjs` succeeds and',
    '   `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes.'
  ] : options.orderedSteps;
  const exactLine = options.exactLine === undefined
    ? 'Exact files and symbols: `skills/widget/scripts/widget.cjs`, `tests/widget.test.cjs`.'
    : options.exactLine;
  const newFileLine = options.newFile === undefined
    ? '- `skills/widget/references/widget.md`'
    : options.newFile;
  const lines = [
    '---',
    `slug: ${slug}`,
    'title: "declared target count fixture"',
    '---',
    '# declared target count fixture',
    '',
    '## Implementation Plan',
    '',
    '### Ordered steps',
    '',
    ...orderedSteps,
    '',
    '### Acceptance Criteria',
    ...acs,
    '',
    exactLine,
    '',
    '## New files',
    '',
    newFileLine,
    '',
    '### Validation commands',
    '',
    '- `node scripts/build-site.cjs`',
    '- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`',
    '- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`',
    `- \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/${slug}.md\``,
    ''
  ];
  const spec = path.join(specsDir, `${slug}.md`);
  fs.writeFileSync(spec, lines.join('\n'), 'utf8');
  return spec;
}

function autoDecision(root, spec, policy = { turboBatch: 'auto', turboBatchPresent: true }) {
  return queue.resolveBatchTurboDecision({
    config: { root },
    manifest: { policy },
    item: { spec: path.relative(root, spec) }
  });
}

test('00176 AC4: declared targets count as four and a spec-00175 shape stays turbo under the default 6', () => {
  const root = setupRoot();
  try {
    const spec = writeDeclaredTargetSpec(root);
    const content = fs.readFileSync(spec, 'utf8');
    const decision = autoDecision(root, spec);

    assert.equal(decision.acCount, 6);
    assert.equal(
      decision.targetFileCount,
      4,
      'exactly the two AC/exact files, the ordered-step doc, and the declared new file count'
    );
    assert.equal(decision.mode, 'turbo', 'validation commands and scripts do not inflate the count past 6');
    assert.equal(decision.basis, 'config-auto');
    assert.equal(content.includes('`node scripts/build-site.cjs`'), true, 'fixture still names the regeneration script');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00176 AC4 negative: command, script and spec paths with no declarations count as exactly zero', () => {
  const root = setupRoot();
  try {
    const spec = writeDeclaredTargetSpec(root, {
      slug: 'validation-only',
      acs: [
        '- AC1: The system shall preserve the first behaviour.',
        '- AC2: The system shall preserve the second behaviour.',
        '- AC3: The system shall preserve the third behaviour.'
      ],
      orderedSteps: [],
      exactLine: '',
      newFile: ''
    });
    const decision = autoDecision(root, spec);

    assert.equal(decision.acCount, 3);
    assert.equal(decision.targetFileCount, 0, 'no declared target file exists in this specification');
    assert.equal(decision.mode, 'turbo');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00176 AC4: a declared new file counts before it exists', () => {
  const root = setupRoot();
  try {
    const spec = writeDeclaredTargetSpec(root, {
      slug: 'declared-new-file',
      acs: [
        '- AC1: The system shall preserve the first behaviour.',
        '- AC2: The system shall preserve the second behaviour.'
      ],
      orderedSteps: [],
      exactLine: ''
    });
    const declared = path.join(root, 'skills/widget/references/widget.md');
    assert.equal(fs.existsSync(declared), false, 'the declared new file is absent on disk');
    assert.equal(autoDecision(root, spec).targetFileCount, 1, 'the declared new file is counted entirely');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00176 AC4: spec 00175 stays turbo-eligible at default limits despite its validation paths', () => {
  const spec = path.join(
    path.resolve(__dirname, '..'),
    '.sdw/specs/00175-us-265-feat-sdw-ship-pr-include-a-spec.md'
  );
  const content = fs.readFileSync(spec, 'utf8');
  const decision = queue.resolveBatchTurboDecision({
    config: { root: path.resolve(__dirname, '..') },
    manifest: { policy: { turboBatch: 'auto', turboBatchPresent: true } },
    item: { spec: path.relative(path.resolve(__dirname, '..'), spec) }
  });
  assert.equal(decision.acCount, 6);
  assert.ok(decision.targetFileCount <= 6, 'declared targets fit the default target-file guardrail');
  assert.ok(decision.targetFileCount < 9, 'validation commands, scripts and the spec path are not counted');
  assert.equal(decision.mode, 'turbo', 'the one-script-plus-one-test-shaped item stays on the turbo path');
  assert.equal(content.includes('`node scripts/build-site.cjs`'), true, 'the producer still names regeneration in validation');
});

// ---------------------------------------------------------------------------
// 00176 AC5 (Task 3): the turbo auto count excludes validation-command
// arguments, regeneration script paths, and the specification file itself
// unless a declaration names them. These paths are created on disk and named
// inside acceptance criteria, so a whole-spec backtick scan would count them;
// the declared count must be exactly zero (or exactly the declared subset).
// TDD-red for the task-3-impl-owned extraction behavior.
// ---------------------------------------------------------------------------

const AC5_COMMAND_PATHS = [
  'tests/sdw_site.test.cjs',
  'scripts/build-site.cjs',
  '.sdw/specs/ac5-command-paths.md'
];

function writeAcCommandSpec(root, options = {}) {
  const slug = options.slug || 'ac5-command-paths';
  const spec = writeDeclaredTargetSpec(root, {
    slug,
    acs: [
      '- AC1: The system shall validate with `node --test tests/sdw_site.test.cjs` and keep behaviour.',
      '- AC2: The system shall regenerate with `node scripts/build-site.cjs`.',
      `- AC3: The system shall preserve the source at \`.sdw/specs/${slug}.md\`.`
    ],
    orderedSteps: [],
    exactLine: options.exactLine === undefined ? '' : options.exactLine,
    newFile: ''
  });
  return spec;
}

test('00176 AC5: command arguments, regeneration scripts and the spec path named in ACs count as exactly zero', () => {
  const root = setupRoot();
  try {
    const spec = writeAcCommandSpec(root);
    const content = fs.readFileSync(spec, 'utf8');
    for (const file of AC5_COMMAND_PATHS) {
      assert.equal(fs.existsSync(path.join(root, file)), true, `${file} exists, so exclusion is not a missing file`);
      assert.equal(content.includes(file), true, `fixture names ${file}`);
    }
    const decision = autoDecision(root, spec);
    assert.equal(decision.targetFileCount, 0, 'none of the command, script, or spec paths is a declared target');
    assert.equal(decision.mode, 'turbo', 'the empty declared count stays turbo-eligible');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00176 AC5: command/script paths count only when declared, and the spec path stays excluded unless declared', () => {
  const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
  const cases = [
    {
      slug: 'ac5-declared-scripts',
      exactLine: 'Exact files and symbols: `scripts/build-site.cjs`, `tests/sdw_site.test.cjs`.',
      expected: ['scripts/build-site.cjs', 'tests/sdw_site.test.cjs']
    },
    {
      slug: 'ac5-declared-spec',
      exactLine: 'Exact files and symbols: `.sdw/specs/ac5-declared-spec.md`.',
      expected: ['.sdw/specs/ac5-declared-spec.md']
    }
  ];
  for (const scenario of cases) {
    const root = setupRoot();
    try {
      const spec = writeAcCommandSpec(root, { slug: scenario.slug, exactLine: scenario.exactLine });
      const resolved = dagPlanner.resolveDeclaredTargetFiles(fs.readFileSync(spec, 'utf8'), {
        targetRoot: root,
        slug: scenario.slug
      });
      assert.deepEqual(
        [...resolved].sort(),
        [...scenario.expected].sort(),
        'only the declared subset counts; command and spec paths are otherwise excluded'
      );
      const decision = autoDecision(root, spec);
      assert.equal(decision.targetFileCount, scenario.expected.length, 'the batch count matches the declared subset exactly');
      assert.equal(decision.mode, 'turbo', 'the declared subset stays under the default 6-file guardrail');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

// ---------------------------------------------------------------------------
// 00176 AC7: a multi-subsystem specification whose declared targets exceed
// turboGuardrailMaxTargetFiles keeps the item on the full path under turbo auto.
// AC8: the spec-00175 shape (one script plus one test, six ACs, validation
// commands naming site tests and scripts) stays turbo-eligible at default
// limits. These fixtures declare targets through exact-file lines so the count
// is driven by declarations, not by whole-spec backtick scans.
// ---------------------------------------------------------------------------

function writeMultiSubsystemSpec(root, declaredCount, options = {}) {
  const slug = options.slug || '00001-multi-subsystem';
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const files = Array.from({ length: declaredCount }, (_, i) => `src/subsystem-${i + 1}.cjs`);
  for (const file of files) {
    const absolute = path.join(root, file);
    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    fs.writeFileSync(absolute, `// fixture ${file}\n`, 'utf8');
  }
  const acs = Array.from(
    { length: options.acCount || 4 },
    (_, i) => `- AC${i + 1}: The system shall handle subsystem case ${i + 1}.`
  );
  const exactLine = 'Exact files and symbols: ' + files.map((file) => `\`${file}\``).join(', ') + '.';
  const spec = path.join(specsDir, `${slug}.md`);
  fs.writeFileSync(spec, [
    '---',
    `slug: ${slug}`,
    '---',
    `# ${slug}`,
    '',
    'Fixture specification for a multi-subsystem change.',
    '',
    '## Implementation Plan',
    '',
    '### Acceptance Criteria',
    ...acs,
    '',
    exactLine,
    ''
  ].join('\n'), 'utf8');
  return spec;
}

test('00176 AC7: an over-limit multi-subsystem spec stays full under turbo auto', () => {
  const root = setupRoot();
  try {
    const spec = writeMultiSubsystemSpec(root, 7);
    const decision = autoDecision(root, spec);
    assert.equal(decision.acCount, 4);
    assert.equal(decision.acLimit, 15, 'default AC guardrail limit');
    assert.equal(decision.targetFileCount, 7, 'all seven declared subsystem files count');
    assert.equal(decision.targetFileLimit, 6, 'default target-file guardrail limit');
    assert.equal(decision.mode, 'full', 'an over-limit auto item keeps the full path');
    assert.equal(decision.basis, 'config-auto');
    assert.equal(decision.forced, false, 'the full decision is not a forced path');
    assert.equal(decision.auto, true);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00176 AC7: the exact 6-file boundary stays turbo while 7 goes full', () => {
  const root = setupRoot();
  try {
    const atLimit = writeMultiSubsystemSpec(root, 6, { slug: '00001-at-limit' });
    const overLimit = writeMultiSubsystemSpec(root, 7, { slug: '00002-over-limit' });
    const at = autoDecision(root, atLimit);
    const over = autoDecision(root, overLimit);
    assert.equal(at.targetFileCount, 6);
    assert.equal(at.mode, 'turbo', 'exactly six declared files fit the default guardrail');
    assert.equal(over.targetFileCount, 7);
    assert.equal(over.mode, 'full', 'seven declared files exceed it');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00176 AC7: a raised target limit admits the over-limit spec under auto while forced paths still turbo', () => {
  const root = setupRoot();
  try {
    const spec = writeMultiSubsystemSpec(root, 7);
    const raised = queue.resolveBatchTurboDecision({
      config: { root },
      manifest: { policy: { turboBatch: 'auto', turboBatchPresent: true, targetFileLimit: 9, acLimit: 15 } },
      item: { spec: path.relative(root, spec) }
    });
    assert.equal(raised.targetFileCount, 7);
    assert.equal(raised.targetFileLimit, 9);
    assert.equal(raised.mode, 'turbo', 'a raised declared target limit admits the same spec under auto');
    const forced = queue.resolveBatchTurboDecision({
      config: { root },
      manifest: { policy: { turboBatch: 'on', turboBatchPresent: true } },
      item: { spec: path.relative(root, spec) }
    });
    assert.equal(forced.mode, 'turbo', 'a forced path bypasses the guardrail');
    assert.equal(forced.forced, true);
    assert.equal(forced.basis, 'config-on');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00176 AC8: a one-script-plus-one-test 6-AC spec with site-test validation commands stays turbo', () => {
  const root = setupRoot();
  try {
    const spec = writeDeclaredTargetSpec(root, {
      slug: '00175-one-script-one-test',
      orderedSteps: [],
      exactLine: 'Exact files and symbols: `skills/widget/scripts/widget.cjs`, `tests/widget.test.cjs`.',
      newFile: ''
    });
    const content = fs.readFileSync(spec, 'utf8');
    assert.equal(queue.countSpecAcceptanceCriteria(content), 6, 'the pinned shape has six criteria');
    for (const named of [
      'tests/sdw_site.test.cjs',
      'tests/sdw_site_interactions.test.cjs',
      'scripts/build-site.cjs'
    ]) {
      assert.equal(content.includes(named), true, `validation commands name ${named}`);
    }
    const decision = autoDecision(root, spec);
    assert.equal(decision.acCount, 6);
    assert.equal(decision.targetFileCount, 2, 'only the one script and one test are declared targets');
    assert.equal(decision.mode, 'turbo', 'the spec-00175 shape stays under the default guardrail');
    assert.equal(decision.basis, 'config-auto');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
