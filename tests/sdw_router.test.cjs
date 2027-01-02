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
