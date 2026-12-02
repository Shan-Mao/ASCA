'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { SharedSaveManager, CLUES } = require('../public/scenes/care-home/game-core.js');
const { hasNightEcho, ECHO_PHOTO } = require('../public/scenes/care-home/chat.js');
const scene = path.resolve(__dirname, '../public/scenes/care-home');
const source = fs.readFileSync(path.join(scene, 'chat.js'), 'utf8');
const html = fs.readFileSync(path.join(scene, 'chat.html'), 'utf8');

class MapStorage {
  values = new Map();
  get length() { return this.values.size; }
  key(index) { return [...this.values.keys()][index] ?? null; }
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
}

function fixture(storage = new MapStorage(), loaded = true) {
  let now = 100000; let nextId = 0;
  const timers = new Map(); const callbacks = [];
  const setTimer = (callback, duration) => { const id = ++nextId; timers.set(id, { callback, at: now + duration }); callbacks.push(callback); return id; };
  const clearTimer = (id) => timers.delete(id);
  function tick(duration) {
    const until = now + duration;
    for (;;) {
      const task = [...timers].filter(([, value]) => value.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
      if (!task) break;
      timers.delete(task[0]); now = task[1].at; task[1].callback();
    }
    now = until;
  }
  class Target {
    listeners = new Map();
    addEventListener(type, handler) { if (!this.listeners.has(type)) this.listeners.set(type, new Set()); this.listeners.get(type).add(handler); }
    removeEventListener(type, handler) { this.listeners.get(type)?.delete(handler); }
    emit(type, detail = {}) { for (const handler of this.listeners.get(type) || []) handler(detail); }
  }
  class Element extends Target {
    constructor(tag = 'div') {
      super(); this.tagName = tag.toUpperCase(); this.dataset = {}; this.children = []; this.attributes = new Map(); this.className = ''; this._text = '';
      this.complete = loaded; this.naturalWidth = loaded ? 960 : 0;
      this.classList = {
        contains: (name) => this.className.split(' ').includes(name),
        toggle: (name, on) => { const names = new Set(this.className.split(' ').filter(Boolean)); const add = on ?? !names.has(name); if (add) names.add(name); else names.delete(name); this.className = [...names].join(' '); },
        remove: (name) => this.classList.toggle(name, false)
      };
    }
    get textContent() { return this._text + this.children.map((child) => child.textContent).join(''); }
    set textContent(text) { this._text = String(text); this.children = []; }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this._text = ''; this.children = children; }
    setAttribute(name, value) { this.attributes.set(name, value); }
    removeAttribute(name) { this.attributes.delete(name); }
    querySelectorAll() { return []; }
    focus() {}
    scrollTo() {}
  }
  const elements = new Map([...html.matchAll(/id="([^"]+)"/g)].map((match) => [match[1], new Element()]));
  const nav = ['private', 'sleepless', 'reviews', 'visitor-12', 'visitor-03'].map((view) => { const node = new Element('button'); node.dataset.view = view; return node; });
  elements.get('chat-app').querySelectorAll = () => nav;
  const doc = Object.assign(new Target(), { body: new Element('body'), hidden: false, title: '', getElementById: (id) => elements.get(id), createElement: (tag) => new Element(tag) });
  const save = new SharedSaveManager(storage);
  const host = Object.assign(new Target(), { meiluGame: { save }, sessionStorage: { setItem() {} } });
  class FakeDate extends Date { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return now; } }
  const sandbox = { module: { exports: {} }, Date: FakeDate, setTimeout: setTimer, clearTimeout: clearTimer, setInterval: () => ++nextId, clearInterval() {} };
  vm.runInNewContext(source, sandbox);
  const chat = sandbox.module.exports.initChat(doc, host);
  const all = (node) => [node, ...node.children.flatMap(all)];
  const photos = () => all(elements.get('messages')).filter((node) => node.tagName === 'IMG' && node.src === ECHO_PHOTO);
  const text = () => elements.get('messages').textContent;
  const writer = new SharedSaveManager(storage);
  function collect(count) { Object.keys(CLUES).slice(0, count).forEach((id) => writer.collect(id)); host.emit('storage', { key: SharedSaveManager.KEY, newValue: '{untrusted' }); }
  return { storage, save, writer, doc, host, chat, elements, nav, tick, timers, callbacks, collect, photos, text };
}

test('restart stays enabled in every channel and requests a confirmed full game reset', () => {
  const f = fixture(); let requested = false;
  try {
    f.collect(9); f.writer.book(); f.writer.die(); f.writer.unlock('C'); f.save.refresh();
    const before = JSON.stringify(f.save.data);
    f.host.meiluGame.newVisit = (clearAll) => { requested = clearAll; };
    for (const view of ['private', 'sleepless', 'reviews', 'visitor-12', 'visitor-03']) {
      f.chat.switchView(view);
      assert.equal(f.elements.get('restart-chat').disabled, false);
      f.elements.get('restart-chat').emit('click');
      assert.equal(requested, true);
      assert.equal(JSON.stringify(f.save.data), before, 'opening confirmation does not erase progress');
    }
    f.writer.newVisit(true); f.host.emit('storage', { key: SharedSaveManager.EPOCH_KEY });
    assert.equal(f.chat.conversation.getState().round, 0);
    assert.equal(f.save.data.booked, false); assert.equal(f.save.data.deaths, 0);
    assert.deepEqual(f.save.data.endings, []); assert.deepEqual(f.save.data.clues, []);
    assert.doesNotMatch(f.text(), /别信官网的满意度|MEILU_007/);
    assert.equal(f.elements.get('contact-presence').classList.contains('is-offline'), false);
    assert.equal(f.chat.conversation.choose('A', 0), true); f.tick(1500);
    assert.equal(f.chat.conversation.getState().round, 1);
  } finally { f.chat.destroy(); }
});

test('shared reset clears channel replies, used choices and pending callbacks', () => {
  const f = fixture();
  try {
    f.chat.switchView('sleepless');
    const reply = f.elements.get('reply-options').children.find((node) => node.textContent === '+1，连续一周凌晨三点才睡着');
    reply.emit('click'); const stale = f.callbacks.at(-1);
    f.writer.newVisit(true); f.host.emit('storage', { key: SharedSaveManager.EPOCH_KEY });
    assert.equal(f.timers.size, 0);
    f.chat.switchView('sleepless'); stale(); f.tick(2000);
    assert.doesNotMatch(f.text(), /抱抱，同一片天花板下还有我们|\+1，连续一周凌晨三点才睡着/);
    assert.ok(f.elements.get('reply-options').children.some((node) => node.textContent === '+1，连续一周凌晨三点才睡着'));
  } finally { f.chat.destroy(); }
});

test('confirmed local reset removes the 0333 intrusion and cancels the pending private reply', () => {
  for (const storage of [new MapStorage(), null]) {
    const f = fixture(storage);
    try {
      Object.keys(CLUES).slice(0, 6).forEach((id) => f.save.collect(id));
      f.host.emit('meilu:evidence');
      assert.match(f.text(), /0333 号访客，夜深了，请回到你的房间/);
      assert.equal(f.chat.conversation.choose('A', 0), true);
      const stale = f.callbacks.at(-1);
      f.save.newVisit(true); f.host.emit('meilu:reset');
      stale(); f.tick(2000);
      assert.equal(f.chat.conversation.getState().round, 0);
      assert.doesNotMatch(f.text(), /MEILU_007|0333 号访客|上个月刚去过/);
      assert.deepEqual(f.save.data.clues, []);
      assert.equal(f.elements.get('restart-chat').disabled, false);
      assert.equal(f.chat.conversation.choose('B', 0), true); f.tick(1500);
      assert.equal(f.chat.conversation.getState().round, 1);
    } finally { f.chat.destroy(); }
  }
});

test('LETTER 207 brings visitor 03 online with one persistent recruitment DM and reset clears it', () => {
  const f = fixture();
  try {
    assert.equal(f.elements.get('relay-presence').classList.contains('is-offline'), true);
    f.chat.switchView('visitor-03'); assert.doesNotMatch(f.text(), /交接通行码：N-0433/);
    f.chat.switchView('private');
    f.writer.collect('letter-207', 'patient'); f.host.emit('focus');
    assert.equal(f.elements.get('relay-presence').classList.contains('is-offline'), false);
    assert.equal(f.nav.find((node) => node.dataset.view === 'visitor-03').classList.contains('has-new-message'), true);
    f.chat.switchView('visitor-03');
    for (const type of ['focus', 'pageshow', 'meilu:evidence']) f.host.emit(type);
    assert.equal(f.text().split('交接通行码：N-0433').length - 1, 1);
    assert.match(f.text(), /亲姐姐|亲妹妹/);
    assert.equal(f.save.data.enrolled, false);
    const reloaded = fixture(f.storage);
    try { reloaded.chat.switchView('visitor-03'); assert.match(reloaded.text(), /交接通行码：N-0433/); }
    finally { reloaded.chat.destroy(); }
    f.save.newVisit(true); f.host.emit('meilu:reset');
    f.chat.switchView('visitor-03');
    assert.doesNotMatch(f.text(), /交接通行码：N-0433/);
    assert.equal(f.elements.get('relay-presence').classList.contains('is-offline'), true);
  } finally { f.chat.destroy(); }
});

test('echo eligibility starts at nine clues or a completed first patrol, with a bundled photo', () => {
  assert.equal(hasNightEcho({ clues: Array(8), run: {} }), false);
  assert.equal(hasNightEcho({ clues: Array(9), run: {} }), true);
  assert.equal(hasNightEcho({ clues: [], run: { tutorialComplete: true } }), true);
  assert.equal(hasNightEcho({ clues: [], run: { stage: 3, tutorialComplete: false } }), false);
  assert.ok(fs.existsSync(path.resolve(scene, ECHO_PHOTO)));
});

test('storage joins actual progress, preserves the six-clue rescue, and adds exactly one interrupted DM', () => {
  const f = fixture();
  try {
    f.collect(8);
    assert.match(f.text(), /员工交接内网/);
    assert.doesNotMatch(f.text(), /别信官网的满意度/);
    assert.equal(f.elements.get('contact-presence').classList.contains('is-offline'), false);
    f.collect(9);
    f.host.emit('storage', { key: SharedSaveManager.KEY }); f.host.emit('focus');
    assert.equal(f.text().split('别信官网的满意度，我看到……').length - 1, 1);
    assert.equal(f.elements.get('contact-signature').textContent, '已办理试住登记 · 0333 室');
    assert.equal(f.elements.get('contact-presence').classList.contains('is-offline'), true);
    f.chat.switchView('reviews'); f.chat.switchView('private');
    assert.match(f.elements.get('room-subtitle').textContent, /离线/);
    assert.equal(f.text().split('别信官网的满意度，我看到……').length - 1, 1);
  } finally { f.chat.destroy(); }
});

test('photo displays for exactly two visible seconds, pausing across channel and visibility changes', () => {
  const f = fixture();
  try {
    f.collect(9); f.tick(10000);
    assert.equal(f.save.data.run.nightEchoWithdrawn, false);
    f.chat.switchView('sleepless'); assert.equal(f.photos().length, 1);
    f.tick(700); f.chat.switchView('reviews'); f.tick(10000); f.chat.switchView('sleepless');
    f.tick(500); f.doc.hidden = true; f.doc.emit('visibilitychange'); f.tick(10000);
    assert.equal(f.save.data.run.nightEchoWithdrawn, false);
    f.doc.hidden = false; f.doc.emit('visibilitychange'); f.tick(799);
    assert.equal(f.photos().length, 1);
    f.tick(1);
    assert.equal(f.photos().length, 0);
    assert.match(f.text(), /\[该消息已被系统撤回\]/);
    assert.equal(f.save.data.run.nightEchoWithdrawn, true);
    f.host.emit('storage', { key: SharedSaveManager.KEY });
    assert.equal(f.text().split('[该消息已被系统撤回]').length - 1, 1);
    const reloaded = fixture(f.storage);
    try { reloaded.chat.switchView('sleepless'); assert.equal(reloaded.photos().length, 0); assert.match(reloaded.text(), /\[该消息已被系统撤回\]/); }
    finally { reloaded.chat.destroy(); }
  } finally { f.chat.destroy(); }
});

test('first patrol triggers without nine clues and the countdown waits for image loading', () => {
  const f = fixture(undefined, false);
  try {
    f.writer.data.run.tutorialComplete = true; f.writer.persist(); f.host.emit('storage', { key: SharedSaveManager.KEY });
    assert.match(f.text(), /别信官网的满意度/);
    f.chat.switchView('sleepless'); f.tick(10000);
    assert.equal(f.save.data.run.nightEchoWithdrawn, false);
    const image = f.photos()[0]; image.complete = true; image.naturalWidth = 960; image.emit('load');
    f.tick(2000); assert.equal(f.photos().length, 0);
  } finally { f.chat.destroy(); }
});

test('the channel drawer pauses the photograph and a failed image still withdraws safely', () => {
  const f = fixture(undefined, false);
  try {
    f.collect(9); f.chat.switchView('sleepless');
    assert.equal(f.elements.get('chat-app').classList.contains('has-night-photo'), true);
    f.photos()[0].emit('error'); f.tick(800);
    f.elements.get('open-sidebar').emit('click'); f.tick(10000);
    assert.equal(f.save.data.run.nightEchoWithdrawn, false);
    f.elements.get('close-sidebar').emit('click'); f.tick(1199);
    assert.equal(f.save.data.run.nightEchoWithdrawn, false);
    f.tick(1); assert.equal(f.save.data.run.nightEchoWithdrawn, true);
    assert.equal(f.elements.get('chat-app').classList.contains('has-night-photo'), false);
  } finally { f.chat.destroy(); }
});

test('reset cancels old callbacks, restores online state and lets the next visit trigger afresh', () => {
  const f = fixture();
  try {
    f.collect(9); f.chat.switchView('sleepless'); f.tick(900);
    const stale = f.callbacks.at(-1);
    f.writer.newVisit(); f.host.emit('storage', { key: SharedSaveManager.EPOCH_KEY }); stale();
    assert.equal(f.photos().length, 0);
    assert.equal(f.save.data.run.nightEchoWithdrawn, false);
    assert.equal(f.elements.get('contact-signature').textContent, '置顶私信 · 在线');
    assert.equal(f.elements.get('contact-presence').classList.contains('is-offline'), false);
    assert.ok(f.nav.every((button) => !button.classList.contains('has-new-message')));
    assert.equal(f.chat.conversation.getState().round, 0);
    assert.equal(f.nav.find((button) => button.dataset.view === 'private').attributes.get('aria-current'), 'page');
    f.chat.switchView('sleepless'); f.collect(9); assert.equal(f.photos().length, 1);
    f.chat.destroy(); f.tick(10000); stale();
    assert.equal(f.save.data.run.nightEchoWithdrawn, false);
    assert.equal(f.timers.size, 0);
  } finally { f.chat.destroy(); }
});

test('withdrawal syncs across open chat tabs and cannot return from a stale save', () => {
  const first = fixture(); const second = fixture(first.storage);
  try {
    first.collect(9); second.host.emit('storage', { key: SharedSaveManager.KEY });
    first.chat.switchView('sleepless'); second.chat.switchView('sleepless');
    first.tick(2000); second.host.emit('storage', { key: SharedSaveManager.KEY });
    assert.equal(second.photos().length, 0); assert.match(second.text(), /\[该消息已被系统撤回\]/);
    second.writer.persist();
    assert.equal(new SharedSaveManager(first.storage).data.run.nightEchoWithdrawn, true);
  } finally { first.chat.destroy(); second.chat.destroy(); }
});
