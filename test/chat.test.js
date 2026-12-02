'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {
  ROOM_NAME, CONTACT, ROUNDS, SITE_CARD, TYPING_DELAY, SESSION_KEY,
  createState, selectChoice, receiveReply, createConversation, recordBriefing, createNotifier, initChat
} = require('../public/scenes/care-home/chat.js');

const scene = path.resolve(__dirname, '../public/scenes/care-home');

function clock() {
  let now = 0;
  let nextId = 0;
  const pending = new Map();
  const callbacks = [];
  return {
    pending, callbacks,
    setTimer(callback, delay) {
      callbacks.push(callback);
      pending.set(++nextId, { callback, at: now + delay });
      return nextId;
    },
    clearTimer(id) { pending.delete(id); },
    tick(duration) {
      const until = now + duration;
      for (;;) {
        const next = [...pending].filter(([, task]) => task.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        pending.delete(next[0]);
        now = next[1].at;
        next[1].callback();
      }
      now = until;
    }
  };
}

function harness() {
  const timers = clock();
  const updates = [];
  const complete = [];
  const conversation = createConversation({
    setTimer: timers.setTimer, clearTimer: timers.clearTimer,
    onChange: (state, reason) => updates.push({ state, reason }),
    onComplete: (state) => complete.push(state)
  });
  return { conversation, timers, updates, complete };
}

test('all four messages and every preset preserve the supplied Chinese script verbatim', () => {
  assert.equal(ROOM_NAME, '夜半树洞 · 城郊静养互助聊天室（在线 14 人）');
  assert.equal(CONTACT, '林间听风');
  assert.deepEqual(ROUNDS.map((round) => round.message), [
    '嗨，看你也在搜城郊疗养院？最近是不是睡得不太好，觉得日子过得太沉了？',
    '我上个月刚去过一家叫‘梅麓’的，环境确实没话说，满院桂花，每天上午十点阳光照在林荫路上，像时间停住了一样。',
    '……因为我留了个心眼，没在官网上点‘预约参观’，也没喝他们晚上八点半送的安神茶。记住，如果只是去看看，千万别让护士帮你反锁房门。',
    '有些事在聊天室里说不清，他们后台会盯着关键词。我把他们官网发你，你自己点进去看吧——注意看他们的院史和家属来信。'
  ]);
  assert.deepEqual(ROUNDS.map((round) => round.choices.map((choice) => choice.text)), [
    ['是啊，工作压力太大，想找个安静的山坡院子住几天。', '随便看看，听说半山那边有几家园林疗养院。'],
    ['听起来很不错，那你后来怎么回来了？'],
    ['反锁房门？疗养院为什么会有这种讲究？'],
    []
  ]);
  assert.deepEqual(ROUNDS[0].choices.map((choice) => choice.id), ['A', 'B']);
  assert.ok(Object.isFrozen(ROUNDS) && ROUNDS.every((round) => Object.isFrozen(round) && Object.isFrozen(round.choices)));
});

test('both first-round branches converge on the same four-message sequence without mutating prior state', () => {
  for (const first of ['A', 'B']) {
    let state = createState();
    for (let round = 0; round < 3; round += 1) {
      const before = JSON.stringify(state);
      const previous = state;
      const choice = round === 0 ? first : 'continue';
      state = selectChoice(state, choice, round);
      assert.equal(JSON.stringify(previous), before);
      assert.equal(state.phase, 'typing');
      assert.equal(state.history.at(-1).text, ROUNDS[round].choices.find((item) => item.id === choice).text);
      state = receiveReply(state);
      assert.equal(state.history.at(-1).text, ROUNDS[round + 1].message);
    }
    assert.equal(state.phase, 'complete');
    assert.equal(state.round, 3);
    assert.equal(state.history.length, 7);
    assert.deepEqual(state.history.filter((message) => message.sender === CONTACT).map((message) => message.text), ROUNDS.map((round) => round.message));
    assert.equal(receiveReply(state), state);
    assert.equal(selectChoice(state, 'A'), state);
  }
});

test('invalid, repeated and stale selections cannot append text or skip a round', () => {
  const initial = createState();
  assert.equal(selectChoice(initial, 'invalid'), initial);
  assert.equal(selectChoice(initial, 'A', 1), initial);
  assert.equal(receiveReply(initial), initial);
  const typing = selectChoice(initial, 'A', 0);
  assert.equal(selectChoice(typing, 'B', 0), typing);
  const second = receiveReply(typing);
  assert.equal(selectChoice(second, 'continue', 0), second);
  assert.equal(second.history.length, 3);
});

test('typing lasts exactly 1500ms, repeated clicks do nothing and completion fires only once', () => {
  const { conversation, timers, updates, complete } = harness();
  assert.equal(TYPING_DELAY, 1500);
  conversation.start();
  assert.equal(updates.length, 1);
  for (let round = 0; round < 3; round += 1) {
    assert.equal(conversation.choose(round === 0 ? 'B' : 'continue', round), true);
    assert.equal(conversation.choose(round === 0 ? 'A' : 'continue', round), false);
    assert.equal(timers.pending.size, 1);
    timers.tick(1499);
    assert.equal(conversation.getState().phase, 'typing');
    assert.equal(complete.length, 0);
    timers.tick(1);
    assert.equal(conversation.getState().round, round + 1);
  }
  assert.equal(complete.length, 1);
  assert.equal(timers.pending.size, 0);
  timers.callbacks.forEach((callback) => callback());
  assert.equal(complete.length, 1, 'already-fired callbacks cannot deliver again');
  assert.equal(conversation.getState().history.length, 7);
});

test('restart cancels the old timer and its stale callback cannot overwrite a new conversation', () => {
  const { conversation, timers } = harness();
  conversation.choose('A', 0);
  const oldCallback = timers.callbacks[0];
  timers.tick(500);
  conversation.reset();
  assert.equal(timers.pending.size, 0);
  conversation.choose('B', 0);
  oldCallback();
  assert.equal(conversation.getState().phase, 'typing');
  assert.equal(conversation.getState().history.at(-1).text, ROUNDS[0].choices[1].text);
  timers.tick(1500);
  assert.equal(conversation.getState().round, 1);
  assert.equal(conversation.getState().history.length, 3);
});

test('leaving the conversation or hiding the page pauses delivery and safely resumes one timer', () => {
  const { conversation, timers } = harness();
  conversation.choose('A', 0);
  timers.tick(800);
  conversation.pause();
  conversation.pause();
  assert.equal(timers.pending.size, 0);
  assert.equal(conversation.choose('B', 0), false);
  timers.callbacks[0]();
  timers.tick(10000);
  assert.equal(conversation.getState().round, 0);
  conversation.resume();
  conversation.resume();
  assert.equal(timers.pending.size, 1);
  timers.tick(1499);
  assert.equal(conversation.getState().phase, 'typing');
  timers.tick(1);
  assert.equal(conversation.getState().round, 1);
});

test('destroy invalidates callbacks and suppresses all later state changes', () => {
  const { conversation, timers, updates, complete } = harness();
  conversation.choose('A', 0);
  const state = conversation.getState();
  const count = updates.length;
  conversation.destroy();
  conversation.destroy();
  conversation.reset();
  conversation.resume();
  conversation.start();
  timers.callbacks[0]();
  assert.equal(conversation.choose('A', 0), false);
  assert.equal(conversation.getState(), state);
  assert.equal(timers.pending.size, 0);
  assert.equal(updates.length, count);
  assert.equal(complete.length, 0);
});

test('only the fourth message triggers briefing and storage touches only its own session key', () => {
  const timers = clock();
  const storage = new Map();
  const hospitalStorage = new Map([['meilu_care_save', 'existing hospital progress']]);
  const writes = [];
  let hospitalAccesses = 0;
  const host = {
    sessionStorage: { setItem(key, value) { writes.push([key, value]); storage.set(key, value); } },
    get localStorage() { hospitalAccesses += 1; throw Error('chat must not access hospital saves'); }
  };
  const conversation = createConversation({ setTimer: timers.setTimer, clearTimer: timers.clearTimer, onComplete: () => recordBriefing(host) });
  for (let round = 0; round < 3; round += 1) {
    assert.equal(writes.length, 0);
    conversation.choose(round === 0 ? 'A' : 'continue', round);
    assert.equal(writes.length, 0);
    timers.tick(1500);
  }
  assert.deepEqual(writes, [['meilu_chat_briefed', '1']]);
  assert.equal(SESSION_KEY, 'meilu_chat_briefed');
  assert.equal(hospitalAccesses, 0);
  assert.deepEqual([...storage], [['meilu_chat_briefed', '1']]);
  assert.equal(hospitalStorage.get('meilu_care_save'), 'existing hospital progress');
});

test('denied, unavailable and quota-exhausted sessionStorage fail silently', () => {
  for (const host of [null, {}, { get sessionStorage() { throw Error('denied'); } }, { sessionStorage: { setItem() { throw Error('quota'); } } }]) {
    assert.equal(recordBriefing(host), false);
  }
});

test('rich media card preserves the specified copy, original image and real local destination', () => {
  assert.deepEqual(SITE_CARD, {
    href: './index.html?from=chat&role=patient', image: './media/building.jpg', alt: '梅麓疗养院的院区建筑与庭院',
    title: '梅麓疗养院 MEILU CARE — 把日子，过得轻一点。',
    summary: '城郊半山园林式疗养院 · 24 小时照护 · 长期调养与康复训练',
    footer: 'asca-meilu.care · 点击进入官方网站 →'
  });
  assert.ok(fs.existsSync(path.resolve(scene, SITE_CARD.image)));
  assert.ok(fs.existsSync(path.resolve(scene, SITE_CARD.href.split('?')[0])));
});

test('CommonJS import and DOM-less evaluation require no window, document or browser audio', () => {
  const source = fs.readFileSync(path.join(scene, 'chat.js'), 'utf8');
  const sandbox = { module: { exports: {} } };
  vm.runInNewContext(source, sandbox);
  assert.equal(sandbox.module.exports.ROUNDS.length, 4);
  assert.equal(sandbox.module.exports.createState().phase, 'choosing');
  assert.equal(initChat({ getElementById: () => null }, {}), null);
});

test('unsupported and blocked audio stay silent, with no rejected promise escaping', async () => {
  for (const host of [{}, { AudioContext: class { constructor() { throw Error('blocked'); } } }, {
    AudioContext: class { state = 'suspended'; resume() { return Promise.reject(Error('autoplay blocked')); } close() { return Promise.reject(Error('closed')); } }
  }]) {
    const notifier = createNotifier(host);
    assert.equal(notifier.play(), false);
    assert.equal(await notifier.unlock(), false);
    notifier.destroy();
    assert.equal(await notifier.unlock(), false);
  }
});

test('notification uses a short synthesized tone and mute prevents playback', async () => {
  const tones = [];
  let resumed = 0;
  class Audio {
    state = 'suspended'; currentTime = 10; destination = {};
    resume() { resumed += 1; this.state = 'running'; return Promise.resolve(); }
    close() { return Promise.resolve(); }
    createOscillator() {
      const tone = { frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, disconnect() {}, start(at) { this.startAt = at; }, stop(at) { this.stopAt = at; } };
      tones.push(tone);
      return tone;
    }
    createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, disconnect() {} }; }
  }
  const notifier = createNotifier({ AudioContext: Audio });
  assert.equal(notifier.play(), false, 'initial attempt respects browser suspension');
  await notifier.unlock();
  assert.equal(resumed, 1);
  assert.equal(tones.length, 1);
  assert.ok(Math.abs(tones[0].stopAt - tones[0].startAt - .22) < .0001);
  notifier.setEnabled(false);
  assert.equal(notifier.play(), false);
  assert.equal(await notifier.unlock(), false);
  assert.equal(tones.length, 1);
  notifier.destroy();
});

test('chat declares its page role and ordered shared scripts without the hospital status block', () => {
  const html = fs.readFileSync(path.join(scene, 'chat.html'), 'utf8');
  const css = fs.readFileSync(path.join(scene, 'chat.css'), 'utf8');
  const home = fs.readFileSync(path.resolve(scene, '../../index.html'), 'utf8');
  assert.match(html, /lang="zh-CN"/);
  assert.match(html, /role="log"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /失眠与慢生活/);
  assert.match(html, /城郊疗养院口碑交流/);
  assert.match(html, /@林间听风/);
  assert.match(html, /<noscript>/);
  assert.match(html, /<body data-page="chat">/);
  assert.deepEqual([...html.matchAll(/<script src="\.\/([^"]+)" defer><\/script>/g)].map((match) => match[1].split('?')[0]), [
    'shared-ui.js', 'role-state.js', 'shared-state.js', 'role-controller.js', 'ambience.js', 'game-core.js', 'app.js', 'chat.js'
  ]);
  assert.doesNotMatch(html, /id="chat-visitor-status"/);
  assert.doesNotMatch(html, /id="chat-clue-count"/);
  assert.doesNotMatch(html, /class="chat-game-status"/);
  assert.doesNotMatch(html, /id="(?:visitor-status|descent|notebook-toggle)"/);
  assert.ok(html.indexOf('href="./styles.css"') < html.indexOf('href="./chat.css"'));
  assert.match(html, /href="\.\/styles\.css"/);
  assert.match(html, /href="\.\/chat\.css"/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /\.message-text\s*\{[^}]*font-size:\s*16px/);
  assert.match(home, /href="\.\/scenes\/care-home\/chat\.html"/);
  assert.match(home, /href="\.\/scenes\/care-home\/"/);
  assert.match(home, /推荐 · 聊天序章/);
  assert.match(home, /2 个入口 · 1 个情景/);
});

test('the rendered fourth-round website card opens a new tab with noopener and keeps the conversation intact', () => {
  const timers = clock();
  const writes = [];
  const doc = { hidden: false, addEventListener() {}, removeEventListener() {} };
  class Element {
    constructor(tag = 'div') {
      this.tagName = tag.toUpperCase();
      this.dataset = {};
      this.children = [];
      this.attributes = new Map();
      this.listeners = new Map();
      this.classList = { toggle() {}, remove() {} };
    }
    append(...elements) { this.children.push(...elements); }
    replaceChildren(...elements) { this.children = elements; }
    setAttribute(name, value) { this.attributes.set(name, value); }
    removeAttribute(name) { this.attributes.delete(name); }
    addEventListener(type, handler) { this.listeners.set(type, handler); }
    removeEventListener(type) { this.listeners.delete(type); }
    querySelectorAll() { return []; }
    querySelector() { return this.children.find((child) => child.tagName === 'BUTTON') || null; }
    contains(element) { return this === element || this.children.some((child) => child.contains(element)); }
    focus() { doc.activeElement = this; }
    scrollTo() {}
  }
  const html = fs.readFileSync(path.join(scene, 'chat.html'), 'utf8');
  const elements = new Map([...html.matchAll(/id="([^"]+)"/g)].map((match) => [match[1], new Element()]));
  doc.body = new Element('body');
  doc.activeElement = doc.body;
  doc.getElementById = (id) => elements.get(id) || null;
  doc.createElement = (tag) => new Element(tag);
  const host = {
    addEventListener() {}, removeEventListener() {},
    sessionStorage: { setItem(key, value) { writes.push([key, value]); } }
  };
  const sandbox = { module: { exports: {} }, setTimeout: timers.setTimer, clearTimeout: timers.clearTimer, setInterval, clearInterval };
  vm.runInNewContext(fs.readFileSync(path.join(scene, 'chat.js'), 'utf8'), sandbox);
  const chat = sandbox.module.exports.initChat(doc, host);
  assert.match(elements.get('date-label').textContent, /· 今夜 23:54$/);
  assert.equal(elements.get('messages').children[0].children[1].children[0].children[1].textContent, '23:54');
  for (let round = 0; round < 3; round += 1) {
    chat.conversation.choose(round === 0 ? 'A' : 'continue', round);
    timers.tick(1500);
  }
  const pair = elements.get('messages').children.find((element) => element.className === 'chat-link-pair');
  assert.equal(pair.children.length, 1, 'Lin only shares the hospital website in private messages');
  assert.equal(elements.get('reply-label').textContent, '官网链接已送达');
  assert.equal(elements.get('composer-note').textContent, '官网将在新标签页打开。保持这个聊天室在线。');
  const card = pair.children[0];
  assert.equal(card.href, SITE_CARD.href);
  assert.equal(card.target, '_blank');
  assert.equal(card.rel, 'noopener');
  assert.equal(card.children[1].children[1].textContent, SITE_CARD.title);
  assert.equal(chat.conversation.getState().phase, 'complete');
  assert.equal(chat.conversation.getState().history.length, 7);
  card.listeners.get('click')();
  assert.ok(writes.every(([key, value]) => key === SESSION_KEY && value === '1'));
  chat.destroy();
  assert.equal(timers.pending.size, 0);
});

test('all channels contain complete records and distinct rich media', () => {
  const { CHANNELS, STICKERS, FORUM_CARD, stickerMarkup, animatedMarkup } = require('../public/scenes/care-home/chat.js');
  assert.equal(CHANNELS.sleepless.length, 8);
  assert.equal(CHANNELS.reviews.length, 7);
  assert.equal(CHANNELS['visitor-12'].length, 2);
  assert.equal(CHANNELS['visitor-03'].length, 3);
  assert.equal(Object.keys(STICKERS).length, 6);
  for (const key of Object.keys(STICKERS)) assert.match(stickerMarkup(key), /viewBox="0 0 220 220"/);
  assert.match(animatedMarkup('rain'), /gif-second/);
  assert.match(animatedMarkup('signal'), /04:33/);
  assert.equal(FORUM_CARD.href, './pages/forum.html');
  assert.equal(CHANNELS.reviews.find((m) => m.evidence)?.evidence, 'chat-rumor');
  assert.equal(CHANNELS['visitor-03'].at(-1).evidence, 'chat-gate');
  assert.doesNotMatch(fs.readFileSync(path.join(scene, 'chat.html'), 'utf8'), /id="info-panel"/);
});
