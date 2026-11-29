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

function gameFor(save, stage = 0, page = 'home') {
  const game = Object.assign(Object.create(MeiluGame.prototype), {
    save, state: new GameState(save), page, pendingWarning: false, chatTimers: new Set(),
    body: { classList: { contains: () => false } },
    $: () => null, renderDesk() {}, checkEvidence() {}, notice() {},
    nurseReply: (topic) => `已收到${topic}核验请求。`,
    appendMessage(text, visitor = false) { return this.save.addMessage(text, visitor); },
    collect(id) { return this.save.collect(id); }
  });
  game.state.stage = stage;
  game.save.data.run.stage = stage;
  return game;
}

test('the first three revealed letters open tutorial without garden or contact prerequisites', () => {
  const save = new SaveManager();
  const state = new GameState(save);
  for (const id of ['letter-004', 'letter-041', 'letter-088']) assert.equal(save.collect(id), true);
  assert.equal(state.firstNightReady, true);
  assert.equal(save.data.run.contacts, 0);
  assert.equal(state.advance(1), true);
  assert.equal(state.advance(2), true);
});

test('care nutrition evidence can be filed before the garden lamp is used', () => {
  const save = new SaveManager();
  const game = gameFor(save, 0, 'care');
  assert.equal(game.collect('nutrition-record', false), true);
  assert.ok(save.data.clues.includes('nutrition-record'));
});

test('message appends preserve the live run reference and synchronize contacts/topics across tabs', () => {
  const storage = new SharedMemoryStorage();
  const first = new SharedSaveManager(storage);
  Object.assign(first.data.run, { stage: 3, tutorialComplete: true });
  first.persist();
  const second = new SharedSaveManager(storage);
  const firstGame = gameFor(first, 3);
  const secondGame = gameFor(second, 3);
  const runReference = first.data.run;

  firstGame.sendMessage('请查询出院办理记录');
  firstGame.sendMessage('安神茶的成分是什么');
  firstGame.sendMessage('第13把椅子');
  firstGame.sendMessage('0333 的门不要锁');

  assert.equal(first.data.run, runReference, 'synchronous persistence must not detach held references');
  assert.equal(runReference.contacts, 4);
  assert.deepEqual(runReference.topics, ['chairs', 'discharge', 'tea', 'warning']);
  assert.ok(first.data.clues.includes('nurse-warning'));
  secondGame.state.synchronize();
  assert.equal(second.data.run.contacts, 4);
  assert.deepEqual(second.data.run.topics, ['chairs', 'discharge', 'tea', 'warning']);
  assert.ok(second.data.clues.includes('nurse-warning'));
  assert.equal(second.data.messages.length, 8);
});

test('manual nursing inquiries preserve the unbooked investigation and escape ending', () => {
  const save = new SharedSaveManager(new SharedMemoryStorage());
  const game = gameFor(save, 3);
  save.data.run.tutorialComplete = true;
  for (const id of Object.keys(CLUES).filter((id) => id !== 'nurse-warning')) save.collect(id);
  assert.equal(game.state.investigationReady, false);

  for (const message of ['出院办理', '安神茶食谱', '第13把椅子', '陈护士和0333锁门']) game.sendMessage(message);
  assert.equal(save.data.booked, false);
  assert.equal(game.state.investigationReady, true);
  assert.equal(game.state.advance(4), true);
  [1, 2, 3, 4].forEach((camera) => game.state.cameras.add(camera));
  game.state.qteResolved = true;
  assert.equal(game.state.advance(5), true);
  save.data.run.finalComplete = true;
  assert.equal(game.state.advance(6), true);
  assert.equal(game.state.canEscape, true);
  assert.equal(game.state.choose('B'), true);
  assert.ok(save.data.endings.includes('B'));
});

test('stage, ending choice and new visit become visible to an already-open tab', () => {
  const storage = new SharedMemoryStorage();
  const first = new SharedSaveManager(storage);
  Object.assign(first.data.run, { stage: 3, tutorialComplete: true });
  first.persist();
  const second = new SharedSaveManager(storage);
  const state = new GameState(second);
  first.data.run.stage = 6;
  first.data.run.finalComplete = true;
  first.persist();
  assert.equal(state.synchronize(), true);
  assert.equal(state.stage, 6);
  assert.equal(state.choose('A'), true);
  const other = new GameState(first);
  assert.equal(other.synchronize(), true);
  assert.equal(other.ending, 'A');
  assert.ok(first.data.endings.includes('A'));

  first.newVisit();
  assert.equal(other.synchronize(), false);
  assert.equal(other.stage, 0);
  assert.equal(other.ending, null);
  assert.deepEqual(other.save.data.run, SaveManager.freshRun());
});

test('completed tutorial unlocks all five journal pages and all clue definitions can be filed', () => {
  const save = new SaveManager();
  const game = gameFor(save, 3, 'about');
  save.data.run.tutorialComplete = true;
  for (const id of Object.keys(CLUES)) assert.equal(game.collect(id, false), true, id);
  assert.equal(save.data.clues.length, 18);
  assert.equal(new Set(save.data.clues).size, 18);
});
