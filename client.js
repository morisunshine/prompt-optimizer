window.__ModuleLoader__.load({
  id: '@local/prompt-optimizer',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const slot = 'conversation.input.right';
    const id = 'prompt-optimizer';
    const settingsPath = '/api/local-prompt-optimizer/settings';
    const copy = {
      zh: {
        improve: '优化提示词', hint: '优化草稿。模型可在「设置 → 提示词优化器」中选择。',
        settingsTitle: '提示词优化器', settingsIntro: '选择优化草稿时使用的模型和思考强度。',
        defaultModel: '默认模型', followSession: '跟随会话模型', missingModel: '已保存的模型当前不可用',
        defaultEffort: '默认思考强度', automatic: '自动（模型的最低可选强度）', noEfforts: '此模型没有可选思考强度',
        save: '保存', saving: '保存中…', saved: '已保存', retry: '重试', loading: '正在加载…',
        partial: '部分模型提供方未能加载。', loadFailed: '设置或模型列表加载失败。',
        saveFailed: '保存失败，请重试。', invalidEffort: '模型不支持此思考强度，请在「设置 → 提示词优化器」重新选择。',
        empty: '请先输入提示词', busy: '优化中…', cancel: '取消优化', canceled: '已取消优化',
        done: '已优化，可继续编辑或撤销', same: '模型返回了原稿',
        locked: '请在输入框恢复可编辑后重试', network: '请求失败，请重试',
        changed: '草稿已更改，请重新优化',
        rich: '请使用纯文字草稿优化，引用将保留在原稿中',
        tooLong: '草稿超过 12,000 字符，请缩短后重试', noModel: '请先选择可用模型',
        timeout: '模型响应超时，请重试', truncated: '模型输出不完整，请缩短草稿后重试',
        modelError: '优化失败，请检查模型连接后重试', unavailable: '优化服务未就绪，请刷新后重试',
      },
      en: {
        improve: 'Improve prompt', hint: 'Improve the draft. Choose a model in Settings → Prompt optimizer.',
        settingsTitle: 'Prompt optimizer', settingsIntro: 'Choose the model and reasoning effort used to improve drafts.',
        defaultModel: 'Default model', followSession: 'Follow session model', missingModel: 'Saved model is currently unavailable',
        defaultEffort: 'Default reasoning effort', automatic: 'Automatic (lowest available effort)', noEfforts: 'This model has no selectable reasoning effort',
        save: 'Save', saving: 'Saving…', saved: 'Saved', retry: 'Retry', loading: 'Loading…',
        partial: 'Some model providers could not be loaded.', loadFailed: 'Could not load settings or models.',
        saveFailed: 'Could not save settings. Try again.', invalidEffort: 'This model no longer supports the selected reasoning effort.',
        empty: 'Write a prompt first', busy: 'Improving…', cancel: 'Cancel improvement', canceled: 'Improvement canceled',
        done: 'Draft improved. Edit or undo in the composer.', same: 'The model returned the original draft.',
        locked: 'Wait until the composer is editable, then try again.', network: 'The request failed. Try again.',
        changed: 'Draft changed. Run the improvement again.',
        rich: 'Use a plain-text draft for improvement. Your references are preserved in the original.',
        tooLong: 'The draft exceeds 12,000 characters. Shorten it and try again.', noModel: 'Select an available model first.',
        timeout: 'The model timed out. Try again.', truncated: 'The rewrite was cut off. Try shortening your draft.',
        modelError: 'Could not improve the draft. Check the model connection and retry.', unavailable: 'The service is unavailable. Refresh and try again.',
      },
    };
    const css = `
      .dsh-po-control{display:inline-flex;align-items:center;gap:5px;position:relative;flex:0 0 auto}
      .dsh-po-button{display:inline-flex;align-items:center;gap:5px;white-space:nowrap;padding:0 7px;height:28px;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer}
      .dsh-po-button:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
      .dsh-po-button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
      .dsh-po-button:disabled{opacity:.55;cursor:default}
      .dsh-po-button svg{flex:none}
      .dsh-po-control[data-busy] svg{color:var(--dsw-alias-brand-primary)}
      .dsh-po-feedback{position:absolute;right:0;bottom:calc(100% + 5px);box-sizing:border-box;width:max-content;max-width:min(240px,60vw);padding:5px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.35;z-index:1}
      .dsh-po-feedback[role=alert]{color:var(--dsw-alias-state-error-primary)}
      .dsh-po-feedback:empty{display:none}
      @media(max-width:520px){.dsh-po-label{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}}
    `;
    const errorCodes = new Set(['tooLong', 'noModel', 'timeout', 'truncated', 'modelError', 'invalidEffort']);

    const settingsCss = `
      .dsh-po-settings{display:grid;gap:16px;max-width:32rem;color:var(--dsw-alias-label-primary)}
      .dsh-po-settings p{margin:0;color:var(--dsw-alias-label-secondary)}
      .dsh-po-settings label{display:grid;gap:6px;min-width:0}
      .dsh-po-settings select,.dsh-po-settings button{border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:8px 10px;background:var(--dsw-alias-bg-layer-1);color:inherit;font:inherit}
      .dsh-po-settings select{width:100%;min-width:0}
      .dsh-po-settings :focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
      .dsh-po-settings button:disabled{opacity:.55}
      .dsh-po-settings [role=alert]{color:var(--dsw-alias-state-error-primary)}
      .dsh-po-settings-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
    `;
    const modelKey = ({ provider, model }) => provider && model ? JSON.stringify([provider, model]) : '';

    function ModelSettings({ t }) {
      const [catalog, setCatalog] = React.useState(null);
      const [catalogAttempt, retryCatalog] = React.useState(0);
      const [catalogLoading, setCatalogLoading] = React.useState(true);
      const [effortAttempt, retryEfforts] = React.useState(0);
      const initialized = React.useRef(false);
      const [key, setKey] = React.useState('');
      const [effort, setEffort] = React.useState('');
      const [capabilities, setCapabilities] = React.useState(null);
      const [status, setStatus] = React.useState('');
      const [saving, setSaving] = React.useState(false);

      React.useEffect(() => {
        const request = new AbortController();
        fetch(settingsPath, { signal: request.signal }).then(async response => {
          if (!response.ok) throw new Error();
          const data = await response.json();
          if (request.signal.aborted) return;
          setCatalog(data);
          if (!initialized.current) {
            initialized.current = true;
            setKey(modelKey(data.defaults));
            setEffort(data.defaults.reasoningEffort ?? '');
          }
        }).catch(() => {
          if (!request.signal.aborted) setStatus('loadFailed');
        }).finally(() => {
          if (!request.signal.aborted) setCatalogLoading(false);
        });
        return () => request.abort();
      }, [catalogAttempt]);

      React.useEffect(() => {
        if (!key) return;
        const request = new AbortController();
        const [provider, model] = JSON.parse(key);
        const query = new URLSearchParams({ provider, model });
        fetch(`${settingsPath}?${query}`, { signal: request.signal }).then(async response => {
          if (!response.ok) throw new Error();
          const { efforts } = await response.json();
          if (!request.signal.aborted) setCapabilities({ key, efforts });
        }).catch(() => {
          if (!request.signal.aborted) setCapabilities({ key, error: true });
        });
        return () => request.abort();
      }, [key, effortAttempt]);

      const selected = capabilities?.key === key ? capabilities : null;
      const efforts = selected?.efforts ?? [];
      const available = catalog?.providers.some(provider => provider.models.some(model =>
        modelKey({ provider: provider.id, model: model.id }) === key));
      const modelGroups = catalog?.providers.filter(provider => provider.models.length).map(provider =>
        h('optgroup', { key: provider.id, label: provider.name }, provider.models.map(model =>
          h('option', { key: model.id, value: modelKey({ provider: provider.id, model: model.id }) }, model.name))));
      const effortAvailable = !effort || efforts.some(option => option.id === effort);
      const dirty = catalog && (key !== modelKey(catalog.defaults) || effort !== (catalog.defaults.reasoningEffort ?? ''));
      const canSave = !saving && !catalogLoading && dirty && (!key || (available && selected?.efforts && effortAvailable));

      async function save(event) {
        event.preventDefault();
        if (!canSave) return;
        setStatus('');
        setSaving(true);
        const [provider, model] = key ? JSON.parse(key) : ['', ''];
        try {
          const response = await fetch(settingsPath, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ provider, model, reasoningEffort: effort }),
          });
          const data = await response.json();
          if (!response.ok) {
            setStatus(errorCodes.has(data.error) ? data.error : 'saveFailed');
            return;
          }
          setCatalog({ ...catalog, defaults: data.defaults });
          setStatus('saved');
        } catch {
          setStatus('saveFailed');
        } finally {
          setSaving(false);
        }
      }

      function reloadCatalog() {
        setStatus('');
        setCatalogLoading(true);
        retryCatalog(previous => previous + 1);
      }

      function reloadEfforts() {
        setCapabilities(null);
        retryEfforts(previous => previous + 1);
      }

      return h('form', { className: 'dsh-po-settings', onSubmit: save },
        h('style', null, settingsCss),
        h('p', null, t('settingsIntro')),
        catalogLoading && h('p', { role: 'status' }, t('loading')),
        catalog && h(React.Fragment, null,
          catalog.partial && status !== 'loadFailed' && h('div', { className: 'dsh-po-settings-actions' },
            h('p', null, t('partial')), h('button', {
              type: 'button', onClick: reloadCatalog, disabled: catalogLoading || saving,
            }, t('retry'))),
          h('label', null, t('defaultModel'), h('select', {
            value: key, disabled: saving,
            onChange: event => { setKey(event.target.value); setEffort(''); setCapabilities(null); setStatus(''); },
          }, h('option', { value: '' }, t('followSession')),
          key && !available && h('option', { value: key, disabled: true },
            `${t('missingModel')} (${JSON.parse(key).join(' · ')})`),
          modelGroups)),
          h('label', null, t('defaultEffort'), h('select', {
            value: effort, disabled: saving || !selected?.efforts || (!efforts.length && !effort),
            onChange: event => { setEffort(event.target.value); setStatus(''); },
          }, h('option', { value: '' }, t(key && selected?.efforts && !efforts.length ? 'noEfforts' : 'automatic')),
          !effortAvailable && h('option', { value: effort, disabled: true }, effort),
          efforts.map(option => h('option', { key: option.id, value: option.id }, option.name)))),
          key && available && !selected && h('p', { role: 'status' }, t('loading')),
          selected?.efforts && !effortAvailable && h('p', { role: 'alert' }, t('invalidEffort')),
          h('div', { className: 'dsh-po-settings-actions' }, h('button', {
            type: 'submit', disabled: !canSave,
          }, t(saving ? 'saving' : 'save')), status === 'saved' && h('span', { role: 'status' }, t('saved')))),
        status === 'loadFailed' && h('div', { className: 'dsh-po-settings-actions' },
          h('span', { role: 'alert' }, t('loadFailed')), h('button', { type: 'button', onClick: reloadCatalog }, t('retry'))),
        selected?.error && h('div', { className: 'dsh-po-settings-actions' },
          h('span', { role: 'alert' }, t('loadFailed')), h('button', { type: 'button', onClick: reloadEfforts }, t('retry'))),
        status && status !== 'saved' && status !== 'loadFailed' && h('p', { role: 'alert' }, t(status)));
    }
    const statusCodes = new Set(['canceled', 'done', 'same']);
    // Model providers often deliver short rewrites in a few bursts. Reveal each
    // burst in visible chunks so the browser can paint between replacements.
    const flushIntervalMs = 600;
    const flushGrowthChars = 32;
    const revealDelayMs = 50;
    const selectDraft = state => state.draft;
    const selectRevision = state => state.draftRev;
    const selectPhase = state => state.phase;
    const selectHasReferences = state => state.occurrences.length > 0;

    function PromptOptimizer({ useInput, inputActions, sessionId, t, locale }) {
      const draft = useInput(selectDraft);
      const revision = useInput(selectRevision);
      const phase = useInput(selectPhase);
      const hasReferences = useInput(selectHasReferences);
      const [busy, setBusy] = React.useState(false);
      const [notice, setNotice] = React.useState(null);
      const [elapsed, setElapsed] = React.useState(0);
      const active = React.useRef(null);
      // Latest published phase: the stream must not write into a locked composer.
      const phaseRef = React.useRef('plain');
      phaseRef.current = phase;
      React.useSyncExternalStore(listener => locale.subscribe(listener), () => locale.getSnapshot());
      // The model reasons silently for seconds before its first visible token, so the
      // button has to show that time is passing; otherwise a working call looks hung.
      React.useEffect(() => {
        if (!busy) {
          setElapsed(0);
          return;
        }
        const started = performance.now();
        const timer = setInterval(() => setElapsed(Math.floor((performance.now() - started) / 1000)), 250);
        return () => clearInterval(timer);
      }, [busy]);
      React.useEffect(() => () => {
        const run = active.current;
        active.current = null;
        run?.request.abort();
      }, []);
      React.useEffect(() => {
        if (!notice) return;
        const timer = setTimeout(() => setNotice(null), statusCodes.has(notice) ? 3500 : 8000);
        return () => clearTimeout(timer);
      }, [notice]);

      function beginRun(original, rev) {
        const run = { request: new AbortController(), original, written: original, expectRev: rev, lastFlush: 0, restored: false };
        // Replace the whole draft text we own. The span revision is re-read so our own
        // earlier writes never invalidate it; `expectRev` (a content revision, bumped
        // synchronously by the editor on every commit) is what actually guards the run.
        run.write = text => {
          const span = inputActions.captureInsertion();
          const applied = inputActions.insertText(text, { start: 0, end: run.written.length, draftRev: span.draftRev });
          if (applied) {
            run.written = text;
            run.expectRev = inputActions.captureInsertion().draftRev;
            run.lastFlush = performance.now();
          }
          return applied;
        };
        run.untouched = () => inputActions.captureInsertion().draftRev === run.expectRev;
        run.restore = () => {
          if (run.restored || !run.untouched()) return false;
          run.restored = true;
          return run.write(run.original);
        };
        return run;
      }

      function flush(run, text, force = false) {
        if (run.restored || run.request.signal.aborted) return false;
        if (phaseRef.current !== 'plain') {
          run.request.abort();
          return false;
        }
        if (!run.untouched()) {
          run.request.abort();
          setNotice('changed');
          return false;
        }
        if (text === run.written) return true;
        const elapsed = performance.now() - run.lastFlush;
        if (!force && run.lastFlush !== 0 && elapsed < flushIntervalMs && text.length - run.written.length < flushGrowthChars) return true;
        return run.write(text);
      }

      function commit(run, text) {
        // A composer that left plain state (submitting) must not receive the result.
        if (phaseRef.current !== 'plain') {
          setNotice('locked');
          return;
        }
        const final = text.trim();
        if (!final) {
          run.restore();
          setNotice('modelError');
          return;
        }
        if (!run.untouched()) {
          setNotice('changed');
          return;
        }
        if (final === run.original.trim()) {
          run.restore();
          setNotice('same');
          return;
        }
        if (final === run.written) {
          setNotice('done');
          return;
        }
        setNotice(run.write(final) ? 'done' : 'changed');
      }

      async function optimize() {
        if (active.current) {
          const run = active.current;
          active.current = null;
          run.request.abort();
          run.restore();
          setBusy(false);
          setNotice('canceled');
          return;
        }
        if (!draft?.trim() || phase !== 'plain') {
          setNotice(!draft?.trim() ? 'empty' : 'locked');
          return;
        }
        if (hasReferences) {
          setNotice('rich');
          return;
        }
        if (draft.length > 12_000) {
          setNotice('tooLong');
          return;
        }
        const captured = inputActions.captureInsertion();
        if (captured.draftRev !== revision) {
          setNotice('changed');
          return;
        }
        const run = beginRun(draft, captured.draftRev);
        active.current = run;
        setBusy(true);
        setNotice(null);
        let streamed = '';
        let failed = null;
        try {
          const response = await fetch('/api/local-prompt-optimizer/rewrite', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ sessionId, prompt: draft }),
            signal: run.request.signal,
          });
          const type = response.headers.get('content-type') ?? '';
          if (!type.includes('text/event-stream')) {
            // A pre-flight rejection, or a server that still answers with one JSON body.
            const result = type.includes('application/json') ? await response.json().catch(() => null) : null;
            if (active.current !== run) return;
            if (!response.ok) {
              setNotice(errorCodes.has(result?.error) ? result.error : 'unavailable');
              return;
            }
            if (typeof result?.text === 'string' && result.text.trim()) commit(run, result.text);
            else setNotice('unavailable');
            return;
          }
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          let settled = false;
          while (!settled) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            let at;
            while ((at = buffer.indexOf('\n\n')) >= 0) {
              const frame = buffer.slice(0, at).trim();
              buffer = buffer.slice(at + 2);
              if (!frame.startsWith('data:')) continue;
              let event;
              try {
                event = JSON.parse(frame.slice(5));
              } catch {
                continue;
              }
              if (event.type === 'delta') {
                streamed += event.text;
                while (streamed.length - run.written.length >= flushGrowthChars) {
                  // Reveal a burst in a few even steps: small outputs stay visible,
                  // long ones do not turn into dozens of slow inserts.
                  const pending = streamed.length - run.written.length;
                  const step = Math.max(flushGrowthChars, Math.ceil(pending / 6));
                  const visible = streamed.slice(0, run.written.length + step);
                  if (!flush(run, visible, true)) {
                    settled = true;
                    break;
                  }
                  // Yield to the browser between writes so React/Lexical can paint
                  // the partial result instead of collapsing one burst into one frame.
                  await new Promise(resolve => setTimeout(resolve, revealDelayMs));
                }
                if (settled) break;
              } else if (event.type === 'done') {
                streamed = typeof event.text === 'string' ? event.text : streamed;
                settled = true;
              } else if (event.type === 'error') {
                failed = event.code;
                settled = true;
                break;
              }
            }
          }
          if (active.current !== run) return;
          if (failed) {
            run.restore();
            setNotice(errorCodes.has(failed) ? failed : 'modelError');
            return;
          }
          commit(run, streamed);
        } catch {
          if (active.current !== run) return;
          if (run.request.signal.aborted) setNotice('canceled');
          else setNotice('network');
          run.restore();
        } finally {
          if (active.current === run) {
            active.current = null;
            setBusy(false);
          }
        }
      }

      const buttonHint = busy ? 'cancel' : draft?.trim() ? 'hint' : 'empty';
      const label = busy ? 'cancel' : 'improve';
      return h('span', { className: 'dsh-po-control', 'data-busy': busy ? '' : undefined },
        h('style', null, css),
        h('button', {
          type: 'button', className: 'dsh-po-button', title: t(buttonHint),
          'aria-label': t(label), onClick: optimize,
        }, h('svg', { width: 15, height: 15, viewBox: '0 0 16 16', 'aria-hidden': true },
          h('path', { d: busy ? 'm4 4 8 8m0-8-8 8' : 'M7 1.75 8.35 5.65 12.25 7 8.35 8.35 7 12.25 5.65 8.35 1.75 7 5.65 5.65z M12.5 9.5v4m-2-2h4', fill: 'none', stroke: 'currentColor', strokeWidth: 1.25, strokeLinejoin: 'round', strokeLinecap: 'round' })),
        h('span', { className: 'dsh-po-label' }, t(label))),
        h('span', { className: 'dsh-po-feedback', role: 'status' }, busy ? `${t('busy')} ${elapsed}s` : notice && statusCodes.has(notice) ? t(notice) : ''),
        h('span', { className: 'dsh-po-feedback', role: 'alert' }, notice && !statusCodes.has(notice) ? t(notice) : ''));
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        for (const [language, dictionary] of Object.entries(copy)) {
          ctx.effect(() => ctx.locale.register(id, language, dictionary));
        }
        const t = ctx.locale.bind(id);
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id, order: 75, locale: id, label: () => t('settingsTitle'),
        }, () => h(ModelSettings, { t })));
        ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, id, order: 15 }, props =>
          h(PromptOptimizer, { ...props, key: props.sessionId, t, locale: ctx.locale })));
      },
    };
  },
});
