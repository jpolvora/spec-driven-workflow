'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const { initIndex, readIndex, writeIndex, listIndex, archiveSpec, updateSpecStatus } = require('../skills/sdw-spec/scripts/spec_index.cjs');
const { getNextPrefix, createNewSpec, createSpecRevision, importRemoteSpec, toEarsCriterion } = require('../skills/sdw-spec/scripts/spec_creator.cjs');
const { validate, validateFile, parseSpecFilename, isSpecFilename } = require('../skills/sdw-spec/scripts/validate_spec.cjs');
const { syncIndex } = require('../skills/sdw-spec/scripts/spec_sync.cjs');
const { ScmProvider, createScmProvider } = require('../skills/sdw-spec/scripts/scm_provider_contract.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');

// Spec 027: wire the deterministic judge stub for unattended runs past Step 4.
require('./fixtures/judge_env.cjs').installJudgeEnv();

function setupTestWorkspace() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-spec-test-'));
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

  return { tmpDir, sdwDir, specsDir, stateDir };
}

test('AC1, AC3 & AC4: Index Bootstrapping & Preservation Gate', () => {
  const { tmpDir, specsDir } = setupTestWorkspace();
  try {
    // Populate dummy spec 001
    fs.writeFileSync(path.join(specsDir, '00001-feature-alpha.md'), canonicalSpec({
      id: null,
      slug: '00001-feature-alpha',
      title: 'Feature Alpha',
      source: 'local',
      status: 'draft',
      specDate: '2026-10-19',
      acs: ['The system shall provide feature alpha.'],
    }), 'utf8');

    // AC3: initIndex bootstraps index.specs.md
    const entries = initIndex({ root: tmpDir });
    assert.equal(entries.length, 1);
    assert.equal(entries[0].prefix, '00001');
    assert.equal(entries[0].slug, '00001-feature-alpha');
    assert.equal(entries[0].status, 'pending');
    assert.equal(entries[0].validation, 'PASS');

    const indexPath = path.join(specsDir, 'index.specs.md');
    assert.ok(fs.existsSync(indexPath), 'index.specs.md was created on disk');

    // AC4: Calling init without force rejects and preserves existing records
    assert.throws(() => {
      initIndex({ root: tmpDir, force: false });
    }, /already exists.*Use --force/);

    // Calling init with force: true succeeds
    const forcedEntries = initIndex({ root: tmpDir, force: true });
    assert.equal(forcedEntries.length, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC2: Autoincrement Numerical Prefix Calculation', () => {
  const { tmpDir, specsDir } = setupTestWorkspace();
  try {
    // Empty directory starts at 001
    assert.equal(getNextPrefix(specsDir), '00001');

    // Add 001 and 002
    fs.writeFileSync(path.join(specsDir, '00001-first.md'), '# First');
    fs.writeFileSync(path.join(specsDir, '00002-second.md'), '# Second');
    assert.equal(getNextPrefix(specsDir), '00003');

    // Add 009 -> next is 010
    fs.writeFileSync(path.join(specsDir, '00009-ninth.md'), '# Ninth');
    assert.equal(getNextPrefix(specsDir), '00010');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC5 & AC6: Specification Listing & Status Filtering', () => {
  const { tmpDir } = setupTestWorkspace();
  try {
    const dummyEntries = [
      { prefix: '00001', slug: '00001-feat-a', title: 'Feat A', status: 'pending', source: 'local', specDate: '2026-10-19', validation: 'PASS' },
      { prefix: '00002', slug: '00002-feat-b', title: 'Feat B', status: 'completed', source: 'local', specDate: '2026-10-19', validation: 'PASS' },
      { prefix: '00003', slug: '00003-feat-c', title: 'Feat C', status: 'archived', source: 'local', specDate: '2026-10-19', validation: 'PASS' }
    ];
    writeIndex(dummyEntries, { root: tmpDir });

    // AC5: listIndex displays all
    const all = listIndex({ root: tmpDir });
    assert.equal(all.length, 3);

    // AC6: Filter by status
    const pendingOnly = listIndex({ root: tmpDir, status: 'pending' });
    assert.equal(pendingOnly.length, 1);
    assert.equal(pendingOnly[0].slug, '00001-feat-a');

    const completedOnly = listIndex({ root: tmpDir, status: 'completed' });
    assert.equal(completedOnly.length, 1);
    assert.equal(completedOnly[0].slug, '00002-feat-b');

    const archivedOnly = listIndex({ root: tmpDir, status: 'archived' });
    assert.equal(archivedOnly.length, 1);
    assert.equal(archivedOnly[0].slug, '00003-feat-c');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC7 & AC8: Specification Archiving & Uncompleted Rejection Gate', () => {
  const { tmpDir } = setupTestWorkspace();
  try {
    const dummyEntries = [
      { prefix: '00001', slug: '00001-active', title: 'Active', status: 'pending', source: 'local', specDate: '2026-10-19', validation: 'PASS' },
      { prefix: '00002', slug: '00002-done', title: 'Done', status: 'completed', source: 'local', specDate: '2026-10-19', validation: 'PASS' }
    ];
    writeIndex(dummyEntries, { root: tmpDir });

    // AC8: Rejects archiving uncompleted spec without --force
    assert.throws(() => {
      archiveSpec('00001-active', { root: tmpDir, force: false });
    }, /Cannot archive specification "00001-active" with status "pending"/);

    // AC7: Archiving completed spec succeeds and records timestamp
    const archived = archiveSpec('00002-done', { root: tmpDir });
    assert.equal(archived.status, 'archived');
    assert.ok(archived.archivalDate, 'Records archival timestamp');

    // Archive uncompleted spec with --force succeeds
    const forceArchived = archiveSpec('00001-active', { root: tmpDir, force: true });
    assert.equal(forceArchived.status, 'archived');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC9 & AC10: Authoring-Mode Validation & EARS Syntax Rejection', () => {
  // Valid spec with all 5 EARS patterns
  const validSpec = canonicalSpec({
    id: null,
    slug: '00001-ears-test',
    title: 'EARS Validation',
    source: 'local',
    status: 'draft',
    specDate: '2026-10-19',
    acs: [
      'The system shall provide ubiquitous support.',
      'When trigger occurs, the system shall respond cleanly.',
      'While active, the system shall maintain state.',
      'Where optional feature is configured, the system shall enable integration.',
      'If invalid input is provided, then the system shall reject it.',
    ],
  });

  const validRes = validate(validSpec, { mode: 'authoring' });
  assert.equal(validRes.ok, true, 'Valid EARS spec passes validation');
  assert.equal(validRes.acceptanceCriteria.length, 5);

  // AC10: Non-EARS syntax is rejected with the offending AC identifier
  const invalidSpec = validSpec.replace(
    '- AC1: The system shall provide ubiquitous support.',
    '- AC1: Users can click the button to submit forms.'
  );

  const invalidRes = validate(invalidSpec, { mode: 'authoring' });
  assert.equal(invalidRes.ok, false, 'Invalid EARS syntax fails validation');
  assert.ok(invalidRes.errors.some(e => e.ac === 'AC1' && e.message.includes('EARS')), 'Identifies AC1 as EARS violation');
});

test('AC11 & AC12: Free-Text Specification Synthesis (new)', () => {
  const { tmpDir, specsDir } = setupTestWorkspace();
  try {
    const rawRequirements = `Implement user session management with JWT tokens
- Support login endpoint returning signed JWT
- When token expires, the system shall reject requests with 401
- If token signature is invalid, then the system shall abort authentication
`;

    const created = createNewSpec(rawRequirements, { root: tmpDir, title: 'Session Management' });
    assert.equal(created.prefix, '00001');
    assert.equal(created.slug, '00001-session-management');
    assert.ok(fs.existsSync(created.filePath), 'Spec file created on disk');

    // Spec 00131: preparation preserves the source checklist in the
    // Acceptance sketch; content authoring and a PASS health belong to the
    // configured refine model.
    const content = fs.readFileSync(created.filePath, 'utf8');
    const sketch = content.match(/^## Acceptance sketch\s*$([\s\S]*?)(?=^##\s)/m);
    assert.ok(sketch, 'prepared spec carries an Acceptance sketch section');
    assert.match(sketch[1], /^- Support login endpoint returning signed JWT$/m);
    assert.match(sketch[1], /^- When token expires, the system shall reject requests with 401$/m);
    assert.match(sketch[1], /^- If token signature is invalid, then the system shall abort authentication$/m);
    assert.doesNotMatch(content, /^- AC\d+:/m, 'preparation synthesizes no acceptance criteria');

    const val = validateFile(created.filePath, { mode: 'authoring' });
    assert.equal(val.ok, false, 'the prepared draft awaits refine authoring');
    assert.ok(val.errors.some(e => e.code === 'acceptance-criteria'), 'authoring validation awaits authored criteria');

    // AC12: Registered in index.specs.md with status pending
    const indexData = readIndex({ root: tmpDir });
    assert.equal(indexData.entries.length, 1);
    assert.equal(indexData.entries[0].slug, '00001-session-management');
    assert.equal(indexData.entries[0].status, 'pending');
    assert.equal(indexData.entries[0].validation, 'FAIL', 'PASS is recorded only after authoring validation');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC13, AC14, AC15, AC16 & AC17: Unified SCM Provider Contract & Remote Import', async () => {
  const { tmpDir, specsDir } = setupTestWorkspace();
  try {
    // Mock SCM Provider fulfilling the unified contract (AC13)
    const mockProvider = {
      async fetchWorkItem(id) {
        if (id === '404') {
          throw new Error('Work item not found on remote tracker.');
        }
        return {
          id: String(id),
          title: 'Add OAuth2 GitHub Authentication',
          description: 'Authenticate users via GitHub OAuth2 workflow.',
          acceptanceCriteria: [
            'The system shall exchange authorization code for access token.',
            'When login succeeds, the system shall issue session cookie.'
          ],
          source: 'github',
          url: `https://github.com/org/repo/issues/${id}`,
          state: 'open',
          tags: ['auth', 'security']
        };
      },
      async queryWorkItems() {
        return [];
      }
    };

    // AC14 & AC15: Import remote work item
    const imported = await importRemoteSpec({
      root: tmpDir,
      provider: 'github',
      id: '1234',
      scmProvider: mockProvider
    });

    assert.equal(imported.prefix, '01234', 'prefix is derived deterministically from the GitHub item id');
    assert.ok(imported.slug.includes('1234'));
    assert.ok(fs.existsSync(imported.filePath));

    // Spec 00131: preparation preserves the source checklist verbatim in the
    // Acceptance sketch and fabricates no EARS criteria; authoring validation
    // runs only after refine authoring.
    const importedContent = fs.readFileSync(imported.filePath, 'utf8');
    assert.match(importedContent, /^## Acceptance sketch\s*$/m);
    assert.match(importedContent, /^- The system shall exchange authorization code for access token\.$/m);
    assert.match(importedContent, /^- When login succeeds, the system shall issue session cookie\.$/m);
    assert.match(importedContent, /^### Prior Work Sweep$/m);
    const val = validateFile(imported.filePath, { mode: 'authoring' });
    assert.equal(val.ok, false, 'the imported draft awaits refine authoring');
    assert.ok(val.errors.some(e => e.code === 'acceptance-criteria'), 'authoring validation awaits authored criteria');
    assert.equal(readIndex({ root: tmpDir }).entries[0].validation, 'FAIL');

    // AC16: Retrieval failure halts with actionable error without creating file
    await assert.rejects(async () => {
      await importRemoteSpec({
        root: tmpDir,
        provider: 'github',
        id: '404',
        scmProvider: mockProvider
      });
    }, /SCM Import Failed.*Work item not found/);

    // AC17: Duplicate import rejected without --force
    await assert.rejects(async () => {
      await importRemoteSpec({
        root: tmpDir,
        provider: 'github',
        id: '1234',
        scmProvider: mockProvider,
        force: false
      });
    }, /already exists on disk.*Overwrite rejected without --force/);

    // Duplicate import succeeds with --force: true
    const reimported = await importRemoteSpec({
      root: tmpDir,
      provider: 'github',
      id: '1234',
      scmProvider: mockProvider,
      force: true
    });
    assert.ok(reimported);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Import dedupe ignores local specs whose sequential id collides with the tracker item number', async () => {
  const { tmpDir, specsDir } = setupTestWorkspace();
  try {
    // A local spec whose sequential id ("47") equals the tracker item number:
    // source: local must not block importing GitHub issue #47.
    fs.writeFileSync(path.join(specsDir, '00047-local-spec.md'), `---
id: "47"
slug: 00047-local-spec
title: "Local spec with colliding sequential id"
source: local
status: draft
specDate: 2026-01-01
---
# Specification — Local spec

## Description

Locally authored; its id is a sequence number, not a tracker reference.
`);
    const mockProvider = {
      async fetchWorkItem(id) {
        return {
          id: String(id),
          title: 'Tracker item sharing the local sequence number',
          description: 'Imported tracker item.',
          acceptanceCriteria: ['The system shall import the tracker item.'],
          source: 'github',
          url: `https://github.com/org/repo/issues/${id}`,
          state: 'open',
          tags: []
        };
      },
      async queryWorkItems() {
        return [];
      }
    };

    const imported = await importRemoteSpec({
      root: tmpDir,
      provider: 'github',
      id: '47',
      scmProvider: mockProvider
    });
    assert.ok(imported.slug.includes('us-47'), `imported slug names the tracker item: ${imported.slug}`);

    // A second import of the same provider item is still rejected as a duplicate.
    await assert.rejects(async () => {
      await importRemoteSpec({
        root: tmpDir,
        provider: 'github',
        id: '47',
        scmProvider: mockProvider,
        force: false
      });
    }, /already exists on disk.*Overwrite rejected without --force/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00211 AC4 & AC6: new allocates distinct sequential prefixes back-to-back and retries a raced target path', () => {
  const { tmpDir, specsDir } = setupTestWorkspace();
  try {
    const first = createNewSpec('Concurrent allocation demo', {
      root: tmpDir,
      title: 'Concurrent Allocation Demo'
    });
    const second = createNewSpec('Concurrent allocation demo', {
      root: tmpDir,
      title: 'Concurrent Allocation Demo'
    });

    assert.equal(first.prefix, '00001');
    assert.equal(second.prefix, '00002');
    assert.notEqual(first.filePath, second.filePath);
    assert.ok(fs.existsSync(first.filePath));
    assert.ok(fs.existsSync(second.filePath));
    assert.match(fs.readFileSync(first.filePath, 'utf8'), /^slug: 00001-concurrent-allocation-demo$/m);
    assert.match(fs.readFileSync(second.filePath, 'utf8'), /^slug: 00002-concurrent-allocation-demo$/m);

    // Simulate a concurrent writer that creates the candidate target path
    // after prefix selection but before the exclusive write.
    const origWrite = fs.writeFileSync;
    const racedPath = path.join(specsDir, '00003-raced-create.md');
    let injected = false;
    fs.writeFileSync = function (file, data, options) {
      if (!injected && file === racedPath && options && options.flag === 'wx') {
        injected = true;
        origWrite.call(fs, file, 'RACER-SENTINEL', 'utf8');
      }
      return origWrite.apply(fs, arguments);
    };
    let raced;
    try {
      raced = createNewSpec('Raced create', { root: tmpDir, title: 'Raced Create' });
    } finally {
      fs.writeFileSync = origWrite;
    }

    assert.equal(injected, true, 'raced candidate target path was attempted');
    assert.equal(raced.prefix, '00004');
    assert.equal(fs.readFileSync(racedPath, 'utf8'), 'RACER-SENTINEL', 'existing raced file was not overwritten');
    assert.ok(fs.existsSync(raced.filePath));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC18, AC19, AC20, AC21 & AC22: Synchronization & Reconciliation', () => {
  const { tmpDir, specsDir, stateDir } = setupTestWorkspace();
  try {
    // 1. Create a spec on disk
    fs.writeFileSync(path.join(specsDir, '00001-feature-x.md'), `---
id: null
slug: 00001-feature-x
title: "Feature X"
source: local

status: draft
specDate: 2026-10-19
---
# Specification — Feature X
## Description
Desc.
### Design Intent
Intent.
## Acceptance Criteria
- AC1: The system shall support feature x.
## Notes
None.
## Out of Scope
| Feature | Reason |
|---|---|
| Scope | Bounded |
## Assumptions & Open Questions
| Assumption | Chosen default | Rationale | Confirmed |
|---|---|---|---|
| A | B | C | y |
## Definition of Ready (DoR)
| Readiness Item | Requirement | Verification Method |
|---|---|---|
| R | V | M |
## Validation & Observation Notes
### Telemetry & Observable Signals
- Signals
### Negative & Failing Test Scenarios
- Rejection of invalid inputs
`, 'utf8');

    initIndex({ root: tmpDir });
    let idx = readIndex({ root: tmpDir });
    assert.equal(idx.entries[0].status, 'pending');

    // AC19: Completed run state in stateDir transitions status to completed
    const runState = {
      runId: 'run-test-001',
      specSlug: '00001-feature-x',
      status: 'completed',
      deliveryCommit: 'abc1234'
    };
    fs.writeFileSync(path.join(stateDir, 'run-test-001.state.json'), JSON.stringify(runState), 'utf8');

    // Also add a corrupted state file to test graceful handling (Negative scenario 7)
    fs.writeFileSync(path.join(stateDir, 'corrupted.state.json'), '{ invalid json ...', 'utf8');

    let warnedCorrupted = false;
    const origWarn = console.warn;
    console.warn = (msg) => {
      if (String(msg).includes('corrupted.state.json')) warnedCorrupted = true;
    };
    let dryReport;
    try {
      // AC21: Dry-run preview does not mutate index on disk
      dryReport = syncIndex({ root: tmpDir, dryRun: true });
    } finally {
      console.warn = origWarn;
    }
    assert.strictEqual(warnedCorrupted, true, 'Gracefully warned and skipped corrupted state file');
    assert.equal(dryReport.dryRun, true);
    assert.equal(dryReport.transitions.some(t => t.to === 'completed'), true);
    // On-disk still pending
    assert.equal(readIndex({ root: tmpDir }).entries[0].status, 'pending');

    // Remove corrupted state file so subsequent index tests proceed cleanly
    fs.unlinkSync(path.join(stateDir, 'corrupted.state.json'));

    // Live sync updates status to completed
    const liveReport = syncIndex({ root: tmpDir, dryRun: false });
    assert.equal(readIndex({ root: tmpDir }).entries[0].status, 'completed');

    // AC20: Untracked spec discovery
    fs.writeFileSync(path.join(specsDir, '00002-discovered.md'), `---
id: null
slug: 00002-discovered
title: "Discovered Spec"
source: local

status: draft
specDate: 2026-10-19
---
# Specification — Discovered Spec
## Description
Desc.
### Design Intent
Intent.
## Acceptance Criteria
- AC1: The system shall discover untracked specs.
## Notes
None.
## Out of Scope
| Feature | Reason |
|---|---|
| Out | Scope |
## Assumptions & Open Questions
| Assumption | Chosen default | Rationale | Confirmed |
|---|---|---|---|
| A | B | C | y |
## Definition of Ready (DoR)
| Readiness Item | Requirement | Verification Method |
|---|---|---|
| R | V | M |
## Validation & Observation Notes
### Telemetry & Observable Signals
- Signals
### Negative & Failing Test Scenarios
- Rejection
`, 'utf8');

    syncIndex({ root: tmpDir });
    const afterDiscovery = readIndex({ root: tmpDir });
    assert.equal(afterDiscovery.entries.length, 2);
    assert.ok(afterDiscovery.entries.some(e => e.slug === '00002-discovered' && e.status === 'pending'));

    // AC22: Missing spec flagged as MISSING without deleting historical row
    fs.unlinkSync(path.join(specsDir, '00002-discovered.md'));
    syncIndex({ root: tmpDir });
    const afterMissing = readIndex({ root: tmpDir });
    const missingEntry = afterMissing.entries.find(e => e.slug === '00002-discovered');
    assert.ok(missingEntry, 'Missing spec row retained in index');
    assert.equal(missingEntry.validation, 'MISSING');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC23, AC24 & AC25: Orchestrator Integration & Quality Gates', () => {
  const { tmpDir, specsDir } = setupTestWorkspace();
  try {
    const specPath = path.join(specsDir, '00001-archived-test.md');
    fs.writeFileSync(specPath, canonicalSpec({
      id: null,
      slug: '00001-archived-test',
      title: 'Archived Gate Test',
      source: 'local',
      status: 'draft',
      specDate: '2026-10-19',
      acs: ['The system shall guard archived specs against orchestrator runs.'],
    }), 'utf8');

    initIndex({ root: tmpDir });
    // Transition to completed then archived
    updateSpecStatus('00001-archived-test', 'completed', { root: tmpDir });
    archiveSpec('00001-archived-test', { root: tmpDir });

    // AC25: sdw-run rejects execution on archived spec without override flag
    const exitCodeBlocked = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '00001-archived-test.md',
      force: false,
      allowArchived: false
    });
    assert.equal(exitCodeBlocked, 1, 'Rejects execution on archived spec without override');

    // Unarchive / allow archived execution with --allow-archived flag
    const exitCodeAllowed = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '00001-archived-test.md',
      allowArchived: true,
      minScore: 0,
      skipReview: true,
      skipPr: true,
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: 'node -e "const fs = require(\'fs\'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({ taskId: process.env.SDW_TASK_ID, acIds: [\'AC1\'], filesChanged: [\'.sdw/specs/00001-archived-test.md\'], summary: \'done\' }));"'
      }
    });
    assert.equal(exitCodeAllowed, 0, 'Allows execution on archived spec with --allow-archived');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Spec status: header key is required and enum-validated', () => {
  const body = (statusLine) => canonicalSpec({
    id: null,
    slug: '00001-status-test',
    title: 'Status Test',
    source: 'local',
    status: 'draft',
    specDate: '2026-10-21',
    acs: ['The system shall demonstrate status validation.'],
  }).replace(/^status: draft$/m, statusLine.trim());

  const missing = validate(body(''), { mode: 'authoring' });
  assert.equal(missing.ok, false);
  assert.ok(missing.errors.some(e => e.code === 'frontmatter-key' && e.message.includes('status')));

  const invalid = validate(body('status: shipped\n'), { mode: 'authoring' });
  assert.ok(invalid.errors.some(e => e.code === 'status'), 'Unknown status is rejected');

  const valid = validate(body('status: draft\n'), { mode: 'authoring' });
  assert.equal(valid.ok, true, `Draft status validates: ${JSON.stringify(valid.errors)}`);
});

test('Spec status subcommand: transition gate and header rewrite', () => {
  const { tmpDir } = setupTestWorkspace();
  try {
    const { cmdStatus } = require('../skills/sdw-spec/scripts/sdw_spec.cjs');
    const created = createNewSpec('Status transition demo', { root: tmpDir });
    const read = () => fs.readFileSync(created.filePath, 'utf8');

    assert.match(read(), /^status: draft$/m, 'New specs start as draft');
    assert.equal(cmdStatus({ target: `${created.slug} implemented`, root: tmpDir }), 1, 'Skips undefined transition');
    assert.match(read(), /^status: draft$/m, 'Refused transition leaves the header unchanged');
    assert.equal(cmdStatus({ target: `${created.slug} awaiting-approval`, root: tmpDir }), 0);
    assert.match(read(), /^status: awaiting-approval$/m);
    assert.equal(cmdStatus({ target: `${created.slug} implemented`, root: tmpDir, force: true }), 0);
    assert.match(read(), /^status: implemented$/m, '--force overrides the transition map');
    assert.equal(cmdStatus({ target: `${created.slug} not-a-status`, root: tmpDir }), 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Spec grilling reference is present and linked', () => {
  const root = path.join(__dirname, '..');
  const skill = fs.readFileSync(path.join(root, 'skills', 'sdw-spec', 'SKILL.md'), 'utf8');
  assert.ok(skill.includes('references/grilling.md'), 'SKILL.md links the grilling reference');
  assert.ok(skill.includes('awaiting-approval'), 'SKILL.md documents the status transition');
  assert.ok(fs.existsSync(path.join(root, 'skills', 'sdw-spec', 'references', 'grilling.md')));
});

test('Spec revisions: versioned filenames parse (v00 base, vNN markers)', () => {
  const base = parseSpecFilename('00036-my-feature.md');
  assert.equal(base.prefix, '00036');
  assert.equal(base.version, 0);
  assert.equal(base.baseSlug, 'my-feature');

  const v1 = parseSpecFilename('00036-v01-my-feature.md');
  assert.equal(v1.prefix, '00036');
  assert.equal(v1.version, 1);
  assert.equal(v1.baseSlug, 'my-feature');

  const v2 = parseSpecFilename('00036-v02-my-feature.md');
  assert.equal(v2.version, 2);

  assert.ok(isSpecFilename('00036-v01-my-feature.md'), 'versioned filename accepted');
  assert.equal(parseSpecFilename('not-a-spec.md'), null, 'invalid filename rejected');
});

test('Spec revisions: update writes a new revision, original untouched, index tracks latest', () => {
  const { tmpDir, specsDir } = setupTestWorkspace();
  try {
    const created = createNewSpec('Revision demo feature', { root: tmpDir });
    const originalContent = fs.readFileSync(created.filePath, 'utf8');

    const revised = createSpecRevision(created.slug, { root: tmpDir });
    assert.match(path.basename(revised.filePath), /^000\d+-v01-.*\.md$/, 'revision inserts v01 after prefix');
    assert.ok(fs.existsSync(created.filePath), 'original v00 file stays on disk');
    assert.equal(fs.readFileSync(created.filePath, 'utf8'), originalContent, 'original content untouched');
    assert.ok(fs.existsSync(revised.filePath), 'new revision file written');
    assert.match(fs.readFileSync(revised.filePath, 'utf8'), new RegExp(`^slug: ${revised.slug}$`, 'm'), 'revision frontmatter repointed');

    syncIndex({ root: tmpDir });
    const { entries } = readIndex({ root: tmpDir });
    const group = entries.filter(e => e.prefix === revised.prefix);
    assert.equal(group.length, 1, 'one index row per prefix+slug group');
    assert.equal(group[0].slug, revised.slug, 'index row points at the latest revision');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Spec revisions: update --force overwrites latest in place, rejects unknown keys', () => {
  const { tmpDir, specsDir } = setupTestWorkspace();
  try {
    const created = createNewSpec('Force revision demo', { root: tmpDir });
    const before = fs.readdirSync(specsDir).sort();

    const forced = createSpecRevision(created.slug, { root: tmpDir, force: true });
    assert.equal(forced.overwritten, true);
    assert.deepEqual(fs.readdirSync(specsDir).sort(), before, 'no new file written with --force');

    assert.throws(() => createSpecRevision('no-such-spec', { root: tmpDir }), /not found/i, 'unknown key rejected with descriptive error');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Spec revisions: update --force preserves the registry lifecycle and title', () => {
  const { tmpDir } = setupTestWorkspace();
  try {
    const created = createNewSpec('Force preserves row', { root: tmpDir });
    const { entries } = readIndex({ root: tmpDir });
    const row = entries.find(e => e.prefix === created.prefix);
    row.status = 'completed';
    row.title = 'Human authored title';
    row.source = 'github';
    row.specDate = '2026-01-02';
    writeIndex(entries, { root: tmpDir });

    createSpecRevision(created.slug, { root: tmpDir, force: true });

    const after = readIndex({ root: tmpDir }).entries.find(e => e.prefix === created.prefix);
    assert.equal(after.status, 'completed', '--force must not reset a completed row to pending');
    assert.equal(after.title, 'Human authored title', '--force must not replace the title with the slug');
    assert.equal(after.source, 'github', '--force must keep the source');
    assert.equal(after.specDate, '2026-01-02', '--force must keep the spec date');
    assert.equal(after.validation, 'FAIL', '--force recomputes validation for the unprepared draft');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Spec 00080: read the generated spec frontmatter without a YAML dependency, and
// keep the raw first 25 lines because resolveIssueLink() reads only that window.
function readImportedSpecFrontmatter(filePath) {
  const text = fs.readFileSync(filePath, 'utf8');
  const match = text.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  const values = {};
  if (match) {
    for (const line of match[1].split('\n')) {
      const item = line.match(/^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/);
      if (item) values[item[1]] = item[2].trim().replace(/^["']|["']$/g, '');
    }
  }
  return { values, head: text.split(/\r?\n/).slice(0, 25).join('\n') };
}

test('00080 AC2, AC3: an Azure DevOps work item import persists sourceOrg, sourceProject, sourceIssue, and sourceUrl', async () => {
  const { tmpDir } = setupTestWorkspace();
  try {
    const workItemUrl = 'https://dev.azure.com/contoso/Platform/_workitems/edit/123';
    const executor = (cmd) => {
      if (cmd.includes('az boards work-item show --id 123')) {
        return JSON.stringify({
          id: 123,
          fields: {
            'System.Title': 'Traceability for linked work items',
            'System.Description': 'Track the originating work item coordinates.',
            'Microsoft.VSTS.Common.AcceptanceCriteria': '- AC1: The system shall persist the item coordinates.',
            'System.State': 'Active',
            'System.Tags': 'traceability'
          },
          _links: { html: { href: workItemUrl } }
        });
      }
      throw new Error(`Unexpected command: ${cmd}`);
    };

    const imported = await importRemoteSpec({
      root: tmpDir,
      id: '123',
      provider: 'ado',
      scmProvider: createScmProvider('ado', { executor })
    });

    const { values, head } = readImportedSpecFrontmatter(imported.filePath);

    assert.equal(values.source, 'azure-devops', 'source records the provider');
    assert.equal(values.sourceOrg, 'contoso', 'AC2: sourceOrg must persist the organization segment of the item URL');
    assert.equal(values.sourceProject, 'Platform', 'AC2: sourceProject must persist the project segment of the item URL');
    assert.equal(values.sourceIssue, '123', 'AC2: sourceIssue must persist the work item number');
    assert.match(values.sourceIssue, /^\d+$/, 'AC2: sourceIssue is the numeric work item id');
    assert.equal(values.sourceUrl, workItemUrl, 'AC3: sourceUrl must persist the item URL returned by the provider');

    // resolveIssueLink() and getSpecTitle() read only the first 25 lines.
    for (const key of ['sourceIssue', 'sourceOrg', 'sourceProject', 'sourceUrl']) {
      assert.match(head, new RegExp(`^${key}:`, 'm'), `${key} must be emitted inside the first 25 lines`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Spec 00080: a tracker specification that declares the optional coordinate
// keys, so the validator sees valid and invalid shapes behind the required
// source/Prior Work Sweep context.
function trackerSpecWithCoordinates(coordinateLines) {
  const coordinates = coordinateLines.length ? `${coordinateLines.join('\n')}\n` : '';
  return `---
id: "11"
slug: 00080-coordinate-shape
title: "Closing reference coordinates"
source: github
${coordinates}status: draft
specDate: 2026-11-26
---

# Closing reference coordinates

Goal: Persist the provider coordinates at import time.
Why: The closing reference is a pure function of the spec frontmatter contract.
User-visible change: The closing reference always resolves from stored coordinates.
Scope: Coordinate shape validation in the specification frontmatter.
Out of scope: Network resolution at closing time.
Human-owned decisions: The coordinates are the source of truth for the SCM closing reference.

## Implementation Plan

### Prior Work Sweep

- Spec 00051 defined the issue linkage.

### Steps

1. Validate the coordinate shapes.
   Done when: \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\` passes.

### Acceptance Criteria

- AC1: The system shall validate the coordinate shapes.

## Invariants & Edge Cases

n/a because coordinate shapes are validated from frontmatter alone and touch no persisted state, shared files, or sibling writers.

### Negative scenarios

- A non-numeric sourceIssue is rejected with an error naming the key. (AC1)

### Validation commands

- \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\`

## Memory Reconciliation

- Consulted: n/a because this is a fixture.
- Fixed by this spec: n/a because this is a fixture.
- Not fixed: n/a because this is a fixture.
`;
}

test('00080 AC11: invalid sourceIssue or sourceRepo shapes are rejected with the offending key named', () => {
  const valid = validate(trackerSpecWithCoordinates(['sourceIssue: 11', 'sourceRepo: jpolvora/linkage']), { mode: 'authoring' });
  assert.equal(valid.ok, true, `valid coordinate shapes pass validation: ${JSON.stringify(valid.errors)}`);

  const badIssue = validate(trackerSpecWithCoordinates(['sourceIssue: twelve', 'sourceRepo: jpolvora/linkage']), { mode: 'authoring' });
  assert.equal(badIssue.ok, false, 'a non-numeric sourceIssue is rejected');
  assert.ok(
    badIssue.errors.some((error) => String(error.message).includes('sourceIssue')),
    'the validation error names sourceIssue'
  );

  const badRepo = validate(trackerSpecWithCoordinates(['sourceIssue: 11', 'sourceRepo: notowner']), { mode: 'authoring' });
  assert.equal(badRepo.ok, false, 'a sourceRepo without <owner>/<repo> is rejected');
  assert.ok(
    badRepo.errors.some((error) => String(error.message).includes('sourceRepo')),
    'the validation error names sourceRepo'
  );

  // The ship formatter interpolates sourceRepo into `Closes <repo>#<issue>`, so a
  // fragment or query suffix would render a reference GitHub cannot resolve.
  for (const malformed of ['owner/repo#11', 'owner/repo?x=1', 'owner/repo#']) {
    const badSuffix = validate(trackerSpecWithCoordinates(['sourceIssue: 11', `sourceRepo: ${malformed}`]), { mode: 'authoring' });
    assert.equal(badSuffix.ok, false, `a sourceRepo carrying "${malformed}" is rejected`);
    assert.ok(
      badSuffix.errors.some((error) => String(error.message).includes('sourceRepo')),
      `the validation error names sourceRepo for "${malformed}"`
    );
  }
});

// Spec 00141 AC1 & AC2: every specification ends with memory reconciliation.
// The scaffold (new/import) must emit ## Memory Reconciliation as the final
// section with Consulted / Fixed by this spec / Not fixed parts; a draft
// missing the section must fail authoring validation while pre-rule
// implemented history stays valid.
const SPEC_00141_PATH = path.join(__dirname, '..', '.sdw', 'specs', '00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory.md');

function finalTopHeading(text) {
  const heads = [...String(text || '').matchAll(/^## (.+?)\s*$/gm)].map((m) => `## ${m[1].trim()}`);
  return heads.length ? heads[heads.length - 1] : '';
}

function memoryReconciliationBody(text) {
  const start = String(text || '').search(/^## Memory Reconciliation\s*$/m);
  assert.ok(start >= 0, 'expected a ## Memory Reconciliation section');
  return String(text || '').slice(start);
}

function stripMemoryReconciliation(text) {
  const start = String(text || '').search(/^## Memory Reconciliation\s*$/m);
  assert.ok(start >= 0, 'fixture carries a ## Memory Reconciliation section to strip');
  return String(text || '').slice(0, start).replace(/\s+$/, '') + '\n';
}

function withSpecStatus(text, status) {
  assert.ok(/^status: .+$/m.test(text), 'fixture carries a status frontmatter key');
  return String(text || '').replace(/^status: .+$/m, `status: ${status}`);
}

test('00141 AC1: synthesizeCanonicalSpec ends with a Memory Reconciliation final section', () => {
  const { synthesizeCanonicalSpec } = require('../skills/sdw-spec/scripts/spec_creator.cjs');
  const out = synthesizeCanonicalSpec({
    slug: '00001-demo',
    title: 'Demo',
    description: 'Demo text.',
    acceptanceCriteria: ['The system shall demo.']
  });
  assert.equal(finalTopHeading(out), '## Memory Reconciliation', 'the final section names Memory Reconciliation');
  const body = memoryReconciliationBody(out);
  for (const part of ['Consulted', 'Fixed by this spec', 'Not fixed']) {
    assert.match(body, new RegExp(part), `final section carries a "${part}" part`);
  }
});

test('00141 AC1: sdw-spec new writes Memory Reconciliation as the final section', () => {
  const { tmpDir } = setupTestWorkspace();
  try {
    const created = createNewSpec('Memory reconciliation demo\n- The system shall reconcile memory.', { root: tmpDir, title: 'Memory Demo' });
    const content = fs.readFileSync(created.filePath, 'utf8');
    assert.equal(finalTopHeading(content), '## Memory Reconciliation', 'the written spec ends with Memory Reconciliation');
    const body = memoryReconciliationBody(content);
    for (const part of ['Consulted', 'Fixed by this spec', 'Not fixed']) {
      assert.match(body, new RegExp(part), `written spec carries a "${part}" part`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00141 AC1: sdw-spec import writes Memory Reconciliation as the final section', async () => {
  const { tmpDir } = setupTestWorkspace();
  try {
    const mockProvider = {
      async fetchWorkItem(id) {
        return {
          id: String(id),
          title: 'Memory reconciliation import',
          description: 'Imported tracker item.',
          acceptanceCriteria: ['The system shall reconcile memory.'],
          source: 'github',
          url: `https://github.com/org/repo/issues/${id}`,
          state: 'open',
          tags: []
        };
      },
      async queryWorkItems() {
        return [];
      }
    };
    const imported = await importRemoteSpec({
      root: tmpDir,
      provider: 'github',
      id: '211',
      scmProvider: mockProvider
    });
    const content = fs.readFileSync(imported.filePath, 'utf8');
    assert.equal(finalTopHeading(content), '## Memory Reconciliation', 'the imported spec ends with Memory Reconciliation');
    const body = memoryReconciliationBody(content);
    for (const part of ['Consulted', 'Fixed by this spec', 'Not fixed']) {
      assert.match(body, new RegExp(part), `imported spec carries a "${part}" part`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00141 AC2: draft without Memory Reconciliation fails authoring; frozen implemented history still passes', () => {
  const full = canonicalSpec({
    id: '211',
    slug: '00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory',
    title: 'Memory reconciliation canonical fixture',
    source: 'github',
    status: 'draft',
    specDate: '2026-12-15',
    acs: ['The system shall reconcile memory.'],
  });
  assert.equal(finalTopHeading(full), '## Memory Reconciliation', 'the canonical tracker fixture ends with the section');
  const stripped = withSpecStatus(stripMemoryReconciliation(full), 'draft');

  // Read-only input: validation reports without mutating its input.
  const snapshot = stripped;
  const first = validate(stripped, { mode: 'authoring' });
  assert.equal(stripped, snapshot, 'validate leaves its input unchanged');

  // Negative case pins the exact fallback: ok is false, never merely falsy.
  assert.equal(first.ok, false, 'a draft missing the section fails authoring validation');
  assert.ok(
    first.errors.some((e) => String(e.message).includes('Memory Reconciliation')),
    `the failure names Memory Reconciliation: ${JSON.stringify(first.errors.map((e) => e.message))}`
  );

  // Repeated attempts are deterministic: same input, same error codes.
  const second = validate(stripped, { mode: 'authoring' });
  assert.equal(second.ok, false, 'a repeated authoring attempt still fails');
  assert.deepEqual(
    second.errors.map((e) => e.code).sort(),
    first.errors.map((e) => e.code).sort(),
    'repeated attempts report identical error codes'
  );

  // Legacy record predating the marker: the same canonical body as implemented history
  // stays valid and is not retroactively required to carry the draft-only section.
  const frozen = withSpecStatus(stripMemoryReconciliation(full), 'implemented');
  const frozenRes = validate(frozen, { mode: 'authoring' });
  assert.equal(frozenRes.ok, true, `a pre-rule implemented canonical spec without the section still passes: ${JSON.stringify(frozenRes.errors)}`);
});

test('00141 AC1/AC2 consumer: spec 00141 keeps its final section and fails closed as pre-change format', () => {
  const content = fs.readFileSync(SPEC_00141_PATH, 'utf8');
  assert.equal(finalTopHeading(content), '## Memory Reconciliation', 'spec 00141 ends with the section');
  const body = memoryReconciliationBody(content);
  for (const part of ['Consulted', 'Fixed by this spec', 'Not fixed']) {
    assert.match(body, new RegExp(part), `spec 00141 carries a "${part}" part`);
  }
  const res = validate(content, { mode: 'authoring' });
  assert.equal(res.ok, false, 'pre-change spec 00141 fails closed until explicitly rewritten');
  assert.ok(
    res.errors.some((e) => String(e.message).includes('rewrite the spec using the dual-layer spec format')),
    `pre-change validation names the rewrite instruction: ${JSON.stringify(res.errors.map((e) => e.code))}`
  );
});

// Spec 00141 AC5 (spec side): the Fixed-by-this-spec declaration is the
// reconciliation candidate list the Step 8 hook consumes. A delivered run that
// fixes those listed traps with run evidence records them forgotten in Step 8
// `memoryReconciliation`, in the section's declared order, and later queries
// omit them. (The Step 8 implementation task owns reconcileStep8Memory in
// sdw_ship_pr.cjs, where Step 8 already delegates; the hook mirrors the
// constitution hook beside it.)
function fixedByThisSpecSlugs(text) {
  const body = memoryReconciliationBody(text);
  const start = body.search(/^-\s*Fixed by this spec:/m);
  assert.ok(start >= 0, 'expected a "Fixed by this spec" part');
  const rest = body.slice(start);
  const end = rest.search(/^-\s*Not fixed:/m);
  const section = end >= 0 ? rest.slice(0, end) : rest;
  return [...section.matchAll(/-\s*([a-z0-9][a-z0-9-]*)/g)].map((m) => m[1]);
}

test('00141 AC5: Fixed-by-this-spec slugs reconcile at delivery in declared order', () => {
  const { tmpDir } = setupTestWorkspace();
  try {
    const specText = `---
id: "999"
slug: 00999-memory-demo
title: "Memory demo"
source: local
status: draft
specDate: 2026-12-15
---
# Specification — Memory demo
## Description
Demo.
## Acceptance Criteria
- AC1: The system shall demo.
## Notes
None.
## Out of Scope
| Feature | Reason |
|---|---|
| Extra | Out of scope |
## Assumptions & Open Questions
| Assumption | Chosen default | Rationale | Confirmed |
|---|---|---|---|
| Default | Value | Sound rationale | y |
## Definition of Ready (DoR)
| Readiness Item | Requirement | Verification Method |
|---|---|---|
| Ready | Valid | Check |
## Validation & Observation Notes
### Telemetry & Observable Signals
- Signals
### Negative & Failing Test Scenarios
- None
## Memory Reconciliation
- Consulted: n/a because this demo consults nothing.
- Fixed by this spec:
  - alpha-fixed-trap
  - beta-fixed-trap
- Not fixed: n/a because nothing else was consulted.
`;
    const slugs = fixedByThisSpecSlugs(specText);
    assert.deepEqual(slugs, ['alpha-fixed-trap', 'beta-fixed-trap'],
      'the Fixed declaration yields candidates in declared order');

    const memory = require('../skills/sdw-memory/scripts/sdw_memory.cjs');
    for (const slug of slugs) {
      fs.mkdirSync(path.join(tmpDir, '.sdw', 'memory'), { recursive: true });
      const trapsFile = path.join(tmpDir, '.sdw', 'memory', 'traps.md');
      if (!fs.existsSync(trapsFile)) {
        fs.writeFileSync(trapsFile,
          '# Anti-Regression Traps Log\n\n| Slug | Title | Layer | Avoid | Action | Date |\n|---|---|---|---|---|---|\n', 'utf8');
      }
      const title = slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
      const rec = memory.recordMemory(tmpDir,
        { kind: 'trap', title, avoid: 'Stale consult noise', action: 'Forget on delivery' },
        { backend: 'traps' });
      assert.equal(rec.exit, 0, `trap ${slug} is recorded before reconciliation`);
      assert.equal(rec.report.slug, slug, `the recorded slug matches the declared slug ${slug}`);
    }

    const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
    assert.equal(typeof sdwShipPr.reconcileStep8Memory, 'function',
      'Step 8 exposes reconcileStep8Memory(projectRoot, { fixed, backend })');
    const r = sdwShipPr.reconcileStep8Memory(tmpDir, {
      fixed: slugs.map((slug) => ({ slug, evidence: 'AC1 verified by tests/sdw_spec.test.cjs' })),
      backend: 'traps'
    });
    assert.equal(r.exit, 0, 'reconciliation exits 0 when the declared traps are forgotten');
    assert.deepEqual(r.memoryReconciliation.forgotten.map((f) => f.slug), slugs,
      'forgotten follows the Fixed declaration order');
    for (const slug of slugs) {
      const q = memory.queryMemory(tmpDir, slug.replace(/-/g, ' '), { backend: 'traps' });
      assert.equal(q.hints.filter((h) => h.slug === slug).length, 0,
        `later queries omit the reconciled trap ${slug}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00082 AC1: index.specs.md round-trip preserves pipe-bearing titles across init, sync, and status', () => {
  const { tmpDir, specsDir } = setupTestWorkspace();
  try {
    const pipeTitle = 'Chatbot subcommands: /help and /memory add|edit|delete|show';
    fs.writeFileSync(path.join(specsDir, '00001-pipe-title.md'), canonicalSpec({
      id: '100',
      slug: '00001-pipe-title',
      title: pipeTitle,
      source: 'github',
      priority: 'high',
      status: 'draft',
      specDate: '2026-11-30',
      acs: ['The system shall preserve pipe-bearing spec titles across index.specs.md round-trips.'],
    }), 'utf8');

    const assertIntactEntry = (entry, expectedStatus) => {
      assert.equal(entry.prefix, '00001');
      assert.equal(entry.slug, '00001-pipe-title');
      assert.equal(entry.title, pipeTitle);
      assert.equal(entry.status, expectedStatus);
      assert.equal(entry.priority, 'high');
      assert.equal(entry.source, 'github');
      assert.equal(entry.specDate, '2026-11-30');
      assert.equal(entry.validation, 'PASS');
      assert.equal(entry.archivalDate, '-');
    };

    initIndex({ root: tmpDir });
    const afterInit = readIndex({ root: tmpDir });
    assert.equal(afterInit.entries.length, 1);
    assertIntactEntry(afterInit.entries[0], 'pending');

    syncIndex({ root: tmpDir });
    const afterSync = readIndex({ root: tmpDir });
    assert.equal(afterSync.entries.length, 1);
    assertIntactEntry(afterSync.entries[0], 'pending');

    updateSpecStatus('00001-pipe-title', 'completed', { root: tmpDir });
    const afterStatus = readIndex({ root: tmpDir });
    assert.equal(afterStatus.entries.length, 1);
    assertIntactEntry(afterStatus.entries[0], 'completed');

    const listed = listIndex({ root: tmpDir });
    assert.equal(listed.length, 1);
    assertIntactEntry(listed[0], 'completed');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
