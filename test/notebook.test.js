'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { MeiluGame, SaveManager, GameState, CLUES, EVIDENCE } = require('../public/scenes/care-home/app.js');

function element() {
  const attributes = new Map();
  const listeners = new Map();
  return {
    children: [], textContent: '', hidden: false, open: false,
    append(...nodes) { this.children.push(...nodes); },
    replaceChildren(...nodes) { this.children = nodes; },
    setAttribute(name, value) { attributes.set(name, value); },
    getAttribute(name) { return attributes.get(name); },
    addEventListener(name, action) { listeners.set(name, action); },
    click() { listeners.get('click')?.(); },
    showModal() { this.open = true; }, close() { this.open = false; }
  };
}

function notebook(run) {
  const previous = global.document;
  global.document = { createElement: element, querySelectorAll: () => [] };
  const nodes = new Map();
  const game = Object.assign(Object.create(MeiluGame.prototype), {
    save: new SaveManager(), clueFlights: new Map(),
    $(selector) { if (!nodes.has(selector)) nodes.set(selector, element()); return nodes.get(selector); },
    text(selector, value) { this.$(selector).textContent = value; },
    show(selector, visible = true) { this.$(selector).hidden = !visible; }
  });
  try { run(game); }
  finally { if (previous === undefined) delete global.document; else global.document = previous; }
}

test('shared customer service keeps private notes and the evidence counter in a separate notebook', () => {
  const scene = path.resolve(__dirname, '../public/scenes/care-home');
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(scene, 'shared-ui.js'), 'utf8'), sandbox);
  const html = sandbox.window.MeiluSharedUI;
  assert.equal(typeof html, 'string', 'shared UI must export its markup');
  const desk = html.match(/<aside\b[^>]*class="desk"[^>]*>[\s\S]*?<\/aside>/)?.[0];
  assert.ok(desk, 'shared UI must retain the customer-service desk');
  assert.ok(desk.includes('王护士 · 值班台通讯'));
  for (const removed of ['tab-notes', 'desk-notes', 'desk-dot', 'clue-list', '0/18', 'notebook']) assert.equal(desk.includes(removed), false, removed);
  assert.match(html, /<dialog\b[^>]*\bid="visitor-notebook"/);
  assert.match(html, /id="notebook-toggle"[^>]*aria-controls="visitor-notebook"/);
  for (const file of ['index.html', 'pages/care.html', 'pages/about.html', 'pages/letters.html', 'pages/archive.html', 'pages/night.html']) {
    const page = fs.readFileSync(path.join(scene, file), 'utf8');
    assert.match(page, /id="game-ui"/, `${file} must mount the separate shared notebook`);
    const links = [...page.matchAll(/\bhref="([^"]+)"/g)].map((match) => new URL(match[1], `https://example.test/scenes/care-home/${file}`));
    assert.ok(links.some((link) => link.pathname === '/scenes/care-home/chat.html'), `${file} must retain a link back to the chat`);
  }
});

test('notebook lists all 18 filed clues, red excerpts and personal annotations', () => notebook((game) => {
  for (const id of Object.keys(CLUES)) game.save.collect(id);
  game.renderMeta();
  assert.equal(game.$('#notebook-count').textContent, '18/18');
  const entries = game.$('#notebook-index').children;
  assert.equal(entries.length, 18);
  for (const [index, entry] of entries.entries()) {
    entry.children[0].click();
    const id = Object.keys(CLUES)[index];
    assert.equal(game.$('#notebook-title').textContent, CLUES[id].title);
    assert.equal(game.$('#notebook-excerpt').textContent, CLUES[id].text);
    assert.match(game.$('#notebook-annotation').textContent, /^我的批注：/);
    assert.equal(game.$('#notebook-index').children[index].children[0].getAttribute('aria-current'), 'true');
  }
}));

test('notebook conceals in-flight evidence, restores it on arrival and clears after reset', () => notebook((game) => {
  game.save.collect('extra-chair');
  game.clueFlights.set('extra-chair', {});
  game.renderMeta();
  assert.equal(game.$('#notebook-count').textContent, '0/18');
  assert.equal(game.$('#notebook-index').children.length, 0);
  assert.equal(game.$('#notebook-empty').hidden, false);
  game.clueFlights.clear();
  game.renderMeta();
  assert.equal(game.$('#notebook-index').children.length, 1);
  assert.equal(game.$('#notebook-excerpt').textContent, CLUES['extra-chair'].text);
  game.save.data.clues = [];
  game.renderMeta();
  assert.equal(game.$('#notebook-count').textContent, '0/18');
  assert.equal(game.$('#notebook-index').children.length, 0);
  assert.equal(game.notebookSelection, null);
}));

test('notebook opening pauses an active round and does not modify evidence', () => notebook((game) => {
  const events = [];
  game.isRoundActive = () => true;
  game.pauseRound = () => events.push('pause');
  game.closeDesk = () => events.push('close service');
  game.openNotebook();
  assert.deepEqual(events, ['pause', 'close service']);
  assert.equal(game.$('#visitor-notebook').open, true);
  assert.equal(game.$('#notebook-toggle').getAttribute('aria-expanded'), 'true');
  assert.deepEqual(game.save.data.clues, []);
  game.closeNotebook();
  assert.equal(game.$('#visitor-notebook').open, false);
}));

test('chat keeps collecting persistent evidence without hospital desk or notebook elements', () => notebook((game) => {
  const previousWindow = global.window;
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const events = [];
  global.window = { dispatchEvent: (event) => events.push(event) };
  try {
    game.save = new SaveManager(storage);
    game.state = new GameState(game.save);
    game.page = 'chat';
    game.$ = () => null;
    game.text = MeiluGame.prototype.text;
    game.show = MeiluGame.prototype.show;
    game.reduced = { matches: true };
    game.notice = () => {};
    game.checkEvidence = () => {};
    game.isRoundActive = () => false;
    for (const action of ['renderNotebook', 'renderDesk', 'renderMeta', 'openNotebook', 'closeNotebook', 'openDesk', 'toggleDesk', 'restoreMessages']) {
      assert.doesNotThrow(() => game[action](), action);
    }
    assert.doesNotThrow(() => game.closeDesk(true));
    assert.doesNotThrow(() => game.onKeyDown({ key: 'Escape' }));
    const sourceId = Object.keys(EVIDENCE).find((id) => id.startsWith('chat-'));
    assert.ok(sourceId, 'fixture must use a real chat evidence source');
    assert.equal(game.collectEvidence(sourceId), true);
    assert.equal(game.collectEvidence(sourceId), false);
    const restored = new SaveManager(storage);
    assert.ok(restored.data.clues.includes(EVIDENCE[sourceId].clue));
    assert.ok(restored.data.run.evidence.includes(sourceId));
    assert.equal(events.length, 1);
  } finally {
    if (previousWindow === undefined) delete global.window; else global.window = previousWindow;
  }
}));
