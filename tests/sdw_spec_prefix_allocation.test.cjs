'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const { createNewSpec, importRemoteSpec, deriveScmPrefix } = require('../skills/sdw-spec/scripts/spec_creator.cjs');
const {
  readIndex,
  writeIndex,
  parseSpecFilename,
  DuplicatePrefixCollisionError
} = require('../skills/sdw-spec/scripts/spec_index.cjs');
const { isSpecFilename } = require('../skills/sdw-spec/scripts/validate_spec.cjs');
const { syncIndex } = require('../skills/sdw-spec/scripts/spec_sync.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');

function setupWorkspace() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-spec-prefix-allocation-'));
  const sdwDir = path.join(tmpDir, '.sdw');
  const specsDir = path.join(sdwDir, 'specs');
  const stateDir = path.join(sdwDir, 'state');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    scoreMin: 8
  }, null, 2), 'utf8');
  return { tmpDir, specsDir, stateDir };
}

function scmProvider(source, overrides = {}) {
  return {
    async fetchWorkItem(id) {
      const itemId = String(id);
      return {
        id: itemId,
        title: overrides.title || `${source} item ${itemId}`,
        description: overrides.description || `Description for ${source} item ${itemId}.`,
        acceptanceCriteria: overrides.acceptanceCriteria || [`The system shall handle ${source} item ${itemId}.`],
        source,
        url: source === 'github'
          ? `https://github.com/org/repo/issues/${itemId}`
          : `https://dev.azure.com/org/project/_workitems/edit/${itemId}`,
        state: 'open',
        tags: [],
        ...overrides
      };
    },
    async queryWorkItems() {
      return [];
    }
  };
}

function writeSpecFixture(specsDir, filename, options) {
  let content = canonicalSpec({
    id: options.id,
    slug: options.slug || filename.replace(/\.md$/, ''),
    title: options.title || 'Spec fixture',
    source: options.source || 'local',
    status: options.status || 'draft',
    priority: options.priority,
    acs: options.acs || ['The system shall satisfy the fixture.'],
    specDate: '2026-12-24'
  });
  if (options.sourceIssue !== undefined) {
    content = content.replace(/^(source: .+)$/m, `$1\nsourceIssue: ${options.sourceIssue}`);
  }
  const fullPath = path.join(specsDir, filename);
  fs.writeFileSync(fullPath, content, 'utf8');
  return fullPath;
}

function specFiles(specsDir) {
  return fs.readdirSync(specsDir)
    .filter((f) => f.endsWith('.md') && f !== 'index.specs.md')
    .sort();
}

test('AC1: concurrent clone imports of different issues allocate deterministic distinct prefixes and merge cleanly', async () => {
  const cloneA = setupWorkspace();
  const cloneB = setupWorkspace();
  const cloneC = setupWorkspace();
  try {
    const baseContent = canonicalSpec({
      id: null,
      slug: '00001-base-spec',
      title: 'Base spec',
      source: 'local',
      status: 'draft',
      acs: ['The system shall keep a shared base specification.'],
      specDate: '2026-12-01'
    });
    for (const clone of [cloneA, cloneB, cloneC]) {
      fs.writeFileSync(path.join(clone.specsDir, '00001-base-spec.md'), baseContent, 'utf8');
      syncIndex({ root: clone.tmpDir });
    }

    const importedA = await importRemoteSpec({
      root: cloneA.tmpDir,
      provider: 'github',
      id: '90',
      scmProvider: scmProvider('github')
    });
    const importedB = await importRemoteSpec({
      root: cloneB.tmpDir,
      provider: 'github',
      id: '93',
      scmProvider: scmProvider('github')
    });
    const importedC = await importRemoteSpec({
      root: cloneC.tmpDir,
      provider: 'github',
      id: '90',
      scmProvider: scmProvider('github')
    });

    assert.equal(importedA.prefix, deriveScmPrefix('github', '90'));
    assert.equal(importedB.prefix, deriveScmPrefix('github', '93'));
    assert.notEqual(importedA.prefix, importedB.prefix, 'different issues from the same base get different prefixes');
    assert.notEqual(path.basename(importedA.filePath), path.basename(importedB.filePath));
    assert.equal(importedC.prefix, importedA.prefix, 'the same issue derives the same prefix on every clone');
    assert.equal(path.basename(importedC.filePath), path.basename(importedA.filePath));

    // Simulate one clone merging the other clone's independently imported file
    // while its own index only tracks the base and its own import.
    fs.copyFileSync(importedB.filePath, path.join(cloneA.specsDir, path.basename(importedB.filePath)));
    const merged = syncIndex({ root: cloneA.tmpDir });
    const slugs = merged.entries.map((entry) => entry.slug).sort();
    assert.equal(merged.entries.length, 3, 'base plus both independently imported issues');
    assert.deepEqual(slugs, [
      '00001-base-spec',
      importedA.slug,
      importedB.slug
    ].sort());
    assert.ok(merged.entries.some((entry) => entry.prefix === '00090'));
    assert.ok(merged.entries.some((entry) => entry.prefix === '00093'));
  } finally {
    for (const clone of [cloneA, cloneB, cloneC]) {
      fs.rmSync(clone.tmpDir, { recursive: true, force: true });
    }
  }
});

test('AC2: importing the same SCM item twice reuses one specification keyed by (source, sourceIssue)', async () => {
  const workspace = setupWorkspace();
  const cloneA = setupWorkspace();
  const cloneB = setupWorkspace();
  const legacy = setupWorkspace();
  try {
    const first = await importRemoteSpec({
      root: workspace.tmpDir,
      provider: 'github',
      id: '90',
      scmProvider: scmProvider('github')
    });
    assert.equal(specFiles(workspace.specsDir).length, 1);
    assert.equal(readIndex({ root: workspace.tmpDir }).entries.length, 1);

    await assert.rejects(
      () => importRemoteSpec({
        root: workspace.tmpDir,
        provider: 'github',
        id: '90',
        scmProvider: scmProvider('github')
      }),
      /already exists on disk.*Overwrite rejected without --force/
    );
    assert.equal(specFiles(workspace.specsDir).length, 1, 'refused duplicate creates no second file');
    assert.equal(readIndex({ root: workspace.tmpDir }).entries.length, 1, 'refused duplicate creates no second row');

    const forced = await importRemoteSpec({
      root: workspace.tmpDir,
      provider: 'github',
      id: '90',
      scmProvider: scmProvider('github'),
      force: true
    });
    assert.equal(forced.filePath, first.filePath, '--force reuses the existing specification file');
    assert.equal(forced.slug, first.slug);
    assert.equal(specFiles(workspace.specsDir).length, 1, '--force does not allocate a second file');
    assert.equal(readIndex({ root: workspace.tmpDir }).entries.length, 1, '--force keeps one registry row');

    const cloneFirst = await importRemoteSpec({
      root: cloneA.tmpDir,
      provider: 'github',
      id: '90',
      scmProvider: scmProvider('github')
    });
    const cloneSecond = await importRemoteSpec({
      root: cloneB.tmpDir,
      provider: 'github',
      id: '90',
      scmProvider: scmProvider('github')
    });
    assert.equal(cloneFirst.slug, cloneSecond.slug, 'same item converges to one slug on both clones');
    assert.equal(cloneFirst.prefix, cloneSecond.prefix);

    fs.copyFileSync(cloneFirst.filePath, path.join(cloneB.specsDir, path.basename(cloneFirst.filePath)));
    syncIndex({ root: cloneB.tmpDir });
    const mergedFiles = specFiles(cloneB.specsDir).filter((file) => file.includes('-us-90-'));
    assert.equal(mergedFiles.length, 1, 'two clones importing the same item converge to one file');
    const mergedRows = readIndex({ root: cloneB.tmpDir }).entries.filter((entry) => entry.slug.includes('-us-90-'));
    assert.equal(mergedRows.length, 1, 'two clones importing the same item converge to one registry row');

    // Identity is keyed by (source, sourceIssue), not prefix or a differing id.
    writeSpecFixture(legacy.specsDir, '00123-us-90-legacy.md', {
      id: '999',
      slug: '00123-us-90-legacy',
      title: 'Legacy issue 90',
      source: 'github',
      sourceIssue: 90
    });
    await assert.rejects(
      () => importRemoteSpec({
        root: legacy.tmpDir,
        provider: 'github',
        id: '90',
        scmProvider: scmProvider('github')
      }),
      /already exists on disk.*Overwrite rejected without --force/
    );
  } finally {
    for (const ws of [workspace, cloneA, cloneB, legacy]) {
      fs.rmSync(ws.tmpDir, { recursive: true, force: true });
    }
  }
});

test('AC3: local specs keep sequential prefixes while skipping on-disk derived SCM prefixes', async () => {
  const derivedFirst = setupWorkspace();
  const localFirst = setupWorkspace();
  const highDerived = setupWorkspace();
  try {
    const scm1 = await importRemoteSpec({
      root: derivedFirst.tmpDir,
      provider: 'github',
      id: '1',
      scmProvider: scmProvider('github')
    });
    assert.equal(scm1.prefix, '00001');
    const localA = createNewSpec('Local after derived one', { root: derivedFirst.tmpDir });
    assert.equal(localA.prefix, '00002', 'local allocation skips the prefix used by the derived SCM spec');
    const localB = createNewSpec('Local after derived two', { root: derivedFirst.tmpDir });
    assert.equal(localB.prefix, '00003');

    const localBase = createNewSpec('Local base', { root: localFirst.tmpDir });
    assert.equal(localBase.prefix, '00001');
    const scm2 = await importRemoteSpec({
      root: localFirst.tmpDir,
      provider: 'github',
      id: '2',
      scmProvider: scmProvider('github')
    });
    assert.equal(scm2.prefix, '00002');
    const localNext = createNewSpec('Local skips derived two', { root: localFirst.tmpDir });
    assert.equal(localNext.prefix, '00003', 'local allocation skips the derived prefix 00002');

    const scmHigh = await importRemoteSpec({
      root: highDerived.tmpDir,
      provider: 'github',
      id: '90',
      scmProvider: scmProvider('github')
    });
    assert.equal(scmHigh.prefix, '00090');
    const localLow = createNewSpec('Local keeps its own sequence', { root: highDerived.tmpDir });
    assert.equal(localLow.prefix, '00001', 'a high derived SCM prefix does not push the local counter');
  } finally {
    for (const workspace of [derivedFirst, localFirst, highDerived]) {
      fs.rmSync(workspace.tmpDir, { recursive: true, force: true });
    }
  }
});

test('AC4: wider provider ids and cross-provider equal numeric ids stay distinct without registry row merging', async () => {
  const wide = setupWorkspace();
  const crossProvider = setupWorkspace();
  try {
    const wideGithub = await importRemoteSpec({
      root: wide.tmpDir,
      provider: 'github',
      id: '123456',
      scmProvider: scmProvider('github')
    });
    assert.equal(wideGithub.prefix, '123456');
    assert.ok(wideGithub.prefix.length > 5);
    assert.ok(isSpecFilename(path.basename(wideGithub.filePath)));
    assert.equal(parseSpecFilename(path.basename(wideGithub.filePath)).prefix, '123456');

    const wideAdo = await importRemoteSpec({
      root: wide.tmpDir,
      provider: 'ado',
      id: '123456',
      scmProvider: scmProvider('azure-devops')
    });
    assert.ok(wideAdo.prefix.length > 5);
    assert.notEqual(wideAdo.prefix, wideGithub.prefix);
    assert.ok(isSpecFilename(path.basename(wideAdo.filePath)));
    const wideSync = syncIndex({ root: wide.tmpDir });
    assert.equal(wideSync.entries.length, 2, 'both widened-prefix specs are indexed');
    assert.deepEqual(wideSync.entries.map((entry) => entry.prefix).sort(), [wideGithub.prefix, wideAdo.prefix].sort());

    // Negative scenario: local 00090, GitHub #90, and ADO #90 coexist.
    writeSpecFixture(crossProvider.specsDir, '00090-local-spec.md', {
      id: null,
      slug: '00090-local-spec',
      title: 'Local 90',
      source: 'local'
    });
    syncIndex({ root: crossProvider.tmpDir });
    const github90 = await importRemoteSpec({
      root: crossProvider.tmpDir,
      provider: 'github',
      id: '90',
      scmProvider: scmProvider('github', { title: 'Shared title' })
    });
    const ado90 = await importRemoteSpec({
      root: crossProvider.tmpDir,
      provider: 'ado',
      id: '90',
      scmProvider: scmProvider('azure-devops', { title: 'Shared title' })
    });
    assert.notEqual(github90.prefix, ado90.prefix, 'equal numeric ids from different providers do not share a prefix');
    assert.equal(github90.prefix, '00090');
    assert.equal(ado90.prefix, deriveScmPrefix('azure-devops', '90'));
    assert.notEqual(github90.filePath, ado90.filePath);
    assert.notEqual(github90.slug, ado90.slug);

    const synced = syncIndex({ root: crossProvider.tmpDir });
    assert.equal(synced.entries.length, 3, 'local + GitHub + ADO coexist as three distinct rows');
    const slugs = new Set(synced.entries.map((entry) => entry.slug));
    assert.equal(slugs.size, 3);
    assert.ok(slugs.has('00090-local-spec'));
    assert.ok(slugs.has(github90.slug));
    assert.ok(slugs.has(ado90.slug));
  } finally {
    for (const workspace of [wide, crossProvider]) {
      fs.rmSync(workspace.tmpDir, { recursive: true, force: true });
    }
  }
});

test('AC5: delivered specs stay unchanged and duplicate-prefix collisions fail closed with a named error', async () => {
  const delivered = setupWorkspace();
  const collision = setupWorkspace();
  const importCollision = setupWorkspace();
  try {
    const deliveredPath = writeSpecFixture(delivered.specsDir, '00123-us-90-delivered.md', {
      id: '90',
      slug: '00123-us-90-delivered',
      title: 'Delivered issue 90',
      source: 'github',
      sourceIssue: 90,
      priority: 'high'
    });
    const deliveredContent = fs.readFileSync(deliveredPath, 'utf8');
    writeIndex([{
      prefix: '00123',
      slug: '00123-us-90-delivered',
      title: 'Delivered issue 90',
      status: 'completed',
      priority: 'high',
      source: 'github',
      specDate: '2026-12-01',
      validation: 'PASS',
      archivalDate: null
    }], { root: delivered.tmpDir });

    syncIndex({ root: delivered.tmpDir });
    const importedNew = await importRemoteSpec({
      root: delivered.tmpDir,
      provider: 'github',
      id: '300',
      scmProvider: scmProvider('github')
    });
    assert.ok(fs.existsSync(deliveredPath), 'existing delivered filename is unchanged');
    assert.equal(fs.readFileSync(deliveredPath, 'utf8'), deliveredContent, 'existing delivered content is unchanged');
    const rows = readIndex({ root: delivered.tmpDir }).entries;
    const deliveredRow = rows.find((entry) => entry.slug === '00123-us-90-delivered');
    assert.ok(deliveredRow, 'existing delivered registry row is preserved');
    assert.equal(deliveredRow.prefix, '00123');
    assert.equal(deliveredRow.status, 'completed');
    assert.equal(deliveredRow.priority, 'high');
    assert.ok(rows.some((entry) => entry.slug === importedNew.slug));

    // Pre-existing duplicate-prefix collision between two different SCM identities.
    writeSpecFixture(collision.specsDir, '00123-us-90-first.md', {
      id: '90',
      slug: '00123-us-90-first',
      title: 'First colliding spec',
      source: 'github',
      sourceIssue: 90
    });
    writeSpecFixture(collision.specsDir, '00123-us-93-second.md', {
      id: '93',
      slug: '00123-us-93-second',
      title: 'Second colliding spec',
      source: 'github',
      sourceIssue: 93
    });
    const indexPath = path.join(collision.specsDir, 'index.specs.md');
    assert.equal(fs.existsSync(indexPath), false);

    assert.throws(
      () => syncIndex({ root: collision.tmpDir }),
      (err) => {
        assert.ok(err instanceof DuplicatePrefixCollisionError, 'sync throws the named collision error');
        assert.equal(err.name, 'DuplicatePrefixCollisionError');
        assert.match(err.message, /00123-us-90-first\.md/, 'error names the first conflicting file');
        assert.match(err.message, /00123-us-93-second\.md/, 'error names the second conflicting file');
        return true;
      }
    );
    assert.equal(fs.existsSync(indexPath), false, 'failed sync writes no merged registry row');

    await assert.rejects(
      () => importRemoteSpec({
        root: collision.tmpDir,
        provider: 'github',
        id: '300',
        scmProvider: scmProvider('github')
      }),
      (err) => {
        assert.ok(err instanceof DuplicatePrefixCollisionError, 'import throws the named collision error');
        assert.match(err.message, /00123-us-90-first\.md/);
        assert.match(err.message, /00123-us-93-second\.md/);
        return true;
      }
    );

    // A new import whose derived prefix collides with an existing different SCM
    // identity fails closed naming both the existing file and the intended file.
    writeSpecFixture(importCollision.specsDir, '00077-us-77-existing.md', {
      id: '77',
      slug: '00077-us-77-existing',
      title: 'Existing issue 77',
      source: 'github',
      sourceIssue: 77
    });
    writeSpecFixture(importCollision.specsDir, '00090-us-99-colliding.md', {
      id: '99',
      slug: '00090-us-99-colliding',
      title: 'Colliding issue 99',
      source: 'github',
      sourceIssue: 99
    });
    await assert.rejects(
      () => importRemoteSpec({
        root: importCollision.tmpDir,
        provider: 'github',
        id: '90',
        scmProvider: scmProvider('github')
      }),
      (err) => {
        assert.ok(err instanceof DuplicatePrefixCollisionError);
        assert.match(err.message, /00090-us-99-colliding\.md/);
        assert.match(err.message, /00090-us-90-/);
        return true;
      }
    );
    assert.equal(specFiles(importCollision.specsDir).filter((f) => f.startsWith('00090-us-90')).length, 0);
  } finally {
    for (const workspace of [delivered, collision, importCollision]) {
      fs.rmSync(workspace.tmpDir, { recursive: true, force: true });
    }
  }
});

test('Step 4: widened derived prefixes resolve in sdw-run paths and sdw-ship-pr lookups', () => {
  const workspace = setupWorkspace();
  try {
    const slug = '123456-us-123456-wide-feature';
    const filePath = writeSpecFixture(workspace.specsDir, `${slug}.md`, {
      id: '123456',
      slug,
      title: 'Wide Feature',
      source: 'github',
      sourceIssue: 123456
    });
    const resolved = sdwRun.resolveSpecPath(slug, workspace.tmpDir, { specsDir: workspace.specsDir });
    assert.equal(path.resolve(resolved), path.resolve(filePath));

    assert.equal(sdwShipPr.getSpecTitle(workspace.tmpDir, slug), 'Wide Feature');
    const link = sdwShipPr.resolveIssueLink(workspace.tmpDir, slug);
    assert.equal(link.provider, 'github');
    assert.equal(link.keyword, 'Closes #123456');

    const artifactDir = path.join(workspace.stateDir, slug, 'run-1');
    fs.mkdirSync(artifactDir, { recursive: true });
    fs.writeFileSync(path.join(artifactDir, 'step-1.md'), 'artifact', 'utf8');
    fs.writeFileSync(path.join(workspace.stateDir, `${slug}.gate-record.json`), '{}', 'utf8');
    const artifacts = sdwShipPr.collectStateArtifacts(
      workspace.tmpDir,
      { specSlug: slug, runId: 'run-1', config: { stateDir: '{projectRoot}/.sdw/state' } },
      { stateDir: '{projectRoot}/.sdw/state' }
    );
    assert.ok(artifacts.includes(`.sdw/state/${slug}/run-1/step-1.md`), 'widened-slug run artifact is collected');
    assert.ok(artifacts.includes(`.sdw/state/${slug}.gate-record.json`), 'widened-slug gate record is collected');
  } finally {
    fs.rmSync(workspace.tmpDir, { recursive: true, force: true });
  }
});
