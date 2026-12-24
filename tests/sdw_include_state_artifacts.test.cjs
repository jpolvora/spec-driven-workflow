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

test('AC1: DEFAULT_SCHEMA and both config.schema.json copies declare boolean includeStateArtifacts default false, copies byte-identical', () => {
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
  assert.equal(readJson(path.join(REPO_ROOT, '.sdw', 'config.json')).includeStateArtifacts, false,
    'repo .sdw/config.json seeds includeStateArtifacts exactly false');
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
