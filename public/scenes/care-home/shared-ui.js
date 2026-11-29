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

<div class="tools"><button class="gallery-toggle" type="button" data-open-gallery aria-haspopup="dialog" aria-controls="ending-gallery"><svg aria-hidden="true"><use href="#i-notebook"/></svg><span data-gallery-label>档案图鉴（已解锁结局 0/4）</span></button><button class="sound" type="button" data-sound-toggle aria-pressed="false" aria-label="开启院区环境音"><svg><use href="#i-sound"/></svg><span class="sound-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="sound-text">静音</span></button><button class="exit" type="button" data-exit>安全离开体验<svg><use href="#i-up-right"/></svg></button></div>

<aside class="desk" aria-label="护理值班台"><div class="desk-panel" id="desk-panel" hidden><div class="desk-head"><span><span class="rec-dot"></span>护理值班台</span><button id="desk-close" type="button" aria-label="关闭值班台"><svg><use href="#i-close"/></svg></button></div><p class="desk-service-label">王护士 · 值班台通讯</p><div class="desk-body" aria-live="polite"><section id="desk-comms" aria-label="王护士 · 值班台通讯"><p class="desk-greeting" id="desk-greeting">您好，这里是梅麓疗养院护理值班台。</p><p class="desk-answer" id="desk-answer">今天院区一切正常。需要协助请按床头呼叫铃。</p><div id="desk-choices"></div><div id="desk-messages" class="desk-messages" role="log" aria-label="与王护士的对话" aria-live="polite"></div><div class="chat-suggestions" aria-label="快捷问题"><button type="button" data-chat="出院">出院</button><button type="button" data-chat="1971 工牌 007">1971 工牌</button><button type="button" data-chat="安神茶食谱">安神饮</button><button type="button" data-chat="第13把椅子">椅子</button><button type="button" data-chat="陈护士和0333锁门">陈护士 / 锁门</button></div><form id="desk-chat-form"><label class="visually-hidden" for="desk-input">向王护士提问</label><input id="desk-input" type="text" maxlength="160" autocomplete="off" placeholder="输入想核对的关键词"><button type="submit">发送</button></form></section></div><span class="desk-time">MEILU CARE / NIGHT DESK</span></div><div id="desk-whisper" class="desk-whisper" hidden role="status"><div class="desk-whisper-head"><strong>王护士 · 私信</strong><button id="desk-whisper-close" type="button" aria-label="关闭私信"><svg aria-hidden="true"><use href="#i-close"/></svg></button></div><p id="desk-whisper-copy"></p></div><button class="desk-btn" id="desk-toggle" type="button" aria-expanded="false" aria-controls="desk-panel" aria-label="联系护理值班台"><svg><use href="#i-chat"/></svg><span class="desk-label">护理值班台</span></button></aside>

<aside class="notebook-dock" id="notebook-dock" data-collapsed="true" aria-label="随身手账入口"><button class="notebook-toggle" id="notebook-toggle" type="button" aria-label="打开随身手账" aria-haspopup="dialog" aria-controls="visitor-notebook" aria-expanded="false"><svg aria-hidden="true"><use href="#i-notebook"/></svg><span id="notebook-toggle-label" hidden>随身手账 <span aria-hidden="true">·</span> <span id="notebook-count" role="status" aria-live="polite" aria-atomic="true">0/18</span></span></button><button class="notebook-size-toggle" id="notebook-size-toggle" type="button" aria-label="展开手账按钮" aria-expanded="false" aria-controls="notebook-toggle-label"><span aria-hidden="true">&gt;</span></button></aside>

<dialog id="visitor-notebook" class="visitor-notebook" aria-labelledby="notebook-heading">
    <header class="notebook-head"><div><span class="notebook-overline">PERSONAL FIELD NOTES / 0333</span><h2 id="notebook-heading">访客随身手账</h2></div><button id="notebook-close" type="button" aria-label="合上手账"><svg aria-hidden="true"><use href="#i-close"/></svg></button></header>
    <div class="notebook-spread">
      <nav class="notebook-directory" aria-label="已收集线索目录"><p class="notebook-overline">INDEX / 来访备忘</p><p id="notebook-progress">已收集 0/18 条关键线索</p><p id="notebook-empty">尚未留下记录。先去花园看看。</p><ol id="notebook-index"></ol><p class="notebook-private">私人手记 · 不会发送至护理值班台</p></nav>
      <article id="notebook-entry" class="notebook-entry" aria-labelledby="notebook-title" aria-live="polite"><p id="notebook-page" class="notebook-overline">来访第一页 / 仅自己可见</p><div class="notebook-letter"><img src="./assets/new/clue-letter.svg" width="64" height="64" alt=""><p id="notebook-origin" class="notebook-overline"></p><h3 id="notebook-title">把不对劲的地方，先记下来。</h3><blockquote id="notebook-excerpt">手账还是空白的。</blockquote><ol id="notebook-rules"></ol></div><p id="notebook-annotation" class="notebook-annotation">我的批注：先亲眼看看。</p><p class="notebook-folio" aria-hidden="true">MEILU / 04:33</p></article>
    </div>
  </dialog>

<dialog id="ending-gallery" class="ending-gallery" aria-labelledby="gallery-heading">
    <header class="gallery-head"><div><p class="kicker">MEILU / COLLECTED ENDINGS</p><h2 id="gallery-heading">档案图鉴</h2><p data-gallery-label>档案图鉴（已解锁结局 0/4）</p></div><button id="gallery-close" type="button" aria-label="合上档案图鉴"><svg aria-hidden="true"><use href="#i-close"/></svg></button></header>
    <div class="gallery-grid"><article data-gallery-ending="A"><span data-ending-badge="A">A</span><h3>1998 — FOREVER</h3><p>常规出口 · 长期静养</p><p class="gallery-locked">档案尚未解锁</p><p class="gallery-memory">电话只剩 0333。欢迎回家，入住期限：1998 — FOREVER。</p></article><article data-gallery-ending="B"><span data-ending-badge="B">B</span><h3>15 分钟之外</h3><p>未签署预约 · 记得不锁门</p><p class="gallery-locked">档案尚未解锁</p><p class="gallery-memory">穿过南侧玫瑰园，你终于走回沉重却真实的白昼。</p></article><article data-gallery-ending="C"><span data-ending-badge="C">C</span><h3>1971 的手术刀</h3><p>18 条线索 · 原始病历档案室</p><p class="gallery-locked">档案尚未解锁</p><p class="gallery-memory">冷白灯下，007 的病历里留着记忆剥离实验的真相。</p></article><article data-gallery-ending="H"><span data-ending-badge="H">H</span><h3>交班完成</h3><p>职工线 · 新任特护被 1971 - 007 发现</p><p class="gallery-locked">档案尚未解锁</p><p class="gallery-memory">排班表上的名字又一次消失。B 区重新急聘 1 名。</p></article></div>
    <p class="gallery-footnote">图鉴与累计死亡记录保存在本机，重置本局后仍会保留。</p>
  </dialog>

<template id="nurse-library">
    <article data-topic="discharge"><p>“您好，入住梅麓后大多数长者都会爱上这里的慢节奏，目前院内已取消繁琐的出院手续，您可以一直安心住下去。”</p></article>
    <article data-topic="badge"><p>“（输入停顿 2 秒）……您是从哪里看到这个编号的？那是建院前的历史遗留档案，早已被封存了，请不要再继续追问。”</p></article>
    <article data-topic="tea"><p>“那是营养科特制的草本安神饮，能帮您忘掉所有沉重的烦恼。今晚 20:30 也会准时送到您的房间，请务必喝完。”</p></article>
    <article data-topic="chairs"><p>“玫瑰架下一直只有 12 把椅子呀。如果您数出了第 13 把……请立刻离开花园，不要坐上去。”</p></article>
    <article data-topic="warning"><p>“【系统提示：王护士撤回了一条消息】……听着，别再发消息了，后台监控看得到！陈护士之前就住在 0333 号房。今晚 04:33 查房时千万别动、别锁门，熬过去之后立刻往南侧花园跑，不要回头！”</p></article>
  </template>

<dialog id="intake" class="intake" aria-labelledby="intake-title" aria-describedby="intake-description intake-terms">
    <button class="intake-close" id="intake-close" type="button" aria-label="关闭试住预约"><svg><use href="#i-close"/></svg></button>
    <p class="kicker">TRIAL STAY / 0333</p><h2 id="intake-title">半山试住体验预约表</h2>
    <p id="intake-description" class="intake-desc">在半山留一晚，把日子过得轻一点。<br>提交后，本轮来访将按长期入住归档。</p>
    <form id="intake-form">
      <div class="intake-row"><div><span>申请人</span><strong>匿名访客</strong></div><div><span>试住楼栋</span><strong>B 区</strong></div><div><span>预计到达</span><strong class="blank">20:00</strong></div></div>
      <fieldset class="intake-options"><legend>试住照护偏好</legend><label><input type="checkbox" name="night-lock" checked>需夜班护士协助反锁房门</label><label><input type="checkbox" name="shuttle">需半山路口接驳</label></fieldset>
      <button class="btn intake-confirm" id="intake-confirm" type="submit">提交试住预约<svg><use href="#i-arrow"/></svg></button>
    </form>
    <p id="intake-terms" class="intake-fine">本页面为原创虚构互动体验，不是真实的医疗、付费或知情同意流程，也不会收集任何个人信息或健康信息。提交会在本机记住本轮预约，并关闭本轮绿色逃生出口。取消照护勾选不会撤销试住登记。</p>
  </dialog>

<dialog id="booking-confirmation" class="intake booking-confirmation" aria-labelledby="booking-confirmation-title" aria-describedby="booking-confirmation-copy">
    <button class="intake-close" id="booking-confirmation-close" type="button" aria-label="关闭预约确认函"><svg><use href="#i-close"/></svg></button>
    <p class="kicker">MEILU CARE / CONFIRMED</p><h2 id="booking-confirmation-title">预约确认函 · 分配床位：B区 0333 号</h2>
    <p class="booking-bed" aria-hidden="true">B / 0333</p><p id="booking-confirmation-copy" class="intake-desc">您的半山试住登记已受理。<br>请于 20:00 在半山路口等候接驳。<br>本轮离院状态：长期静养。</p>
    <p class="intake-fine">预约记录已写入本局存档；本轮绿色逃生出口已关闭。重新查看本函或取消勾选不能撤销登记，可通过重置本局重新来访。</p>
  </dialog>

<dialog id="campus-map" class="intake campus-map" aria-labelledby="campus-map-title" aria-describedby="campus-map-note">
    <button class="intake-close" id="campus-map-close" type="button" aria-label="收起院区路线图"><svg><use href="#i-close"/></svg></button>
    <p class="kicker">MEILU / SHUTTLE ROUTE</p><h2 id="campus-map-title">半山接驳路线图</h2>
    <svg class="campus-map-drawing" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" role="img" aria-labelledby="campus-map-svg-title campus-map-svg-description">
      <title id="campus-map-svg-title">梅麓半山院区手绘平面图</title><desc id="campus-map-svg-description">从主楼向南，经南侧玫瑰藤架，沿十五分钟林荫道可到山下接驳站。主楼东侧的 B 区独立小楼轮廓被红笔反复涂抹。</desc>
      <rect x="8" y="8" width="624" height="464" rx="5" fill="#f6f0df" stroke="#b8b09c"/>
      <g fill="none" stroke="#647568" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path d="m112 72 207-4 4 107-215 4Z" fill="#e0e5d7"/><path d="m130 84 170-3 2 77-173 3Z"/><path d="M212 179v49m-61 4 126-3 3 55-130 3Z" fill="#e9dfcf"/><path d="m160 240 111-3m-112 14 112-3m-111 14 110-3m-95-28 1 49m22-50 1 50m22-51 1 50m22-50 1 49"/><path d="M215 287c-35 40 70 49 29 87s-68 23-71 48" stroke-width="5" stroke-dasharray="7 9"/><path d="m113 420 119 2-2 35-117-1Z" fill="#e0e5d7"/><path d="m70 105 1-48m-9 14 9-15 10 15"/>
      </g>
      <g fill="#435b4c" font-family="KaiTi, STKaiti, serif" font-size="21" text-anchor="middle"><text x="215" y="133">主楼</text><text x="215" y="318">↓ 南</text><text x="173" y="446">山下接驳站</text><text x="70" y="45" font-size="18">北</text></g>
      <g fill="#52694f" font-family="KaiTi, STKaiti, serif" font-size="20"><text x="305" y="261">南侧玫瑰藤架</text><text x="288" y="368">15 分钟林荫道</text><text x="288" y="397" font-size="16">沿树影走，不要回头</text></g>
      <g fill="#d2dbc9" stroke="#6d8066" stroke-width="2"><circle cx="143" cy="327" r="15"/><circle cx="300" cy="318" r="16"/><circle cx="180" cy="365" r="13"/><circle cx="274" cy="409" r="13"/></g>
      <g fill="none" stroke="#777563" stroke-width="2" opacity=".45"><path d="m435 93 119 4-5 107-119-4Z" stroke-dasharray="6 5"/><path d="m445 109 96 2-3 77-97-2Z"/></g><text x="491" y="155" fill="#777563" opacity=".5" font-family="KaiTi, STKaiti, serif" font-size="21" text-anchor="middle">B 区</text>
      <g fill="none" stroke="#a33e35" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".92"><path d="m420 98 148 89-133-56 114 77-122-28 128-65-124 37 132-45-133 14 129 39-124 34 112-15-113-79 124 59-112-4 99 36-92-84 78 106-124-85 138 61-131-16 117-34-115 88 129-107-120 48 112 36"/><path d="m431 208 114-112m-104-8 119 109" stroke-width="3"/></g>
      <text x="426" y="235" fill="#a33e35" font-family="KaiTi, STKaiti, serif" font-size="18" transform="rotate(-6 426 235)">此处无楼栋</text>
    </svg>
    <p id="campus-map-note" class="intake-fine">接驳步行线：主楼南侧 → 玫瑰藤架 → 15 分钟林荫道 → 山下接驳站。<br>纸面右上角有一处反复涂改，底下似乎还有字。</p>
  </dialog>

<dialog id="reset-dialog" class="intake reset-dialog" aria-labelledby="reset-title" aria-describedby="reset-description reset-preserved">
    <p class="kicker">VISITOR RECORD / RESET</p><h2 id="reset-title">重置本局游戏？</h2>
    <p id="reset-description" class="intake-desc">本局进度、已收集线索和预约状态将被清空，无法恢复。</p>
    <p id="reset-preserved" class="intake-fine">累计死亡数和已解锁结局会保留。</p>
    <div class="reset-actions"><button id="reset-cancel" class="btn" type="button" autofocus>取消，继续游戏</button><button id="reset-confirm" class="btn" type="button">确认重置</button></div>
  </dialog>`;
