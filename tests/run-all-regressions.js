#!/usr/bin/env node

const { spawn } = require('node:child_process');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');
const testFiles = [
  'tests/ai/ai-provider-engine.test.mjs',
  'tests/ai/conservative-ai-engine.test.mjs',
  'tests/ai/conservative-ai-queue-actions.test.mjs',
  'tests/ai/ai-suggestion-panel-ui.test.mjs',
  'tests/ai/ai-suggestion-review-flow.test.mjs',
  'tests/audit/audit-engine.test.mjs',
  'tests/audit/m1-review-state.test.js',
  'tests/audit/m1-text-export.test.mjs',
  'tests/audit/prisma-ledger-m1.test.mjs',
  'tests/audit/dual-review-engine.test.mjs',
  'tests/audit/reviewer-bundle-engine.test.mjs',
  'tests/audit/reviewer-bundle-ui-runtime.test.mjs',
  'tests/audit/audit-workflow.test.mjs',
  'tests/audit/audit-export.test.mjs',
  'tests/audit/project-history-engine.test.mjs',
  'tests/audit/project-history-runtime.test.mjs',
  'tests/audit/prisma-traice-export-trio.test.mjs',
  'tests/quality/evidence-engine.test.mjs',
  'tests/quality/study-design-classifier.test.mjs',
  'tests/import/import-job-state.test.mjs',
  'tests/import/import-hardening.test.mjs',
  'tests/import/parser-chunk-boundary.test.mjs',
  'tests/project/project-package-engine.test.mjs',
  'tests/dedup/benchmark-smoke.test.mjs',
  'tests/dedup/benchmark-regression.test.mjs',
  'tests/dedup/record-normalization.test.mjs',
  'tests/dedup/dedup-engine.test.mjs',
  'tests/dedup/typed-identifiers-m1.test.mjs',
  'tests/dedup/app-integration.test.mjs',
  'tests/dedup/legacy-paths.test.mjs',
  'tests/dedup/candidate-output.test.mjs',
  'tests/benchmarks/package-coverage.test.mjs',
  'tests/public/public-site-alignment.test.mjs',
  'tests/public/start-entry.test.mjs',
  'tests/public/naming-test-kit.test.mjs'
];

const child = spawn(
  process.execPath,
  ['--test', '--test-concurrency=1', ...testFiles],
  {
    cwd: repoRoot,
    stdio: 'inherit'
  }
);

child.on('exit', (code, signal) => {
  if (typeof code === 'number') {
    process.exit(code);
  }
  console.error(`Regression run terminated by signal: ${signal || 'unknown'}`);
  process.exit(1);
});
