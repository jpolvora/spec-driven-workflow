'use strict';

// Spec 00196 AC12 backfill: pins the shipped 00195 behavior (spec
// 00195-fix-sdw-spec-generator-generated-specs-m): generated scaffolds carry
// only the named pending authoring findings, structured input refuses before
// the provider call, and area-conflict ignores generic document tokens.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const {
  createNewSpec,
  importRemoteSpec,
  createRemoteIssue,
  synthesizeCanonicalSpec
} = require('../skills/sdw-spec/scripts/spec_creator.cjs');
const { validate } = require('../skills/sdw-spec/scripts/validate_spec.cjs');
const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');

const PENDING_CODES = ['area2-acceptance-criteria', 'acceptance-criteria'];

function setupWorkspace() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00195-clean-'));
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.mkdirSync(path.join(root, '.sdw', 'state'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    scoreMin: 9
  }, null, 2), 'utf8');
  return root;
}

function errorCodes(result) {
  return (result.errors || []).map((e) => e.code).sort();
}

function warningCodes(result) {
  return (result.warnings || []).map((w) => w.code).sort();
}

function providerFor(item) {
  return {
    async fetchWorkItem(id) {
      return { id: String(id), source: 'github', sourceUrl: `https://github.com/org/repo/issues/${id}`, ...item };
    },
    async queryWorkItems() { return []; }
  };
}

test('00195 AC1: local new scaffolds with and without a checklist carry only the allowed pending codes', (t) => {
  const root = setupWorkspace();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const withChecklist = createNewSpec('Probe spec\n- The system shall do the first thing\n- Second checklist item', {
    root,
    title: 'Probe spec with checklist'
  });
  const checked = validate(fs.readFileSync(withChecklist.filePath, 'utf8'), { mode: 'authoring' });
  assert.deepEqual(errorCodes(checked), [...PENDING_CODES].sort(), 'checklist scaffold carries only the pending pair');
  assert.deepEqual(warningCodes(checked), [], 'local scaffold carries no warnings');

  const withoutChecklist = createNewSpec('Plain prose requirement without a checklist', {
    root,
    title: 'Probe spec without checklist'
  });
  const plain = validate(fs.readFileSync(withoutChecklist.filePath, 'utf8'), { mode: 'authoring' });
  assert.deepEqual(errorCodes(plain), [...PENDING_CODES].sort(), 'plain scaffold carries only the pending pair');

  const emptySketch = synthesizeCanonicalSpec({
    id: null,
    slug: '00196-empty-sketch',
    title: 'Empty sketch scaffold',
    source: 'local',
    description: 'Plain prose with no source checklist.',
    acceptanceCriteria: [],
    isTracker: false
  });
  const emptyResult = validate(emptySketch, { mode: 'authoring' });
  assert.deepEqual(errorCodes(emptyResult), [...PENDING_CODES].sort(), 'empty sketch still carries only the pending pair');
  assert.ok(!emptySketch.includes('- The system'), 'no acceptance criterion is fabricated for an empty sketch');
});

test('00195 AC1: tracker import scaffolds with and without a checklist carry only pending codes and the tracker warning', async (t) => {
  const root = setupWorkspace();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const withChecklist = await importRemoteSpec({
    root,
    provider: 'github',
    id: '601',
    scmProvider: providerFor({
      title: 'Tracker checklist fixture',
      description: 'Tracker state persistence with legacy records.',
      acceptanceCriteria: ['Checklist item one', 'Checklist item two']
    })
  });
  const checked = validate(fs.readFileSync(withChecklist.filePath, 'utf8'), { mode: 'authoring' });
  assert.deepEqual(errorCodes(checked), [...PENDING_CODES].sort(), 'tracker scaffold carries only the pending pair');
  assert.deepEqual(warningCodes(checked), ['invariants-scaffold'], 'tracker scaffold carries only the invariants warning');

  const withoutChecklist = await importRemoteSpec({
    root,
    provider: 'github',
    id: '602',
    scmProvider: providerFor({
      title: 'Tracker prose fixture',
      description: 'Tracker state persistence with legacy records and no checklist.',
      acceptanceCriteria: []
    })
  });
  const plain = validate(fs.readFileSync(withoutChecklist.filePath, 'utf8'), { mode: 'authoring' });
  assert.deepEqual(errorCodes(plain), [...PENDING_CODES].sort(), 'checklist-free tracker scaffold carries only the pending pair');
  assert.deepEqual(warningCodes(plain), ['invariants-scaffold'], 'checklist-free tracker scaffold carries only the invariants warning');
});

test('00195 AC4: complete structured remote input returns an authoring-clean body', async (t) => {
  const root = setupWorkspace();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const calls = [];
  const spy = {
    async createWorkItem(options) {
      calls.push(options);
      return { id: '700', title: options.title || '', url: 'https://github.com/org/repo/issues/700', state: 'open' };
    }
  };

  const created = await createRemoteIssue({
    root,
    title: 'Complete structured fixture',
    description: 'Complete structured input with steps and EARS criteria.',
    steps: [{ text: 'Render the canonical body.', doneWhen: 'validation passes.' }],
    acceptanceCriteria: ['The system shall validate the structured body before creating a remote issue.'],
    scmProvider: spy,
    provider: 'github'
  });
  assert.equal(calls.length, 1, 'complete structured input creates exactly once');
  const result = validate(created.body, { mode: 'authoring' });
  assert.equal(result.ok, true, `complete structured body is authoring-clean: ${JSON.stringify(result.errors)}`);
  assert.deepEqual(errorCodes(result), []);
  assert.deepEqual(warningCodes(result), []);
});

test('00195 AC5: incomplete or non-EARS structured input refuses naming the missing-criteria code before any provider call', async (t) => {
  const root = setupWorkspace();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const missingCalls = [];
  const missingSpy = {
    async createWorkItem(options) {
      missingCalls.push(options);
      return { id: '701', title: options.title || '', url: 'https://github.com/org/repo/issues/701' };
    }
  };
  await assert.rejects(
    () => createRemoteIssue({
      root,
      title: 'Missing criteria fixture',
      description: 'Structured input with steps but no criteria.',
      steps: [{ text: 'Render the body.', doneWhen: 'validation passes.' }],
      scmProvider: missingSpy,
      provider: 'github'
    }),
    (err) => {
      assert.match(err.message, /acceptance-criteria/, 'refusal names the missing-criteria code');
      return true;
    }
  );
  assert.equal(missingCalls.length, 0, 'missing criteria never reaches the provider');

  const nonEarsCalls = [];
  const nonEarsSpy = {
    async createWorkItem(options) {
      nonEarsCalls.push(options);
      return { id: '702', title: options.title || '', url: 'https://github.com/org/repo/issues/702' };
    }
  };
  await assert.rejects(
    () => createRemoteIssue({
      root,
      title: 'Non-EARS criteria fixture',
      description: 'Structured input whose criteria are not EARS.',
      steps: [{ text: 'Render the body.', doneWhen: 'validation passes.' }],
      acceptanceCriteria: ['render the body somehow'],
      scmProvider: nonEarsSpy,
      provider: 'github'
    }),
    (err) => {
      assert.match(err.message, /ac-ears/, 'refusal names the non-EARS criteria code');
      return true;
    }
  );
  assert.equal(nonEarsCalls.length, 0, 'non-EARS criteria never reaches the provider');
});

test('00195 AC8/AC9: area-conflict ignores generic document tokens while genuine conflicts still fail', () => {
  const base = () => canonicalSpec({
    id: null,
    slug: '00196-area-fixture',
    title: 'Area conflict fixture',
    source: 'local',
    status: 'draft',
    acs: ['The system shall keep working.'],
    extraPlan: '### Design Intent\n\nKeep the contract stable.'
  });

  const generic = base()
    .replace('Out of scope: Legacy specification formats.', 'Out of scope: do not modify the specification file name in specs.')
    .replace('1. Apply the fixture.', '1. Update the file name in the specification.');
  const genericResult = validate(generic, { mode: 'authoring' });
  assert.equal(genericResult.ok, true, `generic-token overlap alone must not report area-conflict: ${JSON.stringify(genericResult.errors)}`);
  assert.ok(!(genericResult.errors || []).some((e) => e.code === 'area-conflict'));

  const conflict = base()
    .replace('Out of scope: Legacy specification formats.', 'Out of scope: batch rewrite of existing specs is forbidden.')
    .replace('1. Apply the fixture.', '1. Batch-rewrite every existing spec to canonical in place.');
  const conflictResult = validate(conflict, { mode: 'authoring' });
  assert.equal(conflictResult.ok, false, 'three non-generic overlapping tokens still report area-conflict');
  assert.ok((conflictResult.errors || []).some((e) => e.code === 'area-conflict'));
});
