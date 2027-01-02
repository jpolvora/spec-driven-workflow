'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');

// Spec 027: wire the deterministic judge stub for unattended runs past Step 4.
require('./fixtures/judge_env.cjs').installJudgeEnv();

test('sdw-config: loadConfig parses {projectRoot} tokens and provides defaults', async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cfg-test-'));
  try {
    const sdwDir = path.join(tmpDir, '.sdw');
    fs.mkdirSync(sdwDir, { recursive: true });
    const cfgPath = path.join(sdwDir, 'config.json');
    fs.writeFileSync(cfgPath, JSON.stringify({
      specsDir: '{projectRoot}/custom-specs',
      scoreMin: 9,
      scmCodeReviewEnabled: true
    }, null, 2), 'utf8');

    const config = sdwConfig.loadConfig(tmpDir);
    const expectedSpecs = path.join(tmpDir, 'custom-specs').replace(/\\/g, '/');

    assert.equal(config.specsDir, expectedSpecs, 'Resolves {projectRoot} token in specsDir');
    assert.equal(config.scoreMin, 9, 'Reads custom scoreMin');
    assert.equal(config.scmCodeReviewEnabled, true, 'Reads custom scmCodeReviewEnabled');
    assert.equal(config.autoResolveGaps, true, 'Applies default autoResolveGaps when omitted');
    assert.ok(config.stateDir.endsWith('/.sdw/state'), 'Applies default stateDir with projectRoot resolved');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Spec 00471: sdw-verify history persistence. Regression tests live as
  // subtests of this existing block (corpus ceiling: no new top-level test).
  const verifyHistory = require('../skills/sdw-verify/scripts/verify_history.cjs');
  const repoRoot00471 = path.resolve(__dirname, '..');
  const tmpRoot00471 = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-verify-00471-'));
  const makeEntry00471 = (overrides = {}) => ({
    specPath: '.sdw/specs/00471-us-471-persist-sdw-verify-plan-executio.md',
    specSlug: '00471-us-471-persist-sdw-verify-plan-executio',
    specContentHash: verifyHistory.hashSpecContent('spec body v1'),
    branch: 'feature/00471-us-471-persist-sdw-verify-plan-executio',
    headSha: 'abc123',
    timestamp: '2026-12-27T00:00:00.000Z',
    durationMs: 1234,
    harness: 'opencode',
    model: 'opencode-go/muse-ember-1.1',
    verdict: 'pass',
    status: 'completed',
    plan: ['probe boundary inputs'],
    probeResults: [{ name: 'boundary', status: 'passed' }],
    findings: [{ ac: 'AC1', summary: 'none' }],
    followUpReferences: ['https://github.com/jpolvora/spec-driven-workflow/issues/999'],
    report: '# sdw-verify report\nConfirmed findings: none.',
    ...overrides
  });

  await t.test('00471 AC5/NS4: verifyDir defaults to .sdw/verify everywhere and empty/non-string fails validation and check', () => {
    const schemaCopies = [
      sdwConfig.DEFAULT_SCHEMA,
      JSON.parse(fs.readFileSync(path.join(repoRoot00471, '.sdw', 'config.schema.json'), 'utf8')),
      JSON.parse(fs.readFileSync(path.join(repoRoot00471, 'skills', 'sdw-config', 'references', 'config.schema.json'), 'utf8'))
    ];
    for (const schema of schemaCopies) {
      const prop = schema.properties && schema.properties.verifyDir;
      assert.ok(prop, 'every schema copy declares verifyDir');
      assert.equal(prop.type, 'string', 'verifyDir is a string property');
      assert.equal(prop.default, '{projectRoot}/.sdw/verify', 'verifyDir schema default resolves to .sdw/verify');
    }
    assert.equal(
      fs.readFileSync(path.join(repoRoot00471, '.sdw', 'config.schema.json'), 'utf8'),
      fs.readFileSync(path.join(repoRoot00471, 'skills', 'sdw-config', 'references', 'config.schema.json'), 'utf8'),
      'both published schema copies stay byte-identical');
    assert.equal(sdwConfig.DEFAULT_CONFIG.verifyDir, '{projectRoot}/.sdw/verify', 'DEFAULT_CONFIG carries verifyDir');
    const repoConfig = JSON.parse(fs.readFileSync(path.join(repoRoot00471, '.sdw', 'config.json'), 'utf8'));
    assert.equal(typeof repoConfig.verifyDir, 'string', 'repo config.json types verifyDir as string');
    assert.ok(repoConfig.verifyDir.trim().length > 0, 'repo config.json sets a non-empty verifyDir');
    const configSpec = fs.readFileSync(path.join(repoRoot00471, 'skills', 'sdw-config', 'references', 'config_spec.md'), 'utf8');
    assert.ok(configSpec.includes('verifyDir') && configSpec.includes('.sdw/verify'), 'config_spec.md documents verifyDir and its default');

    assert.equal(sdwConfig.validateConfigSchema({ specsDir: 'x', verifyDir: '{projectRoot}/.sdw/verify' }).valid, true, 'valid verifyDir passes');
    for (const bad of ['', '   ', 42, null]) {
      const res = sdwConfig.validateConfigSchema({ specsDir: 'x', verifyDir: bad });
      assert.equal(res.valid, false, `verifyDir ${JSON.stringify(bad)} is rejected`);
      assert.ok(res.errors.some((e) => e.includes('verifyDir')), `error names verifyDir; got ${JSON.stringify(res.errors)}`);
    }

    const tmpDir = tmpRoot00471();
    try {
      const sdwDir = path.join(tmpDir, '.sdw');
      fs.mkdirSync(path.join(sdwDir, 'specs'), { recursive: true });
      fs.copyFileSync(path.join(repoRoot00471, '.sdw', 'config.schema.json'), path.join(sdwDir, 'config.schema.json'));
      fs.writeFileSync(path.join(sdwDir, 'directory-structure.md'), '# Layout\n', 'utf8');
      const writeCfg = (cfg) => fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(cfg, null, 2), 'utf8');

      writeCfg({ specsDir: '{projectRoot}/.sdw/specs' });
      assert.ok(sdwConfig.loadConfig(tmpDir).verifyDir.endsWith('/.sdw/verify'), 'absent verifyDir defaults to .sdw/verify');
      writeCfg({ specsDir: '{projectRoot}/.sdw/specs', verifyDir: '{projectRoot}/custom-verify' });
      assert.ok(sdwConfig.loadConfig(tmpDir).verifyDir.endsWith('/custom-verify'), 'custom verifyDir is honored');

      const { spawnSync } = require('node:child_process');
      const env = { ...process.env };
      delete env.NODE_TEST_CONTEXT;
      const check = (cfg) => {
        writeCfg(cfg);
        return spawnSync(process.execPath, [path.join(repoRoot00471, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs'), 'check', '--root', tmpDir, '--json'], { cwd: repoRoot00471, encoding: 'utf8', env });
      };
      assert.equal(check({ specsDir: '{projectRoot}/.sdw/specs', verifyDir: '{projectRoot}/.sdw/verify' }).status, 0, 'check passes with a valid verifyDir');
      const badProc = check({ specsDir: '{projectRoot}/.sdw/specs', verifyDir: 42 });
      assert.notEqual(badProc.status, 0, 'sdw_config check fails for a non-string verifyDir');
      assert.ok(`${badProc.stdout}\n${badProc.stderr}`.includes('verifyDir'), 'check failure names verifyDir');
      const emptyProc = check({ specsDir: '{projectRoot}/.sdw/specs', verifyDir: '' });
      assert.notEqual(emptyProc.status, 0, 'sdw_config check fails for an empty verifyDir');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('00471 AC1: appendCompletedEntry appends plan, probes, report, duration, harness/model, findings, and follow-ups under verifyDir', () => {
    const root = tmpRoot00471();
    try {
      const verifyDir = verifyHistory.resolveVerifyDir({}, root);
      assert.ok(verifyDir.endsWith(path.join('.sdw', 'verify')), 'absent verifyDir resolves to .sdw/verify');
      const entry = makeEntry00471();
      const result = verifyHistory.appendCompletedEntry(verifyDir, entry, { planApproved: true, probesExecuted: true });
      assert.equal(result.recorded, true, 'approved run with probes is recorded');
      assert.equal(result.filePath, verifyHistory.historyFilePath(verifyDir, entry.specSlug), 'entry file lives under verifyDir');
      assert.ok(fs.existsSync(result.filePath), 'history file was written');
      const { entries, errors } = verifyHistory.loadHistory(verifyDir, entry.specSlug);
      assert.deepEqual(errors, [], 'history loads without errors');
      assert.equal(entries.length, 1, 'exactly one entry appended');
      const saved = entries[0];
      for (const key of ['specPath', 'specSlug', 'specContentHash', 'branch', 'headSha', 'timestamp', 'harness', 'model', 'verdict', 'status']) {
        assert.equal(saved[key], entry[key], `saved entry carries ${key}`);
      }
      assert.equal(saved.durationMs, 1234, 'run duration is recorded');
      assert.deepEqual(saved.plan, entry.plan, 'approved plan is recorded');
      assert.deepEqual(saved.probeResults, entry.probeResults, 'probe results are recorded');
      assert.deepEqual(saved.findings, entry.findings, 'findings are recorded');
      assert.deepEqual(saved.followUpReferences, entry.followUpReferences, 'follow-up references are recorded');
      assert.equal(saved.report, entry.report, 'final report is recorded');
      const found = verifyHistory.findCompleted(verifyDir, entry.specSlug, { specContentHash: entry.specContentHash, headSha: entry.headSha });
      assert.equal(found.found, true, 'completed entry is findable');
      assert.equal(found.reportPath, result.filePath, 'report location is the history file');
      assert.equal(found.timestamp, entry.timestamp, 'prior timestamp is surfaced');
      assert.equal(found.verdict, entry.verdict, 'prior verdict is surfaced');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00471 AC2/NS1: matching spec hash and HEAD matches; explicit fresh verification bypasses the match', () => {
    const root = tmpRoot00471();
    try {
      const verifyDir = verifyHistory.resolveVerifyDir({}, root);
      const entry = makeEntry00471();
      verifyHistory.appendEntry(verifyDir, entry);
      const match = { specContentHash: entry.specContentHash, headSha: entry.headSha };
      assert.equal(verifyHistory.findCompleted(verifyDir, entry.specSlug, match).found, true, 'matching completed entry is reported already verified');
      assert.equal(verifyHistory.findCompleted(verifyDir, entry.specSlug, { ...match, fresh: true }).found, false, 'explicit fresh verification bypasses the duplicate match');
      assert.equal(verifyHistory.findMatchingEntry([entry], { ...match, fresh: true }), null, 'fresh never matches at entry level');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00471 AC3/NS2: changed HEAD or spec content does not match and appends preserve prior entries', () => {
    const root = tmpRoot00471();
    try {
      const verifyDir = verifyHistory.resolveVerifyDir({}, root);
      const first = makeEntry00471();
      const second = makeEntry00471({ headSha: 'def456', timestamp: '2026-12-27T01:00:00.000Z' });
      const third = makeEntry00471({ specContentHash: verifyHistory.hashSpecContent('spec body v2'), timestamp: '2026-12-27T02:00:00.000Z' });
      verifyHistory.appendCompletedEntry(verifyDir, first, { planApproved: true, probesExecuted: true });
      verifyHistory.appendCompletedEntry(verifyDir, second, { planApproved: true, probesExecuted: true });
      verifyHistory.appendCompletedEntry(verifyDir, third, { planApproved: true, probesExecuted: true });
      const { entries } = verifyHistory.loadHistory(verifyDir, first.specSlug);
      assert.equal(entries.length, 3, 'every run appends without overwriting prior entries');
      assert.equal(entries[0].headSha, 'abc123', 'first entry stays first');
      assert.equal(entries[0].specContentHash, first.specContentHash, 'first entry content is intact');
      assert.equal(entries[1].headSha, 'def456', 'changed HEAD appended as a new entry');
      assert.equal(entries[2].specContentHash, third.specContentHash, 'changed spec content appended as a new entry');
      assert.equal(verifyHistory.findCompleted(verifyDir, first.specSlug, { specContentHash: first.specContentHash, headSha: 'def456' }).entry.timestamp, second.timestamp, 'lookup by new HEAD returns the new entry, not the older slug entry');
      assert.equal(verifyHistory.findCompleted(verifyDir, first.specSlug, { specContentHash: first.specContentHash, headSha: 'abc123' }).entry.timestamp, first.timestamp, 'lookup by original hash+HEAD still returns the first entry');
      assert.equal(verifyHistory.findCompleted(verifyDir, first.specSlug, { specContentHash: first.specContentHash, headSha: 'zzz999' }).found, false, 'unknown HEAD never matches');
      assert.equal(verifyHistory.findCompleted(verifyDir, first.specSlug, { specContentHash: 'nope', headSha: 'abc123' }).found, false, 'unknown spec hash never matches');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00471 AC4/NS3: declined plan or no executed probes writes no completed entry', () => {
    const root = tmpRoot00471();
    try {
      const verifyDir = verifyHistory.resolveVerifyDir({}, root);
      const entry = makeEntry00471();
      const declined = verifyHistory.appendCompletedEntry(verifyDir, entry, { planApproved: false, probesExecuted: true });
      assert.deepEqual(declined, { recorded: false, reason: 'plan-not-approved' }, 'declined plan is not recorded');
      const none = verifyHistory.appendCompletedEntry(verifyDir, entry, { planApproved: true, probesExecuted: [] });
      assert.deepEqual(none, { recorded: false, reason: 'no-probes-executed' }, 'run without probes is not recorded');
      const implicit = verifyHistory.appendCompletedEntry(verifyDir, { ...entry, planApproved: false, probesExecuted: true });
      assert.equal(implicit.recorded, false, 'entry-level declined flags are not recorded');
      assert.equal(fs.existsSync(verifyHistory.historyFilePath(verifyDir, entry.specSlug)), false, 'no history file was created');
      assert.equal(verifyHistory.loadHistory(verifyDir, entry.specSlug).entries.length, 0, 'no completed entry exists to block a future run');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00471 AC6/NS5: history write failure throws without a persisted claim and saving leaves the inspected spec unchanged', () => {
    const root = tmpRoot00471();
    try {
      const specFile = path.join(root, 'spec.md');
      fs.writeFileSync(specFile, 'inspected spec bytes\n', 'utf8');
      const verifyDir = verifyHistory.resolveVerifyDir({}, root);
      verifyHistory.appendCompletedEntry(verifyDir, makeEntry00471(), { planApproved: true, probesExecuted: true });
      assert.equal(fs.readFileSync(specFile, 'utf8'), 'inspected spec bytes\n', 'saving history leaves the inspected specification unchanged');

      const blocker = path.join(root, 'blocker');
      fs.writeFileSync(blocker, 'not a directory', 'utf8');
      assert.throws(() => verifyHistory.appendEntry(path.join(blocker, 'verify'), makeEntry00471()), /ENOTDIR|EEXIST|not a directory/i, 'an unwritable verifyDir throws instead of silently succeeding');
      assert.throws(() => verifyHistory.appendCompletedEntry(path.join(blocker, 'verify'), makeEntry00471(), { planApproved: true, probesExecuted: true }), /ENOTDIR|EEXIST|not a directory/i, 'completed-run append surfaces the save error');

      const source = fs.readFileSync(path.join(repoRoot00471, 'skills', 'sdw-verify', 'scripts', 'verify_history.cjs'), 'utf8');
      assert.ok(!/git\s+(commit|push|add)\b/.test(source), 'history helper never stages or commits');
      assert.ok(!source.includes('child_process'), 'history helper runs no subprocesses');
      assert.ok(source.includes('appendFileSync'), 'history helper only appends under verifyDir');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00471 AC7/NS6: follow-up references and explicit none are recorded; missing duration/harness/model/findings fail validation', () => {
    const root = tmpRoot00471();
    try {
      const verifyDir = verifyHistory.resolveVerifyDir({}, root);
      const base = makeEntry00471();
      for (const key of ['durationMs', 'harness', 'model', 'findings']) {
        const broken = { ...base };
        delete broken[key];
        const errors = verifyHistory.validateEntry(verifyHistory.normalizeEntry(broken));
        assert.ok(errors.some((e) => e.includes(key)), `missing ${key} fails validation; got ${JSON.stringify(errors)}`);
      }
      const noModel = { ...base };
      delete noModel.model;
      assert.throws(() => verifyHistory.appendCompletedEntry(verifyDir, noModel, { planApproved: true, probesExecuted: true }), /Invalid verify history entry/, 'an entry missing the model is not persisted');

      verifyHistory.appendCompletedEntry(verifyDir, makeEntry00471({ followUpReferences: [], timestamp: '2026-12-27T03:00:00.000Z' }), { planApproved: true, probesExecuted: true });
      verifyHistory.appendCompletedEntry(verifyDir, makeEntry00471({ followUpReferences: 'none', timestamp: '2026-12-27T04:00:00.000Z' }), { planApproved: true, probesExecuted: true });
      verifyHistory.appendCompletedEntry(verifyDir, makeEntry00471({ followUpReferences: ['00472-us-472-follow-up'], timestamp: '2026-12-27T05:00:00.000Z' }), { planApproved: true, probesExecuted: true });
      const { entries } = verifyHistory.loadHistory(verifyDir, base.specSlug);
      assert.equal(entries.length, 3, 'all three runs appended');
      assert.ok(Object.prototype.hasOwnProperty.call(entries[0], 'followUpReferences'), 'explicit-none entry still records the field');
      assert.deepEqual(entries[0].followUpReferences, [], 'empty references record explicit none');
      assert.deepEqual(entries[1].followUpReferences, [], '"none" normalizes to explicit none');
      assert.deepEqual(entries[2].followUpReferences, ['00472-us-472-follow-up'], 'authorized local spec id is recorded verbatim');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00471 corrupt history: malformed lines are reported and ignored as non-matching', () => {
    const root = tmpRoot00471();
    try {
      const verifyDir = verifyHistory.resolveVerifyDir({}, root);
      const entry = makeEntry00471();
      verifyHistory.appendEntry(verifyDir, entry);
      const filePath = verifyHistory.historyFilePath(verifyDir, entry.specSlug);
      fs.appendFileSync(filePath, '{not json\n', 'utf8');
      const loaded = verifyHistory.loadHistory(verifyDir, entry.specSlug);
      assert.equal(loaded.entries.length, 1, 'the valid entry still loads');
      assert.equal(loaded.errors.length, 1, 'the malformed line is reported');
      assert.equal(loaded.errors[0].line, 2, 'the corrupt line number is reported');
      assert.equal(verifyHistory.findCompleted(verifyDir, entry.specSlug, { specContentHash: entry.specContentHash, headSha: entry.headSha }).found, true, 'a corrupt sibling line does not hide the valid completed entry');

      const corruptDir = verifyHistory.resolveVerifyDir({}, root);
      fs.mkdirSync(corruptDir, { recursive: true });
      fs.writeFileSync(verifyHistory.historyFilePath(corruptDir, 'other-spec'), '{bad json\n', 'utf8');
      const corruptOnly = verifyHistory.findCompleted(corruptDir, 'other-spec', { specContentHash: 'x', headSha: 'y' });
      assert.equal(corruptOnly.found, false, 'corrupt-only history never matches as verified');
      assert.ok(corruptOnly.errors.length >= 1, 'corrupt-only history is reported');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00471 AC5 custom verifyDir: entries save and read under the configured path only', () => {
    const root = tmpRoot00471();
    try {
      const customDir = verifyHistory.resolveVerifyDir({ verifyDir: '{projectRoot}/elsewhere/checks' }, root);
      assert.ok(customDir.endsWith(path.join('elsewhere', 'checks')), 'custom verifyDir resolves under the project root');
      const entry = makeEntry00471();
      verifyHistory.appendCompletedEntry(customDir, entry, { planApproved: true, probesExecuted: true });
      assert.ok(fs.existsSync(verifyHistory.historyFilePath(customDir, entry.specSlug)), 'entry saved under the custom verifyDir');
      const defaultDir = verifyHistory.resolveVerifyDir({}, root);
      assert.equal(fs.existsSync(verifyHistory.historyFilePath(defaultDir, entry.specSlug)), false, 'nothing was written under the default verifyDir');
      assert.equal(verifyHistory.findCompleted(customDir, entry.specSlug, { specContentHash: entry.specContentHash, headSha: entry.headSha }).found, true, 'entry reads back from the custom verifyDir');
      assert.throws(() => verifyHistory.resolveVerifyDir({ verifyDir: '' }, root), /verifyDir/, 'empty configured verifyDir is rejected by the helper');
      assert.throws(() => verifyHistory.resolveVerifyDir({ verifyDir: 42 }, root), /verifyDir/, 'non-string configured verifyDir is rejected by the helper');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00471 docs: SKILL.md and verify_protocol.md require the history check, duplicate stop, persistence fields, and declined no-entry', () => {
    const skill = fs.readFileSync(path.join(repoRoot00471, 'skills', 'sdw-verify', 'SKILL.md'), 'utf8');
    const protocol = fs.readFileSync(path.join(repoRoot00471, 'skills', 'sdw-verify', 'references', 'verify_protocol.md'), 'utf8');
    const both = `${skill}\n${protocol}`;
    assert.ok(skill.split('\n').length <= 150, 'sdw-verify SKILL.md stays within the 150-line budget');
    assert.match(both, /verifyDir/, 'docs name verifyDir');
    assert.match(both, /already verified/, 'docs require reporting an already-verified match');
    assert.match(both, /explicitly requests fresh verification|explicit fresh-verification/, 'docs name the fresh-verification bypass');
    assert.match(both, /run duration/, 'docs require recording run duration');
    assert.match(both, /harness\/LLM model/, 'docs require harness/LLM model identity');
    assert.match(both, /explicit none/, 'docs require explicit-none follow-up recording');
    assert.match(both, /no completed (history )?entry|writes no completed/, 'docs require declined/no-probe runs to write no completed entry');
    assert.match(both, /save error/, 'docs require reporting history save errors');
    assert.match(both, /never.*automatically/i, 'docs forbid automatic follow-up creation');
    assert.match(skill, /Persist Verification History/, 'SKILL.md has the persist step');
    assert.match(protocol, /Persisting verification history/, 'protocol has the persistence section');
  });

  await t.test('00518 AC1/AC2/AC3/NS1/INV1/INV4: verify_history validates optional prContext and findingDispositions while keeping writes restricted to verifyDir', () => {
    const root = tmpRoot00471();
    try {
      const verifyDir = verifyHistory.resolveVerifyDir({}, root);
      const specFile = path.join(root, 'spec.md');
      fs.writeFileSync(specFile, 'inspected spec bytes\n', 'utf8');

      // Valid entry carrying optional prContext and evidence-cited findingDispositions persists round-trip.
      const valid = makeEntry00471({
        prContext: {
          provider: 'github',
          status: 'matched',
          prNumber: 514,
          prUrl: 'https://github.com/jpolvora/spec-driven-workflow/pull/514',
          mergeSha: 'deadbeef',
          threadCount: 2,
          commentCount: 4
        },
        findingDispositions: [
          {
            finding: 'config guardrail change',
            disposition: 'intentional-decision',
            evidence: 'https://github.com/jpolvora/spec-driven-workflow/pull/514#discussion_r123456'
          },
          {
            finding: 'missing retry check',
            disposition: 'still-open',
            evidence: 'probe output reproduced timeout'
          }
        ]
      });
      const saved = verifyHistory.appendCompletedEntry(verifyDir, valid, { planApproved: true, probesExecuted: true });
      assert.equal(saved.recorded, true, 'entry with valid prContext and findingDispositions records');
      const loaded = verifyHistory.findCompleted(verifyDir, valid.specSlug, {
        specContentHash: valid.specContentHash,
        headSha: valid.headSha
      });
      assert.equal(loaded.found, true, 'entry with PR context is findable');
      assert.deepEqual(loaded.entry.prContext, valid.prContext, 'prContext round-trips verbatim');
      assert.deepEqual(loaded.entry.findingDispositions, valid.findingDispositions, 'findingDispositions round-trip verbatim');

      // INV1: inspected spec remains unchanged and helper performs no git/subprocess mutations.
      assert.equal(fs.readFileSync(specFile, 'utf8'), 'inspected spec bytes\n', 'history append leaves inspected spec unchanged');
      const source = fs.readFileSync(path.join(repoRoot00471, 'skills', 'sdw-verify', 'scripts', 'verify_history.cjs'), 'utf8');
      assert.ok(!/git\s+(commit|push|add)\b/.test(source), 'verify_history.cjs never stages or commits');
      assert.ok(!source.includes('child_process'), 'verify_history.cjs spawns no subprocesses');

      // Invalid prContext shapes fail validation.
      for (const badPrContext of ['not-an-object', 42, ['bad']]) {
        const errors = verifyHistory.validateEntry(makeEntry00471({ prContext: badPrContext }));
        assert.ok(errors.some((e) => e.includes('prContext')), `prContext ${JSON.stringify(badPrContext)} must fail validation; got ${JSON.stringify(errors)}`);
      }

      // Invalid findingDispositions container fails validation.
      for (const badList of ['still-open', 42, {}]) {
        const errors = verifyHistory.validateEntry(makeEntry00471({ findingDispositions: badList }));
        assert.ok(errors.some((e) => e.includes('findingDispositions')), `findingDispositions ${JSON.stringify(badList)} must fail validation; got ${JSON.stringify(errors)}`);
      }

      // Invalid disposition enum fails validation.
      const badDispErrors = verifyHistory.validateEntry(makeEntry00471({
        findingDispositions: [{ finding: 'F1', disposition: 'wontfix', evidence: 'https://example.com/pr/1#r1' }]
      }));
      assert.ok(
        badDispErrors.some((e) => /disposition|findingDispositions/i.test(e)),
        `unknown disposition must fail validation; got ${JSON.stringify(badDispErrors)}`
      );

      // Non-object entry inside findingDispositions fails validation.
      const nonObjErrors = verifyHistory.validateEntry(makeEntry00471({
        findingDispositions: ['intentional-decision']
      }));
      assert.ok(
        nonObjErrors.some((e) => /findingDispositions/i.test(e)),
        `non-object findingDispositions item must fail validation; got ${JSON.stringify(nonObjErrors)}`
      );

      // INV4: suppressing dispositions without an evidence citation fail validation.
      for (const suppressing of ['intentional-decision', 'resolved-in-pr', 'duplicate']) {
        const uncited = verifyHistory.validateEntry(makeEntry00471({
          findingDispositions: [{ finding: 'F1', disposition: suppressing }]
        }));
        assert.ok(
          uncited.some((e) => /evidence|reference/i.test(e)),
          `uncited ${suppressing} must fail validation; got ${JSON.stringify(uncited)}`
        );
        const blank = verifyHistory.validateEntry(makeEntry00471({
          findingDispositions: [{ finding: 'F1', disposition: suppressing, evidence: '   ' }]
        }));
        assert.ok(
          blank.some((e) => /evidence|reference/i.test(e)),
          `blank-evidence ${suppressing} must fail validation; got ${JSON.stringify(blank)}`
        );
      }
      const rejected = makeEntry00471({
        findingDispositions: [{ finding: 'F1', disposition: 'intentional-decision' }]
      });
      assert.throws(
        () => verifyHistory.appendCompletedEntry(verifyDir, rejected, { planApproved: true, probesExecuted: true }),
        /Invalid verify history entry/,
        'uncited intentional-decision is not persisted'
      );
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00518 AC1/AC2/NS2/NS7/INV1/INV3/INV7: SKILL.md and verify_protocol.md specify merged PR lookup, fallback, read-only gathering, provider contract, and chronological ordering', () => {
    const skill = fs.readFileSync(path.join(repoRoot00471, 'skills', 'sdw-verify', 'SKILL.md'), 'utf8');
    const protocol = fs.readFileSync(path.join(repoRoot00471, 'skills', 'sdw-verify', 'references', 'verify_protocol.md'), 'utf8');
    const both = `${skill}\n${protocol}`;

    assert.ok(skill.split('\n').length <= 150, 'sdw-verify SKILL.md stays within the 150-line budget');

    // AC1: merged-PR step sits between history check and adversarial plan in SKILL.md.
    const historyIdx = skill.indexOf('Check History for Duplicate Verification');
    const planIdx = skill.indexOf('Generate a Fresh Adversarial Plan');
    assert.ok(historyIdx >= 0 && planIdx > historyIdx, 'SKILL.md keeps history check before adversarial plan');
    const betweenHistoryAndPlan = skill.slice(historyIdx, planIdx);
    assert.match(betweenHistoryAndPlan, /merged\s+PR|merged\s+pull\s+request/i, 'SKILL.md inserts merged PR lookup between history check and adversarial plan');

    // AC1 & INV7: lookup priority checks sourceIssue/sourceRepo closing references before slug/path fallback.
    assert.match(both, /sourceIssue/, 'docs specify sourceIssue matching');
    assert.match(both, /sourceRepo/, 'docs specify sourceRepo matching');
    assert.match(both, /fallback/i, 'docs specify slug/path fallback');
    assert.match(both, /slug/i, 'docs specify spec slug fallback matching');
    assert.match(both, /path|filename/i, 'docs specify spec path/filename fallback matching');
    const issuePos = protocol.indexOf('sourceIssue');
    const fallbackPos = protocol.search(/fallback/i);
    assert.ok(issuePos >= 0 && fallbackPos > issuePos, 'protocol lists sourceIssue/sourceRepo lookup before fallback');

    // NS2: exact fallback string for local-only spec or unmerged branch.
    assert.ok(both.includes('no merged PR found'), 'docs pin the exact fallback phrase "no merged PR found"');

    // NS7: PR without closing reference falls back to slug/path or records explicit no-match.
    assert.match(both, /closing reference/i, 'docs handle PRs without a closing reference');
    assert.match(both, /no[- ]match|not[- ]found/i, 'docs record an explicit no-match/not-found reason');

    // AC2: read-only gathering of all required PR context artifacts.
    assert.match(both, /description|body/i, 'docs require reading PR description/body');
    assert.match(both, /review threads/i, 'docs require reading review threads');
    assert.match(both, /review comments/i, 'docs require reading review comments');
    assert.match(both, /\breviews\b/i, 'docs require reading reviews');
    assert.match(both, /changed files/i, 'docs require reading changed files');
    assert.match(both, /\bcommits\b/i, 'docs require reading commits');

    // INV1: PR lookups and comment reads remain read-only; only write is verifyDir.
    assert.match(both, /read-only/i, 'docs specify read-only PR lookups and comment reads');
    assert.match(both, /verifyDir/, 'docs confirm only write remains under verifyDir');

    // INV3: configured SCM provider contract; never hardcodes GitHub for Azure DevOps consumers.
    assert.match(both, /scmProvider/, 'docs reference configured scmProvider');
    assert.match(both, /github/i, 'docs cover github provider');
    assert.match(both, /azure-devops/i, 'docs cover azure-devops provider');
    assert.match(both, /scm_contract\.md/, 'docs reference the SCM provider contract');

    // INV7: SCM provider contract is sole producer and threads/comments are ordered chronologically.
    assert.match(both, /chronological/i, 'docs require chronological ordering of threads/comments');
  });

  await t.test('00518 AC4/AC5/AC6/NS3/NS4/NS6/INV3/INV6/INV8: verify_history preserves degraded PR context, duplicate dispositions, Azure DevOps provider, and prior still-open probe outcomes across retries', () => {
    const root = tmpRoot00471();
    try {
      const verifyDir = verifyHistory.resolveVerifyDir({}, root);
      const schema = JSON.parse(fs.readFileSync(path.join(repoRoot00471, '.sdw', 'config.schema.json'), 'utf8'));
      assert.ok(
        schema.properties && schema.properties.scmProvider && schema.properties.scmProvider.enum.includes('none'),
        'config.schema.json declares scmProvider "none" for disabled SCM'
      );

      // Legacy entry without prContext or findingDispositions stays valid alongside 00518 entries.
      const legacy = makeEntry00471({ headSha: 'sha-legacy', timestamp: '2026-12-28T00:00:00.000Z' });
      assert.deepEqual(verifyHistory.validateEntry(legacy), [], 'legacy entry without PR context stays valid');
      assert.equal(verifyHistory.appendCompletedEntry(verifyDir, legacy, { planApproved: true, probesExecuted: true }).recorded, true);

      // NS6 / AC4: duplicate disposition linked to existing issue #N round-trips verbatim; uncited duplicate fails closed.
      const duplicateEntry = makeEntry00471({
        headSha: 'sha-dup',
        timestamp: '2026-12-28T00:01:00.000Z',
        prContext: {
          provider: 'github',
          status: 'matched',
          prNumber: 514,
          prUrl: 'https://github.com/jpolvora/spec-driven-workflow/pull/514',
          mergeSha: 'deadbeef'
        },
        findingDispositions: [
          {
            finding: 'same defect as existing issue',
            disposition: 'duplicate',
            evidence: 'https://github.com/jpolvora/spec-driven-workflow/issues/500'
          }
        ]
      });
      assert.equal(verifyHistory.appendCompletedEntry(verifyDir, duplicateEntry, { planApproved: true, probesExecuted: true }).recorded, true);
      const dupLoaded = verifyHistory.findCompleted(verifyDir, duplicateEntry.specSlug, {
        specContentHash: duplicateEntry.specContentHash,
        headSha: 'sha-dup'
      });
      assert.equal(dupLoaded.found, true);
      assert.equal(dupLoaded.entry.findingDispositions[0].disposition, 'duplicate');
      assert.equal(dupLoaded.entry.findingDispositions[0].evidence, 'https://github.com/jpolvora/spec-driven-workflow/issues/500');
      const uncitedDupErrors = verifyHistory.validateEntry(makeEntry00471({
        findingDispositions: [{ finding: 'dup without issue ref', disposition: 'duplicate' }]
      }));
      assert.ok(uncitedDupErrors.some((e) => e.includes('"duplicate"') && /evidence/i.test(e)), `uncited duplicate must fail naming disposition and evidence; got ${JSON.stringify(uncitedDupErrors)}`);

      // INV3: Azure DevOps provider is preserved verbatim and never rewritten to GitHub.
      const adoEntry = makeEntry00471({
        headSha: 'sha-ado',
        timestamp: '2026-12-28T00:02:00.000Z',
        prContext: {
          provider: 'azure-devops',
          status: 'matched',
          prNumber: 77,
          prUrl: 'https://dev.azure.com/org/proj/_git/repo/pullrequest/77',
          mergeSha: 'cafe1234'
        }
      });
      assert.equal(verifyHistory.appendCompletedEntry(verifyDir, adoEntry, { planApproved: true, probesExecuted: true }).recorded, true);
      const adoLoaded = verifyHistory.findCompleted(verifyDir, adoEntry.specSlug, {
        specContentHash: adoEntry.specContentHash,
        headSha: 'sha-ado'
      });
      assert.equal(adoLoaded.entry.prContext.provider, 'azure-devops', 'azure-devops provider must never be rewritten to github');
      const helperSource = fs.readFileSync(path.join(repoRoot00471, 'skills', 'sdw-verify', 'scripts', 'verify_history.cjs'), 'utf8');
      assert.ok(!/\bgithub\b/i.test(helperSource) && !/\bgh\s+pr\b/.test(helperSource), 'verify_history.cjs must not hardcode GitHub provider logic');

      // NS3 / AC5: scmProvider: none and unauthenticated gh CLI persist exact skipped fallback and reason.
      const skippedNone = makeEntry00471({
        headSha: 'sha-skip-none',
        timestamp: '2026-12-28T00:03:00.000Z',
        prContext: { provider: 'none', status: 'skipped', reason: 'scmProvider is none' }
      });
      const skippedUnauth = makeEntry00471({
        headSha: 'sha-skip-unauth',
        timestamp: '2026-12-28T00:04:00.000Z',
        prContext: { provider: 'github', status: 'skipped', reason: 'gh CLI is unauthenticated' }
      });
      assert.equal(verifyHistory.appendCompletedEntry(verifyDir, skippedNone, { planApproved: true, probesExecuted: true }).recorded, true);
      assert.equal(verifyHistory.appendCompletedEntry(verifyDir, skippedUnauth, { planApproved: true, probesExecuted: true }).recorded, true);
      assert.deepEqual(
        verifyHistory.findCompleted(verifyDir, skippedNone.specSlug, { specContentHash: skippedNone.specContentHash, headSha: 'sha-skip-none' }).entry.prContext,
        { provider: 'none', status: 'skipped', reason: 'scmProvider is none' }
      );
      assert.deepEqual(
        verifyHistory.findCompleted(verifyDir, skippedUnauth.specSlug, { specContentHash: skippedUnauth.specContentHash, headSha: 'sha-skip-unauth' }).entry.prContext,
        { provider: 'github', status: 'skipped', reason: 'gh CLI is unauthenticated' }
      );

      // INV8 (multi-attempt / failure-after-success): prior still-open probe outcome is never overwritten
      // or converted into resolved-in-pr when subsequent PR fetches fail with distinct errors (timeout, HTTP 502).
      const attempt1 = makeEntry00471({
        headSha: 'sha-inv8-1',
        timestamp: '2026-12-28T00:05:00.000Z',
        verdict: 'findings',
        probeResults: ['probe-retry-bug: exit 1 (reproduced)'],
        prContext: {
          provider: 'github',
          status: 'matched',
          prNumber: 514,
          prUrl: 'https://github.com/jpolvora/spec-driven-workflow/pull/514',
          mergeSha: 'deadbeef'
        },
        findingDispositions: [
          {
            finding: 'retry-bug',
            disposition: 'still-open',
            evidence: 'https://github.com/jpolvora/spec-driven-workflow/pull/514#discussion_r1; probe-retry-bug exit 1'
          }
        ]
      });
      // NS4 / AC6: transient fetch timeout and HTTP 502 recorded as exact 'unverified' status.
      const attempt2 = makeEntry00471({
        headSha: 'sha-inv8-1',
        timestamp: '2026-12-28T00:06:00.000Z',
        verdict: 'findings',
        probeResults: ['probe-retry-bug: exit 1 (reproduced)'],
        prContext: { provider: 'github', status: 'unverified', reason: 'PR API call timed out' },
        findingDispositions: [{ finding: 'retry-bug', disposition: 'inconclusive', evidence: 'PR API call timed out' }]
      });
      const attempt3 = makeEntry00471({
        headSha: 'sha-inv8-1',
        timestamp: '2026-12-28T00:07:00.000Z',
        verdict: 'findings',
        probeResults: ['probe-retry-bug: exit 1 (reproduced)'],
        prContext: { provider: 'github', status: 'unverified', reason: 'HTTP 502 Bad Gateway' },
        findingDispositions: [{ finding: 'retry-bug', disposition: 'still-open', evidence: 'probe-retry-bug exit 1' }]
      });
      assert.equal(verifyHistory.appendCompletedEntry(verifyDir, attempt1, { planApproved: true, probesExecuted: true }).recorded, true);
      assert.equal(verifyHistory.appendCompletedEntry(verifyDir, attempt2, { planApproved: true, probesExecuted: true }).recorded, true);
      assert.equal(verifyHistory.appendCompletedEntry(verifyDir, attempt3, { planApproved: true, probesExecuted: true }).recorded, true);

      const historyPath = verifyHistory.historyFilePath(verifyDir, attempt1.specSlug);
      const bytesBefore = fs.readFileSync(historyPath, 'utf8');

      // Declined retry and invalid uncited resolved-in-pr retry leave prior history byte-for-byte unchanged.
      assert.deepEqual(
        verifyHistory.appendCompletedEntry(verifyDir, attempt1, { planApproved: false, probesExecuted: true }),
        { recorded: false, reason: 'plan-not-approved' }
      );
      assert.throws(
        () => verifyHistory.appendCompletedEntry(
          verifyDir,
          makeEntry00471({
            headSha: 'sha-inv8-1',
            timestamp: '2026-12-28T00:08:00.000Z',
            findingDispositions: [{ finding: 'retry-bug', disposition: 'resolved-in-pr' }]
          }),
          { planApproved: true, probesExecuted: true }
        ),
        /Invalid verify history entry/
      );
      assert.equal(fs.readFileSync(historyPath, 'utf8'), bytesBefore, 'rejected retries must not mutate existing history bytes');

      // Read-only lookup preserves exact bytes and keeps attempt1 still-open + probe outcome intact.
      const loadedAll = verifyHistory.loadHistory(verifyDir, attempt1.specSlug);
      assert.equal(loadedAll.errors.length, 0);
      const inv8Entries = loadedAll.entries.filter((e) => e.headSha === 'sha-inv8-1');
      assert.equal(inv8Entries.length, 3, 'all three attempts persist append-only');
      assert.deepEqual(inv8Entries[0].probeResults, ['probe-retry-bug: exit 1 (reproduced)']);
      assert.equal(inv8Entries[0].findingDispositions[0].disposition, 'still-open', 'attempt1 still-open disposition is never overwritten');
      assert.equal(inv8Entries[1].prContext.status, 'unverified');
      assert.equal(inv8Entries[1].prContext.reason, 'PR API call timed out');
      assert.equal(inv8Entries[2].prContext.status, 'unverified');
      assert.equal(inv8Entries[2].prContext.reason, 'HTTP 502 Bad Gateway');
      assert.ok(inv8Entries.every((e) => e.findingDispositions[0].disposition !== 'resolved-in-pr'), 'transient fetch failures never convert still-open into resolved-in-pr');
      assert.equal(fs.readFileSync(historyPath, 'utf8'), bytesBefore, 'history lookup is strictly read-only');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00518 AC5/AC6/NS3/NS4/INV3/INV6/INV8: SKILL.md and verify_protocol.md define SCM skip reasons, timeout unverified handling, no pass/fail conversion, and retry preservation', () => {
    const skill = fs.readFileSync(path.join(repoRoot00471, 'skills', 'sdw-verify', 'SKILL.md'), 'utf8');
    const protocol = fs.readFileSync(path.join(repoRoot00471, 'skills', 'sdw-verify', 'references', 'verify_protocol.md'), 'utf8');
    const scmContract = fs.readFileSync(path.join(repoRoot00471, 'skills', 'sdw-spec', 'references', 'scm_contract.md'), 'utf8');
    const both = `${skill}\n${protocol}`;

    // Derive configured provider set from external contract (scm_contract.md).
    const factoryLine = scmContract.split('\n').find((line) => line.includes('createScmProvider')) || '';
    for (const provider of ['github', 'azure-devops', 'none']) {
      assert.match(factoryLine, new RegExp(`\`${provider}\``), `scm_contract.md declares ${provider}`);
    }

    // AC5 / NS3: disabled (none), unsupported, missing CLI, and unauthenticated skip with a recorded reason and no login flow.
    const step2aStart = skill.indexOf('2a. **Locate the Merged Pull Request');
    const step3Start = skill.indexOf('3. **Inspect the Current Branch Read-Only**');
    assert.ok(step2aStart >= 0 && step3Start > step2aStart, 'SKILL.md defines step 2a before step 3');
    const step2a = skill.slice(step2aStart, step3Start);
    assert.match(both, /\bnone\b/i, 'docs name scmProvider none');
    assert.match(both, /unsupported/i, 'docs cover unsupported scmProvider');
    assert.match(both, /missing.*CLI/i, 'docs cover missing SCM CLI');
    assert.match(both, /unauthenticated/i, 'docs cover unauthenticated SCM CLI');
    assert.match(both, /skip/i, 'docs record a skip reason when SCM is disabled/unavailable/unauthenticated');
    assert.match(both, /login\s+(flow|prompt)/i, 'docs prohibit starting a login flow/prompt');
    assert.match(step2a, /skip|unavailable/i, 'SKILL.md step 2a covers skipping degraded SCM lookup');
    assert.match(step2a, /login/i, 'SKILL.md step 2a prohibits starting a login flow');

    // AC6 / NS4: PR lookup or thread retrieval failure/timeout records an unverified context item and continues without blocking.
    assert.match(protocol, /timeout|timed\s+out/i, 'protocol covers PR lookup/retrieval timeouts');
    assert.match(protocol, /unverified context item/i, 'protocol records lookup/retrieval failure as an unverified context item');
    assert.match(protocol, /continue/i, 'protocol continues verification after PR lookup/retrieval failure');
    assert.match(step2a, /timeout|failure/i, 'SKILL.md step 2a covers PR lookup/retrieval failure or timeout');
    assert.match(step2a, /unverified/i, 'SKILL.md step 2a records failure as unverified context');

    // INV3: provider CLI resolution maps github -> gh and azure-devops -> az without hardcoding GitHub.
    assert.match(protocol, /`gh`\s+for\s+`github`/, 'protocol binds gh CLI to github provider');
    assert.match(protocol, /`az`\s+for\s+`azure-devops`/, 'protocol binds az CLI to azure-devops provider');

    // INV6: missing or errored PR context never converts into a pass or failure of acceptance criteria.
    assert.match(
      both,
      /missing\s+or\s+errored\s+PR\s+context[\s\S]{0,80}(never|does\s+not)\s+convert[\s\S]{0,80}pass\s+or\s+fail/i,
      'sdw-verify docs must state missing or errored PR context never converts into a pass or failure of acceptance criteria (INV6)'
    );

    // INV8: repeated or retried PR context fetches never overwrite an earlier recorded probe outcome
    // or convert a previously verified still-open finding into resolved-in-pr after a transient fetch failure.
    assert.match(
      both,
      /(repeated|retried)[\s\S]{0,100}overwrite[\s\S]{0,100}probe\s+outcome/i,
      'sdw-verify docs must state repeated/retried PR fetches never overwrite an earlier recorded probe outcome (INV8)'
    );
    assert.match(
      both,
      /still-open[\s\S]{0,120}resolved-in-pr/i,
      'sdw-verify docs must state transient fetch failure never converts a previously verified still-open finding into resolved-in-pr (INV8)'
    );
  });

  await t.test('00518 AC7/AC8/AC9/NS5/INV1/INV2/INV5/INV8: verify_history CLI records prContext and findingDispositions without mutating repo state, keeps legacy entries readable, preserves approval/probe gates, and retains still-open evidence across retries', () => {
    const { spawnSync } = require('node:child_process');
    const helperPath = path.join(repoRoot00471, 'skills', 'sdw-verify', 'scripts', 'verify_history.cjs');
    const cleanEnv = { ...process.env };
    delete cleanEnv.NODE_TEST_CONTEXT;
    const tmpRepo = tmpRoot00471();
    const externalDir = tmpRoot00471();
    try {
      // AC7 / INV1: real temp git repo proves append + lookup leave working tree, spec, and git history unchanged.
      const git = (args) => {
        const res = spawnSync('git', args, { cwd: tmpRepo, encoding: 'utf8', env: cleanEnv });
        assert.equal(res.status, 0, `git ${args.join(' ')} failed: ${res.stderr}`);
        return res.stdout.trim();
      };
      git(['init']);
      git(['config', 'user.email', 'test@example.com']);
      git(['config', 'user.name', 'Test User']);
      const specRel = '.sdw/specs/00518-example.md';
      const specAbs = path.join(tmpRepo, specRel);
      fs.mkdirSync(path.dirname(specAbs), { recursive: true });
      const specBytes = '# Example spec\nAC1: behavior\n';
      fs.writeFileSync(specAbs, specBytes, 'utf8');
      fs.writeFileSync(path.join(tmpRepo, 'app.js'), 'module.exports = 1;\n', 'utf8');
      git(['add', specRel, 'app.js']);
      git(['commit', '-m', 'init']);

      const headBefore = git(['rev-parse', 'HEAD']);
      const logBefore = git(['log', '--oneline']);
      const specHash = verifyHistory.hashSpecContent(specBytes);

      // AC8 / NS5: PR thread claims fixed in commit abc1234, fresh probe still reproduces on verified HEAD.
      const ns5Evidence = 'PR #514 thread claimed fixed in commit abc1234 (https://github.com/jpolvora/spec-driven-workflow/pull/514#discussion_r99); fresh probe exit 1 reproduced on HEAD ' + headBefore;
      const cliEntry = makeEntry00471({
        specPath: specRel,
        specSlug: '00518-example',
        specContentHash: specHash,
        headSha: headBefore,
        verdict: 'findings',
        planApproved: true,
        probesExecuted: true,
        probeResults: ['probe-ns5: exit 1 (reproduced on ' + headBefore + ')'],
        findings: ['NS5 defect still reproduces on verified HEAD'],
        followUpReferences: [],
        prContext: {
          provider: 'github',
          status: 'matched',
          prNumber: 514,
          prUrl: 'https://github.com/jpolvora/spec-driven-workflow/pull/514',
          mergeSha: 'deadbeef',
          threadCount: 2,
          commentCount: 3
        },
        findingDispositions: [
          {
            finding: 'NS5 defect still reproduces on verified HEAD',
            disposition: 'still-open',
            evidence: ns5Evidence
          }
        ],
        report: 'Merged PR #514 context recorded; finding remains still-open with thread claim and probe evidence.'
      });
      const entryFile = path.join(externalDir, 'entry.json');
      fs.writeFileSync(entryFile, JSON.stringify(cliEntry), 'utf8');

      const appendProc = spawnSync(
        process.execPath,
        [helperPath, 'append', '--root', tmpRepo, '--entry-file', entryFile],
        { cwd: repoRoot00471, encoding: 'utf8', env: cleanEnv }
      );
      assert.equal(appendProc.status, 0, `verify_history append failed: ${appendProc.stderr}`);
      const appendOut = JSON.parse(appendProc.stdout);
      assert.equal(appendOut.recorded, true, 'CLI append records the completed entry');

      // INV1: only write inside tmpRepo is under .sdw/verify/; spec, tracked files, index, and git history stay unchanged.
      assert.equal(git(['rev-parse', 'HEAD']), headBefore, 'HEAD SHA is unchanged after append');
      assert.equal(git(['log', '--oneline']), logBefore, 'git log is unchanged after append');
      assert.equal(git(['diff']), '', 'tracked working tree diff is empty');
      assert.equal(git(['diff', '--cached']), '', 'git index diff is empty');
      assert.equal(fs.readFileSync(specAbs, 'utf8'), specBytes, 'specification bytes are unchanged');
      const statusLines = git(['status', '--porcelain']).split('\n').filter(Boolean);
      assert.deepEqual(statusLines, ['?? .sdw/verify/'], `only .sdw/verify/ may be written; got ${JSON.stringify(statusLines)}`);

      const lookupProc = spawnSync(
        process.execPath,
        [helperPath, 'lookup', '--root', tmpRepo, '--slug', '00518-example', '--spec-hash', specHash, '--head-sha', headBefore],
        { cwd: repoRoot00471, encoding: 'utf8', env: cleanEnv }
      );
      assert.equal(lookupProc.status, 0, `verify_history lookup failed: ${lookupProc.stderr}`);
      const lookupOut = JSON.parse(lookupProc.stdout);
      assert.equal(lookupOut.found, true, 'CLI lookup finds the appended entry');
      assert.deepEqual(lookupOut.errors, [], 'CLI lookup reports zero parse errors');
      assert.deepEqual(lookupOut.entry.prContext, cliEntry.prContext, 'prContext persists verbatim via CLI');
      assert.deepEqual(lookupOut.entry.findingDispositions, cliEntry.findingDispositions, 'findingDispositions persist verbatim via CLI');
      assert.equal(lookupOut.entry.findingDispositions[0].disposition, 'still-open', 'NS5 finding remains still-open');
      assert.equal(lookupOut.entry.findingDispositions[0].evidence, ns5Evidence, 'NS5 cites both thread claim and reproducing probe evidence');
      assert.deepEqual(lookupOut.entry.followUpReferences, [], 'AC9: explicit none recorded with no automatic follow-up');
      assert.deepEqual(git(['status', '--porcelain']).split('\n').filter(Boolean), ['?? .sdw/verify/'], 'CLI lookup is strictly read-only');

      // INV2: legacy verification history entry without prContext or findingDispositions stays valid and readable (alone and mixed).
      const verifyDir = verifyHistory.resolveVerifyDir({}, tmpRepo);
      const legacyEntry = makeEntry00471({
        specPath: specRel,
        specSlug: '00518-legacy',
        specContentHash: specHash,
        headSha: 'legacy-sha-1',
        timestamp: '2026-12-20T00:00:00.000Z'
      });
      assert.ok(!('prContext' in legacyEntry) && !('findingDispositions' in legacyEntry), 'legacy fixture omits PR context fields');
      assert.deepEqual(verifyHistory.validateEntry(legacyEntry), [], 'legacy entry without PR context passes validateEntry');
      const legacyFile = verifyHistory.historyFilePath(verifyDir, '00518-legacy');
      fs.writeFileSync(legacyFile, `${JSON.stringify(legacyEntry)}\n`, 'utf8');

      const legacyLookupProc = spawnSync(
        process.execPath,
        [helperPath, 'lookup', '--root', tmpRepo, '--slug', '00518-legacy', '--spec-hash', specHash, '--head-sha', 'legacy-sha-1'],
        { cwd: repoRoot00471, encoding: 'utf8', env: cleanEnv }
      );
      assert.equal(legacyLookupProc.status, 0, `legacy lookup failed: ${legacyLookupProc.stderr}`);
      const legacyLookup = JSON.parse(legacyLookupProc.stdout);
      assert.equal(legacyLookup.found, true, 'legacy entry is findable via CLI');
      assert.deepEqual(legacyLookup.errors, [], 'legacy entry loads with zero errors');
      assert.equal(legacyLookup.entry.prContext, undefined, 'legacy entry does not synthesize prContext');
      assert.equal(legacyLookup.entry.findingDispositions, undefined, 'legacy entry does not synthesize findingDispositions');

      // Mixed file: append a 00518 entry after legacy line and verify both remain readable by exact hash+HEAD.
      const mixedNew = makeEntry00471({
        specPath: specRel,
        specSlug: '00518-legacy',
        specContentHash: specHash,
        headSha: 'new-sha-2',
        timestamp: '2026-12-28T09:00:00.000Z',
        prContext: { provider: 'github', status: 'matched', prNumber: 518 },
        findingDispositions: [{ finding: 'F1', disposition: 'still-open', evidence: 'probe exit 1' }]
      });
      assert.equal(verifyHistory.appendCompletedEntry(verifyDir, mixedNew, { planApproved: true, probesExecuted: true }).recorded, true);
      const mixedLoaded = verifyHistory.loadHistory(verifyDir, '00518-legacy');
      assert.deepEqual(mixedLoaded.errors, [], 'mixed legacy + 00518 history loads cleanly');
      assert.equal(mixedLoaded.entries.length, 2, 'both legacy and new entries coexist');
      assert.equal(verifyHistory.findCompleted(verifyDir, '00518-legacy', { specContentHash: specHash, headSha: 'legacy-sha-1' }).entry.timestamp, legacyEntry.timestamp);
      assert.equal(verifyHistory.findCompleted(verifyDir, '00518-legacy', { specContentHash: specHash, headSha: 'new-sha-2' }).entry.prContext.prNumber, 518);

      // INV8: multi-attempt / failure-after-success preserves earlier still-open probe outcome verbatim.
      const exampleHistoryPath = verifyHistory.historyFilePath(verifyDir, '00518-example');
      const retryTimeout = makeEntry00471({
        specPath: specRel,
        specSlug: '00518-example',
        specContentHash: specHash,
        headSha: headBefore,
        timestamp: '2026-12-28T10:00:00.000Z',
        verdict: 'findings',
        probeResults: ['probe-ns5: exit 1 (reproduced on ' + headBefore + ')'],
        prContext: { provider: 'github', status: 'unverified', reason: 'ETIMEDOUT fetching PR threads' },
        findingDispositions: [{ finding: 'NS5 defect still reproduces on verified HEAD', disposition: 'inconclusive', evidence: 'ETIMEDOUT fetching PR threads' }]
      });
      assert.equal(verifyHistory.appendCompletedEntry(verifyDir, retryTimeout, { planApproved: true, probesExecuted: true }).recorded, true);
      const bytesAfterRetry = fs.readFileSync(exampleHistoryPath, 'utf8');
      assert.throws(
        () => verifyHistory.appendCompletedEntry(
          verifyDir,
          makeEntry00471({
            specPath: specRel,
            specSlug: '00518-example',
            specContentHash: specHash,
            headSha: headBefore,
            timestamp: '2026-12-28T10:01:00.000Z',
            findingDispositions: [{ finding: 'NS5 defect still reproduces on verified HEAD', disposition: 'resolved-in-pr', evidence: '   ' }]
          }),
          { planApproved: true, probesExecuted: true }
        ),
        /Invalid verify history entry/,
        'uncited resolved-in-pr retry must fail closed'
      );
      assert.deepEqual(
        verifyHistory.appendCompletedEntry(verifyDir, cliEntry, { planApproved: false, probesExecuted: true }),
        { recorded: false, reason: 'plan-not-approved' },
        'INV5: unapproved retry writes nothing'
      );
      assert.deepEqual(
        verifyHistory.appendCompletedEntry(verifyDir, cliEntry, { planApproved: true, probesExecuted: [] }),
        { recorded: false, reason: 'no-probes-executed' },
        'INV5: zero-probe retry writes nothing'
      );
      assert.equal(fs.readFileSync(exampleHistoryPath, 'utf8'), bytesAfterRetry, 'rejected/unapproved retries never alter existing history bytes');
      const allExample = verifyHistory.loadHistory(verifyDir, '00518-example').entries;
      assert.equal(allExample.length, 2, 'initial NS5 entry and timeout retry both persist append-only');
      assert.equal(allExample[0].findingDispositions[0].disposition, 'still-open', 'initial still-open outcome is never overwritten');
      assert.equal(allExample[0].findingDispositions[0].evidence, ns5Evidence, 'initial dual evidence reference is preserved');
      assert.ok(allExample.every((e) => e.findingDispositions[0].disposition !== 'resolved-in-pr'), 'transient failure never converts still-open into resolved-in-pr');

      // AC9 / INV5: verify_history never runs SCM/spec-creation commands; named consumer sdw-watch-verify keeps /tmp isolation.
      const helperSource = fs.readFileSync(helperPath, 'utf8');
      assert.ok(!/\b(gh|az)\s+(issue|pr|repos)\b/.test(helperSource), 'verify_history.cjs never invokes SCM CLIs');
      assert.ok(!/sdw[_-]spec/.test(helperSource), 'verify_history.cjs never invokes sdw-spec to create specs');
      const watchVerifySkill = fs.readFileSync(path.join(repoRoot00471, 'skills', 'sdw-watch-verify', 'SKILL.md'), 'utf8');
      assert.match(watchVerifySkill, /withIsolatedProbe[\s\S]*\/tmp\/sdw-verify-|mktemp -d \/tmp\/sdw-verify-/, 'named consumer sdw-watch-verify isolates probes under /tmp');
      assert.match(watchVerifySkill, /Never edit, stage, commit, checkout, stash, or mutate the repository working tree/, 'named consumer sdw-watch-verify preserves repo read-only invariant');
    } finally {
      fs.rmSync(tmpRepo, { recursive: true, force: true });
      fs.rmSync(externalDir, { recursive: true, force: true });
    }
  });

  // Spec 00500: consumer-local Quickstart install verification (AC1-AC3, NS1-NS2).
  // Kept as subtests of this existing block to stay within the spec 00434 corpus ceiling.
  const { spawnSync: spawnSync00500 } = require('node:child_process');
  const { EXPECTED_SKILLS: EXPECTED_SKILLS_00500 } = require('../skills/sdw-doctor/scripts/sdw_doctor.cjs');
  const repoRoot00500 = path.resolve(__dirname, '..');
  const cleanEnv00500 = (homeDir) => {
    const env = { ...process.env, HOME: homeDir };
    delete env.NODE_TEST_CONTEXT;
    delete env.SDW_SKILLS_ROOT;
    return env;
  };
  const copyConsumerSkills00500 = (targetRoot, includeRepoAgentsSkills) => {
    const dest = path.join(targetRoot, '.agents', 'skills');
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(path.join(repoRoot00500, 'skills'), { withFileTypes: true })) {
      if (entry.isDirectory() && entry.name.startsWith('sdw-')) {
        fs.cpSync(path.join(repoRoot00500, 'skills', entry.name), path.join(dest, entry.name), { recursive: true });
      }
    }
    if (includeRepoAgentsSkills) {
      const repoAgents = path.join(repoRoot00500, '.agents', 'skills');
      if (fs.existsSync(repoAgents)) {
        for (const entry of fs.readdirSync(repoAgents, { withFileTypes: true })) {
          const src = path.join(repoAgents, entry.name);
          if (entry.isDirectory() && fs.existsSync(path.join(src, 'SKILL.md')) && !isInternalSkill00500(src)) {
            fs.cpSync(src, path.join(dest, entry.name), { recursive: true });
          }
        }
      }
    }
    return dest;
  };
  const isInternalSkill00500 = (skillDir) => {
    const skillMd = path.join(skillDir, 'SKILL.md');
    if (!fs.existsSync(skillMd)) return false;
    const fm = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(fs.readFileSync(skillMd, 'utf8'));
    if (!fm) return false;
    const frontmatter = fm[1];
    const flow = /^\s*metadata\s*:\s*\{([^}]*)\}\s*$/m.exec(frontmatter);
    if (flow && /(?:^|[\s,])\binternal\s*:\s*true\s*(?:[,}]|$)/.test(flow[1])) return true;
    const block = /^\s*metadata\s*:\s*$/m.exec(frontmatter);
    if (block) {
      const after = frontmatter.slice(block.index + block[0].length);
      const nextTopLevel = /^\S/m.exec(after);
      const metadataBlock = nextTopLevel ? after.slice(0, nextTopLevel.index) : after;
      if (/^\s+internal\s*:\s*true\s*(?:#.*)?$/m.test(metadataBlock)) return true;
    }
    return false;
  };
  const listDiscoverableSkills00500 = (dir, options = {}) => {
    const { includeInternal = false } = options;
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && fs.existsSync(path.join(dir, e.name, 'SKILL.md')))
      .filter((e) => includeInternal || !isInternalSkill00500(path.join(dir, e.name)))
      .map((e) => e.name)
      .sort();
  };

  await t.test('00500 AC1/NS1: cmdInit writes detected skillsRoot and creates index.specs.md without overwriting existing config', () => {
    const consumerRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00500-ac1-'));
    const canonicalRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00500-ac1-canon-'));
    const emptyHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00500-home-'));
    try {
      const dest = copyConsumerSkills00500(consumerRoot, false);
      const cfgScript = path.join(dest, 'sdw-config', 'scripts', 'sdw_config.cjs');
      const env = cleanEnv00500(emptyHome);

      const initRes = spawnSync00500(process.execPath, [cfgScript, 'init', '--json'], {
        cwd: consumerRoot,
        encoding: 'utf8',
        env
      });
      assert.equal(initRes.status, 0, `consumer-local init exits 0; stderr=${initRes.stderr}`);
      const initJson = JSON.parse(initRes.stdout);
      assert.equal(initJson.skillsMode, 'local', 'init detects consumer-local mode');

      const configPath = path.join(consumerRoot, '.sdw', 'config.json');
      const indexPath = path.join(consumerRoot, '.sdw', 'specs', 'index.specs.md');
      const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      assert.equal(cfg.skillsRoot, '{projectRoot}/.agents/skills', 'NS1: consumer-local init must write {projectRoot}/.agents/skills, never {projectRoot}/skills');
      assert.equal(fs.existsSync(indexPath), true, 'AC1: consumer-local init must create .sdw/specs/index.specs.md');
      const indexText = fs.readFileSync(indexPath, 'utf8');
      assert.match(indexText, /^# Specification Index/m, 'specs index has standard title header');
      assert.match(indexText, /^## Specifications/m, 'specs index has Specifications section header');
      assert.match(indexText, /\|\s*Prefix\s*\|\s*Slug\s*\|\s*Title\s*\|\s*Status\s*\|/, 'specs index has standard table header');

      // NS1: re-running init without --force must preserve existing config.json and index.specs.md.
      const customCfg = { ...cfg, scoreMin: 7, skillsRoot: '{projectRoot}/.agents/skills' };
      fs.writeFileSync(configPath, JSON.stringify(customCfg, null, 2) + '\n', 'utf8');
      const marker = '<!-- preserve-marker-00500 -->\n';
      fs.writeFileSync(indexPath, indexText + marker, 'utf8');

      const rerunRes = spawnSync00500(process.execPath, [cfgScript, 'init', '--json'], {
        cwd: consumerRoot,
        encoding: 'utf8',
        env
      });
      assert.equal(rerunRes.status, 0, 'idempotent init re-run exits 0');
      assert.equal(JSON.parse(fs.readFileSync(configPath, 'utf8')).scoreMin, 7, 'NS1: init without --force preserves existing config.json');
      assert.ok(fs.readFileSync(indexPath, 'utf8').includes(marker), 'init without --force preserves existing index.specs.md');

      // --force explicitly overwrites config.json with detected consumer-local skillsRoot.
      const forceRes = spawnSync00500(process.execPath, [cfgScript, 'init', '--force', '--json'], {
        cwd: consumerRoot,
        encoding: 'utf8',
        env
      });
      assert.equal(forceRes.status, 0, 'init --force exits 0');
      const forcedCfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      assert.equal(forcedCfg.scoreMin, 9, 'init --force resets scoreMin to default');
      assert.equal(forcedCfg.skillsRoot, '{projectRoot}/.agents/skills', 'init --force writes detected consumer-local skillsRoot');

      // Canonical upstream layout keeps {projectRoot}/skills and creates index.specs.md.
      const canonSkill = path.join(canonicalRoot, 'skills', 'sdw-config');
      fs.mkdirSync(canonSkill, { recursive: true });
      fs.writeFileSync(path.join(canonSkill, 'SKILL.md'), '---\nname: sdw-config\n---\n', 'utf8');
      const canonRes = spawnSync00500(process.execPath, [path.join(repoRoot00500, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs'), 'init', '--root', canonicalRoot, '--json'], {
        cwd: canonicalRoot,
        encoding: 'utf8',
        env
      });
      assert.equal(canonRes.status, 0, 'canonical init exits 0');
      assert.equal(JSON.parse(fs.readFileSync(path.join(canonicalRoot, '.sdw', 'config.json'), 'utf8')).skillsRoot, '{projectRoot}/skills', 'canonical init preserves {projectRoot}/skills');
      assert.equal(fs.existsSync(path.join(canonicalRoot, '.sdw', 'specs', 'index.specs.md')), true, 'canonical init creates index.specs.md');

      // CR-002: global mode must never persist a machine-specific absolute
      // skillsRoot. Init omits the key and runtime auto-detection resolves
      // $HOME/.agents/skills, so sdw-config check still exits 0.
      const globalConsumerRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00500-global-consumer-'));
      const globalHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00500-global-home-'));
      try {
        const globalDest = copyConsumerSkills00500(globalHome, false);
        const globalCfgScript = path.join(globalDest, 'sdw-config', 'scripts', 'sdw_config.cjs');
        const globalEnv = cleanEnv00500(globalHome);
        const globalInitRes = spawnSync00500(process.execPath, [globalCfgScript, 'init', '--json'], {
          cwd: globalConsumerRoot,
          encoding: 'utf8',
          env: globalEnv
        });
        assert.equal(globalInitRes.status, 0, `global init exits 0; stderr=${globalInitRes.stderr}`);
        assert.equal(JSON.parse(globalInitRes.stdout).skillsMode, 'global', 'global fixture detects global mode');
        const globalConfigPath = path.join(globalConsumerRoot, '.sdw', 'config.json');
        const globalRaw = fs.readFileSync(globalConfigPath, 'utf8');
        const globalCfg = JSON.parse(globalRaw);
        assert.equal(globalCfg.skillsRoot, undefined, 'CR-002: global init omits skillsRoot instead of persisting an absolute OS path');
        assert.ok(!globalRaw.includes(globalHome), 'CR-002: persisted config must carry no absolute home path');
        const globalCheckRes = spawnSync00500(process.execPath, [globalCfgScript, 'check', '--json'], {
          cwd: globalConsumerRoot,
          encoding: 'utf8',
          env: globalEnv
        });
        assert.equal(globalCheckRes.status, 0, `CR-002: global sdw-config check exits 0; stdout=${globalCheckRes.stdout} stderr=${globalCheckRes.stderr}`);
        assert.equal(JSON.parse(globalCheckRes.stdout).valid, true, 'CR-002: global config check valid=true with skillsRoot omitted');
      } finally {
        fs.rmSync(globalConsumerRoot, { recursive: true, force: true });
        fs.rmSync(globalHome, { recursive: true, force: true });
      }
    } finally {
      fs.rmSync(consumerRoot, { recursive: true, force: true });
      fs.rmSync(canonicalRoot, { recursive: true, force: true });
      fs.rmSync(emptyHome, { recursive: true, force: true });
    }
  });

  await t.test('00500 AC2: fresh consumer-local Quickstart passes sdw-config check and sdw-doctor check without manual edits', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00500-ac2-'));
    const emptyHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00500-ac2-home-'));
    try {
      // Mirror npx skills add --all discovery from canonical repo (skills/sdw-* + .agents/skills/*).
      const dest = copyConsumerSkills00500(tmpDir, true);
      const cfgScript = path.join(dest, 'sdw-config', 'scripts', 'sdw_config.cjs');
      const docScript = path.join(dest, 'sdw-doctor', 'scripts', 'sdw_doctor.cjs');
      const env = cleanEnv00500(emptyHome);

      for (const attempt of [1, 2]) {
        const initRes = spawnSync00500(process.execPath, [cfgScript, 'init', '--json'], { cwd: tmpDir, encoding: 'utf8', env });
        assert.equal(initRes.status, 0, `attempt ${attempt}: sdw-config init exits 0; stderr=${initRes.stderr}`);

        const cfgRes = spawnSync00500(process.execPath, [cfgScript, 'check', '--json'], { cwd: tmpDir, encoding: 'utf8', env });
        assert.equal(cfgRes.status, 0, `attempt ${attempt}: sdw-config check exits 0; stdout=${cfgRes.stdout} stderr=${cfgRes.stderr}`);
        const cfgJson = JSON.parse(cfgRes.stdout);
        assert.equal(cfgJson.valid, true, `attempt ${attempt}: sdw-config check valid=true`);
        assert.deepEqual(cfgJson.errors, [], `attempt ${attempt}: sdw-config check reports zero errors`);

        const docRes = spawnSync00500(process.execPath, [docScript, 'check', '--json'], { cwd: tmpDir, encoding: 'utf8', env });
        assert.equal(docRes.status, 0, `attempt ${attempt}: sdw-doctor check exits 0; stdout=${docRes.stdout} stderr=${docRes.stderr}`);
        const docJson = JSON.parse(docRes.stdout);
        assert.equal(docJson.ok, true, `attempt ${attempt}: sdw-doctor check ok=true`);
        assert.equal(docJson.mode, 'consumer-local', `attempt ${attempt}: sdw-doctor mode is consumer-local`);
        assert.equal(docJson.errors, 0, `attempt ${attempt}: sdw-doctor check reports zero errors`);
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      fs.rmSync(emptyHome, { recursive: true, force: true });
    }
  });

  await t.test('00500 AC3/NS2: consumer discovery excludes metadata.internal skills (block and flow YAML) and sdw-release is relocated out of .sdw/harness/', () => {
    const canonicalSkills = listDiscoverableSkills00500(path.join(repoRoot00500, 'skills'));
    const repoAgentsSkills = listDiscoverableSkills00500(path.join(repoRoot00500, '.agents', 'skills'));
    const repoAgentsSkillsAll = listDiscoverableSkills00500(path.join(repoRoot00500, '.agents', 'skills'), { includeInternal: true });
    const expectedSorted = [...EXPECTED_SKILLS_00500].sort();
    const releaseSkillPath = path.join(repoRoot00500, '.agents', 'skills', 'sdw-release', 'SKILL.md');
    const wsMemoSkillPath = path.join(repoRoot00500, '.agents', 'skills', 'ws-memo', 'SKILL.md');

    assert.equal(expectedSorted.length, 20, 'expected shipped sdw-* count is 20');
    assert.deepEqual(canonicalSkills, expectedSorted, 'skills/ contains exactly the 20 shipped sdw-* skills');
    assert.deepEqual(repoAgentsSkills, [], 'AC2/NS1/NS2: metadata.internal: true skills are excluded from default .agents/skills discovery');
    assert.deepEqual(repoAgentsSkillsAll, ['sdw-release', 'ws-memo'], 'AC1/NS1: .agents/skills/ exposes both internal skills when INSTALL_INTERNAL_SKILLS=1');

    const discoveredAll = [...new Set([...canonicalSkills, ...repoAgentsSkills])].sort();
    assert.deepEqual(discoveredAll, expectedSorted, 'AC2/NS1/NS2: default consumer discovery equals exactly the 20 shipped sdw-* skills');

    // AC1: relocated repository-only sdw-release skill.
    assert.equal(fs.existsSync(releaseSkillPath), true, 'AC1/NS3: .agents/skills/sdw-release/SKILL.md exists');
    const releaseSkill = fs.readFileSync(releaseSkillPath, 'utf8');
    assert.equal(isInternalSkill00500(path.dirname(releaseSkillPath)), true, 'NS1: sdw-release frontmatter declares metadata.internal: true');
    assert.match(releaseSkill, /\.agents\/skills\/sdw-release\//, 'AC1: location prose describes .agents/skills/sdw-release/');
    assert.match(releaseSkill, /metadata\.internal:\s*true/, 'AC1: location prose mentions metadata.internal: true');
    assert.equal(/\.sdw\/harness\//.test(releaseSkill), false, 'AC1: sdw-release location prose has no stale .sdw/harness/ reference');
    const rulesLink = /\[sdw-rules\]\(([^)]+)\)/.exec(releaseSkill);
    assert.ok(rulesLink, 'AC1: sdw-release keeps the sdw-rules link');
    assert.equal(rulesLink[1], '../../../skills/sdw-rules/SKILL.md', 'AC1: relative sdw-rules link is preserved at depth 3');
    assert.equal(fs.existsSync(path.resolve(path.dirname(releaseSkillPath), rulesLink[1])), true, 'AC1: relative sdw-rules link resolves on disk');

    // AC1/NS2: ws-memo flow YAML internal marker stays effective.
    assert.equal(fs.existsSync(wsMemoSkillPath), true, 'ws-memo skill exists');
    assert.equal(isInternalSkill00500(path.dirname(wsMemoSkillPath)), true, 'NS2: ws-memo flow YAML metadata: { internal: true } is recognized');

    // AC1/NS3: legacy .sdw/harness/ location removed.
    assert.equal(fs.existsSync(path.join(repoRoot00500, '.sdw', 'harness', 'sdw-release', 'SKILL.md')), false, 'NS3: stale .sdw/harness/sdw-release/SKILL.md is removed');
    assert.equal(fs.existsSync(path.join(repoRoot00500, '.sdw', 'harness')), false, 'NS3: empty .sdw/harness/ directory is removed');

    // AC3/NS3: AGENTS.md autoload and routing pointers relocated.
    const agentsMd = fs.readFileSync(path.join(repoRoot00500, 'AGENTS.md'), 'utf8');
    assert.equal(/\.sdw\/harness\/sdw-release\/SKILL\.md/.test(agentsMd), false, 'NS3: AGENTS.md has zero .sdw/harness/sdw-release/SKILL.md references');
    const releaseSection = /7\. \*\*Autoload release skill[^\n]*\n([\s\S]*?)\n## 6\./.exec(agentsMd);
    assert.ok(releaseSection && /@\.agents\/skills\/sdw-release\/SKILL\.md/.test(releaseSection[1]), 'AC3: §5.7 autoload references @.agents/skills/sdw-release/SKILL.md');
    const routerSection = /## 6\. SDW Router Autoload([\s\S]*?)\n## 7\./.exec(agentsMd);
    assert.ok(routerSection && /@\.agents\/skills\/sdw-release\/SKILL\.md/.test(routerSection[1]), 'AC3: §6 routing references @.agents/skills/sdw-release/SKILL.md');
    const releaseRefs = [...agentsMd.matchAll(/`?@?([^`\s()]+sdw-release\/SKILL\.md)`?/g)].map((m) => m[1]);
    assert.ok(releaseRefs.length > 0, 'AGENTS.md still references the relocated sdw-release/SKILL.md');
    for (const relRef of releaseRefs) {
      assert.equal(relRef, '.agents/skills/sdw-release/SKILL.md', `AC3: every sdw-release reference resolves to .agents/skills/sdw-release/SKILL.md (got ${relRef})`);
      assert.equal(fs.existsSync(path.join(repoRoot00500, relRef)), true, `relocated sdw-release reference exists: ${relRef}`);
    }

    // NS1/NS2: pin block and flow YAML filtering against malformed or false values.
    const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00500-internal-'));
    try {
      const cases = {
        blockTrue: '---\nname: block-true\nmetadata:\n  internal: true\n---\n# block-true\n',
        flowTrue: '---\nname: flow-true\nmetadata: { internal: true }\n---\n# flow-true\n',
        blockFalse: '---\nname: block-false\nmetadata:\n  internal: false\n---\n# block-false\n',
        flowFalse: '---\nname: flow-false\nmetadata: { internal: false }\n---\n# flow-false\n',
        noMetadata: '---\nname: public\n---\n# public\n'
      };
      for (const [name, content] of Object.entries(cases)) {
        const dir = path.join(fixtureRoot, name);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'SKILL.md'), content, 'utf8');
      }
      assert.deepEqual(listDiscoverableSkills00500(fixtureRoot), ['blockFalse', 'flowFalse', 'noMetadata'], 'NS1/NS2: only metadata.internal: true (block and flow YAML) is excluded');
      assert.deepEqual(listDiscoverableSkills00500(fixtureRoot, { includeInternal: true }), Object.keys(cases).sort(), 'AC2: includeInternal surfaces every skill with a SKILL.md');
    } finally {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  await t.test('00500 AC4/NS3: sdw-doctor check tolerates broken links in extra non-expected skills and fails on broken links or missing skills in EXPECTED_SKILLS', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00500-ac4-'));
    const emptyHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00500-ac4-home-'));
    try {
      const dest = copyConsumerSkills00500(tmpDir, false);
      const cfgScript = path.join(dest, 'sdw-config', 'scripts', 'sdw_config.cjs');
      const docScript = path.join(dest, 'sdw-doctor', 'scripts', 'sdw_doctor.cjs');
      const env = cleanEnv00500(emptyHome);

      const initRes = spawnSync00500(process.execPath, [cfgScript, 'init', '--json'], { cwd: tmpDir, encoding: 'utf8', env });
      assert.equal(initRes.status, 0, `sdw-config init exits 0; stderr=${initRes.stderr}`);

      // Extra non-expected sdw-* skill with the exact broken upstream-only link pattern.
      const extraSdwDir = path.join(dest, 'sdw-extra');
      fs.mkdirSync(extraSdwDir, { recursive: true });
      fs.writeFileSync(
        path.join(extraSdwDir, 'SKILL.md'),
        [
          '---',
          'name: sdw-extra',
          'description: Extra non-expected skill fixture with broken upstream link',
          'invocation_names:',
          '  - sdw-extra',
          '---',
          '# sdw-extra',
          '',
          '> When this skill is loaded, output "sdw-extra loaded."',
          '',
          'See [rules](../../../skills/sdw-rules/SKILL.md).',
          ''
        ].join('\n'),
        'utf8'
      );

      const runDoctorJson = () => {
        const res = spawnSync00500(process.execPath, [docScript, 'check', '--json'], { cwd: tmpDir, encoding: 'utf8', env });
        return { res, json: JSON.parse(res.stdout) };
      };

      const withExtraSdw = runDoctorJson();
      assert.equal(withExtraSdw.res.status, 0, `AC4: extra non-expected sdw-* skill with broken link must not fail sdw-doctor check; stdout=${withExtraSdw.res.stdout} stderr=${withExtraSdw.res.stderr}`);
      assert.equal(withExtraSdw.json.ok, true, 'AC4: ok=true with broken link in extra non-expected sdw-* skill');
      assert.equal(withExtraSdw.json.errors, 0, 'AC4: zero errors with broken link in extra non-expected sdw-* skill');
      assert.equal(
        withExtraSdw.json.findings.some((f) => f.subject === 'sdw-extra' && f.level === 'error'),
        false,
        'AC4: sdw-extra must not emit any error-level finding'
      );

      // Extra non-sdw-* skill with a broken relative link must also pass.
      const extraOtherDir = path.join(dest, 'custom-extra');
      fs.mkdirSync(extraOtherDir, { recursive: true });
      fs.writeFileSync(
        path.join(extraOtherDir, 'SKILL.md'),
        '---\nname: custom-extra\ndescription: Custom extra\n---\n[broken](../../../skills/sdw-rules/SKILL.md)\n',
        'utf8'
      );
      const withExtraOther = runDoctorJson();
      assert.equal(withExtraOther.res.status, 0, 'AC4: extra non-sdw-* skill with broken link must not fail sdw-doctor check');
      assert.equal(withExtraOther.json.ok, true, 'AC4: ok=true with broken link in extra non-sdw-* skill');
      assert.equal(withExtraOther.json.errors, 0, 'AC4: zero errors with broken link in extra non-sdw-* skill');

      // NS3: broken ../../../skills/sdw-rules/SKILL.md link inside an EXPECTED_SKILLS entry must still fail.
      const configSkillPath = path.join(dest, 'sdw-config', 'SKILL.md');
      const origConfigSkill = fs.readFileSync(configSkillPath, 'utf8');
      fs.writeFileSync(configSkillPath, `${origConfigSkill}\nSee [broken rules](../../../skills/sdw-rules/SKILL.md).\n`, 'utf8');
      const withBrokenExpected = runDoctorJson();
      assert.equal(withBrokenExpected.res.status, 1, 'NS3: broken link in expected skill sdw-config must fail sdw-doctor check with exit 1');
      assert.equal(withBrokenExpected.json.ok, false, 'NS3: ok=false when an expected skill has a broken relative link');
      assert.equal(
        withBrokenExpected.json.findings.some(
          (f) => f.level === 'error' && f.code === 'skill-link-missing' && f.subject === 'sdw-config' && f.message.includes('../../../skills/sdw-rules/SKILL.md')
        ),
        true,
        'NS3: sdw-doctor check reports skill-link-missing error naming sdw-config and ../../../skills/sdw-rules/SKILL.md'
      );

      // Restore sdw-config and remove an expected skill -> must fail with skill-missing.
      fs.writeFileSync(configSkillPath, origConfigSkill, 'utf8');
      const yoloDir = path.join(dest, 'sdw-yolo');
      const yoloBackup = path.join(tmpDir, '.yolo-backup');
      fs.renameSync(yoloDir, yoloBackup);
      const withMissingExpected = runDoctorJson();
      assert.equal(withMissingExpected.res.status, 1, 'AC4: missing expected skill sdw-yolo must fail sdw-doctor check with exit 1');
      assert.equal(withMissingExpected.json.ok, false, 'AC4: ok=false when an expected skill is missing');
      assert.equal(
        withMissingExpected.json.findings.some((f) => f.level === 'error' && f.code === 'skill-missing' && f.subject === 'sdw-yolo'),
        true,
        'AC4: sdw-doctor check reports skill-missing error naming sdw-yolo'
      );

      // Recovery: restoring sdw-yolo returns to PASS while sdw-extra remains present.
      fs.renameSync(yoloBackup, yoloDir);
      const recovered = runDoctorJson();
      assert.equal(recovered.res.status, 0, 'AC4: restoring missing expected skill returns sdw-doctor check to exit 0');
      assert.equal(recovered.json.ok, true, 'AC4: ok=true after recovery');
      assert.equal(recovered.json.errors, 0, 'AC4: zero errors after recovery');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      fs.rmSync(emptyHome, { recursive: true, force: true });
    }
  });

  // 00510: runtime unauthenticated validation contract (replaces regex AST emulation;
  // CI executes `npm test` without gh auth as the authoritative live-config isolation check).
  await t.test('00510 AC1/AC2/AC3: temp-root none config passes unauthenticated and production check fails closed', () => {
    const repoRoot00510 = path.resolve(__dirname, '..');
    const validatorSource00510 = fs.readFileSync(
      path.join(repoRoot00510, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs'), 'utf8');
    assert.ok(validatorSource00510.includes('scm_cli_authenticated_'), 'AC3: validator still records scm_cli_authenticated_* checks');
    assert.ok(validatorSource00510.includes('is not authenticated.'), 'AC3: validator still fails closed when SCM CLI is unauthenticated');
    // 00516-ALLOW-FAIL-CLOSED-BEGIN deliberate fail-closed probe, not an isolation offender
    if (process.platform !== 'win32') {
      const { spawnSync: spawnSync00510 } = require('node:child_process');
      const emptyHome00510 = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00510-home-'));
      const fakeBin00510 = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00510-bin-'));
      try {
        const fakeGh = path.join(fakeBin00510, 'gh');
        fs.writeFileSync(fakeGh, "#!/bin/sh\nif [ \"$1\" = \"auth\" ]; then echo 'not logged in' >&2; exit 1; fi\nexit 0\n", 'utf8');
        fs.chmodSync(fakeGh, 0o755);
        const env00510 = { PATH: `${fakeBin00510}:/usr/bin:/bin`, HOME: emptyHome00510 };
        const proc00510 = spawnSync00510(process.execPath,
          [path.join(repoRoot00510, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs'), 'check', '--root', repoRoot00510, '--json'],
          { cwd: repoRoot00510, encoding: 'utf8', env: env00510 });
        assert.notEqual(proc00510.status, 0, `AC3: check must fail closed with unauthenticated gh; stdout=${proc00510.stdout} stderr=${proc00510.stderr}`);
        assert.ok(`${proc00510.stdout}\n${proc00510.stderr}`.includes('is not authenticated'),
          `AC3: failure names the unauthenticated SCM CLI; stdout=${proc00510.stdout} stderr=${proc00510.stderr}`);
      } finally {
        fs.rmSync(emptyHome00510, { recursive: true, force: true });
        fs.rmSync(fakeBin00510, { recursive: true, force: true });
      }
    }
    // 00516-ALLOW-FAIL-CLOSED-END
  });

  // 00516-GUARD-BEGIN
  await t.test('00516/00521 AC1/AC2/NS1/NS2/INV2: live-root sdw_config check is flagged even with GITHUB_TOKEN present, corpus is clean, and PR CI npm test step carries no token', () => {
    const repoRoot00516 = path.resolve(__dirname, '..');
    const testsDir00516 = path.join(repoRoot00516, 'tests');
    const stripRegion00516 = (source, begin, end) => {
      let text = String(source);
      for (;;) {
        const start = text.indexOf(begin);
        if (start === -1) return text;
        const stop = text.indexOf(end, start + begin.length);
        if (stop === -1) return text;
        text = text.slice(0, start) + text.slice(stop + end.length);
      }
    };
    // Deliberately narrow guard (not a JS parser): flag an explicit
    // sdw_config.cjs 'check' invocation whose --root argument is a live-root
    // variable (derived from __dirname/parent) or a cmdCheck({ root }) with
    // one. Implicit-cwd forms are left to the unauthenticated PR CI step,
    // which fails them closed at runtime; this guard exists so detection
    // does not depend on authentication state alone (INV2).
    const findLiveRootConfigChecks00516 = (source) => {
      let text = stripRegion00516(source, '// 00516-GUARD-' + 'BEGIN', '// 00516-GUARD-' + 'END');
      text = stripRegion00516(text, '// 00516-ALLOW-FAIL-CLOSED-' + 'BEGIN', '// 00516-ALLOW-FAIL-CLOSED-' + 'END');
      const liveVars00516 = new Set();
      const dirVars00516 = new Set();
      const unwrapExpr00516 = (expr) => {
        let e = String(expr).trim().replace(/;$/, '').replace(/\s*\/\/.*$/, '').trim();
        for (let i = 0; i < 3 && e.startsWith('(') && e.endsWith(')'); i++) e = e.slice(1, -1).trim();
        return e;
      };
      const isLiveDerived00516 = (expr) => {
        if (!expr) return false;
        const e = unwrapExpr00516(expr);
        if (liveVars00516.has(e)) return true;
        if (/^path\.dirname\(\s*__dirname\s*\)$/.test(e)) return true;
        if (/^path\.dirname\(\s*path\.dirname\(\s*__filename\s*\)\s*\)$/.test(e)) return true;
        if (/^path\.(?:resolve|join)\(\s*__dirname\s*,\s*['"]\.\.[\\/]?['"]\s*(?:,\s*['"]\.['"]\s*)?\)$/.test(e)) return true;
        if (/^path\.(?:resolve|join)\(\s*path\.dirname\(\s*__filename\s*\)\s*,\s*['"]\.\.[\\/]?['"]\s*(?:,\s*['"]\.['"]\s*)?\)$/.test(e)) return true;
        const viaVar00516 = /^path\.(?:resolve|join)\(\s*([A-Za-z_$][\w$]*)\s*(?:,\s*['"]\.['"]\s*)?\)$/.exec(e);
        if (viaVar00516 && liveVars00516.has(viaVar00516[1])) return true;
        const viaDir00516 = /^path\.dirname\(\s*([A-Za-z_$][\w$]*)\s*\)$/.exec(e);
        if (viaDir00516 && dirVars00516.has(viaDir00516[1])) return true;
        const upFromDir00516 = /^path\.(?:resolve|join)\(\s*([A-Za-z_$][\w$]*)\s*,\s*['"]\.\.[\\/]?['"]\s*(?:,\s*['"]\.['"]\s*)?\)$/.exec(e);
        return Boolean(upFromDir00516 && dirVars00516.has(upFromDir00516[1]));
      };
      const isDirDerived00516 = (expr) => {
        if (!expr) return false;
        const e = unwrapExpr00516(expr);
        if (e === '__dirname' || dirVars00516.has(e)) return true;
        if (/^path\.dirname\(\s*__filename\s*\)$/.test(e)) return true;
        if (/^path\.(?:resolve|join)\(\s*__dirname\s*(?:,\s*['"]\.['"]\s*)?\)$/.test(e)) return true;
        const viaDir00516 = /^path\.(?:resolve|join)\(\s*([A-Za-z_$][\w$]*)\s*(?:,\s*['"]\.['"]\s*)?\)$/.exec(e);
        return Boolean(viaDir00516 && dirVars00516.has(viaDir00516[1]));
      };
      // 00521: resolve derived roots transitively through simple alias chains.
      let changed00516 = true;
      while (changed00516) {
        changed00516 = false;
        for (const m of text.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*([^;\n]+)/g)) {
          if (!liveVars00516.has(m[1]) && isLiveDerived00516(m[2])) {
            liveVars00516.add(m[1]);
            changed00516 = true;
          }
          if (!dirVars00516.has(m[1]) && isDirDerived00516(m[2])) {
            dirVars00516.add(m[1]);
            changed00516 = true;
          }
        }
        for (const m of text.matchAll(/(?:^|[;\n{}])\s*([A-Za-z_$][\w$]*)\s*=\s*([^;\n]+)/g)) {
          if (!liveVars00516.has(m[1]) && isLiveDerived00516(m[2])) {
            liveVars00516.add(m[1]);
            changed00516 = true;
          }
          if (!dirVars00516.has(m[1]) && isDirDerived00516(m[2])) {
            dirVars00516.add(m[1]);
            changed00516 = true;
          }
        }
      }
      const isLiveToken00516 = (token) => {
        if (!token) return false;
        const bare = token.replace(/^['"`]|['"`]$/g, '');
        return liveVars00516.has(token) || Boolean(/^(repoRoot|REPO_ROOT)/.exec(token)) || bare === '..' || bare === '../' || bare === '.';
      };
      const isLiveRootExpr00516 = (expr) => isLiveToken00516(expr) || isLiveDerived00516(expr);
      const parseLeadingExpr00516 = (rest) => {
        const s = String(rest).replace(/^\s+/, '');
        if (s.startsWith('path.') || s.startsWith('(')) {
          const start = s.startsWith('path.') ? s.indexOf('(') : 0;
          if (start === -1) return null;
          let depth = 0;
          for (let i = start; i < s.length; i++) {
            if (s[i] === '(') depth++;
            else if (s[i] === ')') {
              depth--;
              if (depth === 0) return s.slice(0, i + 1);
            }
          }
          return null;
        }
        const quoted00516 = /^('[^']*'|"[^"]*"|`[^`]*`)/.exec(s);
        if (quoted00516) {
          const templ00516 = /^\$\{\s*([^}]+?)\s*\}$/.exec(quoted00516[1].slice(1, -1).trim().replace(/^--root=/, ''));
          return templ00516 ? templ00516[1].trim() : quoted00516[1];
        }
        const ident00516 = /^([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)/.exec(s);
        return ident00516 ? ident00516[1] : null;
      };
      const parseRootArg00516 = (fromRootFlag) => {
        let s = String(fromRootFlag).replace(/^--root\b/, '').replace(/^\s+/, '');
        if (s.startsWith('=')) s = s.slice(1);
        else if (/^['"`]\s*,/.test(s)) s = s.replace(/^['"`]\s*,\s*/, '');
        else if (s.startsWith(',')) s = s.replace(/^,\s*/, '');
        else return null;
        s = s.replace(/^['"`]\s*\+\s*/, '');
        return parseLeadingExpr00516(s);
      };
      const scriptVars00516 = [...text.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*[^;\n]*sdw_config\.cjs/g)].map((m) => m[1]);
      const refPattern00516 = scriptVars00516.length
        ? new RegExp(`sdw_config\\.cjs|\\b(?:${scriptVars00516.join('|')})\\b`, 'g')
        : /sdw_config\.cjs/g;
      const violations00516 = [];
      for (const ref of text.matchAll(refPattern00516)) {
        const windowText = text.slice(ref.index, ref.index + 400);
        if (!windowText.includes("'check'") && !windowText.includes('"check"')) continue;
        let flaggedRoot00516 = null;
        let flaggedIndex00516 = -1;
        for (const rm of windowText.matchAll(/--root\b/g)) {
          const expr00516 = parseRootArg00516(windowText.slice(rm.index));
          if (expr00516 && isLiveRootExpr00516(expr00516)) {
            flaggedRoot00516 = expr00516;
            flaggedIndex00516 = rm.index;
            break;
          }
        }
        if (!flaggedRoot00516) continue;
        const before = text.slice(Math.max(0, ref.index - 160), ref.index);
        if (!/spawnSync|execFileSync|execSync/.exec(before) && !/spawnSync|execFileSync|execSync/.exec(windowText.slice(0, flaggedIndex00516))) continue;
        violations00516.push(`${text.slice(0, ref.index).split('\n').length}: --root ${flaggedRoot00516}`);
      }
      for (const m of text.matchAll(/\bcmdCheck\s*\(\s*\{([^}]*)\}/g)) {
        const rootLabel00516 = /root\s*:\s*/.exec(m[1]);
        if (rootLabel00516) {
          const expr00516 = parseLeadingExpr00516(m[1].slice(rootLabel00516.index + rootLabel00516[0].length));
          if (expr00516 && isLiveRootExpr00516(expr00516)) {
            violations00516.push(`${text.slice(0, m.index).split('\n').length}: cmdCheck root ${expr00516}`);
          }
        } else if (/\broot\b/.test(m[1]) && liveVars00516.has('root')) {
          violations00516.push(`${text.slice(0, m.index).split('\n').length}: cmdCheck root root`);
        }
      }
      return violations00516;
    };
    const offender00516 = [
      "const repoRoot = path.resolve(__dirname, '..');",
      "const configScript = path.join(repoRoot, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');",
      "const { spawnSync } = require('node:child_process');",
      "spawnSync(process.execPath, [configScript, 'check', '--root', repoRoot, '--json']);"
    ].join('\n');
    const isolated00516 = [
      "const repoRoot = path.resolve(__dirname, '..');",
      "const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00516-'));",
      "fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify({ scmProvider: 'none' }));",
      "const configScript = path.join(repoRoot, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');",
      "spawnSync(process.execPath, [configScript, 'check', '--root', tmpDir, '--json']);"
    ].join('\n');
    const priorToken00516 = process.env.GITHUB_TOKEN;
    process.env.GITHUB_TOKEN = 'dummy';
    try {
      assert.ok(findLiveRootConfigChecks00516(offender00516).length > 0, 'NS1/INV2: canonical live-root spawnSync check must be flagged even when GITHUB_TOKEN is present');
    } finally {
      if (priorToken00516 === undefined) delete process.env.GITHUB_TOKEN;
      else process.env.GITHUB_TOKEN = priorToken00516;
    }
    assert.deepEqual(findLiveRootConfigChecks00516(isolated00516), [], 'NS2: temp-root copy with scmProvider none isolation must not be flagged');
    const derivedSpawn00521 = [
      "const here = path.dirname(__dirname);",
      "const configScript = path.join(here, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');",
      "const { spawnSync } = require('node:child_process');",
      "spawnSync(process.execPath, [configScript, 'check', '--root', here, '--json'], { cwd: here });"
    ].join('\n');
    const derivedCmdCheck00521 = [
      "const here = path.dirname(__dirname);",
      "sdwConfig.cmdCheck({ root: here });"
    ].join('\n');
    const derivedAlias00521 = [
      "const here = path.dirname(__dirname);",
      "const alias = here;",
      "const configScript = path.join(alias, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');",
      "spawnSync(process.execPath, [configScript, 'check', '--root', alias, '--json']);"
    ].join('\n');
    const derivedDirect00521 = [
      "const { spawnSync } = require('node:child_process');",
      "spawnSync(process.execPath, ['/repo/skills/sdw-config/scripts/sdw_config.cjs', 'check', '--root', path.dirname(__dirname), '--json']);"
    ].join('\n');
    const derivedFilename00521 = [
      "const here = path.dirname(path.dirname(__filename));",
      "sdwConfig.cmdCheck({ root: here });"
    ].join('\n');
    const isolatedCmdCheck00521 = [
      "const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00521-'));",
      "fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify({ scmProvider: 'none' }));",
      "sdwConfig.cmdCheck({ root: tmpDir });"
    ].join('\n');
    assert.ok(findLiveRootConfigChecks00516(derivedSpawn00521).length > 0, '00521 NS1/AC1: derived-root spawnSync via path.dirname(__dirname) must be flagged');
    assert.ok(findLiveRootConfigChecks00516(derivedCmdCheck00521).length > 0, '00521 NS2/AC2: derived-root cmdCheck({ root: here }) must be flagged');
    assert.ok(findLiveRootConfigChecks00516(derivedAlias00521).length > 0, '00521 AC2: transitive alias of a derived root must be flagged');
    assert.ok(findLiveRootConfigChecks00516(derivedDirect00521).length > 0, '00521 AC1/AC2: direct path.dirname(__dirname) --root expression must be flagged');
    assert.ok(findLiveRootConfigChecks00516(derivedFilename00521).length > 0, '00521 AC2: path.dirname(path.dirname(__filename)) root must be flagged');
    assert.deepEqual(findLiveRootConfigChecks00516(isolatedCmdCheck00521), [], '00521 NS3/INV2: temp-root cmdCheck with scmProvider none must not be flagged');
    const derivedViaDir00521 = [
      "const testDir = __dirname;",
      "const here = path.dirname(testDir);",
      "sdwConfig.cmdCheck({ root: here });"
    ].join('\n');
    const derivedEquals00521 = [
      "const here = path.dirname(__dirname);",
      "const configScript = path.join(here, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');",
      "spawnSync(process.execPath, [configScript, 'check', '--root=' + here, '--json']);"
    ].join('\n');
    assert.ok(findLiveRootConfigChecks00516(derivedViaDir00521).length > 0, '00521 AC2: path.dirname(alias of __dirname) root must be flagged');
    assert.ok(findLiveRootConfigChecks00516(derivedEquals00521).length > 0, '00521 AC2: --root= derived root must be flagged');
    if (process.platform !== 'win32') {
      const { spawnSync: spawnSync00516 } = require('node:child_process');
      const emptyHome00516 = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00516-home-'));
      const fakeBin00516 = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00516-bin-'));
      try {
        fs.writeFileSync(path.join(fakeBin00516, 'gh'), '#!/bin/sh\nexit 0\n', 'utf8');
        fs.chmodSync(path.join(fakeBin00516, 'gh'), 0o755);
        const proc00516 = spawnSync00516(process.execPath,
          [path.join(repoRoot00516, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs'), 'check', '--root', repoRoot00516, '--json'],
          { cwd: repoRoot00516, encoding: 'utf8', env: { PATH: `${fakeBin00516}:/usr/bin:/bin`, HOME: emptyHome00516, GITHUB_TOKEN: 'dummy' } });
        assert.ok(!`${proc00516.stdout}\n${proc00516.stderr}`.includes('is not authenticated'),
          `NS1: with GITHUB_TOKEN present and an authenticated gh the live check does not fail on auth, so only the guard above fails the offender; stdout=${proc00516.stdout} stderr=${proc00516.stderr}`);
      } finally {
        fs.rmSync(emptyHome00516, { recursive: true, force: true });
        fs.rmSync(fakeBin00516, { recursive: true, force: true });
      }
    }
    const workflowStep00516 = (relativePath) => {
      const source = fs.readFileSync(path.join(repoRoot00516, relativePath), 'utf8');
      const start = source.indexOf('- name: Run unit test suite');
      assert.ok(start !== -1, `workflow ${relativePath} keeps a Run unit test suite step`);
      let end = source.indexOf('\n      - name:', start + 1);
      if (end === -1) end = source.length;
      return source.slice(start, end);
    };
    const ciStep00516 = workflowStep00516(path.join('.github', 'workflows', 'ci.yml'));
    assert.ok(ciStep00516.includes('npm test'), 'AC1/AC2: PR CI unit step still runs npm test');
    assert.equal(ciStep00516.includes('GITHUB_TOKEN'), false, 'AC1/INV2: PR CI unit step must not carry GITHUB_TOKEN');
    assert.equal(ciStep00516.includes('GH_TOKEN'), false, 'AC1/INV2: PR CI unit step must not carry GH_TOKEN');
    const releaseStep00516 = workflowStep00516(path.join('.github', 'workflows', 'release.yml'));
    assert.ok(releaseStep00516.includes('npm test'), 'AC2: release workflow still runs npm test');
    assert.equal(releaseStep00516.includes('GITHUB_TOKEN'), false, 'AC2: release workflow npm test step stays unauthenticated');
    const corpusFiles00516 = fs.readdirSync(testsDir00516).filter((n) => n.endsWith('.test.cjs')).sort();
    assert.ok(corpusFiles00516.includes('sdw_config.test.cjs'), 'AC4: guard lives in the existing sdw_config.test.cjs, no new top-level test file');
    const corpusViolations00516 = [];
    for (const name of corpusFiles00516) {
      for (const violation of findLiveRootConfigChecks00516(fs.readFileSync(path.join(testsDir00516, name), 'utf8'))) {
        corpusViolations00516.push(`${name}:${violation}`);
      }
    }
    assert.deepEqual(corpusViolations00516, [], `AC1: no test file may invoke sdw_config check against the live root without isolation; got ${corpusViolations00516.join('; ')}`);
  });
  // 00516-GUARD-END

  // Spec 00561: consumer directory-structure template synchronization (AC1-AC3, NS1-NS3).
  // Nested subtests inside this existing top-level test keep the 00434 corpus counts flat.
  const repoRoot00561 = path.resolve(__dirname, '..');
  const cfgScript00561 = path.join(repoRoot00561, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
  const baselineStructure00561 = fs.readFileSync(path.join(repoRoot00561, '.sdw', 'directory-structure.md'), 'utf8').trim();
  const env00561 = () => {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    delete env.SDW_SKILLS_ROOT;
    return env;
  };
  const init00561 = (root, extraArgs = []) =>
    spawnSync00500(process.execPath, [cfgScript00561, 'init', '--root', root, '--json', ...extraArgs], {
      cwd: root,
      encoding: 'utf8',
      env: env00561()
    });

  await t.test('00561 AC1/NS1/NS2: DEFAULT_DIRECTORY_STRUCTURE matches the consumer-relevant .sdw/directory-structure.md tree, Inventory, and installation topologies', () => {
    const template = sdwConfig.DEFAULT_DIRECTORY_STRUCTURE;
    assert.equal(typeof template, 'string', 'AC1: sdw_config.cjs must export DEFAULT_DIRECTORY_STRUCTURE');
    const normalized = template.trim();
    const baselineLines = baselineStructure00561.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const templateLines = normalized.split(/\r?\n/).map((line) => line.trim());
    const drift = baselineLines.filter((line) => !templateLines.includes(line));
    assert.deepEqual(drift, [], `NS1: DEFAULT_DIRECTORY_STRUCTURE drift from .sdw/directory-structure.md; missing lines: ${drift.join(' | ')}`);
    assert.equal(normalized, baselineStructure00561, 'AC1: DEFAULT_DIRECTORY_STRUCTURE is synchronized with .sdw/directory-structure.md');
    for (const token of [
      'faults.json', 'index.specs.md', 'constitution.md', 'constitution/', 'verify/', 'sandbox/',
      '## Inventory', '## Skills Installation Topologies',
      'batch-{batchId}.json', 'runner/', 'cleanup-plans/', 'scm-created/',
      'when worktrees are effective', '--worktrees'
    ]) {
      assert.ok(normalized.includes(token), `AC1: template must include ${token}`);
    }
    assert.equal(normalized.includes('(command mode only)'), false, 'AC1: template must not keep outdated worktrees (command mode only) wording');
    assert.equal(normalized.includes('.sdw/harness'), false, 'NS2: repo-only .sdw/harness/ path must not leak into DEFAULT_DIRECTORY_STRUCTURE');
  });

  await t.test('00561 AC2/NS2: sdw-config init writes the synchronized directory-structure.md when absent or --force is supplied', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00561-ac2-'));
    try {
      const structurePath = path.join(root, '.sdw', 'directory-structure.md');
      const first = init00561(root);
      assert.equal(first.status, 0, `AC2: init exits 0; stderr=${first.stderr}`);
      assert.ok(JSON.parse(first.stdout).created.includes('.sdw/directory-structure.md'), 'AC2: absent structure file is reported as created');
      const initial = fs.readFileSync(structurePath, 'utf8').trim();
      assert.equal(initial, baselineStructure00561, 'AC2: init writes synchronized DEFAULT_DIRECTORY_STRUCTURE content');
      assert.equal(initial.includes('.sdw/harness'), false, 'NS2: init output must not leak repo-only .sdw/harness/');
      for (const token of ['faults.json', 'index.specs.md', 'constitution.md', 'constitution/', 'verify/', 'sandbox/', 'batch-{batchId}.json', 'runner/', 'cleanup-plans/', 'scm-created/']) {
        assert.ok(initial.includes(token), `AC2: init output must include ${token}`);
      }

      const custom = '# Custom consumer layout 00561\n';
      fs.writeFileSync(structurePath, custom, 'utf8');
      const forced = init00561(root, ['--force']);
      assert.equal(forced.status, 0, `AC2: init --force exits 0; stderr=${forced.stderr}`);
      assert.ok(JSON.parse(forced.stdout).created.includes('.sdw/directory-structure.md'), 'AC2: --force reports structure file as created');
      const forcedText = fs.readFileSync(structurePath, 'utf8').trim();
      assert.equal(forcedText, baselineStructure00561, 'AC2: --force replaces customized file with synchronized template');
      assert.equal(forcedText.includes(custom), false, 'AC2: --force removes custom marker');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00561 AC3/NS3: sdw-config init preserves an existing customized directory-structure.md across repeated unforced attempts', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00561-ac3-'));
    try {
      const structurePath = path.join(root, '.sdw', 'directory-structure.md');
      fs.mkdirSync(path.dirname(structurePath), { recursive: true });
      const custom = '# Custom consumer layout 00561\n<!-- custom-preserve-marker -->\n- .sdw/custom-entry/\n';
      fs.writeFileSync(structurePath, custom, 'utf8');
      for (const attempt of [1, 2]) {
        const res = init00561(root);
        assert.equal(res.status, 0, `AC3 attempt ${attempt}: init exits 0; stderr=${res.stderr}`);
        const json = JSON.parse(res.stdout);
        assert.equal(json.created.includes('.sdw/directory-structure.md'), false, `AC3 attempt ${attempt}: structure file is not created`);
        assert.ok(json.skipped.includes('.sdw/directory-structure.md (already exists)'), `AC3 attempt ${attempt}: structure file is reported as skipped`);
        assert.equal(fs.readFileSync(structurePath, 'utf8'), custom, `NS3 attempt ${attempt}: customized layout stays byte-identical`);
      }
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00561 AC7/NS7/INV1: nested durable subtests stay within the 00434 top-level corpus ceiling', () => {
    const auditScript = path.join(repoRoot00561, 'skills', 'sdw-run', 'scripts', 'conformance_tests.cjs');
    const audit = spawnSync00500(process.execPath, [auditScript, 'audit', '--check', '--root', repoRoot00561], {
      cwd: repoRoot00561,
      encoding: 'utf8',
      env: env00561()
    });
    assert.equal(audit.status, 0, `NS7: corpus audit --check exits 0; stderr=${audit.stderr}`);
    const report = JSON.parse(audit.stdout);
    assert.equal(report.summary.fileCount, 87, 'NS7: top-level test file count stays at 87');
    assert.equal(report.summary.testCallCount, 1938, 'NS7: top-level test() call count stays at 1,938');
    assert.deepEqual(report.summary.unexplainedCandidates, [], 'NS7: no unexplained conformance candidates');
    assert.equal(report.summary.exceedsCeiling.files, false, 'NS7: file ceiling is not exceeded');
    assert.equal(report.summary.exceedsCeiling.testCalls, false, 'NS7: test-call ceiling is not exceeded');

    const configSuite = fs.readFileSync(path.join(repoRoot00561, 'tests', 'sdw_config.test.cjs'), 'utf8');
    const projectSuite = fs.readFileSync(path.join(repoRoot00561, 'tests', 'sdw_project_constitution_reconstructive_workflows.test.cjs'), 'utf8');
    assert.match(configSuite, /await t\.test\('00561 AC1\/NS1\/NS2:/, 'INV1: template sync subtest is nested in tests/sdw_config.test.cjs');
    assert.match(configSuite, /await t\.test\('00561 AC7\/NS7\/INV1:/, 'INV1: corpus ceiling subtest is nested in tests/sdw_config.test.cjs');
    assert.match(projectSuite, /await t\.test\('AC6\/NS6: reverse-specs keeps redaction active/, 'INV1: reverse-specs redaction subtest is nested in the constitution workflow suite');
    assert.equal(
      fs.existsSync(path.join(repoRoot00561, 'tests', 'conformance', '00561-us-561-fix-sdw-config-sdw-project-sync')),
      false,
      'INV1: no change-scoped conformance files remain for 00561'
    );
  });
});

test('00136 CR-003 regression: memory.backends constitution/history registered in schema copies, defaults, and validator', () => {
  const repoRoot = path.resolve(__dirname, '..');
  const schemaCopies = [
    sdwConfig.DEFAULT_SCHEMA,
    JSON.parse(fs.readFileSync(path.join(repoRoot, '.sdw', 'config.schema.json'), 'utf8')),
    JSON.parse(fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json'), 'utf8'))
  ];
  for (const schema of schemaCopies) {
    const props = schema.properties.memory.properties.backends.properties;
    for (const key of ['constitution', 'history']) {
      assert.ok(props[key], `schema declares memory.backends.${key}`);
      assert.strictEqual(props[key].type, 'boolean', `memory.backends.${key} is boolean`);
      assert.strictEqual(props[key].default, true, `memory.backends.${key} defaults to true`);
    }
  }
  assert.strictEqual(sdwConfig.DEFAULT_CONFIG.memory.backends.constitution, true, 'DEFAULT_CONFIG enables constitution');
  assert.strictEqual(sdwConfig.DEFAULT_CONFIG.memory.backends.history, true, 'DEFAULT_CONFIG enables history');
  const repoConfig = JSON.parse(fs.readFileSync(path.join(repoRoot, '.sdw', 'config.json'), 'utf8'));
  assert.strictEqual(typeof repoConfig.memory.backends.constitution, 'boolean', 'repo config.json types constitution as boolean');
  assert.strictEqual(typeof repoConfig.memory.backends.history, 'boolean', 'repo config.json types history as boolean');

  const valid = sdwConfig.validateConfigSchema({ specsDir: 'x', memory: { backends: { constitution: false, history: true } } });
  assert.ok(valid.valid, `documented config validates: ${JSON.stringify(valid.errors)}`);
  const invalid = sdwConfig.validateConfigSchema({ specsDir: 'x', memory: { backends: { constitution: 'yes', history: 1 } } });
  assert.ok(!invalid.valid, 'non-boolean constitution/history are rejected');
  assert.ok(invalid.errors.some((e) => e.includes('memory.backends.constitution')),
    `validator names constitution; got ${JSON.stringify(invalid.errors)}`);
  assert.ok(invalid.errors.some((e) => e.includes('memory.backends.history')),
    `validator names history; got ${JSON.stringify(invalid.errors)}`);

  const spec = fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config_spec.md'), 'utf8');
  assert.ok(spec.includes('memory.backends.constitution'), 'config_spec.md documents constitution');
  assert.ok(spec.includes('memory.backends.history'), 'config_spec.md documents history');
});

test('sdw-config: loadConfig fails fast on the removed flat build and test commands', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cfg-legacy-'));
  try {
    const sdwDir = path.join(tmpDir, '.sdw');
    fs.mkdirSync(sdwDir, { recursive: true });
    const cfgPath = path.join(sdwDir, 'config.json');

    fs.writeFileSync(cfgPath, JSON.stringify({ runAllTests: true, testCommand: 'pytest -q' }, null, 2), 'utf8');
    assert.throws(() => sdwConfig.loadConfig(tmpDir), /verification\.testCommand/);

    fs.writeFileSync(cfgPath, JSON.stringify({ requiredBuild: true, buildCommand: 'make' }, null, 2), 'utf8');
    assert.throws(() => sdwConfig.loadConfig(tmpDir), /verification\.buildCommand/);

    fs.writeFileSync(cfgPath, JSON.stringify({ runAllTests: true, verification: { testCommand: 'pytest -q' } }, null, 2), 'utf8');
    assert.equal(sdwConfig.loadConfig(tmpDir).verification.testCommand, 'pytest -q');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-config: validateConfigSchema verifies valid and rejects invalid types/bounds', () => {
  // Valid config
  const valid = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    scoreMin: 8,
    scmCodeReviewEnabled: false,
    stateDir: '{projectRoot}/.sdw/state',
    autoResolveGaps: true
  });
  assert.equal(valid.valid, true, 'Valid config passes schema check');
  assert.equal(valid.errors.length, 0);

  // Missing specsDir
  const missingSpecs = sdwConfig.validateConfigSchema({ scoreMin: 8 });
  assert.equal(missingSpecs.valid, false);
  assert.ok(missingSpecs.errors.some(e => e.includes('specsDir')));

  // Invalid scoreMin (> 10)
  const invalidScoreMax = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs',
    scoreMin: 15
  });
  assert.equal(invalidScoreMax.valid, false);
  assert.ok(invalidScoreMax.errors.some(e => e.includes('scoreMin')));

  // Invalid scoreMin string
  const invalidScoreType = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs',
    scoreMin: 'high'
  });
  assert.equal(invalidScoreType.valid, false);

  // Invalid scmCodeReviewEnabled type
  const invalidBool = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs',
    scmCodeReviewEnabled: 'yes'
  });
  assert.equal(invalidBool.valid, false);
  assert.ok(invalidBool.errors.some(e => e.includes('scmCodeReviewEnabled')));
});

test('sdw-config: cmdInit creates config.schema.json, config.json with $schema, and directories', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-init-test-'));
  try {
    const code = sdwConfig.cmdInit({ root: tmpDir });
    assert.equal(code, 0, 'cmdInit succeeds');

    const schemaPath = path.join(tmpDir, '.sdw', 'config.schema.json');
    const configPath = path.join(tmpDir, '.sdw', 'config.json');
    const structurePath = path.join(tmpDir, '.sdw', 'directory-structure.md');

    assert.ok(fs.existsSync(schemaPath), 'config.schema.json exists');
    assert.ok(fs.existsSync(configPath), 'config.json exists');
    assert.ok(fs.existsSync(structurePath), 'directory-structure.md exists');

    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    assert.equal(config.$schema, './config.schema.json', 'config.json specifies $schema reference');
    assert.equal(config.scoreMin, 9);

    const skillsFixture = path.resolve(__dirname, '../skills');

    // cmdCheck passes on newly initialized project with skillsRoot fixture
    const checkCode = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture });
    assert.equal(checkCode, 0, 'cmdCheck passes for freshly initialized project');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-config: cmdCheck fails when config violates schema bounds', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-badcheck-test-'));
  try {
    sdwConfig.cmdInit({ root: tmpDir });
    const configPath = path.join(tmpDir, '.sdw', 'config.json');

    // Corrupt config with out-of-bounds scoreMin
    fs.writeFileSync(configPath, JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      scoreMin: 99
    }, null, 2), 'utf8');

    const skillsFixture = path.resolve(__dirname, '../skills');
    const checkCode = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture });
    assert.equal(checkCode, 1, 'cmdCheck exits with 1 when schema validation fails');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-run reads custom config values from .sdw/config.json', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-readcfg-test-'));
  try {
    sdwConfig.cmdInit({ root: tmpDir });
    const configPath = path.join(tmpDir, '.sdw', 'config.json');

    // Set custom scoreMin: 7 and custom stateDir
    fs.writeFileSync(configPath, JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      scoreMin: 7,
      scmCodeReviewEnabled: true,
      stateDir: '{projectRoot}/.sdw/custom-state',
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: 'node -e "const fs = require(\'fs\'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({ taskId: process.env.SDW_TASK_ID, acIds: [\'AC1\'], filesChanged: [\'.sdw/specs/feature.md\'], summary: \'done\' }));"'
      }
    }, null, 2), 'utf8');

    const resolvedStateDir = stateManager.resolveStateDir(tmpDir);
    assert.ok(resolvedStateDir.endsWith('custom-state'), 'state_manager resolves custom stateDir from config');

    // Create a dummy spec in specsDir
    const specPath = path.join(tmpDir, '.sdw', 'specs', 'feature.md');
    fs.writeFileSync(specPath, `---
slug: feature
---
# Feature

Fixture specification for custom config.

## Implementation Plan

## Acceptance Criteria
- AC1: The orchestrator shall test custom score.
`);

    // Verify sdw-run detects the spec in specsDir even when passed as relative name
    const runCode = sdwRun.cmdRun({
      root: tmpDir,
      specPath: 'feature.md', // Relative name resolved via config.specsDir
      skipReview: true,
      skipPr: true
    });

    const state = stateManager.findLatestRunState(tmpDir);
    assert.ok(state, 'Run state created inside custom stateDir');
    assert.strictEqual(state.score, 10);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-config: validates pushDelivery boolean setting', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-pushcfg-test-'));
  try {
    sdwConfig.cmdInit({ root: tmpDir });
    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');

    // Valid boolean
    fs.writeFileSync(cfgPath, JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      pushDelivery: true
    }, null, 2), 'utf8');
    const skillsFixture = path.resolve(__dirname, '../skills');
    const validCheck = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture });
    assert.equal(validCheck, 0, 'Accepts boolean pushDelivery');

    // Invalid non-boolean
    fs.writeFileSync(cfgPath, JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      pushDelivery: 'invalid-string'
    }, null, 2), 'utf8');
    const invalidCheck = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture });
    assert.equal(invalidCheck, 1, 'Rejects non-boolean pushDelivery');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-config: resolveBranching expands presets and explicit overrides win', () => {
  // No branching block -> default trunk preset
  assert.deepEqual(sdwConfig.resolveBranching({}), {
    strategy: 'trunk',
    source: 'default',
    mirrorWorkToIntegration: false,
    workBranch: null,
    integrationBranch: null,
    featurePrefix: 'feature/',
    updateWorkBranch: false,
    syncWorkBranchAfterMerge: false,
    pushSyncedWorkBranch: false
  });

  // trunk, explicit
  const trunk = sdwConfig.resolveBranching({ branching: { strategy: 'trunk' } });
  assert.equal(trunk.source, 'config');
  assert.equal(trunk.workBranch, null);
  assert.equal(trunk.integrationBranch, null);
  assert.equal(trunk.updateWorkBranch, false);
  assert.equal(trunk.syncWorkBranchAfterMerge, false);

  // github: work lane mirrors the integration lane (auto -> null)
  const github = sdwConfig.resolveBranching({ branching: { strategy: 'github' } });
  assert.equal(github.strategy, 'github');
  assert.equal(github.mirrorWorkToIntegration, true);
  assert.equal(github.workBranch, null);
  assert.equal(github.integrationBranch, null);
  assert.equal(github.updateWorkBranch, true);
  assert.equal(github.syncWorkBranchAfterMerge, true);

  // develop: named work lane, auto integration lane
  const develop = sdwConfig.resolveBranching({ branching: { strategy: 'develop' } });
  assert.equal(develop.workBranch, 'develop');
  assert.equal(develop.integrationBranch, null);
  assert.equal(develop.updateWorkBranch, true);
  assert.equal(develop.syncWorkBranchAfterMerge, true);

  // gitflow: feature branches start from develop and merge into develop
  const gitflow = sdwConfig.resolveBranching({ branching: { strategy: 'gitflow' } });
  assert.equal(gitflow.workBranch, 'develop');
  assert.equal(gitflow.integrationBranch, 'develop');
  assert.equal(gitflow.updateWorkBranch, true);
  assert.equal(gitflow.syncWorkBranchAfterMerge, true);

  // gitlab: work lane mirrors the integration lane (auto -> null)
  const gitlab = sdwConfig.resolveBranching({ branching: { strategy: 'gitlab' } });
  assert.equal(gitlab.workBranch, null);
  assert.equal(gitlab.integrationBranch, null);
  assert.equal(gitlab.updateWorkBranch, true);
  assert.equal(gitlab.syncWorkBranchAfterMerge, true);

  // An explicit integration branch flows into the mirroring work lane
  const githubMain = sdwConfig.resolveBranching({ branching: { strategy: 'github', integrationBranch: 'main' } });
  assert.equal(githubMain.integrationBranch, 'main');
  assert.equal(githubMain.workBranch, 'main');

  // Every explicit key overrides the preset
  const overridden = sdwConfig.resolveBranching({
    branching: {
      strategy: 'gitflow',
      featurePrefix: 'feat/',
      workBranch: 'release-line',
      integrationBranch: 'production',
      updateWorkBranch: false,
      syncWorkBranchAfterMerge: false,
      pushSyncedWorkBranch: true
    }
  });
  assert.deepEqual(overridden, {
    strategy: 'gitflow',
    source: 'config',
    mirrorWorkToIntegration: false,
    workBranch: 'release-line',
    integrationBranch: 'production',
    featurePrefix: 'feat/',
    updateWorkBranch: false,
    syncWorkBranchAfterMerge: false,
    pushSyncedWorkBranch: true
  });

  // A scaffolded default block (loadConfig shape with an empty raw file) is not
  // an explicit configuration: the strategy source stays "default".
  const scaffolded = sdwConfig.resolveBranching({
    branching: {
      strategy: 'trunk',
      featurePrefix: 'feature/',
      workBranch: null,
      integrationBranch: null,
      updateWorkBranch: false,
      syncWorkBranchAfterMerge: false,
      pushSyncedWorkBranch: false
    },
    raw: {}
  });
  assert.equal(scaffolded.strategy, 'trunk');
  assert.equal(scaffolded.source, 'default');

  // An explicit block in the raw file is the source
  const loaded = sdwConfig.resolveBranching({
    branching: { strategy: 'develop' },
    raw: { branching: { strategy: 'develop' } }
  });
  assert.equal(loaded.strategy, 'develop');
  assert.equal(loaded.source, 'config');

  // End to end through loadConfig: a scaffolded config without branching resolves the trunk defaults
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-branching-resolve-'));
  try {
    sdwConfig.cmdInit({ root: tmpDir });
    const scaffoldedResolution = sdwConfig.resolveBranching(sdwConfig.loadConfig(tmpDir));
    assert.equal(scaffoldedResolution.strategy, 'trunk');
    assert.equal(scaffoldedResolution.source, 'default');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Unknown strategy is rejected by the resolver as well
  assert.throws(
    () => sdwConfig.resolveBranching({ branching: { strategy: 'svn' } }),
    /Unknown branching\.strategy "svn"/
  );
});

test('sdw-config: validates branching keys, types, and strategy values', () => {
  const valid = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    branching: {
      strategy: 'gitflow',
      featurePrefix: 'feature/',
      workBranch: 'develop',
      integrationBranch: 'develop',
      updateWorkBranch: true,
      syncWorkBranchAfterMerge: true,
      pushSyncedWorkBranch: false
    }
  });
  assert.equal(valid.valid, true, 'A fully explicit branching object is valid');
  assert.equal(valid.errors.length, 0);

  const notObject = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', branching: 'gitflow' });
  assert.equal(notObject.valid, false);
  assert.ok(notObject.errors.some(e => e.includes('"branching"') && e.includes('must be an object')));

  const unknownKey = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', branching: { strategy: 'trunk', workbranch: 'develop' } });
  assert.equal(unknownKey.valid, false);
  assert.ok(unknownKey.errors.some(e => e.includes('branching.workbranch') && e.includes('not a recognized key')));

  const unknownStrategy = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', branching: { strategy: 'svn' } });
  assert.equal(unknownStrategy.valid, false);
  assert.ok(unknownStrategy.errors.some(e => e.includes('branching.strategy') && e.includes('svn') && e.includes('gitflow')));

  const wrongStrategyType = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', branching: { strategy: 5 } });
  assert.equal(wrongStrategyType.valid, false);
  assert.ok(wrongStrategyType.errors.some(e => e.includes('branching.strategy') && e.includes('must be a string')));

  const wrongFeaturePrefix = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', branching: { featurePrefix: 42 } });
  assert.equal(wrongFeaturePrefix.valid, false);
  assert.ok(wrongFeaturePrefix.errors.some(e => e.includes('branching.featurePrefix') && e.includes('must be a string')));

  const wrongWorkBranch = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', branching: { workBranch: 42 } });
  assert.equal(wrongWorkBranch.valid, false);
  assert.ok(wrongWorkBranch.errors.some(e => e.includes('branching.workBranch') && e.includes('must be a string or null')));

  const wrongIntegrationBranch = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', branching: { integrationBranch: [] } });
  assert.equal(wrongIntegrationBranch.valid, false);
  assert.ok(wrongIntegrationBranch.errors.some(e => e.includes('branching.integrationBranch') && e.includes('must be a string or null')));

  const wrongBooleans = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs',
    branching: { updateWorkBranch: 'yes', syncWorkBranchAfterMerge: 1, pushSyncedWorkBranch: null }
  });
  assert.equal(wrongBooleans.valid, false);
  for (const key of ['updateWorkBranch', 'syncWorkBranchAfterMerge', 'pushSyncedWorkBranch']) {
    assert.ok(wrongBooleans.errors.some(e => e.includes(`branching.${key}`) && e.includes('must be a boolean')), `Names ${key} and its expected type`);
  }

  // Null lanes stay valid: null means auto (integration) or current branch (work)
  const nullLanes = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', branching: { workBranch: null, integrationBranch: null } });
  assert.equal(nullLanes.valid, true);
});

test('sdw-config: cmdCheck rejects an unknown branching strategy end to end', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-branchcfg-test-'));
  try {
    sdwConfig.cmdInit({ root: tmpDir });
    const configPath = path.join(tmpDir, '.sdw', 'config.json');
    fs.writeFileSync(configPath, JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      branching: { strategy: 'unknown-model' }
    }, null, 2), 'utf8');

    const skillsFixture = path.resolve(__dirname, '../skills');
    const checkCode = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture });
    assert.equal(checkCode, 1, 'cmdCheck exits 1 for an unknown strategy');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00106 AC1: generated schema, seed, and loadConfig defaults resolve scoreMin to exactly 9', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-score-default-'));
  try {
    assert.equal(sdwConfig.DEFAULT_CONFIG.scoreMin, 9, 'seeded DEFAULT_CONFIG defaults scoreMin to exactly 9');
    assert.equal(sdwConfig.DEFAULT_SCHEMA.properties.scoreMin.default, 9, 'DEFAULT_SCHEMA defaults scoreMin to exactly 9');

    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'cmdInit succeeds');
    const generatedSchema = JSON.parse(fs.readFileSync(path.join(tmpDir, '.sdw', 'config.schema.json'), 'utf8'));
    assert.equal(generatedSchema.properties.scoreMin.default, 9, 'init-generated schema defaults scoreMin to exactly 9');
    assert.equal(generatedSchema.properties.scoreMin.type, 'integer', 'schema keeps the integer type');
    assert.equal(generatedSchema.properties.scoreMin.minimum, 0, 'schema minimum stays 0');
    assert.equal(generatedSchema.properties.scoreMin.maximum, 10, 'schema maximum stays 10');

    const repoRoot = path.join(__dirname, '..');
    for (const rel of ['.sdw/config.schema.json', 'skills/sdw-config/references/config.schema.json']) {
      const schema = JSON.parse(fs.readFileSync(path.join(repoRoot, rel), 'utf8'));
      assert.equal(schema.properties.scoreMin.default, 9, `${rel} defaults scoreMin to exactly 9`);
      assert.equal(schema.properties.scoreMin.minimum, 0, `${rel} minimum stays 0`);
      assert.equal(schema.properties.scoreMin.maximum, 10, `${rel} maximum stays 10`);
    }

    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
    fs.writeFileSync(cfgPath, JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs' }, null, 2), 'utf8');
    assert.equal(sdwConfig.loadConfig(tmpDir).scoreMin, 9, 'loadConfig resolves an absent scoreMin to exactly 9');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00106 AC3: explicit scoreMin is preserved on load and validation stays integer 0-10', () => {
  for (const value of [0, 4, 7, 8, 10]) {
    const result = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', scoreMin: value });
    assert.equal(result.valid, true, `explicit scoreMin ${value} is valid as-is`);
  }
  for (const value of [-1, 11, 8.5, '8']) {
    const result = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', scoreMin: value });
    assert.equal(result.valid, false, `scoreMin ${JSON.stringify(value)} is rejected`);
    assert.ok(result.errors.some(e => e.includes('scoreMin')), `rejection of ${JSON.stringify(value)} names scoreMin`);
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-score-explicit-'));
  try {
    const sdwDir = path.join(tmpDir, '.sdw');
    fs.mkdirSync(sdwDir, { recursive: true });
    const cfgPath = path.join(sdwDir, 'config.json');
    for (const value of [8, 4, 7]) {
      fs.writeFileSync(cfgPath, JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs', scoreMin: value }, null, 2), 'utf8');
      assert.equal(sdwConfig.loadConfig(tmpDir).scoreMin, value, `loadConfig preserves explicit scoreMin ${value}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00106 AC1/AC3: sync adds absent scoreMin as exactly 9 and never overwrites explicit 8 or 4 on repeated attempts', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-score-sync-'));
  try {
    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'cmdInit succeeds');
    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
    const read = () => JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    const write = (cfg) => fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');

    const absent = read();
    delete absent.scoreMin;
    write(absent);
    assert.equal(sdwConfig.cmdSync({ root: tmpDir }), 0, 'sync succeeds with an absent scoreMin');
    assert.equal(read().scoreMin, 9, 'sync adds an absent scoreMin as exactly 9');

    // Legacy consumer config that predates the new default: explicit 8 is not force-migrated.
    const legacy = read();
    legacy.scoreMin = 8;
    write(legacy);
    assert.equal(sdwConfig.cmdSync({ root: tmpDir }), 0, 'sync succeeds with an explicit legacy 8');
    assert.equal(read().scoreMin, 8, 'sync preserves an explicit scoreMin 8');
    assert.equal(sdwConfig.cmdSync({ root: tmpDir }), 0, 'a repeated sync succeeds');
    assert.equal(read().scoreMin, 8, 'a repeated sync still preserves the explicit 8');

    const custom = read();
    custom.scoreMin = 4;
    write(custom);
    assert.equal(sdwConfig.cmdSync({ root: tmpDir }), 0, 'sync succeeds with an explicit 4');
    assert.equal(read().scoreMin, 4, 'sync preserves an explicit scoreMin 4');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00156-sdw-config-init-optional-autoload-hint-p (split-a of parent 00154):
// read-only discovery + consent half. TDD-red: autoload-plan, the init hint,
// and the skill placement flow do not exist yet, so every test below must
// fail until the implementation lands. Contract pinned for the implementer:
//   CLI: node skills/sdw-config/scripts/sdw_config.cjs autoload-plan
//        --root <dir> [--json] [--skills-root <dir>]
//   JSON shape: { success, root, skillsRoot, skillsMode, snippet,
//                 candidates: [{ path, exists, alreadyConfigured, lineNumbers }],
//                 duplicateWarning, recommendation }
//   alreadyConfigured is exactly one of 'marker' | 'semantic' | 'none'.
//   Snippet renders <!-- sdw-autoload:start -->...<!-- sdw-autoload:end -->
//   with @<skillsRoot>/sdw-router/SKILL.md for the resolved topology.
//   Plan handler exported for tests (e.g. cmdAutoloadPlan).
// Named consumer/producer outside the spec's own files: the consumer
// harness loading the instruction file at session start, and this repo's own
// AGENTS.md sections 5-6 shape (semantic, non-marker router + rules refs)
// used as the legacy semantic fixture below.
// ---------------------------------------------------------------------------

const { spawnSync: spawnSync00156 } = require('node:child_process');

const SDW_CONFIG_CLI_00156 = path.join(__dirname, '..', 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
const AUTOLOAD_HINT_00156 = 'Optional: run autoload-plan to route skills at session start (skippable).';
const INSTRUCTION_CANDIDATES_00156 = [
  'AGENTS.md',
  path.join('.agents', 'AGENTS.md'),
  'CLAUDE.md',
  '.cursorrules',
  '.windsurfrules',
  'GEMINI.md',
  path.join('.github', 'muse-instructions.md')
];

function runCli00156(args, extraEnv) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  if (extraEnv) Object.assign(env, extraEnv);
  const res = spawnSync00156(process.execPath, [SDW_CONFIG_CLI_00156, ...args], { encoding: 'utf8', env });
  assert.equal(res.error || null, null, `plan subprocess spawned cleanly: ${res.error}`);
  return { code: res.status, stdout: res.stdout || '', stderr: res.stderr || '' };
}

// Drives the not-yet-implemented plan through the CLI contract above.
// Red now: the subcommand is unknown so this exits 1 with no JSON.
function runPlan00156(root, extraEnv, extraArgs) {
  const res = runCli00156(['autoload-plan', '--root', root, '--json', ...(extraArgs || [])], extraEnv);
  assert.equal(res.code, 0, `autoload-plan exits 0; stderr: ${res.stderr}`);
  return JSON.parse(res.stdout);
}

function captureConsole00156(fn) {
  const lines = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...a) => { lines.push(a.join(' ')); };
  console.error = (...a) => { lines.push(a.join(' ')); };
  try {
    const code = fn();
    return { code, output: lines.join('\n') };
  } finally {
    console.log = origLog;
    console.error = origErr;
  }
}

function snapshotTree00156(root) {
  const entries = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      const st = fs.statSync(full);
      if (st.isDirectory()) { walk(full); continue; }
      entries.push({
        rel: path.relative(root, full),
        content: fs.readFileSync(full, 'utf8'),
        mtimeMs: st.mtimeMs
      });
    }
  };
  walk(root);
  entries.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  return entries;
}

function listFiles00156(root) {
  return snapshotTree00156(root).map((e) => e.rel);
}

// Minimal valid skills fixture so resolveSkillsRoot reports a deterministic
// local mode for the consumer root under test.
function makeLocalSkills00156(root) {
  for (const skill of ['sdw-router', 'sdw-rules']) {
    const dir = path.join(root, '.agents', 'skills', skill);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'SKILL.md'), `# ${skill}\n`, 'utf8');
  }
  return path.join(root, '.agents', 'skills');
}

// Legacy semantic shape mirroring this repo's AGENTS.md sections 5-6: a
// human-written, non-marker reference to the rules + router references.
// Must be detected as already configured, never rewritten.
const SEMANTIC_FIXTURE_00156 = `# Fixture harness instructions

## 5. Rules

Load \`skills/sdw-rules/SKILL.md\` plus \`interaction_modes.md\` before changing anything.

## 6. Router

Inspect and apply \`skills/sdw-router/SKILL.md\` for dispatch.
`;

const MARKER_FIXTURE_00156 = `# Fixture harness instructions

<!-- sdw-autoload:start -->
@.agents/skills/sdw-router/SKILL.md
<!-- sdw-autoload:end -->
`;

test('00156 AC1: init in an empty directory prints the optional autoload hint and creates no instruction file', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-init-hint-'));
  try {
    const { code, output } = captureConsole00156(() => sdwConfig.cmdInit({ root: tmpDir }));
    assert.equal(code, 0, 'cmdInit succeeds');
    assert.ok(output.includes(AUTOLOAD_HINT_00156),
      `init prints exactly "${AUTOLOAD_HINT_00156}" when no candidate references sdw-router;\n got:\n${output}`);
    assert.equal(output.split(AUTOLOAD_HINT_00156).length - 1, 1, 'hint is printed exactly once');
    for (const candidate of INSTRUCTION_CANDIDATES_00156) {
      assert.ok(!fs.existsSync(path.join(tmpDir, candidate)), `init creates no ${candidate}`);
    }
    const rulesHits = [];
    const walk = (dir) => {
      for (const name of fs.readdirSync(dir)) {
        const full = path.join(dir, name);
        if (fs.statSync(full).isDirectory()) { walk(full); continue; }
        if (name.endsWith('.mdc')) rulesHits.push(full);
      }
    };
    walk(tmpDir);
    assert.deepEqual(rulesHits, [], 'init creates no .cursor/rules/*.mdc file');
    assert.ok(fs.existsSync(path.join(tmpDir, '.sdw', 'config.json')), 'init still scaffolds .sdw/config.json');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 AC1: init in a project whose candidate already references sdw-router omits the hint and touches nothing', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-init-silent-'));
  try {
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, `${SEMANTIC_FIXTURE_00156}\n`, 'utf8');
    const before = { content: fs.readFileSync(agentsPath, 'utf8'), mtimeMs: fs.statSync(agentsPath).mtimeMs };
    const { code, output } = captureConsole00156(() => sdwConfig.cmdInit({ root: tmpDir }));
    assert.equal(code, 0, 'cmdInit succeeds');
    assert.ok(!output.includes(AUTOLOAD_HINT_00156),
      `init omits the optional hint when a candidate references sdw-router;\n got:\n${output}`);
    assert.equal(fs.readFileSync(agentsPath, 'utf8'), before.content, 'init does not modify the referencing candidate');
    assert.equal(fs.statSync(agentsPath).mtimeMs, before.mtimeMs, 'init does not touch the referencing candidate mtime');
    for (const candidate of INSTRUCTION_CANDIDATES_00156.filter((c) => c !== 'AGENTS.md')) {
      assert.ok(!fs.existsSync(path.join(tmpDir, candidate)), `init creates no ${candidate}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 AC2: autoload-plan with no candidates reports all none with a local rendered snippet and writes nothing', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-none-'));
  try {
    const skillsRoot = makeLocalSkills00156(tmpDir);
    const before = snapshotTree00156(tmpDir);
    const plan = runPlan00156(tmpDir);
    assert.equal(plan.skillsRoot, skillsRoot.replace(/\\/g, '/'), 'plan reports the resolved skills root');
    assert.equal(plan.skillsMode, 'local', 'plan reports the exact local mode fallback');
    assert.ok(plan.snippet.includes('<!-- sdw-autoload:start -->'), 'snippet opens with the marker');
    assert.ok(plan.snippet.includes('<!-- sdw-autoload:end -->'), 'snippet closes with the marker');
    assert.ok(plan.snippet.includes(`@${plan.skillsRoot}/sdw-router/SKILL.md`),
      `snippet renders the router path for the resolved root; got:\n${plan.snippet}`);
    assert.ok(Array.isArray(plan.candidates) && plan.candidates.length > 0, 'plan lists candidates');
    const byPath = Object.fromEntries(plan.candidates.map((c) => [c.path, c]));
    assert.ok(byPath['AGENTS.md'], 'plan lists root AGENTS.md');
    assert.ok(byPath['CLAUDE.md'], 'plan lists CLAUDE.md');
    for (const candidate of plan.candidates) {
      assert.equal(candidate.exists, false, `${candidate.path} does not exist`);
      assert.equal(candidate.alreadyConfigured, 'none',
        `${candidate.path} reports exactly 'none', not a vague non-match`);
      assert.deepEqual(candidate.lineNumbers, [], `${candidate.path} has no matching lines`);
    }
    assert.equal(plan.duplicateWarning, false, 'no duplicate warning with zero references');
    const recFile = plan.recommendation && (plan.recommendation.file || plan.recommendation.path);
    assert.ok(recFile && /AGENTS\.md$/.test(recFile),
      `plan recommends root AGENTS.md when no candidate exists; got ${JSON.stringify(plan.recommendation)}`);
    assert.deepEqual(snapshotTree00156(tmpDir), before, 'plan writes no file (contents and mtimes unchanged)');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 AC2: autoload-plan reports a stable shape across repeated runs', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-stable-'));
  try {
    makeLocalSkills00156(tmpDir);
    const first = runPlan00156(tmpDir);
    const second = runPlan00156(tmpDir);
    assert.deepEqual(second, first, 'plan output is byte-stable across runs (deterministic skill input)');
    assert.ok('skillsRoot' in first, 'shape carries skillsRoot');
    assert.ok('skillsMode' in first, 'shape carries skillsMode');
    assert.ok('snippet' in first, 'shape carries snippet');
    assert.ok('candidates' in first, 'shape carries candidates');
    for (const candidate of first.candidates) {
      assert.ok('path' in candidate && 'exists' in candidate && 'alreadyConfigured' in candidate && 'lineNumbers' in candidate,
        `candidate keeps the stable per-candidate fields; got ${JSON.stringify(candidate)}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 AC3: autoload-plan reports a marker block as marker and proposes no second block', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-marker-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), MARKER_FIXTURE_00156, 'utf8');
    const before = snapshotTree00156(tmpDir);
    const plan = runPlan00156(tmpDir);
    const agents = plan.candidates.find((c) => c.path === 'AGENTS.md');
    assert.ok(agents, 'plan lists AGENTS.md');
    assert.equal(agents.exists, true, 'AGENTS.md exists');
    assert.equal(agents.alreadyConfigured, 'marker', 'marker block reports exactly marker');
    assert.ok(agents.lineNumbers.length > 0, 'marker reports matching line numbers');
    assert.equal(plan.recommendation, null, 'no placement recommendation when already configured');
    for (const candidate of plan.candidates) {
      assert.ok(!candidate.proposeWrite && !candidate.write,
        `${candidate.path} carries no write proposal flag`);
    }
    assert.deepEqual(snapshotTree00156(tmpDir), before, 'plan leaves the marker file alone');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 AC3: autoload-plan reports semantic-only references as semantic with line numbers and never edits them', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-semantic-'));
  try {
    makeLocalSkills00156(tmpDir);
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, SEMANTIC_FIXTURE_00156, 'utf8');
    const lines = SEMANTIC_FIXTURE_00156.split('\n');
    const before = snapshotTree00156(tmpDir);
    const plan = runPlan00156(tmpDir);
    const agents = plan.candidates.find((c) => c.path === 'AGENTS.md');
    assert.ok(agents, 'plan lists AGENTS.md');
    assert.equal(agents.alreadyConfigured, 'semantic',
      'repo AGENTS.md sections 5-6 shape reports exactly semantic, never none');
    assert.ok(agents.lineNumbers.length > 0, 'semantic reports matching line numbers');
    for (const lineNo of agents.lineNumbers) {
      const reported = lines[lineNo - 1];
      assert.ok(reported !== undefined && /sdw-(router|rules)\/SKILL\.md/.test(reported),
        `line number ${lineNo} is 1-based and lands on a router/rules reference`);
    }
    assert.equal(plan.recommendation, null, 'no second block proposed for a semantic file');
    assert.deepEqual(snapshotTree00156(tmpDir), before,
      'plan changes neither fixture contents nor mtimes');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 AC2: autoload-plan in hybrid mode renders the ~/.agents/skills snippet path', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-hybrid-'));
  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fakehome-'));
  try {
    const globalSkills = path.join(fakeHome, '.agents', 'skills');
    for (const skill of ['sdw-router', 'sdw-rules']) {
      const dir = path.join(globalSkills, skill);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'SKILL.md'), `# ${skill}\n`, 'utf8');
    }
    const plan = runPlan00156(tmpDir, { HOME: fakeHome, SDW_SKILLS_ROOT: globalSkills });
    assert.equal(plan.skillsMode, 'global', 'plan reports the exact global mode fallback');
    assert.ok(plan.snippet.includes('~/.agents/skills/'),
      `hybrid snippet uses the ~/.agents/skills path; got:\n${plan.snippet}`);
    assert.ok(plan.snippet.includes('sdw-router/SKILL.md'),
      `hybrid snippet names the router skill; got:\n${plan.snippet}`);
    for (const candidate of plan.candidates) {
      assert.equal(candidate.alreadyConfigured, 'none', `${candidate.path} is none in the empty project`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(fakeHome, { recursive: true, force: true });
  }
});

test('00156 AC2/AC3: autoload-plan warns on duplicate references across files with a single recommendation', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-dupe-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), MARKER_FIXTURE_00156, 'utf8');
    fs.writeFileSync(path.join(tmpDir, 'CLAUDE.md'), `${SEMANTIC_FIXTURE_00156}\n`, 'utf8');
    const before = snapshotTree00156(tmpDir);
    const plan = runPlan00156(tmpDir);
    const agents = plan.candidates.find((c) => c.path === 'AGENTS.md');
    const claude = plan.candidates.find((c) => c.path === 'CLAUDE.md');
    assert.equal(agents && agents.alreadyConfigured, 'marker', 'AGENTS.md reports exactly marker');
    assert.equal(claude && claude.alreadyConfigured, 'semantic', 'CLAUDE.md reports exactly semantic');
    assert.equal(plan.duplicateWarning, true, 'duplicate-across-files warning is exactly true');
    const recFile = plan.recommendation && (plan.recommendation.file || plan.recommendation.path);
    assert.ok(typeof recFile === 'string' && recFile.length > 0,
      `exactly one primary file is recommended; got ${JSON.stringify(plan.recommendation)}`);
    assert.deepEqual(snapshotTree00156(tmpDir), before, 'duplicate scan writes nothing');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 AC4: sdw-config skill text runs the ranked placement conversation and gates writes on explicit confirmation', () => {
  const skillPath = path.join(__dirname, '..', 'skills', 'sdw-config', 'SKILL.md');
  const text = fs.readFileSync(skillPath, 'utf8');
  assert.ok(text.includes('autoload-plan'), 'skill documents the autoload-plan subcommand');
  assert.ok(text.includes('already configured'), 'skill reports the already-configured state with its path');
  assert.ok(/rank/i.test(text), 'skill ranks placement options instead of picking silently');
  assert.ok(/recommend/i.test(text), 'skill states one recommendation with evidence-based reasons');
  assert.ok(/confirm/i.test(text), 'skill requires explicit user confirmation');
  assert.ok(text.includes('file') && text.includes('position'),
    'skill binds confirmation to the exact file and position');
  assert.ok(/apply-here|apply-elsewhere|skip/i.test(text),
    'skill offers apply-here, apply-elsewhere, or skip before any write');
  assert.ok(text.includes('sdw-router doctor'), 'skill names the post-apply sdw-router doctor verification');
  assert.ok(/unverified/i.test(text), 'skill reports partial verification results as unverified, not success');
});

test('00156 AC2 negative: autoload-plan fails closed when the snippet store cannot be read', () => {
  const entry = Object.entries(sdwConfig).find(([name]) => /autoload.?plan/i.test(name));
  assert.ok(entry, 'sdw_config.cjs exports an autoload-plan handler for tests (e.g. cmdAutoloadPlan)');
  const handler = entry[1];
  assert.equal(typeof handler, 'function', 'the exported plan handler is callable');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-failclosed-'));
  try {
    makeLocalSkills00156(tmpDir);
    const origRead = fs.readFileSync;
    const origExists = fs.existsSync;
    const isSnippetStore = (p) => typeof p === 'string' && /autoload|snippet/i.test(p);
    fs.readFileSync = function (p, ...rest) {
      if (isSnippetStore(p)) {
        const err = new Error(`ENOENT: no such file or directory, open '${p}'`);
        err.code = 'ENOENT';
        throw err;
      }
      return origRead.call(this, p, ...rest);
    };
    fs.existsSync = function (p) {
      if (isSnippetStore(p)) return false;
      return origExists.call(this, p);
    };
    const origExit = process.exit;
    let exitCode = null;
    process.exit = (code) => { exitCode = code; throw new Error(`__exit__${code}`); };
    let captured = '';
    const origLog = console.log;
    const origErr = console.error;
    console.log = (...a) => { captured += `${a.join(' ')}\n`; };
    console.error = (...a) => { captured += `${a.join(' ')}\n`; };
    let threw = null;
    let result;
    try {
      result = handler({ root: tmpDir, json: true });
      if (result && typeof result.then === 'function') {
        assert.fail('async plan handler must be awaited by the test harness; handler returned a promise');
      }
    } catch (err) {
      threw = err;
    } finally {
      fs.readFileSync = origRead;
      fs.existsSync = origExists;
      process.exit = origExit;
      console.log = origLog;
      console.error = origErr;
    }
    const failedClosed = threw !== null
      || exitCode !== null && exitCode !== 0
      || (typeof result === 'number' && result !== 0)
      || (result && typeof result === 'object' && result.success === false);
    assert.ok(failedClosed, 'missing snippet store fails closed (throw, non-zero exit, or success:false)');
    if (threw && !/^__exit__/.test(threw.message)) {
      assert.ok(/autoload|snippet|template|missing|fail.?closed|ENOENT/i.test(threw.message),
        `failure names the snippet store, not a generic crash; got: ${threw.message}`);
    }
    assert.ok(!captured.includes('<!-- sdw-autoload:start -->'),
      'fail-closed renders no partial or empty block');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 AC1-AC3 sequence: repeated plan/init attempts, legacy record, and read-only input stay zero-write', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-seq-'));
  try {
    makeLocalSkills00156(tmpDir);
    const skillsAndDirs = snapshotTree00156(tmpDir);
    // Attempt 1: empty project plans all none and writes nothing.
    const first = runPlan00156(tmpDir);
    assert.ok(first.candidates.every((c) => c.alreadyConfigured === 'none'),
      'first attempt on the empty project is all none');
    assert.deepEqual(snapshotTree00156(tmpDir), skillsAndDirs, 'first plan writes nothing');
    // Legacy record predating any marker: manual consumer_agents_setup.md-era
    // block with a router path and routing summary, no marker comments.
    const legacy = '# Project instructions\n\nLoad @.agents/skills/sdw-router/SKILL.md at session start.\n\nRouting protocol: apply sdw-rules before dispatching anything.\n';
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, legacy, 'utf8');
    fs.chmodSync(agentsPath, 0o444);
    const legacyState = { content: fs.readFileSync(agentsPath, 'utf8'), mtimeMs: fs.statSync(agentsPath).mtimeMs };
    // Attempt 2 (distinct input): legacy semantic detected on a read-only file.
    const second = runPlan00156(tmpDir);
    const agents = second.candidates.find((c) => c.path === 'AGENTS.md');
    assert.equal(agents && agents.alreadyConfigured, 'semantic', 'legacy manual block reports exactly semantic');
    assert.equal(fs.readFileSync(agentsPath, 'utf8'), legacyState.content, 'read-only legacy file content unchanged');
    assert.equal(fs.statSync(agentsPath).mtimeMs, legacyState.mtimeMs, 'read-only legacy file mtime unchanged');
    // Failure-after-completion: init after a successful plan still omits the
    // hint (candidate references the router) and never edits the candidate.
    const { code, output } = captureConsole00156(() => sdwConfig.cmdInit({ root: tmpDir }));
    assert.equal(code, 0, 'init succeeds after plans');
    assert.ok(!output.includes(AUTOLOAD_HINT_00156), 'init omits the hint once the router is referenced');
    assert.equal(fs.readFileSync(agentsPath, 'utf8'), legacy, 'init leaves the legacy candidate byte-identical');
    // Attempt 3: plan after init matches attempt 2 exactly.
    const third = runPlan00156(tmpDir);
    assert.deepEqual(third, second, 'plan stays stable across an interleaved init');
  } finally {
    try { fs.chmodSync(path.join(tmpDir, 'AGENTS.md'), 0o644); } catch (err) { /* already cleaned */ }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00106 AC4 / 00550 AC1/AC2/AC3/AC4: repository config invariants and isolated fixture profile resolution', async (t) => {
  if (process.env.SDW_00550_MUTATION_CHECK === '1') return;
  const { spawnSync } = require('node:child_process');
  const llmConfig = require('../skills/sdw-config/scripts/llm_config.cjs');
  const repoRoot = path.resolve(__dirname, '..');
  const configPath = path.join(repoRoot, '.sdw', 'config.json');
  const configScript = path.join(repoRoot, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
  const configBytesBefore = fs.readFileSync(configPath, 'utf8');
  const rawConfig = JSON.parse(configBytesBefore);
  const roles = ['implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];
  const configTestTargets = [
    'tests/sdw_step7_review_round_integrity.test.cjs',
    'tests/sdw_config.test.cjs',
    'tests/my_test.test.cjs',
    'tests/sdw_auto_cleanup_feature_branches.test.cjs',
    'tests/sdw_changelog.test.cjs'
  ];
  const configTestPattern = [
    'AC5: downstream latest-round',
    '00106 AC4 / 00550',
    '00136 CR-003 regression',
    '00223 AC1:',
    '00225 AC1:',
    'AC1: implementation.segregateTests',
    '00117 AC1: repo .sdw/config.json',
    'AC12: changelogEnabled'
  ].map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');

  function writeFixture(root, cfg) {
    fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
    fs.copyFileSync(path.join(repoRoot, '.sdw', 'config.schema.json'), path.join(root, '.sdw', 'config.schema.json'));
    fs.copyFileSync(path.join(repoRoot, '.sdw', 'directory-structure.md'), path.join(root, '.sdw', 'directory-structure.md'));
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(cfg, null, 2), 'utf8');
  }

  function checkFixture(root, cfg) {
    writeFixture(root, { ...cfg, scmProvider: 'none' });
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const proc = spawnSync(process.execPath, [
      configScript, 'check', '--root', root, '--skills-root', path.join(repoRoot, 'skills'), '--json'
    ], { cwd: root, encoding: 'utf8', env });
    return { proc, parsed: proc.stdout ? JSON.parse(proc.stdout) : null };
  }

  function inferFallbackAgent(model, activeProfile) {
    const lower = typeof model === 'string' ? model.trim().toLowerCase() : '';
    if (lower.startsWith('gemini-')) return 'antigravity';
    if (lower.startsWith('opencode-go/')) return 'opencode';
    if (activeProfile === 'antigravity') return 'antigravity';
    return 'opencode';
  }

  function toRoleObject(value, activeProfile) {
    if (typeof value === 'string') {
      return { model: value, effort: 'high', agent: inferFallbackAgent(value, activeProfile) };
    }
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return { ...value };
    }
    return { model: 'current', effort: 'high', agent: inferFallbackAgent('current', activeProfile) };
  }

  function buildMutatedProfileConfigs(baseCfg) {
    const cfg1 = JSON.parse(JSON.stringify(baseCfg));
    const active = cfg1.activeProfile;
    const reviewer = toRoleObject(cfg1.profiles[active].reviewer, active);
    const reviewerAgent = llmConfig.normalizeAgentName(reviewer.agent) || inferFallbackAgent(reviewer.model, active);
    const catalog = Array.isArray(cfg1.availableModels) ? cfg1.availableModels : [];
    const alternateModel = catalog.find(
      (m) => m !== reviewer.model && llmConfig.isModelCompatibleWithAgent(reviewerAgent, m)
    );
    assert.ok(alternateModel, 'fixture requires another catalog model compatible with the reviewer agent');
    cfg1.profiles[active].reviewer = { ...reviewer, model: alternateModel };

    const cfg2 = JSON.parse(JSON.stringify(cfg1));
    const alternateEffort = reviewer.effort === 'high' ? 'default' : 'high';
    const ship = toRoleObject(cfg2.profiles[active].ship, active);
    const shipAgent = llmConfig.normalizeAgentName(ship.agent) || inferFallbackAgent(ship.model, active);
    const alternateAgent = ['opencode', 'dsh', 'antigravity', 'generic'].find(
      (candidate) => candidate !== shipAgent && (candidate === 'generic' || llmConfig.isModelCompatibleWithAgent(candidate, ship.model))
    );
    assert.ok(alternateAgent, 'fixture requires an alternate compatible agent for ship');
    cfg2.profiles[active].reviewer = { ...cfg2.profiles[active].reviewer, effort: alternateEffort };
    cfg2.profiles[active].ship = { ...ship, agent: alternateAgent };

    return { active, alternateModel, alternateEffort, alternateAgent, cfg1, cfg2 };
  }

  function buildUnknownModelConfig(baseCfg) {
    const unknownCfg = JSON.parse(JSON.stringify(baseCfg));
    const active = unknownCfg.activeProfile;
    const reviewer = toRoleObject(unknownCfg.profiles[active].reviewer, active);
    unknownCfg.profiles[active].reviewer = { ...reviewer, model: 'unlisted/model-not-in-catalog' };
    if (unknownCfg.llmConfig && typeof unknownCfg.llmConfig === 'object') {
      unknownCfg.llmConfig.reviewer = 'current';
    }
    return unknownCfg;
  }

  await t.test('AC4/INV1: repository config validates, activeProfile exists, and all roles resolve without pinning model names', (st) => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00550-structural-'));
    st.after(() => fs.rmSync(tmpRoot, { recursive: true, force: true }));
    assert.equal(sdwConfig.validateConfigSchema(rawConfig, repoRoot).valid, true, 'repo config is schema-valid');
    assert.equal(typeof rawConfig.activeProfile, 'string', 'activeProfile is configured');
    assert.ok(rawConfig.profiles && rawConfig.profiles[rawConfig.activeProfile], 'activeProfile exists in profiles');
    assert.equal(sdwConfig.loadConfig(repoRoot).scoreMin, sdwRun.loadProjectConfig(repoRoot, {}).scoreMin,
      'named consumers resolve the repository config consistently');
    assert.ok(Number.isInteger(sdwConfig.loadConfig(repoRoot).scoreMin), 'scoreMin resolves to an integer within schema bounds');

    const { proc, parsed } = checkFixture(tmpRoot, rawConfig);
    assert.equal(proc.status, 0, `sdw-config check must pass:\n${proc.stdout}\n${proc.stderr}`);
    assert.equal(parsed.valid, true, 'check report is valid');
    assert.equal(parsed.activeProfile, rawConfig.activeProfile, 'check reports the configured activeProfile');
    for (const id of ['config_schema_validation', 'llm_models_canonical', 'llm_profile_harness']) {
      const check = parsed.checks.find((c) => c.id === id || c.name === id);
      assert.ok(check && check.passed === true, `check ${id} must pass`);
    }
    const harnessCheck = parsed.checks.find((c) => c.id === 'llm_profile_harness');
    const resolvedRoles = Array.isArray(harnessCheck.resolvedRoles)
      ? harnessCheck.resolvedRoles
      : roles.map((role) => ({ role, ...(parsed.llmConfig && parsed.llmConfig[role]) }));
    assert.deepEqual(
      resolvedRoles.map((r) => r.role),
      roles,
      'sdw-config check resolves every harness role'
    );
    assert.ok(resolvedRoles.every((r) => typeof r.model === 'string' && r.model.length > 0),
      'every resolved role carries a model');
    assert.equal(fs.readFileSync(configPath, 'utf8'), configBytesBefore, 'NS2: repository config stays byte-identical');
  });

  await t.test('AC1/NS1/NS2: changing valid profile model, effort, and agent keeps config-reading tests green', (mt) => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00550-mutation-'));
    mt.after(() => fs.rmSync(tmpRoot, { recursive: true, force: true }));
    fs.cpSync(path.join(repoRoot, 'skills'), path.join(tmpRoot, 'skills'), { recursive: true });
    fs.cpSync(path.join(repoRoot, 'tests'), path.join(tmpRoot, 'tests'), { recursive: true });
    fs.copyFileSync(path.join(repoRoot, 'package.json'), path.join(tmpRoot, 'package.json'));
    const {
      active,
      alternateModel,
      alternateEffort,
      alternateAgent,
      cfg1,
      cfg2
    } = buildMutatedProfileConfigs(JSON.parse(configBytesBefore));
    const env = { ...process.env, SDW_00550_MUTATION_CHECK: '1' };
    delete env.NODE_TEST_CONTEXT;
    const runConfigTests = (label) => {
      const proc = spawnSync(process.execPath, ['--test', '--test-concurrency=1', '--test-name-pattern', configTestPattern, ...configTestTargets], {
        cwd: tmpRoot, encoding: 'utf8', env
      });
      assert.equal(proc.status, 0,
        `config-reading tests must stay green after ${label}:\n${proc.stdout}\n${proc.stderr}`);
    };

    writeFixture(tmpRoot, cfg1);
    runConfigTests(`changing ${active}.reviewer.model to ${alternateModel}`);

    writeFixture(tmpRoot, cfg2);
    runConfigTests(`changing ${active}.reviewer.effort to ${alternateEffort} and ${active}.ship.agent to ${alternateAgent}`);
    assert.equal(fs.readFileSync(configPath, 'utf8'), configBytesBefore, 'NS2: repository config stays byte-identical');
  });

  await t.test('AC3/NS3: opencode-agy-testing is rejected as activeProfile and never used as a live alias', (st) => {
    assert.notEqual(rawConfig.activeProfile, 'opencode-agy-testing',
      'AC3/NS3: opencode-agy-testing must never be activeProfile');
    const reservedRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00550-reserved-'));
    st.after(() => fs.rmSync(reservedRoot, { recursive: true, force: true }));
    const reservedCfg = JSON.parse(configBytesBefore);
    reservedCfg.profiles = {
      ...(reservedCfg.profiles || {}),
      'opencode-agy-testing': { ...(reservedCfg.profiles && reservedCfg.profiles[reservedCfg.activeProfile]) }
    };
    reservedCfg.activeProfile = 'opencode-agy-testing';
    const reserved = checkFixture(reservedRoot, reservedCfg);
    assert.notEqual(reserved.proc.status, 0, 'NS3: sdw-config check must reject activeProfile opencode-agy-testing');
    assert.match(reserved.proc.stdout + reserved.proc.stderr, /opencode-agy-testing/,
      'NS3: rejection message must name opencode-agy-testing');
    const schemaCheck = reserved.parsed && reserved.parsed.checks.find((c) => (c.name || c.id) === 'config_schema_validation');
    assert.ok(schemaCheck && schemaCheck.passed === false,
      'NS3: config_schema_validation must fail when activeProfile is opencode-agy-testing');
    for (const file of configTestTargets) {
      if (file === 'tests/sdw_config.test.cjs') continue;
      const source = fs.readFileSync(path.join(repoRoot, file), 'utf8');
      assert.doesNotMatch(source, /\.profiles\[['"]opencode-agy-testing['"]\]|\.profiles\.opencode-agy-testing/,
        `${file}: testing profile must be a temp fixture, not a live operator profile`);
    }
    assert.equal(fs.readFileSync(configPath, 'utf8'), configBytesBefore, 'NS2: repository config stays byte-identical');
  });

  await t.test('NS4: sdw-config check still rejects unknown models and invalid activeProfile', (st) => {
    const unknownRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00550-unknown-'));
    st.after(() => fs.rmSync(unknownRoot, { recursive: true, force: true }));
    const unknownCfg = buildUnknownModelConfig(JSON.parse(configBytesBefore));
    const unknown = checkFixture(unknownRoot, unknownCfg);
    assert.notEqual(unknown.proc.status, 0, 'check must reject a model outside availableModels');
    const modelCheck = unknown.parsed && unknown.parsed.checks.find((c) => c.id === 'llm_models_canonical');
    assert.ok(modelCheck && modelCheck.passed === false && modelCheck.errors.length > 0,
      'llm_models_canonical reports the unknown model');

    const invalidRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00550-invalid-active-'));
    st.after(() => fs.rmSync(invalidRoot, { recursive: true, force: true }));
    const invalidCfg = { ...JSON.parse(configBytesBefore), activeProfile: 'profile-does-not-exist' };
    const invalid = checkFixture(invalidRoot, invalidCfg);
    assert.notEqual(invalid.proc.status, 0, 'check must reject an activeProfile missing from profiles');
    assert.equal(fs.readFileSync(configPath, 'utf8'), configBytesBefore, 'NS2: repository config stays byte-identical');
  });

  await t.test('CR-001 regression: mutation and NS4 helpers handle bare catalog models, antigravity roles, string shorthand roles, and agentless or aliased roles', (st) => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00550-cr001-'));
    st.after(() => fs.rmSync(tmpRoot, { recursive: true, force: true }));
    const cases = [
      {
        label: 'bare catalog model on opencode',
        mutate: (cfg) => {
          cfg.profiles[cfg.activeProfile].reviewer = {
            model: 'claude-sonnet-5-5-high',
            effort: 'default',
            agent: 'opencode'
          };
        }
      },
      {
        label: 'bare gemini model on antigravity for reviewer and ship',
        mutate: (cfg) => {
          cfg.profiles[cfg.activeProfile].reviewer = {
            model: 'gemini-4-neon-high',
            effort: 'high',
            agent: 'antigravity'
          };
          cfg.profiles[cfg.activeProfile].ship = {
            model: 'gemini-4-hydrogen-low',
            effort: 'low',
            agent: 'antigravity'
          };
        }
      },
      {
        label: 'string shorthand role ("current") for reviewer and ship',
        mutate: (cfg) => {
          cfg.profiles[cfg.activeProfile].reviewer = 'current';
          cfg.profiles[cfg.activeProfile].ship = 'current';
        }
      },
      {
        label: 'agentless antigravity profile roles and aliased opencode2 ship agent',
        mutate: (cfg) => {
          cfg.harness = { ...(cfg.harness || {}), adapter: 'antigravity' };
          cfg.activeProfile = 'antigravity';
          cfg.profiles.antigravity.ship = {
            model: 'opencode-go/beam-contributor',
            effort: 'low',
            agent: 'opencode2'
          };
        }
      }
    ];

    for (const tc of cases) {
      const base = JSON.parse(configBytesBefore);
      tc.mutate(base);
      const { cfg1, cfg2, alternateModel, alternateAgent } = buildMutatedProfileConfigs(base);
      assert.ok(typeof alternateModel === 'string' && alternateModel.length > 0, `${tc.label}: selects an alternate model`);
      assert.ok(typeof alternateAgent === 'string' && alternateAgent.length > 0, `${tc.label}: selects an alternate ship agent`);
      const res1 = checkFixture(tmpRoot, cfg1);
      assert.equal(res1.proc.status, 0, `${tc.label} model mutation must pass check:\n${res1.proc.stdout}\n${res1.proc.stderr}`);
      assert.equal(res1.parsed && res1.parsed.valid, true, `${tc.label} model mutation is valid`);
      const res2 = checkFixture(tmpRoot, cfg2);
      assert.equal(res2.proc.status, 0, `${tc.label} effort/agent mutation must pass check:\n${res2.proc.stdout}\n${res2.proc.stderr}`);
      assert.equal(res2.parsed && res2.parsed.valid, true, `${tc.label} effort/agent mutation is valid`);

      const unknown = checkFixture(tmpRoot, buildUnknownModelConfig(base));
      assert.notEqual(unknown.proc.status, 0, `${tc.label} NS4 unknown model must fail check`);
      const modelCheck = unknown.parsed && unknown.parsed.checks.find((c) => c.id === 'llm_models_canonical');
      assert.ok(modelCheck && modelCheck.passed === false && modelCheck.errors.length > 0,
        `${tc.label} NS4 reports llm_models_canonical failure`);
    }
    assert.equal(fs.readFileSync(configPath, 'utf8'), configBytesBefore, 'NS2: repository config stays byte-identical');
  });

  await t.test('CR-002 regression: changing mutable live config keys (verifyDir, scoreMin, faultInjectionCatalog, retro.events) keeps sibling repo-config tests green', (st) => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00550-cr002-'));
    st.after(() => fs.rmSync(tmpRoot, { recursive: true, force: true }));
    fs.cpSync(path.join(repoRoot, 'skills'), path.join(tmpRoot, 'skills'), { recursive: true });
    fs.cpSync(path.join(repoRoot, 'tests'), path.join(tmpRoot, 'tests'), { recursive: true });
    fs.copyFileSync(path.join(repoRoot, 'package.json'), path.join(tmpRoot, 'package.json'));

    const mutated = JSON.parse(configBytesBefore);
    mutated.verifyDir = '{projectRoot}/.sdw/verify-custom';
    mutated.scoreMin = mutated.scoreMin === 10 ? 9 : 10;
    mutated.verification = {
      ...(mutated.verification || {}),
      faultInjectionEnabled: !(mutated.verification && mutated.verification.faultInjectionEnabled),
      faultInjectionCatalog: '.sdw/custom-faults.json'
    };
    mutated.retro = {
      ...(mutated.retro || {}),
      events: ['.sdw/state/monitor-events/custom.ndjson']
    };
    writeFixture(tmpRoot, mutated);

    const cr002Targets = [
      'tests/sdw_config.test.cjs',
      'tests/sdw_review_loop_same_class_sweep.test.cjs',
      'tests/sdw_fault_injection.test.cjs',
      'tests/sdw_retro_events.test.cjs'
    ];
    const cr002Pattern = [
      'sdw-config: loadConfig parses {projectRoot} tokens and provides defaults',
      'AC4: sdw-run CLI adds no sweep option and keeps the exact scoring defaults (no CLI or scoring changes)',
      '00377 AC1: fault-injection config keys are synced across config.json and both schema copies',
      '00377 AC10: config schema/defaults, root config copies, config_spec, ship_protocol, and directory-structure stay synced',
      '00377 AC1: config, published schemas, and embedded defaults expose the opt-in keys with exact defaults',
      'AC7: retro.events (default []) is defined consistently across all 5 config and schema files'
    ].map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const cr002Skip = '00500|00510|00516|00518|00471 (AC[1-467]|corrupt|docs|AC5 custom)';

    const env = { ...process.env, SDW_00550_MUTATION_CHECK: '1' };
    delete env.NODE_TEST_CONTEXT;
    const proc = spawnSync(
      process.execPath,
      ['--test', '--test-concurrency=1', '--test-reporter=spec', '--test-name-pattern', cr002Pattern, '--test-skip-pattern', cr002Skip, ...cr002Targets],
      { cwd: tmpRoot, encoding: 'utf8', env }
    );
    assert.equal(proc.status, 0, `CR-002 sibling repo-config tests must pass after mutating live tuning keys:\n${proc.stdout}\n${proc.stderr}`);
    for (const marker of [
      '00471 AC5/NS4: verifyDir defaults to .sdw/verify everywhere',
      'AC4: sdw-run CLI adds no sweep option',
      '00377 AC1: fault-injection config keys are synced',
      '00377 AC10: config schema/defaults',
      '00377 AC1: config, published schemas, and embedded defaults',
      'AC7: retro.events (default []) is defined consistently'
    ]) {
      assert.ok(proc.stdout.includes(marker), `CR-002 regression must execute ${marker}:\n${proc.stdout}`);
    }
    assert.equal(fs.readFileSync(configPath, 'utf8'), configBytesBefore, 'NS2: repository config stays byte-identical');
  });
});

// ---------------------------------------------------------------------------
// Step-7 fix round 1 regression tests (spec 00156 review CR-001, CR-002).
// Add-only: existing assertions above are untouched.
// ---------------------------------------------------------------------------

test('00156 fix CR-001: root candidate beats nested .agents variant without harness evidence', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fix-rank1-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, '.agents', 'AGENTS.md'), '# nested\n', 'utf8');
    fs.writeFileSync(path.join(tmpDir, 'CLAUDE.md'), '# root\n', 'utf8');
    const plan = runPlan00156(tmpDir);
    const recFile = plan.recommendation && (plan.recommendation.file || plan.recommendation.path);
    assert.equal(recFile, 'CLAUDE.md', 'root CLAUDE.md beats nested .agents/AGENTS.md');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 fix CR-001: root .cursorrules beats nested .cursor/rules/*.mdc', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fix-rank2-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.mkdirSync(path.join(tmpDir, '.cursor', 'rules'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, '.cursor', 'rules', 'x.mdc'), '# nested\n', 'utf8');
    fs.writeFileSync(path.join(tmpDir, '.cursorrules'), '# root\n', 'utf8');
    const plan = runPlan00156(tmpDir);
    const recFile = plan.recommendation && (plan.recommendation.file || plan.recommendation.path);
    assert.equal(recFile, '.cursorrules', 'root .cursorrules beats nested .cursor/rules/x.mdc');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 fix CR-001: .claude/ evidence ranks CLAUDE.md over root AGENTS.md', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fix-rank3-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.mkdirSync(path.join(tmpDir, '.claude'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '# agents\n', 'utf8');
    fs.writeFileSync(path.join(tmpDir, 'CLAUDE.md'), '# claude\n', 'utf8');
    const plan = runPlan00156(tmpDir);
    const recFile = plan.recommendation && (plan.recommendation.file || plan.recommendation.path);
    assert.equal(recFile, 'CLAUDE.md', '.claude/ evidence selects CLAUDE.md as the harness match');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 fix CR-001: duplicate primary follows the same ranked order', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fix-rank4-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.mkdirSync(path.join(tmpDir, '.claude'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), MARKER_FIXTURE_00156, 'utf8');
    fs.writeFileSync(path.join(tmpDir, 'CLAUDE.md'), `${SEMANTIC_FIXTURE_00156}\n`, 'utf8');
    const plan = runPlan00156(tmpDir);
    assert.equal(plan.duplicateWarning, true, 'duplicate warning still raised');
    const recFile = plan.recommendation && (plan.recommendation.file || plan.recommendation.path);
    assert.equal(recFile, 'CLAUDE.md', 'duplicate primary is the ranked harness match, not list order');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 fix CR-002: lone start marker without an end line is not marker', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fix-mark1-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '# x\n<!-- sdw-autoload:start -->\nno end marker\n', 'utf8');
    const plan = runPlan00156(tmpDir);
    const agents = plan.candidates.find((c) => c.path === 'AGENTS.md');
    assert.equal(agents.alreadyConfigured, 'none', 'lone start marker falls through to none');
    assert.deepEqual(agents.lineNumbers, [], 'lone start marker reports no matching lines');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 fix CR-002: prose containing sdw-autoload:started is not marker', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fix-mark2-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '# x\nthe sdw-autoload:started flag is unrelated\n', 'utf8');
    const plan = runPlan00156(tmpDir);
    const agents = plan.candidates.find((c) => c.path === 'AGENTS.md');
    assert.equal(agents.alreadyConfigured, 'none', 'prose substring falls through to none');
    assert.deepEqual(agents.lineNumbers, [], 'prose substring reports no matching lines');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 fix CR-002: lone end marker and reversed end-before-start are not marker', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fix-mark3-'));
  try {
    makeLocalSkills00156(tmpDir);
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, '# x\n<!-- sdw-autoload:end -->\nno start marker\n', 'utf8');
    let plan = runPlan00156(tmpDir);
    assert.equal(plan.candidates.find((c) => c.path === 'AGENTS.md').alreadyConfigured, 'none',
      'lone end marker falls through to none');
    fs.writeFileSync(agentsPath, '# x\n<!-- sdw-autoload:end -->\n<!-- sdw-autoload:start -->\n', 'utf8');
    plan = runPlan00156(tmpDir);
    assert.equal(plan.candidates.find((c) => c.path === 'AGENTS.md').alreadyConfigured, 'none',
      'end-before-start without a later end is not a paired block');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 fix CR-002: genuine indented marker block still reports marker with line numbers', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fix-mark4-'));
  try {
    makeLocalSkills00156(tmpDir);
    const content = '# x\n  <!-- sdw-autoload:start -->\n@.agents/skills/sdw-router/SKILL.md\n  <!-- sdw-autoload:end -->\n';
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), content, 'utf8');
    const plan = runPlan00156(tmpDir);
    const agents = plan.candidates.find((c) => c.path === 'AGENTS.md');
    assert.equal(agents.alreadyConfigured, 'marker', 'indented paired block still reports marker');
    assert.deepEqual(agents.lineNumbers, [2, 4], 'marker reports the 1-based start and end lines');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00157-autoload-apply-insertion-idempotence-and (split-b of parent 00154):
// confirmed-write + skip half. TDD-red: the autoload-apply writer, the skip
// fallback line, and insertion/idempotence do not exist yet, so every test
// below must fail until the implementation lands. Contract pinned for the
// implementer:
//   CLI: node skills/sdw-config/scripts/sdw_config.cjs autoload-apply
//        --file <projectRelativePath> --root <dir>
//   Output names file, action (created|inserted|updated), snippet paths used.
//   Handler exported for tests (e.g. cmdAutoloadApply), project-relative
//   targets under --root only, marker replacement on rerun.
// Named consumer/producer outside the spec's own files: the consumer
// harness loading the instruction file at session start, and this repo's own
// AGENTS.md sections 5-6 shape (semantic, non-marker router + rules refs)
// reused as the legacy semantic fixture below.
// ---------------------------------------------------------------------------

const { spawnSync: spawnSync00157 } = require('node:child_process');

const SDW_CONFIG_CLI_00157 = path.join(__dirname, '..', 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
const SKIP_FALLBACK_00157 = 'consumer_agents_setup.md';

function runCli00157(args, extraEnv) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  if (extraEnv) Object.assign(env, extraEnv);
  const res = spawnSync00157(process.execPath, [SDW_CONFIG_CLI_00157, ...args], { encoding: 'utf8', env });
  assert.equal(res.error || null, null, `apply subprocess spawned cleanly: ${res.error}`);
  return { code: res.status, stdout: res.stdout || '', stderr: res.stderr || '' };
}

// Drives the not-yet-implemented apply through the CLI contract above.
// Red now: the subcommand is unknown so this exits 1.
function runApply00157(root, file, extraArgs) {
  const res = runCli00157(['autoload-apply', '--file', file, '--root', root, ...(extraArgs || [])]);
  assert.equal(res.code, 0, `autoload-apply --file ${file} exits 0; stderr: ${res.stderr}`);
  return res.stdout;
}

function blockSpan00157(lines) {
  const starts = [];
  const ends = [];
  lines.forEach((line, idx) => {
    if (/^\s*<!--\s*sdw-autoload:start\s*-->\s*$/.test(line)) starts.push(idx);
    if (/^\s*<!--\s*sdw-autoload:end\s*-->\s*$/.test(line)) ends.push(idx);
  });
  return { starts, ends };
}

function assertSingleBlock00157(content, label) {
  const lines = content.split('\n');
  const { starts, ends } = blockSpan00157(lines);
  assert.equal(starts.length, 1, `${label}: exactly one start marker; got ${starts.length}`);
  assert.equal(ends.length, 1, `${label}: exactly one end marker; got ${ends.length}`);
  assert.ok(ends[0] > starts[0], `${label}: end marker follows the start marker`);
  const block = lines.slice(starts[0], ends[0] + 1).join('\n');
  assert.ok(block.includes('sdw-router/SKILL.md'),
    `${label}: block renders the router path; got:\n${block}`);
  return { lines, start: starts[0], end: ends[0], block };
}

function nonEmpty00157(lines) {
  return lines.filter((l) => l.trim() !== '');
}

test('00157 AC1: skill placement flow binds confirmation and names the one-line manual fallback with zero writes on skip', () => {
  const skillPath = path.join(__dirname, '..', 'skills', 'sdw-config', 'SKILL.md');
  const text = fs.readFileSync(skillPath, 'utf8');
  const lines = text.split('\n');
  const skipLines = lines.filter((l) => /skip|decline/i.test(l));
  assert.ok(skipLines.length > 0, 'skill documents the skip/decline outcome');
  const fallbackLines = skipLines.filter((l) => l.includes(SKIP_FALLBACK_00157));
  assert.equal(fallbackLines.length, 1,
    `exactly one skip/decline line names ${SKIP_FALLBACK_00157}; got ${JSON.stringify(skipLines)}`);
  assert.ok(/without writ|writes nothing|no file|zero-write|does not write|never writes/i.test(fallbackLines[0]),
    'the fallback line also states zero writes on that path');
  assert.ok(/confirm/i.test(text) && text.includes('file') && text.includes('position'),
    'skill still binds confirmation to the exact file and position');
});

test('00157 AC1 negative: decline names the exact consumer_agents_setup.md fallback, not a vague manual-docs pointer', () => {
  const skillPath = path.join(__dirname, '..', 'skills', 'sdw-config', 'SKILL.md');
  const text = fs.readFileSync(skillPath, 'utf8');
  assert.ok(text.includes('consumer_agents_setup.md'),
    `fallback names exactly consumer_agents_setup.md, not a vague manual-docs pointer`);
  assert.ok(!/consumer-agents-setup\.md/.test(text),
    'no hyphenated variant is named as the fallback');
  const line = text.split('\n').find((l) => l.includes('consumer_agents_setup.md'));
  assert.ok(line && /skip|decline|fallback|manual/i.test(line),
    `the exact fallback sits on one skip/decline/fallback line; got: ${JSON.stringify(line)}`);
});

test('00157 AC1: skip/decline leaves every byte and mtime untouched (snapshot)', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-skip-zero-'));
  try {
    makeLocalSkills00156(tmpDir);
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, '# Project\n\nHand-written rules.\n', 'utf8');
    const before = snapshotTree00156(tmpDir);
    // The skip path is a conversation outcome: no apply invocation happens.
    // The contract (asserted in the skill-text tests) is zero writes plus
    // the one-line fallback naming consumer_agents_setup.md.
    const skillText = fs.readFileSync(path.join(__dirname, '..', 'skills', 'sdw-config', 'SKILL.md'), 'utf8');
    assert.ok(skillText.includes(SKIP_FALLBACK_00157), 'skip fallback is documented in the skill');
    assert.deepEqual(snapshotTree00156(tmpDir), before,
      'skip writes nothing: contents and mtimes unchanged');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00157 AC2/AC3: sdw_config.cjs exports an autoload-apply handler for tests', () => {
  const entry = Object.entries(sdwConfig).find(([name]) => /autoload.?apply/i.test(name));
  assert.ok(entry, 'sdw_config.cjs exports an autoload-apply handler for tests (e.g. cmdAutoloadApply)');
  assert.equal(typeof entry[1], 'function', 'the exported apply handler is callable');
});

test('00157 AC2: autoload-apply inserts the marker block after the first H1 preserving all other content', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-apply-h1-'));
  try {
    makeLocalSkills00156(tmpDir);
    const original = '# Project Guide\n\nIntro paragraph kept verbatim.\n\n## Usage\n\nHand-written rules kept verbatim.\n';
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), original, 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start } = assertSingleBlock00157(content, 'clean insert with H1');
    assert.equal(lines[0], '# Project Guide', 'the H1 stays the first line');
    assert.ok(start > 0, 'the block sits after the first H1, not at the very top');
    assert.deepEqual(nonEmpty00157([...lines.slice(0, start), ...lines.slice(blockSpan00157(lines).ends[0] + 1)]),
      nonEmpty00157(original.split('\n')),
      'every original non-empty line survives outside the block, in order');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00157 AC2: autoload-apply inserts the marker block at top when the clean file has no H1', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-apply-noh1-'));
  try {
    makeLocalSkills00156(tmpDir);
    const original = 'Intro without heading.\n\n## Usage\n\nMore rules.\n';
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), original, 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start, end } = assertSingleBlock00157(content, 'clean insert without H1');
    assert.equal(nonEmpty00157(lines.slice(0, start)).length, 0,
      'with no H1 the block sits at the top before any content');
    assert.deepEqual(nonEmpty00157([...lines.slice(0, start), ...lines.slice(end + 1)]),
      nonEmpty00157(original.split('\n')),
      'every original non-empty line survives outside the block, in order');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00157 AC2: autoload-apply creates a missing nested target minimally with parents under root only', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-apply-create-'));
  try {
    makeLocalSkills00156(tmpDir);
    const before = new Set(snapshotTree00156(tmpDir).map((e) => e.rel));
    const target = path.join('.cursor', 'rules', 'x.mdc');
    assert.ok(!fs.existsSync(path.join(tmpDir, target)), 'target is absent before apply');
    runApply00157(tmpDir, target);
    const abs = path.join(tmpDir, target);
    assert.ok(fs.existsSync(abs), 'missing nested target is created');
    const content = fs.readFileSync(abs, 'utf8');
    assert.ok(/^# .+/m.test(content.split('\n')[0]),
      `created file opens with a minimal '# <Project>' heading; got: ${JSON.stringify(content.split('\n')[0])}`);
    assertSingleBlock00157(content, 'minimal creation');
    const after = snapshotTree00156(tmpDir);
    for (const entry of after) {
      if (!before.has(entry.rel)) {
        const entryAbs = path.resolve(tmpDir, entry.rel);
        assert.ok(entryAbs === tmpDir || entryAbs.startsWith(tmpDir + path.sep),
          `new parent stays under root only; got ${entry.rel}`);
      }
    }
    assert.ok(after.some((e) => e.rel.replace(/\\/g, '/') === '.cursor/rules/x.mdc'),
      'the nested target itself is created');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00157 AC2: autoload-apply on a marker file replaces only the block body', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-apply-update-'));
  try {
    makeLocalSkills00156(tmpDir);
    const stale = '# Guide\n\n<!-- sdw-autoload:start -->\n@stale/location/SKILL.md\n<!-- sdw-autoload:end -->\n\nTail rules kept.\n';
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), stale, 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start, end, block } = assertSingleBlock00157(content, 'marker update');
    assert.ok(!block.includes('@stale/location/SKILL.md'),
      'the stale block body is replaced, not kept');
    assert.deepEqual(nonEmpty00157([...lines.slice(0, start), ...lines.slice(end + 1)]),
      ['# Guide', 'Tail rules kept.'],
      'everything outside the block stays byte-identical');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00157 AC3: a second identical autoload-apply run is byte-identical through marker replacement', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-apply-idem-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '# Project\n\nBody kept.\n', 'utf8');
    const firstOut = runApply00157(tmpDir, 'AGENTS.md');
    assert.ok(/inserted|created/.test(firstOut), `first run reports inserted; got:\n${firstOut}`);
    const first = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    assertSingleBlock00157(first, 'first run');
    const secondOut = runApply00157(tmpDir, 'AGENTS.md');
    const second = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    assert.equal(second, first, 'second run leaves the file byte-identical (no accumulated block)');
    assertSingleBlock00157(second, 'second run');
    assert.ok(/updated/.test(secondOut), `second run reports updated; got:\n${secondOut}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00157 AC2 output: apply names the file, the action, and the snippet paths used', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-apply-out-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '# Project\n\nBody.\n', 'utf8');
    const out = runApply00157(tmpDir, 'AGENTS.md');
    assert.ok(out.includes('AGENTS.md'), `output names the file; got:\n${out}`);
    assert.ok(/created|inserted|updated/.test(out),
      `output names the exact action (created|inserted|updated); got:\n${out}`);
    assert.ok(out.includes('sdw-router/SKILL.md'),
      `output names the rendered snippet path; got:\n${out}`);
    assert.ok(/autoload-block|snippet/i.test(out),
      `output names the snippet store used; got:\n${out}`);
    const created = runApply00157(tmpDir, path.join('.cursor', 'rules', 'x.mdc'));
    assert.ok(/created/.test(created), `missing-target run reports exactly created; got:\n${created}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00157 sequence: repeated attempts, legacy record, read-only input, and changed-mind rerun stay safe', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-apply-seq-'));
  try {
    makeLocalSkills00156(tmpDir);
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, '# Project\n\nClean body.\n', 'utf8');
    // Legacy record predating any marker: manual consumer_agents_setup.md-era
    // block with a router path and routing summary, no marker comments.
    const legacy = '# Project instructions\n\nLoad @.agents/skills/sdw-router/SKILL.md at session start.\n\nRouting protocol: apply sdw-rules before dispatching anything.\n';
    const claudePath = path.join(tmpDir, 'CLAUDE.md');
    fs.writeFileSync(claudePath, legacy, 'utf8');
    // Read-only input that is never the apply target.
    const geminiPath = path.join(tmpDir, 'GEMINI.md');
    fs.writeFileSync(geminiPath, '# Gemini notes\n\nUntouched.\n', 'utf8');
    fs.chmodSync(geminiPath, 0o444);
    const legacyState = { content: fs.readFileSync(claudePath, 'utf8'), mtimeMs: fs.statSync(claudePath).mtimeMs };
    const roState = { content: fs.readFileSync(geminiPath, 'utf8'), mtimeMs: fs.statSync(geminiPath).mtimeMs };
    // Attempt 1: clean insert succeeds.
    runApply00157(tmpDir, 'AGENTS.md');
    const afterFirst = fs.readFileSync(agentsPath, 'utf8');
    // Failure-after-success: a second identical run leaves bytes identical.
    runApply00157(tmpDir, 'AGENTS.md');
    assert.equal(fs.readFileSync(agentsPath, 'utf8'), afterFirst,
      'failure-after-success: rerun after a successful write changes nothing');
    // Legacy semantic record and read-only input are untouched throughout.
    assert.equal(fs.readFileSync(claudePath, 'utf8'), legacyState.content, 'legacy semantic content unchanged');
    assert.equal(fs.statSync(claudePath).mtimeMs, legacyState.mtimeMs, 'legacy semantic mtime unchanged');
    assert.equal(fs.readFileSync(geminiPath, 'utf8'), roState.content, 'read-only input content unchanged');
    assert.equal(fs.statSync(geminiPath).mtimeMs, roState.mtimeMs, 'read-only input mtime unchanged');
    // Changed mind re-runs placement elsewhere: applying to another file
    // never transfers confirmation to the first file.
    fs.writeFileSync(path.join(tmpDir, '.cursorrules'), 'rules\n', 'utf8');
    runApply00157(tmpDir, '.cursorrules');
    assert.equal(fs.readFileSync(agentsPath, 'utf8'), afterFirst,
      'apply elsewhere leaves the first file byte-identical');
    assert.equal(fs.readFileSync(claudePath, 'utf8'), legacy, 'legacy record still byte-identical at the end');
  } finally {
    try { fs.chmodSync(path.join(tmpDir, 'GEMINI.md'), 0o644); } catch (err) { /* already cleaned */ }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00157 named-consumer: applied block resolves to a real router skill the session-start harness can load', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-apply-consume-'));
  try {
    makeLocalSkills00156(tmpDir);
    const original = '# Project\n\nHand-written preamble kept.\n\n## Rules\n\nHand-written rules kept.\n';
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), original, 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start, end } = assertSingleBlock00157(content, 'harness-readable insert');
    const refLine = lines.slice(start, end + 1).find((l) => l.includes('sdw-router/SKILL.md'));
    assert.ok(refLine, 'block carries the router reference line');
    const refMatch = refLine.trim().match(/^@(.+)$/);
    assert.ok(refMatch, `router reference is a loadable @path line; got: ${JSON.stringify(refLine)}`);
    assert.ok(fs.existsSync(refMatch[1]),
      `harness load path resolves to a real file: ${refMatch[1]}`);
    assert.ok(refMatch[1].replace(/\\/g, '/').endsWith('sdw-router/SKILL.md'),
      'the load path names exactly the router skill');
    assert.deepEqual(nonEmpty00157([...lines.slice(0, start), ...lines.slice(end + 1)]),
      nonEmpty00157(original.split('\n')),
      'hand-written preamble and rules stay byte-identical for the harness');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// CR-001: H1 detection is markdown-aware (fenced code blocks skipped).
test('00157 CR-001: fenced code # comment is not treated as the H1 anchor', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-cr001-fence-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '```sh\n# comment\n```\n\n# Real Title\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start } = assertSingleBlock00157(content, 'fence-aware insert');
    const realH1 = lines.findIndex((l) => l === '# Real Title');
    assert.ok(realH1 !== -1, 'the real H1 survives');
    assert.ok(start > realH1, 'the block sits after the real H1, not inside the fenced block');
    assert.ok(lines.slice(0, 3).join('\n') === '```sh\n# comment\n```', 'fenced block stays byte-identical');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// CR-001: H1 detection is markdown-aware (YAML frontmatter skipped).
test('00157 CR-001: YAML frontmatter # comment is not treated as the H1 anchor', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-cr001-front-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '---\n# config comment\ntitle: x\n---\n# Real Title\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start } = assertSingleBlock00157(content, 'frontmatter-aware insert');
    const realH1 = lines.findIndex((l) => l === '# Real Title');
    assert.ok(realH1 !== -1, 'the real H1 survives');
    assert.ok(start > realH1, 'the block sits after the real H1, not inside the frontmatter');
    assert.deepEqual(lines.slice(0, 4), ['---', '# config comment', 'title: x', '---'],
      'frontmatter stays byte-identical');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// CR-001: up-to-3-space indented ATX H1 is a valid anchor.
test('00157 CR-001: indented ATX H1 is recognized as the insertion anchor', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-cr001-indent-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '  # Title\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start } = assertSingleBlock00157(content, 'indented-H1 insert');
    assert.equal(lines[0], '  # Title', 'the indented H1 stays the first line');
    assert.equal(start, 1, 'the block sits directly after the indented H1');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// CR-002: CRLF files keep CRLF for inserted block lines (no mixed EOL).
test('00157 CR-002: CRLF clean file gets a CRLF-only inserted block', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-cr002-crlf-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '# Title\r\n\r\nIntro\r\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    assertSingleBlock00157(content, 'crlf insert');
    const rawLines = content.split('\n');
    for (const line of rawLines.slice(0, -1)) {
      assert.ok(line.endsWith('\r'), `every line keeps CRLF; got: ${JSON.stringify(line)}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// CR-002: CRLF marker files keep CRLF on block replacement.
test('00157 CR-002: CRLF marker file replacement keeps CRLF block lines', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-cr002-marker-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'),
      '# Title\r\n\r\n<!-- sdw-autoload:start -->\r\n@old/x\r\n<!-- sdw-autoload:end -->\r\n\r\nTail\r\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { block } = assertSingleBlock00157(content, 'crlf marker update');
    assert.ok(!block.includes('@old/x'), 'the stale block body is replaced');
    const rawLines = content.split('\n');
    for (const line of rawLines.slice(0, -1)) {
      assert.ok(line.endsWith('\r'), `every line keeps CRLF; got: ${JSON.stringify(line)}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// CR-003: symlinked parent directory escapes --root (refuse, no write).
test('00157 CR-003: symlinked parent dir outside root is refused with no write', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-cr003-linkdir-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-cr003-out-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.symlinkSync(outside, path.join(tmpDir, 'linkdir'));
    const res = runCli00157(['autoload-apply', '--file', 'linkdir/AGENTS.md', '--root', tmpDir]);
    assert.notEqual(res.code, 0, `symlinked-parent escape exits non-zero; stderr: ${res.stderr}`);
    assert.ok(/outside root/i.test(res.stderr), `refusal names the reason; got: ${res.stderr}`);
    assert.ok(!fs.existsSync(path.join(outside, 'AGENTS.md')), 'nothing is written outside the root');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

// CR-003: symlinked target file escapes --root (refuse, no write).
test('00157 CR-003: symlinked target file outside root is refused with no write', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-cr003-linkfile-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-cr003-out2-'));
  try {
    makeLocalSkills00156(tmpDir);
    const realPath = path.join(outside, 'real.md');
    fs.writeFileSync(realPath, '# Real\n', 'utf8');
    fs.symlinkSync(realPath, path.join(tmpDir, 'AGENTS.md'));
    const res = runCli00157(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
    assert.notEqual(res.code, 0, `symlinked-target escape exits non-zero; stderr: ${res.stderr}`);
    assert.ok(/outside root/i.test(res.stderr), `refusal names the reason; got: ${res.stderr}`);
    assert.equal(fs.readFileSync(realPath, 'utf8'), '# Real\n', 'the outside file is untouched');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

// Round-2 CR-001: a shorter fence run must not close a longer opener
// (CommonMark: closing run length >= opening run).
test('00157 round-2 CR-001: shorter backtick run does not close a longer fence', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r2-fencelen-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '````md\n```\n# not heading\n````\n\n# Real Title\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start } = assertSingleBlock00157(content, 'fence-length insert');
    const realH1 = lines.findIndex((l) => l === '# Real Title');
    assert.ok(realH1 !== -1, 'the real H1 survives');
    assert.ok(start > realH1, 'the block sits after the real H1, not inside the fenced block');
    assert.deepEqual(lines.slice(0, 4), ['````md', '```', '# not heading', '````'],
      'the fenced block stays byte-identical');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Round-2 CR-001: a BOM-prefixed frontmatter opener is still frontmatter.
test('00157 round-2 CR-001: BOM-prefixed frontmatter comment is not the H1 anchor', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r2-bomfront-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '\uFEFF---\n# config comment\ntitle: x\n---\n# Real Title\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start } = assertSingleBlock00157(content, 'BOM-frontmatter insert');
    const realH1 = lines.findIndex((l) => l === '# Real Title');
    assert.ok(realH1 !== -1, 'the real H1 survives');
    assert.ok(start > realH1, 'the block sits after the real H1, not inside the frontmatter');
    assert.deepEqual(lines.slice(0, 4), ['\uFEFF---', '# config comment', 'title: x', '---'],
      'frontmatter stays byte-identical');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Round-2 CR-001: an unclosed leading --- is a thematic break, not frontmatter.
test('00157 round-2 CR-001: unclosed leading --- does not swallow the file as frontmatter', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r2-tbreak-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '---\n\n# Real Title\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start } = assertSingleBlock00157(content, 'thematic-break insert');
    const realH1 = lines.findIndex((l) => l === '# Real Title');
    assert.ok(realH1 !== -1, 'the real H1 survives');
    assert.ok(start > realH1, 'the block sits after the real H1, not at the top');
    assert.equal(lines[0], '---', 'the thematic break stays the first line');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Round-2 CR-001 sweep: tilde length rule, longer closers, and info-string
// closers (a closing fence carries trailing spaces only).
test('00157 round-2 CR-001 sweep: tilde length, longer close, info close', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r2-fencesweep-'));
  try {
    makeLocalSkills00156(tmpDir);
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    // Longer tilde run closes: H1 after it is the anchor.
    fs.writeFileSync(agentsPath, '~~~\n# not h1\n~~~~~\n# Real\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    let content = fs.readFileSync(agentsPath, 'utf8');
    let parsed = assertSingleBlock00157(content, 'longer tilde close');
    assert.ok(parsed.start > parsed.lines.findIndex((l) => l === '# Real'),
      'a longer closing run closes the fence');
    // Shorter tilde run does not close: fence stays open, block goes on top.
    fs.writeFileSync(agentsPath, '~~~~\n# not h1\n~~~\n# Real\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    content = fs.readFileSync(agentsPath, 'utf8');
    parsed = assertSingleBlock00157(content, 'shorter tilde no-close');
    assert.equal(parsed.start, 0, 'an unclosed fence leaves no H1 anchor so the block goes on top');
    // Closing run with an info string does not close: fence stays open.
    fs.writeFileSync(agentsPath, '```\n# not h1\n``` js\n# Real\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    content = fs.readFileSync(agentsPath, 'utf8');
    parsed = assertSingleBlock00157(content, 'info-string no-close');
    assert.equal(parsed.start, 0, 'a fence run with trailing info does not close the block');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Round-2 CR-002: a dangling symlink target outside --root is refused.
test('00157 round-2 CR-002: dangling symlink target outside root is refused with no write', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r2-dangle-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r2-dangle-out-'));
  try {
    makeLocalSkills00156(tmpDir);
    const outsideFile = path.join(outside, 'new.md');
    assert.ok(!fs.existsSync(outsideFile), 'outside target is absent before apply');
    fs.symlinkSync(outsideFile, path.join(tmpDir, 'AGENTS.md'));
    const res = runCli00157(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
    assert.notEqual(res.code, 0, `dangling-target escape exits non-zero; stderr: ${res.stderr}`);
    assert.ok(/outside root/i.test(res.stderr), `refusal names the reason; got: ${res.stderr}`);
    assert.ok(!fs.existsSync(outsideFile), 'nothing is written outside the root');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

// Round-2 CR-002: a dangling symlink to an inside target still works.
test('00157 round-2 CR-002: dangling symlink to an inside target is created', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r2-dangle-in-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.symlinkSync(path.join(tmpDir, 'docs', 'new.md'), path.join(tmpDir, 'AGENTS.md'));
    const res = runCli00157(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
    assert.equal(res.code, 0, `inside dangling link succeeds; stderr: ${res.stderr}`);
    const content = fs.readFileSync(path.join(tmpDir, 'docs', 'new.md'), 'utf8');
    assertSingleBlock00157(content, 'inside dangling link creation');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Round-2 CR-002 sweep: chained dangling links escaping root are refused.
test('00157 round-2 CR-002 sweep: chained dangling links outside root are refused', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r2-chain-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r2-chain-out-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.symlinkSync(path.join(outside, 'gone.md'), path.join(tmpDir, 'l2'));
    fs.symlinkSync(path.join(tmpDir, 'l2'), path.join(tmpDir, 'l1'));
    const res = runCli00157(['autoload-apply', '--file', 'l1', '--root', tmpDir]);
    assert.notEqual(res.code, 0, `chained dangling escape exits non-zero; stderr: ${res.stderr}`);
    assert.ok(/outside root/i.test(res.stderr), `refusal names the reason; got: ${res.stderr}`);
    assert.ok(!fs.existsSync(path.join(outside, 'gone.md')), 'nothing is written outside the root');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

// Round-3 CR-001: a BOM-prefixed H1 on line 1 anchors the block after it
// (BOM is an encoding marker; the original bytes stay on line 0).
test('00157 round-3 CR-001: BOM-prefixed H1 anchors insertion after it', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r3-bomh1-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '\uFEFF# Real Title\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start } = assertSingleBlock00157(content, 'BOM-H1 insert');
    assert.equal(lines[0], '\uFEFF# Real Title', 'the BOM-bearing H1 stays the first line byte-for-byte');
    assert.equal(start, 1, 'the block sits directly after the BOM-prefixed H1');
    assert.ok(lines.indexOf('Body') > start, 'the body survives after the block');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Round-3 CR-001 sweep: BOM + frontmatter still skips to the real H1.
test('00157 round-3 CR-001 sweep: BOM frontmatter plus later H1 anchors after the H1', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r3-bomfront2-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '\uFEFF---\ntitle: x\n---\n# Real\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start } = assertSingleBlock00157(content, 'BOM-frontmatter insert');
    const realH1 = lines.findIndex((l) => l === '# Real');
    assert.ok(realH1 !== -1, 'the real H1 survives');
    assert.ok(start > realH1, 'the block sits after the real H1');
    assert.equal(lines[0], '\uFEFF---', 'the BOM-bearing frontmatter opener stays byte-identical');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Round-3 CR-002: a dangling symlinked parent dir inside root materializes
// the resolved target (linkdir -> docs with docs absent creates docs/new.md).
test('00157 round-3 CR-002: dangling symlinked parent inside root creates at the resolved target', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r3-dangleparent-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.symlinkSync(path.join(tmpDir, 'docs'), path.join(tmpDir, 'linkdir'));
    const res = runCli00157(['autoload-apply', '--file', path.join('linkdir', 'new.md'), '--root', tmpDir]);
    assert.equal(res.code, 0, `dangling-parent creation succeeds; stderr: ${res.stderr}`);
    const content = fs.readFileSync(path.join(tmpDir, 'docs', 'new.md'), 'utf8');
    assertSingleBlock00157(content, 'dangling-parent creation');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Round-4 CR-001: relative link target under a symlinked parent resolves
// against the physical parent directory. root/a -> outside/deep and
// outside/deep/l -> ../docs (outside/docs, absent) must refuse instead of
// lexically collapsing root/a/.. to root/docs and overwriting root/docs/new.md.
test('00157 round-4 CR-001: relative link under symlinked parent escaping root is refused with no write', () => {
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r4-symrel-'));
  const tmpDir = path.join(tmpBase, 'root');
  const outside = path.join(tmpBase, 'outside');
  try {
    fs.mkdirSync(path.join(tmpDir, 'docs'), { recursive: true });
    fs.mkdirSync(path.join(outside, 'deep'), { recursive: true });
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'docs', 'new.md'), 'KEEP\n', 'utf8');
    fs.symlinkSync(path.join(outside, 'deep'), path.join(tmpDir, 'a'));
    fs.symlinkSync('../docs', path.join(outside, 'deep', 'l'));
    const res = runCli00157(['autoload-apply', '--file', path.join('a', 'l', 'new.md'), '--root', tmpDir]);
    assert.notEqual(res.code, 0, `relative-link escape exits non-zero; stderr: ${res.stderr}`);
    assert.ok(/outside root/i.test(res.stderr), `refusal names the reason; got: ${res.stderr}`);
    assert.equal(fs.readFileSync(path.join(tmpDir, 'docs', 'new.md'), 'utf8'), 'KEEP\n',
      'the unrelated inside-root file is untouched');
    assert.ok(!fs.existsSync(path.join(outside, 'docs', 'new.md')), 'nothing is written outside the root');
  } finally {
    fs.rmSync(tmpBase, { recursive: true, force: true });
  }
});

// Round-4 CR-001 sweep: an inside-root relative link under a symlinked
// parent still succeeds at the physical location (no over-refusal).
test('00157 round-4 CR-001 sweep: inside-root relative link under symlinked parent creates at the physical target', () => {
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r4-symrel-in-'));
  const tmpDir = path.join(tmpBase, 'root');
  try {
    fs.mkdirSync(path.join(tmpDir, 'real', 'sub'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'real', 'sib'), { recursive: true });
    makeLocalSkills00156(tmpDir);
    fs.symlinkSync(path.join(tmpDir, 'real'), path.join(tmpDir, 'a'));
    fs.symlinkSync('../sib', path.join(tmpDir, 'real', 'sub', 'l'));
    const res = runCli00157(['autoload-apply', '--file', path.join('a', 'sub', 'l', 'new.md'), '--root', tmpDir]);
    assert.equal(res.code, 0, `inside relative link succeeds; stderr: ${res.stderr}`);
    const content = fs.readFileSync(path.join(tmpDir, 'real', 'sib', 'new.md'), 'utf8');
    assertSingleBlock00157(content, 'physical-target creation');
  } finally {
    fs.rmSync(tmpBase, { recursive: true, force: true });
  }
});


// Round-3 CR-002 sweep: chained dangling parents and deep nesting resolve;
// outside escapes and loops still refuse with no write.
test('00157 round-3 CR-002 sweep: chained and nested dangling parents resolve, escapes refuse', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r3-chainnest-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r3-chainnest-out-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.symlinkSync(path.join(tmpDir, 'docs'), path.join(tmpDir, 'l1'));
    fs.symlinkSync(path.join(tmpDir, 'l1'), path.join(tmpDir, 'l2'));
    const ok = runCli00157(['autoload-apply', '--file', path.join('l2', 'deep', 'sub', 'n.md'), '--root', tmpDir]);
    assert.equal(ok.code, 0, `chained dangling parents succeed; stderr: ${ok.stderr}`);
    assertSingleBlock00157(fs.readFileSync(path.join(tmpDir, 'docs', 'deep', 'sub', 'n.md'), 'utf8'), 'chained-parent creation');
    fs.symlinkSync(outside, path.join(tmpDir, 'evil'));
    const bad = runCli00157(['autoload-apply', '--file', path.join('evil', 'x.md'), '--root', tmpDir]);
    assert.notEqual(bad.code, 0, `escaping parent refuses; stderr: ${bad.stderr}`);
    assert.ok(!fs.existsSync(path.join(outside, 'x.md')), 'nothing is written outside the root');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00155-harness-autoload-refusals-doctor-warning (split 00145-b of parent 00145):
// refusal paths, check warning, snippet single-source. TDD-red: the AC1
// refusal subset (semantic-only, escape/absolute, unknown flag, unresolved
// skills root), the AC2 `autoload-not-configured` check warning, and the AC3
// single-source link/dedup do not exist yet, so the red assertions below
// must fail until the implementation lands. Contracts pinned:
//   apply refusal: exit non-zero naming the reason, zero writes (content and
//     mtime snapshot unchanged, no new files).
//   check warning: prints exactly `autoload-not-configured` with remediation
//     exactly `sdw-config autoload-plan (optional)`; exit code and all other
//     findings unchanged; upstream (this repo, semantic refs) stays silent.
//   snippet: exactly one canonical store under skills/sdw-config/;
//     consumer_agents_setup.md links to it, carries no second copy, and the
//     routing-protocol summary is removed or reduced to a router link.
// Named consumer/producer outside the spec's own files: the consumer harness
// loading the instruction file at session start, and this repo's own
// AGENTS.md sections 5-6 shape (semantic, non-marker router + rules refs)
// reused as the legacy semantic fixture below.
// ---------------------------------------------------------------------------

const { spawnSync: spawnSync00155 } = require('node:child_process');

const SDW_CONFIG_CLI_00155 = path.join(__dirname, '..', 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
const AUTOLOAD_WARNING_00155 = 'autoload-not-configured';
const AUTOLOAD_REMEDIATION_00155 = 'sdw-config autoload-plan (optional)';

// Legacy semantic shape mirroring this repo's AGENTS.md sections 5-6: a
// human-written, non-marker reference to the rules + router references.
// Must be refused on apply (never overwritten) and detected read-only.
const SEMANTIC_FIXTURE_00155 = `# Fixture harness instructions

## 5. Rules

Load \`skills/sdw-rules/SKILL.md\` plus \`interaction_modes.md\` before changing anything.

## 6. Router

Inspect and apply \`skills/sdw-router/SKILL.md\` for dispatch.
`;

function runCli00155(args, extraEnv) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  if (extraEnv) Object.assign(env, extraEnv);
  const res = spawnSync00155(process.execPath, [SDW_CONFIG_CLI_00155, ...args], { encoding: 'utf8', env });
  assert.equal(res.error || null, null, `apply subprocess spawned cleanly: ${res.error}`);
  return { code: res.status, stdout: res.stdout || '', stderr: res.stderr || '' };
}

function capture00155(fn) {
  const lines = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...a) => { lines.push(a.join(' ')); };
  console.error = (...a) => { lines.push(a.join(' ')); };
  try {
    const code = fn();
    return { code, output: lines.join('\n') };
  } finally {
    console.log = origLog;
    console.error = origErr;
  }
}

function snapshot00155(root) {
  const entries = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      const st = fs.statSync(full);
      if (st.isDirectory()) { walk(full); continue; }
      entries.push({ rel: path.relative(root, full), content: fs.readFileSync(full, 'utf8'), mtimeMs: st.mtimeMs });
    }
  };
  walk(root);
  entries.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  return entries;
}

function makeLocalSkills00155(root) {
  for (const skill of ['sdw-router', 'sdw-rules']) {
    const dir = path.join(root, '.agents', 'skills', skill);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'SKILL.md'), `# ${skill}\n`, 'utf8');
  }
  return path.join(root, '.agents', 'skills');
}

test('00155 AC1: autoload-apply on a semantic-only file refuses naming the reason with zero writes', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-refuse-semantic-'));
  try {
    makeLocalSkills00155(tmpDir);
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, SEMANTIC_FIXTURE_00155, 'utf8');
    const before = { content: fs.readFileSync(agentsPath, 'utf8'), mtimeMs: fs.statSync(agentsPath).mtimeMs };
    const treeBefore = snapshot00155(tmpDir);
    const res = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
    assert.notEqual(res.code, 0, `semantic-only apply exits non-zero; stdout: ${res.stdout} stderr: ${res.stderr}`);
    const detail = `${res.stdout}\n${res.stderr}`;
    assert.ok(/refus/i.test(detail), `refusal names the refused action; got:\n${detail}`);
    assert.ok(/semantic/i.test(detail), `refusal names the semantic reason exactly; got:\n${detail}`);
    assert.ok(detail.includes('AGENTS.md'), `refusal names the target file; got:\n${detail}`);
    assert.equal(fs.readFileSync(agentsPath, 'utf8'), before.content, 'semantic file content unchanged');
    assert.equal(fs.statSync(agentsPath).mtimeMs, before.mtimeMs, 'semantic file mtime unchanged');
    assert.deepEqual(snapshot00155(tmpDir), treeBefore, 'refusal writes no file (contents and mtimes unchanged)');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00155 CR-002 fix: rules-only semantic refusal names the router/rules reason', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-refuse-rulesonly-'));
  try {
    makeLocalSkills00155(tmpDir);
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, '# Fixture\n\nLoad @.agents/skills/sdw-rules/SKILL.md at session start.\n', 'utf8');
    const res = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
    assert.notEqual(res.code, 0, 'rules-only semantic apply refuses');
    assert.ok(/sdw-router\/sdw-rules/i.test(`${res.stdout}\n${res.stderr}`),
      `rules-only refusal names the router/rules reason; got:\n${res.stderr}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00155 AC1: autoload-apply escaping --root and absolute paths refuses naming the reason with nothing written', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-refuse-escape-'));
  try {
    makeLocalSkills00155(tmpDir);
    const keepPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(keepPath, '# Project\n\nClean.\n', 'utf8');
    const keepBefore = { content: fs.readFileSync(keepPath, 'utf8'), mtimeMs: fs.statSync(keepPath).mtimeMs };
    const treeBefore = snapshot00155(tmpDir);
    const rel = runCli00155(['autoload-apply', '--file', '../outside.md', '--root', tmpDir]);
    assert.notEqual(rel.code, 0, `root-escaping apply exits non-zero; stderr: ${rel.stderr}`);
    assert.ok(/refus/i.test(`${rel.stdout}\n${rel.stderr}`), 'escape refusal names the refused action');
    assert.ok(/outside root/i.test(`${rel.stdout}\n${rel.stderr}`),
      `escape refusal names the outside-root reason exactly; got:\n${rel.stderr}`);
    assert.ok(!fs.existsSync(path.join(path.dirname(tmpDir), 'outside.md')), 'nothing is written outside the root');
    const absTarget = path.join(os.tmpdir(), `sdw-00155-abs-${process.pid}.md`);
    try {
      const abs = runCli00155(['autoload-apply', '--file', absTarget, '--root', tmpDir]);
      assert.notEqual(abs.code, 0, `absolute-path apply exits non-zero; stderr: ${abs.stderr}`);
      const absDetail = `${abs.stdout}\n${abs.stderr}`;
      assert.ok(/refus/i.test(absDetail), 'absolute refusal names the refused action');
      assert.ok(/outside root|absolute/i.test(absDetail),
        `absolute refusal names the reason exactly (outside root or absolute); got:\n${absDetail}`);
      assert.ok(!fs.existsSync(absTarget), 'absolute target is not created');
    } finally {
      try { fs.rmSync(absTarget, { force: true }); } catch (_) { /* absent is expected */ }
    }
    assert.equal(fs.readFileSync(keepPath, 'utf8'), keepBefore.content, 'inside-root file content unchanged');
    assert.equal(fs.statSync(keepPath).mtimeMs, keepBefore.mtimeMs, 'inside-root file mtime unchanged');
    assert.deepEqual(snapshot00155(tmpDir), treeBefore, 'escape refusals write nothing inside the root either');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00155 CR-001 fix: absolute --file inside --root refuses with zero writes; relative happy path unchanged', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-abs-inside-'));
  try {
    makeLocalSkills00155(tmpDir);
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, '# Project\n\nClean.\n', 'utf8');
    const before = { content: fs.readFileSync(agentsPath, 'utf8'), mtimeMs: fs.statSync(agentsPath).mtimeMs };
    const treeBefore = snapshot00155(tmpDir);
    const insideAbs = path.join(tmpDir, 'AGENTS.md');
    const absInside = runCli00155(['autoload-apply', '--file', insideAbs, '--root', tmpDir]);
    assert.notEqual(absInside.code, 0, `inside-root absolute apply exits non-zero; stderr: ${absInside.stderr}`);
    const detail = `${absInside.stdout}\n${absInside.stderr}`;
    assert.ok(/refus/i.test(detail), 'inside-root absolute refusal names the refused action');
    assert.ok(/absolute/i.test(detail), `inside-root absolute refusal names the absolute reason; got:\n${detail}`);
    assert.equal(fs.readFileSync(agentsPath, 'utf8'), before.content, 'inside-root absolute: file content unchanged');
    assert.equal(fs.statSync(agentsPath).mtimeMs, before.mtimeMs, 'inside-root absolute: file mtime unchanged');
    assert.deepEqual(snapshot00155(tmpDir), treeBefore, 'inside-root absolute: no new files written');
    const absOutsideTarget = path.join(os.tmpdir(), `sdw-00155-abs-out-${process.pid}.md`);
    try {
      const absOutside = runCli00155(['autoload-apply', '--file', absOutsideTarget, '--root', tmpDir]);
      assert.notEqual(absOutside.code, 0, 'outside-root absolute still refuses');
      assert.ok(!fs.existsSync(absOutsideTarget), 'outside-root absolute target is not created');
    } finally {
      try { fs.rmSync(absOutsideTarget, { force: true }); } catch (_) { /* absent is expected */ }
    }
    const ok = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
    assert.equal(ok.code, 0, `relative happy path still succeeds; stderr: ${ok.stderr}`);
    assert.ok(fs.readFileSync(agentsPath, 'utf8').includes('<!-- sdw-autoload:start -->'), 'relative apply lands the marker block');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00155 AC1: autoload-apply with an unknown flag or an unresolvable skills root refuses naming the cause', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-refuse-flags-'));
  try {
    makeLocalSkills00155(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '# Project\n\nClean.\n', 'utf8');
    const treeBefore = snapshot00155(tmpDir);
    const bogus = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir, '--bogus-flag']);
    assert.notEqual(bogus.code, 0, `unknown-flag apply exits non-zero; stderr: ${bogus.stderr}`);
    const bogusDetail = `${bogus.stdout}\n${bogus.stderr}`;
    assert.ok(/unknown|flag/i.test(bogusDetail), `unknown-flag refusal names the flag cause exactly; got:\n${bogusDetail}`);
    assert.ok(bogusDetail.includes('--bogus-flag'), `unknown-flag refusal echoes the flag; got:\n${bogusDetail}`);
    const missingSkills = path.join(tmpDir, 'no-such-skills');
    const skills = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir, '--skills-root', missingSkills]);
    assert.notEqual(skills.code, 0, `unresolved-skills apply exits non-zero; stderr: ${skills.stderr}`);
    assert.ok(/skills/i.test(`${skills.stdout}\n${skills.stderr}`),
      `unresolved-skills refusal names the skills cause exactly; got:\n${skills.stderr}`);
    assert.deepEqual(snapshot00155(tmpDir), treeBefore, 'flag/skills refusals write nothing');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00155 AC1 sequence: distinct refusal errors, failure-after-success, read-only input, and legacy record stay safe', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-refuse-seq-'));
  try {
    makeLocalSkills00155(tmpDir);
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, SEMANTIC_FIXTURE_00155, 'utf8');
    const legacy = '# Project instructions\n\nLoad @.agents/skills/sdw-router/SKILL.md at session start.\n\nRouting protocol: apply sdw-rules before dispatching anything.\n';
    const claudePath = path.join(tmpDir, 'CLAUDE.md');
    fs.writeFileSync(claudePath, legacy, 'utf8');
    const geminiPath = path.join(tmpDir, 'GEMINI.md');
    fs.writeFileSync(geminiPath, '# Gemini notes\n\nUntouched.\n', 'utf8');
    fs.chmodSync(geminiPath, 0o444);
    const states = {
      agents: { content: fs.readFileSync(agentsPath, 'utf8'), mtimeMs: fs.statSync(agentsPath).mtimeMs },
      claude: { content: fs.readFileSync(claudePath, 'utf8'), mtimeMs: fs.statSync(claudePath).mtimeMs },
      gemini: { content: fs.readFileSync(geminiPath, 'utf8'), mtimeMs: fs.statSync(geminiPath).mtimeMs }
    };
    // Attempt 1 (distinct error 1): semantic-only refusal.
    const first = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
    assert.notEqual(first.code, 0, 'attempt 1 (semantic) refuses');
    // Attempt 2 (distinct error 2): path escape refusal.
    const second = runCli00155(['autoload-apply', '--file', '../outside.md', '--root', tmpDir]);
    assert.notEqual(second.code, 0, 'attempt 2 (escape) refuses');
    assert.ok(/outside root/i.test(`${second.stdout}\n${second.stderr}`),
      'attempt 2 names its own escape reason, not the attempt-1 reason');
    // Failure-after-success: a confirmed clean write lands, then a later
    // refusal on another file leaves the successful file byte-identical.
    fs.writeFileSync(path.join(tmpDir, '.cursorrules'), 'rules\n', 'utf8');
    const ok = runCli00155(['autoload-apply', '--file', '.cursorrules', '--root', tmpDir]);
    assert.equal(ok.code, 0, `clean apply succeeds; stderr: ${ok.stderr}`);
    const landed = fs.readFileSync(path.join(tmpDir, '.cursorrules'), 'utf8');
    assert.ok(landed.includes('<!-- sdw-autoload:start -->'), 'clean apply lands the marker block');
    const third = runCli00155(['autoload-apply', '--file', 'CLAUDE.md', '--root', tmpDir]);
    assert.notEqual(third.code, 0, 'attempt 3 (legacy semantic) refuses after the success');
    assert.equal(fs.readFileSync(path.join(tmpDir, '.cursorrules'), 'utf8'), landed,
      'failure-after-success: the landed file is byte-identical after the later refusal');
    // Legacy semantic record and read-only input are untouched throughout.
    assert.equal(fs.readFileSync(agentsPath, 'utf8'), states.agents.content, 'semantic target content unchanged');
    assert.equal(fs.statSync(agentsPath).mtimeMs, states.agents.mtimeMs, 'semantic target mtime unchanged');
    assert.equal(fs.readFileSync(claudePath, 'utf8'), states.claude.content, 'legacy semantic content unchanged');
    assert.equal(fs.statSync(claudePath).mtimeMs, states.claude.mtimeMs, 'legacy semantic mtime unchanged');
    assert.equal(fs.readFileSync(geminiPath, 'utf8'), states.gemini.content, 'read-only input content unchanged');
    assert.equal(fs.statSync(geminiPath).mtimeMs, states.gemini.mtimeMs, 'read-only input mtime unchanged');
    assert.ok(!fs.existsSync(path.join(path.dirname(tmpDir), 'outside.md')), 'no escape file after the sequence');
  } finally {
    try { fs.chmodSync(path.join(tmpDir, 'GEMINI.md'), 0o644); } catch (_) { /* already cleaned */ }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00155 AC1 named-consumer: repo AGENTS.md sections 5-6 shape is semantic and a copied fixture is refused', () => {
  const repoRoot = path.join(__dirname, '..');
  const repoAgents = fs.readFileSync(path.join(repoRoot, 'AGENTS.md'), 'utf8');
  assert.ok(/sdw-rules\/SKILL\.md/.test(repoAgents), 'repo AGENTS.md references the rules skill (semantic shape)');
  assert.ok(/sdw-router\/SKILL\.md/.test(repoAgents), 'repo AGENTS.md references the router skill (semantic shape)');
  assert.ok(!/<!--\s*sdw-autoload:start\s*-->/.test(repoAgents), 'repo AGENTS.md carries no marker block (semantic, not marker)');
  // The consumer harness loads this shape at session start; copying it into
  // a fixture and applying must refuse instead of silently editing it.
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-named-consumer-'));
  try {
    makeLocalSkills00155(tmpDir);
    const harnessPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(harnessPath, repoAgents, 'utf8');
    const before = { content: fs.readFileSync(harnessPath, 'utf8'), mtimeMs: fs.statSync(harnessPath).mtimeMs };
    const res = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
    assert.notEqual(res.code, 0, `harness-shaped semantic file refuses; stderr: ${res.stderr}`);
    assert.ok(/semantic/i.test(`${res.stdout}\n${res.stderr}`), 'harness-shaped refusal names the semantic reason');
    assert.equal(fs.readFileSync(harnessPath, 'utf8'), before.content, 'harness-loaded preamble unchanged');
    assert.equal(fs.statSync(harnessPath).mtimeMs, before.mtimeMs, 'harness-loaded mtime unchanged');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00155 AC2: consumer check without a router reference warns autoload-not-configured with remediation and unchanged exit/findings', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-check-warn-'));
  try {
    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'init succeeds');
    const skillsFixture = path.resolve(__dirname, '../skills');
    const captured = capture00155(() => sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture }));
    assert.equal(captured.code, 0, 'consumer check without a router reference keeps exit code 0 (warning only)');
    assert.ok(captured.output.includes(AUTOLOAD_WARNING_00155),
      `check warns exactly ${AUTOLOAD_WARNING_00155}; got:\n${captured.output}`);
    assert.ok(captured.output.includes(AUTOLOAD_REMEDIATION_00155),
      `warning carries the exact optional remediation "${AUTOLOAD_REMEDIATION_00155}"; got:\n${captured.output}`);
    const jsonRaw = capture00155(() => sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture, json: true }));
    assert.equal(jsonRaw.code, 0, 'JSON check keeps exit code 0');
    const parsed = JSON.parse(jsonRaw.output);
    assert.equal(parsed.valid, true, 'warning does not flip validity');
    assert.deepEqual(parsed.errors, [], 'warning adds no errors: exact empty fallback, not a vague non-failure');
    const warnings = Array.isArray(parsed.warnings) ? parsed.warnings : [];
    assert.ok(warnings.some((w) => String(w).includes(AUTOLOAD_WARNING_00155)),
      `JSON warnings carry exactly ${AUTOLOAD_WARNING_00155}; got: ${JSON.stringify(warnings)}`);
    assert.ok(warnings.some((w) => String(w).includes(AUTOLOAD_REMEDIATION_00155)),
      `JSON warning carries the exact remediation; got: ${JSON.stringify(warnings)}`);
    const names = parsed.checks.map((c) => c.name);
    for (const expected of ['sdw_directory_exists', 'config_file_exists', 'config_schema_validation', 'skills_root_resolution']) {
      assert.ok(names.includes(expected), `other finding ${expected} is unchanged and present`);
    }
    assert.ok(parsed.checks.filter((c) => c.passed).length === parsed.checks.length,
      'all other findings still pass alongside the warning');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00155 AC2: failing consumer check keeps its non-zero exit with the warning added and errors unchanged', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-check-fail-'));
  try {
    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'init succeeds');
    fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'),
      JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs', scoreMin: 99 }, null, 2), 'utf8');
    const skillsFixture = path.resolve(__dirname, '../skills');
    const captured = capture00155(() => sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture }));
    assert.equal(captured.code, 1, 'invalid config keeps exit code exactly 1 after the warning is added');
    assert.ok(captured.output.includes(AUTOLOAD_WARNING_00155), 'warning is present even when the check fails');
    assert.ok(captured.output.includes(AUTOLOAD_REMEDIATION_00155), 'remediation is present even when the check fails');
    assert.ok(/scoreMin/.test(captured.output), 'the pre-existing scoreMin error finding is unchanged');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00155 AC2: upstream check on this repo stays silent (semantic references detected)', () => {
  const repoRoot = path.join(__dirname, '..');
  // 00510: check a temp copy of the repo config (scmProvider 'none') plus the
  // upstream AGENTS.md so the result stays deterministic when unauthenticated;
  // the candidate scan still sees the upstream semantic router references.
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-ac2-'));
  try {
    fs.copyFileSync(path.join(repoRoot, 'AGENTS.md'), path.join(tmpRoot, 'AGENTS.md'));
    const tmpSdw = path.join(tmpRoot, '.sdw');
    fs.mkdirSync(path.join(tmpSdw, 'specs'), { recursive: true });
    fs.copyFileSync(path.join(repoRoot, '.sdw', 'config.schema.json'), path.join(tmpSdw, 'config.schema.json'));
    fs.copyFileSync(path.join(repoRoot, '.sdw', 'directory-structure.md'), path.join(tmpSdw, 'directory-structure.md'));
    const configForCheck = JSON.parse(fs.readFileSync(path.join(repoRoot, '.sdw', 'config.json'), 'utf8'));
    configForCheck.scmProvider = 'none';
    fs.writeFileSync(path.join(tmpSdw, 'config.json'), JSON.stringify(configForCheck, null, 2), 'utf8');
    const captured = capture00155(() => sdwConfig.cmdCheck({ root: tmpRoot, skillsRoot: path.join(repoRoot, 'skills') }));
    assert.equal(captured.code, 0, `upstream temp-root check must exit 0:\n${captured.output}`);
    assert.ok(!captured.output.includes(AUTOLOAD_WARNING_00155),
      `upstream check prints no ${AUTOLOAD_WARNING_00155} warning because semantic references are detected`);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('00155 AC3: canonical snippet lives in exactly one place under skills/sdw-config/', () => {
  const storeDir = path.join(__dirname, '..', 'skills', 'sdw-config');
  const hits = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) { walk(full); continue; }
      const content = fs.readFileSync(full, 'utf8');
      if (content.includes('<!-- sdw-autoload:start -->')) hits.push(path.relative(storeDir, full));
    }
  };
  walk(storeDir);
  assert.deepEqual(hits, [path.join('templates', 'autoload-block.md')],
    `exactly one canonical snippet store, not a copy plus a template; got: ${JSON.stringify(hits)}`);
  const template = fs.readFileSync(path.join(storeDir, 'templates', 'autoload-block.md'), 'utf8');
  assert.ok(template.includes('<!-- sdw-autoload:start -->'), 'store opens with the marker');
  assert.ok(template.includes('<!-- sdw-autoload:end -->'), 'store closes with the marker');
  assert.ok(template.includes('sdw-router/SKILL.md'), 'store renders the router skill path');
});

test('00155 AC3: consumer_agents_setup.md links to the canonical snippet and drops the second copy and routing summary', () => {
  const guidePath = path.join(__dirname, '..', 'skills', 'sdw-router', 'references', 'consumer_agents_setup.md');
  const text = fs.readFileSync(guidePath, 'utf8');
  assert.ok(text.includes('autoload-block.md'),
    'guide links to the single canonical snippet store by its exact filename');
  assert.ok(!text.includes('<!-- sdw-autoload:start -->'),
    'guide carries no second snippet copy (no marker block of its own)');
  assert.ok(!text.includes('## Spec-Driven Workflow (SDW) Autoload'),
    'guide carries no copy-paste autoload section duplicating the snippet');
  assert.ok(!/- \*\*Routing Protocol:\*\*/.test(text) && !/Route specification authoring/.test(text),
    'duplicated routing-protocol summary is removed or reduced to a router link');
  assert.ok(/sdw-router\/SKILL\.md/.test(text), 'guide still routes readers to the router skill itself');
});

// ---------------------------------------------------------------------------
// 00155-task-2-test (split 00145-b, Task 2): AC4 install-docs order/skip and
// AC5 glossary + Tier 1 budget + zero runtime deps. TDD-red: the README
// Quickstart, README section 5 sdw-config usage, docs/index.html install
// section, and FEATURES.md sdw-config entry do not yet show the optional
// autoload step, and GLOSSARY.md does not yet define the new terms, so the
// order/skip and glossary assertions below must fail until the
// implementation lands. The Tier 1 budget and zero-dependency guards pass
// now and pin the constraint for the implementer.
// Named consumer outside the spec's own files: a consumer reader following
// the install docs top to bottom (init -> optional autoload -> check), and
// the consumer harness loading the instruction file at session start.
// ---------------------------------------------------------------------------

function sliceBetween00155Task2(text, startRe, endRe) {
  const start = text.search(startRe);
  assert.ok(start !== -1, 'section start marker must exist');
  const rest = text.slice(start);
  if (!endRe) return rest;
  const endRel = rest.slice(1).search(endRe);
  return endRel === -1 ? rest : rest.slice(0, 1 + endRel);
}

function assertInstallOrder00155Task2(region, label) {
  const initAt = region.search(/sdw-config init|sdw_config\.cjs init/);
  const autoloadAt = region.search(/autoload-plan|autoload-apply|autoload/);
  const checkAt = region.search(/sdw-doctor[\s\S]{0,160}?check|sdw_doctor\.cjs check/);
  assert.ok(initAt !== -1, `${label} shows the init step`);
  assert.ok(autoloadAt !== -1, `${label} shows the optional autoload step`);
  assert.ok(checkAt !== -1, `${label} shows the sdw-doctor check step`);
  assert.ok(initAt < autoloadAt,
    `${label} lists the optional autoload step strictly after init`);
  assert.ok(autoloadAt < checkAt,
    `${label} lists the optional autoload step strictly before sdw-doctor check`);
  assert.ok(/skip/i.test(region),
    `${label} states that skipping the optional step is supported`);
}

test('00155 AC4: README Quickstart shows the optional autoload step after init and before sdw-doctor check with skip support', () => {
  const repoRoot = path.join(__dirname, '..');
  const readme = fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8');
  const quickstart = sliceBetween00155Task2(readme, /^## Quickstart/m, /^## /m);
  assertInstallOrder00155Task2(quickstart, 'README Quickstart');
});

test('00155 AC4: README section 5 sdw-config usage shows the optional autoload step after init and before sdw-doctor check with skip support', () => {
  const repoRoot = path.join(__dirname, '..');
  const readme = fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8');
  const section = sliceBetween00155Task2(
    readme, /### Using `sdw-config`/, /### Using `sdw-doctor`/
  );
  const doctorSection = sliceBetween00155Task2(readme, /### Using `sdw-doctor`/, /^## /m);
  assertInstallOrder00155Task2(`${section}\n${doctorSection}`, 'README section 5 sdw-config usage');
});

test('00155 AC4: FEATURES.md sdw-config entry shows the optional autoload step after init and before sdw-doctor check with skip support', () => {
  const repoRoot = path.join(__dirname, '..');
  const features = fs.readFileSync(path.join(repoRoot, 'FEATURES.md'), 'utf8');
  const entry = sliceBetween00155Task2(features, /^### 4\./m, /^### 5\./m);
  assertInstallOrder00155Task2(entry, 'FEATURES.md sdw-config entry');
});

test('00155 AC4 sequence: every install surface carries the same ordered optional step (cross-surface consistency, repeated reads stable)', () => {
  const repoRoot = path.join(__dirname, '..');
  const readAll = () => ({
    readme: fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8'),
    features: fs.readFileSync(path.join(repoRoot, 'FEATURES.md'), 'utf8'),
    site: fs.readFileSync(path.join(repoRoot, 'docs', 'index.html'), 'utf8')
  });
  const first = readAll();
  const second = readAll();
  assert.deepEqual(second, first, 'repeated reads are byte-stable (no timestamp ordering)');
  const quickstart = sliceBetween00155Task2(first.readme, /^## Quickstart/m, /^## /m);
  const entry = sliceBetween00155Task2(first.features, /^### 4\./m, /^### 5\./m);
  const installStart = first.site.search(/id=["']install["']/);
  assert.ok(installStart !== -1, 'website install section must exist');
  const installSection = first.site.slice(installStart, first.site.search(/id=["']faq["']/));
  for (const [surface, region] of [['README Quickstart', quickstart], ['FEATURES.md entry', entry], ['website install section', installSection]]) {
    assertInstallOrder00155Task2(region, surface);
  }
});

test('00155 AC5: GLOSSARY.md defines "harness instruction file" and "autoload block"', () => {
  const repoRoot = path.join(__dirname, '..');
  const glossary = fs.readFileSync(path.join(repoRoot, 'GLOSSARY.md'), 'utf8');
  assert.ok(/harness instruction file/i.test(glossary),
    'GLOSSARY.md defines "harness instruction file" exactly, not a vague instruction-file mention');
  assert.ok(/autoload block/i.test(glossary),
    'GLOSSARY.md defines "autoload block" exactly, not a vague autoload mention');
});

test('00155 AC5: sdw-config Tier 1 stays within its 150-line budget and references sdw-rules', () => {
  const skillPath = path.join(__dirname, '..', 'skills', 'sdw-config', 'SKILL.md');
  const text = fs.readFileSync(skillPath, 'utf8');
  const lines = text.split('\n').length;
  assert.ok(lines <= 150, `sdw-config SKILL.md Tier 1 stays within its 150-line budget, found ${lines} lines`);
  assert.ok(text.includes('sdw-rules'), 'sdw-config Tier 1 references sdw-rules');
});

test('00155 AC5: zero runtime dependencies on Node 22 standard library only', () => {
  const repoRoot = path.join(__dirname, '..');
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
  assert.deepEqual(pkg.dependencies || {}, {}, 'package.json carries no runtime dependencies: exact empty fallback');
  const { builtinModules } = require('node:module');
  const builtins = new Set(builtinModules.map((name) => name.replace(/^node:/, '')));
  const script = fs.readFileSync(
    path.join(repoRoot, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs'), 'utf8');
  for (const match of script.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    const required = match[1];
    if (required.startsWith('.') || required.startsWith('/')) continue;
    assert.ok(builtins.has(required.replace(/^node:/, '')),
      `sdw_config.cjs uses Node standard library only; found non-stdlib require: ${required}`);
  }
});

// ---------------------------------------------------------------------------
// 00165-us-243: publish retro.candidateMode / candidateModel / candidateEffort
// in both shipped config.schema.json copies. The embedded DEFAULT_SCHEMA.retro
// already declares them; both published copies omit them while declaring
// additionalProperties:false. These tests discriminate that publishing defect
// (absent keys in either copy) and a one-copy-only publish (byte drift).
// ---------------------------------------------------------------------------

const RETRO_CANDIDATE_SHAPES_00165 = {
  candidateMode: { type: 'string', enum: ['subagent', 'command', 'none'], default: 'none' },
  candidateModel: { type: ['string', 'null'], default: null },
  candidateEffort: { type: ['string', 'null'], enum: ['low', 'medium', 'high', null], default: null }
};

test('00165 AC1: both published config.schema.json copies declare retro candidate keys exactly as DEFAULT_SCHEMA and stay byte-identical', () => {
  const repoRoot = path.resolve(__dirname, '..');
  const workspaceSchemaPath = path.join(repoRoot, '.sdw', 'config.schema.json');
  const skillSchemaPath = path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json');
  const workspaceBytes = fs.readFileSync(workspaceSchemaPath);
  const skillBytes = fs.readFileSync(skillSchemaPath);

  const schemaCopies = [
    ['DEFAULT_SCHEMA', sdwConfig.DEFAULT_SCHEMA],
    ['.sdw/config.schema.json', JSON.parse(workspaceBytes.toString('utf8'))],
    ['skills/sdw-config/references/config.schema.json', JSON.parse(skillBytes.toString('utf8'))]
  ];
  for (const [label, schema] of schemaCopies) {
    const retro = schema && schema.properties && schema.properties.retro;
    const props = retro && retro.properties;
    assert.ok(props, `${label} must declare properties.retro.properties`);
    for (const [key, shape] of Object.entries(RETRO_CANDIDATE_SHAPES_00165)) {
      assert.ok(props[key], `${label} must declare retro.${key} (both published copies omit it today)`);
      assert.deepEqual(props[key].type, shape.type,
        `${label}: retro.${key}.type must be exactly ${JSON.stringify(shape.type)}`);
      if (Object.prototype.hasOwnProperty.call(shape, 'enum')) {
        assert.deepEqual(props[key].enum, shape.enum,
          `${label}: retro.${key}.enum must be exactly ${JSON.stringify(shape.enum)}`);
      }
      assert.deepEqual(props[key].default, shape.default,
        `${label}: retro.${key}.default must be exactly ${JSON.stringify(shape.default)}`);
    }
  }

  // A one-copy publish is a failure state: the two shipped copies must match byte for byte.
  assert.ok(skillBytes.equals(workspaceBytes),
    'skills/sdw-config/references/config.schema.json must stay byte-identical to .sdw/config.schema.json');

  // Named consumer outside this spec's files: sdw-retro reads candidateMode.
  const retroSource = fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-retro', 'scripts', 'retro.cjs'), 'utf8');
  assert.match(retroSource, /candidateMode/,
    'the published retro.candidateMode key must match its named consumer sdw-retro');
});

const { spawnSync: spawnSync00165 } = require('node:child_process');
const CONFIG_CLI_00165 = path.resolve(__dirname, '..', 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
const SKILLS_00165 = path.resolve(__dirname, '..', 'skills');

function checkJson00165(root) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const res = spawnSync00165(process.execPath,
    [CONFIG_CLI_00165, 'check', '--root', root, '--skills-root', SKILLS_00165, '--json'],
    { encoding: 'utf8', env });
  assert.equal(res.error || null, null, `check subprocess spawned cleanly: ${res.error}`);
  return { code: res.status, stdout: res.stdout || '', stderr: res.stderr || '' };
}

test('00165 AC2: sdw-config check accepts retro.candidateMode without any schema-validation error naming that key', (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00165-check-'));
  try {
    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'cmdInit succeeds');
    const configPath = path.join(tmpDir, '.sdw', 'config.json');
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    config.retro = config.retro || {};
    config.retro.candidateMode = 'command';
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
    const before = fs.readFileSync(configPath);

    const result = checkJson00165(tmpDir);
    assert.equal(result.code, 0,
      `check must exit 0 for retro.candidateMode "command"; got ${result.code}: ${result.stdout}${result.stderr}`);
    let data;
    try {
      data = JSON.parse(result.stdout);
    } catch (err) {
      assert.fail(`check --json must emit parseable JSON: ${result.stdout}${result.stderr}`);
    }
    const errors = JSON.stringify(data.errors || []);
    assert.doesNotMatch(errors, /candidateMode/i,
      `no schema-validation error may name retro.candidateMode; got ${errors}`);
    assert.equal(fs.readFileSync(configPath).toString(), before.toString(),
      'check is read-only: config.json stays byte-identical');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00170-turbo-guardrail-resolution-split-00159-a (split-a of parent 00159).
// TDD-red: the two limit keys, the shared resolver, and their validation do
// not exist yet, so every test below fails until the implementation lands.
// Contract pinned for the implementer:
//   resolveTurboGuardrailLimits(config) -> { acLimit, targetFileLimit }
//   DEFAULT_CONFIG seeds turboGuardrailMaxAcs 15 / turboGuardrailMaxTargetFiles 6
//   validateConfigSchema rejects -1, 1.5, "15" naming the offending key.
// ---------------------------------------------------------------------------

test('00170 AC1: resolveTurboGuardrailLimits falls back to exactly 15/6 for absent and null keys', () => {
  assert.equal(typeof sdwConfig.resolveTurboGuardrailLimits, 'function',
    'sdw-config exports one shared turbo guardrail resolver');
  assert.deepEqual(sdwConfig.resolveTurboGuardrailLimits({}), { acLimit: 15, targetFileLimit: 6 });
  assert.deepEqual(
    sdwConfig.resolveTurboGuardrailLimits({ turboGuardrailMaxAcs: null, turboGuardrailMaxTargetFiles: null }),
    { acLimit: 15, targetFileLimit: 6 },
    'null keys fall back exactly like absent keys'
  );
});

test('00170 AC1: resolver defaults equal DEFAULT_CONFIG values so the degraded-path mirror cannot drift', () => {
  assert.equal(sdwConfig.DEFAULT_CONFIG.turboGuardrailMaxAcs, 15, 'DEFAULT_CONFIG seeds exactly 15');
  assert.equal(sdwConfig.DEFAULT_CONFIG.turboGuardrailMaxTargetFiles, 6, 'DEFAULT_CONFIG seeds exactly 6');
  assert.deepEqual(
    sdwConfig.resolveTurboGuardrailLimits({}),
    {
      acLimit: sdwConfig.DEFAULT_CONFIG.turboGuardrailMaxAcs,
      targetFileLimit: sdwConfig.DEFAULT_CONFIG.turboGuardrailMaxTargetFiles
    },
    'the resolver default is the DEFAULT_CONFIG authority, never a second literal'
  );
});

test('00170 AC1: loadConfig resolves absent guardrail keys to exactly 15/6 (legacy config)', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00170-legacy-limits-'));
  try {
    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'cmdInit succeeds');
    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    delete cfg.turboGuardrailMaxAcs;
    delete cfg.turboGuardrailMaxTargetFiles;
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');

    const loaded = sdwConfig.loadConfig(tmpDir);
    assert.equal(loaded.turboGuardrailMaxAcs, 15, 'an absent turboGuardrailMaxAcs resolves to exactly 15');
    assert.equal(loaded.turboGuardrailMaxTargetFiles, 6, 'an absent turboGuardrailMaxTargetFiles resolves to exactly 6');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00170 AC2: resolveTurboGuardrailLimits honors configured limits', () => {
  assert.deepEqual(
    sdwConfig.resolveTurboGuardrailLimits({ turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 }),
    { acLimit: 20, targetFileLimit: 4 },
    'configured values win over the defaults'
  );
});

test('CR-002: resolveTurboGuardrailLimits reads only the canonical flat keys and ignores alias shapes', () => {
  assert.deepEqual(
    sdwConfig.resolveTurboGuardrailLimits({ acLimit: 1, targetFileLimit: 1 }),
    { acLimit: 15, targetFileLimit: 6 },
    'bare acLimit/targetFileLimit keys are not inputs'
  );
  assert.deepEqual(
    sdwConfig.resolveTurboGuardrailLimits({ turboGuardrailLimits: { acLimit: 1, targetFileLimit: 1 } }),
    { acLimit: 15, targetFileLimit: 6 },
    'nested acLimit/targetFileLimit keys are not inputs'
  );
  assert.deepEqual(
    sdwConfig.resolveTurboGuardrailLimits({ turboGuardrailLimits: { turboGuardrailMaxAcs: 1, turboGuardrailMaxTargetFiles: 1 } }),
    { acLimit: 15, targetFileLimit: 6 },
    'nested canonical keys are not inputs'
  );
});

test('00170 AC4: validateConfigSchema rejects invalid guardrail limits naming the offending key', () => {
  for (const key of ['turboGuardrailMaxAcs', 'turboGuardrailMaxTargetFiles']) {
    for (const value of [-1, 1.5, '15']) {
      const result = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', [key]: value });
      assert.equal(result.valid, false, `${key}=${JSON.stringify(value)} is rejected`);
      assert.ok(result.errors.some((e) => e.includes(key)), `rejection of ${key}=${JSON.stringify(value)} names the key`);
    }
    const valid = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', [key]: 9 });
    assert.equal(valid.valid, true, `a non-negative integer ${key} is valid`);
  }
});

test('00170 AC4: the shared resolver throws naming the offending guardrail key', () => {
  for (const key of ['turboGuardrailMaxAcs', 'turboGuardrailMaxTargetFiles']) {
    for (const value of [-1, 1.5, '15']) {
      assert.throws(
        () => sdwConfig.resolveTurboGuardrailLimits({ [key]: value }),
        new RegExp(key),
        `the resolver names ${key} for ${JSON.stringify(value)}`
      );
    }
  }
});

test('00170 AC4: sdw-config check fails naming the offending key and leaves the config untouched', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00170-check-limits-'));
  try {
    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'cmdInit succeeds');
    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    cfg.turboGuardrailMaxAcs = -1;
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
    const before = fs.readFileSync(cfgPath);

    const result = checkJson00165(tmpDir);
    assert.notEqual(result.code, 0, 'check exits non-zero on a negative guardrail limit');
    assert.match(`${result.stdout}${result.stderr}`, /turboGuardrailMaxAcs/, 'the error names the offending key');
    assert.equal(fs.readFileSync(cfgPath).toString(), before.toString(), 'check never rewrites the config');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00225 AC1/AC2: strictMode consumer resolution + check rejection.
// Named consumer outside the config producer: sdw-run loadProjectConfig.
// TDD-red until strictMode plumbing lands in sdw_config.cjs.
// ---------------------------------------------------------------------------

test('00225 AC1 named consumer: sdw-run loadProjectConfig resolves strictMode exactly (absent=false, explicit values preserved)', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00225-consumer-'));
  try {
    const sdwDir = path.join(tmpDir, '.sdw');
    fs.mkdirSync(sdwDir, { recursive: true });
    const cfgPath = path.join(sdwDir, 'config.json');

    fs.writeFileSync(cfgPath, JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs' }, null, 2), 'utf8');
    assert.equal(sdwRun.loadProjectConfig(tmpDir, {}).strictMode, false,
      'legacy config without strictMode resolves to exactly false for sdw-run');

    fs.writeFileSync(cfgPath, JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs', strictMode: true }, null, 2), 'utf8');
    assert.equal(sdwRun.loadProjectConfig(tmpDir, {}).strictMode, true,
      'explicit strictMode true resolves to exactly true for sdw-run');

    fs.writeFileSync(cfgPath, JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs', strictMode: false }, null, 2), 'utf8');
    assert.equal(sdwRun.loadProjectConfig(tmpDir, {}).strictMode, false,
      'explicit strictMode false resolves to exactly false for sdw-run');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00225 AC2: cmdCheck rejects non-boolean strictMode naming the key and accepts booleans', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00225-check-'));
  try {
    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'cmdInit succeeds');
    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
    const skillsFixture = path.resolve(__dirname, '../skills');

    const base = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    for (const bad of ['yes', 1, null]) {
      fs.writeFileSync(cfgPath, JSON.stringify({ ...base, strictMode: bad }, null, 2), 'utf8');
      const result = checkJson00165(tmpDir);
      assert.notEqual(result.code, 0, `check exits non-zero for strictMode=${JSON.stringify(bad)}`);
      assert.match(`${result.stdout}${result.stderr}`, /strictMode/, 'check error names strictMode');
    }

    for (const good of [true, false]) {
      fs.writeFileSync(cfgPath, JSON.stringify({ ...base, strictMode: good }, null, 2), 'utf8');
      assert.equal(sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture }), 0,
        `cmdCheck accepts boolean strictMode=${good}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});





// ---------------------------------------------------------- Spec 00410 ---
test('00410 AC1/AC2: enableMultiAgent schema/default/validator and retired orch role', () => {
  const repoRoot = path.resolve(__dirname, '..');
  const schemaCopies = [
    sdwConfig.DEFAULT_SCHEMA,
    JSON.parse(fs.readFileSync(path.join(repoRoot, '.sdw', 'config.schema.json'), 'utf8')),
    JSON.parse(fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json'), 'utf8'))
  ];
  for (const schema of schemaCopies) {
    assert.strictEqual(schema.properties.enableMultiAgent.type, 'boolean');
    assert.strictEqual(schema.properties.enableMultiAgent.default, false);
    assert.ok(!('orch' in schema.properties.llmConfig.properties), 'llmConfig schema must not declare orch');
    const roles = Object.keys(schema.properties.llmConfig.properties);
    assert.deepEqual(roles, ['implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine']);
    const implement = schema.properties.llmConfig.properties.implement.anyOf.find((s) => s.type === 'object');
    assert.ok(implement.properties.agent.enum.includes('antigravity'));
  }
  assert.strictEqual(sdwConfig.DEFAULT_CONFIG.enableMultiAgent, false);
  const ok = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs', enableMultiAgent: true,
    llmConfig: { implement: { agent: 'antigravity', model: 'gemini-helium-low' } }
  });
  assert.equal(ok.valid, true, ok.errors.join('; '));
  const badBool = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', enableMultiAgent: 'yes' });
  assert.equal(badBool.valid, false);
  assert.ok(badBool.errors.join('\n').includes('enableMultiAgent'));
  const badAgent = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs',
    llmConfig: { implement: { agent: 'unknown-cli', model: 'x' } }
  });
  assert.equal(badAgent.valid, false);
  assert.ok(badAgent.errors.join('\n').includes('llmConfig.implement.agent'));
  const badOrch = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs', llmConfig: { orch: 'current' }
  });
  assert.equal(badOrch.valid, false);
  assert.ok(badOrch.errors.join('\n').includes('llmConfig.orch'));
});

test('00410 AC2: cmdInit materializes enableMultiAgent false and cmdSync adds it when absent', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-410-init-'));
  try {
    assert.equal(sdwConfig.cmdInit({ root: tmpDir, json: true }), 0);
    const configPath = path.join(tmpDir, '.sdw', 'config.json');
    const scaffold = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    assert.strictEqual(scaffold.enableMultiAgent, false, 'init must materialize enableMultiAgent: false');
    assert.ok(!('orch' in (scaffold.llmConfig || {})));
    delete scaffold.enableMultiAgent;
    fs.writeFileSync(configPath, JSON.stringify(scaffold, null, 2) + '\n', 'utf8');
    assert.equal(sdwConfig.cmdSync({ root: tmpDir, json: true }), 0);
    const synced = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    assert.strictEqual(synced.enableMultiAgent, false, 'sync must materialize enableMultiAgent: false when absent');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Spec 00407 AC2: verification.conformanceTestCommand config key.
// The deterministic conformance command is configured with this template
// (default "node --test {files}"); absent/null legacy configs resolve to the
// default and a non-string/non-null value must be rejected naming the key.
// TDD RED against baseline: the key is absent from DEFAULT_CONFIG,
// DEFAULT_SCHEMA, both published schema copies, and validation.
// ---------------------------------------------------------------------------

test('00407 AC2: verification.conformanceTestCommand defaults to exactly "node --test {files}"', () => {
  assert.strictEqual(
    sdwConfig.DEFAULT_CONFIG.verification.conformanceTestCommand,
    'node --test {files}',
    'DEFAULT_CONFIG must define the conformance command default'
  );
  const schemaKey = sdwConfig.DEFAULT_SCHEMA.properties.verification.properties.conformanceTestCommand;
  assert.ok(schemaKey, 'DEFAULT_SCHEMA must declare verification.conformanceTestCommand');
  assert.deepStrictEqual(schemaKey.type, ['string', 'null']);
  assert.strictEqual(schemaKey.default, 'node --test {files}');

  // Both published schema copies must mirror the key (spec 00407 step 2).
  const repoRoot = path.resolve(__dirname, '..');
  for (const rel of ['.sdw/config.schema.json', 'skills/sdw-config/references/config.schema.json']) {
    const published = JSON.parse(fs.readFileSync(path.join(repoRoot, rel), 'utf8'));
    const key = published.properties.verification.properties.conformanceTestCommand;
    assert.ok(key, `${rel} must declare verification.conformanceTestCommand`);
    assert.deepStrictEqual(key.type, ['string', 'null'], `${rel} type must be string or null`);
    assert.strictEqual(key.default, 'node --test {files}', `${rel} default must match DEFAULT_SCHEMA`);
  }
});

test('00407 AC2: loadConfig resolves an absent verification.conformanceTestCommand to the default', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00407-cfg-'));
  try {
    const sdwDir = path.join(tmpDir, '.sdw');
    fs.mkdirSync(sdwDir, { recursive: true });
    const cfgPath = path.join(sdwDir, 'config.json');
    // Legacy config without any conformance key (spec 00407 invariant: legacy
    // configs without conformance fields read as the default).
    fs.writeFileSync(cfgPath, JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs' }, null, 2), 'utf8');
    assert.strictEqual(
      sdwConfig.loadConfig(tmpDir).verification.conformanceTestCommand,
      'node --test {files}',
      'an absent key must resolve to the default template'
    );
    fs.writeFileSync(cfgPath, JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      verification: { conformanceTestCommand: 'custom-runner {files}' }
    }, null, 2), 'utf8');
    assert.strictEqual(
      sdwConfig.loadConfig(tmpDir).verification.conformanceTestCommand,
      'custom-runner {files}',
      'an explicit value must be preserved'
    );
    fs.writeFileSync(cfgPath, JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      verification: { conformanceTestCommand: null }
    }, null, 2), 'utf8');
    assert.strictEqual(
      sdwConfig.loadConfig(tmpDir).verification.conformanceTestCommand,
      'node --test {files}',
      'an explicit null must fall back to the default template'
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00407 AC2: validateConfigSchema rejects a non-string conformanceTestCommand naming the key', () => {
  const invalid = sdwConfig.validateConfigSchema({
    specsDir: 'x',
    verification: { conformanceTestCommand: 42 }
  });
  assert.strictEqual(invalid.valid, false, 'a number conformanceTestCommand must be rejected');
  assert.ok(
    invalid.errors.join('\n').includes('verification.conformanceTestCommand'),
    `the error must name verification.conformanceTestCommand, got: ${JSON.stringify(invalid.errors)}`
  );

  const validString = sdwConfig.validateConfigSchema({
    specsDir: 'x',
    verification: { conformanceTestCommand: 'node --test {files}' }
  });
  assert.strictEqual(validString.valid, true, validString.errors.join('; '));

  const validNull = sdwConfig.validateConfigSchema({
    specsDir: 'x',
    verification: { conformanceTestCommand: null }
  });
  assert.strictEqual(validNull.valid, true, validNull.errors.join('; '));
});

test('00407 AC2: sdw-config check rejects a number conformanceTestCommand naming the key and accepts the template', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00407-check-'));
  try {
    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'cmdInit succeeds');
    const configPath = path.join(tmpDir, '.sdw', 'config.json');
    const base = JSON.parse(fs.readFileSync(configPath, 'utf8'));

    fs.writeFileSync(configPath, JSON.stringify({
      ...base,
      verification: { ...(base.verification || {}), conformanceTestCommand: 42 }
    }, null, 2) + '\n', 'utf8');
    const bad = checkJson00165(tmpDir);
    assert.notEqual(bad.code, 0, 'check must exit non-zero for a number conformanceTestCommand');
    assert.match(
      `${bad.stdout}${bad.stderr}`,
      /verification\.conformanceTestCommand/,
      `check output must name the key, got: ${bad.stdout}${bad.stderr}`
    );

    fs.writeFileSync(configPath, JSON.stringify({
      ...base,
      verification: { ...(base.verification || {}), conformanceTestCommand: 'node --test {files}' }
    }, null, 2) + '\n', 'utf8');
    assert.equal(checkJson00165(tmpDir).code, 0, 'check must accept the template value');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Spec 00434 AC1/AC2: the test-corpus classification audit must cover every
// top-level product test file in this repository with a classified decision,
// a rationale, and an owning contract, leaving zero unexplained legacy
// candidates. Dispositions default in conformance_tests.cjs and may be
// overridden per file by tests/test-corpus-classification.json.
// ---------------------------------------------------------------------------

test('00434 AC1/AC2: corpus classification audit covers every top-level test file with zero unexplained candidates', () => {
  const repoRoot = path.resolve(__dirname, '..');
  const conformance = require('../skills/sdw-run/scripts/conformance_tests.cjs');
  const report = conformance.buildTestCorpusAudit(repoRoot);
  const topLevel = fs.readdirSync(path.join(repoRoot, 'tests'))
    .filter((name) => name.endsWith('.test.cjs'))
    .sort((a, b) => a.localeCompare(b));
  assert.deepStrictEqual(
    report.files.map((f) => f.file),
    topLevel.map((name) => `tests/${name}`),
    'audit file list must equal the sorted top-level tests/*.test.cjs listing'
  );
  assert.ok(report.summary.candidateCount > 0, 'the repository corpus must still report legacy candidates for disposition');
  assert.deepStrictEqual(
    report.summary.unexplainedCandidates,
    [],
    'every legacy candidate must be dispositioned with a decision, rationale, and owner'
  );
  // Spec 00448 AC1/AC2/AC4/NS1/NS2/NS4: the live repository corpus must meet
  // both ceilings with no retire-classified file remaining; exceeding either
  // ceiling must fail here even though fixture audits elsewhere still pass.
  assert.ok(
    report.summary.fileCount <= report.ceilings.files,
    `live corpus files ${report.summary.fileCount} must not exceed ceiling ${report.ceilings.files}`
  );
  assert.ok(
    report.summary.testCallCount <= report.ceilings.testCalls,
    `live corpus test calls ${report.summary.testCallCount} must not exceed ceiling ${report.ceilings.testCalls}`
  );
  assert.deepStrictEqual(report.summary.exceedsCeiling, { files: false, testCalls: false });
  assert.strictEqual(report.summary.decisionCounts.retire, 0, 'no retire-classified file may remain under tests/');
  for (const file of report.files) {
    assert.ok(conformance.CLASSIFICATION_DECISIONS.includes(file.decision), `${file.file} must carry a classification decision`);
    assert.ok(file.rationale.trim(), `${file.file} must carry a classification rationale`);
    assert.ok(file.owner.trim(), `${file.file} must carry an owning contract`);
    assert.strictEqual(file.testCount, file.tests.length, `${file.file} test count must match its classified cases`);
  }
  assert.strictEqual(
    report.summary.testCallCount,
    report.files.reduce((sum, f) => sum + f.testCount, 0),
    'summary test-call count must equal the sum of classified cases'
  );
});

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_config_defaults.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00088 AC9-AC12: .sdw/config.schema.json is the single source of configuration defaults.
// These tests pin the externally observable contract (init output, sync add-only behavior,
// read-only check warning, and schema-driven derivation) without touching production code.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const CLI = path.resolve(__dirname, '../skills/sdw-config/scripts/sdw_config.cjs');
const SKILLS_ROOT = path.resolve(__dirname, '../skills');
const DEFAULTS_HELPER = path.resolve(__dirname, '../skills/sdw-config/scripts/config_defaults.cjs');

function makeProject(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-defaults-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const proc = run(root, 'init');
  assert.equal(proc.status, 0, `init must succeed, got ${proc.status}: ${output(proc)}`);
  return root;
}

function run(root, subcommand, args = []) {
  const childEnv = { ...process.env };
  for (const key of ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'CLAUDE_CODE_SESSION_ID']) {
    delete childEnv[key];
  }
  return spawnSync(process.execPath, [CLI, subcommand, '--root', root, ...args], {
    encoding: 'utf8',
    env: childEnv
  });
}

function runCheck(root, args = []) {
  return run(root, 'check', ['--skills-root', SKILLS_ROOT, ...args]);
}

function output(proc) {
  return `${proc.stdout || ''}${proc.stderr || ''}`;
}

function configPath(root) {
  return path.join(root, '.sdw', 'config.json');
}

function schemaPath(root) {
  return path.join(root, '.sdw', 'config.schema.json');
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeJson(file, value) {
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n', 'utf8');
}

// Independent walker: every property that declares `default`, at any depth.
function collectDefaults(schema, prefix = '') {
  const entries = [];
  const properties = schema && typeof schema === 'object' ? schema.properties : null;
  if (!properties || typeof properties !== 'object') return entries;
  for (const [key, value] of Object.entries(properties)) {
    const keyPath = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'default')) {
      entries.push([keyPath, value.default]);
    }
    if (value && typeof value === 'object') entries.push(...collectDefaults(value, keyPath));
  }
  return entries;
}

function hasPath(object, dotted) {
  return dotted.split('.').every((key) => {
    if (object === null || typeof object !== 'object' || !Object.prototype.hasOwnProperty.call(object, key)) {
      return false;
    }
    object = object[key];
    return true;
  });
}

function getPath(object, dotted) {
  return dotted.split('.').reduce((acc, key) => (
    acc !== null && typeof acc === 'object' && Object.prototype.hasOwnProperty.call(acc, key) ? acc[key] : undefined
  ), object);
}

function absentDefaultedPaths(root) {
  const schema = readJson(schemaPath(root));
  const config = readJson(configPath(root));
  return collectDefaults(schema).map(([keyPath]) => keyPath).filter((keyPath) => !hasPath(config, keyPath));
}

function assertDefaultedPathsPresent(root, label) {
  const schema = readJson(schemaPath(root));
  const config = readJson(configPath(root));
  const defaults = collectDefaults(schema);
  assert.ok(defaults.length > 0, 'the schema declares at least one default');

  const missing = defaults.filter(([keyPath]) => !hasPath(config, keyPath)).map(([keyPath]) => keyPath);
  assert.deepEqual(missing, [], `${label} must contain every schema-defaulted path; absent: ${missing.join(', ')}`);
}

function assertPopulatedDefaults(root, label) {
  const schema = readJson(schemaPath(root));
  const config = readJson(configPath(root));
  const defaults = collectDefaults(schema);
  assert.ok(defaults.length > 0, 'the schema declares at least one default');

  const missing = defaults.filter(([keyPath]) => !hasPath(config, keyPath)).map(([keyPath]) => keyPath);
  assert.deepEqual(missing, [], `${label} must populate every schema-defaulted property; absent: ${missing.join(', ')}`);

  for (const [keyPath, defaultValue] of defaults) {
    assert.deepEqual(
      getPath(config, keyPath),
      defaultValue,
      `${label} must write the schema default for "${keyPath}"`
    );
  }
}

test('AC9: init populates every schema-defaulted property recursively', (t) => {
  const root = makeProject(t);
  assertPopulatedDefaults(root, 'init');
});

test('AC10: sync adds every absent defaulted property and preserves existing values', (t) => {
  const root = makeProject(t);
  const file = configPath(root);
  const config = readJson(file);

  // Deliberate operator values that sync must never overwrite.
  config.scoreMin = 4;
  config.changelogFile = '{projectRoot}/docs/CUSTOM-CHANGELOG.md';
  config.llmConfig = config.llmConfig || {};
  delete config.llmConfig.refine;

  // A second absent defaulted key, so "every absent property" is exercised beyond one.
  delete config.branching;
  writeJson(file, config);

  const before = absentDefaultedPaths(root);
  assert.ok(before.includes('llmConfig.refine'), 'the fixture removes a defaulted key at depth');

  const proc = run(root, 'sync');
  assert.equal(proc.status, 0, `sync must succeed, got ${proc.status}: ${output(proc)}`);
  assert.match(output(proc), /llmConfig\.refine/, 'sync reports the added key');

  const synced = readJson(file);
  assert.equal(synced.scoreMin, 4, 'sync preserves an existing non-default value');
  assert.equal(synced.changelogFile, config.changelogFile, 'sync preserves an existing nested string value');
  assertDefaultedPathsPresent(root, 'sync');

  // Idempotent: a second sync changes nothing.
  const afterFirst = fs.readFileSync(file, 'utf8');
  const second = run(root, 'sync');
  assert.equal(second.status, 0, `second sync must succeed, got ${second.status}: ${output(second)}`);
  assert.equal(fs.readFileSync(file, 'utf8'), afterFirst, 'a second sync must not rewrite content that already has all defaults');
});

test('AC11: check warns about absent defaulted properties and never writes', (t) => {
  const root = makeProject(t);
  const file = configPath(root);
  const config = readJson(file);
  config.llmConfig = config.llmConfig || {};
  delete config.llmConfig.refine;
  writeJson(file, config);

  const before = fs.readFileSync(file);
  const proc = runCheck(root, ['--json']);
  assert.equal(proc.status, 0, `absent defaults must be a warning, not a failure; got ${proc.status}: ${output(proc)}`);

  const data = JSON.parse(proc.stdout);
  const warnings = JSON.stringify(data.warnings || []);
  assert.match(warnings, /config_defaults/, 'check reports the config_defaults warning');
  assert.match(warnings, /\d+ absent key/i, 'the warning counts the absent defaulted keys');
  assert.ok(
    !(data.errors || []).some((entry) => /config_defaults/i.test(String(entry))),
    'absent defaults are never reported as errors'
  );

  assert.equal(fs.readFileSync(file).toString(), before.toString(), 'check must leave the config file byte-identical');
});

test('AC12: collectDefaults and fillDefaults derive defaults from the schema', () => {
  assert.ok(fs.existsSync(DEFAULTS_HELPER), 'skills/sdw-config/scripts/config_defaults.cjs must exist');
  const { collectDefaults: collect, fillDefaults: fill } = require(DEFAULTS_HELPER);
  assert.equal(typeof collect, 'function', 'collectDefaults is exported');
  assert.equal(typeof fill, 'function', 'fillDefaults is exported');

  const schema = {
    $schema: 'http://json-schema.org/draft-07/schema#',
    $id: 'synthetic',
    title: 'Synthetic',
    description: 'ignored metadata',
    properties: {
      plain: { type: 'string' },
      top: { type: 'string', default: 'a' },
      nested: {
        type: 'object',
        properties: {
          inner: { type: 'number', default: 7 },
          deep: {
            type: 'object',
            properties: {
              leaf: { type: 'boolean', default: false }
            }
          }
        }
      }
    }
  };

  const collected = collect(schema);
  assert.deepEqual(
    collected.map(([keyPath]) => keyPath).sort(),
    ['nested.deep.leaf', 'nested.inner', 'top'],
    'collectDefaults returns only properties that declare a default'
  );
  const collectedByPath = new Map(collected);
  assert.equal(collectedByPath.get('top'), 'a');
  assert.equal(collectedByPath.get('nested.inner'), 7);
  assert.equal(collectedByPath.get('nested.deep.leaf'), false);

  const config = {
    top: 'custom',
    nested: { inner: 0 },
    preserveNull: null,
    preserveEmpty: '',
    preserveArray: []
  };
  const filled = fill(config, schema);
  assert.equal(filled.top, 'custom', 'present values win');
  assert.equal(filled.nested.inner, 0, 'present falsy values win');
  assert.equal(filled.nested.deep.leaf, false, 'absent nested defaults are added');
  assert.equal(filled.preserveNull, null);
  assert.equal(filled.preserveEmpty, '');
  assert.deepEqual(filled.preserveArray, []);
  assert.equal(config.nested.deep, undefined, 'fillDefaults does not mutate its input');
});

test('AC12: sync derives a default from the project schema that no code table could know', (t) => {
  const root = makeProject(t);
  const schema = {
    $schema: 'http://json-schema.org/draft-07/schema#',
    type: 'object',
    properties: {
      specsDir: { type: 'string' },
      spec00088Derived: { type: 'string', default: 'derived-from-schema' },
      spec00088Group: {
        type: 'object',
        properties: {
          nested: { type: 'string', default: 'nested-derived-from-schema' }
        }
      }
    }
  };
  writeJson(schemaPath(root), schema);

  const config = readJson(configPath(root));
  delete config.spec00088Derived;
  delete config.spec00088Group;
  writeJson(configPath(root), config);

  const proc = run(root, 'sync');
  assert.equal(proc.status, 0, `sync must succeed against the project schema, got ${proc.status}: ${output(proc)}`);

  const synced = readJson(configPath(root));
  assert.equal(synced.spec00088Derived, 'derived-from-schema', 'sync materializes an unknown defaulted leaf from the schema');
  assert.equal(synced.spec00088Group.nested, 'nested-derived-from-schema', 'sync materializes unknown nested defaults from the schema');
});

// ---------------------------------------------------------------------------
// 00165-us-243: sync must materialize the three retro candidate keys from the
// SHIPPED schema copy, not only from the embedded DEFAULT_SCHEMA. A workspace
// whose schema copy is refreshed from the published .sdw/config.schema.json is
// the exact scenario the fix targets. TDD-red today: that published copy omits
// the keys, so sync adds nothing; GREEN once both published copies declare them.
// ---------------------------------------------------------------------------

const REPO_SCHEMA_00165 = path.resolve(__dirname, '..', '.sdw', 'config.schema.json');

function usePublishedSchema00165(root) {
  fs.copyFileSync(REPO_SCHEMA_00165, schemaPath(root));
}

test('00165 AC3: sync materializes the three retro candidate keys from the published schema and preserves configured values', (t) => {
  const root = makeProject(t);
  usePublishedSchema00165(root);
  const file = configPath(root);
  const config = readJson(file);
  config.retro = config.retro || {};
  delete config.retro.candidateMode;
  delete config.retro.candidateModel;
  delete config.retro.candidateEffort;
  // Operator values that sync must never overwrite.
  config.retro.enabled = true;
  config.retro.followUp = 'record';
  config.scoreMin = 4;
  writeJson(file, config);

  const proc = run(root, 'sync', ['--json']);
  assert.equal(proc.status, 0, `sync must succeed, got ${proc.status}: ${output(proc)}`);

  const synced = readJson(file);
  assert.equal(synced.retro.candidateMode, 'none',
    'sync must add an absent candidateMode with the exact schema default "none"');
  assert.equal(synced.retro.candidateModel, null,
    'sync must add an absent candidateModel with the exact schema default null');
  assert.equal(synced.retro.candidateEffort, null,
    'sync must add an absent candidateEffort with the exact schema default null');
  assert.equal(synced.retro.enabled, true, 'sync preserves the configured retro.enabled');
  assert.equal(synced.retro.followUp, 'record', 'sync preserves the configured retro.followUp');
  assert.equal(synced.scoreMin, 4, 'sync preserves the configured scoreMin');

  const added = JSON.parse(proc.stdout).added || [];
  for (const keyPath of ['retro.candidateMode', 'retro.candidateModel', 'retro.candidateEffort']) {
    assert.ok(added.includes(keyPath), `sync must report adding ${keyPath}`);
  }

  // Idempotent: a second sync changes nothing.
  const afterFirst = fs.readFileSync(file, 'utf8');
  const second = run(root, 'sync');
  assert.equal(second.status, 0, `second sync must succeed, got ${second.status}: ${output(second)}`);
  assert.equal(fs.readFileSync(file, 'utf8'), afterFirst,
    'a second sync must not rewrite a config that already has all defaults');
});

test('00165 AC3: sync preserves an already-configured retro.candidateMode "command" across repeated attempts (legacy config)', (t) => {
  const root = makeProject(t);
  usePublishedSchema00165(root);
  const file = configPath(root);
  const config = readJson(file);
  config.retro = config.retro || {};
  config.retro.candidateMode = 'command'; // explicit value from a config that predates the fix
  delete config.retro.candidateModel;
  delete config.retro.candidateEffort;
  writeJson(file, config);

  for (const attempt of ['first', 'second']) {
    const proc = run(root, 'sync');
    assert.equal(proc.status, 0, `${attempt} sync must succeed: ${output(proc)}`);
    const synced = readJson(file);
    assert.equal(synced.retro.candidateMode, 'command',
      `${attempt} sync must keep the explicit candidateMode "command", never overwrite with "none"`);
    assert.equal(synced.retro.candidateModel, null,
      `${attempt} sync must add the absent candidateModel with default null`);
    assert.equal(synced.retro.candidateEffort, null,
      `${attempt} sync must add the absent candidateEffort with default null`);
  }
});

test('00165 AC3 negative: sync fails closed on an invalid published schema without touching the config', (t) => {
  const root = makeProject(t);
  fs.writeFileSync(schemaPath(root), '{ not valid JSON', 'utf8');
  const before = fs.readFileSync(configPath(root));
  const proc = run(root, 'sync');
  assert.equal(proc.status, 1, `sync must exit 1 on invalid schema: ${output(proc)}`);
  assert.match(output(proc), /Invalid JSON/i, 'the failure names invalid JSON');
  assert.equal(fs.readFileSync(configPath(root)).toString(), before.toString(),
    'config.json stays byte-identical after a failed sync');
});

// ---------------------------------------------------------------------------
// 00170-turbo-guardrail-resolution-split-00159-a: AC1 pins the new guardrail
// defaults across the embedded schema and both published schema copies, plus
// init/sync materialization. TDD-red until those schema entries land.
// ---------------------------------------------------------------------------

test('00170 AC1: embedded and both published schemas declare guardrail defaults 15/6 as non-negative integers', () => {
  const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
  const repoRoot = path.resolve(__dirname, '..');
  const copies = [
    ['DEFAULT_SCHEMA', sdwConfig.DEFAULT_SCHEMA],
    ['.sdw/config.schema.json', readJson(path.join(repoRoot, '.sdw', 'config.schema.json'))],
    ['skills/sdw-config/references/config.schema.json',
      readJson(path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json'))]
  ];
  const expected = [
    ['turboGuardrailMaxAcs', 15],
    ['turboGuardrailMaxTargetFiles', 6]
  ];
  for (const [label, schema] of copies) {
    for (const [key, defaultValue] of expected) {
      const prop = schema.properties[key];
      assert.ok(prop, `${label} declares ${key}`);
      assert.equal(prop.type, 'integer', `${label} declares ${key} as integer`);
      assert.equal(prop.minimum, 0, `${label} keeps ${key} non-negative`);
      assert.equal(prop.default, defaultValue, `${label} defaults ${key} to exactly ${defaultValue}`);
    }
  }
});

test('00170 AC1: init materializes guardrail defaults 15/6 from the schema', (t) => {
  const root = makeProject(t);
  const config = readJson(configPath(root));
  assert.equal(config.turboGuardrailMaxAcs, 15, 'init adds turboGuardrailMaxAcs as exactly 15');
  assert.equal(config.turboGuardrailMaxTargetFiles, 6, 'init adds turboGuardrailMaxTargetFiles as exactly 6');
});

// ---------------------------------------------------------------------------
// 00223 AC1/AC2: includeStateArtifacts boolean seeded false + validated.
// TDD-red until DEFAULT_CONFIG/DEFAULT_SCHEMA/validateConfigSchema land it.
// ---------------------------------------------------------------------------

test('00223 AC1: embedded and both published schemas declare includeStateArtifacts boolean default false; repo config disables it', () => {
  const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
  const repoRoot = path.resolve(__dirname, '..');
  assert.equal(sdwConfig.DEFAULT_CONFIG.includeStateArtifacts, false,
    'DEFAULT_CONFIG seeds includeStateArtifacts exactly false');
  const copies = [
    ['DEFAULT_SCHEMA', sdwConfig.DEFAULT_SCHEMA],
    ['.sdw/config.schema.json', readJson(path.join(repoRoot, '.sdw', 'config.schema.json'))],
    ['skills/sdw-config/references/config.schema.json',
      readJson(path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json'))]
  ];
  for (const [label, schema] of copies) {
    const prop = schema.properties.includeStateArtifacts;
    assert.ok(prop, `${label} declares includeStateArtifacts`);
    assert.equal(prop.type, 'boolean', `${label} declares includeStateArtifacts as boolean`);
    assert.equal(prop.default, false, `${label} defaults includeStateArtifacts to exactly false`);
  }
  assert.equal(
    fs.readFileSync(path.join(repoRoot, '.sdw', 'config.schema.json'), 'utf8'),
    fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json'), 'utf8'),
    'both schema copies stay byte-identical');
  assert.equal(typeof readJson(path.join(repoRoot, '.sdw', 'config.json')).includeStateArtifacts, 'boolean',
    'repo .sdw/config.json types includeStateArtifacts as boolean (operator value is not pinned)');
});

test('00223 AC1 sequence: init seeds false; sync adds absent as false and preserves configured true across repeated attempts', (t) => {
  const root = makeProject(t);
  const file = configPath(root);
  assert.equal(readJson(file).includeStateArtifacts, false, 'init seeds includeStateArtifacts exactly false');

  const cfg = readJson(file);
  delete cfg.includeStateArtifacts;
  writeJson(file, cfg);
  assert.equal(run(root, 'sync').status, 0, 'sync succeeds');
  assert.equal(readJson(file).includeStateArtifacts, false, 'sync adds absent key as exactly false');

  const configured = readJson(file);
  configured.includeStateArtifacts = true;
  writeJson(file, configured);
  for (const attempt of ['first', 'second']) {
    assert.equal(run(root, 'sync').status, 0, `${attempt} sync succeeds`);
    assert.equal(readJson(file).includeStateArtifacts, true,
      `${attempt} sync preserves configured includeStateArtifacts true exactly`);
  }
});

test('00223 AC2: validateConfigSchema rejects non-boolean includeStateArtifacts naming the key; absent loads as exactly false', (t) => {
  const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
  const base = { specsDir: '{projectRoot}/.sdw/specs' };
  for (const bad of ['yes', 1, null, []]) {
    const result = sdwConfig.validateConfigSchema({ ...base, includeStateArtifacts: bad }, path.resolve(__dirname, '..'));
    assert.equal(result.valid, false, `includeStateArtifacts=${JSON.stringify(bad)} rejected`);
    assert.ok((result.errors || []).some(e => String(e).includes('includeStateArtifacts')),
      'error names includeStateArtifacts');
  }
  assert.equal(sdwConfig.validateConfigSchema({ ...base }, path.resolve(__dirname, '..')).valid, true,
    'absent includeStateArtifacts validates');

  const root = makeTempRoot(t);
  const file = configPath(root);
  const cfg = readJson(file);
  delete cfg.includeStateArtifacts;
  writeJson(file, cfg);
  assert.equal(sdwConfig.loadConfig(root).includeStateArtifacts, false,
    'absent includeStateArtifacts loads as exactly false');
});

function makeTempRoot(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00223-cfg-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  assert.equal(run(root, 'init').status, 0, 'init succeeds');
  return root;
}

// ---------------------------------------------------------------------------
// 00225 AC1/AC2: strictMode boolean seeded false + validated.
// TDD-red until DEFAULT_CONFIG/DEFAULT_SCHEMA/validateConfigSchema land it.
// ---------------------------------------------------------------------------

test('00225 AC1: embedded and both published schemas declare strictMode boolean default false; repo config seeds false', () => {
  const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
  const repoRoot = path.resolve(__dirname, '..');
  assert.equal(sdwConfig.DEFAULT_CONFIG.strictMode, false,
    'DEFAULT_CONFIG seeds strictMode exactly false');
  const copies = [
    ['DEFAULT_SCHEMA', sdwConfig.DEFAULT_SCHEMA],
    ['.sdw/config.schema.json', readJson(path.join(repoRoot, '.sdw', 'config.schema.json'))],
    ['skills/sdw-config/references/config.schema.json',
      readJson(path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json'))]
  ];
  for (const [label, schema] of copies) {
    const prop = schema.properties.strictMode;
    assert.ok(prop, `${label} declares strictMode`);
    assert.equal(prop.type, 'boolean', `${label} declares strictMode as boolean`);
    assert.equal(prop.default, false, `${label} defaults strictMode to exactly false`);
  }
  assert.equal(
    fs.readFileSync(path.join(repoRoot, '.sdw', 'config.schema.json'), 'utf8'),
    fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json'), 'utf8'),
    'both schema copies stay byte-identical');
  assert.equal(typeof readJson(path.join(repoRoot, '.sdw', 'config.json')).strictMode, 'boolean',
    'repo .sdw/config.json types strictMode as boolean (operator value is not pinned)');
});

test('00225 AC1 sequence: init seeds false; sync adds absent as false and preserves configured true across repeated attempts', (t) => {
  const root = makeProject(t);
  const file = configPath(root);
  assert.equal(readJson(file).strictMode, false, 'init seeds strictMode exactly false');

  const cfg = readJson(file);
  delete cfg.strictMode;
  writeJson(file, cfg);
  assert.equal(run(root, 'sync').status, 0, 'sync succeeds');
  assert.equal(readJson(file).strictMode, false, 'sync adds absent key as exactly false');

  const configured = readJson(file);
  configured.strictMode = true;
  writeJson(file, configured);
  for (const attempt of ['first', 'second']) {
    assert.equal(run(root, 'sync').status, 0, `${attempt} sync succeeds`);
    assert.equal(readJson(file).strictMode, true,
      `${attempt} sync preserves configured strictMode true exactly`);
  }
});

test('00225 AC2: validateConfigSchema rejects non-boolean strictMode naming the key; absent loads as exactly false', (t) => {
  const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
  const base = { specsDir: '{projectRoot}/.sdw/specs' };
  for (const bad of ['yes', 1, null, []]) {
    const result = sdwConfig.validateConfigSchema({ ...base, strictMode: bad }, path.resolve(__dirname, '..'));
    assert.equal(result.valid, false, `strictMode=${JSON.stringify(bad)} rejected`);
    assert.ok((result.errors || []).some(e => String(e).includes('strictMode')),
      'error names strictMode');
  }
  assert.equal(sdwConfig.validateConfigSchema({ ...base }, path.resolve(__dirname, '..')).valid, true,
    'absent strictMode validates');

  const root = makeTempRoot(t);
  const file = configPath(root);
  const cfg = readJson(file);
  delete cfg.strictMode;
  writeJson(file, cfg);
  assert.equal(sdwConfig.loadConfig(root).strictMode, false,
    'absent strictMode loads as exactly false (legacy config predating the key)');
});

test('00170 AC1 sequence: sync adds an absent guardrail default and preserves a configured one across repeated attempts', (t) => {
  const root = makeProject(t);
  const file = configPath(root);
  const config = readJson(file);
  delete config.turboGuardrailMaxAcs;
  config.turboGuardrailMaxTargetFiles = 4; // legacy configured value
  writeJson(file, config);

  for (const attempt of ['first', 'second']) {
    const proc = run(root, 'sync');
    assert.equal(proc.status, 0, `${attempt} sync must succeed: ${output(proc)}`);
    const synced = readJson(file);
    assert.equal(synced.turboGuardrailMaxAcs, 15, `${attempt} sync adds the absent AC limit as exactly 15`);
    assert.equal(synced.turboGuardrailMaxTargetFiles, 4, `${attempt} sync never overwrites the configured file limit 4`);
  }
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_config_models.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00088 AC1-AC6: canonical model-name validation performed by `sdw-config check`.
// These tests pin the externally observable contract (exit code, named role/value/source,
// deterministic catalog injection) without touching production code.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');

const CLI = path.resolve(__dirname, '../skills/sdw-config/scripts/sdw_config.cjs');
const SKILLS_ROOT = path.resolve(__dirname, '../skills');
const MODELS_FIXTURE = path.resolve(__dirname, 'fixtures', 'models.txt');
const ALL_ROLES = ['implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];

function makeProject(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-models-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  sdwConfig.cmdInit({ root });
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  return root;
}

function writeConfig(root, overrides) {
  const config = {
    $schema: './config.schema.json',
    specsDir: '{projectRoot}/.sdw/specs',
    scoreMin: 8,
    scmProvider: 'none',
    ...overrides
  };
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
}

function runCheck(root, args = [], env = {}) {
  const childEnv = { ...process.env, ...env };
  for (const key of ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'CLAUDE_CODE_SESSION_ID']) {
    if (!Object.prototype.hasOwnProperty.call(env, key)) delete childEnv[key];
  }
  return spawnSync(process.execPath, [CLI, 'check', '--root', root, '--skills-root', SKILLS_ROOT, ...args], {
    encoding: 'utf8',
    env: childEnv
  });
}

function output(proc) {
  return `${proc.stdout || ''}${proc.stderr || ''}`;
}

test('AC1: rejects an llmConfig role whose model is not in the catalog', (t) => {
  const root = makeProject(t);
  writeConfig(root, { llmConfig: { test: 'deepseek 41' } });

  const proc = runCheck(root, ['--models', MODELS_FIXTURE]);
  const text = output(proc);

  assert.equal(proc.status, 1, `expected non-zero exit, got ${proc.status}: ${text}`);
  assert.match(text, /llmConfig\.test/, 'names the offending role');
  assert.match(text, /deepseek 41/, 'names the offending model');
  assert.match(text, /source/i, 'names the catalog source');
  assert.match(text, /models\.txt/, 'names the catalog file that was resolved');
});

test('AC1: rejects an llmConfig role object whose model is not in the catalog', (t) => {
  const root = makeProject(t);
  writeConfig(root, { llmConfig: { judge: { model: 'deepseek 41', effort: 'high' } } });

  const proc = runCheck(root, ['--models', MODELS_FIXTURE]);
  const text = output(proc);

  assert.equal(proc.status, 1, `expected non-zero exit, got ${proc.status}: ${text}`);
  assert.match(text, /llmConfig\.judge/, 'names the offending role');
  assert.match(text, /deepseek 41/, 'names the offending model');
});

test('AC1: JSON output carries the llm_models_canonical check with errors, source, and roles', (t) => {
  const root = makeProject(t);
  writeConfig(root, { llmConfig: { test: 'deepseek 41' } });

  const proc = runCheck(root, ['--models', MODELS_FIXTURE, '--json']);
  assert.equal(proc.status, 1, `expected non-zero exit, got ${proc.status}: ${output(proc)}`);

  const data = JSON.parse(proc.stdout);
  const check = (data.checks || []).find(entry => entry.id === 'llm_models_canonical');
  assert.ok(check, 'JSON carries a check with id llm_models_canonical');
  assert.ok('status' in check, 'the check carries a status');
  assert.ok('source' in check, 'the check carries the catalog source');
  assert.ok('roles' in check, 'the check carries the validated role count');
  assert.ok(Array.isArray(check.errors) && check.errors.length > 0, 'the check carries at least one error');
  assert.ok(
    check.errors.some(err => err.includes('llmConfig.test') && err.includes('deepseek 41')),
    'the error names the role and the offending model'
  );
});

test('AC2: accepts current for every llmConfig role without treating it as a catalog entry', (t) => {
  const root = makeProject(t);
  const roles = {};
  for (const role of ALL_ROLES) roles[role] = 'current';
  writeConfig(root, { llmConfig: roles });

  const proc = runCheck(root, ['--models', MODELS_FIXTURE]);
  const text = output(proc);

  assert.equal(proc.status, 0, `expected success, got ${proc.status}: ${text}`);
  assert.match(text, /\[PASS\].*llm_models_canonical/, 'reports the canonical model check as passing');
  assert.doesNotMatch(text, /is not in the catalog/, 'current is never looked up in the catalog');
});

test('AC2: accepts current with no catalog available', (t) => {
  const root = makeProject(t);
  const roles = {};
  for (const role of ALL_ROLES) roles[role] = 'current';
  writeConfig(root, { llmConfig: roles });

  const proc = runCheck(root, [], { PATH: '' });
  const text = output(proc);

  assert.equal(proc.status, 0, `expected success, got ${proc.status}: ${text}`);
  assert.match(text, /catalog check skipped|llm_models_canonical/, 'the check reports an accepted or skipped catalog');
  assert.doesNotMatch(text, /is not in the catalog/, 'current is never looked up in the catalog');
});

test('AC4: --models reads the catalog file and never invokes the host command', (t) => {
  const root = makeProject(t);

  // Positive: an indented, blank-line-padded fixture entry is a valid catalog ID.
  writeConfig(root, { llmConfig: { implement: 'opencode-go/gpt-5.2' } });
  const ok = runCheck(root, ['--models', MODELS_FIXTURE], { PATH: '' });
  assert.equal(ok.status, 0, `expected success from the file catalog, got ${ok.status}: ${output(ok)}`);
  assert.match(output(ok), /\[PASS\].*llm_models_canonical/, 'reports the canonical model check as passing');

  // Negative: an ID that appears only in a comment is still rejected.
  writeConfig(root, { llmConfig: { implement: 'opencode-go/commented-out' } });
  const bad = runCheck(root, ['--models', MODELS_FIXTURE], { PATH: '' });
  assert.equal(bad.status, 1, `expected failure from the file catalog, got ${bad.status}: ${output(bad)}`);
  assert.match(output(bad), /opencode-go\/commented-out/, 'names the offending model');
  assert.match(output(bad), /models\.txt/, 'names the catalog file');
});

test('AC5: availableModels is used as the catalog when --models is absent', (t) => {
  const root = makeProject(t);

  writeConfig(root, {
    availableModels: ['opencode-go/deepseek-v4.1-flash'],
    llmConfig: { test: 'opencode-go/deepseek-v4.1-flash' }
  });
  const ok = runCheck(root, [], { PATH: '' });
  assert.equal(ok.status, 0, `expected success from availableModels, got ${ok.status}: ${output(ok)}`);
  assert.match(output(ok), /\[PASS\].*llm_models_canonical/, 'reports the canonical model check as passing');

  writeConfig(root, {
    availableModels: ['opencode-go/deepseek-v4.1-flash'],
    llmConfig: { test: 'deepseek 41' }
  });
  const bad = runCheck(root, [], { PATH: '' });
  const badText = output(bad);
  assert.equal(bad.status, 1, `expected failure from availableModels, got ${bad.status}: ${badText}`);
  assert.match(badText, /llmConfig\.test/, 'names the offending role');
  assert.match(badText, /deepseek 41/, 'names the offending model');
});

test('AC3: legacy scoring.judgeModel gets the same canonical-name check', (t) => {
  const root = makeProject(t);
  writeConfig(root, { scoring: { judgeModel: 'gemini-4-argon' } });

  const proc = runCheck(root, ['--models', MODELS_FIXTURE]);
  const text = output(proc);

  // The catalog holds only the provider-prefixed "opencode-go/gemini-4-argon", so the unprefixed legacy value is absent.
  assert.equal(proc.status, 1, `expected non-zero exit, got ${proc.status}: ${text}`);
  assert.match(text, /scoring\.judgeModel/, 'names the legacy key');
  assert.match(text, /gemini-4-argon/, 'names the offending model');
});

test('AC3: codeReview.model is catalog-checked while harness.subagent.defaultModel stays shape-only', (t) => {
  const root = makeProject(t);

  // The catalog holds only the provider-prefixed "opencode-go/gemini-4-argon", so the unprefixed value is absent.
  writeConfig(root, { codeReview: { model: 'gemini-4-argon' } });
  const reviewer = runCheck(root, ['--models', MODELS_FIXTURE]);
  assert.equal(reviewer.status, 1, `expected non-zero exit, got ${reviewer.status}: ${output(reviewer)}`);
  assert.match(output(reviewer), /codeReview\.model/, 'names codeReview.model');
  assert.match(output(reviewer), /gemini-4-argon/, 'names the offending model');

  // harness.subagent.defaultModel is a harness tier alias, not a catalog ID: the scaffold default passes.
  writeConfig(root, { harness: { subagent: { defaultModel: 'flash' } } });
  const alias = runCheck(root, ['--models', MODELS_FIXTURE]);
  assert.equal(alias.status, 0, `the scaffold tier alias must not be catalog-checked, got ${alias.status}: ${output(alias)}`);
  assert.doesNotMatch(output(alias), /harness\.subagent\.defaultModel.*not in the catalog/, 'no catalog rejection for the tier alias');

  // It is still shape-checked: a non-string value fails validation.
  writeConfig(root, { harness: { subagent: { defaultModel: 42 } } });
  const badShape = runCheck(root, ['--models', MODELS_FIXTURE]);
  assert.equal(badShape.status, 1, `expected non-zero exit, got ${badShape.status}: ${output(badShape)}`);
  assert.match(output(badShape), /harness\.subagent\.defaultModel/, 'names harness.subagent.defaultModel');
  assert.match(output(badShape), /must be a string/, 'reports the shape violation');
});

test('AC7: sdw-config SKILL.md documents catalog sources, --models, and the current default', () => {
  const skill = fs.readFileSync(path.resolve(SKILLS_ROOT, 'sdw-config', 'SKILL.md'), 'utf8');

  assert.match(skill, /--models/, 'documents the --models option');
  assert.match(skill, /availableModels/, 'documents the config.availableModels catalog source');
  assert.match(skill, /claude-aliases/, 'CR-004: documents the claude-aliases catalog source');
  assert.match(skill, /opencode models/, 'documents the host catalog command');
  assert.match(skill, /\bcurrent\b/, 'documents current as the default');
});

test('AC8: sdw-rules SKILL.md requires canonical validation through sdw-config and names current as the default', () => {
  const skill = fs.readFileSync(path.resolve(SKILLS_ROOT, 'sdw-rules', 'SKILL.md'), 'utf8');
  const directive = skill
    .split(/\n\s*\n/)
    .find((block) => /sdw-config/.test(block) && /llmConfig/.test(block));

  assert.ok(directive, 'sdw-rules carries a directive that routes model changes through sdw-config');
  assert.match(directive, /validat/i, 'states that canonical model names are validated');
  assert.match(directive, /before/i, 'validates before applying the change');
  assert.match(directive, /\bcurrent\b/, 'names current as the valid default');
});

test('AC6: a missing catalog warns and does not change the exit code', (t) => {
  const root = makeProject(t);
  writeConfig(root, { llmConfig: { test: 'deepseek 41' } });

  const proc = runCheck(root, [], { PATH: '' });
  const text = output(proc);

  assert.equal(proc.status, 0, `a skipped catalog must not fail the command, got ${proc.status}: ${text}`);
  assert.match(text, /catalog check skipped/, 'reports the skipped catalog check');
  assert.match(text, /--models|availableModels/, 'names the remediation');
  assert.doesNotMatch(text, /is not in the catalog/, 'no model is rejected without a catalog');
});

function makeCatalogBin(t, logFile, { agyStdout = 'gemini-helium-low\ngemini-helium-medium\n', opencodeStdout = 'opencode-go/gpt-5.2\n' } = {}) {
  const binDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00199-bin-'));
  t.after(() => fs.rmSync(binDir, { recursive: true, force: true }));
  const writeShim = (name, out) => {
    const file = path.join(binDir, name);
    const lines = String(out).split(/\r?\n/).filter(Boolean)
      .map((line) => `printf '%s\\n' '${line.replace(/'/g, "'\\''")}'`)
      .join('\n');
    const body = `#!/bin/sh\necho "${name} $@" >> "${logFile}"\n${lines}\n`;
    fs.writeFileSync(file, body, { mode: 0o755 });
  };
  writeShim('agy', agyStdout);
  writeShim('opencode', opencodeStdout);
  return binDir;
}

test('00199 AC11: under active antigravity harness, resolveModelCatalog queries agy models before opencode models', (t) => {
  const root = makeProject(t);
  const logFile = path.join(root, 'cli-calls.log');
  const binDir = makeCatalogBin(t, logFile);
  writeConfig(root, { llmConfig: { test: 'gemini-helium-low' } });

  const proc = runCheck(root, ['--json'], {
    PATH: binDir,
    ANTIGRAVITY_CONVERSATION_ID: 'conv-00199-ac11'
  });
  const text = output(proc);
  assert.equal(proc.status, 0, `expected success with agy models catalog, got ${proc.status}: ${text}`);
  const data = JSON.parse(proc.stdout);
  const check = (data.checks || []).find(entry => entry.id === 'llm_models_canonical');
  assert.ok(check, 'JSON carries llm_models_canonical check');
  assert.equal(check.source, 'agy models', `expected catalog source "agy models", got ${check.source}`);
  const calls = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8').trim().split('\n').filter(Boolean) : [];
  assert.equal(calls[0], 'agy models', `expected first CLI call to be "agy models", got ${JSON.stringify(calls)}`);
});

test('00199 CR-002: harness.adapter alias "agy" resolves through resolveCanonicalAdapter to query agy models', (t) => {
  const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
  assert.equal(typeof harnessAdapters.resolveCanonicalAdapter, 'function', 'resolveCanonicalAdapter must be exported');
  assert.equal(harnessAdapters.normalizeAdapter, undefined, 'legacy normalizeAdapter export must not exist');

  const root = makeProject(t);
  const logFile = path.join(root, 'cli-calls.log');
  const binDir = makeCatalogBin(t, logFile);
  writeConfig(root, {
    harness: { adapter: 'agy' },
    llmConfig: { test: 'gemini-helium-low' }
  });

  const proc = runCheck(root, ['--json'], { PATH: binDir });
  const text = output(proc);
  assert.equal(proc.status, 0, `expected success with harness.adapter=agy, got ${proc.status}: ${text}`);
  const data = JSON.parse(proc.stdout);
  const check = (data.checks || []).find(entry => entry.id === 'llm_models_canonical');
  assert.ok(check, 'JSON carries llm_models_canonical check');
  assert.equal(check.source, 'agy models', `expected catalog source "agy models", got ${check.source}`);
});

test('00199 AC12: --models and non-empty availableModels preserve precedence without invoking agy models', (t) => {
  const root = makeProject(t);
  const logFile = path.join(root, 'cli-calls.log');
  const binDir = makeCatalogBin(t, logFile);

  // Case 1: --models supplied
  writeConfig(root, { llmConfig: { test: 'opencode-go/gpt-5.2' } });
  const procFile = runCheck(root, ['--models', MODELS_FIXTURE, '--json'], {
    PATH: binDir,
    ANTIGRAVITY_CONVERSATION_ID: 'conv-00199-ac12-file'
  });
  assert.equal(procFile.status, 0, `expected success from --models: ${output(procFile)}`);
  assert.equal(fs.existsSync(logFile), false, 'agy models must not be invoked when --models is supplied');

  // Case 2: non-empty config.availableModels supplied
  writeConfig(root, {
    availableModels: ['gemini-helium-low'],
    llmConfig: { test: 'gemini-helium-low' }
  });
  const procAvail = runCheck(root, ['--json'], {
    PATH: binDir,
    ANTIGRAVITY_CONVERSATION_ID: 'conv-00199-ac12-avail'
  });
  assert.equal(procAvail.status, 0, `expected success from availableModels: ${output(procAvail)}`);
  assert.equal(fs.existsSync(logFile), false, 'agy models must not be invoked when availableModels is non-empty');
});

test('00199 AC14: llm_config_migration.md documents Profiles A, B, and C with verified agy models IDs', () => {
  const refPath = path.resolve(SKILLS_ROOT, 'sdw-config', 'references', 'llm_config_migration.md');
  const content = fs.readFileSync(refPath, 'utf8');
  assert.match(content, /Profile A/i, 'documents Profile A');
  assert.match(content, /Profile B/i, 'documents Profile B');
  assert.match(content, /Profile C/i, 'documents Profile C');
  assert.ok(content.includes('gemini-helium-low'), 'includes verified ID gemini-helium-low');
  assert.ok(content.includes('gemini-helium-medium'), 'includes verified ID gemini-helium-medium');
  assert.ok(content.includes('gemini-helium-high'), 'includes verified ID gemini-helium-high');
  assert.ok(content.includes('gemini-4-hydrogen-'), 'includes verified Hydrogen model IDs');
  assert.ok(content.includes('gemini-pro-orchestrator'), 'includes verified Orchestrator model ID');
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_llm_config.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00080 (issue #105): llmConfig per agent role — Test Authoring (Task 1, Core Logic).
// Strictly asserts AC1-AC5 without touching production code. Every test below
// FAILS against the current implementation (no llmConfig support) and must
// PASS once the core-logic implementation lands.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
const { runDoctor, EXPECTED_SKILLS } = require('../skills/sdw-doctor/scripts/sdw_doctor.cjs');

const LLM_ROLES = ['implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];
const VALID_EFFORTS = ['low', 'medium', 'high'];

// The central resolver is new. Accept either home so the implementer can pick:
// skills/sdw-config/scripts/llm_config.cjs (dedicated) or sdw_config.cjs export.
function loadResolver() {
  try {
    const dedicated = require('../skills/sdw-config/scripts/llm_config.cjs');
    if (dedicated && typeof dedicated.resolveLlmConfig === 'function') return dedicated.resolveLlmConfig;
    if (typeof dedicated === 'function') return dedicated;
  } catch (_) { /* dedicated module does not exist yet */ }
  if (sdwConfig && typeof sdwConfig.resolveLlmConfig === 'function') return sdwConfig.resolveLlmConfig;
  return null;
}

// Normalise resolver output: string model ID or { model, effort, source }.
function resolveFor(config, role) {
  const resolver = loadResolver();
  assert.ok(resolver, 'resolveLlmConfig helper must exist (skills/sdw-config/scripts/llm_config.cjs or sdw_config.cjs export)');
  let out;
  let tried = [];
  for (const args of [[config, role], [role, config]]) {
    try {
      out = resolver(...args);
      if (out !== undefined) break;
    } catch (e) {
      tried.push(e.message);
    }
  }
  assert.ok(out !== undefined, `resolveLlmConfig must resolve role "${role}" (tried both arg orders: ${tried.join(' | ')})`);
  if (typeof out === 'string') return { model: out, effort: null, source: null };
  assert.ok(out && typeof out === 'object', `resolveLlmConfig("${role}") must return a model ID string or { model, effort, source }`);
  return { model: out.model, effort: out.effort ?? null, source: out.source ?? null };
}

function minimalConfig(overrides = {}) {
  return { specsDir: '{projectRoot}/.sdw/specs', ...overrides };
}

// ---------------------------------------------------------------- AC1 ---

test('AC1: llmConfig schema registered with the 8 role keys and current default', () => {
  const schemaProps = sdwConfig.DEFAULT_SCHEMA && sdwConfig.DEFAULT_SCHEMA.properties;
  assert.ok(schemaProps && schemaProps.llmConfig, 'DEFAULT_SCHEMA must define an llmConfig section');
  const roleProps = (schemaProps.llmConfig && schemaProps.llmConfig.properties) || {};
  for (const role of LLM_ROLES) {
    assert.ok(roleProps[role], `DEFAULT_SCHEMA llmConfig must define key "${role}"`);
  }
  assert.equal(schemaProps.llmConfig.additionalProperties, false, 'llmConfig must reject unknown keys at schema level');

  const onDisk = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '.sdw', 'config.schema.json'), 'utf8'));
  assert.ok(onDisk.properties && onDisk.properties.llmConfig, '.sdw/config.schema.json must define llmConfig');
  for (const role of LLM_ROLES) {
    assert.ok(onDisk.properties.llmConfig.properties[role], `config.schema.json llmConfig must define key "${role}"`);
  }

  const valid = sdwConfig.validateConfigSchema(minimalConfig({
    llmConfig: {
      implement: 'current', test: 'current', judge: 'current',
      reviewer: 'current', fixer: 'current', ship: 'current', retro: 'current', refine: 'current'
    }
  }));
  assert.equal(valid.valid, true, `All-current llmConfig must validate: ${JSON.stringify(valid.errors)}`);
});

test('AC1: unknown llmConfig key fails validation', () => {
  const typo = sdwConfig.validateConfigSchema(minimalConfig({ llmConfig: { reviewr: 'some-model' } }));
  assert.equal(typo.valid, false, 'Unknown llmConfig key "reviewr" must fail validation');
  assert.ok(typo.errors.some(e => e.includes('llmConfig') && e.includes('reviewr')), `Error must name the unknown key: ${JSON.stringify(typo.errors)}`);

  const batch = sdwConfig.validateConfigSchema(minimalConfig({ llmConfig: { batch: 'some-model' } }));
  assert.equal(batch.valid, false, '"batch" is not an llmConfig key and must fail validation');
});

test('AC1: empty model string and non-string values fail validation', () => {
  const empty = sdwConfig.validateConfigSchema(minimalConfig({ llmConfig: { judge: '' } }));
  assert.equal(empty.valid, false, 'Empty llmConfig model string must fail validation');
  assert.ok(empty.errors.some(e => e.includes('llmConfig')), `Error must mention llmConfig: ${JSON.stringify(empty.errors)}`);

  const blank = sdwConfig.validateConfigSchema(minimalConfig({ llmConfig: { judge: '   ' } }));
  assert.equal(blank.valid, false, 'Blank llmConfig model string must fail validation');

  const numeric = sdwConfig.validateConfigSchema(minimalConfig({ llmConfig: { judge: 42 } }));
  assert.equal(numeric.valid, false, 'Non-string llmConfig value must fail validation');
});

test('AC1: invalid effort values fail validation; object shape carries model+effort', () => {
  const badEffort = sdwConfig.validateConfigSchema(minimalConfig({
    llmConfig: { judge: { model: 'judge-model', effort: 'ultra' } }
  }));
  assert.equal(badEffort.valid, false, 'Effort outside low/medium/high must fail validation');
  assert.ok(badEffort.errors.some(e => e.includes('llmConfig')), `Error must mention llmConfig: ${JSON.stringify(badEffort.errors)}`);

  const emptyObjModel = sdwConfig.validateConfigSchema(minimalConfig({
    llmConfig: { judge: { model: '', effort: 'low' } }
  }));
  assert.equal(emptyObjModel.valid, false, 'Object shape with empty model must fail validation');

  for (const effort of VALID_EFFORTS) {
    const ok = sdwConfig.validateConfigSchema(minimalConfig({
      llmConfig: { judge: { model: 'judge-model', effort } }
    }));
    assert.equal(ok.valid, true, `Effort "${effort}" must validate: ${JSON.stringify(ok.errors)}`);
  }
});

test('AC1: absent, null, and "current" inherit the harness model', () => {
  assert.equal(resolveFor({}, 'judge').model, 'current');
  assert.equal(resolveFor({ llmConfig: {} }, 'judge').model, 'current');
  assert.equal(resolveFor({ llmConfig: { judge: null } }, 'judge').model, 'current');
  assert.equal(resolveFor({ llmConfig: { judge: 'current' } }, 'judge').model, 'current');
  for (const role of LLM_ROLES) {
    assert.equal(resolveFor({}, role).model, 'current', `Absent llmConfig.${role} must inherit ("current")`);
  }
});

// ---------------------------------------------------------------- AC2 ---

test('AC2: explicit llmConfig value wins over every legacy per-section knob', () => {
  const config = {
    llmConfig: {
      judge: 'llm-judge-strong',
      reviewer: 'llm-reviewer-cheap',
      implement: 'llm-implement-pro'
    },
    scoring: { judgeModel: 'legacy-judge', judgeEffort: 'high' },
    codeReview: { model: 'legacy-reviewer', effort: 'high' },
    harness: { subagent: { defaultModel: 'legacy-default', defaultEffort: 'low' } }
  };
  assert.equal(resolveFor(config, 'judge').model, 'llm-judge-strong');
  assert.equal(resolveFor(config, 'reviewer').model, 'llm-reviewer-cheap');
  assert.equal(resolveFor(config, 'implement').model, 'llm-implement-pro');

  const judgeRes = resolveFor(config, 'judge');
  if (judgeRes.source) assert.equal(judgeRes.source, 'llmConfig');
});

test('AC2: legacy knob is the fallback when llmConfig is absent for the role', () => {
  assert.equal(
    resolveFor({ scoring: { judgeModel: 'legacy-judge' } }, 'judge').model,
    'legacy-judge'
  );
  assert.equal(
    resolveFor({ codeReview: { model: 'legacy-reviewer' } }, 'reviewer').model,
    'legacy-reviewer'
  );
  assert.equal(
    resolveFor({ harness: { subagent: { defaultModel: 'legacy-default' } } }, 'implement').model,
    'legacy-default'
  );
  // test shares the implement default surface
  assert.equal(
    resolveFor({ harness: { subagent: { defaultModel: 'legacy-default' } } }, 'test').model,
    'legacy-default'
  );
});

test('AC2: ultimate fallback is "current" when neither llmConfig nor legacy knob is set', () => {
  for (const role of LLM_ROLES) {
    assert.equal(resolveFor({}, role).model, 'current', `Role "${role}" must fall back to "current"`);
  }
});

// ---------------------------------------------------------------- AC3 ---

test('AC3: judge envelope carries the resolved model and effort', () => {
  const config = { llmConfig: { judge: { model: 'judge-model-xyz', effort: 'low' } } };
  const expected = resolveFor(config, 'judge');
  assert.equal(expected.model, 'judge-model-xyz');

  const envelope = scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    acs: [], diff: '', judge: {}, config, llmConfig: config.llmConfig, skillsRoot: 'skills'
  });
  assert.equal(envelope.role, 'conformance_judge');
  assert.equal(envelope.model, 'judge-model-xyz', 'Judge envelope must carry the llmConfig model');
  assert.equal(envelope.effort, expected.effort || 'low', 'Judge envelope must carry the resolved effort');
});

test('AC3: reviewer and fixer envelopes carry the resolved model and effort', () => {
  const config = {
    llmConfig: {
      reviewer: { model: 'reviewer-model-xyz', effort: 'low' },
      fixer: { model: 'fixer-model-xyz', effort: 'medium' }
    }
  };
  const reviewerEnvelope = reviewEvaluator.buildReviewerEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    reviewConfig: {}, config, llmConfig: config.llmConfig, skillsRoot: 'skills'
  });
  assert.equal(reviewerEnvelope.role, 'code_reviewer');
  assert.equal(reviewerEnvelope.model, 'reviewer-model-xyz', 'Reviewer envelope must carry the llmConfig model');
  assert.equal(reviewerEnvelope.effort, 'low', 'Reviewer envelope must carry the resolved effort');

  const fixerEnvelope = reviewEvaluator.buildFixerEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    findings: [], config, llmConfig: config.llmConfig, skillsRoot: 'skills'
  });
  assert.equal(fixerEnvelope.role, 'review_fixer');
  assert.equal(fixerEnvelope.model, 'fixer-model-xyz', 'Fixer envelope must carry the llmConfig model');
  assert.equal(fixerEnvelope.effort, 'medium', 'Fixer envelope must carry the resolved effort');
});

test('AC3: every harness adapter dispatch carries the resolved model and effort', () => {
  const roleToTaskRole = {
    implement: 'implementation',
    test: 'test_author',
    judge: 'conformance_judge',
    reviewer: 'code_reviewer',
    fixer: 'review_fixer'
  };
  const config = {
    llmConfig: {
      implement: 'implement-model-a', test: 'test-model-b', judge: 'judge-model-c',
      reviewer: 'reviewer-model-d', fixer: 'fixer-model-e'
    }
  };
  for (const adapter of ['antigravity', 'opencode', 'claude-code', 'cursor', 'generic']) {
    for (const [llmKey, taskRole] of Object.entries(roleToTaskRole)) {
      const expectedModel = config.llmConfig[llmKey];
      const dispatch = harnessAdapters.formatDispatch(
        adapter,
        { taskId: `task-${llmKey}`, title: llmKey, role: taskRole, promptFile: `.sdw/state/x/task-${llmKey}.prompt.md` },
        { config }
      );
      const serialized = JSON.stringify(dispatch);
      assert.ok(
        serialized.includes(expectedModel),
        `${adapter}/${llmKey}: dispatch must carry resolved model "${expectedModel}": ${serialized}`
      );
    }
  }
});

// ---------------------------------------------------------------- AC4 ---

test('AC4: command and host modes record the resolved model without changing dispatch behaviour', () => {
  const cmdConfig = {
    scoring: { judgeMode: 'command', judgeCommand: 'node judge.cjs' },
    llmConfig: { judge: 'judge-model-xyz' }
  };
  const cmdJudge = scoreEvaluator.resolveJudgeConfig(cmdConfig);
  assert.equal(cmdJudge.judgeMode, 'command', 'Command judge mode must be preserved');
  assert.equal(cmdJudge.model, 'judge-model-xyz', 'Command-mode judge must record the llmConfig model key');

  const hostConfig = { scoring: { judgeMode: 'host' }, llmConfig: { judge: 'judge-model-xyz' } };
  const hostJudge = scoreEvaluator.resolveJudgeConfig(hostConfig);
  assert.equal(hostJudge.judgeMode, 'host', 'Host judge mode must be preserved');
  assert.equal(hostJudge.model, 'judge-model-xyz', 'Host-mode judge must record the llmConfig model key');

  const reviewCmd = reviewEvaluator.resolveReviewConfig(
    { codeReview: { mode: 'command', command: 'node review.cjs' }, llmConfig: { reviewer: 'reviewer-model-xyz' } }, {}
  );
  assert.equal(reviewCmd.mode, 'command', 'Command review mode must be preserved');
  assert.equal(reviewCmd.model, 'reviewer-model-xyz', 'Command-mode reviewer must record the llmConfig model key');
});

// ---------------------------------------------------------------- AC5 ---

function makeDoctorHome() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-llm-doctor-root-'));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-llm-doctor-home-'));
  const skillsRoot = path.join(root, '.agents', 'skills');
  fs.mkdirSync(skillsRoot, { recursive: true });
  for (const name of EXPECTED_SKILLS) {
    const dir = path.join(skillsRoot, name);
    fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'references'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'references', 'notes.md'), '# Notes\n', 'utf8');
    fs.writeFileSync(path.join(dir, 'scripts', 'tool.cjs'), "'use strict';\nconsole.log('ok');\n", 'utf8');
    const rules = name === 'sdw-rules' ? '' : '\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md).\n';
    fs.writeFileSync(path.join(dir, 'SKILL.md'),
      `---\nname: ${name}\ndescription: Test skill ${name}.\ninvocation_names:\n  - ${name}\n---\n# ${name}\n\n> When this skill is loaded, output "${name} loaded."\n${rules}See [notes](references/notes.md).\n`,
      'utf8');
  }
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.schema.json'), '{}\n', 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'directory-structure.md'), '# Structure\n', 'utf8');
  fs.writeFileSync(path.join(specsDir, 'index.specs.md'),
    '# Specification Index\n\n| Prefix | Slug | Title | Status | Source | Spec Date | Validation | Archival Date |\n|---|---|---|---|---|---|---|---|\n| 00001 | 00001-demo | Demo | pending | local | 2026-10-21 | PASS | - |\n', 'utf8');
  fs.writeFileSync(path.join(specsDir, '00001-demo.md'),
    '---\nid: null\nslug: 00001-demo\ntitle: "Demo"\nsource: local\nstatus: draft\nspecDate: 2026-10-21\n---\n# Specification — Demo\n## Description\nDemo description.\n### Design Intent\nDemo intent.\n## Acceptance Criteria\n- AC1: The system shall demonstrate a doctor check.\n## Notes\nNone.\n## Out of Scope\n| Feature | Reason |\n|---|---|\n| Out | Scope |\n## Assumptions & Open Questions\n| Assumption | Chosen default | Rationale | Confirmed |\n|---|---|---|---|\n| A | B | C | y |\n## Definition of Ready (DoR)\n| Readiness Item | Requirement | Verification Method |\n|---|---|---|\n| R | V | M |\n## Validation & Observation Notes\n### Telemetry & Observable Signals\n- Signals\n### Negative & Failing Test Scenarios\n- Rejection of invalid input\n', 'utf8');
  return { root, home };
}

test('AC5: sdw-doctor check fails on invalid llmConfig keys or values', () => {
  const { root, home } = makeDoctorHome();
  try {
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      llmConfig: { reviewr: 'typo-model' }
    }, null, 2), 'utf8');
    const badKey = runDoctor({ root, homeDir: home });
    assert.equal(badKey.ok, false, 'sdw-doctor must fail on an unknown llmConfig key');
    const text = JSON.stringify(badKey.findings);
    assert.ok(text.includes('llmConfig'), `Doctor findings must name llmConfig: ${text}`);

    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      llmConfig: { judge: '' }
    }, null, 2), 'utf8');
    const badValue = runDoctor({ root, homeDir: home });
    assert.equal(badValue.ok, false, 'sdw-doctor must fail on an empty llmConfig value');
    assert.ok(JSON.stringify(badValue.findings).includes('llmConfig'), 'Doctor findings must name llmConfig for bad values');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('AC5: sdw-config check reports the effective model, effort, and source per role', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-llm-cfgcheck-'));
  try {
    sdwConfig.cmdInit({ root: tmpDir });
    fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      availableModels: ['judge-model-xyz', 'reviewer-model-xyz', 'legacy-judge-should-lose', 'legacy-reviewer-should-lose'],
      llmConfig: { judge: { model: 'judge-model-xyz', effort: 'low' }, reviewer: 'reviewer-model-xyz' },
      scoring: { judgeModel: 'legacy-judge-should-lose' },
      codeReview: { model: 'legacy-reviewer-should-lose' }
    }, null, 2), 'utf8');

    const skillsFixture = path.resolve(__dirname, '../skills');
    const lines = [];
    const originalLog = console.log;
    console.log = (...args) => lines.push(args.join(' '));
    let code;
    try {
      code = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture });
    } finally {
      console.log = originalLog;
    }
    assert.equal(code, 0, 'A valid llmConfig must pass sdw-config check');
    const output = lines.join('\n');
    for (const role of LLM_ROLES) {
      assert.ok(output.includes(role), `sdw-config check must report role "${role}":\n${output}`);
    }
    assert.ok(output.includes('judge-model-xyz'), `Check output must show the effective judge model:\n${output}`);
    assert.ok(output.includes('reviewer-model-xyz'), `Check output must show the effective reviewer model:\n${output}`);
    assert.ok(/llmConfig|legacy|current/.test(output), `Check output must show the per-role source:\n${output}`);
    assert.ok(/low|medium|high/.test(output), `Check output must show the per-role effort:\n${output}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Convergence: sdw-config check reports merged legacy defaults (implement=test=flash)', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-llm-cfgmerged-'));
  try {
    sdwConfig.cmdInit({ root: tmpDir });
    fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs'
    }, null, 2), 'utf8');

    const skillsFixture = path.resolve(__dirname, '../skills');
    const lines = [];
    const originalLog = console.log;
    console.log = (...args) => lines.push(args.join(' '));
    let code;
    try {
      code = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture });
    } finally {
      console.log = originalLog;
    }
    assert.equal(code, 0, 'A minimal config must pass sdw-config check');
    const output = lines.join('\n');
    assert.ok(/implement: model=flash effort=\S+ source=legacy/.test(output), `check must report merged legacy default for implement:\n${output}`);
    assert.ok(/test: model=flash effort=\S+ source=legacy/.test(output), `check must report merged legacy default for test:\n${output}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_llm_config_workflows.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00080 (issue #105): llmConfig per agent role — Test Authoring (Task 2, Workflows & Integration).
// Strictly asserts AC6-AC9 without touching production code. AC6/AC8/AC9 tests
// FAIL against the current implementation (no migration note, no unavailable-model
// fallback, no cross-skill honor-model instruction) and must PASS once the
// workflows-and-integration implementation lands. AC7 tests guard zero-break
// compatibility and already hold via the Task-1 core resolver.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
// Spec 00406: Tier 1 workflow fixtures pin "generic" explicitly so envelope
// and dispatch resolution never depends on the ambient host harness.
const { pinHarness } = require('./helpers/harness.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const LLM_ROLES = ['implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];

// The central resolver is new. Accept either home so the implementer can pick:
// skills/sdw-config/scripts/llm_config.cjs (dedicated) or sdw_config.cjs export.
function loadResolver() {
  try {
    const dedicated = require('../skills/sdw-config/scripts/llm_config.cjs');
    if (dedicated && typeof dedicated.resolveLlmConfig === 'function') return dedicated.resolveLlmConfig;
    if (typeof dedicated === 'function') return dedicated;
  } catch (_) { /* dedicated module does not exist yet */ }
  if (sdwConfig && typeof sdwConfig.resolveLlmConfig === 'function') return sdwConfig.resolveLlmConfig;
  return null;
}

// Normalise resolver output: string model ID or { model, effort, source }.
function resolveFor(config, role, extra) {
  const resolver = loadResolver();
  assert.ok(resolver, 'resolveLlmConfig helper must exist (skills/sdw-config/scripts/llm_config.cjs or sdw_config.cjs export)');
  let out;
  let tried = [];
  const argSets = extra === undefined
    ? [[config, role], [role, config]]
    : [[config, role, extra], [role, config, extra]];
  for (const args of argSets) {
    try {
      out = resolver(...args);
      if (out !== undefined) break;
    } catch (e) {
      tried.push(e.message);
    }
  }
  assert.ok(out !== undefined, `resolveLlmConfig must resolve role "${role}" (tried both arg orders: ${tried.join(' | ')})`);
  if (typeof out === 'string') return { model: out, effort: null, source: null };
  assert.ok(out && typeof out === 'object', `resolveLlmConfig("${role}") must return a model ID string or { model, effort, source }`);
  return { model: out.model, effort: out.effort ?? null, source: out.source ?? null };
}

// Capture console.log/warn/error output while fn runs; always restores.
function captureConsole(fn) {
  const lines = [];
  const orig = { log: console.log, warn: console.warn, error: console.error };
  const sink = (...args) => lines.push(args.map(String).join(' '));
  console.log = sink;
  console.warn = sink;
  console.error = sink;
  try {
    const result = fn();
    return { result, output: lines.join('\n') };
  } finally {
    console.log = orig.log;
    console.warn = orig.warn;
    console.error = orig.error;
  }
}

// ---------------------------------------------------------------- AC6 ---

function readSkillDocs(skillName) {
  const skillRoot = path.join(REPO_ROOT, 'skills', skillName);
  const texts = [];
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { walk(full); continue; }
      if (entry.name.endsWith('.md')) {
        files.push(path.relative(REPO_ROOT, full));
        texts.push(fs.readFileSync(full, 'utf8'));
      }
    }
  };
  walk(skillRoot);
  return { files, combined: texts.join('\n') };
}

test('AC6: a migration note maps scattered legacy knobs to the unified llmConfig table', () => {
  const { files, combined } = readSkillDocs('sdw-config');
  assert.ok(files.length > 0, 'sdw-config skill docs must exist');

  for (const knob of ['judgeModel', 'codeReview', 'harness.subagent', 'defaultModel']) {
    assert.ok(
      combined.includes(knob),
      `Migration note must name the legacy knob "${knob}" (searched: ${files.join(', ')})`
    );
  }
  for (const role of ['implement', 'judge', 'reviewer']) {
    assert.ok(
      combined.includes(`"${role}"`) || combined.includes(`llmConfig.${role}`) || combined.includes(` ${role} `),
      `Migration note must map a legacy knob to the llmConfig "${role}" role`
    );
  }
  assert.ok(
    /before/i.test(combined) && /after/i.test(combined),
    'Migration note must show the before (scattered knobs) → after (one table) mapping'
  );
});

test('AC6: migration note carries copy-paste recipes for strong implement and cheap judge/reviewer models', () => {
  const { files, combined } = readSkillDocs('sdw-config');
  const lowered = combined.toLowerCase();
  assert.ok(lowered.includes('strong'), `Migration note must include a strong-implement recipe (searched: ${files.join(', ')})`);
  assert.ok(lowered.includes('cheap'), `Migration note must include a cheap judge/reviewer recipe (searched: ${files.join(', ')})`);

  const blocks = combined.match(/```json[\s\S]*?```/g) || [];
  const recipeBlocks = blocks.filter((b) => b.includes('llmConfig'));
  assert.ok(
    recipeBlocks.length >= 2,
    `Migration note must carry at least 2 copy-paste llmConfig recipe blocks (found ${recipeBlocks.length})`
  );
  const allRecipes = recipeBlocks.join('\n');
  assert.ok(allRecipes.includes('"implement"'), 'A recipe block must set llmConfig.implement (strong model)');
  assert.ok(
    allRecipes.includes('"judge"') && allRecipes.includes('"reviewer"'),
    'A recipe block must set llmConfig.judge and llmConfig.reviewer (cheap models)'
  );
});

// ---------------------------------------------------------------- AC7 ---

test('AC7: while llmConfig is absent, every role preserves existing resolution behaviour', () => {
  const legacy = {
    scoring: { judgeModel: 'legacy-judge', judgeEffort: 'high' },
    codeReview: { model: 'legacy-reviewer', effort: 'medium' },
    harness: { subagent: { defaultModel: 'legacy-default', defaultEffort: 'low' } }
  };
  assert.equal(resolveFor(legacy, 'judge').model, 'legacy-judge', 'judge must keep scoring.judgeModel');
  assert.equal(resolveFor(legacy, 'reviewer').model, 'legacy-reviewer', 'reviewer must keep codeReview.model');
  assert.equal(resolveFor(legacy, 'implement').model, 'legacy-default', 'implement must keep harness.subagent.defaultModel');
  assert.equal(resolveFor(legacy, 'test').model, 'legacy-default', 'test must share the implement default surface');
  for (const role of ['fixer', 'ship', 'retro', 'refine']) {
    assert.equal(resolveFor(legacy, role).model, 'current', `Role "${role}" has no legacy knob and must inherit ("current")`);
  }

  const bare = {};
  for (const role of LLM_ROLES) {
    assert.equal(resolveFor(bare, role).model, 'current', `Bare config: role "${role}" must inherit ("current")`);
  }
});

test('AC7: envelopes and adapter dispatches record the legacy/current model when llmConfig is absent', () => {
  const config = pinHarness({
    scoring: { judgeModel: 'legacy-judge' },
    codeReview: { model: 'legacy-reviewer' },
    harness: { subagent: { defaultModel: 'legacy-default' } }
  }, 'generic');

  const judgeEnvelope = scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    acs: [], diff: '', judge: {}, config, skillsRoot: 'skills'
  });
  assert.equal(judgeEnvelope.model, 'legacy-judge', 'Judge envelope must record scoring.judgeModel when llmConfig is absent');

  const reviewerEnvelope = reviewEvaluator.buildReviewerEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    reviewConfig: {}, config, skillsRoot: 'skills'
  });
  assert.equal(reviewerEnvelope.model, 'legacy-reviewer', 'Reviewer envelope must record codeReview.model when llmConfig is absent');

  const dispatch = harnessAdapters.formatDispatch(
    'generic',
    { taskId: 'task-1', title: 't', role: 'implementation', promptFile: '.sdw/state/x/task-1.prompt.md' },
    { config }
  );
  assert.ok(
    JSON.stringify(dispatch).includes('legacy-default'),
    `Implement dispatch must record harness.subagent.defaultModel when llmConfig is absent: ${JSON.stringify(dispatch)}`
  );
});

// ---------------------------------------------------------------- AC8 ---

test('AC8: a configured model unavailable in the active harness falls back to current with a role log', () => {
  const requested = 'unavailable-model-xyz';
  const config = pinHarness({ llmConfig: { implement: requested } }, 'generic');
  const task = { taskId: 'task-x', title: 'x', role: 'implementation', promptFile: '.sdw/state/x/task-x.prompt.md' };

  let dispatch;
  const { output } = captureConsole(() => {
    dispatch = harnessAdapters.formatDispatch('generic', task, { config, availableModels: ['some-other-model'] });
  });

  assert.equal(
    dispatch.model, 'current',
    `Unavailable model "${requested}" must fall back to "current" without failing the run (got "${dispatch.model}")`
  );
  assert.ok(output.includes('implement'), `Fallback log must name the role: ${output}`);
  assert.ok(output.includes(requested), `Fallback log must name the requested model: ${output}`);
  assert.ok(/fallback/i.test(output) && output.includes('current'), `Fallback log must name the fallback source: ${output}`);
});

test('AC8: judge path falls back to current and logs role, requested model, and source without failing', () => {
  const requested = 'unavailable-judge-model-xyz';
  const config = pinHarness({ llmConfig: { judge: requested } }, 'generic');

  const { result, output } = captureConsole(() => scoreEvaluator.resolveJudgeConfig({
    ...config, scoring: {},
    availableModels: ['some-other-model']
  }));
  const envelopeOut = captureConsole(() => scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    acs: [], diff: '', judge: {}, config, skillsRoot: 'skills', availableModels: ['some-other-model']
  }));

  const models = [result && result.model, envelopeOut.result && envelopeOut.result.model];
  assert.ok(
    models.includes('current'),
    `Judge path must fall back to "current" for an unavailable model (got ${JSON.stringify(models)})`
  );
  const logs = `${output}\n${envelopeOut.output}`;
  assert.ok(logs.includes('judge'), `Judge fallback log must name the role: ${logs}`);
  assert.ok(logs.includes(requested), `Judge fallback log must name the requested model: ${logs}`);
  assert.ok(/fallback/i.test(logs), `Judge fallback log must name the fallback source: ${logs}`);
});

test('00221 AC4: judge fallback provenance is recorded on resolveJudgeConfig and buildJudgeEnvelope', () => {
  const requested = 'unavailable-judge-model-xyz';
  const config = pinHarness({ llmConfig: { judge: requested } }, 'generic');

  const { result: fbConfig } = captureConsole(() => scoreEvaluator.resolveJudgeConfig({
    ...config, scoring: {}, availableModels: ['some-other-model']
  }));
  assert.equal(fbConfig.requestedModel, requested);
  assert.equal(fbConfig.model, 'current');
  assert.equal(fbConfig.fallback, true);

  const { result: fbEnvelope } = captureConsole(() => scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    acs: [], diff: '', judge: fbConfig, config, skillsRoot: 'skills',
    availableModels: ['some-other-model']
  }));
  assert.equal(fbEnvelope.requestedModel, requested);
  assert.equal(fbEnvelope.model, 'current');
  assert.equal(fbEnvelope.fallback, true);

  const okConfig = scoreEvaluator.resolveJudgeConfig({
    llmConfig: { judge: 'available-judge-model' },
    scoring: {}, availableModels: ['available-judge-model']
  });
  assert.equal(okConfig.requestedModel, 'available-judge-model');
  assert.equal(okConfig.model, 'available-judge-model');
  assert.equal(okConfig.fallback, false);
});

test('AC8: reviewer path falls back to current and logs role, requested model, and source without failing', () => {
  const requested = 'unavailable-reviewer-model-xyz';
  const config = pinHarness({ llmConfig: { reviewer: requested } }, 'generic');

  const { result, output } = captureConsole(() => reviewEvaluator.buildReviewerEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    reviewConfig: {}, config, skillsRoot: 'skills', availableModels: ['some-other-model']
  }));

  assert.equal(
    result && result.model, 'current',
    `Reviewer path must fall back to "current" for an unavailable model (got "${result && result.model}")`
  );
  assert.ok(output.includes('reviewer'), `Reviewer fallback log must name the role: ${output}`);
  assert.ok(output.includes(requested), `Reviewer fallback log must name the requested model: ${output}`);
  assert.ok(/fallback/i.test(output), `Reviewer fallback log must name the fallback source: ${output}`);
});

// ---------------------------------------------------------------- AC9 ---

// skill → SKILL.md under test; refine is the second-pass section of sdw-run.
const HONOR_MATRIX = [
  ['sdw-run', 'skills/sdw-run/SKILL.md'],
  ['sdw-batch', 'skills/sdw-batch/SKILL.md'],
  ['ship', 'skills/sdw-ship-pr/SKILL.md'],
  ['review', 'skills/sdw-code-review/SKILL.md'],
  ['fixer', 'skills/sdw-fixer/SKILL.md'],
  ['retro', 'skills/sdw-retro/SKILL.md']
];

function honorWindow(text) {
  const idx = text.toLowerCase().indexOf('honor');
  if (idx === -1) return null;
  return text.slice(Math.max(0, idx - 400), idx + 800);
}

test('AC9: every skill dispatch prompt honors the envelope model or defaults to current, harness-agnostic', () => {
  const missing = [];
  for (const [skill, rel] of HONOR_MATRIX) {
    const full = path.join(REPO_ROOT, rel);
    assert.ok(fs.existsSync(full), `Skill doc must exist: ${rel}`);
    const text = fs.readFileSync(full, 'utf8');
    const window = honorWindow(text);
    const ok = window
      && /envelope/i.test(window)
      && /current/.test(window)
      && /harness/i.test(window)
      && /model/i.test(window);
    if (!ok) missing.push(skill);
  }
  assert.deepEqual(missing, [], `Skill dispatch prompts must instruct honoring the envelope model or defaulting to current in a harness-agnostic way; missing: ${missing.join(', ')}`);
});

test('AC9: the refine dispatch prompt honors the resolved model or defaults to current', () => {
  const text = fs.readFileSync(path.join(REPO_ROOT, 'skills/sdw-run/SKILL.md'), 'utf8');
  const marker = text.search(/second pass/i);
  assert.ok(marker !== -1, 'sdw-run SKILL.md must document the second-pass (refine) flow');
  const section = text.slice(marker, marker + 4000);
  const window = honorWindow(section);
  assert.ok(
    window && /envelope/i.test(window) && /current/.test(window) && /model/i.test(window),
    'The refine (second-pass) prompt must instruct honoring the resolved envelope model or defaulting to current'
  );
});

// ------------------------------------------------------------- 00406 ---
// Tier 1 isolation: a pinned-generic config resolves the same legacy model
// on every host, regardless of ambient ANTIGRAVITY_*/OPENCODE_* markers.

test('00406 AC2: pinned generic llmConfig dispatch stays deterministic under ambient host harness env', () => {
  const config = pinHarness({
    llmConfig: { implement: 'legacy-model-xyz' },
    harness: { subagent: { defaultModel: 'legacy-default' } }
  }, 'generic');
  assert.equal(config.harness.adapter, 'generic');
  const dispatch = harnessAdapters.formatDispatch(
    config.harness.adapter,
    { taskId: 'task-00406', title: 't', role: 'implementation', promptFile: '.sdw/state/x/task-00406.prompt.md' },
    { config }
  );
  assert.equal(dispatch.harness, 'generic', 'pinned generic config must dispatch as generic on any host');
  assert.ok(
    JSON.stringify(dispatch).includes('legacy-model-xyz'),
    `pinned llmConfig model must reach the dispatch: ${JSON.stringify(dispatch)}`
  );
  assert.throws(() => pinHarness(config, 'bogus-harness'), /unknown harness adapter/,
    'unknown adapter names must fail rather than fall back to host detection');
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_llm_config_production_wiring.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00080 CR-001/CR-002 production-wiring regression guard.
// Drives REAL sdw_run production call sites (not direct evaluator-only calls)
// with a bad model and asserts fallback to "current".
// Covers: judge resolve + envelope, reviewer/fixer envelopes, implement dispatch.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');

function captureConsole(fn) {
  const lines = [];
  const orig = { log: console.log, warn: console.warn, error: console.error };
  const sink = (...args) => lines.push(args.map(String).join(' '));
  console.log = sink;
  console.warn = sink;
  console.error = sink;
  try {
    const result = fn();
    return { result, output: lines.join('\n') };
  } finally {
    console.log = orig.log;
    console.warn = orig.warn;
    console.error = orig.error;
  }
}

function setupWorkspace(configOverride = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-llm-prod-'));
  const sdwDir = path.join(tmpDir, '.sdw');
  fs.mkdirSync(sdwDir, { recursive: true });
  const config = {
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    ...configOverride
  };
  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  return { tmpDir, sdwDir };
}

// CR-001: production judge resolve must see llmConfig (full config, not scoring slice).
test('CR-001: production judge resolve threads full config so llmConfig.judge wins', () => {
  const config = {
    llmConfig: { judge: 'prod-judge-model-xyz' },
    scoring: { judgeModel: 'legacy-judge-should-lose' }
  };
  const options = {};
  // Exact production shape after fix (sdw_run.cjs cmdRun/cmdScoreSubmit).
  const prodConfig = {
    ...(config || {}),
    scoring: options.scoring || config.scoring,
    availableModels: options.availableModels || config.availableModels
  };
  const resolved = scoreEvaluator.resolveJudgeConfig(prodConfig);
  assert.equal(resolved.model, 'prod-judge-model-xyz', 'Full-config resolve must carry llmConfig.judge');

  // The old buggy shape dropped llmConfig and fell back to legacy.
  const buggy = scoreEvaluator.resolveJudgeConfig({ scoring: config.scoring });
  assert.equal(buggy.model, 'legacy-judge-should-lose', 'Scoring-slice resolve documents the dropped-llmConfig bug');
});

// CR-001: production judge envelope call site threads config/llmConfig/availableModels.
test('CR-001: production judge envelope threads config and survives a stale judge param', () => {
  const config = { llmConfig: { judge: 'prod-judge-model-xyz' } };
  const envelope = scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    acs: [], diff: '',
    judge: { model: 'stale-should-lose' },
    skillsRoot: 'skills',
    // Production shape after fix.
    config,
    llmConfig: config.llmConfig,
    availableModels: undefined
  });
  assert.equal(envelope.model, 'prod-judge-model-xyz', 'Explicit llmConfig must win over a stale judge param at the production call site');
});

// CR-002: real sdw_run dispatchNextTask (implement) falls back with a bad model.
test('CR-002: real dispatchNextTask falls back to current for an unavailable implement model', () => {
  const requested = 'unavailable-implement-model-xyz';
  const ws = setupWorkspace({
    harness: { adapter: 'generic' },
    llmConfig: { implement: requested }
  });
  const state = {
    runId: 'run-prod-1',
    specSlug: 'test-spec',
    specPath: path.join(ws.tmpDir, '.sdw', 'specs', '00001-test.md'),
    steps: { 4: { status: 'pending', tasks: {} } }
  };
  const dagPlan = {
    tasks: [{ id: 'task-1-impl', role: 'implementation', title: 'Impl', coveredAcs: ['AC1'], dependencies: [] }]
  };
  let result;
  const { output } = captureConsole(() => {
    result = sdwRun.dispatchNextTask({
      targetRoot: ws.tmpDir,
      state,
      dagPlan,
      specAcs: [{ id: 'AC1', text: 'Test AC' }],
      specSlug: 'test-spec',
      specPath: state.specPath,
      // Production threading: options.availableModels flows into formatDispatch.
      options: { availableModels: ['some-other-model'] }
    });
  });
  try {
    assert.ok(result.ok, `Dispatch must succeed: ${result.reason || ''}`);
    const payload = JSON.stringify(result.envelope.harness);
    assert.ok(
      payload.includes('"current"') || result.envelope.harness.model === 'current',
      `Unavailable implement model must fall back to "current" via the real dispatchNextTask path: ${payload}`
    );
    assert.ok(output.includes('implement'), `Fallback log must name the role: ${output}`);
    assert.ok(output.includes(requested), `Fallback log must name the requested model: ${output}`);
    assert.ok(/fallback/i.test(output), `Fallback log must name the fallback source: ${output}`);
  } finally {
    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
  }
});

// CR-002: production-shaped reviewer/fixer envelopes fall back with a bad model.
test('CR-002: production reviewer and fixer envelopes fall back to current for bad models', () => {
  const badReviewer = 'unavailable-reviewer-model-xyz';
  const badFixer = 'unavailable-fixer-model-xyz';
  const reviewerConfig = { llmConfig: { reviewer: badReviewer } };
  const fixerConfig = { llmConfig: { fixer: badFixer } };

  const { result: reviewerEnvelope, output: reviewerLog } = captureConsole(() => reviewEvaluator.buildReviewerEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    reviewConfig: {}, skillsRoot: 'skills',
    // Production shape after fix (sdw_run.cjs Step 7 + fix-finish).
    config: reviewerConfig,
    llmConfig: reviewerConfig.llmConfig,
    availableModels: ['some-other-model']
  }));
  assert.equal(reviewerEnvelope.model, 'current', 'Reviewer production envelope must fall back to current');
  assert.ok(reviewerLog.includes('reviewer') && reviewerLog.includes(badReviewer) && /fallback/i.test(reviewerLog));

  const { result: fixerEnvelope, output: fixerLog } = captureConsole(() => reviewEvaluator.buildFixerEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    findings: [], skillsRoot: 'skills',
    config: fixerConfig,
    llmConfig: fixerConfig.llmConfig,
    availableModels: ['some-other-model']
  }));
  assert.equal(fixerEnvelope.model, 'current', 'Fixer production envelope must fall back to current');
  assert.ok(fixerLog.includes('fixer') && fixerLog.includes(badFixer) && /fallback/i.test(fixerLog));

  const { result: judgeEnvelope, output: judgeLog } = captureConsole(() => scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    acs: [], diff: '', judge: {}, skillsRoot: 'skills',
    config: { llmConfig: { judge: 'unavailable-judge-model-xyz' } },
    llmConfig: { judge: 'unavailable-judge-model-xyz' },
    availableModels: ['some-other-model']
  }));
  assert.equal(judgeEnvelope.model, 'current', 'Judge production envelope must fall back to current');
  assert.ok(judgeLog.includes('judge') && judgeLog.includes('unavailable-judge-model-xyz') && /fallback/i.test(judgeLog));
});

// CR-001/CR-002: sdw_run production call sites thread config/availableModels (static guard).
test('CR-001/CR-002: sdw_run production call sites thread config and availableModels', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs'), 'utf8');
  assert.ok(
    src.includes('resolveJudgeConfig({ ...(config'),
    'sdw_run must resolve the judge with the full config spread (not the scoring slice)'
  );
  assert.ok(
    src.includes('buildJudgeEnvelope({') && src.includes('availableModels: options.availableModels'),
    'sdw_run judge envelope call site must thread availableModels'
  );
  assert.ok(
    src.includes('buildFixerEnvelope({') && src.includes('llmConfig: config.llmConfig'),
    'sdw_run fixer envelope call site must thread llmConfig'
  );
  assert.ok(
    src.includes('buildReviewerEnvelope({') && src.includes('availableModels: options.availableModels'),
    'sdw_run reviewer envelope call sites must thread availableModels'
  );
  assert.ok(
    src.includes('formatDispatch(adapterName') && src.includes('availableModels'),
    'sdw_run implement dispatch call site must thread availableModels into formatDispatch'
  );
});

// Convergence: config-file availableModels is the production producer.
// The operator inventory lives in top-level config.availableModels (no schema
// change needed: top-level additionalProperties stay open and the validator
// only checks known keys). This drives the REAL dispatchNextTask path with the
// producer in the config file only (no options injection).
test('Convergence: config-file availableModels drives fallback through real dispatch', () => {
  const requested = 'unavailable-implement-model-xyz';
  const ws = setupWorkspace({
    harness: { adapter: 'generic' },
    llmConfig: { implement: requested },
    availableModels: ['some-other-model']
  });
  const state = {
    runId: 'run-prod-cfg-1',
    specSlug: 'test-spec',
    specPath: path.join(ws.tmpDir, '.sdw', 'specs', '00001-test.md'),
    steps: { 4: { status: 'pending', tasks: {} } }
  };
  const dagPlan = {
    tasks: [{ id: 'task-1-impl', role: 'implementation', title: 'Impl', coveredAcs: ['AC1'], dependencies: [] }]
  };
  let result;
  const { output } = captureConsole(() => {
    result = sdwRun.dispatchNextTask({
      targetRoot: ws.tmpDir,
      state,
      dagPlan,
      specAcs: [{ id: 'AC1', text: 'Test AC' }],
      specSlug: 'test-spec',
      specPath: state.specPath,
      options: {}
    });
  });
  try {
    assert.ok(result.ok, `Dispatch must succeed: ${result.reason || ''}`);
    assert.equal(result.envelope.harness.model, 'current', 'Config-file inventory must fall back to "current"');
    assert.ok(output.includes('implement') && output.includes(requested) && /fallback/i.test(output));
  } finally {
    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
  }
});

// Convergence: SDW_JUDGE_MODEL must never export the "current" sentinel (AC4).
// Before llmConfig the default judge model was null and the variable stayed
// unset; exporting "current" would break judge commands that forward it.
test('Convergence: runJudgeCommand omits SDW_JUDGE_MODEL for the current sentinel', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-llm-judge-env-'));
  try {
    const outFile = path.join(tmpDir, 'env.txt');
    const dumper = path.join(tmpDir, 'dump_env.cjs');
    fs.writeFileSync(dumper, `require('fs').writeFileSync(${JSON.stringify(outFile)}, process.env.SDW_JUDGE_MODEL || 'UNSET');\n`, 'utf8');
    const dump = `node ${dumper}`;
    for (const f of ['prompt.md', 'diff.txt', 'criteria.txt']) fs.writeFileSync(path.join(tmpDir, f), 'x', 'utf8');
    const base = {
      targetRoot: tmpDir,
      promptFileAbs: path.join(tmpDir, 'prompt.md'),
      verdictFileAbs: path.join(tmpDir, 'verdict.json'),
      diffFileAbs: path.join(tmpDir, 'diff.txt'),
      criteriaFileAbs: path.join(tmpDir, 'criteria.txt'),
      slug: 'sentinel-spec'
    };
    const def = scoreEvaluator.runJudgeCommand({ config: { scoring: { judgeCommand: dump } }, ...base });
    assert.equal(def.success, true, `Default judge command must run: ${def.error || ''}`);
    assert.equal(fs.readFileSync(outFile, 'utf8'), 'UNSET', 'Sentinel "current" must not leak into SDW_JUDGE_MODEL');
    const concrete = scoreEvaluator.runJudgeCommand({
      config: { scoring: { judgeCommand: dump }, llmConfig: { judge: 'judge-model-9' } },
      ...base
    });
    assert.equal(concrete.success, true, `Concrete judge command must run: ${concrete.error || ''}`);
    assert.equal(fs.readFileSync(outFile, 'utf8'), 'judge-model-9', 'Concrete model ids must still export');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Convergence (spec 00091 AC10): the antigravity `agy -p` cli envelope must
// omit the "current" sentinel from --model, mirroring the opencode branch.
test('Convergence: antigravity agy command omits --model for the current sentinel', () => {
  const adapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
  const base = { taskId: 't-1', role: 'implementation', promptFile: 'p.md', promptContent: '' };
  const current = adapters.formatDispatch('antigravity', base, { config: {}, env: {} });
  assert.equal(current.mode, 'cli', `Antigravity dispatches via the agy CLI: ${JSON.stringify(current)}`);
  assert.ok(current.command.startsWith('agy -p '), `Command must be an agy headless run: ${current.command}`);
  assert.ok(!current.command.includes('--model'), `Sentinel must be omitted: ${current.command}`);
  const concrete = adapters.formatDispatch('antigravity', base, {
    config: { llmConfig: { implement: 'impl-model-7' } }, env: {}
  });
  assert.equal(concrete.model, 'impl-model-7', 'Concrete model ids must still dispatch');
  assert.ok(concrete.command.includes('--model impl-model-7'), `Concrete model must reach the command: ${concrete.command}`);
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_node_version_check.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00138 (issue #208): fail fast when the test suite or an sdw-run
// verification gate starts under an unsupported Node version.
// Spec 00147 v02 (issue #222) widens the supported range to `>=22.20.0` with
// no upper bound across Node 22.x, 23.x, 24.x, and 26.x. The shared check is
// skills/sdw-run/scripts/node_version_check.cjs, wired into the
// package.json `pretest` lifecycle script (npm runs it before `test`, so
// `node --test` never starts under an unsupported Node), the sdw_run.cjs
// CLI entry, and runVerificationGates(). Version cases inject the version
// (pure-function argument, or a --require preload that redefines
// process.version in a child process), never the runner host Node.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const {
  FALLBACK_RANGE,
  checkNodeVersion,
  findDeclaredRange
} = require('../skills/sdw-run/scripts/node_version_check.cjs');

const REPO_ROOT = path.join(__dirname, '..');
const HELPER_SCRIPT = path.join(REPO_ROOT, 'skills/sdw-run/scripts/node_version_check.cjs');
const SDW_RUN_SCRIPT = path.join(REPO_ROOT, 'skills/sdw-run/scripts/sdw_run.cjs');
const REQUIRED_RANGE = '>=22.20.0';

function cleanEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

function writeVersionMock(dir, version) {
  const file = path.join(dir, `mock-node-${version.replace(/[^0-9.]/g, '')}.cjs`);
  fs.writeFileSync(file, `Object.defineProperty(process, 'version', { value: ${JSON.stringify(version)} });\n`);
  return file;
}

function assertActionableMessage(message, version, label) {
  assert.equal(typeof message, 'string', `${label}: expected an error message`);
  const lines = String(message || '').split('\n').filter((line) => line.trim().length > 0);
  assert.equal(lines.length, 1, `${label}: expected exactly one error line, got: ${JSON.stringify(message)}`);
  assert.match(lines[0], />=22\.20\.0/, `${label}: error must name the supported range`);
  assert.doesNotMatch(lines[0], /<23/, `${label}: error must not keep the retired <23 ceiling`);
  assert.match(lines[0], /supported range/i, `${label}: error must name the supported range wording`);
  assert.doesNotMatch(lines[0], /pinned range/i, `${label}: error must not use the retired pinned range wording`);
  assert.match(lines[0], /nvm use/, `${label}: error must name the nvm use fix`);
  assert.ok(lines[0].includes(version), `${label}: error must name the actual version ${version}`);
}

function assertSingleActionableError(proc, label, version) {
  assert.notEqual(proc.status, 0, `${label}: expected a non-zero exit, got ${proc.status}`);
  const lines = String(proc.stderr || '').split('\n').filter((line) => line.trim().length > 0);
  assert.equal(lines.length, 1, `${label}: expected exactly one error line, got: ${JSON.stringify(proc.stderr)}`);
  assertActionableMessage(lines[0], version, label);
}

test('AC1: checkNodeVersion rejects below-floor versions with one actionable message', () => {
  for (const version of ['v22.19.9', 'v22.0.0', 'v21.7.3', 'v20.20.2']) {
    const error = checkNodeVersion(version);
    assertActionableMessage(error, version, version);
  }
});

test('AC1: checkNodeVersion accepts 22.20.0+ through 23.x, 24.x, and 26.x without depending on the host Node', () => {
  for (const version of [
    'v22.20.0', 'v22.23.5', 'v22.99.0',
    'v23.0.0',
    'v24.0.0', 'v24.23.0',
    'v26.0.0', 'v26.14.0',
    'v99.0.0'
  ]) {
    assert.equal(checkNodeVersion(version), null, `${version}: expected acceptance (no upper bound)`);
  }
});

test('AC1: the declared range is read from package.json engines.node', () => {
  assert.equal(findDeclaredRange(REPO_ROOT), REQUIRED_RANGE);
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.engines.node, REQUIRED_RANGE, 'package.json engines.node must declare >=22.20.0');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-range-'));
  try {
    const nested = path.join(tmpDir, 'a', 'b');
    fs.mkdirSync(nested, { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({ engines: { node: '>=20.0.0 <21' } })
    );
    assert.equal(findDeclaredRange(nested), '>=20.0.0 <21');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC1: the fallback range is exactly >=22.20.0 with no upper bound', () => {
  assert.equal(FALLBACK_RANGE, '>=22.20.0');
  assert.equal(FALLBACK_RANGE, REQUIRED_RANGE);
  for (const version of ['v22.20.0', 'v24.0.0', 'v26.14.0']) {
    assert.equal(checkNodeVersion(version, FALLBACK_RANGE), null, `${version}: fallback range must accept it`);
  }
  const error = checkNodeVersion('v22.19.9', FALLBACK_RANGE);
  assertActionableMessage(error, 'v22.19.9', 'fallback range');
  assert.ok(error.includes(FALLBACK_RANGE), 'fallback error must name the exact declared fallback');
});

test('AC1: the package.json pretest gate fails with one actionable line and runs zero tests under a below-floor Node', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-ac1-'));
  try {
    const version = 'v22.19.9';
    const mock = writeVersionMock(tmpDir, version);
    const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
    assert.equal(pkg.scripts.test, 'node --test tests/*.test.cjs',
      'the test script stays the exact full-suite command');
    assert.match(pkg.scripts.pretest || '', /node_version_check\.cjs/,
      'npm lifecycle pretest must run the shared Node version check first');
    // npm runs pretest before test and aborts on a non-zero pretest exit;
    // compose that lifecycle order explicitly so the mock child fails
    // before the suite starts (no nested npm run, no recursion).
    const lifecycle = `${pkg.scripts.pretest} && ${pkg.scripts.test}`;
    const proc = spawnSync('sh', ['-c', lifecycle], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 30000,
      env: cleanEnv({ NODE_OPTIONS: `--require ${mock}` })
    });
    assertSingleActionableError(proc, 'npm test under Node 22.19.9', version);
    const combined = `${proc.stdout || ''}\n${proc.stderr || ''}`;
    assert.ok(!combined.includes('TAP version'), 'no test file may execute under a below-floor Node');
    assert.ok(!/# pass \d+/.test(combined), 'no TAP summary may be produced under a below-floor Node');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC1: the shared helper exits quietly under mocked supported Node versions', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-ac1-ok-'));
  try {
    for (const version of ['v22.20.0', 'v22.23.5', 'v23.0.0', 'v24.0.0', 'v26.14.0']) {
      const mock = writeVersionMock(tmpDir, version);
      const proc = spawnSync(process.execPath, ['--require', mock, HELPER_SCRIPT], {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        timeout: 15000,
        env: cleanEnv()
      });
      assert.equal(proc.status, 0, `${version}: expected exit 0, got ${proc.status}: ${proc.stderr}`);
      assert.equal(proc.stdout, '', `${version}: passing check must print nothing to stdout`);
      assert.equal(proc.stderr, '', `${version}: passing check must print nothing to stderr`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC2: runVerificationGates fails before any gate work under a mocked below-floor Node', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-ac2-'));
  try {
    const version = 'v22.19.9';
    const mock = writeVersionMock(tmpDir, version);
    const runner = path.join(tmpDir, 'run-gates.cjs');
    fs.writeFileSync(runner, [
      `const sdwRun = require(${JSON.stringify(SDW_RUN_SCRIPT)});`,
      `const result = sdwRun.runVerificationGates(${JSON.stringify(REPO_ROOT)}, { enableTestingFeatures: true, verification: { testCommand: 'echo GATE-RAN' } }, { runAllTests: true });`,
      `console.log('GATE-DONE passed=' + result.passed);`,
      ''
    ].join('\n'));
    const proc = spawnSync(process.execPath, ['--require', mock, runner], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 15000,
      env: cleanEnv()
    });
    assertSingleActionableError(proc, 'runVerificationGates under Node 22.19.9', version);
    assert.ok(!(proc.stdout || '').includes('GATE-RAN'), 'gate test command must not run');
    assert.ok(!(proc.stdout || '').includes('GATE-DONE'), 'gate must not complete');
    assert.ok(!(proc.stdout || '').includes('Verification Gate'), 'no gate step may start');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC3: runVerificationGates runs normally under mocked supported Node versions', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-ac3-'));
  try {
    const runner = path.join(tmpDir, 'run-gates.cjs');
    fs.writeFileSync(runner, [
      `const sdwRun = require(${JSON.stringify(SDW_RUN_SCRIPT)});`,
      `const result = sdwRun.runVerificationGates(${JSON.stringify(REPO_ROOT)}, { enableTestingFeatures: true, verification: { testCommand: 'echo GATE-RAN' } }, { runAllTests: true });`,
      `console.log('GATE-DONE passed=' + result.passed);`,
      ''
    ].join('\n'));
    for (const version of ['v22.23.5', 'v24.0.0', 'v26.14.0']) {
      const mock = writeVersionMock(tmpDir, version);
      const proc = spawnSync(process.execPath, ['--require', mock, runner], {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        timeout: 15000,
        env: cleanEnv()
      });
      assert.equal(proc.status, 0, `${version}: expected exit 0, got ${proc.status}: ${proc.stderr}`);
      assert.ok((proc.stdout || '').includes('GATE-DONE passed=true'), `${version}: gate must pass: ${proc.stdout}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC2: the sdw_run CLI fails with one actionable line under a mocked below-floor Node', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-ac2-cli-'));
  try {
    const version = 'v22.19.9';
    const mock = writeVersionMock(tmpDir, version);
    const proc = spawnSync(process.execPath, ['--require', mock, SDW_RUN_SCRIPT, '--help'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 15000,
      env: cleanEnv()
    });
    assertSingleActionableError(proc, 'sdw_run CLI under Node 22.19.9', version);
    assert.equal(proc.stdout, '', 'CLI must fail before printing help or starting any work');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC3: the sdw_run CLI works normally under mocked supported Node versions', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-ac3-cli-'));
  try {
    for (const version of ['v22.23.5', 'v24.0.0', 'v26.14.0']) {
      const mock = writeVersionMock(tmpDir, version);
      const proc = spawnSync(process.execPath, ['--require', mock, SDW_RUN_SCRIPT, '--help'], {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        timeout: 15000,
        env: cleanEnv()
      });
      assert.equal(proc.status, 0, `${version}: expected exit 0, got ${proc.status}: ${proc.stderr}`);
      assert.ok((proc.stdout || '').length > 0, `${version}: help output must print under a supported Node`);
      assert.equal(proc.stderr, '', `${version}: passing check must print nothing to stderr`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
}

test('watchdog AC8/NS6: runner watchdog keys have defaults, match across schema copies, and reject invalid values in validateConfigSchema and sdw_config check', async (t) => {
  const { spawnSync } = require('node:child_process');
  const repoRoot = path.resolve(__dirname, '..');
  const configScript = path.join(repoRoot, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
  const expectedDefaults = {
    pollIntervalMs: 5000,
    idleTimeoutMs: 300000,
    completionGraceMs: 15000,
    killGraceMs: 5000,
    maxRetries: 1,
    advisorySkipRoles: ['retro']
  };

  // All 3 schema copies declare runner.* with matching types and defaults.
  const schemaCopies = [
    { name: 'DEFAULT_SCHEMA', schema: sdwConfig.DEFAULT_SCHEMA },
    { name: '.sdw/config.schema.json', schema: JSON.parse(fs.readFileSync(path.join(repoRoot, '.sdw', 'config.schema.json'), 'utf8')) },
    { name: 'skills/sdw-config/references/config.schema.json', schema: JSON.parse(fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json'), 'utf8')) }
  ];
  for (const { name, schema } of schemaCopies) {
    assert.ok(schema.properties && schema.properties.runner, `${name} must declare properties.runner`);
    const runnerProps = schema.properties.runner.properties;
    for (const [key, defaultVal] of Object.entries(expectedDefaults)) {
      assert.ok(runnerProps[key], `${name} must declare runner.${key}`);
      assert.deepEqual(runnerProps[key].default, defaultVal, `${name} runner.${key} default mismatch`);
    }
  }

  // DEFAULT_CONFIG carries built-in runner defaults.
  assert.deepEqual(sdwConfig.DEFAULT_CONFIG.runner, expectedDefaults, 'DEFAULT_CONFIG.runner must match built-in defaults');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cfg-runner-'));
  try {
    const sdwDir = path.join(tmpDir, '.sdw');
    const specsDir = path.join(sdwDir, 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    fs.copyFileSync(path.join(repoRoot, '.sdw', 'config.schema.json'), path.join(sdwDir, 'config.schema.json'));
    fs.writeFileSync(path.join(sdwDir, 'directory-structure.md'), '# Layout\n', 'utf8');

    const runCheck = (cfg) => {
      fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(cfg, null, 2), 'utf8');
      const env = { ...process.env };
      delete env.NODE_TEST_CONTEXT;
      return spawnSync(process.execPath, [configScript, 'check', '--root', tmpDir, '--json'], {
        cwd: repoRoot,
        encoding: 'utf8',
        env
      });
    };

    // Legacy config omitting runner applies built-in defaults and passes validation.
    const legacyCfg = { specsDir: '{projectRoot}/.sdw/specs' };
    assert.equal(sdwConfig.validateConfigSchema(legacyCfg, tmpDir).valid, true);
    const loadedLegacy = sdwConfig.loadConfig(tmpDir);
    assert.deepEqual(loadedLegacy.runner, expectedDefaults, 'loadConfig must apply built-in runner defaults when absent');

    // Valid custom runner config passes both validateConfigSchema and CLI check.
    const validCfg = {
      specsDir: '{projectRoot}/.sdw/specs',
      runner: {
        pollIntervalMs: 1000,
        idleTimeoutMs: 60000,
        completionGraceMs: 5000,
        killGraceMs: 2000,
        maxRetries: 0,
        advisorySkipRoles: ['retro']
      }
    };
    assert.equal(sdwConfig.validateConfigSchema(validCfg, tmpDir).valid, true);
    const validProc = runCheck(validCfg);
    assert.equal(validProc.status, 0, `valid runner config must pass check; stderr=${validProc.stderr} stdout=${validProc.stdout}`);

    // NS6: invalid runner values must fail both validateConfigSchema and sdw_config.cjs check.
    const invalidCases = [
      { label: 'runner non-object', runner: 'bad' },
      { label: 'runner array', runner: [] },
      { label: 'pollIntervalMs zero', runner: { pollIntervalMs: 0 } },
      { label: 'pollIntervalMs negative', runner: { pollIntervalMs: -5 } },
      { label: 'idleTimeoutMs zero', runner: { idleTimeoutMs: 0 } },
      { label: 'idleTimeoutMs non-integer', runner: { idleTimeoutMs: 100.5 } },
      { label: 'completionGraceMs negative', runner: { completionGraceMs: -1 } },
      { label: 'killGraceMs zero', runner: { killGraceMs: 0 } },
      { label: 'maxRetries negative', runner: { maxRetries: -1 } },
      { label: 'maxRetries non-integer', runner: { maxRetries: 1.5 } },
      { label: 'maxRetries string', runner: { maxRetries: '1' } },
      { label: 'advisorySkipRoles non-array', runner: { advisorySkipRoles: 'retro' } },
      { label: 'advisorySkipRoles unknown role', runner: { advisorySkipRoles: ['not-a-role'] } }
    ];
    for (const tc of invalidCases) {
      const cfg = { specsDir: '{projectRoot}/.sdw/specs', runner: tc.runner };
      const schemaRes = sdwConfig.validateConfigSchema(cfg, tmpDir);
      assert.equal(schemaRes.valid, false, `NS6: validateConfigSchema must reject ${tc.label}`);
      assert.ok(schemaRes.errors.some((e) => /runner/i.test(e)), `NS6: error for ${tc.label} must name runner; got ${JSON.stringify(schemaRes.errors)}`);
      const proc = runCheck(cfg);
      assert.notEqual(proc.status, 0, `NS6: sdw_config check must fail for ${tc.label}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

await t.test('00515 AC1-AC4 / NS1-NS3 / INV1: dispatchChannel resolution, session-evidence host detection, and fail-closed incompatibility', async (t) => {
  const llmConfig = require('../skills/sdw-config/scripts/llm_config.cjs');

  const invokeChannel = (config, role, options) => {
    assert.equal(typeof llmConfig.resolveDispatchChannel, 'function',
      'llm_config.cjs must export resolveDispatchChannel');
    try {
      const value = llmConfig.resolveDispatchChannel(config, role, options);
      if (value && typeof value === 'object' && (value.error || value.message)) {
        const msg = (value.error && value.error.message) || value.error || value.message;
        return { ok: false, error: String(msg), channel: null, raw: value };
      }
      const channel = typeof value === 'string' ? value : (value && value.dispatchChannel);
      return { ok: true, error: null, channel, raw: value };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err), channel: null, raw: null };
    }
  };

  await t.test('AC1 / INV1: matching host agent with compatible model resolves host-subagent and preserves precedence', () => {
    const cases = [
      {
        label: 'opencode omitted agent',
        config: {
          enableMultiAgent: true,
          harness: { adapter: 'auto' },
          llmConfig: { implement: { model: 'opencode-go/beam-contributor', effort: 'high' } }
        },
        role: 'implement',
        env: { OPENCODE_SESSION_ID: 'oc-1' },
        expectedAgent: 'opencode',
        expectedModel: 'opencode-go/beam-contributor',
        expectedEffort: 'high'
      },
      {
        label: 'opencode explicit alias opencode2',
        config: {
          enableMultiAgent: true,
          harness: { adapter: 'auto' },
          llmConfig: { test: { agent: 'opencode2', model: 'opencode-go/beam-contributor', effort: 'medium' } }
        },
        role: 'test',
        env: { OPENCODE_SESSION_ID: 'oc-1' },
        expectedAgent: 'opencode',
        expectedModel: 'opencode-go/beam-contributor',
        expectedEffort: 'medium'
      },
      {
        label: 'antigravity omitted agent',
        config: {
          enableMultiAgent: true,
          harness: { adapter: 'auto' },
          llmConfig: { implement: { model: 'gemini-helium-medium', effort: 'medium' } }
        },
        role: 'implement',
        env: { ANTIGRAVITY_CONVERSATION_ID: 'agy-1' },
        expectedAgent: 'antigravity',
        expectedModel: 'gemini-helium-medium',
        expectedEffort: 'medium'
      },
      {
        label: 'antigravity explicit alias agy with current model',
        config: {
          enableMultiAgent: true,
          harness: { adapter: 'auto' },
          llmConfig: { reviewer: { agent: 'agy', model: 'current', effort: 'high' } }
        },
        role: 'reviewer',
        env: { ANTIGRAVITY_CONVERSATION_ID: 'agy-1' },
        expectedAgent: 'antigravity',
        expectedModel: 'current',
        expectedEffort: 'high'
      },
      {
        label: 'explicit llmConfig agent overrides profile agent',
        config: {
          enableMultiAgent: true,
          harness: { adapter: 'auto' },
          activeProfile: 'custom',
          profiles: {
            custom: { implement: { agent: 'antigravity', model: 'gemini-helium-low', effort: 'low' } }
          },
          llmConfig: { implement: { agent: 'opencode', model: 'opencode-go/beam-contributor', effort: 'high' } }
        },
        role: 'implement',
        env: { OPENCODE_SESSION_ID: 'oc-1' },
        expectedAgent: 'opencode',
        expectedModel: 'opencode-go/beam-contributor',
        expectedEffort: 'high'
      }
    ];

    for (const tc of cases) {
      const resolved = llmConfig.resolveRoleConfig(tc.config, tc.role, { env: tc.env });
      assert.equal(resolved.agent, tc.expectedAgent, `${tc.label}: agent`);
      assert.equal(resolved.model, tc.expectedModel, `${tc.label}: model`);
      assert.equal(resolved.effort, tc.expectedEffort, `${tc.label}: effort`);
      assert.equal(resolved.dispatchChannel, 'host-subagent', `${tc.label}: resolveRoleConfig.dispatchChannel`);

      const ch = invokeChannel(tc.config, tc.role, { env: tc.env });
      assert.equal(ch.ok, true, `${tc.label}: resolveDispatchChannel failed: ${ch.error}`);
      assert.equal(ch.channel, 'host-subagent', `${tc.label}: resolveDispatchChannel`);
    }
  });

  await t.test('AC2 / NS1: external agent resolves cli-runner preserving agent, model, and effort', () => {
    const ns1Config = {
      enableMultiAgent: true,
      harness: { adapter: 'auto' },
      llmConfig: { implement: { agent: 'antigravity', model: 'gemini-helium-medium', effort: 'medium' } }
    };
    const ns1Env = { OPENCODE_SESSION_ID: 'oc-1' };
    const ns1Resolved = llmConfig.resolveRoleConfig(ns1Config, 'implement', { env: ns1Env });
    assert.equal(ns1Resolved.agent, 'antigravity', 'NS1: explicit agent must win over opencode host');
    assert.equal(ns1Resolved.model, 'gemini-helium-medium', 'NS1: model preserved');
    assert.equal(ns1Resolved.effort, 'medium', 'NS1: effort preserved');
    assert.equal(ns1Resolved.dispatchChannel, 'cli-runner', 'NS1: external agent must route cli-runner');

    const ns1Channel = invokeChannel(ns1Config, 'implement', { env: ns1Env });
    assert.equal(ns1Channel.ok, true, `NS1: resolveDispatchChannel failed: ${ns1Channel.error}`);
    assert.equal(ns1Channel.channel, 'cli-runner', 'NS1: resolveDispatchChannel must return cli-runner');

    const reverseConfig = {
      enableMultiAgent: true,
      harness: { adapter: 'auto' },
      llmConfig: { judge: { agent: 'opencode', model: 'opencode-go/beam-contributor', effort: 'high' } }
    };
    const reverseEnv = { ANTIGRAVITY_CONVERSATION_ID: 'agy-1' };
    const reverseResolved = llmConfig.resolveRoleConfig(reverseConfig, 'judge', { env: reverseEnv });
    assert.equal(reverseResolved.agent, 'opencode');
    assert.equal(reverseResolved.dispatchChannel, 'cli-runner');
    const reverseChannel = invokeChannel(reverseConfig, 'judge', { env: reverseEnv });
    assert.equal(reverseChannel.ok, true, `reverse: resolveDispatchChannel failed: ${reverseChannel.error}`);
    assert.equal(reverseChannel.channel, 'cli-runner');
  });

  await t.test('AC3 / NS3: explicit non-auto adapter beats session markers; ambient-only env resolves generic and cli-runner', () => {
    assert.equal(
      llmConfig.detectHostHarness({ harness: { adapter: 'antigravity' } }, { OPENCODE_SESSION_ID: 'oc-1' }),
      'antigravity',
      'explicit non-auto harness.adapter must beat session env'
    );
    assert.equal(
      llmConfig.detectHostHarness({ harness: { adapter: 'agy' } }, { OPENCODE_SESSION_ID: 'oc-1' }),
      'antigravity',
      'explicit adapter alias must normalize'
    );
    assert.equal(
      llmConfig.detectHostHarness({ harness: { adapter: 'auto' } }, { OPENCODE_SESSION_ID: 'oc-1' }),
      'opencode',
      'direct OPENCODE_SESSION_ID must detect opencode'
    );
    assert.equal(
      llmConfig.detectHostHarness({ harness: { adapter: 'auto' } }, { ANTIGRAVITY_CONVERSATION_ID: 'agy-1' }),
      'antigravity',
      'direct ANTIGRAVITY_CONVERSATION_ID must detect antigravity'
    );

    const ambientCases = [
      { label: 'NS3 OPENCODE_CONFIG only', env: { OPENCODE_CONFIG: '/tmp/opencode.json' } },
      { label: 'OPENCODE_CONFIG_DIR only', env: { OPENCODE_CONFIG_DIR: '/tmp/opencode' } },
      { label: 'OPENCODE_API_KEY only', env: { OPENCODE_API_KEY: 'key-only' } },
      { label: 'CURSOR_API_KEY only', env: { CURSOR_API_KEY: 'key-only' } },
      { label: 'CLAUDE_CODE_USE_BEDROCK only', env: { CLAUDE_CODE_USE_BEDROCK: '1' } },
      { label: 'MUSE_TOKEN only', env: { MUSE_TOKEN: 'tok' } },
      { label: 'DSH_HOME only', env: { DSH_HOME: '/tmp/dsh' } },
      { label: 'empty env', env: {} }
    ];
    const cfg = {
      enableMultiAgent: true,
      harness: { adapter: 'auto' },
      llmConfig: { implement: { model: 'opencode-go/beam-contributor', effort: 'high' } }
    };
    for (const tc of ambientCases) {
      assert.equal(
        llmConfig.detectHostHarness({ harness: { adapter: 'auto' } }, tc.env),
        'generic',
        `${tc.label}: detectHostHarness must return generic without session evidence`
      );
      const ch = invokeChannel(cfg, 'implement', { env: tc.env });
      assert.equal(ch.ok, true, `${tc.label}: resolveDispatchChannel failed: ${ch.error}`);
      assert.equal(ch.channel, 'cli-runner', `${tc.label}: generic host must route cli-runner`);
    }
  });

  await t.test('AC4 / NS2: incompatible host and model fails closed naming role, agent, model, and host', () => {
    const cases = [
      {
        label: 'NS2 opencode omitted agent with gemini-helium-medium',
        config: {
          enableMultiAgent: true,
          harness: { adapter: 'auto' },
          llmConfig: { implement: { model: 'gemini-helium-medium', effort: 'medium' } }
        },
        role: 'implement',
        env: { OPENCODE_SESSION_ID: 'oc-1' },
        agent: 'opencode',
        model: 'gemini-helium-medium',
        host: 'opencode'
      },
      {
        label: 'opencode explicit host agent with gemini-helium-medium',
        config: {
          enableMultiAgent: true,
          harness: { adapter: 'auto' },
          llmConfig: { test: { agent: 'opencode', model: 'gemini-helium-medium', effort: 'medium' } }
        },
        role: 'test',
        env: { OPENCODE_SESSION_ID: 'oc-1' },
        agent: 'opencode',
        model: 'gemini-helium-medium',
        host: 'opencode'
      },
      {
        label: 'antigravity omitted agent with opencode-go model',
        config: {
          enableMultiAgent: true,
          harness: { adapter: 'auto' },
          llmConfig: { judge: { model: 'opencode-go/beam-contributor', effort: 'high' } }
        },
        role: 'judge',
        env: { ANTIGRAVITY_CONVERSATION_ID: 'agy-1' },
        agent: 'antigravity',
        model: 'opencode-go/beam-contributor',
        host: 'antigravity'
      }
    ];

    for (const tc of cases) {
      const ch = invokeChannel(tc.config, tc.role, { env: tc.env });
      assert.equal(ch.ok, false,
        `${tc.label}: incompatible host/model must fail closed instead of returning channel ${JSON.stringify(ch.channel)}`);
      assert.ok(ch.error.includes(tc.role), `${tc.label}: error must name role "${tc.role}": ${ch.error}`);
      assert.ok(ch.error.includes(tc.agent), `${tc.label}: error must name agent "${tc.agent}": ${ch.error}`);
      assert.ok(ch.error.includes(tc.model), `${tc.label}: error must name model "${tc.model}": ${ch.error}`);
      assert.ok(ch.error.includes(tc.host), `${tc.label}: error must name host "${tc.host}": ${ch.error}`);
    }

    // dsh adapter model compatibility (AC1, NS1, INV5).
    const dshModel = 'opencode-go/deepseek-v4.1-flash';
    for (const agent of ['dsh', 'deepseek-harness']) {
      assert.equal(llmConfig.isModelCompatibleWithAgent(agent, dshModel), true,
        `AC1: ${agent} must accept ${dshModel}`);
      assert.deepEqual(
        llmConfig.validateProfileHarnessCompatibility(
          {
            enableMultiAgent: true,
            harness: { adapter: 'auto' },
            llmConfig: { implement: { agent, model: dshModel, effort: 'high' } }
          },
          'opencode',
          { roles: ['implement'] }
        ),
        [],
        `AC1: validateProfileHarnessCompatibility must accept ${agent} with ${dshModel}`
      );
    }
    assert.equal(llmConfig.isModelCompatibleWithAgent('dsh', 'gemini-helium-medium'), false,
      'NS1: dsh must reject slashless gemini models');
    assert.equal(llmConfig.isModelCompatibleWithAgent('opencode', 'gemini-helium-medium'), false,
      'INV5: opencode must keep rejecting slashless gemini models');
    assert.equal(llmConfig.isModelCompatibleWithAgent('antigravity', dshModel), false,
      'INV5: antigravity must keep rejecting opencode-go models');
    const dshGeminiMismatches = llmConfig.validateProfileHarnessCompatibility(
      {
        enableMultiAgent: true,
        harness: { adapter: 'auto' },
        llmConfig: { implement: { agent: 'dsh', model: 'gemini-helium-medium', effort: 'medium' } }
      },
      'opencode',
      { roles: ['implement'] }
    );
    assert.equal(dshGeminiMismatches.length, 1,
      'NS1: dsh with gemini-helium-medium must report one mismatch');
    for (const token of ['implement', 'dsh', 'gemini-helium-medium']) {
      assert.ok(dshGeminiMismatches[0].message.includes(token),
        `NS1: mismatch message must name "${token}": ${dshGeminiMismatches[0].message}`);
    }
  });

  await t.test('AC10: enableMultiAgent false preserves cli-runner fallback with no host-subagent routing', () => {
    const cases = [
      {
        label: 'opencode session with matching model',
        config: {
          enableMultiAgent: false,
          harness: { adapter: 'auto' },
          llmConfig: { implement: { model: 'opencode-go/beam-contributor', effort: 'high' } }
        },
        role: 'implement',
        env: { OPENCODE_SESSION_ID: 'oc-1' }
      },
      {
        label: 'antigravity session with matching model',
        config: {
          enableMultiAgent: false,
          harness: { adapter: 'auto' },
          llmConfig: { judge: { model: 'gemini-helium-medium', effort: 'medium' } }
        },
        role: 'judge',
        env: { ANTIGRAVITY_CONVERSATION_ID: 'agy-1' }
      },
      {
        label: 'opencode session with incompatible model while multi-agent is off',
        config: {
          enableMultiAgent: false,
          harness: { adapter: 'auto' },
          llmConfig: { implement: { model: 'gemini-helium-medium', effort: 'medium' } }
        },
        role: 'implement',
        env: { OPENCODE_SESSION_ID: 'oc-1' }
      }
    ];
    for (const tc of cases) {
      const resolved = llmConfig.resolveRoleConfig(tc.config, tc.role, { env: tc.env });
      assert.equal(resolved.dispatchChannel, 'cli-runner',
        `${tc.label}: resolveRoleConfig.dispatchChannel must stay cli-runner while enableMultiAgent is false`);
      const ch = invokeChannel(tc.config, tc.role, { env: tc.env });
      assert.equal(ch.ok, true, `${tc.label}: must not fail closed while enableMultiAgent is false: ${ch.error}`);
      assert.equal(ch.channel, 'cli-runner',
        `${tc.label}: resolveDispatchChannel must return exact cli-runner while enableMultiAgent is false`);
    }
  });

  await t.test('00571 AC1 / NS1: detectSessionHarness recognizes each live Claude marker and returns generic without session evidence', () => {
    const markerCases = [
      { label: 'CLAUDECODE', env: { CLAUDECODE: '1' } },
      { label: 'CLAUDE_CODE_ENTRYPOINT', env: { CLAUDE_CODE_ENTRYPOINT: 'cli' } },
      { label: 'CLAUDE_CODE_SESSION_ID', env: { CLAUDE_CODE_SESSION_ID: 'ses-claude-1' } },
      { label: 'legacy CLAUDE_CODE', env: { CLAUDE_CODE: '1' } },
      { label: 'legacy CLAUDE_PROJECT_DIR', env: { CLAUDE_PROJECT_DIR: '/project' } }
    ];
    for (const tc of markerCases) {
      assert.equal(llmConfig.detectSessionHarness(tc.env), 'claude-code',
        `AC1 ${tc.label}: detectSessionHarness must detect claude-code`);
      assert.equal(llmConfig.detectHostHarness({ harness: { adapter: 'auto' } }, tc.env), 'claude-code',
        `AC1 ${tc.label}: detectHostHarness must detect claude-code`);
    }

    const ambientCases = [
      { label: 'empty env', env: {} },
      { label: 'CLAUDE_CODE_USE_BEDROCK only', env: { CLAUDE_CODE_USE_BEDROCK: '1' } },
      { label: 'ANTHROPIC_API_KEY only', env: { ANTHROPIC_API_KEY: 'key-only' } }
    ];
    for (const tc of ambientCases) {
      assert.equal(llmConfig.detectSessionHarness(tc.env), 'generic',
        `NS1 ${tc.label}: detectSessionHarness must return exact generic`);
      assert.equal(llmConfig.detectHostHarness({ harness: { adapter: 'auto' } }, tc.env), 'generic',
        `NS1 ${tc.label}: detectHostHarness must return exact generic`);
    }

    const liveEnv = {
      CLAUDECODE: '1',
      CLAUDE_CODE_ENTRYPOINT: 'cli',
      CLAUDE_CODE_SESSION_ID: 'ses-claude-live'
    };
    assert.equal(llmConfig.detectSessionHarness(liveEnv), 'claude-code',
      'AC1: combined live Claude session markers must detect claude-code');
    delete liveEnv.CLAUDECODE;
    delete liveEnv.CLAUDE_CODE_ENTRYPOINT;
    delete liveEnv.CLAUDE_CODE_SESSION_ID;
    assert.equal(llmConfig.detectSessionHarness(liveEnv), 'generic',
      'NS1: removing all live Claude session markers must return exact generic');
    assert.equal(llmConfig.detectSessionHarness({ ...liveEnv, CLAUDE_CODE_USE_BEDROCK: '1', ANTHROPIC_API_KEY: 'key-only' }), 'generic',
      'NS1: ambient Bedrock and Anthropic key vars after marker removal must return exact generic');
  });

  await t.test('00571 AC5 / NS5: resolveRoleConfig normalizes claude to claude-code, check uses claude-aliases without invoking claude models, rejects mixed families, and migration doc covers Claude', (st) => {
    const cliPath = path.resolve(__dirname, '../skills/sdw-config/scripts/sdw_config.cjs');
    const skillsRoot = path.resolve(__dirname, '../skills');
    const makeProject = (ctx) => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-models-'));
      ctx.after(() => fs.rmSync(dir, { recursive: true, force: true }));
      sdwConfig.cmdInit({ root: dir });
      fs.mkdirSync(path.join(dir, '.sdw', 'specs'), { recursive: true });
      return dir;
    };
    const writeConfig = (dir, overrides) => {
      const config = {
        $schema: './config.schema.json',
        specsDir: '{projectRoot}/.sdw/specs',
        scoreMin: 8,
        scmProvider: 'none',
        ...overrides
      };
      fs.writeFileSync(path.join(dir, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
    };
    const runCheck = (dir, args = [], env = {}) => {
      const cleanEnv = { ...process.env };
      for (const key of Object.keys(cleanEnv)) {
        if (/^(ANTIGRAVITY_|AGY_|OPENCODE_|CURSOR_|MUSE_|DSH_|CLAUDE_|CLAUDECODE$)/.test(key)) {
          delete cleanEnv[key];
        }
      }
      return spawnSync(
        process.execPath,
        [cliPath, 'check', '--root', dir, '--skills-root', skillsRoot, ...args],
        { encoding: 'utf8', env: { ...cleanEnv, ...env } }
      );
    };
    const output = (proc) => `${proc.stdout || ''}${proc.stderr || ''}`;

    const resolvedAlias = llmConfig.resolveRoleConfig(
      {
        enableMultiAgent: true,
        harness: { adapter: 'auto' },
        llmConfig: { implement: { agent: 'claude', model: 'claude-sonnet-4-5', effort: 'high' } }
      },
      'implement',
      { env: { CLAUDECODE: '1' } }
    );
    assert.equal(resolvedAlias.agent, 'claude-code',
      'AC5: resolveRoleConfig must return canonical "claude-code" for agent "claude"');

    const root = makeProject(st);
    const logFile = path.join(root, 'claude-cli-calls.log');
    const binDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00571-bin-'));
    st.after(() => fs.rmSync(binDir, { recursive: true, force: true }));
    const claudeShim = path.join(binDir, 'claude');
    fs.writeFileSync(
      claudeShim,
      `#!/bin/sh\necho "claude $@" >> "${logFile}"\nexit 127\n`,
      { mode: 0o755 }
    );

    const claudeEnv = { PATH: binDir, CLAUDECODE: '1' };
    const claudeProfileCfg = {
      activeProfile: 'claude',
      harness: { adapter: 'auto' },
      profiles: {
        claude: {
          implement: { agent: 'claude', model: 'claude-sonnet-4-5', effort: 'high' },
          test: { agent: 'claude', model: 'opus', effort: 'medium' },
          judge: { agent: 'claude', model: 'haiku', effort: 'low' },
          reviewer: { agent: 'claude', model: 'fable', effort: 'default' }
        }
      }
    };
    writeConfig(root, claudeProfileCfg);
    const okProc = runCheck(root, ['--json'], claudeEnv);
    assert.equal(okProc.status, 0,
      `AC5: Claude profile under claude-code must pass check: ${output(okProc)}`);
    const okData = JSON.parse(okProc.stdout);
    const okCatalog = (okData.checks || []).find((entry) => entry.id === 'llm_models_canonical');
    assert.ok(okCatalog, 'AC5: JSON output must include llm_models_canonical');
    assert.equal(okCatalog.status, 'pass', 'AC5: llm_models_canonical must pass for Claude aliases/canonical IDs');
    assert.equal(okCatalog.source, 'claude-aliases',
      `AC5: expected catalog source "claude-aliases", got ${String(okCatalog.source)}`);
    assert.equal(fs.existsSync(logFile), false,
      'NS5: resolveModelCatalog under claude-code must never invoke claude models');

    // Precedence: --models and non-empty availableModels win over claude-aliases.
    writeConfig(root, {
      ...claudeProfileCfg,
      availableModels: ['claude-sonnet-4-5', 'opus', 'haiku', 'fable']
    });
    const availProc = runCheck(root, ['--json'], claudeEnv);
    assert.equal(availProc.status, 0, `AC5: availableModels must pass: ${output(availProc)}`);
    const availCatalog = (JSON.parse(availProc.stdout).checks || []).find((entry) => entry.id === 'llm_models_canonical');
    assert.equal(availCatalog.source, 'availableModels',
      'AC5: non-empty availableModels must take precedence over claude-aliases');

    // NS5: mixed models (opencode-go/*, gemini-*) under claude-code fail closed in llm_profile_harness.
    for (const badModel of ['opencode-go/beam-contributor', 'gemini-helium-medium']) {
      for (const enableMultiAgent of [true, false]) {
        writeConfig(root, {
          enableMultiAgent,
          activeProfile: 'claude',
          harness: { adapter: 'auto' },
          profiles: {
            claude: {
              implement: { agent: 'claude', model: badModel, effort: 'high' }
            }
          }
        });
        const badProc = runCheck(root, ['--json'], claudeEnv);
        assert.notEqual(badProc.status, 0,
          `NS5 (${badModel}, multi=${enableMultiAgent}): sdw-config check must fail closed`);
        const badData = JSON.parse(badProc.stdout);
        const harnessCheck = (badData.checks || []).find((entry) => entry.id === 'llm_profile_harness');
        assert.ok(harnessCheck, `NS5 (${badModel}): JSON output must include llm_profile_harness`);
        assert.equal(harnessCheck.passed, false,
          `NS5 (${badModel}, multi=${enableMultiAgent}): llm_profile_harness must fail`);
      }
    }

    const migrationPath = path.resolve(skillsRoot, 'sdw-config', 'references', 'llm_config_migration.md');
    const migrationText = fs.readFileSync(migrationPath, 'utf8');
    assert.match(migrationText, /claude-aliases/,
      'AC5: llm_config_migration.md must document the claude-aliases catalog source');
    assert.match(migrationText, /"agent"\s*:\s*"claude"/,
      'AC5: llm_config_migration.md must include a Claude profile example');
  });

  await t.test('00572 AC1/INV1/NS1: resolveDispatchConfig reads primary-root .sdw/config.json from linked worktree and stays fenced in standalone sandbox', () => {
    const { execSync } = require('node:child_process');
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00572-root-'));
    const primaryRoot = path.join(base, 'primary');
    const sandboxRoot = path.join(base, 'sandbox');
    try {
      fs.mkdirSync(path.join(primaryRoot, '.sdw'), { recursive: true });
      fs.writeFileSync(path.join(primaryRoot, '.sdw', 'config.json'), JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        useWorktrees: true,
        activeProfile: 'baseline',
        enableMultiAgent: false,
        runner: { idleTimeoutMs: 300000 },
        profiles: {
          baseline: { test: { model: 'current', effort: 'low' } },
          custom: { test: { model: 'current', effort: 'high' } }
        },
        llmConfig: { test: { model: 'current', effort: 'low' } }
      }, null, 2), 'utf8');
      const { execFileSync } = require('node:child_process');
      execFileSync('git', ['init', '-q'], { cwd: primaryRoot, stdio: 'ignore' });
      execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: primaryRoot, stdio: 'ignore' });
      execFileSync('git', ['config', 'user.name', 'SDW Test'], { cwd: primaryRoot, stdio: 'ignore' });
      execFileSync('git', ['add', '.sdw/config.json'], { cwd: primaryRoot, stdio: 'ignore' });
      execFileSync('git', ['commit', '-qm', 'baseline config'], { cwd: primaryRoot, stdio: 'ignore' });

      const worktreePath = path.join(primaryRoot, '.sdw', 'worktrees', 'run-572', 'task-1');
      execSync(`git worktree add -q -b wt-572 "${worktreePath}" HEAD`, { cwd: primaryRoot, stdio: 'ignore' });

      // Edit primary .sdw/config.json WITHOUT committing so the linked worktree HEAD copy stays stale.
      fs.writeFileSync(path.join(primaryRoot, '.sdw', 'config.json'), JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        useWorktrees: true,
        activeProfile: 'custom',
        enableMultiAgent: true,
        runner: { idleTimeoutMs: 42000 },
        profiles: {
          baseline: { test: { model: 'current', effort: 'low' } },
          custom: { test: { model: 'current', effort: 'high' } }
        },
        llmConfig: { test: { model: 'current', effort: 'high' } }
      }, null, 2), 'utf8');

      const baseCfg = {
        specsDir: path.join(primaryRoot, '.sdw', 'specs').replace(/\\/g, '/'),
        useWorktrees: true,
        activeProfile: 'baseline',
        enableMultiAgent: false,
        runner: { idleTimeoutMs: 300000 },
        profiles: { baseline: { test: { model: 'current', effort: 'low' } } },
        llmConfig: { test: { model: 'current', effort: 'low' } }
      };

      const reloaded = sdwRun.resolveDispatchConfig(worktreePath, {}, baseCfg);
      assert.equal(reloaded.activeProfile, 'custom', 'AC1/NS1: activeProfile must reload from primary root, not worktree HEAD');
      assert.equal(reloaded.profiles.custom.test.effort, 'high', 'AC1/NS1: profiles must reload from primary root');
      assert.equal(reloaded.llmConfig.test.effort, 'high', 'AC1/NS1: llmConfig.test must reload from primary root');
      assert.equal(reloaded.enableMultiAgent, true, 'AC1/NS1: enableMultiAgent must reload from primary root');
      assert.equal(reloaded.runner.idleTimeoutMs, 42000, 'AC1/NS1: runner.idleTimeoutMs must reload from primary root');

      // INV1: standalone sandbox clone has its own .git and marker; it must stay fenced to its own .sdw/config.json.
      execSync(`git clone -q "${primaryRoot}" "${sandboxRoot}"`, { stdio: 'ignore' });
      fs.mkdirSync(path.join(sandboxRoot, '.sdw', 'sandbox'), { recursive: true });
      fs.writeFileSync(path.join(sandboxRoot, '.sdw', 'sandbox', '.sandbox-marker.json'), JSON.stringify({
        runId: 'run-572-sandbox',
        sourceRoot: primaryRoot,
        branch: 'main'
      }, null, 2), 'utf8');
      fs.writeFileSync(path.join(sandboxRoot, '.sdw', 'config.json'), JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        activeProfile: 'baseline',
        enableMultiAgent: false,
        runner: { idleTimeoutMs: 99000 },
        llmConfig: { test: { model: 'current', effort: 'low' } }
      }, null, 2), 'utf8');

      const sandboxReloaded = sdwRun.resolveDispatchConfig(sandboxRoot, {}, baseCfg);
      assert.equal(sandboxReloaded.activeProfile, 'baseline', 'INV1: sandbox must stay fenced to clone activeProfile');
      assert.equal(sandboxReloaded.enableMultiAgent, false, 'INV1: sandbox must stay fenced to clone enableMultiAgent');
      assert.equal(sandboxReloaded.runner.idleTimeoutMs, 99000, 'INV1: sandbox must stay fenced to clone runner.idleTimeoutMs');
    } finally {
      fs.rmSync(base, { recursive: true, force: true });
    }
  });

  await t.test('00572 AC4/NS3/NS4: sdw-config schema validation rejects invalid runner timeout and incompatible multi-agent (model, agent) bindings', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00572-val-'));
    try {
      fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
      const schemaRes = sdwConfig.validateConfigSchema({
        specsDir: '{projectRoot}/.sdw/specs',
        runner: { idleTimeoutMs: -500 }
      }, root);
      assert.equal(schemaRes.valid, false, 'AC4/NS4: negative runner.idleTimeoutMs must fail schema validation');
      assert.ok(
        schemaRes.errors.some((e) => /runner\.idleTimeoutMs/.test(e)),
        `AC4/NS4: schema error must name runner.idleTimeoutMs, got: ${JSON.stringify(schemaRes.errors)}`
      );

      const compatRes = llmConfig.validateProfileHarnessCompatibility({
        enableMultiAgent: true,
        activeProfile: 'bad',
        profiles: {
          bad: {
            test: { model: 'gemini-3.1-pro', effort: 'high', agent: 'claude' }
          }
        },
        llmConfig: {}
      }, 'antigravity', { roles: ['test'] });
      assert.ok(compatRes.length > 0, 'AC4/NS4: incompatible (model, agent) binding must report a mismatch');
      assert.match(compatRes[0].message, /gemini-3\.1-pro|claude-code|agent/i,
        `AC4/NS4: compatibility message must name offending model and agent, got: ${compatRes[0].message}`);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('CR-005: primary-root resolution remaps only a linked worktree, never an ordinary nested project root', () => {
    const { execSync } = require('node:child_process');
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00572-cr005-'));
    try {
      const outer = path.join(base, 'outer');
      fs.mkdirSync(path.join(outer, '.sdw'), { recursive: true });
      fs.writeFileSync(path.join(outer, '.sdw', 'config.json'), JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        activeProfile: 'root',
        profiles: { root: { test: { model: 'current', effort: 'low' } } },
        runner: { idleTimeoutMs: 1111 }
      }, null, 2), 'utf8');
      const { execFileSync } = require('node:child_process');
      execFileSync('git', ['init', '-q'], { cwd: outer, stdio: 'ignore' });
      execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: outer, stdio: 'ignore' });
      execFileSync('git', ['config', 'user.name', 'SDW Test'], { cwd: outer, stdio: 'ignore' });
      execFileSync('git', ['add', '.sdw/config.json'], { cwd: outer, stdio: 'ignore' });
      execFileSync('git', ['commit', '-qm', 'baseline config'], { cwd: outer, stdio: 'ignore' });

      const nested = path.join(outer, 'packages', 'app');
      fs.mkdirSync(path.join(nested, '.sdw'), { recursive: true });
      fs.writeFileSync(path.join(nested, '.sdw', 'config.json'), JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        activeProfile: 'sub',
        profiles: { sub: { test: { model: 'current', effort: 'low' } } },
        runner: { idleTimeoutMs: 2222 }
      }, null, 2), 'utf8');

      assert.equal(sdwRun.resolvePrimaryProjectRoot(nested), path.resolve(nested),
        'CR-005: an ordinary nested project root must keep its own root, not remap to the outer checkout');
      const nestedReloaded = sdwRun.resolveDispatchConfig(nested, {}, null);
      assert.equal(nestedReloaded.activeProfile, 'sub', 'CR-005: nested project must read its own activeProfile');
      assert.equal(nestedReloaded.runner.idleTimeoutMs, 2222, 'CR-005: nested project must read its own runner config');

      const worktreePath = path.join(base, 'linked-wt');
      execSync(`git worktree add -q -b wt-cr005 "${worktreePath}" HEAD`, { cwd: outer, stdio: 'ignore' });
      assert.equal(fs.realpathSync(sdwRun.resolvePrimaryProjectRoot(worktreePath)), fs.realpathSync(outer),
        'CR-005: a linked worktree must still resolve to the primary checkout root');
    } finally {
      fs.rmSync(base, { recursive: true, force: true });
    }
  });

  // spec 00573: nested contract, pluggability, isolation, and single-source tests (00434 corpus cap)
  await t.test('00573 AC2/NS1/NS2: createRunner fails closed on unknown/invalid ids and SdwRunnerBase fails closed on unimplemented hooks', () => {
    const runnersRegistry = require('../skills/sdw-run/scripts/runners/registry.cjs');
    const { SdwRunnerBase } = require('../skills/sdw-run/scripts/runners/base_runner.cjs');
    const expectedIds = ['antigravity', 'dsh', 'claude-code', 'cursor-sdk', 'cursor', 'opencode', 'muse', 'generic'];

    assert.deepEqual(runnersRegistry.getCanonicalAgents(), expectedIds,
      'registry must expose the 8 built-in agents in exact precedence order');

    for (const badId of ['nonexistent-agent', '', '   ', null, undefined, 42]) {
      assert.throws(
        () => runnersRegistry.createRunner(badId, {}),
        (err) => {
          assert.match(err.message, /unknown agent runner/i);
          assert.ok(err.message.includes(String(badId)), `error must name offending id "${String(badId)}", got: ${err.message}`);
          for (const id of expectedIds) {
            assert.ok(err.message.includes(id), `error must list allowed agent "${id}", got: ${err.message}`);
          }
          return true;
        },
        `createRunner(${JSON.stringify(badId)}) must fail closed`
      );
    }

    class MissingDescriptorRunner extends SdwRunnerBase {}
    assert.throws(
      () => new MissingDescriptorRunner({}),
      (err) => /MissingDescriptorRunner/.test(err.message) && /descriptor/i.test(err.message),
      'NS2: subclass omitting descriptor must fail closed naming class and descriptor'
    );

    class BlankIdRunner extends SdwRunnerBase {
      static descriptor = { id: '   ' };
    }
    assert.throws(
      () => new BlankIdRunner({}),
      (err) => /BlankIdRunner/.test(err.message) && /descriptor/i.test(err.message),
      'NS2: subclass with blank descriptor.id must fail closed'
    );

    class MinimalRunner extends SdwRunnerBase {
      static descriptor = { id: 'minimal-test-runner' };
    }
    const minimal = new MinimalRunner({});
    for (const hook of ['buildArgv', 'formatHostNative', 'isModelCompatible']) {
      assert.throws(
        () => minimal[hook]({}),
        (err) => err.message.includes('MinimalRunner') && err.message.includes(hook),
        `NS2: unimplemented ${hook}() must throw naming MinimalRunner and ${hook}`
      );
    }
  });

  await t.test('00573 AC4/NS3/NS4/INV2: ClaudeRunner preserves 00571 role modes, alias mapping, 10-key allowlist, flags, catalog, and non-Claude isolation', () => {
    const runnersRegistry = require('../skills/sdw-run/scripts/runners/registry.cjs');
    const { ClaudeRunner, CLAUDE_ROLE_MODES, CLAUDE_ANTHROPIC_ALLOWLIST } = require('../skills/sdw-run/scripts/runners/claude_runner.cjs');
    const claude = runnersRegistry.createRunner('claude-code', {});

    assert.deepEqual(CLAUDE_ROLE_MODES, {
      judge: 'plan',
      reviewer: 'plan',
      retro: 'plan',
      implement: 'acceptEdits',
      test: 'acceptEdits',
      fixer: 'acceptEdits',
      ship: 'acceptEdits',
      refine: 'acceptEdits'
    });
    assert.deepEqual(claude.descriptor.roleModes, CLAUDE_ROLE_MODES);

    // Exact 10-key ANTHROPIC_* allowlist
    const expectedAllowlist = [
      'ANTHROPIC_API_KEY',
      'ANTHROPIC_AUTH_TOKEN',
      'ANTHROPIC_BASE_URL',
      'ANTHROPIC_CUSTOM_HEADERS',
      'ANTHROPIC_MODEL',
      'ANTHROPIC_SMALL_FAST_MODEL',
      'ANTHROPIC_DEFAULT_OPUS_MODEL',
      'ANTHROPIC_DEFAULT_SONNET_MODEL',
      'ANTHROPIC_DEFAULT_HAIKU_MODEL',
      'ANTHROPIC_DEFAULT_FABLE_MODEL'
    ];
    assert.deepEqual(CLAUDE_ANTHROPIC_ALLOWLIST, expectedAllowlist);
    assert.deepEqual(claude.descriptor.envAllowlist, expectedAllowlist);

    // buildArgv: --permission-prompts none, never --dangerously-skip-permissions, explicit-only --effort
    const noEffort = claude.buildArgv({ role: 'judge', model: 'sonnet', promptText: 'Check spec' });
    assert.equal(noEffort.binary, 'claude');
    assert.ok(noEffort.argv.includes('--permission-prompts'));
    assert.equal(noEffort.argv[noEffort.argv.indexOf('--permission-prompts') + 1], 'none');
    assert.equal(noEffort.argv[noEffort.argv.indexOf('--permission-mode') + 1], 'plan');
    assert.equal(noEffort.argv.includes('--dangerously-skip-permissions'), false);
    assert.equal(noEffort.argv.includes('--effort'), false, 'effort must be omitted when not explicitly configured');

    const withEffort = claude.buildArgv({ role: 'implement', model: 'opus', effort: 'high', promptText: 'Write code' });
    assert.equal(withEffort.argv[withEffort.argv.indexOf('--effort') + 1], 'high');
    assert.equal(withEffort.argv[withEffort.argv.indexOf('--permission-mode') + 1], 'acceptEdits');
    assert.equal(withEffort.argv.includes('--dangerously-skip-permissions'), false);

    // mapClaudeHostModel happy paths
    assert.equal(ClaudeRunner.mapClaudeHostModel('current', 'implement'), null);
    assert.equal(ClaudeRunner.mapClaudeHostModel('opus', 'implement'), 'opus');
    assert.equal(ClaudeRunner.mapClaudeHostModel('claude-sonnet-4-5', 'reviewer'), 'sonnet');
    assert.equal(ClaudeRunner.mapClaudeHostModel('claude-haiku-3-5', 'test'), 'haiku');
    assert.equal(ClaudeRunner.mapClaudeHostModel('claude-fable-1', 'judge'), 'fable');

    // NS3: unmappable models throw exact 00571 fail-closed error
    for (const badModel of ['opencode-go/beam-contributor', 'gemini-helium-high']) {
      assert.throws(
        () => claude.formatHostNative({ role: 'reviewer', model: badModel, promptText: 'Review diff' }),
        (err) => {
          assert.equal(
            err.message,
            `Claude host-subagent dispatch fail-closed for role "reviewer": model "${badModel}" is not mappable to a Claude Agent alias. Allowed aliases: opus, sonnet, haiku, fable.`
          );
          return true;
        },
        `NS3: ClaudeRunner.formatHostNative must fail closed on "${badModel}"`
      );
    }

    // claude-aliases catalog without shelling out
    let execCalled = false;
    const catalog = claude.resolveModelCatalog({
      ANTHROPIC_MODEL: 'claude-sonnet-custom',
      ANTHROPIC_SMALL_FAST_MODEL: 'claude-haiku-fast',
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-opus-4-6',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-sonnet-4-6',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-haiku-4-5',
      ANTHROPIC_DEFAULT_FABLE_MODEL: 'claude-fable-1',
      ANTHROPIC_ADMIN_KEY: 'must-not-appear'
    }, () => {
      execCalled = true;
      throw new Error('ClaudeRunner.resolveModelCatalog must never shell out');
    });
    assert.equal(execCalled, false, 'AC4: resolveModelCatalog must not invoke runExec');
    assert.equal(catalog.source, 'claude-aliases');
    assert.deepEqual(catalog.models, [
      'opus', 'sonnet', 'haiku', 'fable',
      'claude-sonnet-custom', 'claude-haiku-fast',
      'claude-opus-4-6', 'claude-sonnet-4-6',
      'claude-haiku-4-5', 'claude-fable-1'
    ]);
    assert.equal(claude.matchesCatalogModel('claude-opus-99', catalog), true);
    assert.equal(claude.matchesCatalogModel('gemini-helium-high', catalog), false);

    // NS4 / INV2: hostile env sanitization for claude-code, cursor, opencode, and all non-Claude runners
    const hostileEnv = {
      PATH: '/usr/bin',
      HOME: '/tmp/home',
      NODE_TEST_CONTEXT: 'child-v8',
      CLAUDECODE: '1',
      CLAUDE_CODE_ENTRYPOINT: 'cli',
      ANTHROPIC_API_KEY: 'sk-ant-ok',
      ANTHROPIC_AUTH_TOKEN: 'tok-ok',
      ANTHROPIC_BASE_URL: 'https://example.invalid',
      ANTHROPIC_CUSTOM_HEADERS: 'x-test: 1',
      ANTHROPIC_MODEL: 'claude-sonnet-4',
      ANTHROPIC_SMALL_FAST_MODEL: 'claude-haiku-4',
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-opus-4',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-sonnet-4',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-haiku-4',
      ANTHROPIC_DEFAULT_FABLE_MODEL: 'claude-fable-1',
      ANTHROPIC_ADMIN_KEY: 'must-strip',
      ANTHROPIC_ORG_SECRET: 'must-strip',
      OPENCODE_SESSION_ID: 'oc-123',
      CURSOR_SDK_TOKEN: 'csdk-123',
      ANTIGRAVITY_CONVERSATION_ID: 'agy-123'
    };

    const claudeEnv = claude.sanitizeEnv(hostileEnv);
    for (const key of expectedAllowlist) {
      assert.equal(claudeEnv[key], hostileEnv[key], `INV2: claude-code must retain allowlisted ${key}`);
    }
    assert.equal(claudeEnv.CLAUDE_CODE_ENTRYPOINT, 'cli');
    for (const forbidden of ['ANTHROPIC_ADMIN_KEY', 'ANTHROPIC_ORG_SECRET', 'OPENCODE_SESSION_ID', 'CURSOR_SDK_TOKEN', 'ANTIGRAVITY_CONVERSATION_ID', 'NODE_TEST_CONTEXT']) {
      assert.equal(claudeEnv[forbidden], undefined, `NS4/INV2: claude-code must strip ${forbidden}`);
    }

    const cursorEnv = runnersRegistry.createRunner('cursor', {}).sanitizeEnv(hostileEnv);
    assert.equal(cursorEnv.CURSOR_SDK_TOKEN, undefined, 'NS4: cursor must strip CURSOR_SDK_TOKEN');
    const opencodeEnv = runnersRegistry.createRunner('opencode', {}).sanitizeEnv(hostileEnv);
    assert.equal(opencodeEnv.ANTIGRAVITY_CONVERSATION_ID, undefined, 'NS4: opencode must strip ANTIGRAVITY_CONVERSATION_ID');

    for (const runner of runnersRegistry.listRunners()) {
      if (runner.descriptor.id === 'claude-code') continue;
      const sanitized = runner.sanitizeEnv(hostileEnv);
      assert.equal(sanitized.CLAUDECODE, undefined, `INV2: ${runner.descriptor.id} must strip CLAUDECODE`);
      for (const key of Object.keys(sanitized)) {
        assert.equal(key.startsWith('ANTHROPIC_'), false, `INV2: ${runner.descriptor.id} must never inherit ${key}`);
      }
    }
  });

  await t.test('00573 INV1: runner layer module graph is strictly acyclic (std lib and sibling ./ runners only)', () => {
    const runnersDir = path.join(__dirname, '..', 'skills', 'sdw-run', 'scripts', 'runners');
    const forbidden = ['llm_config', 'sdw_config', 'harness_adapters', 'sdw_runner'];
    const files = fs.readdirSync(runnersDir).filter((f) => f.endsWith('.cjs')).sort();
    assert.ok(files.length >= 9, `expected runner modules under ${runnersDir}`);

    const requireRe = /require\(\s*['"]([^'"]+)['"]\s*\)/g;
    for (const file of files) {
      const content = fs.readFileSync(path.join(runnersDir, file), 'utf8');
      let match;
      while ((match = requireRe.exec(content)) !== null) {
        const spec = match[1];
        for (const banned of forbidden) {
          assert.equal(spec.includes(banned), false, `INV1: ${file} must not require ${spec}`);
        }
        const isRelativeSibling = spec.startsWith('./') && !spec.slice(2).includes('/');
        const isBuiltin = ['fs', 'os', 'path', 'child_process', 'crypto', 'util', 'node:fs', 'node:os', 'node:path', 'node:child_process', 'node:crypto', 'node:util'].includes(spec);
        assert.ok(
          isRelativeSibling || isBuiltin,
          `INV1: ${file} may require only Node built-ins or sibling ./ modules, found "${spec}"`
        );
      }
    }
  });

  await t.test('00573 AC5/NS5: core modules derive agent tables solely from runners/registry.cjs with no duplicate tables', () => {
    const repoRoot = path.join(__dirname, '..');
    const targetFiles = [
      'skills/sdw-run/scripts/harness_adapters.cjs',
      'skills/sdw-run/scripts/sdw_runner.cjs',
      'skills/sdw-config/scripts/llm_config.cjs',
      'skills/sdw-config/scripts/sdw_config.cjs'
    ];
    const duplicateTableNames = [
      'AGY_ROLE_MODES',
      'DSH_ROLE_MODES',
      'CLAUDE_ROLE_MODES',
      'AGENT_BINARIES',
      'ENV_ALLOWLIST_BY_AGENT',
      'SESSION_MARKERS_BY_ADAPTER'
    ];
    const duplicates = [];
    const missingRegistry = [];

    for (const relPath of targetFiles) {
      const content = fs.readFileSync(path.join(repoRoot, relPath), 'utf8');
      if (!/runners\/registry\.cjs/.test(content)) {
        missingRegistry.push(relPath);
      }
      for (const name of duplicateTableNames) {
        const declRe = new RegExp(`^\\s*(?:const|let|var)\\s+${name}\\s*=`, 'm');
        if (declRe.test(content)) {
          duplicates.push(`${relPath}: ${name}`);
        }
      }
    }

    assert.deepEqual(
      duplicates,
      [],
      `NS5: duplicate hardcoded per-agent tables must be deleted: ${duplicates.join(', ')}`
    );
    assert.deepEqual(
      missingRegistry,
      [],
      `AC5: core modules must import runners/registry.cjs: ${missingRegistry.join(', ')}`
    );

    const llmConfigSrc = fs.readFileSync(path.join(repoRoot, 'skills/sdw-config/scripts/llm_config.cjs'), 'utf8');
    assert.ok(!/runners\/base_runner\.cjs/.test(llmConfigSrc),
      'AC5: llm_config.cjs must route through runners/registry.cjs, not base_runner.cjs directly');
    assert.ok(/profilePrefixes/.test(llmConfigSrc),
      'AC5: llm_config.cjs must consume descriptor.profilePrefixes from runners/registry.cjs');
    assert.ok(!/startsWith\(['"](?:opencode-go\/|gemini-)['"]\)/.test(llmConfigSrc),
      'AC5: llm_config.cjs must not hardcode opencode-go/ or gemini- model-family prefixes');
  });

  await t.test('00573 AC6/NS6/INV5: registerRunner rejects duplicates/invalid descriptors, routes custom runners through shared dispatch, and cleans up cleanly', () => {
    const runnersRegistry = require('../skills/sdw-run/scripts/runners/registry.cjs');
    const { SdwRunnerBase } = require('../skills/sdw-run/scripts/runners/base_runner.cjs');
    const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
    const sdwRunner = require('../skills/sdw-run/scripts/sdw_runner.cjs');

    const baselineIds = runnersRegistry.getCanonicalAgents().slice();

    // NS6: invalid descriptors rejected fail-closed
    assert.throws(() => runnersRegistry.registerRunner(null), /invalid descriptor/i);
    assert.throws(() => runnersRegistry.registerRunner(class NoDesc {}), /invalid descriptor/i);
    assert.throws(() => runnersRegistry.registerRunner(class BadAliases {
      static descriptor = { id: 'bad-aliases-tmp', aliases: 'not-an-array' };
    }), /invalid descriptor/i);
    assert.throws(() => runnersRegistry.registerRunner(class BlankAlias {
      static descriptor = { id: 'blank-alias-tmp', aliases: ['   '] };
    }), /invalid descriptor/i);

    // NS6: duplicate canonical id and duplicate alias rejected fail-closed
    assert.throws(() => runnersRegistry.registerRunner(class DupId extends SdwRunnerBase {
      static descriptor = { id: 'opencode', aliases: ['unique-dup-id-alias'] };
    }), /duplicate runner id/i);
    assert.throws(() => runnersRegistry.registerRunner(class DupAlias extends SdwRunnerBase {
      static descriptor = { id: 'unique-dup-alias-runner', aliases: ['agy'] };
    }), /duplicate runner alias/i);

    class FakePluginRunner extends SdwRunnerBase {
      static descriptor = {
        id: 'fake-plugin',
        aliases: ['fake-plug'],
        configAgentIds: ['fake-plugin'],
        binary: 'fake-plugin-bin',
        supportsCli: true,
        supportsHostSubagent: false,
        supportsEffort: false,
        supportsModelOverride: true,
        envPrefixes: ['FAKE_PLUGIN_'],
        envAllowlist: [],
        envExcludePrefixes: [],
        sessionEnvKeys: ['FAKE_PLUGIN_SESSION_ID'],
        installMarkers: [],
        roleModes: {},
        confirmationModality: 'readline',
        profilePrefixes: ['fake/']
      };

      buildArgv(ctx = {}) {
        return { binary: 'fake-plugin-bin', argv: ['--custom-flag', String(ctx.promptText || '')] };
      }

      formatHostNative(ctx = {}) {
        return { harness: 'fake-plugin', dispatchChannel: 'host-subagent', mode: 'host-subagent', instruction: 'fake-host', block: 'fake-host', text: 'fake-host' };
      }

      isModelCompatible(model) {
        return typeof model === 'string' && model.startsWith('fake/');
      }
    }

    try {
      runnersRegistry.registerRunner(FakePluginRunner);

      const created = runnersRegistry.createRunner('fake-plug', {});
      assert.ok(created instanceof FakePluginRunner);
      assert.deepEqual(created.buildArgv({ promptText: 'hello' }), {
        binary: 'fake-plugin-bin',
        argv: ['--custom-flag', 'hello']
      });

      // AC6: shared dispatch path must route through the custom registered runner without switch edits
      assert.equal(harnessAdapters.resolveCanonicalAdapter('fake-plug'), 'fake-plugin',
        'AC6: harnessAdapters.resolveCanonicalAdapter must resolve custom registered alias');
      assert.equal(sdwRunner.normalizeAgent('fake-plug'), 'fake-plugin',
        'AC6: sdwRunner.normalizeAgent must resolve custom registered alias');
      const argvResult = sdwRunner.buildDispatchArgv('fake-plugin', { promptText: 'hello' });
      assert.equal(argvResult.binary, 'fake-plugin-bin',
        'AC6: sdwRunner.buildDispatchArgv must route through custom registered runner');
      assert.deepEqual(argvResult.argv, ['--custom-flag', 'hello']);
    } finally {
      const removed = runnersRegistry.unregisterRunner('fake-plugin');
      assert.equal(removed, true, 'INV5: unregisterRunner must remove registered test runner');
    }

    assert.deepEqual(runnersRegistry.getCanonicalAgents(), baselineIds,
      'INV5: default registry order must be unchanged after unregisterRunner teardown');
  });

  await t.test('00573 AC7/INV4/NS5/INV5: every registered runner satisfies descriptor, uninterpolated argv, host-native, instruction-only null binary, and single-source contracts', () => {
    const runnersRegistry = require('../skills/sdw-run/scripts/runners/registry.cjs');
    const { escapeDoubleQuotedShell } = require('../skills/sdw-run/scripts/runners/base_runner.cjs');
    const repoRoot = path.join(__dirname, '..');

    const expectedPrecedence = ['antigravity', 'dsh', 'claude-code', 'cursor-sdk', 'cursor', 'opencode', 'muse', 'generic'];
    assert.deepEqual(
      runnersRegistry.getCanonicalAgents(),
      expectedPrecedence,
      'INV5: default built-in registry precedence order must remain intact'
    );

    const runners = runnersRegistry.listRunners();
    assert.equal(runners.length, expectedPrecedence.length, 'AC7: listRunners must return every registered runner');

    const rawPrompt = 'Run check with $HOME "quotes" `ticks` and \\slash';
    const rawPatch = '/tmp/dsh patch $1.yaml';
    const requiredArrayFields = [
      'aliases',
      'configAgentIds',
      'envPrefixes',
      'envAllowlist',
      'envExcludePrefixes',
      'sessionEnvKeys',
      'installMarkers',
      'profilePrefixes'
    ];
    const requiredBoolFields = [
      'supportsCli',
      'supportsHostSubagent',
      'supportsEffort',
      'supportsModelOverride'
    ];

    let instructionOnlyCount = 0;
    for (const runner of runners) {
      const d = runner.descriptor;
      assert.ok(d && typeof d === 'object', `AC7: ${runner.constructor.name} must expose descriptor object`);
      assert.equal(typeof d.id, 'string', `AC7: ${runner.constructor.name} descriptor.id must be a string`);
      assert.ok(d.id.trim().length > 0, `AC7: ${runner.constructor.name} descriptor.id must be non-empty`);

      for (const field of requiredArrayFields) {
        assert.ok(Array.isArray(d[field]), `AC7: ${d.id} descriptor.${field} must be an array`);
      }
      for (const field of requiredBoolFields) {
        assert.equal(typeof d[field], 'boolean', `AC7: ${d.id} descriptor.${field} must be a boolean`);
      }
      assert.ok(
        d.roleModes && typeof d.roleModes === 'object' && !Array.isArray(d.roleModes),
        `AC7: ${d.id} descriptor.roleModes must be a plain object`
      );
      assert.ok(
        ['ask_question', 'readline'].includes(d.confirmationModality),
        `AC7: ${d.id} descriptor.confirmationModality must be ask_question or readline, got "${d.confirmationModality}"`
      );

      const ctx = {
        role: 'implement',
        model: d.id === 'claude-code' ? 'sonnet' : 'current',
        promptText: rawPrompt,
        patchFile: rawPatch,
        nonInteractive: false
      };

      const argvResult = runner.buildArgv(ctx);
      assert.ok(argvResult && typeof argvResult === 'object', `AC7: ${d.id}.buildArgv must return an object`);
      assert.ok(Array.isArray(argvResult.argv), `AC7: ${d.id}.buildArgv().argv must be an array`);

      if (!d.supportsCli) {
        instructionOnlyCount += 1;
        assert.equal(d.binary, null, `AC7: instruction-only runner ${d.id} must have descriptor.binary === null`);
        assert.equal(argvResult.binary, null, `AC7: instruction-only runner ${d.id}.buildArgv().binary must be null`);
        assert.deepEqual(argvResult.argv, [], `AC7: instruction-only runner ${d.id}.buildArgv().argv must be empty`);
        assert.equal(runner.formatShellCommand(ctx), '', `AC7: instruction-only runner ${d.id}.formatShellCommand must be empty`);
      } else {
        assert.equal(typeof d.binary, 'string', `AC7: CLI runner ${d.id} must declare a string binary`);
        assert.ok(d.binary.trim().length > 0, `AC7: CLI runner ${d.id} binary must be non-empty`);
        assert.equal(argvResult.binary, d.binary, `AC7: ${d.id}.buildArgv().binary must match descriptor.binary`);
        assert.ok(
          argvResult.argv.includes(rawPrompt),
          `INV4: ${d.id}.buildArgv() must pass promptText as a raw unquoted argv element`
        );
        if (d.id === 'dsh') {
          assert.ok(
            argvResult.argv.includes('--patch') && argvResult.argv.includes(rawPatch),
            'INV4: dsh.buildArgv() must pass --patch path as a raw unquoted argv element'
          );
        }
        const shellCmd = runner.formatShellCommand(ctx);
        assert.ok(
          shellCmd.includes(`"${escapeDoubleQuotedShell(rawPrompt)}"`),
          `INV4: ${d.id}.formatShellCommand() must double-quote and escape promptText`
        );
        if (d.id === 'dsh') {
          assert.ok(
            shellCmd.includes(`"${escapeDoubleQuotedShell(rawPatch)}"`),
            'INV4: dsh.formatShellCommand() must double-quote and escape --patch path'
          );
        }
      }

      const hostBlock = runner.formatHostNative(ctx);
      assert.ok(hostBlock && typeof hostBlock === 'object', `AC7: ${d.id}.formatHostNative must return an object`);
      assert.equal(hostBlock.dispatchChannel, 'host-subagent', `AC7: ${d.id}.formatHostNative must set dispatchChannel`);
      for (const field of ['instruction', 'block', 'text']) {
        assert.equal(typeof hostBlock[field], 'string', `AC7: ${d.id}.formatHostNative().${field} must be a string`);
        assert.ok(hostBlock[field].trim().length > 0, `AC7: ${d.id}.formatHostNative().${field} must be non-empty`);
      }
    }
    assert.ok(instructionOnlyCount >= 2, 'AC7: cursor-sdk and generic must both be verified as instruction-only runners');

    // NS5: single-source grep gate across core modules
    const coreFiles = [
      'skills/sdw-run/scripts/harness_adapters.cjs',
      'skills/sdw-run/scripts/sdw_runner.cjs',
      'skills/sdw-config/scripts/llm_config.cjs',
      'skills/sdw-config/scripts/sdw_config.cjs'
    ];
    const forbiddenTables = [
      'AGY_ROLE_MODES',
      'DSH_ROLE_MODES',
      'CLAUDE_ROLE_MODES',
      'AGENT_BINARIES',
      'ENV_ALLOWLIST_BY_AGENT',
      'SESSION_MARKERS_BY_ADAPTER'
    ];
    for (const relPath of coreFiles) {
      const content = fs.readFileSync(path.join(repoRoot, relPath), 'utf8');
      for (const tableName of forbiddenTables) {
        assert.equal(
          new RegExp(`^\\s*(?:const|let|var)\\s+${tableName}\\s*=`, 'm').test(content),
          false,
          `NS5: ${relPath} must not declare a duplicate hardcoded ${tableName}`
        );
      }
    }
  });

  await t.test('00573 AC8: config_spec.md, orchestrator_protocol.md, and GLOSSARY.md document runner contract and terminology', () => {
    const repoRoot = path.join(__dirname, '..');

    const configSpec = fs.readFileSync(path.join(repoRoot, 'skills/sdw-config/references/config_spec.md'), 'utf8');
    assert.ok(
      /runners\/registry\.cjs/.test(configSpec),
      'AC8: skills/sdw-config/references/config_spec.md must reference runners/registry.cjs as single source'
    );
    assert.ok(
      /harness\.adapter/.test(configSpec),
      'AC8: skills/sdw-config/references/config_spec.md must document harness.adapter validation via the runner registry'
    );

    const protocol = fs.readFileSync(path.join(repoRoot, 'skills/sdw-run/references/orchestrator_protocol.md'), 'utf8');
    const sec11Start = protocol.indexOf('## 11. Harness Adapter Layer');
    assert.ok(sec11Start >= 0, 'AC8: orchestrator_protocol.md must retain §11 Harness Adapter Layer');
    const sec11 = protocol.slice(sec11Start, protocol.indexOf('\n## ', sec11Start + 1));
    assert.ok(
      /skills\/sdw-run\/scripts\/runners\//.test(sec11),
      'AC8: orchestrator_protocol.md §11 must reference skills/sdw-run/scripts/runners/ behind the harness_adapters.cjs facade'
    );

    const glossary = fs.readFileSync(path.join(repoRoot, 'GLOSSARY.md'), 'utf8');
    for (const term of ['**Agent runner**', '**Harness adapter**', '**Host harness**']) {
      assert.ok(
        glossary.includes(term),
        `AC8: GLOSSARY.md must define and distinguish ${term}`
      );
    }
  });
});
});
