import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:3000';
const suffix = crypto.randomUUID().slice(0, 8);
let passed = 0;

async function request(pathname, options = {}) {
  const response = await fetch(`${baseUrl}${pathname}`, {
    method: options.method || 'GET',
    headers: { 'content-type': 'application/json', ...(options.headers || {}) },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  const contentType = response.headers.get('content-type') || '';
  return { status: response.status, text, json: contentType.includes('application/json') && text ? JSON.parse(text) : null };
}

async function action(name, args = {}) {
  const response = await request('/__lf/action', { method: 'POST', body: { name, args } });
  assert.equal(response.status, 200, `${name} HTTP ${response.status}`);
  assert.equal(response.json?.ok, true, `${name} failed: ${response.text}`);
  return response.json.output;
}

function pass(label) {
  passed++;
  console.log(`PASS ${label}`);
}

const health = await request('/api/dopame/health');
assert.equal(health.status, 200);
assert.equal(health.json.ready, true);
pass('runtime ready');

const startup = await request('/api/dopame/status');
assert.equal(startup.status, 200);
assert.equal(startup.json.ready, true);
assert.ok(startup.json.phases.some((phase) => phase.name === 'extract-bundle'));
assert.ok(startup.json.phases.some((phase) => phase.name === 'database-template'));
pass('startup phases');

const testPage = await request('/__test');
assert.equal(testPage.status, 200);
assert.match(testPage.text, /Send trace/);
pass('built-in test page');

const statusPage = await request('/__status');
assert.equal(statusPage.status, 200);
assert.match(statusPage.text, /runtime status/i);
pass('status page');

const logs = await request('/__logs');
assert.equal(logs.status, 200);
assert.ok(logs.text.length > 0);
pass('log endpoint');

const keys = await action('get_project_keys');
assert.match(keys.publicKey, /^pk-lf-/);
assert.match(keys.secretKey, /^sk-lf-/);
pass('demo project keys');

const trace = await action('ingest_test_trace', {
  name: `e2e-trace-${suffix}`,
  input: 'hello',
  output: 'world',
});
assert.ok(trace.traceId);
assert.equal(trace.indexed, true);
pass('trace ingestion and indexing');

const traces = await action('list_traces', { limit: 20 });
assert.ok(Array.isArray(traces.data));
assert.ok(traces.data.some((item) => item.id === trace.traceId || item.traceId === trace.traceId));
pass('trace listing');

const found = await action('search_traces', { query: trace.name, field: 'name', limit: 20 });
assert.ok(found.items.some((item) => item.id === trace.traceId || item.traceId === trace.traceId));
pass('trace search');

const promptName = `e2e-prompt-${suffix}`;
const prompt1 = await action('create_prompt_version', { name: promptName, prompt: 'first version' });
const prompt2 = await action('create_prompt_version', { name: promptName, prompt: 'second version' });
assert.equal(prompt1.version, 1);
assert.equal(prompt2.version, 2);
assert.ok(prompt2.labels.includes('production'));
pass('prompt versions');

const datasetName = `e2e-dataset-${suffix}`;
const dataset = await action('create_dataset', { name: datasetName });
assert.ok(dataset.id);
const item = await action('create_dataset_item', {
  datasetName,
  input: { question: 'hello' },
  expectedOutput: { answer: 'world' },
});
assert.ok(item.id);
pass('dataset and item');

const score = await action('score_trace', {
  traceId: trace.traceId,
  name: 'quality',
  value: 0.9,
  comment: 'e2e',
});
assert.ok(score.id);
pass('trace score');

console.log(`E2E passed: ${passed} checks`);
