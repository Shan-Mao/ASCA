/* Shared UI markup only. game-core injects this once into #game-ui before binding.
 * Resource URLs deliberately stay ./assets/... relative to the scene root;
 * game-core rewrites them to ../assets/... on pages/*.html.
 * CSS URLs remain relative to the single root styles.css.
 */
window.MeiluSharedUI = `<svg class="icon-library" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <symbol id="i-arrow" viewBox="0 0 24 24"><path d="M4 12h15m-6-6 6 6-6 6"/></symbol>
    <symbol id="i-up-right" viewBox="0 0 24 24"><path d="M6 18 18 6M6 6h12v12"/></symbol>
    <symbol id="i-leaf" viewBox="0 0 24 24"><path d="M11 20A7 7 0 0 1 4 13C4 7 10 3 20 3c0 10-4 16-11 16Z"/><path d="M4 20 15 9"/></symbol>
    <symbol id="i-hand" viewBox="0 0 24 24"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-3.5V4.5a1.5 1.5 0 0 1 3 0V11m0-2.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7 6 6 0 0 1-5.2-3L3.6 15a1.6 1.6 0 0 1 2.6-1.8L9 16"/></symbol>
    <symbol id="i-moon" viewBox="0 0 24 24"><path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11Z"/></symbol>
    <symbol id="i-cross" viewBox="0 0 24 24"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z"/></symbol>
    <symbol id="i-lamp" viewBox="0 0 24 24"><circle cx="12" cy="8" r="5"/><path d="M12 13v8M7 21h10M12 3v1M5.6 5.6l.7.7M18.4 5.6l-.7.7"/></symbol>
    <symbol id="i-scalpel" viewBox="0 0 24 24"><path d="M3 21l5-5m0 0 4-11 8-2-2 8-11 4m1 1 3 3"/></symbol>
    <symbol id="i-sound" viewBox="0 0 24 24"><path d="m11 5-6 5H2v4h3l6 5V5Zm4 3a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></symbol>
    <symbol id="i-chat" viewBox="0 0 24 24"><path d="M20 11.5a8 8 0 0 1-8 8 10 10 0 0 1-4-.9L3 20l1.4-4.7A8 8 0 1 1 20 11.5Z"/><path d="M8 11h.01M12 11h.01M16 11h.01"/></symbol>
    <symbol id="i-notebook" viewBox="0 0 24 24"><path d="M4 3h13v18H4zM7 3v18M3 7h3M3 12h3M3 17h3m9-3 5-7 2 2-5 7-3 1z"/></symbol>
    <symbol id="i-close" viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></symbol>
  </svg>

<p id="game-notice" class="game-notice" role="status" aria-live="polite" hidden></p>
<aside id="system-sms" class="system-sms" role="status" aria-live="polite" hidden><header><strong>短信 · 1069057188003366</strong><button id="sms-dismiss" type="button" aria-label="关闭短信通知">×</button></header><p>【梅麓疗养院】尊敬的 0333 号访客，您的夜间试住床位已锁定，20:00 接驳车将在半山路口等候。</p></aside>

<div class="tools"><button class="gallery-toggle" type="button" data-open-gallery aria-haspopup="dialog" aria-controls="ending-gallery"><svg aria-hidden="true"><use href="#i-notebook"/></svg><span data-gallery-label>档案图鉴（已解锁结局 0/3）</span></button><button class="sound" type="button" data-sound-toggle aria-pressed="false" aria-label="开启院区环境音"><svg><use href="#i-sound"/></svg><span class="sound-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="sound-text">静音</span></button><button class="exit" type="button" data-exit>安全离开体验<svg><use href="#i-up-right"/></svg></button></div>

<aside class="desk" aria-label="护理值班台"><div class="desk-panel" id="desk-panel" hidden><div class="desk-head"><span><span class="rec-dot"></span>护理值班台</span><button id="desk-close" type="button" aria-label="关闭值班台"><svg><use href="#i-close"/></svg></button></div><p class="desk-service-label">王护士 · 值班台通讯</p><div class="desk-body" aria-live="polite"><section id="desk-comms" aria-label="王护士 · 值班台通讯"><p class="desk-greeting" id="desk-greeting">您好，这里是梅麓疗养院护理值班台。</p><p class="desk-answer" id="desk-answer">今天院区一切正常。需要协助请按床头呼叫铃。</p><div id="desk-choices"></div><div id="desk-messages" class="desk-messages" role="log" aria-label="与王护士的对话" aria-live="polite"></div><div class="chat-suggestions" aria-label="快捷问题"><button type="button" data-chat="出院">出院</button><button type="button" data-chat="1971 工牌 007">1971 工牌</button><button type="button" data-chat="安神茶食谱">安神饮</button><button type="button" data-chat="第13把椅子">椅子</button><button type="button" data-chat="陈护士和0333锁门">陈护士 / 锁门</button></div><form id="desk-chat-form"><label class="visually-hidden" for="desk-input">向王护士提问</label><input id="desk-input" type="text" maxlength="160" autocomplete="off" placeholder="输入想核对的关键词"><button type="submit">发送</button></form></section></div><span class="desk-time">MEILU CARE / NIGHT DESK</span></div><div id="desk-whisper" class="desk-whisper" hidden role="status"><div class="desk-whisper-head"><strong>王护士 · 私信</strong><button id="desk-whisper-close" type="button" aria-label="关闭私信"><svg aria-hidden="true"><use href="#i-close"/></svg></button></div><p id="desk-whisper-copy"></p></div><button class="desk-btn" id="desk-toggle" type="button" aria-expanded="false" aria-controls="desk-panel" aria-label="联系护理值班台"><svg><use href="#i-chat"/></svg><span class="desk-label">护理值班台</span></button></aside>

<button class="notebook-toggle" id="notebook-toggle" type="button" aria-haspopup="dialog" aria-controls="visitor-notebook" aria-expanded="false"><svg aria-hidden="true"><use href="#i-notebook"/></svg><span>随身手账 <span aria-hidden="true">·</span> <span id="notebook-count" role="status" aria-live="polite" aria-atomic="true">0/18</span></span></button>

<dialog id="visitor-notebook" class="visitor-notebook" aria-labelledby="notebook-heading">
    <header class="notebook-head"><div><span class="notebook-overline">PERSONAL FIELD NOTES / 0333</span><h2 id="notebook-heading">访客随身手账</h2></div><button id="notebook-close" type="button" aria-label="合上手账"><svg aria-hidden="true"><use href="#i-close"/></svg></button></header>
    <div class="notebook-spread">
      <nav class="notebook-directory" aria-label="已收集线索目录"><p class="notebook-overline">INDEX / 来访备忘</p><p id="notebook-progress">已收集 0/18 条关键线索</p><p id="notebook-empty">尚未留下记录。先去花园看看。</p><ol id="notebook-index"></ol><p class="notebook-private">私人手记 · 不会发送至护理值班台</p></nav>
      <article id="notebook-entry" class="notebook-entry" aria-labelledby="notebook-title" aria-live="polite"><p id="notebook-page" class="notebook-overline">来访第一页 / 仅自己可见</p><div class="notebook-letter"><img src="./assets/new/clue-letter.svg" width="64" height="64" alt=""><h3 id="notebook-title">把不对劲的地方，先记下来。</h3><blockquote id="notebook-excerpt">手账还是空白的。</blockquote><ol id="notebook-rules"></ol></div><p id="notebook-annotation" class="notebook-annotation">我的批注：先亲眼看看。</p><p class="notebook-folio" aria-hidden="true">MEILU / 04:33</p></article>
    </div>
  </dialog>

<dialog id="ending-gallery" class="ending-gallery" aria-labelledby="gallery-heading">
    <header class="gallery-head"><div><p class="kicker">MEILU / COLLECTED ENDINGS</p><h2 id="gallery-heading">档案图鉴</h2><p data-gallery-label>档案图鉴（已解锁结局 0/3）</p></div><button id="gallery-close" type="button" aria-label="合上档案图鉴"><svg aria-hidden="true"><use href="#i-close"/></svg></button></header>
    <div class="gallery-grid"><article data-gallery-ending="A"><span data-ending-badge="A">A</span><h3>1998 — FOREVER</h3><p>常规出口 · 长期静养</p><p class="gallery-locked">档案尚未解锁</p><p class="gallery-memory">电话只剩 0333。欢迎回家，入住期限：1998 — FOREVER。</p></article><article data-gallery-ending="B"><span data-ending-badge="B">B</span><h3>15 分钟之外</h3><p>未签署预约 · 记得不锁门</p><p class="gallery-locked">档案尚未解锁</p><p class="gallery-memory">穿过南侧玫瑰园，你终于走回沉重却真实的白昼。</p></article><article data-gallery-ending="C"><span data-ending-badge="C">C</span><h3>1971 的手术刀</h3><p>18 条线索 · 原始病历档案室</p><p class="gallery-locked">档案尚未解锁</p><p class="gallery-memory">冷白灯下，007 的病历里留着记忆剥离实验的真相。</p></article></div>
    <p class="gallery-footnote">图鉴与累计死亡记录保存在本机，重置本局后仍会保留。</p>
  </dialog>

<template id="nurse-library">
    <article data-topic="discharge"><p>“您好，入住梅麓后大多数长者都会爱上这里的慢节奏，目前院内已取消繁琐的出院手续，您可以一直安心住下去。”</p></article>
    <article data-topic="badge"><p>“（输入停顿 2 秒）……您是从哪里看到这个编号的？那是建院前的历史遗留档案，早已被封存了，请不要再继续追问。”</p></article>
    <article data-topic="tea"><p>“那是营养科特制的草本安神饮，能帮您忘掉所有沉重的烦恼。今晚 20:30 也会准时送到您的房间，请务必喝完。”</p></article>
    <article data-topic="chairs"><p>“玫瑰架下一直只有 12 把椅子呀。如果您数出了第 13 把……请立刻离开花园，不要坐上去。”</p></article>
    <article data-topic="warning"><p>“【系统提示：王护士撤回了一条消息】……听着，别再发消息了，后台监控看得到！陈护士之前就住在 0333 号房。今晚 04:33 查房时千万别动、别锁门，熬过去之后立刻往南侧花园跑，不要回头！”</p></article>
  </template>

<dialog id="intake" class="intake" aria-labelledby="intake-title"><button class="intake-close" id="intake-close" type="button" aria-label="关闭参观预约"><svg><use href="#i-close"/></svg></button><p class="kicker">VISIT BOOKING / 0333</p><h2 id="intake-title">参观预约</h2><p class="intake-desc">参观专员会为你预留一份院区回执。<br>提交后，本轮来访将按长期入住归档。</p><div class="intake-row"><div><span>申请人</span><strong>你</strong></div><div><span>参观楼栋</span><strong>B 区</strong></div><div><span>预计到达</span><strong class="blank">— — : — —</strong></div></div><button class="btn intake-confirm" id="intake-confirm" type="button">提交参观预约<svg><use href="#i-arrow"/></svg></button><p class="intake-fine">本页面为原创虚构互动体验，不是真实的医疗、付费或知情同意流程，也不会收集任何个人信息或健康信息。提交会在本机记住本轮预约，并关闭本轮绿色逃生出口。</p></dialog>

<dialog id="reset-dialog" class="intake reset-dialog" aria-labelledby="reset-title" aria-describedby="reset-description reset-preserved">
    <p class="kicker">VISITOR RECORD / RESET</p><h2 id="reset-title">重置本局游戏？</h2>
    <p id="reset-description" class="intake-desc">本局进度、已收集线索和预约状态将被清空，无法恢复。</p>
    <p id="reset-preserved" class="intake-fine">累计死亡数和已解锁结局会保留。</p>
    <div class="reset-actions"><button id="reset-cancel" class="btn" type="button" autofocus>取消，继续游戏</button><button id="reset-confirm" class="btn" type="button">确认重置</button></div>
  </dialog>`;
