#!/usr/bin/env node
'use strict';

// Regenerate the drift-prone regions of docs/index.html: the skills catalog
// cards, the embedded skill-text data island, and the footer version.
// Node 22 CommonJS, standard library only. CI never bumps the version; it
// only stamps package.json's version and verifies the match.

const fs = require('fs');
const path = require('path');

const GROUPS = [
  ['Foundation', ['sdw-router', 'sdw-rules']],
  ['Spec and config', ['sdw-spec', 'sdw-config', 'sdw-doctor', 'sdw-project']],
  ['Orchestration', ['sdw-run', 'sdw-batch', 'sdw-retro']],
  ['Quality', ['sdw-code-review', 'sdw-fixer', 'sdw-security-checks']],
  ['Delivery', ['sdw-ship-pr', 'sdw-changelog']],
  ['Knowledge', ['sdw-memory']]
];
const GROUP_ORDER = new Map(GROUPS.map(([group], index) => [group, index]));
const GROUP_BY_SKILL = new Map();
for (const [group, skills] of GROUPS) {
  for (const skill of skills) GROUP_BY_SKILL.set(skill, group);
}

const CATALOG_BEGIN = '<!-- BEGIN GENERATED: skills catalog -->';
const CATALOG_END = '<!-- END GENERATED: skills catalog -->';
const DATA_BEGIN = '<!-- BEGIN GENERATED: skills data -->';
const DATA_END = '<!-- END GENERATED: skills data -->';
const VERSION_BEGIN = '<!-- BEGIN GENERATED: footer version -->';
const VERSION_END = '<!-- END GENERATED: footer version -->';

function fail(message) {
  console.error(`build-site: error: ${message}`);
  process.exit(1);
}

function parseRootArg(argv) {
  let root = null;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--root') {
      if (!argv[i + 1]) fail('--root requires a path argument');
      root = argv[++i];
    } else if (arg.startsWith('--root=')) {
      root = arg.slice('--root='.length);
    } else if (arg.startsWith('--')) {
      fail(`unknown argument: ${arg}`);
    } else if (!root) {
      root = arg;
    } else {
      fail(`unexpected argument: ${arg}`);
    }
  }
  return root ? path.resolve(root) : path.resolve(__dirname, '..');
}

function stripQuotes(value) {
  const trimmed = value.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  }
  if (trimmed.length >= 2 && trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replace(/''/g, "'");
  }
  return trimmed;
}

function parseFrontmatter(text, dirName) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) fail(`skill "${dirName}": SKILL.md is missing YAML frontmatter`);
  const block = match[1].replace(/\r\n?/g, '\n');
  const lines = block.split('\n');

  function scalar(key) {
    const index = lines.findIndex((line) => new RegExp(`^${key}:\\s*(.*)$`).test(line));
    if (index === -1) return null;
    const rest = lines[index].match(new RegExp(`^${key}:\\s*(.*)$`))[1].trim();
    if (rest.startsWith('>') || rest.startsWith('|')) {
      const parts = [];
      for (let i = index + 1; i < lines.length; i++) {
        const line = lines[i];
        if (/^[ \t]/.test(line)) {
          if (line.trim()) parts.push(line.trim());
        } else if (line.trim() === '') {
          continue;
        } else {
          break;
        }
      }
      return parts.join(' ').replace(/\s+/g, ' ').trim();
    }
    return stripQuotes(rest);
  }

  function invocations() {
    const index = lines.findIndex((line) => /^invocation_names:\s*(.*)$/.test(line));
    if (index === -1) return [];
    const rest = lines[index].match(/^invocation_names:\s*(.*)$/)[1].trim();
    if (rest.startsWith('[')) {
      return rest.replace(/^\[|\]$/g, '').split(',').map((item) => stripQuotes(item)).filter(Boolean);
    }
    const items = [];
    for (let i = index + 1; i < lines.length; i++) {
      const item = lines[i].match(/^[ \t]+-[ \t]+(.+)$/) || lines[i].match(/^\s*-[ \t]+(.+)$/);
      if (item) {
        items.push(stripQuotes(item[1]));
      } else if (lines[i].trim() === '') {
        continue;
      } else {
        break;
      }
    }
    return items;
  }

  return { name: scalar('name'), description: scalar('description'), invocations: invocations() };
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cardHtml(skill) {
  const chips = skill.invocations
    .map((invocation) => `        <span class="invocation-chip">${escapeHtml(invocation)}</span>`)
    .join('\n');
  const relPath = `skills/${skill.dir}/SKILL.md`;
  return [
    `    <article class="skill-card" data-name="${escapeHtml(skill.name)}" data-group="${escapeHtml(skill.group)}">`,
    '      <div class="skill-card-top">',
    `        <h3 class="skill-name">${escapeHtml(skill.name)}</h3>`,
    `        <span class="group-badge">${escapeHtml(skill.group)}</span>`,
    '      </div>',
    `      <p class="skill-desc">${escapeHtml(skill.description)}</p>`,
    '      <div class="invocation-chips" aria-label="Invocation names">',
    chips,
    '      </div>',
    `      <button type="button" class="view-skill-btn" data-skill="${escapeHtml(skill.name)}" data-path="${escapeHtml(relPath)}">View skill <span aria-hidden="true">&rarr;</span></button>`,
    '    </article>'
  ].join('\n');
}

function replaceCatalog(html, cards) {
  const inner = `${CATALOG_BEGIN}\n${cards}\n${CATALOG_END}`;
  const pair = /<!-- BEGIN GENERATED: skills catalog -->[\s\S]*?<!-- END GENERATED: skills catalog -->/;
  if (pair.test(html)) return html.replace(pair, () => inner);

  const genericPair = /<!-- BEGIN GENERATED: skills -->[\s\S]*?<!-- END GENERATED: skills -->/;
  if (genericPair.test(html)) return html.replace(genericPair, () => inner);

  const marker = html.match(/<!--(?:\s*generated:skills|\s*BUILD-SITE:SKILLS|\s*skills-catalog|\s*BEGIN GENERATED:[^>]*skills[^>]*)\s*-->/i);
  if (marker && marker.index !== undefined) {
    const start = marker.index;
    const rest = html.slice(start);
    const boundary = rest.search(/<footer\b|<\/body>/i);
    const end = boundary === -1 ? html.length : start + boundary;
    return `${html.slice(0, start)}${inner}\n${html.slice(end)}`;
  }

  if (/<\/body>/i.test(html)) {
    return html.replace(/<\/body>/i, () => `${inner}\n</body>`);
  }
  return `${html}\n${inner}\n`;
}

function replaceDataIsland(html, skillsByName) {
  const json = JSON.stringify(skillsByName, null, 2).replace(/</g, '\\u003c');
  const scriptBlock = `<script type="application/json" id="skills-data">\n${json}\n</script>`;
  const scriptRe = /(<script[^>]*\bid=["']skills-data["'][^>]*>)[\s\S]*?(<\/script>)/i;
  if (scriptRe.test(html)) {
    return html.replace(scriptRe, (whole, open, close) => `${open}\n${json}\n${close}`);
  }
  const pair = /<!-- BEGIN GENERATED: skills data -->[\s\S]*?<!-- END GENERATED: skills data -->/;
  if (pair.test(html)) {
    return html.replace(pair, () => `${DATA_BEGIN}\n${scriptBlock}\n${DATA_END}`);
  }
  const block = `${DATA_BEGIN}\n${scriptBlock}\n${DATA_END}`;
  if (/<\/body>/i.test(html)) {
    return html.replace(/<\/body>/i, () => `${block}\n</body>`);
  }
  return `${html}\n${block}\n`;
}

function replaceFooterVersion(html, version) {
  const label = `v${version}`;
  const span = /(<span[^>]*\bid=["']site-version["'][^>]*>)[^<]*(<\/span>)/;
  if (span.test(html)) {
    return html.replace(span, (whole, open, close) => `${open}${escapeHtml(label)}${close}`);
  }
  const pair = /<!-- BEGIN GENERATED: footer version -->[\s\S]*?<!-- END GENERATED: footer version -->/;
  if (pair.test(html)) {
    return html.replace(pair, () => `${VERSION_BEGIN}${escapeHtml(label)}${VERSION_END}`);
  }
  const stamped = `<span id="site-version">${escapeHtml(label)}</span>`;
  if (/<\/footer>/i.test(html)) {
    return html.replace(/<\/footer>/i, () => `${stamped}\n</footer>`);
  }
  if (/<\/body>/i.test(html)) {
    return html.replace(/<\/body>/i, () => `${stamped}\n</body>`);
  }
  return `${html}\n${stamped}\n`;
}

function main() {
  const root = parseRootArg(process.argv.slice(2));
  const skillsDir = path.join(root, 'skills');
  const indexPath = path.join(root, 'docs', 'index.html');
  const packagePath = path.join(root, 'package.json');

  if (!fs.existsSync(skillsDir)) fail(`skills directory not found at ${skillsDir}`);
  if (!fs.existsSync(indexPath)) fail(`docs/index.html not found at ${indexPath}`);
  if (!fs.existsSync(packagePath)) fail(`package.json not found at ${packagePath}`);

  let version;
  try {
    version = JSON.parse(fs.readFileSync(packagePath, 'utf8')).version;
  } catch (err) {
    fail(`package.json: cannot read version (${err.message})`);
  }
  if (!version) fail('package.json: missing version field');

  const dirs = fs.readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  if (dirs.length === 0) fail('skills/: no skill folders found');

  const skills = [];
  for (const dirName of dirs) {
    const skillPath = path.join(skillsDir, dirName, 'SKILL.md');
    if (!fs.existsSync(skillPath)) fail(`skill "${dirName}": missing SKILL.md`);
    const text = fs.readFileSync(skillPath, 'utf8');
    const fm = parseFrontmatter(text, dirName);
    const label = fm.name || dirName;
    if (!fm.name) fail(`skill "${dirName}": missing frontmatter field "name"`);
    if (!fm.description) fail(`skill "${label}": missing frontmatter field "description"`);
    if (!fm.invocations || fm.invocations.length === 0) {
      fail(`skill "${label}": missing frontmatter field "invocation_names"`);
    }
    const group = GROUP_BY_SKILL.get(fm.name);
    if (!group) fail(`skill "${label}": no catalog group assignment`);
    skills.push({
      dir: dirName,
      name: fm.name,
      description: fm.description,
      invocations: fm.invocations,
      group,
      text
    });
  }

  skills.sort((a, b) => {
    const byGroup = GROUP_ORDER.get(a.group) - GROUP_ORDER.get(b.group);
    if (byGroup !== 0) return byGroup;
    return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
  });

  const skillsByName = {};
  for (const skill of [...skills].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    skillsByName[skill.name] = skill.text;
  }

  let html = fs.readFileSync(indexPath, 'utf8');
  html = html.replace(
    /(<strong[^>]*\bid=["']visible-skills-count["'][^>]*>)[^<]*(<\/strong>)/,
    (whole, open, close) => `${open}${skills.length}${close}`
  );
  html = replaceCatalog(html, skills.map(cardHtml).join('\n'));
  html = replaceDataIsland(html, skillsByName);
  html = replaceFooterVersion(html, version);

  fs.writeFileSync(indexPath, html, 'utf8');
  console.log(`build-site: generated ${skills.length} skill cards across ${GROUPS.length} groups; stamped version ${version} in docs/index.html`);
}

main();
