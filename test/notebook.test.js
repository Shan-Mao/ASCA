'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { MeiluGame, SaveManager, SharedSaveManager, GameState, CLUES, EVIDENCE } = require('../public/scenes/care-home/app.js');

function element() {
  const attributes = new Map();
  const listeners = new Map();
  let span = null;
  return {
    children: [], textContent: '', hidden: false, open: false,
    append(...nodes) { this.children.push(...nodes); },
    replaceChildren(...nodes) { this.children = nodes; },
    setAttribute(name, value) { attributes.set(name, value); },
    getAttribute(name) { return attributes.get(name); },
    querySelector(selector) {
      if (selector !== 'span') return null;
      if (!span) span = element();
      return span;
    },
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
    refreshSharedState() {},
    $(selector) {
      if (selector.endsWith(' span')) return this.$(selector.slice(0, -5)).querySelector('span');
      if (!nodes.has(selector)) nodes.set(selector, element());
      return nodes.get(selector);
    },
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
  const dock = html.match(/<aside\b(?=[^>]*\bid="notebook-dock")(?=[^>]*\bclass="notebook-dock")(?=[^>]*\bdata-collapsed="true")[^>]*>[\s\S]*?<\/aside>/)?.[0];
  assert.ok(dock, 'shared UI must mount a collapsed notebook dock');
  assert.match(dock, /id="notebook-toggle-label"[^>]*\bhidden(?:\s|>)/, 'the notebook label starts hidden');
  assert.match(dock, /id="notebook-count"/, 'the evidence count remains visible in the dock');
  assert.match(dock, /id="notebook-toggle"[^>]*aria-controls="visitor-notebook"/, 'the main button remains the dialog opener');
  const sizeToggle = dock.match(/<button\b(?=[^>]*\bid="notebook-size-toggle")[^>]*>[\s\S]*?<\/button>/)?.[0];
  assert.ok(sizeToggle, 'the dock must have a separate collapse control');
  assert.match(sizeToggle, /aria-controls="notebook-toggle-label"/);
  assert.match(sizeToggle, /aria-expanded="false"/);
  assert.match(sizeToggle, /aria-label="展开手账按钮"/);
  assert.match(sizeToggle, /<span\b[^>]*>(?:>|&gt;)<\/span>/, 'the collapsed control shows the expand arrow');
  assert.match(html, /<dialog\b[^>]*\bid="visitor-notebook"/);
  assert.match(html, /id="notebook-toggle"[^>]*aria-controls="visitor-notebook"/);
  for (const file of ['chat.html', 'index.html', 'pages/care.html', 'pages/about.html', 'pages/letters.html', 'pages/archive.html', 'pages/night.html', 'pages/forum.html', 'pages/staff.html']) {
    const page = fs.readFileSync(path.join(scene, file), 'utf8');
    assert.match(page, /id="game-ui"/, `${file} must mount the separate shared notebook`);
    const links = [...page.matchAll(/\bhref="([^"]+)"/g)].map((match) => new URL(match[1], `https://example.test/scenes/care-home/${file}`));
    if (file !== 'chat.html') assert.equal(links.some((link) => link.pathname === '/scenes/care-home/chat.html'), false, `${file} must not expose a link back to the chat`);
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

for (const page of ['chat', 'forum', 'home', 'staff']) {
  test(`${page} notebook buttons open the notebook and resize the dock independently`, () => notebook((game) => {
    const previousWindow = global.window;
    const values = new Map();
    global.window = {
      localStorage: {
        getItem: (key) => values.get(key) ?? null,
        setItem(key, value) { values.set(key, value); }
      },
      addEventListener() {}
    };
    global.document.addEventListener = () => {};
    Object.assign(game, {
      page, shifts: [], reduced: { addEventListener() {} },
      isRoundActive: () => false, closeDesk() {}
    });
    try {
      game.bind();
      const opener = game.$('#notebook-toggle');
      const resize = game.$('#notebook-size-toggle');
      const dialog = game.$('#visitor-notebook');
      assert.equal(game.notebookCollapsed, true);

      opener.click();
      assert.equal(dialog.open, true, 'the collapsed icon must open the notebook');
      assert.equal(game.notebookCollapsed, true);
      game.$('#notebook-close').click();
      assert.equal(dialog.open, false);

      resize.click();
      assert.equal(game.notebookCollapsed, false);
      assert.equal(game.$('#notebook-toggle-label').hidden, false);
      assert.equal(dialog.open, false, 'the expand arrow must not open the notebook');
      assert.equal(values.get('meilu_notebook_collapsed'), 'false');
      opener.click();
      assert.equal(dialog.open, true, 'the expanded button must open the notebook');
      game.$('#notebook-close').click();
      assert.equal(dialog.open, false);

      resize.click();
      assert.equal(game.notebookCollapsed, true);
      assert.equal(game.$('#notebook-toggle-label').hidden, true);
      assert.equal(dialog.open, false, 'the collapse arrow must not open the notebook');
      assert.equal(values.get('meilu_notebook_collapsed'), 'true');
    } finally {
      if (previousWindow === undefined) delete global.window; else global.window = previousWindow;
    }
  }));
}

test('notebook dock collapse updates its controls, preserves the dialog and clues, and persists by default', () => notebook((game) => {
  const previousWindow = global.window;
  const values = new Map();
  const writes = [];
  global.window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem(key, value) { values.set(key, value); writes.push([key, value]); }
    }
  };
  try {
    game.save.data.clues = ['extra-chair'];
    game.$('#visitor-notebook').open = true;
    game.$('#notebook-toggle').setAttribute('aria-expanded', 'true');

    game.setNotebookCollapsed(true);
    assert.equal(game.$('#notebook-dock').getAttribute('data-collapsed'), 'true');
    assert.equal(game.$('#notebook-toggle-label').hidden, true);
    assert.equal(game.$('#notebook-size-toggle').getAttribute('aria-expanded'), 'false');
    assert.equal(game.$('#notebook-size-toggle').getAttribute('aria-label'), '展开手账按钮');
    assert.equal(game.$('#notebook-size-toggle').querySelector('span').textContent, '>');
    assert.equal(values.get('meilu_notebook_collapsed'), 'true');

    game.setNotebookCollapsed(false);
    assert.equal(game.$('#notebook-dock').getAttribute('data-collapsed'), 'false');
    assert.equal(game.$('#notebook-toggle-label').hidden, false);
    assert.equal(game.$('#notebook-size-toggle').getAttribute('aria-expanded'), 'true');
    assert.equal(game.$('#notebook-size-toggle').getAttribute('aria-label'), '缩小手账按钮');
    assert.equal(game.$('#notebook-size-toggle').querySelector('span').textContent, '<');
    assert.equal(values.get('meilu_notebook_collapsed'), 'false');

    game.setNotebookCollapsed(true, false);
    assert.equal(values.get('meilu_notebook_collapsed'), 'false', 'persist=false must not overwrite the saved choice');
    assert.deepEqual(writes, [
      ['meilu_notebook_collapsed', 'true'],
      ['meilu_notebook_collapsed', 'false']
    ]);
    assert.deepEqual(game.save.data.clues, ['extra-chair']);
    assert.equal(game.$('#visitor-notebook').open, true, 'dock size must not close the notebook dialog');
    assert.equal(game.$('#notebook-toggle').getAttribute('aria-expanded'), 'true', 'dock size must not change the dialog control');
  } finally {
    if (previousWindow === undefined) delete global.window; else global.window = previousWindow;
  }
}));

test('notebook dock restores its saved size without writing and handles blocked or missing UI', () => notebook((game) => {
  const previousWindow = global.window;
  const values = new Map([['meilu_notebook_collapsed', 'false']]);
  let writes = 0;
  global.window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem() { writes += 1; }
    }
  };
  try {
    game.notebookCollapsed = true;
    game.syncNotebookDock();
    assert.equal(game.$('#notebook-dock').getAttribute('data-collapsed'), 'false');
    assert.equal(game.$('#notebook-toggle-label').hidden, false);
    assert.equal(writes, 0, 'restoring the saved size must not write it back');

    values.set('meilu_notebook_collapsed', 'true');
    game.syncNotebookDock();
    assert.equal(game.$('#notebook-dock').getAttribute('data-collapsed'), 'true');

    Object.defineProperty(global.window, 'localStorage', { configurable: true, get() { throw new Error('storage blocked'); } });
    game.notebookCollapsed = false;
    assert.doesNotThrow(() => game.syncNotebookDock());
    assert.equal(game.$('#notebook-dock').getAttribute('data-collapsed'), 'false', 'blocked storage falls back to the in-memory preference');

    game.$ = () => null;
    assert.doesNotThrow(() => game.syncNotebookDock(), 'missing dock markup must remain safe');
  } finally {
    if (previousWindow === undefined) delete global.window; else global.window = previousWindow;
  }
}));

test('notebook dock follows cross-tab storage changes, focus and storage clear', () => notebook((game) => {
  const previousWindow = global.window;
  const values = new Map();
  const listeners = new Map();
  global.window = {
    localStorage: { getItem: (key) => values.get(key) ?? null },
    addEventListener(name, action) { listeners.set(name, action); }
  };
  global.document.addEventListener = () => {};
  game.resumeActivity = () => {};
  game.sound = { enabled: false };
  game.renderSound = () => {};
  game.refreshSharedState = () => {};
  try {
    game.bindSharedState();
    values.set('meilu_notebook_collapsed', 'false');
    listeners.get('storage')({ key: 'meilu_notebook_collapsed' });
    assert.equal(game.$('#notebook-dock').getAttribute('data-collapsed'), 'false');

    values.set('meilu_notebook_collapsed', 'true');
    listeners.get('focus')();
    assert.equal(game.$('#notebook-dock').getAttribute('data-collapsed'), 'true');

    values.delete('meilu_notebook_collapsed');
    listeners.get('storage')({ key: null });
    assert.equal(game.$('#notebook-dock').getAttribute('data-collapsed'), 'true', 'storage clear restores the default collapsed state');
  } finally {
    if (previousWindow === undefined) delete global.window; else global.window = previousWindow;
  }
}));

for (const event of ['storage', 'focus', 'pageshow', 'visibilitychange', 'openNotebook']) {
  test(`notebook refreshes remote clues and excerpts on ${event} without reloading`, () => notebook((game) => {
    const previousWindow = global.window;
    const values = new Map();
    const windowListeners = new Map();
    const documentListeners = new Map();
    let writes = 0;
    const storage = {
      get length() { return values.size; },
      key: (index) => [...values.keys()][index] ?? null,
      getItem: (key) => values.get(key) ?? null,
      setItem(key, value) { values.set(key, value); writes += 1; }
    };
    global.window = {
      localStorage: storage,
      addEventListener(name, action) { windowListeners.set(name, action); }
    };
    global.document.addEventListener = (name, action) => documentListeners.set(name, action);
    global.document.hidden = false;
    Object.assign(game, {
      save: new SharedSaveManager(storage), page: 'home',
      refreshSharedState: MeiluGame.prototype.refreshSharedState,
      renderStage() {}, resumeActivity() {}, syncAudioPreference() {},
      isRoundActive: () => false
    });
    game.state = new GameState(game.save);
    game.sharedVisitId = game.save.visitId;
    game.sharedSignature = JSON.stringify(game.save.data);
    const remote = new SharedSaveManager(storage);
    const refresh = () => {
      if (event === 'openNotebook') game.openNotebook();
      else if (event === 'visibilitychange') documentListeners.get(event)();
      else windowListeners.get(event)({ key: `${SaveManager.KEY}:shared:remote` });
    };
    try {
      game.renderMeta();
      game.bindSharedState();
      if (event !== 'openNotebook') game.$('#visitor-notebook').showModal();
      remote.collect('nutrition-record');
      assert.equal(game.$('#notebook-count').textContent, '0/18');
      if (event === 'visibilitychange') {
        global.document.hidden = true;
        refresh();
        assert.equal(game.$('#notebook-count').textContent, '0/18', 'hidden pages wait until they become visible');
        global.document.hidden = false;
      }
      const writesBeforeRefresh = writes;
      refresh();
      assert.equal(game.$('#notebook-count').textContent, '1/18');
      assert.equal(game.$('#notebook-index').children.length, 1);
      assert.equal(game.$('#notebook-title').textContent, CLUES['nutrition-record'].title);
      assert.equal(game.$('#notebook-excerpt').textContent, CLUES['nutrition-record'].text);
      assert.equal(game.$('#visitor-notebook').open, true);
      assert.equal(writes, writesBeforeRefresh, 'refreshing another page must not write or echo storage events');

      remote.data.run.evidence.push('staff-pharmacy');
      remote.persist();
      refresh();
      assert.ok(game.$('#notebook-excerpt').textContent.includes(EVIDENCE['staff-pharmacy'].text), 'new excerpts for an existing clue also update');
      refresh();
      assert.equal(game.$('#notebook-index').children.length, 1, 'repeated events do not duplicate clues');
    } finally {
      if (previousWindow === undefined) delete global.window; else global.window = previousWindow;
    }
  }));
}

test('missing UI compatibility keeps evidence collection safe when optional elements are absent', () => notebook((game) => {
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
