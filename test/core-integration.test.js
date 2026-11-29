'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { SaveManager, SharedSaveManager, GameState, MeiluGame, CLUES } = require('../public/scenes/care-home/app.js');

class SharedMemoryStorage {
  constructor() { this.values = new Map(); }
  get length() { return this.values.size; }
  key(index) { return [...this.values.keys()][index] ?? null; }
  getItem(key) { return this.values.get(String(key)) ?? null; }
  setItem(key, value) { this.values.set(String(key), String(value)); }
}

function gameFor(save, role = 'patient', page = 'home') {
  return Object.assign(Object.create(MeiluGame.prototype), {
    save, role, state: new GameState(save, role), page, pendingWarning: false, chatTimers: new Set(),
    body: { classList: { contains: () => false } },
    $: () => null, renderDesk() {}, checkEvidence() {}, notice() {},
    nurseReply: (topic) => `已收到${topic}核验请求。`,
    appendMessage(text, visitor = false) { return this.save.addMessage(text, visitor); },
    collect(id) { return this.save.collect(id, role); }
  });
}

test('public letters never give a trial visitor employee privileges', () => {
  const save = new SaveManager();
  for (const id of ['letter-004', 'letter-041', 'letter-088']) save.collect(id, 'patient');
  const patient = new GameState(save, 'patient'); const nurse = new GameState(save, 'nurse');
  assert.equal(patient.advance(1), false); assert.equal(nurse.firstNightReady, false);
  save.data.enrolled = true; assert.equal(nurse.advance(1), true); assert.equal(nurse.advance(2), true);
});

test('care nutrition evidence can be filed before the garden lamp is used', () => {
  const save = new SaveManager(); const game = gameFor(save, 'patient', 'care');
  assert.equal(game.collect('nutrition-record'), true);
  assert.deepEqual(save.data.clueSources['nutrition-record'], ['patient']);
});

test('message appends retain live references and share warning evidence across perspectives', () => {
  const storage = new SharedMemoryStorage();
  const first = new SharedSaveManager(storage); first.data.enrolled = true; first.persist();
  const second = new SharedSaveManager(storage);
  const firstGame = gameFor(first); const secondGame = gameFor(second, 'nurse');
  const run = first.data.run;
  for (const message of ['出院办理', '安神茶食谱', '第13把椅子', '陈护士和0333锁门']) firstGame.sendMessage(message);
  assert.equal(first.data.run, run); assert.equal(run.contacts, 4);
  secondGame.state.synchronize();
  assert.deepEqual(second.data.run.topics, ['chairs', 'discharge', 'tea', 'warning']);
  assert.ok(second.data.clues.includes('nurse-warning')); assert.equal(second.data.messages.length, 8);
});

test('nursing inquiries do not book the patient and patient escape does not require staff rounds', () => {
  const save = new SharedSaveManager(new SharedMemoryStorage()); const game = gameFor(save);
  for (const message of ['出院办理', '安神茶食谱', '第13把椅子', '陈护士和0333锁门']) game.sendMessage(message);
  assert.equal(save.data.booked, false); assert.equal(save.data.run.stage, 0);
  save.data.patientRun.entered = true; save.data.patientRun.survived = true; save.persist();
  assert.equal(game.state.choose('B'), true); assert.ok(save.data.endings.includes('B'));
});

test('patient and employee endings synchronize independently and reset rejects old runs', () => {
  const storage = new SharedMemoryStorage(); const first = new SharedSaveManager(storage);
  first.data.enrolled = true; Object.keys(CLUES).forEach((id) => first.collect(id, 'nurse')); first.persist();
  const second = new SharedSaveManager(storage);
  const nurse = new GameState(first, 'nurse'); const patient = new GameState(second, 'patient');
  second.data.patientRun.entered = true; second.data.patientRun.survived = true; second.persist();
  assert.equal(patient.choose('B'), true); assert.equal(nurse.synchronize(), true); assert.equal(nurse.ending, null);
  assert.equal(nurse.choose('C'), true); patient.synchronize(); assert.equal(patient.ending, 'B');
  assert.deepEqual([...second.data.endings].sort(), ['B', 'C']);
  first.newVisit(); assert.equal(patient.synchronize(), false); assert.equal(patient.ending, null);
  assert.equal(second.data.enrolled, false); assert.deepEqual(second.data.run, SaveManager.freshRun());
});

test('all eighteen canonical clues remain unique when both perspectives file the same evidence', () => {
  const save = new SharedSaveManager(new SharedMemoryStorage());
  for (const id of Object.keys(CLUES)) { save.collect(id, 'patient'); save.collect(id, 'nurse'); }
  assert.equal(save.data.clues.length, 18);
  for (const id of Object.keys(CLUES)) assert.deepEqual(save.data.clueSources[id], ['nurse', 'patient']);
});
