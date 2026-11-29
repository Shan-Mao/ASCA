'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');
const { AmbientPlayer } = require('../public/scenes/care-home/ambience.js');

const scenePath = path.join(__dirname, '../public/scenes/care-home');
const source = fs.readFileSync(path.join(scenePath, 'ambience.js'), 'utf8');

function harness({ failSourceAt = 0, create = true } = {}) {
  const media = [];
  const timers = new Map();
  const notices = [];
  let wallTime = 0;
  let timerId = 0;
  class FakeAudio {
    constructor(src) {
      this.src = src;
      this.paused = true;
      this.currentTime = 0;
      this.error = null;
      this.requests = [];
      this.listeners = new Map();
      this.pauses = 0;
      this.loads = 0;
      media.push(this);
    }
    play() {
      if (this.throwOnPlay) throw new Error('play blocked');
      this.paused = false;
      const request = {};
      const promise = new Promise((resolve, reject) => Object.assign(request, { resolve, reject }));
      this.requests.push(request);
      return promise;
    }
    pause() { this.paused = true; this.pauses += 1; }
    load() { this.loads += 1; this.error = null; }
    removeAttribute(name) { if (name === 'src') this.src = ''; }
    addEventListener(name, callback) { this.listeners.set(name, callback); }
    removeEventListener(name, callback) {
      if (this.listeners.get(name) === callback) this.listeners.delete(name);
    }
    emitError() {
      this.error = { code: 3 };
      this.listeners.get('error')?.();
    }
    succeed(index = this.requests.length - 1, revive = false) {
      if (revive) this.paused = false;
      this.requests[index].resolve();
    }
    reject(index = this.requests.length - 1) { this.requests[index].reject(new Error('blocked or decode failed')); }
  }
  function node() {
    return {
      connections: [], disconnected: 0,
      connect(output) { this.connections.push(output); },
      disconnect() { this.disconnected += 1; }
    };
  }
  const context = {
    currentTime: 0, gains: [], sources: [], contextCalls: [], sourceCalls: 0,
    createGain() {
      const gainNode = node();
      gainNode.gain = {
        value: 1, events: [],
        cancelScheduledValues(time) { this.events.push(['cancel', time]); },
        setValueAtTime(value, time) { this.value = value; this.events.push(['set', value, time]); },
        linearRampToValueAtTime(value, time) { this.events.push(['ramp', value, time]); }
      };
      this.gains.push(gainNode);
      return gainNode;
    },
    createMediaElementSource(audio) {
      this.sourceCalls += 1;
      if (this.sourceCalls === failSourceAt) throw new Error('media source creation failed');
      const sourceNode = node();
      sourceNode.media = audio;
      this.sources.push(sourceNode);
      return sourceNode;
    },
    resume() { this.contextCalls.push('resume'); },
    suspend() { this.contextCalls.push('suspend'); },
    close() { this.contextCalls.push('close'); }
  };
  const sandbox = {
    Audio: FakeAudio, window: {}, module: { exports: {} },
    setTimeout(fn, delay) {
      const id = ++timerId;
      timers.set(id, { fn, at: wallTime + delay });
      return id;
    },
    clearTimeout(id) { timers.delete(id); }
  };
  vm.runInNewContext(source, sandbox, { filename: 'ambience.js' });
  const output = { name: 'existing master' };
  const Player = sandbox.module.exports.AmbientPlayer;
  const player = create ? new Player(context, output) : null;
  if (player) player.onChange = (playing, detail) => notices.push({ playing, ...detail });
  function advance(ms) {
    wallTime += ms;
    context.currentTime += ms / 1000;
    for (const [id, timer] of [...timers]) {
      if (timer.at <= wallTime && timers.delete(id)) timer.fn();
    }
  }
  return { player, Player, sandbox, output, media, context, timers, notices, advance };
}

async function startDay(h) {
  const result = h.player.resume();
  h.media[0].succeed();
  assert.equal(await result, true);
  h.advance(1500);
}

function lastRamp(gain) { return gain.events.filter(([type]) => type === 'ramp').at(-1); }
function lastSet(gain) { return gain.events.filter(([type]) => type === 'set').at(-1); }
async function flush() { await Promise.resolve(); await Promise.resolve(); }

// No network, real audio device, wall-clock waits, or global monkey-patching.
test('CommonJS and browser exports expose the same constructor API', () => {
  assert.equal(typeof AmbientPlayer, 'function');
  const h = harness();
  assert.equal(h.sandbox.window.MeiluAmbience.AmbientPlayer, h.Player);
  for (const name of ['setStage', 'resume', 'suspend', 'stop', 'dispose']) {
    assert.equal(typeof h.player[name], 'function');
  }
});

test('construction makes exactly two silent looped local channels routed only to output', () => {
  const h = harness();
  assert.equal(h.media.length, 2);
  assert.deepEqual(h.media.map((audio) => audio.src), ['assets/audio/day-garden.ogg', 'assets/audio/night-tension.ogg']);
  h.media.forEach((audio, index) => {
    assert.equal(audio.volume, .35);
    assert.equal(audio.loop, true);
    assert.equal(audio.preload, 'none');
    assert.equal(audio.requests.length, 0);
    assert.equal(h.context.gains[index].gain.value, 0);
    assert.deepEqual(h.context.sources[index].connections, [h.context.gains[index]]);
    assert.deepEqual(h.context.gains[index].connections, [h.output]);
  });
  assert.deepEqual(h.context.contextCalls, []);
  assert.equal(h.timers.size, 0);
});

test('first resume synchronously invokes play, with a 1.5 second fade only after success', async () => {
  const h = harness();
  const result = h.player.resume();
  assert.equal(h.media[0].requests.length, 1, 'play starts within the gesture call stack');
  assert.equal(h.context.gains[0].gain.events.length, 0);
  assert.equal(h.notices.length, 0);
  h.media[0].succeed();
  assert.equal(await result, true);
  assert.deepEqual(lastRamp(h.context.gains[0].gain), ['ramp', 1, 1.5]);
  assert.deepEqual(h.notices, [{ playing: true, stage: 0, kind: 'day', reason: 'playing' }]);
});

test('only stages 2, 4, 5 select night; stage changes before resume never play', async () => {
  for (const stage of [0, 1, 2, 3, 4, 5, 6, -1, 7, undefined]) {
    const h = harness();
    assert.equal(await h.player.setStage(stage), false);
    assert.deepEqual(h.media.map((audio) => audio.requests.length), [0, 0]);
    const pending = h.player.resume();
    const index = [2, 4, 5].includes(stage) ? 1 : 0;
    assert.equal(h.media[index].requests.length, 1);
    h.media[index].succeed();
    assert.equal(await pending, true);
    assert.equal(h.notices[0].kind, index ? 'night' : 'day');
  }
});

test('crossfade leaves the old audio untouched until the new play succeeds, then pauses it after 1.5s', async () => {
  const h = harness();
  await startDay(h);
  const oldEvents = h.context.gains[0].gain.events.slice();
  const pending = h.player.setStage(2);
  assert.deepEqual(h.context.gains[0].gain.events, oldEvents);
  assert.equal(h.media[0].paused, false);
  assert.equal(h.timers.size, 0);
  h.media[1].succeed();
  assert.equal(await pending, true);
  assert.deepEqual(lastRamp(h.context.gains[0].gain), ['ramp', 0, 3]);
  assert.deepEqual(lastRamp(h.context.gains[1].gain), ['ramp', 1, 3]);
  assert.equal(h.timers.size, 1);
  h.advance(1499);
  assert.equal(h.media[0].paused, false);
  h.advance(1);
  assert.equal(h.media[0].paused, true);
  assert.equal(h.media[1].paused, false);
  assert.equal(h.timers.size, 0);
  for (const gain of h.context.gains) {
    gain.gain.events.filter(([type]) => type !== 'cancel').forEach(([, level]) => assert.ok(level >= 0 && level <= 1));
  }
});

test('same stage and same day/night category reuse pending requests and active playback', async () => {
  const h = harness();
  const first = h.player.resume();
  assert.equal(h.player.resume(), first);
  assert.equal(h.player.setStage(0), first);
  assert.equal(h.player.setStage(1), first);
  assert.equal(h.player.setStage(3), first);
  assert.equal(h.player.setStage(6), first);
  h.media[0].succeed();
  assert.equal(await first, true);
  assert.equal(h.notices[0].stage, 6, 'notification describes the latest stage');
  assert.equal(await h.player.setStage(1), true);
  assert.equal(await h.player.resume(), true);
  assert.equal(h.media[0].requests.length, 1);
  const night = h.player.setStage(2);
  assert.equal(h.player.setStage(4), night);
  assert.equal(h.player.setStage(5), night);
  h.media[1].succeed();
  assert.equal(await night, true);
  assert.equal(h.media[1].requests.length, 1);
  assert.equal(h.notices.length, 2);
  h.player.dispose();
});

test('rejected play silently reports failure; repeated stages do not retry but explicit resume does', async () => {
  const h = harness();
  const first = h.player.resume();
  h.media[0].reject();
  assert.equal(await first, false);
  assert.deepEqual(h.notices, [{ playing: false, stage: 0, kind: 'day', reason: 'play-rejected' }]);
  assert.ok(h.media.every((audio) => audio.paused));
  assert.ok(h.context.gains.every((gain) => gain.gain.value === 0));
  assert.equal(await h.player.setStage(0), false);
  assert.equal(await h.player.setStage(1), false);
  assert.equal(h.media[0].requests.length, 1);
  const retry = h.player.resume();
  h.media[0].succeed();
  assert.equal(await retry, true);
  assert.deepEqual(h.notices.map((notice) => notice.playing), [false, true]);
});

test('synchronous play exceptions are converted to the same failure notification', async () => {
  const h = harness();
  h.media[0].throwOnPlay = true;
  const result = h.player.resume();
  assert.equal(await result, false);
  assert.equal(h.notices[0].reason, 'play-rejected');
  assert.equal(h.timers.size, 0);
});

test('failed switching preserves the old track while pending then silences both for synthesized fallback', async () => {
  const h = harness();
  await startDay(h);
  const pending = h.player.setStage(2);
  assert.equal(h.media[0].paused, false);
  h.media[1].reject();
  assert.equal(await pending, false);
  assert.ok(h.media.every((audio) => audio.paused));
  assert.equal(h.timers.size, 0);
  assert.deepEqual(h.notices.map((notice) => [notice.playing, notice.kind]), [[true, 'day'], [false, 'night']]);
});

test('media error immediately settles a pending request without waiting for play, and reports only once', async () => {
  const h = harness();
  const pending = h.player.resume();
  h.media[0].emitError();
  assert.equal(await pending, false);
  assert.equal(h.notices.length, 1);
  assert.equal(h.notices[0].reason, 'media-error');
  h.media[0].reject();
  await flush();
  assert.equal(h.notices.length, 1);
  const retry = h.player.resume();
  assert.equal(h.media[0].loads, 1, 'explicit retry reloads a media element in error');
  h.media[0].succeed();
  assert.equal(await retry, true);
});

test('an active channel error invalidates a pending switch; inactive media errors do not notify', async () => {
  const h = harness();
  h.media[1].emitError();
  assert.equal(h.notices.length, 0);
  await startDay(h);
  const pending = h.player.setStage(2);
  h.media[0].emitError();
  assert.equal(await pending, false);
  assert.equal(h.notices.at(-1).reason, 'media-error');
  assert.equal(h.notices.at(-1).kind, 'day');
  h.media[1].succeed(0, true);
  await flush();
  assert.ok(h.media.every((audio) => audio.paused));
  assert.equal(h.notices.length, 2);
});

test('rapid day/night/day requests ignore old successes without pausing a newer request on the same media', async () => {
  const h = harness();
  const firstDay = h.player.resume();
  const night = h.player.setStage(2);
  assert.equal(await firstDay, false);
  const latestDay = h.player.setStage(1);
  assert.equal(await night, false);
  assert.equal(h.media[0].requests.length, 2);
  h.media[0].succeed(0, true);
  await flush();
  assert.equal(h.media[0].paused, false);
  assert.equal(h.notices.length, 0);
  assert.equal(h.context.gains[0].gain.events.some(([type]) => type === 'ramp'), false);
  h.media[1].succeed(0, true);
  await flush();
  assert.equal(h.media[1].paused, true);
  h.media[0].succeed(1);
  assert.equal(await latestDay, true);
  assert.equal(h.media[0].paused, false);
  assert.deepEqual(h.notices.map((notice) => [notice.playing, notice.stage]), [[true, 1]]);
});

test('a stale rejection arriving after a newer success cannot silence that media', async () => {
  const h = harness();
  const first = h.player.resume();
  h.player.suspend();
  assert.equal(await first, false);
  const latest = h.player.resume();
  h.media[0].succeed(1);
  assert.equal(await latest, true);
  const pauses = h.media[0].pauses;
  h.media[0].reject(0);
  await flush();
  assert.equal(h.media[0].pauses, pauses);
  assert.equal(h.media[0].paused, false);
  assert.deepEqual(h.notices.map((notice) => notice.reason), ['suspended', 'playing']);
});

test('switching back to the still-active track cancels pending play without replaying the active media', async () => {
  const h = harness();
  await startDay(h);
  const night = h.player.setStage(2);
  assert.equal(await h.player.setStage(1), true);
  assert.equal(await night, false);
  assert.equal(h.media[0].requests.length, 1);
  h.media[1].succeed(0, true);
  await flush();
  assert.equal(h.media[1].paused, true);
  assert.equal(h.media[0].paused, false);
  assert.equal(h.notices.length, 1);
  assert.equal(h.timers.size, 0);
});

test('reversing mid-crossfade holds interpolated levels and cancels the old pause timer', async () => {
  const h = harness();
  await startDay(h);
  const night = h.player.setStage(2);
  h.media[1].succeed();
  await night;
  h.advance(600);
  const day = h.player.setStage(3);
  assert.equal(h.timers.size, 0);
  h.media[0].succeed();
  assert.equal(await day, true);
  assert.ok(Math.abs(lastSet(h.context.gains[0].gain)[1] - .6) < 1e-9);
  assert.ok(Math.abs(lastSet(h.context.gains[1].gain)[1] - .4) < 1e-9);
  assert.equal(h.timers.size, 1);
  h.advance(900);
  assert.equal(h.media[0].paused, false);
  assert.equal(h.media[1].paused, false);
  h.advance(600);
  assert.equal(h.media[0].paused, false);
  assert.equal(h.media[1].paused, true);
  assert.equal(h.timers.size, 0);
});

test('suspend invalidates and settles pending play; a late success cannot resume audio or notify', async () => {
  const h = harness();
  const pending = h.player.resume();
  h.player.suspend();
  assert.equal(await pending, false);
  const eventCounts = h.context.gains.map((gain) => gain.gain.events.filter(([type]) => type === 'ramp').length);
  h.media[0].succeed(0, true);
  await flush();
  assert.ok(h.media.every((audio) => audio.paused));
  assert.deepEqual(h.context.gains.map((gain) => gain.gain.events.filter(([type]) => type === 'ramp').length), eventCounts);
  assert.deepEqual(h.notices.map((notice) => notice.reason), ['suspended']);
  assert.equal(await h.player.setStage(4), false);
  assert.equal(h.media[1].requests.length, 0);
  const resumed = h.player.resume();
  assert.equal(h.media[1].requests.length, 1);
  h.media[1].succeed();
  assert.equal(await resumed, true);
});

test('suspending a crossfade clears its timer, preserves positions, and resumes from zero gain', async () => {
  const h = harness();
  await startDay(h);
  const pending = h.player.setStage(2);
  h.media[1].succeed();
  await pending;
  h.media[0].currentTime = 11;
  h.media[1].currentTime = 19;
  assert.equal(h.timers.size, 1);
  h.player.suspend();
  assert.equal(h.timers.size, 0);
  assert.deepEqual(h.media.map((audio) => audio.currentTime), [11, 19]);
  const pauses = h.media.map((audio) => audio.pauses);
  h.advance(4000);
  assert.deepEqual(h.media.map((audio) => audio.pauses), pauses);
  const resumed = h.player.resume();
  h.media[1].succeed();
  assert.equal(await resumed, true);
  assert.deepEqual(lastSet(h.context.gains[1].gain), ['set', 0, h.context.currentTime]);
  assert.deepEqual(h.context.contextCalls, []);
});

test('stop rewinds and invalidates play but remains reusable', async () => {
  const h = harness();
  const pending = h.player.resume();
  h.media[0].currentTime = 12;
  h.media[1].currentTime = 21;
  h.player.stop();
  assert.equal(await pending, false);
  assert.deepEqual(h.media.map((audio) => audio.currentTime), [0, 0]);
  h.media[0].succeed(0, true);
  await flush();
  assert.equal(h.media[0].paused, true);
  assert.equal(h.notices.length, 1);
  assert.equal(h.notices[0].reason, 'stopped');
  const restarted = h.player.resume();
  h.media[0].succeed(1);
  assert.equal(await restarted, true);
});

test('dispose removes listeners, releases nodes and media, rejects future playback, and is idempotent', async () => {
  const h = harness();
  await startDay(h);
  const pending = h.player.setStage(2);
  h.player.dispose();
  assert.equal(await pending, false);
  h.media[1].succeed(0, true);
  await flush();
  assert.ok(h.media.every((audio) => audio.paused && audio.src === '' && audio.listeners.size === 0));
  assert.ok(h.context.sources.every((sourceNode) => sourceNode.disconnected === 1));
  assert.ok(h.context.gains.every((gain) => gain.disconnected === 1));
  assert.equal(h.timers.size, 0);
  assert.equal(await h.player.resume(), false);
  assert.equal(await h.player.setStage(0), false);
  const noticeCount = h.notices.length;
  h.player.dispose();
  assert.equal(h.notices.length, noticeCount);
  assert.ok(h.context.sources.every((sourceNode) => sourceNode.disconnected === 1));
  assert.deepEqual(h.context.contextCalls, []);
});

test('construction failure propagates and cleans up partially connected nodes and media', () => {
  const h = harness({ failSourceAt: 2, create: false });
  assert.throws(() => new h.Player(h.context, h.output), /media source creation failed/);
  assert.equal(h.media.length, 2);
  assert.ok(h.media.every((audio) => audio.paused && audio.src === '' && audio.requests.length === 0));
  assert.ok(h.context.sources.every((sourceNode) => sourceNode.disconnected === 1));
  assert.ok(h.context.gains.every((gain) => gain.disconnected === 1));
  assert.equal(h.timers.size, 0);
  assert.deepEqual(h.context.contextCalls, []);
});

test('integration callback exceptions never reject playback or lifecycle operations', async () => {
  const h = harness();
  h.player.onChange = () => { throw new Error('integration callback failed'); };
  const pending = h.player.resume();
  h.media[0].succeed();
  assert.equal(await pending, true);
  assert.doesNotThrow(() => h.player.suspend());
  const failed = h.player.resume();
  h.media[0].reject();
  assert.equal(await failed, false);
  assert.doesNotThrow(() => h.player.dispose());
});

test('bundled original MP3s match CC0 source records, HTTP checks, size, SHA256 and MPEG frame magic', () => {
  const directory = path.join(scenePath, 'assets/audio');
  const entries = JSON.parse(fs.readFileSync(path.join(directory, 'sources.json'), 'utf8')).filter((entry) => entry.checks.unmodified_original);
  assert.deepEqual(entries.map((entry) => entry.spec), ['day-garden.mp3', 'night-tension.mp3']);
  assert.deepEqual(entries.map((entry) => entry.source.artist), ['TinyWorlds', 'TokyoGeisha']);
  for (const entry of entries) {
    const bytes = fs.readFileSync(path.join(directory, entry.spec));
    assert.equal(entry.http_status, 200);
    assert.equal(entry.page_http_status, 200);
    assert.equal(entry.source.license, 'CC0 1.0 Universal');
    assert.equal(entry.source.license_url, 'https://creativecommons.org/publicdomain/zero/1.0/');
    assert.equal(entry.source.original_format, 'MP3');
    assert.equal(entry.checks.content_type, 'audio/mpeg');
    assert.ok(bytes.length > 100000);
    assert.equal(bytes.length, entry.checks.bytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.checks.sha256);
    assert.equal(bytes.subarray(0, 16).toString('hex'), entry.checks.prefix_hex);
    assert.equal(bytes.subarray(0, 3).toString(), 'ID3');
    const offset = 10 + ((bytes[6] & 127) << 21 | (bytes[7] & 127) << 14 | (bytes[8] & 127) << 7 | bytes[9] & 127);
    assert.equal(offset, entry.checks.first_frame_offset);
    assert.equal(bytes.subarray(offset, offset + 4).toString('hex'), entry.checks.first_frame_hex);
    assert.equal(bytes[offset], 255);
    assert.equal(bytes[offset + 1] & 224, 224, 'MPEG frame sync');
    assert.equal(bytes[offset + 1] & 6, 2, 'MPEG Layer III');
    assert.notEqual((bytes[offset + 2] >> 4) & 15, 0, 'valid bitrate index');
    assert.notEqual((bytes[offset + 2] >> 4) & 15, 15, 'valid bitrate index');
    assert.doesNotMatch(bytes.subarray(0, 256).toString(), /<!doctype|<html/i);
  }
});
