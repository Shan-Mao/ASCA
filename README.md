<div align="center">

# ◒ ASCA

**Web Interactive Scenes & Narrative Experiments**

一个轻量级纯静态前端根站点与多场景交互实验仓库

[![GitHub Pages](https://img.shields.io/badge/Deploy-Static%20Web-116466?style=flat-square&logo=githubpages&logoColor=white)](https://shan-mao.github.io/ASCA/)
[![HTML5](https://img.shields.io/badge/HTML5-Semantic-25734c?style=flat-square&logo=html5&logoColor=white)](https://developer.mozilla.org/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-Modern%20Layout-172026?style=flat-square&logo=css3&logoColor=white)](https://developer.mozilla.org/docs/Web/CSS)
[![Vanilla JS](https://img.shields.io/badge/JavaScript-Zero%20Dependency-647379?style=flat-square&logo=javascript&logoColor=white)](https://developer.mozilla.org/docs/Web/JavaScript)

<div align="center">

<a href="https://asca.shanmao.icu">
  <img src="./assets/live-banner.svg" alt="在线访问 asca.shanmao.icu" width="720" />
</a>
<br />
<a href="https://asca.shanmao.icu"><img src="./assets/card-root.svg" alt="根站点主页" width="354" /></a>&nbsp;&nbsp;<a href="https://asca.shanmao.icu/scenes/care-home/chat.html"><img src="./assets/card-scene01.svg" alt="场景 01：《梅麓：04:33》" width="354" /></a>

</div>

</div>


## 📌 关于仓库

**ASCA** 是一个零构建依赖的纯静态 Web 实验室与根网站目录，用于承载各类独立网页设计、视觉排版实验、交互式叙事与前端界面原型。

仓库采用「**根导航页 + 独立子场景（`scenes/*`）**」的模块化组织方式：每个子目录均拥有独立的页面结构、视觉语言与交互逻辑，同时共用根目录的公共静态资源与导航索引。

---

## ✨ 设计原则

* **零框架与零构建（Zero-Dependency）**：完全基于原生 HTML5、现代 CSS（Grid / Flex / CSS Variables）与 ES6+ JavaScript 编写，开箱即用，可直接部署至 GitHub Pages 或任意静态托管平台。
* **多页面与独立情景隔离**：每个场景（`scenes/<scene-name>/`）作为独立子站运行，互不干扰，便于持续迭代与归档新作品。
* **跨页状态与细节交互**：注重浏览器原生 API（`localStorage`、Web Audio、SVG 动效与响应式排版）在网页体验中的细腻表达。

---

## 🗂️ 仓库结构

```text
ASCA/
├── index.html              # 根网站主页与全站场景导航索引
├── assets/                 # 根站点公共图标、样式与共享静态资源
├── scenes/                 # 独立网页情景与交互实验集合
│   └── care-home/          # 子场景 01：半山疗养院多页面叙事站点
│   └── ...                 # 更多实验场景持续扩展中
└── README.md               # 仓库说明文档

```

---

## 🚀 本地运行

由于部分子场景涉及多页面跳转、本地存储同步或音视频资源加载，建议通过本地 HTTP 服务器访问根目录：

```bash
# 克隆仓库
git clone [https://github.com/Shan-Mao/ASCA.git](https://github.com/Shan-Mao/ASCA.git)
cd ASCA

# 启动本地静态服务器（任选一种）
python -m http.server 8080
# 或
npx serve .

```

启动后在浏览器访问 `http://localhost:8080/` 即可进入根网站主页。

---

## 🧩 扩展新场景

如需在仓库中新增独立网页项目，只需在 `scenes/` 下新建子目录并在根目录 `index.html` 中添加对应入口卡片即可：

```text
scenes/
└── your-new-scene/
    ├── index.html
    ├── styles.css
    └── app.js

```

---

Maintained by [@Shan-Mao](https://github.com/Shan-Mao)
