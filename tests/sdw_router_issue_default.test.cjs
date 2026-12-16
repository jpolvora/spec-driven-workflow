'use strict';

// 00172 AC5 (Test Authoring: Workflows & Integration).
// While an sdw-run or sdw-batch is active and SCM is configured and
// authenticated, a spec/issue authoring request must create only the remote SCM
// issue, leave git status and the current branch byte-identical, and report the
// issue URL. TDD RED: sdw_router.cjs has no active-work detection and no SCM
// routing default yet, so the remote-route assertions below fail until the
// implementation lands. The inactive/completed regression case stays green.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const sdwRouter = require('../skills/sdw-router/scripts/sdw_router.cjs');
const { validate } = require('../skills/sdw-spec/scripts/validate_spec.cjs');

const FAKE_ISSUE_URL = 'https://github.com/org/repo/issues/4242';
// CR-004 adjustment: a title-only authoring directive no longer yields an
// invented criterion, so the fixture carries a real user requirement for the
// active-routing success assertions.
const PROMPT = [
  'create a spec for user notifications',
  '- The system must show user notifications in a notification center.'
].join('\n');

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function git(root, args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function gitSnapshot(root) {
  return {
    status: git(root, ['status', '--porcelain']),
    branch: git(root, ['branch', '--show-current'])
  };
}

function installSkillDescriptor() {
  const skillRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-router-skill-'));
  const skillDir = path.join(skillRoot, 'skills', 'sdw-spec');
  fs.mkdirSync(skillDir, { recursive: true });
  const skillMdPath = path.join(skillDir, 'SKILL.md');
  fs.writeFileSync(skillMdPath, '---\nname: sdw-spec\n---\n# sdw-spec\n', 'utf8');
  return {
    root: skillRoot,
    skills: [{
      name: 'sdw-spec',
      path: skillDir,
      skillMdPath,
      hasSkillMd: true,
      readable: true,
      locationType: 'canonical',
      invocationNames: ['sdw-spec'],
      version: '0.0.0'
    }]
  };
}

function writeRunState(stateDir, name, status) {
  const file = path.join(stateDir, name);
  fs.writeFileSync(file, JSON.stringify({
    runId: name.replace(/\.state\.json$/, ''),
    specSlug: '00172-active-fixture',
    status,
    createdAt: '2026-12-15T00:00:00.000Z'
  }, null, 2), 'utf8');
}

function writeBatchManifest(stateDir, name, status, itemStatuses) {
  fs.writeFileSync(path.join(stateDir, name), JSON.stringify({
    batchId: name.replace(/\.json$/, ''),
    status,
    createdAt: '2026-12-15T00:00:00.000Z',
    items: itemStatuses.map((s, i) => ({ slug: `fixture-${i}`, status: s }))
  }, null, 2), 'utf8');
}

function setupWorkspace({ active = true } = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-router-issue-'));
  git(tmpDir, ['init']);
  git(tmpDir, ['config', 'user.name', 'SDW Test']);
  git(tmpDir, ['config', 'user.email', 'tester@example.com']);

  const sdwDir = path.join(tmpDir, '.sdw');
  const specsDir = path.join(sdwDir, 'specs');
  const stateDir = path.join(sdwDir, 'state');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    scmProvider: 'github'
  }, null, 2), 'utf8');
  fs.writeFileSync(path.join(specsDir, 'index.specs.md'), '# Spec Index\n\n| ID | Title |\n|---|---|\n', 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'README.md'), '# Test project\n', 'utf8');
  // The documented CLI entry point scans skills from the workspace root, so
  // the fixture workspace carries a minimal canonical sdw-spec descriptor.
  const workspaceSkillDir = path.join(tmpDir, 'skills', 'sdw-spec');
  fs.mkdirSync(workspaceSkillDir, { recursive: true });
  fs.writeFileSync(path.join(workspaceSkillDir, 'SKILL.md'), '---\nname: sdw-spec\n---\n# sdw-spec\n', 'utf8');
  // Runtime state (including the scm-created dedupe record) is gitignored like
  // the canonical repo, so AC5 git status stays byte-identical.
  fs.writeFileSync(path.join(tmpDir, '.gitignore'), '.sdw/state/*\n!.sdw/state/.gitkeep\n', 'utf8');
  if (active) {
    writeRunState(stateDir, 'run-00172-active.state.json', 'in_progress');
  }

  git(tmpDir, ['add', '-A']);
  git(tmpDir, ['commit', '-m', 'baseline']);
  return { tmpDir, sdwDir, specsDir, stateDir, descriptor: installSkillDescriptor() };
}

function cleanupWorkspace(ws) {
  fs.rmSync(ws.tmpDir, { recursive: true, force: true });
  fs.rmSync(ws.descriptor.root, { recursive: true, force: true });
}

// A fake gh CLI makes the capability probe (command -v gh / gh auth status)
// report installed+authenticated and makes `gh issue create` return a URL,
// without touching a real provider or network.
function installFakeGh(url, options = {}) {
  const binDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-fake-gh-'));
  const logPath = path.join(binDir, 'invocations.log');
  const issueCreateAction = options.failCreate
    ? `printf '%s\\n' 'simulated provider failure' >&2; exit 1`
    : `printf '%s\\n' '${url}'; exit 0`;
  const script = [
    '#!/bin/sh',
    `printf '%s\\n' "$*" >> '${logPath}'`,
    `prev=''`,
    'for a in "$@"; do',
    `  if [ "$prev" = "--body-file" ]; then cat "$a" >> '${logPath}.body' 2>/dev/null || true; fi`,
    '  prev="$a"',
    'done',
    'if [ "$1" = "auth" ] && [ "$2" = "status" ]; then exit 0; fi',
    `if [ "$1" = "issue" ] && [ "$2" = "create" ]; then ${issueCreateAction}; fi`,
    'exit 0',
    ''
  ].join('\n');
  fs.writeFileSync(path.join(binDir, 'gh'), script, { mode: 0o755 });
  return { binDir, logPath };
}

function withFakeGh(url, fn, options = {}) {
  const { binDir, logPath } = installFakeGh(url, options);
  const originalPath = process.env.PATH;
  process.env.PATH = `${binDir}${path.delimiter}${originalPath || ''}`;
  try {
    return fn({ logPath });
  } finally {
    if (originalPath === undefined) delete process.env.PATH;
    else process.env.PATH = originalPath;
    fs.rmSync(binDir, { recursive: true, force: true });
  }
}

function callRoute(ws, prompt) {
  const logs = [];
  const originalLog = console.log;
  console.log = (...args) => { logs.push(args.map(String).join(' ')); };
  let route;
  try {
    route = sdwRouter.routePrompt(prompt, { root: ws.tmpDir, skills: ws.descriptor.skills });
  } finally {
    console.log = originalLog;
  }
  return { route, blob: `${JSON.stringify(route)}\n${logs.join('\n')}` };
}

function loadActiveHelper() {
  const candidates = ['isRunOrBatchActive', 'isRunActive', 'detectActiveRunOrBatch'];
  for (const name of candidates) {
    if (typeof sdwRouter[name] === 'function') return sdwRouter[name];
  }
  throw new Error(
    '00172 AC5: sdw_router.cjs must export isRunOrBatchActive(config) to detect an active run or batch.'
  );
}

function activeFlag(value) {
  if (typeof value === 'boolean') return value;
  if (value && typeof value === 'object') {
    if (typeof value.active === 'boolean') return value.active;
    if (typeof value.isActive === 'boolean') return value.isActive;
  }
  return Boolean(value);
}

function isRemoteIssueRoute(route) {
  if (!route) return false;
  const opts = route.options || {};
  const explicit = [opts.target, opts.subcommand, opts.mode, opts.destination, route.target, route.destination];
  if (explicit.some(v => /^(scm|remote|issue|scm-issue|github-issue|ado-work-item)$/i.test(String(v || '')))) {
    return true;
  }
  const blob = JSON.stringify(route);
  return /["'](?:scm|remote)[-_ ]?issue["']/i.test(blob)
    || /["']subcommand["']\s*:\s*["']issue["']/i.test(blob)
    || /["']target["']\s*:\s*["']scm["']/i.test(blob);
}

function snapshotDir(dir) {
  const out = {};
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, name);
    out[name] = fs.statSync(full).isFile() ? fs.readFileSync(full, 'utf8') : '<dir>';
  }
  return out;
}

// ---------------------------------------------------------------------------
// AC5: active run/batch detection (spec step 3)
// ---------------------------------------------------------------------------

test('00172 AC5: active run/batch detection is read-only across repeated attempts and legacy records', () => {
  const isActive = loadActiveHelper();
  const ws = setupWorkspace({ active: false });
  const cfg = {
    ...JSON.parse(fs.readFileSync(path.join(ws.sdwDir, 'config.json'), 'utf8')),
    root: ws.tmpDir,
    projectRoot: ws.tmpDir,
    stateDir: ws.stateDir
  };

  const check = (expected, label) => {
    const before = snapshotDir(ws.stateDir);
    const got = activeFlag(isActive(cfg));
    assert.deepStrictEqual(snapshotDir(ws.stateDir), before, 'detection must not mutate state files');
    assert.strictEqual(got, expected, label);
  };

  try {
    // Missing state directory reads inactive.
    fs.rmSync(ws.stateDir, { recursive: true, force: true });
    check(false, 'a missing state directory reads inactive');
    fs.mkdirSync(ws.stateDir, { recursive: true });

    // Empty state directory reads inactive.
    check(false, 'an empty state directory reads inactive');

    // Legacy run record with no new marker fields still drives activity from status.
    writeRunState(ws.stateDir, 'run-legacy.state.json', 'in_progress');
    check(true, 'a legacy in-progress run reads active');

    // Repeated attempt with a distinct non-terminal status stays active.
    writeRunState(ws.stateDir, 'run-legacy.state.json', 'awaiting_approval');
    check(true, 'a second non-terminal status still reads active');

    // Failure after completion: the same run flips terminal on a later attempt.
    writeRunState(ws.stateDir, 'run-legacy.state.json', 'completed');
    check(false, 'a completed run reads inactive on the next attempt');

    fs.rmSync(path.join(ws.stateDir, 'run-legacy.state.json'), { force: true });
    writeRunState(ws.stateDir, 'run-failed.state.json', 'failed');
    check(false, 'a failed run reads inactive');

    fs.rmSync(path.join(ws.stateDir, 'run-failed.state.json'), { force: true });
    fs.writeFileSync(path.join(ws.stateDir, 'run-corrupt.state.json'), '{not json', 'utf8');
    check(false, 'an unreadable run state reads inactive, not a crash');

    fs.rmSync(path.join(ws.stateDir, 'run-corrupt.state.json'), { force: true });
    writeBatchManifest(ws.stateDir, 'batch-paused.json', 'paused', ['in_progress']);
    check(true, 'a paused batch with an in-flight item reads active');

    fs.rmSync(path.join(ws.stateDir, 'batch-paused.json'), { force: true });
    writeBatchManifest(ws.stateDir, 'batch-done.json', 'completed', []);
    check(false, 'a completed batch reads inactive');
  } finally {
    cleanupWorkspace(ws);
  }
});

test('00172 AC5: only the newest batch manifest by mtime drives active/inactive detection', () => {
  const isActive = loadActiveHelper();
  const ws = setupWorkspace({ active: false });
  const cfg = {
    ...JSON.parse(fs.readFileSync(path.join(ws.sdwDir, 'config.json'), 'utf8')),
    root: ws.tmpDir,
    projectRoot: ws.tmpDir,
    stateDir: ws.stateDir
  };
  const setMtime = (name, iso) => {
    const file = path.join(ws.stateDir, name);
    const when = new Date(iso);
    fs.utimesSync(file, when, when);
  };

  try {
    // Older paused/in-flight manifest + newer completed manifest -> inactive.
    writeBatchManifest(ws.stateDir, 'batch-older.json', 'paused', ['in_progress']);
    writeBatchManifest(ws.stateDir, 'batch-newer.json', 'completed', []);
    setMtime('batch-older.json', '2026-12-15T00:00:00.000Z');
    setMtime('batch-newer.json', '2026-12-15T01:00:00.000Z');
    assert.strictEqual(
      activeFlag(isActive(cfg)),
      false,
      'newer completed batch must override an older in-flight manifest'
    );

    // Inverse: older completed manifest + newer paused/in-flight manifest -> active.
    setMtime('batch-older.json', '2026-12-15T01:00:00.000Z');
    setMtime('batch-newer.json', '2026-12-15T00:00:00.000Z');
    assert.strictEqual(
      activeFlag(isActive(cfg)),
      true,
      'newer in-flight batch must override an older completed manifest'
    );

    // Unreadable newest manifest reads inactive without falling back to older ones.
    fs.writeFileSync(path.join(ws.stateDir, 'batch-newest-corrupt.json'), '{not json', 'utf8');
    setMtime('batch-newest-corrupt.json', '2026-12-15T02:00:00.000Z');
    assert.strictEqual(
      activeFlag(isActive(cfg)),
      false,
      'an unreadable newest manifest reads inactive without falling back'
    );
  } finally {
    cleanupWorkspace(ws);
  }
});

// ---------------------------------------------------------------------------
// AC5: active + configured + authenticated routing (spec steps 2 and 4)
// ---------------------------------------------------------------------------

test('00172 AC5: active run + configured + authenticated SCM routes authoring to the remote issue and leaves git byte-identical', () => {
  const ws = setupWorkspace({ active: true });
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const before = gitSnapshot(ws.tmpDir);
      const registryBefore = fs.readFileSync(path.join(ws.specsDir, 'index.specs.md'), 'utf8');
      const specsBefore = fs.readdirSync(ws.specsDir).sort();

      const { route, blob } = callRoute(ws, PROMPT);

      assert.strictEqual(route && route.matched, true, 'an authoring prompt must still match the router');
      assert.ok(!route.hasError, `routing must not error: ${JSON.stringify(route)}`);
      assert.ok(
        isRemoteIssueRoute(route),
        `active + configured + authenticated work must route to the SCM issue path: ${JSON.stringify(route)}`
      );
      assert.ok(blob.includes(FAKE_ISSUE_URL), `the created issue URL must be reported: ${blob}`);

      const invocations = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
      assert.match(invocations, /issue create/, 'the remote issue must actually be created through the provider CLI');

      assert.deepStrictEqual(gitSnapshot(ws.tmpDir), before, 'git status and branch must stay byte-identical');
      assert.strictEqual(
        fs.readFileSync(path.join(ws.specsDir, 'index.specs.md'), 'utf8'),
        registryBefore,
        'the registry must stay byte-identical'
      );
      assert.deepStrictEqual(fs.readdirSync(ws.specsDir).sort(), specsBefore, 'no local spec may be written');
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

test('00172 AC5: a paused batch with an in-flight item routes authoring to the remote issue', () => {
  const ws = setupWorkspace({ active: false });
  writeBatchManifest(ws.stateDir, 'batch-active.json', 'paused', ['in_progress']);
  try {
    withFakeGh(FAKE_ISSUE_URL, () => {
      // CR-004 adjustment: carry a real requirement so the active batch still
      // exercises the remote issue route instead of the title-only refusal.
      const { route, blob } = callRoute(ws, 'author a spec for csv export\n- The export must include a header row.');
      assert.strictEqual(route && route.matched, true);
      assert.ok(isRemoteIssueRoute(route), `an active batch must route to the SCM issue path: ${JSON.stringify(route)}`);
      assert.ok(blob.includes(FAKE_ISSUE_URL), `the issue URL must be reported: ${blob}`);
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// Remediation (judge AC1/AC3): the body the provider actually receives on
// the active router path must be the shared two-layer scaffold output, not
// a router-local inline template, and must pass authoring validation so a
// later import needs no re-authoring.
test('00172 AC1/AC3 remediation: router-created issue body captured at the provider passes authoring validation', () => {
  const ws = setupWorkspace({ active: true });
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const { route, blob } = callRoute(ws, PROMPT);
      assert.ok(blob.includes(FAKE_ISSUE_URL), `the issue URL must be reported: ${blob}`);
      assert.ok(isRemoteIssueRoute(route), `active work must route to the SCM issue path: ${JSON.stringify(route)}`);

      const bodyPath = `${logPath}.body`;
      assert.ok(fs.existsSync(bodyPath), 'the provider create call must receive a --body-file');
      const body = fs.readFileSync(bodyPath, 'utf8');
      const planIndex = body.indexOf('## Implementation Plan');
      assert.ok(planIndex > 0, `captured body must include ## Implementation Plan: ${body.slice(0, 400)}`);
      const h1Match = body.match(/^#\s+(.+)$/m);
      assert.ok(h1Match, 'captured body must open with an H1 title');
      const titleMatch = body.match(/^title:\s*"([^"]+)"\s*$/m);
      assert.ok(titleMatch, 'captured body frontmatter must include a title');
      assert.equal(h1Match[1], titleMatch[1], 'H1 title must match the frontmatter title');
      for (const heading of ['## Part 1 — For humans', '## Part 2 — For the implementing agent']) {
        assert.ok(!body.includes(heading), `captured body must not carry retired heading ${heading}`);
      }
      for (const topic of ['Goal:', 'Why:', 'User-visible change:', 'Scope:', 'Out of scope:', 'Human-owned decisions:']) {
        assert.ok(body.includes(topic), `captured body human area must cover topic: ${topic}`);
      }
      const part1 = body.slice(0, planIndex);
      assert.ok(part1.includes(PROMPT), `human area must carry the user request text verbatim: ${JSON.stringify(PROMPT)}`);
      const area2 = body.slice(planIndex);
      assert.match(area2, /^\s*\d+\.\s+\S/m, 'Implementation Plan must carry ordered steps');
      assert.match(area2, /Done when:/, 'Implementation Plan steps must carry Done when: gates');
      assert.match(area2, /^- AC\d+:\s+.*\bshall\b/im, 'Implementation Plan must carry EARS acceptance criteria');
      const acLines = area2.match(/^- AC\d+:\s+.*$/gm) || [];
      assert.ok(
        acLines.some(line => /user notifications/i.test(line)),
        `criteria must reflect the user request, got: ${JSON.stringify(acLines)}`
      );
      assert.ok(
        !body.includes('The system shall keep git status, the current branch, and the specs registry byte-identical'),
        'fixed router boilerplate criterion must not be published'
      );
      assert.ok(
        !body.includes('The system shall create only the remote SCM issue for'),
        'old title-derived boilerplate criterion must not be published'
      );
      assert.ok(!body.includes('Producers: createRemoteIssue()'), 'fixed implementation-internal invariant must not be published');
      assert.match(area2, /invariants/i, 'Implementation Plan must cover invariants');
      assert.match(area2, /negative/i, 'Implementation Plan must cover negative scenarios');
      assert.match(area2, /validate_spec\.cjs --mode=authoring/, 'Implementation Plan must carry validation commands');

      const res = validate(body, { mode: 'authoring' });
      assert.equal(res.format, 'canonical', 'router-created body must read exactly "canonical"');
      assert.equal(res.ok, true, `router-created body must pass authoring validation: ${JSON.stringify(res.errors)}`);
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

test('00172 CR-003: router carries explicit user requirements into the human area and EARS criteria', () => {
  const ws = setupWorkspace({ active: true });
  const prompt = [
    'create a spec for CSV export',
    '- The export must include a header row.',
    '- The export must exclude archived rows.'
  ].join('\n');
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const { route, blob } = callRoute(ws, prompt);
      assert.ok(blob.includes(FAKE_ISSUE_URL), `the issue URL must be reported: ${blob}`);
      assert.ok(isRemoteIssueRoute(route), `active work must route to the SCM issue path: ${JSON.stringify(route)}`);
      const body = fs.readFileSync(`${logPath}.body`, 'utf8');
      const area2Index = body.indexOf('## Implementation Plan');
      const part1 = body.slice(0, area2Index);
      assert.ok(part1.includes(prompt), 'human area must carry the full user request verbatim');
      const area2 = body.slice(area2Index);
      assert.match(area2, /^- AC\d+:\s+The export shall include a header row\.$/m, 'first user requirement becomes an EARS criterion');
      assert.match(area2, /^- AC\d+:\s+The export shall exclude archived rows\.$/m, 'second user requirement becomes an EARS criterion');
      assert.ok(!body.includes('keep git status, the current branch, and the specs registry byte-identical'), 'no unrelated boilerplate criterion');
      const res = validate(body, { mode: 'authoring' });
      assert.equal(res.format, 'canonical');
      assert.equal(res.ok, true, `router-created body must pass authoring validation: ${JSON.stringify(res.errors)}`);
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-004: a title-only authoring directive must not publish an invented
// self-referential EARS criterion. With no substantive requirement sentences,
// structured input carries no criteria and authoring validation refuses the
// create before the provider CLI is invoked.
test('00172 CR-004: title-only active authoring prompt is refused with zero provider issue calls and no invented criterion', () => {
  const ws = setupWorkspace({ active: true });
  const routedTitleOnlyPrompts = [
    'create a spec for user notifications',
    'write a spec for dark mode',
    '/sdw-spec Create an issue for the export button'
  ];
  const bareIssuePrompt = 'Create an issue for the export button';
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const beforeGit = gitSnapshot(ws.tmpDir);
      const beforeSpecs = snapshotDir(ws.specsDir);

      // The structured input derived from any authoring-verb-only prompt
      // carries no criteria or steps, so authoring validation refuses it.
      for (const prompt of [bareIssuePrompt, ...routedTitleOnlyPrompts]) {
        const input = sdwRouter.remoteIssueInputFromPrompt(prompt, 'Export button');
        assert.deepEqual(input.acceptanceCriteria, [], `no invented criterion may be derived from ${JSON.stringify(prompt)}`);
        assert.deepEqual(input.steps, [], `no invented step may be derived from ${JSON.stringify(prompt)}`);
      }

      for (const prompt of routedTitleOnlyPrompts) {
        const { route, blob } = callRoute(ws, prompt);
        assert.ok(
          !isRemoteIssueRoute(route),
          `title-only prompt must not route to a remote issue: ${prompt}: ${JSON.stringify(route)}`
        );
        assert.ok(
          !blob.includes(FAKE_ISSUE_URL),
          `title-only prompt must not publish an issue URL: ${prompt}: ${blob}`
        );
        const reason = String((route && (route.scmFallbackReason || route.notice)) || '');
        assert.match(
          reason,
          /refused|acceptance[\s-]*criteria|criteria/i,
          `refusal must name the authoring validation failure for ${JSON.stringify(prompt)}: ${JSON.stringify(route)}`
        );
        assert.ok(
          !/The system shall (?:create|author|draft|write|open|file) (?:an? )?(?:issue|spec|specification)/i.test(blob),
          `invented self-referential criterion must not be published: ${prompt}: ${blob}`
        );
      }

      // The bare "Create an issue for X" wording stays a clean pass-through
      // (no recognized spec intent), and still never publishes a criterion.
      const bare = callRoute(ws, bareIssuePrompt);
      assert.ok(!bare.route || !bare.route.hasError);
      assert.ok(!isRemoteIssueRoute(bare.route), `bare issue wording must not create a remote issue: ${JSON.stringify(bare.route)}`);
      assert.ok(!bare.blob.includes(FAKE_ISSUE_URL), `bare issue wording must not publish an issue URL: ${bare.blob}`);
      assert.ok(
        !/The system shall (?:create|author|draft|write|open|file) (?:an? )?(?:issue|spec|specification)/i.test(bare.blob),
        `invented self-referential criterion must not be published: ${bare.blob}`
      );

      const invocations = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
      assert.doesNotMatch(
        invocations,
        /issue create/,
        `provider issue create must never be invoked for title-only prompts: ${invocations}`
      );
      assert.ok(!fs.existsSync(`${logPath}.body`), 'no issue body may be published for title-only prompts');
      assert.deepStrictEqual(gitSnapshot(ws.tmpDir), beforeGit, 'refusal must leave git byte-identical');
      assert.deepStrictEqual(snapshotDir(ws.specsDir), beforeSpecs, 'refusal must not write a local spec');
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-R3-001: pronoun-led requirement sentences must normalize to a generic
// "The system shall ..." subject instead of emitting "The it/they/this shall".
test('00172 CR-R3-001: pronoun-led requirement sentences publish exact normalized criteria', () => {
  const ws = setupWorkspace({ active: true });
  const prompt = [
    'create a spec for user notifications',
    '- It must show a bell icon.',
    '- They should retry failed deliveries.',
    '- This must keep the badge count current.',
    '- That must record the read timestamp.'
  ].join('\n');
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const { route, blob } = callRoute(ws, prompt);
      assert.ok(blob.includes(FAKE_ISSUE_URL), `the issue URL must be reported: ${blob}`);
      assert.ok(isRemoteIssueRoute(route), `active work must route to the SCM issue path: ${JSON.stringify(route)}`);
      const body = fs.readFileSync(`${logPath}.body`, 'utf8');
      const area2 = body.slice(body.indexOf('## Implementation Plan'));
      const acLines = (area2.match(/^- AC\d+:\s+.*$/gm) || [])
        .map(line => line.replace(/^- AC\d+:\s+/, ''));
      assert.deepStrictEqual(acLines, [
        'The system shall show a bell icon.',
        'The system shall retry failed deliveries.',
        'The system shall keep the badge count current.',
        'The system shall record the read timestamp.'
      ]);
      assert.ok(!/\bThe (?:it|they|this|that)\b/i.test(acLines.join('\n')), 'no garbled pronoun subject may be published');
      const res = validate(body, { mode: 'authoring' });
      assert.equal(res.format, 'canonical');
      assert.equal(res.ok, true, `router-created body must pass authoring validation: ${JSON.stringify(res.errors)}`);
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-R3-002: a leading authoring directive followed by a separator and real
// requirement content must be stripped before the criterion is normalized.
test('00172 CR-R3-002: directive-colon-requirement publishes criteria with no authoring verb', () => {
  const ws = setupWorkspace({ active: true });
  const prompt = [
    'create a spec for cache behavior',
    'create an issue: the app should cache results; it shall expire after 5 minutes'
  ].join('\n');
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const { route, blob } = callRoute(ws, prompt);
      assert.ok(blob.includes(FAKE_ISSUE_URL), `the issue URL must be reported: ${blob}`);
      assert.ok(isRemoteIssueRoute(route), `active work must route to the SCM issue path: ${JSON.stringify(route)}`);
      const body = fs.readFileSync(`${logPath}.body`, 'utf8');
      const area2 = body.slice(body.indexOf('## Implementation Plan'));
      const acLines = (area2.match(/^- AC\d+:\s+.*$/gm) || [])
        .map(line => line.replace(/^- AC\d+:\s+/, ''));
      assert.deepStrictEqual(acLines, [
        'The app shall cache results.',
        'The system shall expire after 5 minutes.'
      ]);
      assert.ok(
        !/\b(?:create|author|draft|write|open|file|new)\s+(?:an?\s+)?(?:issue|spec|specification)\b/i.test(acLines.join('\n')),
        'the authoring verb must never appear inside published criterion text'
      );
      const res = validate(body, { mode: 'authoring' });
      assert.equal(res.format, 'canonical');
      assert.equal(res.ok, true, `router-created body must pass authoring validation: ${JSON.stringify(res.errors)}`);
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-R4-001: existential, determiner, quantifier, and pronoun subjects must
// normalize to grammatical criteria instead of emitting "The there/both/each shall".
test('00172 CR-R4-001: existential, determiner, quantifier, and pronoun subjects publish exact normalized criteria', () => {
  const ws = setupWorkspace({ active: true });
  const prompt = [
    'create a spec for access controls',
    '- There must be a header row.',
    '- Both must succeed.',
    '- Nothing must be lost.',
    '- Everything shall be logged.',
    '- These must keep working.',
    '- Each user must see alerts.',
    '- Someone must approve it.',
    '- All rows must be validated.',
    '- Any user must sign in.',
    '- None must remain.',
    '- No row must be skipped.',
    '- Every row must be logged.',
    '- Some rows must be validated.',
    '- Neither must fail.',
    '- Either must succeed.',
    '- It must show a bell icon.'
  ].join('\n');
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const { route, blob } = callRoute(ws, prompt);
      assert.ok(blob.includes(FAKE_ISSUE_URL), `the issue URL must be reported: ${blob}`);
      assert.ok(isRemoteIssueRoute(route), `active work must route to the SCM issue path: ${JSON.stringify(route)}`);
      const body = fs.readFileSync(`${logPath}.body`, 'utf8');
      const area2 = body.slice(body.indexOf('## Implementation Plan'));
      const acLines = (area2.match(/^- AC\d+:\s+.*$/gm) || [])
        .map(line => line.replace(/^- AC\d+:\s+/, ''));
      assert.deepStrictEqual(acLines, [
        'The system shall have a header row.',
        'The system shall ensure both succeed.',
        'The system shall ensure nothing is lost.',
        'The system shall ensure everything is logged.',
        'The system shall ensure these keep working.',
        'The system shall ensure each user sees alerts.',
        'The system shall ensure someone approves it.',
        'The system shall ensure all rows are validated.',
        'The system shall ensure any user signs in.',
        'The system shall ensure none remain.',
        'The system shall ensure no row is skipped.',
        'The system shall ensure every row is logged.',
        'The system shall ensure some rows are validated.',
        'The system shall ensure neither fails.',
        'The system shall ensure either succeeds.',
        'The system shall show a bell icon.'
      ]);
      assert.ok(
        !/\bThe (?:there|both|nothing|everything|these|those|each|someone|all|any|none|no|every|some|neither|either)\b/i.test(acLines.join('\n')),
        'no garbled determiner/quantifier subject may be published'
      );
      const res = validate(body, { mode: 'authoring' });
      assert.equal(res.format, 'canonical');
      assert.equal(res.ok, true, `router-created body must pass authoring validation: ${JSON.stringify(res.errors)}`);
    });
    const negated = sdwRouter.remoteIssueInputFromPrompt(
      '- There must not be a blank row.\n- Someone must not approve it.',
      'Access controls'
    );
    assert.deepStrictEqual(negated.acceptanceCriteria, [
      'The system shall not have a blank row.',
      'The system shall ensure someone does not approve it.'
    ]);
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-R4-002: an authoring directive with a title segment before the separator
// must be stripped so neither the authoring verb nor the title leaks into the
// published criterion.
test('00172 CR-R4-002: directive with colon title strips the prefix and publishes only requirement criteria', () => {
  const ws = setupWorkspace({ active: true });
  const prompt = [
    'create a spec for export behavior',
    'create a spec for x: the export must include a header row',
    'create a spec for x - the export must exclude archived rows',
    'Please create an issue titled Export cleanup: the export must include column names',
    'can you draft a specification for cache behavior; it must expire after 5 minutes',
    'write a spec for telemetry - the system must log failures'
  ].join('\n');
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const { route, blob } = callRoute(ws, prompt);
      assert.ok(blob.includes(FAKE_ISSUE_URL), `the issue URL must be reported: ${blob}`);
      assert.ok(isRemoteIssueRoute(route), `active work must route to the SCM issue path: ${JSON.stringify(route)}`);
      const body = fs.readFileSync(`${logPath}.body`, 'utf8');
      const area2 = body.slice(body.indexOf('## Implementation Plan'));
      const acLines = (area2.match(/^- AC\d+:\s+.*$/gm) || [])
        .map(line => line.replace(/^- AC\d+:\s+/, ''));
      assert.deepStrictEqual(acLines, [
        'The export shall include a header row.',
        'The export shall exclude archived rows.',
        'The export shall include column names.',
        'The system shall expire after 5 minutes.',
        'The system shall log failures.'
      ]);
      assert.ok(
        !/\b(?:create|author|draft|write|open|file|new)\b/i.test(acLines.join('\n')),
        'the authoring verb must never appear inside published criterion text'
      );
      assert.ok(
        !/\btitled\b|\bfor x\b/i.test(acLines.join('\n')),
        'the directive title must never appear inside published criterion text'
      );
      const res = validate(body, { mode: 'authoring' });
      assert.equal(res.format, 'canonical');
      assert.equal(res.ok, true, `router-created body must pass authoring validation: ${JSON.stringify(res.errors)}`);
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-R5-001: existential relative clauses must keep the noun phrase instead of
// dropping it when the predicate after the modal is not a be-form.
test('00172 CR-R5-001: existential relative clauses preserve the subject noun phrase', () => {
  const ws = setupWorkspace({ active: true });
  const prompt = [
    'create a spec for row validation',
    '- There are two rows that must match.',
    '- There is a row that should be validated.',
    '- There is no bug that must be fixed.',
    '- There is a row which must be validated.'
  ].join('\n');
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const { route, blob } = callRoute(ws, prompt);
      assert.ok(blob.includes(FAKE_ISSUE_URL), `the issue URL must be reported: ${blob}`);
      assert.ok(isRemoteIssueRoute(route), `active work must route to the SCM issue path: ${JSON.stringify(route)}`);
      const body = fs.readFileSync(`${logPath}.body`, 'utf8');
      const area2 = body.slice(body.indexOf('## Implementation Plan'));
      const acLines = (area2.match(/^- AC\d+:\s+.*$/gm) || [])
        .map(line => line.replace(/^- AC\d+:\s+/, ''));
      assert.deepStrictEqual(acLines, [
        'The system shall ensure there are two rows that must match.',
        'The system shall ensure there is a row that should be validated.',
        'The system shall ensure there is no bug that must be fixed.',
        'The system shall ensure there is a row which must be validated.'
      ]);
      const res = validate(body, { mode: 'authoring' });
      assert.equal(res.format, 'canonical');
      assert.equal(res.ok, true, `router-created body must pass authoring validation: ${JSON.stringify(res.errors)}`);
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-R5-002: modal-less clauses with existential, quantifier, and subject+aux
// shapes must not receive the raw "The system shall <clause>" prefix garble.
test('00172 CR-R5-002: modal-less existential, quantifier, subject+aux, and imperative clauses normalize grammatically', () => {
  const ws = setupWorkspace({ active: true });
  const prompt = [
    'create a spec for access controls',
    '- There is no fallback path.',
    '- Anyone can view the page.',
    '- No one can delete rows.',
    '- Nothing can be lost.',
    '- Neither option may crash.',
    '- Some users are allowed.',
    '- Show a bell icon.'
  ].join('\n');
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const { route, blob } = callRoute(ws, prompt);
      assert.ok(blob.includes(FAKE_ISSUE_URL), `the issue URL must be reported: ${blob}`);
      assert.ok(isRemoteIssueRoute(route), `active work must route to the SCM issue path: ${JSON.stringify(route)}`);
      const body = fs.readFileSync(`${logPath}.body`, 'utf8');
      const area2 = body.slice(body.indexOf('## Implementation Plan'));
      const acLines = (area2.match(/^- AC\d+:\s+.*$/gm) || [])
        .map(line => line.replace(/^- AC\d+:\s+/, ''));
      assert.deepStrictEqual(acLines, [
        'The system shall have no fallback path.',
        'The system shall ensure anyone can view the page.',
        'The system shall ensure no one can delete rows.',
        'The system shall ensure nothing can be lost.',
        'The system shall ensure neither option may crash.',
        'The system shall ensure some users are allowed.',
        'The system shall show a bell icon.'
      ]);
      assert.ok(
        !/\bThe system shall (?:there|anyone|no one|nothing|neither|some)\b/i.test(acLines.join('\n')),
        'no raw modal-less subject clause may be published'
      );
      const res = validate(body, { mode: 'authoring' });
      assert.equal(res.format, 'canonical');
      assert.equal(res.ok, true, `router-created body must pass authoring validation: ${JSON.stringify(res.errors)}`);
    });
    const plain = sdwRouter.remoteIssueInputFromPrompt('create an issue: there is no fallback path', 'Fallback');
    assert.deepStrictEqual(plain.acceptanceCriteria, ['The system shall have no fallback path.']);
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-R5-003: a title segment after an authoring directive separator must be
// stripped so only the requirement clause is published.
test('00172 CR-R5-003: double directive-colon strips the title segment before the requirement', () => {
  const ws = setupWorkspace({ active: true });
  const prompt = [
    'create a spec for login behavior',
    'create an issue: Login fix: the app must cache results',
    'create an issue: Login fix: the app must reject empty passwords'
  ].join('\n');
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const { route, blob } = callRoute(ws, prompt);
      assert.ok(blob.includes(FAKE_ISSUE_URL), `the issue URL must be reported: ${blob}`);
      assert.ok(isRemoteIssueRoute(route), `active work must route to the SCM issue path: ${JSON.stringify(route)}`);
      const body = fs.readFileSync(`${logPath}.body`, 'utf8');
      const area2 = body.slice(body.indexOf('## Implementation Plan'));
      const acLines = (area2.match(/^- AC\d+:\s+.*$/gm) || [])
        .map(line => line.replace(/^- AC\d+:\s+/, ''));
      assert.deepStrictEqual(acLines, [
        'The app shall cache results.',
        'The app shall reject empty passwords.'
      ]);
      assert.ok(
        !/\bLogin fix\b|\bcreate an issue\b/i.test(acLines.join('\n')),
        'the directive and title segment must never leak into published criteria'
      );
      const res = validate(body, { mode: 'authoring' });
      assert.equal(res.format, 'canonical');
      assert.equal(res.ok, true, `router-created body must pass authoring validation: ${JSON.stringify(res.errors)}`);
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-R6-001..004: generalized modal-less subject+aux, relative-pronoun
// subjects, mixed-modals, and descriptive existentials preserve full content.
test('00172 CR-R6-001..004: bare-noun aux, relative subjects, mixed modals, and descriptive existentials publish exact criteria', () => {
  const ws = setupWorkspace({ active: true });
  const prompt = [
    'create a spec for access controls',
    '- Users can log in.',
    '- Admins may approve requests.',
    '- Customers are allowed to export data.',
    '- Passwords cannot be empty.',
    '- Who can edit the page must be recorded.',
    '- Which rows must match.',
    '- Anyone may view the page and must log in.',
    '- Users can log in and must see the dashboard.',
    '- There is a bug where login fails.',
    '- There are two rows that match.'
  ].join('\n');
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const { route, blob } = callRoute(ws, prompt);
      assert.ok(blob.includes(FAKE_ISSUE_URL), `the issue URL must be reported: ${blob}`);
      assert.ok(isRemoteIssueRoute(route), `active work must route to the SCM issue path: ${JSON.stringify(route)}`);
      const body = fs.readFileSync(`${logPath}.body`, 'utf8');
      const area2 = body.slice(body.indexOf('## Implementation Plan'));
      const acLines = (area2.match(/^- AC\d+:\s+.*$/gm) || [])
        .map(line => line.replace(/^- AC\d+:\s+/, ''));
      assert.deepStrictEqual(acLines, [
        'The system shall ensure users can log in.',
        'The system shall ensure admins may approve requests.',
        'The system shall ensure customers are allowed to export data.',
        'The system shall ensure passwords cannot be empty.',
        'The system shall define who can edit the page must be recorded.',
        'The system shall define which rows must match.',
        'The system shall ensure anyone may view the page and must log in.',
        'The system shall ensure users can log in and must see the dashboard.',
        'The system shall ensure there is a bug where login fails.',
        'The system shall ensure there are two rows that match.'
      ]);
      assert.ok(
        !/\bThe system shall (?:users|admins|customers|passwords|who|which)\b/i.test(acLines.join('\n')),
        'no raw modal-less or relative subject clause may be published'
      );
      const res = validate(body, { mode: 'authoring' });
      assert.equal(res.format, 'canonical');
      assert.equal(res.ok, true, `router-created body must pass authoring validation: ${JSON.stringify(res.errors)}`);
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-R6-001: existential who/whose/whom relatives must keep the whole clause,
// negation, and requirement modal under the ensure-form.
test('00172 CR-R6-001: existential wh-relatives preserve clause, negation, and modal', () => {
  const cases = [
    ['Create an issue: there are users who must be notified', 'The system shall ensure there are users who must be notified.'],
    ['Create an issue: there are no users who must be notified', 'The system shall ensure there are no users who must be notified.'],
    ['Create an issue: there is a user whose account must be locked', 'The system shall ensure there is a user whose account must be locked.'],
    ['Create an issue: there is someone who must approve', 'The system shall ensure there is someone who must approve.'],
    ['Create an issue: there are users who shall receive an email', 'The system shall ensure there are users who shall receive an email.'],
    ['Create an issue: there are no users whom the admin must notify', 'The system shall ensure there are no users whom the admin must notify.'],
    ['Create an issue: there is a cache that must be cleared', 'The system shall ensure there is a cache that must be cleared.']
  ];
  for (const [prompt, expected] of cases) {
    const input = sdwRouter.remoteIssueInputFromPrompt(prompt, 'Probe');
    assert.deepStrictEqual(input.acceptanceCriteria, [expected], `unexpected criteria for ${JSON.stringify(prompt)}`);
  }
});

// CR-R6-002: wh-ever subjects must use ensure-form with the clause and modal intact.
test('00172 CR-R6-002: wh-ever subjects keep the whole clause and modal under ensure', () => {
  const cases = [
    ['Create an issue: whoever approves must sign the record', 'The system shall ensure whoever approves must sign the record.'],
    ['Create an issue: whatever it is must be logged', 'The system shall ensure whatever it is must be logged.'],
    ['Create an issue: whichever option is selected must be logged', 'The system shall ensure whichever option is selected must be logged.'],
    ['Create an issue: whenever the job fails it must retry', 'The system shall ensure whenever the job fails it must retry.'],
    ['Create an issue: wherever data is stored it must be encrypted', 'The system shall ensure wherever data is stored it must be encrypted.']
  ];
  for (const [prompt, expected] of cases) {
    const input = sdwRouter.remoteIssueInputFromPrompt(prompt, 'Probe');
    assert.deepStrictEqual(input.acceptanceCriteria, [expected], `unexpected criteria for ${JSON.stringify(prompt)}`);
  }
});

// CR-R6-003: if/then conditionals with or without commas normalize to EARS
// without a mid-sentence capitalized "The".
test('00172 CR-R6-003: if/then conditionals normalize to EARS without mid-sentence capitalization', () => {
  const cases = [
    ['Create an issue: if there are errors then log them', 'If there are errors, then the system shall log them.'],
    ['Create an issue: if there are errors, then the system must log them', 'If there are errors, then the system shall log them.'],
    ['Create an issue: if there are errors, then log them', 'If there are errors, then the system shall log them.'],
    ['Create an issue: if there are errors, then it must log them', 'If there are errors, then the system shall log them.'],
    ['Create an issue: when the job fails then notify the admin', 'When the job fails, the system shall notify the admin.']
  ];
  for (const [prompt, expected] of cases) {
    const input = sdwRouter.remoteIssueInputFromPrompt(prompt, 'Probe');
    assert.deepStrictEqual(input.acceptanceCriteria, [expected], `unexpected criteria for ${JSON.stringify(prompt)}`);
  }
});

// CR-R5-001..004: modal-less subject+verb, quantifier-of subjects,
// existential-relative modality, and wh-subject fragments publish exact
// content-preserving criteria through the fake SCM provider.
test('00172 CR-R5-001..004: modal-less subjects, quantifier-of, existential relatives, and wh clauses publish exact criteria', () => {
  const ws = setupWorkspace({ active: true });
  const prompt = [
    'create a spec for access controls',
    '- Users log in.',
    '- Tokens expire after 5 minutes.',
    '- Sessions time out daily.',
    '- Admins approve requests.',
    '- This keeps the badge current.',
    '- Each of the rows must be validated.',
    '- Each of the users must see alerts.',
    '- Every one of the rows must be logged.',
    '- One of the users must approve it.',
    '- There is no bug that must be fixed.',
    '- There is a row which must be validated.',
    '- There are two rows that must match.',
    '- Who must approve the request.',
    '- Which rows must match.',
    '- Which rows that match must be exported.',
    '- Show a bell icon.'
  ].join('\n');
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const { route, blob } = callRoute(ws, prompt);
      assert.ok(blob.includes(FAKE_ISSUE_URL), `the issue URL must be reported: ${blob}`);
      assert.ok(isRemoteIssueRoute(route), `active work must route to the SCM issue path: ${JSON.stringify(route)}`);
      const body = fs.readFileSync(`${logPath}.body`, 'utf8');
      const area2 = body.slice(body.indexOf('## Implementation Plan'));
      const acLines = (area2.match(/^- AC\d+:\s+.*$/gm) || [])
        .map(line => line.replace(/^- AC\d+:\s+/, ''));
      assert.deepStrictEqual(acLines, [
        'The system shall ensure users log in.',
        'The system shall ensure tokens expire after 5 minutes.',
        'The system shall ensure sessions time out daily.',
        'The system shall ensure admins approve requests.',
        'The system shall ensure this keeps the badge current.',
        'The system shall ensure each of the rows must be validated.',
        'The system shall ensure each of the users must see alerts.',
        'The system shall ensure every one of the rows must be logged.',
        'The system shall ensure one of the users must approve it.',
        'The system shall ensure there is no bug that must be fixed.',
        'The system shall ensure there is a row which must be validated.',
        'The system shall ensure there are two rows that must match.',
        'The system shall define who must approve the request.',
        'The system shall define which rows must match.',
        'The system shall define which rows that match must be exported.',
        'The system shall show a bell icon.'
      ]);
      assert.ok(
        !/\bThe system shall (?:users|tokens|sessions|admins|each of|one of|every one of|who|which)\b/i.test(acLines.join('\n')),
        'no raw modal-less, quantifier-of, or wh-subject clause may be published'
      );
      assert.ok(
        !/\bThe one of the users\b|\bensure (?:who|which)\b/i.test(acLines.join('\n')),
        'no garbled quantifier subject or ungrammatical wh ensure-form may be published'
      );
      const res = validate(body, { mode: 'authoring' });
      assert.equal(res.format, 'canonical');
      assert.equal(res.ok, true, `router-created body must pass authoring validation: ${JSON.stringify(res.errors)}`);
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

test('00172 CR-R3 regression: noun-subject and title-only directive shapes are unchanged', () => {
  const noun = sdwRouter.remoteIssueInputFromPrompt(
    'create a spec for CSV export\n- The export must include a header row.',
    'CSV export'
  );
  assert.deepStrictEqual(noun.acceptanceCriteria, ['The export shall include a header row.']);
  const titleOnly = sdwRouter.remoteIssueInputFromPrompt('create a spec for user notifications', 'User notifications');
  assert.deepStrictEqual(titleOnly.acceptanceCriteria, []);
  assert.deepStrictEqual(titleOnly.steps, []);
});

// #260 / CR-R7-001..003: existential where/when relatives and quantifier +
// relative subjects must publish the whole clause verbatim under ensure-form
// (subject NP, negation, and every modal preserved), never a have-form or
// inflected predicate that drops the subject or modal.
test('00172 #260 CR-R7-001..003: existential where/when and quantifier-relative shapes publish exact verbatim criteria via fake provider', () => {
  const ws = setupWorkspace({ active: true });
  // Each shape is published in its own prompt: combining the approves shapes
  // in one prompt trips the dual-layer area-conflict refusal by design.
  const cases = [
    ['there is a bug where login fails and it must be fixed', 'The system shall ensure there is a bug where login fails and it must be fixed.'],
    ['there is an error when the job fails and it must be logged', 'The system shall ensure there is an error when the job fails and it must be logged.'],
    ['someone who approves must sign', 'The system shall ensure someone who approves must sign.'],
    ['everyone who signs must be logged', 'The system shall ensure everyone who signs must be logged.'],
    ['anyone whose account is locked must reset it', 'The system shall ensure anyone whose account is locked must reset it.'],
    ['there must not be a user who approves', 'The system shall ensure there must not be a user who approves.']
  ];
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      for (const [clause, expected] of cases) {
        if (fs.existsSync(`${logPath}.body`)) fs.rmSync(`${logPath}.body`);
        const prompt = ['create a spec for login fixes', `- ${clause}`].join('\n');
        const { route, blob } = callRoute(ws, prompt);
        assert.ok(blob.includes(FAKE_ISSUE_URL), `the issue URL must be reported for ${JSON.stringify(clause)}: ${blob}`);
        assert.ok(isRemoteIssueRoute(route), `active work must route to the SCM issue path for ${JSON.stringify(clause)}: ${JSON.stringify(route)}`);
        const body = fs.readFileSync(`${logPath}.body`, 'utf8');
        const area2 = body.slice(body.indexOf('## Implementation Plan'));
        const acLines = (area2.match(/^- AC\d+:\s+.*$/gm) || [])
          .map(line => line.replace(/^- AC\d+:\s+/, ''));
        assert.deepStrictEqual(acLines, [expected], `unexpected criteria for ${JSON.stringify(clause)}`);
        assert.ok(
          !acLines.includes('The system shall have fixed.')
          && !acLines.includes('The system shall have logged.'),
          'existential relatives must never drop the subject noun phrase into a bare have-form'
        );
        assert.ok(
          body.includes('Exact files and symbols: No files named in the originating request.'),
          'exact-files section must honestly state that no files were named'
        );
        const res = validate(body, { mode: 'authoring' });
        assert.equal(res.format, 'canonical');
        assert.equal(res.ok, true, `router-created body must pass authoring validation for ${JSON.stringify(clause)}: ${JSON.stringify(res.errors)}`);
      }
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-001: an active-run authoring prompt with no modal verb but substantive
// action content derives a criterion from that content and publishes the
// remote issue without dirtying git, the specs dir, or the registry. Pure
// title-only noun phrases remain refused (covered above).
test('00172 CR-001: no-modal gerund-intent prompt creates remotely with a derived criterion and clean tree', () => {
  const ws = setupWorkspace({ active: true });
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const beforeGit = gitSnapshot(ws.tmpDir);
      const registryBefore = fs.readFileSync(path.join(ws.specsDir, 'index.specs.md'), 'utf8');
      const specsBefore = fs.readdirSync(ws.specsDir).sort();
      const prompt = 'create a spec for adding a login rate limit';
      const { route, blob } = callRoute(ws, prompt);

      assert.strictEqual(route && route.matched, true, 'authoring prompt must match the router');
      assert.ok(!route.hasError, `active gerund-intent request must not error: ${JSON.stringify(route)}`);
      assert.ok(isRemoteIssueRoute(route), `active request must route to the SCM issue path: ${JSON.stringify(route)}`);
      assert.ok(blob.includes(FAKE_ISSUE_URL), `the created issue URL must be reported: ${blob}`);
      assert.strictEqual(route.options && route.options.target, 'scm', 'route must target the remote SCM issue path');

      const body = fs.readFileSync(`${logPath}.body`, 'utf8');
      const area2 = body.slice(body.indexOf('## Implementation Plan'));
      const acLines = (area2.match(/^- AC\d+:\s+.*$/gm) || [])
        .map(line => line.replace(/^- AC\d+:\s+/, ''));
      assert.deepStrictEqual(acLines, ['The system shall add a login rate limit.'], 'criterion must derive from prompt action content');
      assert.ok(body.includes(prompt), 'human area must carry the user prompt verbatim');
      const res = validate(body, { mode: 'authoring' });
      assert.equal(res.format, 'canonical');
      assert.equal(res.ok, true, `derived body must pass authoring validation: ${JSON.stringify(res.errors)}`);

      assert.deepStrictEqual(gitSnapshot(ws.tmpDir), beforeGit, 'git status and branch must stay byte-identical');
      assert.strictEqual(fs.readFileSync(path.join(ws.specsDir, 'index.specs.md'), 'utf8'), registryBefore, 'registry must stay byte-identical');
      assert.deepStrictEqual(fs.readdirSync(ws.specsDir).sort(), specsBefore, 'no local spec may be written');
    });

    const toPhrase = sdwRouter.remoteIssueInputFromPrompt('create a spec to add a login rate limit', 'Add login rate limit');
    assert.deepStrictEqual(toPhrase.acceptanceCriteria, ['The system shall add a login rate limit.'], 'to <verb phrase> intent derives a criterion');
    const titleOnly = sdwRouter.remoteIssueInputFromPrompt('create a spec for the export button', 'Export button');
    assert.deepStrictEqual(titleOnly.acceptanceCriteria, [], 'pure title-only noun phrase still refuses closed');
    assert.deepStrictEqual(titleOnly.steps, [], 'pure title-only noun phrase still has no steps');
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-002: a provider create failure in active+configured+authenticated SCM
// surfaces the provider error and writes nothing local; it never falls back to
// a local sdw-spec/create path.
test('00172 CR-002: active-run remote create failure errors with no local spec or fallback', () => {
  const ws = setupWorkspace({ active: true });
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const beforeGit = gitSnapshot(ws.tmpDir);
      const beforeSpecs = snapshotDir(ws.specsDir);
      const { route } = callRoute(ws, 'create a spec for login: the system must rate limit logins');

      assert.strictEqual(route && route.matched, true, 'prompt must still match the router');
      assert.strictEqual(route.hasError, true, `provider failure must surface as an error: ${JSON.stringify(route)}`);
      assert.ok(!isRemoteIssueRoute(route), 'failed create must not report a created remote route');
      assert.match(String(route.error || ''), /SCM issue creation failed|simulated provider failure/, 'error must name the provider failure');
      assert.match(String(route.notice || ''), /no local specification written/i, 'notice must state no local spec was written');
      assert.doesNotMatch(String(route.notice || ''), /falling back to local/i, 'provider failure must not claim local fallback');
      assert.match(String(route.scmFallbackReason || ''), /simulated provider failure|SCM issue creation failed/, 'failure reason must be preserved');

      const invocations = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
      assert.match(invocations, /issue create/, 'the failing provider create attempt must have run');
      assert.deepStrictEqual(gitSnapshot(ws.tmpDir), beforeGit, 'failed create must leave git byte-identical');
      assert.deepStrictEqual(snapshotDir(ws.specsDir), beforeSpecs, 'failed create must write no local spec or registry row');
    }, { failCreate: true });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-003: a retry for the identical router prompt returns the recorded URL
// from the sdw-spec shared create path without a second provider create call.
test('00172 CR-003: router retry for identical prompt returns recorded URL with one provider create', () => {
  const ws = setupWorkspace({ active: true });
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const prompt = 'create a spec for adding a login rate limit';
      const first = callRoute(ws, prompt);
      const second = callRoute(ws, prompt);
      assert.ok(isRemoteIssueRoute(first.route), `first route must be remote: ${JSON.stringify(first.route)}`);
      assert.ok(isRemoteIssueRoute(second.route), `retry route must be remote: ${JSON.stringify(second.route)}`);
      assert.ok(first.blob.includes(FAKE_ISSUE_URL), 'first call reports the created URL');
      assert.ok(second.blob.includes(FAKE_ISSUE_URL), 'retry reports the recorded URL');
      assert.strictEqual(second.route.issue && second.route.issue.id, first.route.issue && first.route.issue.id, 'retry returns the recorded item id');
      assert.strictEqual(second.route.issueUrl, first.route.issueUrl, 'retry returns the recorded URL');
      // CR-002 (round 9): completed-record reuse is flagged, not reported as a new creation.
      assert.strictEqual(first.route.scm && first.route.scm.created, true, 'first route reports a fresh creation');
      assert.strictEqual(second.route.scm && second.route.scm.created, false, 'completed-record reuse must report created:false');
      assert.strictEqual(second.route.scm && second.route.scm.reused, true, 'completed-record reuse must report reused:true');
      const invocations = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
      const createCount = (invocations.match(/issue create/g) || []).length;
      assert.strictEqual(createCount, 1, `provider issue create must run exactly once across retries: ${invocations}`);
      assert.ok(fs.existsSync(path.join(ws.stateDir, 'scm-created')), 'dedupe record must live under stateDir');
      assert.deepStrictEqual(fs.readdirSync(ws.specsDir).sort(), ['index.specs.md'], 'no local spec may be written');
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

test('00172 AC5: a terminal run on the next router turn routes authoring back to the local spec path', () => {
  const ws = setupWorkspace({ active: false });
  writeRunState(ws.stateDir, 'run-done.state.json', 'completed');
  try {
    withFakeGh(FAKE_ISSUE_URL, () => {
      const { route } = callRoute(ws, 'create a spec for local fallback');
      assert.strictEqual(route && route.matched, true);
      assert.ok(!isRemoteIssueRoute(route), 'completed work must not route authoring to the remote issue');
      assert.strictEqual(route.targetSkill, 'sdw-spec', 'inactive authoring stays on the local sdw-spec path');
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-001: incidental noun phrases ("the spec file has an issue") and
// interrogative/explanatory prompts must not create a remote issue even in an
// active run; clause-initial authoring imperatives still do.
test('00172 CR-001: explanatory issue/spec prompts never create a remote issue', () => {
  const ws = setupWorkspace({ active: true });
  const explanatory = [
    'the spec file has an issue with the EARS criteria, explain it',
    'this issue with the spec file is confusing, explain it',
    'can you explain why the spec file has an issue?',
    'why does create an issue fail?'
  ];
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const beforeGit = gitSnapshot(ws.tmpDir);
      for (const prompt of explanatory) {
        const { route, blob } = callRoute(ws, prompt);
        assert.ok(
          !isRemoteIssueRoute(route),
          `non-authoring prompt must not route to remote creation: ${JSON.stringify(prompt)}: ${JSON.stringify(route)}`
        );
        assert.ok(
          !blob.includes(FAKE_ISSUE_URL),
          `non-authoring prompt must not publish an issue URL: ${JSON.stringify(prompt)}: ${blob}`
        );
      }
      const invocations = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
      assert.doesNotMatch(invocations, /issue create/, `no provider issue create may run for explanatory prompts: ${invocations}`);
      assert.ok(!fs.existsSync(`${logPath}.body`), 'no issue body may be published for explanatory prompts');
      assert.deepStrictEqual(gitSnapshot(ws.tmpDir), beforeGit, 'explanatory routing must leave git byte-identical');

      // Positive shape preserved: an explicit imperative clause still creates.
      const positive = callRoute(ws, 'review the spec file, then create an issue: the system must log failures');
      assert.ok(isRemoteIssueRoute(positive.route), `standalone authoring imperative must still create: ${JSON.stringify(positive.route)}`);
      assert.ok(positive.blob.includes(FAKE_ISSUE_URL), 'authoring imperative reports the issue URL');
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-002: only recognized action gerunds derive an intent criterion; nominal
// -ing titles refuse closed instead of publishing invented or non-word criteria.
test('00172 CR-002: nominal gerund titles derive no criterion and never create', () => {
  const ws = setupWorkspace({ active: true });
  const nominalPrompts = [
    'create a spec for shipping',
    'create a spec for booking flow',
    'create a spec for training',
    'create a spec for billing',
    'create a spec for onboarding',
    'create a spec for ranking'
  ];
  try {
    for (const prompt of nominalPrompts) {
      const input = sdwRouter.remoteIssueInputFromPrompt(prompt, 'Nominal title');
      assert.deepStrictEqual(input.acceptanceCriteria, [], `nominal gerund title must derive no criterion: ${prompt}`);
      assert.deepStrictEqual(input.steps, [], `nominal gerund title must derive no steps: ${prompt}`);
    }
    const adding = sdwRouter.remoteIssueInputFromPrompt('create a spec for adding a login rate limit', 'Add login rate limit');
    assert.deepStrictEqual(adding.acceptanceCriteria, ['The system shall add a login rate limit.'], 'recognized action gerund still derives');

    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      for (const prompt of ['create a spec for shipping', 'create a spec for booking flow', 'create a spec for training']) {
        const { route, blob } = callRoute(ws, prompt);
        assert.ok(!isRemoteIssueRoute(route), `nominal title must not create remotely: ${prompt}: ${JSON.stringify(route)}`);
        assert.ok(!blob.includes(FAKE_ISSUE_URL), `nominal title must not publish an issue URL: ${prompt}: ${blob}`);
      }
      const invocations = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
      assert.doesNotMatch(invocations, /issue create/, `nominal gerund titles must make zero provider create calls: ${invocations}`);
      assert.ok(!/\bThe system shall (?:shipp|book|train)\b/i.test(invocations), 'invented nominal criteria must not leak');
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-003 (round 9): a separator-less clause-initial authoring directive must
// not leak its verb into the criterion; interrogative clauses (inverted or
// "?"-terminated) never become criteria.
test('00172 CR-003 round9: separator-less directive strips the verb and questions publish no criterion', () => {
  const noSep = sdwRouter.remoteIssueInputFromPrompt(
    'create a spec for login that must lock accounts after 5 tries',
    'Login lockout'
  );
  assert.deepStrictEqual(noSep.acceptanceCriteria, [
    'The system shall ensure login that must lock accounts after 5 tries.'
  ]);
  assert.ok(
    !/\b(?:create|author|draft|write|open|file|new)\s+(?:an?\s+)?(?:issue|spec|specification)\b/i.test(noSep.acceptanceCriteria.join(' ')),
    'authoring verb must not leak into the criterion'
  );

  const questionOnly = sdwRouter.remoteIssueInputFromPrompt('create a spec for dark mode. Should it follow the OS theme?', 'Dark mode');
  assert.deepStrictEqual(questionOnly.acceptanceCriteria, [], 'a question after a title-only directive derives no criterion');
  const whQuestion = sdwRouter.remoteIssueInputFromPrompt('what issue does the spec have? create a spec for login', 'Login');
  assert.deepStrictEqual(whQuestion.acceptanceCriteria, [], 'wh-inverted question derives no criterion');
  const invertedNoMark = sdwRouter.remoteIssueInputFromPrompt(
    'create a spec for login. The system must lock accounts. Should it follow the OS theme',
    'Login'
  );
  assert.deepStrictEqual(invertedNoMark.acceptanceCriteria, ['The system shall lock accounts.'], 'inverted question dropped even without a question mark');

  const ws = setupWorkspace({ active: true });
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const { route, blob } = callRoute(ws, 'create a spec for login that must lock accounts after 5 tries');
      assert.ok(isRemoteIssueRoute(route), `separator-less directive must route remotely: ${JSON.stringify(route)}`);
      assert.ok(blob.includes(FAKE_ISSUE_URL), 'separator-less directive reports the issue URL');
      const body = fs.readFileSync(`${logPath}.body`, 'utf8');
      const area2 = body.slice(body.indexOf('## Implementation Plan'));
      const acLines = (area2.match(/^- AC\d+:\s+.*$/gm) || []).map(line => line.replace(/^- AC\d+:\s+/, ''));
      assert.deepStrictEqual(acLines, ['The system shall ensure login that must lock accounts after 5 tries.']);
      assert.ok(!/ensure create a spec/i.test(body), 'no ensure-form verb leak in the published body');
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-004 (round 9): a bare lexicon gerund is a nominal title; derivation
// requires a VP object after the gerund.
test('00172 CR-004 round9: bare gerunds refuse closed, gerund-plus-object still derives', () => {
  for (const gerund of ['testing', 'logging', 'caching', 'filtering', 'mapping', 'planning', 'scheduling', 'formatting']) {
    const input = sdwRouter.remoteIssueInputFromPrompt(`create a spec for ${gerund}`, 'Gerund title');
    assert.deepStrictEqual(input.acceptanceCriteria, [], `bare gerund "${gerund}" must derive no criterion`);
    assert.deepStrictEqual(input.steps, [], `bare gerund "${gerund}" must derive no steps`);
  }
  const withObject = [
    ['create a spec for logging login attempts', ['The system shall log login attempts.']],
    ['create a spec for testing login flows', ['The system shall test login flows.']],
    ['create a spec for caching API responses', ['The system shall cache API responses.']],
    ['create a spec for filtering archived rows', ['The system shall filter archived rows.']]
  ];
  for (const [prompt, expected] of withObject) {
    const input = sdwRouter.remoteIssueInputFromPrompt(prompt, 'Object title');
    assert.deepStrictEqual(input.acceptanceCriteria, expected, `gerund-plus-object must derive: ${prompt}`);
  }

  const ws = setupWorkspace({ active: true });
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      for (const prompt of ['create a spec for testing', 'create a spec for filtering', 'create a spec for caching']) {
        const { route, blob } = callRoute(ws, prompt);
        assert.ok(!isRemoteIssueRoute(route), `bare gerund must not create remotely: ${prompt}: ${JSON.stringify(route)}`);
        assert.ok(!blob.includes(FAKE_ISSUE_URL), `bare gerund must not publish a URL: ${prompt}: ${blob}`);
      }
      const invocations = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
      assert.doesNotMatch(invocations, /issue create/, `bare gerunds must make zero provider create calls: ${invocations}`);
      assert.ok(!/\bThe system shall (?:test|filter|cache)\.$/m.test(invocations), 'no bare invented gerund criterion may leak');
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-005 (round 9): bullet/numbering-prefixed authoring lines are
// clause-initial for intent detection and route to the remote issue.
test('00172 CR-005 round9: bullet-prefixed authoring prompts route to the remote issue, never local fallback', () => {
  const ws = setupWorkspace({ active: true });
  const shapes = [
    '- create a spec for login\n- The system must lock accounts.',
    '* create a spec for login\n- The system must lock accounts.',
    '• create a spec for login\n- The system must lock accounts.',
    '1. create a spec for login\n- The system must lock accounts.'
  ];
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      for (const prompt of shapes) {
        const { route, blob } = callRoute(ws, prompt);
        assert.ok(isRemoteIssueRoute(route), `bullet-prefixed authoring must route remotely: ${JSON.stringify(prompt)}: ${JSON.stringify(route)}`);
        assert.ok(blob.includes(FAKE_ISSUE_URL), `bullet-prefixed authoring reports the issue URL: ${JSON.stringify(prompt)}`);
        assert.ok(!/falling back to local/i.test(String(route.notice || '')), 'no local fallback may be claimed');
      }
      const invocations = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
      assert.ok((invocations.match(/issue create/g) || []).length >= 1, 'provider issue create ran for bullet-prefixed prompts');
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-006 (round 9): a multi-line prompt must reach `gh issue create --title`
// as a single-line title with no newline.
test('00172 CR-006 round9: multi-line prompt publishes a single-line remote title', () => {
  const ws = setupWorkspace({ active: true });
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const prompt = 'create a spec for CSV export\n- The export must include a header row.';
      const { route, blob } = callRoute(ws, prompt);
      assert.ok(isRemoteIssueRoute(route), `multi-line authoring must route remotely: ${JSON.stringify(route)}`);
      assert.ok(blob.includes(FAKE_ISSUE_URL), 'multi-line authoring reports the issue URL');
      const invocations = fs.readFileSync(logPath, 'utf8');
      const createLines = invocations.split('\n').filter(line => line.includes('issue create'));
      assert.strictEqual(createLines.length, 1, `exactly one single-line create invocation: ${JSON.stringify(invocations)}`);
      const titleMatch = createLines[0].match(/--title (.+?) --body-file/);
      assert.ok(titleMatch, `create invocation carries a --title argument: ${createLines[0]}`);
      assert.strictEqual(titleMatch[1], 'CSV export', 'title is the directive-stripped subject phrase only');
      assert.ok(!/[\r\n]/.test(titleMatch[1]), 'captured title contains no newline');
      assert.ok(!/header row/.test(titleMatch[1]), 'title must not swallow the requirement line');
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-002 (round 10): a separator-less directive with a relative requirement
// clause keeps the directive noun phrase as the subject instead of dropping it.
test('00172 CR-002 round10: separator-less directive preserves the subject phrase for a relative requirement clause', () => {
  const exact = sdwRouter.remoteIssueInputFromPrompt(
    'create a login spec that must lock accounts',
    'Login lockout'
  );
  assert.deepStrictEqual(exact.acceptanceCriteria, ['The login spec shall lock accounts.']);
  const prior = sdwRouter.remoteIssueInputFromPrompt(
    'create a spec for login that must lock accounts after 5 tries',
    'Login lockout'
  );
  assert.deepStrictEqual(prior.acceptanceCriteria, [
    'The system shall ensure login that must lock accounts after 5 tries.'
  ], 'prior for-login relative shape stays unchanged');

  const ws = setupWorkspace({ active: true });
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const { route, blob } = callRoute(ws, 'create a login spec that must lock accounts');
      assert.ok(isRemoteIssueRoute(route), `separator-less relative directive must route remotely: ${JSON.stringify(route)}`);
      assert.ok(blob.includes(FAKE_ISSUE_URL), 'separator-less relative directive reports the issue URL');
      const body = fs.readFileSync(`${logPath}.body`, 'utf8');
      const area2 = body.slice(body.indexOf('## Implementation Plan'));
      const acLines = (area2.match(/^- AC\d+:\s+.*$/gm) || []).map(line => line.replace(/^- AC\d+:\s+/, ''));
      assert.deepStrictEqual(acLines, ['The login spec shall lock accounts.']);
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-003 (round 10): the published remote title strips leading separator
// punctuation and never starts with a relative clause.
test('00172 CR-003 round10: published title strips leading separators and relative clauses', () => {
  const ws = setupWorkspace({ active: true });
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const cases = [
        ['create a spec: the app should show a banner', 'App should show a banner'],
        ['create a login spec that must lock accounts', 'Login spec']
      ];
      for (const [prompt, expectedTitle] of cases) {
        const { route, blob } = callRoute(ws, prompt);
        assert.ok(isRemoteIssueRoute(route), `authoring prompt must route remotely: ${prompt}: ${JSON.stringify(route)}`);
        assert.ok(blob.includes(FAKE_ISSUE_URL), `authoring prompt reports the issue URL: ${prompt}`);
      }
      const invocations = fs.readFileSync(logPath, 'utf8');
      const createLines = invocations.split('\n').filter(line => line.includes('issue create'));
      assert.strictEqual(createLines.length, cases.length, `one create per authoring prompt: ${JSON.stringify(invocations)}`);
      const titles = createLines.map((line) => {
        const titleMatch = line.match(/--title (.+?) --body-file/);
        assert.ok(titleMatch, `create invocation carries a --title argument: ${line}`);
        return titleMatch[1];
      });
      assert.deepStrictEqual(titles, cases.map(([, expected]) => expected));
      for (const title of titles) {
        assert.ok(!/^[\s:;\-"']/.test(title), `title has no leading separator: ${title}`);
        assert.ok(!/^(?:that|which|who|whom|whose)\b/i.test(title), `title does not start with a relative clause: ${title}`);
      }
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-004 (round 10): aux-led questions with noun-phrase subjects are questions
// even without "?" and are dropped from criteria; declarative subject+aux shapes
// stay unchanged.
test('00172 CR-004 round10: aux-led noun-subject questions are dropped, declarative subject+aux stays', () => {
  const cases = [
    ['create a spec for CSV export\nCan users export a CSV without a header', []],
    ['create a spec for CSV export\nDoes export include headers', []],
    [
      'create a spec for CSV export\n- The export must include headers.\n- Can users export a CSV without a header',
      ['The export shall include headers.']
    ],
    [
      'create a spec for CSV export\n- Users can export a CSV without a header.',
      ['The system shall ensure users can export a CSV without a header.']
    ]
  ];
  for (const [prompt, expected] of cases) {
    const input = sdwRouter.remoteIssueInputFromPrompt(prompt, 'CSV export');
    assert.deepStrictEqual(input.acceptanceCriteria, expected, `question handling for prompt: ${JSON.stringify(prompt)}`);
    assert.ok(
      !/\b(?:shall|ensure)\s+(?:can|could|will|would|should|do|does|is|are|may)\b/i.test(input.acceptanceCriteria.join(' ')),
      `no ensure-prefixed or shall-prefixed question criterion may be published: ${JSON.stringify(input.acceptanceCriteria)}`
    );
  }
});

// CR-001 (round 10): published SCM titles strip trailing separator residue and
// titled/called/named lead-ins on the active route.
test('00172 CR-001 round10: published titles strip trailing separators and title lead-ins', () => {
  const ws = setupWorkspace({ active: true });
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const cases = [
        ['create a spec for login.\n- The login must lock accounts.', 'Login', 'The login shall lock accounts.'],
        ['create a spec for export, that must include header', 'Export', 'The export shall include header.'],
        ['create a spec for export; that must include header', 'Export', 'The export shall include header.'],
        ['please create a spec for login, which must lock accounts', 'Login', 'The login shall lock accounts.'],
        ['create a spec titled CSV export\n- The export must include a header row.', 'CSV export', 'The export shall include a header row.'],
        ['create a spec called CSV export that must include a header row', 'CSV export', 'The system shall ensure CSV export that must include a header row.']
      ];
      for (const [prompt, expectedTitle, expectedCriterion] of cases) {
        const input = sdwRouter.remoteIssueInputFromPrompt(prompt, expectedTitle);
        assert.deepStrictEqual(input.acceptanceCriteria, [expectedCriterion], `criterion for ${JSON.stringify(prompt)}`);
        const { route, blob } = callRoute(ws, prompt);
        assert.ok(isRemoteIssueRoute(route), `authoring prompt must route remotely: ${JSON.stringify(prompt)}: ${JSON.stringify(route)}`);
        assert.ok(blob.includes(FAKE_ISSUE_URL), `authoring prompt reports the issue URL: ${JSON.stringify(prompt)}`);
      }
      const invocations = fs.readFileSync(logPath, 'utf8');
      const createLines = invocations.split('\n').filter(line => line.includes('issue create'));
      assert.strictEqual(createLines.length, cases.length, `one create per prompt: ${JSON.stringify(invocations)}`);
      const titles = createLines.map((line) => {
        const titleMatch = line.match(/--title (.+?) --body-file/);
        assert.ok(titleMatch, `create invocation carries a --title argument: ${line}`);
        return titleMatch[1];
      });
      assert.deepStrictEqual(titles, cases.map(([, expectedTitle]) => expectedTitle));
      for (const title of titles) {
        assert.ok(!/[\s.,;:!?]$/.test(title), `title has no trailing separator residue: ${title}`);
        assert.ok(!/^(?:titled|called|named|title|subject)\b/i.test(title), `title has no lead-in word: ${title}`);
      }
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-002 (round 10): directive-stripped criteria drop duplicated articles and
// leading separator residue before shall-transform.
test('00172 CR-002 round10: directive criteria drop article and separator residue', () => {
  const ws = setupWorkspace({ active: true });
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const cases = [
        ['create a spec that must lock accounts', 'Spec', 'The spec shall lock accounts.'],
        ['create a spec -- the app should show a banner', 'App should show a banner', 'The app shall show a banner.'],
        ['create a spec: the app should show a banner', 'App should show a banner', 'The app shall show a banner.']
      ];
      for (const [prompt, expectedTitle, expectedCriterion] of cases) {
        const input = sdwRouter.remoteIssueInputFromPrompt(prompt, expectedTitle);
        assert.deepStrictEqual(input.acceptanceCriteria, [expectedCriterion], `criterion for ${JSON.stringify(prompt)}`);
        const { route, blob } = callRoute(ws, prompt);
        assert.ok(isRemoteIssueRoute(route), `authoring prompt must route remotely: ${JSON.stringify(prompt)}: ${JSON.stringify(route)}`);
        assert.ok(blob.includes(FAKE_ISSUE_URL), `authoring prompt reports the issue URL: ${JSON.stringify(prompt)}`);
      }
      const invocations = fs.readFileSync(logPath, 'utf8');
      const createLines = invocations.split('\n').filter(line => line.includes('issue create'));
      assert.strictEqual(createLines.length, cases.length, `one create per prompt: ${JSON.stringify(invocations)}`);
      const titles = createLines.map((line) => {
        const titleMatch = line.match(/--title (.+?) --body-file/);
        assert.ok(titleMatch, `create invocation carries a --title argument: ${line}`);
        return titleMatch[1];
      });
      assert.deepStrictEqual(titles, cases.map(([, expectedTitle]) => expectedTitle));
      const body = fs.readFileSync(`${logPath}.body`, 'utf8');
      assert.ok(!/\bThe (?:a|an|the|--|:|;)\b/.test(body), 'no article/separator residue criterion in body');
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-003 (round 10): explicit separator split before a relative requirement
// keeps the directive subject phrase instead of dropping it.
test('00172 CR-003 round10: explicit separator relative clauses preserve the directive subject', () => {
  const ws = setupWorkspace({ active: true });
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const cases = [
        ['create a spec for export; that must include header', 'Export', 'The export shall include header.'],
        ['create a spec: that must lock accounts', 'Spec', 'The spec shall lock accounts.'],
        ['create a spec - that must include header', 'Spec', 'The spec shall include header.'],
        ['create a spec -- that must include header', 'Spec', 'The spec shall include header.'],
        ['create a spec for export - that must include header', 'Export', 'The export shall include header.']
      ];
      for (const [prompt, expectedTitle, expectedCriterion] of cases) {
        const input = sdwRouter.remoteIssueInputFromPrompt(prompt, expectedTitle);
        assert.deepStrictEqual(input.acceptanceCriteria, [expectedCriterion], `criterion for ${JSON.stringify(prompt)}`);
        const { route, blob } = callRoute(ws, prompt);
        assert.ok(isRemoteIssueRoute(route), `authoring prompt must route remotely: ${JSON.stringify(prompt)}: ${JSON.stringify(route)}`);
        assert.ok(blob.includes(FAKE_ISSUE_URL), `authoring prompt reports the issue URL: ${JSON.stringify(prompt)}`);
      }
      const invocations = fs.readFileSync(logPath, 'utf8');
      const createLines = invocations.split('\n').filter(line => line.includes('issue create'));
      assert.strictEqual(createLines.length, cases.length, `one create per prompt: ${JSON.stringify(invocations)}`);
      const titles = createLines.map((line) => {
        const titleMatch = line.match(/--title (.+?) --body-file/);
        assert.ok(titleMatch, `create invocation carries a --title argument: ${line}`);
        return titleMatch[1];
      });
      assert.deepStrictEqual(titles, cases.map(([, expectedTitle]) => expectedTitle));
      const body = fs.readFileSync(`${logPath}.body`, 'utf8');
      assert.ok(!/^- AC\d+:\s+The system shall (?:include header|lock accounts)\.$/m.test(body), 'subject must not be dropped from explicit separator criteria');
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-004 (round 10): clause-initial Do/Do not/Have imperatives are retained
// requirements; aux-led questions stay dropped.
test('00172 CR-004 round10: imperative Do/Do not/Have are requirements, questions stay dropped', () => {
  const ws = setupWorkspace({ active: true });
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const retained = [
        ['create a spec for export\n- Do not export archived rows.', 'The system shall not export archived rows.'],
        ['create a spec for export\n- Do not export archived rows', 'The system shall not export archived rows.'],
        ['create a spec for export\n- Do include a header row.', 'The system shall include a header row.'],
        ['create a spec for export\n- Have the export include a header row.', 'The system shall have the export include a header row.']
      ];
      for (const [prompt, expectedCriterion] of retained) {
        const input = sdwRouter.remoteIssueInputFromPrompt(prompt, 'Export');
        assert.deepStrictEqual(input.acceptanceCriteria, [expectedCriterion], `imperative retained for ${JSON.stringify(prompt)}`);
        const { route, blob } = callRoute(ws, prompt);
        assert.ok(isRemoteIssueRoute(route), `imperative prompt must route remotely: ${JSON.stringify(prompt)}: ${JSON.stringify(route)}`);
        assert.ok(blob.includes(FAKE_ISSUE_URL), `imperative prompt reports the issue URL: ${JSON.stringify(prompt)}`);
      }
      const dropped = [
        'create a spec for export\n- Can users export CSV',
        'create a spec for export\n- Does export include headers',
        'create a spec for export\n- Is archived data excluded from exports?',
        'create a spec for export\n- Should the export include footers'
      ];
      for (const prompt of dropped) {
        const input = sdwRouter.remoteIssueInputFromPrompt(prompt, 'Export');
        assert.deepStrictEqual(input.acceptanceCriteria, [], `question stays dropped: ${JSON.stringify(prompt)}`);
      }
      const invocations = fs.readFileSync(logPath, 'utf8');
      const createLines = invocations.split('\n').filter(line => line.includes('issue create'));
      assert.strictEqual(createLines.length, retained.length, `one create per retained prompt: ${JSON.stringify(invocations)}`);
      const body = fs.readFileSync(`${logPath}.body`, 'utf8');
      assert.ok(!/\bThe system shall (?:can|could|will|would|should|do|does|is|are|may)\b/i.test(body), 'no question modal leaks into a criterion');
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// CR-005 (round 10): contraction auxiliaries expand before shall-transform.
test('00172 CR-005 round10: contraction auxiliaries expand to grammatical EARS', () => {
  const cases = [
    ['create a spec for export\n- Don\'t export archived rows.', 'The system shall not export archived rows.'],
    ['create a spec for export\n- Can\'t export archived rows.', 'The system shall not export archived rows.'],
    ['create a spec for export\n- Won\'t export archived rows.', 'The system shall not export archived rows.'],
    ['create a spec for export\n- Shouldn\'t export archived rows.', 'The system shall not export archived rows.']
  ];
  for (const [prompt, expectedCriterion] of cases) {
    const input = sdwRouter.remoteIssueInputFromPrompt(prompt, 'Export');
    assert.deepStrictEqual(input.acceptanceCriteria, [expectedCriterion], `contraction normalization for ${JSON.stringify(prompt)}`);
    assert.ok(!/\b(?:don't|can't|won't|shouldn't|isn't|aren't)\b/i.test(input.acceptanceCriteria.join(' ')), 'no raw contraction in criterion');
  }
});

// #261 BLOCKING 1: an explicit separator followed by a relative fragment
// merges into the head clause for ANY head (not only directive heads):
// the nearest object NP hosts the fragment with its modal rendered
// indicatively. Head content is never dropped; when no grammatical
// merge exists, two preserved criteria publish instead.
test('00172 #261 BLOCKING1: explicit separators before relative fragments preserve head content via fake provider', () => {
  const ws = setupWorkspace({ active: true });
  const cases = [
    ['The system must export CSV; that must include headers.', ['The system shall export CSV that includes headers.']],
    ['The login must lock accounts; that must be logged.', ['The login shall lock accounts that are logged.']],
    ['The export must include headers; that must be ordered.', ['The export shall include headers that are ordered.']],
    ['The system must export CSV; which must include headers.', ['The system shall export CSV which includes headers.']],
    ['The system must notify users; who must confirm receipt.', ['The system shall notify users who confirm receipt.']],
    ['The system must include a header row; that must be first.', ['The system shall include a header row that is first.']],
    ['The system must export CSV. That must include headers.', ['The system shall export CSV that includes headers.']],
    // No object NP to host the fragment: two preserved criteria, never
    // a bare fragment criterion.
    ['The login must succeed; that must be logged.', ['The login shall succeed.', 'The login shall be logged.']]
  ];
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      for (const [clause, expected] of cases) {
        if (fs.existsSync(`${logPath}.body`)) fs.rmSync(`${logPath}.body`);
        const prompt = `create a spec for export\n- ${clause}`;
        const { route, blob } = callRoute(ws, prompt);
        assert.ok(blob.includes(FAKE_ISSUE_URL), `issue URL must be reported for ${JSON.stringify(clause)}: ${blob}`);
        assert.ok(isRemoteIssueRoute(route), `explicit-split prompt must route remotely for ${JSON.stringify(clause)}: ${JSON.stringify(route)}`);
        const body = fs.readFileSync(`${logPath}.body`, 'utf8');
        const area2 = body.slice(body.indexOf('## Implementation Plan'));
        const acLines = (area2.match(/^- AC\d+:\s+.*$/gm) || [])
          .map(line => line.replace(/^- AC\d+:\s+/, ''));
        assert.deepStrictEqual(acLines, expected, `merged criteria for ${JSON.stringify(clause)}`);
        assert.ok(
          !acLines.includes('The system shall include headers.')
          && !acLines.includes('The system shall be logged.')
          && !acLines.includes('The system shall be ordered.'),
          'head-clause content must never be dropped into a bare fragment criterion'
        );
        const res = validate(body, { mode: 'authoring' });
        assert.equal(res.format, 'canonical');
        assert.equal(res.ok, true, `merged body must pass authoring validation for ${JSON.stringify(clause)}: ${JSON.stringify(res.errors)}`);
      }
      // Directive-head shape from round 10 stays intact.
      const directive = sdwRouter.remoteIssueInputFromPrompt('create a spec for export; that must include header', 'Export');
      assert.deepStrictEqual(directive.acceptanceCriteria, ['The export shall include header.'], 'directive-head separator shape unchanged');
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// #261 BLOCKING 2: causative "Have <NP> <base VP>" imperatives publish
// shall-criteria; true questions (you-subject, aux-fronted, participle
// VP, or "?") stay dropped.
test('00172 #261 BLOCKING2: causative Have imperatives publish, true Have questions stay dropped', () => {
  const ws = setupWorkspace({ active: true });
  const retained = [
    ['Have users confirm receipt.', 'The system shall have users confirm receipt.'],
    ['Have it retry on failure.', 'The system shall have it retry on failure.'],
    ['Have them confirm receipt.', 'The system shall have them confirm receipt.'],
    ['Have the export include a header row.', 'The system shall have the export include a header row.']
  ];
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      for (const [clause, expected] of retained) {
        if (fs.existsSync(`${logPath}.body`)) fs.rmSync(`${logPath}.body`);
        const prompt = `create a spec for export\n- ${clause}`;
        const { route, blob } = callRoute(ws, prompt);
        assert.ok(blob.includes(FAKE_ISSUE_URL), `issue URL must be reported for ${JSON.stringify(clause)}: ${blob}`);
        assert.ok(isRemoteIssueRoute(route), `causative Have must route remotely for ${JSON.stringify(clause)}: ${JSON.stringify(route)}`);
        const body = fs.readFileSync(`${logPath}.body`, 'utf8');
        const area2 = body.slice(body.indexOf('## Implementation Plan'));
        const acLines = (area2.match(/^- AC\d+:\s+.*$/gm) || [])
          .map(line => line.replace(/^- AC\d+:\s+/, ''));
        assert.deepStrictEqual(acLines, [expected], `causative criterion for ${JSON.stringify(clause)}`);
        const res = validate(body, { mode: 'authoring' });
        assert.equal(res.format, 'canonical');
        assert.equal(res.ok, true, `causative body must pass authoring validation for ${JSON.stringify(clause)}: ${JSON.stringify(res.errors)}`);
      }
    });
  } finally {
    cleanupWorkspace(ws);
  }
  const dropped = [
    'Have you signed?',
    'Have you signed',
    'Have you confirm receipt',
    'Have users exported the CSV?',
    'Have users exported the CSV',
    'Have the users exported the CSV'
  ];
  for (const clause of dropped) {
    const input = sdwRouter.remoteIssueInputFromPrompt(`create a spec for export\n- ${clause}`, 'Export');
    assert.deepStrictEqual(input.acceptanceCriteria, [], `true Have question stays dropped: ${JSON.stringify(clause)}`);
  }
});

// #261 INFO: a leading "ensure" is stripped once before ensure-form
// wrapping (no doubling), and coordinated Do/Do-not imperatives
// normalize each conjunct with no bare "do not" residue.
test('00172 #261 INFO: ensure-doubling stripped and negated coordination normalized via fake provider', () => {
  const ws = setupWorkspace({ active: true });
  const cases = [
    ['ensure the header is first.', ['The system shall ensure the header is first.']],
    ['ensure users log in.', ['The system shall ensure users log in.']],
    [
      'The export must include headers; ensure the header is first.',
      ['The export shall include headers.', 'The system shall ensure the header is first.']
    ],
    ['Do not export archived rows, and do not export drafts.', ['The system shall not export archived rows and shall not export drafts.']],
    ['Do include a header row, and do include footers.', ['The system shall include a header row and shall include footers.']]
  ];
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      for (const [clause, expected] of cases) {
        if (fs.existsSync(`${logPath}.body`)) fs.rmSync(`${logPath}.body`);
        const prompt = `create a spec for export\n- ${clause}`;
        const { route, blob } = callRoute(ws, prompt);
        assert.ok(blob.includes(FAKE_ISSUE_URL), `issue URL must be reported for ${JSON.stringify(clause)}: ${blob}`);
        assert.ok(isRemoteIssueRoute(route), `prompt must route remotely for ${JSON.stringify(clause)}: ${JSON.stringify(route)}`);
        const body = fs.readFileSync(`${logPath}.body`, 'utf8');
        const area2 = body.slice(body.indexOf('## Implementation Plan'));
        const acLines = (area2.match(/^- AC\d+:\s+.*$/gm) || [])
          .map(line => line.replace(/^- AC\d+:\s+/, ''));
        assert.deepStrictEqual(acLines, expected, `normalized criteria for ${JSON.stringify(clause)}`);
        assert.ok(!/\bensure ensure\b/i.test(acLines.join(' ')), 'ensure must never be doubled');
        assert.ok(!/\bdo not\b/i.test(acLines.join(' ')), 'no bare do-not residue inside a criterion');
        const res = validate(body, { mode: 'authoring' });
        assert.equal(res.format, 'canonical');
        assert.equal(res.ok, true, `body must pass authoring validation for ${JSON.stringify(clause)}: ${JSON.stringify(res.errors)}`);
      }
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// #261 INFO: titles strip leading separator punctuation (,;:.-
// whitespace) left behind after the directive strip.
test('00172 #261 INFO: published titles strip leading separator residue via fake provider', () => {
  const ws = setupWorkspace({ active: true });
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const cases = [
        ['create a spec, the login spec, that must lock accounts', 'Login spec'],
        ['create a spec. the login spec that must lock accounts', 'Login spec']
      ];
      for (const [prompt] of cases) {
        const { route, blob } = callRoute(ws, prompt);
        assert.ok(isRemoteIssueRoute(route), `authoring prompt must route remotely: ${prompt}: ${JSON.stringify(route)}`);
        assert.ok(blob.includes(FAKE_ISSUE_URL), `authoring prompt reports the issue URL: ${prompt}`);
      }
      const invocations = fs.readFileSync(logPath, 'utf8');
      const createLines = invocations.split('\n').filter(line => line.includes('issue create'));
      assert.strictEqual(createLines.length, cases.length, `one create per authoring prompt: ${JSON.stringify(invocations)}`);
      const titles = createLines.map((line) => {
        const titleMatch = line.match(/--title (.+?) --body-file/);
        assert.ok(titleMatch, `create invocation carries a --title argument: ${line}`);
        return titleMatch[1];
      });
      assert.deepStrictEqual(titles, cases.map(([, expected]) => expected));
      for (const title of titles) {
        assert.ok(!/^[\s,;:.\-]/.test(title), `title has no leading separator: ${title}`);
      }
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// Remediation (PR #262 CI review): the documented CLI invocation
// `route "<prompt>" [--json]` must pin the workspace resolved from cwd when
// --root is omitted, so active-run detection and SCM config load from the real
// workspace and authoring creates the remote issue instead of returning a
// plain local route. Direct unpinned library calls stay pure classifiers.
test('00172 remediation: documented CLI route pins workspace from cwd and creates the remote issue without --root', () => {
  const ws = setupWorkspace({ active: true });
  const cliScript = path.resolve(__dirname, '../skills/sdw-router/scripts/sdw_router.cjs');
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const cliProc = spawnSync(process.execPath, [cliScript, 'route', PROMPT, '--json'], {
        cwd: ws.tmpDir,
        encoding: 'utf8'
      });
      assert.strictEqual(
        cliProc.status,
        0,
        `documented CLI route must exit 0: status=${cliProc.status} stderr=${cliProc.stderr}`
      );
      assert.ok(
        cliProc.stdout.includes(FAKE_ISSUE_URL),
        `documented CLI route must report the created issue URL: ${cliProc.stdout}`
      );
      const cliResult = JSON.parse(cliProc.stdout);
      assert.ok(
        isRemoteIssueRoute(cliResult),
        `documented CLI route must report a remote SCM issue route: ${cliProc.stdout}`
      );
      const invocations = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
      assert.match(invocations, /issue create/, 'the remote issue must be created through the provider CLI');

      // Library call without root/skills stays a pure classifier even on an
      // active workspace: no remote route and no additional provider create.
      const libResult = sdwRouter.routePrompt(PROMPT);
      assert.strictEqual(libResult.matched, true, 'unpinned library call must still match');
      assert.strictEqual(libResult.targetSkill, 'sdw-spec', 'unpinned library call stays on local sdw-spec');
      assert.ok(!isRemoteIssueRoute(libResult), 'unpinned library call must not route remotely');
      assert.strictEqual(libResult.reason, 'intent_match', 'unpinned library call keeps its plain classifier reason');
      const afterInvocations = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
      assert.strictEqual(afterInvocations, invocations, 'unpinned library call must not invoke the provider CLI');
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

// ---------------------------------------------------------------------------
// 00173 / split 00160-b AC1, AC2, AC3.
// Companion 00172-a delivered the active + configured + authenticated branch
// (pinned above). These tests pin the two complementary branches it must leave
// intact: no active run or batch keeps today's local routing, while an active
// run with SCM disabled / CLI-missing / unauthenticated falls soft to a local
// sdw-spec with a one-line notice and never starts an interactive login.
// ---------------------------------------------------------------------------

// Fixture setup: change the configured provider before the git baseline is
// taken, so the byte-identical assertions measure only the router's effect.
function setProvider(ws, provider) {
  const cfgPath = path.join(ws.sdwDir, 'config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  cfg.scmProvider = provider;
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
}

// A fake gh that logs every invocation but fails `gh auth status`, so the
// unauthenticated fallback can be asserted without a real network or login.
function withUnauthenticatedGh(fn) {
  const binDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-fake-gh-unauth-'));
  const logPath = path.join(binDir, 'invocations.log');
  const script = [
    '#!/bin/sh',
    `printf '%s\\n' "$*" >> '${logPath}'`,
    'if [ "$1" = "auth" ] && [ "$2" = "status" ]; then exit 1; fi',
    'exit 0',
    ''
  ].join('\n');
  fs.writeFileSync(path.join(binDir, 'gh'), script, { mode: 0o755 });
  const originalPath = process.env.PATH;
  process.env.PATH = `${binDir}${path.delimiter}${originalPath || ''}`;
  try {
    return fn({ logPath });
  } finally {
    if (originalPath === undefined) delete process.env.PATH;
    else process.env.PATH = originalPath;
    fs.rmSync(binDir, { recursive: true, force: true });
  }
}

test('00173 AC1/AC3: with no active run or batch, issue and spec wording keep today\'s local routing (no notice, remote create, or login)', () => {
  const ws = setupWorkspace({ active: false });
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const beforeGit = gitSnapshot(ws.tmpDir);
      const beforeSpecs = snapshotDir(ws.specsDir);

      const spec = callRoute(ws, PROMPT);
      assert.strictEqual(spec.route.matched, true, 'spec wording must still match the router');
      assert.strictEqual(spec.route.targetSkill, 'sdw-spec', 'inactive spec wording stays on the local sdw-spec path');
      assert.ok(!isRemoteIssueRoute(spec.route), 'inactive routing must not create a remote SCM issue');
      assert.ok(!spec.route.notice, 'inactive routing carries no fallback notice');
      assert.strictEqual(spec.route.scmFallbackReason, undefined, 'inactive routing has no fallback reason');
      assert.ok(!spec.blob.includes(FAKE_ISSUE_URL), 'inactive routing publishes no issue URL');

      const issueWording = 'create an issue for the export button\n- The system must include a header row.';
      const issue = callRoute(ws, issueWording);
      assert.ok(!isRemoteIssueRoute(issue.route), `inactive issue wording must not create a remote issue: ${JSON.stringify(issue.route)}`);
      assert.ok(!issue.route.notice, 'inactive issue wording carries no fallback notice');
      assert.ok(!issue.blob.includes(FAKE_ISSUE_URL), 'inactive issue wording publishes no issue URL');

      const invocations = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
      assert.doesNotMatch(
        invocations,
        /auth status|auth login|issue create/i,
        `inactive routing must not probe auth, start a login, or create remotely: ${invocations}`
      );
      assert.deepStrictEqual(gitSnapshot(ws.tmpDir), beforeGit, 'inactive routing leaves git byte-identical');
      assert.deepStrictEqual(snapshotDir(ws.specsDir), beforeSpecs, 'inactive routing writes no local spec');
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

test('00173 AC2/AC3: active run with scmProvider none falls back to local sdw-spec with the exact disabled notice and no remote or auth call', () => {
  const ws = setupWorkspace({ active: true });
  setProvider(ws, 'none');
  try {
    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
      const beforeGit = gitSnapshot(ws.tmpDir);
      const beforeReg = fs.readFileSync(path.join(ws.specsDir, 'index.specs.md'), 'utf8');
      const { route, blob } = callRoute(ws, PROMPT);

      assert.strictEqual(route.matched, true, 'a disabled provider must not break router matching');
      assert.strictEqual(route.targetSkill, 'sdw-spec', 'disabled SCM during an active run routes to local sdw-spec');
      assert.ok(!isRemoteIssueRoute(route), `disabled SCM must not create a remote issue: ${JSON.stringify(route)}`);
      assert.strictEqual(
        route.scmFallbackReason,
        'SCM provider is disabled (none)',
        'fallback reason must pin the exact disabled notice value'
      );
      assert.strictEqual(
        route.notice,
        'SCM provider is disabled (none); falling back to local sdw-spec.',
        'notice must name the reason and the local fallback'
      );
      assert.notEqual(route.hasError, true, 'a disabled provider is a soft fallback, not an error');
      assert.ok(!blob.includes(FAKE_ISSUE_URL), 'no issue URL may be reported');

      const invocations = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
      assert.doesNotMatch(
        invocations,
        /auth status|auth login|issue create/i,
        `disabled SCM must make no remote, auth-probe, or login call: ${invocations}`
      );
      assert.deepStrictEqual(gitSnapshot(ws.tmpDir), beforeGit, 'fallback leaves git byte-identical');
      assert.strictEqual(
        fs.readFileSync(path.join(ws.specsDir, 'index.specs.md'), 'utf8'),
        beforeReg,
        'fallback writes no registry row'
      );
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

test('00173 AC2: active run with an unauthenticated SCM CLI falls back to local sdw-spec naming the auth reason with no login flow', () => {
  const ws = setupWorkspace({ active: true });
  try {
    withUnauthenticatedGh(({ logPath }) => {
      const { route, blob } = callRoute(ws, PROMPT);
      assert.strictEqual(route.matched, true);
      assert.strictEqual(route.targetSkill, 'sdw-spec');
      assert.ok(!isRemoteIssueRoute(route), `unauthenticated SCM must not create a remote issue: ${JSON.stringify(route)}`);
      assert.match(String(route.scmFallbackReason || ''), /not authenticated/i, 'fallback reason must name the authentication failure');
      assert.match(String(route.notice || ''), /not authenticated/i, 'notice must name the authentication reason');
      assert.match(String(route.notice || ''), /falling back to local sdw-spec/i, 'notice must state the local fallback');
      assert.ok(!blob.includes(FAKE_ISSUE_URL), 'no issue URL may be reported');

      const invocations = fs.readFileSync(logPath, 'utf8');
      assert.match(invocations, /auth status/, 'capability probe checks auth status (non-interactive)');
      assert.doesNotMatch(invocations, /auth login|\blogin\b/i, `no interactive authentication flow may start: ${invocations}`);
      assert.doesNotMatch(invocations, /issue create/i, `no remote issue may be created: ${invocations}`);
    });
  } finally {
    cleanupWorkspace(ws);
  }
});

test('00173 AC2: active run with the SCM CLI missing falls back to local sdw-spec naming the CLI reason', () => {
  const ws = setupWorkspace({ active: true });
  const originalPath = process.env.PATH;
  process.env.PATH = path.join(os.tmpdir(), 'sdw-no-scm-cli-00173');
  try {
    const { route } = callRoute(ws, PROMPT);
    assert.strictEqual(route.matched, true);
    assert.strictEqual(route.targetSkill, 'sdw-spec');
    assert.ok(!isRemoteIssueRoute(route), `missing CLI must not create a remote issue: ${JSON.stringify(route)}`);
    assert.match(
      String(route.scmFallbackReason || ''),
      /CLI "gh" is not installed|not found on PATH/i,
      'fallback reason must name the missing CLI'
    );
    assert.match(String(route.notice || ''), /falling back to local sdw-spec/i, 'notice must state the local fallback');
  } finally {
    if (originalPath === undefined) delete process.env.PATH;
    else process.env.PATH = originalPath;
    cleanupWorkspace(ws);
  }
});

test('00173 AC3: router pins the three routing branches together (active-authenticated remote, active-unconfigured local notice, inactive local)', () => {
  // (1) active + configured + authenticated -> remote issue (delivered by 00172-a).
  const activeWs = setupWorkspace({ active: true });
  try {
    withFakeGh(FAKE_ISSUE_URL, () => {
      const { route, blob } = callRoute(activeWs, PROMPT);
      assert.ok(isRemoteIssueRoute(route), `active + authenticated must route to the SCM issue: ${JSON.stringify(route)}`);
      assert.ok(blob.includes(FAKE_ISSUE_URL), 'created issue URL must be reported');
    });
  } finally {
    cleanupWorkspace(activeWs);
  }

  // (2) active + unconfigured -> local spec with the exact notice.
  const noneWs = setupWorkspace({ active: true });
  setProvider(noneWs, 'none');
  try {
    const { route } = callRoute(noneWs, PROMPT);
    assert.ok(!isRemoteIssueRoute(route), `active + unconfigured must stay local: ${JSON.stringify(route)}`);
    assert.strictEqual(route.scmFallbackReason, 'SCM provider is disabled (none)');
    assert.match(String(route.notice || ''), /falling back to local sdw-spec/i);
  } finally {
    cleanupWorkspace(noneWs);
  }

  // (3) inactive -> local spec, no fallback notice.
  const idleWs = setupWorkspace({ active: false });
  try {
    const { route } = callRoute(idleWs, PROMPT);
    assert.ok(!isRemoteIssueRoute(route), `inactive must stay local: ${JSON.stringify(route)}`);
    assert.strictEqual(route.targetSkill, 'sdw-spec');
    assert.ok(!route.notice, 'inactive routing carries no fallback notice');
  } finally {
    cleanupWorkspace(idleWs);
  }
});
