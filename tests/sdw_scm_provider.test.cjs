'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const { resolveScmProvider, checkScmCapability, createScmProvider } = require('../skills/sdw-spec/scripts/scm_provider_contract.cjs');
const { importRemoteSpec, createRemoteIssue } = require('../skills/sdw-spec/scripts/spec_creator.cjs');
// 00172 AC4: the base contract that providers must extend with createWorkItem.
const { ScmProvider } = require('../skills/sdw-spec/scripts/providers/base.cjs');

// Spec 027: wire the deterministic judge stub for unattended runs past Step 4.
require('./fixtures/judge_env.cjs').installJudgeEnv();

function setupTestRepo() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-scm-test-'));
  execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.name "SDW Tester"', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.email "tester@sdw.org"', { cwd: tmpDir, stdio: 'ignore' });

  // Baseline SDW workspace
  sdwConfig.cmdInit({ root: tmpDir, force: true });
  fs.writeFileSync(path.join(tmpDir, '.gitignore'), '.sdw/state/*\n!.sdw/state/.gitkeep\n.sdw/worktrees/\n', 'utf8');

  // Initial commit
  fs.writeFileSync(path.join(tmpDir, 'README.md'), '# Test Project\n', 'utf8');
  execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git commit -m "initial commit"', { cwd: tmpDir, stdio: 'ignore' });

  return tmpDir;
}

test('sdw-scm-provider - AC1, AC2, AC18: scmProvider config schema, default, and validation', () => {
  // AC1: defaults to none
  assert.strictEqual(sdwConfig.DEFAULT_CONFIG.scmProvider, 'none');

  // AC18: registered in schema
  const schema = sdwConfig.DEFAULT_SCHEMA;
  assert.ok(schema.properties.scmProvider);
  assert.deepStrictEqual(schema.properties.scmProvider.enum, ['none', 'ado', 'github']);
  assert.strictEqual(schema.properties.scmProvider.default, 'none');

  // Valid values
  const v1 = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', scmProvider: 'none' });
  assert.strictEqual(v1.valid, true);

  const v2 = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', scmProvider: 'ado' });
  assert.strictEqual(v2.valid, true);

  const v3 = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', scmProvider: 'github' });
  assert.strictEqual(v3.valid, true);

  // AC2: Invalid values rejected
  const inv1 = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', scmProvider: 'gitlab' });
  assert.strictEqual(inv1.valid, false);
  assert.ok(inv1.errors.some(e => e.includes('scmProvider')));

  const inv2 = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', scmProvider: 'GitHub' }); // case-sensitive in config
  assert.strictEqual(inv2.valid, false);

  const inv3 = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', scmProvider: 123 });
  assert.strictEqual(inv3.valid, false);
});

test('sdw-scm-provider - AC7, AC8: Provider resolution precedence and explicit argument rejection', () => {
  // Default resolution
  const def = resolveScmProvider();
  assert.strictEqual(def.provider, 'none');
  assert.strictEqual(def.disabled, true);
  assert.strictEqual(def.resolvedFrom, 'default');

  // Config resolution
  const fromCfg = resolveScmProvider({ config: { scmProvider: 'github' } });
  assert.strictEqual(fromCfg.provider, 'github');
  assert.strictEqual(fromCfg.resolvedFrom, 'config');
  assert.strictEqual(fromCfg.disabled, false);

  const fromCfgAdo = resolveScmProvider({ config: { scmProvider: 'ado' } });
  assert.strictEqual(fromCfgAdo.provider, 'ado');

  // Explicit override takes precedence over config
  const explicit = resolveScmProvider({ config: { scmProvider: 'ado' }, explicit: 'github' });
  assert.strictEqual(explicit.provider, 'github');
  assert.strictEqual(explicit.resolvedFrom, 'explicit');

  // Explicit aliases
  assert.strictEqual(resolveScmProvider({ explicit: 'gh' }).provider, 'github');
  assert.strictEqual(resolveScmProvider({ explicit: 'az' }).provider, 'ado');
  assert.strictEqual(resolveScmProvider({ explicit: 'azure-devops' }).provider, 'ado');
  assert.strictEqual(resolveScmProvider({ explicit: 'none' }).provider, 'none');

  // AC8: Invalid explicit value throws actionable error
  assert.throws(() => {
    resolveScmProvider({ explicit: 'gitlab' });
  }, /Invalid SCM provider "gitlab"/);

  assert.throws(() => {
    resolveScmProvider({ explicit: 'bitbucket' });
  }, /Allowed values are 'none', 'ado', 'github'/);
});

test('sdw-scm-provider - AC10, AC11, AC12, AC13: Capability checks for installed and authenticated CLI', () => {
  // Mock executor simulating installed and authenticated gh
  const ghMockExecutor = (cmd) => {
    if (cmd.includes('gh auth status')) return '';
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return 'C:\\bin\\gh.exe';
    throw new Error(`Unexpected command: ${cmd}`);
  };

  const capGh = checkScmCapability('github', { executor: ghMockExecutor });
  assert.strictEqual(capGh.installed, true);
  assert.strictEqual(capGh.authenticated, true);
  assert.strictEqual(capGh.available, true);
  assert.strictEqual(capGh.bin, 'gh');

  // Mock executor simulating uninstalled CLI
  const missingExecutor = () => {
    throw new Error('not found');
  };
  const capMissing = checkScmCapability('github', { executor: missingExecutor });
  assert.strictEqual(capMissing.installed, false);
  assert.strictEqual(capMissing.available, false);
  assert.ok(capMissing.error.includes('not installed'));

  // Mock executor simulating unauthenticated CLI
  const unauthExecutor = (cmd) => {
    if (cmd.includes('where') || cmd.includes('command -v')) return '/usr/bin/az';
    if (cmd.includes('az account show')) throw new Error('Please run az login');
    throw new Error(`Unexpected command: ${cmd}`);
  };
  const capUnauth = checkScmCapability('ado', { executor: unauthExecutor });
  assert.strictEqual(capUnauth.installed, true);
  assert.strictEqual(capUnauth.authenticated, false);
  assert.strictEqual(capUnauth.available, false);
  assert.ok(capUnauth.error.includes('not authenticated'));

  // None provider capability
  const capNone = checkScmCapability('none');
  assert.strictEqual(capNone.provider, 'none');
  assert.strictEqual(capNone.available, false);
  assert.strictEqual(capNone.installed, false);
});

test('sdw-scm-provider - AC3, AC9: Import rejected when scmProvider is none', async () => {
  const tmpDir = setupTestRepo();
  try {
    // Attempt import with none (default)
    await assert.rejects(
      async () => {
        await importRemoteSpec({ root: tmpDir, id: '101' });
      },
      (err) => {
        assert.ok(err.message.includes('SCM import disabled: set scmProvider to "github" or "ado"'));
        return true;
      }
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-scm-provider - AC4, AC5, AC6: Import routes to configured provider and never other CLI', async () => {
  const tmpDir = setupTestRepo();
  try {
    const executedCommands = [];
    const mockExecutor = (cmd) => {
      executedCommands.push(cmd);
      if (cmd.includes('where gh') || cmd.includes('command -v gh')) return 'gh.exe';
      if (cmd.includes('gh auth status')) return '';
      if (cmd.includes('gh issue view')) {
        return JSON.stringify({
          number: 42,
          title: 'Add OAuth Login',
          body: '## Acceptance Criteria\n- AC1: The system shall login with OAuth.',
          url: 'https://github.com/org/repo/issues/42',
          state: 'OPEN',
          labels: ['security']
        });
      }
      throw new Error(`Unexpected command: ${cmd}`);
    };

    // Configure github in config.json
    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    cfg.scmProvider = 'github';
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');

    const result = await importRemoteSpec({
      root: tmpDir,
      id: '42',
      executor: mockExecutor,
      scmProvider: createScmProvider('github', { executor: mockExecutor })
    });

    assert.ok(result);
    assert.strictEqual(result.item.id, '42');
    assert.strictEqual(result.item.source, 'github');
    assert.ok(fs.existsSync(result.filePath));

    // AC6: gh was executed, az was NEVER executed
    assert.ok(executedCommands.some(c => c.includes('gh issue view')));
    assert.ok(!executedCommands.some(c => c.includes('az ')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-scm-provider - AC16: sdw-config check reports scmProvider and CLI capability', () => {
  const tmpDir = setupTestRepo();
  try {
    let jsonOutput = '';
    const origLog = console.log;
    console.log = (msg) => { jsonOutput += msg + '\n'; };
    const skillsFixture = path.resolve(__dirname, '../skills');
    try {
      // Default none
      const resNone = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture, json: true });
      assert.strictEqual(resNone, 0);

      // Set invalid provider
      const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      cfg.scmProvider = 'invalid_scm';
      fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');

      // Reset the capture so the invalid run is asserted in isolation: the
      // default none run already emits scm_provider_status with passed true.
      jsonOutput = '';
      const resInvalid = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture, json: true });
      assert.strictEqual(resInvalid, 1, 'Check must fail on invalid scmProvider');
    } finally {
      console.log = origLog;
    }
    const invalidReport = JSON.parse(jsonOutput);
    const statusCheck = invalidReport.checks.find(c => c.name === 'scm_provider_status');
    assert.ok(statusCheck, 'Invalid provider check must be reported');
    assert.strictEqual(statusCheck.passed, false);
    assert.match(statusCheck.detail, /Unsupported or invalid SCM provider/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-scm-provider - resolution guard strips the internal marker before validating', async () => {
  const provider = createScmProvider('github', {
    executor: () => { throw new Error('must not reach network'); }
  });
  await assert.rejects(
    provider.resolveReviewThread({ prNumber: 1, threadId: 'PRRT_x', comment: '<!-- resolution-reply -->\nabc1234', dryRun: true }),
    /cannot be empty or a bare commit hash/,
    'marker plus bare hash must be rejected'
  );
  await assert.rejects(
    provider.resolveReviewThread({ prNumber: 1, threadId: 'PRRT_x', comment: 'abc1234', dryRun: true }),
    /cannot be empty or a bare commit hash/,
    'bare hash must be rejected'
  );
  for (const hashOnly of ['abc123', 'a'.repeat(64), '`abc1234`', '"abc1234"', '<!-- resolution-reply -->\n`abc123`']) {
    await assert.rejects(
      provider.resolveReviewThread({ prNumber: 1, threadId: 'PRRT_x', comment: hashOnly, dryRun: true }),
      /cannot be empty or a bare commit hash/,
      `hash-only comment must be rejected: ${hashOnly.slice(0, 30)}`
    );
  }
  const ok = await provider.resolveReviewThread({ prNumber: 1, threadId: 'PRRT_x', comment: '<!-- resolution-reply -->\nFixed the guard.', dryRun: true });
  assert.strictEqual(ok.resolved, true, 'marker plus explanation must be accepted');
  const okHash = await provider.resolveReviewThread({ prNumber: 1, threadId: 'PRRT_x', comment: 'Fixed in commit abc1234.', dryRun: true });
  assert.strictEqual(okHash.resolved, true, 'explanation containing a hash must be accepted');
});

test('sdw-scm-provider - AC14, AC15, AC17, AC20: Orchestrator Step 8 skips polling when scmProvider is none and records in state', () => {
  const tmpDir = setupTestRepo();
  try {
    const slug = '00001-scm-none-test';
    const specPath = path.join(tmpDir, '.sdw', 'specs', `${slug}.md`);
    fs.writeFileSync(specPath, `---
slug: ${slug}
title: SCM None Test
---
# SCM None Test

Fixture specification for SCM polling skip.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall pass.
## Notes
None
## Out of Scope
| Feature | Reason |
|---|---|
| None | None |
## Assumptions & Open Questions
| Assumption | Chosen default | Rationale | Confirmed |
|---|---|---|---|
| None | None | None | y |
## Definition of Ready (DoR)
| Readiness Item | Requirement | Verification Method |
|---|---|---|
| None | None | None |
## Validation & Observation Notes
### Telemetry & Observable Signals
None
### Negative & Failing Test Scenarios
None
`, 'utf8');

    // Enable scmCodeReviewEnabled: true, but scmProvider: none
    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    cfg.scmCodeReviewEnabled = true;
    cfg.scmProvider = 'none';
    cfg.implementation = {
      mode: 'command',
      segregateTests: false,
      command: 'node -e "const fs = require(\'fs\'); fs.writeFileSync(\'scm-task.txt\', \'done\'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({ taskId: process.env.SDW_TASK_ID, acIds: [\'AC1\'], filesChanged: [\'scm-task.txt\'], summary: \'done\' }));"'
    };
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');

    const runId = `run-${Date.now()}-${slug}`;
    const code = sdwRun.cmdRun({
      specPath,
      root: tmpDir,
      runId,
      minScore: 0,
      skipReview: true,
      skipSecurity: true
    });

    assert.strictEqual(code, 0, 'Workflow must complete successfully even when polling skipped');

    const state = stateManager.loadRunState(tmpDir, runId);
    assert.ok(state.scm, 'State must contain scm object');
    assert.strictEqual(state.scm.provider, 'none');
    assert.strictEqual(state.scm.skipped, true);
    assert.strictEqual(state.scm.skipReason, 'scmProvider is set to "none"');

    // Step 8 payload must not have pollEnabled = true
    assert.strictEqual(state.steps[8].output.pollEnabled, undefined);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-scm-provider - createPullRequest on GitHubProvider (creation, reuse, and dry-run)', async () => {
  const provider = createScmProvider('github', {
    executor: (cmd) => {
      if (cmd.includes('gh pr list')) {
        return JSON.stringify([]);
      }
      if (cmd.includes('gh pr create')) {
        return 'https://github.com/jpolvora/spec-driven-workflow/pull/99\n';
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  // Creation
  const res = await provider.createPullRequest({
    title: 'feat: add new feature',
    body: '## Description\nNew feature details',
    head: 'feature/new-feature',
    base: 'master'
  });
  assert.strictEqual(res.number, '99');
  assert.strictEqual(res.url, 'https://github.com/jpolvora/spec-driven-workflow/pull/99');
  assert.strictEqual(res.reused, false);
  assert.strictEqual(res.dryRun, false);

  // Reuse when PR already exists
  const reuseProvider = createScmProvider('github', {
    executor: (cmd) => {
      if (cmd.includes('gh pr list')) {
        return JSON.stringify([{
          number: 101,
          url: 'https://github.com/jpolvora/spec-driven-workflow/pull/101',
          title: 'Existing PR',
          headRefName: 'feature/existing',
          baseRefName: 'master'
        }]);
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });
  const reuseRes = await reuseProvider.createPullRequest({
    title: 'New PR title',
    head: 'feature/existing',
    base: 'master'
  });
  assert.strictEqual(reuseRes.number, '101');
  assert.strictEqual(reuseRes.reused, true);

  // Dry run
  const dryRunRes = await provider.createPullRequest({
    title: 'feat: dry run test',
    head: 'feature/dry-run',
    base: 'master',
    dryRun: true
  });
  assert.strictEqual(dryRunRes.dryRun, true);
  assert.strictEqual(dryRunRes.reused, false);
  assert.ok(dryRunRes.command.includes('gh pr create'));
});

test('sdw-scm-provider - createPullRequest on AzureDevOpsProvider (creation, reuse, and dry-run)', async () => {
  const provider = createScmProvider('ado', {
    executor: (cmd) => {
      if (cmd.includes('az repos pr list')) {
        return JSON.stringify([]);
      }
      if (cmd.includes('az repos pr create')) {
        return JSON.stringify({
          pullRequestId: 202,
          url: 'https://dev.azure.com/org/proj/_git/repo/pullrequest/202'
        });
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  // Creation
  const res = await provider.createPullRequest({
    title: 'feat: add ado feature',
    body: 'Details',
    head: 'feature/ado-test',
    base: 'master'
  });
  assert.strictEqual(res.number, '202');
  assert.strictEqual(res.reused, false);
  assert.strictEqual(res.dryRun, false);

  // Reuse when PR exists
  const reuseProvider = createScmProvider('ado', {
    executor: (cmd) => {
      if (cmd.includes('az repos pr list')) {
        return JSON.stringify([{
          pullRequestId: 205,
          url: 'https://dev.azure.com/org/proj/_git/repo/pullrequest/205',
          title: 'Existing ADO PR',
          sourceRefName: 'refs/heads/feature/ado-test',
          targetRefName: 'refs/heads/master'
        }]);
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });
  const reuseRes = await reuseProvider.createPullRequest({
    title: 'New title',
    head: 'feature/ado-test',
    base: 'master'
  });
  assert.strictEqual(reuseRes.number, '205');
  assert.strictEqual(reuseRes.reused, true);

  // Dry run
  const dryRunRes = await provider.createPullRequest({
    title: 'feat: ado dry run',
    head: 'feature/ado-test',
    base: 'master',
    dryRun: true
  });
  assert.strictEqual(dryRunRes.dryRun, true);
  assert.strictEqual(dryRunRes.reused, false);
  assert.ok(dryRunRes.command.includes('az repos pr create'));
});

test('sdw-scm-provider - failed PR list does not create duplicate PR on GitHub or Azure DevOps', async () => {
  // GitHub failure on pr list
  const ghFailingListProvider = createScmProvider('github', {
    executor: (cmd) => {
      if (cmd.includes('gh pr list')) {
        throw new Error('network timeout on gh pr list');
      }
      return 'https://github.com/org/repo/pull/123';
    }
  });

  await assert.rejects(
    async () => {
      await ghFailingListProvider.createPullRequest({
        title: 'feat: test',
        head: 'feature/test',
        base: 'master'
      });
    },
    /Unable to verify existing pull request before creation: network timeout on gh pr list/
  );

  // Azure DevOps failure on pr list
  const adoFailingListProvider = createScmProvider('ado', {
    executor: (cmd) => {
      if (cmd.includes('az repos pr list')) {
        throw new Error('az repos pr list rate limited');
      }
      return JSON.stringify({ pullRequestId: 999 });
    }
  });

  await assert.rejects(
    async () => {
      await adoFailingListProvider.createPullRequest({
        title: 'feat: test ado',
        head: 'feature/test-ado',
        base: 'master'
      });
    },
    /Unable to verify existing pull request before creation: az repos pr list rate limited/
  );
});

test('sdw-scm-provider - GitHubProvider.queryWorkItems maps issues to work items', async () => {
  const provider = createScmProvider('github', {
    executor: (cmd) => {
      if (cmd.includes('gh issue list')) {
        return JSON.stringify([
          {
            number: 42,
            title: 'Implement OAuth token refresh',
            body: 'Detailed spec.\n\n## Acceptance Criteria\n- AC1: The system shall refresh expired tokens.\n- AC2: When token invalid, the system shall logout.',
            url: 'https://github.com/org/repo/issues/42',
            state: 'OPEN',
            labels: [{ name: 'security' }, { name: 'auth' }]
          }
        ]);
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  const items = await provider.queryWorkItems({ state: 'open', limit: 10 });
  assert.strictEqual(items.length, 1);
  assert.strictEqual(items[0].id, '42');
  assert.strictEqual(items[0].title, 'Implement OAuth token refresh');
  assert.strictEqual(items[0].source, 'github');
  assert.strictEqual(items[0].state, 'open');
  assert.deepStrictEqual(items[0].tags, ['security', 'auth']);
  assert.strictEqual(items[0].acceptanceCriteria.length, 2);
  assert.ok(items[0].acceptanceCriteria[0].includes('refresh expired tokens'));
});

test('sdw-scm-provider - AzureDevOpsProvider.fetchWorkItem converts HTML and extracts ACs', async () => {
  const provider = createScmProvider('ado', {
    executor: (cmd) => {
      if (cmd.includes('az boards work-item show')) {
        return JSON.stringify({
          id: 555,
          fields: {
            'System.Title': 'Implement User Session Management',
            'System.Description': '<p>This is HTML formatted description with &amp; entity.</p>',
            'Microsoft.VSTS.Common.AcceptanceCriteria': '<ul><li>The system shall validate active session cookies.</li><li>When session expired, the system shall redirect to login.</li></ul>',
            'System.State': 'Active',
            'System.TeamProject': 'Platform',
            'System.Tags': 'core; security'
          },
          _links: { html: { href: 'https://dev.azure.com/contoso/Platform/_workitems/edit/555' } }
        });
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  const item = await provider.fetchWorkItem('555');
  assert.strictEqual(item.id, '555');
  assert.strictEqual(item.source, 'azure-devops');
  assert.strictEqual(item.title, 'Implement User Session Management');
  assert.ok(item.description.includes('This is HTML formatted description with & entity.'));
  assert.strictEqual(item.state, 'active');
  assert.deepStrictEqual(item.tags, ['core', 'security']);
  assert.strictEqual(item.acceptanceCriteria.length, 2);
  assert.strictEqual(item.acceptanceCriteria[0], 'The system shall validate active session cookies.');
  assert.strictEqual(item.acceptanceCriteria[1], 'When session expired, the system shall redirect to login.');
});

test('sdw-scm-provider - AzureDevOpsProvider.queryWorkItems executes WIQL and maps items', async () => {
  const provider = createScmProvider('ado', {
    executor: (cmd) => {
      if (cmd.includes('az boards query')) {
        return JSON.stringify([{ id: 888 }]);
      }
      if (cmd.includes('az boards work-item show --id 888')) {
        return JSON.stringify({
          id: 888,
          fields: {
            'System.Title': 'Query Work Item Title',
            'System.Description': 'Simple text description',
            'Microsoft.VSTS.Common.AcceptanceCriteria': '- AC1: The system shall query work items.',
            'System.State': 'New',
            'System.TeamProject': 'Platform',
            'System.Tags': 'backend'
          },
          url: 'https://dev.azure.com/contoso/_apis/wit/workItems/888'
        });
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  const items = await provider.queryWorkItems({ state: 'new' });
  assert.strictEqual(items.length, 1);
  assert.strictEqual(items[0].id, '888');
  assert.strictEqual(items[0].source, 'azure-devops');
  assert.strictEqual(items[0].title, 'Query Work Item Title');
  assert.strictEqual(items[0].state, 'new');
  assert.deepStrictEqual(items[0].tags, ['backend']);
  assert.strictEqual(items[0].acceptanceCriteria.length, 1);
});

test('sdw-scm-provider - AzureDevOpsProvider.fetchWorkItem prefers the project-bearing web link over the REST url', async () => {
  // Shape returned by `az boards work-item show`: `url` is the REST resource URL
  // and `_links.html.href` is the project-bearing web URL.
  const webUrl = 'https://dev.azure.com/fabrikam/Fabrikam-Fiber-Git/_workitems/edit/12';
  const provider = createScmProvider('ado', {
    executor: (cmd) => {
      if (cmd.includes('az boards work-item show --id 12')) {
        return JSON.stringify({
          id: 12,
          fields: {
            'System.Title': 'Carry provenance coordinates',
            'System.TeamProject': 'Fabrikam-Fiber-Git',
            'System.State': 'New'
          },
          url: 'https://dev.azure.com/fabrikam/_apis/wit/workItems/12',
          _links: { html: { href: webUrl } }
        });
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  const item = await provider.fetchWorkItem('12');
  assert.strictEqual(item.org, 'fabrikam');
  assert.strictEqual(item.project, 'Fabrikam-Fiber-Git');
  assert.strictEqual(item.url, webUrl);
});

test('sdw-scm-provider - AzureDevOpsProvider.fetchWorkItem derives org from the REST url and project from System.TeamProject', async () => {
  const restUrl = 'https://dev.azure.com/contoso/_apis/wit/workItems/34';
  const provider = createScmProvider('ado', {
    executor: (cmd) => {
      if (cmd.includes('az boards work-item show --id 34')) {
        return JSON.stringify({
          id: 34,
          fields: {
            'System.Title': 'REST url only',
            'System.TeamProject': 'Platform',
            'System.State': 'Active'
          },
          url: restUrl
        });
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  const item = await provider.fetchWorkItem('34');
  assert.strictEqual(item.org, 'contoso');
  assert.strictEqual(item.project, 'Platform');
  assert.strictEqual(item.url, restUrl);
});

test('sdw-scm-provider - AzureDevOpsProvider.fetchWorkItem refuses an item with no derivable org or project', async () => {
  const provider = createScmProvider('ado', {
    executor: (cmd) => {
      if (cmd.includes('az boards work-item show --id 56')) {
        return JSON.stringify({
          id: 56,
          fields: {
            'System.Title': 'Untraceable item',
            'System.State': 'New'
          }
        });
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  await assert.rejects(
    async () => { await provider.fetchWorkItem('56'); },
    /missing the organization or project/
  );
});

test('sdw-scm-provider - GitHubProvider.queryWorkItems maps issues and tags', async () => {
  const provider = createScmProvider('github', {
    executor: (cmd) => {
      if (cmd.includes('gh issue list')) {
        return JSON.stringify([{
          number: 77,
          title: 'Issue 77',
          body: '- AC1: The system shall work properly.',
          url: 'https://github.com/issues/77',
          state: 'OPEN',
          labels: [{ name: 'bug' }, { name: 'triage' }]
        }]);
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  const items = await provider.queryWorkItems({ state: 'open', limit: 5 });
  assert.strictEqual(items.length, 1);
  assert.strictEqual(items[0].id, '77');
  assert.strictEqual(items[0].source, 'github');
  assert.deepStrictEqual(items[0].tags, ['bug', 'triage']);
  assert.strictEqual(items[0].acceptanceCriteria.length, 1);
});

test('sdw-scm-provider - createPullRequest aborts and throws on failed PR list (GitHub and ADO)', async () => {
  const ghProvider = createScmProvider('github', {
    executor: (cmd) => {
      if (cmd.includes('gh pr list')) {
        throw new Error('API rate limit exceeded');
      }
      return '';
    }
  });

  await assert.rejects(
    () => ghProvider.createPullRequest({ title: 'test', head: 'feat' }),
    /Unable to verify existing pull request before creation/
  );

  const adoProvider = createScmProvider('ado', {
    executor: (cmd) => {
      if (cmd.includes('az repos pr list')) {
        throw new Error('Connection timeout');
      }
      return '';
    }
  });

  await assert.rejects(
    () => adoProvider.createPullRequest({ title: 'test', head: 'feat' }),
    /Unable to verify existing pull request before creation/
  );
});

test('sdw-scm-provider - fetchWorkItem rejects non-numeric IDs for shell safety', async () => {
  const ghProvider = createScmProvider('github', { executor: () => '' });
  await assert.rejects(
    () => ghProvider.fetchWorkItem('123; rm -rf /'),
    /Item identifier must be a valid numeric ID/
  );

  const adoProvider = createScmProvider('ado', { executor: () => '' });
  await assert.rejects(
    () => adoProvider.fetchWorkItem('`malicious`'),
    /Item identifier must be a valid numeric ID/
  );
});




test('sdw-scm-provider - cancelled checks are not treated as passing', async () => {
  const provider = createScmProvider('github', {
    executor: (cmd) => {
      if (cmd.includes('gh pr checks')) {
        return JSON.stringify([
          { name: 'ci/build', state: 'SUCCESS', bucket: 'pass' },
          { name: 'ci/test', state: 'CANCELLED', bucket: 'cancel' }
        ]);
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  const status = await provider.checkPrStatus(42);
  assert.strictEqual(status.failedCount, 1, 'Cancelled check must count as failed');
  assert.strictEqual(status.allPassed, false, 'A cancelled check must not allow allPassed');
});

test('sdw-scm-provider - Azure createPullRequest passes description inline instead of @file', async () => {
  let createCommand = '';
  const provider = createScmProvider('ado', {
    executor: (cmd) => {
      if (cmd.includes('az repos pr list')) return JSON.stringify([]);
      if (cmd.includes('az repos pr create')) {
        createCommand = cmd;
        return JSON.stringify({ pullRequestId: 77, url: 'https://dev.azure.com/org/proj/_git/repo/pullrequest/77' });
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  await provider.createPullRequest({
    title: 'feat: inline body',
    body: 'Line one\nLine two',
    head: 'feature/inline',
    base: 'master'
  });

  // #260: the multi-line body is ONE quoted --description token, never one
  // quoted token per line (extra positionals are rejected by az).
  assert.ok(createCommand.includes('--description "Line one\nLine two"'), 'Multi-line body must be a single quoted --description token');
  assert.ok(!createCommand.includes('"Line one" "Line two"'), 'Body lines must not be passed as separate quoted tokens');
  assert.strictEqual((createCommand.match(/--description/g) || []).length, 1, 'create argv carries exactly one --description flag');
  assert.ok(!createCommand.includes('@'), 'Description must not use the unsupported @file form');
});

test('sdw-scm-provider - #260 Azure PR create and update pass multi-line body as one --description token', async () => {
  const commands = [];
  const provider = createScmProvider('ado', {
    executor: (cmd) => {
      commands.push(cmd);
      if (cmd.includes('az repos pr list')) return JSON.stringify([]);
      if (cmd.includes('az repos pr create')) {
        return JSON.stringify({ pullRequestId: 78, url: 'https://dev.azure.com/org/proj/_git/repo/pullrequest/78' });
      }
      if (cmd.includes('az repos pr update')) return '';
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  const body = 'Line one\nLine two\nLine three';
  await provider.createPullRequest({
    title: 'feat: multiline body',
    body,
    head: 'feature/multiline',
    base: 'master'
  });
  await provider.updatePullRequest({
    prNumber: 78,
    body,
    appendBody: false
  });

  const createCommand = commands.find(c => c.includes('az repos pr create'));
  const updateCommand = commands.find(c => c.includes('az repos pr update'));
  assert.ok(createCommand, 'PR create command must be issued');
  assert.ok(updateCommand, 'PR update command must be issued');
  for (const [label, command] of [['create', createCommand], ['update', updateCommand]]) {
    assert.strictEqual((command.match(/--description/g) || []).length, 1, `${label} argv carries exactly one --description flag`);
    assert.ok(
      command.includes(`--description "${body}"`),
      `${label} --description must be one quoted token holding the full multi-line body, got: ${command}`
    );
    assert.ok(!command.includes('"Line one" "Line two"'), `${label} body lines must not be separate quoted tokens`);
    assert.match(command, /--output json\b/, `${label} argv pins --output json`);
  }
});

test('sdw-scm-provider - GitHub checkPrStatus treats no checks as not passed', async () => {
  const provider = createScmProvider('github', {
    executor: () => {
      const err = new Error('no checks reported on the develop branch');
      err.stderr = 'no checks reported on the develop branch';
      throw err;
    }
  });

  const status = await provider.checkPrStatus(42);
  assert.deepStrictEqual(status.checks, []);
  assert.strictEqual(status.allPassed, false);
  assert.strictEqual(status.completed, false);
});

test('sdw-scm-provider - GitHub REST fallback does not treat resolution markers as resolved', async () => {
  const provider = createScmProvider('github', {
    executor: (cmd) => {
      if (cmd.includes('gh repo view')) {
        return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
      }
      if (cmd.includes('gh api graphql')) {
        throw new Error('graphql unavailable');
      }
      if (cmd.includes('/comments')) {
        return JSON.stringify([
          {
            id: 1,
            in_reply_to_id: null,
            body: '<!-- resolution-reply -->\nResolved review issue',
            path: 'src/index.js',
            line: 10,
            user: { login: 'reviewer' },
            created_at: '2026-10-19T00:00:00Z'
          }
        ]);
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  const result = await provider.listReviewThreads(42);
  assert.strictEqual(result.activeCount, 1, 'A REST marker must not resolve a GitHub thread');
  assert.strictEqual(result.threads[0].isResolved, false);
});

test('sdw-scm-provider - GitHub REST resolveReviewThread reports unresolved', async () => {
  const provider = createScmProvider('github', {
    executor: (cmd) => {
      if (cmd.includes('/replies')) return '{}';
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  const result = await provider.resolveReviewThread({
    prNumber: 42,
    threadId: '123',
    comment: 'fixed'
  });

  assert.strictEqual(result.resolved, false);
  assert.match(result.reason, /PRRT_/);
});

test('sdw-scm-provider - ADO active thread with a resolution marker stays active', async () => {
  const provider = createScmProvider('ado', {
    executor: (cmd) => {
      if (cmd.includes('pullRequestThreads')) {
        return JSON.stringify({
          value: [
            {
              id: 101,
              status: 'active',
              comments: [
                { id: 1, content: '<!-- resolution-reply -->\nResolved review issue', author: { displayName: 'reviewer' } }
              ]
            }
          ]
        });
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  const result = await provider.listReviewThreads(42);
  assert.strictEqual(result.activeCount, 1);
  assert.strictEqual(result.threads[0].isResolved, false);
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

test('sdw-scm-provider - 00080 AC1, AC3: a GitHub issue import persists sourceRepo, sourceIssue, and sourceUrl', async () => {
  const tmpDir = setupTestRepo();
  try {
    const executor = (cmd) => {
      if (cmd.includes('gh issue view 42')) {
        return JSON.stringify({
          number: 42,
          title: 'Cross repository item',
          body: '## Acceptance Criteria\n- AC1: The system shall close the source item.',
          url: 'https://github.com/jpolvora/linkage/issues/42',
          state: 'OPEN',
          labels: []
        });
      }
      throw new Error(`Unexpected command: ${cmd}`);
    };

    const imported = await importRemoteSpec({
      root: tmpDir,
      id: '42',
      provider: 'github',
      scmProvider: createScmProvider('github', { executor })
    });

    const { values, head } = readImportedSpecFrontmatter(imported.filePath);

    assert.strictEqual(values.source, 'github', 'source records the provider');
    assert.strictEqual(values.id, '42', 'id keeps the provider item id');
    assert.strictEqual(
      values.sourceRepo,
      'jpolvora/linkage',
      'AC1: sourceRepo must persist as <owner>/<repo> taken from the item URL'
    );
    assert.strictEqual(
      values.sourceIssue,
      '42',
      'AC1: sourceIssue must persist as the item number'
    );
    assert.match(values.sourceIssue, /^\d+$/, 'AC1: sourceIssue is the numeric item number, not a local spec id');
    assert.strictEqual(
      values.sourceUrl,
      'https://github.com/jpolvora/linkage/issues/42',
      'AC3: sourceUrl must persist the item URL returned by the provider'
    );

    // resolveIssueLink() and getSpecTitle() read only the first 25 lines.
    for (const key of ['sourceRepo', 'sourceIssue', 'sourceUrl']) {
      assert.match(head, new RegExp(`^${key}:`, 'm'), `${key} must be emitted inside the first 25 lines`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Spec 00125 (US 182): the SCM providers are the named consumers of the
// resolved model footer and must render every provider shape verbatim,
// including the exact unknown fallback from the producer side.

test('sdw-scm-provider - 00125 AC1/AC3: GitHub and AzureDevOps render the resolved footer verbatim for any provider shape', async () => {
  const githubExecutor = (cmd) => {
    if (cmd.includes('gh api graphql')) {
      return JSON.stringify({ data: { resolveReviewThread: { thread: { isResolved: true } } } });
    }
    return '';
  };
  const adoExecutor = (cmd) => {
    if (cmd.includes('pullRequestThreads') && cmd.includes('GET')) {
      return JSON.stringify({ value: [] });
    }
    return JSON.stringify({ id: 101, status: 'fixed' });
  };

  const shapes = [
    'anthropic/claude-sonnet-4',
    'deepseek-chat',
    'unknown - maybe current (detected in config.json)'
  ];

  for (const model of shapes) {
    const gh = await createScmProvider('github', { executor: githubExecutor }).resolveReviewThread({
      prNumber: 3,
      threadId: 'PRRT_kwTEST123',
      comment: 'Fixed the reported issue.',
      model
    });
    assert.strictEqual(gh.resolved, true, `github resolves for ${model}`);
    assert.ok(
      gh.comment.includes(`LLM model: ${model}`),
      `github must render the footer verbatim for "${model}", got: ${gh.comment}`
    );
    assert.ok(!gh.comment.includes('LLM model: sdw-ship-pr'), 'the skill name must never be posted as a model value');

    const ado = await createScmProvider('ado', { executor: adoExecutor }).resolveReviewThread({
      prNumber: '500',
      threadId: '101',
      comment: 'Fixed the reported issue.',
      model
    });
    assert.strictEqual(ado.resolved, true, `ado resolves for ${model}`);
    assert.ok(
      ado.comment.includes(`LLM model: ${model}`),
      `ado must render the footer verbatim for "${model}", got: ${ado.comment}`
    );
    assert.ok(!ado.comment.includes('LLM model: sdw-ship-pr'), 'the skill name must never be posted as a model value');
  }
});

// ---------------------------------------------------------------------------
// 00172 AC4: ScmProvider create contract.
// The base contract declares createWorkItem; GitHub and Azure DevOps implement
// it with their documented CLI argv and return a normalized {id,title,url,state}
// item. Unsupported providers are refused with a named reason.
// TDD RED: neither the base contract nor either provider implements create yet.
// ---------------------------------------------------------------------------

const ISSUE2424_URL = 'https://github.com/org/repo/issues/2424';
const ADO7788_URL = 'https://dev.azure.com/myorg/myproj/_workitems/edit/7788';
const AC4_BODY = `## Part 1 — For humans

Goal: prove the provider create contract.
Why: authoring during a run must reach the remote issue surface.
User-visible change: createWorkItem returns a normalized item.

## Part 2 — For the implementing agent

### Acceptance Criteria

- AC1: The provider shall return a normalized id and url.
`;

test('sdw-scm-provider - 00172 AC4: ScmProvider base declares createWorkItem with a named not-implemented error', async () => {
  assert.strictEqual(
    typeof ScmProvider.prototype.createWorkItem,
    'function',
    '00172 AC4: ScmProvider base contract must declare createWorkItem(options).'
  );
  const base = new ScmProvider();
  await assert.rejects(
    () => base.createWorkItem({ title: 'Base refusal', body: AC4_BODY }),
    /createWorkItem must be implemented by provider/,
    'the base createWorkItem must fail closed with a named reason'
  );
});

test('sdw-scm-provider - 00172 AC4: GitHub createWorkItem uses gh issue create argv and returns normalized id/url', async () => {
  const commands = [];
  const provider = createScmProvider('github', {
    executor: (cmd) => {
      commands.push(cmd);
      return `${ISSUE2424_URL}\n`;
    }
  });
  assert.strictEqual(
    typeof provider.createWorkItem,
    'function',
    '00172 AC4: GitHubProvider must implement createWorkItem(options).'
  );

  const item = await provider.createWorkItem({ title: 'Add OAuth login', body: AC4_BODY, label: 'security' });

  const createCmd = commands.find(c => c.includes('gh issue create'));
  assert.ok(createCmd, `00172 AC4: must invoke gh issue create, got: ${JSON.stringify(commands)}`);
  assert.match(createCmd, /^gh issue create\b/, 'create argv starts with gh issue create');
  assert.match(createCmd, /--title/, 'create argv carries --title');
  assert.ok(createCmd.includes('Add OAuth login'), 'create argv carries the title value');
  assert.match(createCmd, /--body-file/, 'create argv carries --body-file for the two-layer body');
  assert.match(createCmd, /--label/, 'create argv carries --label when a label is supplied');
  assert.ok(createCmd.includes('security'), 'create argv carries the label value');

  assert.strictEqual(item.id, '2424', 'normalized id is the numeric issue id parsed from the URL');
  assert.strictEqual(item.url, ISSUE2424_URL, 'normalized url is the URL returned by gh');
  assert.strictEqual(item.title, 'Add OAuth login', 'normalized title is preserved');
  assert.strictEqual(item.state, 'open', 'normalized state defaults to open');
});

test('sdw-scm-provider - 00172 AC4: Azure DevOps createWorkItem uses az work-item create argv and returns normalized id/url', async () => {
  const commands = [];
  const provider = createScmProvider('ado', {
    executor: (cmd) => {
      commands.push(cmd);
      return JSON.stringify({
        id: 7788,
        fields: { 'System.Title': 'Fix login timeout', 'System.State': 'Active' },
        _links: { html: { href: ADO7788_URL } }
      });
    }
  });
  assert.strictEqual(
    typeof provider.createWorkItem,
    'function',
    '00172 AC4: AzureDevOpsProvider must implement createWorkItem(options).'
  );

  const item = await provider.createWorkItem({ title: 'Fix login timeout', body: AC4_BODY, type: 'Task' });

  const createCmd = commands.find(c => c.includes('az boards work-item create'));
  assert.ok(createCmd, `00172 AC4: must invoke az boards work-item create, got: ${JSON.stringify(commands)}`);
  assert.match(createCmd, /az boards work-item create/, 'create argv starts with az boards work-item create');
  assert.match(createCmd, /--type/, 'create argv carries --type');
  assert.match(createCmd, /--title/, 'create argv carries --title');
  assert.match(createCmd, /--description/, 'create argv carries --description for the two-layer body');
  const outputFlagIndex = parseCommandWords(createCmd).indexOf('--output');
  assert.ok(outputFlagIndex >= 0, `create argv pins --output json, got: ${createCmd}`);
  assert.strictEqual(
    parseCommandWords(createCmd)[outputFlagIndex + 1],
    'json',
    'create argv pins --output json so user CLI output-format defaults cannot change stdout'
  );

  // CR-001: a multi-line body must be one quoted --description token, never
  // one argv token per body line (az rejects extra positional arguments).
  assert.ok(AC4_BODY.includes('\n'), 'fixture body must be multi-line to exercise the argv');
  const words = parseCommandWords(createCmd);
  const descriptionFlags = words.filter(word => word === '--description');
  assert.strictEqual(descriptionFlags.length, 1, 'create argv carries exactly one --description flag');
  const descriptionIndex = words.indexOf('--description');
  assert.strictEqual(
    words[descriptionIndex + 1],
    AC4_BODY,
    '--description must be a single argv token containing the full multi-line body'
  );
  const afterBody = words[descriptionIndex + 2];
  assert.ok(
    afterBody === undefined || afterBody.startsWith('--'),
    `no extra positional token may follow the --description body, got: ${JSON.stringify(afterBody)}`
  );

  assert.strictEqual(item.id, '7788', 'normalized id is the work item id');
  assert.strictEqual(item.url, ADO7788_URL, 'normalized url is the web link returned by az');
  assert.strictEqual(item.title, 'Fix login timeout', 'normalized title is preserved');
  assert.strictEqual(item.state, 'active', 'normalized state is lowercased from System.State');
});

test('sdw-scm-provider - 00172 CI: ADO exit-0 non-JSON create is outcome unknown, keeps pending, and retry never second-creates', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ado-unparsed-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const commands = [];
  let createCalls = 0;
  const provider = createScmProvider('ado', {
    executor: (cmd) => {
      commands.push(cmd);
      if (cmd.includes('az boards work-item create')) {
        createCalls += 1;
        return 'Work item created (plain text, not JSON)';
      }
      if (cmd.includes('az boards query')) return '[]';
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });
  const options = {
    root,
    title: 'ADO unparsed create fixture',
    description: 'Prove outcome-unknown handling for ADO create.',
    acceptanceCriteria: ['The system shall keep the pending dedupe record when ADO stdout is not JSON.'],
    provider: 'ado',
    scmProvider: provider
  };

  await assert.rejects(
    () => createRemoteIssue(options),
    /outcome unknown/i,
    'exit-0 unparseable stdout must surface outcome unknown, not an explicit failure'
  );
  const createCmd = commands.find(c => c.includes('az boards work-item create'));
  assert.ok(createCmd && /--output json\b/.test(createCmd), `create argv must pin --output json, got: ${createCmd}`);
  assert.strictEqual(createCalls, 1, 'first attempt invokes create once');

  const recordDir = path.join(root, '.sdw', 'state', 'scm-created');
  const pendingFiles = fs.readdirSync(recordDir).filter((f) => f.endsWith('.json'));
  assert.strictEqual(pendingFiles.length, 1, 'pending dedupe record must be retained');
  const pending = JSON.parse(fs.readFileSync(path.join(recordDir, pendingFiles[0]), 'utf8'));
  assert.strictEqual(pending.status, 'pending');
  assert.strictEqual(pending.provider, 'ado');

  await assert.rejects(
    () => createRemoteIssue(options),
    /outcome unknown/i,
    'retry with an unreconciled pending ADO record stays outcome unknown'
  );
  assert.strictEqual(createCalls, 1, 'retry must not invoke az work-item create a second time');
});

test('sdw-scm-provider - 00172 CI: ADO create json stdout yields normalized item', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ado-create-json-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const commands = [];
  const provider = createScmProvider('ado', {
    executor: (cmd) => {
      commands.push(cmd);
      if (cmd.includes('az boards work-item create')) {
        return JSON.stringify({
          id: 7788,
          fields: { 'System.Title': 'Fix login timeout', 'System.State': 'Active' },
          _links: { html: { href: ADO7788_URL } }
        });
      }
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  const item = await createRemoteIssue({
    root,
    title: 'ADO structured create fixture',
    description: 'Prove normalized ADO create through createRemoteIssue.',
    acceptanceCriteria: ['The system shall normalize the ADO work item id, url, and state.'],
    provider: 'ado',
    scmProvider: provider
  });

  const createCmd = commands.find(c => c.includes('az boards work-item create'));
  assert.ok(createCmd && /--output json\b/.test(createCmd), `create argv must pin --output json, got: ${createCmd}`);
  assert.strictEqual(item.id, '7788', 'normalized id is the work item id');
  assert.strictEqual(item.url, ADO7788_URL, 'normalized url is the web link returned by az');
  assert.strictEqual(item.state, 'active', 'normalized state is lowercased');
});

// Parse the shell command string emitted by a provider into argv words so the
// test can assert token boundaries without running any provider CLI.
function parseCommandWords(command) {
  const words = [];
  let current = '';
  let inWord = false;
  let quote = null;
  const text = String(command || '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote === '"') {
      if (ch === '\\' && i + 1 < text.length) {
        current += text[++i];
        continue;
      }
      if (ch === '"') {
        quote = null;
        continue;
      }
      current += ch;
      continue;
    }
    if (ch === '"') {
      quote = '"';
      inWord = true;
      continue;
    }
    if (/\s/.test(ch)) {
      if (inWord) {
        words.push(current);
        current = '';
        inWord = false;
      }
      continue;
    }
    current += ch;
    inWord = true;
  }
  if (inWord) words.push(current);
  return words;
}

test('sdw-scm-provider - 00172 CR-002: title-only createRemoteIssue refuses before any provider call', async () => {
  const calls = [];
  const spy = {
    createWorkItem: async (options) => {
      calls.push(options);
      return { id: '1', title: options.title, url: 'https://github.com/org/repo/issues/1', state: 'open' };
    }
  };
  await assert.rejects(
    () => createRemoteIssue({ title: 'Bare title', provider: 'github', scmProvider: spy }),
    (err) => {
      assert.match(err.message, /acceptance-criteria/, `refusal must name missing acceptance criteria: ${err.message}`);
      assert.ok(
        !err.message.includes('The system shall create the remote SCM issue for Bare title'),
        'the invented self-referential criterion must not be synthesized'
      );
      return true;
    }
  );
  assert.strictEqual(calls.length, 0, 'title-only create must make zero provider calls');
});

test('sdw-scm-provider - 00172 AC4: none and unsupported providers are refused with a named reason', () => {
  let noneError = null;
  try {
    createScmProvider('none', { executor: () => { throw new Error('must not reach a CLI'); } });
  } catch (err) {
    noneError = err;
  }
  assert.ok(noneError, '00172 AC4: createScmProvider must refuse the none provider');
  assert.match(noneError.message, /none/, 'the refusal must name the provider "none"');

  let unknownError = null;
  try {
    createScmProvider('gitlab', { executor: () => { throw new Error('must not reach a CLI'); } });
  } catch (err) {
    unknownError = err;
  }
  assert.ok(unknownError, '00172 AC4: createScmProvider must refuse an unsupported provider');
  assert.match(unknownError.message, /gitlab/, 'the refusal must name the unsupported provider');
});

// ---------------------------------------------------------------------------
// 00193 AC4: findMergedPullRequest (GitHub adapter) must select the MERGED row
// with the latest mergedAt among several rows for the same head/base pair and
// carry that row's headRefOid back to the ship-pr observation block.
// TDD RED against baseline: the adapter uses `existing.find(...)`, i.e. the
// first matching row, so a newer merge deeper in the list is never selected.
// ---------------------------------------------------------------------------

function mergedPrRow(number, mergedAt, headRefOid, overrides = {}) {
  return Object.assign({
    number,
    url: `https://github.com/fake-owner/fake-repo/pull/${number}`,
    title: `chore(release): release ${number}`,
    headRefName: 'develop',
    baseRefName: 'master',
    state: 'MERGED',
    mergedAt,
    headRefOid
  }, overrides);
}

function githubMergedLookupProvider(rows) {
  const commands = [];
  const provider = createScmProvider('github', {
    executor: (cmd) => {
      commands.push(cmd);
      if (cmd.includes('gh pr list') && cmd.includes('--state all')) return JSON.stringify(rows);
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });
  return { provider, commands };
}

test('sdw-scm-provider - 00193 AC4: findMergedPullRequest returns the latest-merged row with its headRefOid', async () => {
  const { provider, commands } = githubMergedLookupProvider([
    mergedPrRow(298, '2026-10-01T00:00:00Z', 'a'.repeat(40)),
    mergedPrRow(306, '2026-12-18T00:00:00Z', 'b'.repeat(40)),
    mergedPrRow(303, '2026-11-01T00:00:00Z', 'c'.repeat(40))
  ]);

  const pr = await provider.findMergedPullRequest({ head: 'develop', base: 'master' });

  assert.ok(pr, 'AC4: a matching MERGED row must be found');
  assert.strictEqual(pr.number, '306', 'AC4: the latest mergedAt row wins, not the first array entry (#298)');
  assert.strictEqual(pr.mergedAt, '2026-12-18T00:00:00Z', 'AC4: the selected row keeps its mergedAt');
  assert.strictEqual(pr.headRefOid, 'b'.repeat(40), 'AC4: the selected row headRefOid is returned');
  assert.ok(commands.some(c => c.includes('headRefOid')), 'AC4: the gh pr list request asks for headRefOid');
});

test('sdw-scm-provider - 00193 AC4: latest-merged selection ignores other bases and is not array-position dependent', async () => {
  const { provider } = githubMergedLookupProvider([
    mergedPrRow(400, '2026-12-31T00:00:00Z', 'd'.repeat(40), { baseRefName: 'release/1.0' }),
    mergedPrRow(298, '2026-10-01T00:00:00Z', 'a'.repeat(40)),
    mergedPrRow(306, '2026-12-18T00:00:00Z', 'b'.repeat(40))
  ]);

  const pr = await provider.findMergedPullRequest({ head: 'develop', base: 'master' });

  assert.ok(pr);
  assert.strictEqual(pr.number, '306',
    'AC4: a newer MERGED row for another base must not win; the latest matching row wins even when it is last');
  assert.strictEqual(pr.headRefOid, 'b'.repeat(40), 'AC4: the selected matching row headRefOid is returned');
});

test('sdw-scm-provider - 00193 AC4: a legacy merged row without headRefOid maps headRefOid to null', async () => {
  const { provider } = githubMergedLookupProvider([
    mergedPrRow(298, '2026-10-01T00:00:00Z', undefined)
  ]);

  const pr = await provider.findMergedPullRequest({ head: 'develop', base: 'master' });

  assert.ok(pr);
  assert.strictEqual(pr.number, '298');
  assert.strictEqual(pr.headRefOid, null, 'AC4 fallback: a legacy row without headRefOid maps it to exactly null');
});

test('sdw-scm-provider - 00193 AC4: no matching MERGED row returns exactly null', async () => {
  const { provider } = githubMergedLookupProvider([
    mergedPrRow(298, '2026-10-01T00:00:00Z', 'a'.repeat(40), { baseRefName: 'release/1.0' }),
    Object.assign(mergedPrRow(311, null, null), { state: 'OPEN', mergedAt: null })
  ]);

  const pr = await provider.findMergedPullRequest({ head: 'develop', base: 'master' });

  assert.strictEqual(pr, null, 'AC4 fallback: no matching MERGED row yields exactly null');
});
