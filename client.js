window.__ModuleLoader__.load({
  id: '@local/prompt-optimizer',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const slot = 'conversation.input.right';
    const id = 'prompt-optimizer';
    const copy = {
      zh: {
        improve: '优化提示词', hint: '用当前会话的模型优化草稿，回填后由你发送',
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
        improve: 'Improve prompt', hint: 'Rewrite with the session model, then review and send it yourself',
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
    const errorCodes = new Set(['tooLong', 'noModel', 'timeout', 'truncated', 'modelError']);
    const statusCodes = new Set(['canceled', 'done', 'same']);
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
      const active = React.useRef(null);
      React.useSyncExternalStore(listener => locale.subscribe(listener), () => locale.getSnapshot());
      React.useEffect(() => () => {
        active.current?.abort();
        active.current = null;
      }, []);
      React.useEffect(() => {
        if (!notice) return;
        const timer = setTimeout(() => setNotice(null), statusCodes.has(notice) ? 3500 : 8000);
        return () => clearTimeout(timer);
      }, [notice]);

      async function optimize() {
        if (active.current) {
          active.current.abort();
          active.current = null;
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
        const request = new AbortController();
        active.current = request;
        setBusy(true);
        setNotice(null);
        try {
          const response = await fetch('/api/local-prompt-optimizer/rewrite', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ sessionId, prompt: draft }),
            signal: request.signal,
          });
          if (!response.headers.get('content-type')?.includes('application/json')) {
            if (active.current === request) setNotice('unavailable');
            return;
          }
          const result = await response.json();
          if (active.current !== request) return;
          if (!response.ok) {
            setNotice(errorCodes.has(result.error) ? result.error : 'unavailable');
            return;
          }
          if (typeof result.text !== 'string' || !result.text.trim()) {
            setNotice('modelError');
            return;
          }
          if (inputActions.captureInsertion().draftRev !== captured.draftRev) {
            setNotice('changed');
          } else if (result.text === draft.trim()) {
            setNotice('same');
          } else {
            // Rich chips are shorter in editor coordinates than in clipboard text.
            // The guarded insertion rejects an out-of-range span without changing the draft.
            const changed = inputActions.insertText(result.text, { start: 0, end: draft.length, draftRev: captured.draftRev });
            setNotice(changed ? 'done' : 'changed');
          }
        } catch {
          if (active.current === request) setNotice('network');
        } finally {
          if (active.current === request) {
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
        h('span', { className: 'dsh-po-feedback', role: 'status' }, busy ? t('busy') : notice && statusCodes.has(notice) ? t(notice) : ''),
        h('span', { className: 'dsh-po-feedback', role: 'alert' }, notice && !statusCodes.has(notice) ? t(notice) : ''));
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        for (const [language, dictionary] of Object.entries(copy)) {
          ctx.effect(() => ctx.locale.register(id, language, dictionary));
        }
        const t = ctx.locale.bind(id);
        ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, id, order: 15 }, props =>
          h(PromptOptimizer, { ...props, key: props.sessionId, t, locale: ctx.locale })));
      },
    };
  },
});
