'use strict';

// Spec 00223 AC1-AC4 (test-authoring task, failing-first):
// - AC1: seed + schema-validate boolean includeStateArtifacts, default false.
// - AC2: non-boolean value rejected naming the key.
// - AC3: false/absent excludes every path under resolved stateDir from
//   delivery commits, ship dirty commits, and PR branches (head tree).
// - AC4: state artifact in approved dirty list / run files stays uncommitted
//   and is reported as excluded (selectDirtyFiles, commitDirtyWorktree,
//   cmdDirtyPlan surfaces).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execSync, spawnSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const codeReview = require('../skills/sdw-code-review/scripts/sdw_code_review.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const sdwFixer = require('../skills/sdw-fixer/scripts/sdw_fixer.cjs');
const CONFIG_CLI = path.join(REPO_ROOT, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
const SKILLS_ROOT = path.join(REPO_ROOT, 'skills');

function readJson(file) { return JSON.parse(fs.readFileSync(file, 'utf8')); }
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n', 'utf8');
}
function git(cwd, args) {
  return execSync(`git ${args}`, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}
function makeTemp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function initGitRepo(dir) {
  git(dir, 'init -q');
  git(dir, 'config user.email "test@example.com"');
  git(dir, 'config user.name "Test"');
}
function headFiles(dir) {
  return git(dir, 'show --name-only --pretty=format: HEAD').split('\n').map(s => s.trim()).filter(Boolean);
}
function headTree(dir) {
  return git(dir, 'ls-tree -r --name-only HEAD').split('\n').map(s => s.trim()).filter(Boolean);
}
function statusPorcelain(dir) {
  return git(dir, 'status --porcelain -uall');
}

// Ship options over-provisioned on purpose: implementer may key the filter off
// options.config, a resolved/relative stateDir, projectRoot, or the raw flag.
function shipOptions(dir, { include, stateRel = '.sdw/state', approved, runFiles } = {}) {
  const config = { stateDir: `{projectRoot}/${stateRel}` };
  if (include !== undefined) config.includeStateArtifacts = include;
  const opts = {
    config,
    stateDir: path.join(dir, ...stateRel.split('/')),
    stateDirRel: stateRel,
    projectRoot: dir
  };
  if (approved !== undefined) opts.approved = approved;
  if (runFiles !== undefined) opts.runFiles = runFiles;
  if (include !== undefined) opts.includeStateArtifacts = include;
  return opts;
}

function writeRepoConfig(dir, { include, stateRel = '.sdw/state' } = {}) {
  const config = { specsDir: '{projectRoot}/.sdw/specs', stateDir: `{projectRoot}/${stateRel}` };
  if (include !== undefined) config.includeStateArtifacts = include;
  writeJson(path.join(dir, '.sdw', 'config.json'), config);
  return config;
}

function runConfigCli(root, subcommand, args = []) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, [CONFIG_CLI, subcommand, '--root', root, ...args], { encoding: 'utf8', env });
}
function output(proc) { return `${proc.stdout || ''}${proc.stderr || ''}`; }

// ---------------------------------------------------------------- AC1 / AC2

test('AC1: DEFAULT_CONFIG seeds includeStateArtifacts exactly false', () => {
  assert.ok(Object.prototype.hasOwnProperty.call(sdwConfig.DEFAULT_CONFIG, 'includeStateArtifacts'),
    'DEFAULT_CONFIG declares includeStateArtifacts');
  assert.equal(sdwConfig.DEFAULT_CONFIG.includeStateArtifacts, false,
    'DEFAULT_CONFIG.includeStateArtifacts defaults to exactly false');
});

test('AC1: DEFAULT_SCHEMA and both config.schema.json copies declare boolean includeStateArtifacts default false, copies byte-identical; repo config operator override true', () => {
  const copies = [
    ['DEFAULT_SCHEMA', sdwConfig.DEFAULT_SCHEMA],
    ['.sdw/config.schema.json', readJson(path.join(REPO_ROOT, '.sdw', 'config.schema.json'))],
    ['skills/sdw-config/references/config.schema.json',
      readJson(path.join(REPO_ROOT, 'skills', 'sdw-config', 'references', 'config.schema.json'))]
  ];
  for (const [label, schema] of copies) {
    const prop = schema && schema.properties && schema.properties.includeStateArtifacts;
    assert.ok(prop, `${label} declares top-level includeStateArtifacts`);
    assert.equal(prop.type, 'boolean', `${label} declares includeStateArtifacts as boolean`);
    assert.equal(prop.default, false, `${label} defaults includeStateArtifacts to exactly false`);
  }
  const a = fs.readFileSync(path.join(REPO_ROOT, '.sdw', 'config.schema.json'), 'utf8');
  const b = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-config', 'references', 'config.schema.json'), 'utf8');
  assert.equal(a, b, 'both config.schema.json copies stay byte-identical');
  assert.equal(readJson(path.join(REPO_ROOT, '.sdw', 'config.json')).includeStateArtifacts, true,
    'repo .sdw/config.json operator override sets includeStateArtifacts exactly true (deliberate operator commit b8d6ca7f; default remains false in DEFAULT_CONFIG and both schemas)');
});

test('AC1 sequence: init materializes false; sync adds absent as false and preserves configured true across repeated attempts', (t) => {
  const root = makeTemp(t, 'sdw-00223-init-');
  const init = runConfigCli(root, 'init');
  assert.equal(init.status, 0, `init succeeds: ${output(init)}`);
  const cfgPath = path.join(root, '.sdw', 'config.json');
  assert.equal(readJson(cfgPath).includeStateArtifacts, false, 'init seeds includeStateArtifacts exactly false');

  const cfg = readJson(cfgPath);
  delete cfg.includeStateArtifacts;
  writeJson(cfgPath, cfg);
  const sync1 = runConfigCli(root, 'sync');
  assert.equal(sync1.status, 0, `sync succeeds: ${output(sync1)}`);
  assert.equal(readJson(cfgPath).includeStateArtifacts, false, 'sync adds absent key as exactly false');

  const configured = readJson(cfgPath);
  configured.includeStateArtifacts = true; // legacy/configured value predating any later sync
  writeJson(cfgPath, configured);
  for (const attempt of ['first', 'second']) {
    const proc = runConfigCli(root, 'sync');
    assert.equal(proc.status, 0, `${attempt} sync succeeds: ${output(proc)}`);
    assert.equal(readJson(cfgPath).includeStateArtifacts, true,
      `${attempt} sync preserves configured includeStateArtifacts true exactly`);
  }
});

test('AC2: validateConfigSchema rejects every non-boolean includeStateArtifacts naming the key', () => {
  const base = { specsDir: '{projectRoot}/.sdw/specs' };
  for (const bad of ['yes', 'false', 1, 0, null, [], {}]) {
    const result = sdwConfig.validateConfigSchema({ ...base, includeStateArtifacts: bad }, REPO_ROOT);
    assert.equal(result.valid, false,
      `includeStateArtifacts=${JSON.stringify(bad)} must be rejected`);
    assert.ok((result.errors || []).some(e => String(e).includes('includeStateArtifacts')),
      `error for ${JSON.stringify(bad)} names includeStateArtifacts: ${(result.errors || []).join('; ')}`);
  }
});

test('AC1/AC2 negative pin: true, false, and absent validate; absent loadConfig fallback is exactly false', (t) => {
  const base = { specsDir: '{projectRoot}/.sdw/specs' };
  for (const [label, cfg] of [['true', { ...base, includeStateArtifacts: true }],
    ['false', { ...base, includeStateArtifacts: false }], ['absent', { ...base }]]) {
    const result = sdwConfig.validateConfigSchema(cfg, REPO_ROOT);
    assert.equal(result.valid, true, `${label} includeStateArtifacts validates: ${(result.errors || []).join('; ')}`);
    assert.ok(!(result.errors || []).some(e => String(e).includes('includeStateArtifacts')),
      `${label} produces no includeStateArtifacts error`);
  }
  const dir = makeTemp(t, 'sdw-00223-loadcfg-');
  writeRepoConfig(dir, {}); // absent key: legacy config predating the key
  const loaded = sdwConfig.loadConfig(dir);
  assert.equal(loaded.includeStateArtifacts, false,
    'absent includeStateArtifacts loads as exactly false (not merely not-true)');
});

test('AC2: sdw-config check fails naming includeStateArtifacts for a non-boolean value', (t) => {
  const root = makeTemp(t, 'sdw-00223-check-');
  assert.equal(runConfigCli(root, 'init').status, 0, 'init succeeds');
  const cfgPath = path.join(root, '.sdw', 'config.json');
  const cfg = readJson(cfgPath);
  cfg.includeStateArtifacts = 'yes';
  writeJson(cfgPath, cfg);
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const proc = spawnSync(process.execPath,
    [CONFIG_CLI, 'check', '--root', root, '--skills-root', SKILLS_ROOT, '--json'],
    { encoding: 'utf8', env });
  assert.notEqual(proc.status, 0, `check must fail on non-boolean includeStateArtifacts: ${output(proc)}`);
  assert.match(output(proc), /includeStateArtifacts/, 'check output names the offending key');
});

// ---------------------------------------------------------------- AC3 / AC4

for (const [label, include] of [['false', false], ['absent', undefined]]) {
  test(`AC3/AC4: selectDirtyFiles (${label}) excludes stateDir paths from approved and run-scoped selection and reports them excluded; sibling prefix stays selectable`, () => {
    const dir = REPO_ROOT;
    const stateRelPath = '.sdw/state/run-1/task.prompt.md';
    const status = [
      ' M src/impl.js',
      `?? ${stateRelPath}`,
      '?? .sdw/stateful/keep.js',
      ' M .sdw/state/run-1.state.json'
    ].join('\n') + '\n';

    const approved = sdwShipPr.selectDirtyFiles(status,
      shipOptions(dir, { include, approved: ['src/impl.js', stateRelPath, '.sdw/stateful/keep.js', '.sdw/state/run-1.state.json'] }));
    assert.deepEqual(approved.selected.map(e => e.path), ['src/impl.js', '.sdw/stateful/keep.js'],
      `approved selection (${label}) contains exactly the non-state paths`);
    assert.deepEqual(approved.excluded.map(e => e.path), [stateRelPath, '.sdw/state/run-1.state.json'],
      `approved selection (${label}) reports every state path as excluded`);

    const runScope = sdwShipPr.selectDirtyFiles(status,
      shipOptions(dir, { include, runFiles: ['src/impl.js', stateRelPath, '.sdw/state/run-1.state.json'] }));
    assert.deepEqual(runScope.selected.map(e => e.path), ['src/impl.js'],
      `run-scope selection (${label}) contains exactly the implementation path`);
    assert.ok(runScope.excluded.map(e => e.path).includes(stateRelPath),
      `run-scope selection (${label}) reports the run-file state artifact as excluded`);
  });
}

test('AC3 custom stateDir: selectDirtyFiles resolves filtering against the configured stateDir, not the .sdw/state literal', () => {
  const status = ' M src/impl.js\n?? custom/state/artifact.json\n?? .sdw/state/ordinary.js\n';
  const sel = sdwShipPr.selectDirtyFiles(status, shipOptions(REPO_ROOT, {
    include: false,
    stateRel: 'custom/state',
    approved: ['src/impl.js', 'custom/state/artifact.json', '.sdw/state/ordinary.js']
  }));
  assert.deepEqual(sel.selected.map(e => e.path), ['src/impl.js', '.sdw/state/ordinary.js'],
    'only paths under the resolved custom stateDir are excluded');
  assert.deepEqual(sel.excluded.map(e => e.path), ['custom/state/artifact.json'],
    'custom stateDir artifact is reported excluded');
});

test('AC4: collectRunFiles drops state artifacts listed in run filesChanged (false and absent), keeps implementation paths', (t) => {
  for (const [label, include] of [['false', false], ['absent', undefined]]) {
    const dir = makeTemp(t, `sdw-00223-runfiles-${label}-`);
    initGitRepo(dir);
    const config = writeRepoConfig(dir, { include });
    writeJson(path.join(dir, '.sdw', 'state', 'run-42.state.json'), {
      runId: 'run-42',
      steps: { 4: { tasks: { 'task-1': { status: 'completed',
        filesChanged: ['src/impl.js', '.sdw/state/run-42/evidence.json', '.sdw/stateful/keep.js'] } } } }
    });
    const files = sdwShipPr.collectRunFiles(dir, { runId: 'run-42' }, config);
    assert.ok(files.includes('src/impl.js'), `${label}: implementation run file retained`);
    assert.ok(files.includes('.sdw/stateful/keep.js'), `${label}: sibling-prefix run file retained`);
    assert.ok(!files.includes('.sdw/state/run-42/evidence.json'),
      `${label}: state artifact from filesChanged never enters run files`);
  }
  // Custom stateDir variant.
  const dir = makeTemp(t, 'sdw-00223-runfiles-custom-');
  initGitRepo(dir);
  const config = writeRepoConfig(dir, { include: false, stateRel: 'custom/state' });
  writeJson(path.join(dir, 'custom', 'state', 'run-7.state.json'), {
    runId: 'run-7',
    steps: { 4: { tasks: { 'task-1': { status: 'completed',
      filesChanged: ['src/impl.js', 'custom/state/run-7/evidence.json'] } } } }
  });
  const files = sdwShipPr.collectRunFiles(dir, { runId: 'run-7' }, config);
  assert.ok(files.includes('src/impl.js'), 'custom: implementation run file retained');
  assert.ok(!files.includes('custom/state/run-7/evidence.json'),
    'custom: artifact under resolved stateDir never enters run files');
});

test('AC3/AC4 sequence: commitDirtyWorktree (repeated attempts, false then absent) commits only implementation files, leaves state artifact uncommitted and in no PR head tree, reports it excluded', (t) => {
  for (const [label, include] of [['false', false], ['absent', undefined]]) {
    const dir = makeTemp(t, `sdw-00223-dirtycommit-${label}-`);
    initGitRepo(dir);
    writeRepoConfig(dir, { include });
    fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'base\n', 'utf8');
    git(dir, 'add -A');
    git(dir, 'commit -qm baseline');

    fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'session change\n', 'utf8');
    const stateRel = '.sdw/state/run-9/evidence.json';
    writeJson(path.join(dir, '.sdw', 'state', 'run-9', 'evidence.json'), { taskId: 'task-1' });

    const exec = (cmd) => execSync(cmd, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    for (const attempt of ['first', 'second']) {
      const result = sdwShipPr.commitDirtyWorktree(exec, dir, shipOptions(dir, {
        include,
        approved: ['src/impl.js', stateRel]
      }));
      if (attempt === 'first') {
        assert.ok(result && result.sha, `${label}/${attempt}: implementation dirty commit lands`);
        assert.deepEqual(result.files, ['src/impl.js'],
          `${label}/${attempt}: dirty commit contains exactly the implementation file`);
        assert.ok((result.excluded || []).includes(stateRel),
          `${label}/${attempt}: dirty commit reports the state artifact as excluded`);
        assert.deepEqual(headFiles(dir), ['src/impl.js'],
          `${label}/${attempt}: HEAD commit contains no state path`);
        assert.ok(!headTree(dir).includes(stateRel),
          `${label}/${attempt}: PR head tree contains no state artifact path`);
      }
      assert.ok(statusPorcelain(dir).includes(stateRel),
        `${label}/${attempt}: state artifact remains uncommitted in the working tree`);
      assert.equal(fs.existsSync(path.join(dir, '.sdw', 'state', 'run-9', 'evidence.json')), true,
        `${label}/${attempt}: state artifact file itself is left untouched`);
      // Re-dirty the implementation file so a second attempt has work to do.
      fs.writeFileSync(path.join(dir, 'src', 'impl.js'), `session change ${attempt}\n`, 'utf8');
    }
  }
});

test('AC4 consumer surface: cmdDirtyPlan (false/absent, repeated) suggests only implementation files, reports state artifact excluded, and drops it from runFiles', (t) => {
  for (const [label, include] of [['false', false], ['absent', undefined]]) {
    const dir = makeTemp(t, `sdw-00223-dirtyplan-${label}-`);
    initGitRepo(dir);
    writeRepoConfig(dir, { include });
    fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'base\n', 'utf8');
    git(dir, 'add -A');
    git(dir, 'commit -qm baseline');
    fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'changed\n', 'utf8');
    const stateRel = '.sdw/state/run-5/evidence.json';
    writeJson(path.join(dir, '.sdw', 'state', 'run-5', 'evidence.json'), { ok: true });
    writeJson(path.join(dir, '.sdw', 'state', 'run-5.state.json'), {
      runId: 'run-5',
      steps: { 4: { tasks: { 'task-1': { status: 'completed', filesChanged: ['src/impl.js', stateRel] } } } }
    });

    for (const attempt of ['first', 'second']) {
      const plan = sdwShipPr.cmdDirtyPlan({ projectRoot: dir, runId: 'run-5' });
      assert.deepEqual(plan.suggested, ['src/impl.js'],
        `${label}/${attempt}: dirty-plan suggests exactly the implementation file`);
      assert.ok((plan.excluded || []).includes(stateRel),
        `${label}/${attempt}: dirty-plan reports the state artifact as excluded`);
      assert.ok(!(plan.runFiles || []).includes(stateRel),
        `${label}/${attempt}: dirty-plan runFiles carries no state artifact`);
      assert.ok((plan.candidates || []).some(c => (c.path || c) === stateRel),
        `${label}/${attempt}: dirty-plan still lists the state artifact as a candidate`);
    }
  }
});

test('AC3 delivery: collectDeliveryFiles and stageAndCommitOnly exclude state artifacts from filesChanged while committing implementation files', (t) => {
  const dir = makeTemp(t, 'sdw-00223-delivery-');
  initGitRepo(dir);
  writeRepoConfig(dir, { include: false });
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'base\n', 'utf8');
  writeJson(path.join(dir, '.sdw', 'state', 'run-1.state.json'), { runId: 'run-1' });
  fs.writeFileSync(path.join(dir, '.sdw', 'specs', 'index.specs.md'), '# index\n', 'utf8');
  git(dir, 'add -A');
  git(dir, 'commit -qm baseline');

  const fakeState = { steps: { 4: { tasks: { 'task-1': { status: 'completed',
    filesChanged: ['src/impl.js', '.sdw/state/run-1.state.json', '.sdw/state/run-1/evidence.json', '.sdw/stateful/keep.js'] } } } } };
  const collected = sdwRun.collectDeliveryFiles(dir, 'some-spec', fakeState);
  assert.ok(collected.includes('src/impl.js'), 'delivery collection keeps implementation file');
  assert.ok(collected.includes('.sdw/stateful/keep.js'), 'delivery collection keeps sibling-prefix file');
  assert.ok(!collected.some(f => f === '.sdw/state' || f.startsWith('.sdw/state/')),
    `delivery collection contains no stateDir path: ${collected.join(', ')}`);

  fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'delivery change\n', 'utf8');
  fs.writeFileSync(path.join(dir, '.sdw', 'state', 'run-1.state.json'), '{"runId":"run-1","dirty":true}\n', 'utf8');
  const res = sdwRun.stageAndCommitOnly(dir,
    ['src/impl.js', '.sdw/state/run-1.state.json'], 'feat(delivery): impl only');
  assert.equal(res.committed, true, 'delivery commit lands for the implementation file');
  assert.deepEqual(headFiles(dir), ['src/impl.js'], 'delivery commit contains exactly the implementation file');
  assert.ok(statusPorcelain(dir).includes('.sdw/state/run-1.state.json'),
    'tracked state artifact modification remains uncommitted after delivery commit');
});

// ------------------------------------------------- AC5-AC8 (task-2-test, true mode)
// AC5: includeStateArtifacts true still excludes state artifacts from every
// intermediate implementation commit: sdw-run Steps 4/6/7 share
// collectDeliveryFiles/stageAndCommitOnly; ship dirty-worktree selection
// (selectDirtyFiles/commitDirtyWorktree/collectRunFiles/cmdDirtyPlan) must
// filter state paths even when true, because the complement commit is their
// only delivery path. AC6/AC7/AC8 drive runShipPr end to end in temp repos
// (hybrid executor: real git, fake gh) so no internal helper name is pinned.

for (const [label, include] of [['true', true]]) {
  test(`AC5: selectDirtyFiles (${label}) still excludes stateDir paths from approved and run-scoped selection and reports them excluded; sibling prefix stays selectable`, () => {
    const stateRelPath = '.sdw/state/run-1/task.prompt.md';
    const status = [
      ' M src/impl.js',
      `?? ${stateRelPath}`,
      '?? .sdw/stateful/keep.js',
      ' M .sdw/state/run-1.state.json'
    ].join('\n') + '\n';

    const approved = sdwShipPr.selectDirtyFiles(status,
      shipOptions(REPO_ROOT, { include, approved: ['src/impl.js', stateRelPath, '.sdw/stateful/keep.js', '.sdw/state/run-1.state.json'] }));
    assert.deepEqual(approved.selected.map(e => e.path), ['src/impl.js', '.sdw/stateful/keep.js'],
      `approved selection (${label}) contains exactly the non-state paths`);
    assert.deepEqual(approved.excluded.map(e => e.path), [stateRelPath, '.sdw/state/run-1.state.json'],
      `approved selection (${label}) reports every state path as excluded`);

    const runScope = sdwShipPr.selectDirtyFiles(status,
      shipOptions(REPO_ROOT, { include, runFiles: ['src/impl.js', stateRelPath, '.sdw/state/run-1.state.json'] }));
    assert.deepEqual(runScope.selected.map(e => e.path), ['src/impl.js'],
      `run-scope selection (${label}) contains exactly the implementation path`);
    assert.ok(runScope.excluded.map(e => e.path).includes(stateRelPath),
      `run-scope selection (${label}) reports the run-file state artifact as excluded`);
  });
}

test('AC5: collectRunFiles (true) drops state artifacts listed in run filesChanged, keeps implementation paths', (t) => {
  const dir = makeTemp(t, 'sdw-00223-true-runfiles-');
  initGitRepo(dir);
  const config = writeRepoConfig(dir, { include: true });
  writeJson(path.join(dir, '.sdw', 'state', 'run-42.state.json'), {
    runId: 'run-42',
    steps: { 4: { tasks: { 'task-1': { status: 'completed',
      filesChanged: ['src/impl.js', '.sdw/state/run-42/evidence.json', '.sdw/stateful/keep.js'] } } } }
  });
  const files = sdwShipPr.collectRunFiles(dir, { runId: 'run-42' }, config);
  assert.ok(files.includes('src/impl.js'), 'true: implementation run file retained');
  assert.ok(files.includes('.sdw/stateful/keep.js'), 'true: sibling-prefix run file retained');
  assert.ok(!files.includes('.sdw/state/run-42/evidence.json'),
    'true: state artifact from filesChanged never enters run files');
});

test('AC5 sequence: commitDirtyWorktree (true, repeated attempts) commits only implementation files, leaves state artifact uncommitted, reports it excluded', (t) => {
  const dir = makeTemp(t, 'sdw-00223-true-dirtycommit-');
  initGitRepo(dir);
  writeRepoConfig(dir, { include: true });
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'base\n', 'utf8');
  git(dir, 'add -A');
  git(dir, 'commit -qm baseline');

  const stateRel = '.sdw/state/run-9/evidence.json';
  writeJson(path.join(dir, '.sdw', 'state', 'run-9', 'evidence.json'), { taskId: 'task-1' });
  fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'session change\n', 'utf8');

  const exec = (cmd) => execSync(cmd, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  for (const attempt of ['first', 'second']) {
    const result = sdwShipPr.commitDirtyWorktree(exec, dir, shipOptions(dir, {
      include: true,
      approved: ['src/impl.js', stateRel]
    }));
    if (attempt === 'first') {
      assert.ok(result && result.sha, `${attempt}: implementation dirty commit lands`);
      assert.deepEqual(result.files, ['src/impl.js'],
        `${attempt}: dirty commit contains exactly the implementation file`);
      assert.ok((result.excluded || []).includes(stateRel),
        `${attempt}: dirty commit reports the state artifact as excluded`);
      assert.deepEqual(headFiles(dir), ['src/impl.js'],
        `${attempt}: HEAD commit contains no state path`);
      assert.ok(!headTree(dir).includes(stateRel),
        `${attempt}: head tree contains no state artifact path`);
    }
    assert.ok(statusPorcelain(dir).includes(stateRel),
      `${attempt}: state artifact remains uncommitted in the working tree`);
    assert.equal(fs.existsSync(path.join(dir, '.sdw', 'state', 'run-9', 'evidence.json')), true,
      `${attempt}: state artifact file itself is left untouched`);
    fs.writeFileSync(path.join(dir, 'src', 'impl.js'), `session change ${attempt}\n`, 'utf8');
  }
});

test('AC5 consumer surface: cmdDirtyPlan (true, repeated) suggests only implementation files, reports state artifact excluded, drops it from runFiles', (t) => {
  const dir = makeTemp(t, 'sdw-00223-true-dirtyplan-');
  initGitRepo(dir);
  writeRepoConfig(dir, { include: true });
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'base\n', 'utf8');
  git(dir, 'add -A');
  git(dir, 'commit -qm baseline');
  fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'changed\n', 'utf8');
  const stateRel = '.sdw/state/run-5/evidence.json';
  writeJson(path.join(dir, '.sdw', 'state', 'run-5', 'evidence.json'), { ok: true });
  writeJson(path.join(dir, '.sdw', 'state', 'run-5.state.json'), {
    runId: 'run-5',
    steps: { 4: { tasks: { 'task-1': { status: 'completed', filesChanged: ['src/impl.js', stateRel] } } } }
  });

  for (const attempt of ['first', 'second']) {
    const plan = sdwShipPr.cmdDirtyPlan({ projectRoot: dir, runId: 'run-5' });
    assert.deepEqual(plan.suggested, ['src/impl.js'],
      `${attempt}: dirty-plan suggests exactly the implementation file`);
    assert.ok((plan.excluded || []).includes(stateRel),
      `${attempt}: dirty-plan reports the state artifact as excluded`);
    assert.ok(!(plan.runFiles || []).includes(stateRel),
      `${attempt}: dirty-plan runFiles carries no state artifact`);
    assert.ok((plan.candidates || []).some(c => (c.path || c) === stateRel),
      `${attempt}: dirty-plan still lists the state artifact as a candidate`);
  }
});

test('AC5: sdw-run Steps 4/6/7 surface (collectDeliveryFiles + stageAndCommitOnly) excludes state artifacts while includeStateArtifacts is true', (t) => {
  const dir = makeTemp(t, 'sdw-00223-true-delivery-');
  initGitRepo(dir);
  writeRepoConfig(dir, { include: true });
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'base\n', 'utf8');
  writeJson(path.join(dir, '.sdw', 'state', 'run-1.state.json'), { runId: 'run-1' });
  fs.writeFileSync(path.join(dir, '.sdw', 'specs', 'index.specs.md'), '# index\n', 'utf8');
  git(dir, 'add -A');
  git(dir, 'commit -qm baseline');

  const fakeState = { steps: { 4: { tasks: { 'task-1': { status: 'completed',
    filesChanged: ['src/impl.js', '.sdw/state/run-1.state.json', '.sdw/state/run-1/evidence.json', '.sdw/stateful/keep.js'] } } } } };
  const collected = sdwRun.collectDeliveryFiles(dir, 'some-spec', fakeState);
  assert.ok(collected.includes('src/impl.js'), 'delivery collection keeps implementation file');
  assert.ok(collected.includes('.sdw/stateful/keep.js'), 'delivery collection keeps sibling-prefix file');
  assert.ok(!collected.some(f => f === '.sdw/state' || f.startsWith('.sdw/state/')),
    `delivery collection contains no stateDir path while true: ${collected.join(', ')}`);

  fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'step change\n', 'utf8');
  fs.writeFileSync(path.join(dir, '.sdw', 'state', 'run-1.state.json'), '{"runId":"run-1","dirty":true}\n', 'utf8');
  const res = sdwRun.stageAndCommitOnly(dir,
    ['src/impl.js', '.sdw/state/run-1.state.json'], 'feat(true-mode): impl only');
  assert.equal(res.committed, true, 'intermediate commit lands for the implementation file');
  assert.deepEqual(headFiles(dir), ['src/impl.js'], 'intermediate commit contains exactly the implementation file');
  assert.ok(statusPorcelain(dir).includes('.sdw/state/run-1.state.json'),
    'tracked state artifact modification remains uncommitted after intermediate commit');
});

test('AC6/AC7 actuator surface: sdw-ship-pr exports a state-artifact complement resolver or actuator for tests', () => {
  const names = Object.keys(sdwShipPr).filter(k =>
    /state.?artifact|complement/i.test(k) && typeof sdwShipPr[k] === 'function');
  assert.ok(names.length > 0,
    `expected an exported state-artifact resolver/actuator (spec step 2); exports: ${Object.keys(sdwShipPr).join(', ')}`);
});

// ------------------------------------------------------- AC6 / AC7 / AC8 e2e

function bareRef(bareDir, ref) {
  const proc = spawnSync('git', ['--git-dir', bareDir, 'rev-parse', '--verify', ref], { encoding: 'utf8' });
  return proc.status === 0 ? String(proc.stdout).trim() : null;
}

function setupDeliveryRepo(t, { ignored = false, scmProvider = 'github', pushDelivery = true, codeReview = true, includeStateArtifacts = true } = {}) {
  const dir = makeTemp(t, 'sdw-00223-delivery-repo-');
  const bare = makeTemp(t, 'sdw-00223-delivery-bare-') + '.git';
  const slug = '00223-test-spec';
  const runId = 'run-1';
  const head = 'feature/state-artifacts';
  const gitignoreContent = ignored ? '.sdw/state/\n' : 'node_modules/\n';

  const config = {
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    ...(includeStateArtifacts === undefined ? {} : { includeStateArtifacts }),
    scmProvider,
    baseBranch: 'master',
    pushDelivery,
    scmCodeReviewEnabled: codeReview,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false
  };

  execSync('git init -q -b master', { cwd: dir, encoding: 'utf8' });
  git(dir, 'config user.email "test@example.com"');
  git(dir, 'config user.name "Test"');
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'base\n', 'utf8');
  fs.writeFileSync(path.join(dir, '.gitignore'), gitignoreContent, 'utf8');
  writeJson(path.join(dir, '.sdw', 'config.json'), config);
  fs.writeFileSync(path.join(dir, '.sdw', 'specs', `${slug}.md`),
    `---\nid: "999"\nslug: ${slug}\ntitle: "State artifacts delivery"\nsource: "local"\nstatus: draft\n---\n\n# State artifacts delivery\n`, 'utf8');
  writeJson(path.join(dir, '.sdw', 'state', slug, runId, 'task.prompt.md'), { prompt: 'baseline\n' });
  git(dir, 'add -A');
  // Tracked-artifact baseline must exist even when .gitignore hides the dir.
  git(dir, `add -f -- .sdw/state/${slug}/${runId}/task.prompt.md`);
  git(dir, 'commit -qm baseline');

  execSync(`git init -q --bare ${bare}`, { cwd: dir, encoding: 'utf8' });
  git(dir, `remote add origin ${bare}`);
  git(dir, 'switch -qc ' + head);

  fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'implementation change\n', 'utf8');
  git(dir, 'add -- src/impl.js');
  git(dir, 'commit -qm "feat: implementation only"');
  const implSha = git(dir, 'rev-parse HEAD').trim();
  git(dir, 'push -q origin ' + head);

  // Active-delivery artifacts (spec step 2 scope) + decoys that must stay out.
  writeJson(path.join(dir, '.sdw', 'state', `${runId}.state.json`), {
    runId,
    specSlug: slug,
    specPath: `.sdw/specs/${slug}.md`,
    status: 'completed',
    score: 9,
    steps: {
      4: { step: 4, name: 'implementation', status: 'completed', tasks: { 'task-1': { status: 'completed',
        filesChanged: ['src/impl.js', `.sdw/state/${slug}/${runId}/evidence.json`] } } },
      6: { step: 6, name: 'delivery', status: 'completed' },
      7: { step: 7, name: 'fix', status: 'completed' },
      8: { step: 8, name: 'ship', status: 'in_progress' }
    }
  });
  writeJson(path.join(dir, '.sdw', 'state', slug, runId, 'evidence.json'), { taskId: 'task-1', ok: true });
  writeJson(path.join(dir, '.sdw', 'state', slug, runId, 'task.prompt.md'), { prompt: 'dirty tracked artifact\n' });
  writeJson(path.join(dir, '.sdw', 'state', `${slug}.gate-record.json`), { gate: 'record\n' });
  fs.writeFileSync(path.join(dir, '.sdw', 'state', `ship-pr-${runId}.log`), 'ship log line\n', 'utf8');
  writeJson(path.join(dir, '.sdw', 'state', 'other-run.state.json'), { runId: 'other-run' });
  writeJson(path.join(dir, '.sdw', 'state', slug, 'other-run', 'evidence.json'), { stale: true });
  fs.writeFileSync(path.join(dir, '.sdw', 'state', slug, runId, 'scratch.tmp'), 'transient\n', 'utf8');
  fs.mkdirSync(path.join(dir, '.sdw', 'sandbox'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.sdw', 'sandbox', 'junk.txt'), 'sandbox\n', 'utf8');

  const expectedArtifacts = [
    `.sdw/state/${runId}.state.json`,
    `.sdw/state/${slug}/${runId}/evidence.json`,
    `.sdw/state/${slug}/${runId}/task.prompt.md`,
    `.sdw/state/${slug}.gate-record.json`,
    `.sdw/state/ship-pr-${runId}.log`
  ].sort();

  return { dir, bare, slug, runId, head, config, implSha, expectedArtifacts, gitignoreContent };
}

function hybridShipExecutor(dir, bare, head, base, marker) {
  const calls = [];
  const real = (cmd) => execSync(cmd, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const captureConvergence = () => {
    if (marker.seen) return;
    marker.seen = true;
    try { marker.headTree = git(dir, 'ls-tree -r --name-only HEAD').split('\n').map(s => s.trim()).filter(Boolean); }
    catch (e) { marker.headTree = []; }
    marker.bareHeadRef = bareRef(bare, `refs/heads/${head}`);
  };
  const executor = (cmd) => {
    const c = String(cmd);
    calls.push(c);
    const isScmCli = /(^|\s)(gh|az)(\s|$)/.test(c) || c.includes('where gh') || c.includes('command -v gh');
    if (!isScmCli) return real(c);
    if (c.includes('pr checks') || c.includes('reviewThreads')) captureConvergence();
    if (c.includes('where gh') || c.includes('command -v gh')) return '/usr/bin/gh';
    if (c.includes('gh auth status')) return 'Logged in to github.com';
    if (c.includes('--version')) return 'gh version 2.0.0';
    if (c.includes('pr checks')) {
      return JSON.stringify([{ name: 'ci/build', state: 'pass', bucket: 'pass' }]);
    }
    if (c.includes('reviewThreads')) {
      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
    }
    if (c.includes('/comments')) return '[]';
    if (c.includes('gh pr view') && c.includes('--json body')) {
      return JSON.stringify({ body: 'Initial PR Body' });
    }
    if (c.includes('gh pr list')) {
      return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: head, baseRefName: base, title: 'Existing PR' }]);
    }
    if (c.includes('gh pr view')) {
      return JSON.stringify({ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', state: 'OPEN', headRefName: head, baseRefName: base });
    }
    if (c.includes('gh repo view')) {
      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    }
    return '{}';
  };
  executor.calls = calls;
  return executor;
}

function assertArtifactCommitReport(report, { dir, expectedArtifacts, mode, pushed }) {
  assert.ok(report.artifactCommit && typeof report.artifactCommit === 'object',
    `ship report records artifactCommit: ${JSON.stringify(report.artifactCommit)}`);
  assert.equal(report.artifactCommit.mode, mode, `artifactCommit.mode is exactly "${mode}"`);
  assert.equal(report.artifactCommit.pushed, pushed, `artifactCommit.pushed is exactly ${pushed}`);
  assert.deepEqual([...(report.artifactCommit.files || [])].sort(), expectedArtifacts,
    'artifactCommit.files lists exactly the active-delivery artifacts');
  const headSha = git(dir, 'rev-parse HEAD').trim();
  const recorded = String(report.artifactCommit.commit || '');
  assert.ok(recorded && headSha.startsWith(recorded.slice(0, 7)),
    `artifactCommit.commit (${recorded}) identifies HEAD ${headSha}`);
  return headSha;
}

test('AC6: with includeStateArtifacts true and an open PR, ship creates one dedicated complement commit (only active-delivery artifacts), pushes it to the PR head branch, and it lands before review convergence', async (t) => {
  const env = setupDeliveryRepo(t, { ignored: false, scmProvider: 'github', pushDelivery: true, codeReview: true });
  const marker = {};
  const executor = hybridShipExecutor(env.dir, env.bare, env.head, 'master', marker);

  const report = await sdwShipPr.runShipPr({
    projectRoot: env.dir,
    config: env.config,
    head: env.head,
    base: 'master',
    runId: env.runId,
    specSlug: env.slug,
    spec: env.slug,
    maxIterations: 1,
    pollIntervalMs: 0
  }, executor);

  assert.equal(report.success, true, `delivery succeeds: ${JSON.stringify(report.error || null)}`);
  assert.ok(report.pullRequest && String(report.pullRequest.number) === '42',
    `open PR #42 is reused: ${JSON.stringify(report.pullRequest)}`);

  const headSha = assertArtifactCommitReport(report, { dir: env.dir, expectedArtifacts: env.expectedArtifacts, mode: 'remote', pushed: true });

  assert.deepEqual(headFiles(env.dir), env.expectedArtifacts,
    'complement commit contains exactly the active-delivery state artifacts and nothing else');
  assert.match(git(env.dir, 'log -1 --pretty=%s HEAD').trim(), /state artifacts/i,
    'complement commit subject names the state-artifact delivery');
  assert.equal(bareRef(env.bare, `refs/heads/${env.head}`), headSha,
    'complement commit is pushed to the PR head branch on origin');

  // Feature-branch commits before the complement only: the master baseline
  // deliberately tracks one state artifact as a fixture and is out of scope.
  const priorCommits = git(env.dir, 'rev-list master..HEAD~1').split('\n').map(s => s.trim()).filter(Boolean);
  const priorFiles = priorCommits.flatMap(sha =>
    git(env.dir, `show --name-only --pretty=format: ${sha}`).split('\n').map(s => s.trim()).filter(Boolean));
  assert.ok(!priorFiles.some(f => f === '.sdw/state' || f.startsWith('.sdw/state/')),
    `implementation commits stay state-free: ${priorFiles.filter(f => f.startsWith('.sdw/state')).join(', ')}`);

  assert.ok(marker.seen, 'review convergence ran (pr checks / reviewThreads observed)');
  assert.ok(marker.headTree.includes(`.sdw/state/${env.slug}/${env.runId}/evidence.json`),
    'complement commit already sits on HEAD when convergence starts');
  assert.equal(marker.bareHeadRef, headSha,
    'complement commit is already pushed to origin when convergence starts');
});

test('AC7: with includeStateArtifacts true and no PR in a real run, ship creates the complement commit locally on the feature branch without pushing or creating a PR', async (t) => {
  const env = setupDeliveryRepo(t, { ignored: false, scmProvider: 'none', pushDelivery: false, codeReview: false });
  const beforeBare = bareRef(env.bare, `refs/heads/${env.head}`);
  assert.equal(beforeBare, env.implSha, 'setup: origin feature ref starts at the implementation commit');

  const report = await sdwShipPr.runShipPr({
    projectRoot: env.dir,
    config: env.config,
    head: env.head,
    base: 'master',
    runId: env.runId,
    specSlug: env.slug,
    spec: env.slug,
    maxIterations: 1,
    pollIntervalMs: 0
  });

  assert.equal(report.success, true, `delivery succeeds: ${JSON.stringify(report.error || null)}`);
  assert.equal(report.pullRequest, null, 'no pull request is created in the no-PR fallback');
  assert.equal(report.shipStatus, 'delivered_local', 'ship reports the local delivery status');

  const headSha = assertArtifactCommitReport(report, { dir: env.dir, expectedArtifacts: env.expectedArtifacts, mode: 'local', pushed: false });
  assert.notEqual(headSha, env.implSha, 'a new local complement commit exists on the feature branch');
  assert.deepEqual(headFiles(env.dir), env.expectedArtifacts,
    'local complement commit contains exactly the active-delivery state artifacts');
  assert.match(git(env.dir, 'log -1 --pretty=%s HEAD').trim(), /state artifacts/i,
    'local complement commit subject names the state-artifact delivery');
  assert.equal(bareRef(env.bare, `refs/heads/${env.head}`), beforeBare,
    'origin feature ref is unchanged: the local complement commit is not pushed');
  assert.equal(git(env.dir, 'rev-list --count master..HEAD').trim(), '2',
    'feature branch carries exactly the implementation commit plus the local complement commit');
});

test('AC8: with includeStateArtifacts true and state artifacts ignored by .gitignore, ship force-adds them into the complement commit without modifying .gitignore', async (t) => {
  const env = setupDeliveryRepo(t, { ignored: true, scmProvider: 'none', pushDelivery: false, codeReview: false });
  const ignoredProbe = spawnSync('git', ['check-ignore', '-q', `.sdw/state/${env.slug}/${env.runId}/evidence.json`], { cwd: env.dir });
  assert.equal(ignoredProbe.status, 0, 'setup: the evidence artifact really is gitignored before ship runs');

  const report = await sdwShipPr.runShipPr({
    projectRoot: env.dir,
    config: env.config,
    head: env.head,
    base: 'master',
    runId: env.runId,
    specSlug: env.slug,
    spec: env.slug,
    maxIterations: 1,
    pollIntervalMs: 0
  });

  assert.equal(report.success, true, `delivery succeeds: ${JSON.stringify(report.error || null)}`);
  assertArtifactCommitReport(report, { dir: env.dir, expectedArtifacts: env.expectedArtifacts, mode: 'local', pushed: false });
  assert.deepEqual(headFiles(env.dir), env.expectedArtifacts,
    'force-added complement commit contains exactly the active-delivery artifacts, ignored ones included');
  for (const rel of env.expectedArtifacts) {
    assert.ok(headTree(env.dir).includes(rel), `HEAD tree contains the force-added artifact ${rel}`);
  }
  assert.equal(fs.readFileSync(path.join(env.dir, '.gitignore'), 'utf8'), env.gitignoreContent,
    '.gitignore is byte-identical after ship: artifacts were force-added, never un-ignored');
});

// ------------------------------------------------------- AC9 / AC10 / AC11
// AC9: only active run/spec artifacts; transient, unrelated historical,
// sandbox, and worktree paths excluded. AC10: dry-run / sandbox /
// already-merged / no-artifacts skip with a recorded reason (dry-run writes
// nothing). AC11: complement commit/push failure records artifactCommit.ok
// false and leaves the delivery result unchanged.

function ac9WriteFile(root, rel, content) {
  const full = path.join(root, ...rel.split('/'));
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
  return full;
}

function ac9SnapshotTree(dir) {
  const out = [];
  const walkLocal = (cur, relBase) => {
    let entries = [];
    try { entries = fs.readdirSync(cur, { withFileTypes: true }); } catch (e) { return; }
    for (const ent of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const rel = relBase ? `${relBase}/${ent.name}` : ent.name;
      if (rel === '.git' || rel.startsWith('.git/')) continue;
      if (ent.isDirectory()) walkLocal(path.join(cur, ent.name), rel);
      else if (ent.isFile()) out.push(`${rel}=${fs.readFileSync(path.join(cur, ent.name), 'utf8')}`);
    }
  };
  walkLocal(dir, '');
  return out;
}

test('AC9: collectStateArtifacts returns exactly the active run/spec artifacts and excludes transient, unrelated historical, sandbox, worktree, and sibling-prefix paths (read-only inputs, repeated collects identical)', (t) => {
  const dir = makeTemp(t, 'sdw-00223-ac9-resolver-');
  const slug = '00223-test-spec';
  const runId = 'run-1';
  const config = { stateDir: '{projectRoot}/.sdw/state' };

  const expected = [
    `.sdw/state/${slug}.gate-record.json`,
    `.sdw/state/${slug}/${runId}/evidence.json`,
    `.sdw/state/${slug}/${runId}/nested/judge.json`,
    `.sdw/state/${slug}/${runId}/task.prompt.md`,
    `.sdw/state/${runId}.state.json`,
    `.sdw/state/ship-pr-${runId}.log`
  ];

  // Active-delivery artifacts.
  ac9WriteFile(dir, `.sdw/state/${runId}.state.json`, JSON.stringify({ runId, specSlug: slug }));
  ac9WriteFile(dir, `.sdw/state/${slug}/${runId}/evidence.json`, '{"ok":true}\n');
  ac9WriteFile(dir, `.sdw/state/${slug}/${runId}/nested/judge.json`, '{"score":9}\n');
  ac9WriteFile(dir, `.sdw/state/${slug}/${runId}/task.prompt.md`, 'prompt\n');
  ac9WriteFile(dir, `.sdw/state/${slug}.gate-record.json`, '{"gate":"record"}\n');
  ac9WriteFile(dir, `.sdw/state/ship-pr-${runId}.log`, 'ship log\n');

  // Transient files inside the active run directory.
  for (const name of ['scratch.tmp', 'lock.lock', 'edit.swp', 'edit.swo', 'backup~', '.DS_Store']) {
    ac9WriteFile(dir, `.sdw/state/${slug}/${runId}/${name}`, 'transient\n');
  }
  // Unrelated historical runs/specs, batch + monitor leftovers, sibling prefixes.
  ac9WriteFile(dir, '.sdw/state/other-run.state.json', '{"runId":"other-run"}\n');
  ac9WriteFile(dir, `.sdw/state/${slug}/other-run/evidence.json`, 'stale\n');
  ac9WriteFile(dir, `.sdw/state/${slug}/run-11/evidence.json`, 'prefix-sibling run\n');
  ac9WriteFile(dir, `.sdw/state/${slug}/run-1-extra/evidence.json`, 'suffix-sibling run\n');
  ac9WriteFile(dir, '.sdw/state/other-spec/run-1/evidence.json', 'same runId, other spec\n');
  ac9WriteFile(dir, '.sdw/state/other-spec.gate-record.json', 'other spec gate\n');
  ac9WriteFile(dir, '.sdw/state/ship-pr-other-run.log', 'other ship log\n');
  ac9WriteFile(dir, '.sdw/state/batch-999.json', 'batch manifest\n');
  ac9WriteFile(dir, '.sdw/state/code-review.report.md', 'unscoped report\n');
  ac9WriteFile(dir, `.sdw/state/${slug}2/${runId}/evidence.json`, 'spec prefix sibling\n');
  ac9WriteFile(dir, `.sdw/state/${slug}2.gate-record.json`, 'spec prefix sibling gate\n');
  // Sandbox / worktree / state-sibling paths.
  ac9WriteFile(dir, '.sdw/state/sandbox/junk.txt', 'sandbox\n');
  ac9WriteFile(dir, '.sdw/state/worktrees/wt/state.json', 'worktree state\n');
  ac9WriteFile(dir, '.sdw/sandbox/junk.txt', 'sandbox\n');
  ac9WriteFile(dir, '.sdw/worktrees/wt/file.txt', 'worktree\n');
  ac9WriteFile(dir, '.sdw/stateful/keep.js', 'sibling of stateDir\n');

  const before = ac9SnapshotTree(dir);
  for (const attempt of ['first', 'second']) {
    const collected = sdwShipPr.collectStateArtifacts(dir, { runId, specSlug: slug, config });
    assert.deepEqual(collected, [...expected].sort(),
      `${attempt}: resolver returns exactly the active run/spec artifacts, sorted`);
    for (const forbidden of ['scratch.tmp', 'lock.lock', 'edit.swp', 'edit.swo', 'backup~', '.DS_Store',
      'other-run', 'run-11', 'run-1-extra', 'other-spec', 'batch-999', 'code-review.report.md',
      'sandbox', 'worktrees', 'stateful']) {
      assert.ok(!collected.some(f => f.includes(forbidden)),
        `${attempt}: collected set contains no "${forbidden}" path: ${collected.join(', ')}`);
    }
  }
  assert.deepEqual(ac9SnapshotTree(dir), before,
    'resolver is read-only: repeated collects create, modify, and delete nothing');
});

test('AC9 sequence: legacy run state predating the specSlug option still resolves its spec directory; traversal escapes never resolve into the collected set; later snapshot changes are picked up', (t) => {
  const slug = '00223-test-spec';
  const config = { stateDir: '{projectRoot}/.sdw/state' };

  // Legacy record: specSlug lives only inside the run state file (no option,
  // no steps marker from a newer format).
  const legacy = makeTemp(t, 'sdw-00223-ac9-legacy-');
  ac9WriteFile(legacy, '.sdw/state/run-legacy.state.json', JSON.stringify({ runId: 'run-legacy', specSlug: slug }));
  ac9WriteFile(legacy, `.sdw/state/${slug}/run-legacy/evidence.json`, '{"legacy":true}\n');
  ac9WriteFile(legacy, `.sdw/state/${slug}.gate-record.json`, '{}\n');
  ac9WriteFile(legacy, '.sdw/state/ship-pr-run-legacy.log', 'legacy log\n');
  const legacyExpected = [
    `.sdw/state/${slug}.gate-record.json`,
    `.sdw/state/${slug}/run-legacy/evidence.json`,
    '.sdw/state/run-legacy.state.json',
    '.sdw/state/ship-pr-run-legacy.log'
  ].sort();
  assert.deepEqual(
    sdwShipPr.collectStateArtifacts(legacy, { runId: 'run-legacy', config }),
    legacyExpected,
    'legacy run state (specSlug only in the file) resolves exactly its active artifacts');

  // Snapshot semantics on repeated collects: a newly written active artifact
  // appears, a removed one drops out, decoys never enter.
  ac9WriteFile(legacy, `.sdw/state/${slug}/run-legacy/late.json`, '{"late":true}\n');
  ac9WriteFile(legacy, `.sdw/state/${slug}/run-legacy/late.tmp`, 'transient\n');
  const withLate = sdwShipPr.collectStateArtifacts(legacy, { runId: 'run-legacy', config });
  assert.ok(withLate.includes(`.sdw/state/${slug}/run-legacy/late.json`),
    'second collect sees the artifact written after the first collect');
  assert.ok(!withLate.some(f => f.endsWith('.tmp')), 'second collect still excludes transient files');
  fs.rmSync(path.join(legacy, '.sdw', 'state', `${slug}.gate-record.json`));
  assert.ok(!sdwShipPr.collectStateArtifacts(legacy, { runId: 'run-legacy', config })
    .includes(`.sdw/state/${slug}.gate-record.json`),
    'third collect drops the removed gate record (snapshot at collect time)');

  // Traversal: specSlug escaping the stateDir must not pull in outside files.
  const root = makeTemp(t, 'sdw-00223-ac9-traversal-');
  const proj = path.join(root, 'proj');
  fs.mkdirSync(path.join(proj, '.sdw', 'state'), { recursive: true });
  ac9WriteFile(root, 'outside/run-1/evil.json', 'outside\n');
  ac9WriteFile(proj, '.sdw/state/run-1.state.json', JSON.stringify({ runId: 'run-1' }));
  ac9WriteFile(proj, '.sdw/state/ship-pr-run-1.log', 'log\n');
  const traversed = sdwShipPr.collectStateArtifacts(proj,
    { runId: 'run-1', specSlug: '../outside', config });
  assert.deepEqual(traversed,
    ['.sdw/state/run-1.state.json', '.sdw/state/ship-pr-run-1.log'],
    `traversal specSlug collects only in-tree active files: ${traversed.join(', ')}`);
  assert.ok(traversed.every(f => f.startsWith('.sdw/state/') && !f.includes('..')),
    'every collected path stays under the resolved stateDir with no traversal segment');
});

test('AC10: commitStateArtifactsComplement skips dry-run and sandbox with exact recorded reasons and no writes, then a real run commits; an empty repo records no-artifacts', (t) => {
  const dir = makeTemp(t, 'sdw-00223-ac10-actuator-');
  initGitRepo(dir);
  const slug = '00223-test-spec';
  const runId = 'run-1';
  const config = { stateDir: '{projectRoot}/.sdw/state' };
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'base\n', 'utf8');
  git(dir, 'add -A');
  git(dir, 'commit -qm baseline');
  const implSha = git(dir, 'rev-parse HEAD').trim();

  ac9WriteFile(dir, `.sdw/state/${runId}.state.json`, JSON.stringify({ runId, specSlug: slug }));
  ac9WriteFile(dir, `.sdw/state/${slug}/${runId}/evidence.json`, '{"ok":true}\n');
  const expectedFiles = [`.sdw/state/${slug}/${runId}/evidence.json`, `.sdw/state/${runId}.state.json`].sort();
  const baseOpts = { runId, specSlug: slug, config, includeStateArtifacts: true, mode: 'local' };

  const dry = sdwShipPr.commitStateArtifactsComplement(null, dir, { ...baseOpts, dryRun: true });
  assert.deepEqual(dry, {
    ok: true, status: 'skipped', mode: 'local', commit: null, files: [],
    pushed: false, skippedReason: 'dry-run', error: null
  }, 'dry-run records the exact skipped shape with reason "dry-run"');
  assert.equal(git(dir, 'rev-parse HEAD').trim(), implSha, 'dry-run creates no commit');
  assert.equal(git(dir, 'diff --cached --name-only').trim(), '',
    'dry-run stages nothing (writes nothing)');

  const sandbox = sdwShipPr.commitStateArtifactsComplement(null, dir, { ...baseOpts, sandbox: true });
  assert.deepEqual(sandbox, {
    ok: true, status: 'skipped', mode: 'local', commit: null, files: [],
    pushed: false, skippedReason: 'sandbox', error: null
  }, 'sandbox records the exact skipped shape with reason "sandbox"');
  assert.equal(git(dir, 'rev-parse HEAD').trim(), implSha, 'sandbox creates no commit');
  assert.ok(statusPorcelain(dir).includes(`.sdw/state/${runId}.state.json`),
    'sandbox leaves the artifacts uncommitted in the working tree');

  const real = sdwShipPr.commitStateArtifactsComplement(null, dir, baseOpts);
  assert.equal(real.ok, true, `real run after the skips commits: ${real.error || ''}`);
  assert.equal(real.status, 'committed', 'real run after dry-run/sandbox skips commits (skips staged nothing)');
  assert.deepEqual([...real.files].sort(), expectedFiles, 'real run commits exactly the active artifacts');
  assert.notEqual(git(dir, 'rev-parse HEAD').trim(), implSha, 'real run advances HEAD with the complement commit');

  const emptyDir = makeTemp(t, 'sdw-00223-ac10-empty-');
  initGitRepo(emptyDir);
  fs.writeFileSync(path.join(emptyDir, 'impl.js'), 'base\n', 'utf8');
  git(emptyDir, 'add -A');
  git(emptyDir, 'commit -qm baseline');
  const emptyHead = git(emptyDir, 'rev-parse HEAD').trim();
  const none = sdwShipPr.commitStateArtifactsComplement(null, emptyDir, baseOpts);
  assert.deepEqual(none, {
    ok: true, status: 'skipped', mode: 'local', commit: null, files: [],
    pushed: false, skippedReason: 'no-artifacts', error: null
  }, 'no artifacts records the exact skipped shape with reason "no-artifacts"');
  assert.equal(git(emptyDir, 'rev-parse HEAD').trim(), emptyHead, 'no-artifacts run creates no commit');
});

test('AC10 e2e: runShipPr dry-run and sandbox record the exact skip reasons and create no complement commit', async (t) => {
  const dryEnv = setupDeliveryRepo(t, { ignored: false, scmProvider: 'none', pushDelivery: false, codeReview: false });
  const dryReport = await sdwShipPr.runShipPr({
    projectRoot: dryEnv.dir, config: dryEnv.config, head: dryEnv.head, base: 'master',
    runId: dryEnv.runId, specSlug: dryEnv.slug, spec: dryEnv.slug,
    dryRun: true, maxIterations: 1, pollIntervalMs: 0
  });
  assert.deepEqual(dryReport.artifactCommit, {
    ok: true, status: 'skipped', mode: 'local', commit: null, files: [],
    pushed: false, skippedReason: 'dry-run', error: null
  }, `dry-run ship records skippedReason "dry-run": ${JSON.stringify(dryReport.artifactCommit)}`);
  assert.equal(git(dryEnv.dir, 'rev-parse HEAD').trim(), dryEnv.implSha, 'dry-run ship HEAD is unchanged');
  assert.equal(git(dryEnv.dir, 'diff --cached --name-only').trim(), '', 'dry-run ship stages nothing');

  const sandboxEnv = setupDeliveryRepo(t, { ignored: false, scmProvider: 'none', pushDelivery: false, codeReview: false });
  const sandboxReport = await sdwShipPr.runShipPr({
    projectRoot: sandboxEnv.dir, config: sandboxEnv.config, head: sandboxEnv.head, base: 'master',
    runId: sandboxEnv.runId, specSlug: sandboxEnv.slug, spec: sandboxEnv.slug,
    sandbox: true, maxIterations: 1, pollIntervalMs: 0
  });
  assert.deepEqual(sandboxReport.artifactCommit, {
    ok: true, status: 'skipped', mode: 'local', commit: null, files: [],
    pushed: false, skippedReason: 'sandbox', error: null
  }, `sandbox ship records skippedReason "sandbox": ${JSON.stringify(sandboxReport.artifactCommit)}`);
  assert.equal(git(sandboxEnv.dir, 'rev-parse HEAD').trim(), sandboxEnv.implSha,
    'sandbox ship creates no complement commit');
});

test('AC10 e2e: runShipPr against an already-MERGED PR records skippedReason already-merged in the report and in persisted run state, and writes no commit', async (t) => {
  const env = setupDeliveryRepo(t, { ignored: false, scmProvider: 'github', pushDelivery: true, codeReview: false });
  const mergedRow = {
    number: 42,
    url: 'https://github.com/fake-owner/fake-repo/pull/42',
    title: 'Existing PR',
    state: 'MERGED',
    headRefName: env.head,
    baseRefName: 'master',
    headRefOid: env.implSha,
    mergedAt: '2026-12-23T00:00:00Z'
  };
  const real = (cmd) => execSync(cmd, { cwd: env.dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const executor = (cmd) => {
    const c = String(cmd);
    const isScmCli = /(^|\s)(gh|az)(\s|$)/.test(c) || c.includes('where gh') || c.includes('command -v gh');
    if (!isScmCli) return real(c);
    if (c.includes('where gh') || c.includes('command -v gh')) return '/usr/bin/gh';
    if (c.includes('gh auth status')) return 'Logged in to github.com';
    if (c.includes('--state open')) return '[]';
    if (c.includes('--state all')) return JSON.stringify([mergedRow]);
    if (c.includes('gh pr list')) return '[]';
    if (c.includes('gh pr view') && c.includes('--json body')) return JSON.stringify({ body: 'Initial PR Body' });
    if (c.includes('gh pr view')) return JSON.stringify(mergedRow);
    if (c.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    return '{}';
  };

  const report = await sdwShipPr.runShipPr({
    projectRoot: env.dir, config: env.config, head: env.head, base: 'master',
    runId: env.runId, specSlug: env.slug, spec: env.slug,
    maxIterations: 1, pollIntervalMs: 0
  }, executor);

  assert.equal(report.success, true, `already-merged delivery reports success: ${JSON.stringify(report.error || null)}`);
  assert.equal(report.mergedPrObserved, true, 'the MERGED observation drives the early exit');
  assert.deepEqual(report.artifactCommit, {
    ok: true, status: 'skipped', mode: 'remote', commit: null, files: [],
    pushed: false, skippedReason: 'already-merged', error: null
  }, `already-merged records skippedReason "already-merged": ${JSON.stringify(report.artifactCommit)}`);
  assert.equal(git(env.dir, 'rev-parse HEAD').trim(), env.implSha,
    'already-merged creates no local complement commit (HEAD unchanged)');
  const persisted = readJson(path.join(env.dir, '.sdw', 'state', `${env.runId}.state.json`));
  const persistedArtifact = persisted.steps && persisted.steps[8] && persisted.steps[8].output
    ? persisted.steps[8].output.artifactCommit : null;
  assert.ok(persistedArtifact && persistedArtifact.skippedReason === 'already-merged',
    `persisted steps[8].output.artifactCommit carries the same skip reason: ${JSON.stringify(persistedArtifact)}`);
});

test('AC11 e2e: a forced complement commit failure records artifactCommit.ok false with the exact error, leaves delivery successful and HEAD unchanged, and a retry recovers', async (t) => {
  const env = setupDeliveryRepo(t, { ignored: false, scmProvider: 'none', pushDelivery: false, codeReview: false });
  const real = (cmd) => execSync(cmd, { cwd: env.dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const failingExecutor = (cmd) => {
    const c = String(cmd);
    if (c.includes('git commit') && c.includes('state artifacts')) {
      throw new Error('forced complement commit failure (AC11)');
    }
    return real(c);
  };
  const shipArgs = {
    projectRoot: env.dir, config: env.config, head: env.head, base: 'master',
    runId: env.runId, specSlug: env.slug, spec: env.slug,
    maxIterations: 1, pollIntervalMs: 0
  };

  const failed = await sdwShipPr.runShipPr(shipArgs, failingExecutor);
  assert.equal(failed.success, true,
    `delivery result is unchanged by the artifact failure: ${JSON.stringify(failed.error || null)}`);
  assert.equal(failed.shipStatus, 'delivered_local', 'delivery status is unchanged by the artifact failure');
  assert.ok(failed.artifactCommit && typeof failed.artifactCommit === 'object',
    `failure is recorded in artifactCommit: ${JSON.stringify(failed.artifactCommit)}`);
  assert.equal(failed.artifactCommit.ok, false, 'artifactCommit.ok is exactly false on complement failure');
  assert.equal(failed.artifactCommit.status, 'failed', 'artifactCommit.status is exactly "failed"');
  assert.equal(failed.artifactCommit.commit, null, 'failed artifactCommit records no commit');
  assert.equal(failed.artifactCommit.pushed, false, 'failed artifactCommit records pushed exactly false');
  assert.match(String(failed.artifactCommit.error || ''), /forced complement commit failure \(AC11\)/,
    'artifactCommit.error names the forced commit failure exactly');
  assert.deepEqual([...(failed.artifactCommit.files || [])].sort(), env.expectedArtifacts,
    'failed artifactCommit still lists the artifacts it attempted');
  assert.equal(git(env.dir, 'rev-parse HEAD').trim(), env.implSha,
    'failed complement commit leaves HEAD at the implementation commit');

  const retried = await sdwShipPr.runShipPr(shipArgs, real);
  assert.equal(retried.success, true, `retry delivery succeeds: ${JSON.stringify(retried.error || null)}`);
  assert.equal(retried.artifactCommit.ok, true, 'retry records artifactCommit.ok exactly true');
  assert.equal(retried.artifactCommit.status, 'committed', 'retry commits the complement');
  assert.notEqual(git(env.dir, 'rev-parse HEAD').trim(), env.implSha,
    'retry after the recorded failure completes the complement commit');
  assert.deepEqual(headFiles(env.dir), env.expectedArtifacts,
    'retry complement commit contains exactly the active-delivery artifacts');
});

test('AC11 e2e: a forced complement push failure records artifactCommit.ok false with the exact error and leaves the delivery result unchanged (local commit kept, origin untouched)', async (t) => {
  const env = setupDeliveryRepo(t, { ignored: false, scmProvider: 'github', pushDelivery: true, codeReview: true });
  const implBareRef = bareRef(env.bare, `refs/heads/${env.head}`);
  assert.equal(implBareRef, env.implSha, 'setup: origin feature ref starts at the implementation commit');
  const marker = {};
  const hybrid = hybridShipExecutor(env.dir, env.bare, env.head, 'master', marker);
  const executor = (cmd) => {
    const c = String(cmd);
    if (c.includes('git push')) {
      const subject = git(env.dir, 'log -1 --pretty=%s HEAD').trim();
      if (/state artifacts/i.test(subject)) {
        throw new Error('forced complement push failure (AC11)');
      }
    }
    return hybrid(c);
  };

  const report = await sdwShipPr.runShipPr({
    projectRoot: env.dir, config: env.config, head: env.head, base: 'master',
    runId: env.runId, specSlug: env.slug, spec: env.slug,
    maxIterations: 1, pollIntervalMs: 0
  }, executor);

  assert.equal(report.success, true,
    `delivery result is unchanged by the push failure: ${JSON.stringify(report.error || null)}`);
  assert.ok(report.pullRequest && String(report.pullRequest.number) === '42',
    `delivery PR is unchanged: ${JSON.stringify(report.pullRequest)}`);
  assert.ok(report.artifactCommit && typeof report.artifactCommit === 'object',
    `push failure is recorded in artifactCommit: ${JSON.stringify(report.artifactCommit)}`);
  assert.equal(report.artifactCommit.ok, false, 'artifactCommit.ok is exactly false on push failure');
  assert.equal(report.artifactCommit.status, 'failed', 'artifactCommit.status is exactly "failed"');
  assert.equal(report.artifactCommit.pushed, false, 'artifactCommit.pushed is exactly false on push failure');
  assert.match(String(report.artifactCommit.error || ''), /forced complement push failure \(AC11\)/,
    'artifactCommit.error names the forced push failure exactly');
  assert.deepEqual([...(report.artifactCommit.files || [])].sort(), env.expectedArtifacts,
    'failed artifactCommit lists the artifacts whose push failed');
  assert.equal(bareRef(env.bare, `refs/heads/${env.head}`), implBareRef,
    'failed push leaves the origin PR head branch untouched');
  assert.deepEqual(headFiles(env.dir), env.expectedArtifacts,
    'the local complement commit landed before the failed push and contains exactly the active artifacts');
});

// ------------------------------------------------------- AC12 / AC13 / AC14
// AC12: reviewing a head that already contains the complement commit, the
// resolved stateDir paths are excluded from SDW-owned code-review, judge,
// and fixer diffs and marked out of review scope in the PR body.
// AC13: with a custom stateDir, collection, filtering, and review exclusion
// resolve against the expanded configured path, not the .sdw/state literal.
// AC14: while includeStateArtifacts is absent, existing delivery, ship, and
// commit behavior is preserved exactly (no complement commit, no PR-body
// state-artifact note, HEAD and dirty selection unchanged).

const AC12_SLUG = '00223-test-spec';
const AC12_RUN = 'run-1';
const AC12_MARKER = 'STATE_ARTIFACT_MARKER_00223';

function ac12Write(dir, rel, content) {
  const full = path.join(dir, ...rel.split('/'));
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

// Temp repo whose feature head already contains a complement-style commit:
// implementation files plus state artifacts under the configured stateDir.
// Returns the exact expected reviewable (non-state) file set.
function ac12SetupRepo(t, { stateRel = '.sdw/state', siblingRel = '.sdw/stateful/keep.js', include = true, writeConfig = true } = {}) {
  const dir = makeTemp(t, 'sdw-00223-ac12-');
  initGitRepo(dir);
  if (writeConfig) writeRepoConfig(dir, { include, stateRel });
  ac12Write(dir, 'src/impl.js', 'base\n');
  git(dir, 'add -A');
  git(dir, 'commit -qm baseline');
  const baseSha = git(dir, 'rev-parse HEAD').trim();
  git(dir, 'switch -qc feature/review-scope');

  ac12Write(dir, 'src/impl.js', 'implementation change\ndebugger;\n');
  ac12Write(dir, 'src/new.js', 'new implementation file\n');
  ac12Write(dir, `${stateRel}/${AC12_SLUG}/${AC12_RUN}/evidence.json`,
    JSON.stringify({ marker: AC12_MARKER, note: 'debugger;' }) + '\n');
  ac12Write(dir, `${stateRel}/${AC12_RUN}.state.json`,
    JSON.stringify({ runId: AC12_RUN, specSlug: AC12_SLUG, marker: AC12_MARKER }) + '\n');
  ac12Write(dir, siblingRel, 'sibling-prefix implementation file\ndebugger;\n');
  git(dir, 'add -A');
  git(dir, 'commit -qm "feat: implementation plus complement"');

  const stateFiles = [
    `${stateRel}/${AC12_SLUG}/${AC12_RUN}/evidence.json`,
    `${stateRel}/${AC12_RUN}.state.json`
  ];
  const implFiles = ['src/impl.js', 'src/new.js', siblingRel].sort();
  return { dir, baseSha, stateRel, stateFiles, implFiles };
}

function ac12PrBody(dir, config, files) {
  return sdwShipPr.buildPrBody({
    projectRoot: dir,
    specSlug: AC12_SLUG,
    specTitle: 'State artifacts delivery',
    head: 'feature/review-scope',
    base: 'master',
    commits: [{ short: 'abc1234', subject: 'feat: implementation plus complement', author: 'Test', date: '2026-12-23' }],
    files,
    config,
    issueLink: null
  });
}

test('AC12: code-review and judge diffs on a head containing the complement commit exclude resolved stateDir paths exactly, keep implementation and sibling paths, stay read-only, and hold across repeated calls and a later worktree change', (t) => {
  const env = ac12SetupRepo(t, {});
  const config = { stateDir: '{projectRoot}/.sdw/state', includeStateArtifacts: true };
  const headTreeBefore = git(env.dir, 'ls-tree -r --name-only HEAD');

  for (const attempt of ['first', 'second']) {
    const changed = codeReview.getChangedFiles({ projectRoot: env.dir, base: env.baseSha, config });
    assert.deepEqual([...changed].sort(), env.implFiles,
      `${attempt}: getChangedFiles returns exactly the implementation files: ${changed.join(', ')}`);
    for (const rel of env.stateFiles) {
      assert.ok(!changed.includes(rel), `${attempt}: getChangedFiles excludes ${rel}`);
    }

    const raw = scoreEvaluator.collectRawDiff(env.dir, env.baseSha);
    assert.deepEqual([...raw.files].sort(), env.implFiles,
      `${attempt}: judge raw diff files are exactly the implementation files: ${raw.files.join(', ')}`);
    assert.ok(!raw.text.includes(AC12_MARKER),
      `${attempt}: judge raw diff text carries no state-artifact content`);
    for (const rel of env.stateFiles) {
      assert.ok(!raw.text.includes(rel), `${attempt}: judge raw diff text excludes ${rel}`);
    }

    const capped = scoreEvaluator.collectDiff(env.dir, env.baseSha);
    assert.deepEqual([...capped.files].sort(), env.implFiles,
      `${attempt}: capped judge diff files are exactly the implementation files`);
    assert.ok(!capped.text.includes(AC12_MARKER),
      `${attempt}: capped judge diff text carries no state-artifact content`);

    const touched = scoreEvaluator.getTouchedFiles(env.baseSha, env.dir);
    assert.deepEqual([...touched].sort(), env.implFiles,
      `${attempt}: judge touched files are exactly the implementation files: ${touched.join(', ')}`);
  }

  assert.equal(git(env.dir, 'ls-tree -r --name-only HEAD'), headTreeBefore,
    'review collection is read-only: repeated calls change no committed tree');
  assert.equal(statusPorcelain(env.dir).trim(), '',
    'review collection is read-only: repeated calls leave a clean working tree');

  // Failure-after-completion analogue: a later worktree change to an
  // implementation file still surfaces, while state paths stay excluded.
  ac12Write(env.dir, 'src/impl.js', 'implementation change after review\ndebugger;\n');
  ac12Write(env.dir, `${env.stateRel}/${AC12_SLUG}/${AC12_RUN}/evidence.json`,
    JSON.stringify({ marker: AC12_MARKER, note: 'changed after review' }) + '\n');
  const afterChange = codeReview.getChangedFiles({ projectRoot: env.dir, base: env.baseSha, config });
  assert.deepEqual([...afterChange].sort(), env.implFiles,
    `after later worktree edits, getChangedFiles still returns exactly: ${env.implFiles.join(', ')}`);
  const rawAfter = scoreEvaluator.collectRawDiff(env.dir, env.baseSha);
  assert.ok(!rawAfter.text.includes(AC12_MARKER),
    'after later worktree edits, judge diff still carries no state-artifact content');
  assert.deepEqual([...rawAfter.files].sort(), env.implFiles,
    'after later worktree edits, judge diff files remain exactly the implementation files');
});

test('AC12 legacy fallback: with no config file at all, code-review and judge diffs fall back to excluding the literal .sdw/state directory exactly', (t) => {
  const env = ac12SetupRepo(t, { writeConfig: false });
  const changed = codeReview.getChangedFiles({ projectRoot: env.dir, base: env.baseSha });
  assert.deepEqual([...changed].sort(), env.implFiles,
    `legacy no-config repo: getChangedFiles excludes literal .sdw/state exactly: ${changed.join(', ')}`);
  const raw = scoreEvaluator.collectRawDiff(env.dir, env.baseSha);
  assert.deepEqual([...raw.files].sort(), env.implFiles,
    'legacy no-config repo: judge diff excludes literal .sdw/state exactly');
  assert.ok(!raw.text.includes(AC12_MARKER),
    'legacy no-config repo: judge diff text carries no state-artifact content');
});

test('AC12: fixer sibling sweep never targets stateDir files on a complement head, but still hits implementation and sibling-prefix files with the exact token', (t) => {
  const dir = makeTemp(t, 'sdw-00223-ac12-fixer-');
  writeRepoConfig(dir, { include: true });
  ac12Write(dir, 'src/impl.js', 'debugger;\n');
  ac12Write(dir, '.sdw/stateful/keep.js', 'debugger;\n');
  ac12Write(dir, `.sdw/state/${AC12_SLUG}/${AC12_RUN}/evidence.js`, 'debugger;\n');
  ac12Write(dir, `.sdw/state/${AC12_RUN}.state.js`, 'debugger;\n');
  ac12Write(dir, '.sdw/sandbox/junk.js', 'debugger;\n');

  for (const attempt of ['first', 'second']) {
    const result = sdwFixer.grepSiblings(dir, 'no_debugger_statements');
    assert.deepEqual(result.hits.map(h => h.file).sort(), ['.sdw/stateful/keep.js', 'src/impl.js'],
      `${attempt}: fixer hits exactly the implementation files, never stateDir files: ${result.hits.map(h => h.file).join(', ')}`);
  }
});

test('AC12: PR body marks the resolved stateDir out of review scope when includeStateArtifacts is true (default stateDir)', (t) => {
  const env = ac12SetupRepo(t, {});
  const body = ac12PrBody(env.dir,
    { stateDir: '{projectRoot}/.sdw/state', includeStateArtifacts: true },
    [...env.implFiles, ...env.stateFiles]);
  assert.match(body, /## State artifacts/, 'PR body carries the State artifacts section');
  assert.ok(body.includes('.sdw/state'), 'PR body note names the resolved state directory .sdw/state');
  assert.match(body, /excluded from code review/i,
    'PR body note marks state artifacts excluded from code review');
  assert.match(body, /data/i, 'PR body note states state artifacts are data');
  assert.match(body, /## Summary/, 'PR body keeps its existing Summary section');
});

test('AC13: custom stateDir drives code-review and judge exclusion against the expanded configured path, while literal .sdw/state files remain reviewable', (t) => {
  const env = ac12SetupRepo(t, {
    stateRel: 'custom/state',
    siblingRel: '.sdw/state/ordinary.js'
  });
  const config = { stateDir: '{projectRoot}/custom/state', includeStateArtifacts: true };

  for (const attempt of ['first', 'second']) {
    const changed = codeReview.getChangedFiles({ projectRoot: env.dir, base: env.baseSha, config });
    assert.deepEqual([...changed].sort(), env.implFiles,
      `${attempt}: custom getChangedFiles returns exactly ${env.implFiles.join(', ')} (got ${changed.join(', ')})`);
    assert.ok(changed.includes('.sdw/state/ordinary.js'),
      `${attempt}: literal .sdw/state file is reviewable when stateDir is custom`);
    for (const rel of env.stateFiles) {
      assert.ok(!changed.includes(rel), `${attempt}: custom getChangedFiles excludes ${rel}`);
    }

    const raw = scoreEvaluator.collectRawDiff(env.dir, env.baseSha);
    assert.deepEqual([...raw.files].sort(), env.implFiles,
      `${attempt}: custom judge diff files are exactly the implementation files`);
    assert.ok(!raw.text.includes(AC12_MARKER),
      `${attempt}: custom judge diff text carries no state-artifact content`);

    const touched = scoreEvaluator.getTouchedFiles(env.baseSha, env.dir);
    assert.deepEqual([...touched].sort(), env.implFiles,
      `${attempt}: custom judge touched files are exactly the implementation files`);
  }
});

test('AC13: custom stateDir drives fixer skip logic and ship filtering against the expanded configured path, not the .sdw/state literal', (t) => {
  const dir = makeTemp(t, 'sdw-00223-ac13-fixer-');
  writeRepoConfig(dir, { include: true, stateRel: 'custom/state' });
  ac12Write(dir, 'src/impl.js', 'debugger;\n');
  ac12Write(dir, '.sdw/state/ordinary.js', 'debugger;\n');
  ac12Write(dir, 'custom/state/run-1/evidence.js', 'debugger;\n');
  ac12Write(dir, 'custom/stateful/keep.js', 'debugger;\n');

  const result = sdwFixer.grepSiblings(dir, 'no_debugger_statements');
  assert.deepEqual(result.hits.map(h => h.file).sort(),
    ['.sdw/state/ordinary.js', 'custom/stateful/keep.js', 'src/impl.js'],
    `fixer with custom stateDir hits exactly the non-state files: ${result.hits.map(h => h.file).join(', ')}`);
  assert.ok(!result.hits.some(h => h.file.startsWith('custom/state/')),
    'fixer never targets files under the resolved custom stateDir');

  const status = ' M src/impl.js\n?? custom/state/run-1/evidence.json\n?? .sdw/state/ordinary.js\n';
  const sel = sdwShipPr.selectDirtyFiles(status, shipOptions(REPO_ROOT, {
    include: true,
    stateRel: 'custom/state',
    approved: ['src/impl.js', 'custom/state/run-1/evidence.json', '.sdw/state/ordinary.js']
  }));
  assert.deepEqual(sel.selected.map(e => e.path), ['src/impl.js', '.sdw/state/ordinary.js'],
    'ship filtering with custom stateDir (true) selects exactly the non-custom-state paths');
  assert.deepEqual(sel.excluded.map(e => e.path), ['custom/state/run-1/evidence.json'],
    'ship filtering with custom stateDir (true) reports exactly the custom artifact excluded');
});

test('AC13: sdw-run delivery filters resolve a custom stateDir instead of hardcoding .sdw/state', (t) => {
  const dir = makeTemp(t, 'sdw-00223-ac13-sdurun-');
  initGitRepo(dir);
  writeRepoConfig(dir, { include: true, stateRel: 'custom/state' });
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.sdw', 'specs'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.sdw', 'state'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'base\n', 'utf8');
  fs.writeFileSync(path.join(dir, '.sdw', 'state', 'ordinary.js'), 'ordinary\n', 'utf8');
  fs.writeFileSync(path.join(dir, '.sdw', 'specs', 'index.specs.md'), '# index\n', 'utf8');
  writeJson(path.join(dir, 'custom', 'state', 'run-1.state.json'), { runId: 'run-1' });
  git(dir, 'add -A');
  git(dir, 'commit -qm baseline');

  const fakeState = { steps: { 4: { tasks: { 'task-1': { status: 'completed',
    filesChanged: ['src/impl.js', 'custom/state/run-1.state.json', 'custom/stateful/keep.js', '.sdw/state/ordinary.js'] } } } } };
  const collected = sdwRun.collectDeliveryFiles(dir, 'some-spec', fakeState);
  assert.ok(collected.includes('src/impl.js'), 'delivery collection keeps implementation file');
  assert.ok(collected.includes('custom/stateful/keep.js'), 'delivery collection keeps custom sibling-prefix file');
  assert.ok(collected.includes('.sdw/state/ordinary.js'), 'delivery collection keeps literal .sdw/state when stateDir is custom');
  assert.ok(!collected.includes('custom/state/run-1.state.json'),
    `delivery collection excludes the resolved custom stateDir artifact: ${collected.join(', ')}`);

  fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'delivery change\n', 'utf8');
  writeJson(path.join(dir, 'custom', 'state', 'run-1.state.json'), { runId: 'run-1', dirty: true });
  const status = sdwRun.getStatusFiles(dir);
  assert.ok(status.includes('src/impl.js'), 'status keeps the implementation change');
  assert.ok(!status.includes('custom/state/run-1.state.json'),
    `status excludes the resolved custom stateDir artifact: ${status.join(', ')}`);

  const res = sdwRun.stageAndCommitOnly(dir,
    ['src/impl.js', 'custom/state/run-1.state.json'], 'feat(custom): impl only');
  assert.equal(res.committed, true, 'delivery commit lands for the implementation file');
  assert.deepEqual(headFiles(dir), ['src/impl.js'],
    'delivery commit contains exactly the implementation file');
  assert.ok(statusPorcelain(dir).includes('custom/state/run-1.state.json'),
    'tracked custom-stateDir artifact remains uncommitted after delivery commit');
});

test('AC13: {skillsRoot} token expands to the configured skills root across review, fixer, ship, and delivery filters', (t) => {
  const dir = makeTemp(t, 'sdw-00223-ac13-skillsroot-');
  initGitRepo(dir);
  writeJson(path.join(dir, '.sdw', 'config.json'), {
    specsDir: '{projectRoot}/.sdw/specs',
    skillsRoot: '{projectRoot}/skills',
    stateDir: '{skillsRoot}/state',
    includeStateArtifacts: true
  });
  ac12Write(dir, 'src/impl.js', 'base\n');
  ac12Write(dir, 'skills/.keep', 'keep\n');
  git(dir, 'add -A');
  git(dir, 'commit -qm baseline');
  const baseSha = git(dir, 'rev-parse HEAD').trim();
  git(dir, 'switch -qc feature/skills-root-token');

  ac12Write(dir, 'src/impl.js', 'implementation change\ndebugger;\n');
  ac12Write(dir, 'skills/state/run-1/evidence.json', JSON.stringify({ marker: AC12_MARKER, note: 'debugger;' }) + '\n');
  ac12Write(dir, 'skills/state/run-1.state.json', JSON.stringify({ runId: 'run-1' }) + '\n');
  ac12Write(dir, 'skills/stateful/keep.js', 'debugger;\n');
  git(dir, 'add -A');
  git(dir, 'commit -qm "feat: state under skillsRoot token"');

  const expectedReviewable = ['skills/stateful/keep.js', 'src/impl.js'];
  const changed = codeReview.getChangedFiles({ projectRoot: dir, base: baseSha });
  assert.deepEqual([...changed].sort(), expectedReviewable,
    `skillsRoot token: getChangedFiles excludes skills/state and keeps sibling + impl: ${[...changed].sort().join(', ')}`);
  const raw = scoreEvaluator.collectRawDiff(dir, baseSha);
  assert.deepEqual([...raw.files].sort(), expectedReviewable,
    'skillsRoot token: judge diff files exclude skills/state');
  const touched = scoreEvaluator.getTouchedFiles(baseSha, dir);
  assert.deepEqual([...touched].sort(), expectedReviewable,
    'skillsRoot token: judge touched files exclude skills/state');
  const fixer = sdwFixer.grepSiblings(dir, 'no_debugger_statements');
  assert.deepEqual(fixer.hits.map(h => h.file).sort(), expectedReviewable,
    `skillsRoot token: fixer hits exclude skills/state: ${fixer.hits.map(h => h.file).join(', ')}`);

  const cfg = readJson(path.join(dir, '.sdw', 'config.json'));
  const sel = sdwShipPr.selectDirtyFiles(
    ' M src/impl.js\n?? skills/state/run-1/evidence.json\n?? skills/stateful/keep.js\n',
    { config: cfg, projectRoot: dir, approved: ['src/impl.js', 'skills/state/run-1/evidence.json', 'skills/stateful/keep.js'] });
  assert.deepEqual(sel.selected.map(e => e.path).sort(), expectedReviewable,
    'skillsRoot token: ship dirty selection excludes skills/state');
  assert.deepEqual(sel.excluded.map(e => e.path), ['skills/state/run-1/evidence.json'],
    'skillsRoot token: ship dirty selection reports the skills/state artifact excluded');

  const fakeState = { steps: { 4: { tasks: { 'task-1': { status: 'completed',
    filesChanged: ['src/impl.js', 'skills/state/run-1.state.json', 'skills/stateful/keep.js'] } } } } };
  const collected = sdwRun.collectDeliveryFiles(dir, 'some-spec', fakeState);
  assert.ok(collected.includes('src/impl.js'));
  assert.ok(collected.includes('skills/stateful/keep.js'));
  assert.ok(!collected.includes('skills/state/run-1.state.json'),
    `skillsRoot token: delivery collection excludes skills/state: ${collected.join(', ')}`);
});

test('AC13: collectStateArtifacts resolves collection against the expanded custom stateDir and ignores a decoy same-run tree under the default .sdw/state literal', (t) => {
  const dir = makeTemp(t, 'sdw-00223-ac13-collect-');
  const slug = AC12_SLUG;
  const runId = AC12_RUN;
  const config = { stateDir: '{projectRoot}/custom/state' };

  ac12Write(dir, `custom/state/${runId}.state.json`, JSON.stringify({ runId, specSlug: slug }));
  ac12Write(dir, `custom/state/${slug}/${runId}/evidence.json`, '{"ok":true}\n');
  ac12Write(dir, `custom/state/${slug}.gate-record.json`, '{}\n');
  ac12Write(dir, `custom/state/ship-pr-${runId}.log`, 'ship log\n');
  ac12Write(dir, `.sdw/state/${runId}.state.json`, JSON.stringify({ runId, specSlug: slug, decoy: true }));
  ac12Write(dir, `.sdw/state/${slug}/${runId}/evidence.json`, '{"decoy":true}\n');

  const expected = [
    `custom/state/${slug}.gate-record.json`,
    `custom/state/${slug}/${runId}/evidence.json`,
    `custom/state/${runId}.state.json`,
    `custom/state/ship-pr-${runId}.log`
  ].sort();
  for (const attempt of ['first', 'second']) {
    const collected = sdwShipPr.collectStateArtifacts(dir, { runId, specSlug: slug, config });
    assert.deepEqual(collected, expected,
      `${attempt}: collection returns exactly the custom-stateDir artifacts: ${collected.join(', ')}`);
    assert.ok(!collected.some(f => f.startsWith('.sdw/state/')),
      `${attempt}: collection never falls back to the .sdw/state literal`);
  }
});

test('AC13: PR body note names the expanded custom stateDir when includeStateArtifacts is true', (t) => {
  const env = ac12SetupRepo(t, { stateRel: 'custom/state', siblingRel: '.sdw/state/ordinary.js' });
  const body = ac12PrBody(env.dir,
    { stateDir: '{projectRoot}/custom/state', includeStateArtifacts: true },
    [...env.implFiles, ...env.stateFiles]);
  assert.match(body, /## State artifacts/, 'custom PR body carries the State artifacts section');
  assert.ok(body.includes('custom/state'),
    'custom PR body note names the expanded configured stateDir custom/state');
  assert.match(body, /excluded from code review/i,
    'custom PR body note marks state artifacts excluded from code review');
});

test('AC14: while includeStateArtifacts is absent or false, the PR body carries exactly no State artifacts section and keeps its existing sections', (t) => {
  const dir = makeTemp(t, 'sdw-00223-ac14-prbody-');
  const files = ['src/impl.js', '.sdw/state/run-1/evidence.json'];
  for (const [label, config] of [
    ['absent', { stateDir: '{projectRoot}/.sdw/state' }],
    ['false', { stateDir: '{projectRoot}/.sdw/state', includeStateArtifacts: false }]
  ]) {
    const body = ac12PrBody(dir, config, files);
    assert.doesNotMatch(body, /## State artifacts/,
      `${label}: PR body has exactly no State artifacts section (existing behavior preserved)`);
    assert.match(body, /## Summary/, `${label}: PR body keeps the existing Summary section`);
    assert.match(body, /- Files changed: 2/, `${label}: PR body keeps the existing files-changed count`);
    assert.match(body, /## Verification/, `${label}: PR body keeps the existing Verification section`);
  }
});

test('AC14 sequence: with includeStateArtifacts absent (legacy config), repeated ship runs preserve existing behavior exactly - delivery succeeds, HEAD stays at the implementation commit, and no complement commit is created', async (t) => {
  const env = setupDeliveryRepo(t, {
    ignored: false, scmProvider: 'none', pushDelivery: false, codeReview: false
  });
  // Legacy delivery predating the key: strip it from the passed config and
  // from the on-disk config ship reads, so the key is truly absent.
  delete env.config.includeStateArtifacts;
  writeJson(path.join(env.dir, '.sdw', 'config.json'), env.config);
  assert.ok(!Object.prototype.hasOwnProperty.call(env.config, 'includeStateArtifacts'),
    'setup: delivery config predates the includeStateArtifacts key entirely');
  assert.ok(!Object.prototype.hasOwnProperty.call(readJson(path.join(env.dir, '.sdw', 'config.json')), 'includeStateArtifacts'),
    'setup: on-disk delivery config predates the includeStateArtifacts key entirely');

  for (const attempt of ['first', 'second']) {
    const report = await sdwShipPr.runShipPr({
      projectRoot: env.dir, config: env.config, head: env.head, base: 'master',
      runId: env.runId, specSlug: env.slug, spec: env.slug,
      maxIterations: 1, pollIntervalMs: 0
    });
    assert.equal(report.success, true, `${attempt}: absent-key delivery succeeds: ${JSON.stringify(report.error || null)}`);
    assert.equal(report.shipStatus, 'delivered_local', `${attempt}: absent-key delivery keeps the existing local status`);
    assert.equal(git(env.dir, 'rev-parse HEAD').trim(), env.implSha,
      `${attempt}: absent key creates no complement commit (HEAD is exactly the implementation commit)`);
    assert.deepEqual(headFiles(env.dir), ['src/impl.js'],
      `${attempt}: absent key leaves the implementation commit as HEAD`);
    assert.ok(!report.artifactCommit || report.artifactCommit.status !== 'committed' || !report.artifactCommit.commit,
      `${attempt}: absent key records no committed artifactCommit: ${JSON.stringify(report.artifactCommit)}`);
    const tree = headTree(env.dir);
    for (const rel of env.expectedArtifacts) {
      if (rel === `.sdw/state/${env.slug}/${env.runId}/task.prompt.md`) continue; // tracked baseline fixture
      assert.ok(!tree.includes(rel), `${attempt}: absent key keeps ${rel} out of the PR head tree`);
    }
  }
});
