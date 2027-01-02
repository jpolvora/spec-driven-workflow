'use strict';

// Spec 00092 AC1-AC8: SDW static presentation site on GitHub Pages.
// These tests pin the contracts in the spec Notes: docs/ static files,
// .github/workflows/deploy-site.yml, scripts/build-site.cjs (Node stdlib
// only), CSS font/light-theme tokens, and the persisted theme toggle.
// They are written against the not-yet-built site and fail until the
// site, generator, and workflow exist. Offline and deterministic; the
// generator test builds a scratch fixture tree under os.tmpdir() and
// never mutates the real skills/ tree.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const repoRoot = path.resolve(__dirname, '..');
const docsDir = path.join(repoRoot, 'docs');
const indexPath = path.join(docsDir, 'index.html');
const cssPath = path.join(docsDir, 'assets', 'css', 'style.css');
const jsPath = path.join(docsDir, 'assets', 'js', 'site.js');
const workflowPath = path.join(repoRoot, '.github', 'workflows', 'deploy-site.yml');
const generatorPath = path.join(repoRoot, 'scripts', 'build-site.cjs');
const skillsDir = path.join(repoRoot, 'skills');
const readmePath = path.join(repoRoot, 'README.md');
const featuresPath = path.join(repoRoot, 'FEATURES.md');
const packageJsonPath = path.join(repoRoot, 'package.json');
// Spec 00114: constitution sources are maintained by sdw-project at
// .sdw/specs/constitution.md plus .sdw/specs/constitution/area-*.md; the
// dedicated page is generated from them into docs/ at build time.
const constitutionPath = path.join(repoRoot, '.sdw', 'specs', 'constitution.md');
const constitutionAreasDir = path.join(repoRoot, '.sdw', 'specs', 'constitution');
const constitutionPagePath = path.join(docsDir, 'constitution.html');

// Group map from the spec Generator contract (Notes).
const SKILL_GROUPS = {
  Foundation: ['sdw-router', 'sdw-rules'],
  'Spec and config': ['sdw-spec', 'sdw-config', 'sdw-doctor', 'sdw-project'],
  Orchestration: ['sdw-run', 'sdw-batch', 'sdw-retro', 'sdw-monitor', 'sdw-watch-verify', 'sdw-yolo', 'sdw-cleanup'],
  Quality: ['sdw-code-review', 'sdw-fixer', 'sdw-security-checks', 'sdw-verify'],
  Delivery: ['sdw-ship-pr', 'sdw-changelog'],
  Knowledge: ['sdw-memory']
};
const GROUP_BY_SKILL = {};
for (const [group, skills] of Object.entries(SKILL_GROUPS)) {
  for (const skill of skills) GROUP_BY_SKILL[skill] = group;
}

function readRequired(file, label) {
  assert.ok(fs.existsSync(file), `${label} must exist at ${path.relative(repoRoot, file)}`);
  return fs.readFileSync(file, 'utf8');
}

// Slice from the first match of startRe to the first following endRe (or EOF).
function sliceRegion(html, startRe, endRes, label) {
  const start = html.search(startRe);
  assert.ok(start !== -1, `${label}: opening marker not found`);
  let end = html.length;
  for (const endRe of endRes) {
    const idx = html.slice(start + 1).search(endRe);
    if (idx !== -1) end = Math.min(end, start + 1 + idx);
  }
  return html.slice(start, end);
}

function parseFrontmatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(match, 'SKILL.md must start with YAML frontmatter');
  const block = match[1];
  const valueOf = (key) => {
    const line = block.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
    return line ? line[1].trim().replace(/^["']|["']$/g, '') : null;
  };
  const invocations = [];
  const invMatch = block.match(/^invocation_names:\s*\r?\n((?:[ \t]+-[ \t]+.+$\r?\n?)+)/m);
  if (invMatch) {
    for (const item of invMatch[1].matchAll(/-[ \t]+(.+)$/gm)) invocations.push(item[1].trim());
  }
  return { name: valueOf('name'), description: valueOf('description'), invocations };
}

function skillsOnDisk() {
  assert.ok(fs.existsSync(skillsDir), 'skills/ must exist');
  return fs.readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(skillsDir, entry.name, 'SKILL.md')))
    .map((entry) => entry.name)
    .sort();
}

function decodeHtmlEntities(text) {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

// Visible text of a rendered page: tags become spaces, entities decoded,
// whitespace collapsed, so Markdown source lines can be compared against
// the rendered output without pinning the renderer's tag layout.
function htmlToText(html) {
  return decodeHtmlEntities(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

// Plain-text equivalent of one Markdown source line: heading/list markers,
// link destinations, emphasis, and code ticks dropped; link text and
// code-span text kept. Pipes are preserved (CR-002): only genuine table
// rows split on pipes, and callers split those per cell before calling this
// helper, so a pipe in a heading, list item, or paragraph stays literal.
// HTML comments and fence or rule lines yield '' and are skipped by the
// freshness assertions.
function markdownLineToText(line) {
  let text = line.trim();
  if (!text || text.startsWith('<!--') || /^(`{3,}|~{3,})/.test(text) || /^[-*_]{3,}$/.test(text)) return '';
  text = text.replace(/^#{1,6}\s+/, '');
  text = text.replace(/^>\s?/, '');
  text = text.replace(/^[-*+]\s+/, '');
  text = text.replace(/^\d+[.)]\s+/, '');
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1');
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
  text = text.replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1');
  text = text.replace(/\*\*([^*]+)\*\*/g, '$1');
  text = text.replace(/`([^`]*)`/g, '$1');
  text = text.replace(/\*([^*]+)\*/g, '$1');
  text = text.replace(/\\([|\\`])/g, '$1');
  return text.replace(/\s+/g, ' ').trim();
}

function constitutionSourceFiles() {
  assert.ok(fs.existsSync(constitutionPath), 'constitution source .sdw/specs/constitution.md must exist (sdw-project producer)');
  assert.ok(
    fs.existsSync(constitutionAreasDir) && fs.statSync(constitutionAreasDir).isDirectory(),
    'constitution areas dir .sdw/specs/constitution/ must exist (sdw-project producer)'
  );
  const areas = fs.readdirSync(constitutionAreasDir)
    .filter((name) => /^area-.*\.md$/.test(name))
    .sort();
  assert.ok(areas.length > 0, 'constitution sources must include at least one area-*.md file');
  return [constitutionPath, ...areas.map((name) => path.join(constitutionAreasDir, name))];
}

// First anchor in html whose href resolves (relative to fromDir) onto
// targetPath and whose visible text is non-empty; returns its raw href.
function relativeAnchorHref(html, fromDir, targetPath) {
  for (const match of html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)) {
    const hrefMatch = match[0].match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (!hrefMatch) continue;
    const href = hrefMatch[1] ?? hrefMatch[2];
    if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//')) continue;
    const resolved = path.resolve(fromDir, decodeURIComponent(href.split(/[?#]/)[0]));
    if (resolved !== targetPath) continue;
    if (!htmlToText(match[1])) continue;
    return href;
  }
  return null;
}

// Scratch fixture root (os.tmpdir(), real tree never mutated): verbatim
// copy of skills/, a minimal docs/index.html with the generator markers,
// a fixture package.json, and optionally fixture constitution sources.
function makeConstitutionFixture(t, { withConstitution = true } = {}) {
  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-site-constitution-00114-'));
  t.after(() => fs.rmSync(fixtureRoot, { recursive: true, force: true }));
  for (const dirName of skillsOnDisk()) {
    const targetDir = path.join(fixtureRoot, 'skills', dirName);
    fs.mkdirSync(targetDir, { recursive: true });
    fs.copyFileSync(path.join(skillsDir, dirName, 'SKILL.md'), path.join(targetDir, 'SKILL.md'));
  }
  fs.mkdirSync(path.join(fixtureRoot, 'docs'), { recursive: true });
  fs.writeFileSync(
    path.join(fixtureRoot, 'docs', 'index.html'),
    [
      '<!doctype html><html><head><title>fixture</title></head><body>',
      '<!-- BEGIN GENERATED: skills catalog -->',
      '<!-- END GENERATED: skills catalog -->',
      '<!-- BEGIN GENERATED: skills data -->',
      '<!-- END GENERATED: skills data -->',
      '<footer><p>Version <!-- BEGIN GENERATED: footer version --><span id="site-version"></span><!-- END GENERATED: footer version --></p></footer>',
      '</body></html>'
    ].join('\n'),
    'utf8'
  );
  const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  fs.writeFileSync(
    path.join(fixtureRoot, 'package.json'),
    JSON.stringify({ name: pkg.name, version: '9.9.9-fixture' }, null, 2),
    'utf8'
  );
  if (withConstitution) {
    const specsDir = path.join(fixtureRoot, '.sdw', 'specs');
    fs.mkdirSync(path.join(specsDir, 'constitution'), { recursive: true });
    fs.writeFileSync(
      path.join(specsDir, 'constitution.md'),
      [
        '# Product Constitution fixture',
        '',
        'Fixture constitution main token constitution-fixture-main-token-00114.',
        ''
      ].join('\n'),
      'utf8'
    );
    fs.writeFileSync(
      path.join(specsDir, 'constitution', 'area-fixture-alpha.md'),
      [
        '## Area fixture alpha',
        '',
        'Fixture area alpha token constitution-fixture-alpha-token-00114.',
        ''
      ].join('\n'),
      'utf8'
    );
    fs.writeFileSync(
      path.join(specsDir, 'constitution', 'area-fixture-beta.md'),
      [
        '## Area fixture beta',
        '',
        'Fixture area beta token constitution-fixture-beta-token-00114.',
        ''
      ].join('\n'),
      'utf8'
    );
  }
  return fixtureRoot;
}

function runGeneratorOn(root, extraArgs = []) {
  return spawnSync(process.execPath, [generatorPath, '--root', root, ...extraArgs], {
    cwd: root,
    encoding: 'utf8',
    env: process.env
  });
}

test('AC1: site is served as static files from docs/ with stylesheet and script assets', () => {
  const html = readRequired(indexPath, 'docs/index.html (AC1 static site entry)');
  assert.ok(fs.existsSync(path.join(docsDir, '.nojekyll')), 'docs/.nojekyll must exist so Pages serves files verbatim');
  assert.ok(/assets\/css\/style\.css/.test(html), 'index.html must link docs/assets/css/style.css');
  assert.ok(/assets\/js\/site\.js/.test(html), 'index.html must load docs/assets/js/site.js');
  assert.ok(
    /https:\/\/jpolvora\.github\.io\/spec-driven-workflow\//.test(html),
    'index.html must carry the Pages URL https://jpolvora.github.io/spec-driven-workflow/ (canonical or og:url)'
  );
  const css = readRequired(cssPath, 'docs/assets/css/style.css');
  const js = readRequired(jsPath, 'docs/assets/js/site.js');
  assert.ok(css.length > 0 && js.length > 0, 'stylesheet and script assets must be non-empty static files');
});

test('AC2: deploy workflow triggers on master push, v*.*.* tags, and manual dispatch', () => {
  const yml = readRequired(workflowPath, '.github/workflows/deploy-site.yml (AC2)');
  assert.match(yml, /push:/, 'workflow must trigger on push');
  assert.match(yml, /branches:[\s\S]{0,200}?-\s*master\b/, 'push trigger must include the master branch');
  assert.match(yml, /tags:[\s\S]{0,200}?v\*A?\.?\*?\.?\*?/, 'push trigger must include v*.*.* release tags');
  assert.ok(yml.includes("'v*.*.*'") || yml.includes('"v*.*.*"') || yml.includes('v*.*.*'), 'tag trigger must be v*.*.*');
  assert.match(yml, /workflow_dispatch:/, 'workflow must support manual dispatch');
});

test('AC2: deploy workflow regenerates the catalog then publishes docs/ via Pages actions', () => {
  const yml = readRequired(workflowPath, '.github/workflows/deploy-site.yml (AC2 deploy steps)');
  assert.match(yml, /concurrency:[\s\S]{0,200}?group:\s*pages/, 'concurrency group must be pages');
  assert.match(yml, /cancel-in-progress:\s*false/, 'concurrency must not cancel an in-progress deploy');
  assert.match(yml, /contents:\s*read/, 'permissions must include contents: read');
  assert.match(yml, /pages:\s*write/, 'permissions must include pages: write');
  assert.match(yml, /id-token:\s*write/, 'permissions must include id-token: write');
  assert.ok(yml.includes('scripts/build-site.cjs'), 'build job must run scripts/build-site.cjs');
  assert.match(yml, /actions\/upload-pages-artifact/, 'build job must upload the Pages artifact');
  assert.match(yml, /path:\s*\.?\/?docs\/?\s*$/m, 'uploaded artifact path must be docs/');
  assert.match(yml, /actions\/deploy-pages/, 'deploy job must publish with actions/deploy-pages');
  const buildAt = yml.indexOf('scripts/build-site.cjs');
  const uploadAt = yml.indexOf('actions/upload-pages-artifact');
  assert.ok(buildAt !== -1 && uploadAt !== -1 && buildAt < uploadAt, 'generator must run before the artifact upload');
});

test('AC3: hero carries the benefit headline, conformance proof tag, and Install/Explore CTAs', () => {
  const html = readRequired(indexPath, 'docs/index.html (AC3 hero)');
  const hero = sliceRegion(html, /<section[^>]*\bhero\b|<header[^>]*\bhero\b|id=["']hero["']|class=["'][^"']*\bhero\b/i,
    [/<section[^>]*(id|class)=["'][^"']*features/i, /id=["']features["']/i], 'hero section');
  const headline = hero.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  assert.ok(headline && headline[1].replace(/<[^>]+>/g, ' ').trim().length > 0, 'hero must render a non-empty <h1> headline');
  const headlineText = headline[1].replace(/<[^>]+>/g, ' ');
  assert.match(headlineText, /spec/i, 'headline must lead with the spec outcome');
  assert.match(headlineText, /verified|pull request|\bPR\b|gate/i, 'headline must promise a verified, gated outcome');
  assert.match(hero, /conformance/i, 'hero must carry the conformance proof tag');
  assert.match(hero, /9\/10|configurable/i, 'hero proof tag must name the 9/10 default gate (configurable)');
  assert.match(hero, /<a[^>]*>\s*Install\b|<button[^>]*>\s*Install\b/i, 'hero must have an Install call to action');
  assert.match(hero, /<a[^>]*>[\s\S]{0,120}?Explore\b|<button[^>]*>[\s\S]{0,120}?Explore\b/i, 'hero must have an Explore call to action');
});

test('AC3: hero install terminal has Project/Global scope tabs, a copy button, and the metrics strip', () => {
  const html = readRequired(indexPath, 'docs/index.html (AC3 hero terminal and metrics)');
  const hero = sliceRegion(html, /<section[^>]*\bhero\b|<header[^>]*\bhero\b|id=["']hero["']|class=["'][^"']*\bhero\b/i,
    [/<section[^>]*(id|class)=["'][^"']*features/i, /id=["']features["']/i], 'hero section');
  assert.match(hero, /\bProject\b/, 'install terminal must offer the Project scope tab');
  assert.match(hero, /\bGlobal\b/, 'install terminal must offer the Global scope tab');
  assert.match(hero, /copy/i, 'install terminal must have a copy button (text or aria-label)');
  assert.match(hero, /npx\s+skills/, 'install terminal must show the npx skills command');
  assert.match(hero, /8[-\s]step/i, 'metrics strip must carry the 8-step pipeline stat');
  assert.match(hero, /20\s+skills/i, 'metrics strip must carry the 20-skills stat');
  assert.match(hero, /9\/10/, 'metrics strip must carry the conformance gate stat (9/10)');
  assert.match(hero, /zero runtime/i, 'metrics strip must carry the zero-runtime-dependencies stat');
});

test('AC4: features section cards trace to FEATURES.md and README.md claims', () => {
  const html = readRequired(indexPath, 'docs/index.html (AC4 features)');
  const featuresMd = readRequired(featuresPath, 'FEATURES.md (AC4 source)');
  const readmeMd = readRequired(readmePath, 'README.md (AC4 source)');
  const sources = `${featuresMd}\n${readmeMd}`;
  const features = sliceRegion(html, /id=["']features["']|<section[^>]*(id|class)=["'][^"']*features/i,
    [/id=["'][^"']*(how-it-works|how|workflow|skills|catalog|install)/i, /<section[^>]*(id|class)=["'][^"']*(how|workflow|skill|catalog|install)/i], 'features section');
  const cardCount = (features.match(/<article\b/g) || []).length +
    (features.match(/class=["'][^"']*feature-card/g) || []).length;
  assert.ok(cardCount >= 6, `features section must render at least six benefit-led cards, found ${cardCount}`);
  // Benefit themes named in the spec Features row; each must appear in the
  // section and be traceable to FEATURES.md or README.md wording.
  const themes = [
    [/spec/i, /contract/i, 'spec as contract'],
    [/fail-closed|fails closed/i, null, 'fail-closed gates'],
    [/evidence/i, null, 'evidence baseline'],
    [/lean|context/i, null, 'lean context'],
    [/auditable|audit/i, null, 'auditable artifacts'],
    [/batch/i, null, 'batch queue']
  ];
  for (const [themeRe, extraRe, label] of themes) {
    assert.match(features, themeRe, `features section must claim: ${label}`);
    if (extraRe) assert.match(features, extraRe, `features section must claim: ${label}`);
    assert.match(sources, themeRe, `${label} must trace to FEATURES.md or README.md`);
  }
});

test('AC5: how-it-works renders the 8 sdw-run steps in README order with gate outcomes', () => {
  const html = readRequired(indexPath, 'docs/index.html (AC5 steps)');
  const readmeMd = readRequired(readmePath, 'README.md section 2 (AC5 source)');
  const stepsSection = sliceRegion(html, /id=["'][^"']*how-it-works["']|<section[^>]*(id|class)=["'][^"']*how-it-works/i,
    [/id=["'][^"']*(skills|catalog|install|faq)/i], 'how-it-works section');
  const stepPatterns = [
    /Spec Ingestion/i,
    /Grilling/i,
    /DAG/i,
    /Subagent Dispatch/i,
    /Conformance Scoring/i,
    /Delivery Commit/i,
    /Code Review/i,
    /PR Preparation|Ship PR/i
  ];
  let cursor = -1;
  stepPatterns.forEach((pattern, i) => {
    assert.match(readmeMd, pattern, `README.md section 2 must state step ${i + 1} (${pattern})`);
    const at = stepsSection.search(pattern);
    assert.ok(at !== -1, `how-it-works must render step ${i + 1} (${pattern})`);
    assert.ok(at > cursor, `step ${i + 1} (${pattern}) must appear after step ${i} in the section`);
    cursor = at;
  });
  assert.match(stepsSection, /gate|9\/10|threshold|scoreMin|fail/i, 'steps section must state gate outcomes for the scored gate');
});

test('AC5: tabbed views cover single run, batch, second-pass, and sandbox', () => {
  const html = readRequired(indexPath, 'docs/index.html (AC5 tabs)');
  assert.match(html, /role=["']tablist["']|data-tab|class=["'][^"']*\btabs?\b/i, 'views must be tabbed (tablist, data-tab, or tab markup)');
  assert.match(html, /single run/i, 'tabbed views must include single run');
  assert.match(html, /\bbatch\b/i, 'tabbed views must include batch');
  assert.match(html, /second-pass/i, 'tabbed views must include second-pass');
  assert.match(html, /sandbox/i, 'tabbed views must include sandbox');
});

test('AC6: site.js persists the theme in localStorage and defaults from prefers-color-scheme', () => {
  const js = readRequired(jsPath, 'docs/assets/js/site.js (AC6 theme)');
  assert.match(js, /localStorage\.getItem\(\s*['"`][^'"`]*theme/i, 'stored theme preference must be read from a localStorage key containing "theme"');
  assert.match(js, /localStorage\.setItem\(\s*['"`][^'"`]*theme/i, 'theme choice must be persisted to a localStorage key containing "theme"');
  assert.match(js, /prefers-color-scheme/, 'first-visit default must follow prefers-color-scheme');
  assert.match(js, /data-theme/, 'theme application must set the data-theme attribute the CSS tokens key on');
});

test('AC6: header exposes a theme toggle wired to the persisted theme', () => {
  const html = readRequired(indexPath, 'docs/index.html (AC6 header toggle)');
  const js = readRequired(jsPath, 'docs/assets/js/site.js (AC6 toggle wiring)');
  assert.match(html, /<button[^>]*(aria-label|id|class)=["'][^"']*theme[^"']*["']/i, 'header must expose a theme toggle button');
  assert.match(js, /theme-toggle|toggleTheme|themeToggle/, 'site.js must wire the header theme toggle');
  assert.match(html, /data-theme=["'](dark|light)["']/, 'initial markup must declare a data-theme so tokens apply before script runs');
});

test('AC7: CSS font tokens name Plus Jakarta Sans and JetBrains Mono with system fallbacks', () => {
  const css = readRequired(cssPath, 'docs/assets/css/style.css (AC7 fonts)');
  const tokenValue = (token) => {
    const match = css.match(new RegExp(`${token.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\s*:\\s*([^;]+);`));
    assert.ok(match, `${token} must be defined in style.css`);
    return match[1];
  };
  const sans = tokenValue('--font-sans');
  const display = tokenValue('--font-display');
  const mono = tokenValue('--font-mono');
  assert.match(sans, /Plus Jakarta Sans/, '--font-sans must name Plus Jakarta Sans');
  assert.match(display, /Plus Jakarta Sans/, '--font-display must name Plus Jakarta Sans');
  assert.match(mono, /JetBrains Mono/, '--font-mono must name JetBrains Mono');
  assert.match(sans, /system-ui|Segoe UI|Roboto/, '--font-sans must carry a system fallback stack');
  assert.match(display, /system-ui|Segoe UI|Roboto/, '--font-display must carry a system fallback stack');
  assert.match(mono, /Consolas|SFMono|monospace/, '--font-mono must carry a system fallback stack');
  const html = readRequired(indexPath, 'docs/index.html (AC7 font loading)');
  const fontLoads = `${html}\n${css}`;
  assert.match(fontLoads, /fonts\.googleapis\.com/, 'Plus Jakarta Sans and JetBrains Mono must load from Google Fonts');
  assert.match(fontLoads, /display=swap/, 'Google Fonts request must use display=swap');
});

test('AC7: light theme block overrides color tokens and layout collapses at mobile widths', () => {
  const css = readRequired(cssPath, 'docs/assets/css/style.css (AC7 responsive)');
  const lightBlock = css.match(/\[data-theme=["']light["']\]\s*\{([\s\S]*?)\n\}/);
  assert.ok(lightBlock, 'style.css must define a [data-theme="light"] block');
  assert.match(lightBlock[1], /--[\w-]+\s*:/, 'light block must override at least one token');
  const widths = [...css.matchAll(/@media[^{]*max-width\s*:\s*(\d+)px/g)].map((m) => Number(m[1]));
  assert.ok(widths.length >= 3, `layout must define at least three max-width breakpoints, found: ${widths.join(', ')}`);
  assert.ok(widths.includes(480), 'layout must collapse at the 480px mobile breakpoint');
  assert.ok(widths.includes(768), 'layout must collapse at the 768px breakpoint');
  assert.match(css, /overflow-x\s*:\s*(hidden|clip)/, 'layout must suppress horizontal scrolling (overflow-x hidden/clip)');
});

test('AC8: committed catalog cards carry every skill frontmatter name, description, invocation, and group', async (t) => {
  const html = readRequired(indexPath, 'docs/index.html (AC8 catalog)');
  const onDisk = skillsOnDisk();
  assert.equal(onDisk.length, 20, `repo must ship 20 skills, found ${onDisk.length}: ${onDisk.join(', ')}`);

  // 00566 AC5/NS6 + CR-001 regression: the consumer discovery command used
  // by the site install flow must expose exactly the 20 shipped sdw-* skills
  // and exclude internal skills under .agents/skills/ by default. Keep the
  // durable suite offline/deterministic: verify the local 20-skill discovery
  // contract (top-level skills/<name>/SKILL.md entries) without invoking
  // npm/network or an unpinned skills package. The command
  // `npx --yes skills add . --list` remains the documented manual validation.
  const discovered = skillsOnDisk();
  assert.equal(discovered.length, 20, `local skill discovery must list exactly 20 skills, found ${discovered.length}: ${discovered.join(', ')}`);
  assert.ok(
    discovered.every((name) => /^sdw-[a-z0-9-]+$/.test(name)),
    `local skill discovery must list only sdw-* skills, found ${discovered.join(', ')}`
  );
  assert.deepEqual(discovered, onDisk, 'local skill discovery must list exactly the 20 shipped sdw-* skills in skills/');
  const selfSource = fs.readFileSync(__filename, 'utf8');
  assert.doesNotMatch(selfSource, /spawnSync\(\s*['"]npx['"]/, 'site test must not spawn npx (offline/deterministic suite)');
  assert.doesNotMatch(selfSource, /spawnSync\(\s*['"](npm|pnpm|yarn)['"]/, 'site test must not spawn a package runner (offline/deterministic suite)');
  const agentsSkillsDir = path.join(repoRoot, '.agents', 'skills');
  const internalSkills = fs.existsSync(agentsSkillsDir)
    ? fs.readdirSync(agentsSkillsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(agentsSkillsDir, entry.name, 'SKILL.md')))
      .map((entry) => entry.name)
    : [];
  assert.ok(internalSkills.length > 0, 'fixture: internal .agents/skills/ skills exist for the exclusion check');
  for (const internal of internalSkills) {
    assert.ok(!discovered.includes(internal), `internal skill ${internal} must be excluded from default local skill discovery`);
  }

  for (const dirName of onDisk) {
    const fm = parseFrontmatter(fs.readFileSync(path.join(skillsDir, dirName, 'SKILL.md'), 'utf8'));
    assert.ok(fm.name, `${dirName}/SKILL.md frontmatter must declare name`);
    assert.ok(fm.description, `${dirName}/SKILL.md frontmatter must declare description`);
    assert.ok(fm.invocations.length > 0, `${dirName}/SKILL.md frontmatter must declare invocation_names`);
    const group = GROUP_BY_SKILL[fm.name];
    assert.ok(group, `${fm.name} must have a group assignment in the spec group map`);
    assert.ok(html.includes(fm.name), `catalog must show a card for ${fm.name}`);
    assert.ok(html.includes(fm.description), `card for ${fm.name} must show its frontmatter description`);
    assert.ok(
      fm.invocations.some((invocation) => html.includes(invocation)),
      `card for ${fm.name} must show at least one invocation name (${fm.invocations.join(', ')})`
    );
    assert.ok(html.includes(group), `card for ${fm.name} must show the ${group} group badge`);
  }

  await t.test('00456 NS4: no stale 18-skill count, missing catalog card, or stale skills-data island for sdw-watch-verify', () => {
    assert.doesNotMatch(html, /\b18\s+skills\b/i, 'docs/index.html must not retain a stale 18-skill count');
    assert.match(html, /<strong[^>]*\bid=["']visible-skills-count["'][^>]*>20<\/strong>/, 'visible-skills-count must read 20');
    assert.match(
      html,
      /<article\s+class="skill-card"[^>]*data-name="sdw-watch-verify"[^>]*data-group="Orchestration"/,
      'catalog must render the sdw-watch-verify card in the Orchestration group'
    );
    const islandMatch = html.match(/<script[^>]*type=["']application\/json["'][^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i);
    assert.ok(islandMatch, 'docs/index.html must include the skills-data JSON island');
    const island = JSON.parse(islandMatch[1].trim());
    assert.equal(Object.keys(island).length, 20, `skills-data island must hold 20 skills, found ${Object.keys(island).length}`);
    assert.equal(
      island['sdw-watch-verify'],
      fs.readFileSync(path.join(skillsDir, 'sdw-watch-verify', 'SKILL.md'), 'utf8'),
      'skills-data island must embed skills/sdw-watch-verify/SKILL.md verbatim'
    );
  });
});

// Proactive sweep (same defect class as CR-001): the AC8 assertions above
// only check that current skill fields appear somewhere in the committed
// page, and the interactions suite pins the card set but only checks
// descriptions with includes and only sdw-run island text verbatim. A
// fresh generator run on a copy of the current skills tree and the
// committed index must reproduce the committed index byte-for-byte, so
// stale catalog cards or text, stale skills-data entries for any skill,
// a stale footer version, or a stale visible count all fail here.
test('AC8/AC9 freshness: committed docs/index.html equals a fresh generator run on current skills (no stale catalog or skills-data content)', (t) => {
  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-site-index-freshness-'));
  t.after(() => fs.rmSync(fixtureRoot, { recursive: true, force: true }));
  for (const dirName of skillsOnDisk()) {
    const targetDir = path.join(fixtureRoot, 'skills', dirName);
    fs.mkdirSync(targetDir, { recursive: true });
    fs.copyFileSync(path.join(skillsDir, dirName, 'SKILL.md'), path.join(targetDir, 'SKILL.md'));
  }
  fs.mkdirSync(path.join(fixtureRoot, 'docs'), { recursive: true });
  fs.copyFileSync(indexPath, path.join(fixtureRoot, 'docs', 'index.html'));
  fs.copyFileSync(packageJsonPath, path.join(fixtureRoot, 'package.json'));
  const proc = runGeneratorOn(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit 0 on a copy of the current tree: ${proc.stdout}${proc.stderr}`);
  const fresh = fs.readFileSync(path.join(fixtureRoot, 'docs', 'index.html'), 'utf8');
  const committed = readRequired(indexPath, 'docs/index.html (AC8/AC9 freshness)');
  assert.equal(
    committed,
    fresh,
    'committed docs/index.html must equal a fresh generator run on the current skills (a stale catalog card or text, skills-data island entry, footer version, or visible count would differ)'
  );

  // 00566 AC3/NS4: site copy pins 150 lines and the regenerated island carries
  // the wrapped sdw-run and sdw-ship-pr Tier 1 texts verbatim.
  assert.match(committed, /\b150 lines\b/, 'docs/index.html copy must state the 150-line Tier 1 budget');
  assert.doesNotMatch(committed, /~?120 lines/, 'docs/index.html copy must not keep the stale 120-line budget');
  const islandMatch = committed.match(/<script[^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i);
  assert.ok(islandMatch, 'docs/index.html must carry the skills-data island');
  const island = JSON.parse(islandMatch[1].trim());
  for (const name of ['sdw-run', 'sdw-ship-pr']) {
    assert.equal(
      island[name],
      fs.readFileSync(path.join(skillsDir, name, 'SKILL.md'), 'utf8'),
      `island ${name} entry must match the regenerated SKILL.md verbatim`
    );
    const over60 = island[name].split(/\r?\n/)
      .map((line, i) => ({ line: i + 1, words: (line.match(/\S+/g) || []).length }))
      .filter(entry => entry.words > 60);
    assert.deepEqual(over60, [], `island ${name} entry must have no line over 60 words`);
  }
  const tutorial = readRequired(path.join(repoRoot, 'docs', 'tutorial.html'), 'docs/tutorial.html (00566 AC3)');
  assert.match(tutorial, /\b150 lines\b/, 'docs/tutorial.html must state the 150-line Tier 1 budget');
  assert.doesNotMatch(tutorial, /\b120 lines\b/, 'docs/tutorial.html must not keep the stale 120-line budget');
  // CR-002 regression: the MCP roadmap proposal carries the same active
  // Tier 1 budget pin and must align on 150 lines (sdw-rules stays 80).
  const roadmapMcp = readRequired(path.join(repoRoot, 'ROADMAP-MCP.md'), 'ROADMAP-MCP.md (00566 CR-002)');
  assert.match(
    roadmapMcp,
    /Tier 1 \(`skills\/sdw-mcp\/SKILL\.md`, ≤ 150 lines\)/,
    'ROADMAP-MCP.md must pin the sdw-mcp Tier 1 budget at 150 lines'
  );
  assert.doesNotMatch(roadmapMcp, /≤\s*120 lines/, 'ROADMAP-MCP.md must not keep the stale 120-line budget pin');
});

test('AC8: generator exists, uses Node stdlib only, and generates cards for a scratch skill tree', (t) => {
  assert.ok(fs.existsSync(generatorPath), 'scripts/build-site.cjs must exist');
  const source = fs.readFileSync(generatorPath, 'utf8');
  const { builtinModules } = require('node:module');
  const builtins = new Set(builtinModules.map((name) => name.replace(/^node:/, '')));
  const requires = [...source.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
  for (const required of requires) {
    assert.ok(
      builtins.has(required.replace(/^node:/, '')),
      `generator must use Node standard library only; found non-stdlib require: ${required}`
    );
  }

  // Scratch fixture under os.tmpdir(): a copy of the real skills tree with
  // one unique description token, plus a minimal docs/index.html template
  // and package.json. The real skills/ tree is never mutated.
  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-site-fixture-'));
  t.after(() => fs.rmSync(fixtureRoot, { recursive: true, force: true }));
  const token = 'fixture-description-token-00092';
  for (const dirName of skillsOnDisk()) {
    const original = fs.readFileSync(path.join(skillsDir, dirName, 'SKILL.md'), 'utf8');
    const copy = dirName === 'sdw-run'
      ? original.replace(/^description:\s*.+$/m, `description: ${token}`)
      : original;
    assert.ok(copy !== original || dirName !== 'sdw-run', 'fixture must rewrite the sdw-run description');
    const targetDir = path.join(fixtureRoot, 'skills', dirName);
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(path.join(targetDir, 'SKILL.md'), copy, 'utf8');
  }
  fs.mkdirSync(path.join(fixtureRoot, 'docs'), { recursive: true });
  fs.writeFileSync(
    path.join(fixtureRoot, 'docs', 'index.html'),
    [
      '<!doctype html><html><head><title>fixture</title></head><body>',
      '<!-- BEGIN GENERATED: skills catalog -->',
      '<!-- END GENERATED: skills catalog -->',
      '<!-- BEGIN GENERATED: skills data -->',
      '<!-- END GENERATED: skills data -->',
      '<footer><p>Version <!-- BEGIN GENERATED: footer version --><span id="site-version"></span><!-- END GENERATED: footer version --></p></footer>',
      '</body></html>'
    ].join('\n'),
    'utf8'
  );
  const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  fs.writeFileSync(
    path.join(fixtureRoot, 'package.json'),
    JSON.stringify({ name: pkg.name, version: '9.9.9-fixture' }, null, 2),
    'utf8'
  );

  const proc = spawnSync(process.execPath, [generatorPath, '--root', fixtureRoot], {
    cwd: fixtureRoot,
    encoding: 'utf8',
    env: process.env
  });
  assert.equal(
    proc.status,
    0,
    `generator must exit 0 on a valid scratch tree, got ${proc.status}: ${proc.stdout}${proc.stderr}`
  );
  const generated = fs.readFileSync(path.join(fixtureRoot, 'docs', 'index.html'), 'utf8');
  assert.ok(generated.includes('sdw-run'), 'generated output must contain a card for sdw-run');
  assert.ok(
    generated.includes(token),
    'generated card must show the fixture description from SKILL.md frontmatter (no site edit needed)'
  );
  assert.ok(generated.includes('Orchestration'), 'generated sdw-run card must show its Orchestration group badge');
  assert.ok(generated.includes('sdw-rules'), 'generated output must contain a card for sdw-rules');
  assert.ok(generated.includes('Foundation'), 'generated sdw-rules card must show its Foundation group badge');
});

// --- Spec 00114: dedicated constitution page (AC1-AC3) ---
// The page must be generated by scripts/build-site.cjs from the
// sdw-project-maintained sources (.sdw/specs/constitution.md and
// .sdw/specs/constitution/area-*.md), never hand-copied into docs/, and
// the committed page must match those sources (freshness, AC3).

test('00114 AC1/AC3: committed docs/constitution.html renders every constitution source line (freshness)', () => {
  const page = readRequired(constitutionPagePath, 'docs/constitution.html (00114 AC1 dedicated constitution page)');
  const rendered = htmlToText(page);
  assert.ok(rendered.length > 0, 'constitution page must render non-empty visible text');
  for (const sourceFile of constitutionSourceFiles()) {
    const rel = path.relative(repoRoot, sourceFile);
    const lines = fs.readFileSync(sourceFile, 'utf8').split(/\r?\n/);
    // CR-002 normalizer correction: pipes split only for genuine table rows
    // (a header whose next line is a separator, the separator row itself,
    // and body rows while inside such a table); every other line keeps its
    // pipes literal via markdownLineToText.
    let inTable = false;
    lines.forEach((rawLine, index) => {
      const trimmed = rawLine.trim();
      let expected;
      if (constitutionIsTableSeparator(trimmed)) {
        expected = '';
        inTable = true;
      } else if (trimmed.includes('|') && index + 1 < lines.length && constitutionIsTableSeparator(lines[index + 1])) {
        expected = constitutionSplitTableRow(trimmed).map((cell) => markdownLineToText(cell)).filter(Boolean).join(' ');
        inTable = true;
      } else if (inTable && trimmed && trimmed.includes('|')) {
        expected = constitutionSplitTableRow(trimmed).map((cell) => markdownLineToText(cell)).filter(Boolean).join(' ');
      } else {
        inTable = false;
        expected = markdownLineToText(rawLine);
      }
      if (!expected || /^[-_=*]{3,}$/.test(expected)) return;
      assert.ok(
        rendered.includes(expected),
        `docs/constitution.html must render ${rel}:${index + 1} without regeneration drift; missing rendered text: ${expected}`
      );
    });
  }
});

// CR-001 inverse check: the line-by-line test above only proves current
// source lines appear on the page, so prose deleted from the sources
// (paragraphs and blockquotes have no exact AC4 comparison) would stay
// stale on the committed page with every test green. The committed page
// must instead equal a fresh render of the current sources exactly.
test('00114 AC3: committed page equals a fresh render of the current sources (no stale content)', (t) => {
  const fixtureRoot = makeConstitutionFixture(t);
  const specsDir = path.join(fixtureRoot, '.sdw', 'specs');
  // makeConstitutionFixture seeds fixture area files; clear them so the
  // fresh render comes from exactly the current real sources.
  for (const name of fs.readdirSync(path.join(specsDir, 'constitution'))) {
    fs.rmSync(path.join(specsDir, 'constitution', name));
  }
  fs.copyFileSync(constitutionPath, path.join(specsDir, 'constitution.md'));
  for (const name of fs.readdirSync(constitutionAreasDir).filter((n) => /^area-.*\.md$/.test(n)).sort()) {
    fs.copyFileSync(path.join(constitutionAreasDir, name), path.join(specsDir, 'constitution', name));
  }
  const proc = runGeneratorOn(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit 0 on the current sources: ${proc.stdout}${proc.stderr}`);
  const fresh = htmlToText(fs.readFileSync(path.join(fixtureRoot, 'docs', 'constitution.html'), 'utf8'));
  const page = readRequired(constitutionPagePath, 'docs/constitution.html (00114 AC3 no stale content)');
  assert.equal(htmlToText(page), fresh, 'committed page must equal a fresh render of the current constitution sources');
});

test('00114 AC2/AC3: main page links relatively to the constitution page and it links relatively back, both resolving on disk', () => {
  const indexHtml = readRequired(indexPath, 'docs/index.html (00114 AC2 main page)');
  const constitutionHtml = readRequired(constitutionPagePath, 'docs/constitution.html (00114 AC2 constitution page)');
  const forwardHref = relativeAnchorHref(indexHtml, docsDir, constitutionPagePath);
  assert.ok(forwardHref !== null, 'docs/index.html must carry a visible anchor resolving to docs/constitution.html');
  assert.match(forwardHref, /^\.\/?constitution\.html$/, 'main-page constitution link must be the relative URL constitution.html (or ./constitution.html), not absolute or external');
  assert.ok(fs.existsSync(path.resolve(docsDir, forwardHref)), 'main-page constitution link must resolve to an existing file');
  const backHref = relativeAnchorHref(constitutionHtml, docsDir, indexPath);
  assert.ok(backHref !== null, 'docs/constitution.html must carry a visible anchor resolving back to docs/index.html');
  assert.match(backHref, /^\.\/?index\.html$/, 'constitution-page back link must be the relative URL index.html (or ./index.html), not absolute or external');
  assert.ok(fs.existsSync(path.resolve(docsDir, backHref)), 'constitution-page back link must resolve to an existing file');
});

test('00114 AC1: generator creates docs/constitution.html in a scratch tree from fixture constitution sources', (t) => {
  const fixtureRoot = makeConstitutionFixture(t);
  const fixturePagePath = path.join(fixtureRoot, 'docs', 'constitution.html');
  assert.ok(!fs.existsSync(fixturePagePath), 'fixture must start without docs/constitution.html so generation is proven');
  const proc = runGeneratorOn(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit 0 on the fixture tree, got ${proc.status}: ${proc.stdout}${proc.stderr}`);
  const generated = readRequired(fixturePagePath, 'fixture docs/constitution.html (00114 AC1 generated page)');
  assert.ok(generated.includes('constitution-fixture-main-token-00114'), 'generated page must render the fixture constitution.md token (build-time generation, not a committed copy)');
  assert.ok(generated.includes('constitution-fixture-alpha-token-00114'), 'generated page must render the fixture area-fixture-alpha.md token');
  assert.ok(generated.includes('constitution-fixture-beta-token-00114'), 'generated page must render the fixture area-fixture-beta.md token');
});

test('00114 AC1/AC3: regeneration picks up changed sources and recreates a deleted page (repeated attempts)', (t) => {
  const fixtureRoot = makeConstitutionFixture(t);
  const fixturePagePath = path.join(fixtureRoot, 'docs', 'constitution.html');
  const fixtureMainPath = path.join(fixtureRoot, '.sdw', 'specs', 'constitution.md');

  const first = runGeneratorOn(fixtureRoot);
  assert.equal(first.status, 0, `first generator run must exit 0, got ${first.status}: ${first.stdout}${first.stderr}`);
  assert.ok(
    fs.readFileSync(fixturePagePath, 'utf8').includes('constitution-fixture-main-token-00114'),
    'first generated page must contain the initial fixture token'
  );

  const mutated = fs.readFileSync(fixtureMainPath, 'utf8')
    .replace('constitution-fixture-main-token-00114', 'constitution-fixture-updated-token-00114');
  assert.ok(mutated.includes('constitution-fixture-updated-token-00114'), 'fixture mutation must install the updated token');
  fs.writeFileSync(fixtureMainPath, mutated, 'utf8');

  const second = runGeneratorOn(fixtureRoot);
  assert.equal(second.status, 0, `second generator run after a source change must exit 0, got ${second.status}: ${second.stdout}${second.stderr}`);
  const regenerated = fs.readFileSync(fixturePagePath, 'utf8');
  assert.ok(regenerated.includes('constitution-fixture-updated-token-00114'), 'regenerated page must contain the updated token exactly');
  assert.ok(!regenerated.includes('constitution-fixture-main-token-00114'), 'regenerated page must not retain the superseded initial token');

  fs.rmSync(fixturePagePath);
  assert.equal(fs.existsSync(fixturePagePath), false, 'deleted fixture page must be absent before the third run');
  const third = runGeneratorOn(fixtureRoot);
  assert.equal(third.status, 0, `third generator run after deleting the page must exit 0, got ${third.status}: ${third.stdout}${third.stderr}`);
  assert.ok(
    fs.readFileSync(fixturePagePath, 'utf8').includes('constitution-fixture-updated-token-00114'),
    'generator must recreate a deleted constitution page from the current sources'
  );
});

test('00114 AC1: with no constitution sources the build still succeeds and omits the page (graceful fallback)', (t) => {
  const fixtureRoot = makeConstitutionFixture(t, { withConstitution: false });
  assert.ok(
    !fs.existsSync(path.join(fixtureRoot, '.sdw', 'specs', 'constitution.md')),
    'fixture must omit constitution sources for the graceful-degradation case'
  );
  const proc = runGeneratorOn(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit exactly 0 when constitution sources are absent, got ${proc.status}: ${proc.stdout}${proc.stderr}`);
  const generatedIndex = fs.readFileSync(path.join(fixtureRoot, 'docs', 'index.html'), 'utf8');
  assert.ok(generatedIndex.includes('sdw-run'), 'generator must still generate the skills catalog when constitution sources are absent');
  assert.equal(
    fs.existsSync(path.join(fixtureRoot, 'docs', 'constitution.html')),
    false,
    'with no constitution sources the exact fallback is omission: no docs/constitution.html may be created'
  );
});

test('00114 AC1: generator rejects an unknown option with exit 1 and a descriptive message (input rejection)', (t) => {
  const fixtureRoot = makeConstitutionFixture(t);
  const proc = runGeneratorOn(fixtureRoot, ['--bogus-00114']);
  assert.equal(proc.status, 1, `generator must exit exactly 1 on an unknown option, got ${proc.status}: ${proc.stdout}${proc.stderr}`);
  const output = `${proc.stdout}\n${proc.stderr}`;
  assert.ok(
    output.includes('unknown argument: --bogus-00114'),
    `rejection output must name the exact unknown argument, got: ${output}`
  );
});

// --- Spec 00114: constitution structure preservation and dependency gate (AC4-AC5) ---
// AC4 pins the rendered page to the Markdown subset present in the
// sdw-project-maintained sources: heading levels/text/order, area section
// order (main document first, then sorted area-*.md), table cells/rows, and
// list groups/items are derived from the sources and compared exactly
// against docs/constitution.html. The fixture test pins the same structure
// with exact expected tag sequences on synthetic content. AC5 pins zero
// runtime npm dependencies (empty package.json dependencies, stdlib-only
// generator); the full-suite pass is recorded with the npm test run.

function tagTexts(html, tag) {
  const re = new RegExp(`<${tag}(?=[\\s>])[^>]*>([\\s\\S]*?)</${tag}>`, 'g');
  return [...html.matchAll(re)].map((match) => htmlToText(match[1]));
}

function tagCount(html, tag) {
  return (html.match(new RegExp(`<${tag}(?=[\\s>])`, 'g')) || []).length;
}

// Mirror of the generator's splitTableRow: only unescaped pipes outside
// code spans separate cells, so \| and `a|b` stay inside their cell.
function constitutionSplitTableRow(line) {
  const text = String(line).trim();
  const cells = [];
  let cell = '';
  let inCode = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\' && i + 1 < text.length && (text[i + 1] === '|' || text[i + 1] === '\\' || text[i + 1] === '`')) {
      cell += ch + text[i + 1];
      i++;
      continue;
    }
    if (ch === '`') {
      inCode = !inCode;
      cell += ch;
      continue;
    }
    if (ch === '|' && !inCode) {
      cells.push(cell);
      cell = '';
      continue;
    }
    cell += ch;
  }
  cells.push(cell);
  const trimmed = cells.map((value) => value.trim());
  if (trimmed[0] === '') trimmed.shift();
  if (trimmed[trimmed.length - 1] === '') trimmed.pop();
  return trimmed;
}

function constitutionIsTableSeparator(line) {
  const cells = constitutionSplitTableRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

test('00114 AC4: rendered headings match constitution source headings in level, text, and order', () => {
  const page = readRequired(constitutionPagePath, 'docs/constitution.html (00114 AC4 headings)');
  const sourceHeadings = [];
  for (const sourceFile of constitutionSourceFiles()) {
    let inFence = false;
    for (const rawLine of fs.readFileSync(sourceFile, 'utf8').split(/\r?\n/)) {
      const line = rawLine.trim();
      if (/^(`{3,}|~{3,})/.test(line)) { inFence = !inFence; continue; }
      if (inFence) continue;
      const match = line.match(/^(#{1,6})\s+(.*)$/);
      if (match) sourceHeadings.push({ level: match[1].length, text: markdownLineToText(line) });
    }
  }
  assert.ok(sourceHeadings.some((heading) => heading.level === 1), 'constitution sources must declare at least one level-1 heading');
  assert.ok(sourceHeadings.length > 1, 'constitution sources must declare headings beyond the main title');
  const renderedHeadings = [...page.matchAll(/<h([1-6])(?=[\s>])[^>]*>([\s\S]*?)<\/h\1>/g)]
    .map((match) => ({ level: Number(match[1]), text: htmlToText(match[2]) }));
  assert.deepEqual(renderedHeadings, sourceHeadings, 'rendered heading levels, texts, and order must match the constitution sources exactly');
});

test('00114 AC4: area sections render in sdw-project producer order (main document first, then sorted area files)', () => {
  const page = readRequired(constitutionPagePath, 'docs/constitution.html (00114 AC4 area order)');
  const renderedHeadingTexts = [...page.matchAll(/<h([1-6])(?=[\s>])[^>]*>([\s\S]*?)<\/h\1>/g)]
    .map((match) => htmlToText(match[2]));
  let previousIndex = -1;
  for (const sourceFile of constitutionSourceFiles()) {
    const rel = path.relative(repoRoot, sourceFile);
    const firstHeadingLine = fs.readFileSync(sourceFile, 'utf8').split(/\r?\n/)
      .map((line) => line.trim()).find((line) => /^#{1,6}\s+/.test(line));
    assert.ok(firstHeadingLine, `${rel} must declare an opening heading (sdw-project producer)`);
    const expected = markdownLineToText(firstHeadingLine);
    const at = renderedHeadingTexts.indexOf(expected);
    assert.ok(at !== -1, `docs/constitution.html must render the opening heading of ${rel}: ${expected}`);
    assert.ok(at > previousIndex, `docs/constitution.html must render ${rel} after the previous source section (producer order: main document, then sorted area-*.md)`);
    previousIndex = at;
  }
});

test('00114 AC4: source tables render as HTML tables with matching header cells, data cells, and row counts', () => {
  const page = readRequired(constitutionPagePath, 'docs/constitution.html (00114 AC4 tables)');
  const expectedHeaderCells = [];
  const expectedDataCells = [];
  let expectedTables = 0;
  let expectedRows = 0;
  for (const sourceFile of constitutionSourceFiles()) {
    const lines = fs.readFileSync(sourceFile, 'utf8').split(/\r?\n/);
    let inFence = false;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (/^(`{3,}|~{3,})/.test(line)) { inFence = !inFence; continue; }
      if (inFence) continue;
      if (!line.includes('|') || i + 1 >= lines.length || !constitutionIsTableSeparator(lines[i + 1])) continue;
      expectedTables++;
      expectedRows++;
      for (const cell of constitutionSplitTableRow(line)) expectedHeaderCells.push(markdownLineToText(cell));
      i += 2;
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        expectedRows++;
        for (const cell of constitutionSplitTableRow(lines[i])) expectedDataCells.push(markdownLineToText(cell));
        i++;
      }
      i--;
    }
  }
  assert.ok(expectedTables > 0, 'constitution sources must contain at least one table');
  assert.equal(tagCount(page, 'table'), expectedTables, 'rendered <table> count must match the source table count exactly');
  assert.equal(tagCount(page, 'tr'), expectedRows, 'rendered <tr> count must match source header rows plus data rows exactly');
  assert.deepEqual(tagTexts(page, 'th'), expectedHeaderCells, 'rendered header cell texts must match the source table headers exactly, in order');
  const renderedDataCells = tagTexts(page, 'td');
  assert.deepEqual(renderedDataCells, expectedDataCells, 'rendered data cell texts must match the source table cells exactly, in order');
  assert.ok(
    !renderedDataCells.some((text) => /^:?-{3,}:?$/.test(text)),
    'table separator rows must not render as data cells (exact fallback: header cells plus data cells only)'
  );
});

test('00114 AC4: source lists render as HTML lists with matching group counts and item order', () => {
  const page = readRequired(constitutionPagePath, 'docs/constitution.html (00114 AC4 lists)');
  const expectedItems = [];
  let expectedUlGroups = 0;
  let expectedOlGroups = 0;
  const ulRe = /^[-*+]\s+(.*)$/;
  const olRe = /^\d+[.)]\s+(.*)$/;
  const headingRe = /^#{1,6}\s+/;
  const fenceRe = /^(`{3,}|~{3,})/;
  const hrRe = /^([-*_]\s*){3,}$/;
  for (const sourceFile of constitutionSourceFiles()) {
    const lines = fs.readFileSync(sourceFile, 'utf8').split(/\r?\n/);
    let currentList = null;
    let inFence = false;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (fenceRe.test(line)) { inFence = !inFence; currentList = null; continue; }
      if (inFence) continue;
      if (!line || line.startsWith('<!--')) { currentList = null; continue; }
      const isUlItem = ulRe.test(line);
      const isOlItem = olRe.test(line);
      if (isUlItem || isOlItem) {
        const type = isUlItem ? 'ul' : 'ol';
        if (type !== currentList) {
          if (type === 'ul') expectedUlGroups++; else expectedOlGroups++;
          currentList = type;
        }
        expectedItems.push(markdownLineToText(line));
        continue;
      }
      const isTableStart = line.includes('|') && i + 1 < lines.length && constitutionIsTableSeparator(lines[i + 1]);
      if (headingRe.test(line) || hrRe.test(line) || line.startsWith('>') || isTableStart) currentList = null;
    }
  }
  assert.ok(expectedItems.length > 0, 'constitution sources must contain list items');
  assert.equal(tagCount(page, 'ul'), expectedUlGroups, 'rendered <ul> group count must match the source unordered list groups exactly');
  assert.equal(tagCount(page, 'ol'), expectedOlGroups, 'rendered <ol> group count must match the source ordered list groups exactly');
  const renderedItems = tagTexts(page, 'li');
  assert.equal(renderedItems.length, expectedItems.length, 'rendered <li> count must match the source list item count exactly');
  expectedItems.forEach((expectedText, index) => {
    assert.ok(
      renderedItems[index].includes(expectedText),
      `rendered list item ${index + 1} must contain the source item text: ${expectedText}`
    );
  });
});

test('00114 AC4: generator renders the Markdown subset as exact HTML structure in a scratch fixture', (t) => {
  const fixtureRoot = makeConstitutionFixture(t);
  const specsDir = path.join(fixtureRoot, '.sdw', 'specs');
  fs.writeFileSync(
    path.join(specsDir, 'constitution.md'),
    [
      '# Fixture Constitution Title',
      '',
      'Intro paragraph with fixture token.',
      '',
      '## Fixture Section Heading',
      '',
      '- fixture bullet one',
      '- fixture bullet two',
      '',
      '1. fixture numbered one',
      '2. fixture numbered two',
      '',
      '| Fixture Col A | Fixture Col B |',
      '| --- | --- |',
      '| fixture cell a1 | fixture cell b1 |',
      '| fixture cell a2 | fixture cell b2 |',
      ''
    ].join('\n'),
    'utf8'
  );
  fs.writeFileSync(
    path.join(specsDir, 'constitution', 'area-fixture-alpha.md'),
    [
      '## Fixture Area Alpha Heading',
      '',
      '- fixture alpha bullet',
      ''
    ].join('\n'),
    'utf8'
  );
  fs.rmSync(path.join(specsDir, 'constitution', 'area-fixture-beta.md'));

  const proc = runGeneratorOn(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit 0 on the structure fixture tree, got ${proc.status}: ${proc.stdout}${proc.stderr}`);
  const page = fs.readFileSync(path.join(fixtureRoot, 'docs', 'constitution.html'), 'utf8');

  assert.deepEqual(tagTexts(page, 'h1'), ['Fixture Constitution Title'], 'fixture level-1 heading must render exactly');
  assert.deepEqual(
    tagTexts(page, 'h2'),
    ['Fixture Section Heading', 'Fixture Area Alpha Heading'],
    'fixture level-2 headings must render exactly, main document before the area file'
  );
  assert.equal(tagCount(page, 'ul'), 2, 'fixture must render exactly two unordered list groups (main bullets, area bullet)');
  assert.equal(tagCount(page, 'ol'), 1, 'fixture must render exactly one ordered list group');
  assert.deepEqual(
    tagTexts(page, 'li'),
    ['fixture bullet one', 'fixture bullet two', 'fixture numbered one', 'fixture numbered two', 'fixture alpha bullet'],
    'fixture list items must render exactly, in source order'
  );
  assert.equal(tagCount(page, 'table'), 1, 'fixture must render exactly one table');
  assert.equal(tagCount(page, 'tr'), 3, 'fixture table must render exactly one header row plus two data rows');
  assert.deepEqual(tagTexts(page, 'th'), ['Fixture Col A', 'Fixture Col B'], 'fixture header cells must render exactly');
  assert.deepEqual(
    tagTexts(page, 'td'),
    ['fixture cell a1', 'fixture cell b1', 'fixture cell a2', 'fixture cell b2'],
    'fixture data cells must render exactly (separator row excluded)'
  );
});

test('00114 CR-002 regression: pipes stay literal in headings, paragraphs, blockquotes, and list items', (t) => {
  const fixtureRoot = makeConstitutionFixture(t);
  const specsDir = path.join(fixtureRoot, '.sdw', 'specs');
  fs.writeFileSync(
    path.join(specsDir, 'constitution.md'),
    [
      '# Heading with a | pipe',
      '',
      'Paragraph with a bare | pipe and an escaped \\| pipe and `code | span`.',
      '',
      '> Quote with a | pipe.',
      '',
      '- List item with `|` code span',
      '- List item with a bare | pipe',
      '  continuation | line',
      '',
      '1. Numbered item with a | pipe',
      '2. Numbered `x|y` code span',
      ''
    ].join('\n'),
    'utf8'
  );
  fs.writeFileSync(
    path.join(specsDir, 'constitution', 'area-fixture-alpha.md'),
    [
      '## Area fixture alpha',
      '',
      'Fixture area alpha token constitution-fixture-alpha-token-00114.',
      ''
    ].join('\n'),
    'utf8'
  );
  fs.rmSync(path.join(specsDir, 'constitution', 'area-fixture-beta.md'));

  const proc = runGeneratorOn(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit 0 on the pipe fixture tree, got ${proc.status}: ${proc.stdout}${proc.stderr}`);
  const page = fs.readFileSync(path.join(fixtureRoot, 'docs', 'constitution.html'), 'utf8');

  assert.deepEqual(tagTexts(page, 'h1'), ['Heading with a | pipe'], 'heading pipe must render literal, not split as cells');
  assert.ok(
    tagTexts(page, 'p').includes('Paragraph with a bare | pipe and an escaped | pipe and code | span.'),
    'paragraph bare, escaped, and code-span pipes must all render literal'
  );
  assert.deepEqual(tagTexts(page, 'blockquote'), ['Quote with a | pipe.'], 'blockquote pipe must render literal');
  assert.deepEqual(
    tagTexts(page, 'li'),
    [
      'List item with | code span',
      'List item with a bare | pipe continuation | line',
      'Numbered item with a | pipe',
      'Numbered x|y code span'
    ],
    'list item, continuation, and code-span pipes must render literal (CR-002)'
  );
});

test('00114 CR-002 regression: only genuine table rows split on pipes; escaped and code-span pipes stay in their cell', (t) => {
  const fixtureRoot = makeConstitutionFixture(t);
  const specsDir = path.join(fixtureRoot, '.sdw', 'specs');
  fs.writeFileSync(
    path.join(specsDir, 'constitution.md'),
    [
      '# Table pipe fixture',
      '',
      '| Col \\| esc | `code|span` | Plain |',
      '| --- | --- | --- |',
      '| a \\| b | `x|y` | plain |',
      ''
    ].join('\n'),
    'utf8'
  );
  fs.writeFileSync(
    path.join(specsDir, 'constitution', 'area-fixture-alpha.md'),
    [
      '## Fixture Area Alpha Heading',
      '',
      '- fixture alpha bullet',
      ''
    ].join('\n'),
    'utf8'
  );
  fs.rmSync(path.join(specsDir, 'constitution', 'area-fixture-beta.md'));

  const proc = runGeneratorOn(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit 0 on the table pipe fixture tree, got ${proc.status}: ${proc.stdout}${proc.stderr}`);
  const page = fs.readFileSync(path.join(fixtureRoot, 'docs', 'constitution.html'), 'utf8');

  assert.equal(tagCount(page, 'table'), 1, 'fixture must render exactly one table');
  assert.equal(tagCount(page, 'tr'), 2, 'fixture table must render exactly one header row plus one data row');
  assert.deepEqual(tagTexts(page, 'th'), ['Col | esc', 'code|span', 'Plain'], 'escaped and code-span pipes in header cells must not split cells');
  assert.deepEqual(tagTexts(page, 'td'), ['a | b', 'x|y', 'plain'], 'escaped and code-span pipes in data cells must not split cells');
});

test('00114 AC5: package.json declares no runtime dependencies and the site generator uses Node stdlib only', () => {
  const pkg = JSON.parse(readRequired(packageJsonPath, 'package.json (00114 AC5)'));
  assert.deepEqual(
    pkg.dependencies ?? {},
    {},
    'package.json must declare no runtime dependencies (zero runtime npm dependencies)'
  );
  const source = readRequired(generatorPath, 'scripts/build-site.cjs (00114 AC5)');
  const { builtinModules } = require('node:module');
  const builtins = new Set(builtinModules.map((name) => name.replace(/^node:/, '')));
  const requires = [...source.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((match) => match[1]);
  assert.ok(requires.length > 0, 'generator must load its Node standard library modules');
  for (const required of requires) {
    assert.ok(
      builtins.has(required.replace(/^node:/, '')),
      `generator must use Node standard library only; found non-stdlib require: ${required}`
    );
  }
});

// --- Spec 00106: default conformance gate raised from 8 to 9 (AC5) ---
// Every enumerated surface must state the 9/9/10 default and carry no
// remaining current-default 8 claim. Historical spec records under
// .sdw/specs/ are delivery records and stay out of this sweep. The
// docs/index.html sweep covers the regenerated skills-data island too
// (it embeds sdw-run/sdw-ship-pr SKILL.md text verbatim), and the AC8
// freshness test above pins the committed page to a fresh generator run.
test('00106 AC5: every default mention states 9/9/10 and no current-default 8 claim remains outside historical specs', () => {
  const surfaces = [
    'README.md',
    'GLOSSARY.md',
    'FEATURES.md',
    'WS-SKILLS.MD',
    'docs/llms.txt',
    'docs/index.html',
    'skills/sdw-run/SKILL.md',
    'skills/sdw-run/references/orchestrator_protocol.md',
    'skills/sdw-ship-pr/SKILL.md',
    'skills/sdw-ship-pr/references/ship_protocol.md'
  ];
  const stalePatterns = [
    { re: /8\/10/, label: '8/10' },
    { re: /default[^.\n]{0,25}\b8\b/i, label: 'default 8' },
    { re: /"scoreMin"\s*:\s*8\b/, label: '"scoreMin": 8 example payload' },
    { re: /scoreMin`?\s+8\b/, label: 'scoreMin 8' }
  ];
  const violations = [];
  for (const rel of surfaces) {
    const text = readRequired(path.join(repoRoot, rel), rel);
    for (const { re, label } of stalePatterns) {
      if (re.test(text)) violations.push(`${rel}: stale ${label} claim`);
    }
  }
  assert.deepEqual(violations, [], 'no enumerated surface may keep a current-default 8 claim (historical .sdw/specs/ records excluded)');

  const positives = [
    ['README.md', /9\/10/, 'README.md must state the 9/10 default gate'],
    ['GLOSSARY.md', /9\/10/, 'GLOSSARY.md re-implementation loop must state the 9/10 default'],
    ['WS-SKILLS.MD', /scoreMin`?\s+default\s+9\b/, 'WS-SKILLS.MD comparison row must state scoreMin default 9'],
    ['skills/sdw-run/SKILL.md', /default 9\/10/, 'sdw-run SKILL.md must state scoreMin (default 9/10)'],
    ['skills/sdw-run/references/orchestrator_protocol.md', /default 9\/10/, 'orchestrator_protocol.md must state below threshold (default 9/10)'],
    ['skills/sdw-ship-pr/SKILL.md', /default 9\b/, 'sdw-ship-pr SKILL.md must state score >= scoreMin (default 9)'],
    ['skills/sdw-ship-pr/references/ship_protocol.md', /default `9`/, 'ship_protocol.md must state >= scoreMin (default `9`)'],
    ['skills/sdw-ship-pr/references/ship_protocol.md', /"scoreMin":\s*9\b/, 'ship_protocol.md example payload must set "scoreMin": 9'],
    ['docs/llms.txt', /9\/10/, 'docs/llms.txt must state default gate 9/10'],
    ['docs/index.html', /9\/10/, 'docs/index.html (including regenerated skills-data island) must state the 9/10 default']
  ];
  for (const [rel, re, message] of positives) {
    assert.match(readRequired(path.join(repoRoot, rel), rel), re, message);
  }

  // FEATURES.md states the mechanism generically ("below scoreMin") with
  // no numeric default; the spec Notes allow that prose unchanged. The
  // sweep above forbids an 8 claim there, and the mechanism naming must stay.
  assert.match(
    readRequired(path.join(repoRoot, 'FEATURES.md'), 'FEATURES.md'),
    /scoreMin/,
    'FEATURES.md must still name the scoreMin mechanism (generic prose allowed, no 8 default)'
  );
});

test('00153 docs: README and FEATURES carry affected-during-run test-gate claims', () => {
  const readme = readRequired(readmePath, 'README.md');
  const features = readRequired(featuresPath, 'FEATURES.md');
  assert.match(readme, /affected/i, 'README test-gate claims must describe the affected-during-run behavior');
  assert.match(features, /affected/i, 'FEATURES test-gate claims must describe the affected-during-run behavior');
});

test('00153 docs: skill references document the absent-scope resolution and the --full-tests lock', () => {
  const skillRefs = [
    'skills/sdw-run/SKILL.md',
    'skills/sdw-run/references/orchestrator_protocol.md',
    'skills/sdw-ship-pr/references/ship_protocol.md',
    'skills/sdw-config/references/config_spec.md'
  ];
  for (const rel of skillRefs) {
    const text = readRequired(path.join(repoRoot, rel), rel);
    assert.ok(text.includes('--full-tests'), `${rel} must document the --full-tests override and resume lock`);
  }
  const configSpec = readRequired(path.join(repoRoot, 'skills/sdw-config/references/config_spec.md'), 'config_spec.md');
  assert.match(configSpec, /testScope/, 'config_spec.md must document the verification.testScope resolution');
});

// ---------------------------------------------------------------------------
// 00155-task-2-test (split 00145-b, Task 2): AC4 website install surface and
// AC6 island-regeneration gate. TDD-red: the website install section does
// not yet show the optional autoload step, so the order/skip assertions
// below must fail until the implementation lands. The island freshness guard
// passes now and fails after any skill-description change until
// `node scripts/build-site.cjs` regenerates the island (never hand-edited).
// Named consumer: a consumer reader following the website install section
// top to bottom (init -> optional autoload -> check).
// ---------------------------------------------------------------------------

test('00155 AC4: website install section shows the optional autoload step after init and before sdw-doctor check with skip support', () => {
  const html = readRequired(indexPath, 'docs/index.html (00155 AC4 install section)');
  const install = sliceRegion(html, /id=["']install["']/, [/id=["']faq["']/i], 'install section');
  const initAt = install.search(/sdw_config\.cjs init|sdw-config init/);
  const autoloadAt = install.search(/autoload-plan|autoload-apply|autoload/);
  const checkAt = install.search(/sdw_doctor\.cjs check|sdw-doctor[\s\S]{0,160}?check/);
  assert.ok(initAt !== -1, 'install section shows the init step');
  assert.ok(autoloadAt !== -1, 'install section shows the optional autoload step');
  assert.ok(checkAt !== -1, 'install section shows the sdw-doctor check step');
  assert.ok(initAt < autoloadAt, 'install section lists the optional autoload step strictly after init');
  assert.ok(autoloadAt < checkAt, 'install section lists the optional autoload step strictly before sdw-doctor check');
  assert.match(install, /skip/i, 'install section states that skipping the optional step is supported');
});

test('00155 AC6: committed skills-data island embeds the current sdw-config text so a description change without regeneration fails', () => {
  const islandMatch = readRequired(indexPath, 'docs/index.html (00155 AC6 island)')
    .match(/<script[^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i);
  assert.ok(islandMatch, 'docs/index.html must contain the embedded skills-data island (regenerated, never hand-edited)');
  const island = JSON.parse(islandMatch[1].trim());
  const current = fs.readFileSync(path.join(skillsDir, 'sdw-config', 'SKILL.md'), 'utf8');
  assert.equal(
    island['sdw-config'],
    current,
    'island sdw-config entry must be the verbatim skills/sdw-config/SKILL.md text: regenerate with node scripts/build-site.cjs after any description change'
  );
});

// ---------------------------------------------------------------------------
// 00162-task-5-test (AC7): DAG-cap documentation contract. Every document
// that describes the five-unit cap must name the `dag` keys, their defaults
// (5 / 5 / 3), and the run-state snapshot semantics. TDD red: no document
// carries the `dag` contract yet, so the sweep fails until the docs and the
// regenerated site island are updated. Historical .sdw/specs/ records are
// delivery records and stay out of the sweep.
// ---------------------------------------------------------------------------

const DAG_CAP_CANDIDATE_SURFACES = [
  'README.md',
  'FEATURES.md',
  'docs/index.html',
  'skills/sdw-run/SKILL.md',
  'skills/sdw-run/references/orchestrator_protocol.md'
];
const DAG_CAP_BASELINE_SURFACES = [
  'skills/sdw-run/references/orchestrator_protocol.md',
  'skills/sdw-run/SKILL.md',
  'docs/index.html'
];
const DAG_THRESHOLD_DEFAULTS = [
  ['dag.maxUnits', 5],
  ['dag.maxAcsPerUnit', 5],
  ['dag.maxFilesPerUnit', 3]
];

function dagEscapeRegExp(value) {
  return value.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
}

function dagNamesThreshold(text, key, value) {
  const leaf = key.slice(key.indexOf('.') + 1);
  const dotted = new RegExp(`\\bdag\\s*\\.\\s*${dagEscapeRegExp(leaf)}\\b[^\\n]{0,160}\\b${value}\\b`, 'i');
  const grouped = new RegExp(
    `\\bdag\\b[\\s\\S]{0,400}?["'\`]?${dagEscapeRegExp(leaf)}["'\`]?\\s*:\\s*["'\`]?${value}\\b`, 'i'
  );
  return dotted.test(text) || grouped.test(text);
}

function describesFiveUnitCap(text) {
  return (
    /cap is 5 units|cap of 5 units|cap\s*=\s*5|five[-\s]unit cap/i.test(text) ||
    /\bdag\.maxUnits\b[^\n]{0,160}\b5\b/i.test(text) ||
    /\bmaxUnits\b[^\n]{0,120}\b5\b[^\n]{0,80}\bunits\b/i.test(text) ||
    /\bcap\b[^\n]{0,60}\b5\b\s*(?:execution\s+)?units?/i.test(text)
  );
}

function assertDagContractNaming(text, rel) {
  for (const [key, value] of DAG_THRESHOLD_DEFAULTS) {
    assert.ok(
      dagNamesThreshold(text, key, value),
      `${rel} must name ${key} with its default ${value} (the dag thresholds default to 5 / 5 / 3)`
    );
  }
  assert.match(text, /\bdefaults?\b/i, `${rel} must label the 5 / 5 / 3 threshold values as defaults`);
  assert.match(text, /snapshot/i, `${rel} must describe the run-state snapshot semantics`);
  assert.match(
    text,
    /resume|next run/i,
    `${rel} must state that resume reuses the snapshot and mid-run config edits apply to the next run`
  );
  assert.match(
    text,
    /legacy|states?\s+without|configs?\s+without/i,
    `${rel} must state that legacy states and configs without dag read the defaults`
  );
}

test('00162 AC7: every document describing the five-unit cap names the dag keys, their 5/5/3 defaults, and snapshot semantics', () => {
  const describing = [];
  for (const rel of DAG_CAP_CANDIDATE_SURFACES) {
    const text = readRequired(path.join(repoRoot, rel), rel);
    if (describesFiveUnitCap(text)) {
      describing.push(rel);
      assertDagContractNaming(text, rel);
    }
  }
  for (const rel of DAG_CAP_BASELINE_SURFACES) {
    assert.ok(
      describing.includes(rel),
      `${rel} is a known five-unit-cap document and must stay in the AC7 sweep (describing: ${describing.join(', ') || 'none'})`
    );
  }
});

test('00162 AC7: committed site island embeds the sdw-run DAG cap contract with keys, defaults, and snapshot semantics', () => {
  const islandMatch = readRequired(indexPath, 'docs/index.html (00162 AC7 island)')
    .match(/<script[^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i);
  assert.ok(islandMatch, 'docs/index.html must contain the skills-data island (00162 AC7)');
  const island = JSON.parse(islandMatch[1].trim());
  assert.ok(island['sdw-run'], 'skills-data island must embed sdw-run (the DAG cap producer documentation)');
  assertDagContractNaming(island['sdw-run'], 'docs/index.html skills-data island sdw-run entry');
});

// ---------------------------------------------------------------------------
// 00171-task-1-test (AC3-AC4): turbo guardrail documentation contract. Every
// document that describes the size guardrail must name both config keys, the
// 15 / 6 defaults, the creation-time snapshot rule, and the bypassed-warning
// behavior. TDD red: none of the documents names the configurable keys yet.
// ---------------------------------------------------------------------------

const TURBO_GUARDRAIL_SURFACES = [
  'skills/sdw-batch/SKILL.md',
  'skills/sdw-batch/references/batch_protocol.md',
  'skills/sdw-run/SKILL.md',
  'skills/sdw-run/references/orchestrator_protocol.md',
  'FEATURES.md',
  'docs/index.html'
];

function assertTurboGuardrailContractNaming(text, rel) {
  assert.match(
    text,
    /turboGuardrailMaxAcs/,
    `${rel} must name the turboGuardrailMaxAcs config key`
  );
  assert.match(
    text,
    /turboGuardrailMaxTargetFiles/,
    `${rel} must name the turboGuardrailMaxTargetFiles config key`
  );
  assert.match(text, /\b15\b/, `${rel} must state the default AC limit 15`);
  assert.match(text, /\b6\b/, `${rel} must state the default target-file limit 6`);
  assert.match(text, /snapshot/i, `${rel} must describe the creation-time limit snapshot rule`);
  assert.match(text, /bypassed|warning/i, `${rel} must describe the bypassed-warning behavior`);
}

test('00171 AC3: every turbo guardrail document names both config keys, the 15/6 defaults, snapshot, and bypassed warning', () => {
  for (const rel of TURBO_GUARDRAIL_SURFACES) {
    assertTurboGuardrailContractNaming(readRequired(path.join(repoRoot, rel), rel), rel);
  }
});

test('00171 AC3: committed site island embeds the configurable guardrail keys for sdw-batch and sdw-run', () => {
  const islandMatch = readRequired(indexPath, 'docs/index.html (00171 AC3 island)')
    .match(/<script[^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i);
  assert.ok(islandMatch, 'docs/index.html must contain the skills-data island (00171 AC3)');
  const island = JSON.parse(islandMatch[1].trim());
  for (const skill of ['sdw-batch', 'sdw-run']) {
    assert.ok(island[skill], `skills-data island must embed ${skill} (00171 AC3)`);
    assert.match(island[skill], /turboGuardrailMaxAcs/, `island ${skill} entry must carry the regenerated AC-limit key`);
    assert.match(island[skill], /turboGuardrailMaxTargetFiles/, `island ${skill} entry must carry the regenerated target-file-limit key`);
  }
});

test('00171 AC4: the turbo panel and --turbo flag copy describe configurable limits, not fixed constants', () => {
  const html = readRequired(indexPath, 'docs/index.html (00171 turbo copy)');
  const panel = sliceRegion(html, /id=["']how-panel-turbo["']/, [/<\/div>\s*<\/div>/, /data-tab-panel=/i], 'turbo panel');
  assert.match(panel, /turboGuardrailMaxAcs/, 'the turbo panel must name the configurable AC limit');
  assert.match(panel, /turboGuardrailMaxTargetFiles/, 'the turbo panel must name the configurable target-file limit');
  assert.match(panel, /snapshot/i, 'the turbo panel must state the batch snapshot rule');
});

// ---------------------------------------------------------------------------
// 00173 / split 00160-b AC4: the router, spec, contract, feature, and site
// docs must describe the same SCM routing contract as the implementation:
// active-run default to a two-layer remote issue, unchanged inactive routing,
// and a local-spec fallback with a named notice when SCM is unavailable.
// These are TDD red until the docs land in the same change.
// ---------------------------------------------------------------------------

function assertRouterRoutingContract(text, label) {
  assert.match(text, /active\s+(?:sdw-)?(?:run|batch)|active work|while an?\s+(?:sdw-)?run/i, `${label} must describe the active-run branch`);
  assert.match(text, /scm/i, `${label} must name SCM`);
  assert.match(text, /issue/i, `${label} must describe the SCM issue destination`);
  assert.match(text, /two[-\s]?layer/i, `${label} must describe the two-layer issue body format`);
  assert.match(text, /local\s+(?:sdw-)?spec/i, `${label} must describe the local specification path`);
  assert.match(text, /fall\s?back/i, `${label} must describe the fallback`);
  assert.match(text, /notice/i, `${label} must describe the one-line fallback notice`);
  assert.match(text, /unconfigured|unauthenticated|not authenticated|disabled/i, `${label} must name the unavailable-SCM reason`);
}

test('00173 AC4: router SKILL.md and routing table document the active default, inactive routing, two-layer body, and fallback notice', () => {
  assertRouterRoutingContract(
    readRequired(path.join(repoRoot, 'skills', 'sdw-router', 'SKILL.md'), 'skills/sdw-router/SKILL.md (00173 AC4)'),
    'skills/sdw-router/SKILL.md'
  );
  assertRouterRoutingContract(
    readRequired(path.join(repoRoot, 'skills', 'sdw-router', 'references', 'routing_table.md'), 'skills/sdw-router/references/routing_table.md (00173 AC4)'),
    'skills/sdw-router/references/routing_table.md'
  );
});

test('00173 AC4: sdw-spec SKILL.md and scm_contract.md document the create operation, two-layer body, and NormalizedWorkItem', () => {
  const specSkill = readRequired(path.join(repoRoot, 'skills', 'sdw-spec', 'SKILL.md'), 'skills/sdw-spec/SKILL.md (00173 AC4)');
  assert.match(specSkill, /issue create|create[^\n]{0,40}issue|create[^\n]{0,40}spec/i, 'sdw-spec/SKILL.md must describe the SCM issue create operation');
  assert.match(specSkill, /two[-\s]?layer/i, 'sdw-spec/SKILL.md must describe the two-layer issue body');
  assert.match(specSkill, /active\s+(?:sdw-)?(?:run|batch)|fall\s?back/i, 'sdw-spec/SKILL.md must describe the active-run default or its fallback');

  const contract = readRequired(
    path.join(repoRoot, 'skills', 'sdw-spec', 'references', 'scm_contract.md'),
    'skills/sdw-spec/references/scm_contract.md (00173 AC4)'
  );
  assert.match(contract, /NormalizedWorkItem/i, 'scm_contract.md must document the NormalizedWorkItem result');
  assert.match(contract, /createWorkItem|create operation|create[^\n]{0,40}issue/i, 'scm_contract.md must document the create operation');
  assert.match(contract, /two[-\s]?layer/i, 'scm_contract.md must describe the two-layer issue body');
});

test('00173 AC4: FEATURES.md and docs/index.html describe the active-run default, fallback, and tree-clean guarantee', () => {
  const features = readRequired(featuresPath, 'FEATURES.md (00173 AC4)');
  assert.match(features, /active\s+(?:sdw-)?(?:run|batch)|active work/i, 'FEATURES.md must describe the active-run SCM issue default');
  assert.match(features, /two[-\s]?layer/i, 'FEATURES.md must describe the two-layer issue body');
  assert.match(features, /fall\s?back/i, 'FEATURES.md must describe the unavailable-SCM fallback');
  assert.match(
    features,
    /byte-identical|tree[\s-]?clean|working tree[^\n]{0,40}(?:unchanged|clean|identical)|no local (?:spec|file)/i,
    'FEATURES.md must describe the tree-clean guarantee'
  );

  const html = readRequired(indexPath, 'docs/index.html (00173 AC4)');
  assert.match(html, /active\s+(?:sdw-)?(?:run|batch)|active work/i, 'docs/index.html must describe the active-run SCM issue default');
  assert.match(html, /two[-\s]?layer/i, 'docs/index.html must describe the two-layer issue body');
  assert.match(html, /fall\s?back/i, 'docs/index.html must describe the unavailable-SCM fallback');
  assert.match(html, /unconfigured|unauthenticated|not authenticated|disabled/i, 'docs/index.html must name the unavailable-SCM reason');
});

// ---------------------------------------------------------------------------
// 00174-task-1-test (AC1-AC3): every dispatched role gets a short capability
// brief from one catalog keyed by role id, placed at the top of the prompt
// before the environment and scope sections, with a rendered dispatch identity
// (provider, model, effective effort, harness) that states the effort deviation.
// TDD red: no role brief catalog or contract documentation exists yet. The
// implementation creates skills/sdw-run/references/role_briefs.md, documents
// the contract in orchestrator_protocol.md / SKILL.md / FEATURES.md / site
// copy, and regenerates the skills-data island via scripts/build-site.cjs.
// ---------------------------------------------------------------------------

const ROLE_BRIEF_IDS = [
  'planner', 'test_author', 'implementation', 'conformance_judge',
  'code_reviewer', 'review_fixer', 'ship', 'retro', 'refiner', 'split_judge'
];

const ROLE_BRIEF_DOC_SURFACES = [
  'skills/sdw-run/references/orchestrator_protocol.md',
  'skills/sdw-run/SKILL.md',
  'FEATURES.md',
  'docs/index.html'
];

function assertRoleCatalogCoversAllIds(text, label) {
  for (const id of ROLE_BRIEF_IDS) {
    assert.ok(new RegExp(`\\b${id}\\b`).test(text), `${label} must key a brief by role id "${id}"`);
  }
  const keyLines = text.split(/\r?\n/).filter((line) =>
    ROLE_BRIEF_IDS.some((id) => new RegExp(`\\b${id}\\b`).test(line))
  );
  assert.ok(
    keyLines.length >= ROLE_BRIEF_IDS.length,
    `${label} must hold at least one line per role id (found ${keyLines.length})`
  );
}

test('00174 AC1: a single role brief catalog exists at the documented path and is keyed by all ten dispatch role ids', () => {
  const catalogPath = path.join(repoRoot, 'skills', 'sdw-run', 'references', 'role_briefs.md');
  assert.ok(fs.existsSync(catalogPath), 'skills/sdw-run/references/role_briefs.md must exist (single role brief catalog)');
  assertRoleCatalogCoversAllIds(fs.readFileSync(catalogPath, 'utf8'), 'skills/sdw-run/references/role_briefs.md');

  const protocol = readRequired(
    path.join(repoRoot, 'skills', 'sdw-run', 'references', 'orchestrator_protocol.md'),
    'skills/sdw-run/references/orchestrator_protocol.md (00174 AC1)'
  );
  assert.ok(/role_briefs\.md/.test(protocol), 'orchestrator_protocol.md must point at the single role brief catalog role_briefs.md');
});

function assertBriefPlacementContract(text, label) {
  assert.ok(/role[\s-]?brief|brief/i.test(text), `${label} must describe the role brief`);
  assert.ok(
    /(?:opens|opening|top|front|start|beginning|first|prepend|precede)[^\n]{0,140}(?:brief|prompt)|(?:brief|prompt)[^\n]{0,140}(?:opens|top|front|start|first|prepend)/i.test(text),
    `${label} must state the brief is placed at the top of the prompt`
  );
  assert.ok(
    /(?:before|precedes|ahead of|prior to)[^\n]{0,140}(?:environment|scope)|(?:environment|scope)[^\n]{0,140}(?:after|follow)/i.test(text),
    `${label} must state the brief precedes the environment and scope sections`
  );
}

function assertDispatchIdentityContract(text, label) {
  for (const [re, requirement] of [
    [/provider/i, 'the resolved provider'],
    [/model/i, 'the resolved model'],
    [/effort/i, 'the resolved effort'],
    [/harness/i, 'the harness'],
    [/effective/i, 'the effective effort'],
    [/requested/i, 'the requested effort'],
    [/deviat|differ/i, 'the deviation when effective effort differs from requested effort']
  ]) {
    assert.ok(re.test(text), `${label} must name ${requirement}`);
  }
}

test('00174 AC2: the brief-placement contract is documented across sdw-run protocol, skill, FEATURES, and site copy', () => {
  for (const rel of ROLE_BRIEF_DOC_SURFACES) {
    assertBriefPlacementContract(readRequired(path.join(repoRoot, rel), rel), rel);
  }
});

test('00174 AC3: the dispatch-identity contract is documented across sdw-run protocol, skill, FEATURES, and site copy', () => {
  for (const rel of ROLE_BRIEF_DOC_SURFACES) {
    assertDispatchIdentityContract(readRequired(path.join(repoRoot, rel), rel), rel);
  }
});

test('00174 AC2/AC3: the committed skills-data island embeds the brief-placement and dispatch-identity contract for sdw-run', () => {
  const islandMatch = readRequired(indexPath, 'docs/index.html (00174 AC2/AC3 island)')
    .match(/<script[^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i);
  assert.ok(islandMatch, 'docs/index.html must contain the skills-data island (00174 AC2/AC3)');
  const island = JSON.parse(islandMatch[1].trim());
  assert.ok(island['sdw-run'], 'skills-data island must embed sdw-run (the brief contract producer)');
  assertBriefPlacementContract(island['sdw-run'], 'docs/index.html skills-data island sdw-run entry');
  assertDispatchIdentityContract(island['sdw-run'], 'docs/index.html skills-data island sdw-run entry');
});

// ---------------------------------------------------------------------------
// 00174-task-2-test (AC4-AC6): resilience and content discipline of the role
// brief. AC4 pins the exact named `unresolved` fallbacks for every identity
// field and for a role absent from the catalog, plus that dispatch continues
// (no throw, original body preserved). AC5 lints the catalog bodies through
// the renderer's own producer/consumer (loadRoleBriefs) for vendor, model,
// harness/command, and capability-assumption tokens; a resolved vendor/model
// may appear only in the rendered identity block. AC6 lints the same bodies
// against acceptance-criteria, scope-fence, and evidence-contract text.
// ---------------------------------------------------------------------------

const promptTemplates = require('../skills/sdw-run/scripts/prompt_templates.cjs');

function tokenRegex(token) {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
}

test('00174 AC4: fully unresolved dispatch identity renders the exact named markers and never throws', () => {
  const identity = promptTemplates.renderDispatchIdentity();
  assert.equal(
    identity,
    [
      '## Dispatch Identity',
      '- Provider: unresolved',
      '- Model: unresolved',
      '- Effective effort: unresolved',
      '- Harness: unresolved'
    ].join('\n'),
    'a dispatch with no resolvable identity must render the exact four named unresolved markers, not throw'
  );
});

test('00174 AC4: each unresolved input shape degrades to the exact per-field fallback', () => {
  // Adversarial: every shape the resolver can produce for a missing value.
  const cases = [
    [{ provider: null }, '- Provider: unresolved'],
    [{ model: undefined }, '- Model: unresolved'],
    [{ effort: '' }, '- Effective effort: unresolved'],
    [{ harness: '   ' }, '- Harness: unresolved'],
    [{ provider: 'unresolved' }, '- Provider: unresolved'],
    [{ model: 'UNRESOLVED' }, '- Model: unresolved'],
    [{ effectiveEffort: ' unresolved ' }, '- Effective effort: unresolved'],
    [{ harness: 'UnResolved' }, '- Harness: unresolved']
  ];
  for (const [opts, expectedLine] of cases) {
    const identity = promptTemplates.renderDispatchIdentity(opts);
    const lines = identity.split('\n');
    assert.ok(lines.includes(expectedLine), `expected exact fallback ${JSON.stringify(expectedLine)} for ${JSON.stringify(opts)}; got: ${identity}`);
  }
});

test('00174 AC4: a partially resolved identity keeps resolved values and still pins unresolved markers', () => {
  const identity = promptTemplates.renderDispatchIdentity({
    provider: 'opencode-go',
    model: null,
    effort: 'high',
    harness: ''
  });
  assert.ok(identity.includes('- Provider: opencode-go'), 'a resolved value must be kept verbatim');
  assert.ok(identity.includes('- Model: unresolved'), 'an unresolved model must render the exact marker even when other fields resolve');
  assert.ok(identity.includes('- Effective effort: high'), 'a resolved effort must be kept verbatim');
  assert.ok(identity.includes('- Harness: unresolved'), 'an unresolved harness must render the exact marker');
});

test('00174 AC4: a missing or unknown role renders the exact unresolved role brief marker without throwing', () => {
  const unknown = promptTemplates.renderRoleBriefBlock({ role: 'legacy_role_999' });
  assert.ok(
    unknown.includes('- unresolved role brief: role "legacy_role_999" is not present in skills/sdw-run/references/role_briefs.md'),
    'an unknown dispatched role must render the exact named unresolved role brief marker, not throw'
  );
  assert.ok(!unknown.includes('## Role Brief: legacy_role_999'), 'an unknown role must not be presented as if it had a real brief');

  const absent = promptTemplates.renderRoleBriefBlock();
  assert.ok(
    absent.includes('- unresolved role brief: no role id supplied is not present in skills/sdw-run/references/role_briefs.md'),
    'a dispatch without a role id must render the exact "no role id supplied" unresolved marker'
  );
});

test('00174 AC4: prependRoleBrief continues the dispatch on an unresolved role (marker plus preserved body)', () => {
  const sentinel = 'ORIGINAL-DISPATCH-BODY-00174';
  const rendered = promptTemplates.prependRoleBrief(sentinel, { role: 'ghost_role' });
  assert.ok(typeof rendered === 'string', 'prepending on an unresolved role must return a prompt, not throw');
  assert.ok(rendered.includes('- unresolved role brief: role "ghost_role"'), 'the unresolved marker must be present');
  assert.ok(rendered.includes(sentinel), 'the original dispatch body must be preserved, so the dispatch continues');
  assert.ok(
    rendered.indexOf('- unresolved role brief:') < rendered.indexOf(sentinel),
    'the unresolved brief must be prepended before the original body'
  );
});

// Catalog agnosticism (AC5) and no-restatement (AC6) lint the renderer's
// parsed brief bodies, so the rendered identity block is excluded by
// construction (it is produced by renderDispatchIdentity, not the catalog).
const AGNOSTICISM_TOKENS = {
  'vendor or model name': [
    'openai', 'anthropic', 'google', 'deepmind', 'microsoft', 'amazon', 'aws', 'cohere', 'mistral',
    'nvidia', 'perplexity', 'xai', 'gpt', 'chatgpt', 'claude', 'gemini', 'sonnet', 'opus', 'haiku',
    'llama', 'deepseek', 'qwen', 'kimi', 'glm', 'grok', 'opencode', 'opencode2', 'cursor', 'copilot',
    'windsurf', 'aider', 'cline', 'devin', 'codex', 'beam-contributor', 'savant', 'subq-savant', 'current'
  ],
  'harness-specific tool or command name': [
    'npx', 'npm', 'pnpm', 'yarn', 'sudo', 'pkexec', 'docker', 'kubectl', 'gh', 'az', 'bash',
    'powershell', 'memo', 'node', 'git', 'shell'
  ],
  'capability assumption': [
    'context window', 'token budget', 'tokens', 'multimodal', 'vision', 'reasoning model',
    'long context', 'can run commands', 'has access to', 'supports tools'
  ]
};

function lintBriefBodies(groups, assertion) {
  const briefs = promptTemplates.loadRoleBriefs();
  assert.equal(
    Object.keys(briefs).length,
    10,
    'the catalog must expose exactly ten parsed brief bodies, so the lint cannot pass on an empty set'
  );
  for (const [role, body] of Object.entries(briefs)) {
    assert.ok(typeof body === 'string' && body.trim().length > 0, `role "${role}" must have a non-empty brief body`);
    for (const [groupName, tokens] of Object.entries(groups)) {
      for (const token of tokens) {
        assertion(!tokenRegex(token).test(body), `${groupName} "${token}" must not appear in the "${role}" brief body; got: ${body}`);
      }
    }
  }
}

test('00174 AC5: role brief bodies are free of vendor, model, harness/command, and capability-assumption tokens', () => {
  lintBriefBodies(AGNOSTICISM_TOKENS, (ok, message) => assert.ok(ok, message));
});

test('00174 AC5: a resolved vendor/model appears only in the rendered identity block, never in the brief body', () => {
  const rendered = promptTemplates.renderRoleBriefBlock({
    role: 'planner', provider: 'opencode-go', model: 'gpt-4o'
  });
  const splitAt = rendered.indexOf('## Dispatch Identity');
  assert.ok(splitAt !== -1, 'the rendered block must carry the dispatch identity section');
  const briefSection = rendered.slice(0, splitAt);
  const identitySection = rendered.slice(splitAt);
  assert.ok(!/opencode-go|gpt-4o/i.test(briefSection), 'the brief body must not name a vendor or model even when identity resolves to one');
  assert.ok(identitySection.includes('- Provider: opencode-go'), 'the vendor belongs in the identity block');
  assert.ok(identitySection.includes('- Model: gpt-4o'), 'the model belongs in the identity block');
});

test('00174 AC6: role brief bodies do not restate acceptance criteria, scope fence, or evidence-contract text', () => {
  const restatementTokens = [
    'acceptance criteria', 'scope fence', 'evidence contract', 'evidence file', 'report contract',
    'fileschanged', 'acids', 'coveredacs', 'targetfiles', 'status: success',
    'do not modify production code', 'the system shall'
  ];
  lintBriefBodies({ 'criteria/scope/evidence restatement': restatementTokens }, (ok, message) => assert.ok(ok, message));

  const briefs = promptTemplates.loadRoleBriefs();
  for (const [role, body] of Object.entries(briefs)) {
    assert.ok(!/\bac\s*\d+\b/i.test(body), `the "${role}" brief must not restate AC ids; got: ${body}`);
    assert.ok(!/\bshall\b/i.test(body), `the "${role}" brief must not restate EARS "shall" criteria text; got: ${body}`);
  }
});

// ---------------------------------------------------------------------------
// 00198-task-1-test: left menu with topics on constitution page (AC1-AC3).
// TDD red: build-site currently renders headings without ids and no nav menu,
// so these assertions fail until the implementation lands.
// ---------------------------------------------------------------------------
test('00198 AC1: committed docs/constitution.html carries a left navigation menu of topic anchor links', () => {
  const page = readRequired(constitutionPagePath, 'docs/constitution.html (00198 AC1 left menu)');
  const navMatch = page.match(/<(?:nav|aside)\b[\s\S]*?<\/(?:nav|aside)>/i);
  assert.ok(navMatch, 'docs/constitution.html must contain a <nav> or <aside> topic menu');
  const links = [...navMatch[0].matchAll(/<a\b[^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)]
    .map((match) => match[1] ?? match[2]);
  assert.ok(links.length > 0, 'topic menu must list at least one anchor link');
  assert.ok(links.every((href) => /^#[^\s]+$/.test(href)), 'every topic link must be an in-page anchor (href="#...")');
});

test('00198 AC2: every heading rendered from constitution sources carries a stable id attribute', () => {
  const page = readRequired(constitutionPagePath, 'docs/constitution.html (00198 AC2 heading ids)');
  const headings = [...page.matchAll(/<h([1-6])(?=[\s>])[^>]*>/gi)];
  assert.ok(headings.length > 0, 'constitution page must render at least one heading');
  for (const heading of headings) {
    assert.match(
      heading[0],
      /\bid\s*=\s*(?:"[^"]+"|'[^']+')/i,
      `heading ${heading[0]} must carry a stable id attribute`
    );
  }
});

test('00198 AC3: every topic link resolves to an existing heading id with no broken or duplicate anchors', () => {
  const page = readRequired(constitutionPagePath, 'docs/constitution.html (00198 AC3 anchor resolution)');
  const navMatch = page.match(/<(?:nav|aside)\b[\s\S]*?<\/(?:nav|aside)>/i);
  assert.ok(navMatch, 'docs/constitution.html must contain a topic menu for anchor resolution');
  const fragments = [...navMatch[0].matchAll(/href\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)]
    .map((match) => (match[1] ?? match[2]).replace(/^#/, ''));
  const headingIds = [...page.matchAll(/<h[1-6][^>]*\bid\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)]
    .map((match) => match[1] ?? match[2]);
  assert.equal(headingIds.length, new Set(headingIds).size, 'heading ids must be unique (no duplicate anchors)');
  assert.ok(fragments.length > 0, 'topic menu must contain at least one link');
  for (const fragment of fragments) {
    assert.ok(fragment.length > 0, 'topic link fragment must not be empty');
    assert.ok(new Set(headingIds).has(fragment), `topic link #${fragment} must resolve to an existing heading id`);
  }
  // No broken anchors: every heading id referenced must exist (already checked above).
  // Negative: an empty fragment would be broken; asserted via length check.
});

// ---------------------------------------------------------------------------
// 00198-task-2-test: left menu with topics on constitution page (AC4-AC6).
// ---------------------------------------------------------------------------
test('00198 AC4: main-page constitution link and constitution back-to-main-page link keep working with relative URLs', () => {
  const indexHtml = readRequired(indexPath, 'docs/index.html (00198 AC4 main page)');
  const constitutionHtml = readRequired(constitutionPagePath, 'docs/constitution.html (00198 AC4 constitution page)');
  const forwardHref = relativeAnchorHref(indexHtml, docsDir, constitutionPagePath);
  assert.ok(forwardHref !== null, 'docs/index.html must carry a visible anchor resolving to docs/constitution.html');
  assert.match(forwardHref, /^\.\/?constitution\.html$/, 'main-page constitution link must stay the relative URL constitution.html (or ./constitution.html)');
  assert.ok(fs.existsSync(path.resolve(docsDir, forwardHref)), 'main-page constitution link must resolve to an existing file');
  const backHref = relativeAnchorHref(constitutionHtml, docsDir, indexPath);
  assert.ok(backHref !== null, 'docs/constitution.html must carry a visible anchor resolving back to docs/index.html');
  assert.match(backHref, /^\.\/?index\.html$/, 'constitution-page back link must stay the relative URL index.html (or ./index.html)');
  assert.ok(fs.existsSync(path.resolve(docsDir, backHref)), 'constitution-page back link must resolve to an existing file');
});

test('00198 AC5: no new runtime npm dependencies are added', () => {
  const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  const deps = pkg.dependencies && typeof pkg.dependencies === 'object' ? Object.keys(pkg.dependencies) : [];
  assert.deepEqual(deps, [], 'package.json must declare no runtime dependencies (dependencies must be empty or absent)');
});

test('00198 AC6: committed docs/constitution.html is byte-identical to a fresh render of the current sources', (t) => {
  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-site-constitution-freshness-00198-'));
  t.after(() => fs.rmSync(fixtureRoot, { recursive: true, force: true }));
  const specsDir = path.join(fixtureRoot, '.sdw', 'specs');
  fs.mkdirSync(path.join(specsDir, 'constitution'), { recursive: true });
  fs.mkdirSync(path.join(fixtureRoot, 'skills'), { recursive: true });
  for (const dirName of skillsOnDisk()) {
    const targetDir = path.join(fixtureRoot, 'skills', dirName);
    fs.mkdirSync(targetDir, { recursive: true });
    fs.copyFileSync(path.join(skillsDir, dirName, 'SKILL.md'), path.join(targetDir, 'SKILL.md'));
  }
  fs.mkdirSync(path.join(fixtureRoot, 'docs'), { recursive: true });
  fs.copyFileSync(indexPath, path.join(fixtureRoot, 'docs', 'index.html'));
  fs.copyFileSync(packageJsonPath, path.join(fixtureRoot, 'package.json'));
  fs.copyFileSync(constitutionPath, path.join(specsDir, 'constitution.md'));
  for (const name of fs.readdirSync(constitutionAreasDir).filter((n) => /^area-.*\.md$/.test(n)).sort()) {
    fs.copyFileSync(path.join(constitutionAreasDir, name), path.join(specsDir, 'constitution', name));
  }
  const proc = runGeneratorOn(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit 0 on the current sources: ${proc.stdout}${proc.stderr}`);
  const fresh = fs.readFileSync(path.join(fixtureRoot, 'docs', 'constitution.html'), 'utf8');
  const committed = readRequired(constitutionPagePath, 'docs/constitution.html (00198 AC6 freshness)');
  assert.equal(committed, fresh, 'committed docs/constitution.html must equal a fresh render of the current constitution sources byte-for-byte');
});

// ---------------------------------------------------------------------------
// 00147-v02-task-2-test (AC5-AC6, issue #222): widened Node >=22.20.0
// compatibility. AC5 pins that .nvmrc stays 22 as the recommended developer
// default while every live claim agrees on >=22.20.0 with no remaining
// `>=22.20.0 <23` or Node-22-only claims, including the generated
// docs/index.html island, docs/constitution.html, skills docs/prompts,
// product guarantees, and constitution stack claims. AC6 pins zero runtime
// dependencies, standard-library-only .cjs scripts, deterministic CLI
// anchors, and version-agnostic tests/configuration with no per-major
// branching. TDD red: live docs/skills/constitution still state Node 22 /
// `>=22.20.0 <23` until the task-2-impl, task-3-impl, and task-4-impl
// implementation surfaces land.
// ---------------------------------------------------------------------------

const STALE_NODE_CLAIM_PATTERNS = [
  { re: /22\.20\.0\s*<23/, label: 'retired >=22.20.0 <23 ceiling' },
  { re: /Node\.js\s*22\s+(?:standard|stdlib|standard-library|CommonJS)/i, label: 'Node-22-only standard-library/CommonJS claim' },
  { re: /Node\s+22\s+standard/i, label: 'Node 22 standard claim' },
  { re: /pinned\s+Node(?:\s*\.?js)?\s*22\b/i, label: 'pinned Node 22 claim' },
  { re: /targets\s+Node\.js\s*22\b/i, label: 'suite targets Node.js 22 claim' },
  { re: /Node\.js\s*22\s*\(pinned/i, label: 'Node.js 22 prerequisite pin claim' }
];

function listFilesRecursive00147(dir, predicate) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...listFilesRecursive00147(abs, predicate));
    else if (predicate(abs)) files.push(abs);
  }
  return files;
}

function staleNodeClaimViolations00147(rel, text) {
  const violations = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const { re, label } of STALE_NODE_CLAIM_PATTERNS) {
      if (re.test(line)) violations.push(`${rel}:${index + 1}: ${label}: ${line.trim().slice(0, 120)}`);
    }
  });
  return violations;
}

test('00147 AC5: .nvmrc stays 22 and live docs, skills, prompts, workflows, and package metadata state >=22.20.0 without stale Node-22-only claims', () => {
  assert.equal(
    fs.readFileSync(path.join(repoRoot, '.nvmrc'), 'utf8').trim(),
    '22',
    '.nvmrc must keep 22 as the recommended developer default'
  );

  const widenedSurfaces = [
    'README.md',
    'FEATURES.md',
    'AGENTS.md',
    'docs/index.html',
    'skills/sdw-rules/SKILL.md',
    'skills/sdw-rules/references/product_guarantees.md',
    'skills/sdw-security-checks/SKILL.md',
    'skills/sdw-code-review/scripts/sdw_code_review.cjs',
    'skills/sdw-run/templates/worker-environment.md',
    'skills/sdw-run/references/orchestrator_protocol.md'
  ];
  for (const rel of widenedSurfaces) {
    const text = readRequired(path.join(repoRoot, rel), rel);
    assert.match(text, /22\.20/, `${rel} must state the widened >=22.20.0 compatibility range`);
  }

  const sweeps = [
    ...['README.md', 'FEATURES.md', 'AGENTS.md', 'docs/index.html', 'package.json']
      .map((rel) => path.join(repoRoot, rel)),
    ...listFilesRecursive00147(skillsDir, (abs) => abs.endsWith('.md') || abs.endsWith('.cjs')),
    ...listFilesRecursive00147(
      path.join(repoRoot, '.github', 'workflows'),
      (abs) => abs.endsWith('.yml') || abs.endsWith('.yaml')
    )
  ];
  const violations = [];
  for (const abs of sweeps) {
    const rel = path.relative(repoRoot, abs).split(path.sep).join('/');
    violations.push(...staleNodeClaimViolations00147(rel, fs.readFileSync(abs, 'utf8')));
  }
  assert.deepEqual(
    violations,
    [],
    `live files must not retain stale Node-22-only or >=22.20.0 <23 claims:\n${violations.join('\n')}`
  );
});

test('00147 AC5: worker-environment prompt wiring names a supported Node with .nvmrc/nvm use as the recommended default', () => {
  const prompts = [
    'skills/sdw-run/templates/worker-environment.md',
    'skills/sdw-run/references/orchestrator_protocol.md'
  ];
  for (const rel of prompts) {
    const text = readRequired(path.join(repoRoot, rel), rel);
    assert.match(text, /supported\s+Node[^\n]{0,80}>=\s*22\.20\.0/i, `${rel} must name a supported Node >=22.20.0`);
    assert.match(text, /recommended\s+(?:developer\s+)?default/i, `${rel} must call .nvmrc/nvm use the recommended developer default`);
    assert.match(text, /\.nvmrc/, `${rel} must reference .nvmrc`);
    assert.match(text, /nvm\s+use/, `${rel} must name the nvm use command`);
    assert.doesNotMatch(
      text,
      /repo-pinned Node 22|Node 22 only|never use the newest installed Node/i,
      `${rel} must not pin dispatch to Node 22 exclusively`
    );
  }
});

test('00147 AC5: constitution sources and generated docs/constitution.html state Node.js >=22.20.0 with no <23 ceiling', () => {
  for (const sourceFile of constitutionSourceFiles()) {
    const rel = path.relative(repoRoot, sourceFile).split(path.sep).join('/');
    const lines = fs.readFileSync(sourceFile, 'utf8').split(/\r?\n/);
    const stackLines = lines.filter((line) => /Current stack choice:/i.test(line));
    assert.ok(stackLines.length > 0, `${rel} must declare a Current stack choice line`);
    for (const line of stackLines) {
      assert.match(
        line,
        /Current stack choice:\s*Node\.js\s*>=\s*22\.20\.0\b/,
        `${rel} stack choice must state Node.js >=22.20.0, got: ${line}`
      );
      assert.doesNotMatch(line, /<23/, `${rel} stack choice must not keep the retired <23 ceiling: ${line}`);
    }
    const staleCeilingLines = lines
      .map((line, index) => ({ line, index }))
      .filter(({ line }) => /Node\.js\s*>=\s*22\.20\.0\s*<23/.test(line))
      .map(({ line, index }) => `${rel}:${index + 1}: ${line.trim()}`);
    assert.deepEqual(staleCeilingLines, [], `${rel} must not state Node.js >=22.20.0 <23`);
  }

  const page = readRequired(constitutionPagePath, 'docs/constitution.html (00147 AC5 stack claims)');
  const rendered = htmlToText(page);
  assert.doesNotMatch(
    rendered,
    /Node\.js\s*>=\s*22\.20\.0\s*<23/,
    'docs/constitution.html must not render the retired Node.js >=22.20.0 <23 stack claim'
  );
  assert.match(
    rendered,
    /Current stack choice: Node\.js >=22\.20\.0\b/,
    'docs/constitution.html must render the widened Current stack choice claim'
  );
});

test('00147 AC6: repository preserves zero runtime dependencies and deterministic CLI anchors', () => {
  const pkg = JSON.parse(readRequired(packageJsonPath, 'package.json (00147 AC6)'));
  assert.deepEqual(pkg.dependencies ?? {}, {}, 'package.json runtime dependencies must stay empty');
  assert.deepEqual(pkg.optionalDependencies ?? {}, {}, 'package.json optional runtime dependencies must stay empty');
  assert.deepEqual(pkg.peerDependencies ?? {}, {}, 'package.json peer dependencies must stay empty');
  assert.equal(
    pkg.scripts.pretest,
    'node skills/sdw-run/scripts/node_version_check.cjs',
    'pretest CLI anchor must remain the single Node version check'
  );
  assert.equal(
    pkg.scripts.test,
    'node --test tests/*.test.cjs',
    'test CLI anchor must remain the deterministic native runner command'
  );

  const guarantees = readRequired(
    path.join(skillsDir, 'sdw-rules', 'references', 'product_guarantees.md'),
    'product_guarantees.md (00147 AC6)'
  );
  assert.match(guarantees, /Zero runtime dependencies/i);
  assert.match(guarantees, /Deterministic tool anchors/i);
  assert.match(guarantees, /Node\.js 22\.20\+|>=\s*22\.20\.0/i);

  const skillDirs = fs.readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(skillsDir, entry.name, 'SKILL.md')));
  assert.equal(skillDirs.length, 20, `repo must ship 20 skills, found ${skillDirs.length}`);
  // Spec 00471 gave sdw-verify its deterministic verify_history.cjs CLI anchor;
  // spec 00456 ships sdw-watch-verify as an LLM-only skill with no .cjs CLI anchor script.
  const LLM_ONLY_SKILLS = new Set(['sdw-watch-verify']);
  for (const dir of skillDirs) {
    const scriptsDir = path.join(skillsDir, dir.name, 'scripts');
    assert.ok(fs.existsSync(scriptsDir), `skill ${dir.name} must keep its scripts/ directory`);
    const scripts = fs.readdirSync(scriptsDir).filter((name) => name.endsWith('.cjs'));
    if (LLM_ONLY_SKILLS.has(dir.name)) {
      assert.deepEqual(scripts, [], `LLM-only skill ${dir.name} must not ship a .cjs CLI anchor script`);
      continue;
    }
    assert.ok(scripts.length > 0, `skill ${dir.name} must ship at least one .cjs CLI anchor script`);
  }
});

test('00147 AC6: every production .cjs script uses Node standard library or relative modules only', () => {
  const { builtinModules } = require('node:module');
  const builtins = new Set(builtinModules.map((name) => name.replace(/^node:/, '')));
  // Node 22.x exposes node:sqlite as a built-in without listing it in module.builtinModules.
  builtins.add('node:sqlite');
  const scriptRoots = ['skills', 'scripts', 'bin']
    .map((dir) => path.join(repoRoot, dir))
    .filter((dir) => fs.existsSync(dir));
  const files = scriptRoots.flatMap((dir) => listFilesRecursive00147(dir, (abs) => abs.endsWith('.cjs')));
  assert.ok(files.length >= 50, `sanity: expected production scripts to scan, found ${files.length}`);
  const violations = [];
  for (const abs of files) {
    const rel = path.relative(repoRoot, abs).split(path.sep).join('/');
    const source = fs.readFileSync(abs, 'utf8');
    for (const match of source.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)) {
      const required = match[1];
      if (required.startsWith('.')) continue;
      if (builtins.has(required) || builtins.has(required.replace(/^node:/, ''))) continue;
      violations.push(`${rel}: non-standard-library require ${required}`);
    }
  }
  assert.deepEqual(
    violations,
    [],
    `production .cjs scripts must use Node standard library only:\n${violations.join('\n')}`
  );
});

test('00147 AC6: tests stay version-agnostic across Node 22, 24, and 26 with no per-major branching or version-specific configuration', () => {
  const testsDir = path.join(repoRoot, 'tests');
  const testFiles = fs.readdirSync(testsDir).filter((name) => name.endsWith('.test.cjs')).sort();
  // Spec 00448 caps the corpus at 100 files; this sanity bound only proves
  // the scan found the real corpus, so it stays well below the ceiling.
  assert.ok(testFiles.length >= 50, `sanity: expected test files to scan, found ${testFiles.length}`);
  const hostPinPatterns = [
    /process\.version\s*,\s*\/\^?v?22/,
    /process\.versions\.node\s*,\s*\/\^?22/,
    /process\.version\.startsWith\(\s*['"]v22/,
    /process\.versions\.node\.startsWith\(\s*['"]22/
  ];
  const testViolations = [];
  for (const name of testFiles) {
    const source = fs.readFileSync(path.join(testsDir, name), 'utf8');
    for (const pattern of hostPinPatterns) {
      if (pattern.test(source)) testViolations.push(`tests/${name}: host Node major pinned by ${pattern}`);
    }
  }
  assert.deepEqual(
    testViolations,
    [],
    `tests must not pin the host Node major (version-agnostic across 22/24/26):\n${testViolations.join('\n')}`
  );

  const productionScripts = listFilesRecursive00147(skillsDir, (abs) => abs.endsWith('.cjs'));
  const hostVersionReaders = productionScripts
    .filter((abs) => /process\.(?:version|versions\.node)\b/.test(fs.readFileSync(abs, 'utf8')))
    .map((abs) => path.relative(repoRoot, abs).split(path.sep).join('/'))
    .sort();
  assert.deepEqual(
    hostVersionReaders,
    [
      'skills/sdw-doctor/scripts/sdw_doctor.cjs',
      'skills/sdw-run/scripts/node_version_check.cjs'
    ],
    'only the shared version check and doctor diagnostic may read the host Node version; no other production script may branch per Node major'
  );

  for (const rel of ['.sdw/config.json', '.sdw/config.schema.json']) {
    const text = readRequired(path.join(repoRoot, rel), rel);
    assert.doesNotMatch(
      text,
      /node[-_ ]?(?:version|major)|"node"\s*:\s*"(?:22|24|26)/i,
      `${rel} must not add Node-version-specific configuration`
    );
  }
});

// ---------------------------------------------------------------------------
// 00207-task-1-test (AC1-AC3): sticky constitution sidebar and floating
// go-to-top control. TDD red on the pre-change page: html/body still create
// a scroll container via overflow-x:hidden, the sidebar has no viewport
// bound or internal scrolling, and no back-to-top control exists. The
// effective-overflow checks read the cascade the constitution page actually
// loads (docs/assets/css/style.css first, then its inline <style>), so a
// fix in either place passes; position:sticky alone must never pass.
// Producer: scripts/build-site.cjs writeConstitutionPage() (fixture runs).
// ---------------------------------------------------------------------------

function cssRules00207(cssText) {
  // Base (non-media) rules only: strip @media blocks by brace counting so a
  // mobile override (e.g. sidebar position:static) never leaks into the
  // desktop cascade this helper describes.
  let base = '';
  let rest = cssText;
  for (;;) {
    const mediaAt = rest.search(/@media\b/);
    if (mediaAt === -1) { base += rest; break; }
    base += rest.slice(0, mediaAt);
    const openAt = rest.indexOf('{', mediaAt);
    if (openAt === -1) break;
    let depth = 0;
    let endAt = openAt;
    for (; endAt < rest.length; endAt++) {
      if (rest[endAt] === '{') depth++;
      else if (rest[endAt] === '}' && --depth === 0) break;
    }
    rest = rest.slice(endAt + 1);
  }
  const rules = [];
  for (const match of base.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    rules.push({ selector: match[1].trim(), body: match[2] });
  }
  return rules;
}

function declarations00207(body) {
  const map = {};
  for (const part of body.split(';')) {
    const colon = part.indexOf(':');
    if (colon === -1) continue;
    const key = part.slice(0, colon).trim().toLowerCase();
    const value = part.slice(colon + 1).trim().toLowerCase().replace(/\s*!important$/, '');
    if (key) map[key] = value;
  }
  return map;
}

function mergedDeclarations00207(rules, selectorMatches) {
  const merged = {};
  for (const rule of rules) {
    const selectors = rule.selector.split(',').map((s) => s.trim());
    if (!selectors.some(selectorMatches)) continue;
    Object.assign(merged, declarations00207(rule.body));
  }
  return merged;
}

function effectiveOverflowX00207(cssTexts, element) {
  let value = null;
  for (const cssText of cssTexts) {
    for (const rule of cssRules00207(cssText)) {
      const selectors = rule.selector.split(',').map((s) => s.trim().toLowerCase());
      if (!selectors.includes(element)) continue;
      const decls = declarations00207(rule.body);
      if (decls['overflow-x']) value = decls['overflow-x'];
      else if (decls.overflow) {
        const parts = decls.overflow.split(/\s+/);
        value = parts[1] ?? parts[0];
      }
    }
  }
  return value;
}

function inlineStyle00207(page) {
  const match = page.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
  assert.ok(match, 'constitution page must carry its inline <style> block');
  return match[1];
}

function sidebarAside00207(page) {
  const match = page.match(/<aside\b[^>]*class=["'][^"']*\bconstitution-sidebar\b[^"']*["'][\s\S]*?<\/aside>/i);
  assert.ok(match, 'constitution page must render <aside class="constitution-sidebar">');
  return match[0];
}

function sidebarLinks00207(page) {
  return [...sidebarAside00207(page).matchAll(/<a\b[^>]*href\s*=\s*(?:"(#[^"]*)"|'([^']*)')/gi)]
    .map((m) => m[1] ?? m[2]);
}

function findBackToTopControls00207(page) {
  const controls = [];
  for (const match of page.matchAll(/<(button|a)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
    const [, tag, attrs, inner] = match;
    const attr = (name) => {
      const m = attrs.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
      return m ? (m[1] ?? m[2]) : null;
    };
    const innerText = htmlToText(inner);
    const accessibleLabel = attr('aria-label') || attr('title') || innerText;
    if (!/(?:back|go|return)\s+to\s+top/i.test(accessibleLabel)) continue;
    controls.push({ tag: tag.toLowerCase(), attrs, inner, attr: (n) => attr(n) });
  }
  return controls;
}

function assertStickySafe00207(page, globalCss, label) {
  const inlineCss = inlineStyle00207(page);
  const sidebar = mergedDeclarations00207(
    cssRules00207(inlineCss),
    (s) => s.toLowerCase() === '.constitution-sidebar'
  );
  assert.equal(sidebar.position, 'sticky', `${label}: .constitution-sidebar must be position:sticky while scrolling`);
  assert.ok(sidebar.top && sidebar.top !== 'auto', `${label}: .constitution-sidebar must declare a top offset so it pins in view`);
  const cascade = globalCss ? [globalCss, inlineCss] : [inlineCss];
  for (const element of ['html', 'body']) {
    const effective = effectiveOverflowX00207(cascade, element);
    assert.ok(
      effective === 'clip' || effective === 'visible',
      `${label}: effective ${element} overflow-x must be the sticky-safe exact fallback "clip" or "visible" (a hidden/auto/scroll ancestor creates a scroll container and defeats sticky), got ${JSON.stringify(effective)}`
    );
  }
  assert.ok(
    cascade.some((css) => /overflow-x\s*:\s*clip/i.test(css)),
    `${label}: horizontal-overflow suppression must be retained via overflow-x:clip somewhere in the constitution page cascade`
  );
}

test('00207 AC1: desktop constitution sidebar stays pinned despite html/body overflow-x rules (sticky-safe cascade, not sticky alone)', () => {
  const page = readRequired(constitutionPagePath, 'docs/constitution.html (00207 AC1)');
  assertStickySafe00207(page, readRequired(cssPath, 'docs/assets/css/style.css (00207 AC1)'), 'committed docs/constitution.html');
  const layout = mergedDeclarations00207(
    cssRules00207(inlineStyle00207(page)),
    (s) => s.toLowerCase() === '.constitution-layout'
  );
  assert.equal(layout.display, 'grid', 'desktop constitution layout must keep the sidebar in a grid column beside main');
  assert.ok(sidebarLinks00207(page).length > 0, 'pinned sidebar must carry topic links reachable at any scroll position');
});

test('00207 AC1: generator-emitted constitution page is sticky-safe on repeated builds (producer writeConstitutionPage)', (t) => {
  const fixtureRoot = makeConstitutionFixture(t);
  const fixturePage = path.join(fixtureRoot, 'docs', 'constitution.html');
  for (let attempt = 1; attempt <= 2; attempt++) {
    const proc = runGeneratorOn(fixtureRoot);
    assert.equal(proc.status, 0, `build ${attempt} must exit 0: ${proc.stdout}${proc.stderr}`);
    const page = fs.readFileSync(fixturePage, 'utf8');
    // The generated page links the real docs/assets/css/style.css, so the
    // fixture cascade includes it: a fix in either the shared stylesheet
    // or the page's inline <style> satisfies the sticky-safe requirement.
    assertStickySafe00207(page, readRequired(cssPath, 'docs/assets/css/style.css (00207 AC1 fixture)'), `fixture build ${attempt}`);
  }
});

test('00207 AC2: sidebar taller than the viewport is height-bounded with internal scrolling and every topic link stays in the pinned menu', (t) => {
  const page = readRequired(constitutionPagePath, 'docs/constitution.html (00207 AC2)');
  const assertBounded = (html, label) => {
    const sidebar = mergedDeclarations00207(
      cssRules00207(inlineStyle00207(html)),
      (s) => s.toLowerCase() === '.constitution-sidebar'
    );
    assert.match(
      sidebar['max-height'] ?? '',
      /\d+(?:\.\d+)?(?:vh|dvh|svh)\b/,
      `${label}: .constitution-sidebar must declare a viewport-height max-height bound (e.g. calc(100vh - 2rem)), got ${JSON.stringify(sidebar['max-height'] ?? null)}`
    );
    const scrollAxis = sidebar['overflow-y'] ?? sidebar.overflow ?? '';
    assert.match(scrollAxis, /^(auto|scroll)(\s|$)/, `${label}: .constitution-sidebar must enable internal scrolling via overflow-y:auto/scroll, got ${JSON.stringify(scrollAxis)}`);
  };
  assertBounded(page, 'committed docs/constitution.html');

  // Taller-than-viewport menu: 40 headings in the fixture source, so the
  // generated sidebar must still carry every topic link (none dropped).
  const fixtureRoot = makeConstitutionFixture(t);
  const specsDir = path.join(fixtureRoot, '.sdw', 'specs');
  const lines = ['# Tall fixture constitution', ''];
  for (let i = 1; i <= 40; i++) lines.push(`## Tall fixture topic ${i}`, '', `Body for tall fixture topic ${i}.`, '');
  fs.writeFileSync(path.join(specsDir, 'constitution.md'), lines.join('\n'), 'utf8');
  const proc = runGeneratorOn(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit 0 on the tall fixture: ${proc.stdout}${proc.stderr}`);
  const fixturePage = fs.readFileSync(path.join(fixtureRoot, 'docs', 'constitution.html'), 'utf8');
  assertBounded(fixturePage, 'fixture docs/constitution.html');
  const headingIds = [...fixturePage.matchAll(/<h[1-6][^>]*\bid\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)].map((m) => m[1] ?? m[2]);
  assert.deepEqual(
    sidebarLinks00207(fixturePage).map((href) => href.replace(/^#/, '')),
    headingIds,
    'every topic link (including the last, below-the-fold one) must remain in the internally scrollable pinned sidebar in heading order'
  );
});

test('00207 AC3: exactly one keyboard-focusable back-to-top control with an accessible label and an upward arrow', (t) => {
  const assertControl = (page, label) => {
    const controls = findBackToTopControls00207(page);
    assert.equal(controls.length, 1, `${label}: page must contain exactly one labeled back-to-top control, found ${controls.length}`);
    const [control] = controls;
    const labelText = control.attr('aria-label') || control.attr('title') || htmlToText(control.inner);
    assert.match(labelText, /(?:back|go|return)\s+to\s+top/i, `${label}: control accessible label must be "Back to top" (or equivalent), got ${JSON.stringify(labelText)}`);
    if (control.tag === 'a') {
      assert.equal(control.attr('href'), '#top', `${label}: an <a> back-to-top control must target "#top" exactly`);
    }
    assert.ok(!/\bdisabled\b/.test(control.attrs), `${label}: back-to-top control must not be disabled`);
    const tabindex = control.attr('tabindex');
    assert.ok(tabindex === null || Number(tabindex) >= 0, `${label}: back-to-top control must be keyboard-focusable (native focusability or tabindex >= 0), got tabindex=${JSON.stringify(tabindex)}`);
    const hasArrow = /[\u2191\u2b06\u25b2]|&#8593;|&uarr;|&uparrow;|<svg\b/i.test(control.inner);
    assert.ok(hasArrow, `${label}: back-to-top control must show an upward arrow (arrow glyph/entity or svg), got inner: ${control.inner.slice(0, 120)}`);
    return control;
  };
  assertControl(readRequired(constitutionPagePath, 'docs/constitution.html (00207 AC3)'), 'committed docs/constitution.html');

  const fixtureRoot = makeConstitutionFixture(t);
  const fixturePage = path.join(fixtureRoot, 'docs', 'constitution.html');
  for (let attempt = 1; attempt <= 2; attempt++) {
    const proc = runGeneratorOn(fixtureRoot);
    assert.equal(proc.status, 0, `build ${attempt} must exit 0: ${proc.stdout}${proc.stderr}`);
    assertControl(fs.readFileSync(fixturePage, 'utf8'), `fixture build ${attempt} (repeated builds must not duplicate the control)`);
  }
});

test('00207 AC3: back-to-top control is fixed bottom-right and rounded without covering the sidebar or main content on desktop or mobile', () => {
  const page = readRequired(constitutionPagePath, 'docs/constitution.html (00207 AC3 positioning)');
  const controls = findBackToTopControls00207(page);
  assert.equal(controls.length, 1, 'page must contain exactly one labeled back-to-top control to position');
  const [control] = controls;
  const classTokens = (control.attr('class') ?? '').split(/\s+/).filter(Boolean);
  const controlId = control.attr('id');
  const cascadeCss = `${readRequired(cssPath, 'docs/assets/css/style.css (00207 AC3)')}\n${inlineStyle00207(page)}`;
  const style = mergedDeclarations00207(cssRules00207(cascadeCss), (selector) => {
    const s = selector.toLowerCase();
    return (controlId && s.includes(`#${controlId.toLowerCase()}`))
      || classTokens.some((cls) => s.includes(`.${cls.toLowerCase()}`))
      || /(?:back|go)-to-top|to-top/.test(s);
  });
  assert.equal(style.position, 'fixed', `back-to-top control must be position:fixed, got ${JSON.stringify(style.position ?? null)}`);
  assert.match(style.bottom ?? '', /^\d/, `back-to-top control must declare a bottom offset (bottom-right corner), got ${JSON.stringify(style.bottom ?? null)}`);
  assert.match(style.right ?? '', /^\d/, `back-to-top control must declare a right offset (bottom-right corner), got ${JSON.stringify(style.right ?? null)}`);
  assert.match(
    style['border-radius'] ?? '',
    /^(?!0(?:px|rem|em|%)?$)[\d.]+(?:px|rem|em|%)/,
    `back-to-top control must be rounded (non-zero border-radius), got ${JSON.stringify(style['border-radius'] ?? null)}`
  );
  assert.ok(style.width !== '100%' && style.height !== '100%', 'floating control must not stretch full-width/full-height over the content');

  const sidebar = mergedDeclarations00207(
    cssRules00207(inlineStyle00207(page)),
    (s) => s.toLowerCase() === '.constitution-sidebar'
  );
  assert.ok(sidebar.position !== 'fixed', 'sidebar must stay sticky/static in its column, never fixed over the bottom-right control');

  // Mobile + clearance: at <=768px the sidebar leaves the pinned column
  // (static, single-column layout), so a bottom-right fixed control cannot
  // cover a pinned sidebar; bottom padding on the layout/main/body keeps
  // the end of main content clear of the floating control.
  const inlineCss = inlineStyle00207(page);
  const mediaAt = inlineCss.search(/@media\s*\(\s*max-width\s*:\s*768px\s*\)/);
  assert.ok(mediaAt !== -1, 'constitution page must keep a max-width:768px media block for the mobile layout');
  const mediaBlock = inlineCss.slice(mediaAt);
  assert.match(mediaBlock, /\.constitution-sidebar\s*\{[^}]*position\s*:\s*static/, 'mobile layout must take the sidebar out of the pinned column (position:static)');
  const bottomPadding = (decls) => {
    if (decls['padding-bottom']) return decls['padding-bottom'];
    if (!decls.padding) return '';
    const parts = decls.padding.split(/\s+/);
    if (parts.length === 1) return parts[0];
    if (parts.length === 2) return parts[0];
    if (parts.length === 3) return parts[2];
    return parts[2];
  };
  const clearanceValues = ['.constitution-layout', 'main', 'body'].map((sel) =>
    bottomPadding(mergedDeclarations00207(cssRules00207(cascadeCss), (s) => s.toLowerCase() === sel)));
  const toPx = (v) => (v.endsWith('rem') ? parseFloat(v) * 16 : parseFloat(v));
  assert.ok(
    clearanceValues.some((v) => /^\d/.test(v) && toPx(v) >= 32),
    `layout/main/body must carry at least 2rem (32px) bottom padding so end content clears the floating control, got ${JSON.stringify(clearanceValues)}`
  );
});

// 00207 AC3 horizontal clearance: the fixed bottom-right control occupies
// `right` + `width` of viewport space. `.constitution-layout` must reserve
// a right gutter at least that wide plus a visible clearance on desktop and
// mobile (the max-width:768px block must not shrink it). Parses rem/px and
// calc() lengths instead of matching a hardcoded string.
function splitTopLevel00207(value) {
  const parts = [];
  let current = '';
  let depth = 0;
  for (const ch of value.trim()) {
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (/\s/.test(ch) && depth === 0) {
      if (current) { parts.push(current); current = ''; }
    } else {
      current += ch;
    }
  }
  if (current) parts.push(current);
  return parts;
}

function lengthPx00207(raw) {
  if (typeof raw !== 'string') return null;
  let value = raw.trim().toLowerCase().replace(/\s*!important$/, '');
  if (!value) return null;
  if (/^calc\(/.test(value) && value.endsWith(')')) value = value.slice(5, -1).trim();
  value = value.replace(/(\d*\.?\d+)(px|rem|em)\b/g, (m, n, unit) => String(unit === 'px' ? Number(n) : Number(n) * 16));
  if (!/^[\d\s.+-]+$/.test(value)) return null;
  const tokens = value.match(/[+-]|\d*\.?\d+/g) || [];
  let total = 0;
  let sign = 1;
  let matched = false;
  for (const token of tokens) {
    if (token === '+') sign = 1;
    else if (token === '-') sign = -1;
    else {
      const n = Number(token);
      if (!Number.isFinite(n)) return null;
      total += sign * n;
      sign = 1;
      matched = true;
    }
  }
  return matched ? total : null;
}

function rightPaddingFromRuleBody00207(body) {
  let right = null;
  for (const part of body.split(';')) {
    const colon = part.indexOf(':');
    if (colon === -1) continue;
    const key = part.slice(0, colon).trim().toLowerCase();
    const value = part.slice(colon + 1).trim().toLowerCase().replace(/\s*!important$/, '');
    if (key === 'padding-right') right = value;
    else if (key === 'padding') {
      const parts = splitTopLevel00207(value);
      if (parts.length === 1) right = parts[0];
      else if (parts.length >= 2) right = parts[1];
    }
  }
  return right;
}

function isLayoutSelector00207(selector) {
  return selector.split(',').map((s) => s.trim().toLowerCase()).includes('.constitution-layout');
}

function mediaBlocks00207(cssText) {
  const blocks = [];
  const re = /@media\b/g;
  let match;
  while ((match = re.exec(cssText)) !== null) {
    const openAt = cssText.indexOf('{', match.index);
    if (openAt === -1) break;
    let depth = 0;
    let endAt = openAt;
    for (; endAt < cssText.length; endAt++) {
      if (cssText[endAt] === '{') depth++;
      else if (cssText[endAt] === '}' && --depth === 0) break;
    }
    if (depth !== 0) break;
    blocks.push({
      condition: cssText.slice(match.index + 6, openAt).trim(),
      body: cssText.slice(openAt + 1, endAt)
    });
    re.lastIndex = endAt + 1;
  }
  return blocks;
}

function isNarrowMedia00207(condition) {
  const match = condition.match(/max-width\s*:\s*(\d+(?:\.\d+)?)px/i);
  return Boolean(match) && Number(match[1]) <= 768;
}

function assertHorizontalClearance00207(page, globalCss, label) {
  const inlineCss = inlineStyle00207(page);
  const cascade = globalCss ? [globalCss, inlineCss] : [inlineCss];
  const cascadeCss = cascade.join('\n');
  const controls = findBackToTopControls00207(page);
  assert.equal(controls.length, 1, `${label}: page must contain exactly one back-to-top control for clearance calculation`);
  const [control] = controls;
  const classTokens = (control.attr('class') ?? '').split(/\s+/).filter(Boolean);
  const controlId = control.attr('id');
  const controlStyle = mergedDeclarations00207(cssRules00207(cascadeCss), (selector) => {
    const s = selector.toLowerCase();
    return (controlId && s.includes(`#${controlId.toLowerCase()}`))
      || classTokens.some((cls) => s.includes(`.${cls.toLowerCase()}`))
      || /(?:back|go)-to-top|to-top/.test(s);
  });
  const rightPx = lengthPx00207(controlStyle.right);
  const widthPx = lengthPx00207(controlStyle.width);
  assert.ok(rightPx !== null, `${label}: back-to-top control right offset must resolve to px, got ${JSON.stringify(controlStyle.right ?? null)}`);
  assert.ok(widthPx !== null, `${label}: back-to-top control width must resolve to px, got ${JSON.stringify(controlStyle.width ?? null)}`);
  const clearancePx = 16; // at least 1rem of visible clearance between content and control
  const requiredPx = rightPx + widthPx + clearancePx;

  // Base (desktop) effective right padding of .constitution-layout across the cascade.
  let baseRightValue = null;
  for (const cssText of cascade) {
    for (const rule of cssRules00207(cssText)) {
      if (!isLayoutSelector00207(rule.selector)) continue;
      const right = rightPaddingFromRuleBody00207(rule.body);
      if (right !== null) baseRightValue = right;
    }
  }
  const baseRightPx = lengthPx00207(baseRightValue);
  assert.ok(
    baseRightPx !== null,
    `${label}: .constitution-layout must declare a resolvable right padding gutter for the fixed control, got ${JSON.stringify(baseRightValue)}`
  );
  assert.ok(
    baseRightPx >= requiredPx,
    `${label}: .constitution-layout right padding ${baseRightPx}px must cover fixed control right ${rightPx}px + width ${widthPx}px + clearance ${clearancePx}px (required ${requiredPx}px)`
  );

  // Mobile: apply narrow max-width media overrides on top of the base gutter.
  let mobileRightValue = baseRightValue;
  for (const cssText of cascade) {
    for (const block of mediaBlocks00207(cssText)) {
      if (!isNarrowMedia00207(block.condition)) continue;
      for (const rule of cssRules00207(block.body)) {
        if (!isLayoutSelector00207(rule.selector)) continue;
        const right = rightPaddingFromRuleBody00207(rule.body);
        if (right !== null) mobileRightValue = right;
      }
    }
  }
  const mobileRightPx = lengthPx00207(mobileRightValue);
  assert.ok(
    mobileRightPx !== null,
    `${label}: mobile .constitution-layout right padding must resolve to px, got ${JSON.stringify(mobileRightValue)}`
  );
  assert.ok(
    mobileRightPx >= baseRightPx,
    `${label}: the mobile max-width media block must not reduce .constitution-layout right padding below the desktop gutter (desktop ${baseRightPx}px, mobile ${mobileRightPx}px)`
  );
  assert.ok(
    mobileRightPx >= requiredPx,
    `${label}: mobile .constitution-layout right padding ${mobileRightPx}px must cover fixed control right ${rightPx}px + width ${widthPx}px + clearance ${clearancePx}px (required ${requiredPx}px)`
  );
}

test('00207 AC3: reserved right gutter keeps the fixed control clear of layout content on desktop and mobile', (t) => {
  const globalCss = readRequired(cssPath, 'docs/assets/css/style.css (00207 AC3 gutter)');
  assertHorizontalClearance00207(
    readRequired(constitutionPagePath, 'docs/constitution.html (00207 AC3 gutter)'),
    globalCss,
    'committed docs/constitution.html'
  );

  const fixtureRoot = makeConstitutionFixture(t);
  const proc = runGeneratorOn(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit 0 on fixture: ${proc.stdout}${proc.stderr}`);
  assertHorizontalClearance00207(
    fs.readFileSync(path.join(fixtureRoot, 'docs', 'constitution.html'), 'utf8'),
    globalCss,
    'fixture docs/constitution.html'
  );
});

// ---------------------------------------------------------------------------
// 00207-task-2-test (AC4-AC6): go-to-top activation, visibility choice, and
// preservation of 00114/00198 anchor, link, and freshness contracts.
// Producer: scripts/build-site.cjs writeConstitutionPage() (fixture runs).
// Consumer: docs/index.html linking to docs/constitution.html and its
// relative back link to docs/index.html.
// ---------------------------------------------------------------------------

function inlineScripts00207Task2(page) {
  return [...page.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join('\n');
}

function controlStyle00207Task2(page, control, globalCss) {
  const classTokens = (control.attr('class') ?? '').split(/\s+/).filter(Boolean);
  const controlId = control.attr('id');
  const cascadeCss = `${globalCss}\n${inlineStyle00207(page)}`;
  return mergedDeclarations00207(cssRules00207(cascadeCss), (selector) => {
    const s = selector.toLowerCase();
    return (controlId && s.includes(`#${controlId.toLowerCase()}`))
      || classTokens.some((cls) => s.includes(`.${cls.toLowerCase()}`))
      || /(?:back|go)-to-top|to-top/.test(s);
  });
}

function htmlScrollBehavior00207Task2(cssTexts) {
  let value = null;
  for (const cssText of cssTexts) {
    for (const rule of cssRules00207(cssText)) {
      const selectors = rule.selector.split(',').map((s) => s.trim().toLowerCase());
      if (!selectors.includes('html')) continue;
      const decls = declarations00207(rule.body);
      if (decls['scroll-behavior']) value = decls['scroll-behavior'];
    }
  }
  return value;
}

function reducedMotionHtmlScrollBehavior00207Task2(cssTexts) {
  let value = null;
  for (const cssText of cssTexts) {
    let at = cssText.search(/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/);
    while (at !== -1) {
      const openAt = cssText.indexOf('{', at);
      if (openAt === -1) break;
      let depth = 0;
      let endAt = openAt;
      for (; endAt < cssText.length; endAt++) {
        if (cssText[endAt] === '{') depth++;
        else if (cssText[endAt] === '}' && --depth === 0) break;
      }
      const block = cssText.slice(openAt + 1, endAt);
      const htmlRule = block.match(/(?:^|,)\s*html\s*\{([^}]*)\}/);
      if (htmlRule) {
        const decls = declarations00207(htmlRule[1]);
        if (decls['scroll-behavior']) value = decls['scroll-behavior'];
      }
      at = cssText.slice(endAt + 1).search(/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/);
      if (at !== -1) at = endAt + 1 + at;
    }
  }
  return value;
}

function assertTopNavigation00207Task2(page, globalCss, label) {
  const controls = findBackToTopControls00207(page);
  assert.equal(controls.length, 1, `${label}: page must contain exactly one back-to-top control to activate, found ${controls.length}`);
  const [control] = controls;
  const scripts = inlineScripts00207Task2(page);
  if (control.tag === 'a') {
    assert.equal(
      control.attr('href'),
      '#top',
      `${label}: an <a> back-to-top control must target exactly "#top" so activation returns to the top of the page`
    );
  } else {
    assert.equal(control.tag, 'button', `${label}: back-to-top control must be an <a> or a <button>, got <${control.tag}>`);
    assert.ok(
      /scrollTo\s*\(\s*\{[^}]*\btop\s*:\s*0\b/.test(scripts)
        || /scrollTo\s*\(\s*0\s*,\s*0\s*\)/.test(scripts)
        || /scrollIntoView\s*\(/.test(scripts),
      `${label}: a <button> back-to-top control must scroll to the top (scrollTo top:0, scrollTo(0,0), or scrollIntoView) in an inline script`
    );
  }
  const cascade = [globalCss, inlineStyle00207(page)];
  const baseScrollBehavior = htmlScrollBehavior00207Task2(cascade);
  const scriptSmooth = /behavior\s*:\s*['"]smooth['"]/.test(scripts);
  const smoothUsed = baseScrollBehavior === 'smooth' || scriptSmooth;
  if (smoothUsed) {
    assert.equal(
      reducedMotionHtmlScrollBehavior00207Task2(cascade),
      'auto',
      `${label}: where smooth scrolling is used (effective html scroll-behavior=${JSON.stringify(baseScrollBehavior)}, scriptSmooth=${scriptSmooth}), @media (prefers-reduced-motion: reduce) must set html scroll-behavior to the exact fallback "auto"`
    );
    if (control.tag === 'button' && scriptSmooth) {
      assert.match(
        scripts,
        /matchMedia\(\s*['"]\(prefers-reduced-motion:\s*reduce\)['"]\s*\)/,
        `${label}: a button that smooth-scrolls via script must guard on matchMedia("(prefers-reduced-motion: reduce)")`
      );
    }
  } else {
    assert.ok(
      baseScrollBehavior === null || baseScrollBehavior === 'auto' || baseScrollBehavior === 'instant',
      `${label}: without smooth scrolling the exact fallback is instant top navigation (html scroll-behavior auto/instant or unset), got ${JSON.stringify(baseScrollBehavior)}`
    );
    assert.ok(!scriptSmooth, `${label}: without smooth scrolling no script may request behavior:"smooth"`);
  }
  return control;
}

test('00207 AC4: activating the go-to-top control returns to the top and smooth scrolling honors prefers-reduced-motion', (t) => {
  const globalCss = readRequired(cssPath, 'docs/assets/css/style.css (00207 AC4)');
  assertTopNavigation00207Task2(
    readRequired(constitutionPagePath, 'docs/constitution.html (00207 AC4)'),
    globalCss,
    'committed docs/constitution.html'
  );

  const fixtureRoot = makeConstitutionFixture(t);
  const fixturePage = path.join(fixtureRoot, 'docs', 'constitution.html');
  for (let attempt = 1; attempt <= 2; attempt++) {
    const proc = runGeneratorOn(fixtureRoot);
    assert.equal(proc.status, 0, `build ${attempt} must exit 0: ${proc.stdout}${proc.stderr}`);
    assertTopNavigation00207Task2(
      fs.readFileSync(fixturePage, 'utf8'),
      globalCss,
      `fixture build ${attempt} (repeated builds must keep exactly one working top navigation)`
    );
  }
});

function assertVisibilityChoice00207Task2(page, globalCss, generatorSource, label) {
  const controls = findBackToTopControls00207(page);
  assert.equal(controls.length, 1, `${label}: page must contain exactly one back-to-top control whose visibility is chosen, found ${controls.length}`);
  const [control] = controls;
  const style = controlStyle00207Task2(page, control, globalCss);
  const scripts = inlineScripts00207Task2(page);
  const classTokens = (control.attr('class') ?? '').split(/\s+/).filter(Boolean);
  const controlId = control.attr('id');
  const selectorRefs = [
    ...(controlId ? [`#${controlId}`, controlId] : []),
    ...classTokens.flatMap((cls) => [`.${cls}`, cls])
  ];
  const mentionsControl = selectorRefs.some((ref) => scripts.includes(ref));
  const hasScrollListener = /addEventListener\(\s*['"]scroll['"]/.test(scripts) || /\bonscroll\s*=/.test(scripts);
  const togglesVisibility = /classList\.(?:toggle|add|remove)\s*\(/.test(scripts)
    || /\.style\.(?:opacity|visibility|display)\s*=/.test(scripts);
  const thresholdChosen = hasScrollListener && mentionsControl && togglesVisibility;
  const hiddenInitially = style.opacity === '0' || style.visibility === 'hidden' || style.display === 'none';
  if (thresholdChosen) {
    assert.equal(
      hiddenInitially,
      true,
      `${label}: threshold behavior must hide the control at the top of the page (exact initial state opacity:"0", visibility:"hidden", or display:"none"), got opacity=${JSON.stringify(style.opacity ?? null)} visibility=${JSON.stringify(style.visibility ?? null)} display=${JSON.stringify(style.display ?? null)}`
    );
    assert.match(
      scripts,
      /scrollY|scrollTop|pageYOffset/,
      `${label}: threshold behavior must show the control based on the current scroll position (scrollY/scrollTop/pageYOffset)`
    );
  } else {
    assert.equal(
      hiddenInitially,
      false,
      `${label}: the always-visible branch must keep the control visible (exact fallback: not opacity:"0", not visibility:"hidden", not display:"none"), got opacity=${JSON.stringify(style.opacity ?? null)} visibility=${JSON.stringify(style.visibility ?? null)} display=${JSON.stringify(style.display ?? null)}`
    );
    assert.equal(style.position, 'fixed', `${label}: the always-visible control must stay fixed in view, got position=${JSON.stringify(style.position ?? null)}`);
    const surfaces = {
      'scripts/build-site.cjs': generatorSource,
      'docs/constitution.html': page,
      'docs/assets/css/style.css': globalCss
    };
    const documentationPatterns = [
      /(?:back-to-top|Back to top)[\s\S]{0,240}always[-\s]visible/i,
      /always[-\s]visible[\s\S]{0,240}(?:back-to-top|Back to top)/i,
      /no\s+scroll[-\s]?threshold/i,
      /without\s+(?:a\s+)?scroll[-\s]?threshold/i
    ];
    const documentedIn = Object.entries(surfaces)
      .filter(([, text]) => documentationPatterns.some((re) => re.test(text)))
      .map(([name]) => name);
    assert.ok(
      documentedIn.length > 0,
      `${label}: the always-visible choice must be documented in scripts/build-site.cjs, docs/constitution.html, or docs/assets/css/style.css (for example "back-to-top: always visible, no scroll threshold"); found no such documentation`
    );
  }
}

test('00207 AC5: back-to-top visibility is either threshold-hidden-then-shown or always visible with the choice documented', (t) => {
  const globalCss = readRequired(cssPath, 'docs/assets/css/style.css (00207 AC5)');
  const generatorSource = readRequired(generatorPath, 'scripts/build-site.cjs (00207 AC5 producer)');
  assertVisibilityChoice00207Task2(
    readRequired(constitutionPagePath, 'docs/constitution.html (00207 AC5)'),
    globalCss,
    generatorSource,
    'committed docs/constitution.html'
  );

  const fixtureRoot = makeConstitutionFixture(t);
  const fixturePage = path.join(fixtureRoot, 'docs', 'constitution.html');
  const proc = runGeneratorOn(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit 0 on the fixture tree: ${proc.stdout}${proc.stderr}`);
  assertVisibilityChoice00207Task2(
    fs.readFileSync(fixturePage, 'utf8'),
    globalCss,
    generatorSource,
    'fixture docs/constitution.html (producer writeConstitutionPage)'
  );
});

test('00207 AC6: left-menu anchors resolve exactly to heading ids in order and the back-to-main-page link stays relative', () => {
  const page = readRequired(constitutionPagePath, 'docs/constitution.html (00207 AC6 anchors)');
  const fragments = sidebarLinks00207(page).map((href) => href.replace(/^#/, ''));
  const headingIds = [...page.matchAll(/<h[1-6][^>]*\bid\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)]
    .map((m) => m[1] ?? m[2]);
  assert.ok(fragments.length > 0, 'left menu must contain topic anchor links (00198 AC3 preserved)');
  assert.equal(new Set(headingIds).size, headingIds.length, 'heading ids must stay unique so no anchor is duplicated (00198 AC3 preserved)');
  assert.deepEqual(
    fragments,
    headingIds,
    'every left-menu topic link must resolve to an existing heading id, in heading order, with none broken, dropped, or reordered (00114/00198 preserved)'
  );

  const backHref = relativeAnchorHref(page, docsDir, indexPath);
  assert.equal(
    backHref,
    './index.html',
    'constitution page back-to-main-page link must stay the exact relative fallback "./index.html" (00114 AC2/00198 AC4 preserved)'
  );
  const forwardHref = relativeAnchorHref(
    readRequired(indexPath, 'docs/index.html (00207 AC6 consumer)'),
    docsDir,
    constitutionPagePath
  );
  assert.equal(
    forwardHref,
    './constitution.html',
    'docs/index.html consumer link must stay the exact relative fallback "./constitution.html" (00114 AC2/00198 AC4 preserved)'
  );
});

test('00207 AC6: committed constitution page is byte-for-byte fresh across repeated generator builds without duplicating the go-to-top control', (t) => {
  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-site-constitution-freshness-00207-'));
  t.after(() => fs.rmSync(fixtureRoot, { recursive: true, force: true }));
  const specsDir = path.join(fixtureRoot, '.sdw', 'specs');
  fs.mkdirSync(path.join(specsDir, 'constitution'), { recursive: true });
  fs.mkdirSync(path.join(fixtureRoot, 'skills'), { recursive: true });
  for (const dirName of skillsOnDisk()) {
    const targetDir = path.join(fixtureRoot, 'skills', dirName);
    fs.mkdirSync(targetDir, { recursive: true });
    fs.copyFileSync(path.join(skillsDir, dirName, 'SKILL.md'), path.join(targetDir, 'SKILL.md'));
  }
  fs.mkdirSync(path.join(fixtureRoot, 'docs'), { recursive: true });
  fs.copyFileSync(indexPath, path.join(fixtureRoot, 'docs', 'index.html'));
  fs.copyFileSync(packageJsonPath, path.join(fixtureRoot, 'package.json'));
  fs.copyFileSync(constitutionPath, path.join(specsDir, 'constitution.md'));
  for (const name of fs.readdirSync(constitutionAreasDir).filter((n) => /^area-.*\.md$/.test(n)).sort()) {
    fs.copyFileSync(path.join(constitutionAreasDir, name), path.join(specsDir, 'constitution', name));
  }
  const committed = fs.readFileSync(constitutionPagePath);
  const fixturePage = path.join(fixtureRoot, 'docs', 'constitution.html');
  for (let attempt = 1; attempt <= 2; attempt++) {
    const proc = runGeneratorOn(fixtureRoot);
    assert.equal(proc.status, 0, `build ${attempt} must exit 0 on the current sources: ${proc.stdout}${proc.stderr}`);
    const fresh = fs.readFileSync(fixturePage);
    assert.ok(
      fresh.equals(committed),
      `build ${attempt}: fresh docs/constitution.html must equal the committed page byte-for-byte (00114 AC3/00198 AC6 freshness preserved; regenerate with node scripts/build-site.cjs, never hand-edit)`
    );
    const freshText = fresh.toString('utf8');
    assert.equal(
      findBackToTopControls00207(freshText).length,
      1,
      `build ${attempt}: repeated builds must not duplicate the go-to-top control after a successful build`
    );
    const fragments = sidebarLinks00207(freshText).map((href) => href.replace(/^#/, ''));
    const headingIds = [...freshText.matchAll(/<h[1-6][^>]*\bid\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)]
      .map((m) => m[1] ?? m[2]);
    assert.deepEqual(fragments, headingIds, `build ${attempt}: every topic link must still resolve to a heading id in order`);
  }
});

// ---------------------------------------------------------------------------
// 00207-task-3-test (AC7-AC8): regeneration from constitution sources with
// no hand edits and no new runtime npm dependencies, plus the suite-coverage
// guard AC8 requires. Producer: scripts/build-site.cjs writeConstitutionPage()
// via runGeneratorOn() on a fixture copy of the current real sources.
// Consumer: the committed docs/constitution.html byte stream.
// ---------------------------------------------------------------------------

test('00207 AC7: generator regenerates docs/constitution.html from current constitution sources without hand edits and adds no new runtime dependencies', (t) => {
  const fixtureRoot = makeConstitutionFixture(t);
  const specsDir = path.join(fixtureRoot, '.sdw', 'specs');
  // Replace the seeded fixture sources with exactly the current real sources,
  // so a fresh build must reproduce the committed page byte-for-byte.
  for (const name of fs.readdirSync(path.join(specsDir, 'constitution'))) {
    fs.rmSync(path.join(specsDir, 'constitution', name));
  }
  fs.copyFileSync(constitutionPath, path.join(specsDir, 'constitution.md'));
  for (const name of fs.readdirSync(constitutionAreasDir).filter((n) => /^area-.*\.md$/.test(n)).sort()) {
    fs.copyFileSync(path.join(constitutionAreasDir, name), path.join(specsDir, 'constitution', name));
  }
  const committed = fs.readFileSync(constitutionPagePath);
  const fixturePage = path.join(fixtureRoot, 'docs', 'constitution.html');
  for (let attempt = 1; attempt <= 2; attempt++) {
    const proc = runGeneratorOn(fixtureRoot);
    assert.equal(proc.status, 0, `build ${attempt} must exit 0 on the current sources: ${proc.stdout}${proc.stderr}`);
    assert.ok(
      fs.readFileSync(fixturePage).equals(committed),
      `build ${attempt}: regenerated docs/constitution.html must equal the committed page byte-for-byte (regenerate with node scripts/build-site.cjs from the constitution sources, never hand-edit)`
    );
  }

  // Source-mutation propagation: a token added only to the fixture source
  // copy must appear after regeneration and the page must differ from the
  // committed bytes, proving the page comes from the sources at build time.
  const token = '00207-ac7-regeneration-token';
  fs.appendFileSync(path.join(specsDir, 'constitution.md'), `\nRegeneration probe ${token}.\n`, 'utf8');
  const mutated = runGeneratorOn(fixtureRoot);
  assert.equal(mutated.status, 0, `generator must exit 0 after the source mutation: ${mutated.stdout}${mutated.stderr}`);
  const regenerated = fs.readFileSync(fixturePage, 'utf8');
  assert.ok(regenerated.includes(token), 'regenerated page must render the mutated fixture source token exactly (build-time generation from constitution sources)');
  assert.ok(!fs.readFileSync(fixturePage).equals(committed), 'regenerated page must differ from the committed bytes after a source change (no stale committed copy)');

  // No new runtime npm dependencies: the exact fallback is empty/absent
  // dependency maps in package.json and a stdlib-only generator.
  const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  assert.deepEqual(pkg.dependencies ?? {}, {}, 'package.json runtime dependencies must stay exactly {} (AC7: no new runtime npm dependencies)');
  assert.deepEqual(pkg.optionalDependencies ?? {}, {}, 'package.json optional runtime dependencies must stay exactly {} (AC7)');
  assert.deepEqual(pkg.peerDependencies ?? {}, {}, 'package.json peer runtime dependencies must stay exactly {} (AC7)');
  const fixturePkg = JSON.parse(fs.readFileSync(path.join(fixtureRoot, 'package.json'), 'utf8'));
  assert.deepEqual(fixturePkg.dependencies ?? {}, {}, 'a generator run must not add runtime dependencies to package.json (AC7)');
  const { builtinModules } = require('node:module');
  const builtins = new Set(builtinModules.map((name) => name.replace(/^node:/, '')));
  const generatorSource = fs.readFileSync(generatorPath, 'utf8');
  for (const required of [...generatorSource.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1])) {
    assert.ok(builtins.has(required.replace(/^node:/, '')), `generator must use Node stdlib only and add no runtime npm dependency; found non-stdlib require: ${required}`);
  }
  // The generated page itself must pull in no external runtime asset.
  assert.doesNotMatch(regenerated, /<script\b[^>]*\bsrc\s*=/i, 'generated constitution page must load no external script asset (AC7)');
  assert.doesNotMatch(regenerated, /<link\b[^>]*\bhref\s*=\s*["']https?:\/\//i, 'generated constitution page must load no external stylesheet asset (AC7)');
  assert.doesNotMatch(regenerated, /@import\b/i, 'generated constitution page must contain no @import runtime asset load (AC7)');
});

test('00207 AC8: site suites cover the sticky menu constraints and the go-to-top presence, positioning, label, and top-navigation behavior', () => {
  const siteSuite = fs.readFileSync(__filename, 'utf8');
  const interactionsSuite = fs.readFileSync(path.join(repoRoot, 'tests', 'sdw_site_interactions.test.cjs'), 'utf8');
  const combined = `${siteSuite}\n${interactionsSuite}`;
  const facets = [
    [/test\('00207 AC1:[^']*\bpinned\b[^']*sticky-safe/, 'sticky pinning under a sticky-safe overflow cascade (00207 AC1)'],
    [/test\('00207 AC2:[^']*height-bounded with internal scrolling/, 'viewport-height bound with internal scrolling (00207 AC2)'],
    [/test\('00207 AC3:[^']*exactly one keyboard-focusable[^']*accessible label/, 'go-to-top presence and accessible label (00207 AC3)'],
    [/test\('00207 AC3:[^']*fixed bottom-right/, 'go-to-top fixed bottom-right positioning (00207 AC3)'],
    [/test\('00207 AC4:[^']*returns to the top/, 'go-to-top top-navigation behavior (00207 AC4)'],
    [/test\('00207 AC4\/AC6:[^']*#top/, 'go-to-top #top consumer check in the interactions suite (00207 AC4/AC6)']
  ];
  for (const [pattern, label] of facets) {
    assert.match(combined, pattern, `the site suites must include a test covering ${label}`);
  }
});

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_host_agents_website_sync.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00110 (issue #148, RETRO-004): host AGENTS.md adds the website/docs
// sync and island regeneration rule. Host-only scope: no product skill
// change. The named outside producers/consumers are scripts/build-site.cjs
// (generator), docs/index.html (regenerated island), and the site tests
// (tests/sdw_site.test.cjs, tests/sdw_site_interactions.test.cjs).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');
const agentsPath = path.join(repoRoot, 'AGENTS.md');
const generatorRel = 'scripts/build-site.cjs';
const generatorPath = path.join(repoRoot, generatorRel);
const siteTestRels = ['tests/sdw_site.test.cjs', 'tests/sdw_site_interactions.test.cjs'];

// Exact command the host rule must name; impl must use this string, not a paraphrase.
const EXACT_REGEN_COMMAND = 'node scripts/build-site.cjs';

function readAgents(label) {
  assert.ok(fs.existsSync(agentsPath), `${label}: AGENTS.md must exist at repo root`);
  return fs.readFileSync(agentsPath, 'utf8');
}

// Slice one `## <n>.` section up to the next `## <n+1>.` heading (or EOF).
function section(text, num, label) {
  const startRe = new RegExp(`^## ${num}\\.`, 'm');
  const start = text.search(startRe);
  assert.ok(start !== -1, `${label}: AGENTS.md must keep its ## ${num}. section heading`);
  const rest = text.slice(start + 1);
  const endMatch = rest.match(/^## \d+\./m);
  const end = endMatch ? start + 1 + endMatch.index : text.length;
  return text.slice(start, end);
}

function assertWebsiteSyncRule(sectionText, label) {
  assert.ok(
    sectionText.includes('docs/index.html'),
    `${label}: must name docs/index.html (website copy/island surface)`
  );
  assert.ok(
    sectionText.includes(EXACT_REGEN_COMMAND),
    `${label}: must name the exact regeneration command "${EXACT_REGEN_COMMAND}"`
  );
  assert.match(sectionText, /island/i, `${label}: must describe regenerating the skills-data island`);
  assert.match(sectionText, /regenerat/i, `${label}: must instruct regenerating the island, not hand-editing it`);
  assert.match(
    sectionText,
    /site tests|sdw_site\.test\.cjs|sdw_site_interactions\.test\.cjs/i,
    `${label}: must instruct running the site tests after regeneration`
  );
}

test('AC1: AGENTS.md section 7 (Development Lifecycle Sync) gains the website sync bullet', () => {
  const s7 = section(readAgents('AC1 section 7'), 7, 'AC1 section 7');
  assertWebsiteSyncRule(s7, 'AC1 section 7');
  // Trigger: the bullet applies when skills/docs/claims change.
  assert.match(s7, /\bskills\b/i, 'AC1 section 7: sync trigger must cover skills changes');
  assert.match(
    s7,
    /claims?|copy|prose|hero|FAQ/i,
    'AC1 section 7: sync trigger must cover docs/claims (copy) changes, not only skill cards'
  );
  assert.match(
    s7,
    /update|sync|keep[^.]{0,40}in sync/i,
    'AC1 section 7: must instruct updating/syncing docs/index.html copy'
  );
});

test('AC1: AGENTS.md section 8 (PR Checklist) gains the same website sync step', () => {
  const s8 = section(readAgents('AC1 section 8'), 8, 'AC1 section 8');
  assertWebsiteSyncRule(s8, 'AC1 section 8');
});

test('AC1: a website mention outside sections 7/8 does not satisfy the rule (section-local pin)', () => {
  const text = readAgents('AC1 section-local');
  const s7 = section(text, 7, 'AC1 section 7');
  const s8 = section(text, 8, 'AC1 section 8');
  // Exact expected fallback for each required section: the exact command string.
  assert.strictEqual(s7.includes(EXACT_REGEN_COMMAND), true, `section 7 must itself contain "${EXACT_REGEN_COMMAND}"`);
  assert.strictEqual(s8.includes(EXACT_REGEN_COMMAND), true, `section 8 must itself contain "${EXACT_REGEN_COMMAND}"`);
  // A lone docs/index.html mention without the regeneration command must fail:
  // both tokens are required in the same section (checked by the two lines above
  // against the real file; this guards against a future partial edit passing).
  assert.ok(
    !(s7.includes('docs/index.html') && !s7.includes(EXACT_REGEN_COMMAND)),
    'section 7: docs/index.html without the regeneration command is an incomplete rule'
  );
  assert.ok(
    !(s8.includes('docs/index.html') && !s8.includes(EXACT_REGEN_COMMAND)),
    'section 8: docs/index.html without the regeneration command is an incomplete rule'
  );
});

test('AC1: the named producer and site tests exist so the host command is real', async (t) => {
  assert.ok(fs.existsSync(generatorPath), `${generatorRel} (named producer) must exist`);
  for (const rel of siteTestRels) {
    assert.ok(fs.existsSync(path.join(repoRoot, rel)), `${rel} (named site test) must exist`);
  }
  const s7 = section(readAgents('AC1 producer'), 7, 'AC1 section 7');
  assert.ok(
    s7.includes(generatorRel),
    `AC1 section 7: must point at the real generator ${generatorRel}, not an invented path`
  );

  const checkWatchVerifyWorkflow = (skillMd, protocolMd) => {
    const errors = [];
    const combined = `${skillMd}\n${protocolMd}`;
    if (!/read-only/i.test(combined)) errors.push('missing read-only watcher workflow');
    if (!/sdw-monitor\b/.test(combined) || !/--until\s+run_finished\b/.test(combined)) {
      errors.push('missing event waiting (sdw-monitor --until run_finished)');
    }
    if (!/\/tmp\//.test(combined) || !/git\s+archive\b/.test(combined)) {
      errors.push('missing isolated /tmp git archive verification');
    }
    if (!/trap\s+['"]?rm\s+-rf\b/i.test(skillMd) || !/cleanup|clean up|removed/i.test(combined)) {
      errors.push('missing cleanup instruction');
    }
    if (!/issue\s+create\b/.test(combined) || !/validat/i.test(combined)) {
      errors.push('missing validated issue filing');
    }
    if (!/companion/i.test(skillMd) || !/sdw-batch\s+--loop\b/.test(skillMd)) {
      errors.push('missing sdw-batch --loop companion relationship');
    }
    if (/not a shipped product skill/i.test(skillMd) || /repository-local/i.test(skillMd)) {
      errors.push('still describes itself as repository-local / not shipped');
    }
    return errors;
  };

  await t.test('00456 AC2: sdw-watch-verify documents the read-only watcher workflow and sdw-batch --loop companion', () => {
    const watchSkillPath = path.join(skillsDir, 'sdw-watch-verify', 'SKILL.md');
    const watchProtocolPath = path.join(skillsDir, 'sdw-watch-verify', 'references', 'watch_verify_protocol.md');
    const skillMd = readRequired(watchSkillPath, 'skills/sdw-watch-verify/SKILL.md (00456 AC2)');
    const protocolMd = readRequired(watchProtocolPath, 'skills/sdw-watch-verify/references/watch_verify_protocol.md (00456 AC2)');
    assert.deepEqual(checkWatchVerifyWorkflow(skillMd, protocolMd), [], 'watch-verify workflow contract must be satisfied');
    assert.match(protocolMd, /sdw-batch\s+--loop\b/, 'watch_verify_protocol.md must state the sdw-batch --loop companion relationship');
  });

  await t.test('00456 NS2: omitting sdw-batch --loop companion or cleanup instruction fails skill-content validation', () => {
    const watchSkillPath = path.join(skillsDir, 'sdw-watch-verify', 'SKILL.md');
    const watchProtocolPath = path.join(skillsDir, 'sdw-watch-verify', 'references', 'watch_verify_protocol.md');
    const skillMd = readRequired(watchSkillPath, 'skills/sdw-watch-verify/SKILL.md (00456 NS2)');
    const protocolMd = readRequired(watchProtocolPath, 'skills/sdw-watch-verify/references/watch_verify_protocol.md (00456 NS2)');

    const withoutCompanion = skillMd.replace(/sdw-batch\s+--loop/gi, 'sdw-batch');
    assert.deepEqual(
      checkWatchVerifyWorkflow(withoutCompanion, protocolMd),
      ['missing sdw-batch --loop companion relationship'],
      'omitting sdw-batch --loop must fail with exact companion error'
    );

    const withoutCleanup = skillMd.replace(/trap\s+['"]?rm\s+-rf[^\n]*/gi, '# cleanup omitted');
    assert.deepEqual(
      checkWatchVerifyWorkflow(withoutCleanup, protocolMd),
      ['missing cleanup instruction'],
      'omitting trap rm -rf cleanup must fail with exact cleanup error'
    );
  });
});

test('AC1: section 7 keeps its existing lifecycle sync mandates (no replacement)', () => {
  const s7 = section(readAgents('AC1 section 7 regression'), 7, 'AC1 section 7');
  for (const token of ['README.md', 'FEATURES.md', 'GLOSSARY.md', '.sdw/directory-structure.md']) {
    assert.ok(s7.includes(token), `AC1 section 7: existing sync mandate for ${token} must be preserved`);
  }
});
}
