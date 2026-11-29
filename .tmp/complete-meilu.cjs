const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
function patch(file, pairs) {
  const target = path.join(root, file);
  let text = fs.readFileSync(target, 'utf8');
  for (const [before, after] of pairs) {
    if (!text.includes(before)) throw new Error(`${file}: missing replacement ${before.slice(0, 70)}`);
    text = text.replace(before, after);
  }
  fs.writeFileSync(target, text);
}
patch('public/scenes/care-home/game-core.js', [
  ["      window.scrollTo(0, 0);", "      if (!window.location.hash) window.scrollTo(0, 0);\n      else requestAnimationFrame(() => { const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1))); target?.scrollIntoView({ block: 'start', behavior: 'instant' }); });"],
  ["      this.$('#archive-close')?.addEventListener('click', () => this.$('#archive-dialog').close());", "      this.$('#archive-close')?.addEventListener('click', () => this.$('#archive-dialog').close());\n      this.$('#archive-download')?.addEventListener('click', () => this.downloadCaseFile());"],
  ["      const warning = this.state.stage >= 3 && run.topics.length >= 3 && run.topics.includes('warning') && !this.state.has('nurse-warning') && !this.pendingWarning;", "      const warning = this.state.stage >= 3 && topic === 'warning' && run.topics.filter((item) => item !== 'warning').length >= 3 && !this.state.has('nurse-warning') && !this.pendingWarning;"],
  ["    flyClue(id, origin, evidenceTitle = null) {\n      const desk", "    flyClue(id, origin, evidenceTitle = null) {\n      if (this.clueFlights?.has(id)) this.finishClueFlight(id);\n      const desk"],
  ["    cancelCinema() {", "    downloadCaseFile() {\n      if (!this.save.data.endings.includes('C') || this.state.ending !== 'C') return false;\n      const archive = this.$('#archive-dialog');\n      const body = [...archive.querySelectorAll('h2, h3, p')].map((node) => node.textContent).join('\\r\\n\\r\\n');\n      const url = URL.createObjectURL(new Blob(['\\ufeff', '原省立第三外科疗养所 · 1971 / 007\\r\\n房号：0333 · 访客：你\\r\\n\\r\\n', body], { type: 'text/plain;charset=utf-8' }));\n      const link = document.createElement('a');\n      link.href = url; link.download = '1971_007_残缺病历.txt';\n      this.body.append(link); link.click(); link.remove();\n      setTimeout(() => URL.revokeObjectURL(url), 1000);\n      return true;\n    }\n\n    cancelCinema() {"],
  ["const channels = { home: '梅麓疗养院',", "const channels = { chat: '夜半树洞 · 匿名聊天室', forum: '青槐镇本地生活网 · 民生爆料', staff: 'MEILU-OA v2.4 · 内部值班终端', home: '梅麓疗养院',"]
]);
patch('test/clue-flight.test.js', [
  ["assert.equal(card.children[0].src, './assets/new/clue-letter.svg');", "assert.equal(card.children[0].src, '../assets/new/clue-letter.svg');"],
  ["assert.match(card.style.transform, /^translate3d\\(10px, 170px, 0\\)/);", "assert.match(game.clueFlights.get('extra-chair').animation.effect.keyframes[0].transform, /^translate3d\\(10px, 170px, 0\\)/);"],
  ["    step(780);\n    assert.match(card.style.transform, /^translate3d\\(195px, 732px, 0\\)/);", "    game.retargetClueFlights();\n    const flight = game.clueFlights.get('extra-chair');\n    assert.equal(flight.animation.effect.keyframes[85].transform, 'translate3d(195px, 732px, 0) rotate(24deg) scale(0.32)');\n    step(780);"],
  ["withFlight(({ game, frames, sounds }) =>", "withFlight(({ game, sounds }) =>"],
  ["    assert.equal(frames.size, 0);", "    assert.equal(game.clueFlights.size, 0);"],
  ["withFlight(({ game, frames }) =>", "withFlight(({ game }) =>"],
  ["    assert.equal(frames.size, 0);", "    assert.equal(game.clueFlights.size, 0);"]
]);
patch('test/care-home.test.js', [
  ["stage: 6, contacts: 0, topics: ['discharge'], tutorialComplete: false,", "stage: 6, contacts: 0, topics: ['discharge'], evidence: [], tutorialComplete: false,"],
  ["const html =", "const html ="]
]);
patch('test/multipage.test.js', [
  ["const ALL_PAGES = ['chat.html', ...PAGES];", "const ALL_PAGES = ['chat.html', ...PAGES, 'pages/forum.html', 'pages/staff.html'];"],
  ["  if (file === 'chat.html') return markup(html);\n", ""],
  ["const prefix = file === 'index.html' ? './' : '../';", "const prefix = ['index.html', 'chat.html'].includes(file) ? './' : '../';"],
  ["four dedicated channels", "six dedicated channels"],
  ["['about.html', 'care.html', 'letters.html', 'night.html']);", "['about.html', 'care.html', 'forum.html', 'letters.html', 'night.html', 'staff.html']);"],
  ["const required = ['shared-ui.js', 'shared-state.js', 'ambience.js', 'game-core.js', 'app.js'];", "const required = ['shared-ui.js', 'shared-state.js', 'ambience.js', 'game-core.js', ...(file === 'pages/forum.html' || file === 'pages/staff.html' ? [] : ['app.js'])];"],
  ["    assert.ok(positions.get('game-core.js') < positions.get('app.js'),", "    assert.ok(!positions.has('app.js') || positions.get('game-core.js') < positions.get('app.js'),"],
  ["assert.equal(mount.length, file === 'chat.html' ? 0 : 1,", "assert.equal(mount.length, 1,"],
  ["if (file !== 'chat.html') assert.ok(byId(expandedPage(file), id),", "assert.ok(byId(expandedPage(file), id),"]
]);
patch('test/chat.test.js', [
  ["我把他们官网发你", "我把他们官网和青槐镇本地论坛的旧帖发你"],
  ["  const card = elements.get('messages').children.at(-1).children[1].children.find((element) => element.tagName === 'A');", "  const pair = elements.get('messages').children.find((element) => element.className === 'chat-link-pair');\n  assert.equal(pair.children.length, 2);\n  const card = pair.children[0];"]
]);
const chatTest = path.join(root, 'test/chat.test.js');
let chat = fs.readFileSync(chatTest, 'utf8');
const marker = "test('the shared core on chat only reads shared saves";
const at = chat.indexOf(marker);
if (at < 0) throw new Error('obsolete read-only chat test not found');
chat = chat.slice(0, at) + `test('all channels contain complete records and distinct rich media', () => {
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
`;
fs.writeFileSync(chatTest, chat);
console.log('Applied shared flow and regression-test updates.');
