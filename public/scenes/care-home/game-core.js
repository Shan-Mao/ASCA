(() => {
  'use strict';

  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
  const roles = typeof module === 'object' && module.exports ? require('./role-state.js') : window.MeiluRoles;
  const CLUES = Object.freeze({
    'extra-chair': { title: '第十三把椅子', text: '花园灯故障后，十二个房间的藤架下出现了第十三把椅子。' },
    'archive-1971': { title: '1971 · 被注销的工牌', text: '原省立第三外科疗养所主刀医师周明远（007）于 1971 年研发草本安神合剂与神经阻断术，切除痛苦记忆锚点。工牌于 1971 年 9 月 14 日注销，供体计划却在地下继续。' },
    'no-discharge': { title: '2018 · 消失的窗口', text: '档案室不再设立“出院办理窗口”，所有档案统一归入“长期静养”。' },
    'letter-041': { title: 'LETTER 041 · 床边的鞋印', text: '夜间床边有人站着。早上总多出一双鞋印。' },
    'letter-088': { title: 'LETTER 088 · 不是家属的签名', text: '探访登记的日期没有错，签名却不属于任何一位家属。' },
    'letter-333': { title: 'LETTER 333 · 不要锁门', text: '别答应夜班护士帮你锁门。锁上的门，第二天早上还是开的。' },
    'night-contract': {
      title: 'B 区夜间合同 · 三条入职须知',
      text: '入职强制条款已抄录。独自值守、不要对视、不要反锁，并数清 0333 号房的椅子。',
      rules: [
        '夜班全楼仅你一人当值。若在 04:30 前后于走廊遇见穿白大褂、佩戴旧式金属工牌的男性，请立刻低头退回自己房间，切勿对视或搭话；',
        '夜间休息时严禁反锁房门——锁上的门不仅挡不住他，还会让他知道你清醒着；',
        '若你发现自己被分配至 0333 号房，请数清屋内的椅子数量。'
      ]
    },
    'monitor-record': { title: '04:33 · 不在排班表上的人', text: '04:33 药效达到峰值，年迈的周明远仍佩戴 1971 年注销的 007 工牌检查供体脑波。反锁房门会暴露清醒戒备，使大脑容器不再适合移植。' },
    'letter-004': { title: 'LETTER 004 · 停在昨天的人', text: '二十多年过去，父亲仍以为昨天才入住，甚至忘记了孩子的名字。' },
    'letter-119': { title: 'LETTER 119 · 安神饮的成分', text: '化验确认所谓草本安神合剂是高浓度神经抑制剂，配合神经阻断术剥离痛苦记忆。04:33 是每夜药效峰值。' },
    'letter-207': { title: 'LETTER 207 · 没有外地分院', text: '陈念写给姐姐陈小雨的寻人来信：所谓外地分院并不存在，姐姐被洗去记忆，穿病号服滞留院内。显影后回聊天室寻找匿名访客 03。' },
    'nutrition-record': { title: '20:30 · 统一配送的安神饮', text: '每天 20:30 的琥珀色无标签玻璃杯，与来信里的化验结果指向同一份配方。' },
    'journal-1': { title: '陈护士日志 · 第 1 页', text: '入职第 1 夜：22°C 的 B 区出现白雾，空置的三号房床单却凹陷。' },
    'journal-2': { title: '陈护士日志 · 第 2 页', text: '入职第 3 夜：老人重复昨天的对话。倒掉安神饮后，记忆开始清醒。' },
    'journal-3': { title: '陈护士日志 · 第 3 页', text: '入职第 5 夜：监控中出现两个凹陷，白大褂的工牌刻着 1971 - 007。' },
    'journal-4': { title: '陈护士日志 · 第 4 页', text: '入职第 6 夜：反锁三道的门早晨敞开，湿鞋印一直延伸到床头。' },
    'journal-5': { title: '陈护士日志 · 最后一页', text: '陈小雨被调去 0333 空白大脑供体准备室。1,204 是永久滞留在昨天的记忆标本；年轻试住者被列入 VIP 身份与记忆移植供体库。' },
    'nurse-warning': { title: '王护士撤回的私信', text: '后台监控看得到。04:33 查房时千万别动、别锁门，熬过去后立刻往南侧花园跑。' }
  });
  const EVIDENCE = Object.freeze({
    'chat-rumor': { clue: 'archive-1971', title: '群聊传闻：青槐半山雾后封路', text: '本地通老周：下午四五点山路起大雾，能见度不到五米。匿名访客 03：1971 年旧址曾是外科疗养所，先看本地论坛，别轻易预约。' },
    'chat-gate': { clue: 'night-contract', title: '匿名访客 03 · 铁门与 04:33 偷拍', text: '南侧林荫道铁门每天傍晚五点从外面反锁。监控在 04:33 出现佩戴 007 旧工牌的男人。千万别反锁房门。' },
    'forum-history': { clue: 'archive-1971', title: '青槐旧帖 · 三号院的前身', text: '青槐老居民：老一辈都叫那地方“三号院”，1971 年秋全院拉警戒线，荒废二十多年后，1998 年翻盖成梅麓。' },
    'forum-nurse-warning': { clue: 'night-contract', title: '青槐旧帖 · 6 楼陈小雨的警告', text: '别去！千万别签试住单！他们每晚八点半发的安神茶里加了东西，一楼出院窗口早就拆了！还有，B区夜里根本不止一个人值班——' },
    'forum-warning': { clue: 'night-contract', title: '被折叠的 7 楼 · 两条保命规矩', text: '如果已经进去了，记住两条保命规矩：1. 晚上睡觉绝对不要反锁房门；2. 凌晨 04:33 听到走廊有皮鞋声，闭眼装睡，千万别看工牌编号 007 的医生！' },
    'staff-roster': { clue: 'monitor-record', title: '内网排班 · 已注销工号仍在打卡', text: '今晚值班：N-0433 陈念，接替姐姐陈小雨空缺的首个夜班。0333 室：试住者林默。[04:33:00] 工号 007 周明远（已注销 · 1971-09-14）在供体准备室门外打卡。' },
    'patient-badge': { clue: 'archive-1971', title: '0333 门缝 · 工牌残片', text: '金属残片刻着 1971 - 007。背面印记能与职工端的封存档案相互核验。' },
    'patient-password': { clue: 'monitor-record', title: '0333 床底 · 密码残片', text: '床底的纸条写着 0333。交接终端可以据此解密历史滞留档；记住口令并不代表已经入职。' },
    'staff-pharmacy': { clue: 'nutrition-record', title: '中心药房 · 夜间领用原液', text: '20:00 领用草本安神合剂原液：高浓度东莨菪碱/记忆阻断复合制剂。20:30 全院配送，04:33 药效峰值配合神经阻断与供体脑波评估。' },
    'staff-draft': { clue: 'no-discharge', title: '王护士未发送草稿 · 第 1,205 号访客', text: '第 1,205 号访客林默通过免费试住进入 0333。预约提交即锁定供体床位；独居、年轻、失眠，符合 VIP 身份与记忆移植匹配。睡前诱导反锁，以识别供体是否仍有清醒戒备。' }
  });
  const FIRST_LETTERS = Object.freeze(['letter-004', 'letter-041', 'letter-088']);
  const LETTERS = Object.freeze([...FIRST_LETTERS, 'letter-119', 'letter-207', 'letter-333']);
  const JOURNAL_CLUES = Object.freeze(Array.from({ length: 5 }, (_, index) => `journal-${index + 1}`));
  const ENDING_CLUES = Object.freeze(Object.keys(CLUES));
  const ENDINGS = Object.freeze({
    A: {
      title: '结局 A · 1998 — FOREVER',
      copy: '林默忘记了失联的好友，也忘记了来这里的原因。欢迎回家，0333 号长者。入住期限：1998 — FOREVER。',
      lines: ['你关上了门，躺回柔软的床铺。高浓度神经抑制剂让痛苦的记忆锚点逐一断开。', '林默这个名字，与寻找 @林间听风的念头一起变得很轻。你也成为了永久滞留在“昨天”的记忆标本。', '上午十点，玫瑰藤架下又多了一把椅子。欢迎回家，0333 号长者。', '画面忽然被监控雪花覆盖。B 区值班室里，第一夜上岗的陈念正盯着屏幕中呆坐的林默。她低声说：姐姐，我会把你们的名字找回来。']
    },
    B: {
      title: '结局 B · 15 分钟之外',
      copy: '林默逃回了白昼，掌心仍攥着陈念塞出的 N-0433 工号卡。寻找好友与姐姐的调查，由 B 区值班室继续。',
      lines: ['你没有锁门，在白大褂转身的一瞬溜进了南侧花园。', '穿过那条刚好 15 分钟的林荫小路，身后的红砖楼逐渐消失在晨雾里。', '你回到了喧嚣、沉重却真实的现实世界。只是手机通讯录里，多了一个无法删除的号码：0571 8800 3366。', '林默摊开掌心，陈念从门缝塞出的工号卡还在：N-0433。背面的红字写着：去招聘内网，让我接着查。']
    },
    C: {
      title: '结局 C · 1971 的手术刀',
      copy: '陈念保存了周明远的供体匹配账本：1,204 位记忆标本、0333 的空白大脑供体，以及姐姐陈小雨的真实去向。',
      lines: ['1971 年，原省立第三外科疗养所的主刀医师周明远，以草本安神合剂和神经阻断术切除痛苦记忆。工牌注销，生意从未停下。', '所谓累计康复出院 1,204 人，实为 1,204 位被洗成白纸、永远滞留在昨天的记忆标本。0333 从不在平面图内，因为它是空白大脑供体准备室。', '免费试住吸引年轻、独居、失眠的人。VIP 购买身份与记忆移植所需的供体，每晚 04:33 的脑波记录就是验货单。院方护士诱导反锁，是在筛查清醒戒备。', '陈念把自己伪造的简历放到姐姐的五页日志旁：陈小雨没有外地进修，她已被洗去记忆留在院内。林默和 @林间听风的供体记录，也有了真实姓名。', 'N-0433 签下第一份真实交接。原始病历、药房单与匹配账本已另行留存；陈念带着姐姐的床位记录走向病区，停止让失踪者只剩一个房号。']
    },
    H: {
      title: '坏结局 · 交班完成',
      copy: '陈念的名字从值班表消失。她与姐姐一样被抹去记忆；招聘页再次挂出 B 区急聘 1 名。',
      lines: ['陈念的值班手电筒落在走廊。年迈的周明远俯下身，1971 - 007 的注销工牌碰到床沿。', '王护士接过名单：N-0433，交班完成，请喝下安神饮。', '陈念终于找到了姐姐，却已记不起陈小雨这个名字。她们的痛苦记忆被一同剥离，留在院方的标本记录里。', '0333 历史滞留档新增一行。招聘页面重新亮起：B 区夜间特护专员，急聘 1 名。']
    }
  });

  const NOTEBOOK_NOTES = Object.freeze({
    'extra-chair': '我的批注：客房只有十二间。多出来的那把椅子，是给谁准备的？',
    'archive-1971': '我的批注：记住 1971 和 007。如果再看到这块工牌，不要靠近。',
    'no-discharge': '我的批注：没有出院窗口，未必只是省掉一道手续。预约之前再想一想。',
    'letter-004': '我的批注：日期在往前走，住在这里的人却没有。与院史的时间对照看看。',
    'letter-041': '我的批注：把鞋印记在自己的本子上。先确认夜里到底谁在查房。',
    'letter-088': '我的批注：可以伪造签名，也可以让签名的人忘记。两种可能都要留意。',
    'letter-119': '我的批注：安神不等于康复。把杯子和晚上八点半这个时间记住。',
    'letter-207': '我的批注：陈念是陈小雨的亲妹妹。去聊天室找匿名访客 03，再核对姐姐的交接日志。',
    'letter-333': '我的批注：别反锁。这句话不是客套的院内规定。',
    'night-contract': '我的批注：三条须知留在手边。独自值守、不对视、不反锁，缺一不可。',
    'monitor-record': '我的批注：排班表、房间人数和工牌互相矛盾。监控中的人不该在这里。',
    'nutrition-record': '我的批注：无标签的杯子与化验来信对上了。今晚不要喝。',
    'journal-1': '我的批注：空床的凹陷和白雾，要与之后的监控画面对照。',
    'journal-2': '我的批注：倒掉饮品后才记得昨天。遗忘可能来自每天重复的护理。',
    'journal-3': '我的批注：007 又出现了。院史里的旧人，仍在今天的楼里行走。',
    'journal-4': '我的批注：门锁挡不住脚步。越想把门锁紧，越可能暴露自己清醒。',
    'journal-5': '我的批注：0333 不在正常房号里。熬到天亮，再找南侧玫瑰园。',
    'nurse-warning': '我的批注：这段话只留在自己的手账里。04:33，静止、不锁门，记住离开的方向。'
  });
  const CLUE_FLIGHT_DURATION = 850;

  function sampleClueFlight(start, end, progress) {
    const p = clamp(progress);
    if (p <= .22) {
      const lift = 1 - (1 - p / .22) ** 3;
      return { x: start.x, y: start.y - 24 * lift, scale: .85 + .23 * lift, rotation: -6 + 9 * lift, opacity: lift };
    }
    if (p >= .85) {
      const absorb = (p - .85) / .15;
      return { x: end.x, y: end.y, scale: .32 - .27 * absorb, rotation: 24 + 18 * absorb, opacity: 1 - absorb };
    }
    const travel = (p - .22) / .63;
    // Invert the cubic's x coordinate so elapsed time follows the requested easing.
    const cubic = (t, a, b) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
    let low = 0;
    let high = 1;
    for (let step = 0; step < 16; step += 1) {
      const middle = (low + high) / 2;
      if (cubic(middle, .32, .67) < travel) low = middle;
      else high = middle;
    }
    const t = cubic((low + high) / 2, 0, .2);
    const ctrlX = start.x + (end.x - start.x) * .35;
    const ctrlY = Math.min(start.y, end.y) - 140;
    return {
      x: (1 - t) ** 2 * start.x + 2 * (1 - t) * t * ctrlX + t ** 2 * end.x,
      y: (1 - t) ** 2 * (start.y - 24) + 2 * (1 - t) * t * ctrlY + t ** 2 * end.y,
      scale: 1.08 - .76 * travel,
      rotation: 3 + 21 * travel,
      opacity: 1
    };
  }

  class EndingSequence {
    constructor({ lines, onLine = () => {}, onComplete = () => {}, schedule = (callback, delay) => setTimeout(callback, delay), clear = (timer) => clearTimeout(timer), reduced = false, isHidden = () => false }) {
      this.lines = lines;
      this.onLine = onLine;
      this.onComplete = onComplete;
      this.schedule = schedule;
      this.clear = clear;
      this.reduced = reduced;
      this.isHidden = isHidden;
      this.line = 0;
      this.character = 0;
      this.timer = null;
      this.started = false;
      this.active = false;
    }

    start() {
      if (this.started) return false;
      this.started = true;
      this.active = true;
      if (this.reduced) this.skip();
      else this.tick();
      return true;
    }

    queue(delay) {
      this.timer = this.schedule(() => { this.timer = null; this.tick(); }, delay);
    }

    tick() {
      if (!this.active) return;
      if (this.isHidden()) { this.queue(120); return; }
      if (this.line >= this.lines.length) { this.finish(); return; }
      const characters = Array.from(this.lines[this.line]);
      this.character += 1;
      const complete = this.character >= characters.length;
      this.onLine(this.line, characters.slice(0, this.character).join(''), complete);
      if (complete) { this.line += 1; this.character = 0; }
      this.queue(complete ? 650 : 32);
    }

    finish() {
      if (!this.active) return;
      this.active = false;
      this.clear(this.timer);
      this.timer = null;
      this.onComplete();
    }

    skip() {
      if (!this.active) return;
      this.clear(this.timer);
      this.timer = null;
      for (let index = this.line; index < this.lines.length; index += 1) this.onLine(index, this.lines[index], true);
      this.line = this.lines.length;
      this.finish();
    }

    cancel() {
      this.active = false;
      this.clear(this.timer);
      this.timer = null;
    }
  }

  class SaveManager {
    static KEY = 'meilu_care_save';

    constructor(storage = null) {
      this.storage = storage;
      this.available = Boolean(storage);
      this.data = { version: 3, deaths: 0, endings: [], clues: [], booked: false, run: SaveManager.freshRun(), enrolled: false, roleChoice: roles.sanitizeRoleChoice(null), patientRun: roles.freshPatientRun(), clueSources: {} };
      try {
        const raw = JSON.parse(storage?.getItem(SaveManager.KEY) || 'null');
        if (raw && typeof raw === 'object') {
          this.data.deaths = Number.isSafeInteger(raw.deaths) && raw.deaths >= 0 ? Math.min(raw.deaths, 999999) : 0;
          this.data.endings = [...new Set(Array.isArray(raw.endings) ? raw.endings.filter((id) => ['A', 'B', 'C', 'H'].includes(id)) : [])];
          this.data.clues = [...new Set(Array.isArray(raw.clues) ? raw.clues.filter((id) => Object.hasOwn(CLUES, id)) : [])];
          this.data.booked = raw.booked === true;
          this.data.enrolled = raw.enrolled === true;
          this.data.roleChoice = roles.sanitizeRoleChoice(raw.roleChoice);
          this.data.patientRun = roles.sanitizePatientRun(raw.patientRun);
          this.data.clueSources = roles.sanitizeSources(raw.clueSources, Object.keys(CLUES));
          if ([2, 3].includes(raw.version) && raw.run && typeof raw.run === 'object') {
            const run = raw.run;
            this.data.run = {
              stage: Number.isInteger(run.stage) ? clamp(run.stage, 0, 6) : 0,
              contacts: Number.isSafeInteger(run.contacts) ? clamp(run.contacts, 0, 999) : 0,
              topics: [...new Set(Array.isArray(run.topics) ? run.topics.filter((topic) => ['discharge', 'badge', 'tea', 'chairs', 'warning'].includes(topic)) : [])],
              evidence: [...new Set(Array.isArray(run.evidence) ? run.evidence.filter((id) => Object.hasOwn(EVIDENCE, id)) : [])],
              tutorialComplete: run.tutorialComplete === true,
              nightEchoWithdrawn: run.nightEchoWithdrawn === true,
              finalComplete: run.finalComplete === true,
              cameras: [...new Set(Array.isArray(run.cameras) ? run.cameras.filter((id) => [1, 2, 3, 4].includes(id)) : [])],
              qteResolved: run.qteResolved === true,
              hardRound: run.hardRound === true,
              ending: ['C', 'H'].includes(run.ending) ? run.ending : null
            };
          }
        }
      } catch {
        // A damaged or unavailable save must never prevent a new visit.
      }
    }

    persist() {
      try {
        if (!this.storage) return false;
        this.storage.setItem(SaveManager.KEY, JSON.stringify(this.data));
        this.available = true;
        return true;
      } catch {
        this.available = false;
        return false;
      }
    }

    collect(id, role = null) {
      if (!Object.hasOwn(CLUES, id)) return false;
      const fresh = !this.data.clues.includes(id);
      if (fresh) this.data.clues.push(id);
      let sourceAdded = false;
      if (['patient', 'nurse'].includes(role)) {
        const sources = this.data.clueSources[id] ||= [];
        if (!sources.includes(role)) { sources.push(role); sourceAdded = true; }
      }
      if (fresh || sourceAdded) this.persist();
      return fresh;
    }

    die() {
      this.data.deaths = Math.min(this.data.deaths + 1, 999999);
      this.persist();
    }

    unlock(id) {
      if (!Object.hasOwn(ENDINGS, id)) return false;
      if (!this.data.endings.includes(id)) this.data.endings.push(id);
      this.persist();
      return true;
    }

    static freshRun() { return { stage: 0, contacts: 0, topics: [], evidence: [], tutorialComplete: false, nightEchoWithdrawn: false, finalComplete: false, cameras: [], qteResolved: false, hardRound: false, ending: null }; }
    book() { this.data.booked = true; this.persist(); }
    newVisit() {
      this.data.clues = []; this.data.booked = false; this.data.run = SaveManager.freshRun();
      this.data.enrolled = false; this.data.roleChoice = roles.sanitizeRoleChoice(null);
      this.data.patientRun = roles.freshPatientRun(); this.data.clueSources = {};
      return this.persist();
    }
  }

  class GameState {
    constructor(save, role = 'nurse') {
      this.save = save;
      this.role = role === 'nurse' ? 'nurse' : 'patient';
      this.visitId = save.visitId;
      const run = save.data.run;
      this.stage = this.role === 'nurse' ? run.stage : save.data.patientRun.ending ? 6 : 0;
      this.cameras = new Set(this.role === 'nurse' ? run.cameras : []);
      this.qteResolved = this.role === 'nurse' && run.qteResolved;
      this.hardRound = this.role === 'nurse' && run.hardRound;
      this.ending = this.role === 'nurse' ? run.ending : save.data.patientRun.ending;
      if (this.role === 'nurse') {
        if (this.stage >= 3 && !run.tutorialComplete && !this.ending) this.stage = 1;
        if (this.stage === 6 && !run.finalComplete && !this.ending) this.stage = 5;
      }
    }

    has(id) { return this.save.data.clues.includes(id); }
    get authorized() { return this.role === 'nurse' && this.save.data.enrolled; }
    get night() { return this.role === 'nurse' && [2, 4, 5].includes(this.stage); }
    get firstNightReady() { return this.authorized; }
    get investigationReady() { return this.authorized && this.save.data.run.tutorialComplete; }
    get endingClueCount() { return ENDING_CLUES.filter((id) => this.has(id)).length; }
    get canEscape() { return this.role === 'patient' && !this.save.data.booked && this.save.data.patientRun.survived; }
    get canArchive() { return this.authorized && this.endingClueCount === ENDING_CLUES.length; }

    synchronize() {
      this.save.refresh?.();
      if (this.visitId !== this.save.visitId) {
        Object.assign(this, new GameState(this.save, this.role));
        return false;
      }
      if (this.role === 'patient') {
        this.ending = this.save.data.patientRun.ending;
        this.stage = this.ending ? 6 : 0;
        return true;
      }
      const run = this.save.data.run;
      this.stage = Math.max(this.stage, run.stage);
      for (const camera of run.cameras) this.cameras.add(camera);
      this.qteResolved ||= run.qteResolved;
      this.hardRound ||= run.hardRound;
      if (run.ending) this.ending = run.ending;
      return true;
    }

    checkpoint() {
      if (!this.synchronize() || !this.authorized) return false;
      Object.assign(this.save.data.run, { stage: this.stage, cameras: [...this.cameras], qteResolved: this.qteResolved, hardRound: this.hardRound, ending: this.ending });
      this.save.persist();
      return this.synchronize();
    }

    advance(next) {
      if (!this.synchronize() || !this.authorized || next !== this.stage + 1 || next > 6) return false;
      if (next === 2 && !this.firstNightReady) return false;
      if (next === 3 && !this.save.data.run.tutorialComplete) return false;
      if (next === 4 && !this.investigationReady) return false;
      if (next === 5 && (this.cameras.size !== 4 || !this.qteResolved)) return false;
      if (next === 6 && !this.save.data.run.finalComplete) return false;
      this.stage = next;
      return this.checkpoint();
    }

    choose(id) {
      if (!this.synchronize() || this.ending || !Object.hasOwn(ENDINGS, id)) return false;
      if (this.role === 'patient') {
        const run = this.save.data.patientRun;
        if (!run.entered || !['A', 'B'].includes(id)) return false;
        if (id === 'B' && !this.canEscape) return false;
        if (id === 'A' && run.snapshot.phase !== 'dead' && !(run.survived && this.save.data.booked)) return false;
        run.ending = id;
        this.save.persist();
        this.synchronize();
      } else {
        if (!this.authorized || !['C', 'H'].includes(id)) return false;
        if (id === 'C' && !this.canArchive || id === 'H' && ![2, 5].includes(this.stage)) return false;
        this.stage = 6;
        this.ending = id;
        this.save.data.run.finalComplete = true;
        if (!this.checkpoint() || this.ending !== id) return false;
      }
      this.save.unlock(id);
      return this.synchronize() && this.ending === id;
    }
  }

  class RoundEngine {
    constructor({ hard = false, tutorial = false, onPhase = () => {}, onDeath = () => {}, onComplete = () => {}, onHesitate = () => {} } = {}) {
      this.hard = hard;
      this.tutorial = tutorial;
      this.onPhase = onPhase;
      this.onDeath = onDeath;
      this.onComplete = onComplete;
      this.onHesitate = onHesitate;
      this.thresholds = tutorial ? [.35, .72] : hard ? [.16, .34, .52, .70, .88] : [.28, .58, .84];
      this.duration = tutorial ? 15000 : 30000;
      this.warningDuration = tutorial ? 1200 : hard ? 500 : 850;
      this.redDuration = tutorial ? 1300 : hard ? 2500 : 1900;
      this.phase = 'ready';
      this.progress = 0;
      this.checks = 0;
      this.paused = false;
      this.held = false;
      this.lastWheel = -Infinity;
      this.hesitated = false;
    }

    start(now) {
      this.progress = 0;
      this.checks = 0;
      this.paused = false;
      this.held = false;
      this.lastWheel = -Infinity;
      this.lastTick = now;
      this.lastInput = now;
      this.hesitated = false;
      this.setPhase('safe', now);
    }

    setPhase(phase, now) {
      this.phase = phase;
      this.phaseAt = now;
      this.onPhase(phase);
    }

    input(kind, now) {
      if (this.paused || !['safe', 'warning', 'red'].includes(this.phase)) return;
      if (this.phase === 'red') { this.die('红灯查房期间，门内传出了动静。'); return; }
      if (kind === 'hold') this.held = true;
      if (kind === 'wheel') this.lastWheel = now;
      if (kind === 'hold' || kind === 'wheel') {
        this.lastInput = now;
        this.hesitated = false;
      }
    }

    release() { this.held = false; }

    update(now) {
      if (this.paused || !['safe', 'warning', 'red'].includes(this.phase)) return;
      const dt = clamp(now - this.lastTick, 0, 100);
      this.lastTick = now;
      if (this.phase === 'warning') {
        if (now - this.phaseAt >= this.warningDuration) {
          this.lastWheel = -Infinity;
          this.setPhase('red', now);
          if (this.held) this.die('红灯亮起后，你仍然没有松手。');
        }
        return;
      }
      if (this.phase === 'red') {
        if (now - this.phaseAt >= this.redDuration) {
          this.checks += 1;
          this.lastInput = now;
          this.hesitated = false;
          this.setPhase('safe', now);
        }
        return;
      }
      const moving = this.held || now - this.lastWheel < 220;
      if (moving) {
        this.lastInput = now;
        this.progress = clamp(this.progress + dt / this.duration);
      }
      const idle = now - this.lastInput;
      if (idle > 3000 && !this.hesitated) {
        this.hesitated = true;
        this.onHesitate();
      }
      if (idle > 6500) { this.die('敲门后，你仍停留太久。他替你完成了查房。'); return; }
      if (this.progress >= 1) {
        this.setPhase('complete', now);
        this.onComplete();
      } else if (this.checks < this.thresholds.length && this.progress >= this.thresholds[this.checks]) {
        this.setPhase('warning', now);
      }
    }

    die(reason) {
      if (!['safe', 'warning', 'red'].includes(this.phase)) return;
      this.held = false;
      this.setPhase('dead', this.lastTick);
      this.onDeath(reason);
    }

    pause(now) {
      if (this.paused || !['safe', 'warning', 'red'].includes(this.phase)) return;
      this.paused = true;
      this.pausedAt = now;
      this.held = false;
      this.lastWheel = -Infinity;
    }

    resume(now) {
      if (!this.paused) return;
      const elapsed = now - this.pausedAt;
      this.phaseAt += elapsed;
      this.lastInput += elapsed;
      this.lastTick = now;
      this.paused = false;
    }
  }

  class SoundEngine {
    constructor(onChange = () => {}) {
      this.context = null;
      this.enabled = false;
      this.busy = false;
      this.stage = 0;
      this.onChange = onChange;
      this.sources = new Set();
      this.timers = new Set();
      this.endingId = null;
      this.endingResolved = false;
    }

    create() {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) throw new Error('Web Audio unavailable');
      const ctx = new Audio();
      this.context = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = .42;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -22;
      limiter.ratio.value = 6;
      this.master.connect(limiter);
      limiter.connect(ctx.destination);
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const wind = ctx.createBufferSource();
      wind.buffer = this.noise;
      wind.loop = true;
      this.windFilter = ctx.createBiquadFilter();
      this.windFilter.type = 'lowpass';
      this.windFilter.frequency.value = 480;
      this.windGain = ctx.createGain();
      this.windGain.gain.value = .09;
      wind.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      wind.start();
      this.wind = wind;
      try {
        const Player = window.MeiluAmbience?.AmbientPlayer;
        if (Player) {
          this.ambience = new Player(ctx, this.master, { ownerId: this.audioOwner });
          this.ambience.onChange = (playing) => { this.bgmPlaying = playing; this.updateWind(); };
        }
      } catch { /* keep the synthesized ambience when media audio is unavailable */ }
    }

    get ready() { return this.enabled && this.context?.state === 'running' && !document.hidden && (!document.hasFocus || document.hasFocus()); }

    async toggle() {
      if (this.busy) return;
      this.busy = true;
      try {
        if (!this.context) this.create();
        if (this.enabled) {
          this.enabled = false;
          this.ambience?.suspend();
          this.stopEffects();
          await this.context.suspend();
        } else {
          // Start both requests in the click gesture, before the first await.
          const resumed = this.context.resume();
          this.enabled = true;
          this.ambience?.setStage(this.stage);
          if (!this.endingId) this.ambience?.resume().catch(() => {});
          await resumed;
          this.setStage(this.stage);
          if (this.endingId) {
            if (this.endingResolved) this.endingAmbience(this.endingId);
            else this.startEnding(this.endingId);
          }
        }
        this.onChange(this.enabled);
      } catch {
        this.enabled = false;
        this.ambience?.suspend();
        this.onChange(false, true);
      } finally { this.busy = false; }
    }

    setStage(stage) {
      this.stage = stage;
      if (!this.endingId) this.ambience?.setStage(stage);
      this.updateWind();
    }

    updateWind() {
      if (!this.context) return;
      if (this.endingId) { this.endingAmbience(this.endingId); return; }
      const now = this.context.currentTime;
      const night = [2, 4, 5, 6].includes(this.stage);
      this.windGain.gain.setTargetAtTime(this.bgmPlaying ? 0 : night ? .035 : .09, now, .5);
      this.windFilter.frequency.setTargetAtTime(night ? 170 : 480, now, .8);
    }

    track(source, nodes, end) {
      this.sources.add(source);
      source.onended = () => {
        this.sources.delete(source);
        nodes.forEach((node) => node.disconnect());
      };
      source.start();
      source.stop(end);
    }

    tone(frequency, delay, duration, volume, type = 'sine', pan = 0) {
      if (!this.ready) return;
      const ctx = this.context;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, frequency * .65), now + duration);
      gain.gain.setValueAtTime(.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + .012);
      gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
      osc.connect(gain);
      const nodes = [osc, gain];
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.value = pan;
        gain.connect(panner);
        panner.connect(this.master);
        nodes.push(panner);
      } else gain.connect(this.master);
      this.sources.add(osc);
      osc.onended = () => { this.sources.delete(osc); nodes.forEach((node) => node.disconnect()); };
      osc.start(now);
      osc.stop(now + duration + .02);
    }

    relay() {
      if (!this.ready) return;
      const ctx = this.context;
      const now = ctx.currentTime;
      const source = ctx.createBufferSource();
      source.buffer = this.noise;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1600;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(.055, now);
      gain.gain.exponentialRampToValueAtTime(.0001, now + .045);
      source.connect(filter); filter.connect(gain); gain.connect(this.master);
      this.track(source, [source, filter, gain], now + .05);
    }

    heartbeat() {
      this.tone(55, 0, .16, .28);
      this.tone(55, .24, .18, .2);
    }

    footstep(side = -1) {
      this.tone(74, 0, .3, .25, 'triangle', side * .85);
      this.tone(110, .04, .12, .07, 'sine', side * .85);
    }

    alarm() {
      this.tone(130, 0, .5, .11, 'sawtooth');
      this.tone(62, 0, .65, .32);
    }

    impact() {
      this.tone(45, 0, .8, .48);
      this.tone(220, 0, .36, .14, 'sawtooth');
      this.relay();
    }

    noiseBurst(frequency, duration, volume, type = 'bandpass') {
      if (!this.ready) return;
      const ctx = this.context;
      const now = ctx.currentTime;
      const source = ctx.createBufferSource();
      source.buffer = this.noise;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.setValueAtTime(frequency, now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, frequency * .45), now + duration);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + Math.min(.12, duration / 4));
      gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
      source.connect(filter); filter.connect(gain); gain.connect(this.master);
      this.track(source, [source, filter, gain], now + duration);
    }

    paperLift() {
      this.noiseBurst(2100, .18, .045, 'highpass');
      this.noiseBurst(950, .12, .025);
    }

    letterDrop() {
      this.tone(165, 0, .16, .14, 'triangle');
      this.tone(82, .015, .2, .1);
      this.noiseBurst(430, .09, .05, 'lowpass');
    }

    doorLatch() {
      this.relay();
      this.tone(1850, 0, .055, .09, 'triangle');
      this.tone(290, .09, .18, .08, 'triangle');
      this.noiseBurst(310, .65, .025, 'lowpass');
    }

    endingAmbience(id) {
      if (!this.context) return;
      const now = this.context.currentTime;
      this.windGain.gain.setTargetAtTime(id === 'A' ? .1 : id === 'B' ? .065 : .018, now, 1.2);
      this.windFilter.frequency.setTargetAtTime(id === 'A' ? 750 : id === 'B' ? 1100 : 260, now, 1.2);
    }

    startEnding(id) {
      this.stopEffects();
      this.endingId = id;
      this.endingResolved = false;
      this.ambience?.suspend();
      this.endingAmbience(id);
      if (!this.ready) return;
      let beat = 0;
      const play = () => {
        if (!this.ready || this.endingId !== id || this.endingResolved) return;
        if (id === 'A') {
          this.noiseBurst(820, 2.4, .028, 'lowpass');
        } else if (id === 'B') {
          this.footstep(beat % 2 ? 1 : -1);
          if (beat % 4 === 0) this.noiseBurst(1300, .9, .075);
        } else {
          this.tone(85, 0, .045, .045, 'triangle');
          this.noiseBurst(1700, .035, .018);
          if (beat % 8 === 0) this.noiseBurst(480, 1.2, .025);
        }
        beat += 1;
        const timer = setTimeout(() => { this.timers.delete(timer); play(); }, id === 'A' ? 2600 : id === 'B' ? 350 : 135);
        this.timers.add(timer);
      };
      play();
    }

    settleEnding() {
      this.endingResolved = true;
      this.stopEffects();
      if (this.endingId) this.endingAmbience(this.endingId);
    }

    stopEnding() {
      this.endingId = null;
      this.endingResolved = false;
      this.stopEffects();
      this.setStage(this.stage);
      if (this.enabled && this.context?.state === 'running' && !document.hidden) this.ambience?.resume().catch(() => {});
    }

    stopEffects() {
      this.timers.forEach((timer) => clearTimeout(timer));
      this.timers.clear();
      this.sources.forEach((source) => { try { source.stop(); } catch { /* already stopped */ } });
    }

    async suspend() {
      this.ambience?.suspend();
      this.stopEffects();
      if (this.context?.state === 'running') await this.context.suspend().catch(() => {});
    }

    async resume() {
      if (!this.enabled || document.hidden || document.hasFocus && !document.hasFocus()) return;
      if (this.context?.state === 'suspended') {
        const resumed = this.context.resume().catch(() => {});
        if (!this.endingId) this.ambience?.resume().catch(() => {});
        await resumed;
        if (this.endingId && !this.endingResolved) this.startEnding(this.endingId);
      } else if (!this.endingId) this.ambience?.resume().catch(() => {});
    }
  }

  // The UI controller is exported after its definition for deterministic integration tests.

  class MeiluGame {
    constructor() {
      this.body = document.body;
      this.page = this.body.dataset.page || 'home';
      this.tutorialMode = new URLSearchParams(window.location.search).get('mode') === 'tutorial';
      this.root = document.documentElement;
      try {
        if (new URLSearchParams(window.location.search).get('from') === 'chat' || window.sessionStorage.getItem('meilu_chat_briefed') === '1') this.body.dataset.visitorOrigin = 'chat';
      } catch { /* navigation remains available when session storage is blocked */ }
      this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
      let storage = null;
      try { storage = window.localStorage; } catch { /* private browsing fallback */ }
      this.save = new SharedSaveManager(storage);
      this.save.persist();
      const requested = new URLSearchParams(window.location.search).get('role');
      this.requestedRole = requested;
      this.role = requested === 'patient' || requested !== 'nurse' && this.save.data.roleChoice.role !== 'nurse' ? 'patient' : 'nurse';
      if (!this.save.data.enrolled) this.role = 'patient';
      this.state = new GameState(this.save, this.role);
      this.generation = 0;
      this.patientRoom = null;
      this.patientFrame = null;
      this.flashlightOn = true;
      this.sharedVisitId = this.save.visitId;
      this.sound = new SoundEngine((on, unavailable) => this.renderSound(on, unavailable));
      this.audioPreference = readAudioPreference();
      this.audioOwner = window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
      this.sound.audioOwner = this.audioOwner;
      this.clueFlights = new Map();
      this.notebookCatch = null;
      this.badgeCatch = null;
      this.round = null;
      this.frame = null;
      this.qte = null;
      this.activeCamera = null;
      this.noticeTimer = null;
      this.jumpTimer = null;
      this.nurseTimer = null;
      this.cinema = null;
      this.cinemaFinished = false;
      this.holds = new Map();
      this.keys = new Set();
      this.pointerHeld = false;
      this.holdPointerId = null;
      this.pointerPosition = null;
      this.lit = false;
      this.suspendedRound = [2, 5].includes(this.state.stage);
      this.journalPage = 1;
      this.chatTimers = new Set();
      this.chatHistory = [];
      this.pendingWarning = false;
      this.stageSince = performance.now();
      this.hintLevel = 0;
      this.shifts = [...document.querySelectorAll('[data-shift]')];
      this.$ = (selector) => document.querySelector(selector);
      this.entrance = ['#hero-title', '.hero-lede', '.hero-card small', '[data-op-note]', '#ending-title', '#ending-copy', '#ending-requirement'].map((selector) => [selector, this.$(selector)?.innerHTML]).filter(([, html]) => html !== undefined);
      this.identity = [...document.querySelectorAll('.head-phone')].map((node) => [node, node.innerHTML]);
      this.mountPerspective();
      this.bind();
      this.bindPatientRoom();
      this.bindNurseTools();
      this.bindRelay();
      this.restoreClues();
      this.renderMeta();
      this.renderDesk();
      this.renderStage();
      this.renderSound(false);
      this.restoreMessages();
      this.bindSharedState();
      this.prepareNight();
      this.syncAudioPreference();
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      this.root.style.scrollBehavior = 'auto';
      if (!window.location.hash) window.scrollTo(0, 0);
      else requestAnimationFrame(() => { const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1))); target?.scrollIntoView({ block: 'start', behavior: 'instant' }); });
      this.root.style.removeProperty('scroll-behavior');
      this.audioTimer = window.setInterval(() => {
        if (this.round && !this.round.paused && ['safe', 'warning', 'red'].includes(this.round.phase)) {
          this.sound.heartbeat();
          if (this.round.phase !== 'safe') this.sound.footstep(this.round.checks % 2 ? 1 : -1);
        }
      }, 1250);
      this.hintTimer = setInterval(() => this.checkHints(), 1000);
      this.renderJournal(false);
      this.updateCameras();
      this.sharedSignature = JSON.stringify(this.save.data);
      this.startSystemEffects();
      if (this.state.ending && this.page === 'night') this.startCinema(this.state.ending);
      else if (this.state.stage === 6 && this.page === 'night') this.scrollTo('#epilogue');
      else if (this.suspendedRound && this.save.data.booked) { this.openDesk(); }
    }

    text(selector, value) { const node = this.$(selector); if (node && node.textContent !== value) node.textContent = value; }
    show(selector, visible = true) { const node = this.$(selector); if (node) node.hidden = !visible; }
    href(path) { return (['home', 'chat'].includes(this.page) || !this.page ? './' : '../') + path; }

    scrollTo(selector) {
      const node = this.$(selector);
      if (node) { node.scrollIntoView({ behavior: this.reduced.matches ? 'instant' : 'smooth', block: 'start' }); return; }
      const routes = { '#main': 'index.html', '#theatre': 'index.html#theatre', '#search-archive': 'pages/archive.html#search-archive', '#archive-room': 'pages/archive.html#archive-room', '#about-hospital': 'pages/about.html', '#journal-desk': 'pages/night.html?role=nurse#journal-desk', '#cases': 'pages/letters.html', '#first-night-note': 'pages/letters.html', '#observation': 'pages/night.html', '#epilogue': 'pages/night.html' };
      if (routes[selector]) window.open(this.href(routes[selector]), '_blank', 'noopener');
    }

    notice(message) {
      clearTimeout(this.noticeTimer);
      this.text('#game-notice', message);
      this.show('#game-notice');
      this.noticeTimer = setTimeout(() => this.show('#game-notice', false), 5200);
    }

    bind() {
      document.querySelectorAll('[data-sound-toggle]').forEach((button) => button.addEventListener('click', () => this.toggleSharedAudio()));
      document.addEventListener('click', (event) => {
        if (event.target.closest?.('button, summary') && !event.target.closest?.('[data-sound-toggle]')) this.sound.relay();
      });
      this.$('#theatre-lamp')?.addEventListener('click', () => this.toggleLamp());
      this.shifts.forEach((node) => {
        const reveal = () => this.revealShift(node);
        node.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') reveal(); });
        node.addEventListener('click', reveal);
        node.addEventListener('keydown', (event) => {
          if (['Enter', ' '].includes(event.key) && event.target === node) { event.preventDefault(); reveal(); }
        });
      });
      document.querySelectorAll('[data-letter]').forEach((button) => this.bindLetter(button));
      this.$('#contract-attachment')?.addEventListener('click', (event) => this.collectContract(event.currentTarget));
      this.$('#archive-search-form')?.addEventListener('submit', (event) => { event.preventDefault(); this.searchArchive(this.$('#archive-query').value, event.submitter || this.$('#archive-query')); });
      document.querySelectorAll('[data-search-term]').forEach((button) => button.addEventListener('click', () => this.searchArchive(button.dataset.searchTerm, button)));
      this.$('#journal-copy')?.addEventListener('click', () => this.renderJournal());
      this.$('[data-journal-record]')?.addEventListener('click', () => this.renderJournal());
      this.$('#journal-prev')?.addEventListener('click', () => this.turnJournal(-1));
      this.$('#journal-next')?.addEventListener('click', () => this.turnJournal(1));
      document.querySelectorAll('[data-morning-target]').forEach((button) => button.addEventListener('click', () => this.scrollTo(button.dataset.morningTarget)));
      document.querySelectorAll('[data-gate]').forEach((link) => link.addEventListener('click', (event) => {
        const ready = link.dataset.gate === 'tutorial'
          ? this.role === 'patient' || this.canWork()
          : this.canWork();
        if (!ready) { event.preventDefault(); this.notice('请先完成本页列出的调查与交班条件，再进入夜间病区。'); }
      }));
      this.$('#night-begin')?.addEventListener('click', () => this.startRound());
      document.querySelectorAll('[data-close-page]').forEach((button) => button.addEventListener('click', () => {
        window.close();
        setTimeout(() => window.location.assign(this.href('index.html')), 180);
      }));

      this.$('#desk-chat-form')?.addEventListener('submit', (event) => {
        event.preventDefault();
        const input = this.$('#desk-input');
        const message = input.value.trim();
        if (message) { this.sendMessage(message); input.value = ''; }
      });
      document.querySelectorAll('[data-chat]').forEach((button) => button.addEventListener('click', () => this.sendMessage(button.dataset.chat)));
      const letters = this.$('.case-grid');
      letters?.addEventListener('pointermove', (event) => {
        const bounds = letters.getBoundingClientRect();
        letters.style.setProperty('--flash-x', `${event.clientX - bounds.left}px`);
        letters.style.setProperty('--flash-y', `${event.clientY - bounds.top}px`);
        letters.classList.add('flashlight-on');
      });
      letters?.addEventListener('pointerleave', () => letters.classList.remove('flashlight-on'));
      const nutrition = this.$('.nutrition-card');
      if (nutrition && this.page === 'care') nutrition.open = true;
      nutrition?.addEventListener('click', (event) => { if (event.target.closest?.('[data-collect-nutrition]')) this.collect('nutrition-record', true, event.target.closest('[data-collect-nutrition]')); });
      document.querySelectorAll('[data-apply]').forEach((button) => button.addEventListener('click', () => {
        this.applicationJob = 'other';
        this.text('#application-title', `${button.dataset.job} · 申请回执`);
        this.openDialog('#application-dialog');
      }));
      this.$('#application-close')?.addEventListener('click', () => this.$('#application-dialog').close());
      document.querySelectorAll('[data-review-contract]').forEach((link) => link.addEventListener('click', (event) => {
        event.preventDefault();
        this.$('#application-dialog')?.close();
        const job = this.$('#night-job');
        if (job) job.open = true;
        this.scrollTo('#night-contract');
        const contract = this.$('#night-contract');
        contract?.setAttribute('tabindex', '-1');
        contract?.focus({ preventScroll: true });
      }));
      this.$('#application-contract')?.addEventListener('click', (event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        const origin = { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
        this.$('#application-dialog').close();
        this.collectContract(origin);
      });
      document.querySelectorAll('.intake-trigger').forEach((button) => button.addEventListener('click', () => {
        this.save.refresh?.();
        this.openDialog(this.save.data.booked ? '#booking-confirmation' : '#intake');
      }));
      this.$('#intake-close')?.addEventListener('click', () => this.$('#intake').close());
      this.$('#intake-form')?.addEventListener('submit', (event) => { event.preventDefault(); this.confirmBooking(); });
      this.$('#booking-confirmation-close')?.addEventListener('click', () => this.$('#booking-confirmation').close());
      document.querySelectorAll('[data-open-campus-map]').forEach((link) => link.addEventListener('click', (event) => { event.preventDefault(); this.openDialog('#campus-map'); }));
      this.$('#campus-map-close')?.addEventListener('click', () => this.$('#campus-map').close());
      document.querySelectorAll('[data-camera]').forEach((button) => button.addEventListener('click', () => this.openCamera(Number(button.dataset.camera))));
      this.$('#camera-close')?.addEventListener('click', () => this.closeCamera());
      this.$('#start-round')?.addEventListener('click', () => this.startRound());
      this.$('#retry-round')?.addEventListener('click', () => this.startRound(true));
      this.$('#leave-round')?.addEventListener('click', () => this.leaveRound());
      this.$('#round-pause')?.addEventListener('click', () => this.pauseRound());
      this.$('#round-resume')?.addEventListener('click', () => this.resumeRound());
      const hold = this.$('#round-hold');
      hold?.addEventListener('pointerdown', (event) => {
        if (event.button !== 0 || this.holdPointerId !== null || !this.isRoundActive()) return;
        event.preventDefault();
        this.pointerHeld = true;
        this.holdPointerId = event.pointerId;
        hold.setPointerCapture?.(event.pointerId);
        hold.classList.add('is-held');
        if (this.flashlightOn) this.round?.input('hold', performance.now());
      });
      const release = (event) => {
        if (this.holdPointerId === null || event?.pointerId !== this.holdPointerId) return;
        this.pointerHeld = false;
        this.holdPointerId = null;
        hold.classList.remove('is-held');
        if (this.round) this.round.held = this.flashlightOn && this.keys.size > 0;
      };
      hold?.addEventListener('pointerup', release);
      hold?.addEventListener('pointercancel', release);
      hold?.addEventListener('lostpointercapture', release);
      window.addEventListener('pointerup', release);
      window.addEventListener('wheel', (event) => {
        if (!this.isRoundActive()) return;
        event.preventDefault();
        if (this.flashlightOn && (event.deltaY !== 0 || event.deltaX !== 0)) this.round.input('wheel', performance.now());
        this.body.classList.remove('hesitate-on');
      }, { passive: false });
      document.addEventListener('keydown', (event) => this.onKeyDown(event));
      document.addEventListener('keyup', (event) => {
        this.keys.delete(event.code);
        if (this.round) this.round.held = this.flashlightOn && (this.keys.size > 0 || this.pointerHeld);
      });
      window.addEventListener('pointermove', (event) => {
        if (!this.isRoundActive() || event.pointerType !== 'mouse') return;
        if (this.round.phase === 'red' && this.pointerPosition && Math.hypot(event.clientX - this.pointerPosition.x, event.clientY - this.pointerPosition.y) > 24) {
          this.round.input('movement', performance.now());
        } else if (!this.pointerPosition || this.round.phase !== 'red') this.pointerPosition = { x: event.clientX, y: event.clientY };
      });
      window.addEventListener('touchmove', (event) => {
        if (!this.isRoundActive()) return;
        if (event.target.closest?.('#retry-panel')) return;
        event.preventDefault();
        this.round.input('wheel', performance.now());
      }, { passive: false });
      window.addEventListener('resize', () => this.retargetClueFlights());
      window.addEventListener('scroll', () => this.retargetClueFlights(), { passive: true });
      window.addEventListener('scroll', () => this.onScroll(), { passive: true });
      window.addEventListener('resize', () => this.onScroll(), { passive: true });
      window.addEventListener('blur', () => this.pauseActivity());
      document.addEventListener('visibilitychange', () => this.onVisibility());
      this.$('#desk-toggle')?.addEventListener('click', () => this.toggleDesk());
      this.$('#desk-close')?.addEventListener('click', () => this.closeDesk(true));
      this.$('#notebook-toggle')?.addEventListener('click', () => this.openNotebook());
      this.$('#notebook-size-toggle')?.addEventListener('click', () => this.setNotebookCollapsed(!this.notebookCollapsed));
      this.$('#notebook-close')?.addEventListener('click', () => this.closeNotebook());
      this.syncNotebookDock();
      document.querySelectorAll('[data-open-gallery]').forEach((button) => button.addEventListener('click', () => {
        if (this.isRoundActive()) this.pauseRound();
        this.closeDesk();
        this.renderMeta();
        const dialog = this.$('#ending-gallery');
        if (dialog && !dialog.open) dialog.showModal();
      }));
      this.$('#gallery-close')?.addEventListener('click', () => this.$('#ending-gallery')?.close());
      this.$('#visitor-notebook')?.addEventListener('close', () => {
        this.$('#notebook-toggle')?.setAttribute('aria-expanded', 'false');
        this.$('#notebook-toggle').focus({ preventScroll: true });
      });
      this.$('#round-complete-continue')?.addEventListener('click', () => this.enterEpilogue());
      this.$('#desk-whisper-close')?.addEventListener('click', () => this.dismissNurse());
      this.$('#ending-a')?.addEventListener('click', () => this.chooseEnding('A'));
      this.$('#ending-b')?.addEventListener('click', () => this.chooseEnding('B'));
      this.$('#archive-trigger')?.addEventListener('click', () => this.chooseEnding('C'));
      this.$('#archive-close')?.addEventListener('click', () => this.$('#archive-dialog').close());
      this.$('#archive-download')?.addEventListener('click', () => this.downloadCaseFile());
      this.$('#cinema-skip')?.addEventListener('click', () => this.cinema?.skip());
      this.$('#cinema-return')?.addEventListener('click', () => this.closeCinema());
      this.$('#cinema-replay')?.addEventListener('click', () => this.newVisit());
      this.$('#cinema-archive')?.addEventListener('click', () => { if (this.canWork() && this.state.ending === 'C') this.$('#archive-dialog').showModal(); });
      this.$('#ending-cinema')?.addEventListener('cancel', (event) => {
        event.preventDefault();
        if (this.cinemaFinished) this.closeCinema();
        else this.cinema?.skip();
      });
      this.$('#new-visit')?.addEventListener('click', () => this.newVisit());
      document.querySelectorAll('[data-reset-visit]').forEach((button) => button.addEventListener('click', () => this.newVisit()));
      this.$('#reset-cancel')?.addEventListener('click', () => this.$('#reset-dialog').close());
      this.$('#reset-confirm')?.addEventListener('click', () => {
        const dialog = this.$('#reset-dialog');
        if (!dialog.open) return;
        dialog.close();
        this.resetVisit();
      });
      document.querySelectorAll('[data-exit]').forEach((button) => button.addEventListener('click', () => this.safeExit()));
      this.reduced.addEventListener('change', () => {
        this.body.classList.remove('jump-flash');
        if (this.reduced.matches) {
          this.cinema?.skip();
          this.clearClueFlights();
          this.renderDesk();
        }
      });
      window.addEventListener('pagehide', () => this.stopNightActivity());
    }

    onKeyDown(event) {
      if (this.$('#reset-dialog')?.open) return;
      if (this.$('#visitor-notebook')?.open) return;
      if (event.key === 'Escape') {
        if (this.$('#ending-cinema')?.open) return;
        if (this.isRoundActive()) { event.preventDefault(); this.pauseRound(); return; }
        if (this.qte) this.closeCamera();
        if (this.$('#desk-panel')?.hidden === false) this.closeDesk(true);
        return;
      }
      if (!this.isRoundActive()) return;
      if (['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) return;
      if (event.target.closest?.('#round-pause, #round-resume, #retry-panel, [data-exit]') && ['Enter', ' '].includes(event.key)) return;
      if (['Space', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'PageDown', 'PageUp', 'Home', 'End'].includes(event.code)) {
        event.preventDefault();
        if (['Space', 'ArrowDown'].includes(event.code) && !this.flashlightOn) { this.notice('先打开值班手电筒，再继续巡视。'); return; }
        if (['Space', 'ArrowDown'].includes(event.code)) this.keys.add(event.code);
        this.round.input(['Space', 'ArrowDown'].includes(event.code) ? 'hold' : 'movement', performance.now());
        this.body.classList.remove('hesitate-on');
      } else if (this.round.phase === 'red' && !event.repeat) this.round.input('movement', performance.now());
    }

    openDialog(selector) {
      if (this.body.classList.contains('round-active') || this.patientActive() || this.state.ending && selector !== '#application-dialog') return;
      this.closeDesk();
      const dialog = this.$(selector);
      if (!dialog.open) dialog.showModal();
    }

    confirmBooking() {
      if (!this.$('#intake')?.open || this.state.ending || this.body.classList.contains('round-active')) return;
      this.save.book();
      this.$('#intake').close();
      this.renderDesk();
      this.openDesk();
      this.checkEvidence();
      const confirmation = this.$('#booking-confirmation');
      if (confirmation && !confirmation.open) confirmation.showModal();
      this.notice('试住预约已在本机登记。B区 0333 号床位已分配，本轮绿色逃生出口已关闭。');
      this.showBookingSMS();
    }

    toggleLamp() {
      this.lit = !this.lit;
      this.$('#theatre-plate')?.classList.toggle('lit', this.lit);
      this.$('#theatre-lamp')?.setAttribute('aria-pressed', String(this.lit));
      this.text('#theatre-lamp span:not(.dot)', this.lit ? '关闭花园灯' : '打开花园灯');
      if (!this.state.has('extra-chair')) {
        this.collect('extra-chair', false, this.$('#theatre-lamp'));
        if (this.state.stage === 0) this.advance(1);
        this.$('#theatre-plate')?.classList.add('lamp-fault');
        this.sound.relay();
        this.notice('灯闪了一下。十二间房，却摆了十三把椅子。长按家属来信，或回看院史中的旧字。');
        this.checkEvidence();
      }
      this.text('[data-op-note]', this.lit ? '花园灯故障。架下多出第 13 把椅子；椅背上写着 0333。' : '花园灯关着。那把多出来的椅子还在。');
    }

    revealShift(node) {
      if (node.dataset.clue) this.collect(node.dataset.clue, true, node);
      if (node.classList.contains('is-shifted')) return;
      node.classList.add('is-shifted', 'glitching');
      node.textContent = node.dataset.uncanny;
      if (node.dataset.clue) this.collect(node.dataset.clue, true, node);
      setTimeout(() => node.classList.remove('glitching'), 420);
    }

    bindLetter(button) {
      const id = button.dataset.letter;
      const cancel = () => {
        const hold = this.holds.get(button);
        if (hold) { cancelAnimationFrame(hold.frame); clearTimeout(hold.timer); }
        this.holds.delete(button);
        button.style.setProperty('--hold', '0');
      };
      const start = () => {
        if (this.state.has(id) || this.holds.has(button)) return;
        const hold = { start: performance.now(), frame: null, timer: null };
        const finish = () => {
          if (!this.holds.has(button)) return;
          cancel();
          this.collect(id, true, button);
          this.revealLetter(id);
        };
        const tick = (now) => {
          if (!this.holds.has(button)) return;
          const amount = clamp((now - hold.start) / 1200);
          button.style.setProperty('--hold', String(amount));
          if (amount >= 1) finish();
          else hold.frame = requestAnimationFrame(tick);
        };
        this.holds.set(button, hold);
        // Completion is independent of frame rate on low-power mobile devices.
        hold.timer = setTimeout(finish, 1200);
        hold.frame = requestAnimationFrame(tick);
      };
      button.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        button.setPointerCapture?.(event.pointerId);
        start();
      });
      ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach((type) => button.addEventListener(type, cancel));
      button.addEventListener('contextmenu', (event) => event.preventDefault());
      button.addEventListener('keydown', (event) => {
        if ([' ', 'Enter'].includes(event.key)) { event.preventDefault(); if (!event.repeat) start(); }
      });
      button.addEventListener('keyup', (event) => { if ([' ', 'Enter'].includes(event.key)) { event.preventDefault(); cancel(); } });
    }

    cancelHolds() {
      this.holds.forEach((hold, button) => {
        cancelAnimationFrame(hold.frame);
        clearTimeout(hold.timer);
        button.style.setProperty('--hold', '0');
      });
      this.holds.clear();
    }

    revealLetter(id) {
      const button = document.querySelector(`[data-letter="${id}"]`);
      if (!button) return;
      const card = button.closest('.case');
      card.classList.add('revealed');
      card.querySelector('.case-hidden').setAttribute('aria-hidden', 'false');
      button.textContent = '夹层已显影 · 已抄入随身手账';
      button.setAttribute('aria-pressed', 'true');
    }

    restoreClues() {
      this.save.data.clues.forEach((id) => {
        if (id.startsWith('letter-')) this.revealLetter(id);
      });
    }

    collect(id, notify = true, origin = null) {
      if (!Object.hasOwn(CLUES, id)) return false;
      if (JOURNAL_CLUES.includes(id) && !this.canWork()) {
        if (notify) this.notice('交接日志原件仅移交已入职的夜班特护。请先完成临床招聘登记。');
        return false;
      }
      if (!this.save.collect(id, this.role)) { this.renderMeta(); return false; }
      this.flyClue(id, origin);
      if (this.state.stage === 0 && (FIRST_LETTERS.includes(id) || id === 'extra-chair')) this.advance(1);
      this.renderDesk();
      this.renderMeta();
      if (notify) this.notice(`发现档案摘录：${CLUES[id].title}`);
      this.checkEvidence();
      return true;
    }

    collectEvidence(sourceId, origin = null) {
      const evidence = EVIDENCE[sourceId];
      if (!evidence || sourceId.startsWith('staff-') && !this.canWork() || sourceId.startsWith('patient-') && this.role !== 'patient') return false;
      this.save.refresh?.();
      const sources = this.save.data.run.evidence;
      if (sources.includes(sourceId)) { this.notice('这份摘录已经收进随身手账。'); return false; }
      sources.push(sourceId);
      this.save.collect(evidence.clue, this.role);
      this.save.persist();
      this.notebookSelection = evidence.clue;
      this.flyClue(evidence.clue, origin, evidence.title);
      this.renderDesk();
      this.renderMeta();
      this.checkEvidence();
      this.notice(`已收录：${evidence.title}`);
      window.dispatchEvent(new CustomEvent('meilu:evidence', { detail: { sourceId } }));
      return true;
    }

    flyClue(id, origin, evidenceTitle = null) {
      if (this.clueFlights?.has(id)) this.finishClueFlight(id);
      const desk = this.$('#notebook-toggle');
      if (this.reduced.matches || document.hidden || !desk?.getBoundingClientRect) return;
      let point = origin;
      if (origin?.getBoundingClientRect) {
        const rect = origin.getBoundingClientRect();
        if (rect.width && rect.height && rect.bottom > 0 && rect.top < window.innerHeight) point = { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
        else point = null;
      }
      const start = {
        x: clamp(point?.clientX ?? window.innerWidth / 2, 0, window.innerWidth) - 90,
        y: clamp(point?.clientY ?? window.innerHeight / 2, 0, window.innerHeight) - 55
      };
      const card = document.createElement('div');
      card.className = 'flying-clue-card';
      card.setAttribute('aria-hidden', 'true');
      const icon = document.createElement('img');
      icon.src = this.href('assets/new/clue-letter.svg');
      icon.alt = '';
      icon.width = 44;
      icon.height = 44;
      const copy = document.createElement('div');
      copy.className = 'flying-clue-copy';
      const label = document.createElement('small');
      label.textContent = `档案摘录 · #${String(this.save.data.clues.indexOf(id) + 1).padStart(2, '0')}`;
      const title = document.createElement('strong');
      title.textContent = `《${evidenceTitle || CLUES[id].title}》`;
      copy.append(label, title);
      card.append(icon, copy);
      this.body.append(card);
      const rect = desk.getBoundingClientRect();
      const end = { x: rect.left + rect.width / 2 - 90, y: rect.top + rect.height / 2 - 55 };
      const keyframes = (target) => Array.from({ length: 101 }, (_, index) => {
        const offset = index / 100;
        const sample = sampleClueFlight(start, target, offset);
        return { offset, transform: `translate3d(${sample.x}px, ${sample.y}px, 0) rotate(${sample.rotation}deg) scale(${sample.scale})`, opacity: sample.opacity };
      });
      const flight = { card, start, end, keyframes, animation: null };
      this.clueFlights.set(id, flight);
      this.sound.paperLift();
      if (typeof card.animate !== 'function') { this.finishClueFlight(id); return; }
      flight.animation = card.animate(keyframes(end), { duration: CLUE_FLIGHT_DURATION, easing: 'linear', fill: 'forwards' });
      flight.animation.onfinish = () => this.finishClueFlight(id);
    }

    retargetClueFlights() {
      this.clueFlights?.forEach((flight) => {
        const desk = this.$('#notebook-toggle');
        const rect = desk?.getBoundingClientRect?.();
        if (!rect || !flight.animation?.effect?.setKeyframes) return;
        const end = { x: rect.left + rect.width / 2 - 90, y: rect.top + rect.height / 2 - 55 };
        flight.end = end;
        flight.animation.effect.setKeyframes(flight.keyframes(end));
      });
    }

    finishClueFlight(id) {
      const flight = this.clueFlights.get(id);
      if (!flight) return;
      if (flight.animation) flight.animation.onfinish = null;
      flight.animation?.cancel();
      flight.card.remove();
      this.clueFlights.delete(id);
      this.notebookSelection = id;
      this.renderDesk();
      this.sound.letterDrop();
      if (this.reduced.matches || document.hidden) return;
      this.notebookCatch?.cancel();
      this.badgeCatch?.cancel();
      this.notebookCatch = this.$('#notebook-toggle').animate([
        { transform: 'scale(1)', offset: 0 },
        { transform: 'scale(1.28)', offset: .35 },
        { transform: 'scale(.94)', offset: .7 },
        { transform: 'scale(1)', offset: 1 }
      ], { duration: 300, easing: 'ease-out' });
      this.badgeCatch = this.$('#notebook-count').animate([
        { transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(204, 169, 94, .8)' },
        { transform: 'scale(1.2)', boxShadow: '0 0 0 8px rgba(158, 178, 139, .45)', offset: .45 },
        { transform: 'scale(1)', boxShadow: '0 0 0 14px rgba(204, 169, 94, 0)' }
      ], { duration: 380, easing: 'ease-out' });
    }

    clearClueFlights() {
      this.clueFlights?.forEach((flight) => {
        if (flight.animation) flight.animation.onfinish = null;
        flight.animation?.cancel();
        flight.card.remove();
      });
      this.clueFlights?.clear();
      this.notebookCatch?.cancel();
      this.badgeCatch?.cancel();
    }

    searchArchive(query, origin = this.$('#archive-query')) {
      const term = String(query || '').replace(/\s+/g, '');
      const library = this.$('#archive-library');
      const records = library ? [...library.content.querySelectorAll('[data-record]')] : [];
      const record = records.find((entry) => entry.dataset.record === term) || records.find((entry) => term.length >= 2 && entry.dataset.record.includes(term));
      this.show('#archive-result');
      this.show('.archive-image-wrap', false);
      this.text('#archive-result-title', record?.querySelector('h3')?.textContent || '院内记录查询回执');
      if (!record) {
        this.text('#archive-result-copy', '暂未检索到对应记录。请使用上方公开的六个热门关键词，或向护理值班台说明想查阅的事项。');
        return;
      }
      this.text('#archive-result-copy', record.querySelector('p').textContent);
      const image = record.querySelector('img');
      if (image) {
        const visible = this.$('#archive-result-image');
        visible.src = image.getAttribute('src');
        visible.alt = image.getAttribute('alt') || record.dataset.record;
        this.show('.archive-image-wrap');
      }
      if (record.dataset.record === '1971旧址档案') this.collect('archive-1971', true, origin);
      if (record.dataset.record === '出院办理流程') this.collect('no-discharge', true, origin);
      if (record.dataset.record === '营养配餐') this.collect('nutrition-record', true, origin);
    }

    renderJournal(collect = true) {
      if (!this.$('#journal-desk')) return;
      const open = this.canWork();
      document.querySelectorAll('[data-journal-record]').forEach((button) => { button.disabled = !open; });
      this.show('#journal-locked', !open);
      this.show('#journal-copy', open);
      this.$('#journal-prev').disabled = !open || this.journalPage <= 1;
      this.$('#journal-next').disabled = !open || this.journalPage >= 5;
      this.text('#journal-page', open ? `残页 ${this.journalPage} / 5` : '交接原件 · 暂未移交');
      if (!open) return;
      const page = this.$('#journal-library')?.content.querySelector(`[data-journal-page="${this.journalPage}"]`);
      if (!page) return;
      this.text('#journal-copy', page.textContent.trim());
      if (collect) this.collect(`journal-${this.journalPage}`, false, this.$('#journal-copy'));
    }

    turnJournal(direction) {
      if (!this.canWork()) return;
      this.journalPage = clamp(this.journalPage + direction, 1, 5);
      this.renderJournal();
    }

    appendMessage(text, visitor = false, restored = false) {
      if (!restored) this.save.addMessage?.(text, visitor);
      const log = this.$('#desk-messages');
      if (!log) return;
      const message = document.createElement('p');
      message.className = `chat-message ${visitor ? 'is-visitor' : 'is-nurse'}`;
      message.textContent = `${visitor ? '你' : '王护士'}：${text}`;
      log.append(message);
      while (log.children.length > 40) log.firstElementChild.remove();
      const scroller = log.closest('.desk-body');
      if (scroller) scroller.scrollTop = scroller.scrollHeight;
    }

    nurseReply(topic) {
      const page = this.$('#nurse-library')?.content.querySelector(`[data-topic="${topic}"] p`);
      return page?.textContent.trim() || '您好，护理值班台已收到。院史、家属来信和照护公示均可在页面内查询。';
    }

    sendMessage(message) {
      if (!this.state.synchronize()) { this.refreshSharedState(); return; }
      if (this.state.ending || this.body.classList.contains('round-active')) return;
      const text = String(message).trim().slice(0, 160);
      if (!text) return;
      this.appendMessage(text, true);
      const run = this.save.data.run;
      if (!this.state.ending) run.contacts = Math.min(run.contacts + 1, 999);
      let topic = null;
      if (/锁门|0333|333|陈护士/.test(text)) topic = 'warning';
      else if (/1971|工牌|007/.test(text)) topic = 'badge';
      else if (/出院|离开/.test(text)) topic = 'discharge';
      else if (/安神|茶|食谱/.test(text)) topic = 'tea';
      else if (/椅子|13/.test(text)) topic = 'chairs';
      if (topic && !run.topics.includes(topic)) run.topics.push(topic);
      const warning = topic === 'warning' && run.topics.filter((item) => item !== 'warning').length >= 3 && !this.state.has('nurse-warning') && !this.pendingWarning;
      if (warning) this.pendingWarning = true;
      // Commit the inquiry before any reply appends/persists or awaits a timer.
      this.save.persist();
      const visitId = this.save.visitId;
      const reply = () => {
        this.save.refresh?.();
        if (this.save.visitId !== visitId || this.state.ending) {
          this.pendingWarning = false;
          this.refreshSharedState();
          return;
        }
        if (topic === 'warning' && !warning && !this.state.has('nurse-warning')) this.appendMessage('0333 的相关记录请通过正式渠道核验。您也可以先查阅院史与膳食公示。');
        else if (topic) this.appendMessage(this.nurseReply(topic));
        else this.appendMessage('您好，您可以询问出院、1971 工牌、安神饮、椅子或陈护士。护理值班台会逐项核对记录。');
        if (warning) {
          if (topic !== 'warning') this.appendMessage(this.nurseReply('warning'));
          this.pendingWarning = false;
          this.collect('nurse-warning', true, this.$('#desk-messages')?.lastElementChild);
        }
      };
      if (topic === 'badge') {
        this.appendMessage('（对方正在输入……）');
        const timer = setTimeout(() => { this.chatTimers.delete(timer); reply(); }, 2000);
        this.chatTimers.add(timer);
      } else reply();
      this.save.persist();
      this.checkEvidence();
      this.renderDesk();
    }

    checkHints() {
      if (['chat', 'forum', 'staff'].includes(this.page) || document.hidden || this.activityPausedAt != null || this.body.classList.contains('round-active') || this.state.ending) return;
      const elapsed = performance.now() - this.stageSince;
      const hints = [
        '可先查看早期家属来信，浅墨需按住片刻显影。花园灯仍可稍后查看。',
        '三封早期家属来信已取出，浅墨需按住片刻查看。核验后即可签收 02:00 首次巡视记录。',
        'B 区首次值守记录尚未完成。绿灯前进，红灯请放轻呼吸。',
        '1971 卷宗已修复；前任陈护士留下五页交接记录，值班台可以逐项核对。',
        '夜间交接请核对四路监控。最后一路画面，不宜久看。',
        '0333 的值守记录尚未签收。请回值班台继续本轮巡视。',
        '脚步声已经远去。门后的访客状态单，需要您在天亮前确认。'
      ];
      if (elapsed >= 15000 && this.hintLevel < 1) { this.text('#ticker-hint', hints[this.state.stage]); this.hintLevel = 1; }
      if (this.save.data.booked && elapsed >= 22000 && this.hintLevel < 2) {
        this.hintLevel = 2;
        this.text('#desk-whisper-copy', `王护士：${hints[this.state.stage]}`);
        this.show('#desk-whisper');
        this.$('#desk-toggle')?.classList.add('is-urgent');
        this.sound.tone(660, 0, .18, .035);
        this.sound.tone(880, .2, .25, .025);
      }
    }

    collectContract(origin = this.$('#contract-attachment')) {
      this.collect('night-contract', true, origin);
      this.notice('入职合同附件已抄入左下角随身手账，三条值守规则可随时查阅。');
    }

    checkEvidence() {
      this.setGate('#start-tutorial', true);
      this.setGate('#second-night-enter', true);
      if (this.canWork()) {
        const pages = JOURNAL_CLUES.filter((id) => this.state.has(id)).length;
        const letters = LETTERS.filter((id) => this.state.has(id)).length;
        this.text('#investigation-status', `记录核验：来信 ${letters}/6 · 前任交接残页 ${pages}/5 · 1971 卷宗${this.state.has('archive-1971') ? '已调阅' : '待调阅'}`);
      }
      if (this.page === 'night') { this.prepareNight(); this.renderEndingChoices(); }
    }

    advance(next) {
      if (!this.state.advance(next)) return false;
      this.stageSince = performance.now();
      this.hintLevel = 0;
      this.dismissNurse();
      this.renderStage();
      this.renderDesk();
      return true;
    }

    renderStage() {
      const stage = this.state.stage;
      const nurse = this.canWork();
      const ending = this.state.ending;
      const night = this.page === 'night' && !['A', 'B'].includes(ending);
      this.body.dataset.stage = String(stage);
      this.body.dataset.night = String(night);
      this.body.dataset.uncanny = String(this.save.data.clues.length >= 3);
      this.show('#cases');
      this.show('#letters-stage-hint', false);
      document.querySelectorAll('[data-second-day]').forEach((node) => { node.hidden = false; });
      this.show('#first-night-note', !ending);
      this.show('#morning-note', nurse && stage >= 3 && stage < 5);
      this.show('#observation', nurse && stage >= 4 && !ending);
      const activeRound = nurse && [2, 5].includes(stage) && !this.suspendedRound;
      const finishedRound = nurse && stage === 6 && this.round?.phase === 'complete' && !ending;
      this.show('#descent', activeRound || finishedRound);
      this.$('#descent')?.classList.toggle('is-active', activeRound || finishedRound);
      this.show('#epilogue', Boolean(ending) || nurse && (stage === 6 || this.state.canArchive));
      this.show('#patient-entry', !nurse && !ending && !this.patientRoom);
      this.show('#patient-room', !nurse && !ending && Boolean(this.patientRoom));
      const theme = this.$('meta[name="theme-color"]');
      if (theme) theme.content = night ? '#0b0f0e' : '#f7f8f5';
      this.sound.setStage(night ? 4 : 0);
      this.shifts.forEach((node) => {
        const uncanny = this.save.data.clues.length >= 3;
        node.textContent = uncanny ? node.dataset.uncanny : node.dataset.calm;
        node.classList.toggle('is-shifted', uncanny);
        if (node.dataset.clue) { node.tabIndex = 0; node.setAttribute('role', 'button'); node.setAttribute('aria-label', '抄录：' + node.textContent); }
      });
      this.text('#visitor-status', nurse ? '员工权限：已入职 · 今晚为首个夜班' : this.save.data.booked ? '试住登记：已提交 · 0333 床位已锁定' : '试住登记：未提交预约 · 0333 临时访客');
      const channels = { chat: '夜半树洞 · 匿名聊天室', forum: '青槐镇本地生活网 · 民生爆料', staff: 'MEILU-OA · 内部值班终端', home: '梅麓疗养院', care: '日常照护与营养膳食', about: '关于梅麓 · 院史与招聘', letters: '家属来信', archive: '院内档案 · 公开记录检索', night: nurse ? '新任特护 · 第一个夜班' : '0333 室 · 屏息躲避' };
      document.title = `梅麓：04:33 | ${channels[this.page] || '梅麓疗养院'}`;
      this.show('#day-two-note', false);
      this.renderPerspective();
      this.renderJournal(false);
      this.checkEvidence();
      this.renderEndingPresentation();
    }

    renderMeta() {
      this.text('#resident-count', (1204 + this.save.data.deaths).toLocaleString('en-US'));
      this.text('#ending-progress', `已解锁结局 ${this.save.data.endings.length}/4`);
      this.text('#ending-unlocks', `档案图鉴（已解锁结局 ${this.save.data.endings.length}/4） · 本机死亡记录 ${this.save.data.deaths} 次`);
      document.querySelectorAll('[data-gallery-label]').forEach((label) => { label.textContent = `档案图鉴（已解锁结局 ${this.save.data.endings.length}/4）`; });
      document.querySelectorAll('[data-gallery-ending]').forEach((entry) => {
        const unlocked = this.save.data.endings.includes(entry.dataset.galleryEnding);
        entry.classList.toggle('is-unlocked', unlocked);
        entry.setAttribute('data-unlocked', String(unlocked));
      });
      const count = this.save.data.clues.filter((id) => !this.clueFlights?.has(id)).length;
      this.text('#notebook-progress', `已收集 ${count}/${Object.keys(CLUES).length} 条关键线索`);
      this.text('#notebook-count', `${count}/${Object.keys(CLUES).length}`);
      this.renderNotebook();
      this.text('#cinema-unlocks', `已解锁结局：${this.save.data.endings.length} / 4`);
      document.querySelectorAll('[data-ending-badge]').forEach((badge) => {
        const unlocked = this.save.data.endings.includes(badge.dataset.endingBadge);
        badge.classList.toggle('is-unlocked', unlocked);
        badge.setAttribute('aria-label', `${ENDINGS[badge.dataset.endingBadge]?.title || badge.dataset.endingBadge} · ${unlocked ? '已解锁' : '未解锁'}`);
      });
    }

    renderSound(on, unavailable = false) {
      this.body.classList.toggle('sound-on', on);
      document.querySelectorAll('[data-sound-toggle]').forEach((button) => {
        button.setAttribute('aria-pressed', String(on));
        button.setAttribute('aria-label', on ? '关闭院区环境音' : '开启院区环境音');
      });
      document.querySelectorAll('[data-sound-label], .sound-text').forEach((label) => { label.textContent = on ? '关闭环境音' : '聆听院区环境'; });
      if (unavailable) this.notice('此浏览器暂不能播放合成音效，画面与全部游戏机制仍可使用。');
    }

    onScroll() {
      const range = Math.max(1, this.root.scrollHeight - innerHeight);
      const bar = this.$('.reading-progress span');
      if (bar) bar.style.transform = `scaleX(${clamp(scrollY / range)})`;
    }

    openCamera(id) {
      if (!this.canWork() || this.state.stage !== 4 || ![1, 2, 3, 4].includes(id)) return;
      if (this.qte && id !== 4) this.resolveQte(true);
      this.activeCamera = id;
      this.state.cameras.add(id);
      const figure = this.$(`.cam-${id}`);
      this.$('#camera-image').src = figure.querySelector('img').src;
      this.$('#camera-image').alt = figure.querySelector('img').alt;
      this.text('#camera-title', `CAM 0${id} / ${['一楼走廊', '三号房', '三号房门', '三号房门旁'][id - 1]}`);
      this.text('#camera-description', ['04:29 · 一楼走廊无人。门灯正常。', '04:31 · 三号房登记 0 人。空床却有两处凹陷。请勿开门。', '04:32 · 一名白大褂站在门外。今晚排班表上没有这个人。', '04:33 · 你正在被看着。立刻切换其他摄像头，或关闭这幅画面。'][id - 1]);
      this.show('#camera-view');
      this.$('#camera-view').scrollIntoView({ behavior: 'instant', block: 'start' });
      this.$('#camera-close').focus({ preventScroll: true });
      document.querySelectorAll('.cam').forEach((cam, index) => {
        cam.classList.toggle('is-checked', this.state.cameras.has(index + 1));
        cam.classList.toggle('is-active', index + 1 === id);
        cam.querySelector('.cam-open').setAttribute('aria-pressed', String(index + 1 === id));
      });
      if (id === 4 && !this.state.qteResolved && !this.qte) this.startQte();
      this.updateCameras();
    }

    startQte() {
      if (!this.canWork() || this.state.stage !== 4) return;
      const token = this.nightToken();
      this.show('#camera-qte');
      this.body.classList.add('qte-on');
      this.qte = { deadline: performance.now() + 2500, remaining: 2500, timer: null };
      this.sound.alarm();
      const tick = () => {
        if (!this.tokenValid(token) || !this.qte || this.qte.paused || document.hidden) return;
        const remaining = Math.max(0, this.qte.deadline - performance.now());
        this.text('#qte-countdown', (remaining / 1000).toFixed(1));
        if (remaining <= 0) this.resolveQte(false);
      };
      tick();
      this.qte.timer = setInterval(tick, 50);
    }

    resolveQte(success) {
      if (!this.canWork() || !this.qte) return;
      success = Boolean(success && (this.qte.paused ? this.qte.remaining > 0 : performance.now() < this.qte.deadline));
      clearInterval(this.qte.timer);
      this.qte = null;
      this.state.qteResolved = true;
      this.state.hardRound = !success;
      this.body.classList.remove('qte-on');
      this.show('#camera-qte', false);
      this.state.checkpoint();
      if (!success) {
        this.text('#camera-description', '画面自动断开。他记住了你的值班工牌；本次走廊巡房将有五次红灯，松手时间更短。');
        this.sound.impact();
      } else this.notice('你及时避开了他的视线。返回 0333 前，核对其余监控。');
      this.updateCameras();
    }

    closeCamera() {
      if (this.qte) this.resolveQte(true);
      this.activeCamera = null;
      this.show('#camera-view', false);
      document.querySelectorAll('.cam').forEach((cam) => {
        cam.classList.remove('is-active');
        cam.querySelector('.cam-open').setAttribute('aria-pressed', 'false');
      });
    }

    updateCameras(persist = true) {
      if (!this.$('#start-round')) return;
      const ready = this.canWork() && this.state.cameras.size === 4 && this.state.qteResolved;
      this.text('#camera-status', `已检查 ${this.state.cameras.size}/4 路监控${ready ? this.state.hardRound ? ' · 视线暴露：高难度查房（五轮红灯）' : ' · 视线已避开：常规查房（三轮红灯）' : ' · 请逐一打开并核对画面'}`);
      this.$('#start-round').disabled = !ready;
      if (ready) this.collect('monitor-record', true, this.$('#camera-close'));
      document.querySelectorAll('[data-camera]').forEach((button) => button.closest('.cam')?.classList.toggle('is-checked', this.state.cameras.has(Number(button.dataset.camera))));
      if (persist) this.state.checkpoint();
    }

    isRoundActive() { return this.canWork() && [2, 5].includes(this.state.stage) && this.round && !this.round.paused && ['safe', 'warning', 'red'].includes(this.round.phase); }

    isolateRound(active, except = 'descent') {
      document.querySelectorAll('#main > *, .masthead, .utility, .desk, .notebook-dock').forEach((node) => {
        if (node.id !== except) node.inert = active;
      });
      document.querySelectorAll('.tools button:not([data-open-gallery]), .tools a').forEach((node) => { node.inert = active; });
    }

    startRound(retry = false) {
      if (!this.canWork()) return false;
      if (!this.state.synchronize()) { this.refreshSharedState(); return; }
      if (this.state.stage === 0 && this.state.firstNightReady) this.advance(1);
      if (this.page && this.page !== 'night') {
        this.scrollTo(this.state.stage <= 2 ? '#first-night-note' : '#observation');
        return;
      }
      if (this.state.stage === 1 && !this.advance(2)) return;
      if (this.state.stage === 4 && !this.advance(5)) return;
      if (![2, 5].includes(this.state.stage)) return;
      this.suspendedRound = false;
      this.roundVisitId = this.save.visitId;
      const token = this.nightToken();
      this.renderStage();
      this.closeDesk();
      this.closeCamera();
      this.cancelHolds();
      clearTimeout(this.noticeTimer);
      this.show('#game-notice', false);
      clearTimeout(this.jumpTimer);
      clearTimeout(this.frame);
      this.keys.clear();
      this.pointerHeld = false;
      this.holdPointerId = null;
      this.pointerPosition = null;
      this.body.classList.remove('has-died', 'caught-on', 'jump-flash', 'hesitate-on', 'round-paused');
      this.body.classList.add('round-active');
      this.isolateRound(true);
      this.show('#retry-panel', false);
      this.show('#round-hold');
      this.show('#round-pause');
      this.show('#round-exit');
      this.show('#round-resume', false);
      this.show('#round-complete-continue', false);
      this.round = new RoundEngine({
        hard: this.state.hardRound,
        tutorial: this.state.stage === 2,
        onPhase: (phase) => { if (this.tokenValid(token)) this.roundPhase(phase); },
        onDeath: (reason) => { if (this.tokenValid(token)) this.die(reason); },
        onComplete: () => { if (this.tokenValid(token)) this.completeRound(); },
        onHesitate: () => {
          this.body.classList.add('hesitate-on');
          this.text('#round-status', '你没有继续往下滚。他敲门了。绿灯仍亮，继续缓慢前进。');
          this.sound.footstep(0);
        }
      });
      this.round.start(performance.now());
      this.renderRound();
      this.$('#descent').focus({ preventScroll: true });
      this.sound.resume();
      const tick = () => {
        if (!this.tokenValid(token) || !this.round || ![2, 5].includes(this.state.stage)) return;
        this.round.update(performance.now());
        this.renderRound();
        if (['safe', 'warning', 'red'].includes(this.round.phase)) this.frame = setTimeout(tick, 33);
      };
      // Keep the rules clock independent of the browser's animation-frame budget.
      this.frame = setTimeout(tick, 33);
    }

    roundPhase(phase) {
      this.$('#descent').dataset.phase = phase;
      this.body.classList.remove('hesitate-on');
      if (phase === 'safe') {
        this.text('#round-status', '绿灯 · 缓慢滚动，或按住空格 / ↓ / 下方按钮前进。停下超过 3 秒，他会敲门。');
        this.text('.hud-instruction', '绿灯前进 · 红灯松手');
      } else if (phase === 'warning') {
        this.text('#round-status', '红灯即将亮起 — 立刻松手，不要动！');
        this.text('.hud-instruction', '松开按键与触屏，停止滚动');
        this.sound.alarm();
      } else if (phase === 'red') {
        this.text('#round-status', '红灯查房 · 保持静止，等他走开。');
        this.text('.hud-instruction', '不要滚动、按键或大幅移动鼠标');
        this.sound.footstep(this.round?.checks % 2 ? 1 : -1);
      }
    }

    renderRound() {
      if (!this.round) return;
      const percent = Math.min(100, Math.floor(this.round.progress * 100));
      this.$('#breath-meter')?.setAttribute('aria-valuenow', String(percent));
      this.$('#breath-fill').style.width = `${percent}%`;
      this.text('#breath-value', `${percent}%`);
      this.text('.hud-time', `${this.round.tutorial ? '02:00' : '04:33'}:${String(Math.floor(this.round.progress * 59)).padStart(2, '0')}`);
      this.text('.hud-count', `已避开 ${this.round.checks}/${this.round.thresholds.length} 次查房`);
      this.root.style.setProperty('--descent', this.round.progress.toFixed(3));
      this.root.style.setProperty('--surgeon-near', this.round.progress.toFixed(3));
    }

    pauseRound() {
      if (!this.isRoundActive()) return;
      this.round.pause(performance.now());
      this.keys.clear();
      this.pointerHeld = false;
      this.holdPointerId = null;
      this.pointerPosition = null;
      this.$('#round-hold')?.classList.remove('is-held');
      this.body.classList.add('round-paused');
      this.show('#round-hold', false);
      this.show('#round-pause', false);
      this.show('#round-resume');
      this.text('#round-status', '值守已暂停，计时和查房均已冻结。继续后请先确认灯色。');
      this.sound.suspend();
      this.$('#round-resume').focus({ preventScroll: true });
    }

    resumeRound() {
      if (!this.round?.paused) return;
      this.pointerPosition = null;
      this.round.resume(performance.now());
      this.body.classList.remove('round-paused');
      this.show('#round-hold');
      this.show('#round-pause');
      this.show('#round-resume', false);
      this.roundPhase(this.round.phase);
      this.sound.resume();
      this.$('#descent').focus({ preventScroll: true });
    }

    die(reason) {
      if (!this.canWork() || this.round?.phase !== 'dead') return false;
      this.save.die();
      this.sound.impact();
      this.isolateRound(false);
      this.text('#death-reason', reason);
      return this.chooseEnding('H');
    }

    leaveRound() {
      this.isolateRound(false);
      this.body.classList.remove('round-active', 'has-died', 'caught-on', 'jump-flash');
      this.suspendedRound = true;
      this.show('#retry-panel', false);
      this.show('#descent', false);
      this.$('#descent')?.classList.remove('is-active');
      this.renderStage();
      this.scrollTo(this.state.stage === 2 ? '#first-night-note' : '#observation');
      if (this.save.data.booked) this.openDesk();
      this.renderDesk();
    }

    completeRound() {
      if (!this.canWork()) return false;
      const stage = this.state.stage;
      if (this.round?.phase !== 'complete' || !this.state.synchronize() || this.state.stage !== stage || this.roundVisitId !== undefined && this.roundVisitId !== this.save.visitId) { this.refreshSharedState(); return; }
      if (![2, 5].includes(stage)) return;
      const tutorial = stage === 2;
      this.isolateRound(false);
      this.body.classList.remove('round-active', 'round-paused', 'hesitate-on');
      this.keys.clear();
      this.pointerHeld = false;
      this.holdPointerId = null;
      this.suspendedRound = false;
      if (tutorial) {
        this.save.data.run.tutorialComplete = true;
        this.advance(3);
        this.show('#descent', false);
        this.$('#descent')?.classList.remove('is-active');
        this.renderJournal();
        this.tutorialMode = false;
        this.notice('02:00 岗前熟悉已完成。值班室抽屉留有前任陈小雨的五页日志，请在 04:33 正式巡房前核对。');
        this.scrollTo('#morning-note');
        this.$('#morning-note')?.setAttribute('tabindex', '-1');
        this.$('#morning-note')?.focus({ preventScroll: true });
        if (this.page === 'night') {
          this.show('#night-entry');
          this.show('#night-return');
          this.show('#night-begin', false);
          this.text('#night-access-status', '02:00 岗前熟悉已完成，仍是你上岗的第一夜。核对前任日志与四路监控，再执行 04:33 巡房。');
          this.scrollTo('#night-entry');
        }
        this.sound.doorLatch();
        return;
      }
      this.save.data.run.finalComplete = true;
      this.advance(6);
      this.body.classList.add('round-complete');
      this.show('#descent');
      this.$('#descent')?.classList.add('is-active');
      ['#round-hold', '#round-pause', '#round-resume', '#round-exit'].forEach((selector) => this.show(selector, false));
      this.show('#round-complete-continue');
      this.$('.allclear')?.removeAttribute('aria-hidden');
      this.text('#round-status', '巡房结束。一切正常。');
      this.text('.hud-instruction', '脚步声已远去 · 天亮前，推开房门');
      this.renderRound();
      this.renderEndingChoices();
      this.text('#round-complete-continue', '返回 B 区值班室 · 整理交接档案');
      this.text('.hud-instruction', '本次走廊巡房完成 · 继续核对前任滞留真相');
      this.sound.doorLatch();
      this.$('#descent').scrollIntoView({ behavior: 'instant', block: 'start' });
      this.$('#round-complete-continue').focus({ preventScroll: true });
    }

    dismissNurse() {
      clearTimeout(this.nurseTimer);
      this.show('#desk-whisper', false);
      this.$('#desk-toggle')?.classList.remove('is-urgent');
    }

    enterEpilogue() {
      if (this.state.stage !== 6) return;
      this.$('#descent')?.classList.remove('is-active');
      this.show('#descent', false);
      this.dismissNurse();
      this.closeDesk();
      this.renderEndingChoices();
      this.scrollTo('#epilogue');
      this.$('#epilogue').focus({ preventScroll: true });
    }

    renderEndingChoices() {
      if (!this.$('#ending-choice-group')) return;
      const nurse = this.canWork();
      this.text('#ending-registration', nurse ? '新任夜班特护 · 顶替陈小雨原 B 区值班岗' : this.save.data.booked ? '已提交试住预约，留院归档' : '未预约的临时试住访客');
      this.text('#ending-clues', `${this.state.endingClueCount} / ${ENDING_CLUES.length} 条`);
      this.show('.ending-choice-a', false); this.show('.ending-choice-b', false);
      this.show('.ending-choice-c', nurse && !this.state.ending);
      this.show('#ending-choice-group', nurse && !this.state.ending);
      const button = this.$('#archive-trigger');
      if (button) {
        const ready = nurse && this.state.canArchive && !this.state.ending;
        button.disabled = false; button.setAttribute('aria-disabled', String(!ready));
        button.classList.toggle('is-locked', !ready); button.classList.toggle('is-unlocked', ready); button.classList.toggle('is-mutated', ready);
        this.text('#ending-c-note', ready ? '18 条线索已闭合。点击发光的手术刀，揭开 1971 原始病历。' : `共享手账还缺 ${ENDING_CLUES.length - this.state.endingClueCount} 条线索，可切换视角继续收集。`);
      }
      if (!this.state.ending) this.text('#ending-requirement', nurse ? '这是新任特护的交接台。集齐全部线索后可解密手术刀档案；试住预约不限制职工调查。' : '你的结局由 0333 室内躲避与预约记录决定。');
      this.renderMeta();
    }

    chooseEnding(id) {
      if (!this.state.choose(id)) {
        this.refreshSharedState();
        if (id === 'C') this.notice( `档案尚未解密：已掌握 ${this.state.endingClueCount}/${ENDING_CLUES.length} 条线索，请按状态单补查。`);
        return false;
      }
      this.generation = (this.generation || 0) + 1;
      clearTimeout(this.patientFrame); clearTimeout(this.frame);
      this.patientRoom?.stop(); this.isolateRound(false);
      this.body.classList.remove('round-complete', 'round-active', 'patient-active');
      this.renderStage();
      this.closeDesk();
      this.dismissNurse();
      this.show('#ending-choice-group', false);
      this.show('#round-complete-continue', false);
      this.body.dataset.ending = id;
      this.renderMeta();
      this.renderDesk();
      this.startCinema(id);
      return true;
    }

    startCinema(id) {
      this.cancelCinema();
      const ending = ENDINGS[id];
      if (!ending) return;
      this.cinemaFinished = false;
      const dialog = this.$('#ending-cinema');
      dialog.dataset.ending = id;
      dialog.style.setProperty('--cinema-progress', '0');
      dialog.classList.remove('is-complete');
      dialog.classList.add('is-playing');
      this.text('#cinema-heading', ending.title);
      this.text('#cinema-result-title', ending.title);
      this.text('#cinema-result-copy', ending.copy);
      this.text('#cinema-announcement', '结局演出开始。可随时跳过，查看完整字幕与结局卡片。');
      this.show('#cinema-card', false);
      this.show('#cinema-skip');
      this.show('#cinema-archive', false);
      this.show('#cinema-relay', false);
      this.show('#ending-relay', false);
      const lines = this.$('#cinema-lines');
      lines.replaceChildren();
      const paragraphs = ending.lines.map(() => {
        const paragraph = document.createElement('p');
        paragraph.className = 'cinema-line';
        lines.append(paragraph);
        return paragraph;
      });
      this.body.classList.add('cinema-open');
      if (!dialog.open) dialog.showModal();
      this.$('#cinema-skip').focus({ preventScroll: true });
      dialog.scrollTop = 0;
      this.sound.startEnding(id);
      this.cinema = new EndingSequence({
        lines: ending.lines,
        reduced: this.reduced.matches,
        isHidden: () => document.hidden,
        onLine: (index, text, complete) => {
          paragraphs[index].textContent = text;
          paragraphs[index].classList.add('is-visible');
          paragraphs[index].classList.toggle('is-current', !complete);
          const progress = (index + text.length / ending.lines[index].length) / ending.lines.length;
          dialog.style.setProperty('--cinema-progress', progress.toFixed(3));
          if (complete) this.text('#cinema-announcement', text);
        },
        onComplete: () => this.finishCinema()
      });
      this.cinema.start();
    }

    finishCinema() {
      if (this.cinemaFinished || this.state.stage !== 6) return;
      this.cinemaFinished = true;
      const id = this.state.ending;
      const ending = ENDINGS[id];
      this.$('#ending-cinema')?.classList.remove('is-playing');
      this.$('#ending-cinema')?.classList.add('is-complete');
      this.$('#ending-cinema').style.setProperty('--cinema-progress', '1');
      this.sound.settleEnding();
      this.show('#cinema-skip', false);
      this.show('#cinema-card');
      this.show('#cinema-archive', id === 'C');
      this.show('#new-visit');
      this.text('#ending-title', ending.title);
      this.text('#ending-copy', ending.copy);
      this.text('#ending-requirement', '本轮结局已归档。重新进入院区会重置本轮登记与线索，保留累计死亡数和结局徽章。');
      this.renderEndingPresentation();
      this.renderMeta();
      this.renderRelay?.();
      this.text('#cinema-announcement', `${ending.title}。已解锁结局：${this.save.data.endings.length} / 4。${this.role === 'patient' ? 'B 区值班室的陈念接过了这份记录，可以接续她的夜班调查。' : '可以返回院区或保留记忆开始二周目。'}`);
      (this.$('#cinema-relay:not([hidden]) [data-relay-nurse]') || this.$('#cinema-return')).focus({ preventScroll: true });
      this.$('#cinema-card').scrollIntoView({ behavior: this.reduced.matches ? 'instant' : 'smooth', block: 'nearest' });
    }

    renderEndingPresentation() {
      const id = this.state.ending;
      const previous = this.body.dataset.ending;
      if (previous && previous !== id) {
        this.entrance?.forEach(([selector, html]) => { const node = this.$(selector); if (node) node.innerHTML = html; });
        this.identity?.forEach(([node, html]) => { node.innerHTML = html; });
        document.querySelectorAll('.intake-trigger').forEach((button) => { button.hidden = false; });
      }
      this.body.classList.toggle('permanent-stay', id === 'A');
      this.body.classList.toggle('ending-day', id === 'A' || id === 'B');
      this.renderRelay?.();
      if (!id) { delete this.body.dataset.ending; return; }
      this.body.dataset.ending = id;
      const ending = ENDINGS[id];
      this.text('#ending-title', ending.title);
      this.text('#ending-copy', ending.copy);
      this.show('#new-visit');
      if (id === 'A') {
        if (this.$('#hero-title')) this.$('#hero-title').innerHTML = '把日子，<br>永远留在这里。';
        this.text('.hero-lede', '0333 号房已为你保留。花园里的第十三把椅子，从今天起有了名字。入住期限：1998 — FOREVER。');
        this.text('.hero-card small', '你的探访记录，已转为长期入住');
        document.querySelectorAll('.intake-trigger').forEach((button) => { button.hidden = true; });
        this.text('.head-phone', '0333');
        this.text('.head-phone', '院内照护专线 · 0333');
      }
      if (id !== 'C') {
        this.body.dataset.night = 'false';
        this.sound.setStage(0);
        const theme = this.$('meta[name="theme-color"]');
        if (theme) theme.content = '#f7f8f5';
      }
      if (!this.cinema && this.sound.endingId !== id) {
        this.sound.startEnding?.(id);
        this.sound.settleEnding?.();
      }
      document.title = `梅麓：04:33 | ${ending.title.replace(/^结局 [ABC] · /, '')}`;
    }

    downloadCaseFile() {
      if (!this.canWork() || !this.save.data.endings.includes('C') || this.state.ending !== 'C') return false;
      const archive = this.$('#archive-dialog');
      const body = [...archive.querySelectorAll('h2, h3, p')].map((node) => node.textContent).join('\r\n\r\n');
      const url = URL.createObjectURL(new Blob(['\ufeff', '原省立第三外科疗养所 · 1971 / 007\r\n房号：0333 · 访客：你\r\n\r\n', body], { type: 'text/plain;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url; link.download = '1971_007_残缺病历.txt';
      this.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    }

    cancelCinema() {
      this.cinema?.cancel();
      this.cinema = null;
      this.cinemaFinished = false;
      this.sound.stopEnding();
      const dialog = this.$('#ending-cinema');
      if (dialog?.open) dialog.close();
      this.body.classList.remove('cinema-open');
    }

    closeCinema() {
      if (!this.cinemaFinished) return;
      const id = this.state.ending;
      this.cancelCinema();
      this.renderEndingPresentation();
      if (id === 'A' && this.page && this.page !== 'home') {
        window.location.assign(this.href('index.html'));
        return;
      }
      this.scrollTo(id === 'A' ? '#main' : '#epilogue');
      const target = this.$(id === 'A' ? '#hero-title' : '#epilogue') || this.$('#epilogue');
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    }

    renderNotebook(filed = this.save.data.clues.filter((id) => !this.clueFlights?.has(id))) {
      const list = this.$('#notebook-index');
      if (!list) return;
      if (!filed.includes(this.notebookSelection)) this.notebookSelection = filed.at(-1) || null;
      const signature = `${filed.join(',')}|${this.notebookSelection}|${(this.save.data.run.evidence || []).join(',')}|${JSON.stringify(this.save.data.clueSources)}`;
      if (this.notebookSignature === signature) return;
      this.notebookSignature = signature;
      list.replaceChildren();
      filed.forEach((id, index) => {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = `${String(index + 1).padStart(2, '0')} / ${CLUES[id].title}`;
        button.setAttribute('aria-current', String(id === this.notebookSelection));
        button.setAttribute('aria-controls', 'notebook-entry');
        button.addEventListener('click', () => { this.notebookSelection = id; this.renderNotebook(); });
        item.append(button);
        list.append(item);
      });
      const clue = CLUES[this.notebookSelection];
      this.text('#notebook-page', clue ? `摘录 ${String(filed.indexOf(this.notebookSelection) + 1).padStart(2, '0')} / 私人留存` : '来访第一页 / 仅自己可见');
      const origins = this.save.data.clueSources?.[this.notebookSelection] || (clue ? [this.notebookSelection.startsWith('journal-') ? 'nurse' : 'patient'] : []);
      this.text('#notebook-origin', origins.map((role) => role === 'nurse' ? '[夜班值守]' : '[访客见闻]').join(' '));
      this.text('#notebook-title', clue?.title || '把不对劲的地方，先记下来。');
      const supplements = (this.save.data.run.evidence || []).map((id) => EVIDENCE[id]).filter((item) => item?.clue === this.notebookSelection);
      this.text('#notebook-excerpt', clue ? [clue.text, ...supplements.map((item) => `【${item.title}】\n${item.text}`)].join('\n\n') : '手账还是空白的。花园、档案室与家属来信里，也许有值得留意的细节。');
      this.text('#notebook-annotation', clue ? NOTEBOOK_NOTES[this.notebookSelection] : '我的批注：先亲眼看看。这里的记录不会发送给护理值班台。');
      this.show('#notebook-empty', !clue);
      const rules = this.$('#notebook-rules');
      rules.replaceChildren();
      (clue?.rules || []).forEach((text) => { const item = document.createElement('li'); item.textContent = text; rules.append(item); });
    }

    setNotebookCollapsed(collapsed, persist = true) {
      this.notebookCollapsed = collapsed;
      this.$('#notebook-dock')?.setAttribute('data-collapsed', String(collapsed));
      this.show('#notebook-toggle-label', !collapsed);
      const button = this.$('#notebook-size-toggle');
      button?.setAttribute('aria-expanded', String(!collapsed));
      button?.setAttribute('aria-label', collapsed ? '展开手账按钮' : '缩小手账按钮');
      this.text('#notebook-size-toggle span', collapsed ? '>' : '<');
      if (persist) {
        try { window.localStorage.setItem(NOTEBOOK_DOCK_KEY, String(collapsed)); }
        catch { /* keep the current page usable when storage is blocked */ }
      }
      if (this.clueFlights?.size) this.retargetClueFlights();
    }

    syncNotebookDock() {
      if (!this.$?.('#notebook-dock')) return;
      let collapsed = this.notebookCollapsed ?? true;
      try { collapsed = window.localStorage.getItem(NOTEBOOK_DOCK_KEY) !== 'false'; }
      catch { /* retain the local choice when storage is blocked */ }
      this.setNotebookCollapsed(collapsed, false);
    }

    openNotebook() {
      const dialog = this.$('#visitor-notebook');
      if (!dialog) return;
      this.refreshSharedState();
      if (this.isRoundActive()) this.pauseRound();
      this.pausePatientRoom();
      this.closeDesk();
      this.renderNotebook();
      if (!dialog.open) dialog.showModal();
      this.$('#notebook-toggle')?.setAttribute('aria-expanded', 'true');
    }

    closeNotebook() {
      this.$('#visitor-notebook')?.close();
    }

    renderDesk() {
      const choices = this.$('#desk-choices');
      if (!choices) return;
      choices.replaceChildren();
      const nurse = this.canWork();
      this.text('#desk-greeting', nurse ? '王护士 · 新任特护交接通讯' : '王护士 · 0333 试住访客通讯');
      this.text('#desk-answer', nurse ? '陈念，今晚是你接替陈小雨空缺的第一个夜班。日志原件在值班室抽屉。别让院方发现你就是她的妹妹。' : '你将在 B 区 0333 室短期试住。夜间请留在房间，04:33 门外有巡视，听清脚步后再行动。');
      const link = (label, path) => {
        const anchor = document.createElement('a'); anchor.textContent = label;
        anchor.href = this.href(this.rolePath(path)); anchor.target = '_blank'; anchor.rel = 'noopener'; choices.append(anchor);
      };
      link('查询院内公开记录', 'pages/archive.html#search-archive');
      link('阅读家属来信', 'pages/letters.html');
      if (nurse) { link('查阅前任交接日志', 'pages/about.html#journal-desk'); link('进入 B 区夜班', 'pages/night.html'); }
      else { link('进入 0333 室内夜间', 'pages/night.html'); link('临床招聘 · 了解职工视角', 'pages/about.html#night-job'); }
      this.renderMeta();
    }

    openDesk() {
      if (!this.$('#desk-panel')) return;
      if (this.$('#visitor-notebook')?.open) this.closeNotebook();
      if (this.state.stage >= 4) this.dismissNurse();
      this.show('#desk-panel');
      this.$('#desk-toggle')?.setAttribute('aria-expanded', 'true');
    }

    toggleDesk() { if (this.$('#desk-panel')?.hidden) this.openDesk(); else this.closeDesk(); }
    closeDesk(focus = false) {
      this.show('#desk-panel', false);
      this.$('#desk-toggle')?.setAttribute('aria-expanded', 'false');
      if (focus) this.$('#desk-toggle')?.focus({ preventScroll: true });
    }

    pauseActivity() {
      const now = performance.now();
      this.pausePatientRoom();
      if (this.activityPausedAt == null) this.activityPausedAt = now;
      this.clearClueFlights();
      this.renderDesk();
      this.cancelHolds();
      if (this.qte && !this.qte.paused) {
        this.qte.remaining = Math.max(0, this.qte.deadline - now);
        this.qte.paused = true;
      }
      this.pauseRound();
      this.sound.suspend();
    }

    resumeActivity() {
      if (document.hidden || document.hasFocus && !document.hasFocus()) return;
      const now = performance.now();
      if (this.activityPausedAt != null) {
        this.stageSince += Math.max(0, now - this.activityPausedAt);
        this.activityPausedAt = null;
      }
      if (this.qte?.paused) {
        this.qte.deadline = now + this.qte.remaining;
        this.qte.paused = false;
      }
      // Shared ownership is the only playback entry point after focus returns.
      this.syncAudioPreference();
    }

    startSystemEffects() {
      this.baseTitle = document.title;
      const bar = this.$('#visitor-status')?.parentElement;
      if (bar && !this.$('[data-local-clock]')) {
        const clock = document.createElement('time');
        clock.dataset.localClock = '';
        clock.setAttribute('aria-label', '院区本地时钟');
        bar.append(clock);
      }
      this.updateSystemClock();
      this.clockTimer = window.setInterval(() => this.updateSystemClock(), 250);
      this.$('#sms-dismiss')?.addEventListener('click', () => this.show('#system-sms', false));
    }

    updateSystemClock() {
      const now = new Date();
      const finalNight = this.page === 'night' && this.state.stage >= 4;
      if (finalNight && this.clockRewindAt == null) { this.clockRewindAt = performance.now(); this.clockOrigin = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds(); }
      if (!finalNight) this.clockRewindAt = null;
      const progress = finalNight ? clamp((performance.now() - this.clockRewindAt) / 2000) : 0;
      const seconds = finalNight ? Math.floor(this.clockOrigin + (4 * 3600 + 33 * 60 - this.clockOrigin) * progress) : now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
      const text = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((n) => String(n).padStart(2, '0')).join(':');
      document.querySelectorAll('[data-local-clock]').forEach((clock) => { clock.textContent = text; clock.dateTime = now.toISOString(); });
    }

    showBookingSMS() {
      this.show('#system-sms');
      clearTimeout(this.smsTimer);
      this.smsTimer = setTimeout(() => this.show('#system-sms', false), 12000);
    }

    onVisibility() {
      if (document.hidden) {
        this.baseTitle = document.title;
        if (this.save.data.clues.length >= 3) document.title = this.save.data.clues.length % 2 ? '别切走，007 看到你了' : '0333 室的门开着';
        this.pauseActivity();
      } else {
        if (this.baseTitle) document.title = this.baseTitle;
        this.resumeActivity();
      }
    }

    safeExit() {
      this.stopNightActivity();
      this.cancelCinema();
      this.dismissNurse();
      clearTimeout(this.frame);
      clearTimeout(this.jumpTimer);
      if (this.qte) clearInterval(this.qte.timer);
      this.cancelHolds();
      this.sound.suspend();
      // Leave the scene; keep the run's evidence and booking intact.
      window.location.replace(this.page ? this.href('../../index.html') : '../../index.html');
    }

    setGate(selector, ready) {
      const link = this.$(selector);
      if (!link) return;
      link.disabled = !ready;
      link.setAttribute('aria-disabled', String(!ready));
      link.classList.toggle('is-locked', !ready);
    }

    restoreMessages() {
      const log = this.$('#desk-messages');
      if (!log) return;
      log.replaceChildren();
      (this.save.data.messages || []).forEach((message) => this.appendMessage(message.text, message.visitor, true));
      this.messageSignature = JSON.stringify(this.save.data.messages || []);
    }

    bindSharedState() {
      const refresh = () => { this.refreshSharedState(); this.syncNotebookDock(); };
      window.addEventListener('storage', (event) => {
        if (event.key === NOTEBOOK_DOCK_KEY) this.syncNotebookDock();
        if (event.key === AUDIO_KEY || event.key === null) { this.audioPreference = readAudioPreference(); this.syncAudioPreference(); }
        else if (event.key === AUDIO_OWNER_KEY) {
          try {
            // Delayed events can describe an owner that has already lost control.
            if (window.localStorage.getItem(AUDIO_OWNER_KEY) !== this.audioOwner) this.sound.suspend();
          } catch { /* current page remains usable when storage is blocked */ }
        }
        if (!event.key || event.key.startsWith(SaveManager.KEY)) refresh();
      });
      window.addEventListener('focus', () => { refresh(); this.resumeActivity(); });
      window.addEventListener('pageshow', () => { refresh(); this.resumeActivity(); });
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) refresh();
        this.syncAudioPreference();
      });
      const unlock = () => { if (this.audioPreference.enabled) this.syncAudioPreference(true); };
      document.addEventListener('pointerdown', unlock, { passive: true });
      document.addEventListener('keydown', unlock);
    }

    refreshSharedState() {
      const result = this.save.refresh?.() || { changed: false, reset: false };
      const reset = result.reset || this.sharedVisitId !== undefined && this.sharedVisitId !== this.save.visitId;
      const signature = JSON.stringify(this.save.data);
      if (!reset && !result.changed && signature === this.sharedSignature) return;
      const oldStage = this.state.stage;
      const currentEnding = this.role === 'patient' ? this.save.data.patientRun.ending : this.save.data.run.ending;
      const endingChanged = currentEnding !== this.state.ending;
      if (reset || (this.canWork() && this.save.data.run.stage !== oldStage)) {
        this.stageSince = performance.now();
        this.hintLevel = 0;
        this.dismissNurse();
      }
      if (reset || (this.canWork() && this.save.data.run.stage !== oldStage) || endingChanged) {
        this.cancelHolds();
        this.pauseRound();
        clearTimeout(this.frame);
        this.round = null;
        this.isolateRound(false);
        this.body.classList.remove('round-active', 'round-complete', 'round-paused', 'has-died', 'caught-on', 'jump-flash');
        if (this.qte) clearInterval(this.qte.timer);
        this.qte = null;
        this.clearClueFlights();
        this.show('#camera-qte', false);
        this.show('#camera-view', false);
        this.body.classList.remove('qte-on', 'hesitate-on');
        this.activeCamera = null;
      }
      if (reset || endingChanged) { this.stopNightActivity(); if (reset) this.role = 'patient'; }
      if (reset || currentEnding) {
        this.chatTimers?.forEach((timer) => clearTimeout(timer));
        this.chatTimers?.clear();
        this.pendingWarning = false;
      }
      if (reset) {
        this.dismissNurse();
        clearTimeout(this.noticeTimer);
        clearTimeout(this.jumpTimer);
        this.show('#game-notice', false);
        this.show('#archive-result', false);
        this.show('#new-visit', false);
        document.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close());
        document.querySelectorAll('[data-letter-card]').forEach((card) => {
          card.classList.remove('revealed');
          card.querySelector('.case-hidden')?.setAttribute('aria-hidden', 'true');
          const button = card.querySelector('[data-letter]');
          button.textContent = '长按 1.2 秒，显影夹层';
          button.setAttribute('aria-pressed', 'false');
        });
        this.lit = false;
        this.$('#theatre-plate')?.classList.remove('lit', 'lamp-fault');
        this.$('#theatre-lamp')?.setAttribute('aria-pressed', 'false');
        this.text('#theatre-lamp span:not(.dot)', '打开花园灯');
        this.journalPage = 1;
      }
      this.state = new GameState(this.save, this.role);
      if (!this.round) this.suspendedRound = [2, 5].includes(this.state.stage);
      this.restoreClues();
      this.renderStage();
      this.renderDesk();
      const messages = JSON.stringify(this.save.data.messages || []);
      if (messages !== this.messageSignature) this.restoreMessages();
      if (this.qte && this.state.qteResolved) {
        clearInterval(this.qte.timer);
        this.qte = null;
        this.body.classList.remove('qte-on');
        this.show('#camera-qte', false);
      }
      if (this.page === 'night') {
        this.prepareNight();
        this.updateCameras(false);
        if (endingChanged && this.state.ending) this.startCinema(this.state.ending);
      }
      this.sharedVisitId = this.save.visitId;
      this.sharedSignature = JSON.stringify(this.save.data);
    }

    prepareNight() {
      if (this.page !== 'night') return;
      const nurse = this.canWork();
      if (!nurse) {
        this.show('#night-entry', false); this.show('#observation', false); this.show('#descent', false);
        this.show('#journal-drawer', false); this.show('#journal-desk', false);
        this.show('#patient-entry', !this.state.ending && !this.patientRoom);
        this.text('#patient-access-status', this.requestedRole === 'nurse' && !this.save.data.enrolled ? '尚未核验交接凭据。留意 0333 门缝，或显影 LETTER 207 后回聊天室；当前仍是林默视角。' : '你已被安排在 B 区 0333 室内。04:33 门外有人巡视，安全时检查物品，红灯时按住屏息并保持静止。');
        this.text('#patient-begin', this.save.data.patientRun.survived ? '恢复 0333 记录 · 推门离开' : this.patientRoom?.paused ? '继续 0333 室内躲避' : '进入 0333 室 · 开始试住夜间');
        this.text('#page-title', '0333 室 · 访客试住夜间');
        this.text('.page-heading .page-lede', '林默为寻找赴梅麓免费试住后失联的 @林间听风，住进好友留下的 0333 号房。凌晨 04:33，门外的皮鞋声越来越近。');
        this.text('.page-heading .kicker', 'PATIENT VIEW / ROOM 0333 / 04:33');
        return;
      }
      this.show('#patient-entry', false); this.show('#patient-room', false); this.show('#journal-drawer');
      if (this.state.stage === 0) this.advance(1);
      if (this.state.stage === 3 && this.state.investigationReady) this.advance(4);
      const stage = this.state.stage;
      const tutorial = [1, 2].includes(stage);
      const canBegin = !this.state.ending && (tutorial || stage === 5);
      this.show('#night-entry', !this.state.ending && (stage < 4 || this.suspendedRound));
      this.show('#night-begin', canBegin);
      const begin = this.$('#night-begin'); if (begin) begin.disabled = !canBegin;
      this.show('#night-return', !canBegin);
      this.text('#night-access-status', tutorial ? '你是顶替陈小雨空缺的新任特护。今晚 02:00 先熟悉走廊，04:33 再核对监控并正式巡房。' : '04:29 员工监控已接通。核对 CAM 01–04；最后一路必须在 2.5 秒内回避视线。前任日志保存在值班室抽屉。');
      this.text('#night-begin', tutorial ? '02:00 岗前熟悉 · 开始首次值守' : '恢复 04:33 手电筒巡房');
      this.text('#page-title', '新任夜班特护 · 第一个夜班');
      this.text('.page-heading .page-lede', '陈念为寻找姐姐陈小雨，伪造简历接替了她空出的 B 区夜班岗。这是 N-0433 的第一个夜班：核验监控、查阅姐姐日志，追查 0333 供体记录。');
    }

    async toggleSharedAudio() {
      if (!HOSPITAL_PAGES.includes(this.page)) { this.syncAudioPreference(); return; }
      const enabled = !this.audioPreference.enabled;
      this.audioPreference = { enabled, updatedAt: Date.now() };
      try {
        window.localStorage.setItem(AUDIO_KEY, JSON.stringify(this.audioPreference));
        if (enabled) window.localStorage.setItem(AUDIO_OWNER_KEY, this.audioOwner);
      } catch { /* current page remains usable */ }
      if (enabled) {
        // Restore before requesting playback, still inside the click gesture.
        this.sound.ambience?.restore?.();
        if (!this.sound.enabled) await this.sound.toggle();
        else await this.sound.resume();
      } else {
        if (this.sound.enabled) await this.sound.toggle();
        this.renderSound(false);
      }
    }

    syncAudioPreference(gesture = false) {
      if (!HOSPITAL_PAGES.includes(this.page) || !this.audioPreference.enabled) {
        if (this.sound.enabled) { this.sound.enabled = false; this.sound.suspend(); }
        this.renderSound(false);
        return;
      }
      this.renderSound(true);
      if (document.hidden || this.round?.paused || document.hasFocus && !document.hasFocus()) { this.sound.suspend(); return; }
      try {
        if (window.localStorage.getItem(AUDIO_OWNER_KEY) !== this.audioOwner) {
          window.localStorage.setItem(AUDIO_OWNER_KEY, this.audioOwner);
          this.sound.ambience?.restore?.();
        }
      } catch { /* focus still selects the audible tab without persistent storage */ }
      if (!this.sound.enabled && !this.sound.busy) {
        // Autoplay may be blocked in a new tab; retry inside the next user gesture.
        this.sound.toggle().then(() => { if (!this.sound.enabled) this.renderSound(true); });
      } else if (gesture || this.sound.context?.state === 'suspended') this.sound.resume();
    }


    newVisit(clearAll = false) {
      const dialog = this.$('#reset-dialog');
      this.resetAll = clearAll === true;
      this.text('#reset-title', this.resetAll ? '清空全部游戏记录？' : '重置本局游戏？');
      this.text('#reset-preserved', this.resetAll ? '聊天记录、累计死亡数和已解锁结局也会清空。确认后从头开始。' : '累计死亡数和已解锁结局会保留。');
      if (!dialog.open) dialog.showModal();
    }

    resetVisit() {
      if (this.page === 'chat') {
        const clearAll = this.resetAll === true;
        const persisted = this.save.newVisit(clearAll);
        if (clearAll) {
          try { window.sessionStorage.removeItem('meilu_chat_briefed'); } catch { /* The current chat can still restart. */ }
        }
        this.resetAll = false;
        this.role = 'patient';
        this.requestedRole = null;
        this.state = new GameState(this.save, 'patient');
        this.sharedVisitId = this.save.visitId;
        this.clearClueFlights();
        this.$('#reset-dialog')?.close();
        this.renderPerspective(); this.renderMeta(); this.renderDesk();
        window.dispatchEvent(new Event('meilu:reset'));
        this.notice(persisted ? '全部游戏记录已清空，已回到聊天室第 1 轮。' : '当前页面已重新开始。本机存储不可用，其他页面的记录可能未能清除。');
        return;
      }
      this.stopNightActivity();
      this.clearClueFlights();
      this.cancelCinema();
      this.dismissNurse();
      this.chatTimers?.forEach((timer) => clearTimeout(timer));
      this.chatTimers?.clear();
      this.pendingWarning = false;
      this.stageSince = performance.now();
      this.hintLevel = 0;
      this.journalPage = 1;
      this.$('#desk-messages')?.replaceChildren();
      this.show('#archive-result', false);
      const clearAll = this.resetAll === true;
      const persisted = this.save.newVisit(clearAll);
      if (clearAll) {
        try { window.sessionStorage.removeItem('meilu_chat_briefed'); } catch { /* The new run remains playable without session storage. */ }
      }
      this.resetAll = false;
      if (persisted) {
        window.location.replace(this.page ? this.href(this.page === 'chat' ? 'chat.html' : 'index.html') : window.location.pathname + window.location.search);
        return;
      }
      clearTimeout(this.frame);
      clearTimeout(this.jumpTimer);
      clearTimeout(this.noticeTimer);
      if (this.qte) clearInterval(this.qte.timer);
      this.cancelHolds();
      this.isolateRound(false);
      this.round = null;
      this.qte = null;
      this.activeCamera = null;
      this.keys.clear();
      this.pointerHeld = false;
      this.holdPointerId = null;
      this.pointerPosition = null;
      this.lit = false;
      this.suspendedRound = false;
      this.state = new GameState(this.save, this.role);
      this.body.classList.remove('round-active', 'round-paused', 'has-died', 'caught-on', 'jump-flash', 'hesitate-on', 'qte-on', 'ending-day', 'permanent-stay', 'round-complete', 'cinema-open');
      delete this.body.dataset.ending;
      this.root.style.removeProperty('--descent');
      this.root.style.removeProperty('--surgeon-near');
      this.entrance.forEach(([selector, html]) => { this.$(selector).innerHTML = html; });
      this.identity?.forEach(([node, html]) => { node.innerHTML = html; });
      document.querySelectorAll('.intake-trigger').forEach((button) => { button.hidden = false; });
      this.$('#hero-title')?.removeAttribute('tabindex');
      this.$('.allclear')?.setAttribute('aria-hidden', 'true');
      this.show('#round-complete-continue', false);
      this.show('#cinema-card', false);
      this.$('#cinema-lines')?.replaceChildren();
      this.shifts.forEach((node) => {
        node.textContent = node.dataset.calm;
        node.classList.remove('is-shifted', 'glitching');
        node.removeAttribute('role');
        node.removeAttribute('tabindex');
        node.removeAttribute('aria-label');
      });
      document.querySelectorAll('[data-letter]').forEach((button) => {
        const card = button.closest('.case');
        card.classList.remove('revealed');
        card.querySelector('.case-hidden').setAttribute('aria-hidden', 'true');
        button.textContent = '长按 1.2 秒，显影夹层';
        button.setAttribute('aria-pressed', 'false');
      });
      document.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close());
      document.querySelectorAll('.job-card[open]').forEach((card) => { card.open = false; });
      document.querySelectorAll('.cam').forEach((cam) => {
        cam.classList.remove('is-active', 'is-checked');
        const button = cam.querySelector('.cam-open');
        button.setAttribute('aria-pressed', 'false');
        button.textContent = '查看';
      });
      this.$('#theatre-plate')?.classList.remove('lit', 'lamp-fault');
      this.$('#theatre-lamp')?.setAttribute('aria-pressed', 'false');
      this.text('#theatre-lamp span:not(.dot)', '打开花园灯');
      ['#retry-panel', '#round-resume', '#camera-view', '#camera-qte', '#new-visit', '#ending-b', '#archive-trigger'].forEach((selector) => this.show(selector, false));
      if (this.$('#archive-trigger')) this.$('#archive-trigger').disabled = true;
      this.show('#ending-a');
      this.show('#round-hold');
      this.show('#round-pause');
      this.$('#round-hold')?.classList.remove('is-held');
      this.closeDesk();
      this.updateCameras();
      this.renderStage();
      this.renderDesk();
      this.renderEndingChoices();
      window.scrollTo({ top: 0, behavior: 'instant' });
      window.dispatchEvent?.(new Event('meilu:evidence'));
      this.notice(clearAll ? '全部游戏记录已在当前页面清空。本机存储不可用，其他页面的记录可能未能清除。' : '新的来访已开始。本机存储不可用，死亡和结局记录仍保留在当前页面；刷新或关闭页面后将无法保留。');
    }
  }

  const roleController = typeof module === 'object' && module.exports ? require('./role-controller.js') : window.MeiluRoleController;
  Object.assign(MeiluGame.prototype, roleController);
  const shared = typeof module === 'object' && module.exports ? require('./shared-state.js') : window.MeiluSharedState;
  const SharedSaveManager = shared.createSharedSaveManager(SaveManager);
  const AUDIO_KEY = 'meilu_audio_settings';
  const AUDIO_OWNER_KEY = 'meilu_audio_owner';
  const NOTEBOOK_DOCK_KEY = 'meilu_notebook_collapsed';
  const HOSPITAL_PAGES = Object.freeze(['home', 'care', 'about', 'letters', 'archive', 'night', 'staff']);
  function readAudioPreference() {
    try { const value = JSON.parse(window.localStorage.getItem(AUDIO_KEY)); return { enabled: value?.enabled === true, updatedAt: Number(value?.updatedAt) || 0 }; }
    catch { return { enabled: false, updatedAt: 0 }; }
  }
  const api = { PatientRoomEngine: roles.PatientRoomEngine, SaveManager, SharedSaveManager, GameState, RoundEngine, SoundEngine, CLUES, EVIDENCE, ENDING_CLUES, ENDINGS, EndingSequence, MeiluGame, sampleClueFlight, CLUE_FLIGHT_DURATION };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.MeiluCore = api;
  if (typeof document !== 'undefined' && document.body?.dataset.page) {
    const mount = document.getElementById('game-ui');
    if (mount && window.MeiluSharedUI) {
      const prefix = ['home', 'chat'].includes(document.body.dataset.page) ? './' : '../';
      mount.innerHTML = window.MeiluSharedUI.replaceAll('./assets/', prefix + 'assets/');
      if (!HOSPITAL_PAGES.includes(document.body.dataset.page)) {
        mount.querySelectorAll('[data-sound-toggle]').forEach((node) => node.remove());
      }
      if (['chat', 'forum'].includes(document.body.dataset.page)) {
        mount.querySelectorAll('.desk').forEach((node) => node.remove());
      }
    }
    window.meiluGame = new MeiluGame();
  }
})();
