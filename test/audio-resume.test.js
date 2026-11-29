'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { AmbientPlayer, POSITION_KEY } = require('../public/scenes/care-home/ambience.js');

const root = path.resolve(__dirname, '..');
const scene = path.join(root, 'public/scenes/care-home');
const source = fs.readFileSync(path.join(scene, 'ambience.js'), 'utf8');

function eventTarget() {
  const listeners = new Map();
  return {
    listeners,
    addEventListener(type, callback) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(callback);
    },
    removeEventListener(type, callback) { listeners.get(type)?.delete(callback); },
    emit(type) { for (const callback of listeners.get(type) || []) callback(); }
  };
}

function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  const writes = [];
  return {
    values, writes,
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { writes.push([key, value]); values.set(key, value); }
  };
}

function harness({ saved, store = storage(saved), browser = false, readyState = 1, options = {} } = {}) {
  const media = [];
  class FakeAudio {
    constructor(src) {
      Object.assign(this, eventTarget());
      Object.assign(this, { src, readyState, duration: 90, currentTime: 0, paused: true, error: null, plays: [], rejectPlay: false });
      media.push(this);
    }
    play() {
      this.plays.push(this.currentTime);
      if (this.rejectPlay) return Promise.reject(new Error('NotAllowedError'));
      this.paused = false;
      return Promise.resolve();
    }
    pause() { this.paused = true; }
    load() { this.error = null; }
    removeAttribute(name) { if (name === 'src') this.src = ''; }
  }
  const context = {
    currentTime: 0,
    createGain() {
      return { gain: { value: 0, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {}, disconnect() {} };
    },
    createMediaElementSource() { return { connect() {}, disconnect() {} }; }
  };
  const host = Object.assign(eventTarget(), { localStorage: store, location: { href: 'https://example.test/scenes/care-home/pages/archive.html' } });
  const document = Object.assign(eventTarget(), { currentScript: { src: 'https://example.test/scenes/care-home/ambience.js' }, hidden: false });
  let Player = AmbientPlayer;
  if (browser) {
    const sandbox = { window: host, document, Audio: FakeAudio, URL, setTimeout, clearTimeout };
    vm.runInNewContext(source, sandbox, { filename: 'ambience.js' });
    Player = host.MeiluAmbience.AmbientPlayer;
  }
  const player = new Player(context, {}, browser ? options : { storage: store, Audio: FakeAudio, ...options });
  return { player, media, context, store, host, document };
}

const plain = (value) => JSON.parse(JSON.stringify(value));

test('position snapshots restore both tracks on construction without document, autoplay or save mutations', () => {
  assert.equal(POSITION_KEY, 'meilu_audio_position');
  const h = harness({ saved: { [POSITION_KEY]: JSON.stringify({ day: 12.25, night: 34.5 }), meilu_care_save: 'keep', meilu_audio_settings: 'keep' } });
  assert.deepEqual(h.player.snapshot(), { day: 12.25, night: 34.5 });
  assert.deepEqual(h.media.map((audio) => audio.currentTime), [12.25, 34.5]);
  assert.ok(h.media.every((audio) => audio.paused && audio.plays.length === 0));
  assert.equal(h.store.writes.length, 0);
  h.player.dispose();
});

test('browser defaults resolve audio from the ambience script URL even on nested pages', () => {
  const h = harness({ browser: true, saved: { [POSITION_KEY]: '{"day":11,"night":22}' } });
  assert.deepEqual(h.media.map((audio) => audio.src), [
    'https://example.test/scenes/care-home/assets/audio/day-garden.ogg',
    'https://example.test/scenes/care-home/assets/audio/night-tension.ogg'
  ]);
  assert.deepEqual(plain(h.player.snapshot()), { day: 11, night: 22 });
  assert.equal(h.host.listeners.has('storage'), false, 'the core owns cross-tab audio preference and exclusivity');
  h.player.dispose();
});

test('explicit audio base, storage and Audio constructor override browser defaults', () => {
  const override = storage({ [POSITION_KEY]: '{"day":9,"night":18}' });
  const h = harness({ browser: true, options: { baseUrl: 'https://cdn.example.test/care-home/ambience.js', storage: override } });
  assert.equal(h.media[0].src, 'https://cdn.example.test/care-home/assets/audio/day-garden.ogg');
  assert.deepEqual(plain(h.player.snapshot()), { day: 9, night: 18 });
  h.player.suspend();
  assert.deepEqual(plain(JSON.parse(override.values.get(POSITION_KEY))), { day: 9, night: 18 });
  assert.equal(h.store.writes.length, 0);
  h.player.dispose();
});

test('suspend saves both independent offsets and a fresh player resumes each desired track', async () => {
  const store = storage({ meilu_care_save: 'hospital progress', meilu_audio_settings: 'preference' });
  const first = harness({ store });
  await first.player.resume();
  first.media[0].currentTime = 17.5;
  first.media[1].currentTime = 29.75;
  first.player.suspend();
  assert.deepEqual(JSON.parse(store.values.get(POSITION_KEY)), { day: 17.5, night: 29.75 });
  assert.ok(first.media.every((audio) => audio.paused));
  first.player.dispose();
  const next = harness({ store });
  await next.player.resume();
  assert.deepEqual(next.media[0].plays, [17.5]);
  next.player.suspend();
  await next.player.setStage(4);
  await next.player.resume();
  assert.deepEqual(next.media[1].plays, [29.75]);
  assert.ok(store.writes.every(([key]) => key === POSITION_KEY));
  assert.equal(store.values.get('meilu_care_save'), 'hospital progress');
  assert.equal(store.values.get('meilu_audio_settings'), 'preference');
  next.player.dispose();
});

test('two browser players sharing MapStorage prevent stale owner saves and restore the latest handoff position', async () => {
  const ownerKey = 'meilu_audio_owner';
  const store = storage({ [ownerKey]: 'tab-a', [POSITION_KEY]: '{"day":5,"night":9}' });
  const first = harness({ browser: true, store, options: { ownerId: 'tab-a' } });
  const second = harness({ browser: true, store, options: { ownerId: 'tab-b' } });
  try {
    await first.player.resume();
    first.media[0].currentTime = 11;
    first.media[1].currentTime = 19;
    first.player.suspend();
    assert.deepEqual(JSON.parse(store.values.get(POSITION_KEY)), { day: 11, night: 19 }, 'owner pause saves normally');

    store.setItem(ownerKey, 'tab-b');
    assert.deepEqual(plain(second.player.restore()), { day: 11, night: 19 });
    await second.player.resume();
    second.media[0].currentTime = 41;
    second.media[1].currentTime = 53;
    second.host.emit('pagehide');
    assert.equal(second.media[0].paused, false);
    const latest = store.values.get(POSITION_KEY);
    const writes = store.writes.length;
    first.player.suspend();
    first.document.hidden = true;
    first.document.emit('visibilitychange');
    first.host.emit('pagehide');
    first.player.stop();
    assert.equal(store.writes.length, writes, 'old owner suspend/hidden/pagehide/stop never writes');
    assert.equal(store.values.get(POSITION_KEY), latest);

    store.setItem(ownerKey, 'tab-a');
    assert.deepEqual(plain(first.player.restore()), { day: 41, night: 53 }, 'restore reads the new owner offsets instead of the old local snapshot');
    await first.player.resume();
    assert.equal(first.media[0].plays.at(-1), 41);
    first.media[0].currentTime = 52;
    first.media[1].currentTime = 68;
    first.player.suspend();
    assert.deepEqual(JSON.parse(store.values.get(POSITION_KEY)), { day: 52, night: 68 });
    const saved = store.values.get(POSITION_KEY);
    const count = store.writes.length;
    second.player.suspend();
    second.document.hidden = true;
    second.document.emit('visibilitychange');
    second.host.emit('pagehide');
    second.player.dispose();
    assert.equal(store.writes.length, count, 'former owner dispose also cannot overwrite the current owner');
    assert.equal(store.values.get(POSITION_KEY), saved);
  } finally {
    first.player.dispose();
    second.player.dispose();
  }
});

test('current owner stop persists zero; browser without owner identity cannot overwrite another owner', () => {
  const ownerKey = 'meilu_audio_owner';
  const store = storage({ [ownerKey]: 'active', [POSITION_KEY]: '{"day":12,"night":24}' });
  const owner = harness({ browser: true, store, options: { ownerId: 'active' } });
  const unidentified = harness({ browser: true, store });
  try {
    unidentified.media[0].currentTime = 77;
    unidentified.player.suspend();
    unidentified.host.emit('pagehide');
    assert.equal(store.writes.length, 0);
    owner.player.stop();
    assert.deepEqual(JSON.parse(store.values.get(POSITION_KEY)), { day: 0, night: 0 });
    assert.equal(store.values.get(ownerKey), 'active', 'the player never changes tab ownership');
    const count = store.writes.length;
    unidentified.player.dispose();
    assert.equal(store.writes.length, count);
    store.values.delete(ownerKey);
    const noOwner = harness({ browser: true, store, options: { ownerId: 'unclaimed' } });
    noOwner.media[0].currentTime = 8;
    noOwner.player.suspend();
    assert.deepEqual(JSON.parse(store.values.get(POSITION_KEY)), { day: 8, night: 0 }, 'an absent owner key permits position saves');
    noOwner.player.dispose();
  } finally {
    owner.player.dispose();
    unidentified.player.dispose();
  }
});

test('CommonJS without ownerId keeps legacy saves; an explicit ownerId enables the same ownership guard', () => {
  const store = storage({ meilu_audio_owner: 'other', [POSITION_KEY]: '{"day":1,"night":2}' });
  const legacy = harness({ store });
  legacy.media[0].currentTime = 15;
  legacy.player.suspend();
  assert.deepEqual(JSON.parse(store.values.get(POSITION_KEY)), { day: 15, night: 2 });
  legacy.player.dispose();
  const guarded = harness({ store, options: { ownerId: 'mine' } });
  guarded.media[0].currentTime = 30;
  const count = store.writes.length;
  guarded.player.suspend();
  guarded.player.stop();
  guarded.player.dispose();
  assert.equal(store.writes.length, count);
  assert.deepEqual(JSON.parse(store.values.get(POSITION_KEY)), { day: 15, night: 2 });
});

test('restore accepts an explicit snapshot and defers seeks until metadata, preserving unsought positions', async () => {
  const h = harness({ readyState: 0, saved: { [POSITION_KEY]: '{"day":123.5,"night":19}' } });
  assert.deepEqual(h.media.map((audio) => audio.currentTime), [0, 0]);
  assert.deepEqual(h.player.snapshot(), { day: 123.5, night: 19 });
  h.player.suspend();
  assert.deepEqual(JSON.parse(h.store.values.get(POSITION_KEY)), { day: 123.5, night: 19 });
  h.media[0].readyState = 1;
  h.media[0].emit('loadedmetadata');
  assert.equal(h.media[0].currentTime, 33.5, 'loop positions wrap to the decoded duration');
  h.media[1].readyState = 1;
  h.media[1].emit('durationchange');
  assert.equal(h.media[1].currentTime, 19);
  assert.deepEqual(h.player.restore({ day: 5.5 }), { day: 5.5, night: 19 });
  assert.ok(h.media.every((audio) => audio.plays.length === 0));
  await h.player.resume();
  assert.deepEqual(h.media[0].plays, [5.5]);
  h.player.dispose();
});

test('failed pre-metadata seeks retry safely and a zero-duration track waits for durationchange', () => {
  const h = harness();
  let offset = 0;
  let blocked = true;
  Object.defineProperty(h.media[0], 'currentTime', {
    get() { return offset; },
    set(value) { if (blocked) throw new Error('InvalidStateError'); offset = value; }
  });
  h.media[1].duration = 0;
  assert.doesNotThrow(() => h.player.restore({ day: 15, night: 25 }));
  assert.deepEqual(h.player.snapshot(), { day: 15, night: 25 });
  blocked = false;
  h.media[0].emit('loadedmetadata');
  h.media[1].duration = 90;
  h.media[1].emit('durationchange');
  assert.deepEqual(h.media.map((audio) => audio.currentTime), [15, 25]);
  h.player.dispose();
});

test('autoplay rejection preserves restored position and explicit resume retries inside the gesture', async () => {
  const h = harness({ saved: { [POSITION_KEY]: '{"day":7.25,"night":13}' } });
  h.media[0].rejectPlay = true;
  assert.equal(await h.player.resume(), false);
  assert.deepEqual(h.player.snapshot(), { day: 7.25, night: 13 });
  assert.equal(await h.player.setStage(1), false);
  assert.equal(h.media[0].plays.length, 1);
  h.media[0].rejectPlay = false;
  const retry = h.player.resume();
  assert.deepEqual(h.media[0].plays, [7.25, 7.25], 'play is called before resume returns');
  assert.equal(await retry, true);
  h.player.dispose();
});

test('hidden/pagehide save positions only and dispose removes every owned event listener', async () => {
  const h = harness({ browser: true });
  await h.player.resume();
  h.media[0].currentTime = 10;
  h.document.emit('visibilitychange');
  assert.equal(h.store.writes.length, 0, 'visible changes do not save');
  h.document.hidden = true;
  h.document.emit('visibilitychange');
  assert.deepEqual(JSON.parse(h.store.values.get(POSITION_KEY)), { day: 10, night: 0 });
  assert.equal(h.media[0].paused, false, 'the core, not this save listener, controls playback');
  h.media[1].currentTime = 20;
  h.host.emit('pagehide');
  assert.deepEqual(JSON.parse(h.store.values.get(POSITION_KEY)), { day: 10, night: 20 });
  h.player.dispose();
  const count = h.store.writes.length;
  h.host.emit('pagehide');
  h.document.emit('visibilitychange');
  assert.equal(h.store.writes.length, count);
  assert.ok([...h.host.listeners.values(), ...h.document.listeners.values()].every((callbacks) => callbacks.size === 0));
  assert.ok(h.media.every((audio) => [...audio.listeners.values()].every((callbacks) => callbacks.size === 0)));
});

test('dispose saves positions before releasing media; stop intentionally persists zero offsets', () => {
  const h = harness({ saved: { [POSITION_KEY]: '{"day":12,"night":24}' } });
  h.player.dispose();
  assert.deepEqual(JSON.parse(h.store.values.get(POSITION_KEY)), { day: 12, night: 24 });
  const reset = harness({ store: h.store, readyState: 0 });
  reset.player.stop();
  reset.media.forEach((audio) => { audio.readyState = 1; audio.emit('loadedmetadata'); });
  assert.deepEqual(reset.player.snapshot(), { day: 0, night: 0 });
  assert.deepEqual(JSON.parse(h.store.values.get(POSITION_KEY)), { day: 0, night: 0 });
  reset.player.dispose();
});

test('corrupt, hostile, nonfinite and unavailable position storage never prevents playback', async () => {
  for (const raw of ['not-json', 'null', '[]', '42', '{"day":-1,"night":"23"}', '{"day":1e999,"night":false}']) {
    const h = harness({ saved: { [POSITION_KEY]: raw } });
    assert.deepEqual(h.player.snapshot(), { day: 0, night: 0 });
    assert.equal(await h.player.resume(), true);
    h.player.restore({ day: NaN, night: Infinity });
    assert.deepEqual(h.player.snapshot(), { day: 0, night: 0 });
    h.player.dispose();
  }
  for (const store of [null, { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); } }]) {
    const h = harness({ store });
    assert.equal(await h.player.resume(), true);
    assert.doesNotThrow(() => h.player.suspend());
    assert.doesNotThrow(() => h.player.dispose());
  }
});

test('browser-denied localStorage falls back to in-memory positions', async () => {
  const h = harness({ browser: true, options: { storage: null } });
  h.player.dispose();
  Object.defineProperty(h.host, 'localStorage', { get() { throw new Error('SecurityError'); } });
  const sandbox = { window: h.host, document: h.document, Audio: class {}, URL, setTimeout, clearTimeout };
  vm.runInNewContext(source, sandbox);
  const player = new h.host.MeiluAmbience.AmbientPlayer(h.context, {}, { Audio: class {
    currentTime = 0;
    addEventListener() {}
    removeEventListener() {}
    pause() {}
    removeAttribute() {}
    load() {}
  } });
  assert.deepEqual(plain(player.restore({ day: 3, night: 6 })), { day: 3, night: 6 });
  assert.doesNotThrow(() => player.dispose());
});

test('bundled OGG derivatives retain the original CC0 sources and match actual Vorbis bytes and hashes', () => {
  const directory = path.join(scene, 'assets/audio');
  const records = JSON.parse(fs.readFileSync(path.join(directory, 'sources.json'), 'utf8'));
  const derivatives = records.filter((entry) => entry.spec.endsWith('.ogg'));
  assert.deepEqual(derivatives.map((entry) => entry.spec), ['day-garden.ogg', 'night-tension.ogg']);
  for (const record of derivatives) {
    const original = records.find((entry) => entry.spec === record.derived_from.spec);
    const bytes = fs.readFileSync(path.join(directory, record.spec));
    assert.equal(record.source.license, 'CC0 1.0 Universal');
    assert.equal(record.source.artist, original.source.artist);
    assert.equal(record.source.original_url, original.source.original_url);
    assert.equal(record.derived_from.sha256, original.checks.sha256);
    assert.equal(record.transformation.codec, 'libvorbis');
    assert.equal(record.transformation.lossless, false);
    assert.equal(record.checks.unmodified_original, false);
    assert.equal(record.checks.content_type, 'audio/ogg');
    assert.equal(bytes.subarray(0, 4).toString(), 'OggS');
    assert.ok(bytes.includes(Buffer.from('\x01vorbis')));
    assert.equal(bytes.length, record.checks.bytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), record.checks.sha256);
    assert.equal(bytes.subarray(0, 16).toString('hex'), record.checks.prefix_hex);
  }
});

test('HTTP serves every chat script and nested-page audio URL without 404 and with OGG MIME', { timeout: 15000 }, async (t) => {
  const child = spawn(process.execPath, [path.join(root, 'index.js')], {
    cwd: root, env: { ...process.env, SERVER_PORT: '0' }, stdio: ['ignore', 'pipe', 'pipe']
  });
  const exited = once(child, 'exit');
  t.after(async () => { child.kill(); await exited; });
  const base = await new Promise((resolve, reject) => {
    let output = '';
    child.on('error', reject);
    child.on('exit', (code) => reject(new Error(`server exited ${code}: ${output}`)));
    child.stderr.on('data', (chunk) => { output += chunk; });
    child.stdout.on('data', (chunk) => {
      output += chunk;
      const port = output.match(/Server running on http:\/\/0\.0\.0\.0:(\d+)/)?.[1];
      if (port) resolve(`http://127.0.0.1:${port}`);
    });
  });
  const chat = await fetch(`${base}/scenes/care-home/chat.html`);
  assert.equal(chat.status, 200);
  const html = await chat.text();
  const assets = [...html.matchAll(/(?:src|href)="(\.\/[^"]+\.(?:js|css))"/g)].map((match) => match[1]);
  const urls = new Set(assets.map((asset) => new URL(asset, `${base}/scenes/care-home/chat.html`).href));
  const audio = harness({ options: { baseUrl: `${base}/scenes/care-home/ambience.js` } });
  audio.media.forEach((media) => urls.add(media.src));
  audio.player.dispose();
  for (const url of urls) {
    const response = await fetch(url, { method: 'HEAD' });
    assert.equal(response.status, 200, url);
    if (url.endsWith('.ogg')) assert.equal(response.headers.get('content-type'), 'audio/ogg');
  }
});
