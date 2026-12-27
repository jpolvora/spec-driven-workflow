'use strict';

// Spec 00166 canonical specification fixture: full title as the first H1,
// human prose directly below it, and the agent area under `## Implementation Plan`.
// Passes authoring validation so tests can use it in dry-run and validation paths
// without depending on pre-change corpus specifications.
function canonicalSpec(options = {}) {
  const {
    id = '1',
    slug = 'canonical-fixture',
    title = 'Canonical fixture title',
    source = 'local',
    status = 'ready-to-implement',
    specDate = '2026-12-15',
    type = 'feature',
    priority,
    acs = ['The system shall satisfy the canonical fixture.'],
    extraHuman = '',
    extraPlan = '',
  } = options;

  const priorityLine = priority === undefined ? '' : `priority: ${priority}\n`;
  const idLine = id === null || id === undefined || String(id) === '' ? 'id: null' : `id: ${JSON.stringify(String(id))}`;
  const sourceLines = [idLine, `source: ${source}`];
  const acLines = acs.map((text, index) => {
    const raw = String(text).trim();
    return /^- AC\d+:/i.test(raw) ? raw : `- AC${index + 1}: ${raw}`;
  }).join('\n');
  const tracker = source === 'github' || source === 'azure-devops';
  const priorWork = tracker ? '\n### Prior Work Sweep\n\nReviewed the existing workspace and tracker references.\n' : '';
  const memory = tracker
    ? '\n## Memory Reconciliation\n\n- Consulted: n/a because this is a fixture.\n- Fixed by this spec: n/a because this is a fixture.\n- Not fixed: n/a because this is a fixture.\n'
    : '';

  return `---
${sourceLines.join('\n')}
slug: ${slug}
title: ${JSON.stringify(title)}
type: ${type}
status: ${status}
specDate: ${specDate}
${priorityLine}---

# ${title}

Goal: Deliver ${title} as a canonical fixture.
Why: Tests need a canonical specification input.
User-visible change: Validation passes on the canonical fixture.
Scope: The fixture.
Out of scope: Legacy specification formats.
Human-owned decisions: Canonical format only.
${extraHuman ? `\n${extraHuman}\n` : ''}
## Implementation Plan
${priorWork}
### Steps

1. Apply the fixture.
   Done when: \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\` passes.

Exact files and symbols: skills/sdw-spec/scripts/validate_spec.cjs.

### Acceptance Criteria

${acLines}

## Invariants & Edge Cases

- Producers: the test fixture.
- Consumers: the validator.
- Ordering keys: H1 precedes the plan heading.
- Legacy data: none.
- Multi-attempt and failure-after-success sequences: repeated validation stays stable.

### Negative scenarios

- A legacy specification fails validation. (waived because fixture baseline carries no mapped risk tests)
${extraPlan ? `\n${extraPlan}\n` : ''}
### Validation commands

- \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\`
${memory}`;
}

module.exports = { canonicalSpec };
