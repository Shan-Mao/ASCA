'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { hasRelayAccess, canUseRelayCode, sanitizePatientRun, joinPerspectives } = require('../public/scenes/care-home/role-state.js');
const { SaveManager, SharedSaveManager, GameState, CLUES, ENDINGS } = require('../public/scenes/care-home/game-core.js');
const controller = require('../public/scenes/care-home/role-controller.js');
const scene = path.resolve(__dirname, '../public/scenes/care-home');

class MapStorage {
  values = new Map();
  get length() { return this.values.size; }
  key(index) { return [...this.values.keys()][index] ?? null; }
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
}

function relayGame(save = new SharedSaveManager(new MapStorage())) {
  const shown = new Map(); const text = new Map(); const attrs = new Map();
  const input = { value: '', setAttribute: (key, value) => attrs.set(key, value), removeAttribute: (key) => attrs.delete(key) };
  const game = Object.assign(Object.create(controller), {
    role: 'patient', save, stopped: 0,
    $(selector) { return selector === '#relay-code' ? input : null; },
    show: (selector, visible = true) => shown.set(selector, visible),
    text: (selector, value) => text.set(selector, value),
    notice(value) { this.lastNotice = value; },
    stopNightActivity() { this.stopped++; },
    href: (value) => './' + value
  });
  return { game, shown, text, attrs };
}

function withNavigation(run) {
  const previous = { window: global.window, document: global.document, CustomEvent: global.CustomEvent };
  const destinations = []; const events = [];
  global.window = { location: { assign: (url) => destinations.push(url) }, dispatchEvent: (event) => events.push(event) };
  global.document = { querySelectorAll: () => [] };
  global.CustomEvent = class { constructor(type, options) { this.type = type; this.detail = options.detail; } };
  try { run({ destinations, events }); }
  finally { for (const key of Object.keys(previous)) { if (previous[key] === undefined) delete global[key]; else global[key] = previous[key]; } }
}

test('fresh visits and raw nurse switches remain patient-only until a narrative handoff', () => {
  const { game, shown } = relayGame();
  withNavigation(({ destinations }) => {
    game.body = { dataset: {} };
    game.renderPerspective();
    assert.equal(shown.get('#switch-perspective'), false);
    assert.equal(hasRelayAccess(game.save.data), false);
    assert.equal(game.switchPerspective('nurse'), false);
    assert.equal(game.enterNurseRelay('N-0433'), false);
    assert.equal(game.save.data.enrolled, false);
    assert.deepEqual(destinations, []);
  });
});

test('LETTER 207 reveals a code without granting employment or the top switch', () => {
  const { game } = relayGame();
  game.save.collect('letter-207', 'patient');
  assert.equal(hasRelayAccess(game.save.data), false);
  assert.equal(canUseRelayCode(game.save.data, 'N-0433'), true);
  assert.equal(canUseRelayCode(game.save.data, ' n-0433 '), true);
  for (const code of ['', '007', '1971', '0333', 'N-04330']) assert.equal(canUseRelayCode(game.save.data, code), false);
  withNavigation(({ destinations, events }) => {
    assert.equal(game.enterNurseRelay('007'), false);
    assert.equal(game.enterNurseRelay('N-0433'), true);
    assert.equal(game.save.data.enrolled, true);
    assert.equal(game.save.data.roleChoice.role, 'nurse');
    assert.match(destinations[0], /night\.html\?role=nurse#night-entry$/);
    assert.equal(events[0].detail.role, 'nurse');
    assert.equal(game.save.data.run.tutorialComplete, false);
    assert.deepEqual(game.save.data.run.cameras, []);
  });
});

test('night pass persists, deduplicates and merges across tabs without granting staff progress', () => {
  const storage = new MapStorage();
  const { game } = relayGame(new SharedSaveManager(storage));
  const stale = new SharedSaveManager(storage);
  assert.equal(game.receiveNightPass(), false);
  game.save.data.patientRun.entered = true;
  withNavigation(() => {
    game.body = { dataset: {} };
    assert.equal(game.receiveNightPass(), true);
    assert.equal(game.receiveNightPass(), false);
  });
  stale.collect('letter-041', 'patient');
  const restored = new SharedSaveManager(storage);
  assert.deepEqual(restored.data.patientRun.artifacts, ['night-pass']);
  assert.equal(hasRelayAccess(restored.data), true);
  assert.equal(restored.data.enrolled, false);
  assert.equal(restored.data.run.stage, 0);
  assert.equal(Object.keys(CLUES).length, 18);
  assert.deepEqual(sanitizePatientRun({ artifacts: ['night-pass', 'unexpected', 'night-pass'] }).artifacts, ['night-pass']);
  assert.deepEqual(joinPerspectives([stale.data, restored.data], Object.keys(CLUES)).patientRun.artifacts, ['night-pass']);
  restored.newVisit(); stale.persist(); restored.refresh();
  assert.equal(hasRelayAccess(restored.data), false);
  assert.deepEqual(restored.data.patientRun.artifacts, []);
});

test('both patient endings allow the relay even when capture happened before the card arrived', () => {
  for (const ending of ['A', 'B']) {
    const save = new SaveManager();
    save.data.patientRun.entered = true;
    if (ending === 'A') save.data.patientRun.snapshot.phase = 'dead';
    else save.data.patientRun.survived = true;
    assert.equal(new GameState(save, 'patient').choose(ending), true);
    assert.equal(hasRelayAccess(save.data), true);
    const patientBefore = JSON.stringify(save.data.patientRun);
    const { game } = relayGame(save);
    withNavigation(({ destinations }) => {
      assert.equal(game.enterNurseRelay(), true);
      assert.match(destinations[0], /night\.html\?role=nurse/);
    });
    assert.equal(JSON.stringify(save.data.patientRun), patientBefore);
    assert.equal(save.data.run.ending, null);
    assert.equal(save.data.booked, false);
  }
});

test('recruitment, patrol and both ending cards expose the narrative relay in the rendered structure', () => {
  const about = fs.readFileSync(path.join(scene, 'pages/about.html'), 'utf8');
  const night = fs.readFileSync(path.join(scene, 'pages/night.html'), 'utf8');
  assert.match(about, /id="relay-code-form"/);
  assert.match(about, /id="relay-code-status" role="status" aria-live="polite"/);
  assert.doesNotMatch(about, /id="(?:enroll-nurse|application-enroll)"/);
  for (const id of ['patient-handoff', 'ending-relay', 'cinema-relay']) assert.match(night, new RegExp('id="' + id + '"[^>]*hidden'));
  assert.match(night, /B 区夜班值班通行卡 · 工号 N-0433/);
  assert.match(night, /陈念是暗中递卡求助的新任特护/);
  assert.match(ENDINGS.A.lines.join(''), /监控雪花/);
  assert.match(ENDINGS.B.lines.join(''), /N-0433/);
  assert.match(ENDINGS.C.lines.join(''), /身份与记忆移植/);
});
