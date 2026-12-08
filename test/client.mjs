import fs from 'node:fs';

let hookIndex = 0;
const store = { values: [], refs: {}, render: () => {}, pending: false };
const React = {
  createElement: (type, props, ...children) => ({ type, props: { ...(props ?? {}), children: children.length <= 1 ? children[0] : children } }),
  useState(initial) {
    const i = hookIndex++;
    if (!(i in store.values)) store.values[i] = typeof initial === 'function' ? initial() : initial;
    return [store.values[i], next => {
      store.values[i] = typeof next === 'function' ? next(store.values[i]) : next;
      if (!store.pending) { store.pending = true; queueMicrotask(() => { store.pending = false; store.render(); }); }
    }];
  },
  useRef(initial) {
    const i = hookIndex++;
    if (!(i in store.refs)) store.refs[i] = { current: initial };
    return store.refs[i];
  },
  useEffect() { hookIndex++; },
  useSyncExternalStore(_sub, get) { hookIndex++; return get(); },
};

const input = { draft: '', draftRev: 1, phase: 'plain', occurrences: [] };
let edits = [];
let writeTimes = [];
const actions = {
  captureInsertion: () => ({ start: 0, end: 0, draftRev: input.draftRev }),
  insertText(text, span) {
    if (span.draftRev !== input.draftRev) return false;
    if (span.start > span.end || span.end > input.draft.length) return false;
    edits.push(text);
    writeTimes.push(Math.round(performance.now()));
    input.draft = input.draft.slice(0, span.start) + text + input.draft.slice(span.end);
    input.draftRev += 1;
    return true;
  },
};
const useInput = selector => selector(input);

let component = null;
const ctx = {
  effect(fn) { fn(); },
  locale: { register() {}, bind: () => key => key, subscribe: () => () => {}, getSnapshot: () => 'zh' },
  slots: { inject(_name, fn) { fn(); }, register(meta, factory) {
    if (meta.name === 'conversation.input.right') component = factory;
  } },
};
let loaded = null;
globalThis.window = { __ModuleLoader__: { load({ factory }) { loaded = factory(name => (name === 'react' ? React : {})); } } };
await import('../client.js');
loaded.apply(ctx);

let tree = null;
function render() {
  hookIndex = 0;
  const vnode = component({ useInput, inputActions: actions, sessionId: 's1' });
  tree = vnode.type(vnode.props);
}
store.render = render;

function walk(node, hit) {
  if (!node || typeof node !== 'object') return;
  hit(node);
  const kids = node.props?.children;
  for (const kid of Array.isArray(kids) ? kids : [kids]) walk(kid, hit);
}
const nodes = pred => { const out = []; walk(tree, n => pred(n) && out.push(n)); return out; };
const button = () => nodes(n => n.type === 'button')[0];
const status = () => {
  const n = nodes(x => x.props?.role === 'status')[0];
  return typeof n?.props?.children === 'string' ? n.props.children : '';
};
const alert = () => {
  const n = nodes(x => x.props?.role === 'alert')[0];
  return typeof n?.props?.children === 'string' ? n.props.children : '';
};
const notice = () => status() === 'busy' ? 'busy' : (alert() || status());

const encoder = new TextEncoder();
function sse(frames) {
  const stream = new ReadableStream({
    async start(controller) {
      for (const f of frames) {
        if (f.delay) await new Promise(r => setTimeout(r, f.delay));
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(f.event)}\n\n`));
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { 'content-type': 'text/event-stream; charset=utf-8' } });
}
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const results = [];
const check = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  << ' + extra}`);

async function scenario({ draft, frames, delayMs = 0, during, fetchImpl }) {
  input.draft = draft;
  input.draftRev += 1;
  input.phase = 'plain';
  edits = [];
  writeTimes = [];
  store.values = [];
  store.refs = {};
  render();
  globalThis.fetch = async (_url, init) => {
    if (fetchImpl) return fetchImpl(init);
    return sse(frames);
  };
  if (during) setTimeout(during, delayMs);
  const promise = button().props.onClick();
  await promise;
  await new Promise(r => setTimeout(r, 5));
  return { draft: input.draft, notice: notice(), edits };
}

const final = '# 角色与目标\n你是代码审查者，目标是找出项目中的实际问题并直接修复，而不是只留一份建议清单。\n\n# 输入与上下文\n当前工作目录，先确认语言、框架、入口文件与依赖清单，再开始阅读代码。\n\n# 要求\n1. 遍历项目结构，识别语言、框架与依赖清单。\n2. 审查代码，定位逻辑缺陷、健壮性问题与风格问题。\n3. 对每个问题判断严重程度，决定本次修复或仅记录。\n4. 采用最小改动逐条修复，并运行已有测试验证。\n\n# 约束\n不改动与已确认问题无关的代码，不升级依赖，不重排文件结构。\n\n# 输出格式\n中文报告，含项目概况、问题清单、改动说明、未修复项及原因、验证结果。';

const r1 = await scenario({
  draft: '看看这个项目有什么问题',
  frames: [
    { event: { type: 'delta', text: final.slice(0, 120) } },
    { delay: 700, event: { type: 'delta', text: final.slice(120, 300) } },
    { delay: 700, event: { type: 'delta', text: final.slice(300) } },
    { delay: 20, event: { type: 'done', text: final } },
  ],
});
check('stream: draft becomes the brief', r1.draft === final, JSON.stringify(r1.draft.slice(0, 60)));
check('stream: progressive writes then commit', r1.edits.length >= 2 && r1.edits.at(-1) === final, `edits=${r1.edits.length}`);
check('stream: notice done', r1.notice === 'done', r1.notice);

const r2 = await scenario({
  draft: '看看这个项目有什么问题',
  frames: [
    { event: { type: 'delta', text: final.slice(0, 120) } },
    { delay: 700, event: { type: 'delta', text: final.slice(120, 300) } },
    { delay: 700, event: { type: 'done', text: final } },
  ],
  delayMs: 300,
  during: () => {
    input.draft = '我自己改的内容';
    input.draftRev += 1;
  },
});
check('user edit mid-stream: keeps user text', r2.draft === '我自己改的内容', JSON.stringify(r2.draft));
check('user edit mid-stream: notice changed', r2.notice === 'changed', r2.notice);

const r3 = await scenario({
  draft: '看看这个项目有什么问题',
  frames: [
    { event: { type: 'delta', text: final.slice(0, 120) } },
    { delay: 200, event: { type: 'error', code: 'truncated' } },
  ],
});
check('stream error: draft restored', r3.draft === '看看这个项目有什么问题', JSON.stringify(r3.draft));
check('stream error: notice truncated', r3.notice === 'truncated', r3.notice);

const r4 = await scenario({
  draft: '看看这个项目有什么问题',
  frames: [
    { event: { type: 'delta', text: final.slice(0, 120) } },
    { delay: 900, event: { type: 'delta', text: final.slice(120) } },
    { delay: 900, event: { type: 'done', text: final } },
  ],
  delayMs: 250,
  during: () => { button().props.onClick(); },
});
check('cancel: draft restored', r4.draft === '看看这个项目有什么问题', JSON.stringify(r4.draft));
check('cancel: notice canceled', r4.notice === 'canceled', r4.notice);

const r5 = await scenario({ draft: '看看这个项目', fetchImpl: () => json({ error: 'tooLong' }, 422) });
check('preflight 422: notice tooLong', r5.notice === 'tooLong', r5.notice);
check('preflight 422: draft untouched', r5.draft === '看看这个项目' && r5.edits.length === 0, JSON.stringify(r5));

const r6 = await scenario({ draft: '看看这个项目', fetchImpl: () => json({ text: final }) });
check('legacy JSON server: commits', r6.draft === final && r6.notice === 'done', JSON.stringify(r6.notice));

const r7 = await scenario({ draft: '看看这个项目', fetchImpl: () => json({ text: '看看这个项目' }) });
check('model returns original: notice same', r7.notice === 'same' && r7.draft === '看看这个项目', `${r7.notice}/${r7.draft}`);

const r8 = await scenario({ draft: '看看这个项目', fetchImpl: () => new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } }) });
check('non-JSON garbage: notice unavailable', r8.notice === 'unavailable', r8.notice);


// Providers deliver short rewrites in bursts: one TCP chunk can carry many deltas.
// The composer must still reveal them in visible steps instead of one jump.
function burst(chunks) {
  const stream = new ReadableStream({
    async start(controller) {
      for (const group of chunks) {
        controller.enqueue(encoder.encode(group.map(e => `data: ${JSON.stringify(e)}\n\n`).join('')));
        await new Promise(r => setTimeout(r, 70));
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { 'content-type': 'text/event-stream' } });
}
{
  const pieces = [];
  const words = final.match(/[\s\S]{1,11}/g);
  for (const w of words) pieces.push({ type: 'delta', text: w });
  const r = await scenario({ draft: '看看这个项目', fetchImpl: () => burst([pieces.slice(0, 8), pieces.slice(8), [{ type: 'done', text: final }]]) });
  const increasing = r.edits.every((e, i) => i === 0 || e.startsWith(r.edits[i - 1].slice(0, 8)) || e.length > r.edits[i - 1].length);
  const gaps = writeTimes.slice(1).map((t, i) => t - writeTimes[i]);
  check('burst: revealed in several visible steps', r.edits.length >= 3, `edits=${r.edits.length}`);
  check('burst: steps are increasing prefixes', increasing, JSON.stringify(r.edits.map(e => e.length)));
  check('burst: steps are spaced for paint', gaps.every(g => g >= 30), JSON.stringify(gaps));
  check('burst: final text committed', r.draft === final, JSON.stringify(r.draft.slice(0, 40)));
}

console.log(results.join('\n'));
console.log(results.some(r => r.startsWith('FAIL')) ? '\nFAILURES PRESENT' : '\nall client scenarios passed');

process.exit(results.some(r => r.startsWith('FAIL')) ? 1 : 0);
