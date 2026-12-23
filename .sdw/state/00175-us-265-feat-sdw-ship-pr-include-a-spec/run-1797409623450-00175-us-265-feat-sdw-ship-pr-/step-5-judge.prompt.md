# Conformance judge — 00175-us-265-feat-sdw-ship-pr-include-a-spec

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (6)
- AC1: When generating a pull-request body without an explicit body, the system shall render a delivery summary derived from the specification before the commit list.
- AC2: The delivery summary shall state the specification goal in one or two sentences, up to five user-visible change bullets, the acceptance-criteria count with a compact list or range, and the linked tracker item id when present.
- AC3: Where the delivering specification is a split child, the system shall name the parent specification and the delivered parent acceptance-criteria range.
- AC4: If a specification or one of its summary sections is absent or unreadable, then the system shall omit that part without leaving an empty heading and shall keep the remaining generated body unchanged.
- AC5: The system shall bound the delivery summary to at most 12 lines or 800 characters.
- AC6: When a caller supplies an explicit pull-request body, the system shall preserve it verbatim apart from the closing keyword and turbo disclosure.

## Code diff (4 file(s), 33768 byte(s))

### Touched files
- .sdw/config.json
- skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
- tests/sdw_ship_pr_delivery_summary.test.cjs
- tests/sdw_ship_pr_delivery_summary_integration.test.cjs

```diff
diff --git a/.sdw/config.json b/.sdw/config.json
index c755e0e..0c173ef 100644
--- a/.sdw/config.json
+++ b/.sdw/config.json
@@ -97,11 +97,11 @@
   "llmConfig": {
     "orch": {
       "model": "opencode-go/deepseek-v4.1-flash",
-      "effort": "xhigh"
+      "effort": "max"
     },
     "implement": {
       "model": "opencode-go/deepseek-v4.1-flash",
-      "effort": "xhigh"
+      "effort": "max"
     },
     "test": {
       "model": "opencode-go/hy4-flash",
diff --git a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
index 61f96c4..f608035 100644
--- a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
+++ b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
@@ -102,6 +102,139 @@ function getSpecTitle(projectRoot, specSlug) {
   return null;
 }
 
+// Spec 00175: read the delivery summary source text from a specification's
+// Part 1 prose and Part 2 acceptance criteria, plus split provenance when the
+// child names its parent. Returns null when no readable specification exists.
+function extractSpecSection(content, headingRegex) {
+  const lines = String(content || '').split(/\r?\n/);
+  for (let i = 0; i < lines.length; i++) {
+    const heading = lines[i].match(/^(#{1,6})\s+(.+?)\s*$/);
+    if (!heading || !headingRegex.test(heading[2].trim())) continue;
+    const level = heading[1].length;
+    const body = [];
+    for (let j = i + 1; j < lines.length; j++) {
+      const next = lines[j].match(/^(#{1,6})\s+/);
+      if (next && next[1].length <= level) break;
+      body.push(lines[j]);
+    }
+    return body.join('\n').trim();
+  }
+  return null;
+}
+
+function firstTwoSentences(text) {
+  const normalized = String(text || '').replace(/\s+/g, ' ').trim();
+  if (!normalized) return null;
+  const sentences = normalized.match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g) || [normalized];
+  return sentences.slice(0, 2).join(' ').trim() || null;
+}
+
+function readSpecDeliverySummary(projectRoot, specSlug) {
+  try {
+    if (!projectRoot || !specSlug) return null;
+    const dir = path.join(projectRoot, '.sdw', 'specs');
+    if (!fs.existsSync(dir)) return null;
+    const normSlug = String(specSlug).replace(/^\d+-/, '');
+    const files = fs.readdirSync(dir)
+      .filter((f) => f === `${specSlug}.md` || f.replace(/^\d+-/, '').replace(/\.md$/, '') === normSlug)
+      .sort();
+    for (const f of files) {
+      const content = fs.readFileSync(path.join(dir, f), 'utf8');
+      const goalSection = extractSpecSection(content, /^goal$/i);
+      const bulletsSection = extractSpecSection(content, /^user-visible changes?$/i);
+      const acSection = extractSpecSection(content, /^acceptance criteria$/i);
+      const acIds = acSection
+        ? [...new Set(acSection.split(/\r?\n/)
+          .map((line) => line.match(/^\s*[-*]\s+\*{0,2}AC\s*(\d+)\b/i))
+          .filter(Boolean)
+          .map((match) => Number(match[1])))]
+          .sort((a, b) => a - b)
+        : [];
+      const parentMatch = content.match(/parent(?:\s+specification)?\s+[`\[]?([0-9][a-z0-9-]*)[`\]]?(?:[^.\n]{0,120}?)\bAC\s*(\d+)\s*[-–—]\s*AC?\s*(\d+)/i);
+      return {
+        goal: goalSection ? firstTwoSentences(goalSection) : null,
+        bullets: bulletsSection
+          ? bulletsSection.split(/\r?\n/)
+            .map((line) => line.match(/^\s*[-*]\s+(.+?)\s*$/))
+            .filter(Boolean)
+            .map((match) => match[1].trim())
+            .slice(0, 5)
+          : [],
+        acceptanceCount: acIds.length,
+        acceptanceIds: acIds,
+        parent: parentMatch
+          ? { specification: parentMatch[1], range: `AC${parentMatch[2]}-AC${parentMatch[3]}` }
+          : null
+      };
+    }
+  } catch (e) {}
+  return null;
+}
+
+function formatAcceptanceCriteria(count, ids) {
+  if (!count || !ids || ids.length === 0) return null;
+  const contiguous = ids.length > 1 && ids.every((id, i) => i === 0 || id === ids[i - 1] + 1);
+  const compact = contiguous
+    ? `AC${ids[0]}-AC${ids[ids.length - 1]}`
+    : ids.map((id) => `AC${id}`).join(', ');
+  return `${count} (${compact})`;
+}
+
+// Spec 00175 AC5: keep the rendered delivery summary within 12 lines and
+// 800 characters so large specifications stay readable.
+const DELIVERY_SUMMARY_MAX_LINES = 12;
+const DELIVERY_SUMMARY_MAX_CHARS = 800;
+
+function truncateDeliveryLine(line, maxChars) {
+  if (line.length <= maxChars) return line;
+  if (maxChars <= 1) return line.slice(0, Math.max(0, maxChars));
+  let slice = line.slice(0, maxChars - 1).trimEnd();
+  const boundary = slice.lastIndexOf(' ');
+  if (boundary > Math.floor(maxChars / 2)) slice = slice.slice(0, boundary).trimEnd();
+  return `${slice}…`;
+}
+
+function boundDeliverySummaryLines(lines) {
+  const bounded = lines.slice(0, DELIVERY_SUMMARY_MAX_LINES);
+  while (bounded.length > 0 && bounded[bounded.length - 1] === '') bounded.pop();
+  const rendered = () => bounded.join('\n');
+  while (rendered().length > DELIVERY_SUMMARY_MAX_CHARS && bounded.length > 1) {
+    let longest = 0;
+    for (let i = 1; i < bounded.length; i++) {
+      if (bounded[i].length > bounded[longest].length) longest = i;
+    }
+    const overflow = rendered().length - DELIVERY_SUMMARY_MAX_CHARS;
+    const target = bounded[longest].length - overflow;
+    if (target <= 1) {
+      bounded.pop();
+      while (bounded.length > 0 && bounded[bounded.length - 1] === '') bounded.pop();
+      continue;
+    }
+    bounded[longest] = truncateDeliveryLine(bounded[longest], target);
+  }
+  if (bounded.length > 0 && rendered().length > DELIVERY_SUMMARY_MAX_CHARS) {
+    bounded[0] = truncateDeliveryLine(bounded[0], DELIVERY_SUMMARY_MAX_CHARS);
+  }
+  return bounded;
+}
+
+function buildDeliverySummaryLines(summary, issueLink) {
+  if (!summary) return [];
+  const blocks = [];
+  if (summary.goal) blocks.push([summary.goal]);
+  if (summary.bullets && summary.bullets.length > 0) {
+    blocks.push(summary.bullets.map((bullet) => `- ${bullet}`));
+  }
+  const meta = [];
+  const acceptance = formatAcceptanceCriteria(summary.acceptanceCount, summary.acceptanceIds);
+  if (acceptance) meta.push(`- Acceptance criteria: ${acceptance}`);
+  if (summary.parent) meta.push(`- Parent: ${summary.parent.specification} (delivered parent ${summary.parent.range})`);
+  const trackerId = issueLink && issueLink.present ? (issueLink.sourceIssue || issueLink.id) : null;
+  if (trackerId) meta.push(`- Tracker item: ${trackerId}`);
+  if (meta.length > 0) blocks.push(meta);
+  return boundDeliverySummaryLines(blocks.flatMap((block, index) => (index === 0 ? block : ['', ...block])));
+}
+
 // Spec 00051: the provider-specific closing keyword is the only SCM syntax the
 // body needs; where it appears is provider-agnostic. Spec 00080: the GitHub form
 // is qualified with the persisted `sourceRepo` when present so cross-repository
@@ -324,7 +457,7 @@ function readRunTurboFlag(projectRoot, runId, specSlug, config) {
   }
 }
 
-function buildPrBody({ explicit, specSlug, specTitle, head, base, commits, files, config, issueLink, turbo }) {
+function buildPrBody({ explicit, projectRoot, specSlug, specTitle, head, base, commits, files, config, issueLink, turbo }) {
   const closingKeyword = issueLink && issueLink.present ? issueLink.keyword : null;
   // Spec 00080 AC7: an explicit body keeps its content and gains the resolved
   // closing reference, appended once.
@@ -349,6 +482,13 @@ function buildPrBody({ explicit, specSlug, specTitle, head, base, commits, files
     lines.push(TURBO_DISCLOSURE);
   }
   if (closingKeyword) lines.push('', closingKeyword);
+  const deliveryLines = buildDeliverySummaryLines(readSpecDeliverySummary(projectRoot, specSlug), issueLink);
+  if (deliveryLines.length > 0) {
+    lines.push('');
+    lines.push('## Delivery summary');
+    lines.push('');
+    lines.push(...deliveryLines);
+  }
   lines.push('');
   if (commits.length > 0) {
     lines.push('## Commits');
@@ -1344,7 +1484,7 @@ async function runShipPr(options = {}, customExecutor = null) {
   const branchFiles = listBranchFiles(executor, base, head);
   const title = buildPrTitle({ explicit: options.title, specSlug, specTitle, head, base, commits: branchCommits });
   const body = buildPrBody({
-    explicit: options.body, specSlug, specTitle, head, base,
+    explicit: options.body, projectRoot, specSlug, specTitle, head, base,
     commits: branchCommits, files: branchFiles, config, issueLink,
     turbo: readRunTurboFlag(projectRoot, options.runId, specSlug, config)
   });
@@ -3337,6 +3477,7 @@ module.exports = {
   listBranchCommits,
   listBranchFiles,
   getSpecTitle,
+  readSpecDeliverySummary,
   resolveIssueLink,
   stripClosingKeywordLines,
   appendClosingKeyword,
diff --git a/tests/sdw_ship_pr_delivery_summary.test.cjs b/tests/sdw_ship_pr_delivery_summary.test.cjs
new file mode 100644
index 0000000..5586839
--- /dev/null
+++ b/tests/sdw_ship_pr_delivery_summary.test.cjs
@@ -0,0 +1,253 @@
+'use strict';
+
+// Spec 00175: a generated pull-request body must carry a delivery summary
+// derived from the specification, ahead of the commit list. These tests pin
+// AC1-AC3 through the public sdw-ship-pr surfaces and stay silent on AC4-AC6,
+// which other tasks own.
+
+const test = require('node:test');
+const assert = require('node:assert');
+const fs = require('fs');
+const os = require('os');
+const path = require('path');
+
+const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
+
+const GOAL = 'Deterministic delivery summaries make generated pull request bodies self describing. Reviewers no longer open the specification to recover intent.';
+const BULLETS = [
+  'Reviewers scan goal prose before commit hashes.',
+  'User-visible behaviour moves into the generated body.',
+  'Acceptance criteria count becomes visible at a glance.',
+  'Split provenance names the parent specification.',
+  'Commit hashes stay available below the summary.',
+  'Sixth user-visible bullet must not be rendered.',
+  'Seventh user-visible bullet must not be rendered.'
+];
+const AC_LINES = [
+  '- AC1: render a delivery summary before the commit list.',
+  '- AC2: state goal, bullets, AC count, and tracker id.',
+  '- AC3: name the parent for a split child.',
+  '- AC4: omit absent sections without an empty heading.',
+  '- AC5: bound the section to twelve lines or eight hundred characters.',
+  '- AC6: keep an explicit body verbatim apart from keyword and turbo.'
+];
+
+function setupWorkspace() {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-summary-'));
+  fs.mkdirSync(path.join(tmpDir, '.sdw', 'specs'), { recursive: true });
+  fs.mkdirSync(path.join(tmpDir, '.sdw', 'state'), { recursive: true });
+  const config = {
+    scmProvider: 'none',
+    baseBranch: 'master',
+    pushDelivery: false,
+    scmCodeReviewEnabled: false,
+    requiredBuild: false,
+    runAllTests: false,
+    securityChecksEnabled: false
+  };
+  fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
+  return { tmpDir, config };
+}
+
+function writeSpec(tmpDir, slug, { title, goal = GOAL, bullets = [], acLines = [], extraFrontmatter = '' }) {
+  const spec = [
+    '---',
+    'id: "265"',
+    `slug: ${slug}`,
+    `title: "${title}"`,
+    'source: github',
+    'sourceIssue: 265',
+    'type: feature',
+    'status: ready-to-implement',
+    extraFrontmatter,
+    '---',
+    `# Specification — ${title}`,
+    '',
+    '## Part 1 — For humans',
+    '',
+    '### Goal',
+    '',
+    goal,
+    '',
+    '### User-visible change',
+    '',
+    ...bullets.map((b) => `- ${b}`),
+    '',
+    '### Why',
+    '',
+    'The generated body currently shows only mechanics.',
+    '',
+    '## Part 2 — For the implementing agent',
+    '',
+    '### Acceptance Criteria',
+    '',
+    ...acLines,
+    ''
+  ].filter((line) => line !== undefined).join('\n');
+  fs.writeFileSync(path.join(tmpDir, '.sdw', 'specs', `${slug}.md`), spec, 'utf8');
+}
+
+function gitExecutor() {
+  return (cmd) => {
+    if (cmd.startsWith('git log')) {
+      return 'a1b2c3d4e5f6\x1fa1b2c3d\x1ffeat(summary): ship delivery prose\x1fSDW Tester\x1f2026-12-16';
+    }
+    if (cmd.startsWith('git diff')) return 'M\tskills/sdw-ship-pr/scripts/sdw_ship_pr.cjs';
+    return '';
+  };
+}
+
+async function generatedBody(tmpDir, config, specSlug, executor = gitExecutor()) {
+  const lines = [];
+  const originalLog = console.log;
+  console.log = (...args) => { lines.push(args.map(String).join(' ')); };
+  try {
+    await sdwShipPr.runShipPr({
+      projectRoot: tmpDir, config, head: 'feature/delivery-summary', base: 'master', specSlug, dryRun: true
+    }, executor);
+  } finally {
+    console.log = originalLog;
+  }
+  return lines.join('\n');
+}
+
+function summarySection(body) {
+  const start = body.indexOf('## Summary');
+  const end = body.indexOf('## Commits');
+  assert.ok(start >= 0, 'the generated body has a ## Summary block');
+  assert.ok(end > start, 'the generated body has a ## Commits block after the summary');
+  return body.slice(start, end);
+}
+
+test('00175 AC1: a generated body renders spec-derived delivery prose before the commit list', async () => {
+  const { tmpDir, config } = setupWorkspace();
+  const slug = '00990-delivery-summary-basic';
+  writeSpec(tmpDir, slug, {
+    title: 'Basic delivery summary',
+    bullets: BULLETS.slice(0, 3),
+    acLines: AC_LINES.slice(0, 3)
+  });
+  try {
+    const body = await generatedBody(tmpDir, config, slug);
+    const summary = summarySection(body);
+    assert.match(summary, /self describing/i, 'the spec goal prose is rendered into the summary region');
+    assert.match(summary, /no longer open the specification/i, 'the second goal sentence is rendered too');
+    assert.ok(body.indexOf('self describing') < body.indexOf('## Commits'), 'the summary precedes the commit list');
+    assert.match(body, /^-\s+`a1b2c3d` feat\(summary\): ship delivery prose/m, 'the commit list is still present');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00175 AC2: the summary states goal, up to five bullets, the AC count/range, and the tracker id', async () => {
+  const { tmpDir, config } = setupWorkspace();
+  const slug = '00991-delivery-summary-full';
+  writeSpec(tmpDir, slug, { title: 'Full delivery summary', bullets: BULLETS, acLines: AC_LINES });
+  try {
+    const summary = summarySection(await generatedBody(tmpDir, config, slug));
+
+    assert.match(summary, /self describing/i, 'the goal is stated in one or two sentences');
+    assert.match(summary, /no longer open the specification/i, 'the goal keeps both sentences');
+
+    const bulletMarker = /\b(Reviewers scan|User-visible behaviour|Acceptance criteria count|Split provenance|Commit hashes stay|Sixth user-visible|Seventh user-visible)\b/;
+    const renderedBullets = summary.split(/\r?\n/)
+      .filter((line) => /^\s*[-*]\s+/.test(line) && bulletMarker.test(line));
+    assert.ok(renderedBullets.length >= 1 && renderedBullets.length <= 5,
+      `the summary renders between one and five user-visible bullets (got ${renderedBullets.length})`);
+    assert.doesNotMatch(summary, /Sixth user-visible bullet/, 'a sixth user-visible bullet is not rendered');
+    assert.doesNotMatch(summary, /Seventh user-visible bullet/, 'a seventh user-visible bullet is not rendered');
+
+    assert.ok(
+      /(?:acceptance criteria|AC count|ACs)\D{0,60}\b6\b/i.test(summary) || /\b6\s+(?:acceptance criteria|ACs)\b/i.test(summary),
+      'the summary states the acceptance-criteria count (6)'
+    );
+    assert.ok(
+      /AC\s*1\s*[-–—,]\s*AC?\s*6/i.test(summary) || /\bAC\s*1\b[\s\S]{0,160}\bAC\s*6\b/i.test(summary),
+      'the summary carries a compact AC list or range covering AC1 through AC6'
+    );
+
+    const nonClosingLines = summary.split(/\r?\n/)
+      .filter((line) => !/^\s*(Closes|Fixes|Resolves)\b/i.test(line.trim()));
+    assert.ok(nonClosingLines.some((line) => /\b265\b/.test(line)),
+      'the linked tracker item id is stated in the summary prose, not only in the closing keyword');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00175 AC3: a split child names its parent specification and the delivered parent AC range', async () => {
+  const { tmpDir, config } = setupWorkspace();
+  const slug = '00992-split-child-summary';
+  const splitGoal = 'This split delivers parent specification 00888-normal-spec AC3-AC7, renumbered locally AC1-AC5. ' + GOAL;
+  writeSpec(tmpDir, slug, {
+    title: 'Split child delivery summary',
+    goal: splitGoal,
+    bullets: BULLETS.slice(0, 2),
+    acLines: AC_LINES.slice(0, 5)
+  });
+  try {
+    const summary = summarySection(await generatedBody(tmpDir, config, slug));
+    assert.match(summary, /00888/, 'the parent specification is named in the delivery summary');
+    assert.match(summary, /AC\s*3\s*[-–—]\s*AC?\s*7/i, 'the delivered parent AC range AC3-AC7 is named');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00175 AC1: repeated dry-run ships render the same spec-derived summary', async () => {
+  const { tmpDir, config } = setupWorkspace();
+  const slug = '00993-delivery-summary-repeat';
+  writeSpec(tmpDir, slug, {
+    title: 'Repeatable delivery summary',
+    bullets: BULLETS.slice(0, 4),
+    acLines: AC_LINES
+  });
+  try {
+    const first = summarySection(await generatedBody(tmpDir, config, slug));
+    const second = summarySection(await generatedBody(tmpDir, config, slug));
+    assert.strictEqual(second, first, 're-shipping the same spec re-renders a byte-identical summary');
+    assert.match(first, /self describing/i, 'the stable summary is derived from the specification');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00175 AC1: the GitHub pull-request creation path sends the spec-derived summary in the body', async () => {
+  const { tmpDir, config } = setupWorkspace();
+  config.scmProvider = 'github';
+  config.pushDelivery = true;
+  const slug = '00994-delivery-summary-gh';
+  writeSpec(tmpDir, slug, {
+    title: 'GitHub delivery summary',
+    bullets: BULLETS.slice(0, 3),
+    acLines: AC_LINES
+  });
+
+  let createdBody = null;
+  const executor = (cmd) => {
+    if (cmd.startsWith('git log')) return gitExecutor()(cmd);
+    if (cmd.startsWith('git diff')) return gitExecutor()(cmd);
+    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
+    if (cmd.includes('gh auth status')) return 'Logged in';
+    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
+    if (cmd.includes('gh pr list')) return '[]';
+    if (cmd.includes('--body-file')) {
+      const match = cmd.match(/--body-file\s+"([^"]+)"/);
+      if (match && fs.existsSync(match[1])) createdBody = fs.readFileSync(match[1], 'utf8');
+    }
+    if (cmd.includes('gh pr create')) return 'https://example.test/pull/94\n';
+    return '';
+  };
+
+  try {
+    await sdwShipPr.runShipPr({
+      projectRoot: tmpDir, config, head: 'feature/delivery-summary-gh', base: 'master', specSlug: slug
+    }, executor);
+    assert.ok(createdBody, 'the GitHub create path supplied a body file');
+    assert.match(createdBody, /self describing/i, 'the created PR body carries the spec-derived goal prose');
+    assert.ok(createdBody.indexOf('self describing') < createdBody.indexOf('## Commits'),
+      'the summary appears before the commit list in the created PR body');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
diff --git a/tests/sdw_ship_pr_delivery_summary_integration.test.cjs b/tests/sdw_ship_pr_delivery_summary_integration.test.cjs
new file mode 100644
index 0000000..b21bae4
--- /dev/null
+++ b/tests/sdw_ship_pr_delivery_summary_integration.test.cjs
@@ -0,0 +1,327 @@
+'use strict';
+
+// Spec 00175, task 2: AC4-AC6 of the delivery-summary feature.
+// AC1-AC3 are owned by tests/sdw_ship_pr_delivery_summary.test.cjs; these tests
+// stay on degradation (AC4), the documented size bound (AC5) and verbatim
+// explicit-body preservation (AC6), exercised through the dry-run and GitHub
+// create paths so they cover the consumers named in the specification.
+
+const test = require('node:test');
+const assert = require('node:assert');
+const fs = require('fs');
+const os = require('os');
+const path = require('path');
+
+const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
+
+const HEAD = 'feature/delivery-summary';
+const BASE = 'master';
+const SINGLE_SENTENCE_GOAL = 'Deterministic delivery summaries make generated pull request bodies self describing.';
+const BULLETS = [
+  'Reviewers scan goal prose before commit hashes.',
+  'User-visible behaviour moves into the generated body.',
+  'Acceptance criteria count becomes visible at a glance.',
+  'Split provenance names the parent specification.',
+  'Commit hashes stay available below the summary.',
+  'Sixth user-visible bullet must not be rendered.',
+  'Seventh user-visible bullet must not be rendered.'
+];
+const AC_LINES = [
+  '- AC1: render a delivery summary before the commit list.',
+  '- AC2: state goal, bullets, AC count, and tracker id.',
+  '- AC3: name the parent for a split child.',
+  '- AC4: omit absent sections without an empty heading.',
+  '- AC5: bound the section to twelve lines or eight hundred characters.',
+  '- AC6: keep an explicit body verbatim apart from keyword and turbo.'
+];
+
+function setupWorkspace() {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-summary-int-'));
+  fs.mkdirSync(path.join(tmpDir, '.sdw', 'specs'), { recursive: true });
+  fs.mkdirSync(path.join(tmpDir, '.sdw', 'state'), { recursive: true });
+  const config = {
+    scmProvider: 'none',
+    baseBranch: 'master',
+    pushDelivery: false,
+    scmCodeReviewEnabled: false,
+    requiredBuild: false,
+    runAllTests: false,
+    securityChecksEnabled: false
+  };
+  fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
+  return { tmpDir, config };
+}
+
+function writeSpec(tmpDir, slug, sections, frontmatter = []) {
+  const content = [
+    '---',
+    'id: "265"',
+    `slug: ${slug}`,
+    'title: "Delivery summary integration"',
+    ...frontmatter,
+    '---',
+    `# Specification — ${slug}`,
+    '',
+    ...sections
+  ].join('\n');
+  fs.writeFileSync(path.join(tmpDir, '.sdw', 'specs', `${slug}.md`), content, 'utf8');
+}
+
+function gitExecutor() {
+  return (cmd) => {
+    if (cmd.startsWith('git log')) {
+      return 'a1b2c3d4e5f6\x1fa1b2c3d\x1ffeat(summary): ship delivery prose\x1fSDW Tester\x1f2026-12-16';
+    }
+    if (cmd.startsWith('git diff')) return 'skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs';
+    return '';
+  };
+}
+
+async function dryRunBody(tmpDir, config, specSlug, explicitBody) {
+  const lines = [];
+  const originalLog = console.log;
+  console.log = (...args) => { lines.push(args.map(String).join(' ')); };
+  try {
+    await sdwShipPr.runShipPr({
+      projectRoot: tmpDir, config, head: HEAD, base: BASE,
+      specSlug, body: explicitBody, dryRun: true
+    }, gitExecutor());
+  } finally {
+    console.log = originalLog;
+  }
+  const header = '[sdw-ship-pr] (dry-run) Assembled pull request body:';
+  const start = lines.indexOf(header);
+  assert.ok(start >= 0, 'dry-run printed the assembled body header');
+  const end = lines.findIndex((line, i) => i > start && line.startsWith('[sdw-ship-pr]'));
+  return lines.slice(start + 1, end < 0 ? lines.length : end).join('\n');
+}
+
+function deliverySection(body) {
+  const start = body.indexOf('## Delivery summary');
+  if (start < 0) return null;
+  const commits = body.indexOf('## Commits', start);
+  assert.ok(commits > start, 'the delivery summary section is followed by the commit list');
+  return body.slice(start, commits).replace(/\s+$/, '');
+}
+
+function deliveryContent(body) {
+  const section = deliverySection(body);
+  if (!section) return null;
+  return section.split(/\r?\n/).slice(1).join('\n').replace(/^\n+|\n+$/g, '');
+}
+
+function githubCreateExecutor() {
+  let createdBody = null;
+  const base = gitExecutor();
+  const executor = (cmd) => {
+    if (cmd.startsWith('git log') || cmd.startsWith('git diff')) return base(cmd);
+    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
+    if (cmd.includes('gh auth status')) return 'Logged in';
+    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
+    if (cmd.includes('gh pr list')) return '[]';
+    if (cmd.includes('--body-file')) {
+      const match = cmd.match(/--body-file\s+"([^"]+)"/);
+      if (match && fs.existsSync(match[1])) createdBody = fs.readFileSync(match[1], 'utf8');
+    }
+    if (cmd.includes('gh pr create')) return 'https://example.test/pull/175\n';
+    return '';
+  };
+  return { executor, createdBody: () => createdBody };
+}
+
+test('00175 AC4: a missing specification degrades to the unchanged body with no empty delivery heading', async () => {
+  const { tmpDir, config } = setupWorkspace();
+  const slug = '00995-missing-spec';
+  const expected = [
+    '## Summary',
+    `Automated delivery \`${HEAD}\` → \`${BASE}\`.`,
+    `- Spec: \`${slug}\``,
+    '- Commits: 1',
+    '- Files changed: 1',
+    '',
+    '## Commits',
+    '- `a1b2c3d` feat(summary): ship delivery prose (SDW Tester, 2026-12-16)',
+    '',
+    '## Features',
+    '### Features',
+    '- `a1b2c3d` feat(summary): ship delivery prose',
+    '',
+    '## Files changed',
+    '- skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs',
+    '',
+    '## Verification',
+    '- Security checks: disabled'
+  ].join('\n');
+  try {
+    const first = await dryRunBody(tmpDir, config, slug);
+    const second = await dryRunBody(tmpDir, config, slug);
+    assert.strictEqual(first, expected, 'a missing spec renders the exact pre-feature body');
+    assert.strictEqual(second, first, 'repeated ships keep the same degraded body');
+    assert.doesNotMatch(first, /## Delivery summary/, 'no empty delivery-summary heading is left behind');
+    assert.doesNotMatch(first, /self describing|Acceptance criteria:/, 'no spec-derived prose leaks into the degraded body');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00175 AC4: a legacy spec without Part 1 sections adds no delivery heading', async () => {
+  const { tmpDir, config } = setupWorkspace();
+  const slug = '00996-legacy-sectionless';
+  writeSpec(tmpDir, slug, [
+    '## Part 1 — For humans',
+    '',
+    'This specification predates the dual-layer format.',
+    ''
+  ]);
+  try {
+    const body = await dryRunBody(tmpDir, config, slug);
+    assert.doesNotMatch(body, /## Delivery summary/, 'no headings for absent Goal, bullets or AC sections');
+    assert.match(body, /## Commits/, 'the conventional body is intact');
+    assert.match(body, /- `a1b2c3d` feat\(summary\): ship delivery prose/, 'the commit list is complete');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00175 AC4: only the sections that exist render, with no empty marker lines', async () => {
+  const { tmpDir, config } = setupWorkspace();
+  const slug = '00997-goal-only';
+  writeSpec(tmpDir, slug, [
+    '## Part 1 — For humans',
+    '',
+    '### Goal',
+    '',
+    SINGLE_SENTENCE_GOAL,
+    '',
+    '### Why',
+    '',
+    'The generated body currently shows only mechanics.',
+    ''
+  ]);
+  try {
+    const body = await dryRunBody(tmpDir, config, slug);
+    assert.strictEqual(deliverySection(body), `## Delivery summary\n\n${SINGLE_SENTENCE_GOAL}`,
+      'the goal-only spec renders exactly the goal and nothing for the absent parts');
+    assert.doesNotMatch(body, /Acceptance criteria:|Parent:|Tracker item:/, 'absent meta sections add no placeholder lines');
+    assert.match(body, /- `a1b2c3d` feat\(summary\): ship delivery prose/, 'the commit list is untouched');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00175 AC4: an unreadable specification degrades without throwing or an empty heading', async () => {
+  const { tmpDir, config } = setupWorkspace();
+  const slug = '00998-unreadable-spec';
+  fs.mkdirSync(path.join(tmpDir, '.sdw', 'specs', `${slug}.md`));
+  try {
+    const body = await dryRunBody(tmpDir, config, slug);
+    assert.doesNotMatch(body, /## Delivery summary/, 'an unreadable spec leaves no delivery heading');
+    assert.match(body, /## Summary/, 'the summary block still renders');
+    assert.match(body, /- `a1b2c3d` feat\(summary\): ship delivery prose/, 'the commit list still renders');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00175 AC4: the GitHub create path omits the delivery section when the spec is missing', async () => {
+  const { tmpDir, config } = setupWorkspace();
+  config.scmProvider = 'github';
+  config.pushDelivery = true;
+  const slug = '00999-missing-spec-gh';
+  const { executor, createdBody } = githubCreateExecutor();
+  try {
+    await sdwShipPr.runShipPr({
+      projectRoot: tmpDir, config, head: HEAD, base: BASE, specSlug: slug
+    }, executor);
+    const body = createdBody();
+    assert.ok(body, 'the GitHub create path supplied a body file');
+    assert.doesNotMatch(body, /## Delivery summary/, 'the created PR body has no empty delivery heading');
+    assert.match(body, /## Commits/, 'the created PR body keeps the conventional sections');
+    assert.match(body, /- `a1b2c3d` feat\(summary\): ship delivery prose/, 'the created PR body keeps the commit list');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00175 AC5: an oversized specification keeps the delivery summary within 12 lines and 800 characters', async () => {
+  const { tmpDir, config } = setupWorkspace();
+  const slug = '01000-oversized-spec';
+  const longSentence = (word) => `${Array.from({ length: 90 }, () => word).join(' ')}. `;
+  const oversizedGoal = longSentence('delivery') + longSentence('reviewers');
+  writeSpec(tmpDir, slug, [
+    '## Part 1 — For humans',
+    '',
+    '### Goal',
+    '',
+    oversizedGoal,
+    '',
+    '### User-visible change',
+    '',
+    ...BULLETS.map((b) => `- ${b}`),
+    '',
+    '## Part 2 — For the implementing agent',
+    '',
+    '### Acceptance Criteria',
+    '',
+    ...AC_LINES
+  ], ['sourceIssue: 265']);
+  try {
+    const body = await dryRunBody(tmpDir, config, slug);
+    const content = deliveryContent(body);
+    assert.ok(content !== null, 'an oversized spec still renders a delivery summary section');
+    const lineCount = content.split(/\r?\n/).length;
+    assert.ok(lineCount <= 12, `the delivery summary is bounded to at most 12 lines (got ${lineCount})`);
+    assert.ok(content.length <= 800, `the delivery summary is bounded to at most 800 characters (got ${content.length})`);
+    assert.match(body, /- `a1b2c3d` feat\(summary\): ship delivery prose/, 'the commit list stays complete despite the bound');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00175 AC6: an explicit dry-run body is preserved byte for byte', async () => {
+  const { tmpDir, config } = setupWorkspace();
+  const slug = '01001-explicit-dry-run';
+  const explicit = 'Hand-written delivery notes.\n\nSecond paragraph, with `code` and a trailing line.\n';
+  try {
+    const body = await dryRunBody(tmpDir, config, slug, explicit);
+    assert.strictEqual(body, explicit, 'the explicit body is shipped verbatim, with no keyword or turbo disclosure added');
+    assert.doesNotMatch(body, /## Delivery summary/, 'the explicit path does not append a generated summary');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00175 AC6: the GitHub create path sends the explicit body byte for byte', async () => {
+  const { tmpDir, config } = setupWorkspace();
+  config.scmProvider = 'github';
+  config.pushDelivery = true;
+  const slug = '01002-explicit-gh';
+  const explicit = 'Reviewer notes line one.\nLine two stays exactly as authored.\n';
+  const { executor, createdBody } = githubCreateExecutor();
+  try {
+    await sdwShipPr.runShipPr({
+      projectRoot: tmpDir, config, head: HEAD, base: BASE, specSlug: slug, body: explicit
+    }, executor);
+    assert.strictEqual(createdBody(), explicit, 'the created PR keeps the explicit body verbatim');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00175 AC6: closing keyword and turbo disclosure are the only additions to an explicit body', () => {
+  const explicit = 'Curated delivery notes.\n\nA second paragraph.';
+  const body = sdwShipPr.buildPrBody({
+    explicit,
+    specSlug: '01003-explicit-turbo',
+    head: HEAD,
+    base: BASE,
+    commits: [],
+    files: [],
+    issueLink: { present: true, keyword: 'Closes #265', id: '265', provider: 'github' },
+    turbo: true
+  });
+  assert.ok(body.startsWith(explicit), 'the explicit text is preserved verbatim as the body prefix');
+  assert.ok(body.includes(`\n\n## Turbo delivery\n${sdwShipPr.TURBO_DISCLOSURE}`), 'the turbo disclosure is appended');
+  assert.ok(body.endsWith('\n\nCloses #265'), 'the closing keyword is appended at the end');
+  assert.strictEqual((body.match(/^Closes /gm) || []).length, 1, 'the closing keyword appears exactly once');
+});

```

## Qualitative evaluation instructions (sdw-rules harness)
Load and apply the `sdw-rules` skill (located at `skills/sdw-rules/SKILL.md` or `.agents/skills/sdw-rules/SKILL.md`) and its anti-patterns reference (`skills/sdw-rules/references/anti_patterns.md`).
Conduct an in-depth qualitative evaluation across the following dimensions:
1. Strict Acceptance Criteria verification against actual diff and touched files (verify each criterion independently with concrete file and diff citations).
2. Code quality, correctness, and implementation soundness.
3. Best practices, idioms, and design consistency.
4. Performance efficiency and unnecessary computational overhead.
5. Redundancy, duplicated logic, and repeated function calls.
6. Simplicity and anti-overengineering (enforce YAGNI; flag excessive abstractions or single-use patterns per sdw-rules).
7. File organization and modular structure.

## Output contract
Reply with JSON only, no prose around it:
```json
{
  "score": 0,
  "verdicts": [
    { "id": "AC1", "verdict": "verified", "evidence": "path/to/file:line" }
  ],
  "qualitativeFindings": {
    "quality": "assessment of code quality and correctness",
    "simplicity": "YAGNI compliance assessment",
    "performance": "efficiency assessment"
  },
  "notes": "optional short justification"
}
```

## Rules
- `score` is an integer from 0 to 10 and must equal round(verified criteria / total criteria * 10).
- Every criterion above appears exactly once in `verdicts`, with `verdict` set to `verified` or `failed`.
- `evidence` cites a file path from the diff; when failing, state the missing behaviour instead.
- Judge the criteria and the diff only. Never assume work that is not visible in the diff.
- When the diff is truncated, judge only what is visible and say so in `notes`.
