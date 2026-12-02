(function () {
  'use strict';

  const ROOM_NAME = '夜半树洞 · 城郊静养互助聊天室（在线 14 人）';
  const TYPING_DELAY = 1500;
  const SESSION_KEY = 'meilu_chat_briefed';
  const ECHO_DURATION = 2000;
  const ECHO_PHOTO = './assets/new/ward-corridor-day.jpg';
  function hasNightEcho(data) { return data?.clues?.length >= 9 || data?.run?.tutorialComplete === true; }
  const CONTACT = '林间听风';
  const RELAY_MESSAGE = '林默，LETTER 207 是我写的。我叫陈念，陈小雨是我亲姐姐，她已被洗去记忆留在院内。我伪造简历接了她空出的 B 区夜班岗，今晚是第一夜。交接通行码：N-0433。去官网关于梅麓的招聘栏输入它，就能接入我的值班记录；0333 和姐姐的下落，我会接着查。';
  const hasRelayMessage = (data) => data?.clues?.includes('letter-207') === true;
  const CAREER_CARD = Object.freeze({ href: './pages/about.html?role=patient#night-job', title: 'B 区夜班招聘 · 交接通行码核验', summary: '到招聘内网输入陈念提供的通行码，接续 N-0433 的第一夜。', footer: '前往招聘栏核验交接凭据 →' });
  const ROUNDS = Object.freeze([
    Object.freeze({ message: '嗨，看你也在搜城郊疗养院？最近是不是睡得不太好，觉得日子过得太沉了？', choices: Object.freeze([
      Object.freeze({ id: 'A', text: '是啊，工作压力太大，想找个安静的山坡院子住几天。' }),
      Object.freeze({ id: 'B', text: '随便看看，听说半山那边有几家园林疗养院。' })
    ]) }),
    Object.freeze({ message: '我上个月刚去过一家叫‘梅麓’的，环境确实没话说，满院桂花，每天上午十点阳光照在林荫路上，像时间停住了一样。', sticker: 'tea', choices: Object.freeze([Object.freeze({ id: 'continue', text: '听起来很不错，那你后来怎么回来了？' })]) }),
    Object.freeze({ message: '……因为我留了个心眼，没在官网上点‘预约参观’，也没喝他们晚上八点半送的安神茶。记住，如果只是去看看，千万别让护士帮你反锁房门。', sticker: 'watch', choices: Object.freeze([Object.freeze({ id: 'continue', text: '反锁房门？疗养院为什么会有这种讲究？' })]) }),
    Object.freeze({ message: '有些事在聊天室里说不清，他们后台会盯着关键词。我把他们官网发你，你自己点进去看吧——注意看他们的院史和家属来信。', choices: Object.freeze([]) })
  ]);
  const SITE_CARD = Object.freeze({
    href: './index.html?from=chat&role=patient', image: './media/building.jpg', alt: '梅麓疗养院的院区建筑与庭院',
    title: '梅麓疗养院 MEILU CARE — 把日子，过得轻一点。',
    summary: '城郊半山园林式疗养院 · 24 小时照护 · 长期调养与康复训练', footer: 'asca-meilu.care · 点击进入官方网站 →'
  });
  const FORUM_CARD = Object.freeze({ href: './pages/forum.html', title: '【青槐镇本地生活网】求助：半山那个叫“梅麓”的疗养院，有了解内部情况的吗？', summary: '青槐生活 > 城郊民生 · 被折叠的第 7 楼', footer: '查看社区旧帖 →' });
  const STICKERS = Object.freeze({
    cat: { title: '凌晨三点修仙猫', caption: '我还能再熬一小时', color: '#f1e7cf', art: '<path d="M55 91 49 44 81 64Q106 49 132 64L163 44 158 99Q163 143 109 147 49 145 55 91Z" fill="#fff9e8"/><ellipse cx="85" cy="96" rx="13" ry="16" fill="#d1c5bd"/><ellipse cx="132" cy="96" rx="13" ry="16" fill="#d1c5bd"/><path d="M78 91h15m31 0h15m-36 14 7 5 7-5m-39 29-23 29m86-28 19 27"/><path d="M91 144h44v31H91Z" fill="#c68b61"/><path d="M135 149q24-3 18 16h-18"/><g class="sticker-steam"><path d="M102 136q-9-9 0-19m18 19q-8-9 0-19"/></g><path d="M34 98h15m-15 12h18m111-12h15m-14 12h18"/>' },
    soul: { title: '灵魂出窍小人', caption: '班味太重，急需吸氧', color: '#e8e5f4', art: '<path d="M38 158Q82 133 148 147L178 168H37Z" fill="#d0c7e8"/><circle cx="77" cy="123" r="25" fill="#fff9f1"/><path d="m65 125 8 2m8-2 8-2m-18 13 12-1m16 5 40 12 21-10m-50 8 20 19m-67-30-20 19"/><g class="sticker-soul"><path d="M101 92V70q0-29 23-29t24 29v35l-12-10-12 10-12-10Z" fill="#fff" opacity=".85"/><path d="M114 65h2m16 0h2m-15 12h11"/></g><path d="M164 49v22m-11-11h22" stroke="#a394ba"/>' },
    watch: { title: '暗中观察.jpg', caption: '事情并不简单', color: '#e5eddf', art: '<path d="M53 30h108v146H53Z" fill="#bcc7ae"/><path d="M62 37h83v133H62Z" fill="#343d39"/><path d="M129 66q-53-5-53 35t53 35" fill="#faf0d8"/><ellipse cx="96" cy="99" rx="13" ry="16" fill="#fff"/><ellipse cx="119" cy="99" rx="13" ry="16" fill="#fff"/><path d="M103 96v8m22-8v8" stroke-width="5"/><path d="m133 38 34-9v147l-34-9Z" fill="#d9b68b"/><circle cx="145" cy="115" r="3"/><path d="m33 53 9 7m-14 3 10 2"/>' },
    nod: { title: '疯狂点头赞同', caption: '说得太对了！', color: '#f7e3da', art: '<path d="M77 139q32-24 64 0l15 35H61Z" fill="#c9d7c0"/><g class="sticker-nod"><ellipse cx="110" cy="88" rx="43" ry="40" fill="#fff5e3"/><path d="m86 86 10-8 10 8m12 0 10-8 10 8M96 101q15 22 29 0"/><path d="m50 53 7-14m105 14-7-14" stroke="#ce8c72"/></g><path d="m59 130-15-10m116 10 15-10m-114 23-23-3m123 3 23-3"/>' },
    shiver: { title: '瑟瑟发抖抱紧自己', caption: '别说了我害怕', color: '#e4eaf1', art: '<g class="sticker-shiver"><path d="M42 171q-3-106 67-129 69 21 67 129Z" fill="#b8cbd9"/><ellipse cx="109" cy="96" rx="30" ry="36" fill="#fff5e3"/><path d="M93 92v9m31-9v9m-22 15 8-3 8 3m-36 18 54 35m-10-36-48 36"/><path d="M70 132q38 18 75 0M57 156l20 8m68-8 17 6" stroke="#7890a4"/></g><path d="m32 88-7 12 7 12m155-24 7 12-7 12" stroke="#8ca1b4"/>' },
    tea: { title: '喝茶吃瓜.gif', caption: '坐等后续', color: '#efe8d8', art: '<circle cx="109" cy="82" r="37" fill="#fff6e3"/><path d="M87 78h10m25 0h10m-27 14 8 3 7-3m-46 28-21 27m91-27 20 27"/><path d="M78 126h63v42H78Z" fill="#f7faf4"/><path d="M78 135h63m0 0q27-3 22 20h-22" stroke="#758f80"/><text x="109" y="159" text-anchor="middle" font-size="16" stroke="none" fill="#a04c3d">茶</text><g class="sticker-steam"><path d="M91 118q-9-13 0-24m18 24q-9-13 0-24m18 24q-9-13 0-24" stroke="#b1a68e"/></g>' }
  });
  const CHANNELS = Object.freeze({
    sleepless: [
      { at: '23:18', sender: '夜航船', text: '大家晚上好，又是盯着天花板数羊的一夜，今天加班到十点半才回家。' },
      { at: '23:20', sender: '橘子汽水', gif: 'rain', text: '刚泡了杯洋甘菊茶，窗外又下雨了，这雨声听着根本睡不着。' },
      { at: '23:22', sender: '橘子汽水', photo: 'night-desk', caption: '今晚的续命角落' },
      { at: '23:24', sender: '熬夜冠军阿凯', sticker: 'cat', text: '楼上茶杯挺好看，不过睡前喝太多水半夜容易醒。' },
      { at: '23:27', sender: '半山居士', text: '最近总想找个没信号、没 KPI 的山里疗养院住半个月，把手机一关，每天晒晒太阳看看书。' },
      { at: '23:29', sender: '鹿鸣', sticker: 'soul', text: '带上我！只要管饭、安静、没人催进度，让我住哪都行。' },
      { at: '23:33', sender: CONTACT, text: '真想去山里静养的话，城郊半山那几家可以去逛逛，但千万别签什么‘长期试住协议’，天下没有白给的清静。' },
      { at: '23:35', sender: '晚风吹过青槐', photo: 'window-rain', caption: '窗外雨一直没停', text: '早点休息吧各位，明早还得挤早高峰呢。' }
    ],
    reviews: [
      { at: '00:05', sender: '寻幽客', text: '有人去过青槐镇半山那家‘梅麓疗养院’吗？看他们官网照片挺文艺的，全是红砖房和玫瑰藤架，我想帮家里老人打听打听。' },
      { at: '00:08', sender: '本地通老周', text: '我上周末骑行路过那边，山路特别绕，下午四五点就开始起大雾，能见度不到五米。' },
      { at: '00:09', sender: '本地通老周', photo: 'misty-hill-road', caption: '上周日下午四点半在梅麓山脚拍的，雾大得吓人', evidence: 'chat-rumor' },
      { at: '00:12', sender: '桃子汽水', sticker: 'shiver', text: '这雾也太浓了吧！看着就不像正经度假的地方，有点像悬疑片片场。' },
      { at: '00:15', sender: '匿名访客 03', text: '给家里老人找养老院的话，建议先去青槐镇本地论坛看看几年前的老帖子，听说那块地 1971 年的时候是个外科疗养所，后来出事封了。' },
      { at: '00:17', sender: '寻幽客', sticker: 'watch', text: '真的假的？官网上写的可是 1971 年林场气象观测站旧址啊！' },
      { at: '00:19', sender: '匿名访客 03', text: '信不信由你，反正别轻易留联系方式预约。', link: 'forum' }
    ],
    'visitor-12': [
      { at: '00:40', sender: '匿名访客 12', text: '嗨，刚在群里看到你也在看城郊疗养院？我上个月差点交了定金去梅麓试住。' },
      { at: '00:41', sender: '匿名访客 12', sticker: 'nod', text: '幸好当时我多问了一句怎么办理出院手续，结果客服支支吾吾半天，只说‘入住后会有专人照护，不需要操心离院的事’，听得我后背一凉直接拉黑了。' }
    ],
    'visitor-03': [
      { at: '01:12', sender: '匿名访客 03', text: '别在公共频道问太多，管理员会删帖。我一直在追查一个从梅麓 B 区失踪的人，他们主楼南侧通往山下的林荫道铁门根本不是装饰，一到傍晚五点就从外面反锁。' },
      { at: '01:13', sender: '匿名访客 03', photo: 'old-gate-sign', caption: '傍晚 17:05 拍的南侧林荫道铁门' },
      { at: '01:15', sender: '匿名访客 03', gif: 'signal', text: '更邪门的是他们值班室的老监控，每天凌晨 04:33 都会闪一下，拍到一个胸口别着 007 号旧工牌的男人。你要是真点进了他们官网，记住千万别反锁房门！', evidence: 'chat-gate' }
    ]
  });

  function createState() { return { round: 0, phase: 'choosing', history: [{ sender: CONTACT, text: ROUNDS[0].message }], choices: [] }; }
  function selectChoice(state, id, expectedRound = state.round) {
    if (state.phase !== 'choosing' || state.round !== expectedRound) return state;
    const choice = ROUNDS[state.round]?.choices.find((item) => item.id === id);
    if (!choice) return state;
    return { ...state, phase: 'typing', history: [...state.history, { sender: '你', text: choice.text }], choices: [...state.choices, id] };
  }
  function receiveReply(state) {
    if (state.phase !== 'typing' || state.round >= ROUNDS.length - 1) return state;
    const round = state.round + 1;
    return { ...state, round, phase: round === ROUNDS.length - 1 ? 'complete' : 'choosing', history: [...state.history, { sender: CONTACT, text: ROUNDS[round].message, sticker: ROUNDS[round].sticker }] };
  }
  function createConversation({ onChange = () => {}, onComplete = () => {}, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
    let state = createState(); let timer = null; let generation = 0; let paused = false; let destroyed = false;
    function cancelPending() { generation += 1; if (timer !== null) clearTimer(timer); timer = null; }
    function schedule() {
      cancelPending();
      if (paused || destroyed || state.phase !== 'typing') return;
      const token = generation;
      timer = setTimer(() => {
        if (destroyed || paused || token !== generation) return;
        timer = null; generation += 1; state = receiveReply(state); onChange(state, 'reply');
        if (state.phase === 'complete') onComplete(state);
      }, TYPING_DELAY);
    }
    return {
      getState: () => state,
      start() { if (!destroyed) onChange(state, 'start'); },
      choose(id, expectedRound) {
        if (destroyed || paused) return false;
        const next = selectChoice(state, id, expectedRound); if (next === state) return false;
        state = next; onChange(state, 'choice'); schedule(); return true;
      },
      pause() { if (destroyed || paused) return; paused = true; cancelPending(); },
      resume() { if (destroyed || !paused) return; paused = false; schedule(); },
      reset() { if (!destroyed) { cancelPending(); state = createState(); onChange(state, 'reset'); } },
      destroy() { destroyed = true; cancelPending(); }
    };
  }
  function recordBriefing(host) {
    try { if (!host?.sessionStorage) return false; host.sessionStorage.setItem(SESSION_KEY, '1'); return true; }
    catch { return false; }
  }
  function createNotifier(host) {
    let context = null; let enabled = true; let disposed = false; let unlocking = null;
    function getContext() { if (!context) { const Audio = host?.AudioContext || host?.webkitAudioContext; if (Audio) context = new Audio(); } return context; }
    function play() {
      if (!enabled || disposed) return false;
      try {
        const audio = getContext(); if (!audio || audio.state !== 'running') return false;
        const now = audio.currentTime; const gain = audio.createGain(); const oscillator = audio.createOscillator();
        oscillator.type = 'sine'; oscillator.frequency.setValueAtTime(740, now); oscillator.frequency.exponentialRampToValueAtTime(554, now + .13);
        gain.gain.setValueAtTime(.0001, now); gain.gain.exponentialRampToValueAtTime(.035, now + .012); gain.gain.exponentialRampToValueAtTime(.0001, now + .21);
        oscillator.connect(gain); gain.connect(audio.destination); oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
        oscillator.start(now); oscillator.stop(now + .22); return true;
      } catch { return false; }
    }
    function unlock() {
      if (!enabled || disposed) return Promise.resolve(false);
      if (unlocking) return unlocking;
      try {
        const audio = getContext(); if (!audio) return Promise.resolve(false); if (audio.state === 'running') return Promise.resolve(true);
        unlocking = Promise.resolve(audio.resume()).then(() => play(), () => false).finally(() => { unlocking = null; }); return unlocking;
      } catch { return Promise.resolve(false); }
    }
    return { play, unlock, setEnabled(value) { enabled = Boolean(value); }, destroy() { disposed = true; try { Promise.resolve(context?.close()).catch(() => {}); } catch { /* Optional audio. */ } } };
  }

  function stickerMarkup(id) {
    const item = STICKERS[id];
    if (!item) return '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" role="img" aria-label="${item.title}：${item.caption}"><rect x="4" y="4" width="212" height="212" rx="32" fill="${item.color}"/><g fill="none" stroke="#403d37" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${item.art}</g><text x="110" y="199" text-anchor="middle" font-size="16" font-weight="700" fill="#403d37" font-family="KaiTi,STKaiti,cursive">${item.caption}</text></svg>`;
  }
  function animatedMarkup(id) {
    if (id === 'rain') return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" role="img" aria-label="雨夜失眠时钟"><rect width="320" height="220" rx="18" fill="#344b51"/><path d="M20 20h180v130H20Z" fill="#20363e" stroke="#a6bbb7" stroke-width="5"/><g class="gif-rain" stroke="#9bbbc9" stroke-width="2"><path d="m35 5-8 22m40 0-8 22m42-33-8 22m35 10-8 22m45-40-8 22m20 25-8 22m-100 0-8 22m40 0-8 22"/></g><path d="M110 20v130m-90-65h180" stroke="#a6bbb7" stroke-width="4"/><circle cx="256" cy="71" r="40" fill="#e4dec9"/><circle cx="256" cy="71" r="32" fill="none" stroke="#6e7c77" stroke-dasharray="1 15.75" stroke-width="5"/><path d="M256 48v23h-18" fill="none" stroke="#435857" stroke-width="4"/><path class="gif-second" d="M256 71V40" stroke="#aa6654" stroke-width="2"/><path d="M0 177h320v43H0Z" fill="#a17f60"/><path d="M218 149h50v40h-50Z" fill="#f1dec3"/><path d="M268 157q24-3 19 21h-19" fill="none" stroke="#f1dec3" stroke-width="6"/><g class="sticker-steam" stroke="#e7e2d0" fill="none" stroke-width="2"><path d="M227 138q-9-12 0-25m16 25q-9-12 0-25m16 25q-9-12 0-25"/></g><text x="27" y="201" font-size="18" fill="#f8eddb" font-family="monospace">03:00 / STILL AWAKE</text></svg>';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" role="img" aria-label="信号干扰雪花屏 04:33"><defs><pattern id="noise-lines" width="9" height="7" patternUnits="userSpaceOnUse"><path d="M0 1h4m2 3h3M1 6h6" stroke="#b2b9b2" stroke-width="1"/></pattern></defs><rect width="320" height="220" rx="16" fill="#121b19"/><path d="m35 174 67-127h117l66 127ZM102 47v127m117-127v127" fill="none" stroke="#4f5e58" stroke-width="3"/><path d="M146 117q14-38 29 0l12 56h-54Z" fill="#abb5ac"/><circle cx="160" cy="92" r="13" fill="#a5afa7"/><g class="gif-static"><rect width="320" height="220" fill="url(#noise-lines)" opacity=".5"/><path d="M0 53h320M0 139h320M0 146h320" stroke="#b9c5b9" stroke-width="6"/></g><text class="gif-ghost" x="160" y="127" text-anchor="middle" fill="#c8645a" font-size="45" font-family="monospace">04:33</text><text x="18" y="201" fill="#e4e7d9" font-family="monospace" font-size="15">B-0333 · BADGE 007</text></svg>';
  }

  function initChat(doc, host) {
    const root = doc?.getElementById('chat-app');
    if (!root || root.dataset.initialized === 'true') return null;
    root.dataset.initialized = 'true';
    const $ = (id) => doc.getElementById(id);
    const messages = $('messages'); const options = $('reply-options'); const scroll = $('message-scroll');
    const navButtons = Array.from(root.querySelectorAll('[data-view]'));
    const notifier = createNotifier(host); const listeners = []; const pending = new Set();
    const history = Object.fromEntries(Object.entries(CHANNELS).map(([key, value]) => [key, [...value]]));
    let activeView = 'private'; let sidebarOpen = false; let soundEnabled = true; let disposed = false; let rescue = false; let unread = false; let titleTimer = null;
    let visitId = host.meiluGame?.save.visitId;
    let replyGeneration = 0; let relay = false;
    let echo = false; let echoWithdrawn = false; let echoTimer = null; let echoImage = null; let echoStartedAt = null; let echoRemaining = ECHO_DURATION; let echoGeneration = 0;
    const make = (tag, cls, text) => { const node = doc.createElement(tag); if (cls) node.className = cls; if (text !== undefined) node.textContent = text; return node; };
    const listen = (target, type, handler) => { if (!target?.addEventListener) return; target.addEventListener(type, handler); listeners.push(() => target.removeEventListener(type, handler)); };
    const storyStartedAt = Date.now();
    const storyStartTime = new Date(); storyStartTime.setHours(23, 54, 0, 0);
    const storyNow = () => new Date(storyStartTime.getTime() + Date.now() - storyStartedAt);
    const stamp = () => storyNow().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
    function linkCard(info) {
      const link = make('a', 'site-card'); link.href = info.href; link.target = '_blank'; link.rel = 'noopener';
      link.setAttribute('aria-label', info.title + ' 在新标签页打开');
      if (info.image) { const image = make('img'); image.src = info.image; image.alt = info.alt; image.width = 400; image.height = 225; link.append(image); }
      const body = make('div', 'site-card-body'); body.append(make('small', '', info === SITE_CARD ? '分享的网站 / MEILU CARE' : '本地社区 / 旧帖存档'), make('strong', '', info.title), make('p', '', info.summary), make('span', 'site-card-action', info.footer)); link.append(body);
      listen(link, 'click', () => recordBriefing(host)); listen(link, 'auxclick', () => recordBriefing(host)); return link;
    }
    function appendMessage(message) {
      const self = message.sender === '你'; const article = make('article', `message${self ? ' is-self' : ''}${message.sender === '[MEILU_007]' ? ' system-intrusion' : ''}`);
      const avatar = make('span', 'avatar' + (self ? ' avatar-self' : ''), self ? '你' : message.sender.slice(0, 1)); avatar.setAttribute('aria-hidden', 'true');
      const content = make('div', 'message-content'); const meta = make('div', 'message-meta'); const at = make('time', '', message.at || stamp()); at.dateTime = new Date().toISOString(); meta.append(make('strong', '', message.sender), at); content.append(meta);
      if (message.text) content.append(make('p', 'message-text', message.text));
      if (message.sticker) { const sticker = make('div', 'chat-sticker-msg'); sticker.innerHTML = stickerMarkup(message.sticker); content.append(sticker); }
      if (message.gif) { const gif = make('div', 'chat-animated-gif'); gif.innerHTML = animatedMarkup(message.gif); gif.append(make('span', 'gif-badge', 'GIF')); content.append(gif); }
      if (message.photo) {
        const figure = make('figure', 'chat-photo-msg'); const button = make('button', 'chat-photo-button'); button.type = 'button'; button.setAttribute('aria-label', '放大照片：' + message.caption);
        const image = make('img'); image.src = `./assets/chat/${message.photo}.jpg`; image.alt = message.caption; image.width = 400; image.height = 300; image.loading = 'lazy'; listen(image, 'load', () => { if (!disposed && activeView === 'sleepless' && echo && !echoWithdrawn) scrollToLatest(); }); button.append(image, make('span', 'photo-watermark', `${message.at} · 手机随手拍`));
        figure.append(button, make('figcaption', '', message.caption)); listen(button, 'click', () => { $('chat-lightbox-image').src = image.src; $('chat-lightbox-image').alt = image.alt; $('chat-lightbox-caption').textContent = message.caption; $('chat-lightbox').showModal(); }); content.append(figure);
      }
      if (message.link) content.append(linkCard(message.link === 'careers' ? CAREER_CARD : FORUM_CARD));
      if (message.evidence) {
        const button = make('button', 'chat-evidence', message.evidence === 'chat-rumor' ? '收录：群聊传闻：青槐半山雾后封路' : '收录：铁门、007 与不锁门的规矩'); button.type = 'button';
        listen(button, 'click', () => { host.meiluGame?.collectEvidence(message.evidence, button); }); content.append(button);
      }
      article.append(avatar, content); messages.append(article);
    }
    function pauseEcho() {
      if (echoStartedAt !== null) echoRemaining = Math.max(0, echoRemaining - (Date.now() - echoStartedAt));
      echoStartedAt = null; echoGeneration += 1;
      if (echoTimer !== null) clearTimeout(echoTimer);
      echoTimer = null;
    }
    function startEcho() {
      if (disposed || !echo || echoWithdrawn || doc.hidden || sidebarOpen || activeView !== 'sleepless' || !echoImage || !(echoImage.complete && echoImage.naturalWidth || echoImage.dataset.failed === 'true') || echoTimer !== null) return;
      scrollToLatest();
      const generation = ++echoGeneration; const epoch = visitId;
      echoStartedAt = Date.now();
      echoTimer = setTimeout(() => {
        if (disposed || generation !== echoGeneration) return;
        echoTimer = null; echoStartedAt = null;
        const save = host.meiluGame?.save;
        save?.refresh?.();
        if (!save || epoch !== save.visitId) { checkRescue(); return; }
        echoWithdrawn = true; echoRemaining = 0;
        save.data.run.nightEchoWithdrawn = true; save.persist();
        if (epoch !== save.visitId) { checkRescue(); return; }
        render(conversation.getState(), 'echo-withdrawn');
      }, echoRemaining);
    }
    function appendEcho() {
      if (echoWithdrawn) { appendMessage({ sender: CONTACT, at: '04:33', text: '[该消息已被系统撤回]' }); return; }
      const article = make('article', 'message night-echo');
      const avatar = make('span', 'avatar', '林'); avatar.setAttribute('aria-hidden', 'true');
      const content = make('div', 'message-content'); const meta = make('div', 'message-meta');
      meta.append(make('strong', '', CONTACT), make('time', '', '04:33')); content.append(meta);
      const figure = make('figure', 'chat-photo-msg echo-photo');
      const image = make('img'); image.alt = '夜间窗外模糊的走廊，玻璃上仿佛映着一道影子'; image.width = 400; image.height = 225;
      echoImage = image;
      listen(image, 'load', () => { if (echoImage === image) startEcho(); });
      listen(image, 'error', () => { if (echoImage === image && !disposed) { image.dataset.failed = 'true'; const unavailable = make('p', 'message-text', '照片传输中断……'); figure.replaceChildren(unavailable); startEcho(); } });
      image.src = ECHO_PHOTO;
      figure.append(image, make('figcaption', '', '窗外……你们看到了吗？')); content.append(figure); article.append(avatar, content); messages.append(article);
    }
    function renderContact() {
      $('relay-presence')?.classList.toggle('is-offline', !relay);
      if ($('relay-signature')) $('relay-signature').textContent = relay ? '在线 · 新私信 / 陈念' : '离线 · 留言已归档';
      $('contact-presence')?.classList.toggle('is-offline', echo);
      $('contact-room-dot')?.classList.toggle('is-offline', echo);
      if ($('contact-signature')) $('contact-signature').textContent = echo ? '已办理试住登记 · 0333 室' : '置顶私信 · 在线';
      if (activeView === 'private') $('room-subtitle').textContent = echo ? '与林间听风的私信 · 对方离线' : '与林间听风的私信 · 对方在线';
    }
    function scrollToLatest() { if (typeof scroll.scrollTo === 'function') scroll.scrollTo({ top: scroll.scrollHeight, behavior: 'instant' }); else scroll.scrollTop = scroll.scrollHeight; }
    function preset(label, action) { const button = make('button', 'reply-button', label); button.type = 'button'; listen(button, 'click', action); options.append(button); return button; }
    const used = new Set();
    function respond(key, own, reply) {
      const id = activeView + ':' + key; if (used.has(id)) return; used.add(id);
      const view = activeView; history[view].push({ sender: '你', ...own });
      render(conversation.getState(), 'choice'); $('typing-status').textContent = '对方正在输入…';
      const generation = replyGeneration;
      const timer = setTimeout(() => { pending.delete(timer); if (disposed || generation !== replyGeneration) return; history[view].push(reply); if (activeView === view) render(conversation.getState(), 'reply'); }, TYPING_DELAY); pending.add(timer);
    }
    function render(state, reason) {
      if (disposed) return;
      pauseEcho(); echoImage = null;
      messages.replaceChildren(); options.replaceChildren();
      const privateView = activeView === 'private';
      root.classList.toggle('has-night-photo', activeView === 'sleepless' && echo && !echoWithdrawn);
      const records = privateView ? state.history : history[activeView]; records.forEach(appendMessage);
      if (activeView === 'sleepless' && echo) appendEcho();
      renderContact();
      if (privateView && state.phase === 'complete') { const cards = make('div', 'chat-link-pair'); cards.append(linkCard(SITE_CARD)); messages.append(cards); }
      if (privateView && rescue) {
        appendMessage({ sender: CONTACT, text: '你还在看那个网站吗？！刚才频道里有人查到他们以前根本不叫梅麓！别在里面留太久，如果看到一个叫‘员工交接内网’的入口，试试用 1971 年那个注销工号登录！' });
        appendMessage({ sender: '[MEILU_007]', text: '0333 号访客，夜深了，请回到你的房间。' });
      }
      if (activeView === 'visitor-03' && relay) appendMessage({ sender: '匿名访客 03 · 陈念', at: '04:33', text: RELAY_MESSAGE, link: 'careers' });
      if (privateView && rescue) messages.append(make('p', 'echo-interrupted', '失联终端的延迟回传 · 下方系统消息来自院内监听'));
      if (privateView && echo) { appendMessage({ sender: CONTACT, text: '别信官网的满意度，我看到……' }); messages.append(make('p', 'echo-interrupted', '消息未发送完 · 对方已离线')); }
      $('typing-status').textContent = privateView && !echo && state.phase === 'typing' ? `${CONTACT}正在输入……` : '';
      $('round-status').textContent = privateView ? `第 ${state.round + 1} / ${ROUNDS.length} 轮` : `${records.length + (activeView === 'sleepless' && echo ? 1 : 0)} 条记录`;
      $('reply-label').textContent = privateView ? state.phase === 'complete' ? '官网链接已送达' : '选择一句回复' : '参与这段对话';
      if (privateView && state.phase !== 'complete') ROUNDS[state.round].choices.forEach((choice) => { const button = preset(choice.text, () => conversation.choose(choice.id, state.round)); button.disabled = echo || state.phase !== 'choosing'; });
      if (activeView === 'sleepless') {
        if (!used.has('sleepless:text')) preset('+1，连续一周凌晨三点才睡着', () => respond('text', { text: '+1，连续一周凌晨三点才睡着' }, { sender: '夜航船', text: '抱抱，同一片天花板下还有我们。今晚别再看工作群了。', sticker: 'nod' }));
        if (!used.has('sleepless:cat')) preset('发送表情包【凌晨三点修仙猫】', () => respond('cat', { sticker: 'cat' }, { sender: '熬夜冠军阿凯', text: '修仙搭子 +1！这杯咖啡我先敬你。', sticker: 'tea' }));
      } else if (activeView === 'visitor-12' && !used.has('visitor-12:thanks')) preset('谢谢提醒，我进他们官网核实一下。', () => respond('thanks', { text: '谢谢提醒，我进他们官网核实一下。' }, { sender: '匿名访客 12', sticker: 'tea', text: '小心点，别在网页上乱填个人资料！' }));
      else if (activeView === 'visitor-03' && !used.has('visitor-03:warning')) preset('我记住了，不锁门，也不看工牌。', () => respond('warning', { text: '我记住了，不锁门，也不看工牌。' }, { sender: '匿名访客 03', text: '把这段记录留在自己的手账里。内网的旧工号是 007。', sticker: 'watch' }));
      else if (activeView === 'reviews' && !used.has('reviews:ask')) preset('我去旧帖核对一下，先不预约。', () => respond('ask', { text: '我去旧帖核对一下，先不预约。' }, { sender: '本地通老周', text: '对，多问问本地人。雾起之前记得下山。', sticker: 'nod' }));
      if (!privateView || state.phase === 'complete') {
        const tray = make('details', 'sticker-picker'); tray.append(make('summary', '', '发送表情包 · 6 款'));
        const grid = make('div', 'sticker-picker-grid'); Object.keys(STICKERS).forEach((id) => { const button = make('button', 'sticker-pick'); button.type = 'button'; button.setAttribute('aria-label', '发送' + STICKERS[id].title); button.innerHTML = stickerMarkup(id); listen(button, 'click', () => { const own = { sender: '你', sticker: id }; if (privateView) state.history.push(own); else history[activeView].push(own); render(state, 'sticker'); }); grid.append(button); }); tray.append(grid); options.append(tray);
      }
      $('composer-note').textContent = privateView && state.phase === 'complete' ? '官网将在新标签页打开。保持这个聊天室在线。' : '预设消息与贴纸只保留在本次虚构聊天中。';
      $('restart-chat').disabled = false;
      if ((reason === 'reply' || reason === 'start') && !doc.hidden) notifier.play();
      scrollToLatest(); startEcho();
    }
    const conversation = createConversation({ onChange: render, onComplete: () => recordBriefing(host) });
    function restartChat() {
      if (disposed) return;
      pauseEcho(); replyGeneration += 1; pending.forEach(clearTimeout); pending.clear();
      Object.entries(CHANNELS).forEach(([view, records]) => { history[view] = [...records]; }); used.clear();
      rescue = false; relay = false; echo = false; echoWithdrawn = false; echoImage = null; echoRemaining = ECHO_DURATION;
      unread = false; clearInterval(titleTimer); doc.title = ROOM_NAME;
      navButtons.forEach((button) => button.classList.remove('has-new-message'));
      conversation.reset(); switchView('private');
    }
    function setSidebar(open, restoreFocus = true) {
      sidebarOpen = open; doc.body.classList.toggle('sidebar-is-open', open); $('conversation').inert = open; $('sidebar-backdrop').hidden = !open; $('open-sidebar').setAttribute('aria-expanded', String(open));
      if (open) { pauseEcho(); $('close-sidebar').focus(); } else { startEcho(); if (restoreFocus) $('open-sidebar').focus(); }
    }
    function switchView(view) {
      if (!navButtons.some((button) => button.dataset.view === view)) return;
      activeView = view; navButtons.forEach((button) => { const current = button.dataset.view === view; button.classList.toggle('is-current', current); if (current) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current'); });
      const labels = { private: '@ 林间听风 · 私信', sleepless: '# 失眠与慢生活', reviews: '# 城郊疗养院口碑交流', 'visitor-12': '@ 匿名访客 12', 'visitor-03': '@ 匿名访客 03' };
      $('conversation-label').textContent = labels[view]; $('room-subtitle').textContent = view === 'private' ? '与林间听风的私信 · 对方在线' : labels[view];
      $('room-welcome').hidden = view !== 'private';
      if (view === 'private') { unread = false; clearInterval(titleTimer); if (!doc.hidden) { if (!echo) conversation.resume(); doc.title = ROOM_NAME; } } else conversation.pause();
      navButtons.find((button) => button.dataset.view === view)?.classList.remove('has-new-message');
      render(conversation.getState(), 'view'); if (sidebarOpen) setSidebar(false, false); $('conversation').focus({ preventScroll: true });
    }
    function checkRescue() {
      if (disposed) return;
      const save = host.meiluGame?.save;
      if (!save) return;
      save.refresh?.();
      let changed = false;
      if (visitId !== save.visitId) {
        visitId = save.visitId; restartChat();
        changed = true;
      }
      if (!relay && hasRelayMessage(save.data)) {
        relay = true;
        navButtons.find((button) => button.dataset.view === 'visitor-03')?.classList.toggle('has-new-message', activeView !== 'visitor-03');
        changed = true;
      }
      if (!rescue && save.data.clues.length >= 6) {
        rescue = true; unread = doc.hidden || activeView !== 'private';
        clearInterval(titleTimer);
        titleTimer = setInterval(() => { if (unread) doc.title = doc.title === ROOM_NAME ? '【1条新私信】@林间听风' : ROOM_NAME; }, 1100);
        navButtons.find((button) => button.dataset.view === 'private')?.classList.toggle('has-new-message', unread);
        changed = true;
      }
      if (!echo && hasNightEcho(save.data)) {
        echo = true; conversation.pause();
        navButtons.find((button) => button.dataset.view === 'sleepless')?.classList.toggle('has-new-message', activeView !== 'sleepless');
        navButtons.find((button) => button.dataset.view === 'private')?.classList.toggle('has-new-message', activeView !== 'private');
        changed = true;
      }
      if (echo && !echoWithdrawn && save.data.run.nightEchoWithdrawn) { pauseEcho(); echoWithdrawn = true; changed = true; }
      if (!changed) return;
      render(conversation.getState(), 'rescue');
      if (!doc.hidden) notifier.play();
    }
    navButtons.forEach((button) => listen(button, 'click', () => switchView(button.dataset.view)));
    listen($('open-sidebar'), 'click', () => setSidebar(true)); listen($('close-sidebar'), 'click', () => setSidebar(false)); listen($('sidebar-backdrop'), 'click', () => setSidebar(false));
    listen($('chat-lightbox-close'), 'click', () => $('chat-lightbox').close());
    listen(doc, 'keydown', (event) => { if (sidebarOpen && event.key === 'Escape') { event.preventDefault(); setSidebar(false); } });
    listen($('restart-chat'), 'click', () => {
      if (typeof host.meiluGame?.newVisit === 'function') { host.meiluGame.newVisit(true); return; }
      $('composer-note').textContent = '游戏控制器尚未就绪，请刷新页面后重试。聊天记录尚未清除。';
    });
    listen($('sound-toggle'), 'click', () => { soundEnabled = !soundEnabled; notifier.setEnabled(soundEnabled); $('sound-toggle').textContent = soundEnabled ? '提示音：开' : '提示音：关'; $('sound-toggle').setAttribute('aria-pressed', String(soundEnabled)); if (soundEnabled) void notifier.unlock(); });
    listen(doc, 'pointerdown', () => { void notifier.unlock(); }); listen(doc, 'keydown', () => { void notifier.unlock(); });
    listen(doc, 'visibilitychange', () => { if (doc.hidden) { conversation.pause(); pauseEcho(); } else { checkRescue(); if (activeView === 'private') { if (!echo) conversation.resume(); unread = false; clearInterval(titleTimer); } startEcho(); } });
    listen(host, 'storage', (event) => { if (!event.key || event.key.startsWith('meilu_care_save')) checkRescue(); });
    listen(host, 'meilu:reset', () => { visitId = host.meiluGame?.save.visitId; restartChat(); });
    listen(host, 'meilu:evidence', checkRescue); listen(host, 'focus', checkRescue);
    listen(host, 'pagehide', () => { conversation.pause(); pauseEcho(); }); listen(host, 'pageshow', () => { checkRescue(); if (!doc.hidden && activeView === 'private' && !echo) conversation.resume(); startEcho(); });
    $('date-label').textContent = `${storyStartTime.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })} · 今夜 ${stamp()}`;
    conversation.start(); checkRescue(); if (doc.hidden) conversation.pause();
    return { conversation, switchView, destroy() { disposed = true; pauseEcho(); root.classList.remove('has-night-photo'); conversation.destroy(); notifier.destroy(); listeners.forEach((remove) => remove()); pending.forEach(clearTimeout); clearInterval(titleTimer); doc.body.classList.remove('sidebar-is-open'); $('conversation').inert = false; root.dataset.initialized = 'false'; } };
  }

  const api = { ROOM_NAME, CONTACT, ROUNDS, SITE_CARD, FORUM_CARD, STICKERS, CHANNELS, TYPING_DELAY, SESSION_KEY, ECHO_DURATION, ECHO_PHOTO, hasNightEcho, hasRelayMessage, RELAY_MESSAGE, CAREER_CARD, createState, selectChoice, receiveReply, createConversation, recordBriefing, createNotifier, stickerMarkup, animatedMarkup, initChat };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined' && typeof window !== 'undefined') {
    const initialize = () => initChat(document, window);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true }); else initialize();
  }
})();
