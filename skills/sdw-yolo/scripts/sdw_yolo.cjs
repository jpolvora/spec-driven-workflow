#!/usr/bin/env node
'use strict';

// Pure read-only CLI helper for sdw-yolo confirmation prompt rendering.
// Uses no filesystem writes and zero external dependencies.

const MAX_SUMMARY_LENGTH = 140;

const SKIPPED_STEPS = [
  { id: 'sdw-spec', detail: 'specification authoring and validation' },
  { id: 'sdw-run', detail: '8-step orchestrator pipeline, DAG decomposition, and conformance scoring' },
  { id: 'sdw-code-review', detail: 'automated working-tree review loop' },
  { id: 'sdw-ship-pr', detail: 'pre-PR gates, publishing, and PR convergence' }
];

function stripInvocationPrefix(prompt) {
  return String(prompt || '').replace(/^\s*(?:[/@]|@(?:skills\/|\.agents\/skills\/))?sdw-yolo(?:\/SKILL\.md|\/)?(?:[:;,.!?]*(?:\s+|$))/i, '').trim();
}

function summarizePrompt(rawPrompt) {
  const collapsed = stripInvocationPrefix(rawPrompt).replace(/\s+/g, ' ').trim();
  if (!collapsed) return '';
  const chars = Array.from(collapsed);
  if (chars.length <= MAX_SUMMARY_LENGTH) return collapsed;
  return `${chars.slice(0, MAX_SUMMARY_LENGTH - 3).join('').trimEnd()}...`;
}

function quoteValue(value) {
  return `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

// Spec 00411: pure disclosure for multi-agent execution. The host resolves
// the implement role's agent/model/effort from config and passes them in;
// this module stays require-free and performs zero writes or spawns.
function buildMultiAgentDisclosure(multiAgent) {
  if (!multiAgent || typeof multiAgent !== 'object') return null;
  const agent = String(multiAgent.agent || '').trim();
  if (!agent) return null;
  const model = multiAgent.model ? String(multiAgent.model).trim() : null;
  const effort = multiAgent.effort ? String(multiAgent.effort).trim() : null;
  const parts = ['node "skills/sdw-run/scripts/sdw_runner.cjs" dispatch', '--role "implement"', `--agent ${quoteValue(agent)}`];
  if (model) parts.push(`--model ${quoteValue(model)}`);
  if (effort) parts.push(`--effort ${quoteValue(effort)}`);
  if (multiAgent.promptFile) parts.push(`--prompt ${quoteValue(multiAgent.promptFile)}`);
  if (multiAgent.cwd) parts.push(`--cwd ${quoteValue(multiAgent.cwd)}`);
  if (multiAgent.stateDir) parts.push(`--state-dir ${quoteValue(multiAgent.stateDir)}`);
  const evidenceFile = multiAgent.evidenceFile || multiAgent.evidence || multiAgent.artifactFile || multiAgent.artifact;
  if (evidenceFile) parts.push(`--evidence ${quoteValue(evidenceFile)}`);
  const runnerDefaults = { pollIntervalMs: 5000, idleTimeoutMs: 300000, completionGraceMs: 15000, killGraceMs: 5000, maxRetries: 1 };
  const runnerRaw = (multiAgent.runner && typeof multiAgent.runner === 'object' && !Array.isArray(multiAgent.runner))
    ? multiAgent.runner
    : (multiAgent.config && multiAgent.config.runner && typeof multiAgent.config.runner === 'object' && !Array.isArray(multiAgent.config.runner) ? multiAgent.config.runner : {});
  const runnerConfig = { ...runnerDefaults, ...runnerRaw };
  const pushWatchdogFlag = (flag, key) => {
    const n = Number(runnerConfig[key]);
    if (Number.isFinite(n) && n > 0) parts.push(`${flag} ${Math.ceil(n)}`);
  };
  pushWatchdogFlag('--poll-interval-ms', 'pollIntervalMs');
  pushWatchdogFlag('--idle-timeout-ms', 'idleTimeoutMs');
  pushWatchdogFlag('--completion-grace-ms', 'completionGraceMs');
  pushWatchdogFlag('--kill-grace-ms', 'killGraceMs');
  if (runnerConfig.maxRetries !== undefined && runnerConfig.maxRetries !== null && runnerConfig.maxRetries !== ''
    && Number.isInteger(Number(runnerConfig.maxRetries))) {
    parts.push(`--max-retries ${Math.trunc(Number(runnerConfig.maxRetries))}`);
  }
  parts.push('--json');
  return { role: 'implement', agent, model, effort, runnerCommand: parts.join(' ') };
}

function buildPlan({ prompt, steps = [], recommendations = [], multiAgent = null }) {
  const requestSummary = summarizePrompt(prompt);
  if (!requestSummary) {
    throw new Error('plan requires a non-empty prompt after stripping any leading sdw-yolo invocation prefix.');
  }
  const normalizedSteps = steps.map((s) => String(s).replace(/\s+/g, ' ').trim()).filter(Boolean);
  const normalizedRecommendations = recommendations.map((r) => String(r).replace(/\s+/g, ' ').trim()).filter(Boolean);
  const plan = {
    skill: 'sdw-yolo',
    requestSummary,
    steps: normalizedSteps.length > 0 ? normalizedSteps : ['Execute the confirmed request directly.'],
    recommendations: normalizedRecommendations,
    skippedSteps: SKIPPED_STEPS.map((entry) => entry.id),
    responsibilityNotice: 'By confirming, you assume responsibility for testing, review, commits, security checks, and shipping. Unowned working-tree edits remain protected and secrets must not be exposed.',
    confirmationQuestion: 'Confirm: Do you want to proceed and execute this plan? (yes/no)'
  };
  const disclosure = buildMultiAgentDisclosure(multiAgent);
  if (disclosure) {
    plan.multiAgent = disclosure;
    plan.runnerCommand = disclosure.runnerCommand;
  }
  return plan;
}

function renderPlanMarkdown(plan) {
  const lines = [
    `Request: ${plan.requestSummary}`,
    '',
    'Plan steps:',
    ...plan.steps.map((step) => `- ${step}`)
  ];

  if (plan.multiAgent) {
    lines.push(
      '',
      'Multi-agent execution (after confirmation):',
      `- implement role: agent=${plan.multiAgent.agent}${plan.multiAgent.model ? ` model=${plan.multiAgent.model}` : ''}${plan.multiAgent.effort ? ` effort=${plan.multiAgent.effort}` : ''}`,
      `- Runner command: ${plan.runnerCommand}`
    );
  }

  if (plan.recommendations.length > 0) {
    lines.push(
      '',
      'Recommendations (optional, not enforced):',
      ...plan.recommendations.map((rec) => `- ${rec}`)
    );
  }

  lines.push(
    '',
    'Skipped SDW workflow:',
    ...SKIPPED_STEPS.map((entry) => `- ${entry.id}: ${entry.detail}`),
    '',
    `Responsibility notice: ${plan.responsibilityNotice}`,
    '',
    plan.confirmationQuestion
  );

  return `${lines.join('\n')}\n`;
}

function printUsage() {
  console.log([
    'Usage:',
    '  node skills/sdw-yolo/scripts/sdw_yolo.cjs plan "<prompt>" [--step "<text>"]... [--recommend "<text>"]... [--json]',
    '',
    'Options:',
    '  --step <text>        Add a bulleted execution plan step (repeatable)',
    '  --recommend <text>   Add an optional non-enforced recommendation (repeatable)',
    '  --multi-agent        Disclose implement-role multi-agent execution (requires --agent)',
    '  --agent <name>       Resolved implement agent CLI for --multi-agent',
    '  --model <model>      Resolved implement model for --multi-agent',
    '  --effort <effort>    Resolved implement effort for --multi-agent',
    '  --json               Emit plan output as JSON',
    '  --help, -h           Show this help message'
  ].join('\n'));
}

function parsePlanArgs(argv) {
  const steps = [];
  const recommendations = [];
  const positionals = [];
  let json = false;
  let multiAgent = null;

  const valueFlags = { '--agent': 'agent', '--model': 'model', '--effort': 'effort', '--prompt-file': 'promptFile', '--cwd': 'cwd' };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--json') {
      json = true;
    } else if (arg === '--multi-agent') {
      multiAgent = multiAgent || {};
    } else if (arg === '--step' || arg === '--recommend' || Object.prototype.hasOwnProperty.call(valueFlags, arg)) {
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--') || !String(next).trim()) {
        throw new Error(`flag ${arg} requires a non-empty value.`);
      }
      if (arg === '--step') steps.push(next);
      else if (arg === '--recommend') recommendations.push(next);
      else { multiAgent = multiAgent || {}; multiAgent[valueFlags[arg]] = next; }
      i += 1;
    } else if (arg.startsWith('--step=')) {
      const val = arg.slice('--step='.length);
      if (!val.trim()) throw new Error('flag --step requires a non-empty value.');
      steps.push(val);
    } else if (arg.startsWith('--recommend=')) {
      const val = arg.slice('--recommend='.length);
      if (!val.trim()) throw new Error('flag --recommend requires a non-empty value.');
      recommendations.push(val);
    } else if (arg.startsWith('--') && arg.includes('=')) {
      const [flag, val] = [arg.slice(0, arg.indexOf('=')), arg.slice(arg.indexOf('=') + 1)];
      if (!Object.prototype.hasOwnProperty.call(valueFlags, flag)) {
        throw new Error(`unknown flag "${arg}". Supported flags: --step, --recommend, --json, --multi-agent, --agent, --model, --effort, --prompt-file, --cwd.`);
      }
      if (!val.trim()) throw new Error(`flag ${flag} requires a non-empty value.`);
      multiAgent = multiAgent || {};
      multiAgent[valueFlags[flag]] = val;
    } else if (arg.startsWith('-')) {
      throw new Error(`unknown flag "${arg}". Supported flags: --step, --recommend, --json, --multi-agent, --agent, --model, --effort, --prompt-file, --cwd.`);
    } else {
      positionals.push(arg);
    }
  }
  if (multiAgent && !multiAgent.agent) {
    throw new Error('flag --agent requires a non-empty value when multi-agent disclosure is requested.');
  }

  return {
    prompt: positionals.join(' '),
    steps,
    recommendations,
    json,
    multiAgent
  };
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.length === 0 || argv[0] === '--help' || argv[0] === '-h') {
    if (argv.length === 0) {
      console.error('Error: missing subcommand. Expected: plan "<prompt>".');
      process.exit(1);
    }
    printUsage();
    process.exit(0);
  }

  const subcommand = argv[0];
  if (subcommand !== 'plan') {
    console.error(`Error: unknown subcommand "${subcommand}". Expected: plan "<prompt>".`);
    process.exit(1);
  }

  try {
    const parsed = parsePlanArgs(argv.slice(1));
    const plan = buildPlan(parsed);
    const markdown = renderPlanMarkdown(plan);
    if (parsed.json) {
      const payload = {
        skill: plan.skill,
        requestSummary: plan.requestSummary,
        steps: plan.steps,
        recommendations: plan.recommendations,
        skippedSteps: plan.skippedSteps,
        confirmationPrompt: markdown,
        confirmed: false,
        writesPerformed: false
      };
      if (plan.multiAgent) {
        payload.multiAgent = plan.multiAgent;
        payload.runnerCommand = plan.runnerCommand;
      }
      process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    } else {
      process.stdout.write(markdown);
    }
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  SKIPPED_STEPS,
  stripInvocationPrefix,
  summarizePrompt,
  buildPlan,
  buildMultiAgentDisclosure,
  renderPlanMarkdown
};
