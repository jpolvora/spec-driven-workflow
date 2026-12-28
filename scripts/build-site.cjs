#!/usr/bin/env node
'use strict';

// Regenerate the drift-prone regions of docs/index.html: the skills catalog
// cards, the embedded skill-text data island, and the footer version.
// Node 22.20+ CommonJS, standard library only. CI never bumps the version; it
// only stamps package.json's version and verifies the match.

const fs = require('fs');
const path = require('path');

const GROUPS = [
  ['Foundation', ['sdw-router', 'sdw-rules']],
  ['Spec and config', ['sdw-spec', 'sdw-config', 'sdw-doctor', 'sdw-project']],
  ['Orchestration', ['sdw-run', 'sdw-batch', 'sdw-retro', 'sdw-monitor', 'sdw-watch-verify', 'sdw-yolo']],
  ['Quality', ['sdw-code-review', 'sdw-fixer', 'sdw-security-checks', 'sdw-verify']],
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

// Inline Markdown subset used by the constitution sources, flattened to
// escaped text per physical line: links, code spans, and emphasis become
// their text. Pipes are preserved here; they separate cells only in genuine
// table rows, which splitTableRow splits before calling inlineText per cell.
// Block structure (headings, lists, tables, paragraphs) is preserved by
// markdownToHtml below.
function inlineText(value) {
  const text = String(value)
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\\([|\\`])/g, '$1');
  return escapeHtml(text);
}

// Splits one genuine table row on separator pipes only: a pipe escaped as
// \| or inside a code span stays in its cell (inlineText renders it as a
// literal |), while every other unescaped pipe separates cells.
function splitTableRow(line) {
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

function isTableSeparator(line) {
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function isTableStart(lines, index) {
  return lines[index].includes('|')
    && index + 1 < lines.length
    && isTableSeparator(lines[index + 1]);
}

function inlinePlainText(value) {
  const text = String(value)
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\\([|\\`])/g, '$1');
  return text.replace(/\s+/g, ' ').trim();
}

function slugifyHeading(text) {
  const slug = String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug;
}

function markdownToHtml(markdown, usedIds, topics) {
  if (!(usedIds instanceof Set)) usedIds = new Set();
  const topicList = Array.isArray(topics) ? topics : null;
  const lines = String(markdown).replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  const headingRe = /^(#{1,6})\s+(.*)$/;
  const fenceRe = /^(`{3,}|~{3,})/;
  const hrRe = /^([-*_]\s*){3,}$/;
  const ulRe = /^[-*+]\s+(.*)$/;
  const olRe = /^\d+[.)]\s+(.*)$/;

  function isBlockStart(index) {
    const trimmed = lines[index].trim();
    if (!trimmed || trimmed.startsWith('<!--')) return true;
    return headingRe.test(trimmed) || fenceRe.test(trimmed) || hrRe.test(trimmed)
      || ulRe.test(trimmed) || olRe.test(trimmed) || trimmed.startsWith('>')
      || isTableStart(lines, index);
  }

  for (let i = 0; i < lines.length;) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }
    if (trimmed.startsWith('<!--')) {
      while (i < lines.length && !lines[i].includes('-->')) i++;
      i++;
      continue;
    }
    const fence = trimmed.match(fenceRe);
    if (fence) {
      const marker = fence[1][0];
      const body = [];
      i++;
      while (i < lines.length && !new RegExp(`^\\${marker}{3,}`).test(lines[i].trim())) {
        body.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      out.push(`<pre><code>${escapeHtml(body.join('\n'))}</code></pre>`);
      continue;
    }
    const heading = trimmed.match(headingRe);
    if (heading) {
      const level = heading[1].length;
      const rawText = heading[2].trim();
      const plain = inlinePlainText(rawText);
      let baseId = slugifyHeading(plain);
      if (!baseId) baseId = 'section';
      let id = baseId;
      let suffix = 2;
      while (usedIds.has(id)) {
        id = `${baseId}-${suffix}`;
        suffix++;
      }
      usedIds.add(id);
      out.push(`<h${level} id="${escapeHtml(id)}">${inlineText(rawText)}</h${level}>`);
      if (topicList && plain && level <= 2) {
        topicList.push({ text: plain, id, level });
      }
      i++;
      continue;
    }
    if (hrRe.test(trimmed)) {
      out.push('<hr>');
      i++;
      continue;
    }
    if (isTableStart(lines, i)) {
      const header = splitTableRow(trimmed);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      const head = `<thead><tr>${header.map((cell) => `<th>${inlineText(cell)}</th>`).join('')}</tr></thead>`;
      const body = `<tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${inlineText(cell)}</td>`).join('')}</tr>`).join('')}</tbody>`;
      out.push(`<table>\n${head}\n${body}\n</table>`);
      continue;
    }
    if (trimmed.startsWith('>')) {
      const parts = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        parts.push(inlineText(lines[i].trim().replace(/^>\s?/, '')));
        i++;
      }
      out.push(`<blockquote><p>${parts.join(' ')}</p></blockquote>`);
      continue;
    }
    const ulItem = trimmed.match(ulRe);
    const olItem = trimmed.match(olRe);
    if (ulItem || olItem) {
      const tag = ulItem ? 'ul' : 'ol';
      const itemRe = ulItem ? ulRe : olRe;
      const items = [];
      while (i < lines.length) {
        const first = lines[i].trim().match(itemRe);
        if (!first) break;
        const parts = [inlineText(first[1])];
        i++;
        while (i < lines.length && lines[i].trim() && !isBlockStart(i)) {
          parts.push(inlineText(lines[i].trim()));
          i++;
        }
        items.push(`<li>${parts.join(' ')}</li>`);
      }
      out.push(`<${tag}>\n${items.join('\n')}\n</${tag}>`);
      continue;
    }
    const parts = [];
    while (i < lines.length && lines[i].trim() && !isBlockStart(i)) {
      parts.push(inlineText(lines[i].trim()));
      i++;
    }
    if (parts.length > 0) out.push(`<p>${parts.join(' ')}</p>`);
  }
  return out.join('\n');
}

function writeConstitutionPage(root) {
  const specsDir = path.join(root, '.sdw', 'specs');
  const mainPath = path.join(specsDir, 'constitution.md');
  const areasDir = path.join(specsDir, 'constitution');
  const pagePath = path.join(root, 'docs', 'constitution.html');
  if (!fs.existsSync(mainPath)) {
    if (fs.existsSync(pagePath)) fs.unlinkSync(pagePath);
    return false;
  }
  const sourcePaths = [mainPath];
  if (fs.existsSync(areasDir) && fs.statSync(areasDir).isDirectory()) {
    for (const name of fs.readdirSync(areasDir).filter((entry) => /^area-.*\.md$/.test(entry)).sort()) {
      sourcePaths.push(path.join(areasDir, name));
    }
  }
  const usedIds = new Set();
  const topics = [];
  const body = sourcePaths.map((sourcePath) => markdownToHtml(fs.readFileSync(sourcePath, 'utf8'), usedIds, topics)).join('\n');
  const groups = [];
  let currentGroup = null;
  for (const topic of topics) {
    if (topic.level === 1) {
      currentGroup = { topic, subtopics: [] };
      groups.push(currentGroup);
    } else if (currentGroup) {
      currentGroup.subtopics.push(topic);
    } else {
      groups.push({ topic, subtopics: [] });
    }
  }
  const navItems = groups
    .map((group) => {
      const topicId = escapeHtml(group.topic.id);
      const topicText = escapeHtml(group.topic.text);
      if (group.subtopics.length === 0) {
        return [
          `      <div class="toc-group" data-toc-group="${topicId}">`,
          '        <div class="toc-topic-row toc-topic-row--leaf">',
          '          <span class="toc-toggle-spacer" aria-hidden="true"></span>',
          `          <a class="toc-topic" href="#${topicId}">${topicText}</a>`,
          '        </div>',
          '      </div>'
        ].join('\n');
      }
      const subtopics = group.subtopics
        .map((subtopic) => `            <a class="toc-subtopic" href="#${escapeHtml(subtopic.id)}">${escapeHtml(subtopic.text)}</a>`)
        .join('\n');
      return [
        `      <div class="toc-group" data-toc-group="${topicId}">`,
        '        <div class="toc-topic-row">',
        `          <button type="button" class="toc-toggle" aria-expanded="true" aria-controls="sub-${topicId}" aria-label="Toggle subtopics for ${topicText}">&minus;</button>`,
        `          <a class="toc-topic" href="#${topicId}">${topicText}</a>`,
        '        </div>',
        `        <div class="toc-subtopics" id="sub-${topicId}">`,
        subtopics,
        '        </div>',
        '      </div>'
      ].join('\n');
    })
    .join('\n');
  const tocScript = `<script>
(function () {
  'use strict';
  var groups = Array.prototype.slice.call(document.querySelectorAll('.toc-group'));
  function setExpanded(group, expanded) {
    var btn = group.querySelector('.toc-toggle');
    var sub = group.querySelector('.toc-subtopics');
    if (!btn || !sub) return;
    sub.hidden = !expanded;
    btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    btn.textContent = expanded ? '\\u2212' : '+';
  }
  function isExpanded(group) {
    var btn = group.querySelector('.toc-toggle');
    return !!btn && btn.getAttribute('aria-expanded') === 'true';
  }
  function groupForHash(hash) {
    if (!hash) return null;
    for (var i = 0; i < groups.length; i++) {
      var links = groups[i].querySelectorAll('a[href^="#"]');
      for (var j = 0; j < links.length; j++) {
        if (links[j].getAttribute('href') === hash) return groups[i];
      }
    }
    return null;
  }
  function expandGroupForHash(hash) {
    var group = groupForHash(hash);
    if (group) setExpanded(group, true);
    return group;
  }
  groups.forEach(function (group) {
    var btn = group.querySelector('.toc-toggle');
    if (btn) {
      btn.addEventListener('click', function () {
        setExpanded(group, !isExpanded(group));
      });
    }
    group.querySelectorAll('.toc-topic, .toc-subtopic').forEach(function (link) {
      link.addEventListener('click', function () {
        setExpanded(group, true);
      });
    });
  });
  var hashGroup = groupForHash(window.location.hash);
  var firstGroup = null;
  for (var k = 0; k < groups.length; k++) {
    if (groups[k].querySelector('.toc-toggle')) { firstGroup = groups[k]; break; }
  }
  groups.forEach(function (group) {
    setExpanded(group, hashGroup ? group === hashGroup : group === firstGroup);
  });
  window.addEventListener('hashchange', function () {
    expandGroupForHash(window.location.hash);
  });
})();
</script>`;
  const page = [
    '<!DOCTYPE html>',
    '<html lang="en-US">',
    '<head>',
    '  <meta charset="UTF-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0">',
    '  <title>Product Constitution — Spec-Driven Workflow</title>',
    '  <link rel="stylesheet" href="assets/css/style.css">',
    '  <style>',
    '    html, body { overflow-x: clip; }',
    '    .constitution-layout { display: grid; grid-template-columns: 260px 1fr; gap: 2rem; max-width: var(--content-width, 1120px); margin: 0 auto; padding: 2rem 1rem 4rem; padding-right: calc(2.75rem + 2rem); }',
    '    .constitution-sidebar { position: sticky; top: 1rem; align-self: start; max-height: calc(100vh - 2rem); overflow-y: auto; }',
    '    .constitution-sidebar nav a { display: block; margin: 0.25rem 0; }',
    '    .constitution-sidebar nav a { text-decoration: none; }',
    '    .toc-group { margin-bottom: 0.55rem; }',
    '    .toc-topic-row { display: flex; align-items: center; gap: 0.4rem; }',
    '    .toc-toggle { width: 1.25rem; height: 1.25rem; flex: 0 0 1.25rem; display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--border-default, #94a3b8); border-radius: var(--radius-xs, 4px); background: var(--bg-card, transparent); color: var(--text-main, #f8fafc); font-size: 0.85rem; line-height: 1; cursor: pointer; padding: 0; }',
    '    .toc-toggle:hover { border-color: var(--border-hover, #38bdf8); }',
    '    .toc-toggle:focus-visible { outline: 2px solid var(--border-focus, #38bdf8); }',
    '    .toc-toggle-spacer { width: 1.25rem; height: 1.25rem; flex: 0 0 1.25rem; }',
    '    .toc-topic { font-size: 0.92rem; font-weight: 600; line-height: 1.3; color: var(--text-heading, #ffffff); }',
    '    .toc-topic:hover { color: var(--accent-cyan, #38bdf8); }',
    '    .toc-subtopics { margin: 0.15rem 0 0.4rem 0.6rem; padding-left: 0.4rem; border-left: 1px solid var(--border-subtle, rgba(255,255,255,0.08)); }',
    '    .toc-subtopics[hidden] { display: none; }',
    '    .toc-subtopic { font-size: 0.78rem; font-weight: 400; line-height: 1.35; color: var(--text-muted, #94a3b8); padding: 0.15rem 0 0.15rem 0.6rem; }',
    '    .toc-subtopics .toc-subtopic { display: block; margin: 0; }',
    '    .back-to-top { position: fixed; bottom: 1rem; right: 1rem; display: flex; align-items: center; justify-content: center; width: 2.75rem; height: 2.75rem; border-radius: 9999px; border: 1px solid var(--border-default, #94a3b8); background: var(--bg-body, #0f172a); color: var(--text-main, #f8fafc); text-decoration: none; font-size: 1.25rem; line-height: 1; z-index: 1000; }',
    '    main { min-width: 0; }',
    '    table { border-collapse: collapse; width: 100%; margin: 1rem 0; }',
    '    th, td { border: 1px solid var(--border-default, #94a3b8); padding: 0.4rem 0.6rem; text-align: left; vertical-align: top; }',
    '    pre { overflow-x: auto; padding: 1rem; }',
    '    @media (max-width: 768px) { .constitution-layout { grid-template-columns: 1fr; } .constitution-sidebar { position: static; max-height: none; overflow-y: visible; } }',
    '  </style>',
    '</head>',
    '<body>',
    '<div class="constitution-layout">',
    '  <aside class="constitution-sidebar">',
    '    <nav aria-label="Constitution topics">',
    navItems,
    '    </nav>',
    '  </aside>',
    '  <main>',
    '    <p><a href="./index.html">Back to main page</a></p>',
    body,
    '    <p><a href="./index.html">Back to main page</a></p>',
    '  </main>',
    '</div>',
    '<a class="back-to-top" href="#top" aria-label="Back to top">&uarr;</a>',
    tocScript,
    '</body>',
    '</html>',
    ''
  ].join('\n');
  fs.writeFileSync(pagePath, page, 'utf8');
  return true;
}

function replaceCatalog(html, cards) {
  const inner = `${CATALOG_BEGIN}\n${cards}\n${CATALOG_END}`;
  const pair = /<!-- BEGIN GENERATED: skills catalog -->[\s\S]*?<!-- END GENERATED: skills catalog -->/;
  if (pair.test(html)) return html.replace(pair, () => inner);
  fail('docs/index.html: missing skills catalog generated markers');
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
  fail('docs/index.html: missing skills data generated markers or skills-data script');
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
  fail('docs/index.html: missing footer version generated markers or site-version span');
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
  if (writeConstitutionPage(root)) {
    console.log('build-site: generated docs/constitution.html from constitution sources');
  }
}

main();
