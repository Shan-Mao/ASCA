'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { PatientRoomEngine, freshPatientRun, joinPerspectives } = require('../public/scenes/care-home/role-state.js');
const { SaveManager, GameState, CLUES } = require('../public/scenes/care-home/app.js');
const controller = require('../public/scenes/care-home/role-controller.js');

function advance(room, milliseconds) {
  for (let remaining = milliseconds; remaining > 0;) {
    const step = Math.min(100, remaining);
    room.update(room.last + step);
    remaining -= step;
  }
}

function roomFor(callbacks = {}) {
  const room = new PatientRoomEngine({ safeDuration: 200, warningDuration: 100, redDuration: 200, ...callbacks });
  room.start();
  return room;
}

test('patient survives three patrols by holding through red and recovering during safety', () => {
  let completed = 0;
  const room = roomFor({ onComplete: () => completed++ });
  for (let patrol = 0; patrol < 3; patrol++) {
    assert.equal(room.phase, 'safe');
    room.input('release');
    advance(room, 200);
    assert.equal(room.phase, 'warning');
    room.input('hold');
    advance(room, 100);
    assert.equal(room.phase, 'red');
    advance(room, 200);
    assert.equal(room.completed, patrol + 1);
  }
  assert.equal(room.phase, 'complete');
  assert.equal(room.progress, 1);
  assert.equal(room.holding, false);
  advance(room, 1000);
  assert.equal(completed, 1);
});

test('missing the breath-hold deadline fails even when input arrives before the next frame', () => {
  const reasons = [];
  const room = roomFor({ onDeath: (reason) => reasons.push(reason) });
  advance(room, 200);
  assert.equal(room.input('hold', room.last + 100), false);
  assert.equal(room.phase, 'dead');
  assert.match(reasons[0], /没有及时屏息/);
  room.input('hold');
  room.die('duplicate');
  assert.equal(reasons.length, 1);
});

test('releasing breath, moving or inspecting during red each fails the patient patrol', () => {
  for (const action of ['release', 'move', 'inspect']) {
    let deaths = 0;
    const room = roomFor({ onDeath: () => deaths++ });
    advance(room, 200);
    room.input('hold');
    advance(room, 100);
    assert.equal(room.phase, 'red');
    assert.equal(room.input(action), false);
    assert.equal(room.phase, 'dead');
    assert.equal(deaths, 1);
  }
});

test('safe inspection and movement preserve breath while sustained holding consumes it', () => {
  const room = new PatientRoomEngine();
  room.start();
  room.input('hold');
  advance(room, 1000);
  const depleted = room.breath;
  assert.ok(depleted > 0 && depleted < 1);
  room.input('release');
  room.input('inspect');
  room.input('move');
  advance(room, 1000);
  assert.equal(room.phase, 'safe');
  assert.ok(room.breath > depleted);
  assert.equal(room.completed, 0);
});

test('exhausting breath in a prolonged red phase cannot survive by holding indefinitely', () => {
  let reason;
  const room = roomFor({ redDuration: 6000, onDeath: (value) => { reason = value; } });
  advance(room, 200);
  room.input('hold');
  advance(room, 5100);
  assert.equal(room.phase, 'dead');
  assert.equal(room.breath, 0);
  assert.match(reason, /屏息太久/);
});

test('pausing freezes breath and phase timing; resuming red grants a fresh warning', () => {
  const room = roomFor();
  advance(room, 200);
  room.input('hold');
  advance(room, 100);
  room.pause();
  const breath = room.breath;
  const elapsed = room.elapsed;
  room.update(30000);
  assert.equal(room.elapsed, elapsed);
  assert.equal(room.breath, breath);
  assert.equal(room.holding, false);
  assert.equal(room.input('hold'), false);
  assert.equal(room.resume(30000), true);
  assert.equal(room.phase, 'warning');
  room.input('hold');
  advance(room, 300);
  assert.equal(room.phase, 'safe');
  assert.equal(room.completed, 1);
});

test('stopping a patient engine prevents later frame updates or input from completing it', () => {
  let completed = 0;
  const room = roomFor({ onComplete: () => completed++ });
  room.stop();
  advance(room, 2000);
  assert.equal(room.phase, 'safe');
  assert.equal(room.input('hold'), false);
  assert.equal(completed, 0);
});

test('perspective joins retain patient artifacts and choose the newest room status deterministically', () => {
  const first = { patientRun: freshPatientRun(), clueSources: { 'archive-1971': ['patient'] } };
  const second = { enrolled: true, patientRun: freshPatientRun(), clueSources: { 'archive-1971': ['nurse'] } };
  first.patientRun.entered = true;
  first.patientRun.artifacts = ['badge-fragment'];
  first.patientRun.snapshot = { status: '在房内躲避', phase: 'red', clock: 1, writer: 'patient' };
  second.patientRun.survived = true;
  second.patientRun.artifacts = ['password-fragment'];
  second.patientRun.snapshot = { status: '已躲过巡视', phase: 'complete', clock: 2, writer: 'other' };
  const forward = joinPerspectives([first, second], Object.keys(CLUES));
  assert.deepEqual(joinPerspectives([second, first], Object.keys(CLUES)), forward);
  assert.equal(forward.enrolled, true);
  assert.equal(forward.patientRun.entered, true);
  assert.equal(forward.patientRun.survived, true);
  assert.deepEqual(forward.patientRun.artifacts, ['badge-fragment', 'password-fragment']);
  assert.equal(forward.patientRun.snapshot.status, '已躲过巡视');
  assert.deepEqual(forward.clueSources['archive-1971'], ['nurse', 'patient']);
});

test('employee tools require both enrollment and employee perspective', () => {
  for (const role of ['patient', 'nurse']) {
    for (const enrolled of [false, true]) {
      assert.equal(controller.canWork.call({ role, save: { data: { enrolled } } }), role === 'nurse' && enrolled);
    }
  }
});

test('booked patient ending and employee handover ending remain separate in either completion order', () => {
  for (const nurseFirst of [false, true]) {
    const save = new SaveManager();
    save.book();
    save.data.enrolled = true;
    save.data.patientRun.entered = true;
    save.data.patientRun.survived = true;
    const patient = new GameState(save, 'patient');
    const nurse = new GameState(save, 'nurse');
    assert.equal(nurse.advance(1), true);
    assert.equal(nurse.advance(2), true);
    assert.equal(patient.choose('H'), false);
    assert.equal(nurse.choose('A'), false);
    const choosePatient = () => assert.equal(patient.choose('A'), true);
    const chooseNurse = () => assert.equal(nurse.choose('H'), true);
    if (nurseFirst) { chooseNurse(); choosePatient(); }
    else { choosePatient(); chooseNurse(); }
    assert.equal(save.data.patientRun.ending, 'A');
    assert.equal(save.data.run.ending, 'H');
    assert.deepEqual([...save.data.endings].sort(), ['A', 'H']);
  }
});
