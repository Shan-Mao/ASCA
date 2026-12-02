'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { SaveManager, SharedSaveManager, GameState, MeiluGame, CLUES, EVIDENCE } = require('../public/scenes/care-home/game-core.js');
const { validCode, decodedCode } = require('../public/scenes/care-home/external.js');
const { CHANNELS, STICKERS } = require('../public/scenes/care-home/chat.js');
const scene = path.resolve(__dirname, '../public/scenes/care-home');

class Storage {
  values = new Map();
  get length() { return this.values.size; }
  key(index) { return [...this.values.keys()][index] ?? null; }
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
}

function controller(save) {
  return Object.assign(Object.create(MeiluGame.prototype), {
    save, state: new GameState(save), flights: [],
    flyClue(id, origin, title) { this.flights.push({ id, origin, title }); },
    renderDesk() {}, renderMeta() {}, checkEvidence() {}, notice() {}
  });
}

test('external and chat evidence joins across tabs without expanding the eighteen canonical slots', () => {
  const previous = global.window;
  global.window = { dispatchEvent() {} };
  try {
    const storage = new Storage();
    const first = controller(new SharedSaveManager(storage));
    const second = controller(new SharedSaveManager(storage));
    assert.equal(first.collectEvidence('chat-rumor'), true);
    assert.equal(second.collectEvidence('forum-history'), true);
    assert.equal(second.collectEvidence('staff-pharmacy'), false, 'patient evidence cannot grant employee collection permissions');
    second.role = 'nurse'; second.save.data.enrolled = true; second.save.persist();
    assert.equal(second.collectEvidence('staff-pharmacy'), true);
    first.save.refresh();
    assert.deepEqual(first.save.data.clues, ['archive-1971', 'nutrition-record']);
    assert.deepEqual(first.save.data.run.evidence, ['chat-rumor', 'forum-history', 'staff-pharmacy']);
    assert.equal(first.collectEvidence('forum-history'), false, 'a duplicate source does not replay its flight');
    assert.equal(first.flights.length, 1);
    assert.equal(second.flights[0].title, EVIDENCE['forum-history'].title);
    assert.equal(Object.keys(CLUES).length, 18);
    assert.equal(first.state.canArchive, false);
    const restored = new SharedSaveManager(storage);
    assert.deepEqual(restored.data.run.evidence, first.save.data.run.evidence);
    restored.newVisit(); first.save.refresh();
    assert.deepEqual(first.save.data.run.evidence, []);
    assert.deepEqual(first.save.data.clues, []);
  } finally { if (previous === undefined) delete global.window; else global.window = previous; }
});

test('the sixth-floor warning remains collectible before or after unfolding the seventh floor', () => {
  const previous = global.window;
  global.window = { dispatchEvent() {} };
  try {
    const html = fs.readFileSync(path.join(scene, 'pages/forum.html'), 'utf8');
    const sixth = html.match(/<button\b[^>]*data-evidence="([^"]+)"[^>]*aria-label="收藏六楼的警告"[^>]*>/)?.[1];
    const seventh = html.match(/<summary\b[^>]*data-evidence="([^"]+)"/)?.[1];
    assert.ok(sixth);
    assert.ok(seventh);
    assert.notEqual(sixth, seventh, 'different posts must not consume each other’s collection action');
    assert.match(EVIDENCE[sixth].title, /6 楼/);
    assert.match(EVIDENCE[sixth].text, /别去！千万别签试住单！/);
    assert.match(EVIDENCE[sixth].text, /一楼出院窗口早就拆了/);
    assert.match(EVIDENCE[seventh].title, /7 楼/);
    for (const order of [[sixth, seventh], [seventh, sixth]]) {
      const storage = new Storage();
      const game = controller(new SharedSaveManager(storage));
      for (const source of order) assert.equal(game.collectEvidence(source), true);
      assert.equal(game.collectEvidence(sixth), false);
      assert.equal(game.flights.length, 2);
      const restored = new SharedSaveManager(storage);
      assert.deepEqual(new Set(restored.data.run.evidence), new Set(order));
      assert.deepEqual(restored.data.clues, ['night-contract']);
      assert.equal(Object.keys(CLUES).length, 18);
    }
  } finally { if (previous === undefined) delete global.window; else global.window = previous; }
});

test('the sixth-floor button shows collection, restores it on reload and clears it for a new visit', () => {
  const html = fs.readFileSync(path.join(scene, 'pages/forum.html'), 'utf8');
  const markup = html.match(/<button\b[^>]*aria-label="收藏六楼的警告"[^>]*>([^<]+)<\/button>/);
  assert.ok(markup);
  const source = markup[0].match(/data-evidence="([^"]+)"/)[1];
  const filedLabel = markup[0].match(/data-filed-label="([^"]+)"/)?.[1];
  const storage = new Storage();
  const save = new SharedSaveManager(storage);
  const script = fs.readFileSync(path.join(scene, 'external.js'), 'utf8');
  function page(currentSave) {
    const listeners = new Map();
    const attributes = new Map();
    const button = {
      tagName: 'BUTTON', textContent: markup[1], dataset: { evidence: source, filedLabel },
      classList: { toggle() {} },
      setAttribute(name, value) { attributes.set(name, value); },
      addEventListener(name, action) { listeners.set(`button:${name}`, action); }
    };
    const game = {
      save: currentSave,
      collectEvidence(id) {
        if (currentSave.data.run.evidence.includes(id)) return;
        currentSave.data.run.evidence.push(id);
        currentSave.collect(EVIDENCE[id].clue);
        currentSave.persist();
      }
    };
    vm.runInNewContext(script, {
      document: { querySelector: () => null, querySelectorAll: () => [button] },
      window: { meiluGame: game, addEventListener(name, action) { listeners.set(name, action); } }
    });
    return { button, attributes, listeners };
  }
  const first = page(save);
  assert.equal(first.button.textContent, '收藏这条警告');
  first.listeners.get('button:click')();
  assert.equal(first.button.textContent, '已收藏这条警告');
  assert.equal(first.attributes.get('aria-pressed'), 'true');
  const restored = new SharedSaveManager(storage);
  const reopened = page(restored);
  assert.equal(reopened.button.textContent, '已收藏这条警告');
  assert.equal(reopened.attributes.get('aria-pressed'), 'true');
  restored.newVisit();
  reopened.listeners.get('focus')();
  assert.equal(reopened.button.textContent, '收藏这条警告');
  assert.equal(reopened.attributes.get('aria-pressed'), 'false');
});

test('evidence sources are whitelisted on reload and every source resolves to a valid main clue', () => {
  for (const evidence of Object.values(EVIDENCE)) assert.ok(Object.hasOwn(CLUES, evidence.clue));
  const data = new SaveManager().data;
  data.run.evidence = ['staff-roster', '<script>', 'staff-roster', 'unknown'];
  const save = new SaveManager({ getItem: () => JSON.stringify(data) });
  assert.deepEqual(save.data.run.evidence, ['staff-roster']);
});

test('staff login accepts N-0433 and the three legacy codes, with autofill based on decoded evidence', () => {
  for (const code of ['N-0433', 'n-0433', ' N-0433 ', '007', '1971', '0333']) assert.equal(validCode(code), true);
  for (const code of ['', '7', '333', '1970', '0007', 'N-043', 'N-04330', '007<script>', 'N-0433<script>']) assert.equal(validCode(code), false);
  const staff = fs.readFileSync(path.join(scene, 'pages/staff.html'), 'utf8');
  assert.match(staff, /pattern="\(\?:007\|1971\|0333\|\[Nn\]-0433\)"[^>]*maxlength="6"/);
  assert.match(staff, /完成招聘栏交接核验后，可用 N-0433 登录/);
  assert.equal(decodedCode({ clues: [] }), null);
  assert.equal(decodedCode({ clues: ['archive-1971'] }), '1971');
  assert.equal(decodedCode({ clues: ['night-contract'] }), '007');
  assert.equal(decodedCode({ clues: ['letter-333'] }), '0333');
});

test('all four local chat photos and two CC0 soundtracks have valid media and provenance', () => {
  const sources = JSON.parse(fs.readFileSync(path.join(scene, 'assets/chat/sources.json'), 'utf8'));
  assert.equal(sources.length, 4);
  const photos = new Set(Object.values(CHANNELS).flat().filter((message) => message.photo).map((message) => message.photo + '.jpg'));
  assert.equal(photos.size, 4);
  for (const source of sources) {
    assert.ok(photos.has(source.spec));
    const bytes = fs.readFileSync(path.join(scene, 'assets/chat', source.spec));
    assert.equal(bytes.readUInt16BE(0), 0xffd8);
    assert.equal(bytes.length, source.checks.bytes);
    assert.equal(source.http_status, 200);
    assert.equal(source.checks.width, 400);
    assert.equal(source.checks.height, 300);
    assert.ok(['Unsplash License', 'Pexels License', 'CC0'].includes(source.source.license));
  }
  for (const name of ['day-garden.ogg', 'night-tension.ogg']) {
    const bytes = fs.readFileSync(path.join(scene, 'assets/audio', name));
    assert.ok(bytes.length > 100 * 1024);
    assert.equal(bytes.toString('ascii', 0, 4), 'OggS');
  }
  assert.equal(Object.keys(STICKERS).length, 6);
});

test('the six new archive assets carry explicit CC0 or public-domain licenses', () => {
  const sources = JSON.parse(fs.readFileSync(path.join(scene, 'assets/new/sources.json'), 'utf8'));
  assert.equal(sources.length, 6);
  for (const item of sources) {
    assert.match(item.source.license, /CC0|Public domain/i, item.spec);
    assert.equal(item.http_status, 200);
    assert.equal(fs.statSync(path.join(scene, 'assets/new', item.spec)).size, item.checks.bytes);
  }
});
