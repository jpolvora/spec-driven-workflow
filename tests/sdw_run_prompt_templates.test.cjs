'use strict';

// Spec 00127 (candidate F + A): dispatch prompt texts live in
// skills/sdw-run/templates/ and render byte-identical to the pre-refactor
// inline builders. Hash pins below were computed from the pre-refactor
// golden captures; changing a prompt text deliberately must update them.
//
// Spec 00130 (US-195): every prompt hash pin below hashes text passed
// through implementation_runner.normalizePromptPaths first — the shared
// convention that strips the checkout-root prefix (the rendered
// finish-command script path and absolute skillsRoot alike) so the pins
// stay byte-exact on any checkout root, including CI.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
const promptTemplates = require('../skills/sdw-run/scripts/prompt_templates.cjs');
const workerEnvironment = require('../skills/sdw-run/scripts/worker_environment.cjs');

const SKILL_DIR = path.join(__dirname, '..', 'skills', 'sdw-run');
const sha256 = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex');

// AC3 audit pattern (00130 CR-003): prompt hash pins may be written with
// any quote style, with the sha256 argument split across lines, or with a
// trailing message argument after the hex literal; none of those shapes may
// evade the audit.
const PROMPT_PIN_PATTERN = /assert\.(?:equal|strictEqual|deepStrictEqual)\(\s*sha256\(([\s\S]*?)\)\s*,\s*['"`]([0-9a-f]{64})['"`]\s*(?:\)|,)/g;

const ACS = [
  { id: 'AC1', text: 'The system shall do the first thing.' },
  { id: 'AC2', text: 'The system shall do the second thing.' },
  { id: 'AC3', text: 'The system shall not regress the third thing.' }
];

// Shared fixture: the golden implementation prompt of spec 00127. Extracted
// so the 00130 normalization tests hash the exact same bytes.
function renderGoldenImplementationPrompt(base) {
  const root = path.join(base, 'golden-root');
  fs.mkdirSync(path.join(root, 'lib'), { recursive: true });
  fs.writeFileSync(path.join(root, 'lib', 'a.cjs'), "'use strict';\n");
  const rendered = implementationRunner.renderTaskPrompt({
    targetRoot: root,
    stateDir: path.join(base, 'golden-state', 'impl-testing-on'),
    specSlug: '00127-golden',
    runId: 'run-golden-impl-testing-on',
    specPath: '.sdw/specs/00127-golden.md',
    enableTestingFeatures: true,
    task: {
      id: 'task-1-impl', role: 'implementation', title: 'Implement the thing',
      description: 'Build the thing described by assigned criteria.',
      coveredAcs: ['AC1', 'AC2'], dependencies: ['task-1-test'],
      targetFiles: ['lib/a.cjs'], contextPrompt: 'Architectural guidance: keep the loader deterministic.'
    },
    specAcs: ACS,
    taskStates: { 'task-1-test': { status: 'completed', filesChanged: ['tests/a.test.cjs'], summary: 'Tests authored for AC1 and AC2.' } }
  });
  return fs.readFileSync(rendered.promptFileAbs, 'utf8');
}

test('AC3: implementation prompt hash matches the pre-refactor golden', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-golden-'));
  try {
    // The finish command embeds the checkout-absolute sdw_run.cjs path,
    // which differs per machine (CI checkout path != local path);
    // normalizePromptPaths strips the checkout root before hashing so the
    // pin stays byte-exact everywhere else. The pin assertion inlines the
    // normalization call so the AC3 audit below can verify it syntactically.
    const raw = renderGoldenImplementationPrompt(base);
    assert.equal(sha256(implementationRunner.normalizePromptPaths(raw)), '41b1798f6241c0f8069c59cbf89f1437501f7db1f2260ff8ff86f2355e4d4fc1');
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('AC3: supplementary judge prompt hash matches the pre-refactor golden', () => {
  const result = scoreEvaluator.buildSupplementaryJudgePrompt({
    slug: '00127-golden', label: 'supp-a', acs: [ACS[0]], criticity: 'strict', skillsRoot: 'skills',
    diff: { text: 'diff --git a/lib/a.cjs b/lib/a.cjs\n+const x = 1;\n... [diff truncated at 120000 bytes]', bytes: 120000, truncated: true, files: ['lib/a.cjs'] }
  });
  assert.equal(sha256(implementationRunner.normalizePromptPaths(result.prompt)), 'e237f37890988af11daced08a7d2717b65dd42981dc28507ea321e1db85b0528');
});

test('AC3: reviewer prompt hash matches the pre-refactor golden', () => {
  const prompt = reviewEvaluator.buildReviewerPrompt({
    slug: '00127-golden', runId: 'run-golden-review', iteration: 2, skillsRoot: 'skills',
    instructions: '# Project Instructions\n- Enforce strict YAGNI\n',
    traps: [{ slug: 'avoid-regex', scenario: 'Parsing JSON with regex', recommendation: 'Use JSON.parse' }],
    diff: { text: '+ const x = 1;', files: ['lib/a.cjs'], bytes: 15 },
    touchedFiles: ['lib/a.cjs'],
    acs: [{ id: 'AC1', text: 'The system shall do the first thing.' }]
  });
  assert.equal(sha256(implementationRunner.normalizePromptPaths(prompt)), '81797be8a1092aacc7d09face3e534fc9c8b12e4d0673b8c261c5fed74d96722');
});

test('AC3: fixer prompt hash matches the pre-refactor golden', () => {
  const prompt = reviewEvaluator.buildFixerPrompt({
    slug: '00127-golden', runId: 'run-golden-review', iteration: 2, skillsRoot: 'skills',
    instructions: '# Project Instructions\n- Enforce strict YAGNI\n',
    traps: [{ slug: 'avoid-regex', scenario: 'Parsing JSON with regex', rule: 'Use JSON.parse' }],
    findings: [{
      id: 'CR-001', defectClass: 'missing-check', file: 'lib/a.cjs', line: 10,
      evidence: 'Guard missing on empty input.', suggestedFix: '- old\n+ new',
      otherLocations: ['lib/b.cjs:25'], severity: 'warning'
    }],
    targetFiles: ['lib/a.cjs', 'lib/b.cjs']
  });
  assert.equal(sha256(implementationRunner.normalizePromptPaths(prompt)), 'c32327a343ce3199a234d06752751fd3e69a54836be79914528c26601ae9f082');
});

test('AC1: template inventory present under skills/sdw-run/templates/', () => {
  const expected = [
    'criticity-rubric.json', 'evidence-notes.md', 'fixer-evidence-schema.md',
    'fixer-instructions.md', 'fixer-quality-standards.md', 'fixer-reaudit.md',
    'fixer-scope-fence.md', 'implementation-instructions.md', 'implementation-rules.md',
    'invariant-sweep.md', 'judge-output-contract.md', 'judge-qualitative-instructions.md',
    'judge-rules.md', 'judge-split-truncated.md', 'prohibited-actions.md', 'refine-mode.md',
    'report-contract.md', 'reviewer-defect-policy.md', 'reviewer-guardrails.md',
    'reviewer-output-contract.md', 'reviewer-quality-standards.md',
    'supplementary-judge-rules.md',
    'test-author-instructions.md', 'test-discipline.md', 'worker-environment.md'
  ];
  for (const name of expected) {
    assert.ok(fs.existsSync(path.join(SKILL_DIR, 'templates', name)), `missing template ${name}`);
  }
  const rubric = promptTemplates.loadJsonTemplate('criticity-rubric');
  assert.ok(rubric.strict.startsWith('A criterion passes only'));
  assert.equal(scoreEvaluator.CRITICITY_RUBRIC.strict, rubric.strict);
});

test('AC4: loader fails closed on missing, invalid, and unresolved templates', () => {
  assert.throws(() => promptTemplates.renderTemplate('does-not-exist'), /templates\/does-not-exist\.md/);
  assert.throws(() => promptTemplates.loadTemplate('../secret'), /invalid name/);
  assert.throws(
    () => promptTemplates.renderTemplate('implementation-instructions', {}),
    /unresolved placeholder \{\{IMPL_INSTRUCTIONS\}\}/);
  const block = promptTemplates.loadTemplate('worker-environment');
  assert.ok(block.startsWith('## Worker Environment Determinism'));
  assert.equal(workerEnvironment.WORKER_ENVIRONMENT_BLOCK, block);
});

test('AC5: split-judge protocol moved behind a stub link', () => {
  const protocol = fs.readFileSync(path.join(SKILL_DIR, 'references', 'orchestrator_protocol.md'), 'utf8');
  const splitRef = fs.readFileSync(path.join(SKILL_DIR, 'references', 'split_judge_protocol.md'), 'utf8');
  assert.ok(protocol.includes('(split_judge_protocol.md)'), 'protocol links the split reference');
  assert.ok(protocol.includes('loaded on demand only when `diffTruncated` is true'), 'stub states the load trigger');
  assert.ok(!protocol.includes('never a later capture'), 'moved bullet text no longer lives in the protocol');
  assert.ok(splitRef.includes('Disjointness with the primary Step 5 judge'));
  assert.ok(splitRef.includes('Coverage-by-provenance guard'));
  assert.ok(splitRef.includes('Merged-field carry-through'));
});

// ---------------------------------------------------------------------------
// Spec 00130 (US-195): prompt hash pins embed checkout-absolute paths and
// fail on other machines. The shared convention under test is
// implementation_runner.normalizePromptPaths(text, checkoutRoot?), which
// strips the checkout-root prefix so pinned hashes are machine-independent.
// ---------------------------------------------------------------------------

test('00130 AC1: the finish-command script path is normalized out of the prompt before hashing', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-norm-'));
  try {
    const raw = renderGoldenImplementationPrompt(base);
    const scriptAbs = path.join(__dirname, '..', 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs').replace(/\\/g, '/');
    const normalized = implementationRunner.normalizePromptPaths(raw);
    assert.ok(
      !normalized.includes(scriptAbs),
      `checkout-absolute finish-command script path must be gone before hashing, found ${scriptAbs}`
    );
    assert.ok(
      normalized.includes('node "skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-golden-impl-testing-on --task task-1-impl'),
      'exact fallback: the finish command names the project-relative script path'
    );
    assert.equal(
      sha256(implementationRunner.normalizePromptPaths(raw)),
      '41b1798f6241c0f8069c59cbf89f1437501f7db1f2260ff8ff86f2355e4d4fc1',
      'the golden pin is computed over the normalized prompt, not the raw checkout-bound bytes'
    );
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('00130 AC2: the same fixture from two checkout roots hashes identically for implementation, judge, reviewer, and fixer prompts', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-two-checkouts-'));
  try {
    const realRoot = path.resolve(__dirname, '..');
    const checkouts = [path.join(base, 'checkout-a'), path.join(base, 'checkout-b')];
    const raws = { implementation: [], judge: [], reviewer: [], fixer: [] };
    const normalizedHashes = { implementation: [], judge: [], reviewer: [], fixer: [] };
    for (const checkout of checkouts) {
      // The same fixture rendered as if the checkout lived at `checkout`.
      fs.mkdirSync(path.join(checkout, 'lib'), { recursive: true });
      fs.writeFileSync(path.join(checkout, 'lib', 'a.cjs'), "'use strict';\n");
      const rendered = implementationRunner.renderTaskPrompt({
        targetRoot: checkout,
        stateDir: path.join(checkout, '.sdw', 'state', 'impl-testing-on'),
        specSlug: '00130-checkouts',
        runId: 'run-checkout-parity',
        specPath: '.sdw/specs/00130-checkouts.md',
        enableTestingFeatures: true,
        task: {
          id: 'task-1-impl', role: 'implementation', title: 'Implement the thing',
          description: 'Build the thing described by assigned criteria.',
          coveredAcs: ['AC1'], targetFiles: ['lib/a.cjs']
        },
        specAcs: ACS,
        taskStates: {}
      });
      // The rendered finish-command script path comes from the checkout that
      // ran the renderer; re-root its single embedded occurrence (verified:
      // exactly one) to model the same fixture rendered from `checkout`.
      raws.implementation.push(
        fs.readFileSync(rendered.promptFileAbs, 'utf8').split(realRoot).join(checkout));
      raws.judge.push(scoreEvaluator.buildSupplementaryJudgePrompt({
        slug: '00130-checkouts', label: 'supp-a', acs: [ACS[0]], criticity: 'strict',
        skillsRoot: path.join(checkout, 'skills'),
        diff: { text: 'diff --git a/lib/a.cjs b/lib/a.cjs\n+const x = 1;', bytes: 38, truncated: false, files: ['lib/a.cjs'] }
      }).prompt);
      raws.reviewer.push(reviewEvaluator.buildReviewerPrompt({
        slug: '00130-checkouts', runId: 'run-checkout-parity', iteration: 1,
        skillsRoot: path.join(checkout, 'skills'),
        instructions: '# Project Instructions\n- Enforce strict YAGNI\n',
        traps: [{ slug: 'avoid-regex', scenario: 'Parsing JSON with regex', recommendation: 'Use JSON.parse' }],
        diff: { text: '+ const x = 1;', files: ['lib/a.cjs'], bytes: 15 },
        touchedFiles: ['lib/a.cjs'],
        acs: [ACS[0]]
      }));
      raws.fixer.push(reviewEvaluator.buildFixerPrompt({
        slug: '00130-checkouts', runId: 'run-checkout-parity', iteration: 1,
        skillsRoot: path.join(checkout, 'skills'),
        instructions: '# Project Instructions\n- Enforce strict YAGNI\n',
        traps: [{ slug: 'avoid-regex', scenario: 'Parsing JSON with regex', rule: 'Use JSON.parse' }],
        findings: [{
          id: 'CR-001', defectClass: 'missing-check', file: 'lib/a.cjs', line: 10,
          evidence: 'Guard missing on empty input.', suggestedFix: '- old\n+ new',
          otherLocations: [], severity: 'warning'
        }],
        targetFiles: ['lib/a.cjs']
      }));
      for (const kind of Object.keys(raws)) {
        const last = raws[kind][raws[kind].length - 1];
        const normalized = implementationRunner.normalizePromptPaths(last, checkout);
        assert.ok(
          !normalized.includes(checkout),
          `${kind}: no checkout-absolute path may survive normalization (checkout ${checkout})`
        );
        normalizedHashes[kind].push(sha256(normalized));
      }
    }
    // The judge/reviewer/fixer producers embed the absolute skillsRoot, so
    // their raw prompts genuinely differ per checkout before normalization.
    // The implementation prompt is re-rooted above to model its finish path.
    assert.notEqual(raws.judge[0], raws.judge[1],
      'setup: judge prompt embeds the checkout-specific skillsRoot before normalization');
    assert.notEqual(raws.reviewer[0], raws.reviewer[1],
      'setup: reviewer prompt embeds the checkout-specific skillsRoot before normalization');
    assert.notEqual(raws.fixer[0], raws.fixer[1],
      'setup: fixer prompt embeds the checkout-specific skillsRoot before normalization');
    for (const kind of ['implementation', 'judge', 'reviewer', 'fixer']) {
      assert.equal(
        normalizedHashes[kind][0],
        normalizedHashes[kind][1],
        `${kind}: normalized hash must be identical across checkout roots`
      );
    }
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('00130 CR-001: absolutePaths prompts normalize across checkout roots (bare --root, working dir, and fence)', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-abspaths-'));
  try {
    const checkouts = [path.join(base, 'checkout-a'), path.join(base, 'checkout-b')];
    const normalizedHashes = [];
    for (const checkout of checkouts) {
      fs.mkdirSync(path.join(checkout, 'lib'), { recursive: true });
      fs.writeFileSync(path.join(checkout, 'lib', 'a.cjs'), "'use strict';\n");
      const rendered = implementationRunner.renderTaskPrompt({
        targetRoot: checkout,
        stateDir: path.join(checkout, '.sdw', 'state', 'abs-paths'),
        specSlug: '00130-abspaths',
        runId: 'run-abspaths',
        specPath: '.sdw/specs/00130-abspaths.md',
        enableTestingFeatures: true,
        absolutePaths: true,
        task: {
          id: 'task-1-impl', role: 'implementation', title: 'Implement the thing',
          description: 'Build the thing described by assigned criteria.',
          coveredAcs: ['AC1'], targetFiles: ['lib/a.cjs']
        },
        specAcs: ACS,
        taskStates: {}
      });
      const raw = fs.readFileSync(rendered.promptFileAbs, 'utf8');
      const normalized = implementationRunner.normalizePromptPaths(raw, checkout);
      assert.ok(
        !normalized.includes(checkout),
        'no prefixed or bare checkout root may survive normalization in absolutePaths mode'
      );
      assert.ok(
        normalized.includes('--root "<checkoutRoot>"'),
        'the bare --root argument is rewritten to the stable <checkoutRoot> token'
      );
      normalizedHashes.push(sha256(normalized));
    }
    assert.equal(
      normalizedHashes[0], normalizedHashes[1],
      'absolutePaths prompts from two checkout roots must hash identically after normalization'
    );
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('00130 CR-001: bare and nested checkout roots are normalized longest-root-first', () => {
  const normalize = implementationRunner.normalizePromptPaths;
  assert.equal(
    normalize('run --root "/srv/acme/repo"', '/srv/acme/repo'),
    'run --root "<checkoutRoot>"',
    'a bare checkout root is rewritten instead of surviving untouched'
  );
  assert.equal(
    normalize('open /srv/acme/repo/lib/a.cjs then /srv/acme/repo', '/srv/acme/repo'),
    'open lib/a.cjs then <checkoutRoot>',
    'prefixed occurrences are stripped while bare occurrences keep the token'
  );
  const repoRoot = path.resolve(__dirname, '..');
  const nestedRoot = path.join(repoRoot, 'sandbox', 'repo');
  assert.equal(
    normalize(`${nestedRoot}/lib/a.cjs`, nestedRoot),
    'lib/a.cjs',
    'a root nested inside the default repo root must be stripped before the shorter root'
  );
});

test('00130 separator parity: Windows backslash-embedded roots normalize like slash roots', () => {
  // Remote review on PR #199 round 2: roots are forward-slash normalized but
  // prompt text was only matched in slash form, so a native Windows
  // path.join embedding (backslash separators) survived normalization.
  const normalize = implementationRunner.normalizePromptPaths;
  assert.equal(
    normalize('open C:\\srv\\repo\\lib\\a.cjs --root "C:\\srv\\repo"', 'C:/srv/repo'),
    'open lib\\a.cjs --root "<checkoutRoot>"',
    'backslash-prefixed occurrences are stripped and bare backslash roots keep the token'
  );
  assert.equal(
    normalize('skills at D:\\work\\checkout\\skills\\x.cjs and diff \\d+ stays', ['D:/work/checkout']),
    'skills at skills\\x.cjs and diff \\d+ stays',
    'only the root backslash variant is stripped; unrelated backslashes in prompt text survive'
  );
});

test('00130 boundary: bare-root replacement leaves prefix-sharing sibling paths untouched', () => {
  // Remote review on PR #199 round 3: split/join bare replacement mangled
  // any longer path merely starting with the root ('/srv/repository' for
  // root '/srv/repo' became '<checkoutRoot>sitory/...').
  const normalize = implementationRunner.normalizePromptPaths;
  assert.equal(
    normalize('/srv/repository/a.cjs', '/srv/repo'),
    '/srv/repository/a.cjs',
    'a slash-form sibling sharing the root prefix survives untouched'
  );
  assert.equal(
    normalize('C:\\srv\\repository\\a.cjs', 'C:/srv/repo'),
    'C:\\srv\\repository\\a.cjs',
    'a backslash-form sibling sharing the root prefix survives untouched'
  );
  assert.equal(
    normalize('run --root "/srv/repo" then open /srv/repository/notes.md', '/srv/repo'),
    'run --root "<checkoutRoot>" then open /srv/repository/notes.md',
    'a bare root at a path boundary is still replaced while the sibling survives'
  );
});

test('00130 AC3: audit every prompt hash pin in the suite and pin it to the shared normalization convention', () => {
  const files = fs.readdirSync(__dirname).filter((name) => name.endsWith('.test.cjs')).sort();
  const promptProducers = [
    'renderTaskPrompt', 'buildJudgePrompt', 'buildSupplementaryJudgePrompt',
    'buildReviewerPrompt', 'buildFixerPrompt'
  ];
  const pinPattern = PROMPT_PIN_PATTERN;
  const violations = [];
  let auditedPins = 0;
  for (const file of files) {
    const source = fs.readFileSync(path.join(__dirname, file), 'utf8');
    if (!promptProducers.some((name) => source.includes(name))) continue;
    for (const match of source.matchAll(pinPattern)) {
      auditedPins += 1;
      if (!match[1].includes('normalizePromptPaths(')) {
        violations.push(`${file}: sha256(${match[1].trim()}) hashes a pre-image that was never normalized`);
      }
    }
  }
  assert.ok(auditedPins >= 4, `expected at least the four known prompt pins, audited ${auditedPins}`);
  assert.deepEqual(violations, [],
    'every prompt hash pin must hash through implementation_runner.normalizePromptPaths');
});

test('00130 CR-003: the AC3 pin audit accepts single- and double-quoted pins', () => {
  const hex = 'a'.repeat(64);
  const pin = (quote) => `assert.equal(sha256(normalizePromptPaths(rendered)), ${quote}${hex}${quote});`;
  for (const quote of ["'", '"']) {
    const matches = [...pin(quote).matchAll(PROMPT_PIN_PATTERN)];
    assert.equal(matches.length, 1, `pin with ${quote} quotes must be audited, not evaded`);
    assert.ok(matches[0][1].includes('normalizePromptPaths('));
  }
});

test('00130 CR-003: the AC3 pin audit also matches message-argument, multiline, and backtick pins', () => {
  // Remote review on PR #199 round 3: the pattern required ')' right after
  // the hex literal and '.' never matched newlines, so message-arg and
  // multiline pins evaded the audit entirely.
  const hex = 'b'.repeat(64);
  const shapes = [
    `assert.equal(sha256(normalizePromptPaths(rendered)), '${hex}', 'a message');`,
    `assert.equal(sha256(\n  normalizePromptPaths(rendered)\n), '${hex}');`,
    'assert.equal(sha256(normalizePromptPaths(rendered)), `' + hex + '`);'
  ];
  for (const shape of shapes) {
    const matches = [...shape.matchAll(PROMPT_PIN_PATTERN)];
    assert.equal(matches.length, 1, `pin shape must be audited, not evaded: ${shape.slice(0, 60)}`);
    assert.ok(matches[0][1].includes('normalizePromptPaths('));
  }
});

test('00130 input-rejection: normalizePromptPaths rejects malformed input with descriptive errors', () => {
  const normalize = implementationRunner.normalizePromptPaths;
  assert.equal(typeof normalize, 'function',
    'implementation_runner must export the shared prompt normalizer');
  assert.throws(() => normalize(), /string/i, 'missing prompt text is rejected with a descriptive error');
  assert.throws(() => normalize(null), /string/i, 'non-string prompt text is rejected with a descriptive error');
  assert.throws(() => normalize(123), /string/i, 'numeric prompt text is rejected with a descriptive error');
  assert.throws(() => normalize('prompt text', 42), /checkout/i,
    'a non-string checkoutRoot option is rejected with a descriptive error');
  assert.throws(() => normalize('prompt text', null), /checkout/i,
    'a null checkoutRoot is rejected like any other non-string, not treated as absent');
  assert.throws(() => normalize('prompt text', ['/srv/repo', null]), /checkout/i,
    'a null entry in a checkoutRoot array is rejected, not silently ignored');
  assert.throws(() => normalize('prompt text', ['/srv/repo', 42]), /checkout/i,
    'a non-string entry in a checkoutRoot array is rejected with a descriptive error');
  assert.equal(normalize('open /srv/repo/lib/a.cjs and /srv/other/lib/a.cjs', ['/srv/repo', '/srv/other']),
    'open lib/a.cjs and lib/a.cjs',
    'an array of roots strips every requested root (fenced clone + source pair)');
});

test('00130 fenced parity: sandbox prompts embedding clone and source roots normalize across checkout pairs', () => {
  // Remote review on PR #199: fenced prompts embed a second absolute root
  // (the marker's sourceRoot) that single-root normalization cannot strip.
  // The same fenced fixture from two (clone, source) pairs must hash
  // identically once both roots are passed to normalizePromptPaths.
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-fenced-pair-'));
  try {
    const pairs = ['a', 'b'].map((side) => ({
      clone: path.join(base, `checkout-${side}`, 'clone'),
      source: path.join(base, `checkout-${side}`, 'source')
    }));
    const promptText = (value) => (typeof value === 'string' ? value : value.prompt);
    const kinds = ['implementation', 'primaryJudge', 'supplementaryJudge', 'reviewer', 'fixer'];
    const hashes = Object.fromEntries(kinds.map((kind) => [kind, []]));
    for (const { clone, source } of pairs) {
      fs.mkdirSync(path.join(clone, 'lib'), { recursive: true });
      fs.writeFileSync(path.join(clone, 'lib', 'a.cjs'), "'use strict';\n");
      fs.mkdirSync(path.join(source, 'lib'), { recursive: true });
      fs.writeFileSync(path.join(source, 'lib', 'a.cjs'), "'use strict';\n");
      // Marker-bearing clone: the implementation fence reads sourceRoot from it.
      fs.mkdirSync(path.join(clone, '.sdw', 'sandbox'), { recursive: true });
      fs.writeFileSync(
        path.join(clone, '.sdw', 'sandbox', '.sandbox-marker.json'),
        JSON.stringify({ runId: 'run-fenced-parity', sourceRoot: source }) + '\n',
        'utf8'
      );
      const fence = { fenceRoot: clone, sourceRoot: source };
      const diff = { text: 'diff --git a/lib/a.cjs b/lib/a.cjs\n+const x = 1;', bytes: 38, truncated: false, files: ['lib/a.cjs'] };
      const rendered = implementationRunner.renderTaskPrompt({
        targetRoot: clone,
        stateDir: path.join(clone, '.sdw', 'state', 'fenced-parity'),
        specSlug: '00130-fenced',
        runId: 'run-fenced-parity',
        specPath: '.sdw/specs/00130-fenced.md',
        enableTestingFeatures: true,
        absolutePaths: true,
        task: {
          id: 'task-1-impl', role: 'implementation', title: 'Implement the thing',
          description: 'Build the thing described by assigned criteria.',
          coveredAcs: ['AC1'], targetFiles: ['lib/a.cjs']
        },
        specAcs: ACS,
        taskStates: {}
      });
      const raws = {
        implementation: fs.readFileSync(rendered.promptFileAbs, 'utf8'),
        primaryJudge: promptText(scoreEvaluator.buildJudgePrompt({
          slug: '00130-fenced', acs: [ACS[0]], criticity: 'strict', judge: {}, diff, ...fence
        })),
        supplementaryJudge: promptText(scoreEvaluator.buildSupplementaryJudgePrompt({
          slug: '00130-fenced', label: 'supp-a', acs: [ACS[0]], criticity: 'strict',
          skillsRoot: path.join(clone, 'skills'), diff, ...fence
        })),
        reviewer: promptText(reviewEvaluator.buildReviewerPrompt({
          slug: '00130-fenced', runId: 'run-fenced-parity', iteration: 1,
          skillsRoot: path.join(clone, 'skills'),
          instructions: '# Project Instructions\n- Enforce strict YAGNI\n',
          traps: [{ slug: 'avoid-regex', scenario: 'Parsing JSON with regex', recommendation: 'Use JSON.parse' }],
          diff: { text: '+ const x = 1;', files: ['lib/a.cjs'], bytes: 15 },
          touchedFiles: ['lib/a.cjs'], acs: [ACS[0]], ...fence
        })),
        fixer: promptText(reviewEvaluator.buildFixerPrompt({
          slug: '00130-fenced', runId: 'run-fenced-parity', iteration: 1,
          skillsRoot: path.join(clone, 'skills'),
          instructions: '# Project Instructions\n- Enforce strict YAGNI\n',
          traps: [{ slug: 'avoid-regex', scenario: 'Parsing JSON with regex', rule: 'Use JSON.parse' }],
          findings: [{
            id: 'CR-001', defectClass: 'missing-check', file: 'lib/a.cjs', line: 10,
            evidence: 'Guard missing on empty input.', suggestedFix: '- old\n+ new',
            otherLocations: [], severity: 'warning'
          }],
          targetFiles: ['lib/a.cjs'], ...fence
        }))
      };
      for (const kind of kinds) {
        assert.ok(
          raws[kind].includes(clone) && raws[kind].includes(source),
          `${kind}: setup must embed both fence roots (clone ${clone}, source ${source})`
        );
        const normalized = implementationRunner.normalizePromptPaths(raws[kind], [clone, source]);
        assert.ok(
          !normalized.includes(clone) && !normalized.includes(source),
          `${kind}: neither fence root may survive two-root normalization`
        );
        hashes[kind].push(sha256(normalized));
      }
    }
    for (const kind of kinds) {
      assert.equal(hashes[kind][0], hashes[kind][1],
        `${kind}: fenced prompts from two (clone, source) pairs must hash identically`);
    }
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Spec 00153 AC2: worker prompts instruct focused checks only. The rendered
// task prompt (consumer: implementation_runner.renderTaskPrompt over
// test-discipline.md) and the fixer prompt
// (consumer: review_evaluator.buildFixerPrompt) must never carry a
// full-suite-before-reporting obligation.
// ---------------------------------------------------------------------------

function render00153RolePrompt(base, role) {
  const root = path.join(base, `role-${role}`);
  fs.mkdirSync(path.join(root, 'lib'), { recursive: true });
  fs.writeFileSync(path.join(root, 'lib', 'a.cjs'), "'use strict';\n");
  const rendered = implementationRunner.renderTaskPrompt({
    targetRoot: root,
    stateDir: path.join(base, `state-${role}`),
    specSlug: '00153-prompts',
    runId: 'run-00153-prompts',
    specPath: '.sdw/specs/00153-affected-file-test-selection-completion-.md',
    enableTestingFeatures: true,
    task: {
      id: 'task-1-test',
      role,
      title: 'Author the tests',
      description: 'Write focused failing tests for the assigned criteria.',
      coveredAcs: ['AC1', 'AC2'],
      dependencies: [],
      targetFiles: role === 'test_author' ? ['tests/a.test.cjs'] : ['lib/a.cjs']
    },
    specAcs: ACS,
    taskStates: {}
  });
  return fs.readFileSync(rendered.promptFileAbs, 'utf8');
}

test('00153 AC2: implementation task prompt instructs focused checks with no full-suite-before-reporting', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-153-impl-'));
  try {
    const prompt = render00153RolePrompt(base, 'implementation');
    assert.match(prompt, /focused check/i, 'task prompt must instruct focused checks for touched files');
    assert.doesNotMatch(prompt, /run the full suite once/i, 'task prompt must not obligate a full-suite run');
    assert.doesNotMatch(prompt, /before reporting/i, 'task prompt must not gate reporting on a full-suite run');
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('00153 AC2: test-author task prompt instructs focused checks with no full-suite-before-reporting', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-153-testauth-'));
  try {
    const prompt = render00153RolePrompt(base, 'test_author');
    assert.match(prompt, /focused check/i, 'test-author prompt must instruct focused checks for touched files');
    assert.doesNotMatch(prompt, /run the full suite once/i, 'test-author prompt must not obligate a full-suite run');
    assert.doesNotMatch(prompt, /before reporting/i, 'test-author prompt must not gate reporting on a full-suite run');
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('00153 AC2: test-discipline.md template carries no full-suite obligation', () => {
  const template = fs.readFileSync(path.join(SKILL_DIR, 'templates', 'test-discipline.md'), 'utf8');
  assert.match(template, /focused check/i, 'template must keep the focused-check instruction');
  assert.doesNotMatch(template, /run the full suite once/i, 'template must not obligate a full-suite run');
  assert.doesNotMatch(template, /before reporting/i, 'template must not gate reporting on a full-suite run');
});

test('00153 AC2: fixer prompt instructs focused checks only', () => {
  const prompt = reviewEvaluator.buildFixerPrompt({
    slug: '00153-fixer',
    runId: 'run-00153-fixer',
    iteration: 1,
    skillsRoot: 'skills',
    instructions: '# Project Instructions\n- Keep the fix surgical\n',
    traps: [],
    findings: [{
      id: 'CR-001',
      defectClass: 'missing-check',
      file: 'lib/a.cjs',
      line: 10,
      evidence: 'Guard missing on empty input.',
      suggestedFix: '- old\n+ new',
      otherLocations: [],
      severity: 'warning'
    }],
    targetFiles: ['lib/a.cjs']
  });
  assert.match(prompt, /focused check/i, 'fixer prompt must instruct focused checks for touched files');
  assert.doesNotMatch(prompt, /run the full suite once/i, 'fixer prompt must not obligate a full-suite run');
  assert.doesNotMatch(prompt, /before reporting/i, 'fixer prompt must not gate reporting on a full-suite run');
});

test('00153 AC2: orchestrator_protocol.md describes gate-side selection without worker full-suite runs', () => {
  const protocol = fs.readFileSync(path.join(SKILL_DIR, 'references', 'orchestrator_protocol.md'), 'utf8');
  assert.doesNotMatch(protocol, /before reporting/i, 'protocol must not gate worker reporting on a full-suite run');
  assert.doesNotMatch(
    protocol,
    /runs the full suite once at the gates/i,
    'protocol must not state that during-run gates run the full suite'
  );
  assert.ok(protocol.includes('affected'), 'protocol must describe the affected selection vocabulary');
});

// ---------------------------------------------------------------------------
// Spec 00174 AC2/AC3/AC4: every prompt builder prepends the role brief block
// and dispatch identity before task headers, worker environment, and scope
// sections. These invoke the real builders and assert rendered text, not just
// documentation prose.
// ---------------------------------------------------------------------------

function makeRoleBriefConfig() {
  return {
    llmConfig: {
      implement: { model: 'opencode-go/impl-model', effort: 'xhigh' },
      test: { model: 'opencode-go/test-model', effort: 'high' },
      judge: { model: 'opencode-go/judge-model', effort: 'low' },
      reviewer: { model: 'opencode-go/reviewer-model', effort: 'medium' },
      fixer: { model: 'opencode-go/fixer-model', effort: 'high' },
      refine: { model: 'opencode-go/refine-model', effort: 'high' }
    },
    harness: { adapter: 'opencode' }
  };
}

function assertRoleBriefAtTop(prompt, role) {
  assert.equal(typeof prompt, 'string', 'rendered prompt must be a string');
  assert.equal(prompt.split('\n')[0], `## Role Brief: ${role}`,
    `prompt must open with the ${role} role brief heading`);
  assert.equal((prompt.match(/^## Role Brief/gm) || []).length, 1,
    'role brief must be prepended exactly once');
  assert.equal((prompt.match(/^## Dispatch Identity$/gm) || []).length, 1,
    'dispatch identity must be rendered exactly once');
  const briefAt = prompt.indexOf(`## Role Brief: ${role}`);
  const identityAt = prompt.indexOf('## Dispatch Identity');
  assert.ok(briefAt >= 0 && briefAt < identityAt,
    'dispatch identity must follow the role brief');
}

function assertIdentity(prompt, expected) {
  for (const [label, value] of Object.entries(expected)) {
    assert.ok(prompt.includes(`- ${label}: ${value}`),
      `dispatch identity must name "- ${label}: ${value}"`);
  }
}

function assertBefore(prompt, earlier, later) {
  const earlierAt = prompt.indexOf(earlier);
  const laterAt = prompt.indexOf(later);
  assert.ok(earlierAt >= 0, `prompt must include ${JSON.stringify(earlier)}`);
  assert.ok(laterAt >= 0, `prompt must include ${JSON.stringify(later)}`);
  assert.ok(earlierAt < laterAt, `${JSON.stringify(earlier)} must precede ${JSON.stringify(later)}`);
}

function renderRoleTaskPromptForTest({ role, config, refineMode = false, extra = {} }) {
  const effectiveConfig = config === undefined ? makeRoleBriefConfig() : config;
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-role-brief-task-'));
  try {
    fs.mkdirSync(path.join(base, 'lib'), { recursive: true });
    fs.writeFileSync(path.join(base, 'lib', 'a.cjs'), "'use strict';\n");
    const task = refineMode
      ? {
          id: 'task-refine',
          title: 'Refine the delivered implementation',
          description: 'Audit and refine the delivered implementation.',
          coveredAcs: ['AC1'], dependencies: [], targetFiles: []
        }
      : {
          id: role === 'test_author' ? 'task-1-test' : (role === 'implementation' ? 'task-1-impl' : 'task-custom'),
          role,
          title: 'Assigned work',
          description: 'Do the assigned work.',
          coveredAcs: ['AC1'], dependencies: [],
          targetFiles: [role === 'test_author' ? 'tests/a.test.cjs' : 'lib/a.cjs']
        };
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: base,
      stateDir: path.join(base, '.sdw', 'state'),
      specSlug: '00174-role-brief',
      runId: 'run-role-brief',
      specPath: '.sdw/specs/00174-role-brief.md',
      task,
      specAcs: ACS,
      taskStates: {},
      refineMode,
      config: effectiveConfig,
      ...extra
    });
    return fs.readFileSync(rendered.promptFileAbs, 'utf8');
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
}

test('00174 AC2/AC3: implementation and test-author task prompt builders open with their role brief and identity before headers, environment, and scope', () => {
  const implementationPrompt = renderRoleTaskPromptForTest({ role: 'implementation' });
  assertRoleBriefAtTop(implementationPrompt, 'implementation');
  assertIdentity(implementationPrompt, {
    Provider: 'opencode-go',
    Model: 'opencode-go/impl-model',
    'Effective effort': 'xhigh',
    Harness: 'opencode'
  });
  assertBefore(implementationPrompt, '## Dispatch Identity', '# Implementation Task Prompt:');
  assertBefore(implementationPrompt, '## Role Brief: implementation', '## Worker Environment Determinism');
  assertBefore(implementationPrompt, '## Role Brief: implementation', '## Scope Fence');

  const testAuthorPrompt = renderRoleTaskPromptForTest({ role: 'test_author' });
  assertRoleBriefAtTop(testAuthorPrompt, 'test_author');
  assertIdentity(testAuthorPrompt, {
    Provider: 'opencode-go',
    Model: 'opencode-go/test-model',
    'Effective effort': 'high',
    Harness: 'opencode'
  });
  assertBefore(testAuthorPrompt, '## Dispatch Identity', '# Implementation Task Prompt:');
  assertBefore(testAuthorPrompt, '## Role Brief: test_author', '## Worker Environment Determinism');
  assertBefore(testAuthorPrompt, '## Role Brief: test_author', '## Scope Fence');
});

test('00174 AC2/AC3: refine task prompts use the refiner role brief and resolved refine identity', () => {
  const prompt = renderRoleTaskPromptForTest({ role: undefined, refineMode: true });
  assertRoleBriefAtTop(prompt, 'refiner');
  assertIdentity(prompt, {
    Provider: 'opencode-go',
    Model: 'opencode-go/refine-model',
    'Effective effort': 'high',
    Harness: 'opencode'
  });
  assertBefore(prompt, '## Role Brief: refiner', '## Worker Environment Determinism');
  assertBefore(prompt, '## Role Brief: refiner', '## Scope Fence');
});

test('00174 AC2/AC3: judge and supplementary judge prompt builders open with the conformance_judge role brief and identity', () => {
  const diff = {
    text: 'diff --git a/lib/a.cjs b/lib/a.cjs\n+const x = 1;',
    files: ['lib/a.cjs'], bytes: 42, truncated: false
  };
  const judgeBundle = scoreEvaluator.buildJudgePrompt({
    slug: '00174-role-brief', acs: [ACS[0]], criticity: 'strict', diff,
    config: makeRoleBriefConfig()
  });
  assertRoleBriefAtTop(judgeBundle.prompt, 'conformance_judge');
  assertIdentity(judgeBundle.prompt, {
    Provider: 'opencode-go',
    Model: 'opencode-go/judge-model',
    'Effective effort': 'low',
    Harness: 'opencode'
  });
  assertBefore(judgeBundle.prompt, '## Dispatch Identity', '# Conformance judge');
  assertBefore(judgeBundle.prompt, '## Role Brief: conformance_judge', '## Worker Environment Determinism');
  assertBefore(judgeBundle.prompt, '## Role Brief: conformance_judge', '## Acceptance criteria');

  const supplementary = scoreEvaluator.buildSupplementaryJudgePrompt({
    slug: '00174-role-brief', label: 'supp-a', acs: [ACS[0]], criticity: 'strict',
    skillsRoot: 'skills', diff,
    config: makeRoleBriefConfig()
  });
  assertRoleBriefAtTop(supplementary.prompt, 'conformance_judge');
  assertIdentity(supplementary.prompt, {
    Provider: 'opencode-go',
    Model: 'opencode-go/judge-model',
    'Effective effort': 'low',
    Harness: 'opencode'
  });
  assertBefore(supplementary.prompt, '## Dispatch Identity', '# Conformance judge (split-judge subset)');
  assertBefore(supplementary.prompt, '## Role Brief: conformance_judge', '## Worker Environment Determinism');
});

test('00174 AC2/AC3: split-judge subset prompt builder uses the split_judge role brief and identity', () => {
  const built = scoreEvaluator.buildSplitSubsetArtifacts({
    slug: '00174-role-brief',
    label: 'supp-a',
    acs: ACS,
    criterionIds: ['AC1'],
    uncappedDiffText: 'diff --git a/lib/a.cjs b/lib/a.cjs\n+const x = 1;\n',
    config: makeRoleBriefConfig()
  });
  assert.equal(built.valid, true, `split subset must be emitted: ${JSON.stringify(built.errors)}`);
  assertRoleBriefAtTop(built.data.prompt, 'split_judge');
  assertIdentity(built.data.prompt, {
    Provider: 'opencode-go',
    Model: 'opencode-go/judge-model',
    'Effective effort': 'low',
    Harness: 'opencode'
  });
  assertBefore(built.data.prompt, '## Role Brief: split_judge', '## Worker Environment Determinism');
});

test('00174 CR-001 regression: turbo synthetic task prompt renders the implementation role brief and config-resolved identity', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-role-brief-turbo-'));
  try {
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: base,
      stateDir: path.join(base, '.sdw', 'state'),
      specSlug: '00174-turbo-brief',
      runId: 'run-turbo-brief',
      specPath: '.sdw/specs/00174-turbo-brief.md',
      task: {
        id: 'task-turbo',
        title: 'Turbo: 00174-turbo-brief',
        description: 'Implement the whole specification in one task.',
        coveredAcs: ['AC1'],
        dependencies: [],
        targetFiles: ['lib/a.cjs'],
        turbo: true
      },
      specAcs: ACS,
      taskStates: {},
      config: makeRoleBriefConfig()
    });
    const prompt = fs.readFileSync(rendered.promptFileAbs, 'utf8');
    assertRoleBriefAtTop(prompt, 'implementation');
    assertIdentity(prompt, {
      Provider: 'opencode-go',
      Model: 'opencode-go/impl-model',
      'Effective effort': 'xhigh',
      Harness: 'opencode'
    });
    assert.ok(!prompt.includes('- unresolved role brief:'),
      'turbo task must render the implementation brief, not an unresolved role marker');
    assertBefore(prompt, '## Role Brief: implementation', '## Worker Environment Determinism');
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('00174 AC2/AC3: reviewer and fixer prompt builders open with their role briefs and identities before headers, environment, and scope', () => {
  const reviewerPrompt = reviewEvaluator.buildReviewerPrompt({
    slug: '00174-role-brief', runId: 'run-role-brief', iteration: 1, skillsRoot: 'skills',
    instructions: '# Project Instructions\n- Enforce strict YAGNI\n',
    traps: [],
    diff: { text: '+ const x = 1;', files: ['lib/a.cjs'], bytes: 15 },
    touchedFiles: ['lib/a.cjs'],
    acs: [ACS[0]],
    config: makeRoleBriefConfig()
  });
  assertRoleBriefAtTop(reviewerPrompt, 'code_reviewer');
  assertIdentity(reviewerPrompt, {
    Provider: 'opencode-go',
    Model: 'opencode-go/reviewer-model',
    'Effective effort': 'medium',
    Harness: 'opencode'
  });
  assertBefore(reviewerPrompt, '## Dispatch Identity', '# Code Review Brief:');
  assertBefore(reviewerPrompt, '## Role Brief: code_reviewer', '## Worker Environment Determinism');

  const fixerPrompt = reviewEvaluator.buildFixerPrompt({
    slug: '00174-role-brief', runId: 'run-role-brief', iteration: 1, skillsRoot: 'skills',
    instructions: '# Project Instructions\n- Enforce strict YAGNI\n',
    traps: [],
    findings: [{
      id: 'CR-001', defectClass: 'missing-check', file: 'lib/a.cjs', line: 10,
      evidence: 'Guard missing on empty input.', suggestedFix: '- old\n+ new',
      otherLocations: [], severity: 'warning'
    }],
    targetFiles: ['lib/a.cjs'],
    config: makeRoleBriefConfig()
  });
  assertRoleBriefAtTop(fixerPrompt, 'review_fixer');
  assertIdentity(fixerPrompt, {
    Provider: 'opencode-go',
    Model: 'opencode-go/fixer-model',
    'Effective effort': 'high',
    Harness: 'opencode'
  });
  assertBefore(fixerPrompt, '## Dispatch Identity', '# Code Review Remediation Brief:');
  assertBefore(fixerPrompt, '## Role Brief: review_fixer', '## Worker Environment Determinism');
  assertBefore(fixerPrompt, '## Role Brief: review_fixer', '## Scope Fence & Target Files');
});

test('00174 AC3: a dispatched prompt states the effort deviation when effective effort differs from requested effort', () => {
  const prompt = renderRoleTaskPromptForTest({
    role: 'implementation',
    extra: { effectiveEffort: 'high' }
  });
  assertRoleBriefAtTop(prompt, 'implementation');
  assert.ok(prompt.includes('- Effective effort: high'),
    'identity must render the effective effort actually in effect');
  assert.ok(prompt.includes('- Effort deviation: requested xhigh, effective high'),
    'identity must state the requested-to-effective deviation instead of pretending xhigh was honored');
});

test('00174 AC4: a builder with no resolvable identity renders named unresolved markers and still emits the full prompt', () => {
  const bundle = scoreEvaluator.buildJudgePrompt({
    slug: '00174-unresolved',
    acs: [ACS[0]],
    criticity: 'strict',
    diff: { text: 'diff --git a/lib/a.cjs b/lib/a.cjs\n+const x = 1;', files: ['lib/a.cjs'], bytes: 42, truncated: false }
  });
  assertRoleBriefAtTop(bundle.prompt, 'conformance_judge');
  assertIdentity(bundle.prompt, {
    Provider: 'unresolved',
    Model: 'unresolved',
    'Effective effort': 'unresolved',
    Harness: 'unresolved'
  });
  assert.ok(bundle.prompt.includes('## Acceptance criteria'), 'the dispatch continues with the normal judge prompt body');

  const unknownRolePrompt = renderRoleTaskPromptForTest({ role: 'ghost_role', config: null });
  assert.equal(unknownRolePrompt.split('\n')[0], '## Role Brief',
    'an unknown role renders the unresolved role brief heading');
  assert.ok(unknownRolePrompt.includes('- unresolved role brief: role "ghost_role" is not present'),
    'an unknown role renders the exact unresolved role brief marker instead of throwing');
  assert.ok(unknownRolePrompt.includes('# Implementation Task Prompt:'),
    'the task dispatch still continues after the unresolved role marker');
});

// Spec 00196 AC8-AC10: a dispatched task carrying declared regression test
// files names them in the rendered worker instructions, states the mandatory
// deliverable obligation, and scopes the test-file prohibition to them.
test('00196 AC8-AC10: prompt carrying declaredTestFiles names them and scopes the prohibition', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00196-declared-'));
  try {
    const root = path.join(base, 'root');
    fs.mkdirSync(path.join(root, 'tests'), { recursive: true });
    fs.writeFileSync(path.join(root, 'tests', 'declared.test.cjs'), "'use strict';\n");
    const render = (declaredTestFiles) => {
      const task = {
        id: 'task-turbo',
        role: 'implementation',
        turbo: true,
        title: 'Turbo: declared tests',
        description: 'Implement the whole specification.',
        coveredAcs: ['AC1'],
        targetFiles: declaredTestFiles ? ['tests/declared.test.cjs'] : ['src/plain.cjs'],
        ...(declaredTestFiles ? { declaredTestFiles } : {})
      };
      const rendered = implementationRunner.renderTaskPrompt({
        targetRoot: root,
        stateDir: path.join(base, 'state', declaredTestFiles ? 'declared' : 'plain'),
        specSlug: '00196-declared',
        runId: 'run-00196-declared',
        specPath: '.sdw/specs/00196-declared.md',
        enableTestingFeatures: true,
        task,
        specAcs: ACS,
        taskStates: {}
      });
      return fs.readFileSync(rendered.promptFileAbs, 'utf8');
    };

    const prompt = render(['tests/declared.test.cjs']);
    assert.ok(prompt.includes('`tests/declared.test.cjs`'), 'declared path is named in the instructions');
    assert.match(prompt, /Create or update and run the spec-declared regression test files/, 'mandatory create/update/run obligation is stated');
    assert.match(prompt, /mandatory deliverables/, 'declared tests are called deliverables');
    assert.match(prompt, /waived only for the spec-declared regression test files/, 'test-file prohibition is scoped to declared files');
    assert.match(prompt, /Modifying test files is strictly prohibited except the spec-declared regression test files/, 'role prohibition names the scoped exception');
    assert.match(prompt, /Declared regression tests gate:/, 'evidence gate requirement is stated');

    const plain = render(undefined);
    assert.ok(!plain.includes('`tests/declared.test.cjs`'), 'no declared path appears without the field');
    assert.ok(!plain.includes('Declared regression tests gate:'), 'no declared-test gate text appears without the field');
    assert.ok(!plain.includes('Create or update and run the spec-declared regression test files'), 'no declared-test obligation appears without the field');
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});
