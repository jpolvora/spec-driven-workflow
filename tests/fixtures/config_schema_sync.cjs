'use strict';

// Shared 00116 AC8 config/schema sync invariant. Extracted so both the
// governance suite and the 00169 fixture exercise the same real checker.

const fs = require('fs');
const assert = require('node:assert/strict');

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function assertConfigSchemaSync(options) {
  const { configPath, schemaPath, refSchemaPath, labels = {} } = options || {};
  const schemaLabel = labels.schema || schemaPath;
  const refLabel = labels.ref || refSchemaPath;
  const config = readJson(configPath);
  const schemaText = fs.readFileSync(schemaPath, 'utf8');
  const refSchemaText = fs.readFileSync(refSchemaPath, 'utf8');
  assert.equal(
    refSchemaText,
    schemaText,
    `${refLabel} must stay byte-identical to ${schemaLabel}`
  );

  const schemaOnly = [];
  for (const [label, schema] of [
    [schemaLabel, JSON.parse(schemaText)],
    [refLabel, JSON.parse(refSchemaText)]
  ]) {
    assert.ok(
      schema.properties && typeof schema.properties === 'object',
      `${label} must declare top-level properties`
    );
    const missing = Object.keys(config).filter((key) => !(key in schema.properties));
    assert.deepEqual(
      missing,
      [],
      `${label} must declare every config.json key; absent: ${missing.join(', ')}`
    );
    schemaOnly.push(Object.keys(schema.properties).filter((key) => !(key in config)).sort());
  }
  // Exact pin: every schema property is present in config.json, nothing else drifts.
  assert.deepEqual(schemaOnly[0], []);
  assert.deepEqual(schemaOnly[1], []);
  return { config, schemaText, refSchemaText, schemaOnly };
}

module.exports = { assertConfigSchemaSync };
