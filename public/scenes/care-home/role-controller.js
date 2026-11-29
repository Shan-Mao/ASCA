(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./role-state.js'));
  else root.MeiluRoleController = factory(root.MeiluRoles);
}(typeof window !== 'undefined' ? window : globalThis, function (roles) {
  'use strict';
  return {
    canWork() { return this.role === 'nurse' && this.save.data.enrolled === true; },
    rolePath(path, role = this.role) {
      const [url, hash] = path.split('#');
      if (/[?&]role=/.test(url)) return path;
      return `${url}${url.includes('?') ? '&' : '?'}role=${role}${hash ? '#' + hash : ''}`;
    },
    rememberRole(role) {
      if (!['patient', 'nurse'].includes(role) || role === 'nurse' && !this.save.data.enrolled) return false;
      this.save.data.roleChoice = { role, clock: Math.max(Date.now(), this.save.data.roleChoice.clock + 1), writer: this.save._writer || 'current' };
      this.save.persist();
      return true;
    },
    mountPerspective() {
      let bar = this.$('.utility .header-width');
      if (!bar) {
        const utility = document.createElement('div');
        utility.className = 'utility role-utility';
        bar = document.createElement('div'); bar.className = 'header-width';
        utility.append(bar); this.body.prepend(utility);
      }
      if (!this.$('#current-perspective')) {
        const controls = document.createElement('div'); controls.className = 'role-controls';
        controls.innerHTML = '<span id="current-perspective" role="status" aria-live="polite"></span><button id="switch-perspective" type="button"></button><a id="perspective-night" target="_blank" rel="noopener"></a>';
        bar.append(controls);
        this.$('#switch-perspective').addEventListener('click', () => this.switchPerspective());
      }
      if (this.requestedRole === this.role) this.rememberRole(this.role);
      this.renderPerspective();
    },
    renderPerspective() {
      const nurse = this.canWork();
      this.body.dataset.perspective = nurse ? 'nurse' : 'patient';
      const unlocked = roles.hasRelayAccess(this.save.data);
      this.text('#current-perspective', nurse ? '夜班特护 · 陈念 / N-0433 · 上岗第一夜' : '访客 / 患者 · 林默 / 0333 室');
      this.text('#switch-perspective', nurse ? '回看林默的 0333 记录' : '凭交接通行卡接续陈念的夜班');
      this.show('#switch-perspective', unlocked);
      this.$('#switch-perspective')?.setAttribute('aria-hidden', String(!unlocked));
      const night = this.$('#perspective-night');
      if (night) {
        night.href = this.href(`pages/night.html?role=${nurse ? 'nurse' : 'patient'}`);
        night.textContent = nurse ? '进入 B 区夜班' : '进入 0333 试住夜间';
      }
      document.querySelectorAll('a[href]').forEach((link) => {
        const href = link.getAttribute('href');
        if (href && /^(?:\.\.?\/)*(?:pages\/)?(?:index|care|about|letters|archive|night|staff)\.html/.test(href) && !/[?&]role=/.test(href)) link.setAttribute('href', this.rolePath(href));
      });
      this.text('#nurse-patient-record', `0333 室：林默 · ${this.save.data.patientRun.snapshot.status}${this.save.data.booked ? ' · 预约已提交' : ' · 未提交预约'}。陈念正在寻找被洗去记忆的姐姐陈小雨；姐姐另列历史滞留档。`);
      this.renderRelay();
    },
    switchPerspective(target = this.role === 'nurse' ? 'patient' : 'nurse') {
      this.save.refresh?.();
      if (target === 'nurse' && !this.save.data.enrolled) {
        if (roles.hasRelayAccess(this.save.data)) return this.enterNurseRelay();
        this.notice('还没有收到交接人的通行凭据。留意 0333 门缝，或显影 LETTER 207 后回聊天室看看匿名访客 03。');
        return false;
      }
      if (!['patient', 'nurse'].includes(target)) return false;
      this.stopNightActivity(); this.rememberRole(target);
      window.dispatchEvent(new CustomEvent('meilu:role', { detail: { role: target } }));
      const url = new URL(window.location.href); url.searchParams.set('role', target); url.searchParams.delete('mode');
      window.location.assign(url.href);
      return true;
    },
    enrollNurse() { return this.enterNurseRelay(this.$('#relay-code')?.value); },
    enterNurseRelay(code = null) {
      this.save.refresh?.();
      const allowed = code === null ? roles.hasRelayAccess(this.save.data) : roles.canUseRelayCode(this.save.data, code);
      if (!allowed) {
        this.text('#relay-code-status', '通行凭据未核验。请查看交接卡，或显影 LETTER 207 后回聊天室接收匿名访客 03 的私信。');
        this.$('#relay-code')?.setAttribute('aria-invalid', 'true');
        return false;
      }
      this.$('#relay-code')?.removeAttribute('aria-invalid');
      this.stopNightActivity();
      this.save.data.enrolled = true;
      this.rememberRole('nurse');
      this.save.collect('night-contract', 'nurse');
      window.dispatchEvent(new CustomEvent('meilu:role', { detail: { role: 'nurse' } }));
      window.location.assign(this.href('pages/night.html?role=nurse#night-entry'));
      return true;
    },
    receiveNightPass() {
      if (this.role !== 'patient' || !this.save.data.patientRun.entered) return false;
      const artifacts = this.save.data.patientRun.artifacts;
      if (artifacts.includes('night-pass')) return false;
      artifacts.push('night-pass'); this.save.persist();
      this.renderPerspective();
      return true;
    },
    renderRelay() {
      const data = this.save.data;
      const card = data.patientRun.artifacts.includes('night-pass');
      const ending = this.role === 'patient' ? data.patientRun.ending : null;
      this.show('#patient-handoff', this.role === 'patient' && card);
      const passButton = this.$('#patient-relay');
      if (passButton) passButton.disabled = Boolean(this.patientRoom && !this.patientRoom.paused && ['warning', 'red'].includes(this.patientRoom.phase));
      const ready = ['A', 'B'].includes(ending);
      const cinemaOpen = this.$('#ending-cinema')?.open;
      this.show('#ending-relay', ready && !cinemaOpen);
      this.show('#cinema-relay', ready && this.cinemaFinished === true);
      if (!ready) return;
      const label = ending === 'A' ? '接管夜班特护 · 陈念视角，查清 0333 室与姐姐的下落 →' : '使用通行码 N-0433 潜入招聘内网，切换至“陈念视角”重返梅麓 →';
      const copy = ending === 'A' ? '监控雪花吞没了清晨。B 区值班室里，陈念盯着 0333 室中呆坐的林默。他没能走出去；姐姐陈小雨也曾这样坐着。她把 N-0433 工号卡压在键盘旁，重新调出了供体准备室的记录。' : '白昼里，林默摊开掌心：陈念从门缝塞出的 N-0433 工号卡还在。背面的红字指向招聘内网。那一夜尚未结束，陈念仍在 B 区寻找姐姐陈小雨与失联的 @林间听风。';
      ['#ending-relay', '#cinema-relay'].forEach((selector) => {
        const section = this.$(selector);
        if (!section) return;
        section.dataset.relayEnding = ending;
        const text = section.querySelector('[data-relay-copy]'); if (text) text.textContent = copy;
        const button = section.querySelector('[data-relay-nurse]'); if (button) button.textContent = label;
      });
    },
    bindRelay() {
      this.$('#relay-code-form')?.addEventListener('submit', (event) => {
        event.preventDefault(); this.enterNurseRelay(this.$('#relay-code')?.value || '');
      });
      document.querySelectorAll('[data-relay-nurse]').forEach((button) => button.addEventListener('click', () => this.enterNurseRelay()));
    },
    nightToken() { return `${this.save.visitId}|${this.role}|${this.generation || 0}`; },
    tokenValid(token) { return token === this.nightToken() && (this.role !== 'nurse' || this.canWork()); },
    stopNightActivity() {
      this.generation = (this.generation || 0) + 1;
      [this.patientFrame, this.frame, this.jumpTimer, this.nurseTimer, this.noticeTimer].forEach(clearTimeout);
      if (this.qte) clearInterval(this.qte.timer);
      this.qte = null; this.patientRoom?.stop(); this.patientRoom = null; this.round = null;
      this.patientPointer = null; this.patientPointerPosition = null;
      this.keys?.clear(); this.pointerHeld = false; this.holdPointerId = null;
      this.cancelHolds(); this.cancelCinema(); this.sound.suspend(); this.isolateRound(false);
      this.body.classList.remove('round-active', 'patient-active', 'qte-on', 'round-paused');
    },
    bindPatientRoom() {
      this.$('#patient-begin')?.addEventListener('click', () => this.startPatientRoom());
      this.$('#patient-inspect-door')?.addEventListener('click', (event) => this.inspectPatient('badge-fragment', event.currentTarget));
      this.$('#patient-inspect-bed')?.addEventListener('click', (event) => this.inspectPatient('password-fragment', event.currentTarget));
      this.$('#patient-pause')?.addEventListener('click', () => this.pausePatientRoom());
      this.$('#patient-resume')?.addEventListener('click', () => this.resumePatientRoom());
      this.$('#patient-exit-room')?.addEventListener('click', () => {
        if (this.role !== 'patient' || !this.save.data.patientRun.survived) return;
        const id = this.save.data.booked ? 'A' : 'B';
        this.publishPatient(id === 'A' ? '预约归档，安神饮已送入 0333' : '已推门逃往南侧玫瑰藤架', 'complete');
        this.chooseEnding(id);
      });
      const hold = this.$('#patient-hold');
      hold?.addEventListener('pointerdown', (event) => {
        if (event.button !== 0 || this.patientPointer != null || !this.patientActive()) return;
        event.preventDefault(); this.patientPointer = event.pointerId; hold.setPointerCapture?.(event.pointerId);
        this.patientRoom.input('hold', performance.now());
      });
      const release = (event) => {
        if (this.patientPointer == null || event.pointerId !== this.patientPointer) return;
        this.patientPointer = null; this.patientRoom?.input('release', performance.now());
      };
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) => hold?.addEventListener(type, release));
      window.addEventListener('pointerup', release);
      hold?.addEventListener('contextmenu', (event) => event.preventDefault());
      document.addEventListener('keydown', (event) => {
        if (!this.patientActive() || event.target.closest?.('dialog, input, textarea')) return;
        if (event.code === 'Space' && !event.target.closest?.('#patient-pause, #patient-inspect-door, #patient-inspect-bed')) {
          event.preventDefault(); this.patientRoom.input('hold', performance.now());
        } else if (event.key === 'Escape') { event.preventDefault(); this.pausePatientRoom(); }
        else if (/^Arrow|^Page|^Home$|^End$/.test(event.code)) this.patientRoom.input('move', performance.now());
      });
      document.addEventListener('keyup', (event) => {
        if (event.code === 'Space' && this.patientRoom && this.patientPointer == null) this.patientRoom.input('release', performance.now());
      });
      window.addEventListener('pointermove', (event) => {
        if (!this.patientActive() || event.pointerType !== 'mouse') return;
        const prior = this.patientPointerPosition;
        if (prior && Math.hypot(event.clientX - prior.x, event.clientY - prior.y) > 24) this.patientRoom.input('move', performance.now());
        if (!prior || this.patientRoom.phase !== 'red') this.patientPointerPosition = { x: event.clientX, y: event.clientY };
      });
      ['wheel', 'touchmove'].forEach((type) => window.addEventListener(type, () => { if (this.patientActive()) this.patientRoom.input('move', performance.now()); }, { passive: true }));
    },
    patientActive() { return this.role === 'patient' && this.patientRoom && !this.patientRoom.paused && ['safe', 'warning', 'red'].includes(this.patientRoom.phase); },
    publishPatient(status, phase) {
      const previous = this.save.data.patientRun.snapshot;
      this.save.data.patientRun.snapshot = { status, phase, clock: Math.max(Date.now(), previous.clock + 1), writer: this.save._writer || 'patient' };
      this.save.persist(); this.renderPerspective();
    },
    startPatientRoom() {
      if (this.role !== 'patient' || this.page !== 'night') return false;
      this.save.refresh?.();
      if (this.save.data.patientRun.ending) return false;
      if (this.patientRoom?.paused) { this.resumePatientRoom(); return true; }
      if (this.patientActive()) return false;
      const token = this.nightToken();
      this.save.data.patientRun.entered = true;
      this.patientRoom = new roles.PatientRoomEngine({
        onPhase: (phase) => {
          if (!this.tokenValid(token)) return;
          const status = { safe: '在 0333 室内查看门缝与床底', warning: '皮鞋声接近，准备屏息', red: '门把手转动，正在屏息躲避', complete: '已成功躲过门外巡房', dead: '被门外巡视者发现' }[phase];
          if (status) this.publishPatient(status, phase);
          this.patientPointerPosition = null;
          if (phase === 'warning') { this.sound.doorLatch(); this.sound.footstep(0); }
          if (phase === 'red') {
            this.sound.footstep(-1);
            if (this.patientRoom?.holding) this.receiveNightPass();
          }
          this.renderPatientRoom();
        },
        onDeath: (reason) => {
          if (!this.tokenValid(token)) return;
          this.publishPatient('被发现，安神饮已送入 0333', 'dead'); this.save.die(); this.sound.impact();
          this.text('#patient-room-status', reason); this.chooseEnding('A');
        },
        onComplete: () => {
          if (!this.tokenValid(token)) return;
          this.receiveNightPass();
          this.save.data.patientRun.survived = true; this.publishPatient('已躲过巡房，等待推门', 'complete');
          this.renderPatientRoom(); this.isolateRound(false); this.$('#patient-exit-room')?.focus({ preventScroll: true });
        }
      });
      if (this.save.data.patientRun.survived) this.patientRoom.phase = 'complete';
      else this.patientRoom.start(performance.now());
      this.body.classList.add('patient-active'); this.show('#patient-entry', false); this.show('#patient-room');
      if (this.patientRoom.phase !== 'complete') this.isolateRound(true, 'patient-room');
      this.$('#patient-room')?.focus({ preventScroll: true });
      this.$('#patient-room')?.scrollIntoView({ block: 'start', behavior: 'instant' });
      const tick = () => {
        if (!this.tokenValid(token) || !this.patientRoom) return;
        this.patientRoom.update(performance.now()); this.renderPatientRoom();
        if (this.patientActive() || this.patientRoom.paused) this.patientFrame = setTimeout(tick, 33);
      };
      this.patientFrame = setTimeout(tick, 33); this.renderPatientRoom();
      return true;
    },
    inspectPatient(artifact, origin) {
      if (!this.patientActive() || !['badge-fragment', 'password-fragment'].includes(artifact)) return false;
      this.patientRoom.input('inspect', performance.now());
      if (this.patientRoom.phase !== 'safe' || this.patientRoom.holding) return false;
      const found = this.save.data.patientRun.artifacts;
      if (!found.includes(artifact)) found.push(artifact);
      this.collectEvidence(artifact === 'badge-fragment' ? 'patient-badge' : 'patient-password', origin);
      this.save.persist(); this.renderPatientRoom();
      return true;
    },
    renderPatientRoom() {
      const room = this.patientRoom;
      if (!room) return;
      this.$('#patient-room')?.setAttribute('data-phase', room.phase);
      const breath = Math.round(room.breath * 100);
      this.$('#patient-breath')?.setAttribute('aria-valuenow', String(breath));
      const fill = this.$('#patient-breath-fill'); if (fill) fill.style.width = `${breath}%`;
      this.text('#patient-breath-value', `${breath}%`);
      this.text('#patient-patrol-progress', `已避过 ${room.completed}/${room.cycles} 次巡视`);
      this.text('#patient-phase-label', ({ safe: '安全期 · 松开屏息恢复呼吸', warning: '皮鞋声靠近 · 准备按住屏息', red: '门把手转动 · 按住屏息，保持静止', complete: '脚步声已经远去', dead: '门开了', ready: '0333 室内' })[room.phase]);
      this.text('#patient-room-status', room.paused ? '已暂停。继续后确认门外动静，再按住屏息。' : room.phase === 'safe' ? '松开屏息恢复呼吸；安全时查看门缝与床底。' : room.phase === 'red' ? '不要检查物品，不要移动，保持按住屏息。' : room.phase === 'complete' ? '巡视者已走远。可以推门前往南侧玫瑰藤架。' : '慢慢的皮鞋声停在门口。');
      this.text('#patient-evidence-status', `已拾取：${this.save.data.patientRun.artifacts.map((id) => ({ 'badge-fragment': '工牌残片', 'password-fragment': '密码残片', 'night-pass': '陈念的 N-0433 夜班通行卡' })[id]).join('、') || '无'} · 可在职工视角核验`);
      this.renderRelay();
      this.show('#patient-resume', room.paused); this.show('#patient-pause', !room.paused && !['complete', 'dead'].includes(room.phase));
      this.show('#patient-hold', !room.paused && !['complete', 'dead'].includes(room.phase)); this.show('#patient-exit-room', room.phase === 'complete');
      ['#patient-inspect-door', '#patient-inspect-bed'].forEach((selector) => { const button = this.$(selector); if (button) button.disabled = room.paused || room.phase !== 'safe'; });
    },
    pausePatientRoom() {
      if (!this.patientActive()) return;
      this.patientRoom.pause(performance.now()); this.patientPointer = null; this.patientPointerPosition = null;
      this.renderPatientRoom(); this.sound.suspend(); this.isolateRound(false);
    },
    resumePatientRoom() {
      if (this.role !== 'patient' || !this.patientRoom?.paused || document.hidden) return;
      this.patientRoom.resume(performance.now()); this.patientPointerPosition = null;
      this.renderPatientRoom(); this.isolateRound(true, 'patient-room'); this.$('#patient-room')?.focus({ preventScroll: true });
    },
    bindNurseTools() {
      this.$('#journal-drawer')?.addEventListener('click', () => {
        if (!this.canWork()) return;
        const desk = this.$('#journal-desk'); if (!desk) return;
        desk.hidden = !desk.hidden; this.renderJournal(false);
        if (!desk.hidden) { desk.scrollIntoView({ block: 'start', behavior: 'smooth' }); this.$('#journal-next')?.focus({ preventScroll: true }); }
      });
      this.$('#nurse-flashlight-toggle')?.addEventListener('click', () => {
        if (!this.canWork()) return;
        this.flashlightOn = !this.flashlightOn; this.renderNurseFlashlight();
      });
      this.$('#descent')?.addEventListener('pointermove', (event) => {
        if (!this.canWork() || !this.flashlightOn || this.round?.phase === 'red') return;
        const rect = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty('--torch-x', `${event.clientX - rect.left}px`);
        event.currentTarget.style.setProperty('--torch-y', `${event.clientY - rect.top}px`);
      });
      this.renderNurseFlashlight();
    },
    renderNurseFlashlight() {
      this.$('#nurse-flashlight-toggle')?.setAttribute('aria-pressed', String(this.flashlightOn));
      this.$('#descent')?.setAttribute('data-flashlight', this.flashlightOn ? 'on' : 'off');
    }
  };
}));
