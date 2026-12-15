'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const { createScmProvider } = require('../skills/sdw-spec/scripts/scm_provider_contract.cjs');

test('GitHub checkPrStatus falls back to statusCheckRollup when gh lacks pr checks --json', async () => {
  const commands = [];
  const provider = createScmProvider('github', {
    executor: (cmd) => {
      commands.push(cmd);
      if (cmd.includes('gh pr checks')) {
        const err = new Error('unknown flag: --json');
        err.stderr = 'unknown flag: --json';
        throw err;
      }
      if (cmd.includes('gh pr view')) {
        return JSON.stringify({
          statusCheckRollup: [
            { __typename: 'CheckRun', name: 'test', status: 'COMPLETED', conclusion: 'SUCCESS', detailsUrl: 'https://example.test/1' },
            { __typename: 'StatusContext', context: 'review', state: 'PENDING', targetUrl: 'https://example.test/2' }
          ]
        });
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  const status = await provider.checkPrStatus(42);
  assert.ok(commands.some(c => c.includes('gh pr view 42 --json statusCheckRollup')), 'falls back to statusCheckRollup');
  assert.equal(status.checks.length, 2);
  assert.equal(status.pendingCount, 1);
  assert.equal(status.failedCount, 0);
  assert.equal(status.allPassed, false);
  assert.equal(status.completed, false);
});

test('GitHub checkPrStatus maps in-progress CheckRun status to pending, not malformed (00137 delivery regression)', async () => {
  const provider = createScmProvider('github', {
    executor: (cmd) => {
      if (cmd.includes('gh pr checks')) {
        const err = new Error('unknown flag: --json');
        err.stderr = 'unknown flag: --json';
        throw err;
      }
      if (cmd.includes('gh pr view')) {
        return JSON.stringify({
          statusCheckRollup: [
            { __typename: 'CheckRun', name: 'review', status: 'IN_PROGRESS', conclusion: '', detailsUrl: 'https://example.test/1' },
            { __typename: 'CheckRun', name: 'test', status: 'QUEUED', conclusion: '', detailsUrl: 'https://example.test/2' }
          ]
        });
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  const status = await provider.checkPrStatus(42);
  assert.equal(status.rollupMalformed, false);
  assert.equal(status.checks.length, 2);
  assert.deepEqual(status.checks.map(c => c.bucket), ['pending', 'pending']);
  assert.equal(status.pendingCount, 2);
  assert.equal(status.allPassed, false);
  assert.equal(status.completed, false);
});

test('GitHub checkPrStatus maps REQUESTED to pending and STALE/ERROR conclusions to failed (00137 review)', async () => {
  const provider = createScmProvider('github', {
    executor: (cmd) => {
      if (cmd.includes('gh pr checks')) {
        const err = new Error('unknown flag: --json');
        err.stderr = 'unknown flag: --json';
        throw err;
      }
      if (cmd.includes('gh pr view')) {
        return JSON.stringify({
          statusCheckRollup: [
            { __typename: 'CheckRun', name: 'queued-check', status: 'REQUESTED', conclusion: '', detailsUrl: 'https://example.test/1' },
            { __typename: 'CheckRun', name: 'stale-check', status: 'COMPLETED', conclusion: 'STALE', detailsUrl: 'https://example.test/2' },
            { __typename: 'StatusContext', context: 'errored-check', state: 'ERROR', targetUrl: 'https://example.test/3' }
          ]
        });
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  const status = await provider.checkPrStatus(42);
  assert.equal(status.rollupMalformed, false);
  assert.deepEqual(status.checks.map(c => c.bucket), ['pending', 'fail', 'fail']);
  assert.equal(status.pendingCount, 1);
  assert.equal(status.failedCount, 2);
  assert.equal(status.allPassed, false);
  assert.equal(status.completed, false);
});

test('GitHub checkPrStatus mirrors conclusion mapping for status-field terminal values (00137 review round 2)', async () => {
  const providerFor = (rows) => createScmProvider('github', {
    executor: (cmd) => {
      if (cmd.includes('gh pr checks')) {
        const err = new Error('unknown flag: --json');
        err.stderr = 'unknown flag: --json';
        throw err;
      }
      if (cmd.includes('gh pr view')) return JSON.stringify({ statusCheckRollup: rows });
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  const status = await providerFor([
    { __typename: 'CheckRun', name: 'action-required-check', status: 'ACTION_REQUIRED', conclusion: '', detailsUrl: 'https://example.test/1' },
    { __typename: 'CheckRun', name: 'skipped-check', status: 'SKIPPED', conclusion: '', detailsUrl: 'https://example.test/2' },
    { __typename: 'CheckRun', name: 'cancelled-check', status: 'CANCELLED', conclusion: '', detailsUrl: 'https://example.test/3' }
  ]).checkPrStatus(42);
  assert.equal(status.rollupMalformed, false);
  assert.deepEqual(status.checks.map(c => c.bucket), ['fail', 'skipping', 'cancel']);
  assert.equal(status.failedCount, 2);

  const completedEmpty = await providerFor([
    { __typename: 'CheckRun', name: 'verdictless-check', status: 'COMPLETED', conclusion: '', detailsUrl: 'https://example.test/4' }
  ]).checkPrStatus(42);
  assert.equal(completedEmpty.checks[0].bucket, 'unknown');
  assert.equal(completedEmpty.rollupMalformed, true);
});

test('GitHub checkPrStatus flags null rollup rows as malformed instead of throwing (00137 review round 3)', async () => {
  const jsonProvider = createScmProvider('github', {
    executor: (cmd) => {
      if (cmd.includes('gh pr checks')) return '[null]';
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });
  const jsonStatus = await jsonProvider.checkPrStatus(42);
  assert.equal(jsonStatus.rollupMalformed, true, '--json path: a null row is malformed, not a crash');

  const legacyProvider = createScmProvider('github', {
    executor: (cmd) => {
      if (cmd.includes('gh pr checks')) {
        const err = new Error('unknown flag: --json');
        err.stderr = 'unknown flag: --json';
        throw err;
      }
      if (cmd.includes('gh pr view')) return JSON.stringify({ statusCheckRollup: [null] });
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });
  const legacyStatus = await legacyProvider.checkPrStatus(42);
  assert.equal(legacyStatus.rollupMalformed, true, 'legacy path: a null row is malformed, not a crash');
  assert.equal(legacyStatus.checks[0].bucket, 'unknown');
});
