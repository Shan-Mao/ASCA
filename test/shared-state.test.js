'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { SaveManager, GameState, SharedSaveManager: IntegratedManager } = require('../public/scenes/care-home/app.js');
const { createSharedSaveManager } = require('../public/scenes/care-home/shared-state.js');
const SharedSaveManager = createSharedSaveManager(SaveManager);

class MapStorage {
  constructor(raw = null) {
    this.map = new Map(raw === null ? [] : [[SaveManager.KEY, raw]]);
    this.writes = [];
    this.beforeSet = null;
    this.afterSet = null;
  }
  get length() { if (this.failLength) throw new Error('length denied'); return this.map.size; }
  key(index) { if (this.failKey) throw new Error('key denied'); return [...this.map.keys()][index] ?? null; }
  getItem(key) { if (this.failGet) throw new Error('read denied'); return this.map.get(String(key)) ?? null; }
  setItem(key, value) {
    if (this.failSet) throw new Error('quota exceeded');
    key = String(key); value = String(value);
    if (this.beforeSet) this.beforeSet(key, value);
    this.map.set(key, value);
    this.writes.push({ key, value });
    if (this.afterSet) this.afterSet(key, value);
  }
  removeItem(key) { this.map.delete(key); }
  onceBefore(predicate, action) {
    this.beforeSet = (key, value) => {
      if (!predicate(key, value)) return;
      this.beforeSet = null;
      action(key, value);
    };
  }
  onceAfter(predicate, action) {
    this.afterSet = (key, value) => {
      if (!predicate(key, value)) return;
      this.afterSet = null;
      action(key, value);
    };
  }
}

const snapshotKey = (key) => key.startsWith(`${SharedSaveManager.PREFIX}tab:`);
const restore = (storage) => new SharedSaveManager(storage);
const legacy = (extra = {}) => JSON.stringify({ version: 2, deaths: 0, endings: [], clues: [], booked: false, run: SaveManager.freshRun(), ...extra });
const snapshotEntries = (storage) => [...storage.map].filter(([key]) => snapshotKey(key));
const plainRun = (save) => assert.deepEqual(Object.keys(save.data.run).sort(), Object.keys(SaveManager.freshRun()).sort());

function converge(storage, ...saves) {
  for (const save of saves) save.refresh();
  const current = restore(storage).data;
  for (const save of saves) assert.deepEqual(save.data, current);
  return current;
}

test('factory extends the base, exposes listener keys, and loads as a browser UMD', () => {
  const save = new SharedSaveManager();
  assert.ok(save instanceof SaveManager);
  assert.equal(SharedSaveManager.KEY, SaveManager.KEY);
  assert.equal(SharedSaveManager.freshRun, SaveManager.freshRun);
  assert.ok(SharedSaveManager.PREFIX.startsWith(SaveManager.KEY));
  assert.ok(SharedSaveManager.EPOCH_KEY.startsWith(SaveManager.KEY));
  assert.notEqual(SharedSaveManager.EPOCH_KEY, SharedSaveManager.KEY);
  assert.throws(() => createSharedSaveManager(null), TypeError);
  const context = vm.createContext({ window: {} });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../public/scenes/care-home/shared-state.js'), 'utf8'), context);
  assert.equal(typeof context.window.MeiluSharedState.createSharedSaveManager, 'function');
  const BrowserManager = context.window.MeiluSharedState.createSharedSaveManager(SaveManager);
  assert.ok(new BrowserManager(null) instanceof SaveManager);
  if (IntegratedManager) assert.ok(new IntegratedManager(null) instanceof SaveManager);
  plainRun(save);
});

test('fresh construction and refresh are read-only; persist mirrors v3 with independent writer slots', () => {
  const storage = new MapStorage();
  const a = restore(storage); const b = restore(storage);
  assert.equal(storage.writes.length, 0);
  assert.deepEqual(a.refresh(), { changed: false, reset: false });
  assert.equal(storage.writes.length, 0);
  assert.equal(a.persist(), true);
  assert.equal(b.persist(), true);
  assert.equal(snapshotEntries(storage).length, 2);
  const written = JSON.parse(storage.getItem(SharedSaveManager.KEY));
  assert.equal(written.version, 3);
  assert.deepEqual(written.run, SaveManager.freshRun());
  assert.equal(new SaveManager(storage).data.version, 3);
  const writes = storage.writes.length;
  a.refresh(); b.refresh();
  assert.equal(storage.writes.length, writes);
});

test('legacy v1/v2 migration uses base sanitization and does not duplicate deaths on reload', () => {
  for (const version of [1, 2]) {
    const storage = new MapStorage(legacy({ version, deaths: 7, endings: ['C', 'A', 'X', 'A'],
      clues: ['letter-333', 'unknown', 'letter-333'], booked: true,
      run: { stage: 9, contacts: -4, topics: ['tea', 'invalid', 'warning'], cameras: [4, 1, 9],
        tutorialComplete: 1, finalComplete: true, hardRound: true, qteResolved: 'true', ending: 'X' }
    }));
    const save = restore(storage);
    assert.equal(storage.writes.length, 0);
    assert.deepEqual(save.data.endings, ['A', 'C']);
    assert.deepEqual(save.data.clues, ['letter-333']);
    assert.equal(save.data.booked, true);
    assert.equal(save.data.deaths, 7);
    if (version === 1) assert.deepEqual(save.data.run, SaveManager.freshRun());
    else {
      assert.equal(save.data.run.stage, 6);
      assert.equal(save.data.run.contacts, 0);
      assert.deepEqual(save.data.run.topics, ['tea', 'warning']);
      assert.deepEqual(save.data.run.cameras, [1, 4]);
      assert.equal(save.data.run.tutorialComplete, false);
      assert.equal(save.data.run.finalComplete, true);
      assert.equal(save.data.run.qteResolved, false);
      assert.equal(save.data.run.ending, null);
    }
    save.die(); save.persist();
    assert.equal(new SaveManager(storage).data.deaths, 8);
    for (let index = 0; index < 5; index += 1) {
      const reloaded = restore(storage);
      assert.equal(reloaded.data.deaths, 8);
      reloaded.persist();
    }
    plainRun(save);
  }
});

test('real MapStorage instances join clues, revealed evidence, booking, topics, cameras and checkpoint flags', () => {
  const storage = new MapStorage();
  const a = restore(storage); const b = restore(storage);
  a.data.clues.push('extra-chair', 'letter-004', 'journal-1');
  Object.assign(a.data.run, { stage: 3, contacts: 3, topics: ['tea', 'badge'], cameras: [1, 3], tutorialComplete: true });
  b.data.clues.push('letter-333', 'archive-1971');
  b.data.booked = true;
  Object.assign(b.data.run, { stage: 5, contacts: 2, topics: ['warning', 'discharge'], cameras: [2, 4], finalComplete: true, qteResolved: true, hardRound: true });
  storage.onceBefore(snapshotKey, () => assert.equal(b.persist(), true));
  assert.equal(a.persist(), true);
  const data = converge(storage, a, b);
  assert.deepEqual(data.clues, ['archive-1971', 'extra-chair', 'journal-1', 'letter-004', 'letter-333']);
  assert.equal(data.booked, true);
  assert.equal(data.run.stage, 5);
  assert.equal(data.run.contacts, 3);
  assert.deepEqual(data.run.topics, ['badge', 'discharge', 'tea', 'warning']);
  assert.deepEqual(data.run.cameras, [1, 2, 3, 4]);
  for (const flag of ['tutorialComplete', 'finalComplete', 'qteResolved', 'hardRound']) assert.equal(data.run[flag], true);
  a.data.clues = []; a.data.booked = false; a.data.run = SaveManager.freshRun();
  a.persist();
  assert.deepEqual(converge(storage, a, b), data, 'same-epoch checkpoints cannot roll progress back');
});

test('inherited collect/book/unlock validate input and refresh before a new action', () => {
  const storage = new MapStorage();
  const a = restore(storage); const b = restore(storage);
  assert.equal(a.collect('unknown'), false);
  assert.equal(a.unlock('X'), false);
  assert.equal(a.collect('letter-333'), true);
  assert.equal(b.collect('letter-333'), false);
  a.book(); b.unlock('C');
  assert.deepEqual(converge(storage, a, b).endings, ['C']);
  assert.equal(a.data.booked, true);
  assert.equal(b.collect('journal-5'), true);
  assert.equal(a.refresh().changed, true);
  assert.deepEqual(a.refresh(), { changed: false, reset: false });
});

test('GameState checkpoints cannot erase another tab’s stage, camera, topic or ending', () => {
  const storage = new MapStorage();
  const a = restore(storage); const b = restore(storage);
  const staleState = new GameState(b);
  Object.assign(a.data.run, { stage: 6, tutorialComplete: true, finalComplete: true, cameras: [1, 2, 3, 4], ending: 'C', topics: ['warning'] });
  a.persist(); staleState.checkpoint();
  const data = converge(storage, a, b);
  assert.equal(data.run.stage, 6);
  assert.equal(data.run.ending, 'C');
  assert.deepEqual(data.run.topics, ['warning']);
  assert.deepEqual(data.run.cameras, [1, 2, 3, 4]);
});

test('concurrent deaths add, survive stale totals and remain idempotent over refresh/persist/reload', () => {
  const storage = new MapStorage(legacy({ deaths: 7 }));
  const a = restore(storage); const b = restore(storage);
  a.data.deaths += 2; b.data.deaths += 3;
  storage.onceBefore(snapshotKey, () => b.persist());
  a.persist();
  assert.equal(converge(storage, a, b).deaths, 12);
  storage.onceBefore(snapshotKey, () => b.die());
  a.die();
  assert.equal(converge(storage, a, b).deaths, 14);
  for (let index = 0; index < 8; index += 1) { a.persist(); b.persist(); a.refresh(); b.refresh(); }
  assert.equal(converge(storage, a, b).deaths, 14);
  a.data.deaths = 0; a.persist();
  assert.equal(a.data.deaths, 14);
  const c = restore(storage); c.die();
  assert.equal(converge(storage, a, b, c).deaths, 15);
});

test('deaths cap at the base limit while memory-only increments stay usable', () => {
  const storage = new MapStorage(legacy({ deaths: 999998 }));
  const a = restore(storage); const b = restore(storage);
  storage.onceBefore(snapshotKey, () => b.die()); a.die();
  assert.equal(converge(storage, a, b).deaths, 999999);
  a.die(); b.die();
  assert.equal(converge(storage, a, b).deaths, 999999);
});

test('concurrent ending choices deterministically converge to one run.ending in either write order', () => {
  for (const [first, second] of [['C', 'H'], ['H', 'C']]) {
    const storage = new MapStorage();
    const a = restore(storage); const b = restore(storage);
    Object.assign(a.data.run, { stage: 6, finalComplete: true, tutorialComplete: true, ending: first });
    Object.assign(b.data.run, { stage: 6, finalComplete: true, tutorialComplete: true, ending: second });
    a.data.endings.push(first); b.data.endings.push(second);
    storage.onceBefore(snapshotKey, () => b.persist()); a.persist();
    const data = converge(storage, a, b);
    assert.equal(data.run.ending, 'H');
    assert.deepEqual(data.endings, [first, second].sort());
    b.data.run.ending = null; b.persist();
    assert.equal(converge(storage, a, b).run.ending, data.run.ending);
  }
});

test('full restart clears all records and rejects stale tabs and snapshots after reload', () => {
  const storage = new MapStorage(legacy({ deaths: 7, endings: ['A', 'C'], booked: true, clues: ['letter-333'] }));
  const save = restore(storage); const oldTab = restore(storage);
  save.data.run.tutorialComplete = true; save.data.run.nightEchoWithdrawn = true; save.persist();
  save.addMessage('旧的客服记录', true); oldTab.refresh();
  const oldEntries = [...storage.map];
  assert.equal(save.newVisit(true), true);
  oldTab.data.deaths += 1; oldTab.data.endings.push('B'); oldTab.persist();
  for (const [key, value] of oldEntries) storage.setItem(key, value);
  let data = converge(storage, save, oldTab);
  assert.deepEqual(data, { ...new SaveManager().data, messages: [] });
  save.die(); save.unlock('B'); save.newVisit(); oldTab.persist();
  data = converge(storage, save, oldTab);
  assert.equal(data.deaths, 1); assert.deepEqual(data.endings, ['B']);
});

test('full restart wins when an older tab is writing its final legacy mirror', () => {
  const storage = new MapStorage(legacy({ deaths: 5, endings: ['C'], booked: true }));
  const oldTab = restore(storage); const save = restore(storage);
  oldTab.collect('night-contract');
  storage.onceBefore((key) => key === SharedSaveManager.KEY, () => save.newVisit(true));
  oldTab.persist();
  const data = converge(storage, save, oldTab);
  assert.equal(data.deaths, 0); assert.deepEqual(data.endings, []);
  assert.deepEqual(data.clues, []); assert.equal(data.booked, false);
});

test('full restart remains cleared in memory and after storage recovers', () => {
  const storage = new MapStorage(legacy({ deaths: 3, endings: ['A'], booked: true, clues: ['letter-333'] }));
  const save = restore(storage); const oldTab = restore(storage);
  storage.failSet = true;
  assert.equal(save.newVisit(true), false);
  assert.equal(save.data.deaths, 0); assert.deepEqual(save.data.endings, []); assert.deepEqual(save.data.clues, []);
  save.newVisit(); storage.failSet = false; save.persist(); oldTab.persist();
  const data = converge(storage, save, oldTab);
  assert.equal(data.deaths, 0); assert.deepEqual(data.endings, []); assert.deepEqual(data.clues, []);
});

test('newVisit publishes an epoch and clears run/chat/clues/booking, retaining lifetime metadata', () => {
  const storage = new MapStorage();
  const a = restore(storage); const b = restore(storage);
  a.collect('letter-333'); a.book(); a.die(); a.unlock('B');
  Object.assign(a.data.run, { stage: 6, tutorialComplete: true, finalComplete: true, ending: 'B' });
  a.addMessage('旧访客正文', true);
  b.refresh();
  assert.equal(a.newVisit(), true);
  const writes = storage.writes.length;
  assert.deepEqual(b.refresh(), { changed: true, reset: true });
  assert.equal(storage.writes.length, writes, 'refresh must not repair or publish storage');
  assert.deepEqual(b.refresh(), { changed: false, reset: false });
  const data = converge(storage, a, b);
  assert.deepEqual(data.run, SaveManager.freshRun());
  assert.deepEqual(data.messages, []);
  assert.deepEqual(data.clues, []);
  assert.equal(data.booked, false);
  assert.equal(data.deaths, 1);
  assert.deepEqual(data.endings, ['B']);
  assert.ok(storage.getItem(SharedSaveManager.EPOCH_KEY));
  assert.ok([...storage.map.keys()].some((key) => key.startsWith(`${SharedSaveManager.PREFIX}epoch:`)));
  assert.deepEqual(new SaveManager(storage).data.run, SaveManager.freshRun());
});

test('an old tab persisting after reset cannot revive its staged run/chat; global death increments survive', () => {
  const storage = new MapStorage();
  const a = restore(storage); const oldTab = restore(storage);
  oldTab.collect('letter-333'); oldTab.addMessage('旧消息', true);
  oldTab.data.run.stage = 6;
  oldTab.data.run.ending = 'C';
  oldTab.data.run.topics.push('warning');
  oldTab.data.run.cameras.push(4);
  oldTab.data.booked = true;
  oldTab.data.deaths += 2;
  a.newVisit();
  a.collect('extra-chair'); a.addMessage('新访客正文', false);
  oldTab.persist();
  const data = converge(storage, a, oldTab);
  assert.deepEqual(data.run, SaveManager.freshRun());
  assert.deepEqual(data.clues, ['extra-chair']);
  assert.equal(data.booked, false);
  assert.deepEqual(data.messages.map((message) => message.text), ['新访客正文']);
  assert.equal(data.deaths, 2);
});

test('reset between a stale writer’s scan and snapshot write is detected before the legacy mirror', () => {
  const storage = new MapStorage();
  const a = restore(storage); const b = restore(storage);
  a.data.clues.push('letter-333');
  a.data.run.stage = 6;
  a.data.booked = true;
  storage.onceBefore(snapshotKey, () => { b.newVisit(); b.collect('extra-chair'); b.addMessage('重置后', true); });
  a.persist();
  const data = converge(storage, a, b);
  assert.deepEqual(data.clues, ['extra-chair']);
  assert.deepEqual(data.run, SaveManager.freshRun());
  assert.equal(data.booked, false);
  assert.deepEqual(data.messages.map((message) => message.text), ['重置后']);
});

test('late legacy and epoch-hint writes cannot override immutable reset records', () => {
  const storage = new MapStorage();
  const a = restore(storage); const b = restore(storage);
  b.collect('letter-333'); b.book(); b.addMessage('已过期消息', true);
  const [oldSlot, oldSnapshot] = snapshotEntries(storage)[0];
  const oldMirror = storage.getItem(SharedSaveManager.KEY);
  a.newVisit();
  const oldEpochHint = storage.getItem(SharedSaveManager.EPOCH_KEY);
  a.collect('extra-chair');
  a.newVisit();
  a.collect('journal-1'); a.addMessage('当前消息', false);
  // An actual late mirror write, plus event payloads containing old snapshots.
  storage.setItem(SharedSaveManager.KEY, oldMirror);
  storage.setItem(oldSlot, oldSnapshot);
  storage.setItem(SharedSaveManager.EPOCH_KEY, oldEpochHint);
  const writes = storage.writes.length;
  const result = b.refresh({ key: oldSlot, newValue: oldSnapshot });
  assert.equal(result.reset, true);
  assert.equal(storage.writes.length, writes);
  const data = converge(storage, a, b);
  assert.deepEqual(data.clues, ['journal-1']);
  assert.equal(data.booked, false);
  assert.deepEqual(data.messages.map((message) => message.text), ['当前消息']);
  b.persist();
  assert.deepEqual(new SaveManager(storage).data.clues, ['journal-1']);
});

test('even a reset during the final legacy write cannot resurrect the old run on reload', () => {
  const storage = new MapStorage();
  const a = restore(storage); const b = restore(storage);
  a.data.clues.push('letter-333'); a.data.booked = true;
  storage.onceBefore((key) => key === SharedSaveManager.KEY, () => b.newVisit());
  a.persist();
  assert.deepEqual(converge(storage, a, b).clues, []);
  assert.equal(a.data.booked, false);
});

test('simultaneous reset markers converge despite a stale hint; a later reset advances the epoch', () => {
  const storage = new MapStorage();
  const a = restore(storage); const b = restore(storage);
  a.die(); a.unlock('A'); a.collect('letter-333'); b.refresh();
  storage.onceBefore((key) => key.startsWith(`${SharedSaveManager.PREFIX}epoch:`), () => b.newVisit());
  a.newVisit();
  assert.deepEqual(converge(storage, a, b).run, SaveManager.freshRun());
  const firstEpoch = JSON.parse(storage.getItem(SharedSaveManager.KEY))._shared.epoch;
  b.collect('extra-chair'); a.newVisit();
  const nextEpoch = JSON.parse(storage.getItem(SharedSaveManager.KEY))._shared.epoch;
  assert.ok(nextEpoch.number > firstEpoch.number);
  assert.deepEqual(converge(storage, a, b).clues, []);
  assert.equal(a.data.deaths, 1);
  assert.deepEqual(a.data.endings, ['A']);
});

test('concurrent support messages retain unique ids, body, visitor, time and stable persisted ordering', () => {
  const storage = new MapStorage();
  const a = restore(storage); const b = restore(storage);
  let reply;
  storage.onceBefore(snapshotKey, () => { reply = b.addMessage('客服：请勿回头。', false); });
  const visitor = a.addMessage('访客：有人吗？', true);
  assert.notEqual(visitor.id, reply.id);
  const data = converge(storage, a, b);
  assert.equal(data.messages.length, 2);
  assert.deepEqual(new Set(data.messages.map((message) => message.text)), new Set(['访客：有人吗？', '客服：请勿回头。']));
  for (const message of data.messages) {
    assert.deepEqual(Object.keys(message), ['id', 'text', 'visitor', 'at']);
    assert.equal(typeof message.id, 'string');
    assert.ok(Number.isSafeInteger(message.at));
  }
  assert.equal(data.messages.find((message) => message.id === visitor.id).visitor, true);
  assert.equal(data.messages.find((message) => message.id === reply.id).visitor, false);
  const later = b.addMessage('继续对话', true);
  assert.equal(converge(storage, a, b).messages.at(-1).id, later.id);
  const once = structuredClone(a.data.messages);
  for (let index = 0; index < 3; index += 1) { a.persist(); b.persist(); }
  assert.deepEqual(converge(storage, a, b).messages, once);
  const raw = JSON.parse(storage.getItem(SharedSaveManager.KEY));
  assert.ok(Object.values(raw._shared.orders).every(Number.isSafeInteger));
  assert.deepEqual(raw.messages, once);
});

test('chat is bounded to 60 messages, including concurrent additions and stale snapshot replay', () => {
  const storage = new MapStorage();
  const a = restore(storage); const b = restore(storage);
  a.addMessage('old', true);
  const oldEntries = snapshotEntries(storage);
  for (let index = 0; index < 70; index += 1) {
    const writer = index % 2 ? a : b;
    writer.addMessage(`message-${index}`, Boolean(index % 2));
  }
  storage.onceBefore(snapshotKey, () => b.addMessage('concurrent-b', false));
  a.addMessage('concurrent-a', true);
  for (const [key, value] of oldEntries) storage.setItem(`${key}-historical`, value);
  const data = converge(storage, a, b);
  assert.equal(data.messages.length, 60);
  assert.equal(new Set(data.messages.map((message) => message.id)).size, 60);
  assert.ok(data.messages.some((message) => message.text === 'concurrent-a'));
  assert.ok(data.messages.some((message) => message.text === 'concurrent-b'));
  assert.ok(!data.messages.some((message) => message.text === 'old'));
  assert.equal(a.addMessage('   ', true), false);
  assert.equal(a.addMessage(null, true), false);
  assert.equal(a.addMessage('x'.repeat(5000), true).text.length, 4000);
});

test('legacy message restoration sanitizes duplicates and invalid fields without adding run metadata', () => {
  const storage = new MapStorage(legacy({ messages: [
    { id: 'old', text: '正文', visitor: true, at: 123 },
    { id: 'old', text: '正文', visitor: true, at: 123 },
    { id: 'invalid', text: 'bad', at: -1 },
    { text: 'missing id', at: 2 }, null,
    { id: 'staff', text: '回复', visitor: 'true', at: 124 }
  ] }));
  const save = restore(storage);
  assert.deepEqual(save.data.messages, [
    { id: 'old', text: '正文', visitor: true, at: 123 },
    { id: 'staff', text: '回复', visitor: false, at: 124 }
  ]);
  save.addMessage('new', true);
  assert.equal(restore(storage).data.messages.at(-1).text, 'new');
  plainRun(save);
});

test('corrupt JSON, snapshots, epochs and metadata are ignored while base validation is retained', () => {
  for (const raw of ['{broken', 'null', '[]', '42', legacy({ deaths: -5, endings: ['X'], clues: ['bogus'] })]) {
    const storage = new MapStorage(raw);
    storage.map.set(`${SharedSaveManager.PREFIX}tab:broken`, '{broken');
    storage.map.set(`${SharedSaveManager.PREFIX}tab:wrong`, JSON.stringify({ _shared: { schema: 1, epoch: { number: -1, id: 'bad' } } }));
    storage.map.set(`${SharedSaveManager.PREFIX}epoch:wrong`, JSON.stringify({ number: '100', id: 'bad' }));
    storage.map.set(SharedSaveManager.EPOCH_KEY, JSON.stringify({ number: 9 }));
    const save = restore(storage);
    assert.equal(save.data.deaths, 0);
    assert.deepEqual(save.data.endings, []);
    assert.deepEqual(save.data.clues, []);
    assert.deepEqual(save.data.run, SaveManager.freshRun());
    assert.equal(save.collect('extra-chair'), true);
    assert.deepEqual(restore(storage).data.clues, ['extra-chair']);
    plainRun(save);
  }
});

test('null, denied, unenumerable and quota-exhausted storage safely degrade to playable memory', () => {
  const denied = new MapStorage(); denied.failGet = true;
  const quota = new MapStorage(); quota.failSet = true;
  const badKeys = new MapStorage(); badKeys.failKey = true; badKeys.map.set('unrelated', '1');
  const badLength = new MapStorage(); badLength.failLength = true;
  const nonEnumerable = { getItem: () => null, setItem() { throw new Error('must not publish without enumeration'); } };
  for (const storage of [null, denied, quota, badKeys, badLength, nonEnumerable]) {
    const save = restore(storage);
    assert.doesNotThrow(() => {
      save.collect('extra-chair'); save.die(); save.die(); save.book(); save.unlock('B');
      save.addMessage('本地客服正文', true);
    });
    assert.equal(save.available, false);
    assert.equal(save.data.deaths, 2);
    assert.equal(save.data.booked, true);
    assert.deepEqual(save.data.endings, ['B']);
    assert.deepEqual(save.data.clues, ['extra-chair']);
    assert.equal(save.data.messages[0].text, '本地客服正文');
    assert.equal(save.newVisit(), false);
    assert.deepEqual(save.data.run, SaveManager.freshRun());
    assert.deepEqual(save.data.messages, []);
    assert.equal(save.data.deaths, 2);
    assert.deepEqual(save.data.endings, ['B']);
  }
});

test('memory changes survive storage recovery without counting local deaths twice', () => {
  const storage = new MapStorage(legacy({ deaths: 2 }));
  const a = restore(storage); const b = restore(storage);
  storage.failSet = true;
  a.die(); a.collect('extra-chair'); a.addMessage('未写入正文', true);
  b.die(); b.collect('journal-1');
  storage.failSet = false;
  a.persist(); b.persist();
  const data = converge(storage, a, b);
  assert.equal(data.deaths, 4);
  assert.deepEqual(data.clues, ['extra-chair', 'journal-1']);
  assert.equal(data.messages[0].text, '未写入正文');
});

test('a partial write failure retains a durable snapshot and can repair the legacy mirror later', () => {
  const storage = new MapStorage();
  const save = restore(storage);
  storage.onceAfter(snapshotKey, () => { storage.failSet = true; });
  save.collect('letter-333');
  assert.equal(save.available, false);
  assert.equal(snapshotEntries(storage).length, 1);
  assert.deepEqual(restore(storage).data.clues, ['letter-333']);
  storage.failSet = false;
  assert.equal(save.persist(), true);
  assert.deepEqual(new SaveManager(storage).data.clues, ['letter-333']);
});
