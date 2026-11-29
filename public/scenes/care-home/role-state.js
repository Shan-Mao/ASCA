(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MeiluRoles = factory();
}(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const object = (value) => value && typeof value === 'object' && !Array.isArray(value);
  const unique = (values) => [...new Set(values)].sort();
  const validRole = (role) => ['patient', 'nurse'].includes(role);
  const clock = (value) => Number.isSafeInteger(value) && value >= 0 ? value : 0;
  const writer = (value) => typeof value === 'string' ? value.slice(0, 160) : '';
  const latest = (values) => values.reduce((a, b) => b.clock > a.clock || b.clock === a.clock && JSON.stringify(b) > JSON.stringify(a) ? b : a);
  const ARTIFACTS = ['badge-fragment', 'password-fragment', 'night-pass'];
  const RELAY_CODE = 'N-0433';
  const hasRelayAccess = (data) => data?.enrolled === true || data?.patientRun?.artifacts?.includes('night-pass') === true || ['A', 'B'].includes(data?.patientRun?.ending);
  const canUseRelayCode = (data, code) => String(code || '').trim().toUpperCase() === RELAY_CODE && (hasRelayAccess(data) || data?.clues?.includes('letter-207') === true);
  const PHASES = ['day', 'ready', 'safe', 'warning', 'red', 'complete', 'dead'];

  function sanitizeRoleChoice(raw) {
    return { role: validRole(raw?.role) ? raw.role : 'patient', clock: clock(raw?.clock), writer: writer(raw?.writer) };
  }

  function freshPatientRun() {
    return { entered: false, survived: false, artifacts: [], ending: null, snapshot: { status: '未入住', phase: 'day', clock: 0, writer: '' } };
  }

  function sanitizePatientRun(raw) {
    const run = freshPatientRun();
    if (!object(raw)) return run;
    run.entered = raw.entered === true;
    run.survived = raw.survived === true;
    run.artifacts = unique((Array.isArray(raw.artifacts) ? raw.artifacts : []).filter((id) => ARTIFACTS.includes(id)));
    run.ending = ['A', 'B'].includes(raw.ending) ? raw.ending : null;
    const state = raw.snapshot;
    if (object(state)) run.snapshot = {
      status: typeof state.status === 'string' ? state.status.slice(0, 240) : '未入住',
      phase: PHASES.includes(state.phase) ? state.phase : 'day', clock: clock(state.clock), writer: writer(state.writer)
    };
    return run;
  }

  function sanitizeSources(raw, clueIds) {
    const result = {};
    if (!object(raw)) return result;
    for (const id of clueIds || []) {
      const sources = unique((Array.isArray(raw[id]) ? raw[id] : []).filter(validRole));
      if (sources.length) result[id] = sources;
    }
    return result;
  }

  function joinPerspectives(records, clueIds) {
    const data = records.length ? records : [{}];
    const patients = data.map((record) => sanitizePatientRun(record.patientRun));
    const patientRun = freshPatientRun();
    patientRun.entered = patients.some((run) => run.entered);
    patientRun.survived = patients.some((run) => run.survived);
    patientRun.artifacts = unique(patients.flatMap((run) => run.artifacts));
    patientRun.ending = patients.some((run) => run.ending === 'A') ? 'A' : patients.some((run) => run.ending === 'B') ? 'B' : null;
    patientRun.snapshot = { ...latest(patients.map((run) => run.snapshot)) };
    const clueSources = {};
    for (const record of data) {
      const sources = sanitizeSources(record.clueSources, clueIds);
      for (const [id, origins] of Object.entries(sources)) clueSources[id] = unique([...(clueSources[id] || []), ...origins]);
    }
    return { enrolled: data.some((record) => record.enrolled === true), roleChoice: { ...latest(data.map((record) => sanitizeRoleChoice(record.roleChoice))) }, patientRun, clueSources };
  }

  class PatientRoomEngine {
    constructor({ onPhase = () => {}, onDeath = () => {}, onComplete = () => {}, safeDuration = 5000, warningDuration = 1400, redDuration = 1900, cycles = 3 } = {}) {
      Object.assign(this, { onPhase, onDeath, onComplete, safeDuration, warningDuration, redDuration, cycles });
      this.phase = 'ready';
      this.breath = 1;
      this.progress = 0;
      this.holding = false;
      this.paused = false;
      this.elapsed = 0;
      this.completed = 0;
      this.last = 0;
    }

    transition(phase) {
      this.phase = phase;
      this.elapsed = 0;
      this.onPhase(phase);
    }

    start(now = 0) {
      if (this.phase !== 'ready') return false;
      this.last = now;
      this.transition('safe');
      return true;
    }

    input(type, now = this.last) {
      if (this.paused || !['safe', 'warning', 'red'].includes(this.phase)) return false;
      this.update(now);
      if (!['safe', 'warning', 'red'].includes(this.phase)) return false;
      if (type === 'hold') this.holding = true;
      else if (type === 'release') {
        this.holding = false;
        if (this.phase === 'red') this.die('门把手转动时，你松开了屏息。');
      } else if (['move', 'inspect'].includes(type) && this.phase === 'red') this.die('巡视者透过门缝看见了你在移动。');
      return this.phase !== 'dead';
    }

    update(now) {
      if (this.paused || !['safe', 'warning', 'red'].includes(this.phase)) return;
      const dt = Math.max(0, Math.min(100, now - this.last));
      this.last = now;
      this.elapsed += dt;
      this.breath = Math.max(0, Math.min(1, this.breath + (this.holding ? -0.00022 : 0.00026) * dt));
      if (this.holding && this.breath <= 0) {
        this.holding = false;
        if (this.phase === 'red') { this.die('你屏息太久，忍不住吸了一口气。'); return; }
      }
      const duration = this.phase === 'safe' ? this.safeDuration : this.phase === 'warning' ? this.warningDuration : this.redDuration;
      const phaseIndex = ['safe', 'warning', 'red'].indexOf(this.phase);
      this.progress = Math.min(1, (this.completed + (phaseIndex + Math.min(1, this.elapsed / Math.max(1, duration))) / 3) / this.cycles);
      if (this.elapsed < duration) return;
      if (this.phase === 'safe') this.transition('warning');
      else if (this.phase === 'warning') {
        this.transition('red');
        if (!this.holding) this.die('门把手转动时，你没有及时屏息。');
      } else {
        this.completed += 1;
        if (this.completed >= this.cycles) {
          this.progress = 1;
          this.holding = false;
          this.transition('complete');
          this.onComplete();
        } else this.transition('safe');
      }
    }

    die(reason) {
      if (['dead', 'complete'].includes(this.phase)) return;
      this.holding = false;
      this.transition('dead');
      this.onDeath(reason);
    }

    pause(now = this.last) {
      if (this.paused || !['safe', 'warning', 'red'].includes(this.phase)) return;
      this.update(now);
      if (!['safe', 'warning', 'red'].includes(this.phase)) return;
      this.paused = true;
      this.holding = false;
    }

    resume(now = this.last) {
      if (!this.paused) return false;
      this.last = now;
      this.paused = false;
      if (this.phase === 'red') this.transition('warning');
      return true;
    }

    stop() { this.paused = true; this.holding = false; }
  }

  return { RELAY_CODE, hasRelayAccess, canUseRelayCode, freshPatientRun, sanitizePatientRun, sanitizeRoleChoice, sanitizeSources, joinPerspectives, PatientRoomEngine };
}));
