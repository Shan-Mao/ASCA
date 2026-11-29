'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SCENE = path.resolve(__dirname, '../public/scenes/care-home');
const PUBLIC = path.resolve(SCENE, '../..');
const ORIGIN = 'https://meilu.test';
const BASE = `${ORIGIN}/scenes/care-home/`;
const PAGES = ['index.html', 'pages/care.html', 'pages/about.html', 'pages/letters.html', 'pages/archive.html', 'pages/night.html'];
const ALL_PAGES = ['chat.html', ...PAGES, 'pages/forum.html', 'pages/staff.html'];
const OWNERS = {
  'index.html': ['hero', 'theatre'],
  'pages/care.html': ['procedures'],
  'pages/about.html': ['about-hospital', 'careers', 'journal-handoff'],
  'pages/letters.html': ['cases'],
  'pages/archive.html': ['search-archive', 'archive-room'],
  'pages/night.html': ['patient-room', 'journal-desk', 'journal-library', 'observation', 'descent', 'epilogue']
};
const LETTERS = ['letter-004', 'letter-041', 'letter-088', 'letter-119', 'letter-207', 'letter-333'];
const RECORDS = ['24小时护理', '营养配餐', '15分钟林荫道', '0333号房', '出院办理流程', '1971旧址档案'];

function read(file) { return fs.readFileSync(path.join(SCENE, file), 'utf8'); }
function sharedUi() {
  const sandbox = { window: {} };
  vm.runInNewContext(read('shared-ui.js'), sandbox, { filename: 'shared-ui.js' });
  assert.equal(typeof sandbox.window.MeiluSharedUI, 'string', 'shared-ui.js must expose its HTML string');
  assert.ok(sandbox.window.MeiluSharedUI.trim(), 'shared UI must not be empty');
  return sandbox.window.MeiluSharedUI;
}

// Keep the suite dependency-free. Tokenize quoted attributes, including > inside them,
// and track ancestry so a footer link cannot masquerade as main navigation or a breadcrumb.
function markup(html) {
  const root = { tag: '#document', attrs: {}, parent: null, start: 0, end: html.length };
  const stack = [root];
  const nodes = [];
  const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
  const tokens = /<!--[\s\S]*?-->|<\/?([a-z][\w:-]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
  for (const match of html.matchAll(tokens)) {
    if (!match[1]) continue;
    const tag = match[1].toLowerCase();
    if (match[0].startsWith('</')) {
      const index = stack.findLastIndex((node) => node.tag === tag);
      if (index > 0) {
        for (const node of stack.splice(index)) node.end = match.index + match[0].length;
      }
      continue;
    }
    const attrs = {};
    for (const attr of (` ${match[2]}`).matchAll(/\s([^\s=/'"<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s'"=<>`]+)))?/g)) {
      attrs[attr[1].toLowerCase()] = (attr[2] ?? attr[3] ?? attr[4] ?? '').replace(/&amp;/g, '&');
    }
    const node = { tag, attrs, parent: stack.at(-1), start: match.index, end: match.index + match[0].length };
    nodes.push(node);
    if (!voidTags.has(tag) && !/\/\s*>$/.test(match[0])) stack.push(node);
  }
  return { html, nodes };
}
function beneath(node, parent) {
  for (let current = node.parent; current; current = current.parent) if (current === parent) return true;
  return false;
}
function hasClass(node, name) { return (node.attrs.class || '').split(/\s+/).includes(name); }
function byId(doc, id) { return doc.nodes.find((node) => node.attrs.id === id); }
function contents(doc, node) { return doc.html.slice(node.start, node.end); }
function urlFor(value, file) { return new URL(value, new URL(file, BASE)); }
function localFile(url) { return path.resolve(PUBLIC, '.' + decodeURIComponent(url.pathname)); }
function pageFile(url) {
  const prefix = '/scenes/care-home/';
  return url.origin === ORIGIN && url.pathname.startsWith(prefix) ? decodeURIComponent(url.pathname.slice(prefix.length)) : null;
}
function expandedPage(file) {
  const html = read(file);
  const page = markup(html);
  const mounts = page.nodes.filter((node) => node.attrs.id === 'game-ui');
  assert.equal(mounts.length, 1, `${file}: exactly one shared UI mount is required`);
  const mount = mounts[0];
  const prefix = ['index.html', 'chat.html'].includes(file) ? './' : '../';
  let shared = sharedUi().replaceAll('./assets/', `${prefix}assets/`);
  if (['chat.html', 'pages/forum.html'].includes(file)) {
    const excluded = markup(shared).nodes.filter((node) => hasClass(node, 'desk'));
    for (const node of excluded.sort((left, right) => right.start - left.start)) shared = shared.slice(0, node.start) + shared.slice(node.end);
  }
  return markup(html.slice(0, mount.end) + shared + html.slice(mount.end));
}
function checkNewTab(node, label) {
  assert.equal(node.attrs.target, '_blank', `${label}: cross-page entry must open a new tab`);
  assert.ok((node.attrs.rel || '').split(/\s+/).includes('noopener'), `${label}: missing rel=noopener`);
}

function checkResources(doc, file) {
  const ids = doc.nodes.map((node) => node.attrs.id).filter(Boolean);
  assert.equal(new Set(ids).size, ids.length, `${file}: duplicate IDs after shared UI mounting`);
  for (const node of doc.nodes) {
    assert.notEqual(node.tag, 'base', `${file}: relative resources must not depend on a base override`);
    const references = [];
    for (const name of ['src', 'href', 'xlink:href', 'poster', 'action']) {
      if (Object.hasOwn(node.attrs, name)) references.push(node.attrs[name]);
    }
    if (node.attrs.srcset) references.push(...node.attrs.srcset.split(',').map((entry) => entry.trim().split(/\s+/)[0]));
    for (const [, value] of (node.attrs.style || '').matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) references.push(value.trim());
    for (const value of references) {
      assert.ok(value.trim(), `${file}: empty ${node.tag} resource or link`);
      if (/^(?:mailto|tel):/i.test(value) && node.tag === 'a') continue;
      const url = urlFor(value, file);
      assert.equal(url.origin, ORIGIN, `${file}: nonlocal resource ${value}`);
      assert.ok(!value.startsWith('/'), `${file}: resource must remain relative: ${value}`);
      const destination = localFile(url);
      assert.ok(fs.existsSync(destination) && fs.statSync(destination).isFile(), `${file}: missing ${value}`);
      if (url.hash && /\.(?:html?|svg)$/i.test(url.pathname)) {
        const target = pageFile(url);
        const targetDoc = url.pathname.endsWith('.svg') ? markup(fs.readFileSync(destination, 'utf8'))
          : target === file ? doc : ALL_PAGES.includes(target) ? expandedPage(target) : markup(fs.readFileSync(destination, 'utf8'));
        const fragment = decodeURIComponent(url.hash.slice(1));
        assert.ok(byId(targetDoc, fragment) || targetDoc.nodes.some((entry) => entry.attrs.name === fragment), `${file}: missing fragment ${value}`);
      }
    }
  }
}

test('scene root has only the chat and hospital entry pages and seven dedicated channels', () => {
  assert.deepEqual(fs.readdirSync(SCENE).filter((name) => /\.html$/i.test(name)).sort(), ['chat.html', 'index.html']);
  assert.deepEqual(fs.readdirSync(path.join(SCENE, 'pages')).filter((name) => /\.html$/i.test(name)).sort(), ['about.html', 'archive.html', 'care.html', 'forum.html', 'letters.html', 'night.html', 'staff.html']);
  const entries = new Set();
  for (const file of ALL_PAGES) {
    const doc = markup(read(file));
    const body = doc.nodes.find((node) => node.tag === 'body');
    assert.ok(body, `${file}: missing body`);
    const expected = file === 'index.html' ? 'home' : path.basename(file, '.html');
    assert.equal(body.attrs['data-page'], expected, `${file}: incorrect controller page identity`);
    const title = doc.nodes.find((node) => node.tag === 'title');
    assert.ok(title, `${file}: missing page title`);
    entries.add(contents(doc, title));
  }
  assert.equal(entries.size, ALL_PAGES.length, 'each page needs a distinct title');
});

test('each story section belongs to one dedicated page instead of a hidden single-page copy', () => {
  const docs = new Map(PAGES.map((file) => [file, markup(read(file))]));
  for (const [owner, ids] of Object.entries(OWNERS)) {
    for (const id of ids) {
      for (const [file, doc] of docs) {
        const matches = doc.nodes.filter((node) => node.attrs.id === id);
        assert.equal(matches.length, file === owner ? 1 : 0, `${file}: #${id} belongs only in ${owner}`);
      }
    }
  }
  const home = docs.get('index.html');
  for (const id of ['search-archive', 'archive-library', 'archive-room', 'careers', 'journal', 'journal-desk', 'journal-library', 'cases', 'observation', 'descent', 'epilogue']) {
    assert.equal(Boolean(byId(home, id)), false, `home must not embed #${id}`);
  }
  const night = docs.get('pages/night.html');
  assert.ok(byId(night, 'observation').start < byId(night, 'descent').start);
  assert.ok(byId(night, 'descent').start < byId(night, 'epilogue').start);
  const chat = markup(read('chat.html'));
  for (const ids of Object.values(OWNERS)) for (const id of ids) assert.equal(Boolean(byId(chat, id)), false, `chat must not embed #${id}`);
});

test('every page and mounted shared template resolves local resources, queries and fragments', () => {
  for (const file of ALL_PAGES) checkResources(expandedPage(file), file);
});

test('shared state, UI, audio and core execute once in dependency order on every page', () => {
  for (const file of ALL_PAGES) {
    const doc = markup(read(file));
    const scripts = doc.nodes.filter((node) => node.tag === 'script' && node.attrs.src);
    const required = ['shared-ui.js', 'shared-state.js', 'ambience.js', 'game-core.js', ...(file === 'pages/forum.html' || file === 'pages/staff.html' ? [] : ['app.js'])];
    const positions = new Map();
    for (const name of required) {
      const matches = scripts.filter((node) => pageFile(urlFor(node.attrs.src, file)) === name);
      assert.equal(matches.length, 1, `${file}: must include ${name} exactly once`);
      assert.ok(Object.hasOwn(matches[0].attrs, 'defer'), `${file}: ${name} must defer until the DOM is ready`);
      assert.equal(Object.hasOwn(matches[0].attrs, 'async'), false, `${file}: ${name} must preserve dependency order`);
      assert.notEqual(matches[0].attrs.type, 'module', `${file}: shared scripts use ordered classic execution`);
      positions.set(name, scripts.indexOf(matches[0]));
    }
    for (const dependency of ['shared-ui.js', 'shared-state.js', 'ambience.js']) {
      assert.ok(positions.get(dependency) < positions.get('game-core.js'), `${file}: ${dependency} must precede game-core.js`);
    }
    assert.ok(!positions.has('app.js') || positions.get('game-core.js') < positions.get('app.js'), `${file}: compatibility entry must follow the core`);
    const mount = doc.nodes.filter((node) => node.attrs.id === 'game-ui');
    assert.equal(mount.length, 1, `${file}: incorrect shared gameplay UI mount count`);
    for (const id of ['desk-panel', 'notebook-dock', 'notebook-toggle-label', 'notebook-size-toggle', 'notebook-count', 'notebook-toggle', 'visitor-notebook', 'reset-dialog', 'intake']) {
      assert.equal(Boolean(byId(doc, id)), false, `${file}: #${id} must live in shared-ui.js rather than being duplicated`);
      const expected = id !== 'desk-panel' || !['chat.html', 'pages/forum.html'].includes(file);
      assert.equal(Boolean(byId(expandedPage(file), id)), expected, `${file}: unexpected shared component #${id}`);
    }
  }
});

test('main navigation and forward links use real channel URLs with safe new-tab targets', () => {
  for (const file of PAGES) {
    const doc = markup(read(file));
    const nav = doc.nodes.find((node) => node.tag === 'nav' && (hasClass(node, 'nav') || node.attrs['aria-label'] === '主导航'));
    assert.ok(nav, `${file}: missing main navigation`);
    const navLinks = doc.nodes.filter((node) => node.tag === 'a' && node.attrs.href && beneath(node, nav));
    const navTargets = navLinks.map((node) => pageFile(urlFor(node.attrs.href, file)));
    for (const destination of ['pages/care.html', 'pages/about.html', 'pages/letters.html', 'pages/archive.html']) {
      assert.ok(navTargets.includes(destination), `${file}: main navigation is missing ${destination}`);
    }
    const main = doc.nodes.find((node) => node.tag === 'main');
    assert.ok(main, `${file}: missing main content`);
    const forwards = doc.nodes.filter((node) => node.tag === 'a' && node.attrs.href && beneath(node, main)
      && PAGES.includes(pageFile(urlFor(node.attrs.href, file))) && pageFile(urlFor(node.attrs.href, file)) !== file);
    assert.ok(forwards.length > 0, `${file}: must offer a real forward link to another hospital page`);
    for (const link of [...navLinks, ...forwards]) {
      const target = pageFile(urlFor(link.attrs.href, file));
      if (target && PAGES.includes(target) && target !== file && target !== 'index.html') checkNewTab(link, `${file} → ${link.attrs.href}`);
    }
    const namedForwards = doc.nodes.filter((node) => node.tag === 'a' && (Object.hasOwn(node.attrs, 'data-forward') || /(?:^|\s)[\w-]*(?:forward|next)[\w-]*(?:\s|$)/.test(node.attrs.class || '')));
    for (const link of namedForwards) {
      assert.ok(link.attrs.href, `${file}: forward link requires an href`);
      assert.ok(PAGES.includes(pageFile(urlFor(link.attrs.href, file))), `${file}: forward link must lead to a real hospital page`);
      assert.notEqual(pageFile(urlFor(link.attrs.href, file)), file, `${file}: forward link must leave the current page`);
      checkNewTab(link, `${file}: forward ${link.attrs.href}`);
    }
  }
});

test('chat and community chrome provide no shortcuts into the hospital', () => {
  for (const file of ['chat.html', 'pages/forum.html']) {
    const doc = expandedPage(file);
    const entries = doc.nodes.filter((node) => node.tag === 'a' && node.attrs.href
      && [...PAGES, 'pages/staff.html'].includes(pageFile(urlFor(node.attrs.href, file))));
    assert.equal(entries.length, 0, `${file}: hospital entry belongs in the shared chat message`);
    assert.equal(Boolean(byId(doc, 'desk-panel')), false, `${file}: the desk must not expose hospital shortcuts`);
  }
});

test('each subpage has a breadcrumb and an explicit return to the hospital home', () => {
  for (const file of PAGES.filter((entry) => entry.startsWith('pages/'))) {
    const doc = markup(read(file));
    const breadcrumb = doc.nodes.find((node) => /breadcrumb/.test(node.attrs.class || '') || /breadcrumb|面包屑|当前位置/i.test(node.attrs['aria-label'] || ''));
    assert.ok(breadcrumb, `${file}: missing breadcrumb`);
    const returns = doc.nodes.filter((node) => node.tag === 'a' && node.attrs.href && pageFile(urlFor(node.attrs.href, file)) === 'index.html');
    assert.ok(returns.some((node) => beneath(node, breadcrumb)), `${file}: breadcrumb must link to the hospital home`);
    assert.ok(returns.some((node) => !beneath(node, breadcrumb)), `${file}: missing an independent home-return link`);
    assert.ok(returns.some((node) => /首页|返回|梅麓疗养院/.test(contents(doc, node) + (node.attrs['aria-label'] || ''))), `${file}: home return must have an accessible name`);
  }
});

test('six complete family letters, five complete journal pages and six searchable templates survive the split', () => {
  const letters = markup(read('pages/letters.html'));
  const cards = letters.nodes.filter((node) => Object.hasOwn(node.attrs, 'data-letter-card'));
  assert.deepEqual(cards.map((node) => node.attrs['data-letter-card']), LETTERS);
  for (const card of cards) {
    const nested = letters.nodes.filter((node) => beneath(node, card));
    const normal = nested.find((node) => hasClass(node, 'case-normal'));
    const hidden = nested.find((node) => hasClass(node, 'case-hidden'));
    assert.ok(normal && hidden, `${card.attrs['data-letter-card']}: both letter layers are required`);
    assert.ok(contents(letters, normal).replace(/<[^>]*>/g, '').trim().length > 15, 'visible letter prose must survive');
    assert.ok(contents(letters, hidden).replace(/<[^>]*>/g, '').trim().length > 30, 'hidden evidence prose must survive');
    assert.equal(hidden.attrs['aria-hidden'], 'true', 'unrevealed evidence must remain concealed');
    assert.equal(nested.filter((node) => node.tag === 'button' && node.attrs['data-letter'] === card.attrs['data-letter-card']).length, 1, 'each letter retains its reveal control');
  }
  const night = markup(read('pages/night.html'));
  const journal = byId(night, 'journal-library');
  assert.equal(journal?.tag, 'template', 'journal pages must retain their inert source template in the staff duty room');
  const pages = night.nodes.filter((node) => beneath(node, journal) && Object.hasOwn(node.attrs, 'data-journal-page'));
  assert.deepEqual(pages.map((node) => node.attrs['data-journal-page']), ['1', '2', '3', '4', '5']);
  for (const page of pages) assert.ok(contents(night, page).replace(/<[^>]*>/g, '').trim().length > 60, `journal ${page.attrs['data-journal-page']}: original prose is required`);
  const archivePage = markup(read('pages/archive.html'));
  const archive = byId(archivePage, 'archive-library');
  assert.equal(archive?.tag, 'template', 'search records must retain their inert source template');
  const records = archivePage.nodes.filter((node) => beneath(node, archive) && Object.hasOwn(node.attrs, 'data-record'));
  assert.deepEqual(records.map((node) => node.attrs['data-record']).sort(), [...RECORDS].sort());
  for (const record of records) {
    const nested = archivePage.nodes.filter((node) => beneath(node, record));
    assert.ok(nested.some((node) => /^h[1-6]$/.test(node.tag)), `${record.attrs['data-record']}: missing record title`);
    assert.ok(nested.some((node) => node.tag === 'p' && contents(archivePage, node).replace(/<[^>]*>/g, '').trim().length > 50), `${record.attrs['data-record']}: missing complete record text`);
  }
  const terms = archivePage.nodes.filter((node) => Object.hasOwn(node.attrs, 'data-search-term')).map((node) => node.attrs['data-search-term']);
  assert.deepEqual(terms.sort(), [...RECORDS].sort(), 'search shortcuts must reach all six source records');
});

test('archive final entry retains its 04:29 handoff and safe gated new-tab destination', () => {
  const doc = markup(read('pages/archive.html'));
  const entry = byId(doc, 'second-night-enter');
  assert.ok(entry, 'archive must retain the final night handoff');
  assert.equal(entry.attrs['data-gate'], 'final');
  assert.equal(entry.attrs['aria-disabled'], 'true', 'final entry starts gated until the controller validates evidence');
  assert.equal(pageFile(urlFor(entry.attrs.href, 'pages/archive.html')), 'pages/night.html');
  assert.ok(contents(doc, entry).includes('时间已至 04:29 · 接通 B 区夜间监控室 →'));
  checkNewTab(entry, 'archive final night entry');
});

test('care nutrition disclosure is open by default and retains its weekly meal table and evidence action', () => {
  const care = markup(read('pages/care.html'));
  const nutrition = care.nodes.find((node) => node.tag === 'details' && hasClass(node, 'nutrition-card'));
  assert.ok(nutrition, 'care page must retain the nutrition disclosure');
  assert.ok(Object.hasOwn(nutrition.attrs, 'open'), 'care nutrition information must be expanded without interaction');
  const nested = care.nodes.filter((node) => beneath(node, nutrition));
  assert.ok(nested.some((node) => node.tag === 'summary'), 'nutrition disclosure requires a summary');
  assert.equal(nested.filter((node) => node.tag === 'table').length, 1, 'weekly meals must remain a native table');
  const tbody = nested.find((node) => node.tag === 'tbody');
  assert.ok(tbody, 'weekly meal table must retain its body');
  assert.equal(nested.filter((node) => node.tag === 'tr' && beneath(node, tbody)).length, 6, 'all six meal times must remain');
  assert.ok(nested.some((node) => node.tag === 'button' && Object.hasOwn(node.attrs, 'data-collect-nutrition')), 'default-open disclosure needs an explicit evidence collection action');
});

test('legacy CommonJS entry exposes the same game API as game-core', () => {
  const compatibility = require('../public/scenes/care-home/app.js');
  const core = require('../public/scenes/care-home/game-core.js');
  assert.equal(compatibility, core);
  for (const name of ['SaveManager', 'SharedSaveManager', 'GameState', 'RoundEngine', 'SoundEngine', 'EndingSequence', 'MeiluGame']) {
    assert.equal(typeof compatibility[name], 'function', `${name}: compatibility API was lost`);
  }
  assert.equal(Object.keys(compatibility.CLUES).length, 18);
  assert.deepEqual(Object.keys(compatibility.ENDINGS).sort(), ['A', 'B', 'C', 'H']);
  assert.equal(typeof compatibility.PatientRoomEngine, 'function');
});

test('letter and archive navigation have separate destinations on every hospital page', () => {
  for (const file of PAGES) {
    const doc = markup(read(file));
    const navs = doc.nodes.filter((node) => node.tag === 'nav' && ['主导航', '页脚导航'].includes(node.attrs['aria-label']));
    assert.equal(navs.length, 2);
    for (const nav of navs) {
      const links = doc.nodes.filter((node) => node.tag === 'a' && beneath(node, nav));
      for (const [label, destination] of [['家属来信', 'pages/letters.html'], ['院内档案', 'pages/archive.html']]) {
        const named = links.filter((node) => contents(doc, node).replace(/<[^>]*>/g, '') === label);
        assert.equal(named.length, 1, file + ': missing ' + label);
        assert.equal(pageFile(urlFor(named[0].attrs.href, file)), destination);
        assert.equal(urlFor(named[0].attrs.href, file).hash, '');
        assert.equal(named[0].attrs['aria-current'] === 'page', file === destination);
      }
    }
  }
  const letters = markup(read('pages/letters.html'));
  assert.equal(Boolean(byId(letters, 'archive-library')), false);
  assert.equal(Boolean(byId(letters, 'second-night-enter')), false);
  assert.ok(byId(letters, 'start-tutorial'));
});

test('bootstrap preserves notebooks and removes hospital controls outside the hospital before constructing the controller', () => {
  const core = read('game-core.js');
  const start = core.indexOf("  if (typeof document !== 'undefined' && document.body?.dataset.page) {");
  const hospitalPages = core.match(/  const HOSPITAL_PAGES = [^\n]+/)[0];
  assert.ok(start > 0);
  for (const page of ['chat', 'forum', 'home', 'archive', 'staff']) {
    const removed = [];
    const expected = ['chat', 'forum'].includes(page) ? ['sound', 'desk'] : [];
    const mount = {
      innerHTML: '',
      querySelectorAll(selector) {
        if (selector === '[data-sound-toggle]') return [{ remove() { removed.push('sound'); } }];
        assert.equal(selector, '.desk', 'the notebook dock and dialog must remain mounted');
        return [{ remove() { removed.push('desk'); } }];
      }
    };
    let constructions = 0;
    const sandbox = {
      document: { body: { dataset: { page } }, getElementById(id) { return id === 'game-ui' ? mount : null; } },
      window: { MeiluSharedUI: sharedUi(), addEventListener() {} },
      SaveManager: { KEY: 'test-save' },
      MeiluGame: class {
        constructor() {
          constructions += 1;
          assert.deepEqual(removed, expected);
          this.save = { refresh() {}, data: { clues: [], run: {} } };
        }
      }
    };
    vm.runInNewContext('(function () {' + hospitalPages + '\n' + core.slice(start), sandbox);
    assert.equal(constructions, 1);
    assert.ok(mount.innerHTML.includes('id="ending-gallery"'));
  }
});
