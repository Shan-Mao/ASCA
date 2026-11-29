const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../public/scenes/care-home');
let code = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
function replace(oldText, newText) {
  if (!code.includes(oldText)) throw new Error(`Missing target: ${oldText.slice(0, 100)}`);
  code = code.replace(oldText, newText);
}
replace('      this.body = document.body;', `      this.body = document.body;
      this.page = this.body.dataset.page || 'home';
      this.tutorialMode = new URLSearchParams(window.location.search).get('mode') === 'tutorial';`);
replace('      this.save = new SaveManager(storage);', `      this.save = new SharedSaveManager(storage);`);
replace('      this.sound = new SoundEngine((on, unavailable) => this.renderSound(on, unavailable));', `      this.sound = new SoundEngine((on, unavailable) => this.renderSound(on, unavailable));
      this.audioPreference = readAudioPreference();`);
replace("this.$(selector).innerHTML]);", "this.$(selector)?.innerHTML]).filter(([, html]) => html !== undefined);");
replace('      this.renderSound(false);', `      this.renderSound(false);
      this.restoreMessages();
      this.bindSharedState();
      this.prepareNight();
      this.syncAudioPreference();`);
replace('      if (this.state.ending) this.startCinema(this.state.ending);', "      if (this.state.ending && this.page === 'night') this.startCinema(this.state.ending);");
replace("      else if (this.state.stage === 6) this.scrollTo('#epilogue');", "      else if (this.state.stage === 6 && this.page === 'night') this.scrollTo('#epilogue');");
replace("    scrollTo(selector) { this.$(selector)?.scrollIntoView({ behavior: this.reduced.matches ? 'instant' : 'smooth', block: 'start' }); }", `    href(path) { return (['home', 'chat'].includes(this.page) || !this.page ? './' : '../') + path; }

    scrollTo(selector) {
      const node = this.$(selector);
      if (node) { node.scrollIntoView({ behavior: this.reduced.matches ? 'instant' : 'smooth', block: 'start' }); return; }
      const routes = { '#main': 'index.html', '#theatre': 'index.html#theatre', '#search-archive': 'index.html#search-archive', '#about-hospital': 'pages/about.html', '#journal-desk': 'pages/about.html#journal-desk', '#cases': 'pages/letters.html', '#first-night-note': 'pages/letters.html', '#observation': 'pages/night.html', '#epilogue': 'pages/night.html' };
      if (routes[selector]) window.open(this.href(routes[selector]), '_blank', 'noopener');
    }`);
replace("document.querySelectorAll('[data-sound-toggle]').forEach((button) => button.addEventListener('click', () => this.sound.toggle()));", `document.querySelectorAll('[data-sound-toggle]').forEach((button) => button.addEventListener('click', () => this.toggleSharedAudio()));`);
// Binding is component-scoped: absent channel elements do not attach handlers.
code = code.replace(/this\.\$\(([^\n]*?)\)\.addEventListener\(/g, (_, selector) => `this.$(${selector})?.addEventListener(`);
code = code.replace(/\bhold\.addEventListener\(/g, 'hold?.addEventListener(');
replace("      this.$('#start-tutorial')?.addEventListener('click', () => this.startRound());", `      document.querySelectorAll('[data-gate]').forEach((link) => link.addEventListener('click', (event) => {
        const ready = link.dataset.gate === 'tutorial'
          ? this.state.firstNightReady || this.save.data.run.tutorialComplete || this.state.stage === 2
          : this.state.investigationReady && this.save.data.run.tutorialComplete;
        if (!ready) { event.preventDefault(); this.notice('请先完成本页列出的调查与交班条件，再进入夜间病区。'); }
      }));
      this.$('#night-begin')?.addEventListener('click', () => this.startRound());
      document.querySelectorAll('[data-close-page]').forEach((button) => button.addEventListener('click', () => {
        window.close();
        setTimeout(() => window.location.assign(this.href('index.html')), 180);
      }));`);
replace("      this.$('#second-night-enter')?.addEventListener('click', () => {\n        if (this.advance(4)) { this.scrollTo('#observation'); this.notice('B 区夜间记录已接通。04:29，排班表上只有王护士。'); }\n      });", '');
replace("      this.$('.nutrition-card')?.addEventListener('toggle', (event) => { if (event.target.open) this.collect('nutrition-record', true, event.target.querySelector('summary')); });", `      this.$('.nutrition-card')?.addEventListener('toggle', (event) => { if (event.target.open && this.state.stage >= 1) this.collect('nutrition-record', true, event.target.querySelector('summary')); });
      this.$('.nutrition-card')?.addEventListener('click', (event) => { if (event.target.closest('[data-collect-nutrition]')) this.collect('nutrition-record', true, event.target); });`);
replace("      icon.src = './assets/new/clue-letter.svg';", "      icon.src = this.href('assets/new/clue-letter.svg');");
replace('      if (!this.save.collect(id)) return false;', `      if (this.page && this.state.stage < 1 && id !== 'extra-chair') {
        if (notify) this.notice('深度记录尚未开放。请先返回首页，打开玫瑰藤架下的花园灯。');
        return false;
      }
      if (!this.save.collect(id)) return false;`);
replace('    renderJournal(collect = true) {', "    renderJournal(collect = true) {\n      if (!this.$('#journal-desk')) return;");
replace('    appendMessage(text, visitor = false) {', `    appendMessage(text, visitor = false, restored = false) {
      if (!restored) this.save.addMessage?.(text, visitor);`);
replace('      this.$(\'#start-tutorial\').disabled = !this.state.firstNightReady;', "      this.setGate('#start-tutorial', this.state.firstNightReady);");
replace("        this.$('#second-night-enter').disabled = !this.state.investigationReady;", "        this.setGate('#second-night-enter', this.state.investigationReady);");
replace('      if (this.state.stage === 6) this.renderEndingChoices();', "      if (this.state.stage === 6 && this.$('#epilogue')) this.renderEndingChoices();");
replace("      this.body.dataset.night = String(this.state.night);", "      const night = this.page ? this.page === 'night' : this.state.night;\n      this.body.dataset.night = String(night);");
replace("      this.show('#cases', stage >= 1);", "      this.show('#cases', true);\n      this.show('#letters-access-note', stage < 1);");
replace("      if (stage === 2 && this.suspendedRound) this.$('#start-tutorial').disabled = false;", "      if (stage === 2 && this.suspendedRound) this.setGate('#start-tutorial', true);");
replace("      this.$('#descent').classList.toggle('is-active', activeRound || stage === 6 && this.round?.phase === 'complete' && !this.state.ending);", "      this.$('#descent')?.classList.toggle('is-active', activeRound || stage === 6 && this.round?.phase === 'complete' && !this.state.ending);");
replace("      this.$('meta[name=\"theme-color\"]').content = this.state.night ? '#0b0f0e' : '#f7f8f5';", "      this.$('meta[name=\"theme-color\"]').content = night ? '#0b0f0e' : '#f7f8f5';");
replace('      this.sound.setStage(stage);', "      this.sound.setStage(this.page ? this.page === 'night' ? 4 : 0 : stage);");
replace("      document.title = `梅麓：04:33 | ${stage === 6 ? '天亮前的抉择' : this.state.night ? 'B 区夜间值守' : '梅麓疗养院'}`;", "      const channels = { home: '梅麓疗养院', care: '日常照护与营养膳食', about: '关于梅麓 · 院史与招聘', letters: '家属来信与档案室', night: this.tutorialMode ? '02:00 首次交班' : 'B 区夜间值守' };\n      document.title = `梅麓：04:33 | ${channels[this.page] || '梅麓疗养院'}`;");
replace("      this.renderJournal(false);\n      this.checkEvidence();", `      this.shifts.forEach((node) => {
        if (node.dataset.clue && stage >= 3) { node.tabIndex = 0; node.setAttribute('role', 'button'); node.setAttribute('aria-label', '抄录：' + node.textContent); }
        if (stage < 3) { node.textContent = node.dataset.calm; node.classList.remove('is-shifted'); }
      });
      this.show('#day-two-note', stage >= 3);
      this.renderJournal(false);
      this.checkEvidence();`);
const startScroll = code.indexOf('    onScroll() {');
const endScroll = code.indexOf('\n    openCamera(id)', startScroll);
code = code.slice(0, startScroll) + `    onScroll() {
      const range = Math.max(1, this.root.scrollHeight - innerHeight);
      const bar = this.$('.reading-progress span');
      if (bar) bar.style.transform = \`scaleX(\${clamp(scrollY / range)})\`;
    }
` + code.slice(endScroll);
replace('    updateCameras() {', "    updateCameras() {\n      if (!this.$('#start-round')) return;");
replace('    startRound(retry = false) {', `    startRound(retry = false) {
      if (this.page && this.page !== 'night') {
        this.scrollTo(this.state.stage <= 2 ? '#first-night-note' : '#observation');
        return;
      }`);
replace("        this.$('#morning-note').setAttribute('tabindex', '-1');\n        this.$('#morning-note').focus({ preventScroll: true });", `        this.$('#morning-note')?.setAttribute('tabindex', '-1');
        this.$('#morning-note')?.focus({ preventScroll: true });
        if (this.page === 'night') {
          this.show('#night-entry');
          this.show('#night-return');
          this.show('#night-begin', false);
          this.text('#night-access-status', '02:00 首次交班已完成。门缝纸条：明日调查 1971 档案与陈护士日志。第 2 日来信已移交；返回日间继续调查。');
          this.scrollTo('#night-entry');
        }`);
replace('    renderEndingChoices() {', "    renderEndingChoices() {\n      if (!this.$('#ending-choice-group')) return;");
replace("        this.$('#hero-title').innerHTML = '把日子，<br>永远留在这里。';", "        if (this.$('#hero-title')) this.$('#hero-title').innerHTML = '把日子，<br>永远留在这里。';");
replace("      const target = this.$(id === 'A' ? '#hero-title' : '#epilogue');", "      const target = this.$(id === 'A' ? '#hero-title' : '#epilogue') || this.$('#epilogue');");
replace("      window.location.replace('../../index.html');", "      window.location.replace(this.page ? this.href('../../index.html') : '../../index.html');");
replace("        window.location.replace(window.location.pathname + window.location.search);", "        window.location.replace(this.page ? this.href('index.html') : window.location.pathname + window.location.search);");
// Reset can also execute with storage disabled on any channel.
code = code.replace(/this\.\$\('(#[^']+|\.allclear)'\)\.(removeAttribute|setAttribute|classList|replaceChildren)/g, "this.$('$1')?.$2");
replace("      this.$('#archive-trigger').disabled = true;", "      if (this.$('#archive-trigger')) this.$('#archive-trigger').disabled = true;");
// All service navigation is a genuine page link; it never embeds the notebook's evidence list.
const deskStart = code.indexOf('      if (this.state.ending) choice(', code.indexOf('    renderDesk()'));
const deskEnd = code.indexOf('      this.renderMeta();', deskStart);
code = code.slice(0, deskStart) + `      const link = (label, path) => {
        const anchor = document.createElement('a');
        anchor.textContent = label;
        anchor.href = this.href(path);
        anchor.target = '_blank';
        anchor.rel = 'noopener';
        choices.append(anchor);
      };
      if (this.state.ending) choice('清除访客缓存（重置本局）', () => this.newVisit());
      else {
        link('查询院内公开记录', 'index.html#search-archive');
        link('查阅院史与交接日志', 'pages/about.html');
        link('阅读家属来信', 'pages/letters.html');
        if (this.page === 'night' && [2, 5].includes(this.state.stage) && this.suspendedRound) choice('重新签收本轮值守', () => this.startRound(true));
        if (this.state.stage <= 2 && this.state.firstNightReady) link('签收 02:00 首次巡视记录', 'pages/night.html?mode=tutorial');
        if (this.state.stage >= 3 && this.state.investigationReady) link('接通 B 区夜间监控', 'pages/night.html');
      }
` + code.slice(deskEnd);
// Extra methods attach shared-state refresh and page entry rules to the existing controller.
const methods = `
    setGate(selector, ready) {
      const link = this.$(selector);
      if (!link) return;
      link.disabled = !ready;
      link.setAttribute('aria-disabled', String(!ready));
      link.classList.toggle('is-locked', !ready);
    }

    restoreMessages() {
      const log = this.$('#desk-messages');
      if (!log) return;
      log.replaceChildren();
      (this.save.data.messages || []).forEach((message) => this.appendMessage(message.text, message.visitor, true));
      this.messageSignature = JSON.stringify(this.save.data.messages || []);
    }

    bindSharedState() {
      const refresh = () => this.refreshSharedState();
      window.addEventListener('storage', (event) => {
        if (event.key === AUDIO_KEY) { this.audioPreference = readAudioPreference(); this.syncAudioPreference(); }
        else if (!event.key || event.key.startsWith(SaveManager.KEY)) refresh();
      });
      window.addEventListener('focus', () => { refresh(); this.syncAudioPreference(); });
      window.addEventListener('pageshow', refresh);
      document.addEventListener('visibilitychange', () => this.syncAudioPreference());
      const unlock = () => { if (this.audioPreference.enabled) this.syncAudioPreference(true); };
      document.addEventListener('pointerdown', unlock, { passive: true });
      document.addEventListener('keydown', unlock);
    }

    refreshSharedState() {
      const result = this.save.refresh?.();
      if (!result?.changed && !result?.reset) return;
      const oldStage = this.state.stage;
      if (result.reset || this.save.data.run.stage !== oldStage || this.save.data.run.ending !== this.state.ending) {
        this.cancelHolds();
        this.pauseRound();
        clearTimeout(this.frame);
        this.round = null;
        this.isolateRound(false);
        this.body.classList.remove('round-active', 'round-complete', 'round-paused', 'has-died', 'caught-on', 'jump-flash');
        if (this.qte) clearInterval(this.qte.timer);
        this.qte = null;
        this.clearClueFlights();
      }
      if (result.reset) {
        this.cancelCinema();
        this.chatTimers.forEach((timer) => clearTimeout(timer));
        this.chatTimers.clear();
        this.pendingWarning = false;
        this.body.classList.remove('ending-day', 'permanent-stay');
        delete this.body.dataset.ending;
        document.querySelectorAll('[data-letter-card]').forEach((card) => {
          card.classList.remove('revealed');
          card.querySelector('.case-hidden')?.setAttribute('aria-hidden', 'true');
          const button = card.querySelector('[data-letter]');
          button.textContent = '长按 1.2 秒，显影夹层';
          button.setAttribute('aria-pressed', 'false');
        });
        this.lit = false;
        this.$('#theatre-plate')?.classList.remove('lit', 'lamp-fault');
        this.$('#theatre-lamp')?.setAttribute('aria-pressed', 'false');
        this.text('#theatre-lamp span:not(.dot)', '打开花园灯');
        this.journalPage = 1;
      }
      this.state = new GameState(this.save);
      if (!this.round) this.suspendedRound = [2, 5].includes(this.state.stage);
      this.restoreClues();
      this.renderStage();
      this.renderDesk();
      const messages = JSON.stringify(this.save.data.messages || []);
      if (messages !== this.messageSignature) this.restoreMessages();
      if (this.page === 'night') this.prepareNight(false);
    }

    prepareNight(enter = true) {
      if (this.page !== 'night') return;
      if (enter && !this.tutorialMode && this.state.stage === 3 && this.state.investigationReady) this.advance(4);
      const stage = this.state.stage;
      const tutorial = this.tutorialMode && [1, 2].includes(stage) && this.state.firstNightReady;
      const final = !this.tutorialMode && [4, 5].includes(stage);
      this.show('#night-entry', stage < 4 || this.tutorialMode || this.suspendedRound);
      this.show('#night-begin', tutorial || final && stage === 5);
      this.show('#night-return', this.save.data.run.tutorialComplete);
      this.text('#night-access-status', this.tutorialMode
        ? this.save.data.run.tutorialComplete ? '首次交班已完成。门缝纸条：明日调查 1971 档案与陈护士日志。第 2 日已开放，请返回日间来信频道。' : tutorial ? '02:00 首次值守。绿灯按住前进；红灯前松手，保持静止。准备好后签收交班。' : '交班尚未开放。请先打开首页花园灯，显影前三封来信，并向护理值班台咨询一次。'
        : stage >= 4 ? '04:29 监控室已接通。核对四路画面，CAM 04 请在 2.5 秒内回避视线。' : 'B 区夜间监控室尚未开放。请先完成首次交班，再核验六封来信、五页日志、1971 卷宗和王护士的私信。');
      this.text('#night-begin', tutorial ? '签收 02:00 首次交班 · 开始教学巡房' : '继续 04:33 夜间查房');
      if (this.tutorialMode && stage >= 3) this.show('#observation', false);
    }

    async toggleSharedAudio() {
      const enabled = !this.audioPreference.enabled;
      this.audioPreference = { enabled, updatedAt: Date.now() };
      try { window.localStorage.setItem(AUDIO_KEY, JSON.stringify(this.audioPreference)); } catch { /* current page remains usable */ }
      if (enabled) {
        if (!this.sound.enabled) await this.sound.toggle();
        else await this.sound.resume();
      } else {
        if (this.sound.enabled) await this.sound.toggle();
        this.renderSound(false);
      }
    }

    syncAudioPreference(gesture = false) {
      if (!this.audioPreference.enabled) {
        if (this.sound.enabled) { this.sound.enabled = false; this.sound.suspend(); }
        this.renderSound(false);
        return;
      }
      this.renderSound(true);
      if (document.hidden || this.round?.paused) { this.sound.suspend(); return; }
      if (!this.sound.enabled && !this.sound.busy) {
        // Autoplay may be blocked in a new tab; retry inside the next user gesture.
        this.sound.toggle().then(() => { if (!this.sound.enabled) this.renderSound(true); });
      } else if (gesture || this.sound.context?.state === 'suspended') this.sound.resume();
    }
`;
replace('\n    newVisit() {', methods + '\n    newVisit() {');
// No game controller is created by the compatibility entry or in the anonymous chat.
const footer = `  const shared = typeof module === 'object' && module.exports ? require('./shared-state.js') : window.MeiluSharedState;
  const SharedSaveManager = shared.createSharedSaveManager(SaveManager);
  const AUDIO_KEY = 'meilu_audio_settings';
  function readAudioPreference() {
    try { const value = JSON.parse(window.localStorage.getItem(AUDIO_KEY)); return { enabled: value?.enabled === true, updatedAt: Number(value?.updatedAt) || 0 }; }
    catch { return { enabled: false, updatedAt: 0 }; }
  }
  const api = { SaveManager, SharedSaveManager, GameState, RoundEngine, SoundEngine, CLUES, ENDING_CLUES, ENDINGS, EndingSequence, MeiluGame, sampleClueFlight, CLUE_FLIGHT_DURATION };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.MeiluCore = api;
  if (typeof document !== 'undefined' && document.body?.dataset.page) {
    if (document.body.dataset.page === 'chat') {
      let storage = null;
      try { storage = window.localStorage; } catch { /* blocked storage */ }
      const save = new SharedSaveManager(storage);
      const update = () => {
        save.refresh();
        const count = document.getElementById('chat-clue-count');
        const status = document.getElementById('chat-visitor-status');
        if (count) count.textContent = save.data.clues.length + '/18';
        if (status) status.textContent = save.data.run.tutorialComplete ? '第 2 日调查已开放' : save.data.clues.includes('extra-chair') ? '花园异常已记录 · 来信阅览开放' : '等待进入梅麓官网';
      };
      window.addEventListener('storage', (event) => { if (!event.key || event.key.startsWith(SaveManager.KEY)) update(); });
      window.addEventListener('focus', update);
      update();
    } else {
      const mount = document.getElementById('game-ui');
      if (mount && window.MeiluSharedUI) {
        const prefix = document.body.dataset.page === 'home' ? './' : '../';
        mount.innerHTML = window.MeiluSharedUI.replaceAll('./assets/', prefix + 'assets/');
      }
      window.meiluGame = new MeiluGame();
    }
  }
})();
`;
code = code.slice(0, code.indexOf("  if (typeof module === 'object' && module.exports) {", code.indexOf('  class MeiluGame'))) + footer;
fs.writeFileSync(path.join(root, 'game-core.js'), code);
fs.writeFileSync(path.join(root, 'app.js'), `// Compatibility entry for existing integrations; all shared gameplay lives in game-core.js.\nif (typeof module === 'object' && module.exports) module.exports = require('./game-core.js');\n`);
console.log('Created game-core.js and retained app.js as the compatibility entry.');
