const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync, spawnSync } = require('child_process');

const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
const gateRecord = require('../skills/sdw-run/scripts/gate_record.cjs');
const { createScmProvider } = require('../skills/sdw-spec/scripts/scm_provider_contract.cjs');

function setupTestWorkspace() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-test-'));
  const sdwDir = path.join(tmpDir, '.sdw');
  fs.mkdirSync(sdwDir, { recursive: true });
  fs.mkdirSync(path.join(sdwDir, 'state'), { recursive: true });

  const config = {
    scmProvider: 'none',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: false,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false
  };
  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');

  return { tmpDir, sdwDir, config };
}

function writeRunState(tmpDir, runId, state) {
  const stateDir = path.join(tmpDir, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  const stateFilePath = path.join(stateDir, `${runId}.state.json`);
  fs.writeFileSync(stateFilePath, JSON.stringify(state, null, 2), 'utf8');
  return stateFilePath;
}

function completedRunState(overrides = {}) {
  return {
    runId: 'run-00050',
    status: 'completed',
    score: 9,
    steps: {
      4: { step: 4, name: 'code_review', status: 'completed' },
      6: { step: 6, name: 'conformance_score', status: 'completed' },
      7: { step: 7, name: 'delegated_review', status: 'completed' },
      8: { step: 8, name: 'pr_preparation', status: 'in_progress' }
    },
    ...overrides
  };
}

function writePrepareSection(tmpDir, fileName = 'AGENTS.md') {
  fs.writeFileSync(
    path.join(tmpDir, fileName),
    '# Agent Instructions\n\n## Prepare before push\n\n- Run the packaging check.\n',
    'utf8'
  );
}

function writeIssueSpec(projectRoot, slug, { id = null, source = 'local', title = 'Issue linked specification' } = {}) {
  const specsDir = path.join(projectRoot, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const idLine = id === null ? 'null' : JSON.stringify(String(id));
  fs.writeFileSync(
    path.join(specsDir, `${slug}.md`),
    `---\nid: ${idLine}\nslug: ${slug}\ntitle: "${title}"\nsource: ${source}\nstatus: draft\n---\n\n# Specification — ${title}\n`,
    'utf8'
  );
}

test('sdw-ship-pr - AC8: scmProvider "none" skips remote PR creation cleanly', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master'
    });

    assert.strictEqual(report.success, true);
    assert.strictEqual(report.shipStatus, 'delivered_local');
    assert.strictEqual(report.pullRequest, null);
    assert.strictEqual(report.pushed, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - AC11: dry-run mode simulates branch push and PR creation without mutations', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  config.pushDelivery = true;

  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'feature/test-branch',
      base: 'master',
      dryRun: true
    });

    assert.strictEqual(report.success, true);
    assert.strictEqual(report.pushed, true);
    assert.ok(report.pullRequest);
    assert.strictEqual(report.pullRequest.dryRun, true);
    assert.strictEqual(report.shipStatus, 'delivered');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - AC4, AC5: pre-PR gate failure halts execution', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.prePrCommand = 'node -e "process.exit(1)"';

  try {
    await assert.rejects(
      async () => {
        await sdwShipPr.runShipPr({
          projectRoot: tmpDir,
          config,
          head: 'develop'
        });
      },
      /prePrCommand failed/
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - AC16, AC17: Review convergence loop fixes issues, adds summary comment, and resolves thread', async () => {
  const calls = [];
  let threadResolved = false;
  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (cmd.includes('--input')) {
      const match = cmd.match(/--input\s+"([^"]+)"/);
      if (match && fs.existsSync(match[1])) {
        const fileContent = fs.readFileSync(match[1], 'utf8');
        calls.push(fileContent);
        if (fileContent.includes('resolveReviewThread')) {
          threadResolved = true;
          return JSON.stringify({ data: { resolveReviewThread: { thread: { isResolved: true } } } });
        }
        if (fileContent.includes('reviewThreads')) {
          return JSON.stringify({
            data: {
              repository: {
                pullRequest: {
                  reviewThreads: {
                    nodes: [
                      {
                        id: 'PRRT_kwTEST123',
                        isResolved: threadResolved,
                        path: 'src/index.js',
                        line: 10,
                        comments: {
                          nodes: [
                            { id: 'PRRC_1', body: 'Missing null check on config object', author: { login: 'reviewer' } }
                          ]
                        }
                      }
                    ]
                  }
                }
              }
            }
          });
        }
      }
    }
    if (cmd.includes('pr checks')) {
      return JSON.stringify([
        { name: 'ci/build', state: 'pass', bucket: 'pass' }
      ]);
    }
    if (cmd.includes('gh repo view')) {
      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    }
    if (cmd.includes('gh api graphql') && cmd.includes('reviewThreads')) {
      return JSON.stringify({
        data: {
          repository: {
            pullRequest: {
              reviewThreads: {
                nodes: [
                  {
                    id: 'PRRT_kwTEST123',
                    isResolved: false,
                    path: 'src/index.js',
                    line: 10,
                    comments: {
                      nodes: [
                        { id: 'PRRC_1', body: 'Missing null check on config object', author: { login: 'reviewer' } }
                      ]
                    }
                  }
                ]
              }
            }
          }
        }
      });
    }
    if (cmd.includes('resolveReviewThread')) {
      return JSON.stringify({ data: { resolveReviewThread: { thread: { isResolved: true } } } });
    }
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
    }
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) {
      return '/usr/bin/gh';
    }
    if (cmd.includes('gh auth status')) {
      return 'Logged in';
    }
    return '';
  };

  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  config.scmCodeReviewEnabled = true;

  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      threadFixer: async () => ({ fixed: true, summary: 'Added the missing null check and verified tests' })
    }, fakeExecutor);

    assert.strictEqual(report.success, true);
    assert.strictEqual(report.reviewConvergence.enabled, true);
    assert.strictEqual(report.reviewConvergence.resolvedThreads, 1);
    assert.strictEqual(report.reviewConvergence.issuesFixed.length, 1);
    assert.ok(report.reviewConvergence.issuesFixed[0].resolution.includes('Resolved review issue'));

    // Verify GraphQL mutation was invoked to reply with summary AND resolve the thread
    const resolveMutation = calls.find(c => c.includes('resolveReviewThread') && c.includes('addPullRequestReviewThreadReply'));
    assert.ok(resolveMutation, 'Should have executed GraphQL mutation to reply and resolve thread');
    assert.ok(resolveMutation.includes('<!-- resolution-reply -->'), 'Must include resolution-reply marker');
    assert.ok(resolveMutation.includes('Summary:'), 'Must include resolution summary describing how issue was solved');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - AzureDevOpsProvider resolveReviewThread adds summary comment and patches status to fixed', async () => {
  const commands = [];
  const adoExecutor = (cmd) => {
    commands.push(cmd);
    if (cmd.includes('pullRequestThreads') && cmd.includes('GET')) {
      return JSON.stringify({
        value: [
          {
            id: 101,
            status: 'active',
            comments: [{ id: 1, content: 'Please handle undefined input', author: { displayName: 'Reviewer' } }]
          }
        ]
      });
    }
    return JSON.stringify({ id: 101, status: 'fixed' });
  };

  const provider = createScmProvider('ado', { executor: adoExecutor });
  const result = await provider.resolveReviewThread({
    prNumber: '500',
    threadId: '101',
    comment: 'Added undefined check to avoid TypeError',
    model: 'deepseek-chat'
  });

  assert.strictEqual(result.resolved, true);
  assert.strictEqual(result.threadId, '101');
  assert.ok(result.comment.includes('Added undefined check to avoid TypeError'));
  assert.ok(result.comment.includes('<!-- resolution-reply -->'));
  assert.ok(result.comment.includes('LLM model: deepseek-chat'));

  // Verify POST comment was called
  const commentCall = commands.find(c => c.includes('pullRequestThreadComments') && c.includes('POST'));
  assert.ok(commentCall, 'Must call POST pullRequestThreadComments');

  // Verify PATCH thread status was called
  const patchCall = commands.find(c => c.includes('pullRequestThreads') && c.includes('PATCH'));
  assert.ok(patchCall, 'Must call PATCH pullRequestThreads to set status to fixed');
});

test('sdw-ship-pr - AC14: Router routes PR shipping and review convergence intents to sdw-ship-pr', () => {
  const sdwRouter = require('../skills/sdw-router/scripts/sdw_router.cjs');
  const routeExplicit = sdwRouter.routePrompt('Please run /sdw-ship-pr --dry-run');
  assert.strictEqual(routeExplicit.matched, true);
  assert.strictEqual(routeExplicit.targetSkill, 'sdw-ship-pr');

  const routeKeyword = sdwRouter.routePrompt('Check pre-PR requirements and ship a pull request for develop');
  assert.strictEqual(routeKeyword.matched, true);
  assert.strictEqual(routeKeyword.targetSkill, 'sdw-ship-pr');
});

test('sdw-ship-pr - CLI --json mode produces strictly machine-readable JSON on stdout', () => {
  const scriptPath = path.resolve(__dirname, '../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
  const { execSync } = require('child_process');

  const stdout = execSync(`node "${scriptPath}" --dry-run --json`, {
    cwd: path.resolve(__dirname, '..'),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });

  // Must parse as valid JSON directly without throwing
  let parsed;
  assert.doesNotThrow(() => {
    parsed = JSON.parse(stdout);
  }, 'stdout must be strictly parseable JSON with no progress log contamination');

  assert.strictEqual(typeof parsed, 'object');
  assert.ok('success' in parsed);
  assert.ok('shipStatus' in parsed);
  assert.ok('prePrPassed' in parsed);
});



test('sdw-ship-pr - active threads are not resolved without a verified fixer', async () => {
  const calls = [];
  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (cmd.includes('--input')) {
      const match = cmd.match(/--input\s+"([^"]+)"/);
      if (match && fs.existsSync(match[1])) {
        const fileContent = fs.readFileSync(match[1], 'utf8');
        if (fileContent.includes('reviewThreads')) {
          return JSON.stringify({
            data: {
              repository: {
                pullRequest: {
                  reviewThreads: {
                    nodes: [
                      {
                        id: 'PRRT_kwTEST123',
                        isResolved: false,
                        path: 'src/index.js',
                        line: 10,
                        comments: {
                          nodes: [{ id: 'PRRC_1', body: 'Missing null check', author: { login: 'reviewer' } }]
                        }
                      }
                    ]
                  }
                }
              }
            }
          });
        }
      }
    }
    if (cmd.includes('pr checks')) {
      return JSON.stringify([{ name: 'ci/build', state: 'pass', bucket: 'pass' }]);
    }
    if (cmd.includes('gh repo view')) {
      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    }
    if (cmd.includes('gh api graphql') && cmd.includes('reviewThreads')) {
      return JSON.stringify({
        data: {
          repository: {
            pullRequest: {
              reviewThreads: {
                nodes: [
                  {
                    id: 'PRRT_kwTEST123',
                    isResolved: false,
                    path: 'src/index.js',
                    line: 10,
                    comments: {
                      nodes: [{ id: 'PRRC_1', body: 'Missing null check', author: { login: 'reviewer' } }]
                    }
                  }
                ]
              }
            }
          }
        }
      });
    }
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
    }
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    return '';
  };

  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  config.scmCodeReviewEnabled = true;

  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0
    }, fakeExecutor);

    assert.strictEqual(report.success, false);
    assert.strictEqual(report.shipStatus, 'review_pending');
    assert.strictEqual(report.reviewConvergence.resolvedThreads, 0);
    assert.strictEqual(report.reviewConvergence.pendingThreads.length, 1);
    assert.strictEqual(
      calls.some(c => c.includes('resolveReviewThread')),
      false,
      'No thread may be resolved without a verified fix'
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

function setupPreemptionWorkspace(checkScript) {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  config.scmCodeReviewEnabled = true;
  const calls = [];
  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (cmd.includes('pr checks --help')) {
      return '';
    }
    if (cmd.includes('pr checks')) {
      return JSON.stringify(checkScript());
    }
    if (cmd.includes('reviewThreads')) {
      const fileMatch = cmd.match(/--input\s+"([^"]+)"/);
      if (fileMatch && fs.existsSync(fileMatch[1])) {
        const fileContent = fs.readFileSync(fileMatch[1], 'utf8');
        if (!fileContent.includes('reviewThreads')) return '';
      }
      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
    }
    if (cmd.includes('gh repo view')) {
      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    }
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
    }
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    return '';
  };
  return { tmpDir, config, calls, fakeExecutor };
}

test('sdw-ship-pr - superseded checks are not treated as failures', async () => {
  const { tmpDir, config, fakeExecutor } = setupPreemptionWorkspace(() => [
    { name: 'review', state: 'cancelled', bucket: 'fail' },
    { name: 'ci/build', state: 'pending', bucket: 'pending' }
  ]);
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0
    }, fakeExecutor);

    assert.strictEqual(report.shipStatus, 'review_pending');
    assert.deepStrictEqual(report.reviewConvergence.failingChecks, [], 'cancelled checks must not be reported as failing');
    assert.strictEqual(report.reviewConvergence.supersededChecks.length, 1, 'cancelled check must be reported as superseded');
    assert.strictEqual(report.reviewConvergence.preemptions, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - terminal CI states are treated as failing checks, not superseded', async () => {
  const { tmpDir, config, fakeExecutor } = setupPreemptionWorkspace(() => [
    { name: 'review', state: 'timed_out', bucket: 'fail' },
    { name: 'ci/build', state: 'startup_failure', bucket: 'fail' }
  ]);
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0
    }, fakeExecutor);

    assert.strictEqual(report.shipStatus, 'review_pending');
    assert.deepStrictEqual(report.reviewConvergence.supersededChecks, [], 'terminal CI states must not be reported as superseded');
    assert.strictEqual(report.reviewConvergence.failingChecks.length, 2, 'timed_out and startup_failure must feed the blocker path');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - concurrent push preemption resets the convergence window instead of halting', async () => {
  const scripted = [
    [{ name: 'review', state: 'cancelled', bucket: 'fail' }],
    [{ name: 'review', state: 'pending', bucket: 'pending' }],
    [{ name: 'review', state: 'pending', bucket: 'pending' }],
    [{ name: 'review', state: 'pass', bucket: 'pass' }]
  ];
  let call = 0;
  const { tmpDir, config, fakeExecutor } = setupPreemptionWorkspace(() => scripted[Math.min(call++, scripted.length - 1)]);
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 0
    }, fakeExecutor);

    assert.strictEqual(report.reviewConvergence.preemptions, 1, 'superseded run must trigger one adaptation');
    assert.strictEqual(report.reviewConvergence.converged, true, 'replacement run must be followed to convergence');
    assert.strictEqual(report.success, true);
    assert.strictEqual(report.shipStatus, 'delivered');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - preemption budget cap falls back to review_pending', async () => {
  const scripted = [
    [{ name: 'review', state: 'cancelled', bucket: 'fail' }],
    [{ name: 'review', state: 'pending', bucket: 'pending' }],
    [{ name: 'review', state: 'pass', bucket: 'pass' }]
  ];
  let call = 0;
  const { tmpDir, config, fakeExecutor } = setupPreemptionWorkspace(() => scripted[Math.min(call++, scripted.length - 1)]);
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 0,
      maxPreemptions: 0
    }, fakeExecutor);

    assert.strictEqual(report.reviewConvergence.preemptions, 0, 'no adaptation allowed when budget is zero');
    assert.strictEqual(report.shipStatus, 'review_pending');
    assert.strictEqual(report.success, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - waits for a queued check run to start before watching', async () => {
  const scripted = [
    [],
    [],
    [{ name: 'review', state: 'pending', bucket: 'pending' }],
    [{ name: 'review', state: 'pass', bucket: 'pass' }]
  ];
  let call = 0;
  const { tmpDir, config, fakeExecutor } = setupPreemptionWorkspace(() => scripted[Math.min(call++, scripted.length - 1)]);
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 1,
      checksStartTimeoutMs: 500,
      checksStartIntervalMs: 20
    }, fakeExecutor);

    assert.strictEqual(report.reviewConvergence.checksStart.detected, true, 'A queued run must be detected once it starts');
    assert.ok(report.reviewConvergence.checksStart.polls >= 2, 'Detection must poll until the provider reports a check');
    assert.strictEqual(report.reviewConvergence.converged, true, 'The loop converges on the run that started');
    assert.strictEqual(report.shipStatus, 'delivered');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - a pipeline that never starts is bounded by the start timeout', async () => {
  const { tmpDir, config, fakeExecutor } = setupPreemptionWorkspace(() => []);
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 1,
      checksStartTimeoutMs: 120,
      checksStartIntervalMs: 30
    }, fakeExecutor);

    assert.strictEqual(report.reviewConvergence.checksStart.detected, false, 'A pipeline that never starts must time out');
    assert.ok(report.reviewConvergence.checksStart.polls >= 2, 'Detection polls more than once before giving up');
    assert.ok(report.reviewConvergence.checksStart.waitedMs >= 20, 'The start wait must actually elapse before falling back');
    assert.strictEqual(report.reviewConvergence.converged, false);
    assert.strictEqual(report.shipStatus, 'review_pending');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - locateStateFile honors the configured stateDir token', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-state-dir-'));
  try {
    const stateDir = path.join(tmpDir, 'build', 'state');
    fs.mkdirSync(stateDir, { recursive: true });
    const stateFile = path.join(stateDir, 'run-123.state.json');
    fs.writeFileSync(stateFile, '{}', 'utf8');

    const located = sdwShipPr.locateStateFile(tmpDir, 'run-123', null, {
      stateDir: '{projectRoot}/build/state'
    });
    assert.strictEqual(located, stateFile);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - resolveReviewThread rejects GraphQL application errors', async () => {
  const provider = createScmProvider('github', {
    executor: (cmd) => {
      if (cmd.includes('gh api graphql')) {
        return JSON.stringify({ errors: [{ message: 'permission denied' }] });
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  await assert.rejects(
    () => provider.resolveReviewThread({ prNumber: 42, threadId: 'PRRT_kwTEST', comment: 'fixed' }),
    /GraphQL mutation failed: permission denied/
  );
});

test('sdw-ship-pr - subcommands cmdListThreads, cmdResolveThread, cmdCheckStatus operate correctly', async () => {
  const fakeExecutor = (cmd) => {
    if (cmd.includes('--input')) {
      const match = cmd.match(/--input\s+"([^"]+)"/);
      if (match && fs.existsSync(match[1])) {
        const fileContent = fs.readFileSync(match[1], 'utf8');
        if (fileContent.includes('resolveReviewThread')) {
          return JSON.stringify({ data: { resolveReviewThread: { thread: { isResolved: true } } } });
        }
        if (fileContent.includes('reviewThreads')) {
          return JSON.stringify({
            data: {
              repository: {
                pullRequest: {
                  reviewThreads: {
                    nodes: [
                      {
                        id: 'PRRT_kw101',
                        isResolved: false,
                        path: 'src/app.js',
                        line: 12,
                        comments: { nodes: [{ id: 'PRRC_1', body: 'Missing check' }] }
                      }
                    ]
                  }
                }
              }
            }
          });
        }
      }
    }
    if (cmd.includes('resolveReviewThread')) {
      return JSON.stringify({ data: { resolveReviewThread: { thread: { isResolved: true } } } });
    }
    if (cmd.includes('pr checks')) {
      return JSON.stringify([{ name: 'test', state: 'pass', bucket: 'pass' }]);
    }
    if (cmd.includes('gh repo view')) {
      return JSON.stringify({ owner: { login: 'owner' }, name: 'repo' });
    }
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) {
      return '/usr/bin/gh';
    }
    if (cmd.includes('gh auth status')) {
      return 'Logged in';
    }
    return '';
  };

  const listRes = await sdwShipPr.cmdListThreads({ pr: '42', provider: 'github' }, fakeExecutor);
  assert.strictEqual(listRes.activeCount, 1);
  assert.strictEqual(listRes.threads[0].id, 'PRRT_kw101');

  const resolveRes = await sdwShipPr.cmdResolveThread({
    pr: '42',
    threadId: 'PRRT_kw101',
    comment: 'Applied fix in commit abc1234',
    provider: 'github'
  }, fakeExecutor);
  assert.strictEqual(resolveRes.resolved, true);

  const statusRes = await sdwShipPr.cmdCheckStatus({ pr: '42', provider: 'github' }, fakeExecutor);
  assert.strictEqual(statusRes.allPassed, true);
});


test('sdw-ship-pr - pre-PR test gate receives verification.timeoutMs', async () => {
  const calls = [];
  const fakeExecutor = (cmd, opts) => {
    calls.push({ cmd, opts });
    return '';
  };
  const { tmpDir, config } = setupTestWorkspace();
  config.runAllTests = true;
  config.verification = { ...(config.verification || {}), testCommand: 'npm test', timeoutMs: 1234 };

  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master'
    }, fakeExecutor);

    assert.strictEqual(report.success, true);
    const testCall = calls.find(call => call.cmd === 'npm test');
    assert.ok(testCall, 'Test command must be executed');
    assert.strictEqual(testCall.opts && testCall.opts.timeout, 1234);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - resolveReviewThread does not duplicate the resolution marker', async () => {
  const executor = (cmd) => {
    if (cmd.includes('gh api graphql')) {
      return JSON.stringify({ data: { resolveReviewThread: { thread: { isResolved: true } } } });
    }
    return '';
  };
  const provider = createScmProvider('github', { executor });
  const result = await provider.resolveReviewThread({
    prNumber: 3,
    threadId: 'PRRT_fake',
    comment: '<!-- resolution-reply -->\nFixed in the current tree.',
    model: 'sdw-ship-pr'
  });
  assert.strictEqual(result.resolved, true);
  const count = (result.comment.match(/<!-- resolution-reply -->/g) || []).length;
  assert.strictEqual(count, 1, 'marker must appear exactly once even when the caller pre-prefixes it');
});

test('sdw-ship-pr - prePrCommand commit stages only files it created', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.' + 'name "SDW Tester"', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: tmpDir, stdio: 'ignore' });
  fs.writeFileSync(path.join(tmpDir, 'baseline.txt'), 'baseline', 'utf8');
  execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git commit -m "baseline"', { cwd: tmpDir, stdio: 'ignore' });
  fs.writeFileSync(path.join(tmpDir, 'unrelated.txt'), 'keep me uncommitted', 'utf8');

  config.prePrCommand = 'node -e "require(\'fs\').writeFileSync(\'generated.txt\',\'x\')"';

  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master'
    });

    assert.strictEqual(report.success, true);
    const committed = execSync('git show --name-only --format= HEAD', { cwd: tmpDir, encoding: 'utf8' });
    assert.match(committed, /generated\.txt/);
    assert.doesNotMatch(committed, /unrelated\.txt/);
    const status = execSync('git status --porcelain', { cwd: tmpDir, encoding: 'utf8' });
    assert.match(status, /unrelated\.txt/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - active PR reuse complements PR description with amending delivery info', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  config.scmCodeReviewEnabled = false;

  const calls = [];
  let updatedBody = null;
  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 77, url: 'https://github.com/fake-owner/fake-repo/pull/77', headRefName: 'develop', baseRefName: 'master', title: 'Existing PR' }]);
    }
    if (cmd.includes('gh pr view 77 --json body')) {
      return JSON.stringify({ body: 'Initial PR Body' });
    }
    if (cmd.includes('gh repo view')) {
      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    }
    // Spec 00121: body amends go through REST PATCH pulls with a JSON --input file.
    if (cmd.includes('gh api') && cmd.includes('/pulls/') && cmd.includes('-X PATCH') && cmd.includes('--input')) {
      const match = cmd.match(/--input\s+"([^"]+)"/) || cmd.match(/--input\s+(\S+)/);
      if (match && fs.existsSync(match[1])) {
        updatedBody = JSON.parse(fs.readFileSync(match[1], 'utf8')).body;
      }
      return '{}';
    }
    if (cmd.includes('git rev-parse --short HEAD')) return 'abc1234';
    return '';
  };

  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      specSlug: '00026-ensure-hybrid-mode'
    }, fakeExecutor);

    assert.strictEqual(report.success, true);
    assert.strictEqual(report.shipStatus, 'delivered');
    assert.ok(report.pullRequest);
    assert.strictEqual(report.pullRequest.reused, true);
    assert.strictEqual(report.pullRequest.number, '77');
    assert.ok(updatedBody, 'PR description must be updated');
    assert.match(updatedBody, /Initial PR Body/);
    assert.match(updatedBody, /### Amending Delivery: 00026-ensure-hybrid-mode/);
    assert.match(updatedBody, /Commit: `abc1234`/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - active PR with review_pending adapts as non-blocking and records completed state step', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  config.scmCodeReviewEnabled = true;

  const stateDir = path.join(tmpDir, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  const runId = 'run-test-active-pr-nonblocking';
  const stateFilePath = path.join(stateDir, `${runId}.state.json`);
  fs.writeFileSync(stateFilePath, JSON.stringify({
    runId,
    status: 'in_progress',
    score: 9,
    steps: {
      4: { step: 4, name: 'code_review', status: 'completed' },
      6: { step: 6, name: 'conformance_score', status: 'completed' },
      7: { step: 7, name: 'delegated_review', status: 'completed' },
      8: { step: 8, name: 'pr_preparation', status: 'in_progress' }
    }
  }, null, 2), 'utf8');

  const fakeExecutor = (cmd) => {
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 88, url: 'https://github.com/fake-owner/fake-repo/pull/88', headRefName: 'develop', baseRefName: 'master' }]);
    }
    if (cmd.includes('pr checks')) {
      return JSON.stringify([{ name: 'review', state: 'pending', bucket: 'pending' }]);
    }
    if (cmd.includes('reviewThreads')) {
      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
    }
    if (cmd.includes('gh repo view')) {
      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    }
    return '';
  };

  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      runId,
      maxIterations: 1,
      pollIntervalMs: 0
    }, fakeExecutor);

    assert.strictEqual(report.shipStatus, 'review_pending');
    assert.strictEqual(report.nonBlocking, true);
    assert.strictEqual(report.adaptedActivePr, true);

    // Verify state file marks step 8 as completed
    const stateContent = JSON.parse(fs.readFileSync(stateFilePath, 'utf8'));
    assert.strictEqual(stateContent.steps[8].status, 'completed', 'Step 8 must be marked completed for non-blocking active PR adaptation');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Optional merge (--merge / --allow-merge): fire and forget after convergence
// ---------------------------------------------------------------------------

function setupMergeWorkspace(options = {}) {
  const calls = [];
  const failCommand = options.failCommand || null;
  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (failCommand && cmd.includes(failCommand)) {
      const err = new Error(`${failCommand} exited 1`);
      err.stderr = `${failCommand} exited 1`;
      throw err;
    }
    if (cmd.includes('--input')) {
      const match = cmd.match(/--input\s+"([^"]+)"/);
      if (match && fs.existsSync(match[1])) {
        const payload = fs.readFileSync(match[1], 'utf8');
        if (payload.includes('reviewThreads')) {
          const nodes = options.activeThread
            ? [{
                id: 'PRRT_kwTEST123',
                isResolved: false,
                path: 'src/index.js',
                line: 10,
                comments: { nodes: [{ id: 'PRRC_1', body: 'Missing null check', author: { login: 'reviewer' } }] }
              }]
            : [];
          return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes } } } } });
        }
      }
    }
    if (cmd.includes('gh pr view') && cmd.includes('--json state')) return 'MERGED';
    if (cmd.includes('pr checks')) return JSON.stringify([{ name: 'ci/build', state: 'pass', bucket: 'pass' }]);
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
    }
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh pr merge')) {
      if (options.mergeFailure) {
        const err = new Error(options.mergeFailure);
        err.stderr = options.mergeFailure;
        throw err;
      }
      return '';
    }
    return '';
  };

  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  config.scmCodeReviewEnabled = true;
  return { tmpDir, config, calls, fakeExecutor };
}

test('sdw-ship-pr - CLI --merge / --allow-merge flags are parsed and default to false', () => {
  assert.strictEqual(sdwShipPr.parseArgs(['--merge']).merge, true, '--merge enables the merge intent');
  assert.strictEqual(sdwShipPr.parseArgs(['--allow-merge']).merge, true, '--allow-merge is the same intent');
  assert.strictEqual(sdwShipPr.parseArgs(['--poll-pr']).merge, undefined, 'Merge is off unless requested');
  assert.strictEqual(sdwShipPr.parseArgs([]).merge, undefined, 'Default is no merge');
});

test('sdw-ship-pr - mergePullRequest builds the GitHub CLI command and surfaces failures', async () => {
  const issued = [];
  const provider = createScmProvider('github', { executor: (cmd) => { issued.push(cmd); return ''; } });

  const result = await provider.mergePullRequest({ prNumber: 42 });
  assert.strictEqual(result.merged, true);
  assert.strictEqual(issued[0], 'gh pr merge 42 --merge', 'Merges with the GitHub CLI');

  const squashProvider = createScmProvider('github', { executor: (cmd) => { issued.push(cmd); return ''; } });
  await squashProvider.mergePullRequest({ prNumber: 7, method: 'squash' });
  assert.strictEqual(issued[issued.length - 1], 'gh pr merge 7 --squash', 'Honours the merge method');

  const dryProvider = createScmProvider('github', { executor: () => { throw new Error('must not run'); } });
  const dryResult = await dryProvider.mergePullRequest({ prNumber: 42, dryRun: true });
  assert.strictEqual(dryResult.dryRun, true, 'Dry-run never invokes the CLI');

  const failingProvider = createScmProvider('github', {
    executor: () => { const err = new Error('Resource not accessible by integration'); err.stderr = 'Resource not accessible by integration'; throw err; }
  });
  await assert.rejects(
    () => failingProvider.mergePullRequest({ prNumber: 42 }),
    /GitHub mergePullRequest failed: Resource not accessible by integration/,
    'CLI failures are reported, not swallowed, by the contract'
  );

  await assert.rejects(
    () => createScmProvider('github', { executor: () => '' }).mergePullRequest({}),
    /prNumber is required/,
    'A missing PR number is rejected'
  );
});

test('sdw-ship-pr - mergePullRequest completes the pull request through the Azure DevOps CLI', async () => {
  const issued = [];
  const provider = createScmProvider('ado', { executor: (cmd) => { issued.push(cmd); return ''; } });

  const result = await provider.mergePullRequest({ prNumber: 512 });
  assert.strictEqual(result.merged, true);
  assert.strictEqual(issued[0], 'az repos pr update --id 512 --status completed --output json', 'Completes the PR with the Azure CLI');

  const dryResult = await createScmProvider('ado', { executor: () => { throw new Error('must not run'); } })
    .mergePullRequest({ prNumber: 512, dryRun: true });
  assert.strictEqual(dryResult.dryRun, true);
});

test('sdw-ship-pr - --merge merges the PR after convergence and records the outcome', async () => {
  const { tmpDir, config, calls, fakeExecutor } = setupMergeWorkspace();
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      merge: true
    }, fakeExecutor);

    assert.strictEqual(report.reviewConvergence.converged, true, 'Review converged first');
    assert.strictEqual(report.merge.requested, true);
    assert.strictEqual(report.merge.attempted, true, 'Merge is attempted once converged');
    assert.strictEqual(report.merge.ok, true);
    assert.strictEqual(report.merge.reason, null);
    assert.ok(calls.some(c => c.startsWith('gh pr merge 42') && c.includes('--auto')), 'The SCM merge command was issued with --auto');
    assert.strictEqual(report.success, true, 'Delivery stays successful');
    assert.strictEqual(report.shipStatus, 'delivered');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - CR-001 (round 4): merge.ok success supersedes earlier Step 8 ship failures but preserves push advisory and warnings', async () => {
  const { tmpDir, config, fakeExecutor } = setupMergeWorkspace();
  try {
    const runId = 'run-ship-merge-supersede';
    const now = new Date().toISOString();
    const stateFilePath = writeRunState(tmpDir, runId, completedRunState({
      runId,
      status: 'failed',
      errors: [
        { step: 8, timestamp: now, error: '[sdw-ship-pr] pre-PR gate failed: ack-prepare forwarding unavailable' },
        { step: 8, timestamp: now, error: 'second gate failed', stepFailure: true },
        { step: 8, timestamp: now, error: 'git push failed: remote rejected' },
        { step: 8, timestamp: now, error: 'step 8 warning history', warning: true },
        { step: 7, timestamp: now, error: 'step 7 historical error' }
      ]
    }));

    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      runId,
      maxIterations: 1,
      pollIntervalMs: 0,
      merge: true
    }, fakeExecutor);

    assert.strictEqual(report.merge.ok, true);
    const saved = JSON.parse(fs.readFileSync(stateFilePath, 'utf8'));
    assert.strictEqual(saved.status, 'completed');
    assert.strictEqual(saved.steps[8].output.merge.ok, true);
    assert.ok(!(saved.errors || []).some((e) => e.error.includes('pre-PR gate failed')), 'untagged pre-tag ship failure is superseded');
    assert.ok(!(saved.errors || []).some((e) => e.error === 'second gate failed'), 'tagged ship failure is superseded');
    assert.ok((saved.errors || []).some((e) => e.error === 'git push failed: remote rejected'), 'untagged git push advisory stays visible');
    assert.ok((saved.errors || []).some((e) => e.warning && e.error === 'step 8 warning history'), 'warnings are preserved');
    assert.ok((saved.errors || []).some((e) => e.step === 7), 'non-Step-8 errors are preserved');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - CR-001 (round 4): failure path tags the Step 8 entry stepFailure', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.prePrCommand = 'node -e "process.exit(1)"';
  try {
    const runId = 'run-ship-failure-tagged';
    const stateFilePath = writeRunState(tmpDir, runId, completedRunState({
      runId,
      status: 'in_progress',
      errors: []
    }));

    await assert.rejects(
      async () => {
        await sdwShipPr.runShipPr({
          projectRoot: tmpDir,
          config,
          head: 'develop',
          base: 'master',
          runId
        });
      },
      /prePrCommand failed/
    );

    const saved = JSON.parse(fs.readFileSync(stateFilePath, 'utf8'));
    const tagged = (saved.errors || []).filter((e) => e.step === 8 && /prePrCommand failed/.test(e.error || ''));
    assert.strictEqual(tagged.length, 1, 'exactly one Step 8 failure entry is recorded');
    assert.strictEqual(tagged[0].stepFailure, true, 'the ship failure entry is tagged as a step failure');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - a failing merge is recorded as awaiting_merge, not delivered (00108 AC1)', async () => {
  const { tmpDir, config, calls, fakeExecutor } = setupMergeWorkspace({ mergeFailure: 'Pull request is not mergeable: required status check pending' });
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      merge: true
    }, fakeExecutor);

    assert.strictEqual(report.merge.attempted, true);
    assert.strictEqual(report.merge.ok, false, 'The failure is recorded');
    assert.match(report.merge.error, /not mergeable/, 'The CLI message is preserved for audit');
    assert.strictEqual(report.success, false, 'A refused merge is not a successful delivery');
    assert.strictEqual(report.merge.status, 'awaiting_merge', 'A refused merge maps to awaiting_merge');
    assert.strictEqual(report.shipStatus, 'awaiting_merge', 'A refused merge must not coexist with an unqualified delivered verdict');
    assert.ok(calls.some(c => c.startsWith('gh pr merge')), 'The merge was still attempted');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - merge waits for convergence and is skipped when review did not converge', async () => {
  const { tmpDir, config, calls, fakeExecutor } = setupMergeWorkspace({ activeThread: true });
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      merge: true
    }, fakeExecutor);

    assert.strictEqual(report.reviewConvergence.converged, false);
    assert.strictEqual(report.merge.attempted, false, 'No merge without convergence');
    assert.strictEqual(report.merge.reason, 'review did not converge');
    assert.strictEqual(calls.some(c => c.startsWith('gh pr merge')), false, 'The merge command is never issued');
    assert.strictEqual(report.success, false, 'The PR stays pending review');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - merge is opt-in only', async () => {
  const { tmpDir, config, calls, fakeExecutor } = setupMergeWorkspace();
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0
    }, fakeExecutor);

    assert.strictEqual(report.merge, null, 'No merge state unless requested');
    assert.strictEqual(calls.some(c => c.startsWith('gh pr merge')), false, 'The merge command is never issued by default');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - merge records a skip reason when convergence is disabled', async () => {
  const { tmpDir, config, calls, fakeExecutor } = setupMergeWorkspace();
  config.scmCodeReviewEnabled = false;
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      merge: true
    }, fakeExecutor);

    assert.strictEqual(report.reviewConvergence.enabled, false, 'Convergence was not enabled');
    assert.strictEqual(report.merge.attempted, false);
    assert.strictEqual(report.merge.reason, 'review convergence disabled', 'The reason names the real cause, not "did not converge"');
    assert.strictEqual(calls.some(c => c.startsWith('gh pr merge')), false);
    assert.strictEqual(report.success, true, 'Delivery still succeeds without merge');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - merge keeps an audit record when the delivery fails before the merge step', async () => {
  const { tmpDir, config, fakeExecutor } = setupMergeWorkspace({ failCommand: 'failing-pre-pr' });
  config.prePrCommand = 'failing-pre-pr';
  try {
    let captured = null;
    await assert.rejects(
      () => sdwShipPr.runShipPr({
        projectRoot: tmpDir,
        config,
        head: 'develop',
        base: 'master',
        merge: true
      }, fakeExecutor),
      (err) => { captured = err; return /prePrCommand failed/.test(err.message); }
    );

    assert.ok(captured, 'The delivery failed at the pre-PR gate');
    assert.ok(captured.report, 'The partial report is attached to the error');
    assert.strictEqual(captured.report.merge.requested, true, 'Merge request is still audited');
    assert.strictEqual(captured.report.merge.attempted, false);
    assert.strictEqual(captured.report.merge.reason, 'delivery did not reach merge step');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - native watch: providers expose the capability and the probe is cached', () => {
  let probes = 0;
  const gh = createScmProvider('github', {
    executor: (cmd) => {
      probes++;
      return cmd.includes('gh run watch --help') ? 'FLAGS\n      --exit-status   Exit with non-zero status if run fails\n      --interval      Refresh interval' : '';
    }
  });
  assert.strictEqual(gh.supportsNativeWatch(), true);
  assert.strictEqual(gh.supportsNativeWatch(), true);
  assert.strictEqual(probes, 1, 'The capability probe is cached after the first call');

  const oldGh = createScmProvider('github', { executor: () => 'usage: gh run watch' });
  assert.strictEqual(oldGh.supportsNativeWatch(), false, 'Older gh CLIs without --watch fall back to polling');

  const ado = createScmProvider('ado', { executor: () => '' });
  assert.strictEqual(ado.supportsNativeWatch(), false, 'Azure DevOps has no native check watch');

  assert.strictEqual(sdwShipPr.parseArgs(['--no-native-watch']).nativeWatch, false);
  assert.strictEqual(sdwShipPr.parseArgs(['--native-watch']).nativeWatch, true);
  assert.strictEqual(sdwShipPr.parseArgs([]).nativeWatch, true);
});

test('sdw-ship-pr - native watch: run association uses check rollup links and the watch is timeout-bounded', async () => {
  const calls = [];
  const provider = createScmProvider('github', {
    executor: (cmd, opts) => {
      calls.push({ cmd, opts });
      if (cmd.includes('gh run watch --help')) return 'FLAGS\n      --exit-status   Exit with non-zero status if run fails\n      --interval      Refresh interval';
      if (cmd.includes('gh run watch')) {
        const err = new Error('command timed out');
        err.code = 'ETIMEDOUT';
        throw err;
      }
      if (cmd.includes('gh pr checks')) {
        return JSON.stringify([{ name: 'ci/build', state: 'pending', bucket: 'pending', link: 'https://github.com/fake-owner/fake-repo/actions/runs/999/job/1' }]);
      }
      return '';
    }
  });
  const watched = JSON.parse(await provider.watchPrChecks(42, { intervalSeconds: 5 }));
  assert.deepStrictEqual(watched, [{ runId: '999', ok: false, reason: 'watch timed out after 600000ms' }]);
  const watchCall = calls.find(c => c.cmd.includes('gh run watch') && !c.cmd.includes('--help'));
  assert.ok(watchCall, 'gh run watch is invoked for the rollup-associated run');
  assert.strictEqual(watchCall.opts && watchCall.opts.timeout, 600000, 'the native watch is executor-timeout bounded');
});

test('sdw-ship-pr - native watch: the convergence loop blocks natively while checks are pending', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  config.scmCodeReviewEnabled = true;
  config.runAllTests = false;
  const calls = [];
  let checkCalls = 0;
  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (cmd.includes('gh run watch --help')) return 'FLAGS\n      --exit-status   Exit with non-zero status if run fails\n      --interval      Refresh interval';
    if (cmd.includes('gh run watch')) return '';
    if (cmd.includes('gh pr checks')) {
      checkCalls += 1;
      return JSON.stringify(checkCalls === 1
        ? [{ name: 'ci/build', state: 'pending', bucket: 'pending', link: 'https://github.com/fake-owner/fake-repo/actions/runs/123/job/456' }]
        : [{ name: 'ci/build', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/123/job/456' }]);
    }
    if (cmd.includes('reviewThreads')) {
      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
    }
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
    }
    return '';
  };
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 5
    }, fakeExecutor);

    assert.ok(calls.some(c => c.includes('gh run watch') && c.includes('--exit-status')), 'The native Actions run watch is consumed while checks are pending');
    assert.strictEqual(report.reviewConvergence.converged, true, 'The loop re-polls after the native watch and converges');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - native watch: a watch failure falls back to the poll interval', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  config.scmCodeReviewEnabled = true;
  config.runAllTests = false;
  let checkCalls = 0;
  const fakeExecutor = (cmd) => {
    if (cmd.includes('gh run watch --help')) return 'FLAGS --exit-status --interval';
    if (cmd.includes('gh pr checks')) {
      checkCalls += 1;
      return JSON.stringify(checkCalls === 1
        ? [{ name: 'ci/build', state: 'pending', bucket: 'pending' }]
        : [{ name: 'ci/build', state: 'pass', bucket: 'pass' }]);
    }
    if (cmd.includes('reviewThreads')) {
      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
    }
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
    }
    return '';
  };
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 5
    }, fakeExecutor);

    assert.ok(checkCalls >= 2, 'The loop re-polls after the fallback interval');
    assert.strictEqual(report.reviewConvergence.converged, true, 'The fallback keeps the settle period and converges');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});


test('sdw-ship-pr - native watch: an instantly-failing watch falls back to the poll interval instead of burning rounds', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  config.scmCodeReviewEnabled = true;
  config.runAllTests = false;
  const calls = [];
  let checkCalls = 0;
  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (cmd.includes('gh run watch --help')) return 'FLAGS --exit-status --interval';
    if (cmd.includes('gh run watch')) throw new Error('instant watch failure');
    if (cmd.includes('gh pr checks')) {
      checkCalls += 1;
      return JSON.stringify(checkCalls === 1
        ? [{ name: 'ci/build', state: 'pending', bucket: 'pending', link: 'https://github.com/fake-owner/fake-repo/actions/runs/123/job/456' }]
        : [{ name: 'ci/build', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/123/job/456' }]);
    }
    if (cmd.includes('reviewThreads')) {
      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
    }
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
    }
    return '';
  };
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 5
    }, fakeExecutor);

    assert.ok(calls.some(c => c.includes('gh run watch 123')), 'The associated run watch is attempted');
    assert.strictEqual(report.reviewConvergence.converged, true, 'The poll fallback keeps the settle period and converges');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - dirty selection honors an approved list, run scope, and refuses unknowns', () => {
  const status = ' M a.js\n?? b.js\n M c.js\n';
  const approved = sdwShipPr.selectDirtyFiles(status, { approved: ['a.js', 'c.js'] });
  assert.strictEqual(approved.mode, 'approved-list');
  assert.deepStrictEqual(approved.selected.map(e => e.path), ['a.js', 'c.js']);
  assert.deepStrictEqual(approved.excluded.map(e => e.path), ['b.js']);

  const runScope = sdwShipPr.selectDirtyFiles(status, { runFiles: ['b.js'] });
  assert.strictEqual(runScope.mode, 'run-scope');
  assert.deepStrictEqual(runScope.selected.map(e => e.path), ['b.js']);
  assert.deepStrictEqual(runScope.excluded.map(e => e.path), ['a.js', 'c.js']);

  const none = sdwShipPr.selectDirtyFiles(status, {});
  assert.strictEqual(none.mode, 'none');
  assert.strictEqual(none.selected.length, 0);
});

test('sdw-ship-pr - the dirty commit never sweeps files staged outside the approved list', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-dirty-commit-'));
  const exec = (cmd) => execSync(cmd, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    exec('git init');
    exec('git config user.' + 'name "SDW Tester"');
    exec('git config user.email "test@example.com"');
    fs.writeFileSync(path.join(dir, 'approved.txt'), 'base\n', 'utf8');
    fs.writeFileSync(path.join(dir, 'staged-elsewhere.txt'), 'base\n', 'utf8');
    exec('git add -A');
    exec('git commit -m "baseline"');

    fs.writeFileSync(path.join(dir, 'approved.txt'), 'session change\n', 'utf8');
    fs.writeFileSync(path.join(dir, 'staged-elsewhere.txt'), 'outside change\n', 'utf8');
    exec('git add -- staged-elsewhere.txt');

    const result = sdwShipPr.commitDirtyWorktree(exec, dir, {
      approved: ['approved.txt']
    });

    assert.ok(result.sha, 'The approved file is committed');
    const committed = exec('git show --name-only --pretty=format: HEAD').split('\n').map(l => l.trim()).filter(Boolean);
    assert.deepStrictEqual(committed, ['approved.txt'], 'Only the approved path enters the delivery commit');
    const staged = exec('git diff --cached --name-only').split('\n').map(l => l.trim()).filter(Boolean);
    assert.deepStrictEqual(staged, ['staged-elsewhere.txt'], 'Unrelated staged work stays staged and uncommitted');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - PR115 PRRT_kwDOVPKGU87DAo3v: backslash-separated constitution.file with {projectRoot} resolves to the git-status project-relative path on POSIX', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-constitution-backslash-'));
  try {
    fs.mkdirSync(path.join(dir, 'docs', 'constitution'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'docs', 'constitution.md'), '# Constitution\n', 'utf8');
    fs.writeFileSync(path.join(dir, 'docs', 'constitution', 'area-alpha.md'), '# Alpha\n', 'utf8');
    execSync('git init -q', { cwd: dir });

    const files = sdwShipPr.constitutionDeliveryFiles(dir, {
      constitution: {
        enabled: true,
        file: '{projectRoot}\\docs\\constitution.md',
        areasDir: '{fileDir}\\constitution'
      }
    });
    assert.deepStrictEqual(files, ['docs/constitution.md', 'docs/constitution/area-alpha.md']);

    const statusPaths = execSync('git status --porcelain -uall', { cwd: dir, encoding: 'utf8' })
      .split('\n').map((line) => line.slice(3).trim()).filter(Boolean);
    for (const file of files) {
      assert.ok(statusPaths.includes(file), `git status reports ${file} exactly as constitutionDeliveryFiles resolves it`);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - PR115 PRRT_kwDOVPKGU87DAo3v: {skillsRoot} token in constitution.file/areasDir expands like sdw-project', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-constitution-skillsroot-'));
  try {
    fs.mkdirSync(path.join(dir, 'skills', 'constitution'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'skills', 'constitution.md'), '# Constitution\n', 'utf8');
    fs.writeFileSync(path.join(dir, 'skills', 'constitution', 'area-alpha.md'), '# Alpha\n', 'utf8');

    const files = sdwShipPr.constitutionDeliveryFiles(dir, {
      constitution: {
        enabled: true,
        file: '{skillsRoot}\\constitution.md',
        areasDir: '{skillsRoot}\\constitution'
      }
    });
    assert.deepStrictEqual(files, ['skills/constitution.md', 'skills/constitution/area-alpha.md']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - PR115 PRRT_kwDOVPKGU87DAo3v: backslash-separated specsDir resolves for the {specsDir} token', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-constitution-specsdir-'));
  try {
    fs.mkdirSync(path.join(dir, 'custom', 'specs'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'custom', 'specs', 'constitution.md'), '# Constitution\n', 'utf8');

    const files = sdwShipPr.constitutionDeliveryFiles(dir, {
      specsDir: '{projectRoot}\\custom\\specs',
      constitution: { enabled: true, file: '{specsDir}\\constitution.md' }
    });
    assert.deepStrictEqual(files, ['custom/specs/constitution.md']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - CR-001: constitution hook regenerates docs/constitution.html after the fold and packs it for delivery', async (t) => {
  const { tmpDir, config } = setupTestWorkspace();
  try {
    config.constitution = { enabled: true };

    // Stub sdw-project update: folds a fresh token into the constitution source.
    const projectScriptDir = path.join(tmpDir, 'skills', 'sdw-project', 'scripts');
    fs.mkdirSync(projectScriptDir, { recursive: true });
    fs.writeFileSync(path.join(projectScriptDir, 'sdw_project.cjs'), [
      "const fs = require('fs');",
      "const path = require('path');",
      "const rootArg = process.argv.indexOf('--root');",
      "const root = rootArg >= 0 ? process.argv[rootArg + 1] : process.cwd();",
      "const specsDir = path.join(root, '.sdw', 'specs');",
      "fs.mkdirSync(path.join(specsDir, 'constitution'), { recursive: true });",
      "fs.writeFileSync(path.join(specsDir, 'constitution.md'), 'folded-token-00114');",
      "fs.writeFileSync(path.join(specsDir, 'constitution', 'area-test.md'), 'area-token');"
    ].join('\n'), 'utf8');

    // Stub generator: refuses to run before the fold lands, then renders the page.
    const siteScriptDir = path.join(tmpDir, 'scripts');
    fs.mkdirSync(siteScriptDir, { recursive: true });
    fs.writeFileSync(path.join(siteScriptDir, 'build-site.cjs'), [
      "const fs = require('fs');",
      "const path = require('path');",
      "const rootArg = process.argv.indexOf('--root');",
      "const root = rootArg >= 0 ? process.argv[rootArg + 1] : process.cwd();",
      "const source = fs.readFileSync(path.join(root, '.sdw', 'specs', 'constitution.md'), 'utf8');",
      "if (!source.includes('folded-token-00114')) process.exit(1);",
      "const pagePath = path.join(root, 'docs', 'constitution.html');",
      "fs.mkdirSync(path.dirname(pagePath), { recursive: true });",
      "fs.writeFileSync(pagePath, '<html>' + source + '</html>');"
    ].join('\n'), 'utf8');

    fs.mkdirSync(path.join(tmpDir, 'docs'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'docs', 'constitution.html'), 'stale-page', 'utf8');
    writeIssueSpec(tmpDir, 'test-spec');

    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      spec: 'test-spec'
    });

    const constitutionRow = report.prePrBoard.find((row) => row.check === 'constitution');
    assert.ok(constitutionRow, 'constitution hook must emit a board row');
    assert.strictEqual(constitutionRow.status, 'pass', 'constitution hook must pass when fold and regeneration succeed');
    const page = fs.readFileSync(path.join(tmpDir, 'docs', 'constitution.html'), 'utf8');
    assert.ok(page.includes('folded-token-00114'), 'generated page must be regenerated after the constitution fold (CR-001)');
    assert.ok(!page.includes('stale-page'), 'generated page must not retain the pre-fold stale content');

    const deliveryFiles = sdwShipPr.constitutionDeliveryFiles(tmpDir, config);
    assert.ok(deliveryFiles.includes('.sdw/specs/constitution.md'), 'delivery files must include the folded constitution router');
    assert.ok(deliveryFiles.includes('.sdw/specs/constitution/area-test.md'), 'delivery files must include folded constitution area files');
    assert.ok(deliveryFiles.includes('docs/constitution.html'), 'delivery files must include the regenerated constitution page in the same commit (CR-001)');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Spec 00504 AC5/AC6/NS4/INV4: blocking sdw_project check constitution gate.
  // Kept as subtests of this existing block to stay within the spec 00434 corpus ceiling.
  const writeConstitutionStubs = (root, { includeBuildSite = true, failStep = null, exitCode = 1, stderrText = 'stub failure' } = {}) => {
    const orderLog = path.join(root, '.sdw', 'constitution-order.log');
    const projectScriptDir = path.join(root, 'skills', 'sdw-project', 'scripts');
    fs.mkdirSync(projectScriptDir, { recursive: true });
    fs.writeFileSync(path.join(projectScriptDir, 'sdw_project.cjs'), [
      "const fs = require('fs');",
      "const path = require('path');",
      "const cmd = process.argv[2] || '';",
      "const rootArg = process.argv.indexOf('--root');",
      "const root = rootArg >= 0 ? process.argv[rootArg + 1] : '';",
      `fs.appendFileSync(${JSON.stringify(orderLog)}, cmd + '::' + root + '\\n');`,
      "if (cmd === 'update') {",
      "  const specsDir = path.join(root, '.sdw', 'specs');",
      "  fs.mkdirSync(path.join(specsDir, 'constitution'), { recursive: true });",
      "  fs.writeFileSync(path.join(specsDir, 'constitution.md'), 'folded-token-00504');",
      "}",
      `if (cmd === ${JSON.stringify(failStep)}) {`,
      `  process.stderr.write(${JSON.stringify(stderrText)} + '\\n');`,
      `  process.exit(${exitCode});`,
      "}"
    ].join('\n'), 'utf8');

    if (includeBuildSite) {
      const siteScriptDir = path.join(root, 'scripts');
      fs.mkdirSync(siteScriptDir, { recursive: true });
      fs.writeFileSync(path.join(siteScriptDir, 'build-site.cjs'), [
        "const fs = require('fs');",
        "const rootArg = process.argv.indexOf('--root');",
        "const root = rootArg >= 0 ? process.argv[rootArg + 1] : '';",
        `fs.appendFileSync(${JSON.stringify(orderLog)}, 'build-site::' + root + '\\n');`,
        `if (${JSON.stringify(failStep)} === 'build-site') {`,
        `  process.stderr.write(${JSON.stringify(stderrText)} + '\\n');`,
        `  process.exit(${exitCode});`,
        "}"
      ].join('\n'), 'utf8');
    }
    return orderLog;
  };

  const makeBlockingFakeExecutor = (calls) => (cmd) => {
    calls.push(cmd);
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'owner' }, name: 'repo' });
    if (cmd.includes('gh pr list')) return '[]';
    if (cmd.startsWith('git remote')) return 'origin';
    if (cmd.includes('git status --porcelain')) return '';
    return '';
  };

  await t.test('00504 AC5/INV4: constitution gate runs update -> build-site.cjs -> check in order with --root and emits one pass row', async () => {
    for (const includeBuildSite of [true, false]) {
      const { tmpDir: ws, config: cfg } = setupTestWorkspace();
      try {
        cfg.constitution = { enabled: true };
        cfg.scmProvider = 'none';
        writeIssueSpec(ws, 'test-spec');
        const orderLog = writeConstitutionStubs(ws, { includeBuildSite });

        const report = await sdwShipPr.runShipPr({
          projectRoot: ws,
          config: cfg,
          head: 'develop',
          base: 'master',
          spec: 'test-spec'
        });

        assert.strictEqual(report.success, true);
        assert.strictEqual(report.prePrPassed, true);
        const rows = report.prePrBoard.filter((row) => row.check === 'constitution');
        assert.strictEqual(rows.length, 1, 'INV4: exactly one constitution row must be emitted on pass');
        assert.strictEqual(rows[0].status, 'pass');

        const lines = fs.readFileSync(orderLog, 'utf8').trim().split('\n');
        const expected = includeBuildSite
          ? [`update::${ws}`, `build-site::${ws}`, `check::${ws}`]
          : [`update::${ws}`, `check::${ws}`];
        assert.deepStrictEqual(lines, expected, `AC5: expected exact execution order (includeBuildSite=${includeBuildSite})`);
      } finally {
        fs.rmSync(ws, { recursive: true, force: true });
      }
    }
  });

  await t.test('00504 AC5/INV4: constitution gate fails closed before push or PR creation when update, build-site.cjs, or check exits non-zero', async () => {
    const cases = [
      { failStep: 'update', exitCode: 2, stderrText: 'update exploded', expectedSteps: ['update'] },
      { failStep: 'build-site', exitCode: 3, stderrText: 'site build failed', expectedSteps: ['update', 'build-site'] },
      { failStep: 'check', exitCode: 1, stderrText: 'drift: stale area prose: general', expectedSteps: ['update', 'build-site', 'check'] }
    ];

    for (const c of cases) {
      const { tmpDir: ws, config: cfg } = setupTestWorkspace();
      const calls = [];
      try {
        cfg.constitution = { enabled: true };
        cfg.scmProvider = 'github';
        cfg.pushDelivery = true;
        writeIssueSpec(ws, 'test-spec');
        const orderLog = writeConstitutionStubs(ws, {
          includeBuildSite: true,
          failStep: c.failStep,
          exitCode: c.exitCode,
          stderrText: c.stderrText
        });

        let caught = null;
        try {
          await sdwShipPr.runShipPr({
            projectRoot: ws,
            config: cfg,
            head: 'feature/00504-test',
            base: 'develop',
            spec: 'test-spec',
            push: true
          }, makeBlockingFakeExecutor(calls));
        } catch (err) {
          caught = err;
        }

        assert.ok(caught, `AC5: ${c.failStep} exit ${c.exitCode} must reject runShipPr`);
        assert.match(caught.message, /Pre-PR enforcement refused to push or create a pull request/, `AC5: ${c.failStep} must fail via failGate`);
        assert.ok(caught.report, `AC5: rejected error must expose report for ${c.failStep}`);
        assert.strictEqual(caught.report.prePrPassed, false);
        assert.strictEqual(caught.report.pushed, false, `INV4: must not push when ${c.failStep} fails`);
        assert.strictEqual(caught.report.pullRequest, null, `INV4: must not open PR when ${c.failStep} fails`);

        const rows = caught.report.prePrBoard.filter((row) => row.check === 'constitution');
        assert.strictEqual(rows.length, 1, `INV4: exactly one constitution row must be emitted on ${c.failStep} failure`);
        assert.strictEqual(rows[0].status, 'fail');
        assert.ok(
          rows[0].evidence.includes(c.stderrText),
          `AC5: constitution fail row evidence must preserve ${c.failStep} failure output (got: ${rows[0].evidence})`
        );

        const lines = fs.readFileSync(orderLog, 'utf8').trim().split('\n');
        assert.deepStrictEqual(lines, c.expectedSteps.map((s) => `${s}::${ws}`), `AC5: exact order before failure at ${c.failStep}`);
        assert.strictEqual(calls.some((cmd) => /git\s+push\b/.test(cmd)), false, `INV4: git push must never run when ${c.failStep} fails`);
        assert.strictEqual(calls.some((cmd) => /gh\s+pr\s+create\b/.test(cmd)), false, `INV4: gh pr create must never run when ${c.failStep} fails`);
      } finally {
        fs.rmSync(ws, { recursive: true, force: true });
      }
    }
  });

  await t.test('00504 NS4/INV4: real sdw_project.cjs check fails closed on stale synthesized-through marker in area-general.md', async () => {
    const { tmpDir: ws, config: cfg } = setupTestWorkspace();
    const calls = [];
    try {
      cfg.constitution = { enabled: true, splitLines: 1 };
      cfg.scmProvider = 'github';
      cfg.pushDelivery = true;
      fs.writeFileSync(path.join(ws, '.sdw', 'config.json'), JSON.stringify(cfg, null, 2), 'utf8');

      const specsDir = path.join(ws, '.sdw', 'specs');
      const areasDir = path.join(specsDir, 'constitution');
      fs.mkdirSync(areasDir, { recursive: true });
      fs.writeFileSync(path.join(specsDir, '00001-first.md'), '---\nid: "1"\nslug: 00001-first\ntitle: First\nstatus: completed\nspecDate: 2026-01-01\narea: general\n---\n\n# First\n', 'utf8');
      fs.writeFileSync(path.join(specsDir, '00002-second.md'), '---\nid: "2"\nslug: 00002-second\ntitle: Second\nstatus: completed\nspecDate: 2026-01-02\narea: general\n---\n\n# Second\n', 'utf8');
      fs.writeFileSync(path.join(specsDir, 'index.specs.md'), [
        '# Specification Index', '', '## Specifications', '',
        '| Prefix | Slug | Title | Status | Priority | Source | Spec Date | Validation | Archival Date |',
        '|---|---|---|---|---|---|---|---|---|',
        '| 00001 | 00001-first | First | completed | medium | local | 2026-01-01 | valid | |',
        '| 00002 | 00002-second | Second | completed | medium | local | 2026-01-02 | valid | |',
        ''
      ].join('\n'), 'utf8');

      // Seed ledger with 00001-first, then leave a stale synthesized-through: 1 marker
      // before 00002-second is folded so real sdw_project.cjs check exits 1 with stale area prose.
      const realProjectScript = path.resolve(__dirname, '../skills/sdw-project/scripts/sdw_project.cjs');
      const seed = spawnSync(process.execPath, [realProjectScript, 'update', '--spec', '00001-first', '--root', ws], { encoding: 'utf8' });
      assert.strictEqual(seed.status, 0, `seed update failed: ${seed.stderr || seed.stdout}`);
      const areaFile = path.join(areasDir, 'area-general.md');
      fs.writeFileSync(areaFile, fs.readFileSync(areaFile, 'utf8').replace(
        /<!-- sdw-constitution:agent-state area:general -->[\s\S]*?<!-- \/sdw-constitution:agent-state -->/,
        '<!-- sdw-constitution:agent-state area:general -->\n<!-- synthesized-through: 1 -->\nCurrent state general covers the baseline area.\n<!-- /sdw-constitution:agent-state -->'
      ), 'utf8');

      let caught = null;
      try {
        await sdwShipPr.runShipPr({
          projectRoot: ws,
          config: cfg,
          head: 'feature/00504-ns4',
          base: 'develop',
          spec: '00002-second',
          push: true
        }, makeBlockingFakeExecutor(calls));
      } catch (err) {
        caught = err;
      }

      assert.ok(caught, 'NS4: stale synthesized-through marker must reject runShipPr');
      assert.match(caught.message, /Pre-PR enforcement refused to push or create a pull request/);
      assert.strictEqual(caught.report.prePrPassed, false);
      assert.strictEqual(caught.report.pushed, false, 'NS4/INV4: must not push on constitution drift');
      assert.strictEqual(caught.report.pullRequest, null, 'NS4/INV4: must not open PR on constitution drift');

      const rows = caught.report.prePrBoard.filter((row) => row.check === 'constitution');
      assert.strictEqual(rows.length, 1, 'INV4: exactly one constitution row must be emitted');
      assert.strictEqual(rows[0].status, 'fail');
      assert.match(rows[0].evidence, /stale area prose:\s*general/i, `NS4: fail evidence must name stale area prose: general (got: ${rows[0].evidence})`);
      assert.strictEqual(calls.some((cmd) => /git\s+push\b/.test(cmd)), false, 'NS4: git push must not execute');
      assert.strictEqual(calls.some((cmd) => /gh\s+pr\s+create\b/.test(cmd)), false, 'NS4: gh pr create must not execute');
    } finally {
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });

  await t.test('00504 AC6/INV4: constitution.enabled === false or --dry-run skips without mutating files or running scripts', async () => {
    const cases = [
      { label: 'constitution.enabled === false', constitution: { enabled: false }, dryRun: false, expectedEvidence: 'constitution.enabled is false' },
      { label: 'dry-run with constitution.enabled === true', constitution: { enabled: true }, dryRun: true, expectedEvidence: 'dry-run: constitution update was not executed' }
    ];

    for (const c of cases) {
      const { tmpDir: ws, config: cfg } = setupTestWorkspace();
      try {
        cfg.constitution = c.constitution;
        cfg.scmProvider = 'none';
        writeIssueSpec(ws, 'test-spec');

        const areasDir = path.join(ws, '.sdw', 'specs', 'constitution');
        fs.mkdirSync(areasDir, { recursive: true });
        const constitutionFile = path.join(ws, '.sdw', 'specs', 'constitution.md');
        const areaFile = path.join(areasDir, 'area-general.md');
        fs.writeFileSync(constitutionFile, 'sentinel-constitution\n', 'utf8');
        fs.writeFileSync(areaFile, 'sentinel-area-general\n', 'utf8');

        const canaryLog = path.join(ws, '.sdw', 'canary-called.log');
        const projectScriptDir = path.join(ws, 'skills', 'sdw-project', 'scripts');
        fs.mkdirSync(projectScriptDir, { recursive: true });
        fs.writeFileSync(path.join(projectScriptDir, 'sdw_project.cjs'), [
          "const fs = require('fs');",
          `fs.appendFileSync(${JSON.stringify(canaryLog)}, process.argv.slice(2).join(' ') + '\\n');`,
          "process.exit(99);"
        ].join('\n'), 'utf8');
        const siteScriptDir = path.join(ws, 'scripts');
        fs.mkdirSync(siteScriptDir, { recursive: true });
        fs.writeFileSync(path.join(siteScriptDir, 'build-site.cjs'), [
          "const fs = require('fs');",
          `fs.appendFileSync(${JSON.stringify(canaryLog)}, 'build-site\\n');`,
          "process.exit(99);"
        ].join('\n'), 'utf8');

        const report = await sdwShipPr.runShipPr({
          projectRoot: ws,
          config: cfg,
          head: 'develop',
          base: 'master',
          spec: 'test-spec',
          dryRun: c.dryRun
        });

        assert.strictEqual(report.success, true, `${c.label} must succeed`);
        assert.strictEqual(report.prePrPassed, true, `${c.label} must pass pre-PR gates`);
        const rows = report.prePrBoard.filter((row) => row.check === 'constitution');
        assert.strictEqual(rows.length, 1, `INV4: ${c.label} must emit exactly one constitution row`);
        assert.strictEqual(rows[0].status, 'skipped', `AC6: ${c.label} must record skipped`);
        assert.strictEqual(rows[0].evidence, c.expectedEvidence);
        assert.strictEqual(fs.existsSync(canaryLog), false, `AC6: ${c.label} must not invoke sdw_project or build-site`);
        assert.strictEqual(fs.readFileSync(constitutionFile, 'utf8'), 'sentinel-constitution\n', `AC6: ${c.label} must not mutate constitution.md`);
        assert.strictEqual(fs.readFileSync(areaFile, 'utf8'), 'sentinel-area-general\n', `AC6: ${c.label} must not mutate area-general.md`);
      } finally {
        fs.rmSync(ws, { recursive: true, force: true });
      }
    }
  });

  // Spec 00582 AC1-AC4: post-merge cleanup skips git branch -D when the local
  // ref was already deleted, while still surfacing genuine deletion failures.
  // Kept as subtests of this existing block to stay within the 00434 ceiling.
  const makeBranchCleanupExecutor = ({ current = 'develop', localRefExists = true, failBranchDelete = false } = {}) => {
    const calls = [];
    const executor = (cmd) => {
      calls.push(cmd);
      if (cmd === 'git rev-parse --abbrev-ref HEAD') return current;
      if (cmd.startsWith('git show-ref --verify --quiet refs/heads/')) {
        if (!localRefExists) throw new Error('fatal: ref refs/heads/feature/foo does not exist');
        return '';
      }
      if (cmd.startsWith('git branch -D ') && failBranchDelete) {
        throw new Error('simulated branch deletion failure');
      }
      return '';
    };
    return { calls, executor };
  };
  const runBranchCleanup = (executor) => sdwShipPr.cleanupFeatureBranchAfterMerge({
    executor,
    head: 'feature/foo',
    base: 'develop',
    branching: { workBranch: 'develop', integrationBranch: 'develop' },
    syncEnabled: true,
    syncStatus: 'synced',
    mergeDeletedRemote: true
  });

  await t.test('00582 AC2/INV1/INV2/INV5: already-absent local branch is a clean no-op without git branch -D', async () => {
    const { calls, executor } = makeBranchCleanupExecutor({ localRefExists: false });
    const outcome = runBranchCleanup(executor);
    assert.ok(calls.includes('git show-ref --verify --quiet refs/heads/feature/foo'));
    assert.strictEqual(calls.some((cmd) => cmd.startsWith('git branch -D ')), false);
    assert.strictEqual(outcome.localDeleted, true);
    assert.strictEqual(outcome.skippedReason, null);
  });

  await t.test('00582 AC1: existing local branch is deleted cleanly after show-ref succeeds', async () => {
    const { calls, executor } = makeBranchCleanupExecutor({ localRefExists: true });
    const outcome = runBranchCleanup(executor);
    const showRefIndex = calls.indexOf('git show-ref --verify --quiet refs/heads/feature/foo');
    const deleteIndex = calls.indexOf('git branch -D feature/foo');
    assert.ok(showRefIndex >= 0 && deleteIndex > showRefIndex, `show-ref must precede git branch -D; got: ${calls.join(' | ')}`);
    assert.strictEqual(outcome.localDeleted, true);
    assert.strictEqual(outcome.skippedReason, null);
  });

  await t.test('00582 AC3/INV2/INV5: genuine git branch -D failure on an existing branch is surfaced', async () => {
    const { calls, executor } = makeBranchCleanupExecutor({ localRefExists: true, failBranchDelete: true });
    const outcome = runBranchCleanup(executor);
    assert.ok(calls.includes('git show-ref --verify --quiet refs/heads/feature/foo'));
    assert.ok(calls.includes('git branch -D feature/foo'));
    assert.strictEqual(outcome.localDeleted, false);
    assert.match(outcome.skippedReason, /local branch deletion failed: simulated branch deletion failure/);

    const fatalCalls = [];
    const fatalOutcome = runBranchCleanup((cmd) => {
      fatalCalls.push(cmd);
      if (cmd === 'git rev-parse --abbrev-ref HEAD') return 'develop';
      if (cmd.startsWith('git show-ref --verify --quiet refs/heads/')) {
        const err = new Error('fatal: corrupt refdb');
        err.status = 128;
        throw err;
      }
      return '';
    });
    assert.strictEqual(fatalCalls.some((cmd) => cmd.startsWith('git branch -D ')), false);
    assert.strictEqual(fatalOutcome.localDeleted, false);
    assert.match(fatalOutcome.skippedReason, /local branch deletion failed: fatal: corrupt refdb/);
  });

  await t.test('00582 AC4/INV3: switching off head when current === head happens before show-ref and git branch -D', async () => {
    const { calls, executor } = makeBranchCleanupExecutor({ current: 'feature/foo', localRefExists: true });
    const outcome = runBranchCleanup(executor);
    const switchIndex = calls.indexOf('git switch develop');
    const showRefIndex = calls.indexOf('git show-ref --verify --quiet refs/heads/feature/foo');
    const deleteIndex = calls.indexOf('git branch -D feature/foo');
    assert.ok(switchIndex >= 0 && showRefIndex > switchIndex && deleteIndex > showRefIndex,
      `switch must precede show-ref and git branch -D; got: ${calls.join(' | ')}`);
    assert.strictEqual(outcome.localDeleted, true);
    assert.strictEqual(outcome.skippedReason, null);
  });
});

test('sdw-ship-pr - a failed dirty commit aborts before publishing the branch', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  const calls = [];
  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (cmd.includes('git status --porcelain')) return ' M feature.js\u0000';
    if (cmd.startsWith('git remote')) return 'origin';
    if (cmd.startsWith('git add')) return '';
    if (cmd.startsWith('git commit')) throw new Error('pre-commit hook rejected the change');
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'o' }, name: 'r' });
    if (cmd.includes('gh pr list')) return '[]';
    return '';
  };
  try {
    await assert.rejects(
      async () => sdwShipPr.runShipPr({
        projectRoot: tmpDir,
        config,
        head: 'develop',
        base: 'master',
        push: true,
        dirtyFilesPath: 'feature.js'
      }, fakeExecutor),
      /could not be committed before push/
    );
    assert.strictEqual(
      calls.some(c => c.startsWith('git push')),
      false,
      'No push may follow a failed delivery commit'
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Spec 00050: discovery modes, acknowledgement, run-state gate, board, dry-run
// ---------------------------------------------------------------------------

test('sdw-ship-pr - 00050 AC2/AC3: default block discovery refuses unacknowledged prepare rows', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  writePrepareSection(tmpDir);
  const calls = [];
  const fakeExecutor = (cmd) => { calls.push(cmd); return ''; };

  try {
    let captured = null;
    await assert.rejects(
      () => sdwShipPr.runShipPr({
        projectRoot: tmpDir, config, head: 'develop', base: 'master', push: true
      }, fakeExecutor),
      (err) => { captured = err; return /prepare discovery gate failed/i.test(err.message); }
    );

    assert.ok(captured.report, 'the partial report is attached to the refusal');
    assert.strictEqual(captured.report.prepareDiscovery, 'blocked');
    assert.ok(captured.report.prepareObligations.length >= 1, 'the discovered row is recorded');
    assert.strictEqual(captured.report.prepareObligations[0].source, 'AGENTS.md');
    const row = captured.report.prePrBoard.find(r => r.check === 'discovery');
    assert.strictEqual(row.status, 'fail');
    assert.match(row.evidence, /unacknowledged/);
    assert.strictEqual(calls.some(c => c.startsWith('git push')), false, 'no push after a discovery refusal');
    assert.strictEqual(calls.some(c => c.includes('gh pr create')), false, 'no pull request after a discovery refusal');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00050 AC4: --ack-prepare records the note and allows the ship', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  writePrepareSection(tmpDir);
  const calls = [];
  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (cmd.startsWith('git remote')) return 'origin';
    return '';
  };

  try {
    assert.strictEqual(sdwShipPr.parseArgs(['--ack-prepare', 'Ran the packaging check']).ackPrepare, 'Ran the packaging check');
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      push: true,
      ackPrepare: 'Ran the packaging check'
    }, fakeExecutor);

    assert.strictEqual(report.success, true);
    assert.strictEqual(report.prepareAck.note, 'Ran the packaging check');
    assert.ok(!Number.isNaN(Date.parse(report.prepareAck.at)), 'the acknowledgement carries a UTC timestamp');
    const row = report.prePrBoard.find(r => r.check === 'discovery');
    assert.strictEqual(row.status, 'pass');
    assert.match(row.evidence, /acknowledged via --ack-prepare/);
    assert.ok(calls.some(c => c.startsWith('git push')), 'the push proceeds after acknowledgement');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00050 AC5: warn discovery prints rows and continues the ship', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.prePrDiscovery = 'warn';
  writePrepareSection(tmpDir);

  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'develop', base: 'master'
    }, () => '');

    assert.strictEqual(report.success, true);
    assert.strictEqual(report.prepareDiscovery, 'warn');
    assert.ok(report.prepareObligations.length >= 1);
    const row = report.prePrBoard.find(r => r.check === 'discovery');
    assert.strictEqual(row.status, 'pass');
    assert.match(row.evidence, /"warn": \d+ obligation\(s\) printed; ship continues/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00050 AC6: off discovery skips the scan and records the mode', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.prePrDiscovery = 'off';
  writePrepareSection(tmpDir);

  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'develop', base: 'master'
    }, () => '');

    assert.strictEqual(report.success, true);
    assert.strictEqual(report.prepareDiscovery, 'off');
    assert.deepStrictEqual(report.prepareObligations, [], 'the matching heading is not scanned when discovery is off');
    const row = report.prePrBoard.find(r => r.check === 'discovery');
    assert.strictEqual(row.status, 'skipped');
    assert.match(row.evidence, /"off"/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00050 AC9: step 7 is required only when code review runs', () => {
  const { tmpDir, config } = setupTestWorkspace();
  const runId = 'run-step-7';
  writeRunState(tmpDir, runId, completedRunState({
    runId,
    steps: {
      4: { step: 4, name: 'code_review', status: 'completed' },
      6: { step: 6, name: 'conformance_score', status: 'completed' }
    }
  }));

  try {
    const withReview = sdwShipPr.evaluateRunStateGate(tmpDir, runId, null, config, { scmCodeReviewEnabled: true });
    assert.strictEqual(withReview.codeReviewRequired, true);
    assert.strictEqual(withReview.steps[7], null);
    assert.strictEqual(withReview.passed, false);
    assert.match(withReview.reason, /step 7 is "missing"/);

    const withoutReview = sdwShipPr.evaluateRunStateGate(tmpDir, runId, null, config, { scmCodeReviewEnabled: false });
    assert.strictEqual(withoutReview.codeReviewRequired, false);
    assert.strictEqual(withoutReview.passed, true, 'Step 7 is not part of the gate when review is disabled');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00106 AC2/AC3: run-state gate resolves absent scoreMin to exactly 9 and preserves explicit 8', () => {
  const { tmpDir } = setupTestWorkspace();
  const runId = 'run-score-default-00106';
  const writeScore = (score) => writeRunState(tmpDir, runId, completedRunState({
    runId,
    score,
    steps: {
      4: { step: 4, name: 'code_review', status: 'completed' },
      6: { step: 6, name: 'conformance_score', status: 'completed' }
    }
  }));

  try {
    writeScore(8);
    const absent = sdwShipPr.evaluateRunStateGate(tmpDir, runId, null, {}, { scmCodeReviewEnabled: false });
    assert.strictEqual(absent.scoreMin, 9, 'absent scoreMin resolves to exactly 9 in the run-state gate');
    assert.strictEqual(absent.passed, false, 'score 8 fails the absent-scoreMin gate at 9');
    assert.match(absent.reason, /run score 8 is below scoreMin 9/);

    const explicit = sdwShipPr.evaluateRunStateGate(tmpDir, runId, null, { scoreMin: 8 }, { scmCodeReviewEnabled: false });
    assert.strictEqual(explicit.scoreMin, 8, 'explicit scoreMin 8 is preserved as-is');
    assert.strictEqual(explicit.passed, true, 'score 8 passes an explicit scoreMin 8');

    writeScore(9);
    const absentPass = sdwShipPr.evaluateRunStateGate(tmpDir, runId, null, {}, { scmCodeReviewEnabled: false });
    assert.strictEqual(absentPass.scoreMin, 9, 'absent scoreMin still resolves to exactly 9 on a repeated attempt');
    assert.strictEqual(absentPass.passed, true, 'score 9 passes the absent-scoreMin gate at 9');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00050 AC9: a ship with code review refuses when Step 7 is not completed', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  config.scmCodeReviewEnabled = true;
  const runId = 'run-step-7-ship';
  writeRunState(tmpDir, runId, completedRunState({
    runId,
    steps: {
      4: { step: 4, name: 'code_review', status: 'completed' },
      6: { step: 6, name: 'conformance_score', status: 'completed' },
      8: { step: 8, name: 'pr_preparation', status: 'in_progress' }
    }
  }));

  try {
    let captured = null;
    await assert.rejects(
      () => sdwShipPr.runShipPr({
        projectRoot: tmpDir, config, head: 'develop', base: 'master', runId
      }, () => ''),
      (err) => { captured = err; return /step 7/.test(err.message); }
    );

    assert.strictEqual(captured.report.runStateGate.codeReviewRequired, true);
    assert.strictEqual(captured.report.runStateGate.steps[7], null);
    const row = captured.report.prePrBoard.find(r => r.check === 'runState');
    assert.strictEqual(row.status, 'fail');
    assert.match(row.evidence, /step 7/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00050 AC10: missing or unreadable run state fails closed before push and PR', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  const calls = [];
  const fakeExecutor = (cmd) => { calls.push(cmd); return ''; };

  try {
    let captured = null;
    await assert.rejects(
      () => sdwShipPr.runShipPr({
        projectRoot: tmpDir, config, head: 'develop', base: 'master', runId: 'run-missing', push: true
      }, fakeExecutor),
      (err) => { captured = err; return /was not found/.test(err.message); }
    );
    let row = captured.report.prePrBoard.find(r => r.check === 'runState');
    assert.strictEqual(row.status, 'fail');
    assert.match(row.evidence, /was not found/);
    assert.strictEqual(calls.some(c => c.startsWith('git push')), false, 'no push on a missing run state');
    assert.strictEqual(calls.some(c => c.includes('gh pr create')), false, 'no PR on a missing run state');

    calls.length = 0;
    const malformedRunId = 'run-malformed';
    fs.mkdirSync(path.join(tmpDir, '.sdw', 'state'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, '.sdw', 'state', `${malformedRunId}.state.json`), '{not json', 'utf8');

    captured = null;
    await assert.rejects(
      () => sdwShipPr.runShipPr({
        projectRoot: tmpDir, config, head: 'develop', base: 'master', runId: malformedRunId, push: true
      }, fakeExecutor),
      (err) => { captured = err; return /is unreadable/.test(err.message); }
    );
    row = captured.report.prePrBoard.find(r => r.check === 'runState');
    assert.strictEqual(row.status, 'fail');
    assert.match(row.evidence, /is unreadable/);
    assert.strictEqual(calls.some(c => c.startsWith('git push')), false, 'no push on an unreadable run state');
    assert.strictEqual(calls.some(c => c.includes('gh pr create')), false, 'no PR on an unreadable run state');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00050 AC10: CLI exits 1 on a missing run state and reports the board', () => {
  const { tmpDir } = setupTestWorkspace();
  const scriptPath = path.resolve(__dirname, '../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

  try {
    const result = spawnSync(process.execPath, [scriptPath, '--run-id', 'run-cli-missing', '--json'], {
      cwd: tmpDir,
      encoding: 'utf8',
      timeout: 60000
    });

    assert.strictEqual(result.status, 1, 'a missing run state must exit 1');
    const parsed = JSON.parse(result.stdout);
    assert.strictEqual(parsed.success, false);
    assert.match(parsed.error, /was not found/);
    const row = parsed.prePrBoard.find(r => r.check === 'runState');
    assert.strictEqual(row.status, 'fail');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00050 AC11: every evaluated check contributes one board row', async () => {
  const plain = setupTestWorkspace();
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: plain.tmpDir, config: plain.config, head: 'develop'
    }, () => '');

    assert.deepStrictEqual(
      report.prePrBoard.map(r => r.check),
      ['prePrCommand', 'build', 'tests', 'security', 'runState', 'discovery']
    );
    assert.deepStrictEqual(
      report.prePrBoard.map(r => r.status),
      ['skipped', 'skipped', 'skipped', 'skipped', 'skipped', 'pass']
    );
    for (const row of report.prePrBoard) {
      assert.ok(['pass', 'fail', 'skipped'].includes(row.status));
      assert.strictEqual(typeof row.evidence, 'string');
      assert.ok(row.evidence.length > 0, `${row.check} must carry evidence`);
    }
  } finally {
    fs.rmSync(plain.tmpDir, { recursive: true, force: true });
  }

  const enabled = setupTestWorkspace();
  enabled.config.prePrCommand = 'npm run lint';
  enabled.config.requiredBuild = true;
  enabled.config.runAllTests = true;
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: enabled.tmpDir, config: enabled.config, head: 'develop'
    }, () => '');

    assert.deepStrictEqual(
      report.prePrBoard.map(r => r.status),
      ['pass', 'pass', 'pass', 'skipped', 'skipped', 'pass']
    );
    assert.match(report.prePrBoard[0].evidence, /"npm run lint" exited 0/);
  } finally {
    fs.rmSync(enabled.tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00050 AC12: the board prints as a Markdown table before the push', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const calls = [];
  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (cmd.startsWith('git remote')) return 'origin';
    return '';
  };
  const logs = [];
  const originalLog = console.log;
  console.log = (...args) => { logs.push(args.join(' ')); };

  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'develop', base: 'master', push: true
    }, fakeExecutor);

    assert.strictEqual(report.success, true);
    const tableIndex = logs.findIndex(line => line.includes('| Check | Status | Evidence |'));
    const pushIndex = logs.findIndex(line => line.includes('Pushing branch'));
    assert.ok(tableIndex >= 0, 'the Markdown table is printed');
    assert.ok(pushIndex > tableIndex, 'the table is printed before the push');
    assert.ok(logs.some(line => line.includes('| prePrCommand | skipped |')));
    assert.ok(calls.some(c => c.startsWith('git push')));
  } finally {
    console.log = originalLog;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00050 AC13: --dry-run evaluates every check without push, PR, or state writes', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  config.pushDelivery = true;
  config.prePrCommand = 'npm run lint';
  config.requiredBuild = true;
  config.runAllTests = true;
  config.securityChecksEnabled = true;
  const runId = 'run-dry-run';
  const stateFilePath = writeRunState(tmpDir, runId, completedRunState({ runId }));
  const stateBefore = fs.readFileSync(stateFilePath, 'utf8');
  const calls = [];
  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh pr list')) return '[]';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake' }, name: 'repo' });
    if (cmd.includes('pr checks')) return '[]';
    if (cmd.includes('reviewThreads')) {
      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
    }
    if (cmd.startsWith('git remote')) return 'origin';
    return '';
  };

  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      runId,
      dryRun: true,
      push: true,
      maxIterations: 1,
      pollIntervalMs: 0
    }, fakeExecutor);

    assert.strictEqual(report.success, true);
    assert.deepStrictEqual(
      report.prePrBoard.map(r => r.check),
      ['prePrCommand', 'build', 'tests', 'security', 'runState', 'discovery']
    );
    for (const check of ['prePrCommand', 'build', 'tests', 'security']) {
      const row = report.prePrBoard.find(r => r.check === check);
      assert.strictEqual(row.status, 'skipped', `${check} must be skipped in dry-run`);
      assert.match(row.evidence, /dry-run/);
    }
    assert.strictEqual(report.prePrBoard.find(r => r.check === 'runState').status, 'pass');
    assert.strictEqual(report.prePrBoard.find(r => r.check === 'discovery').status, 'pass');
    assert.ok(report.pullRequest && report.pullRequest.dryRun, 'PR creation is simulated');
    assert.strictEqual(fs.readFileSync(stateFilePath, 'utf8'), stateBefore, 'dry-run must not write run state');
    assert.strictEqual(calls.some(c => c.startsWith('git push')), false, 'dry-run must not push');
    assert.strictEqual(calls.some(c => c.includes('gh pr create')), false, 'dry-run must not create a PR');
    assert.strictEqual(calls.some(c => c.includes('npm run lint')), false, 'dry-run must not execute configured commands');
    assert.strictEqual(calls.some(c => c.includes('npm test')), false, 'dry-run must not execute configured tests');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

function fakeGithubExecutor(overrides = {}) {
  const calls = [];
  const executor = (cmd) => {
    calls.push(cmd);
    if (overrides[cmd]) return overrides[cmd](cmd);
    if (cmd.startsWith('git log')) return 'abc1234def5678\x1fabc1234\x1ffeat(link): add keyword\x1fSDW Tester\x1f2026-01-01';
    if (cmd.startsWith('git diff')) return 'M\tsrc/link.cjs';
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) return '[]';
    return '';
  };
  executor.calls = calls;
  return executor;
}

test('sdw-ship-pr - AC3, AC8, AC11: a GitHub specification appends Closes #<id>', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  writeIssueSpec(tmpDir, '00060-github-link', { id: '123', source: 'github' });
  try {
    const link = sdwShipPr.resolveIssueLink(tmpDir, '00060-github-link');
    assert.deepStrictEqual(link, { id: '123', provider: 'github', keyword: 'Closes #123', present: true });

    const body = sdwShipPr.buildPrBody({
      specSlug: '00060-github-link', head: 'feature/gh', base: 'master', commits: [], files: [], config, issueLink: link
    });
    assert.match(body, /^Closes #123$/m, 'The GitHub keyword is appended to the body');

    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'feature/gh', base: 'master', specSlug: '00060-github-link'
    });
    assert.strictEqual(report.success, true);
    assert.deepStrictEqual(report.issueLink, link, 'The success report records the resolved issueLink');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - AC4, AC8, AC11: an Azure DevOps specification appends Fixes AB#<id>', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  writeIssueSpec(tmpDir, '00061-ado-link', { id: '456', source: 'azure-devops' });
  try {
    const link = sdwShipPr.resolveIssueLink(tmpDir, '00061-ado-link');
    assert.deepStrictEqual(link, { id: '456', provider: 'azure-devops', keyword: 'Fixes AB#456', present: true });

    const body = sdwShipPr.buildPrBody({
      specSlug: '00061-ado-link', head: 'feature/ado', base: 'master', commits: [], files: [], config, issueLink: link
    });
    assert.match(body, /^Fixes AB#456$/m, 'The Azure DevOps keyword is appended to the body');
    assert.doesNotMatch(body, /\bCloses\b/, 'The GitHub keyword is not emitted for Azure DevOps');

    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'feature/ado', base: 'master', specSlug: '00061-ado-link'
    });
    assert.strictEqual(report.success, true);
    assert.deepStrictEqual(report.issueLink, link);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - AC5, AC8, AC11: a local specification omits the closing keyword', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  writeIssueSpec(tmpDir, '00062-local-link', { id: null, source: 'local' });
  try {
    const link = sdwShipPr.resolveIssueLink(tmpDir, '00062-local-link');
    assert.deepStrictEqual(link, { id: null, provider: 'local', keyword: null, present: false });

    const body = sdwShipPr.buildPrBody({
      specSlug: '00062-local-link', head: 'feature/local', base: 'master', commits: [], files: [], config, issueLink: link
    });
    assert.doesNotMatch(body, /(Closes|Fixes|Resolves)\s+(AB)?#\d+/, 'No closing keyword or placeholder is emitted');

    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'feature/local', base: 'master', specSlug: '00062-local-link'
    });
    assert.strictEqual(report.success, true);
    assert.deepStrictEqual(report.issueLink, link);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - AC6, AC11: a reused pull request body carries the closing keyword exactly once', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  writeIssueSpec(tmpDir, '00063-reuse-link', { id: '12', source: 'github' });
  let updatedBody = null;
  const fakeExecutor = (cmd) => {
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 77, url: 'https://example.test/pull/77', headRefName: 'feature/reuse', baseRefName: 'master', title: 'Existing PR' }]);
    }
    if (cmd.includes('gh pr view 77 --json body')) {
      return JSON.stringify({ body: 'Initial PR Body\n\nCloses #12\n\nResolves #3\n' });
    }
    if (cmd.includes('gh repo view')) {
      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    }
    // Spec 00121: body amends go through REST PATCH pulls with a JSON --input file.
    if (cmd.includes('gh api') && cmd.includes('/pulls/') && cmd.includes('-X PATCH') && cmd.includes('--input')) {
      const match = cmd.match(/--input\s+"([^"]+)"/) || cmd.match(/--input\s+(\S+)/);
      if (match && fs.existsSync(match[1])) updatedBody = JSON.parse(fs.readFileSync(match[1], 'utf8')).body;
      return '{}';
    }
    return '';
  };
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'feature/reuse', base: 'master', specSlug: '00063-reuse-link'
    }, fakeExecutor);

    assert.strictEqual(report.success, true);
    assert.strictEqual(report.pullRequest.reused, true);
    assert.deepStrictEqual(report.issueLink, { id: '12', provider: 'github', keyword: 'Closes #12', present: true });
    assert.ok(updatedBody, 'The reused PR body must be rewritten');
    assert.match(updatedBody, /Initial PR Body/, 'Existing content is preserved');
    assert.strictEqual((updatedBody.match(/^Closes #12$/gim) || []).length, 1, 'The keyword appears exactly once');
    assert.doesNotMatch(updatedBody, /Resolves #3/, 'Stale closing keywords are dropped');
    assert.doesNotMatch(updatedBody, /AB#/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - AC7, AC8, AC11: dry-run prints the assembled body and never creates or edits a PR', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  config.pushDelivery = true;
  writeIssueSpec(tmpDir, '00064-dry-link', { id: '99', source: 'github' });
  const fakeExecutor = fakeGithubExecutor();

  const lines = [];
  const originalLog = console.log;
  console.log = (...args) => { lines.push(args.map(String).join(' ')); };
  let report;
  try {
    report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'feature/dry', base: 'master', specSlug: '00064-dry-link', dryRun: true
    }, fakeExecutor);
  } finally {
    console.log = originalLog;
  }

  try {
    assert.strictEqual(report.success, true);
    assert.strictEqual(report.pullRequest.dryRun, true);
    assert.deepStrictEqual(report.issueLink, { id: '99', provider: 'github', keyword: 'Closes #99', present: true });
    const printed = lines.join('\n');
    assert.match(printed, /## Summary/, 'The dry-run output contains the assembled body');
    assert.match(printed, /Closes #99/, 'The printed body includes the closing keyword');
    assert.strictEqual(fakeExecutor.calls.some(c => c.includes('gh pr create')), false, 'Dry-run must not create a pull request');
    assert.strictEqual(fakeExecutor.calls.some(c => c.includes('gh pr edit')), false, 'Dry-run must not edit a pull request');
    assert.strictEqual(fakeExecutor.calls.some(c => c.includes('/pulls/')), false, 'Dry-run must not PATCH the pull request via REST');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - AC9, AC11: missing, unreadable, or unsupported specifications skip the link and still ship', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const empty = { id: null, provider: null, keyword: null, present: false };
  try {
    const missing = sdwShipPr.resolveIssueLink(tmpDir, '00065-missing-link');
    assert.deepStrictEqual(missing, empty);
    const missingReport = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'develop', base: 'master', specSlug: '00065-missing-link'
    });
    assert.strictEqual(missingReport.success, true, 'A missing specification never fails the ship');
    assert.deepStrictEqual(missingReport.issueLink, missing);

    writeIssueSpec(tmpDir, '00066-gitlab-link', { id: '9', source: 'gitlab' });
    const unsupported = sdwShipPr.resolveIssueLink(tmpDir, '00066-gitlab-link');
    assert.deepStrictEqual(unsupported, { id: '9', provider: 'gitlab', keyword: null, present: false });
    const unsupportedReport = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'develop', base: 'master', specSlug: '00066-gitlab-link'
    });
    assert.strictEqual(unsupportedReport.success, true, 'An unsupported provider never fails the ship');
    assert.strictEqual(unsupportedReport.issueLink.present, false);

    fs.mkdirSync(path.join(tmpDir, '.sdw', 'specs', '00067-unreadable-link.md'));
    const unreadable = sdwShipPr.resolveIssueLink(tmpDir, '00067-unreadable-link');
    assert.deepStrictEqual(unreadable, empty);
    const unreadableReport = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'develop', base: 'master', specSlug: '00067-unreadable-link'
    });
    assert.strictEqual(unreadableReport.success, true, 'An unreadable specification never fails the ship');
    assert.strictEqual(unreadableReport.issueLink.present, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - AC6, AC9, AC11: an unreadable reused PR body still appends exactly one keyword', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  writeIssueSpec(tmpDir, '00068-fallback-link', { id: '12', source: 'github' });
  let bodyReads = 0;
  let updatedBody = null;
  const fakeExecutor = (cmd) => {
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 88, url: 'https://example.test/pull/88', headRefName: 'feature/fallback', baseRefName: 'master' }]);
    }
    if (cmd.includes('gh pr view 88 --json body')) {
      bodyReads += 1;
      if (bodyReads === 1) throw new Error('body read failed');
      return JSON.stringify({ body: 'Existing description' });
    }
    if (cmd.includes('gh repo view')) {
      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    }
    // Spec 00121: body amends go through REST PATCH pulls with a JSON --input file.
    if (cmd.includes('gh api') && cmd.includes('/pulls/') && cmd.includes('-X PATCH') && cmd.includes('--input')) {
      const match = cmd.match(/--input\s+"([^"]+)"/) || cmd.match(/--input\s+(\S+)/);
      if (match && fs.existsSync(match[1])) updatedBody = JSON.parse(fs.readFileSync(match[1], 'utf8')).body;
      return '{}';
    }
    return '';
  };
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'feature/fallback', base: 'master', specSlug: '00068-fallback-link'
    }, fakeExecutor);

    assert.strictEqual(report.success, true);
    assert.strictEqual(report.pullRequest.reused, true);
    assert.strictEqual(bodyReads, 2, 'The fallback re-reads the body through the provider append path');
    assert.ok(updatedBody, 'The amendment reaches the provider');
    assert.match(updatedBody, /Existing description/);
    assert.strictEqual((updatedBody.match(/^Closes #12$/gim) || []).length, 1, 'The fallback appends exactly one keyword');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - AC8, AC9, AC11: a failing ship reports issueLink in its failure JSON', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.prePrCommand = 'node -e "process.exit(1)"';
  writeIssueSpec(tmpDir, '00069-failure-link', { id: '321', source: 'github' });
  try {
    let captured = null;
    await assert.rejects(
      () => sdwShipPr.runShipPr({
        projectRoot: tmpDir, config, head: 'develop', base: 'master', specSlug: '00069-failure-link'
      }),
      (err) => { captured = err; return /prePrCommand failed/.test(err.message); }
    );
    assert.ok(captured.report, 'The partial report is attached to the error');
    assert.deepStrictEqual(captured.report.issueLink, { id: '321', provider: 'github', keyword: 'Closes #321', present: true });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - AC8, AC11: CLI failure JSON includes issueLink', () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.prePrCommand = 'node -e "process.exit(1)"';
  writeIssueSpec(tmpDir, '00070-cli-failure', { id: '654', source: 'azure-devops' });
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  const scriptPath = path.resolve(__dirname, '../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
  try {
    let stdout = '';
    try {
      execSync(`node "${scriptPath}" --spec 00070-cli-failure --json`, {
        cwd: tmpDir,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe']
      });
    } catch (err) {
      stdout = err.stdout || '';
    }
    const parsed = JSON.parse(stdout);
    assert.strictEqual(parsed.success, false);
    assert.match(parsed.error, /prePrCommand failed/);
    assert.deepStrictEqual(parsed.issueLink, { id: '654', provider: 'azure-devops', keyword: 'Fixes AB#654', present: true });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

const LONG_REVIEW_COMMENT_BODY = [
  'Missing null check in the response parser.',
  '',
  '```js',
  'const value = payload.items[0].id;',
  '```',
  '',
  'Suggested correction: guard `payload.items` before indexing.',
  '',
  'The reviewer explained the scenario, the missing protection, and the suggested fix in the same comment; cutting this text would remove the reasoning the fixer needs to repair the defect instead of only its title.',
  'This final paragraph exists so the body runs past the eighty-character line the old renderer printed and past any fixed-length cut applied to a single comment.'
].join('\n');

const SHORT_REVIEW_COMMENTS = [
  {
    body: 'Applied the null guard in abc1234.\n\nRegression test added in tests/parser.test.js.',
    author: 'author-two',
    createdAt: '2026-01-03T04:05:06Z'
  },
  {
    body: 'Confirmed on the latest run.',
    author: 'reviewer-one',
    createdAt: '2026-01-04T05:06:07Z'
  }
];

function listThreadsGraphQlNodes() {
  return [
    {
      id: 'PRRT_full',
      isResolved: false,
      path: 'src/parser.js',
      line: 42,
      comments: {
        nodes: [
          {
            id: 'PRRC_1',
            databaseId: 101,
            body: LONG_REVIEW_COMMENT_BODY,
            author: { login: 'reviewer-one' },
            createdAt: '2026-01-02T03:04:05Z'
          },
          {
            id: 'PRRC_2',
            databaseId: 102,
            body: SHORT_REVIEW_COMMENTS[0].body,
            author: { login: SHORT_REVIEW_COMMENTS[0].author },
            createdAt: SHORT_REVIEW_COMMENTS[0].createdAt
          },
          {
            id: 'PRRC_3',
            databaseId: 103,
            body: SHORT_REVIEW_COMMENTS[1].body,
            author: { login: SHORT_REVIEW_COMMENTS[1].author },
            createdAt: SHORT_REVIEW_COMMENTS[1].createdAt
          }
        ]
      }
    },
    {
      id: 'PRRT_empty',
      isResolved: true,
      path: 'src/empty.js',
      line: 7,
      comments: { nodes: [] }
    }
  ];
}

/**
 * Runs the real CLI `list-threads` command with a preloaded `gh` stub, so the
 * test proves stdout, exit code, and the provider-to-renderer path together.
 */
function runListThreadsCli(threadNodes, extraArgs = []) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-list-threads-'));
  fs.mkdirSync(path.join(tmpDir, '.sdw'), { recursive: true });
  fs.writeFileSync(
    path.join(tmpDir, '.sdw', 'config.json'),
    JSON.stringify({ scmProvider: 'github' }, null, 2),
    'utf8'
  );
  const preloadPath = path.join(tmpDir, 'stub-gh.cjs');
  const graphQlPayload = JSON.stringify({
    data: { repository: { pullRequest: { reviewThreads: { nodes: threadNodes } } } }
  });
  fs.writeFileSync(preloadPath, [
    "'use strict';",
    "const childProcess = require('child_process');",
    'const realExecSync = childProcess.execSync;',
    `const graphQlPayload = ${JSON.stringify(graphQlPayload)};`,
    'childProcess.execSync = function (command, options) {',
    '  const cmd = String(command);',
    "  if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'owner' }, name: 'repo' });",
    "  if (cmd.includes('gh api graphql')) return graphQlPayload;",
    '  return realExecSync.call(childProcess, command, options);',
    '};',
    ''
  ].join('\n'), 'utf8');

  const scriptPath = path.resolve(__dirname, '../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
  try {
    return spawnSync(process.execPath, [
      '--require', preloadPath, scriptPath, 'list-threads', '--pr', '42', ...extraArgs
    ], {
      cwd: tmpDir,
      encoding: 'utf8',
      timeout: 60000
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('sdw-ship-pr - 00059 AC1, AC2, AC4: list-threads prints every comment with its full body, author, and timestamp', () => {
  assert.ok(LONG_REVIEW_COMMENT_BODY.length > 300, 'the fixture body is long enough to expose a truncating renderer');
  const run = runListThreadsCli(listThreadsGraphQlNodes());

  assert.strictEqual(run.status, 0, run.stderr);
  const stdout = run.stdout;
  const comments = [
    { body: LONG_REVIEW_COMMENT_BODY, author: 'reviewer-one', createdAt: '2026-01-02T03:04:05Z' },
    ...SHORT_REVIEW_COMMENTS
  ];

  for (const comment of comments) {
    assert.ok(stdout.includes(comment.body), `comment body prints in full: ${comment.body.slice(0, 48)}`);
    const metaLine = stdout.split('\n').find(line => line.includes(comment.author) && line.includes(comment.createdAt));
    assert.ok(metaLine, `author ${comment.author} and timestamp ${comment.createdAt} print for their comment`);
  }

  const positions = comments.map(comment => stdout.indexOf(comment.body));
  assert.deepStrictEqual([...positions].sort((a, b) => a - b), positions, 'comments print in chronological order');
});

test('sdw-ship-pr - 00059 AC3, AC4: list-threads --json emits every comment body, author, and timestamp', () => {
  const run = runListThreadsCli(listThreadsGraphQlNodes(), ['--json']);

  assert.strictEqual(run.status, 0, run.stderr);
  const payload = JSON.parse(run.stdout);
  assert.strictEqual(payload.threads.length, 2);
  assert.strictEqual(payload.threads[0].comments.length, 3);
  assert.strictEqual(payload.threads[0].comments[0].body, LONG_REVIEW_COMMENT_BODY, 'the JSON body is byte-for-byte complete');
  assert.deepStrictEqual(
    payload.threads[0].comments.slice(1).map(comment => ({ body: comment.body, author: comment.author, createdAt: comment.createdAt })),
    SHORT_REVIEW_COMMENTS
  );
  assert.deepStrictEqual(payload.threads[1].comments, []);
});

test('sdw-ship-pr - 00059 AC5: a thread without comments prints a placeholder and still exits 0', () => {
  const run = runListThreadsCli([listThreadsGraphQlNodes()[1]]);

  assert.strictEqual(run.status, 0, run.stderr);
  assert.match(run.stdout, /\[RESOLVED\] Thread PRRT_empty \[src\/empty\.js:7\] · 0 comment\(s\)\n +\(no comments\)/);
});

test('sdw-ship-pr - 00059 AC6: consecutive comments and consecutive threads are separated so long threads stay readable', () => {
  const text = sdwShipPr.formatThreadsReport({
    activeCount: 1,
    threads: [
      {
        id: 'T1',
        path: 'a.js',
        line: 2,
        isResolved: false,
        comments: [
          { body: 'first body', author: 'r1', createdAt: '2026-01-01T00:00:00Z' },
          { body: 'second body\nwith a second line', author: 'r2', createdAt: '2026-01-02T00:00:00Z' }
        ]
      },
      {
        id: 'T2',
        path: 'b.js',
        line: 3,
        isResolved: true,
        comments: [{ body: 'resolved body', author: 'r3', createdAt: '2026-01-03T00:00:00Z' }]
      }
    ]
  }, '42');

  assert.ok(text.includes('Thread T1 [a.js:2] · 2 comment(s)\n\n    comment 1/2'), 'a blank line separates the thread header from its first comment');
  assert.ok(text.includes('first body\n\n    comment 2/2 · r2 · 2026-01-02T00:00:00Z'), 'a blank line separates consecutive comments');
  assert.ok(text.includes('with a second line\n\n  - [RESOLVED] Thread T2'), 'a blank line separates consecutive threads');
  assert.strictEqual(text.includes('undefined'), false, 'the header renders real counts');
});

test('sdw-ship-pr - 00059 AC8: each thread header prints resolution status, id, path, line, and comment count', () => {
  const run = runListThreadsCli(listThreadsGraphQlNodes());

  assert.strictEqual(run.status, 0, run.stderr);
  assert.ok(
    run.stdout.includes('[ACTIVE] Thread PRRT_full [src/parser.js:42] · 3 comment(s)'),
    `the active thread header carries every field: ${run.stdout}`
  );
  assert.ok(
    run.stdout.includes('[RESOLVED] Thread PRRT_empty [src/empty.js:7] · 0 comment(s)'),
    `the resolved empty thread header carries every field: ${run.stdout}`
  );
});

test('sdw-ship-pr - 00059 AC7, AC11: the default fixer finding carries every comment body verbatim in chronological order', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-fixer-findings-'));
  try {
    const fixerScript = path.join(tmpDir, 'skills', 'sdw-fixer', 'scripts', 'sdw_fixer.cjs');
    fs.mkdirSync(path.dirname(fixerScript), { recursive: true });
    fs.writeFileSync(fixerScript, '// stub fixer entrypoint\n', 'utf8');

    const comments = [
      { body: LONG_REVIEW_COMMENT_BODY, author: 'reviewer-one', createdAt: '2026-01-02T03:04:05Z' },
      ...SHORT_REVIEW_COMMENTS
    ];
    const built = sdwShipPr.buildDefaultFixerCommand(tmpDir, [
      {
        id: 'PRRT_full',
        isResolved: false,
        path: 'src/parser.js',
        line: 42,
        comments
      },
      {
        id: 'PRRT_empty',
        isResolved: false,
        path: 'src/empty.js',
        line: 7,
        comments: []
      }
    ]);

    assert.ok(built, 'the fixer command is built for active threads');
    const findings = JSON.parse(fs.readFileSync(built.findingsPath, 'utf8'));
    const full = findings.findings.find(finding => finding.threadId === 'PRRT_full');
    assert.ok(full, 'one finding is built per active thread');
    assert.strictEqual(
      full.evidence,
      comments.map(comment => comment.body).join('\n\n'),
      'the evidence is every comment body in chronological order, with nothing cut'
    );
    assert.ok(
      full.evidence.length > 500,
      'the evidence runs past the 500-character cut the old builder applied'
    );
    assert.ok(
      full.evidence.includes('Suggested correction: guard `payload.items` before indexing.'),
      'text past 80 characters survives into the finding'
    );
    assert.strictEqual(
      findings.findings.find(finding => finding.threadId === 'PRRT_empty').evidence,
      'Review feedback',
      'a thread without comment text keeps the fallback evidence'
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Spec 00080: write a tracker specification with explicit frontmatter keys so the
// closing-reference formatter is exercised as a pure function of persisted values.
function writeTrackerSpec(projectRoot, slug, frontmatterLines, title = 'Tracker linked specification') {
  const specsDir = path.join(projectRoot, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const lines = [
    `slug: ${slug}`,
    `title: ${JSON.stringify(title)}`,
    'status: draft',
    ...frontmatterLines
  ];
  fs.writeFileSync(
    path.join(specsDir, `${slug}.md`),
    `---\n${lines.join('\n')}\n---\n\n# Specification — ${title}\n`,
    'utf8'
  );
}

test('sdw-ship-pr - 00080 AC4: a github specification with sourceRepo renders Closes <owner>/<repo>#<sourceIssue>', () => {
  const { tmpDir, config } = setupTestWorkspace();
  const slug = '00080-cross-repo-link';
  writeTrackerSpec(tmpDir, slug, [
    'id: "11"',
    'source: github',
    'sourceIssue: 11',
    'sourceRepo: jpolvora/linkage'
  ]);
  try {
    const link = sdwShipPr.resolveIssueLink(tmpDir, slug);
    assert.strictEqual(link.keyword, 'Closes jpolvora/linkage#11', 'AC4: the qualified owner/repo#N form is rendered');
    assert.strictEqual(link.present, true);
    // Spec 00080 Notes: resolveIssueLink() returns the coordinates so the JSON report explains the decision.
    assert.strictEqual(link.sourceRepo, 'jpolvora/linkage', 'AC4: the resolved coordinates are reported');
    assert.strictEqual(String(link.sourceIssue), '11', 'AC4: the renderer reads sourceIssue, not a local spec id');

    const body = sdwShipPr.buildPrBody({
      specSlug: slug, head: 'feature/cross-repo', base: 'master', commits: [], files: [], config, issueLink: link
    });
    assert.match(body, /^Closes jpolvora\/linkage#11$/m, 'AC4: the assembled body carries the qualified closing line');
    assert.doesNotMatch(body, /^Closes #11$/m, 'AC4: the unqualified form is not the default when sourceRepo exists');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00080 AC5: a github specification without sourceRepo falls back to Closes #<id>', () => {
  const { tmpDir, config } = setupTestWorkspace();
  const slug = '00080-fallback-link';
  writeTrackerSpec(tmpDir, slug, [
    'id: "97"',
    'source: github'
  ]);
  try {
    const link = sdwShipPr.resolveIssueLink(tmpDir, slug);
    assert.strictEqual(link.keyword, 'Closes #97', 'AC5: the fallback renders the unqualified id form');
    assert.strictEqual(link.present, true, 'AC5: the fallback still resolves a closing reference');

    const body = sdwShipPr.buildPrBody({
      specSlug: slug, head: 'feature/fallback', base: 'master', commits: [], files: [], config, issueLink: link
    });
    assert.match(body, /^Closes #97$/m, 'AC5: the fallback line reaches the assembled body');
    assert.doesNotMatch(body, /Closes [^\s#]+\/[@\w.-]+#97/, 'AC5: the fallback never invents a repository coordinate');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00080 AC6: an azure-devops specification renders Fixes AB#<sourceIssue>', () => {
  const { tmpDir, config } = setupTestWorkspace();
  const slug = '00080-ado-workitem-link';
  writeTrackerSpec(tmpDir, slug, [
    'id: "123"',
    'source: azure-devops',
    'sourceIssue: 123',
    'sourceOrg: contoso',
    'sourceProject: Platform'
  ]);
  try {
    const link = sdwShipPr.resolveIssueLink(tmpDir, slug);
    assert.strictEqual(link.keyword, 'Fixes AB#123', 'AC6: the Azure DevOps keyword is organization-scoped AB#N');
    assert.strictEqual(link.present, true);
    assert.strictEqual(String(link.sourceIssue), '123', 'AC6: the renderer reads sourceIssue for the work item number');

    const body = sdwShipPr.buildPrBody({
      specSlug: slug, head: 'feature/ado-cross', base: 'master', commits: [], files: [], config, issueLink: link
    });
    assert.match(body, /^Fixes AB#123$/m, 'AC6: the assembled body carries the Azure DevOps closing line');
    assert.doesNotMatch(body, /\bCloses\b/, 'AC6: the GitHub keyword is not emitted for Azure DevOps');
    assert.doesNotMatch(body, /Platform/, 'AC6: sourceProject is provenance only and never interpolated into the keyword');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00080 AC7: an explicit --body keeps its content and gains the resolved closing reference', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  const slug = '00080-explicit-body-link';
  writeTrackerSpec(tmpDir, slug, [
    'id: "11"',
    'source: github',
    'sourceIssue: 11',
    'sourceRepo: jpolvora/linkage'
  ]);
  const explicitBody = 'Hand-written delivery notes.\n\nSecond paragraph of context.';
  try {
    const link = sdwShipPr.resolveIssueLink(tmpDir, slug);

    const body = sdwShipPr.buildPrBody({
      explicit: explicitBody, specSlug: slug, head: 'feature/body', base: 'master',
      commits: [], files: [], config, issueLink: link
    });
    assert.match(body, /Hand-written delivery notes\./, 'AC7: the supplied body content is preserved');
    assert.match(body, /Second paragraph of context\./, 'AC7: the supplied body keeps every paragraph');
    assert.match(body, /^Closes jpolvora\/linkage#11$/m, 'AC7: the resolved closing reference is appended to the explicit body');
    assert.strictEqual((body.match(/^Closes /gm) || []).length, 1, 'AC7: the closing reference is appended exactly once');
    assert.ok(
      body.indexOf('Closes jpolvora/linkage#11') > body.indexOf('Second paragraph of context.'),
      'AC7: the reference is appended after the supplied body, not prepended'
    );

    const lines = [];
    const originalLog = console.log;
    console.log = (...args) => { lines.push(args.map(String).join(' ')); };
    try {
      await sdwShipPr.runShipPr({
        projectRoot: tmpDir, config, head: 'feature/body', base: 'master',
        specSlug: slug, body: explicitBody, dryRun: true
      }, fakeGithubExecutor());
    } finally {
      console.log = originalLog;
    }
    const printed = lines.join('\n');
    assert.match(printed, /Hand-written delivery notes\./, 'AC7: the shipped body keeps the supplied text');
    assert.match(printed, /Closes jpolvora\/linkage#11/, 'AC7: the shipped body gains the resolved closing reference');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Every closing line the duplicate matcher must recognize (spec 00080 Notes):
// qualified GitHub, unqualified GitHub, Azure DevOps AB#, and mixed case.
const CLOSING_LINE_PATTERN = /^(?:Closes|Fixes|Resolves)\s+(?:[^\s#/]+\/[^\s#]+)?(?:AB)?#\d+\s*$/i;

test('sdw-ship-pr - 00080 AC8: an existing qualified closing line is stripped so exactly one closing line remains', () => {
  const { tmpDir, config } = setupTestWorkspace();
  const slug = '00080-qualified-strip';
  writeTrackerSpec(tmpDir, slug, [
    'id: "11"',
    'source: github',
    'sourceIssue: 11',
    'sourceRepo: jpolvora/linkage'
  ]);
  try {
    const link = sdwShipPr.resolveIssueLink(tmpDir, slug);
    assert.strictEqual(link.keyword, 'Closes jpolvora/linkage#11');

    for (const staleLine of [
      'Closes other/repo#97',
      'closes other/repo#97',
      'Closes #97',
      'Fixes AB#97',
      'Resolves #97'
    ]) {
      const explicit = ['Delivery notes.', '', staleLine, '', 'More context.'].join('\n');
      const body = sdwShipPr.buildPrBody({
        explicit, specSlug: slug, head: 'feature/qualified', base: 'master',
        commits: [], files: [], config, issueLink: link
      });

      assert.doesNotMatch(body, new RegExp(staleLine.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), `the stale closing line is stripped: ${staleLine}`);
      assert.match(body, /^Closes jpolvora\/linkage#11$/m, 'the resolved qualified reference is appended');
      const closingLines = body.split(/\r?\n/).filter(line => CLOSING_LINE_PATTERN.test(line.trim()));
      assert.deepStrictEqual(closingLines, ['Closes jpolvora/linkage#11'], `exactly one closing line remains after: ${staleLine}`);
      assert.match(body, /Delivery notes\./);
      assert.match(body, /More context\./);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00080 AC8: a reused pull request body with a qualified closing line keeps exactly one', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  const slug = '00080-qualified-reuse';
  writeTrackerSpec(tmpDir, slug, [
    'id: "11"',
    'source: github',
    'sourceIssue: 11',
    'sourceRepo: jpolvora/linkage'
  ]);
  let updatedBody = null;
  const fakeExecutor = (cmd) => {
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 91, url: 'https://example.test/pull/91', headRefName: 'feature/qualified-reuse', baseRefName: 'master' }]);
    }
    if (cmd.includes('gh pr view 91 --json body')) {
      return JSON.stringify({ body: 'Existing description\n\nCloses other/repo#91\n' });
    }
    if (cmd.includes('gh repo view')) {
      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    }
    // Spec 00121: body amends go through REST PATCH pulls with a JSON --input file.
    if (cmd.includes('gh api') && cmd.includes('/pulls/') && cmd.includes('-X PATCH') && cmd.includes('--input')) {
      const match = cmd.match(/--input\s+"([^"]+)"/) || cmd.match(/--input\s+(\S+)/);
      if (match && fs.existsSync(match[1])) updatedBody = JSON.parse(fs.readFileSync(match[1], 'utf8')).body;
      return '{}';
    }
    return '';
  };
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'feature/qualified-reuse', base: 'master', specSlug: slug
    }, fakeExecutor);

    assert.strictEqual(report.success, true);
    assert.strictEqual(report.pullRequest.reused, true);
    assert.ok(updatedBody, 'the reused pull request body is rewritten');
    assert.match(updatedBody, /Existing description/);
    assert.doesNotMatch(updatedBody, /Closes other\/repo#91/);
    const closingLines = updatedBody.split(/\r?\n/).filter(line => CLOSING_LINE_PATTERN.test(line.trim()));
    assert.deepStrictEqual(closingLines, ['Closes jpolvora/linkage#11'], 'the rewritten body carries exactly one closing line');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

function trackingGithubExecutor(calls) {
  return (cmd) => {
    calls.push(cmd);
    if (cmd.startsWith('git remote')) return 'origin';
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) return '[]';
    if (cmd.includes('gh pr create')) return 'https://example.test/pull/92\n';
    return '';
  };
}

test('sdw-ship-pr - 00080 AC9: a tracker specification with no resolvable closing reference refuses to ship', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  const slug = '00080-unresolved-tracker';
  writeTrackerSpec(tmpDir, slug, ['id: null', 'source: github']);
  const calls = [];
  try {
    let captured = null;
    await assert.rejects(
      () => sdwShipPr.runShipPr({
        projectRoot: tmpDir, config, head: 'feature/unresolved', base: 'master', specSlug: slug, push: true
      }, trackingGithubExecutor(calls)),
      (err) => { captured = err; return /closing[- ]reference/i.test(err.message); }
    );

    assert.ok(captured && captured.report, 'the refusal attaches the partial report');
    assert.strictEqual(captured.report.issueLink.present, false, 'no closing reference resolved');
    assert.match(captured.report.error || captured.message, new RegExp(slug), 'the refusal names the specification');
    const row = captured.report.prePrBoard.find(r => r.check === 'closing-reference');
    assert.ok(row, 'the board evaluates the closing-reference row');
    assert.strictEqual(row.status, 'fail');
    assert.match(row.evidence, /(unresolved|missing|no closing|not resolv)/i);
    assert.strictEqual(calls.some(c => c.startsWith('git push')), false, 'nothing is pushed');
    assert.strictEqual(calls.some(c => c.includes('gh pr create')), false, 'no pull request is created');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00080 AC9: a resolvable fallback does not raise the closing-reference gate', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const slug = '00080-fallback-no-gate';
  writeTrackerSpec(tmpDir, slug, ['id: "97"', 'source: github']);
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'feature/fallback-no-gate', base: 'master', specSlug: slug
    }, () => '');

    assert.strictEqual(report.success, true, 'the fallback closes the item, so the ship proceeds');
    assert.strictEqual(report.issueLink.keyword, 'Closes #97');
    const row = report.prePrBoard.find(r => r.check === 'closing-reference');
    assert.ok(row, 'the board evaluates the closing-reference row for a tracker specification');
    assert.strictEqual(row.status, 'pass');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00080 AC10: --allow-missing-closing-reference warns and continues shipping', async () => {
  assert.strictEqual(
    sdwShipPr.parseArgs(['--allow-missing-closing-reference']).allowMissingClosingReference,
    true,
    'the opt-out flag is parsed'
  );
  assert.strictEqual(sdwShipPr.parseArgs([]).allowMissingClosingReference, undefined, 'the opt-out is off by default');

  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  const slug = '00080-unresolved-optout';
  writeTrackerSpec(tmpDir, slug, ['id: null', 'source: github']);
  const calls = [];
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'feature/unresolved-optout',
      base: 'master',
      specSlug: slug,
      push: true,
      allowMissingClosingReference: true
    }, trackingGithubExecutor(calls));

    assert.strictEqual(report.success, true, 'the ship continues under the opt-out flag');
    assert.strictEqual(report.issueLink.present, false, 'the report records the unresolved reference');
    const row = report.prePrBoard.find(r => r.check === 'closing-reference');
    assert.ok(row, 'the board still evaluates the closing-reference row');
    assert.strictEqual(row.status, 'warn', 'the row is downgraded to warn');
    assert.match(row.evidence, /(missing|unresolved|no closing|not resolv)/i);
    assert.ok(calls.some(c => c.startsWith('git push')), 'the branch is still published');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00080 AC12: the SCM contract and ship protocol document the coordinates and the gate', () => {
  const root = path.join(__dirname, '..');
  const contract = fs.readFileSync(path.join(root, 'skills', 'sdw-spec', 'references', 'scm_contract.md'), 'utf8');
  const protocol = fs.readFileSync(path.join(root, 'skills', 'sdw-ship-pr', 'references', 'ship_protocol.md'), 'utf8');
  const documented = `${contract}\n${protocol}`;

  for (const key of ['sourceRepo', 'sourceIssue', 'sourceOrg', 'sourceProject', 'sourceUrl']) {
    assert.ok(documented.includes(key), `${key} is documented`);
  }

  assert.match(protocol, /closing-reference/, 'the ship protocol names the gate row');
  assert.match(protocol, /--allow-missing-closing-reference/, 'the ship protocol documents the opt-out flag');
  assert.match(protocol, /(refus|fail)/i, 'the ship protocol documents that the gate fails closed');
});

// ---------------------------------------------------------------------------
// Spec 00125 (US 182): resolution-comment model attribution.
// Red pins for AC1-AC3 plus the AC4 regression pins; production code untouched.
// ---------------------------------------------------------------------------

function githubResolveExecutor() {
  return (cmd) => {
    if (cmd.includes('gh api graphql')) {
      return JSON.stringify({ data: { resolveReviewThread: { thread: { isResolved: true } } } });
    }
    return '';
  };
}

function createAttributionConvergenceExecutor(capturedBodies) {
  let threadResolved = false;
  return (cmd) => {
    if (cmd.includes('--input')) {
      const match = cmd.match(/--input\s+"([^"]+)"/);
      if (match && fs.existsSync(match[1])) {
        const fileContent = fs.readFileSync(match[1], 'utf8');
        if (fileContent.includes('resolveReviewThread')) {
          threadResolved = true;
          try {
            const payload = JSON.parse(fileContent);
            if (payload && payload.variables && typeof payload.variables.body === 'string') {
              capturedBodies.push(payload.variables.body);
            }
          } catch (e) {}
          return JSON.stringify({ data: { resolveReviewThread: { thread: { isResolved: true } } } });
        }
        if (fileContent.includes('reviewThreads')) {
          return JSON.stringify({
            data: {
              repository: {
                pullRequest: {
                  reviewThreads: {
                    nodes: [
                      {
                        id: 'PRRT_kwTEST123',
                        isResolved: threadResolved,
                        path: 'src/index.js',
                        line: 10,
                        comments: {
                          nodes: [
                            { id: 'PRRC_1', body: 'Missing null check on config object', author: { login: 'reviewer' } }
                          ]
                        }
                      }
                    ]
                  }
                }
              }
            }
          });
        }
      }
    }
    if (cmd.includes('pr checks')) {
      return JSON.stringify([{ name: 'ci/build', state: 'pass', bucket: 'pass' }]);
    }
    if (cmd.includes('gh repo view')) {
      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    }
    if (cmd.includes('gh api graphql') && cmd.includes('reviewThreads')) {
      return JSON.stringify({
        data: {
          repository: {
            pullRequest: {
              reviewThreads: {
                nodes: [
                  {
                    id: 'PRRT_kwTEST123',
                    isResolved: threadResolved,
                    path: 'src/index.js',
                    line: 10,
                    comments: {
                      nodes: [
                        { id: 'PRRC_1', body: 'Missing null check on config object', author: { login: 'reviewer' } }
                      ]
                    }
                  }
                ]
              }
            }
          }
        }
      });
    }
    if (cmd.includes('resolveReviewThread')) {
      return JSON.stringify({ data: { resolveReviewThread: { thread: { isResolved: true } } } });
    }
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
    }
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) {
      return '/usr/bin/gh';
    }
    if (cmd.includes('gh auth status')) {
      return 'Logged in';
    }
    return '';
  };
}

test('sdw-ship-pr - 00125 AC1: resolve-thread --model posts the canonical id verbatim through the GitHub provider', async () => {
  const { tmpDir } = setupTestWorkspace();
  try {
    const options = sdwShipPr.parseArgs([
      'resolve-thread',
      '--pr', '3',
      '--thread', 'PRRT_kwTEST123',
      '--comment', 'Fixed the null check on the config object.',
      '--model', 'anthropic/claude-sonnet-4'
    ]);
    assert.strictEqual(options.model, 'anthropic/claude-sonnet-4', 'the CLI parser must accept --model for resolve-thread');

    const result = await sdwShipPr.cmdResolveThread({ ...options, provider: 'github', projectRoot: tmpDir }, githubResolveExecutor());

    assert.strictEqual(result.resolved, true);
    assert.ok(result.comment.includes('LLM model: anthropic/claude-sonnet-4'), `footer must carry the canonical id verbatim, got: ${result.comment}`);
    assert.ok(!result.comment.includes('LLM model: sdw-ship-pr'), 'the skill name must never appear as a model value');
    assert.ok(result.comment.includes('<!-- resolution-reply -->'), 'the footer line must never be omitted');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00125 AC1: resolve-thread --model re-resolves attribution per attempt through the Azure DevOps provider', async () => {
  const { tmpDir } = setupTestWorkspace();
  let postAttempts = 0;
  const executor = (cmd) => {
    if (cmd.includes('pullRequestThreadComments') && cmd.includes('POST')) {
      postAttempts += 1;
      if (postAttempts === 1) throw new Error('E1-transient-comment-rejected');
      if (postAttempts === 3) throw new Error('E2-failure-after-success');
      return JSON.stringify({ id: 500, status: 'active' });
    }
    return JSON.stringify({ id: 101, status: 'fixed' });
  };
  try {
    const first = sdwShipPr.parseArgs([
      'resolve-thread',
      '--pr', '500',
      '--thread', '101',
      '--comment', 'Added undefined check to avoid TypeError.',
      '--model', 'anthropic/claude-sonnet-4'
    ]);
    first.provider = 'ado';
    first.projectRoot = tmpDir;
    assert.strictEqual(first.model, 'anthropic/claude-sonnet-4', 'the CLI parser must accept --model for resolve-thread');

    await assert.rejects(
      () => sdwShipPr.cmdResolveThread(first, executor),
      /E1-transient-comment-rejected/,
      'a failed provider call surfaces the existing error path unchanged'
    );

    const second = sdwShipPr.parseArgs([
      'resolve-thread',
      '--pr', '500',
      '--thread', '101',
      '--comment', 'Added undefined check to avoid TypeError.',
      '--model', 'google/gemini-2.5-pro'
    ]);
    second.provider = 'ado';
    second.projectRoot = tmpDir;

    const result = await sdwShipPr.cmdResolveThread(second, executor);
    assert.strictEqual(result.resolved, true);
    assert.ok(result.comment.includes('LLM model: google/gemini-2.5-pro'), `attempt 2 re-resolves attribution per attempt, got: ${result.comment}`);
    assert.ok(!result.comment.includes('LLM model: anthropic/claude-sonnet-4'), 'attempts carry distinct attribution, never a stale value');
    assert.ok(!result.comment.includes('LLM model: sdw-ship-pr'), 'the skill name must never appear as a model value');
    assert.ok(result.comment.includes('<!-- resolution-reply -->'), 'the footer line must never be omitted');

    await assert.rejects(
      () => sdwShipPr.cmdResolveThread(second, executor),
      /E2-failure-after-success/,
      'a failure after a successful resolution surfaces unchanged'
    );
    assert.strictEqual(postAttempts, 3, 'three resolution attempts reached the provider');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00125 AC2: convergence attributes the footer through the ship role in config.json, never the skill sentinel', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  config.scmCodeReviewEnabled = true;
  config.llmConfig = { ship: 'ops-model-a' };
  const postedBodies = [];
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      threadFixer: async () => ({ fixed: true, summary: 'Added the missing null check and verified tests' })
    }, createAttributionConvergenceExecutor(postedBodies));

    assert.strictEqual(report.success, true);
    assert.strictEqual(report.reviewConvergence.enabled, true);
    assert.strictEqual(report.reviewConvergence.resolvedThreads, 1);
    assert.strictEqual(postedBodies.length, 1, 'exactly one resolution comment is posted');
    const body = postedBodies[0];
    assert.ok(body.includes('LLM model: ops-model-a'), `footer must carry the config-detected ship role value verbatim, got: ${body}`);
    assert.ok(!body.includes('LLM model: sdw-ship-pr'), 'the skill name must never appear as a model value');
    assert.ok(body.includes('<!-- resolution-reply -->'), 'the footer must never be omitted');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00125 AC3: convergence with unresolvable identity posts the exact unknown footer, never the sentinel', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  config.scmCodeReviewEnabled = true;
  const postedBodies = [];
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      threadFixer: async () => ({ fixed: true, summary: 'Added the missing null check and verified tests' })
    }, createAttributionConvergenceExecutor(postedBodies));

    assert.strictEqual(report.success, true);
    assert.strictEqual(report.reviewConvergence.resolvedThreads, 1);
    assert.strictEqual(postedBodies.length, 1, 'exactly one resolution comment is posted');
    const body = postedBodies[0];
    // No llmConfig in config.json: the config-detected ship role value is the
    // framework default "current" (an inherit sentinel, never a concrete id).
    assert.ok(
      body.includes('LLM model: unknown - maybe current (detected in config.json)'),
      `the exact unknown footer must be posted, got: ${body}`
    );
    assert.ok(!body.includes('LLM model: sdw-ship-pr'), 'the skill name must never appear as a model value');
    assert.ok(body.includes('<!-- resolution-reply -->'), 'the footer must never be omitted');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00125 AC3: resolve-thread with unresolvable identity posts the exact unknown footer, never the sentinel', async () => {
  const { tmpDir } = setupTestWorkspace();
  try {
    const options = sdwShipPr.parseArgs([
      'resolve-thread',
      '--pr', '3',
      '--thread', 'PRRT_kwTEST123',
      '--comment', 'Fixed the null check on the config object.'
    ]);
    const result = await sdwShipPr.cmdResolveThread({ ...options, provider: 'github', projectRoot: tmpDir }, githubResolveExecutor());

    assert.strictEqual(result.resolved, true);
    // No --model and no llmConfig role value: the config-detected role value
    // is the framework default "current", so the fallback pins that exact id.
    assert.ok(
      result.comment.includes('LLM model: unknown - maybe current (detected in config.json)'),
      `the exact unknown footer must be posted, got: ${result.comment}`
    );
    assert.ok(!result.comment.includes('LLM model: sdw-ship-pr'), 'the skill name must never appear as a model value');
    assert.ok(result.comment.includes('<!-- resolution-reply -->'), 'the footer must never be omitted');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00125 AC2/AC4: sdw_ship_pr.cjs uses shared role resolution and keeps no model sentinel', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs'), 'utf8');
  assert.ok(src.includes('resolveLlmConfig'), 'the footer model must resolve through the shared role resolution (resolveLlmConfig)');
  assert.ok(!/model:\s*['"]sdw-ship-pr['"]/.test(src), "no 'sdw-ship-pr' model sentinel may remain in sdw_ship_pr.cjs");
  assert.ok(!/options\.model\s*\|\|\s*['"]sdw-ship-pr['"]/.test(src), 'resolve-thread must not fall back to the skill sentinel');
});

test('sdw-ship-pr - 00125 AC4: the resolution path carries no hardcoded provider prefix or vendor-CLI model probe', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs'), 'utf8');
  const codeOnly = src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n');
  const providerPrefixes = [
    'opencode-go/', 'openai/', 'anthropic/', 'deepseek/', 'google/', 'gemini/',
    'mistral/', 'groq/', 'openrouter/', 'ollama/', 'cohere/', 'bedrock/',
    'azure/', 'together/', 'perplexity/', 'xai/', 'huggingface/',
    'gpt-', 'claude-', 'gemini-', 'deepseek-'
  ];
  for (const prefix of providerPrefixes) {
    assert.ok(!codeOnly.includes(prefix), `hardcoded provider prefix must not appear in the resolution path: ${prefix}`);
  }
  const modelCliProbes = ['opencode', 'ollama', 'cursor-agent', 'lmstudio'];
  for (const probe of modelCliProbes) {
    assert.ok(!codeOnly.includes(probe), `vendor-CLI model probing must not appear: ${probe}`);
  }
});

test('sdw-ship-pr - 00125 AC4: caller-supplied models still render verbatim through the GitHub provider', async () => {
  const provider = createScmProvider('github', { executor: githubResolveExecutor() });
  const result = await provider.resolveReviewThread({
    prNumber: 3,
    threadId: 'PRRT_kwTEST123',
    comment: '<!-- resolution-reply -->\nFixed in the current tree.',
    model: 'deepseek-chat'
  });
  assert.strictEqual(result.resolved, true);
  assert.ok(result.comment.includes('LLM model: deepseek-chat'));
  assert.ok(!result.comment.includes('LLM model: sdw-ship-pr'));
});

// Spec 00178: standalone sdw-ship-pr (no --run-id) consumes the same Step 4
// gate record that sdw-run wrote, and reruns the local suite on every mismatch.
function setupGateRecordWorkspace() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-gate-'));
  execSync('git init', { cwd: root, stdio: 'ignore' });
  execSync('git config user.' + 'name "SDW Tester"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
  fs.mkdirSync(path.join(root, '.sdw', 'state'), { recursive: true });
  fs.writeFileSync(path.join(root, 'src.cjs'), 'module.exports = 1;\n', 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    scmProvider: 'none',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: false,
    requiredBuild: false,
    runAllTests: true,
    enableTestingFeatures: true,
    securityChecksEnabled: false,
    verification: { testCommand: 'npm test' }
  }), 'utf8');
  execSync('git add -A', { cwd: root, stdio: 'ignore' });
  execSync('git commit -m baseline', { cwd: root, stdio: 'ignore' });
  return root;
}

function writeGateRecordForShip(root, overrides = {}) {
  return gateRecord.writeGateRecord(root, 'probe-spec', {
    version: 1,
    gate: 'test',
    status: 'passed',
    runId: 'run-1-probe-spec',
    specSlug: 'probe-spec',
    treeHash: gateRecord.computeTreeHash(root),
    head: gateRecord.readHead(root),
    generatedAt: new Date().toISOString(),
    ...overrides
  });
}

async function shipWithGateRecord(root) {
  const calls = [];
  const config = JSON.parse(fs.readFileSync(path.join(root, '.sdw', 'config.json'), 'utf8'));
  const report = await sdwShipPr.runShipPr({
    projectRoot: root,
    config,
    head: 'HEAD',
    base: 'master',
    spec: 'probe-spec'
  }, (cmd) => { calls.push(cmd); return ''; });
  return { report, calls };
}

function testsRow(report) {
  return report.prePrBoard.find(row => row.check === 'tests');
}

test('sdw-ship-pr - 00178 AC3/AC8: standalone ship reuses a passing Step 4 record on an unchanged tree', async () => {
  const root = setupGateRecordWorkspace();
  try {
    writeGateRecordForShip(root);
    const { report, calls } = await shipWithGateRecord(root);
    assert.strictEqual(report.testGateReuse.reuse, true);
    assert.strictEqual(testsRow(report).status, 'skipped');
    assert.match(testsRow(report).evidence, /identical tree hash/);
    assert.strictEqual(calls.includes('npm test'), false, 'unchanged tree must not rerun the test command');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00178 AC4: a changed tracked file reruns the test command', async () => {
  const root = setupGateRecordWorkspace();
  try {
    writeGateRecordForShip(root);
    fs.writeFileSync(path.join(root, 'src.cjs'), 'module.exports = 2;\n', 'utf8');
    const { report, calls } = await shipWithGateRecord(root);
    assert.strictEqual(report.testGateReuse.reason, 'tree-hash-mismatch');
    assert.strictEqual(calls.includes('npm test'), true, 'changed tracked file must rerun the test command');
    assert.strictEqual(testsRow(report).status, 'pass');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00178 AC2/AC4: an added untracked test file reruns the test command', async () => {
  const root = setupGateRecordWorkspace();
  try {
    writeGateRecordForShip(root);
    fs.writeFileSync(path.join(root, 'tests-added.test.cjs'), 'void 0;\n', 'utf8');
    const { report, calls } = await shipWithGateRecord(root);
    assert.strictEqual(report.testGateReuse.reason, 'tree-hash-mismatch');
    assert.strictEqual(calls.includes('npm test'), true, 'added untracked test file must rerun the test command');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00178 AC5: a missing record reruns the test command', async () => {
  const root = setupGateRecordWorkspace();
  try {
    const { report, calls } = await shipWithGateRecord(root);
    assert.strictEqual(report.testGateReuse.reason, 'missing-record');
    assert.strictEqual(calls.includes('npm test'), true, 'missing record must rerun the test command');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00178 AC5: a corrupt record reruns the test command', async () => {
  const root = setupGateRecordWorkspace();
  try {
    fs.writeFileSync(path.join(root, '.sdw', 'state', 'probe-spec.gate-record.json'), '{not json', 'utf8');
    const { report, calls } = await shipWithGateRecord(root);
    assert.strictEqual(report.testGateReuse.reason, 'unreadable-record');
    assert.strictEqual(calls.includes('npm test'), true, 'corrupt record must rerun the test command');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('sdw-ship-pr - 00178 AC6: a failed Step 4 gate never skips the test command', async () => {
  const root = setupGateRecordWorkspace();
  try {
    writeGateRecordForShip(root, { status: 'failed' });
    const { report, calls } = await shipWithGateRecord(root);
    assert.strictEqual(report.testGateReuse.reason, 'gate-not-passed');
    assert.strictEqual(calls.includes('npm test'), true, 'failed Step 4 gate must rerun the test command');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00193 (issue #312): the spec 00180 "already MERGED" observation block runs
// before the pre-PR gates. On reused head branches (develop -> master releases)
// a historical MERGED row for the same head/base pair shadows the current OPEN
// PR, so the run reports delivered and exits 0 while the real PR stays open.
// These tests pin active-over-merged precedence and the head-commit guard.
// TDD RED against baseline: the observation block early-exits on any MERGED row
// without reading the active PR or comparing headRefOid to current HEAD.
// ---------------------------------------------------------------------------

const OBS_PRE_PR_MARKER = 'echo 00193_PRE_PR_GATE_RAN';
const OBS_OPEN_PR = {
  number: 311,
  url: 'https://github.com/fake-owner/fake-repo/pull/311',
  title: 'chore(release): release v0.16.3',
  headRefName: 'develop',
  baseRefName: 'master',
  state: 'OPEN'
};

function obsMergedPr(headRefOid) {
  const row = {
    number: 306,
    url: 'https://github.com/fake-owner/fake-repo/pull/306',
    title: 'chore(release): release v0.16.2',
    headRefName: 'develop',
    baseRefName: 'master',
    state: 'MERGED',
    mergedAt: '2026-12-01T00:00:00Z'
  };
  // A legacy row (ADO today, older mocks) predates headRefOid and keeps the
  // spec 00180 early exit behind the active-precedence check.
  if (headRefOid !== undefined) row.headRefOid = headRefOid;
  return row;
}

function setupMergedObservationWorkspace({ openPr, mergedPr, headOid }) {
  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  config.baseBranch = 'master';
  config.scmCodeReviewEnabled = false;
  config.prePrCommand = OBS_PRE_PR_MARKER;
  const calls = [];
  const state = { headOid: headOid || 'c'.repeat(40) };
  const executor = (cmd) => {
    calls.push(cmd);
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('--state all')) return JSON.stringify(mergedPr ? [mergedPr] : []);
    if (cmd.includes('--state open')) return JSON.stringify(openPr ? [openPr] : []);
    if (/^git rev-parse HEAD$/.test(cmd.trim())) return state.headOid;
    if (cmd.includes('gh pr create')) return 'https://github.com/fake-owner/fake-repo/pull/312\n';
    if (cmd.includes('gh pr view') && cmd.includes('--json body')) return JSON.stringify({ body: 'Existing PR Body' });
    if (cmd.includes('gh api') && cmd.includes('/pulls/') && cmd.includes('-X PATCH')) return '{}';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    return '';
  };
  return { tmpDir, config, calls, executor, state };
}

test('00193 AC1: an OPEN PR shadows a historical MERGED PR on the same head/base and is converged', async () => {
  const { tmpDir, config, calls, executor } = setupMergedObservationWorkspace({
    openPr: OBS_OPEN_PR,
    mergedPr: obsMergedPr('b'.repeat(40)),
    headOid: 'c'.repeat(40)
  });
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master'
    }, executor);

    assert.notStrictEqual(report.mergedPrObserved, true,
      'AC1: an active PR must suppress the already-MERGED early exit');
    assert.notStrictEqual(report.pullRequest && report.pullRequest.merged, true,
      'AC1: the open PR must not be reported as an already-merged delivery');
    assert.ok(calls.includes(OBS_PRE_PR_MARKER),
      'AC1: the run proceeds through the pre-PR gates instead of early-exiting');
    assert.strictEqual(report.pullRequest.number, '311',
      'AC1: the OPEN PR (#311) is the one reused and converged, not the historical #306');
    assert.strictEqual(report.pullRequest.reused, true,
      'AC1: the open PR is reused, not recreated');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00193 AC2: merged-only with head commit equal to HEAD reports delivered without createPullRequest', async () => {
  const headOid = 'a'.repeat(40);
  const { tmpDir, config, calls, executor } = setupMergedObservationWorkspace({
    openPr: null,
    mergedPr: obsMergedPr(headOid),
    headOid
  });
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master'
    }, executor);

    assert.strictEqual(report.success, true, 'AC2: a genuine merged delivery succeeds');
    assert.strictEqual(report.shipStatus, 'delivered', 'AC2: the merged delivery is reported');
    assert.strictEqual(report.mergedPrObserved, true, 'AC2: the merged observation is reported');
    assert.strictEqual(report.pullRequest.number, '306', 'AC2: the merged PR is the reported delivery');
    assert.strictEqual(report.pullRequest.merged, true, 'AC2: the reported PR is marked merged');
    assert.strictEqual(calls.includes(OBS_PRE_PR_MARKER), false,
      'AC2: no pre-PR gate runs when the merged head equals current HEAD');
    assert.strictEqual(calls.some(c => c.includes('gh pr create')), false,
      'AC2: createPullRequest is never called');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00193 AC3: merged-only with an advanced HEAD proceeds through the gates and create/reuse flow', async () => {
  const { tmpDir, config, calls, executor } = setupMergedObservationWorkspace({
    openPr: null,
    mergedPr: obsMergedPr('b'.repeat(40)),
    headOid: 'c'.repeat(40)
  });
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master'
    }, executor);

    assert.notStrictEqual(report.mergedPrObserved, true,
      'AC3: a stale merged observation must not be reported as delivered');
    assert.notStrictEqual(report.pullRequest && report.pullRequest.merged, true,
      'AC3: the merged PR must not be reported once HEAD advanced beyond it');
    assert.ok(calls.includes(OBS_PRE_PR_MARKER),
      'AC3: the pre-PR gates run instead of the merged early exit');
    assert.ok(calls.some(c => c.includes('gh pr create')),
      'AC3: the create/reuse flow runs for the new head commit');
    assert.strictEqual(report.success, true,
      'AC3: the new delivery succeeds through the normal flow');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00193 legacy: a merged row without headRefOid keeps the spec 00180 early exit when no open PR exists', async () => {
  const { tmpDir, config, calls, executor } = setupMergedObservationWorkspace({
    openPr: null,
    mergedPr: obsMergedPr(undefined),
    headOid: 'c'.repeat(40)
  });
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master'
    }, executor);

    assert.strictEqual(report.mergedPrObserved, true,
      'a legacy merged row without headRefOid preserves the 00180 delivered report');
    assert.strictEqual(report.shipStatus, 'delivered');
    assert.strictEqual(calls.includes(OBS_PRE_PR_MARKER), false,
      'a legacy merged row still skips the gates behind the active-precedence check');
    assert.strictEqual(calls.some(c => c.includes('gh pr create')), false,
      'a legacy merged row still never calls createPullRequest');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00193 sequence: a genuine merged delivery turns into a new ship once HEAD advances', async () => {
  const { tmpDir, config, calls, executor, state } = setupMergedObservationWorkspace({
    openPr: null,
    mergedPr: obsMergedPr('a'.repeat(40)),
    headOid: 'a'.repeat(40)
  });
  try {
    calls.length = 0;
    const first = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master'
    }, executor);
    assert.strictEqual(first.mergedPrObserved, true, 'first attempt on the merged head reports delivered');
    assert.strictEqual(calls.includes(OBS_PRE_PR_MARKER), false, 'first attempt skips the gates');

    // New commits land on develop; the same merged row no longer describes HEAD.
    state.headOid = 'd'.repeat(40);
    calls.length = 0;
    const second = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master'
    }, executor);
    assert.notStrictEqual(second.mergedPrObserved, true,
      'second attempt must not reuse the stale merged delivery');
    assert.ok(calls.includes(OBS_PRE_PR_MARKER), 'second attempt runs the gates');
    assert.ok(calls.some(c => c.includes('gh pr create')), 'second attempt ships the advanced HEAD');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// 00193 AC4 consumer: the ship-pr observation block is the named consumer of
// findMergedPullRequest. With several MERGED rows for develop -> master it must
// honor the adapter's latest-merged selection (headRefOid included). The older
// row's head equals HEAD, so a first-match reader wrongly reports delivered;
// only the latest row's newer head is allowed to trigger a delivered report.
// TDD RED against baseline: the adapter returns the first (older) row.
test('00193 AC4 consumer: observation honors the latest-merged row selected by the GitHub adapter', async () => {
  const olderOid = 'a'.repeat(40);
  const latestOid = 'b'.repeat(40);
  const older = Object.assign(obsMergedPr(olderOid), {
    number: 298,
    url: 'https://github.com/fake-owner/fake-repo/pull/298',
    mergedAt: '2026-10-01T00:00:00Z',
    title: 'chore(release): older release'
  });
  const latest = Object.assign(obsMergedPr(latestOid), {
    number: 306,
    url: 'https://github.com/fake-owner/fake-repo/pull/306',
    mergedAt: '2026-12-18T00:00:00Z',
    title: 'chore(release): latest release'
  });

  const { tmpDir, config } = setupTestWorkspace();
  config.scmProvider = 'github';
  config.baseBranch = 'master';
  config.scmCodeReviewEnabled = false;
  config.prePrCommand = OBS_PRE_PR_MARKER;
  const calls = [];
  const executor = (cmd) => {
    calls.push(cmd);
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('--state all')) return JSON.stringify([older, latest]);
    if (cmd.includes('--state open')) return JSON.stringify([]);
    // HEAD equals only the OLDER merge's head oid; the latest row is newer.
    if (/^git rev-parse HEAD$/.test(cmd.trim())) return olderOid;
    if (cmd.includes('gh pr create')) return 'https://github.com/fake-owner/fake-repo/pull/312\n';
    if (cmd.includes('gh pr view') && cmd.includes('--json body')) return JSON.stringify({ body: 'Existing PR Body' });
    if (cmd.includes('gh api') && cmd.includes('/pulls/') && cmd.includes('-X PATCH')) return '{}';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    return '';
  };

  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master'
    }, executor);

    assert.notStrictEqual(report.mergedPrObserved, true,
      'AC4 consumer: the older merge must not be reported as delivered just because it is first');
    assert.ok(calls.includes(OBS_PRE_PR_MARKER),
      'AC4 consumer: the latest row head mismatch sends the run through the pre-PR gates');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00223 AC3/AC4: includeStateArtifacts false/absent excludes resolved
// stateDir paths from ship dirty commits, even when approved or in run files.
// ---------------------------------------------------------------------------

test('00223 AC3/AC4: selectDirtyFiles (false and absent) excludes stateDir paths from approved and run scope and reports them excluded', () => {
  const status = ' M src/impl.js\n?? .sdw/state/run-1/evidence.json\n?? .sdw/stateful/keep.js\n';
  for (const include of [false, undefined]) {
    const extra = include === undefined ? {} : { includeStateArtifacts: include, config: { includeStateArtifacts: include, stateDir: '{projectRoot}/.sdw/state' } };
    const approved = sdwShipPr.selectDirtyFiles(status, {
      approved: ['src/impl.js', '.sdw/state/run-1/evidence.json', '.sdw/stateful/keep.js'],
      projectRoot: __dirname, stateDir: path.join(path.resolve(__dirname, '..'), '.sdw', 'state'),
      stateDirRel: '.sdw/state', ...extra
    });
    assert.deepStrictEqual(approved.selected.map(e => e.path), ['src/impl.js', '.sdw/stateful/keep.js'],
      `includeStateArtifacts=${include}: approved selection excludes state paths, keeps sibling`);
    assert.deepStrictEqual(approved.excluded.map(e => e.path), ['.sdw/state/run-1/evidence.json'],
      `includeStateArtifacts=${include}: state artifact reported excluded`);

    const runScope = sdwShipPr.selectDirtyFiles(status, {
      runFiles: ['src/impl.js', '.sdw/state/run-1/evidence.json'],
      projectRoot: __dirname, stateDir: path.join(path.resolve(__dirname, '..'), '.sdw', 'state'),
      stateDirRel: '.sdw/state', ...extra
    });
    assert.deepStrictEqual(runScope.selected.map(e => e.path), ['src/impl.js'],
      `includeStateArtifacts=${include}: run-scoped selection excludes state artifact`);
    assert.ok(runScope.excluded.map(e => e.path).includes('.sdw/state/run-1/evidence.json'),
      `includeStateArtifacts=${include}: run-file state artifact reported excluded`);
  }
});

test('00223 AC3/AC4: commitDirtyWorktree leaves an approved state artifact uncommitted, out of the head tree, and reports it excluded (repeated attempts)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00223-shipdirty-'));
  const exec = (cmd) => execSync(cmd, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    exec('git init -q');
    exec('git config user.email "test@example.com"');
    exec('git config user.' + 'name "Test"');
    fs.mkdirSync(path.join(dir, '.sdw'), { recursive: true });
    fs.writeFileSync(path.join(dir, '.sdw', 'config.json'),
      JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs', includeStateArtifacts: false }), 'utf8');
    fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'base\n', 'utf8');
    exec('git add -A');
    exec('git commit -qm baseline');

    fs.writeFileSync(path.join(dir, 'src', 'impl.js'), 'change\n', 'utf8');
    fs.mkdirSync(path.join(dir, '.sdw', 'state', 'run-2'), { recursive: true });
    fs.writeFileSync(path.join(dir, '.sdw', 'state', 'run-2', 'evidence.json'), '{}\n', 'utf8');

    for (const attempt of ['first', 'second']) {
      const result = sdwShipPr.commitDirtyWorktree(exec, dir, {
        approved: ['src/impl.js', '.sdw/state/run-2/evidence.json'],
        config: { includeStateArtifacts: false, stateDir: '{projectRoot}/.sdw/state' },
        includeStateArtifacts: false,
        stateDir: path.join(dir, '.sdw', 'state'),
        stateDirRel: '.sdw/state',
        projectRoot: dir
      });
      if (attempt === 'first') {
        assert.ok(result.sha, 'dirty commit lands for the implementation file');
        assert.deepStrictEqual(result.files, ['src/impl.js'], 'dirty commit contains exactly src/impl.js');
        assert.ok((result.excluded || []).includes('.sdw/state/run-2/evidence.json'),
          'state artifact reported excluded by the dirty commit');
        const tree = exec('git ls-tree -r --name-only HEAD').split('\n').map(s => s.trim()).filter(Boolean);
        assert.ok(!tree.includes('.sdw/state/run-2/evidence.json'),
          'PR head tree contains no state artifact');
      }
      assert.ok(exec('git status --porcelain -uall').includes('.sdw/state/run-2/evidence.json'),
        `${attempt}: state artifact remains uncommitted`);
      fs.writeFileSync(path.join(dir, 'src', 'impl.js'), `change ${attempt}\n`, 'utf8');
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// Spec 00385: privacy/secret gate in sdw-ship-pr (branch range, metadata, PR inputs).
function initShipSecurityRepo(dir) {
  execSync('git init -q -b master', { cwd: dir, stdio: 'ignore' });
  execSync('git config user.' + 'name "Test"', { cwd: dir, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: dir, stdio: 'ignore' });
  fs.writeFileSync(path.join(dir, 'base.txt'), 'clean\n');
  execSync('git add -A', { cwd: dir, stdio: 'ignore' });
  execSync('git commit -q -m base', { cwd: dir, stdio: 'ignore' });
  execSync('git checkout -q -b feature/leak', { cwd: dir, stdio: 'ignore' });
}
function shipSecurityExecutor(dir, visibility) {
  return (cmd, opts = {}) => {
    if (cmd.includes('gh repo view')) {
      return JSON.stringify({ visibility, isPrivate: visibility !== 'PUBLIC' });
    }
    return execSync(cmd, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts });
  };
}
function shipSecurityConfig(overrides = {}) {
  return {
    scmProvider: 'none', baseBranch: 'master', pushDelivery: false,
    scmCodeReviewEnabled: false, requiredBuild: false, runAllTests: false,
    securityChecksEnabled: true, prePrDiscovery: 'off', ...overrides
  };
}

test('00385 AC4+AC6+AC8: branch-range home-path leak blocks ship-pr before push/PR; disabled config skips', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-00385-'));
  try {
    initShipSecurityRepo(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'leak.txt'), 'wrote ' + '/home/' + 'alice/secret-notes.txt\n');
    execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
    execSync('git commit -q -m "add notes"', { cwd: tmpDir, stdio: 'ignore' });

    let blocked;
    try {
      blocked = await sdwShipPr.runShipPr({
        projectRoot: tmpDir, config: shipSecurityConfig(), head: 'feature/leak', base: 'master'
      }, shipSecurityExecutor(tmpDir, 'PRIVATE'));
    } catch (e) { blocked = e.report; assert.ok(blocked, `gate refusal must carry report: ${e.message}`); }
    assert.strictEqual(blocked.success, false, 'home-path leak in branch range must block');
    assert.strictEqual(blocked.securityGate.mode, 'range');
    assert.strictEqual(blocked.prePrBoard.find(r => r.check === 'security').status, 'fail');
    assert.ok(blocked.securityGate.findings.some(f => f.type === 'Absolute home path'));
    assert.ok(!JSON.stringify(blocked).includes('/home/alice'), 'report must not leak raw home path');

    const skipped = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config: shipSecurityConfig({ securityChecksEnabled: false }), head: 'feature/leak', base: 'master'
    }, shipSecurityExecutor(tmpDir, 'PRIVATE'));
    assert.strictEqual(skipped.success, true, 'default-off consumers must not start blocking');
    assert.strictEqual(skipped.prePrBoard.find(r => r.check === 'security').status, 'skipped');
  } finally { fs.rmSync(tmpDir, { recursive: true, force: true }); }
});

test('00385 AC5: public repository visibility upgrades PR-body PII to blocking without new config', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-00385-pub-'));
  try {
    initShipSecurityRepo(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'work.txt'), 'clean work\n');
    execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
    execSync('git commit -q -m "clean work"', { cwd: tmpDir, stdio: 'ignore' });
    const body = 'please contact ' + 'alice@' + 'corp.local about this change';

    const priv = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config: shipSecurityConfig(), head: 'feature/leak', base: 'master', body
    }, shipSecurityExecutor(tmpDir, 'PRIVATE'));
    assert.strictEqual(priv.securityGate.visibility, 'private');
    assert.strictEqual(priv.success, true, 'private repo: email is MEDIUM and does not block at high threshold');

    let pub;
    try {
      pub = await sdwShipPr.runShipPr({
        projectRoot: tmpDir, config: shipSecurityConfig(), head: 'feature/leak', base: 'master', body
      }, shipSecurityExecutor(tmpDir, 'PUBLIC'));
    } catch (e) { pub = e.report; assert.ok(pub, `gate refusal must carry report: ${e.message}`); }
    assert.strictEqual(pub.securityGate.visibility, 'public');
    assert.strictEqual(pub.success, false, 'public repo: personal email must block under stricter policy');
    assert.ok(!JSON.stringify(pub).includes('alice@' + 'corp.local'), 'report must not leak raw email');
  } finally { fs.rmSync(tmpDir, { recursive: true, force: true }); }
});

test('00385 AC6: buildPrBody redacts raw secrets, emails, and home paths from generated PR bodies', () => {
  const body = sdwShipPr.buildPrBody({
    explicit: 'leak ' + 'AKIA' + '1234567890ABCDEF mail ' + 'alice@' + 'corp.local home ' + '/home/' + 'alice/secret.txt',
    projectRoot: process.cwd(), head: 'feature/x', base: 'master', commits: [], files: [], config: {}
  });
  for (const raw of ['AKIA' + '1234567890ABCDEF', 'alice@' + 'corp.local', '/home/alice']) {
    assert.ok(!body.includes(raw), `PR body leaked ${raw}: ${body}`);
  }
  assert.ok(body.includes('[REDACTED]'));
  assert.strictEqual(
    sdwShipPr.resolveRepoVisibility({ executor: () => JSON.stringify({ visibility: 'PUBLIC', isPrivate: false }), config: { scmProvider: 'github' } }),
    'public'
  );
});

// Spec 00427: a generated body for a run carries the datasheet between the
// delivery summary slot and Commits, and the datasheet renders only
// allowlisted config values.
test('00427 AC1/AC5: buildPrBody with a run renders the datasheet before Commits without leaking non-allowlisted config', () => {
  const body = sdwShipPr.buildPrBody({
    projectRoot: process.cwd(),
    specSlug: '00427-run-datasheet',
    head: 'feature/datasheet',
    base: 'master',
    commits: [{ hash: 'a1b2c3d4e5f6', short: 'a1b2c3d', subject: 'feat(datasheet): add section', author: 'SDW Tester', date: '2026-01-01' }],
    files: ['skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs'],
    config: {
      scmProvider: 'github',
      scoreMin: 9,
      activeProfile: 'opencode',
      harness: { adapter: 'opencode' },
      judgeCommand: 'SENTINEL_JUDGE_CMD',
      apiKey: 'SENTINEL_API_KEY'
    },
    runId: 'run-00427-test',
    runState: {
      runId: 'run-00427-test',
      specSlug: '00427-run-datasheet',
      specPath: '.sdw/specs/00427-run-datasheet.md',
      mode: 'full',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:01:00.000Z',
      steps: { 4: { name: 'implementation', status: 'completed', startedAt: '2026-01-01T00:00:10.000Z', completedAt: '2026-01-01T00:00:40.000Z' } }
    }
  });
  const start = body.indexOf('## Run datasheet');
  const end = body.indexOf('## Commits');
  assert.ok(start >= 0 && end > start, 'datasheet renders before the commits section');
  const section = body.slice(start, end);
  assert.match(section, /Run id: run-00427-test/, 'datasheet names the run');
  assert.match(section, /Total duration: 1m 0s/, 'datasheet reports total duration');
  assert.match(section, /\| 4 \| `implementation` \| `completed` \| 30s \|/, 'datasheet reports step timing');
  assert.match(section, /\| `implement` \|/, 'datasheet reports resolved roles');
  assert.ok(!section.includes('SENTINEL_JUDGE_CMD'), 'datasheet omits custom command text');
  assert.ok(!section.includes('SENTINEL_API_KEY'), 'datasheet omits secrets');
  assert.match(body, /## Verification/, 'existing sections are preserved');
});

// ---------------------------------------------------------------------------
// Spec 00407 AC1 (ship surface): the review-fix verification uses product
// affected-test selection, which must exclude tests/conformance/**. When the
// review fix only touches a conformance file, no product test is selected and
// the verification falls back to the full product command with the exact
// fallbackReason "empty-selection"; the affected command must never receive
// a conformance path.
// TDD RED against baseline: the conformance file matches tests/** and is
// selected as a product test ("changed-test-file").
// ---------------------------------------------------------------------------

function conf00407SetupShipRepo() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00407-ship-'));
  const gitEnv = {
    ...process.env,
    GIT_AUTHOR_NAME: 'SDW Tester',
    GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'SDW Tester',
    GIT_COMMITTER_EMAIL: 'test@example.com'
  };
  execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
  fs.mkdirSync(path.join(tmpDir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, 'tests'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, 'tests', 'conformance', 'probe-spec'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, '.sdw'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 1 };\n', 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'tests', 'alpha.test.cjs'), "require('../src/alpha.cjs');\n", 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'tests', 'beta.test.cjs'), 'void 0;\n', 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'tests', 'conformance', 'probe-spec', 'conf.test.cjs'), 'void 0;\n', 'utf8');
  execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git commit -m "baseline"', { cwd: tmpDir, stdio: 'ignore', env: gitEnv });
  return tmpDir;
}

function conf00407Config() {
  return {
    scmProvider: 'github',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: true,
    requiredBuild: false,
    runAllTests: true,
    enableTestingFeatures: true,
    securityChecksEnabled: false,
    verification: {
      testCommand: 'npm test',
      testScope: 'affected',
      affectedTestCommand: 'node affected_check.cjs {files}'
    }
  };
}

function conf00407Executor(executed, fixMarker) {
  return (cmd) => {
    executed.push(cmd);
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
    }
    if (cmd.includes('pr checks')) return JSON.stringify([{ name: 'ci/test', state: 'fail', bucket: 'fail' }]);
    if (cmd.includes('node fix_script.cjs')) {
      fixMarker.applied = true;
      return '';
    }
    // After the fix, the only dirty path is the conformance file.
    if (cmd.includes('git status --porcelain')) return fixMarker.applied ? ' M tests/conformance/probe-spec/conf.test.cjs\0' : '';
    if (cmd.includes('git diff --name-only')) return '';
    return '';
  };
}

test('00407 AC1: ship review-fix selection excludes tests/conformance/** and falls back to the full product command', async () => {
  const tmpDir = conf00407SetupShipRepo();
  const executed = [];
  const fixMarker = { applied: false };
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config: conf00407Config(),
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      reviewFixCommand: 'node fix_script.cjs'
    }, conf00407Executor(executed, fixMarker));

    assert.strictEqual(fixMarker.applied, true, 'the review fix must have run to create the conformance-only delta');
    const manifest = report.reviewConvergence && report.reviewConvergence.testSelection;
    assert.ok(manifest, 'review-fix verification must record a selection manifest');

    assert.deepStrictEqual(
      manifest.selected.filter(s => String(s.file).includes('tests/conformance/')),
      [],
      `a conformance file must never be selected as an affected product test, got: ${JSON.stringify(manifest.selected)}`
    );
    assert.strictEqual(
      manifest.fallbackReason,
      'empty-selection',
      `with only a conformance delta the exact fallback must be "empty-selection", got: ${JSON.stringify(manifest)}`
    );

    const affectedRuns = executed.filter(c => c.includes('affected_check.cjs'));
    assert.deepStrictEqual(
      affectedRuns.filter(c => c.includes('tests/conformance')),
      [],
      `the affected product command must never receive a conformance path, got: ${JSON.stringify(affectedRuns)}`
    );
    assert.ok(
      executed.includes('npm test'),
      `the full product test command must run as the fallback, got: ${JSON.stringify(executed)}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Spec 00407 AC6/AC7 (ship surface): sdw-ship-pr evaluates two pre-PR rows
// beside the product test gate. `conformance` runs the active spec's
// conformance tests via conformance_tests.cjs; `conformance-disposition` fails
// closed and lists every file still undisposed under
// tests/conformance/{specSlug}/. Both run before push or PR creation, and
// dry-run reports them as skipped. Delivery evidence names promoted (moved
// into top-level tests/, so the product test command executes it) and retired
// (removed from the tree) files in the report and in the versioned
// .sdw/state/{specSlug}.conformance-disposition.json record.
// TDD RED against baseline: sdw_ship_pr.cjs emits no conformance rows and no
// disposition enforcement yet.
// ---------------------------------------------------------------------------

const confAcTestSelection = require('../skills/sdw-run/scripts/test_selection.cjs');
const confAcConformance = require('../skills/sdw-run/scripts/conformance_tests.cjs');

function confAcSetup() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00407-ac-'));
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'state'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, 'tests'), { recursive: true });
  return tmpDir;
}

function confAcConfig(overrides = {}) {
  return {
    scmProvider: 'github',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: false,
    requiredBuild: false,
    runAllTests: false,
    enableTestingFeatures: true,
    securityChecksEnabled: false,
    prePrDiscovery: 'off',
    ...overrides
  };
}

function confAcWriteConformanceTest(tmpDir, slug, name, source) {
  const dir = path.join(tmpDir, 'tests', 'conformance', slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name), source, 'utf8');
  return `tests/conformance/${slug}/${name}`;
}

function confAcWriteDispositionRecord(tmpDir, slug, record) {
  const recordPath = path.join(tmpDir, '.sdw', 'state', `${slug}.conformance-disposition.json`);
  fs.writeFileSync(recordPath, `${JSON.stringify(record, null, 2)}\n`, 'utf8');
  return recordPath;
}

async function confAcRunShip(options, executor) {
  try {
    return { report: await sdwShipPr.runShipPr(options, executor), error: null };
  } catch (e) {
    return { report: (e && e.report) || null, error: e };
  }
}

function confAcRow(report, check) {
  return report && Array.isArray(report.prePrBoard) ? report.prePrBoard.find((row) => row.check === check) : null;
}

function confAcRowIndex(report, check) {
  return report && Array.isArray(report.prePrBoard) ? report.prePrBoard.findIndex((row) => row.check === check) : -1;
}

function confAcRecorder(calls) {
  return (cmd) => { calls.push(String(cmd)); return ''; };
}

function confAcGithubDryRunExecutor() {
  return (cmd) => {
    const command = String(cmd);
    if (command.includes('where gh') || command.includes('command -v gh')) return '/usr/bin/gh';
    if (command.includes('gh auth status')) return 'Logged in';
    if (command.includes('gh pr list')) return '[]';
    if (command.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake' }, name: 'repo' });
    if (command.includes('pr checks')) return '[]';
    if (command.startsWith('git remote')) return 'origin';
    return '';
  };
}

test('00407 AC6: an undisposed conformance file fails the conformance-disposition row before push or PR and names the file', async () => {
  const tmpDir = confAcSetup();
  const calls = [];
  const executor = confAcRecorder(calls);
  const leftover = confAcWriteConformanceTest(tmpDir, 'ac6-leftover', 'leftover.test.cjs', [
    "require('node:fs').writeFileSync(require('node:path').join(__dirname, '..', '..', '..', 'ac6-conf-ran.marker'), 'ran');",
    "const test = require('node:test');",
    "const assert = require('node:assert');",
    "test('ac6 leftover conformance passes', () => { assert.strictEqual(1, 1); });",
    ''
  ].join('\n'));
  try {
    const { report, error } = await confAcRunShip({
      projectRoot: tmpDir, config: confAcConfig(), head: 'develop', base: 'master',
      specSlug: 'ac6-leftover', push: true
    }, executor);

    assert.ok(error, 'the pre-PR gate must refuse while an undisposed conformance file remains');
    assert.ok(report, 'the refusal must carry the pre-PR board report');

    const confRow = confAcRow(report, 'conformance');
    assert.ok(confRow, `the conformance row must be evaluated, board: ${JSON.stringify(report.prePrBoard)}`);
    assert.strictEqual(confRow.status, 'pass', 'the active spec conformance test must run and pass');

    const dispRow = confAcRow(report, 'conformance-disposition');
    assert.ok(dispRow, `the conformance-disposition row must be evaluated, board: ${JSON.stringify(report.prePrBoard)}`);
    assert.strictEqual(dispRow.status, 'fail', 'a leftover undisposed conformance file must fail the disposition row');
    assert.ok(
      dispRow.evidence.includes(leftover),
      `the disposition evidence must list the offending file ${leftover}, got: ${dispRow.evidence}`
    );

    assert.match(error.message, /Pre-PR enforcement refused/, `unexpected refusal: ${error.message}`);
    assert.ok(
      error.message.includes(leftover),
      `the refusal message must list the offending file ${leftover}, got: ${error.message}`
    );

    assert.ok(
      confAcRowIndex(report, 'conformance') >= 0
        && confAcRowIndex(report, 'conformance-disposition') > confAcRowIndex(report, 'conformance'),
      'the conformance gate must run before the disposition check'
    );

    assert.ok(
      fs.existsSync(path.join(tmpDir, 'ac6-conf-ran.marker')),
      'the active spec conformance test must actually execute at the pre-PR gate'
    );
    assert.strictEqual(calls.some(c => c.startsWith('git push')), false, 'no push before the disposition gate passes');
    assert.strictEqual(calls.some(c => c.includes('gh pr create')), false, 'no PR before the disposition gate passes');
    assert.ok(
      fs.existsSync(path.join(tmpDir, ...leftover.split('/'))),
      'a failed disposition gate leaves the conformance files in place for retry'
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00407 AC6: a failing conformance test fails the conformance row before the disposition check', async () => {
  const tmpDir = confAcSetup();
  const calls = [];
  const executor = confAcRecorder(calls);
  const failing = confAcWriteConformanceTest(tmpDir, 'ac6-failing', 'conf.test.cjs',
    "const test = require('node:test');\ntest('ac6 failing conformance', () => { throw new Error('conf-explosion'); });\n");
  try {
    const { report, error } = await confAcRunShip({
      projectRoot: tmpDir, config: confAcConfig(), head: 'develop', base: 'master',
      specSlug: 'ac6-failing', push: true
    }, executor);

    assert.ok(error, 'a failing conformance test must refuse the ship');
    assert.ok(report, 'the refusal must carry the pre-PR board report');

    const confRow = confAcRow(report, 'conformance');
    assert.ok(confRow, `the conformance row must be evaluated, board: ${JSON.stringify(report.prePrBoard)}`);
    assert.strictEqual(confRow.status, 'fail', 'a failing conformance test must fail the conformance row');

    const dispRow = confAcRow(report, 'conformance-disposition');
    assert.ok(dispRow, `the conformance-disposition row must be evaluated, board: ${JSON.stringify(report.prePrBoard)}`);
    assert.strictEqual(dispRow.status, 'fail', 'the failing file also remains undisposed');
    assert.ok(
      dispRow.evidence.includes(failing),
      `the disposition evidence must list ${failing}, got: ${dispRow.evidence}`
    );

    assert.match(error.message, /Pre-PR enforcement refused/, `unexpected refusal: ${error.message}`);
    assert.ok(
      confAcRowIndex(report, 'conformance') >= 0
        && confAcRowIndex(report, 'conformance-disposition') > confAcRowIndex(report, 'conformance'),
      'the conformance gate must run before the disposition check'
    );
    assert.strictEqual(calls.some(c => c.startsWith('git push')), false, 'no push before the gates pass');
    assert.strictEqual(calls.some(c => c.includes('gh pr create')), false, 'no PR before the gates pass');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00407 AC6: dry-run reports both conformance rows as skipped without evaluating them', async () => {
  const tmpDir = confAcSetup();
  confAcWriteConformanceTest(tmpDir, 'ac6-dry', 'leftover.test.cjs',
    "const test = require('node:test');\ntest('ac6 dry conformance', () => {});\n");
  try {
    const { report, error } = await confAcRunShip({
      projectRoot: tmpDir, config: confAcConfig(), head: 'develop', base: 'master',
      specSlug: 'ac6-dry', push: true, dryRun: true
    }, confAcGithubDryRunExecutor());

    assert.strictEqual(error, null, `dry-run must not refuse on an undisposed file: ${error && error.message}`);
    assert.strictEqual(report.success, true, 'dry-run must complete and report the board');

    for (const check of ['conformance', 'conformance-disposition']) {
      const row = confAcRow(report, check);
      assert.ok(row, `the ${check} row must be reported in dry-run, board: ${JSON.stringify(report.prePrBoard)}`);
      assert.strictEqual(row.status, 'skipped', `${check} must be skipped in dry-run`);
      assert.match(row.evidence, /dry-run/, `${check} evidence must name dry-run, got: ${row.evidence}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00407 AC6: a disposition record claiming a promotion the product suite cannot execute fails closed naming the file', async () => {
  const tmpDir = confAcSetup();
  const calls = [];
  const executor = confAcRecorder(calls);
  const slug = 'ac6-ghost';
  confAcWriteDispositionRecord(tmpDir, slug, {
    version: 1,
    specSlug: slug,
    promoted: ['tests/ghost_promoted.test.cjs'],
    retired: []
  });
  try {
    const { report, error } = await confAcRunShip({
      projectRoot: tmpDir, config: confAcConfig(), head: 'develop', base: 'master',
      specSlug: slug, push: true
    }, executor);

    assert.ok(error, 'a claimed promotion the product suite cannot execute must fail closed');
    assert.ok(report, 'the refusal must carry the pre-PR board report');

    const dispRow = confAcRow(report, 'conformance-disposition');
    assert.ok(dispRow, `the conformance-disposition row must be evaluated, board: ${JSON.stringify(report.prePrBoard)}`);
    assert.strictEqual(dispRow.status, 'fail', 'the ghost promotion must fail the disposition row');
    assert.ok(
      dispRow.evidence.includes('tests/ghost_promoted.test.cjs'),
      `the disposition evidence must name the claimed file exactly, got: ${dispRow.evidence}`
    );

    const confRow = confAcRow(report, 'conformance');
    assert.ok(confRow, `the conformance row must be evaluated, board: ${JSON.stringify(report.prePrBoard)}`);
    assert.notStrictEqual(confRow.status, 'fail', 'no conformance files remain, so the conformance run must not fail');

    assert.match(error.message, /Pre-PR enforcement refused/, `unexpected refusal: ${error.message}`);
    assert.strictEqual(calls.some(c => c.startsWith('git push')), false, 'no push before the gates pass');
    assert.strictEqual(calls.some(c => c.includes('gh pr create')), false, 'no PR before the gates pass');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00407 AC7: a promoted conformance test executes in the product suite and delivery evidence names promoted and retired files', async () => {
  const tmpDir = confAcSetup();
  const slug = 'ac7-happy';
  confAcWriteConformanceTest(tmpDir, slug, 'durable.test.cjs',
    "const test = require('node:test');\nconst assert = require('node:assert');\ntest('ac7 durable promotion', () => { assert.strictEqual(1, 1); });\n");
  const retiredRel = confAcWriteConformanceTest(tmpDir, slug, 'legacy.test.cjs',
    "const test = require('node:test');\ntest('ac7 legacy retirement', () => {});\n");
  const promotedRel = 'tests/ac7_durable.test.cjs';

  // The agent dispositions the conformance files before shipping: promote by
  // moving into the top-level product suite, retire by removing from the tree.
  fs.renameSync(
    path.join(tmpDir, 'tests', 'conformance', slug, 'durable.test.cjs'),
    path.join(tmpDir, 'tests', 'ac7_durable.test.cjs')
  );
  fs.rmSync(path.join(tmpDir, 'tests', 'conformance', slug, 'legacy.test.cjs'));
  const recordPath = confAcWriteDispositionRecord(tmpDir, slug, {
    version: 1,
    specSlug: slug,
    promoted: [promotedRel],
    retired: [retiredRel]
  });

  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;

  try {
    // AC7 promotion: the promoted file is a product test the product command executes.
    const productFiles = confAcTestSelection.discoverTestFiles(tmpDir, ['tests/**']);
    assert.deepStrictEqual(
      productFiles.filter(f => String(f).includes('tests/conformance/')),
      [],
      'product discovery must stay free of conformance paths'
    );
    assert.ok(
      productFiles.includes(promotedRel),
      `the promoted file must join the product suite, got: ${JSON.stringify(productFiles)}`
    );
    assert.deepStrictEqual(
      confAcConformance.discoverConformanceTests(tmpDir, slug),
      [],
      'the promoted file must leave the conformance suite'
    );

    const productRun = spawnSync(process.execPath, ['--test', ...productFiles], {
      cwd: tmpDir, encoding: 'utf8', timeout: 60000, env
    });
    assert.strictEqual(
      productRun.status, 0,
      `the product test command must execute the promoted test, output: ${productRun.stdout} ${productRun.stderr}`
    );
    assert.ok(
      String(productRun.stdout).includes('ac7 durable promotion'),
      'the promoted test must actually run under the product command'
    );

    // AC7 retirement + evidence: ship passes and both dispositions are named.
    const shipOptions = {
      projectRoot: tmpDir, config: confAcConfig({ scmProvider: 'none' }),
      head: 'develop', base: 'master', specSlug: slug
    };
    const first = await confAcRunShip(shipOptions, () => '');
    assert.strictEqual(first.error, null, `a fully dispositioned spec must ship: ${first.error && first.error.message}`);
    assert.strictEqual(first.report.success, true, 'the ship must succeed');

    const dispRow = confAcRow(first.report, 'conformance-disposition');
    assert.ok(dispRow, `the conformance-disposition row must be evaluated, board: ${JSON.stringify(first.report.prePrBoard)}`);
    assert.strictEqual(dispRow.status, 'pass', 'a fully promoted or retired spec must pass the disposition row');

    const confRow = confAcRow(first.report, 'conformance');
    assert.ok(confRow, `the conformance row must be evaluated, board: ${JSON.stringify(first.report.prePrBoard)}`);
    assert.notStrictEqual(confRow.status, 'fail', 'no conformance files remain, so the conformance run must not fail');
    assert.ok(
      confAcRowIndex(first.report, 'conformance') >= 0
        && confAcRowIndex(first.report, 'conformance-disposition') > confAcRowIndex(first.report, 'conformance'),
      'the conformance gate must run before the disposition check'
    );

    const reportDump = JSON.stringify(first.report);
    assert.ok(reportDump.includes(promotedRel), 'the delivery report must name the promoted file');
    assert.ok(reportDump.includes(retiredRel), 'the delivery report must name the retired file');

    assert.ok(fs.existsSync(recordPath), `the versioned disposition record must exist at ${recordPath}`);
    const record = JSON.parse(fs.readFileSync(recordPath, 'utf8'));
    assert.strictEqual(typeof record.version, 'number', 'the disposition record must be versioned plain JSON');
    assert.strictEqual(record.specSlug, slug, 'the disposition record must be keyed by spec slug');
    assert.deepStrictEqual(record.promoted, [promotedRel], 'the record must name the promoted file');
    assert.deepStrictEqual(record.retired, [retiredRel], 'the record must name the retirement');

    // Repeated ships with an already-complete disposition stay idempotent.
    const second = await confAcRunShip(shipOptions, () => '');
    assert.strictEqual(second.error, null, `a repeated ship must stay idempotent: ${second.error && second.error.message}`);
    assert.strictEqual(second.report.success, true, 'the repeated ship must succeed');
    const secondDisp = confAcRow(second.report, 'conformance-disposition');
    assert.ok(secondDisp && secondDisp.status === 'pass', 'the repeated disposition row must still pass');
    const secondRecord = JSON.parse(fs.readFileSync(recordPath, 'utf8'));
    assert.deepStrictEqual(secondRecord.retired, [retiredRel], 'the repeated ship must keep naming the retirement');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00407 AC6: a legacy spec without a conformance directory or disposition record ships with non-failing conformance rows', async () => {
  const tmpDir = confAcSetup();
  try {
    const { report, error } = await confAcRunShip({
      projectRoot: tmpDir, config: confAcConfig({ scmProvider: 'none' }),
      head: 'develop', base: 'master', specSlug: 'ac6-legacy'
    }, () => '');

    assert.strictEqual(error, null, `a legacy spec must ship cleanly: ${error && error.message}`);
    assert.strictEqual(report.success, true, 'the ship must succeed');

    const confRow = confAcRow(report, 'conformance');
    assert.ok(confRow, `the conformance row must be reported, board: ${JSON.stringify(report.prePrBoard)}`);
    assert.notStrictEqual(confRow.status, 'fail', 'specs without a conformance directory must skip cleanly');

    const dispRow = confAcRow(report, 'conformance-disposition');
    assert.ok(dispRow, `the conformance-disposition row must be reported, board: ${JSON.stringify(report.prePrBoard)}`);
    assert.notStrictEqual(dispRow.status, 'fail', 'specs without a disposition record must skip cleanly');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Spec 00434 AC5/AC7: the ship full-suite gate runs the top-level product
// suite only. The corpus audit's file list is the deterministic input
// inventory for that gate: it must match the sorted top-level
// tests/*.test.cjs listing and never name a conformance file.
// ---------------------------------------------------------------------------

test('00434 AC5/AC7: ship full-suite gate input matches the audit top-level file list with no conformance files', () => {
  const repoRoot = path.resolve(__dirname, '..');
  const conformance = require('../skills/sdw-run/scripts/conformance_tests.cjs');
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
  assert.strictEqual(pkg.scripts.test, 'node --test tests/*.test.cjs', 'the product test command must stay top-level only');
  const report = conformance.buildTestCorpusAudit(repoRoot);
  const topLevel = fs.readdirSync(path.join(repoRoot, 'tests'))
    .filter((name) => name.endsWith('.test.cjs'))
    .sort((a, b) => a.localeCompare(b));
  assert.deepStrictEqual(
    report.files.map((f) => f.file),
    topLevel.map((name) => `tests/${name}`),
    'audit inventory must equal the files the ship full-suite gate executes'
  );
  for (const file of report.files) {
    assert.ok(!conformance.isConformancePath(file.file), `audit must never inventory a conformance file: ${file.file}`);
    assert.ok(!file.unexplained, `${file.file} must be dispositioned before it enters the ship gate inventory`);
  }
  // Spec 00448 AC1/AC2/AC4/NS1/NS2/NS4: the ship-gate inventory itself must
  // meet both corpus ceilings with no retire-classified file remaining.
  assert.ok(
    report.summary.fileCount <= report.ceilings.files,
    `ship-gate corpus files ${report.summary.fileCount} must not exceed ceiling ${report.ceilings.files}`
  );
  assert.ok(
    report.summary.testCallCount <= report.ceilings.testCalls,
    `ship-gate corpus test calls ${report.summary.testCallCount} must not exceed ceiling ${report.ceilings.testCalls}`
  );
  assert.deepStrictEqual(report.summary.exceedsCeiling, { files: false, testCalls: false });
  assert.strictEqual(report.summary.decisionCounts.retire, 0, 'no retire-classified file may remain under tests/');
  assert.ok(!fs.existsSync(path.join(repoRoot, 'tests', 'conformance')), 'no undisposed conformance files may remain in the repository tree');
});


