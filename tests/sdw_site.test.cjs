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

// Group map from the spec Generator contract (Notes).
const SKILL_GROUPS = {
  Foundation: ['sdw-router', 'sdw-rules'],
  'Spec and config': ['sdw-spec', 'sdw-config', 'sdw-doctor', 'sdw-project'],
  Orchestration: ['sdw-run', 'sdw-batch', 'sdw-retro'],
  Quality: ['sdw-code-review', 'sdw-fixer', 'sdw-security-checks'],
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
  assert.match(hero, /8\/10|configurable/i, 'hero proof tag must name the 8/10 default gate (configurable)');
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
  assert.match(hero, /15\s+skills/i, 'metrics strip must carry the 15-skills stat');
  assert.match(hero, /8\/10/, 'metrics strip must carry the conformance gate stat (8/10)');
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
  assert.match(stepsSection, /gate|8\/10|threshold|scoreMin|fail/i, 'steps section must state gate outcomes for the scored gate');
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

test('AC8: committed catalog cards carry every skill frontmatter name, description, invocation, and group', () => {
  const html = readRequired(indexPath, 'docs/index.html (AC8 catalog)');
  const onDisk = skillsOnDisk();
  assert.equal(onDisk.length, 15, `repo must ship 15 skills, found ${onDisk.length}: ${onDisk.join(', ')}`);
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
