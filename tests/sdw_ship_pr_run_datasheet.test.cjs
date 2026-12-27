'use strict';

// Spec 00427: generated PR bodies for a run carry an informative
// `## Run datasheet` between Delivery summary and Commits. These tests pin
// placement, fields, mode/origin, role resolution, the privacy allowlist,
// fail-open degradation, and idempotent reuse.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

const SLUG = '00427-run-datasheet';
const ROLES = ['implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];

function setupWorkspace() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-datasheet-'));
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'specs'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'state'), { recursive: true });
  const config = datasheetConfig();
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'specs', `${SLUG}.md`), [
    '---',
    'id: "427"',
    `slug: ${SLUG}`,
    'title: "Run datasheet"',
    'source: github',
    'sourceIssue: 427',
    '---',
    '# Specification — Run datasheet',
    '',
    '### Goal',
    '',
    'Reviewers see one technical datasheet in every generated pull request body. The datasheet stays informative only.',
    '',
    '### User-visible change',
    '',
    '- A datasheet section sits between delivery summary and commits.',
    '',
    '### Acceptance Criteria',
    '',
    '- AC1: place the datasheet section.',
    ''
  ].join('\n'), 'utf8');
  return { tmpDir, config };
}

function datasheetConfig() {
  const profiles = {};
  for (const role of ROLES) {
    profiles[role] = { agent: 'opencode', model: `provider/${role}-model`, effort: role === 'implement' ? 'max' : 'high' };
  }
  return {
    scmProvider: 'github',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: true,
    requiredBuild: true,
    runAllTests: true,
    securityChecksEnabled: true,
    enableTestingFeatures: true,
    enableMultiAgent: true,
    scoreMin: 9,
    automation: { autoShip: true, autoMerge: false },
    useWorktrees: true,
    enableParallelDAG: true,
    parallelDagMinAcs: 6,
    turboBatch: 'auto',
    turboGuardrailMaxAcs: 20,
    turboGuardrailMaxTargetFiles: 12,
    strictMode: false,
    autoResolveGaps: true,
    prePrDiscovery: 'block',
    implementation: { mode: 'subagent', command: 'SENTINEL_IMPL_CMD' },
    verification: { testScope: 'affected', testCommand: 'npm test' },
    dag: { maxUnits: 7, maxAcsPerUnit: 8, maxFilesPerUnit: 5 },
    constitution: { enabled: true },
    changelogEnabled: true,
    activeProfile: 'opencode',
    profiles: { opencode: profiles },
    harness: { adapter: 'opencode' },
    // Non-allowlisted sentinels that must never reach the datasheet.
    judgeCommand: 'SENTINEL_JUDGE_CMD',
    apiKey: 'SENTINEL_API_KEY',
    apiToken: 'SENTINEL_TOKEN',
    password: 'SENTINEL_PASSWORD',
    contactEmail: 'alice' + '@corp.local',
    customHome: `${['', 'ho' + 'me', 'alice'].join('/')}/secret-dir`,
    scoring: { judgeCommand: 'SENTINEL_SCORING_CMD', judgeApiEndpoint: 'https://sentinel-endpoint.example.test/api' },
    codeReview: { command: 'SENTINEL_REVIEW_CMD' },
    prePrCommand: 'SENTINEL_PREPR_CMD',
    prePrInstructions: 'SENTINEL_PREPR_INSTRUCTIONS',
    reviewFixCommand: 'SENTINEL_REVIEW_FIX_CMD'
  };
}

function completedSteps() {
  const step = (name, status, startedAt, completedAt, output) => ({
    name, status, startedAt, completedAt, output: output || {}
  });
  return {
    1: step('derivation', 'skipped', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:05.000Z', { reason: 'turbo' }),
    2: step('refinement', 'completed', '2026-01-01T00:00:05.000Z', '2026-01-01T00:00:10.000Z'),
    3: step('dag_generation', 'completed', '2026-01-01T00:00:10.000Z', '2026-01-01T00:00:15.000Z', { guardrail: 'pass', tasks: [] }),
    4: step('implementation', 'completed', '2026-01-01T00:00:15.000Z', '2026-01-01T00:00:45.000Z'),
    5: step('scoring', 'completed', '2026-01-01T00:00:45.000Z', '2026-01-01T00:00:50.000Z'),
    6: step('delivery_commit', 'completed', '2026-01-01T00:00:50.000Z', '2026-01-01T00:00:52.000Z'),
    7: step('code_review', 'completed', '2026-01-01T00:00:52.000Z', '2026-01-01T00:00:58.000Z')
  };
}

function runState(overrides = {}) {
  return {
    runId: 'run-datasheet-1',
    specSlug: SLUG,
    specPath: `.sdw/specs/${SLUG}.md`,
    mode: 'full',
    turboForced: false,
    turboAuto: false,
    turboFallback: null,
    refineMode: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:01:00.000Z',
    score: 9,
    worktrees: [],
    worktreeSkipReason: null,
    steps: completedSteps(),
    ...overrides
  };
}

function writeRunState(tmpDir, state) {
  fs.writeFileSync(
    path.join(tmpDir, '.sdw', 'state', `${state.runId}.state.json`),
    JSON.stringify(state, null, 2),
    'utf8'
  );
}

function gitExecutor() {
  return (cmd) => {
    if (cmd.startsWith('git log')) {
      return 'a1b2c3d4e5f6\x1fa1b2c3d\x1ffeat(datasheet): add run datasheet\x1fSDW Tester\x1f2026-01-01';
    }
    if (cmd.startsWith('git diff')) return 'M\tskills/sdw-ship-pr/scripts/sdw_ship_pr.cjs';
    return '';
  };
}

function datasheetSection(body) {
  const start = body.indexOf('## Run datasheet');
  assert.ok(start >= 0, 'body has a run datasheet section');
  const end = body.indexOf('## Commits', start);
  assert.ok(end > start, 'datasheet section is followed by commits');
  return body.slice(start, end);
}

function buildBody(tmpDir, config, state) {
  return sdwShipPr.buildPrBody({
    projectRoot: tmpDir,
    specSlug: SLUG,
    specTitle: 'Run datasheet',
    head: 'feature/datasheet',
    base: 'master',
    commits: [{ hash: 'a1b2c3d4e5f6', short: 'a1b2c3d', subject: 'feat(datasheet): add run datasheet', author: 'SDW Tester', date: '2026-01-01' }],
    files: ['skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs'],
    config,
    runId: state.runId
  });
}

test('00427 AC1/AC2: a run body carries the datasheet between delivery summary and commits with spec, run, duration, and step timings', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const state = runState();
    writeRunState(tmpDir, state);
    const body = buildBody(tmpDir, config, state);
    const delivery = body.indexOf('## Delivery summary');
    const datasheet = body.indexOf('## Run datasheet');
    const commits = body.indexOf('## Commits');
    assert.ok(delivery >= 0 && datasheet > delivery && commits > datasheet,
      'datasheet sits between delivery summary and commits');
    const section = datasheetSection(body);
    assert.match(section, new RegExp(`Spec file: ${SLUG}\\.md`), 'spec file name is reported');
    assert.match(section, new RegExp(`Spec slug: ${SLUG}`), 'spec slug is reported');
    assert.match(section, /Run id: run-datasheet-1/, 'run id is reported');
    assert.match(section, /Total duration: 1m 0s/, 'total duration is reported');
    assert.match(section, /\| 1 \| `derivation` \| `skipped` \| 5s \|/, 'skipped step timing is reported');
    assert.match(section, /\| turbo \|/, 'step skip reason is reported');
    assert.match(section, /\| 4 \| `implementation` \| `completed` \| 30s \|/, 'step duration is reported');
    assert.match(section, /\| 8 \| `pr_preparation` \| `n\/a` \| n\/a \|/, 'absent step renders n/a without a fabricated duration');
    assert.match(body, /## Commits/, 'existing commits section is preserved');
    assert.match(body, /## Verification/, 'existing verification section is preserved');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00427 AC3: mode and origin cover full, turbo, batch, second-pass, sandbox, standalone, and parallel/worktree execution', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const linesFor = (state) => {
      writeRunState(tmpDir, state);
      return sdwShipPr.buildRunDatasheetLines({
        projectRoot: tmpDir, specSlug: SLUG, runId: state.runId, config
      }).join('\n');
    };

    const full = linesFor(runState({ runId: 'run-full-1' }));
    assert.match(full, /Mode: full/, 'full mode is reported');
    assert.match(full, /Origin: standalone sdw-run/, 'standalone origin is the fallback');
    assert.match(full, /Execution: sequential/, 'sequential execution is reported without worktrees');

    const turbo = linesFor(runState({
      runId: 'run-turbo-1',
      mode: 'turbo',
      turboAuto: true,
      steps: { ...completedSteps(), 3: { name: 'dag_generation', status: 'skipped', output: { reason: 'turbo', guardrail: 'pass', tasks: [] } } }
    }));
    assert.match(turbo, /Mode: turbo \(auto; guardrail: pass\)/, 'turbo mode carries auto and guardrail detail');

    fs.writeFileSync(path.join(tmpDir, '.sdw', 'state', 'batch-777.json'), JSON.stringify({
      batchId: 'batch-777',
      total: 3,
      queue: [
        { index: 0, slug: 'a', runId: 'run-other-1' },
        { index: 1, slug: SLUG, runId: 'run-batch-1' },
        { index: 2, slug: 'c', runId: 'run-other-2' }
      ]
    }), 'utf8');
    const batch = linesFor(runState({ runId: 'run-batch-1' }));
    assert.match(batch, /Origin: batch-777 item 2\/3/, 'batch id and 1-based item position are reported');

    const secondPass = linesFor(runState({ runId: 'run-second-1', refineMode: true }));
    assert.match(secondPass, /Origin: second-pass/, 'second-pass origin is reported');

    const sandbox = linesFor(runState({
      runId: 'run-sandbox-1',
      sandbox: { enabled: true, path: `${['', 'ho' + 'me', 'alice'].join('/')}/clone` }
    }));
    assert.match(sandbox, /Origin: sandbox/, 'sandbox origin is reported');
    assert.doesNotMatch(sandbox, new RegExp(['', 'ho' + 'me', 'alice'].join('/')), 'sandbox absolute path is not rendered');

    const parallel = linesFor(runState({
      runId: 'run-parallel-1',
      worktrees: [{ path: `${['', 'ho' + 'me', 'alice'].join('/')}/worktree-1` }]
    }));
    assert.match(parallel, /Execution: parallel\/worktree \(1 worktree\(s\)\)/, 'parallel/worktree execution is reported');
    assert.doesNotMatch(parallel, /worktree-1/, 'worktree paths are not rendered');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00427 AC4: each role reports resolved agent, model, and effort with active profile and harness adapter', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const section = sdwShipPr.buildRunDatasheetLines({
      projectRoot: tmpDir, specSlug: SLUG, runId: 'run-roles-1', config,
      state: runState({ runId: 'run-roles-1' })
    }).join('\n');
    assert.match(section, /Active profile: opencode/, 'active profile is reported');
    assert.match(section, /Harness adapter: opencode/, 'harness adapter is reported');
    for (const role of ROLES) {
      const effort = role === 'implement' ? 'max' : 'high';
      assert.match(
        section,
        new RegExp(`\\| \`${role}\` \\| \`opencode\` \\| \`provider/${role}-model\` \\| \`${effort}\` \\|`),
        `${role} resolved agent/model/effort is reported`
      );
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00427 AC5: only allowlisted config keys render and secrets, endpoints, commands, emails, and home paths stay out of the datasheet', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const state = runState({ specPath: `${['', 'ho' + 'me', 'alice'].join('/')}/specs/00427-run-datasheet.md` });
    writeRunState(tmpDir, state);
    const section = datasheetSection(buildBody(tmpDir, config, state));
    for (const sentinel of [
      'SENTINEL_JUDGE_CMD', 'SENTINEL_API_KEY', 'SENTINEL_TOKEN', 'SENTINEL_PASSWORD',
      'SENTINEL_IMPL_CMD', 'SENTINEL_SCORING_CMD', 'SENTINEL_REVIEW_CMD',
      'SENTINEL_PREPR_CMD', 'SENTINEL_PREPR_INSTRUCTIONS', 'SENTINEL_REVIEW_FIX_CMD',
      'sentinel-endpoint.example.test', 'alice' + '@corp.local', ['', 'ho' + 'me', 'alice'].join('/')
    ]) {
      assert.ok(!section.includes(sentinel), `datasheet must not contain ${sentinel}`);
    }
    for (const driver of [
      '| `scoreMin` | `9` |', '| `scmProvider` | `github` |', '| `useWorktrees` | `true` |',
      '| `enableParallelDAG` | `true` |', '| `implementation.mode` | `subagent` |',
      '| `verification.testScope` | `affected` |', '| `dag.maxUnits` | `7` |',
      '| `automation.autoShip` | `true` |', '| `constitution.enabled` | `true` |',
      '| `harness.adapter` | `opencode` |'
    ]) {
      assert.ok(section.includes(driver), `allowlisted driver renders: ${driver}`);
    }
    assert.match(section, new RegExp(`Spec file: ${SLUG}\\.md`), 'home-path spec path collapses to its basename');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00427 AC6: explicit bodies stay verbatim without a datasheet, missing run state fails open, and standalone ships omit the section', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const explicit = sdwShipPr.buildPrBody({
      explicit: 'Hand-written notes.',
      projectRoot: tmpDir, specSlug: SLUG, head: 'feature/x', base: 'master',
      commits: [], files: [], config, runId: 'run-missing-1'
    });
    assert.strictEqual(explicit, 'Hand-written notes.', 'explicit body is preserved verbatim');
    assert.doesNotMatch(explicit, /## Run datasheet/, 'explicit body gains no datasheet');

    const missing = buildBody(tmpDir, config, runState({ runId: 'run-missing-state' }));
    const section = datasheetSection(missing);
    assert.match(section, /Run id: run-missing-state/, 'missing state still names the run');
    assert.match(section, /Total duration: n\/a/, 'missing timestamps render n/a');
    assert.match(section, /\| 1 \| `derivation` \| `n\/a` \| n\/a \|/, 'missing steps render n/a');
    assert.match(section, /Mode: full/, 'missing state defaults to full mode without throwing');

    const standalone = sdwShipPr.buildPrBody({
      projectRoot: tmpDir, specSlug: SLUG, head: 'feature/x', base: 'master',
      commits: [{ hash: 'a1b2c3d4e5f6', short: 'a1b2c3d', subject: 'feat(x): y', author: 'T', date: '2026-01-01' }],
      files: ['a.cjs'], config
    });
    assert.doesNotMatch(standalone, /## Run datasheet/, 'standalone ship without a run omits the datasheet');
    assert.match(standalone, /## Commits/, 'standalone body keeps existing sections');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00427 AC7: generation is repeatable and stripped reuse content keeps exactly one datasheet without losing foreign content', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const state = runState();
    writeRunState(tmpDir, state);
    const first = buildBody(tmpDir, config, state);
    const second = buildBody(tmpDir, config, state);
    assert.strictEqual(second, first, 'repeated generation is byte-identical');
    assert.strictEqual((first.match(/^## Run datasheet$/gm) || []).length, 1, 'generated body has one datasheet');

    const foreign = 'Reviewer notes\n\n## Run datasheet\n\n- Run id: stale-run\n\n## Notes\nKeep this paragraph.';
    const stripped = sdwShipPr.stripRunDatasheetSections(foreign);
    assert.doesNotMatch(stripped, /stale-run/, 'stale datasheet section is removed');
    assert.match(stripped, /Keep this paragraph\./, 'foreign content after the stale section survives');
    const combined = `${first}\n\n---\n\n${stripped}`;
    assert.strictEqual((combined.match(/^## Run datasheet$/gm) || []).length, 1, 'combined reuse body has exactly one datasheet');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00427 AC7: reused pull-request update carries one datasheet and preserves existing foreign content', async () => {
  const { tmpDir, config } = setupWorkspace();
  config.scmProvider = 'github';
  config.securityChecksEnabled = false;
  config.requiredBuild = false;
  config.runAllTests = false;
  config.scmCodeReviewEnabled = false;
  config.prePrCommand = '';
  config.prePrInstructions = '';
  config.constitution.enabled = false;
  const state = runState({ runId: 'run-reuse-1' });
  writeRunState(tmpDir, state);
  let updatedBody = null;
  const executor = (cmd) => {
    if (cmd.startsWith('git log')) return gitExecutor()(cmd);
    if (cmd.startsWith('git diff')) return gitExecutor()(cmd);
    if (cmd.startsWith('git rev-parse --short HEAD')) return 'a1b2c3d';
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo', visibility: 'PRIVATE' });
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 88, url: 'https://example.test/pull/88', headRefName: 'feature/datasheet', baseRefName: 'master', title: 'Existing PR' }]);
    }
    if (cmd.includes('gh pr view 88 --json body')) {
      return JSON.stringify({ body: 'Foreign reviewer notes\n\n## Run datasheet\n\n- Run id: stale-run\n\n## Notes\nKeep me.' });
    }
    if (cmd.includes('gh api') && cmd.includes('/pulls/') && cmd.includes('-X PATCH')) {
      const match = cmd.match(/--input\s+"([^"]+)"/) || cmd.match(/--input\s+(\S+)/);
      if (match && fs.existsSync(match[1])) updatedBody = JSON.parse(fs.readFileSync(match[1], 'utf8')).body;
      return '{}';
    }
    return '';
  };
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'feature/datasheet', base: 'master',
      specSlug: SLUG, runId: 'run-reuse-1'
    }, executor);
    assert.strictEqual(report.success, true);
    assert.strictEqual(report.pullRequest.reused, true);
    assert.ok(updatedBody, 'reused PR body was rewritten');
    assert.strictEqual((updatedBody.match(/^## Run datasheet$/gm) || []).length, 1, 'updated body has exactly one datasheet');
    assert.match(updatedBody, /Run id: run-reuse-1/, 'fresh datasheet carries the current run');
    assert.doesNotMatch(updatedBody, /stale-run/, 'stale datasheet content is gone');
    assert.match(updatedBody, /Foreign reviewer notes[\s\S]*Keep me\./, 'existing foreign content is preserved');
    assert.match(updatedBody, /## Commits/, 'commits section survives reuse');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00436 AC1/NS1: stale updatedAt earlier than Step 8 completedAt never renders a total shorter than the step span', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const state = runState({
      runId: 'run-stale-1',
      updatedAt: '2026-01-01T00:01:00.000Z',
      steps: {
        ...completedSteps(),
        8: { name: 'pr_preparation', status: 'completed', startedAt: '2026-01-01T00:00:50.000Z', completedAt: '2026-01-01T00:10:00.000Z', output: {} }
      }
    });
    const section = sdwShipPr.buildRunDatasheetLines({
      projectRoot: tmpDir, specSlug: SLUG, runId: state.runId, config, state
    }).join('\n');
    assert.match(section, /Total duration: 10m 0s/, 'total duration extends to the latest step end timestamp');
    assert.match(section, /\| 8 \| `pr_preparation` \| `completed` \| 9m 10s \|/, 'step duration is reported');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00436 AC1/NS4: missing timestamps render total duration n/a without fabricating elapsed time', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const noTimestamps = sdwShipPr.buildRunDatasheetLines({
      projectRoot: tmpDir, specSlug: SLUG, runId: 'run-no-ts-1', config,
      state: runState({ runId: 'run-no-ts-1', createdAt: undefined, updatedAt: undefined, steps: {} })
    }).join('\n');
    assert.match(noTimestamps, /Total duration: n\/a/, 'no usable timestamps render n/a');
    assert.match(noTimestamps, /\| 8 \| `pr_preparation` \| `n\/a` \| n\/a \|/, 'absent step renders n/a');

    const createdOnly = sdwShipPr.buildRunDatasheetLines({
      projectRoot: tmpDir, specSlug: SLUG, runId: 'run-created-only-1', config,
      state: runState({ runId: 'run-created-only-1', updatedAt: undefined, steps: {} })
    }).join('\n');
    assert.match(createdOnly, /Total duration: n\/a/, 'createdAt alone fabricates no elapsed time');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00436 AC2/AC3/NS2/NS3: retry after a failed Step 8 refreshes one datasheet to completed and updates updatedAt', async () => {
  const { tmpDir, config } = setupWorkspace();
  config.scmProvider = 'github';
  config.securityChecksEnabled = false;
  config.requiredBuild = false;
  config.runAllTests = false;
  config.scmCodeReviewEnabled = false;
  config.prePrCommand = '';
  config.prePrInstructions = '';
  config.constitution.enabled = false;
  const staleUpdatedAt = '2026-01-01T00:01:00.000Z';
  const state = runState({
    runId: 'run-retry-1',
    updatedAt: staleUpdatedAt,
    steps: {
      ...completedSteps(),
      8: { name: 'pr_preparation', status: 'failed', startedAt: '2026-01-01T00:00:50.000Z', completedAt: '2026-01-01T00:01:30.000Z', output: {} }
    }
  });
  writeRunState(tmpDir, state);
  let storedBody = 'Foreign reviewer notes\n\n## Run datasheet\n\n- Run id: stale-run\n\n## Notes\nKeep me.';
  const patchBodies = [];
  const executor = (cmd) => {
    if (cmd.startsWith('git log')) return gitExecutor()(cmd);
    if (cmd.startsWith('git diff')) return gitExecutor()(cmd);
    if (cmd.startsWith('git rev-parse --short HEAD')) return 'a1b2c3d';
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo', visibility: 'PRIVATE' });
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 88, url: 'https://example.test/pull/88', headRefName: 'feature/datasheet', baseRefName: 'master', title: 'Existing PR' }]);
    }
    if (cmd.includes('gh pr view 88 --json body')) {
      return JSON.stringify({ body: storedBody });
    }
    if (cmd.includes('gh api') && cmd.includes('/pulls/') && cmd.includes('-X PATCH')) {
      const match = cmd.match(/--input\s+"([^"]+)"/) || cmd.match(/--input\s+(\S+)/);
      if (match && fs.existsSync(match[1])) {
        storedBody = JSON.parse(fs.readFileSync(match[1], 'utf8')).body;
        patchBodies.push(storedBody);
      }
      return '{}';
    }
    return '';
  };
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'feature/datasheet', base: 'master',
      specSlug: SLUG, runId: 'run-retry-1'
    }, executor);
    assert.strictEqual(report.success, true);
    assert.strictEqual(report.pullRequest.reused, true);
    assert.ok(patchBodies.length > 0, 'reused PR body was rewritten');
    const finalBody = patchBodies[patchBodies.length - 1];
    assert.strictEqual((finalBody.match(/^## Run datasheet$/gm) || []).length, 1, 'final body has exactly one datasheet');
    assert.doesNotMatch(finalBody, /\| 8 \| `pr_preparation` \| `failed`/, 'superseded failed Step 8 is not retained');
    assert.match(finalBody, /\| 8 \| `pr_preparation` \| `completed` \|/, 'final completed Step 8 is rendered');
    assert.match(finalBody, /Foreign reviewer notes[\s\S]*Keep me\./, 'existing foreign content is preserved');
    assert.match(finalBody, /## Commits/, 'commits section survives retry');

    const persisted = JSON.parse(fs.readFileSync(
      path.join(tmpDir, '.sdw', 'state', 'run-retry-1.state.json'), 'utf8'));
    assert.strictEqual(persisted.steps[8].status, 'completed', 'persisted Step 8 is completed');
    assert.ok(persisted.updatedAt && persisted.updatedAt !== staleUpdatedAt,
      'persisted updatedAt is refreshed, not the stale failed-attempt value');
    assert.ok(Date.parse(persisted.updatedAt) >= Date.parse(persisted.steps[8].completedAt),
      'persisted updatedAt reaches the Step 8 completion time');
    assert.ok(finalBody.includes(persisted.steps[8].completedAt),
      'final body carries the persisted Step 8 completion timestamp');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00427 AC9: ship_protocol.md documents the datasheet fields, allowlist, placement, and fail-open behavior', () => {
  const repoRoot = path.resolve(__dirname, '..');
  const protocol = fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-ship-pr', 'references', 'ship_protocol.md'), 'utf8');
  assert.match(protocol, /### 3\.3 Run Datasheet Section/, 'protocol names the datasheet subsection');
  assert.match(protocol, /between `## Delivery summary` and `## Commits`/, 'protocol states the placement');
  assert.match(protocol, /total duration/i, 'protocol names the total duration field');
  assert.match(protocol, /skip reason/, 'protocol names step skip reasons');
  assert.match(protocol, /batch-<id> item <n>\/<total>/, 'protocol names the batch origin form');
  assert.match(protocol, /second-pass/, 'protocol names second-pass origin');
  assert.match(protocol, /standalone sdw-run/, 'protocol names the standalone fallback');
  assert.match(protocol, /`judgeCommand`/, 'protocol names excluded custom command text');
  assert.match(protocol, /fail-open/, 'protocol states fail-open rendering');
  assert.match(protocol, /informative only/, 'protocol states the datasheet never changes gates');
  assert.match(protocol, /exactly one datasheet/, 'protocol states idempotent reuse');
});

test('00437 AC1/NS1: durations rounding to 60 seconds carry into minutes and never render 60s', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const base = Date.parse('2026-01-01T00:00:00.000Z');
    const stepRowFor = (ms, runId) => {
      const state = runState({
        runId,
        steps: {
          ...completedSteps(),
          4: {
            name: 'implementation', status: 'completed',
            startedAt: new Date(base).toISOString(),
            completedAt: new Date(base + ms).toISOString(),
            output: {}
          }
        }
      });
      const lines = sdwShipPr.buildRunDatasheetLines({
        projectRoot: tmpDir, specSlug: SLUG, runId, config, state
      });
      const row = lines.find((line) => line.startsWith('| 4 |'));
      assert.ok(row, `step 4 row renders for ${ms}ms`);
      return { row, section: lines.join('\n') };
    };

    for (const [ms, expected] of [
      [119499, '1m 59s'],
      [119500, '2m 0s'],
      [119999, '2m 0s'],
      [3599999, '60m 0s'],
      [59999, '1m 0s']
    ]) {
      const { row, section } = stepRowFor(ms, `run-00437-ac1-${ms}`);
      assert.ok(row.includes(`| ${expected} |`), `${ms}ms renders ${expected}: ${row}`);
      assert.ok(!row.includes('60s'), `${ms}ms must not render 60s: ${row}`);
      assert.doesNotMatch(section, /60s/, `${ms}ms datasheet must not contain 60s`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00437 AC2/NS2: sub-minute, exact-minute, and normal minute-plus-second formatting is preserved', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const base = Date.parse('2026-01-01T00:00:00.000Z');
    const stepRowFor = (ms, runId) => {
      const state = runState({
        runId,
        steps: {
          ...completedSteps(),
          4: {
            name: 'implementation', status: 'completed',
            startedAt: new Date(base).toISOString(),
            completedAt: new Date(base + ms).toISOString(),
            output: {}
          }
        }
      });
      const lines = sdwShipPr.buildRunDatasheetLines({
        projectRoot: tmpDir, specSlug: SLUG, runId, config, state
      });
      const row = lines.find((line) => line.startsWith('| 4 |'));
      assert.ok(row, `step 4 row renders for ${ms}ms`);
      return row;
    };

    for (const [ms, expected] of [
      [500, '500ms'],
      [5000, '5s'],
      [59500, '59.5s'],
      [60000, '1m 0s'],
      [61000, '1m 1s'],
      [90000, '1m 30s']
    ]) {
      const row = stepRowFor(ms, `run-00437-ac2-${ms}`);
      assert.ok(row.includes(`| ${expected} |`), `${ms}ms renders ${expected}: ${row}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00437 AC3/NS3: missing or negative step durations render n/a', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const base = Date.parse('2026-01-01T00:00:00.000Z');
    const negative = runState({
      runId: 'run-00437-negative',
      steps: {
        ...completedSteps(),
        4: {
          name: 'implementation', status: 'completed',
          startedAt: new Date(base + 1000).toISOString(),
          completedAt: new Date(base).toISOString(),
          output: {}
        }
      }
    });
    const negativeLines = sdwShipPr.buildRunDatasheetLines({
      projectRoot: tmpDir, specSlug: SLUG, runId: negative.runId, config, state: negative
    });
    const negativeRow = negativeLines.find((line) => line.startsWith('| 4 |'));
    assert.ok(negativeRow && negativeRow.includes('| n/a |'), `negative duration renders n/a: ${negativeRow}`);

    const missing = runState({ runId: 'run-00437-missing', steps: {} });
    const missingLines = sdwShipPr.buildRunDatasheetLines({
      projectRoot: tmpDir, specSlug: SLUG, runId: missing.runId, config, state: missing
    });
    const missingRow = missingLines.find((line) => line.startsWith('| 4 |'));
    assert.ok(missingRow && missingRow.includes('| n/a |'), `missing duration renders n/a: ${missingRow}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00445 AC3/NS3: Step 4 with null startedAt derives start and duration from task dispatchedAt', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const dispatchedAt = '2026-12-27T05:44:31.959Z';
    const taskCompletedAt = '2026-12-27T05:47:02.326Z';
    const stepCompletedAt = '2026-12-27T05:47:05.773Z';
    const state = runState({
      runId: 'run-00445-step4',
      createdAt: '2026-12-27T05:44:18.791Z',
      updatedAt: '2026-12-27T05:47:31.607Z',
      steps: {
        ...completedSteps(),
        3: { name: 'dag_generation', status: 'skipped', startedAt: null, completedAt: '2026-12-27T05:44:31.934Z', output: { reason: 'turbo' } },
        4: {
          name: 'implementation', status: 'completed', startedAt: null, completedAt: stepCompletedAt, output: {},
          tasks: { 'task-turbo': { dispatchedAt, completedAt: taskCompletedAt } },
          gates: { test: { status: 'passed', durationMs: 2291 } }
        }
      }
    });
    const lines = sdwShipPr.buildRunDatasheetLines({ projectRoot: tmpDir, specSlug: SLUG, runId: state.runId, config, state });
    const row4 = lines.find((line) => line.startsWith('| 4 |'));
    assert.ok(row4 && row4.includes('| 2m 34s |'), `Step 4 duration derives from task dispatchedAt: ${row4}`);
    assert.ok(row4.includes(`| ${dispatchedAt} |`), `Step 4 started renders task dispatchedAt ahead of preceding-step evidence: ${row4}`);

    const gateState = runState({
      runId: 'run-00445-gate',
      steps: {
        ...completedSteps(),
        4: {
          name: 'implementation', status: 'completed', startedAt: null, completedAt: stepCompletedAt, output: {},
          tasks: { 'task-turbo': { completedAt: taskCompletedAt } },
          gates: { test: { status: 'passed', durationMs: 2291 } }
        }
      }
    });
    const gateLines = sdwShipPr.buildRunDatasheetLines({ projectRoot: tmpDir, specSlug: SLUG, runId: gateState.runId, config, state: gateState });
    const gateRow4 = gateLines.find((line) => line.startsWith('| 4 |'));
    const gateDerivedStart = new Date(Date.parse(stepCompletedAt) - 2291).toISOString();
    assert.ok(gateRow4 && gateRow4.includes('| 2.3s |'), `Step 4 duration derives from gate durationMs: ${gateRow4}`);
    assert.ok(gateRow4.includes(`| ${gateDerivedStart} |`), `Step 4 started derives from gate durationMs: ${gateRow4}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00445 AC2/NS2: skipped steps with null startedAt derive start from preceding step completedAt', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const state = runState({
      runId: 'run-00445-skipped',
      steps: {
        ...completedSteps(),
        3: { name: 'dag_generation', status: 'skipped', startedAt: null, completedAt: '2026-01-01T00:00:15.000Z', output: { reason: 'turbo' } },
        5: { name: 'scoring', status: 'skipped', startedAt: null, completedAt: '2026-01-01T00:00:50.000Z', output: { reason: 'turbo' } },
        7: { name: 'code_review', status: 'skipped', startedAt: null, completedAt: '2026-01-01T00:00:58.000Z', output: { reason: 'turbo' } }
      }
    });
    const lines = sdwShipPr.buildRunDatasheetLines({ projectRoot: tmpDir, specSlug: SLUG, runId: state.runId, config, state });
    const rowFor = (n) => lines.find((line) => line.startsWith(`| ${n} |`));
    assert.ok(rowFor(3).includes('| 5s | 2026-01-01T00:00:10.000Z |'), `skipped Step 3 derives start from Step 2 completedAt: ${rowFor(3)}`);
    assert.ok(rowFor(5).includes('| 5s | 2026-01-01T00:00:45.000Z |'), `skipped Step 5 derives start from Step 4 completedAt: ${rowFor(5)}`);
    assert.ok(rowFor(7).includes('| 6s | 2026-01-01T00:00:52.000Z |'), `skipped Step 7 derives start from Step 6 completedAt: ${rowFor(7)}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00445 AC3: legacy missing start falls back to state-file createdAt and mtime evidence', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const created = runState({
      runId: 'run-00445-created',
      steps: { 1: { name: 'derivation', status: 'completed', startedAt: null, completedAt: '2026-01-01T00:00:05.000Z', output: {} } }
    });
    const createdLines = sdwShipPr.buildRunDatasheetLines({ projectRoot: tmpDir, specSlug: SLUG, runId: created.runId, config, state: created });
    const createdRow = createdLines.find((line) => line.startsWith('| 1 |'));
    assert.ok(createdRow.includes('| 5s | 2026-01-01T00:00:00.000Z |'), `Step 1 derives start from state createdAt: ${createdRow}`);

    const mtimeState = runState({
      runId: 'run-00445-mtime',
      steps: { 1: { name: 'derivation', status: 'completed', startedAt: null, completedAt: '2026-01-01T00:00:05.000Z', output: {} } }
    });
    writeRunState(tmpDir, mtimeState);
    const stateFile = path.join(tmpDir, '.sdw', 'state', 'run-00445-mtime.state.json');
    const mtime = new Date('2026-01-01T00:00:02.000Z');
    fs.utimesSync(stateFile, mtime, mtime);
    const mtimeLines = sdwShipPr.buildRunDatasheetLines({ projectRoot: tmpDir, specSlug: SLUG, runId: mtimeState.runId, config });
    const mtimeRow = mtimeLines.find((line) => line.startsWith('| 1 |'));
    assert.ok(mtimeRow.includes('| 3s | 2026-01-01T00:00:02.000Z |'), `Step 1 derives start from state-file mtime: ${mtimeRow}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00445 AC4/NS4: step with no timing evidence renders n/a duration and - started without fabrication', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const state = runState({
      runId: 'run-00445-untimestamped',
      createdAt: undefined,
      updatedAt: undefined,
      steps: { 4: { name: 'implementation', status: 'completed', startedAt: null, completedAt: '2026-01-01T00:00:05.000Z', output: {} } }
    });
    const lines = sdwShipPr.buildRunDatasheetLines({ projectRoot: tmpDir, specSlug: SLUG, runId: state.runId, config, state });
    const row4 = lines.find((line) => line.startsWith('| 4 |'));
    assert.ok(row4.includes('| n/a | - | 2026-01-01T00:00:05.000Z |'), `untimestamped Step 4 renders n/a and -: ${row4}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00445 review: gate duration exceeding completedAt epoch falls through instead of emitting a negative ISO timestamp', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const completedAt = '2026-01-01T00:00:10.000Z';
    const oversizedDurationMs = Date.parse(completedAt) + 60_000;
    const state = runState({
      runId: 'run-00445-oversized-gate',
      createdAt: undefined,
      updatedAt: undefined,
      steps: {
        4: {
          name: 'implementation',
          status: 'completed',
          startedAt: null,
          completedAt,
          gates: { test: { status: 'passed', durationMs: oversizedDurationMs } },
          tasks: { 'task-1': { status: 'completed', completedAt: '2026-01-01T00:00:04.000Z' } }
        }
      }
    });
    const lines = sdwShipPr.buildRunDatasheetLines({ projectRoot: tmpDir, specSlug: SLUG, runId: state.runId, config, state });
    const row4 = lines.find((line) => line.startsWith('| 4 |'));
    assert.ok(row4.includes('| 6s | 2026-01-01T00:00:04.000Z |'), `oversized gate duration falls through to task completedAt: ${row4}`);
    assert.ok(!row4.includes('1969-'), `must not emit pre-epoch ISO timestamp: ${row4}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
