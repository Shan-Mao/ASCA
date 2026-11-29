const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
function update(file, changes) {
  const target = path.join(root, file);
  let text = fs.readFileSync(target, 'utf8');
  for (const [from, to] of changes) {
    if (typeof from === 'string' && !text.includes(from)) throw new Error(`Missing target in ${file}: ${from}`);
    text = typeof from === 'string' ? text.split(from).join(to) : text.replace(from, to);
  }
  fs.writeFileSync(target, text);
}
update('public/scenes/care-home/app.js', [
  ["this.selectDeskTab('comms'); ", ''],
  ["      this.selectDeskTab('comms');\n", ''],
  ["      this.selectDeskTab('notes');\n      this.openDesk();\n", ''],
  ['已收入异常笔记', '已抄入随身手账'],
  ['入职合同附件已抄入异常笔记，三条值守规则可随时查阅。', '入职合同附件已抄入左下角随身手账，三条值守规则可随时查阅。'],
  ["const desk = this.$('#desk-toggle');\n      if (this.reduced.matches", "const desk = this.$('#notebook-toggle');\n      if (this.reduced.matches"],
  ['this.deskCatch', 'this.notebookCatch'],
  ["this.$('#desk-toggle').animate([", "this.$('#notebook-toggle').animate(["],
  ["this.$('#desk-dot').animate([", "this.$('#notebook-count').animate(["],
  ["this.text('#notes-count',", "this.text('#notebook-progress',"],
  ["this.text('#desk-dot',", "this.text('#notebook-count',"],
  ["      this.text('#cinema-unlocks',", "      this.renderNotebook();\n      this.text('#cinema-unlocks',"],
  ["      this.clueFlights.delete(id);\n      this.renderDesk();", "      this.clueFlights.delete(id);\n      this.notebookSelection = id;\n      this.renderDesk();"],
  ["      if (event.key === 'Escape') {\n        if (this.$('#ending-cinema')?.open)", "      if (this.$('#visitor-notebook')?.open) return;\n      if (event.key === 'Escape') {\n        if (this.$('#ending-cinema')?.open)"],
  ["    openDesk() {\n", "    openDesk() {\n      if (this.$('#visitor-notebook')?.open) this.closeNotebook();\n"]
]);
update('public/scenes/care-home/index.html', [
  ['./styles.css?v=20261129-clue-flight', './styles.css?v=20261129-notebook'],
  ['  <script src="./app.js?v=20261129-clue-flight" defer></script>', '  <script src="./ambience.js?v=20261129" defer></script>\n  <script src="./app.js?v=20261129-notebook" defer></script>'],
  ['    <symbol id="i-close"', '    <symbol id="i-notebook" viewBox="0 0 24 24"><path d="M4 3h13v18H4zM7 3v18M3 7h3M3 12h3M3 17h3m9-3 5-7 2 2-5 7-3 1z"/></symbol>\n    <symbol id="i-close"'],
  ['<div class="desk-tabs" role="tablist" aria-label="值班终端"><button id="tab-notes" role="tab" aria-controls="desk-notes" aria-selected="false" tabindex="-1" type="button">异常笔记</button><button id="tab-comms" role="tab" aria-controls="desk-comms" aria-selected="true" tabindex="0" type="button">值班台通讯</button></div>', '<p class="desk-service-label">王护士 · 值班台通讯</p>'],
  ['<section id="desk-notes" role="tabpanel" aria-labelledby="tab-notes" hidden><p id="notes-count">已收集 0/18 条关键线索</p><ol id="clue-list"></ol></section>', ''],
  ['<section id="desk-comms" role="tabpanel" aria-labelledby="tab-comms">', '<section id="desk-comms" aria-label="王护士 · 值班台通讯">'],
  ['<span class="desk-dot" id="desk-dot" role="status" aria-live="polite" aria-atomic="true">0/18</span>', ''],
  ['  <template id="nurse-library">', `  <button class="notebook-toggle" id="notebook-toggle" type="button" aria-haspopup="dialog" aria-controls="visitor-notebook" aria-expanded="false"><svg aria-hidden="true"><use href="#i-notebook"/></svg><span>随身手账 <span aria-hidden="true">·</span> <span id="notebook-count" role="status" aria-live="polite" aria-atomic="true">0/18</span></span></button>
  <dialog id="visitor-notebook" class="visitor-notebook" aria-labelledby="notebook-heading">
    <header class="notebook-head"><div><span class="notebook-overline">PERSONAL FIELD NOTES / 0333</span><h2 id="notebook-heading">访客随身手账</h2></div><button id="notebook-close" type="button" aria-label="合上手账"><svg aria-hidden="true"><use href="#i-close"/></svg></button></header>
    <div class="notebook-spread">
      <nav class="notebook-directory" aria-label="已收集线索目录"><p class="notebook-overline">INDEX / 来访备忘</p><p id="notebook-progress">已收集 0/18 条关键线索</p><p id="notebook-empty">尚未留下记录。先去花园看看。</p><ol id="notebook-index"></ol><p class="notebook-private">私人手记 · 不会发送至护理值班台</p></nav>
      <article id="notebook-entry" class="notebook-entry" aria-labelledby="notebook-title" aria-live="polite"><p id="notebook-page" class="notebook-overline">来访第一页 / 仅自己可见</p><div class="notebook-letter"><img src="./assets/new/clue-letter.svg" width="64" height="64" alt=""><h3 id="notebook-title">把不对劲的地方，先记下来。</h3><blockquote id="notebook-excerpt">手账还是空白的。</blockquote><ol id="notebook-rules"></ol></div><p id="notebook-annotation" class="notebook-annotation">我的批注：先亲眼看看。</p><p class="notebook-folio" aria-hidden="true">MEILU / 04:33</p></article>
    </div>
  </dialog>

  <template id="nurse-library">`],
  ['<footer class="site-credits section-width"><small>', '<footer class="site-credits section-width"><a class="return-chat" href="./chat.html">← 返回聊天室</a><small>'],
  ['影像来源记录</a>。照片', '影像来源记录</a>；环境音来源与 CC0 许可见<a href="./assets/audio/sources.json">音频来源记录</a>。照片']
]);
update('test/clue-flight.test.js', [
  ['#desk-toggle', '#notebook-toggle'], ['#desk-dot', '#notebook-count'], ['game.deskCatch', 'game.notebookCatch'],
  ['function element()', 'function element()'],
  ['    renderDesk() { this.renderMeta(); }, notice() {}, checkEvidence() {}', '    renderDesk() { this.renderMeta(); }, renderNotebook() {}, notice() {}, checkEvidence() {}']
]);
console.log('Notebook targets, navigation, DOM and flight tests migrated.');
