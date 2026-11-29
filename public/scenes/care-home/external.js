(() => {
  'use strict';
  const SESSION_KEY = 'meilu_staff_session';
  const validCode = (value) => ['007', '1971', '0333'].includes(String(value).trim());
  const decodedCode = (data) => data.clues.includes('archive-1971') ? '1971' : data.clues.some((id) => ['night-contract', 'monitor-record', 'journal-3'].includes(id)) ? '007' : data.clues.some((id) => ['letter-333', 'journal-5', 'nurse-warning'].includes(id)) ? '0333' : null;

  function initExternal(doc, host) {
    const game = host.meiluGame;
    if (!game) return;
    const $ = (selector) => doc.querySelector(selector);
    let visit = game.save.visitId;
    let authenticated = false;
    const storageRead = () => { try { return JSON.parse(host.sessionStorage.getItem(SESSION_KEY)); } catch { return null; } };
    const persist = () => { try { if (authenticated) host.sessionStorage.setItem(SESSION_KEY, JSON.stringify({ visit })); else host.sessionStorage.removeItem(SESSION_KEY); } catch { /* Current-page access remains available. */ } };
    const updateEvidence = () => {
      doc.querySelectorAll('[data-evidence]').forEach((button) => {
        const filed = game.save.data.run.evidence.includes(button.dataset.evidence);
        button.classList.toggle('evidence-filed', filed);
        button.setAttribute('data-filed', String(filed));
        if (button.tagName === 'BUTTON') button.setAttribute('aria-pressed', String(filed));
      });
    };
    const collect = (node) => { game.collectEvidence(node.dataset.evidence, node); updateEvidence(); };
    doc.querySelectorAll('button[data-evidence]').forEach((node) => node.addEventListener('click', () => collect(node)));
    $('#folded-reply')?.addEventListener('toggle', (event) => { if (event.target.open) collect(event.target.querySelector('[data-evidence]')); });
    function renderAccess() {
      if (!$('#oa-login')) return;
      $('#oa-login').hidden = authenticated;
      $('#oa-terminal').hidden = !authenticated;
      $('[data-session-indicator]').textContent = authenticated ? '当前特护：0333 · 验证通过' : '访客会话：未验证';
      $('[data-crumb-state]').textContent = authenticated ? '内部值班档案' : '身份验证';
      $('[data-auto-fill]').hidden = !decodedCode(game.save.data);
    }
    function refresh() {
      game.save.refresh?.();
      if (visit !== game.save.visitId) {
        visit = game.save.visitId; authenticated = false; persist();
        if ($('#oa-code')) $('#oa-code').value = '';
        if ($('#folded-reply')) $('#folded-reply').open = false;
      }
      renderAccess(); updateEvidence();
    }
    if ($('#oa-login')) {
      authenticated = storageRead()?.visit === visit;
      $('#oa-login-form').addEventListener('submit', (event) => {
        event.preventDefault();
        if (!validCode($('#oa-code').value)) { $('#oa-login-error').hidden = false; $('#oa-code').setAttribute('aria-invalid', 'true'); $('#oa-code').focus(); return; }
        authenticated = true; persist(); $('#oa-login-error').hidden = true; $('#oa-code').removeAttribute('aria-invalid'); renderAccess();
        $('#oa-terminal-title').setAttribute('tabindex', '-1'); $('#oa-terminal-title').focus();
      });
      $('[data-auto-fill]').addEventListener('click', () => { const code = decodedCode(game.save.data); if (code) { $('#oa-code').value = code; $('#oa-code').focus(); } });
      $('[data-reveal-code]').addEventListener('click', (event) => {
        const visible = $('#oa-code').type === 'password'; $('#oa-code').type = visible ? 'text' : 'password';
        event.currentTarget.textContent = visible ? '隐藏' : '显示'; event.currentTarget.setAttribute('aria-pressed', String(visible)); event.currentTarget.setAttribute('aria-label', visible ? '隐藏工号' : '显示工号');
      });
      $('[data-clear-internal-session]').addEventListener('click', () => { authenticated = false; persist(); renderAccess(); $('#oa-code').value = ''; $('#oa-code').focus(); });
      const tick = () => {
        const now = new Date();
        doc.querySelectorAll('[data-live-date]').forEach((node) => { node.textContent = now.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'long' }); });
        doc.querySelectorAll('[data-live-datetime]').forEach((node) => { node.textContent = now.toLocaleString('zh-CN', { hour12: false }); node.dateTime = now.toISOString(); });
      };
      tick(); host.setInterval(tick, 1000);
    }
    host.addEventListener('storage', refresh); host.addEventListener('focus', refresh); host.addEventListener('meilu:evidence', refresh); refresh();
  }
  if (typeof module === 'object' && module.exports) module.exports = { validCode, decodedCode };
  if (typeof document !== 'undefined') initExternal(document, window);
})();
