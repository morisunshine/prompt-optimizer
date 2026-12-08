import { apply } from '../index.js';

function makeCtx({ deltas = ['**角色**：审阅', '代码\n\n**要求**：1. 读代码\n'], finish = 'stop', selection = { provider: 'p', model: 'm' } } = {}) {
  const routes = []; let tool = null;
  const calls = [];
  let saved = {};
  const config = Object.fromEntries(['provider', 'model', 'reasoningEffort'].map(field =>
    [field, { get: () => saved[field] }]));
  const efforts = [{ id: 'low', name: 'Low' }, { id: 'high', name: 'High' }];
  const ctx = {
    agents: { get: () => undefined },
    agentDefaultModel: { currentSelection: () => selection },
    connection: { fetch: { register: route => { routes.push(route); return () => {}; } } },
    llm: {
      listProviders: () => [{ id: 'fast', name: 'Fast' }],
      listModels: async () => [{ id: 'flash', name: 'Flash' }],
      resolveModelInfo: async () => ({ reasoning: { efforts } }),
      prepareCall: async (selection, _signal, configure) => {
        const config = { ...selection, ...configure({}, { reasoning: { efforts } }) };
        calls.push(config);
        return {
          config,
          stream: async function* (request) {
            for (const d of deltas) {
              await new Promise(r => setTimeout(r, 40));
              if (request?.signal?.aborted) throw new DOMException('aborted', 'AbortError');
              yield { type: 'text-delta', text: d };
            }
            yield { type: 'finish', reason: { kind: finish } };
          },
        };
      },
    },
    tools: { register: t => { tool = t; return () => {}; } },
    effect: fn => { fn(); },
    fiber: { entry: 'prompt-optimizer' },
    get: name => name === 'configEditor' ? { edit: async (_entry, update) => { saved = update(saved); } } : undefined,
  };
  apply(ctx, config);
  return {
    route: routes.find(route => route.path.endsWith('/rewrite')),
    settings: routes.find(route => route.path.endsWith('/settings')),
    calls, getTool: () => tool,
  };
}

async function callRoute(route, body, signal = new AbortController().signal) {
  const request = new Request('http://dsh.internal/api/local-prompt-optimizer/rewrite', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal,
  });
  const response = await route.fetch(request);
  const out = { status: response.status, type: response.headers.get('content-type'), events: [], firstAtMs: null, lastAtMs: null };
  if (!out.type?.includes('text/event-stream')) { out.body = await response.json(); return out; }
  const t0 = performance.now(); let buf = '', acc = '';
  const dec = new TextDecoder();
  for await (const chunk of response.body) {
    buf += dec.decode(chunk, { stream: true });
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const frame = buf.slice(0, i); buf = buf.slice(i + 2);
      const event = JSON.parse(frame.replace(/^data: /, ''));
      if (out.firstAtMs === null) out.firstAtMs = Math.round(performance.now() - t0);
      out.lastAtMs = Math.round(performance.now() - t0);
      if (event.type === 'delta') acc += event.text;
      out.events.push(event);
    }
  }
  out.acc = acc;
  return out;
}

let failed = 0;
const ok = (name, cond, extra = '') => {
  if (!cond) failed += 1;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  ' + extra}`);
};

// 1. happy path streams deltas then done
{
  const { route } = makeCtx();
  const r = await callRoute(route, { sessionId: 's1', prompt: '看看这个项目' });
  const deltas = r.events.filter(e => e.type === 'delta');
  const done = r.events.at(-1);
  ok('stream: 200 + sse', r.status === 200 && /text\/event-stream/.test(r.type));
  ok('stream: deltas incremental', deltas.length === 2 && r.firstAtMs < r.lastAtMs, JSON.stringify(r));
  ok('stream: done carries final text', done.type === 'done' && done.text === '**角色**：审阅代码\n\n**要求**：1. 读代码');
  ok('stream: acc equals deltas', r.acc === deltas.map(d => d.text).join(''));
}

// 2. preflight failures stay JSON
for (const [prompt, code] of [['', 'empty'], ['x'.repeat(12001), 'tooLong']]) {
  const { route } = makeCtx();
  const r = await callRoute(route, { sessionId: 's1', prompt });
  ok(`preflight ${code}: 422 json`, r.status === 422 && r.body?.error === code, JSON.stringify(r));
}
{
  const { route } = makeCtx({ selection: null });
  const r = await callRoute(route, { sessionId: 's1', prompt: 'hi' });
  ok('preflight noModel: 422 json', r.status === 422 && r.body?.error === 'noModel', JSON.stringify(r));
}

// 3. truncation surfaces as an in-stream error
{
  const { route } = makeCtx({ finish: 'max-tokens' });
  const r = await callRoute(route, { sessionId: 's1', prompt: 'hi' });
  const last = r.events.at(-1);
  ok('truncated: error event', last.type === 'error' && last.code === 'truncated', JSON.stringify(r.events));
}

// 4. empty model output
{
  const { route } = makeCtx({ deltas: [] });
  const r = await callRoute(route, { sessionId: 's1', prompt: 'hi' });
  ok('empty output: error event', r.events.at(-1).type === 'error' && r.events.at(-1).code === 'modelError');
}

// 5. bad request shapes
{
  const { route } = makeCtx();
  const r = await callRoute(route, { prompt: 'hi' });
  ok('missing sessionId: 400', r.status === 400 && r.body?.error === 'invalid');
}

// 6. tool collects the same final text
{
  const { getTool } = makeCtx();
  const text = await getTool().execute({ prompt: '看看这个项目' }, { agent: undefined, signal: new AbortController().signal });
  ok('tool: returns final trimmed text', text === '**角色**：审阅代码\n\n**要求**：1. 读代码', JSON.stringify(text));
}

// 7. caller abort stops the stream early
{
  const { route } = makeCtx({ deltas: Array.from({ length: 30 }, (_, i) => `片段${i} `) });
  const ac = new AbortController();
  const pending = callRoute(route, { sessionId: 's1', prompt: 'hi' }, ac.signal).catch(e => ({ aborted: true, error: e.name }));
  setTimeout(() => ac.abort(), 120);
  const r = await pending;
  ok('abort: stream ends early', r.aborted === true || r.events.length < 30, JSON.stringify(r).slice(0, 200));
}

{
  const { route, settings, calls, getTool } = makeCtx({ deltas: ['result'] });
  const url = `http://dsh.internal${settings.path}`;
  const save = (provider, model, reasoningEffort) => settings.fetch(new Request(url, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ provider, model, reasoningEffort }),
  }));
  const catalog = await (await settings.fetch(new Request(url))).json();
  ok('settings: advertises available models', catalog.providers[0].models[0].id === 'flash');
  const detail = await (await settings.fetch(new Request(`${url}?provider=fast&model=flash`))).json();
  ok('settings: advertises model-specific efforts', detail.efforts.some(effort => effort.id === 'high'));
  const result = await save('fast', 'flash', 'high');
  ok('settings: saves selected model and effort', result.ok && (await result.json()).defaults.reasoningEffort === 'high');
  const reload = await (await settings.fetch(new Request(url))).json();
  ok('settings: reads saved defaults', reload.defaults.provider === 'fast' && reload.defaults.model === 'flash');
  const invalid = await save('fast', 'flash', 'unsupported');
  ok('settings: rejects unsupported effort', invalid.status === 422 && (await invalid.json()).error === 'invalidEffort');
  await callRoute(route, { sessionId: 'new-session', prompt: 'hi' });
  ok('settings: new session uses saved model and effort', calls.at(-1).provider === 'fast' &&
    calls.at(-1).model === 'flash' && calls.at(-1).reasoningEffort === 'high');
  await getTool().execute({ prompt: 'hi' }, {
    agent: { model: { current: () => ({ provider: 'conversation', model: 'chat' }) } },
    signal: new AbortController().signal,
  });
  ok('settings: optimizer tool uses the same defaults', calls.at(-1).model === 'flash' && calls.at(-1).reasoningEffort === 'high');
  const reset = await save('', '', '');
  await callRoute(route, { sessionId: 'another-session', prompt: 'hi' });
  ok('settings: reset restores model fallback', reset.ok && calls.at(-1).model === 'm' && calls.at(-1).reasoningEffort === 'low');
}

console.log(failed === 0 ? '\nserver: all scenarios passed' : `\nserver: ${failed} failing`);
process.exit(failed === 0 ? 0 : 1);
