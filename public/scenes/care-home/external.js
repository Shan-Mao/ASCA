(() => {
  'use strict';
  const SESSION_KEY = 'meilu_staff_session';
  const validCode = (value) => ['007', '1971', '0333'].includes(String(value).trim());
  const decodedCode = (data) => data.patientRun?.artifacts?.includes('password-fragment') ? '0333' : data.patientRun?.artifacts?.includes('badge-fragment') || data.clues.includes('archive-1971') ? '1971' : data.clues.some((id) => ['night-contract', 'monitor-record', 'journal-3'].includes(id)) ? '007' : data.clues.some((id) => ['letter-333', 'journal-5', 'nurse-warning'].includes(id)) ? '0333' : null;

  function initExternal(doc, host) {
    const game = host.meiluGame;
    if (!game) return;
    const $ = (selector) => doc.querySelector(selector);
    let visit = game.save.visitId;
    let authenticated = false;
    const eligible = () => game.role === 'nurse' && game.save.data.enrolled === true;
    const storageRead = () => { try { return JSON.parse(host.sessionStorage.getItem(SESSION_KEY)); } catch { return null; } };
    const persist = () => { try { if (authenticated && eligible()) host.sessionStorage.setItem(SESSION_KEY, JSON.stringify({ visit, role: 'nurse' })); else host.sessionStorage.removeItem(SESSION_KEY); } catch { /* Current-page access remains available. */ } };
    const updateEvidence = () => {
      doc.querySelectorAll('[data-evidence]').forEach((button) => {
        const filed = game.save.data.run.evidence.includes(button.dataset.evidence);
        button.classList.toggle('evidence-filed', filed);
        button.setAttribute('data-filed', String(filed));
        if (button.tagName === 'BUTTON') {
          button.setAttribute('aria-pressed', String(filed));
          if (button.dataset.filedLabel) {
            button.dataset.evidenceLabel ??= button.textContent;
            button.textContent = filed ? button.dataset.filedLabel : button.dataset.evidenceLabel;
          }
        }
      });
    };
    const collect = (node) => {
      if (!node || node.dataset.evidence.startsWith('staff-') && (!eligible() || !authenticated)) return false;
      game.collectEvidence(node.dataset.evidence, node); updateEvidence();
      return true;
    };
    doc.querySelectorAll('button[data-evidence]').forEach((node) => node.addEventListener('click', () => collect(node)));
    $('#folded-reply')?.addEventListener('toggle', (event) => { if (event.target.open) collect(event.target.querySelector('[data-evidence]')); });
    function renderAccess() {
      if (!$('#oa-login')) return;
      const allowed = eligible();
      if (!allowed) authenticated = false;
      $('#oa-login').hidden = authenticated;
      $('#oa-terminal').hidden = !authenticated;
      $('[data-session-indicator]').textContent = authenticated ? '新任夜班特护 · 已入职 · 验证通过' : allowed ? '新任夜班特护 · 待核验交接口令' : '访客视角 · 无员工值班权限';
      $('[data-crumb-state]').textContent = authenticated ? '内部值班档案' : '身份验证';
      $('[data-auto-fill]').hidden = !allowed || !decodedCode(game.save.data);
      const error = $('#oa-login-error');
      if (!allowed && error) { error.hidden = false; error.textContent = '仅已入职的新任特护可使用终端。请从顶部切换职工视角，前往临床招聘登记；工号不能替代应聘。'; }
      const state = game.save.data.patientRun;
      const patient = $('[data-patient-status]') || $('#nurse-patient-record');
      if (patient) patient.textContent = `0333 室：临时试住访客 · ${state.snapshot.status} · ${game.save.data.booked ? '已提交预约' : '未提交预约'}。前任陈小雨列入历史滞留档，非今晚值班者。`;
    }
    function refresh() {
      game.save.refresh?.();
      if (visit !== game.save.visitId || !eligible()) {
        visit = game.save.visitId; authenticated = false; persist();
        if ($('#oa-code')) $('#oa-code').value = '';
        if ($('#folded-reply')) $('#folded-reply').open = false;
      }
      if (eligible() && game.save.data.patientRun.artifacts.length) { authenticated = true; persist(); }
      renderAccess(); updateEvidence();
    }
    if ($('#oa-login')) {
      const session = storageRead();
      authenticated = eligible() && session?.visit === visit && session.role === 'nurse';
      $('#oa-login-form').addEventListener('submit', (event) => {
        event.preventDefault();
        if (!eligible()) { renderAccess(); return; }
        if (!validCode($('#oa-code').value)) { $('#oa-login-error').hidden = false; $('#oa-code').setAttribute('aria-invalid', 'true'); return; }
        authenticated = true; persist(); $('#oa-login-error').hidden = true; $('#oa-code').removeAttribute('aria-invalid'); renderAccess();
        $('#oa-terminal-title').setAttribute('tabindex', '-1'); $('#oa-terminal-title').focus();
      });
      $('[data-auto-fill]').addEventListener('click', () => { const code = eligible() && decodedCode(game.save.data); if (code) { $('#oa-code').value = code; $('#oa-code').focus(); } });
      $('[data-reveal-code]').addEventListener('click', (event) => {
        const visible = $('#oa-code').type === 'password'; $('#oa-code').type = visible ? 'text' : 'password';
        event.currentTarget.textContent = visible ? '隐藏' : '显示'; event.currentTarget.setAttribute('aria-pressed', String(visible));
      });
      $('[data-clear-internal-session]').addEventListener('click', () => { authenticated = false; persist(); renderAccess(); $('#oa-code').value = ''; $('#oa-code').focus(); });
      const tick = () => {
        const now = new Date();
        doc.querySelectorAll('[data-live-date]').forEach((node) => { node.textContent = now.toLocaleDateString('zh-CN'); });
        doc.querySelectorAll('[data-live-datetime]').forEach((node) => { node.textContent = now.toLocaleString('zh-CN', { hour12: false }); node.dateTime = now.toISOString(); });
      };
      tick(); host.setInterval(tick, 1000);
    }
    ['storage', 'focus', 'meilu:evidence', 'meilu:role'].forEach((type) => host.addEventListener(type, refresh));
    refresh();
  }
  if (typeof module === 'object' && module.exports) module.exports = { validCode, decodedCode, initExternal };
  if (typeof document !== 'undefined') initExternal(document, window);
})();
