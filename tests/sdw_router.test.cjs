'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const sdwRouter = require('../skills/sdw-router/scripts/sdw_router.cjs');

test('AC1 & AC2: Autoloaded Router & Minimal Context Budget (SKILL.md <= 150 lines)', async (t) => {
  const skillPath = path.resolve(__dirname, '../skills/sdw-router/SKILL.md');
  assert.ok(fs.existsSync(skillPath), 'SKILL.md exists in skills/sdw-router/');

  const content = fs.readFileSync(skillPath, 'utf8');
  const lines = content.split(/\r?\n/);
  assert.ok(lines.length <= 150, `SKILL.md must be <= 150 lines for minimal context budget. Current: ${lines.length}`);

  // Announcement heading
  assert.ok(content.includes('> When this skill is loaded, output "sdw-router loaded."'), 'Contains required load announcement');

  // Frontmatter
  const meta = sdwRouter.parseFrontmatter(content);
  assert.equal(meta.name, 'sdw-router');
  assert.equal(meta.version, undefined, 'Skill frontmatter must not hardcode a version');
  assert.ok(Array.isArray(meta.invocation_names));
  assert.ok(meta.invocation_names.includes('sdw-router'));
  assert.ok(meta.invocation_names.includes('router'));

  // The router resolves the product version from package.json for canonical skills
  const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../package.json'), 'utf8'));
  const scanned = sdwRouter.scanSkills({ root: path.resolve(__dirname, '..'), homeDir: null });
  const routerSkill = scanned.find(skill => skill.name === 'sdw-router');
  assert.equal(routerSkill.version, pkg.version, 'Canonical skill version must resolve from package.json');

  await t.test('00456 AC1: sdw-watch-verify ships as a canonical three-tier skill with no .agents duplicate', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const watchDir = path.join(repoRoot, 'skills', 'sdw-watch-verify');
    const watchSkillPath = path.join(watchDir, 'SKILL.md');
    const watchProtocolPath = path.join(watchDir, 'references', 'watch_verify_protocol.md');
    const watchScriptsDir = path.join(watchDir, 'scripts');
    const watchEvalsPath = path.join(watchDir, 'evals', 'evals.json');
    const legacyDir = path.join(repoRoot, '.agents', 'skills', 'sdw-watch-verify');

    assert.equal(fs.existsSync(watchSkillPath), true, 'skills/sdw-watch-verify/SKILL.md must exist');
    assert.equal(fs.existsSync(watchProtocolPath), true, 'skills/sdw-watch-verify/references/watch_verify_protocol.md must exist');
    assert.equal(fs.existsSync(watchScriptsDir) && fs.statSync(watchScriptsDir).isDirectory(), true, 'skills/sdw-watch-verify/scripts/ must exist for three-tier packaging');
    assert.equal(fs.existsSync(watchEvalsPath), true, 'skills/sdw-watch-verify/evals/evals.json must exist');
    assert.equal(fs.existsSync(legacyDir), false, '.agents/skills/sdw-watch-verify/ duplicate must be removed');
    assert.equal(fs.existsSync(path.join(legacyDir, 'SKILL.md')), false, '.agents/skills/sdw-watch-verify/SKILL.md duplicate must be removed');

    const watchContent = fs.readFileSync(watchSkillPath, 'utf8');
    const watchLines = watchContent.split(/\r?\n/);
    assert.ok(watchLines.length <= 150, `skills/sdw-watch-verify/SKILL.md must be <= 150 lines (got ${watchLines.length})`);

    const watchMeta = sdwRouter.parseFrontmatter(watchContent);
    assert.equal(watchMeta.name, 'sdw-watch-verify');
    assert.equal(watchMeta.version, undefined, 'SKILL.md frontmatter must not hardcode a version');
    assert.ok(typeof watchMeta.description === 'string' && watchMeta.description.trim().length > 0, 'SKILL.md frontmatter must define description');
    assert.ok(Array.isArray(watchMeta.invocation_names) && watchMeta.invocation_names.includes('sdw-watch-verify'), 'invocation_names must include sdw-watch-verify');

    assert.ok(watchContent.includes('> When this skill is loaded, output "sdw-watch-verify loaded."'), 'SKILL.md must include load announcement');
    assert.match(watchContent, /read\s+`version`\s+from\s+`package\.json`/i, 'SKILL.md must include package.json version directive');
    assert.match(watchContent, /v<version>/, 'SKILL.md must instruct rendering v<version>');
    assert.match(watchContent, /sdw-rules/i, 'SKILL.md must reference sdw-rules');
    assert.ok(watchContent.includes('../sdw-rules/SKILL.md'), 'SKILL.md must use product-relative ../sdw-rules/SKILL.md link');
    assert.doesNotMatch(watchContent, /\.agents\/skills\//, 'shipped SKILL.md must not depend on .agents/skills/');
    assert.doesNotMatch(watchContent, /\b(AGENTS|README|GLOSSARY|FEATURES)\.md\b/i, 'shipped SKILL.md must not reference root harness docs');
    assert.match(watchContent, /^\s*\d+[.)]\s+/m, 'SKILL.md must define ordered steps');
    assert.match(watchContent, /Done when:/i, 'SKILL.md must define Done when: gates');
    assert.match(watchContent, /node\s+skills\/[\w./-]+\.cjs/, 'SKILL.md must include exact node commands');
    assert.match(watchContent, /\b(never|must not|do not|forbidden|prohibited)\b/i, 'SKILL.md must include prohibitions');
    assert.ok(watchContent.includes('references/watch_verify_protocol.md'), 'SKILL.md must link references/watch_verify_protocol.md');

    const { validateEvals } = require('../scripts/validate_evals.cjs');
    const evalResult = validateEvals({ root: repoRoot });
    const watchEvalErrors = evalResult.errors.filter(err => err.includes('sdw-watch-verify'));
    assert.deepEqual(watchEvalErrors, [], `sdw-watch-verify evals must validate cleanly: ${watchEvalErrors.join('; ')}`);

    const { verifySkills } = require('../scripts/verify_skills.cjs');
    const verifyResult = verifySkills({ root: repoRoot });
    const watchVerifyErrors = verifyResult.errors.filter(err => err.skill === 'sdw-watch-verify' || String(err.message).includes('sdw-watch-verify'));
    assert.deepEqual(watchVerifyErrors, [], `verify_skills must pass for sdw-watch-verify: ${JSON.stringify(watchVerifyErrors)}`);
  });

  await t.test('00456 NS1: missing evals, missing sdw-rules reference, or leftover .agents duplicate fails checks', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const watchDir = path.join(repoRoot, 'skills', 'sdw-watch-verify');
    const legacySkillPath = path.join(repoRoot, '.agents', 'skills', 'sdw-watch-verify', 'SKILL.md');
    const { verifySkills } = require('../scripts/verify_skills.cjs');
    const sdwRules = require('../skills/sdw-rules/scripts/sdw_rules.cjs');

    assert.equal(fs.existsSync(legacySkillPath), false, 'leftover .agents/skills/sdw-watch-verify/SKILL.md duplicate must fail AC1');
    assert.equal(fs.existsSync(path.join(watchDir, 'SKILL.md')), true, 'skills/sdw-watch-verify/SKILL.md must exist before running negative fixture checks');

    const copyWatchFixture = (destRoot) => {
      const destSkill = path.join(destRoot, 'skills', 'sdw-watch-verify');
      fs.cpSync(watchDir, destSkill, { recursive: true });
      fs.writeFileSync(path.join(destRoot, 'package.json'), JSON.stringify({ name: 'fixture', version: '0.0.0' }), 'utf8');
      return destSkill;
    };

    const tmpMissingEvals = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-watch-ns1-evals-'));
    try {
      const skillDir = copyWatchFixture(tmpMissingEvals);
      fs.rmSync(path.join(skillDir, 'evals', 'evals.json'));
      const res = verifySkills({ root: tmpMissingEvals });
      assert.equal(res.ok, false, 'missing evals/evals.json must fail verify_skills');
      assert.ok(
        res.errors.some(e => e.message === 'skills/sdw-watch-verify/evals/evals.json: file: missing eval file'),
        `expected exact missing eval file error, got: ${JSON.stringify(res.errors)}`
      );
    } finally {
      fs.rmSync(tmpMissingEvals, { recursive: true, force: true });
    }

    const tmpMissingRules = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-watch-ns1-rules-'));
    try {
      const skillDir = copyWatchFixture(tmpMissingRules);
      const mdPath = path.join(skillDir, 'SKILL.md');
      const stripped = fs.readFileSync(mdPath, 'utf8').replace(/sdw-rules/gi, 'shared-policy');
      fs.writeFileSync(mdPath, stripped, 'utf8');
      const res = sdwRules.cmdDoctor({ root: tmpMissingRules });
      assert.equal(res.passed, false, 'missing sdw-rules reference must fail sdw-rules doctor');
      assert.ok(
        res.violations.some(v => v.skill === 'sdw-watch-verify' && v.rule === 'missing_rules_reference'),
        `expected missing_rules_reference violation for sdw-watch-verify, got: ${JSON.stringify(res.violations)}`
      );
    } finally {
      fs.rmSync(tmpMissingRules, { recursive: true, force: true });
    }

    const tmpDup = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-watch-ns1-dup-'));
    try {
      const skillDir = copyWatchFixture(tmpDup);
      const dupDir = path.join(tmpDup, '.agents', 'skills', 'sdw-watch-verify');
      fs.mkdirSync(dupDir, { recursive: true });
      fs.copyFileSync(path.join(skillDir, 'SKILL.md'), path.join(dupDir, 'SKILL.md'));
      const res = verifySkills({ root: tmpDup });
      assert.equal(res.ok, false, 'leftover .agents/skills/sdw-watch-verify duplicate must fail verify_skills');
      assert.ok(
        res.errors.some(e => e.skill === 'sdw-watch-verify' && /Duplicate local skill/i.test(e.message)),
        `expected Duplicate local skill error, got: ${JSON.stringify(res.errors)}`
      );
    } finally {
      fs.rmSync(tmpDup, { recursive: true, force: true });
    }
  });

  await t.test('00607 AC1: sdw-watch-verify documents read-only isolated inspection of failed items with open PRs', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const watchSkillPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'SKILL.md');
    const watchContent = fs.readFileSync(watchSkillPath, 'utf8');
    const watchLines = watchContent.split(/\r?\n/);
    assert.ok(watchLines.length <= 150, `skills/sdw-watch-verify/SKILL.md must stay <= 150 lines (got ${watchLines.length})`);

    // CR-001: one instruction (single line) must bind every AC1 element;
    // keywords scattered anywhere in Steps 3-6 must not satisfy this test.
    const ac1Line = watchLines.find((l) =>
      /failed/.test(l) &&
      /open\s+(?:PRs?|pull requests?)/i.test(l) &&
      /\bchecks\b/i.test(l) &&
      /review\s+threads?/i.test(l) &&
      /\bdiff\b/i.test(l) &&
      /spec(?:ification)?\s+(?:ACs?|criteria)/i.test(l) &&
      /read-only/i.test(l) &&
      /\/tmp/.test(l));
    assert.ok(ac1Line, 'one instruction must bind failed+open PR+checks+review threads+diff+spec criteria+read-only+/tmp');
  });

  await t.test('00607 AC2: sdw-watch-verify consolidated summary includes open PR verdicts alongside merged PR verdicts', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const watchSkillPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'SKILL.md');
    const watchContent = fs.readFileSync(watchSkillPath, 'utf8');

    const watchLines = watchContent.split(/\r?\n/);
    // CR-001: one summary instruction (single line) must bind halt/finish +
    // open PR + merged PR + consolidated summary + report section/verdict.
    const ac2Line = watchLines.find((l) =>
      /halted|finish(?:es|ed)/i.test(l) &&
      /open[\s-]+(?:PRs?|pull requests?)/i.test(l) &&
      /merged[\s-]*(?:PRs?|pull requests?)/i.test(l) &&
      /consolidated/i.test(l) &&
      /(?:report\s+section|section\s+and\s+verdict|section\s+for\s+each|verdicts?)/i.test(l));
    assert.ok(ac2Line, 'one summary instruction must bind halted/finished+open PR+merged PR+consolidated summary+section/verdict');

    // Legacy merged-PR probing contract stays intact.
    assert.ok(watchContent.includes('git archive <mergeSha>'), 'merged-PR git archive isolation must remain documented');
    assert.ok(watchContent.includes("trap 'rm -rf \"$VERIFY_DIR\"' EXIT"), 'temp directory cleanup trap must remain documented');
  });

  await t.test('00607 AC3: open-PR finding routing preserves manual/auto validation gates and read-only working tree', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const watchSkillPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'SKILL.md');
    const watchContent = fs.readFileSync(watchSkillPath, 'utf8');

    const watchLines = watchContent.split(/\r?\n/);
    // CR-001: the Open-PR routing bullet line itself must bind open-PR +
    // manual/auto gates + no-bypass + never-edit-worktree, not legacy text elsewhere.
    const ac3Line = watchLines.find((l) =>
      /open[\s-]*PR/i.test(l) &&
      /manual\/auto/i.test(l) &&
      /never\s+bypass/i.test(l) &&
      /never\s+edits?\s+the watched working tree/i.test(l));
    assert.ok(ac3Line, 'the Open-PR routing bullet itself must name manual/auto gates, no-bypass, and never-edit-worktree');

    // Existing manual/auto gates and working-tree prohibitions remain intact.
    assert.match(watchContent, /manual\s+mode/i, 'manual mode must remain documented');
    assert.match(watchContent, /explicit.*approval/is, 'manual mode must require explicit approval before filing issues');
    assert.match(watchContent, /--auto/, 'auto mode must remain documented');
    assert.match(watchContent, /validate.*issue\s+body/is, 'issue body validation gate must remain documented');
    assert.match(watchContent, /fail(?:s|ed)?\s+closed/i, 'issue filing must fail closed on validation failure');
    assert.match(watchContent, /never\s+(?:edit|modify|stage|commit).*working\s+tree/is, 'SKILL.md must forbid editing the watched working tree');
    assert.match(watchContent, /never\s+run\s+`?git worktree add`?/i, 'SKILL.md must forbid git worktree add inside the watched repo');
  });

  await t.test('00607 CR-003/CR-005/CR-002: head acquisition specified, trigger surface covers halted open PRs, docs island fresh', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const watchSkillPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'SKILL.md');
    const watchProtocolPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'references', 'watch_verify_protocol.md');
    const watchContent = fs.readFileSync(watchSkillPath, 'utf8');
    const protocolContent = fs.readFileSync(watchProtocolPath, 'utf8');

    // CR-003: each open-PR archive instruction must itself say how to get the
    // head (headRefOid, fetch pull/<n>/head if absent) before archiving.
    const headLines = (content) => content.split(/\r?\n/).filter((l) =>
      /headRefOid/.test(l) && /pull\/<n>\/head/.test(l) && /fetch/i.test(l) && /archive/i.test(l));
    assert.ok(headLines(watchContent).length >= 2, 'SKILL.md Steps 3 and 4 must each specify headRefOid + fetch + archive on one line');
    assert.ok(headLines(protocolContent).length >= 1, 'protocol.md halted-batch section must specify headRefOid + fetch + archive on one line');

    // CR-005: frontmatter description and both Manual-mode lines must scope
    // probing to merged PRs and open PRs of failed items in halted/finished batches.
    const triggerRe = /open PRs of `?failed`? items in halted\/finished batches/i;
    const descriptionLine = watchContent.split(/\r?\n/).find((l) => /^description:/.test(l)) || '';
    assert.match(descriptionLine, /merged PR/, 'frontmatter description must keep merged-PR probing');
    assert.match(descriptionLine, triggerRe, 'frontmatter description must cover open PRs of failed items in halted/finished batches');
    const skillManualLine = watchContent.split(/\r?\n/).find((l) => l.includes('Manual mode (default)')) || '';
    assert.match(skillManualLine, triggerRe, 'SKILL.md Manual-mode line must cover halted/finished open PRs');
    const protocolManualLine = protocolContent.split(/\r?\n/).find((l) => l.includes('Manual mode (default)')) || '';
    assert.match(protocolManualLine, triggerRe, 'protocol.md Manual-mode line must cover halted/finished open PRs');

    // CR-002: committed docs island must embed the current SKILL.md verbatim
    // (regenerate with node scripts/build-site.cjs; never hand-edit the island).
    const html = fs.readFileSync(path.join(repoRoot, 'docs', 'index.html'), 'utf8');
    const islandMatch = html.match(/<script[^>]*type=["']application\/json["'][^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i);
    assert.ok(islandMatch, 'docs/index.html must include the skills-data JSON island');
    const island = JSON.parse(islandMatch[1].trim());
    assert.equal(island['sdw-watch-verify'], watchContent, 'skills-data island must embed current sdw-watch-verify SKILL.md verbatim (regenerate with node scripts/build-site.cjs)');

    // PR #621: already-terminal snapshot shortcut + continuous --watch / exit-124 re-snapshot
    for (const [label, content] of [['SKILL.md', watchContent], ['watch_verify_protocol.md', protocolContent]]) {
      const lines = content.split(/\r?\n/);
      const termLine = lines.find((l) => /halted/.test(l) && /completed_with_errors/.test(l) && /failed/.test(l) && /skip/i.test(l) && /open-PR sweep/i.test(l));
      assert.ok(termLine, `${label} must include the already-terminal snapshot shortcut to the open-PR sweep`);
      const watchLine = lines.find((l) => /--watch --ndjson/.test(l) && /background/i.test(l));
      assert.ok(watchLine, `${label} must document --watch --ndjson in the background`);
      assert.ok(lines.some((l) => /stop/i.test(l) && /batch_finished/.test(l) && /never exits/i.test(l)), `${label} must instruct stopping --watch on batch_finished because it never exits`);
      assert.ok(lines.some((l) => /exit `?124`?/.test(l) && /--once/.test(l) && /terminal/i.test(l)), `${label} must document exit-124 --once terminal re-snapshot`);
    }
  });

  await t.test('00618 AC1: watch_verify.cjs records .sdw/verify/<batchId>.json with probed, unprobed, probeResults, and filedIssues', () => {
    const { spawnSync } = require('node:child_process');
    const repoRoot = path.resolve(__dirname, '..');
    const scriptPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'scripts', 'watch_verify.cjs');
    assert.equal(fs.existsSync(scriptPath), true, 'skills/sdw-watch-verify/scripts/watch_verify.cjs must exist');

    const helpRes = spawnSync(process.execPath, [scriptPath, '--help'], { encoding: 'utf8' });
    assert.equal(helpRes.status, 0, `watch_verify.cjs --help must exit 0 (got ${helpRes.status}: ${helpRes.stderr})`);
    assert.match(helpRes.stdout, /watch_verify\.cjs/, '--help output must reference watch_verify.cjs');

    const watchVerify = require(scriptPath);
    assert.equal(typeof watchVerify.recordWatchState, 'function', 'watch_verify.cjs must export recordWatchState');

    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-watch-ac1-'));
    try {
      const verifyDir = path.join(tmpRoot, '.sdw', 'verify');
      fs.mkdirSync(verifyDir, { recursive: true });
      const legacyReport = path.join(verifyDir, 'legacy-report.md');
      fs.writeFileSync(legacyReport, '# legacy report\n', 'utf8');

      // Initial record: PR 101 probed (failed), PR 102 merged but unprobed, PR 103 probed (passed) with issue URL.
      const batchId = 'batch-00618-test';
      const first = watchVerify.recordWatchState({
        root: tmpRoot,
        batchId,
        mode: 'auto',
        lastEvent: 'batch_advanced',
        mergedPrs: [101, 102, 103],
        probeResults: {
          101: { status: 'failed', summary: 'initial probe failed' },
          103: { status: 'passed', summary: 'clean' },
        },
        filedIssues: ['https://github.com/example/repo/issues/901'],
      });
      const statePath = path.join(verifyDir, `${batchId}.json`);
      assert.equal(fs.existsSync(statePath), true, 'state artifact must be written under .sdw/verify/<batchId>.json');
      assert.equal(first.batchId, batchId);
      const disk1 = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      assert.equal(disk1.mode, 'auto');
      assert.equal(disk1.lastEvent, 'batch_advanced');
      assert.deepEqual(disk1.probed, [101, 103], 'probed PRs must preserve queue/merge order without duplicates');
      assert.deepEqual(disk1.unprobed, [102], 'missing probe for a merged PR must appear under unprobed');
      assert.equal(disk1.probeResults['101'].status, 'failed');
      assert.equal(disk1.probeResults['103'].status, 'passed');
      assert.deepEqual(disk1.filedIssues, ['https://github.com/example/repo/issues/901']);

      // Re-record PR 101 as passed (idempotent update, no duplicate) and keep PR 102 unprobed.
      watchVerify.recordWatchState({
        root: tmpRoot,
        batchId,
        mode: 'auto',
        lastEvent: 'batch_advanced',
        mergedPrs: [101, 102, 103],
        probeResults: {
          101: { status: 'passed', summary: 'retry passed' },
        },
        filedIssues: ['https://github.com/example/repo/issues/901'],
      });
      const disk2 = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      assert.deepEqual(disk2.probed, [101, 103], 're-recording an already-probed PR must not duplicate it in probed');
      assert.deepEqual(disk2.unprobed, [102], 'unprobed PR 102 must remain visible until probed');
      assert.equal(disk2.probeResults['101'].status, 'passed', 're-recording PR 101 must update its probe outcome');
      assert.deepEqual(disk2.filedIssues, ['https://github.com/example/repo/issues/901'], 'filedIssues must remain deduplicated');

      // Failure-after-success sequence: PR 103 re-recorded as failed updates outcome idempotently.
      watchVerify.recordWatchState({
        root: tmpRoot,
        batchId,
        mode: 'auto',
        lastEvent: 'batch_finished',
        mergedPrs: [101, 102, 103],
        probeResults: {
          103: { status: 'failed', summary: 'regression found on re-probe' },
        },
        filedIssues: ['https://github.com/example/repo/issues/902'],
      });
      const disk3 = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      assert.deepEqual(disk3.probed, [101, 103], 'failure-after-success must not duplicate PR 103');
      assert.equal(disk3.probeResults['103'].status, 'failed', 'failure-after-success must record failed status');
      assert.deepEqual(disk3.filedIssues, [
        'https://github.com/example/repo/issues/901',
        'https://github.com/example/repo/issues/902',
      ]);
      assert.deepEqual(disk3.unprobed, [102], 'PR 102 must still appear under unprobed');

      // Legacy markdown report remains untouched.
      assert.equal(fs.readFileSync(legacyReport, 'utf8'), '# legacy report\n', 'existing markdown reports under .sdw/verify/ must remain untouched');
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  await t.test('00618 AC2: watch_verify.cjs guard rejects mutating sdw-batch and sdw-run commands', () => {
    const { spawnSync } = require('node:child_process');
    const repoRoot = path.resolve(__dirname, '..');
    const scriptPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'scripts', 'watch_verify.cjs');
    assert.equal(fs.existsSync(scriptPath), true, 'skills/sdw-watch-verify/scripts/watch_verify.cjs must exist');

    const watchVerify = require(scriptPath);
    assert.equal(typeof watchVerify.guardReadOnlyCommand, 'function', 'watch_verify.cjs must export guardReadOnlyCommand');

    for (const cmd of ['sdw-batch run', 'sdw-batch --loop', 'sdw-run', 'node skills/sdw-batch/scripts/sdw_batch.cjs run', 'node skills/sdw-run/scripts/sdw_run.cjs']) {
      const verdict = watchVerify.guardReadOnlyCommand(cmd);
      assert.equal(verdict.allowed, false, `guardReadOnlyCommand must reject "${cmd}"`);
      assert.ok(Number.isInteger(verdict.exitCode) && verdict.exitCode !== 0, `guardReadOnlyCommand must return non-zero exitCode for "${cmd}" (got ${verdict.exitCode})`);
      assert.ok(typeof verdict.reason === 'string' && verdict.reason.trim().length > 0, `guardReadOnlyCommand must return diagnostic reason for "${cmd}"`);
    }

    for (const cmd of ['node skills/sdw-monitor/scripts/sdw_monitor.cjs --once', 'node skills/sdw-batch/scripts/sdw_batch.cjs status b1']) {
      const verdict = watchVerify.guardReadOnlyCommand(cmd);
      assert.equal(verdict.allowed, true, `guardReadOnlyCommand must allow read-only command "${cmd}"`);
      assert.equal(verdict.exitCode, 0, `guardReadOnlyCommand must return exitCode 0 for "${cmd}"`);
    }

    for (const cmd of ['sdw-batch run', 'sdw-run']) {
      const res = spawnSync(process.execPath, [scriptPath, 'guard', cmd], { encoding: 'utf8' });
      assert.notEqual(res.status, 0, `CLI guard must exit non-zero for "${cmd}"`);
      const diag = `${res.stderr || ''}\n${res.stdout || ''}`.trim();
      assert.ok(diag.length > 0, `CLI guard must emit a diagnostic message for "${cmd}"`);
      assert.match(diag, /read-only|rejected|forbidden/i, `CLI guard diagnostic must explain read-only rejection for "${cmd}"`);
    }
  });

  await t.test('00618 AC3: watch_verify.cjs isolates merged-PR probe in /tmp with guaranteed cleanup and zero repo mutation', async () => {
    const { spawnSync } = require('node:child_process');
    const repoRoot = path.resolve(__dirname, '..');
    const scriptPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'scripts', 'watch_verify.cjs');
    assert.equal(fs.existsSync(scriptPath), true, 'skills/sdw-watch-verify/scripts/watch_verify.cjs must exist');

    const watchVerify = require(scriptPath);
    assert.equal(typeof watchVerify.withIsolatedProbe, 'function', 'watch_verify.cjs must export withIsolatedProbe');

    const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-watch-repo-'));
    try {
      const git = (args) => {
        const res = spawnSync('git', args, { cwd: tmpRepo, encoding: 'utf8' });
        assert.equal(res.status, 0, `git ${args.join(' ')} failed: ${res.stderr}`);
        return res.stdout.trim();
      };
      git(['init']);
      git(['config', 'user.email', 'test@example.com']);
      git(['config', 'user.name', 'Test User']);
      fs.writeFileSync(path.join(tmpRepo, 'probe.txt'), 'isolated-ok\n', 'utf8');
      git(['add', 'probe.txt']);
      git(['commit', '-m', 'init']);
      const sha = git(['rev-parse', 'HEAD']);

      // Happy path: extracted into /tmp/sdw-verify-* and removed on return.
      let seenDir = null;
      const result = await watchVerify.withIsolatedProbe({ repoRoot: tmpRepo, ref: sha, label: 'pr-101' }, (dir) => {
        seenDir = dir;
        assert.ok(path.basename(dir).startsWith('sdw-verify-'), `expected isolated dir prefix sdw-verify-, got ${dir}`);
        assert.equal(fs.readFileSync(path.join(dir, 'probe.txt'), 'utf8'), 'isolated-ok\n');
        return 'probe-value';
      });
      assert.equal(result, 'probe-value');
      assert.ok(seenDir, 'probe callback must receive isolated directory path');
      assert.equal(fs.existsSync(seenDir), false, 'isolated /tmp directory must be removed after probe returns');

      // Failure path: cleanup still runs when probe throws.
      let failedDir = null;
      await assert.rejects(
        () => watchVerify.withIsolatedProbe({ repoRoot: tmpRepo, ref: sha, label: 'pr-102' }, (dir) => {
          failedDir = dir;
          assert.equal(fs.existsSync(dir), true);
          throw new Error('probe failed');
        }),
        /probe failed/
      );
      assert.ok(failedDir, 'failing probe callback must receive isolated directory path');
      assert.equal(fs.existsSync(failedDir), false, 'isolated /tmp directory must be removed even when probe throws');

      // Watched repository working tree remains untouched and has no extra worktrees.
      assert.equal(git(['status', '--porcelain']), '', 'watched repository working tree must remain clean');
      const worktreeLines = git(['worktree', 'list', '--porcelain']).split(/\r?\n/).filter((l) => l.startsWith('worktree '));
      assert.equal(worktreeLines.length, 1, 'watch_verify.cjs must not add git worktrees inside the watched repo');
    } finally {
      fs.rmSync(tmpRepo, { recursive: true, force: true });
    }
  });

  await t.test('00618 AC4: SKILL.md and watch_verify_protocol.md anchor auto runs through watch_verify.cjs and enforce read-only guard', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const watchSkillPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'SKILL.md');
    const watchProtocolPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'references', 'watch_verify_protocol.md');
    const watchContent = fs.readFileSync(watchSkillPath, 'utf8');
    const protocolContent = fs.readFileSync(watchProtocolPath, 'utf8');

    assert.ok(watchContent.split(/\r?\n/).length <= 150, 'skills/sdw-watch-verify/SKILL.md must stay <= 150 lines');

    // Co-located single-line instruction assertions (never scattered keyword regexes).
    for (const [label, content] of [['SKILL.md', watchContent], ['watch_verify_protocol.md', protocolContent]]) {
      const lines = content.split(/\r?\n/);
      const anchorLine = lines.find((l) =>
        /--auto/i.test(l) &&
        /watch_verify\.cjs/.test(l) &&
        /\.sdw\/verify\//.test(l));
      assert.ok(anchorLine, `${label} must have one instruction binding --auto + watch_verify.cjs + .sdw/verify/ state anchor`);

      const guardLine = lines.find((l) =>
        /read-only/i.test(l) &&
        /sdw-run/.test(l) &&
        /sdw-batch/.test(l) &&
        /(?:never|forbid|refuse|reject|must not)/i.test(l));
      assert.ok(guardLine, `${label} must have one instruction binding read-only boundary + forbidding mutating sdw-run and sdw-batch commands`);
    }
  });

  await t.test('00618 CR-001 regression: guard rejects shell-glued mutating sdw-batch and sdw-run commands', () => {
    const { spawnSync } = require('node:child_process');
    const repoRoot = path.resolve(__dirname, '..');
    const scriptPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'scripts', 'watch_verify.cjs');
    const watchVerify = require(scriptPath);

    for (const cmd of [
      'true&&sdw-batch run x.md',
      'true;sdw-batch run x.md',
      '$(sdw-batch run x.md)',
      'sdw-batch\\ run x.md',
      'sdw-batch${IFS}run x.md',
      '(sdw-batch run x.md)',
      'true||sdw-batch run x.md',
      '`sdw-run x.md`',
      'node skills/sdw-batch/scripts/sdw_batch.cjs run x.md',
    ]) {
      const verdict = watchVerify.guardReadOnlyCommand(cmd);
      assert.equal(verdict.allowed, false, `guard must reject shell-glued mutating command "${cmd}"`);
      assert.notEqual(verdict.exitCode, 0, `guard must return non-zero exitCode for "${cmd}"`);
    }

    for (const cmd of [
      'sdw-batch status',
      'sdw-batch status&&echo ok',
      'node skills/sdw-batch/scripts/sdw_batch.cjs status b1',
      'node skills/sdw-monitor/scripts/sdw_monitor.cjs --once',
    ]) {
      assert.equal(watchVerify.guardReadOnlyCommand(cmd).allowed, true, `guard must allow read-only command "${cmd}"`);
    }

    const res = spawnSync(process.execPath, [scriptPath, 'guard', 'true&&sdw-batch run x.md'], { encoding: 'utf8' });
    assert.notEqual(res.status, 0, 'CLI guard must exit non-zero for a shell-glued mutating command');
  });

  await t.test('00618 CR-002 regression: recordWatchState fails closed on degenerate input and preserves __proto__ probe results', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const scriptPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'scripts', 'watch_verify.cjs');
    const watchVerify = require(scriptPath);
    const roots = [];
    const makeRoot = () => {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-watch-cr002-'));
      roots.push(root);
      return root;
    };
    try {
      assert.throws(
        () => watchVerify.recordWatchState({ root: makeRoot(), batchId: 'b', mergedPrs: '42' }),
        /mergedPrs must be an array/,
        'scalar mergedPrs must fail closed instead of silently dropping PR 42'
      );
      assert.throws(
        () => watchVerify.recordWatchState({ root: makeRoot(), batchId: 'b', mergedPrs: [1], filedIssues: 'https://example.invalid/1' }),
        /filedIssues must be an array/,
        'scalar filedIssues must fail closed instead of silently dropping the issue'
      );
      assert.throws(
        () => watchVerify.recordWatchState({ root: makeRoot(), batchId: 'b', mergedPrs: [1], probeResults: 'passed' }),
        /probeResults must be an object/,
        'scalar probeResults must fail closed instead of silently dropping probe outcomes'
      );

      const orphanRoot = makeRoot();
      assert.throws(
        () => watchVerify.recordWatchState({ root: orphanRoot, batchId: 'b', mergedPrs: [7], probeResults: { 9: { status: 'passed' } } }),
        /probeResults ids absent from mergedPrs: 9/,
        'a probe result for a PR absent from mergedPrs must fail closed instead of leaving it in neither probed nor unprobed'
      );
      assert.equal(fs.existsSync(path.join(orphanRoot, '.sdw', 'verify', 'b.json')), false, 'orphan probe result must fail closed before any state write');

      const protoRoot = makeRoot();
      const protoState = watchVerify.recordWatchState({
        root: protoRoot,
        batchId: 'b',
        mergedPrs: ['__proto__', 7],
        probeResults: JSON.parse('{"__proto__":{"status":"passed"},"7":{"status":"passed"}}'),
      });
      assert.deepEqual(protoState.probed, ['__proto__', 7], '__proto__ probe result must be visible in probed');
      const protoDisk = JSON.parse(fs.readFileSync(path.join(protoRoot, '.sdw', 'verify', 'b.json'), 'utf8'));
      assert.equal(Object.prototype.hasOwnProperty.call(protoDisk.probeResults, '__proto__'), true, '__proto__ probe result must persist as an own key on disk');
      assert.equal(protoDisk.probeResults['__proto__'].status, 'passed');
      assert.equal({}.status, undefined, 'recording a __proto__ probe result must not pollute Object.prototype');

      const okState = watchVerify.recordWatchState({ root: makeRoot(), batchId: 'b', mergedPrs: [42], probeResults: {} });
      assert.deepEqual(okState.unprobed, [42], 'a merged PR without a probe outcome must remain visible under unprobed');
    } finally {
      for (const root of roots) fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00618 CR-003 regression: isolation and state paths fail closed on git-option refs, in-repo TMPDIR, and symlinked state dirs', async () => {
    const { spawnSync } = require('node:child_process');
    const repoRoot = path.resolve(__dirname, '..');
    const scriptPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'scripts', 'watch_verify.cjs');
    const watchVerify = require(scriptPath);

    const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-watch-cr003-repo-'));
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-watch-cr003-out-'));
    const extraRoots = [];
    const prevTmpdir = process.env.TMPDIR;
    try {
      const git = (args) => {
        const res = spawnSync('git', args, { cwd: tmpRepo, encoding: 'utf8' });
        assert.equal(res.status, 0, `git ${args.join(' ')} failed: ${res.stderr}`);
        return res.stdout.trim();
      };
      git(['init']);
      git(['config', 'user.email', 'test@example.com']);
      git(['config', 'user.name', 'Test User']);
      fs.writeFileSync(path.join(tmpRepo, 'probe.txt'), 'isolated-ok\n', 'utf8');
      git(['add', 'probe.txt']);
      git(['commit', '-m', 'init']);
      const sha = git(['rev-parse', 'HEAD']);

      const evilPath = path.join(outside, 'evil.tar');
      let callbackCalled = false;
      await assert.rejects(
        () => watchVerify.withIsolatedProbe({ repoRoot: tmpRepo, ref: `--output=${evilPath}` }, () => { callbackCalled = true; }),
        /tree-ish, not a git option/,
        'a ref that is a git option must fail closed before git archive runs'
      );
      assert.equal(callbackCalled, false, 'probe callback must not run for a git-option ref');
      assert.equal(fs.existsSync(evilPath), false, 'git archive must never write to an --output path from an unsanitized ref');

      const insideTmp = path.join(tmpRepo, 'inside-tmp');
      fs.mkdirSync(insideTmp);
      process.env.TMPDIR = insideTmp;
      try {
        callbackCalled = false;
        await assert.rejects(
          () => watchVerify.withIsolatedProbe({ repoRoot: tmpRepo, ref: sha }, () => { callbackCalled = true; }),
          /TMPDIR must resolve outside the watched repository/,
          'a TMPDIR inside the watched repository must fail closed'
        );
        assert.equal(callbackCalled, false, 'probe callback must not run when TMPDIR is inside the watched repository');
        assert.deepEqual(fs.readdirSync(insideTmp), [], 'no extraction directory may be created inside the watched repository');
      } finally {
        if (prevTmpdir === undefined) delete process.env.TMPDIR;
        else process.env.TMPDIR = prevTmpdir;
      }

      const linkRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-watch-cr003-state-'));
      extraRoots.push(linkRoot);
      fs.mkdirSync(path.join(linkRoot, '.sdw'));
      fs.symlinkSync(outside, path.join(linkRoot, '.sdw', 'verify'), 'dir');
      assert.throws(
        () => watchVerify.recordWatchState({ root: linkRoot, batchId: 'blink', mergedPrs: [1] }),
        /refuses symlinked \.sdw\/verify/,
        'a symlinked .sdw/verify must fail closed instead of redirecting state writes outside the repo'
      );
      assert.equal(fs.existsSync(path.join(outside, 'blink.json')), false, 'state must not be written through a symlinked .sdw/verify');

      const linkRoot2 = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-watch-cr003-state2-'));
      extraRoots.push(linkRoot2);
      fs.symlinkSync(outside, path.join(linkRoot2, '.sdw'), 'dir');
      assert.throws(
        () => watchVerify.recordWatchState({ root: linkRoot2, batchId: 'blink2', mergedPrs: [1] }),
        /refuses symlinked \.sdw directory/,
        'a symlinked .sdw must fail closed instead of redirecting state writes outside the repo'
      );
      assert.equal(fs.existsSync(path.join(outside, 'blink2.json')), false, 'state must not be written through a symlinked .sdw');

      const value = await watchVerify.withIsolatedProbe({ repoRoot: tmpRepo, ref: sha, label: 'cr003-ok' }, (dir) => {
        assert.equal(fs.readFileSync(path.join(dir, 'probe.txt'), 'utf8'), 'isolated-ok\n');
        return 'ok';
      });
      assert.equal(value, 'ok', 'happy-path isolated probe must keep working after the containment checks');
      assert.equal(git(['status', '--porcelain']), '', 'watched repository working tree must remain clean');
    } finally {
      if (prevTmpdir === undefined) delete process.env.TMPDIR;
      else process.env.TMPDIR = prevTmpdir;
      fs.rmSync(tmpRepo, { recursive: true, force: true });
      fs.rmSync(outside, { recursive: true, force: true });
      for (const root of extraRoots) fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00618 CR-001 round-2 regression: guard rejects shell word-joining obfuscations and $ expansion glued to sdw-batch/sdw-run fragments', () => {
    const { spawnSync } = require('node:child_process');
    const repoRoot = path.resolve(__dirname, '..');
    const scriptPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'scripts', 'watch_verify.cjs');
    const watchVerify = require(scriptPath);

    for (const cmd of [
      's\\dw-batch run x.md',
      'sdw\\-batch run x.md',
      'sdw-"batch" run x.md',
      "sdw'-batch' run x.md",
      'sdw-""batch run x.md',
      '"sdw"-batch run x.md',
      'sdw-$B run x.md',
      'sdw-${B} run x.md',
      's\\dw-run x.md',
    ]) {
      const verdict = watchVerify.guardReadOnlyCommand(cmd);
      assert.equal(verdict.allowed, false, `guard must reject shell word-joined mutating command "${cmd}"`);
      assert.notEqual(verdict.exitCode, 0, `guard must return non-zero exitCode for "${cmd}"`);
    }

    for (const cmd of [
      'sdw-batch status',
      'sdw-"batch" status',
      's\\dw-batch status',
      'echo $HOME',
    ]) {
      assert.equal(watchVerify.guardReadOnlyCommand(cmd).allowed, true, `guard must allow read-only command "${cmd}"`);
    }

    for (const cmd of ['sdw-"batch" run x.md', 's\\dw-batch run x.md']) {
      const res = spawnSync(process.execPath, [scriptPath, 'guard', cmd], { encoding: 'utf8' });
      assert.notEqual(res.status, 0, `CLI guard must exit non-zero for word-joined mutating command "${cmd}"`);
    }
  });

  await t.test('00618 CR-002 round-2 regression: recordWatchState fails closed on degenerate entries instead of coercing or dropping them', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const scriptPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'scripts', 'watch_verify.cjs');
    const watchVerify = require(scriptPath);
    const roots = [];
    const makeRoot = () => {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-watch-cr002r2-'));
      roots.push(root);
      return root;
    };
    try {
      const degenerateInputs = [
        [{ mergedPrs: [7], filedIssues: [null, 'https://x/1'] }, /filedIssues entries must be strings/, 'null filedIssues entry must fail closed instead of persisting as "null"'],
        [{ mergedPrs: [7], filedIssues: [''] }, /filedIssues entries must be strings/, 'empty filedIssues entry must fail closed instead of being silently dropped'],
        [{ mergedPrs: [7, null] }, /mergedPrs entries must be strings or numbers/, 'null mergedPrs entry must fail closed instead of being silently dropped'],
        [{ mergedPrs: ['', 7] }, /mergedPrs entries must be strings or numbers/, 'empty mergedPrs entry must fail closed instead of being silently dropped'],
        [{ mergedPrs: ['  '] }, /mergedPrs entries must be strings or numbers/, 'blank mergedPrs entry must fail closed instead of being silently dropped'],
        [{ mergedPrs: [7], probeResults: { 7: null } }, /probeResults values must be objects/, 'null probe value must fail closed instead of marking the PR probed with a fabricated status'],
        [{ mergedPrs: [1], probeResults: { 1: ['passed'] } }, /probeResults values must be objects/, 'array probe value must fail closed instead of coercing to a fabricated status'],
        [{ mergedPrs: [3], probeResults: { 3: 42 } }, /probeResults values must be objects/, 'numeric probe value must fail closed instead of coercing to a fabricated status'],
      ];
      for (const [input, pattern, message] of degenerateInputs) {
        assert.throws(
          () => watchVerify.recordWatchState({ root: makeRoot(), batchId: 'b', ...input }),
          pattern,
          message
        );
      }

      const combinedRoot = makeRoot();
      assert.throws(
        () => watchVerify.recordWatchState({ root: combinedRoot, batchId: 'b', mergedPrs: [7, null], filedIssues: [null], probeResults: { 7: null } }),
        /mergedPrs entries must be strings or numbers/,
        'degenerate mergedPrs entry must fail closed before any state write'
      );
      assert.equal(fs.existsSync(path.join(combinedRoot, '.sdw', 'verify', 'b.json')), false, 'degenerate input must fail closed before any state write');

      const diskRoot = makeRoot();
      fs.mkdirSync(path.join(diskRoot, '.sdw', 'verify'), { recursive: true });
      const degenerateOnDisk = JSON.stringify({ batchId: 'b', mergedPrs: [7], filedIssues: [null], probeResults: {} });
      fs.writeFileSync(path.join(diskRoot, '.sdw', 'verify', 'b.json'), degenerateOnDisk, 'utf8');
      assert.throws(
        () => watchVerify.recordWatchState({ root: diskRoot, batchId: 'b', mergedPrs: [7] }),
        /filedIssues entries must be strings/,
        'degenerate entry in existing on-disk state must fail closed instead of being coerced on re-record'
      );
      assert.equal(fs.readFileSync(path.join(diskRoot, '.sdw', 'verify', 'b.json'), 'utf8'), degenerateOnDisk, 'existing state must be unchanged when a degenerate entry fails closed');

      const okState = watchVerify.recordWatchState({
        root: makeRoot(),
        batchId: 'b',
        mergedPrs: [7],
        probeResults: { 7: { status: 'passed' } },
        filedIssues: [],
      });
      assert.deepEqual(okState.probed, [7], 'a valid object probe result must still mark the PR probed');
    } finally {
      for (const root of roots) fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00618 CR-001 round-3 regression: guard rejects unresolved command-position expansion and brace-expanded mutating commands', () => {
    const { spawnSync } = require('node:child_process');
    const repoRoot = path.resolve(__dirname, '..');
    const scriptPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'scripts', 'watch_verify.cjs');
    const watchVerify = require(scriptPath);

    for (const cmd of [
      'sdw-{batch,run} x.md',
      'sdw-{batch} run x.md',
      'sdw-ba{tch} run x.md',
      '{sdw-batch,sdw-run} x.md',
      '$CMD run x.md',
      '${CMD} run x.md',
      '$CMD',
      'true&&$CMD run x.md',
      'echo $($CMD run x.md)',
      'FOO=1 $CMD run x.md',
      'time $CMD run x.md',
      'env FOO=1 $CMD run x.md',
    ]) {
      const verdict = watchVerify.guardReadOnlyCommand(cmd);
      assert.equal(verdict.allowed, false, `guard must reject unresolved/brace-expanded mutating command "${cmd}"`);
      assert.notEqual(verdict.exitCode, 0, `guard must return non-zero exitCode for "${cmd}"`);
      assert.ok(typeof verdict.reason === 'string' && verdict.reason.trim().length > 0, `guard must return diagnostic reason for "${cmd}"`);
    }

    for (const cmd of [
      'sdw-batch status',
      's\\dw-batch status',
      'sdw-{batch} status',
      'echo $HOME',
      'echo {a,b}',
      'node skills/sdw-batch/scripts/sdw_batch.cjs status b1',
      'node skills/sdw-monitor/scripts/sdw_monitor.cjs --once',
    ]) {
      assert.equal(watchVerify.guardReadOnlyCommand(cmd).allowed, true, `guard must allow read-only command "${cmd}"`);
    }

    for (const cmd of ['sdw-{batch} run x.md', '$CMD run x.md', '${CMD} run x.md']) {
      const res = spawnSync(process.execPath, [scriptPath, 'guard', cmd], { encoding: 'utf8' });
      assert.notEqual(res.status, 0, `CLI guard must exit non-zero for "${cmd}"`);
    }
    const okRes = spawnSync(process.execPath, [scriptPath, 'guard', 'echo $HOME'], { encoding: 'utf8' });
    assert.equal(okRes.status, 0, 'CLI guard must allow an expansion in argument position');
  });

  await t.test('00618 CR-002 round-3 regression: recordWatchState requires a recorded probe outcome and validates mode, lastEvent, and PR ids', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const scriptPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'scripts', 'watch_verify.cjs');
    const watchVerify = require(scriptPath);
    const roots = [];
    const makeRoot = () => {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-watch-cr002r3-'));
      roots.push(root);
      return root;
    };
    try {
      const degenerateInputs = [
        [{ mergedPrs: [7], probeResults: { 7: {} } }, /probeResults values must record an outcome/, 'empty probe result must fail closed instead of marking the PR probed'],
        [{ mergedPrs: [7], probeResults: { 7: { note: 'looked' } } }, /probeResults values must record an outcome/, 'probe result without status/outcome must fail closed instead of marking the PR probed'],
        [{ mergedPrs: [7], probeResults: { 7: { status: 42 } } }, /probeResults values must record an outcome/, 'non-string probe status must fail closed'],
        [{ mergedPrs: [7], probeResults: { 7: { status: '  ' } } }, /probeResults values must record an outcome/, 'blank probe status must fail closed'],
        [{ mergedPrs: [7], probeResults: { 7: { outcome: '' } } }, /probeResults values must record an outcome/, 'empty probe outcome must fail closed'],
        [{ mergedPrs: [7], mode: { x: 1 } }, /mode must be a string/, 'object mode must fail closed instead of persisting unvalidated'],
        [{ mergedPrs: [7], mode: 42 }, /mode must be a string/, 'numeric mode must fail closed instead of persisting unvalidated'],
        [{ mergedPrs: [7], lastEvent: 42 }, /lastEvent must be a string/, 'numeric lastEvent must fail closed instead of persisting unvalidated'],
        [{ mergedPrs: [7], lastEvent: { x: 1 } }, /lastEvent must be a string/, 'object lastEvent must fail closed instead of persisting unvalidated'],
        [{ mergedPrs: [1.5] }, /mergedPrs entries must be positive integers or strings/, 'float PR id must fail closed'],
        [{ mergedPrs: [-3] }, /mergedPrs entries must be positive integers or strings/, 'negative PR id must fail closed'],
        [{ mergedPrs: [0] }, /mergedPrs entries must be positive integers or strings/, 'zero PR id must fail closed'],
        [{ mergedPrs: ['1.5'] }, /mergedPrs entries must be positive integers or strings/, 'float string PR id must fail closed'],
        [{ mergedPrs: ['-3'] }, /mergedPrs entries must be positive integers or strings/, 'negative string PR id must fail closed'],
      ];
      for (const [input, pattern, message] of degenerateInputs) {
        const root = makeRoot();
        assert.throws(
          () => watchVerify.recordWatchState({ root, batchId: 'b', ...input }),
          pattern,
          message
        );
        assert.equal(fs.existsSync(path.join(root, '.sdw', 'verify', 'b.json')), false, 'degenerate input must fail closed before any state write');
      }

      for (const [onDisk, pattern, message] of [
        [JSON.stringify({ batchId: 'b', mergedPrs: [7], probeResults: { 7: {} } }), /probeResults values must record an outcome/, 'empty probe result in existing on-disk state must fail closed on re-record'],
        [JSON.stringify({ batchId: 'b', mergedPrs: [7], mode: { x: 1 }, probeResults: {} }), /mode must be a string/, 'non-string mode in existing on-disk state must fail closed on re-record'],
      ]) {
        const diskRoot = makeRoot();
        fs.mkdirSync(path.join(diskRoot, '.sdw', 'verify'), { recursive: true });
        fs.writeFileSync(path.join(diskRoot, '.sdw', 'verify', 'b.json'), onDisk, 'utf8');
        assert.throws(
          () => watchVerify.recordWatchState({ root: diskRoot, batchId: 'b', mergedPrs: [7] }),
          pattern,
          message
        );
        assert.equal(fs.readFileSync(path.join(diskRoot, '.sdw', 'verify', 'b.json'), 'utf8'), onDisk, 'existing state must be unchanged when degenerate on-disk state fails closed');
      }

      const okRoot = makeRoot();
      const okState = watchVerify.recordWatchState({
        root: okRoot,
        batchId: 'b',
        mergedPrs: [7],
        probeResults: { 7: { outcome: 'passed' } },
      });
      assert.deepEqual(okState.probed, [7], 'a probe result with an outcome field must mark the PR probed');
      const again = watchVerify.recordWatchState({ root: okRoot, batchId: 'b', mergedPrs: [7, 8] });
      assert.deepEqual(again.probed, [7], 're-record must keep the probed PR');
      assert.deepEqual(again.unprobed, [8], 're-record must keep the unprobed PR visible (null mode/lastEvent defaults round-trip)');
    } finally {
      for (const root of roots) fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00618 CR-001 round-4 regression: guard rejects unresolved expansion executed through eval, shell -c, xargs, timeout, nice, env, and sudo launchers', () => {
    const { spawnSync } = require('node:child_process');
    const repoRoot = path.resolve(__dirname, '..');
    const scriptPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'scripts', 'watch_verify.cjs');
    const watchVerify = require(scriptPath);

    for (const cmd of [
      'eval $CMD',
      'eval "$CMD"',
      'eval ${CMD}',
      'eval $CMD run',
      'bash -c "$CMD"',
      'bash -c $CMD',
      'bash -c $CMD run',
      'sh -c $CMD',
      'zsh -c $CMD',
      'bash -lc $CMD',
      'xargs $CMD',
      'xargs -I{} sh -c $CMD {}',
      'xargs -I {} $CMD',
      'xargs -n 1 $CMD',
      'timeout 1 $CMD',
      'timeout 1 $CMD run',
      'timeout -k 5 1 $CMD',
      'timeout -k5 1 $CMD',
      'timeout --signal KILL 1 $CMD',
      'nice -n 10 $CMD',
      'nice -n10 $CMD',
      'nice --adjustment=10 $CMD',
      'env -u FOO $CMD',
      'env -uFOO $CMD',
      'env --unset FOO $CMD',
      'env -i $CMD',
      'sudo -u acct $CMD',
      'sudo -uacct $CMD',
      'sudo --user acct $CMD',
      `sudo --us${'er'}=acct $CMD`,
      'sudo -n $CMD',
      'sudo timeout 1 $CMD',
      'timeout 1 nice -n 10 $CMD',
      'env FOO=1 timeout 1 $CMD',
      '/usr/bin/timeout 1 $CMD',
      '/bin/bash -c $CMD',
      'exec -c $CMD',
      'command -p $CMD',
      'time -p $CMD',
      'nohup $CMD',
      'builtin $CMD',
    ]) {
      const verdict = watchVerify.guardReadOnlyCommand(cmd);
      assert.equal(verdict.allowed, false, `guard must reject unresolved expansion in executed position for "${cmd}"`);
      assert.notEqual(verdict.exitCode, 0, `guard must return non-zero exitCode for "${cmd}"`);
      assert.ok(typeof verdict.reason === 'string' && verdict.reason.trim().length > 0, `guard must return diagnostic reason for "${cmd}"`);
    }

    for (const cmd of [
      'sdw-batch status',
      'sdw-batch doctor',
      'echo $HOME',
      'echo {a,b}',
      'echo $CMD',
      'timeout 1 echo hi',
      'timeout 1 echo $HOME',
      'eval echo hi',
      'bash -c "echo hi"',
      'sdw-{batch} status',
      'env FOO=bar echo $HOME',
      'xargs echo hi',
      'nice -n 10 echo hi',
    ]) {
      assert.equal(watchVerify.guardReadOnlyCommand(cmd).allowed, true, `guard must allow read-only command "${cmd}"`);
    }

    for (const cmd of ['eval $CMD', 'bash -c $CMD', 'timeout 1 $CMD run']) {
      const res = spawnSync(process.execPath, [scriptPath, 'guard', cmd], { encoding: 'utf8' });
      assert.notEqual(res.status, 0, `CLI guard must exit non-zero for "${cmd}"`);
    }
  });

  await t.test('00618 CR-001 round-5 regression: guard fails closed on shell keywords, coproc/stdin, and unlisted launchers/interpreters with $', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const watchVerify = require(path.join(repoRoot, 'skills', 'sdw-watch-verify', 'scripts', 'watch_verify.cjs'));
    for (const cmd of [
      'if true; then $CMD run; fi',
      'if $CMD run; then echo hi; fi',
      'while true; do $CMD run; break; done',
      'while $CMD run; do echo hi; break; done',
      'until false; do $CMD run; break; done',
      'for i in 1; do $CMD run; done',
      'case 1 in 1) $CMD run;; esac',
      'coproc $CMD run',
      'bash -s <<< $CMD',
      'echo $CMD | sh',
      'stdbuf -oL $CMD run',
      'setsid -w $CMD run',
      'flock /tmp/sdw618.lock $CMD run',
      'python3 -c $CMD',
      'node -e $CMD',
      'env --split-string=$CMD run',
    ]) {
      const res = watchVerify.guardReadOnlyCommand(cmd);
      assert.equal(res.allowed, false, `guard must reject "${cmd}"`);
      assert.equal(res.exitCode, 1, `guard exitCode must be 1 for "${cmd}"`);
    }
    for (const cmd of ['if true; then echo hi; fi', 'for i in 1; do echo hi; done', 'echo $HOME']) {
      assert.equal(watchVerify.guardReadOnlyCommand(cmd).allowed, true, `guard must allow "${cmd}"`);
    }
    for (const cmd of [
      'echo $CMD | python3',
      'echo $CMD | env sh',
      'echo $CMD | timeout 1 sh',
      'bash < <(echo $CMD)',
      'source <(echo $CMD)',
      'echo `$CMD`',
      'echo $($CMD)',
      'sort --compress-program=$CMD /tmp/x.txt',
      'git -c core.pager=$CMD --paginate log',
    ]) {
      assert.equal(watchVerify.guardReadOnlyCommand(cmd).allowed, false, `guard must reject "${cmd}"`);
    }
    assert.equal(watchVerify.guardReadOnlyCommand('echo $CMD | grep foo').allowed, true, 'pure pipe filter must stay allowed');
    assert.equal(watchVerify.guardReadOnlyCommand('sort $FILE').allowed, true, 'plain sort arg must stay allowed');
    // PR #623 CI review regressions: redirect/herestring targets, $-less pipe-to-shell, and split literals
    for (const cmd of [
      'node skills/sdw-batch/scripts/sdw_batch.cjs >status run x.md',
      'sdw-batch <<<status run x.md',
      'sdw-batch >>status run x.md',
      'sdw-run >status resume',
      "printf '%s-%s %s %s\\n' sdw batch run x.md | sh",
      'echo c2R3LWJhdGNoIHJ1biB4Lm1k | base64 -d | sh',
      'python3 -c \'import subprocess; subprocess.run(["node","skills/sdw-batch/scripts/sdw_"+"batch.cjs","run","x.md"])\'',
      'node skills/sdw-batch/scripts/sdw_batch.[c]js run x.md',
      'node skills/sdw-batch/scripts/sdw_batch.{cjs} run x.md',
      'node skills/sdw-batch/scripts/sdw_{batch.cjs} run x.md',
      'node skills/sdw-batch/scripts/sdw_batch.c?js run x.md',
      'python3 -c \'import subprocess; subprocess.run(["node","skills/sdw-batch/scripts/sdw_"+"batch"+".cjs","run","x.md"])\'',
      "printf '%s%s %s %s\\n' 'node skills/sdw-batch/scripts/sdw_' 'batch.cjs' 'run' 'x.md' | xargs -I{} sh -c '{}'",
      'node */*/sdw_batc[a-z].cjs run x.md',
      "sh < <(printf '%s-%s %s %s' sdw batch run x.md)",
      "eval `printf '%s-%s %s %s' sdw batch run x.md`",
      "printf '%s-%s %s %s' sdw batch run x.md | { sh; }",
      'node skills/sdw-batch/scripts/sdw_batch.[c]js status b1; node skills/sdw-batch/scripts/sdw_batch.[c]js run x.md',
      'python3 -c \'import os; os.system("node skills/sdw-batch/scripts/sdw_"+"batch.cjs >status run x.md")\'',
      'python3 -c \'import subprocess; subprocess.run(("node","".join(("skills/sdw-batch/scripts/sdw_","batch.cjs")),"run","x.md"))\'',
      'bash +c $CMD',
      'env -iS $CMD',
      'git rebase --exec "$CMD" HEAD~1',
      'rg --pre "$CMD" pattern',
      'base64 -d <<<c2R3LWJhdGNoIHJ1biB4Lm1k >/tmp/sdw618-p.sh; sh /tmp/sdw618-p.sh',
      "printf '%s-%s %s %s' sdw batch run x.md | { echo hi; sh; }",
      'bash -s -c $CMD',
      'env --split-str=$CMD run x.md',
      'git -ccore.pager="$CMD" --paginate log',
      'awk \'BEGIN{system("sdw-" "batch run x.md")}\'',
      'sdw-batch status & sdw-batch run x.md',
      'echo hi&sdw-batch run x.md',
      'sort -o .sdw/config.json .sdw/config.json',
      'sort --output=.sdw/config.json input.txt',
      'jq -i . file.json',
      'rg --pre$CMD pattern',
    ]) {
      assert.equal(watchVerify.guardReadOnlyCommand(cmd).allowed, false, `guard must reject "${cmd}"`);
    }
  });

  await t.test('00618 CR-002 round-4 regression: recordWatchState rejects duplicate normalized probe ids and non-scalar batchId values', () => {
    const { spawnSync } = require('node:child_process');
    const repoRoot = path.resolve(__dirname, '..');
    const scriptPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'scripts', 'watch_verify.cjs');
    const watchVerify = require(scriptPath);
    const roots = [];
    const makeRoot = () => {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-watch-cr002r4-'));
      roots.push(root);
      return root;
    };
    try {
      const duplicatePayloads = [
        '{"7":{"status":"pass"},"07":{"status":"fail"}}',
        '{"7":{"status":"pass"}," 7 ":{"status":"fail"}}',
        '{"7":{"status":"pass"},"+7":{"status":"fail"}}',
      ];
      for (const payload of duplicatePayloads) {
        const root = makeRoot();
        assert.throws(
          () => watchVerify.recordWatchState({ root, batchId: 'b', mergedPrs: [7], probeResults: JSON.parse(payload) }),
          /probeResults duplicate PR id after normalization: 7/,
          `duplicate normalized probe id must fail closed for ${payload}`
        );
        assert.equal(fs.existsSync(path.join(root, '.sdw', 'verify', 'b.json')), false, 'duplicate normalized probe id must fail closed before any state write');
      }

      const diskRoot = makeRoot();
      fs.mkdirSync(path.join(diskRoot, '.sdw', 'verify'), { recursive: true });
      const duplicateOnDisk = JSON.stringify({ batchId: 'b', mergedPrs: [7], probeResults: JSON.parse(duplicatePayloads[0]) });
      fs.writeFileSync(path.join(diskRoot, '.sdw', 'verify', 'b.json'), duplicateOnDisk, 'utf8');
      assert.throws(
        () => watchVerify.recordWatchState({ root: diskRoot, batchId: 'b', mergedPrs: [7] }),
        /probeResults duplicate PR id after normalization: 7/,
        'duplicate normalized probe id in existing on-disk state must fail closed on re-record'
      );
      assert.equal(fs.readFileSync(path.join(diskRoot, '.sdw', 'verify', 'b.json'), 'utf8'), duplicateOnDisk, 'existing state must be unchanged when duplicate on-disk probe ids fail closed');

      for (const batchId of [{}, [], true, { toString: () => 'x' }]) {
        const root = makeRoot();
        assert.throws(
          () => watchVerify.recordWatchState({ root, batchId, mergedPrs: [7] }),
          /recordWatchState requires a string batchId/,
          'non-string/non-number batchId must fail closed instead of String()-coercing'
        );
        assert.equal(fs.existsSync(path.join(root, '.sdw', 'verify')), false, 'degenerate batchId must fail closed before any state write');
      }

      const numericState = watchVerify.recordWatchState({ root: makeRoot(), batchId: 123, mergedPrs: [7] });
      assert.equal(numericState.batchId, '123', 'numeric batchId must still coerce to its string form');
      const updated = watchVerify.recordWatchState({
        root: makeRoot(),
        batchId: 'b',
        mergedPrs: [7],
        probeResults: { 7: { status: 'pass' } },
      });
      assert.deepEqual(updated.probed, [7], 'a single normalized probe result must still mark the PR probed');

      const cliRoot = makeRoot();
      const cliInput = JSON.stringify({ batchId: 'b', mergedPrs: [7], probeResults: JSON.parse(duplicatePayloads[1]) });
      const cliRes = spawnSync(process.execPath, [scriptPath, 'record', '--json', cliInput, '--root', cliRoot], { encoding: 'utf8' });
      assert.notEqual(cliRes.status, 0, 'CLI record must exit non-zero for duplicate normalized probe ids');
      assert.equal(fs.existsSync(path.join(cliRoot, '.sdw', 'verify', 'b.json')), false, 'CLI record must not write state for duplicate normalized probe ids');
    } finally {
      for (const root of roots) fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00618 CR-003 round-3 regression: withIsolatedProbe guaranteed cleanup removes read-only trees and never follows symlinks', async () => {
    const { spawnSync } = require('node:child_process');
    const repoRoot = path.resolve(__dirname, '..');
    const scriptPath = path.join(repoRoot, 'skills', 'sdw-watch-verify', 'scripts', 'watch_verify.cjs');
    const watchVerify = require(scriptPath);

    const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-watch-cr003r3-repo-'));
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-watch-cr003r3-out-'));
    const stash = path.join(os.tmpdir(), `sdw-watch-cr003r3-stash-${process.pid}`);
    try {
      const git = (args) => {
        const res = spawnSync('git', args, { cwd: tmpRepo, encoding: 'utf8' });
        assert.equal(res.status, 0, `git ${args.join(' ')} failed: ${res.stderr}`);
        return res.stdout.trim();
      };
      git(['init']);
      git(['config', 'user.email', 'test@example.com']);
      git(['config', 'user.name', 'Test User']);
      fs.writeFileSync(path.join(tmpRepo, 'probe.txt'), 'isolated-ok\n', 'utf8');
      git(['add', 'probe.txt']);
      git(['commit', '-m', 'init']);
      const sha = git(['rev-parse', 'HEAD']);

      const sentinel = path.join(outside, 'sentinel.txt');
      fs.writeFileSync(sentinel, 'keep-me\n', 'utf8');

      let roDir = null;
      await watchVerify.withIsolatedProbe({ repoRoot: tmpRepo, ref: sha, label: 'cr003r3-ro' }, (dir) => {
        roDir = dir;
        const sub = path.join(dir, 'readonly-sub');
        fs.mkdirSync(sub);
        fs.writeFileSync(path.join(sub, 'held.txt'), 'held\n', 'utf8');
        fs.symlinkSync(sentinel, path.join(dir, 'inside-link.txt'));
        fs.chmodSync(sub, 0o555);
        return 'done';
      });
      assert.ok(roDir, 'read-only-tree probe callback must receive the isolated directory');
      assert.throws(() => fs.lstatSync(roDir), /ENOENT/, 'isolated directory with a read-only subdirectory must be removed after the probe');
      assert.equal(fs.readFileSync(sentinel, 'utf8'), 'keep-me\n', 'cleanup must unlink an inner symlink without touching its outside target');

      let swapDir = null;
      await watchVerify.withIsolatedProbe({ repoRoot: tmpRepo, ref: sha, label: 'cr003r3-swap' }, (dir) => {
        swapDir = dir;
        fs.renameSync(dir, stash);
        fs.symlinkSync(outside, dir, 'dir');
      });
      assert.throws(() => fs.lstatSync(swapDir), /ENOENT/, 'a probe directory swapped for a symlink must have only the link removed');
      assert.equal(fs.readFileSync(sentinel, 'utf8'), 'keep-me\n', 'cleanup must preserve the outside target of a swapped-in symlink');
      assert.equal(fs.existsSync(stash), true, 'the renamed original probe copy must be preserved for the caller, never followed through the symlink');
      fs.rmSync(stash, { recursive: true, force: true });

      assert.equal(git(['status', '--porcelain']), '', 'watched repository working tree must remain clean');
    } finally {
      try { fs.chmodSync(path.join(stash, 'noop'), 0o755); } catch (_) {}
      fs.rmSync(stash, { recursive: true, force: true });
      fs.rmSync(tmpRepo, { recursive: true, force: true });
      fs.rmSync(outside, { recursive: true, force: true });
    }
  });

  await t.test('00618 CR-004/CR-005 round-3 regression: glossary retired-token sweep is clean and probe docs anchor through withIsolatedProbe', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const glossary = fs.readFileSync(path.join(repoRoot, 'GLOSSARY.md'), 'utf8');
    assert.equal(glossary.includes('LLM-only skill such as `sdw-watch-verify`'), false, 'GLOSSARY must not describe sdw-watch-verify as an LLM-only skill with a placeholder scripts directory');
    assert.equal(glossary.includes('placeholder `scripts/`'), false, 'GLOSSARY must not claim a placeholder scripts directory for sdw-watch-verify');
    assert.equal(glossary.includes('placeholders for LLM-only skills'), false, 'GLOSSARY Product term must not carry the retired LLM-only placeholder wording');
    assert.ok(glossary.includes('`sdw-watch-verify` ships the deterministic `scripts/watch_verify.cjs`'), 'GLOSSARY Skill term must credit sdw-watch-verify with its deterministic .cjs anchor');

    for (const rel of [
      path.join('skills', 'sdw-watch-verify', 'SKILL.md'),
      path.join('skills', 'sdw-watch-verify', 'references', 'watch_verify_protocol.md'),
    ]) {
      const content = fs.readFileSync(path.join(repoRoot, rel), 'utf8');
      assert.ok(content.includes('withIsolatedProbe({ ref:'), `${rel} probe instructions must invoke withIsolatedProbe`);
      assert.equal(/mktemp -d \/tmp\/sdw-verify/.test(content), false, `${rel} must not instruct the manual mktemp probe pipeline`);
      assert.equal(/VERIFY_DIR=\$\(mktemp/.test(content), false, `${rel} must not instruct a VERIFY_DIR mktemp assignment`);
      assert.equal(/```bash[\s\S]*?VERIFY_DIR=/.test(content), false, `${rel} must not instruct the manual VERIFY_DIR bash block`);
    }
    // The protocol carries no legacy manual-pipeline tokens at all; SKILL.md
    // names the retired pipeline only in a never-use clause (the legacy
    // 00607 wording checks still bind those tokens there).
    const protocolContent = fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-watch-verify', 'references', 'watch_verify_protocol.md'), 'utf8');
    assert.equal(/trap 'rm -rf/.test(protocolContent), false, 'watch_verify_protocol.md must not instruct trap-based probe cleanup');
    assert.equal(/git archive <mergeSha> \| tar/.test(protocolContent), false, 'watch_verify_protocol.md must not instruct the manual git-archive|tar probe pipeline');
    assert.equal(/\$VERIFY_DIR/.test(protocolContent), false, 'watch_verify_protocol.md must not reference the manual VERIFY_DIR shell variable');
  });
});

test('AC3: Route project configuration & environment verification intents to sdw-config', () => {
  const prompts = [
    'Check the .sdw workspace configuration',
    'Verify environment and parse config.json settings',
    'Initialize sdw workspace in this directory'
  ];

  for (const p of prompts) {
    const res = sdwRouter.routePrompt(p);
    assert.equal(res.matched, true, `Should match prompt: "${p}"`);
    assert.equal(res.targetSkill, 'sdw-config', `Expected sdw-config for prompt: "${p}"`);
    assert.ok(res.confidence > 0, 'Confidence should be positive');
  }
});

test('AC4: Route specification authoring, formatting, listing, and archiving to sdw-spec', () => {
  const prompts = [
    'Author a new specification for customer invoicing',
    'Validate spec against EARS syntax rules',
    'List all specs registered in index.specs.md',
    'Archive completed specification 00001-sdw-implement-initial-version'
  ];

  for (const p of prompts) {
    const res = sdwRouter.routePrompt(p);
    assert.equal(res.matched, true, `Should match prompt: "${p}"`);
    assert.equal(res.targetSkill, 'sdw-spec', `Expected sdw-spec for prompt: "${p}"`);
  }
});

test('AC5: Route specification implementation, orchestration, and resumption to sdw-run', () => {
  const prompts = [
    'Start workflow to implement spec 00003-sdw-router-skill',
    'Resume orchestrator execution for run-1792396125490',
    'Check sdw-run status and conformance score of active delivery'
  ];

  for (const p of prompts) {
    const res = sdwRouter.routePrompt(p);
    assert.equal(res.matched, true, `Should match prompt: "${p}"`);
    assert.equal(res.targetSkill, 'sdw-run', `Expected sdw-run for prompt: "${p}"`);
  }
});

test('AC6: Explicit skill invocations honored directly', () => {
  const testCases = [
    { prompt: '/sdw-config check', expected: 'sdw-config' },
    { prompt: '@sdw-spec new "Create user profile"', expected: 'sdw-spec' },
    { prompt: '/sdw-run run .sdw/specs/003.md', expected: 'sdw-run' },
    { prompt: '/sdw-run status', expected: 'sdw-run' }
  ];

  for (const tc of testCases) {
    const res = sdwRouter.routePrompt(tc.prompt);
    assert.equal(res.matched, true);
    assert.equal(res.targetSkill, tc.expected);
    assert.equal(res.confidence, 1.0, 'Explicit invocation should have confidence 1.0');
    assert.equal(res.reason, 'explicit_invocation');
  }
});

test('AC7: Tied confidence disambiguation queries user with recommended default', () => {
  // "spec config" contains equal weights for sdw-spec and sdw-config
  const res = sdwRouter.routePrompt('spec config');
  assert.equal(res.matched, true);
  assert.equal(res.isAmbiguous, true, 'Flags tie as ambiguous');
  assert.ok(Array.isArray(res.candidates));
  assert.ok(res.candidates.includes('sdw-config'));
  assert.ok(res.candidates.includes('sdw-spec'));
  assert.ok(res.clarification, 'Provides clarification structure');
  assert.ok(res.clarification.question, 'Includes clarification question');
  assert.ok(res.clarification.options.length >= 2, 'Has candidate options');
  assert.ok(res.clarification.options.some(opt => opt.includes('(Recommended)')), 'Marks recommended default');
});

test('AC8: Missing or unreadable skill directory reports actionable resolution error', () => {
  // Test 1: Explicit invocation of non-existent skill
  const res = sdwRouter.routePrompt('/sdw-nonexistent');
  assert.equal(res.matched, true);
  assert.equal(res.hasError, true);
  assert.ok(res.error.includes('missing or unreadable on disk'), 'Actionable error for missing skill');
  assert.ok(res.error.includes('sdw-nonexistent'));

  // Test 2: In a temporary root where sdw-config directory has no SKILL.md
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-router-test-'));
  try {
    const skillsDir = path.join(tmpDir, 'skills');
    fs.mkdirSync(path.join(skillsDir, 'sdw-config'), { recursive: true });
    // Note: SKILL.md is deliberately not created

    const resTemp = sdwRouter.routePrompt('/sdw-config check', { root: tmpDir });
    assert.equal(resTemp.hasError, true);
    assert.ok(resTemp.error.includes('missing or unreadable on disk'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC9: Deterministic CLI helper subcommands (scan, route, doctor)', () => {
  const cliScript = path.resolve(__dirname, '../skills/sdw-router/scripts/sdw_router.cjs');
  assert.ok(fs.existsSync(cliScript), 'CLI script exists');

  // scan --json
  const scanOut = execSync(`node "${cliScript}" scan --json`, { encoding: 'utf8' });
  const scanData = JSON.parse(scanOut);
  assert.ok(scanData.total > 0);
  assert.ok(Array.isArray(scanData.skills));
  assert.ok(scanData.skills.some(s => s.name === 'sdw-router'));

  // route --json
  const routeOut = execSync(`node "${cliScript}" route "parse config.json" --json`, { encoding: 'utf8' });
  const routeData = JSON.parse(routeOut);
  assert.equal(routeData.matched, true);
  assert.equal(routeData.targetSkill, 'sdw-config');

  // doctor --json
  const doctorOut = execSync(`node "${cliScript}" doctor --json`, { encoding: 'utf8' });
  const docData = JSON.parse(doctorOut);
  assert.equal(docData.passed, true);
  assert.ok(docData.skillsCount >= 4);
});

test('AC10: Discovers skills in both canonical (skills/) and consumer (.agents/skills/) directories', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-disc-test-'));
  try {
    const canonDir = path.join(tmpDir, 'skills', 'my-canon-skill');
    const consDir = path.join(tmpDir, '.agents', 'skills', 'my-cons-skill');

    fs.mkdirSync(canonDir, { recursive: true });
    fs.mkdirSync(consDir, { recursive: true });

    fs.writeFileSync(path.join(canonDir, 'SKILL.md'), '---\nname: my-canon-skill\n---\n# Canon\n', 'utf8');
    fs.writeFileSync(path.join(consDir, 'SKILL.md'), '---\nname: my-cons-skill\n---\n# Cons\n', 'utf8');

    const discovered = sdwRouter.scanSkills({ root: tmpDir, homeDir: null });
    assert.equal(discovered.length, 2);

    const canon = discovered.find(s => s.name === 'my-canon-skill');
    const cons = discovered.find(s => s.name === 'my-cons-skill');

    assert.ok(canon, 'Discovers canonical skill');
    assert.equal(canon.locationType, 'canonical');

    assert.ok(cons, 'Discovers consumer skill');
    assert.equal(cons.locationType, 'consumer');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC11: Documents consumer AGENTS.md setup in references', () => {
  const refPath = path.resolve(__dirname, '../skills/sdw-router/references/consumer_agents_setup.md');
  assert.ok(fs.existsSync(refPath), 'consumer_agents_setup.md exists');

  const content = fs.readFileSync(refPath, 'utf8');
  assert.ok(content.includes('AGENTS.md'), 'References AGENTS.md setup');
  assert.ok(content.includes('sdw-router'), 'Explains sdw-router configuration');
  assert.ok(content.includes('progressive disclosure') || content.includes('context budget'), 'Explains context budget benefits');
});

test('AC12: Passive non-interference pass-through for unrecognized / general prompts', () => {
  const genericPrompts = [
    'Adjust the padding and margin in header navbar CSS',
    'Fix null pointer exception in payment calculation module',
    'Write a quick helper function to format currency in EUR'
  ];

  for (const p of genericPrompts) {
    const res = sdwRouter.routePrompt(p);
    assert.equal(res.matched, false, `Should not match generic prompt: "${p}"`);
    assert.equal(res.passThrough, true, `Pass-through should be true for: "${p}"`);
  }
});

test('AC13: Harness and agent agnosticism (pure Node.js 22 built-ins)', () => {
  const scriptPath = path.resolve(__dirname, '../skills/sdw-router/scripts/sdw_router.cjs');
  const code = fs.readFileSync(scriptPath, 'utf8');

  // Verify no external require calls
  const requires = [...code.matchAll(/require\(['"]([^'"]+)['"]\)/g)].map(m => m[1]);
  const allowedBuiltins = new Set(['fs', 'path', 'process', 'child_process', 'os']);

  for (const req of requires) {
    assert.ok(allowedBuiltins.has(req), `Requires must only be Node builtins. Found: "${req}"`);
  }
});

test('00403 AC1: verify spec / verify specification routes to sdw-verify (not sdw-spec)', () => {
  const prompts = [
    'verify spec 00389',
    'verify the spec 00389',
    'verify specification 00389'
  ];

  for (const p of prompts) {
    const res = sdwRouter.routePrompt(p);
    assert.equal(res.matched, true, `Should match prompt: "${p}"`);
    assert.equal(res.targetSkill, 'sdw-verify', `Expected sdw-verify for prompt: "${p}"`);
    assert.equal(res.isAmbiguous, false);
  }

  const cliScript = path.resolve(__dirname, '../skills/sdw-router/scripts/sdw_router.cjs');
  const routeOut = execSync(`node "${cliScript}" route "verify spec 00389" --json`, { encoding: 'utf8' });
  const routeData = JSON.parse(routeOut);
  assert.equal(routeData.matched, true);
  assert.equal(routeData.targetSkill, 'sdw-verify');
});

test('00403 AC2: All 20 shippable skills are covered in SKILL.md, routing_table.md, and sdw_router.cjs', async (t) => {
  const skillsDir = path.resolve(__dirname, '../skills');
  const shippableSkills = fs.readdirSync(skillsDir)
    .filter(name => name !== '.gitkeep' && fs.statSync(path.join(skillsDir, name)).isDirectory())
    .sort();
  assert.equal(shippableSkills.length, 20, `Expected 20 shippable skills, found ${shippableSkills.length}`);

  const skillMd = fs.readFileSync(path.resolve(__dirname, '../skills/sdw-router/SKILL.md'), 'utf8');
  const routingTable = fs.readFileSync(path.resolve(__dirname, '../skills/sdw-router/references/routing_table.md'), 'utf8');

  for (const skill of shippableSkills) {
    assert.ok(skillMd.includes(`\`${skill}\``), `SKILL.md missing skill "${skill}"`);
    assert.ok(routingTable.includes(`### Skill: \`${skill}\``), `routing_table.md missing section for "${skill}"`);
    if (skill !== 'sdw-router') {
      assert.ok(skillMd.includes(`../${skill}/SKILL.md`), `SKILL.md missing relative link for "${skill}"`);
      assert.ok(routingTable.includes(`../../${skill}/SKILL.md`), `routing_table.md missing Skill Reference link for "${skill}"`);
      assert.ok(Object.prototype.hasOwnProperty.call(sdwRouter.INTENT_RULES, skill), `INTENT_RULES missing "${skill}"`);
    }
  }

  // sdw-router remains explicit-invocation-only: plain "router" inside a sentence does not route to sdw-router
  const routerPhrase = sdwRouter.routePrompt('explain how the Express router works');
  assert.equal(routerPhrase.passThrough, true, 'Plain "router" must pass through');
  assert.notEqual(routerPhrase.targetSkill, 'sdw-router');

  // Newly added knownExplicitSkills report missing directory error when absent
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-router-explicit-'));
  try {
    for (const s of ['sdw-batch', 'sdw-changelog', 'sdw-memory', 'sdw-project', 'sdw-retro', 'sdw-watch-verify']) {
      const res = sdwRouter.routePrompt(s, { root: tmpDir, homeDir: null });
      assert.equal(res.matched, true, `Expected explicit match for "${s}"`);
      assert.equal(res.targetSkill, s);
      assert.equal(res.hasError, true, `Expected missing-dir error for "${s}"`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  await t.test('00456 AC3: sdw-router covers sdw-watch-verify across scan, matrix, table, intent rules, and explicit skills', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
    const scanned = sdwRouter.scanSkills({ root: repoRoot, homeDir: null });
    const watchSkill = scanned.find(skill => skill.name === 'sdw-watch-verify');
    assert.ok(watchSkill, 'scanSkills must discover sdw-watch-verify');
    assert.equal(watchSkill.locationType, 'canonical');
    assert.equal(watchSkill.hasSkillMd, true);
    assert.equal(watchSkill.readable, true);
    assert.equal(watchSkill.version, pkg.version);

    const watchRule = sdwRouter.INTENT_RULES['sdw-watch-verify'];
    assert.ok(watchRule, 'INTENT_RULES must define sdw-watch-verify');
    assert.ok(Array.isArray(watchRule.primaryKeywords) && watchRule.primaryKeywords.includes('sdw-watch-verify'));
    assert.ok(Array.isArray(watchRule.secondaryKeywords) && watchRule.secondaryKeywords.length > 0);

    for (const prompt of ['/sdw-watch-verify', '@sdw-watch-verify', 'sdw-watch-verify', 'sdw-watch-verify --auto on the active batch']) {
      const res = sdwRouter.routePrompt(prompt, { root: repoRoot, homeDir: null });
      assert.equal(res.matched, true, `Expected explicit match for "${prompt}"`);
      assert.equal(res.targetSkill, 'sdw-watch-verify', `Expected sdw-watch-verify for "${prompt}"`);
      assert.equal(res.confidence, 1.0);
      assert.equal(res.reason, 'explicit_invocation');
      assert.equal(res.isAmbiguous, false);
    }

    for (const prompt of [
      'watch and verify merged PRs',
      'Watch and verify each merged PR while the batch runs',
      'run parallel watcher to verify merged PRs'
    ]) {
      const res = sdwRouter.routePrompt(prompt, { root: repoRoot, homeDir: null });
      assert.equal(res.matched, true, `Expected intent match for "${prompt}"`);
      assert.equal(res.targetSkill, 'sdw-watch-verify', `Expected sdw-watch-verify for "${prompt}"`);
      assert.equal(res.reason, 'intent_match');
      assert.equal(res.isAmbiguous, false);
    }

    const cliScript = path.join(repoRoot, 'skills', 'sdw-router', 'scripts', 'sdw_router.cjs');
    const routeOut = execSync(`node "${cliScript}" route "watch and verify merged PRs" --json`, { encoding: 'utf8' });
    const routeData = JSON.parse(routeOut);
    assert.equal(routeData.matched, true);
    assert.equal(routeData.targetSkill, 'sdw-watch-verify');
    assert.equal(routeData.isAmbiguous, false);
  });

  await t.test('00456 NS3: monitor active batch routes to sdw-monitor and verify spec 00389 routes to sdw-verify', () => {
    const repoRoot = path.resolve(__dirname, '..');
    for (const prompt of ['monitor active batch', 'monitor batch', 'monitor active sdw-batch']) {
      const res = sdwRouter.routePrompt(prompt, { root: repoRoot, homeDir: null });
      assert.equal(res.matched, true, `Expected match for "${prompt}"`);
      assert.equal(res.isAmbiguous, false, `Expected unambiguous route for "${prompt}", got candidates: ${JSON.stringify(res.candidates)}`);
      assert.equal(res.targetSkill, 'sdw-monitor', `Expected sdw-monitor for "${prompt}"`);
    }

    for (const prompt of ['verify spec 00389', 'verify specification 00389']) {
      const res = sdwRouter.routePrompt(prompt, { root: repoRoot, homeDir: null });
      assert.equal(res.matched, true, `Expected match for "${prompt}"`);
      assert.equal(res.isAmbiguous, false, `Expected unambiguous route for "${prompt}"`);
      assert.equal(res.targetSkill, 'sdw-verify', `Expected sdw-verify for "${prompt}"`);
    }
  });

  await t.test('00456 AC4: verify_skills and sdw_doctor report 20 shipped sdw-* skills with valid evals and zero errors', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const verifyScript = path.join(repoRoot, 'scripts', 'verify_skills.cjs');
    const doctorScript = path.join(repoRoot, 'skills', 'sdw-doctor', 'scripts', 'sdw_doctor.cjs');

    const verifyOut = execSync(`node "${verifyScript}" verify`, { cwd: repoRoot, encoding: 'utf8' });
    assert.match(verifyOut, /Audited 20 skill\(s\) under skills\/:/, 'verify_skills must audit 20 shipped skills');
    assert.match(verifyOut, /eval validation: 20 eval files across 20 skills/, 'verify_skills must validate 20 eval files across 20 skills');
    assert.match(verifyOut, /\[verify_skills\] PASS:/, 'verify_skills must pass with zero errors');
    assert.doesNotMatch(verifyOut, /Audited 1[89] skill\(s\)|1[89] eval files/, 'verify_skills must not report a stale 18/19-skill count');

    const doctorJsonOut = execSync(`node "${doctorScript}" check --json`, { cwd: repoRoot, encoding: 'utf8' });
    const doctorData = JSON.parse(doctorJsonOut);
    assert.equal(doctorData.errors, 0, 'sdw-doctor must report zero skill errors');
    assert.equal(doctorData.expectedSkills.length, 20, `sdw-doctor expectedSkills must list 20 skills, got ${doctorData.expectedSkills.length}`);
    assert.ok(doctorData.expectedSkills.includes('sdw-watch-verify'), 'sdw-doctor expectedSkills must include sdw-watch-verify');
    assert.ok(doctorData.expectedSkills.includes('sdw-cleanup'), 'sdw-doctor expectedSkills must include sdw-cleanup');
    assert.equal(doctorData.presentSkills.length, 20, `sdw-doctor presentSkills must list 20 skills, got ${doctorData.presentSkills.length}`);
    assert.ok(doctorData.presentSkills.includes('sdw-watch-verify'), 'sdw-doctor presentSkills must include sdw-watch-verify');
    assert.ok(doctorData.presentSkills.includes('sdw-cleanup'), 'sdw-doctor presentSkills must include sdw-cleanup');

    const doctorTextOut = execSync(`node "${doctorScript}" check`, { cwd: repoRoot, encoding: 'utf8' });
    assert.match(doctorTextOut, /Skills:\s+20\/20 present/, 'sdw-doctor text report must show 20/20 present');
    assert.doesNotMatch(doctorTextOut, /Skills:\s+1[89]\/1[89] present/, 'sdw-doctor must not report a stale 18/19-skill denominator');
  });
});

test('00403 AC3 & AC4: Competing intents, negative cases, and new trigger phrases', () => {
  // Competing directives beat sdw-verify
  const impl = sdwRouter.routePrompt('implement spec 00389 and verify it afterwards');
  assert.equal(impl.targetSkill, 'sdw-run', 'Implementation directive must stay on sdw-run');

  const specAuthor = sdwRouter.routePrompt('create a spec for verifying login tokens');
  assert.equal(specAuthor.targetSkill, 'sdw-spec', 'Spec authoring directive must stay on sdw-spec');

  const review = sdwRouter.routePrompt('review code changes and verify implementation');
  assert.equal(review.targetSkill, 'sdw-code-review', 'Code review directive must stay on sdw-code-review');

  // Non-SDW verification and negated yolo prompts do not hijack
  const tsVerify = sdwRouter.routePrompt('verify my TypeScript types');
  assert.equal(tsVerify.matched, false);
  assert.equal(tsVerify.passThrough, true);

  const negYolo = sdwRouter.routePrompt('do not use yolo mode');
  assert.notEqual(negYolo.targetSkill, 'sdw-yolo');

  // Newly covered skills: sdw-changelog and sdw-retro
  for (const p of ['record this delivery in the changelog', 'append changelog entry', '/sdw-changelog']) {
    const res = sdwRouter.routePrompt(p);
    assert.equal(res.matched, true, `Should match "${p}"`);
    assert.equal(res.targetSkill, 'sdw-changelog', `Expected sdw-changelog for "${p}"`);
  }

  for (const p of ['run a retrospective on the completed run', 'retro run for last session', '/sdw-retro']) {
    const res = sdwRouter.routePrompt(p);
    assert.equal(res.matched, true, `Should match "${p}"`);
    assert.equal(res.targetSkill, 'sdw-retro', `Expected sdw-retro for "${p}"`);
  }

  // Newly added trigger phrases: sdw-config autoload-plan/apply, sdw-project reverse-specs
  for (const p of ['autoload-plan', 'autoload-apply']) {
    const res = sdwRouter.routePrompt(p);
    assert.equal(res.matched, true);
    assert.equal(res.targetSkill, 'sdw-config', `Expected sdw-config for "${p}"`);
  }

  const rev = sdwRouter.routePrompt('generate reverse-specs from constitution');
  assert.equal(rev.matched, true);
  assert.equal(rev.targetSkill, 'sdw-project');
});
