'use strict';

const { splitCanonical } = require('../../sdw-spec/scripts/validate_spec.cjs');

// Spec 00166 canonical format: the human area is the content between the H1
// title and the exact `## Implementation Plan` heading, and the agent area is
// the content after that heading. The canonical parser is the single format
// authority; the retired Part 1 / Part 2 headings are never recognized.
const EARS_AC_RE = /^- AC\d+:\s*(?:The\s+.+\s+shall|When\s+.+,\s*the\s+.+\s+shall|While\s+.+,\s*the\s+.+\s+shall|Where\s+.+,\s*the\s+.+\s+shall|If\s+.+,\s*then\s+the\s+.+\s+shall)/im;

function canonicalAreas(content) {
  const split = splitCanonical(content);
  if (!split.h1 || split.planOffset < 0 || split.planCount !== 1) return null;
  if (split.legacyHeadings.length > 0 || split.malformedHeadings.length > 0) return null;
  return { area1: split.humanBody, area2: split.planBody };
}

function dualLayerArea2(content) {
  const areas = canonicalAreas(content);
  return areas ? areas.area2 : null;
}

function isAgentReadySpec(content) {
  const text = String(content || '');
  const hasYamlFm = /^---\s*\n[\s\S]*?\n---\s*\n?/.test(text);
  const areas = canonicalAreas(text);
  if (!areas) return false;
  return hasYamlFm && EARS_AC_RE.test(areas.area2);
}

function deriveAgentSpec(humanSpecContent, options) {
  if (isAgentReadySpec(humanSpecContent)) {
    return {
      derivationNeeded: false,
      reason: 'Spec is already formatted with canonical areas and EARS acceptance criteria in the Implementation Plan.',
      specContent: humanSpecContent
    };
  }
  throw new Error('Specification is not in the canonical format: rewrite the spec using the dual-layer spec format before running sdw-run.');
}

module.exports = {
  isAgentReadySpec,
  deriveAgentSpec
};
