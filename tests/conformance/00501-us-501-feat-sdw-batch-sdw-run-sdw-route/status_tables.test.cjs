'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const BATCH_SKILL_MD = path.join(REPO_ROOT, 'skills', 'sdw-batch', 'SKILL.md');
const BATCH_STATUS_TABLE_MD = path.join(REPO_ROOT, 'skills', 'sdw-batch', 'references', 'status_table.md');
const RUN_SKILL_MD = path.join(REPO_ROOT, 'skills', 'sdw-run', 'SKILL.md');
const RUN_STATUS_TABLE_MD = path.join(REPO_ROOT, 'skills', 'sdw-run', 'references', 'status_table.md');
const ROUTER_SKILL_MD = path.join(REPO_ROOT, 'skills', 'sdw-router', 'SKILL.md');
const ROUTING_TABLE_MD = path.join(REPO_ROOT, 'skills', 'sdw-router', 'references', 'routing_table.md');

const BATCH_TABLE_COLUMNS = [
  '#',
  'Spec',
  'Status',
  'Step',
  'Mode',
  'PR',
  'Agent / role',
  'LLM (effort)',
  'Started (UTC)',
  'Elapsed',
];

const RUN_TABLE_COLUMNS = [
  'Step / item',
  'Status',
  'Role',
  'Agent / harness CLI',
  'Model (effort)',
  'Started (UTC)',
  'Ended / last event (UTC)',
  'Elapsed',
];

const VERBATIM_STATUSES = [
  'pending',
  'awaiting_implementation',
  'awaiting_judgment',
  'awaiting_merge',
  'running',
  'blocked',
  'completed',
  'skipped',
  'failed',
];

const EXPECTED_ROLE_STEP_MAP = [
  { role: 'refine', stepPattern: /refine`?\s*(?:->|→)\s*Step\s*2/i },
  { role: 'test', stepPattern: /test`?(?:\s+and\s+`?implement`?)?\s*(?:->|→)\s*Step\s*4/i },
  { role: 'implement', stepPattern: /`?implement`?\s*(?:->|→)\s*Step\s*4/i },
  { role: 'judge', stepPattern: /judge`?\s*(?:->|→)\s*Step\s*5/i },
  { role: 'reviewer', stepPattern: /reviewer`?(?:\s+and\s+`?fixer`?)?\s*(?:->|→)\s*Step\s*7/i },
  { role: 'fixer', stepPattern: /`?fixer`?\s*(?:->|→)\s*Step\s*7/i },
  { role: 'ship', stepPattern: /ship`?\s*(?:->|→)\s*Step\s*8/i },
  { role: 'retro', stepPattern: /retro`?\s*(?:->|→)\s*retro\s+follow-up/i },
];

function cleanEnv() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

function runNode(scriptRel, args, cwd = REPO_ROOT) {
  const res = spawnSync(process.execPath, [path.join(REPO_ROOT, scriptRel), ...args], {
    cwd,
    env: cleanEnv(),
    encoding: 'utf8',
  });
  return res;
}

function readRequiredFile(filePath, label) {
  assert.equal(
    fs.existsSync(filePath),
    true,
    `Expected ${label} to exist at ${path.relative(REPO_ROOT, filePath).replace(/\\/g, '/')}`
  );
  return fs.readFileSync(filePath, 'utf8');
}

function parseTableHeaderRows(markdown) {
  const rows = [];
  for (const line of String(markdown).split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) continue;
    const cells = trimmed.slice(1, -1).split('|').map((c) => c.trim());
    if (cells.length >= 2 && cells.every((c) => !/^:?-{2,}:?$/.test(c))) {
      rows.push(cells);
    }
  }
  return rows;
}

function lineCount(text) {
  return String(text).split(/\r?\n/).length;
}

test('AC1: sdw-batch/references/status_table.md defines Batch Queue Table and dual-table render order', () => {
  const content = readRequiredFile(BATCH_STATUS_TABLE_MD, 'Batch Queue Table reference');
  const tables = parseTableHeaderRows(content);
  assert.ok(
    tables.some((row) => row.length === BATCH_TABLE_COLUMNS.length
      && row.every((cell, idx) => cell === BATCH_TABLE_COLUMNS[idx])),
    `Expected exact Batch Queue Table header columns: ${BATCH_TABLE_COLUMNS.join(' | ')}`
  );

  // Must mandate rendering Batch Queue Table first, then Run Progress & Model Table.
  assert.match(content, /Batch Queue Table/i, 'Must name the Batch Queue Table');
  assert.match(content, /Run Progress & Model Table/i, 'Must name the Run Progress & Model Table');
  assert.match(
    content,
    /\.\.\/\.\.\/sdw-run\/references\/status_table\.md/,
    'Must reference ../../sdw-run/references/status_table.md for Table 2'
  );
  assert.match(
    content,
    /(follow(?:ed|s)?\s+(?:immediately\s+)?(?:with|by)|then|first[\s\S]{0,120}(?:second|then))[\s\S]{0,120}(Run Progress & Model Table|Table 2)/i,
    'Must explicitly order Batch Queue Table before Run Progress & Model Table in batch mode'
  );
  assert.match(content, /Batch\s+<batchId>/i, 'Must specify Batch <batchId> heading/summary line');
  assert.match(content, /loop:\s*<bool>/i, 'Summary line must include loop: <bool>');
  assert.match(content, /autoMerge:\s*<bool>/i, 'Summary line must include autoMerge: <bool>');
  assert.match(content, /as of\s+<UTC timestamp>/i, 'Summary line must include UTC timestamp');
});

test('AC1: sdw-batch/SKILL.md and sdw-router wire active batch status to render both tables in order', () => {
  const batchSkill = readRequiredFile(BATCH_SKILL_MD, 'skills/sdw-batch/SKILL.md');
  assert.ok(
    batchSkill.includes('references/status_table.md'),
    'skills/sdw-batch/SKILL.md must link references/status_table.md'
  );
  assert.match(
    batchSkill,
    /both\s+tables|Batch Queue Table[\s\S]{0,120}Run Progress & Model Table/i,
    'skills/sdw-batch/SKILL.md must state that batch mode renders both tables'
  );
  assert.ok(lineCount(batchSkill) <= 120, `skills/sdw-batch/SKILL.md must stay <= 120 lines (got ${lineCount(batchSkill)})`);

  const routerSkill = readRequiredFile(ROUTER_SKILL_MD, 'skills/sdw-router/SKILL.md');
  const routingTable = readRequiredFile(ROUTING_TABLE_MD, 'skills/sdw-router/references/routing_table.md');
  assert.ok(lineCount(routerSkill) <= 120, `skills/sdw-router/SKILL.md must stay <= 120 lines (got ${lineCount(routerSkill)})`);
  assert.match(
    `${routerSkill}\n${routingTable}`,
    /sdw-batch[\s\S]{0,200}both\s+(?:status\s+)?tables|Batch Queue Table[\s\S]{0,160}Run Progress & Model Table/i,
    'sdw-router must document rendering both tables in order when an sdw-batch session is active'
  );
  assert.ok(
    `${routerSkill}\n${routingTable}`.includes('sdw-batch/references/status_table.md')
      || `${routerSkill}\n${routingTable}`.includes('skills/sdw-batch/references/status_table.md'),
    'sdw-router must reference sdw-batch/references/status_table.md'
  );
  assert.ok(
    `${routerSkill}\n${routingTable}`.includes('sdw-run/references/status_table.md')
      || `${routerSkill}\n${routingTable}`.includes('skills/sdw-run/references/status_table.md'),
    'sdw-router must reference sdw-run/references/status_table.md'
  );
});

test('AC2: sdw-run/references/status_table.md defines 8-column Run Progress & Model Table and evidence collection order', () => {
  const content = readRequiredFile(RUN_STATUS_TABLE_MD, 'Run Progress & Model Table reference');
  const tables = parseTableHeaderRows(content);
  assert.ok(
    tables.some((row) => row.length === RUN_TABLE_COLUMNS.length
      && row.every((cell, idx) => cell === RUN_TABLE_COLUMNS[idx])),
    `Expected exact Run Progress & Model Table header columns: ${RUN_TABLE_COLUMNS.join(' | ')}`
  );

  // Numbered evidence collection order (1..6) from spec contract.
  const orderedCommands = [
    /1\.\s+.*sdw_batch\.cjs\s+status/,
    /2\.\s+.*sdw_run\.cjs\s+status\s+--run-id\s+<runId>/,
    /3\.\s+.*\.sdw\/state\/<runId>\.state\.json/,
    /4\.\s+.*sdw_runner\.cjs\s+status\s+--json/,
    /5\.\s+.*sdw_config\.cjs\s+check\s+--root\s+\.\s+--json/,
    /6\.\s+.*sdw_runner\.cjs\s+preflight\s+--root\s+\.\s+--json/,
  ];
  let prevIdx = -1;
  for (const rx of orderedCommands) {
    const match = rx.exec(content);
    assert.ok(match, `Missing ordered evidence command matching ${rx}`);
    assert.ok(match.index > prevIdx, `Evidence command out of order: ${rx}`);
    prevIdx = match.index;
  }

  assert.match(content, /As of <UTC timestamp>.*activeProfile:.*enableMultiAgent:.*preflight:/i,
    'Output contract must specify the summary first line with activeProfile, enableMultiAgent, and preflight');
  assert.match(content, /One unified table only/i, 'Output contract must require one unified table only');
  assert.match(content, /llmConfig.*>.*activeProfile.*>.*legacy.*>.*current/i,
    'Must document effective model precedence chain');
  assert.match(content, /Status:/, 'Must specify Status: summary line');
  assert.match(content, /Blocker cause -> fix:/, 'Must specify optional Blocker cause -> fix: line');
  assert.match(content, /Next:/, 'Must specify Next: summary line');
  assert.match(content, /No active batch \/ run/, 'Must document No active batch / run row');
});

test('AC2: sdw-run/SKILL.md and sdw-router wire standalone sdw-run status to render only Table 2', () => {
  const runSkill = readRequiredFile(RUN_SKILL_MD, 'skills/sdw-run/SKILL.md');
  assert.ok(
    runSkill.includes('references/status_table.md'),
    'skills/sdw-run/SKILL.md must link references/status_table.md'
  );
  assert.ok(lineCount(runSkill) <= 120, `skills/sdw-run/SKILL.md must stay <= 120 lines (got ${lineCount(runSkill)})`);

  const routerSkill = readRequiredFile(ROUTER_SKILL_MD, 'skills/sdw-router/SKILL.md');
  const routingTable = readRequiredFile(ROUTING_TABLE_MD, 'skills/sdw-router/references/routing_table.md');
  assert.match(
    `${routerSkill}\n${routingTable}`,
    /(standalone|no active batch)[\s\S]{0,180}(only[\s\S]{0,80}(Run Progress & Model Table|run table)|run table alone)/i,
    'sdw-router must specify rendering only the Run Progress & Model Table for standalone sdw-run (no active batch)'
  );
});

test('AC3: Batch Queue Table contract specifies index-ascending order, verbatim statuses, UTC timings, and LLM resolution', () => {
  const content = readRequiredFile(BATCH_STATUS_TABLE_MD, 'Batch Queue Table reference');
  assert.match(content, /manifest\.queue/, 'Must reference manifest.queue as ordering source');
  assert.match(content, /index`?\s+ascending/i, 'Must require queue ordering by index ascending');

  for (const status of VERBATIM_STATUSES) {
    assert.ok(content.includes(status), `Batch Queue Table contract must list verbatim status "${status}"`);
  }

  assert.match(content, /sdw_batch\.cjs\s+status\s+--json/, 'Must collect batch manifest via sdw_batch.cjs status --json');
  assert.match(content, /sdw_runner\.cjs\s+status\s+--json/, 'Must resolve live dispatch from sdw_runner.cjs status --json');
  assert.match(content, /sdw_config\.cjs\s+check\s+--root\s+\.\s+--json/, 'Must fall back to sdw_config.cjs check --root . --json');
  assert.match(content, /YYYY-MM-DD\s+HH:MMZ/, 'Must specify UTC timestamp format YYYY-MM-DD HH:MMZ');
  assert.match(content, /model\s*\(effort\)/i, 'Must specify model (effort) formatting');
  assert.match(content, /agent\s*\/\s*role/i, 'Must specify agent / role formatting');
  assert.match(content, /`?-`?\s+for\s+(?:queued|completed)/i, 'Must specify exact "-" fallback for queued/completed items with no active role');
});

test('INV3: sdw-batch/references/status_table.md does not duplicate Table 2 definition', () => {
  const content = readRequiredFile(BATCH_STATUS_TABLE_MD, 'Batch Queue Table reference');
  assert.match(
    content,
    /\.\.\/\.\.\/sdw-run\/references\/status_table\.md/,
    'Must link to ../../sdw-run/references/status_table.md as single source of truth'
  );
  const tables = parseTableHeaderRows(content);
  const duplicatesTable2 = tables.some(
    (row) => row.length === RUN_TABLE_COLUMNS.length
      && row.every((cell, idx) => cell === RUN_TABLE_COLUMNS[idx])
  );
  assert.equal(duplicatesTable2, false, 'sdw-batch/references/status_table.md must NOT duplicate the 8-column Run Progress & Model Table header');
});

test('INV4: Run Progress & Model Table contract binds all eight configured roles uniquely with Follow-up / unassigned fallback', () => {
  const content = readRequiredFile(RUN_STATUS_TABLE_MD, 'Run Progress & Model Table reference');
  for (const { role, stepPattern } of EXPECTED_ROLE_STEP_MAP) {
    assert.match(content, stepPattern, `Role "${role}" must be mapped to its canonical step in Table 2 contract`);
  }
  assert.ok(
    content.includes('Follow-up / unassigned (<role>)'),
    'Must specify exact trailing row label "Follow-up / unassigned (<role>)" for unbound roles'
  );
  assert.match(
    content,
    /all\s+(?:eight|8)\s+configured\s+roles\s+appear\s+exactly\s+once/i,
    'Must require all eight configured roles to appear exactly once across Table 2'
  );
});

test('INV5: status table contracts forbid absolute OS paths and require <agent> / <binary> format', () => {
  const batchContent = readRequiredFile(BATCH_STATUS_TABLE_MD, 'Batch Queue Table reference');
  const runContent = readRequiredFile(RUN_STATUS_TABLE_MD, 'Run Progress & Model Table reference');

  assert.match(runContent, /<agent>\s*\/\s*<binary>/, 'Run table contract must specify <agent> / <binary>');
  assert.match(runContent, /no\s+absolute\s+OS\s+paths|Do not include machine-specific absolute/i,
    'Run table contract must prohibit absolute OS paths');
  assert.match(batchContent, /no\s+absolute\s+OS\s+paths|project-relative/i,
    'Batch table contract must prohibit absolute OS paths');

  for (const [label, text] of [['sdw-batch/references/status_table.md', batchContent], ['sdw-run/references/status_table.md', runContent]]) {
    assert.doesNotMatch(text, /(?:\/home\/|\/Users\/|[A-Za-z]:\\)/, `${label} must not contain absolute OS paths`);
    assert.doesNotMatch(text, /\b(sdw-run-status-table|AGENTS|GLOSSARY|FEATURES|README)\.md\b/,
      `${label} must not reference repository-root files`);
  }
});

test('NS1: Run Progress & Model Table contract pins exact "-" fallback and one-line gap note without inference', () => {
  const content = readRequiredFile(RUN_STATUS_TABLE_MD, 'Run Progress & Model Table reference');
  assert.match(
    content,
    /command fails or a file is missing.*`?-`?.*note the gap in one line/is,
    'Must require exact "-" cell fallback and one-line gap note when a command fails or file is missing'
  );
  assert.match(
    content,
    /never\s+infer\s+values/i,
    'Must explicitly forbid inferring missing values'
  );
});

test('INV6: status table contracts enforce read-only guarantee', () => {
  const batchContent = readRequiredFile(BATCH_STATUS_TABLE_MD, 'Batch Queue Table reference');
  const runContent = readRequiredFile(RUN_STATUS_TABLE_MD, 'Run Progress & Model Table reference');
  for (const [label, text] of [['sdw-batch/references/status_table.md', batchContent], ['sdw-run/references/status_table.md', runContent]]) {
    assert.match(text, /read-only/i, `${label} must state read-only guarantee`);
    assert.match(text, /(no|never|do not)[\s\S]{0,80}(write|edit|mutate)/i, `${label} must forbid edits/mutations`);
  }
});

test('AC3/INV6 producer contract: repeated sdw_batch.cjs status calls are read-only, preserve index order, legacy durationMs fallback, and failed-after-completion state', (t) => {
  // Exercise producer CLI read-only guarantee with legacy + failure-after-completion manifest.
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00501-ro-'));
  t.after(() => fs.rmSync(tmpRoot, { recursive: true, force: true }));
  const stateDir = path.join(tmpRoot, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(path.join(tmpRoot, '.sdw', 'config.json'), JSON.stringify({}), 'utf8');

  const manifestPath = path.join(stateDir, 'batch-test-00501.json');
  const manifest = {
    batchId: 'test-00501',
    status: 'paused',
    currentIndex: 1,
    policy: { loop: false, autoMerge: true },
    queue: [
      {
        index: 0,
        spec: '.sdw/specs/00001-legacy.md',
        slug: '00001-legacy',
        status: 'completed',
        durationMs: 5000,
        modeDecision: { mode: 'full', basis: 'default' },
      },
      {
        index: 1,
        spec: '.sdw/specs/00002-failed-after-ok.md',
        slug: '00002-failed-after-ok',
        status: 'failed',
        runId: 'run-legacy-fail',
        startedAt: '2026-12-27T10:00:00Z',
        endedAt: '2026-12-27T10:02:07Z',
        durationMs: 127000,
        lastError: 'post-completion gate failure',
        modeDecision: { mode: 'turbo', basis: 'config-auto' },
      },
      {
        index: 2,
        spec: '.sdw/specs/00003-pending.md',
        slug: '00003-pending',
        status: 'pending',
        modeDecision: { mode: 'full', basis: 'default' },
      },
    ],
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  const beforeBytes = fs.readFileSync(manifestPath, 'utf8');
  const beforeFiles = fs.readdirSync(stateDir).sort();

  const jsonRun1 = runNode('skills/sdw-batch/scripts/sdw_batch.cjs', ['status', 'test-00501', '--root', tmpRoot, '--json']);
  assert.equal(jsonRun1.status, 0, jsonRun1.stderr);
  const parsed = JSON.parse(jsonRun1.stdout);
  assert.deepEqual(parsed.queue.map((i) => i.index), [0, 1, 2], 'manifest.queue must stay in ascending index order');
  assert.equal(parsed.queue[1].status, 'failed', 'failed-after-completion item must keep verbatim status failed');

  const textRun1 = runNode('skills/sdw-batch/scripts/sdw_batch.cjs', ['status', 'test-00501', '--root', tmpRoot]);
  const textRun2 = runNode('skills/sdw-batch/scripts/sdw_batch.cjs', ['status', 'test-00501', '--root', tmpRoot]);
  assert.equal(textRun1.status, 0, textRun1.stderr);
  assert.equal(textRun2.status, 0, textRun2.stderr);
  assert.equal(textRun1.stdout, textRun2.stdout, 'repeated status queries must produce identical output');
  assert.match(textRun1.stdout, /00001-legacy[\s\S]*completed[\s\S]*5s/, 'legacy item without timestamps must retain durationMs fallback');
  assert.match(textRun1.stdout, /00002-failed-after-ok[\s\S]*failed/, 'failed item must display verbatim failed status');
  assert.match(textRun1.stdout, /00003-pending[\s\S]*pending[\s\S]*-/, 'pending item must emit exact "-" elapsed fallback');

  const afterBytes = fs.readFileSync(manifestPath, 'utf8');
  const afterFiles = fs.readdirSync(stateDir).sort();
  assert.equal(afterBytes, beforeBytes, 'status queries must leave manifest byte-identical');
  assert.deepEqual(afterFiles, beforeFiles, 'status queries must not create or remove files in .sdw/state');
});

test('AC1/AC2/AC3 producer-consumer contract: sdw-config exposes all 8 roles, sdw-runner preflight gives agent/binary, and sdw-router preserves monitor routing', () => {
  const cfgRes = runNode('skills/sdw-config/scripts/sdw_config.cjs', ['check', '--root', REPO_ROOT, '--json']);
  assert.equal(cfgRes.status, 0, cfgRes.stderr);
  const cfg = JSON.parse(cfgRes.stdout);
  const harnessCheck = cfg.checks.find((c) => c.id === 'llm_profile_harness');
  assert.ok(harnessCheck, 'sdw-config check must report llm_profile_harness');
  const roles = harnessCheck.resolvedRoles.map((r) => r.role).sort();
  assert.deepEqual(
    roles,
    EXPECTED_ROLE_STEP_MAP.map((r) => r.role).sort(),
    'sdw-config check must resolve the exact 8 roles mapped by Table 2'
  );

  const preflightRes = runNode('skills/sdw-run/scripts/sdw_runner.cjs', ['preflight', '--root', REPO_ROOT, '--json']);
  assert.equal(preflightRes.status, 0, preflightRes.stderr);
  const preflight = JSON.parse(preflightRes.stdout);
  assert.equal(Array.isArray(preflight.checked), true, 'preflight must return checked role entries');
  for (const entry of preflight.checked) {
    assert.ok(entry.agent && entry.binary, `preflight entry for ${entry.role} must include agent and binary`);
    assert.equal(path.isAbsolute(entry.binary), false, `preflight binary token must not be an absolute path: ${entry.binary}`);
  }

  // Router dispatches batch, run, and explicit monitor flags cleanly.
  const routeChecks = [
    { prompt: 'status progress of active sdw-batch', expected: 'sdw-batch' },
    { prompt: 'status progress of active sdw-run', expected: 'sdw-run' },
    { prompt: 'sdw-monitor --once', expected: 'sdw-monitor' },
    { prompt: 'sdw-monitor --watch', expected: 'sdw-monitor' },
    { prompt: 'sdw-monitor --until run_finished', expected: 'sdw-monitor' },
  ];
  for (const { prompt, expected } of routeChecks) {
    const res = runNode('skills/sdw-router/scripts/sdw_router.cjs', ['route', prompt, '--json']);
    assert.equal(res.status, 0, res.stderr);
    const out = JSON.parse(res.stdout);
    assert.equal(out.targetSkill, expected, `Expected "${prompt}" to route to "${expected}", got "${out.targetSkill}"`);
  }
});
