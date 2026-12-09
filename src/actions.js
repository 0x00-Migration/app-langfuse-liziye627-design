import crypto from 'node:crypto';

function ok(output) {
  return { ok: true, output };
}

function fail(code, message) {
  return { error: { code, message } };
}

function authHeader(keys) {
  return `Basic ${Buffer.from(`${keys.publicKey}:${keys.secretKey}`).toString('base64')}`;
}

async function langfuseApi(runtime, pathname, options = {}) {
  const response = await fetch(`http://127.0.0.1:${runtime.web}${pathname}`, {
    method: options.method || 'GET',
    headers: {
      'content-type': 'application/json',
      authorization: authHeader(runtime.demoKeys),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Langfuse API ${response.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

async function searchTraces(runtime, args) {
  const query = String(args.query || '').trim();
  if (!query) throw new Error('query is required');
  const field = ['name', 'input', 'output', 'any'].includes(args.field) ? args.field : 'any';
  const limit = Math.max(1, Math.min(100, Number(args.limit || 20)));
  const pathname = field === 'name'
    ? `/api/public/traces?limit=${limit}&name=${encodeURIComponent(query)}`
    : `/api/public/traces?limit=${limit}`;
  const result = await langfuseApi(runtime, pathname);
  const items = field === 'name'
    ? result.data
    : result.data.filter((trace) => {
      const haystack = field === 'input' ? trace.input : field === 'output' ? trace.output : `${trace.name || ''} ${JSON.stringify(trace.input ?? '')} ${JSON.stringify(trace.output ?? '')}`;
      return String(haystack).toLowerCase().includes(query.toLowerCase());
    });
  return { items, total: items.length, query, field };
}

async function ingestTestTrace(runtime, args) {
  const name = String(args.name || 'Dopame smoke trace').slice(0, 120);
  const input = String(args.input || 'hello from Dopame');
  const output = String(args.output || 'trace received');
  const traceId = `dopame-${crypto.randomUUID()}`;
  await langfuseApi(runtime, '/api/public/ingestion', {
    method: 'POST',
    body: {
      batch: [{
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        type: 'trace-create',
        body: { id: traceId, name, input, output, metadata: { source: 'dopame-os' } },
      }],
    },
  });
  let indexed = false;
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      await langfuseApi(runtime, `/api/public/traces/${encodeURIComponent(traceId)}`);
      indexed = true;
      break;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  return { traceId, name, indexed, projectId: 'proj-dopame-local' };
}

export async function runAction(name, args, runtime) {
  if (!runtime) return fail('not_ready', 'Langfuse is still starting');
  try {
    switch (name) {
      case 'get_status':
        return ok({ ready: true, projectId: 'proj-dopame-local', webPort: runtime.web });
      case 'get_project_keys':
        return ok(runtime.demoKeys);
      case 'ingest_test_trace':
        return ok(await ingestTestTrace(runtime, args || {}));
      case 'list_traces': {
        const limit = Math.max(1, Math.min(100, Number(args?.limit || 20)));
        return ok(await langfuseApi(runtime, `/api/public/traces?limit=${limit}`));
      }
      case 'search_traces':
        return ok(await searchTraces(runtime, args || {}));
      case 'create_prompt_version': {
        if (typeof args?.name !== 'string' || typeof args?.prompt !== 'string') return fail('bad_args', 'name and prompt are required');
        const labels = Array.isArray(args.labels) ? args.labels.filter((label) => typeof label === 'string') : ['production', 'latest'];
        return ok(await langfuseApi(runtime, '/api/public/prompts', {
          method: 'POST',
          body: { name: args.name, type: 'text', prompt: args.prompt, labels, isActive: true, config: {} },
        }));
      }
      case 'create_dataset':
        if (typeof args?.name !== 'string') return fail('bad_args', 'name is required');
        return ok(await langfuseApi(runtime, '/api/public/datasets', {
          method: 'POST',
          body: { name: args.name, description: String(args.description || 'Dopame dataset') },
        }));
      case 'create_dataset_item':
        if (typeof args?.datasetName !== 'string') return fail('bad_args', 'datasetName is required');
        return ok(await langfuseApi(runtime, '/api/public/dataset-items', {
          method: 'POST',
          body: { datasetName: args.datasetName, input: args.input ?? {}, expectedOutput: args.expectedOutput ?? {} },
        }));
      case 'score_trace':
        if (typeof args?.traceId !== 'string' || typeof args?.name !== 'string' || typeof args?.value !== 'number') {
          return fail('bad_args', 'traceId, name and numeric value are required');
        }
        return ok(await langfuseApi(runtime, '/api/public/scores', {
          method: 'POST',
          body: { traceId: args.traceId, name: args.name, value: args.value, dataType: 'NUMERIC', comment: String(args.comment || '') },
        }));
      default:
        return fail('unknown_action', `Unknown action: ${name}`);
    }
  } catch (error) {
    return fail('action_failed', error instanceof Error ? error.message : String(error));
  }
}
