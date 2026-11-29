'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const scene = path.join(__dirname, '../public/scenes/care-home');
const scripts = ['role-state.js', 'shared-state.js', 'role-controller.js', 'ambience.js', 'game-core.js'].map((name) => ({
  name, source: fs.readFileSync(path.join(scene, name), 'utf8')
}));
const SETTINGS_KEY = 'meilu_audio_settings';
const OWNER_KEY = 'meilu_audio_owner';
const POSITION_KEY = 'meilu_audio_position';

function eventTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(listener);
    },
    removeEventListener(type, listener) { listeners.get(type)?.delete(listener); },
    emit(type, event = {}) { for (const listener of listeners.get(type) || []) listener(event); }
  };
}

// Separate VM globals and queued storage events model independent tabs. Tests
// choose delivery time so an old event can arrive after a newer local takeover.
function sharedStorage() {
  const values = new Map();
  const clients = [];
  return {
    connect(host) {
      const events = [];
      const notify = (key, oldValue, newValue) => {
        for (const client of clients) {
          if (client.host !== host) client.events.push({ key, oldValue, newValue, storageArea: client.storage });
        }
      };
      const storage = {
        get length() { return values.size; },
        key(index) { return [...values.keys()][index] ?? null; },
        getItem(key) { return values.get(key) ?? null; },
        setItem(key, value) {
          value = String(value);
          const oldValue = this.getItem(key);
          if (oldValue === value) return;
          values.set(key, value);
          notify(key, oldValue, value);
        },
        clear() {
          if (!values.size) return;
          values.clear();
          notify(null, null, null);
        }
      };
      clients.push({ host, events, storage });
      return { storage, events };
    },
    deliver(tab) {
      for (const event of tab.storageEvents.splice(0)) tab.host.emit('storage', event);
    }
  };
}

function createTab(t, shared, owner, hidden = false, page = 'home') {
  const events = [];
  const media = [];
  let inGesture = false;
  class FakeAudio {
    constructor(src) {
      Object.assign(this, eventTarget(), {
        src, readyState: 1, duration: 300, paused: true, error: null, plays: [], offset: 0,
        kind: src.includes('night-tension') ? 'night' : 'day'
      });
      media.push(this);
    }
    get currentTime() { return this.offset; }
    set currentTime(position) {
      this.offset = position;
      events.push({ type: 'seek', kind: this.kind, position, inGesture });
    }
    play() {
      this.plays.push(this.currentTime);
      events.push({ type: 'play', kind: this.kind, position: this.currentTime, inGesture });
      this.paused = false;
      return Promise.resolve();
    }
    pause() { this.paused = true; }
    load() { this.error = null; }
    removeAttribute() {}
  }
  const node = () => ({ connect() {}, disconnect() {}, start() {}, stop() {} });
  class FakeAudioContext {
    constructor() { this.state = 'suspended'; this.currentTime = 0; this.sampleRate = 8; this.destination = node(); }
    createGain() {
      return { ...node(), gain: { value: 0, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} } };
    }
    createMediaElementSource() { return node(); }
    createDynamicsCompressor() { return { ...node(), threshold: {}, ratio: {} }; }
    createBuffer(channels, length) { return { getChannelData() { return new Float32Array(length); } }; }
    createBufferSource() { return node(); }
    createBiquadFilter() { return { ...node(), frequency: { value: 0, setTargetAtTime() {} } }; }
    resume() {
      events.push({ type: 'context-resume', inGesture });
      this.state = 'running';
      return Promise.resolve();
    }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
  }
  const host = Object.assign(eventTarget(), { AudioContext: FakeAudioContext });
  const { storage, events: storageEvents } = shared.connect(host);
  host.localStorage = storage;
  const document = Object.assign(eventTarget(), {
    hidden, focused: !hidden, hasFocus() { return this.focused; },
    currentScript: { src: 'https://example.test/scenes/care-home/ambience.js' }
  });
  const sandbox = vm.createContext({ window: host, document, Audio: FakeAudio, URL, performance, setTimeout, clearTimeout });
  for (const script of scripts) vm.runInContext(script.source, sandbox, { filename: script.name });
  const { MeiluGame, SoundEngine, SharedSaveManager, GameState } = host.MeiluCore;
  // Omit unrelated UI construction, retaining real controller event handlers,
  // SharedSaveManager, SoundEngine.create/toggle/resume and AmbientPlayer.
  const game = Object.create(MeiluGame.prototype);
  game.page = page;
  game.audioOwner = owner;
  game.audioPreference = { enabled: false, updatedAt: 0 };
  game.round = null;
  game.save = new SharedSaveManager(storage);
  game.state = new GameState(game.save);
  game.sharedVisitId = game.save.visitId;
  game.sharedSignature = JSON.stringify(game.save.data);
  game.renderSound = (enabled, unavailable = false) => { game.renderedSound = { enabled, unavailable }; };
  for (const name of ['clearClueFlights', 'renderDesk', 'renderStage', 'restoreClues', 'checkEvidence', 'prepareNight', 'updateCameras', 'restoreMessages', 'renderMeta', 'dismissNurse', 'cancelHolds', 'pauseRound']) game[name] = () => {};
  game.sound = new SoundEngine((enabled, unavailable) => game.renderSound(enabled, unavailable));
  game.sound.audioOwner = owner;
  // Match the production order: onVisibility is bound before shared audio sync;
  // AmbientPlayer's own save listeners are installed lazily by SoundEngine.
  document.addEventListener('visibilitychange', () => game.onVisibility());
  game.bindSharedState();
  t.after(() => game.sound.ambience?.dispose());
  return {
    game, host, document, storage, storageEvents, media, events,
    gesture(action) {
      inGesture = true;
      try { return action(); } finally { inGesture = false; }
    },
    hide() { document.hidden = true; document.focused = false; document.emit('visibilitychange'); },
    focus() { document.hidden = false; document.focused = true; host.emit('focus'); }
  };
}

async function flush() { for (let index = 0; index < 8; index += 1) await Promise.resolve(); }
function position(tab) { return JSON.parse(tab.storage.getItem(POSITION_KEY)); }

async function handoff(t) {
  const shared = sharedStorage();
  const first = createTab(t, shared, 'tab-a');
  const second = createTab(t, shared, 'tab-b', true);
  await first.gesture(() => first.game.toggleSharedAudio());
  first.media[0].currentTime = 15;
  first.media[1].currentTime = 25;
  first.hide();
  shared.deliver(second);
  second.focus();
  await flush();
  assert.equal(second.storage.getItem(OWNER_KEY), 'tab-b');
  assert.equal(second.media[0].plays.at(-1), 15, 'a visible page resumes the last owner checkpoint');
  return { shared, first, second };
}

test('controller restores the latest global-off checkpoint in the enabling gesture before context resume and media play', async (t) => {
  const { shared, first, second } = await handoff(t);
  shared.deliver(first);
  second.media[0].currentTime = 50;
  second.media[1].currentTime = 60;
  await second.gesture(() => second.game.toggleSharedAudio());
  shared.deliver(first);
  assert.equal(first.game.audioPreference.enabled, false);
  assert.equal(first.game.sound.enabled, false);
  assert.deepEqual(position(first), { day: 50, night: 60 });
  assert.equal(first.media[0].currentTime, 15, 'the old tab still has its stale media until enabling');

  second.hide();
  first.focus();
  first.document.emit('pointerdown');
  first.events.length = 0;
  const enabling = first.gesture(() => first.game.toggleSharedAudio());
  // Assert before awaiting: deferring restore or play to a microtask must fail.
  assert.deepEqual(first.events, [
    { type: 'seek', kind: 'day', position: 50, inGesture: true },
    { type: 'seek', kind: 'night', position: 60, inGesture: true },
    { type: 'context-resume', inGesture: true },
    { type: 'play', kind: 'day', position: 50, inGesture: true }
  ]);
  await enabling;
  assert.equal(JSON.parse(first.storage.getItem(SETTINGS_KEY)).enabled, true);
  assert.equal(first.storage.getItem(OWNER_KEY), 'tab-a');
  first.media[0].currentTime = 55;
  first.hide();
  assert.deepEqual(position(first), { day: 55, night: 60 });
  shared.deliver(second);
  await second.game.sound.suspend();
  second.host.emit('pagehide');
  assert.deepEqual(position(first), { day: 55, night: 60 }, 'the former owner cannot overwrite the resumed checkpoint');
});

test('controller ignores a delayed owner event after reclaiming playback but suspends when the actual owner changes', async (t) => {
  const { shared, first, second } = await handoff(t);
  const delayed = first.storageEvents.splice(0).find((event) => event.key === OWNER_KEY && event.newValue === 'tab-b');
  assert.ok(delayed, 'another tab queued an actual owner storage event');
  second.media[0].currentTime = 50;
  second.media[1].currentTime = 60;
  second.hide();
  first.focus();
  await flush();
  assert.equal(first.storage.getItem(OWNER_KEY), 'tab-a');
  assert.equal(first.media[0].plays.at(-1), 50);
  assert.equal(first.media[0].paused, false);
  first.host.emit('storage', delayed);
  await flush();
  assert.equal(first.game.sound.context.state, 'running');
  assert.equal(first.media[0].paused, false, 'a stale newValue must not silence the actual current owner');
  assert.equal(first.game.sound.enabled, true);

  // Delay the losing window's blur; the actual owner event must still stop it.
  first.document.focused = false;
  second.focus();
  await flush();
  shared.deliver(first);
  await flush();
  assert.equal(first.storage.getItem(OWNER_KEY), 'tab-b');
  assert.equal(first.game.sound.context.state, 'suspended');
  assert.ok(first.media.every((audio) => audio.paused));
});

for (const page of ['chat', 'forum']) {
  test(`${page} never starts hospital audio or claims ownership when shared audio is enabled`, async (t) => {
    const shared = sharedStorage();
    const hospital = createTab(t, shared, 'hospital');
    await hospital.gesture(() => hospital.game.toggleSharedAudio());
    hospital.media[0].currentTime = 37;
    hospital.hide();
    const settings = hospital.storage.getItem(SETTINGS_KEY);
    const checkpoint = hospital.storage.getItem(POSITION_KEY);
    const external = createTab(t, shared, page, false, page);
    external.game.audioPreference = JSON.parse(settings);
    external.game.syncAudioPreference();
    external.focus();
    external.host.emit('pageshow');
    external.document.emit('visibilitychange');
    external.gesture(() => external.document.emit('pointerdown'));
    external.gesture(() => external.document.emit('keydown'));
    external.host.emit('storage', { key: SETTINGS_KEY });
    await external.gesture(() => external.game.toggleSharedAudio());
    await flush();
    assert.equal(external.media.length, 0, 'external pages must not even create hospital tracks');
    assert.equal(external.game.sound.enabled, false);
    assert.equal(external.game.renderedSound.enabled, false);
    assert.equal(external.storage.getItem(OWNER_KEY), 'hospital');
    assert.equal(external.storage.getItem(SETTINGS_KEY), settings, 'hospital audio preference stays enabled');
    assert.equal(external.storage.getItem(POSITION_KEY), checkpoint);

    external.hide();
    hospital.focus();
    await flush();
    assert.equal(hospital.media[0].paused, false);
    assert.equal(hospital.media[0].plays.at(-1), 37, 'returning to the hospital preserves playback progress');
  });
}

test('controller handles a cross-tab clear event by disabling audio while still refreshing the game save', async (t) => {
  const shared = sharedStorage();
  const first = createTab(t, shared, 'tab-a');
  const second = createTab(t, shared, 'tab-b', true);
  await first.gesture(() => first.game.toggleSharedAudio());
  first.game.save.collect('extra-chair');
  let refreshes = 0;
  const refresh = first.game.refreshSharedState.bind(first.game);
  first.game.refreshSharedState = () => { refreshes += 1; return refresh(); };
  second.storage.clear();
  assert.equal(first.storageEvents.length, 1);
  assert.equal(first.storageEvents[0].key, null);
  shared.deliver(first);
  await flush();
  assert.equal(first.storage.getItem(SETTINGS_KEY), null);
  assert.equal(first.game.audioPreference.enabled, false);
  assert.equal(first.game.sound.enabled, false);
  assert.equal(first.game.renderedSound.enabled, false);
  assert.equal(first.game.sound.context.state, 'suspended');
  assert.ok(first.media.every((audio) => audio.paused));
  assert.equal(refreshes, 1, 'clear still runs the existing save refresh');
  assert.equal(first.game.save.data.clues.includes('extra-chair'), true, 'refresh retains local game progress');
});
