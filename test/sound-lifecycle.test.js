'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { SoundEngine } = require('../public/scenes/care-home/app.js');

async function withSound(run) {
  const previous = global.document;
  global.document = { hidden: false };
  const events = [];
  const sound = new SoundEngine();
  sound.context = {
    state: 'suspended', currentTime: 0,
    resume() { events.push('context resume'); this.state = 'running'; return Promise.resolve(); },
    suspend() { events.push('context suspend'); this.state = 'suspended'; return Promise.resolve(); }
  };
  sound.tone = () => {};
  sound.noiseBurst = () => {};
  sound.windGain = { gain: { setTargetAtTime(value) { events.push(['wind', value]); } } };
  sound.windFilter = { frequency: { setTargetAtTime() {} } };
  sound.ambience = {
    setStage(stage) { events.push(['stage', stage]); },
    resume() { events.push('music resume'); return Promise.resolve(true); },
    suspend() { events.push('music suspend'); }
  };
  try { await run(sound, events); }
  finally { if (previous === undefined) delete global.document; else global.document = previous; }
}

test('environment toggle requests media in the user gesture and stops it when disabled', () => withSound(async (sound, events) => {
  const enabling = sound.toggle();
  assert.deepEqual(events.slice(0, 3), ['context resume', ['stage', 0], 'music resume']);
  await enabling;
  assert.equal(sound.enabled, true);
  await sound.toggle();
  assert.equal(sound.enabled, false);
  assert.ok(events.indexOf('music suspend') < events.indexOf('context suspend'));
}));

test('real background audio silences synthetic wind; failed audio restores it', () => withSound(async (sound, events) => {
  sound.stage = 4;
  sound.bgmPlaying = true;
  sound.updateWind();
  assert.deepEqual(events.at(-1), ['wind', 0]);
  sound.bgmPlaying = false;
  sound.updateWind();
  assert.deepEqual(events.at(-1), ['wind', .035]);
  sound.setStage(3);
  assert.deepEqual(events.at(-1), ['wind', .09]);
}));

test('visibility and pause lifecycle stop media and never resume while hidden', () => withSound(async (sound, events) => {
  sound.enabled = true;
  sound.context.state = 'running';
  await sound.suspend();
  assert.ok(events.includes('music suspend'));
  global.document.hidden = true;
  const count = events.length;
  await sound.resume();
  assert.equal(events.length, count);
  global.document.hidden = false;
  await sound.resume();
  assert.equal(sound.context.state, 'running');
  assert.ok(events.includes('music resume'));
}));

test('ending ambience has priority over day and night tracks', () => withSound(async (sound, events) => {
  sound.enabled = true;
  sound.context.state = 'running';
  sound.startEnding('C');
  assert.equal(events.includes('music suspend'), true);
  const count = events.filter((event) => event === 'music resume').length;
  sound.setStage(0);
  assert.equal(events.filter((event) => event === 'music resume').length, count);
  sound.stopEffects();
  sound.stopEnding();
  assert.equal(events.filter((event) => event === 'music resume').length, count + 1);
}));
