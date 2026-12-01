# English Learning 项目日志与 Agent 交接文档

> **用途**：本文档既是项目变更日志，也是通用的 **Agent 交接说明书**。不包含任何个人隐私信息；新 Agent 接手时，请先向使用者询问「第 1 节」留空的个性化信息，再结合本文档的技术架构与约束继续复现或迭代。

---

## 1. 使用者信息（留空 · 请 Agent 向使用者询问后填写）

- **当前英语基础**：`<待询问：如四六级 / 雅思 / 托福水平>`
- **每日可投入时间与形式**：`<待询问：如整块 1 小时 / 碎片时间>`
- **学习目标与期望周期**：`<待询问：听/说/读/写各自目标>`
- **兴趣领域与应用场景**：`<待询问：日常 / 职场科技 / 商业金融 / 学术等>`
- **输出练习偏好**：`<待询问：自学 + AI / 真人外教或语伴>`
- **常用设备与系统**：`<待询问：电脑 / 安卓 / iOS / 平板>`
- **计划开始日期**：`<待询问：YYYY-MM-DD>`
- **线上部署地址**：`<待填写：https://<username>.github.io/<repo>/>`
- **GitHub 仓库地址**：`<待填写：https://github.com/<username>/<repo>>`

---

## 2. 目录结构与文件职责

```text
<workspace-root>/
├── 01_英语学习总计划.md        # 总计划文档（内容源，与 web/data.js 保持同步）
├── 02_进度追踪表.md            # Markdown 版进度追踪与指标表
├── 03_表达积累本.md            # Markdown 版表达积累表
├── 04_项目日志.md              # 本文件（工作区副本，与 web/PROJECT_LOG.md 同步）
├── weeks/
│   └── 第01周_xxxx-xx-xx.md    # 逐日执行清单
└── web/                        # Git 仓库根目录（部署至 GitHub Pages）
    ├── index.html              # 单页应用入口、侧边/底部 SVG 导航、PWA meta
    ├── style.css               # 暖纸色 + 赤陶色主题、深色模式、动效与响应式布局
    ├── data.js                 # 计划静态数据（GOALS/RULES/PRON/WRITING/PROMPTS/PHASES/WEEK1）
    ├── app.js                  # 路由、6 大视图、本地存储、Gist 云同步、动效控制
    ├── manifest.json           # PWA 配置（standalone，theme_color: #f5f1ea）
    ├── icon.svg                # PWA 应用图标
    └── PROJECT_LOG.md          # 本文件的仓库同步副本
```

> **安全原则**：Git 仓库仅托管纯前端静态代码与通用文档，**绝不提交**使用者的个人 Token、账号密码或隐私学习记录。

---

## 3. 技术架构与数据模型

- **技术栈**：零构建、零依赖的原生 HTML + CSS + ES6 JavaScript（无打包器，修改即生效）。
- **页面视图（6 个）**：`today`（今日）、`plan`（计划）、`checkin`（打卡）、`metrics`（指标）、`expr`（表达）、`settings`（设置）。
- **本地存储 Key**：
  1. `english-plan-v1`（同步到云端）：
     ```json
     {
       "version": 1,
       "updatedAt": 0,
       "settings": { "startDate": "YYYY-MM-DD", "accent": "us | uk | ''" },
       "days": { "YYYY-MM-DD": { "items": { "0": true }, "anki": false, "ext": 0, "note": "", "_ts": 0 } },
       "weeks": { "1": { "human": false, "progress": "", "block": "", "adjust": "", "_ts": 0 } },
       "metrics": [{ "id": "...", "date": "YYYY-MM-DD", "wpm": "", "listen": "", "speak": "", "write": "", "note": "", "_ts": 0 }],
       "expressions": [{ "id": "...", "date": "YYYY-MM-DD", "expr": "", "meaning": "", "source": "", "mine": "", "anki": false, "used": false, "_ts": 0 }],
       "milestones": { "p1-0": true },
       "deleted": { "<id>": 0 }
     }
     ```
  2. `english-plan-sync-v1`（**仅存本机，绝不上传/导出**）：
     ```json
     { "token": "", "gistId": "", "lastSync": 0 }
     ```
- **云同步机制（GitHub 私有 Gist）**：
  - 采用 GitHub Private Gist（文件名 `english-plan-state.json`），避免第三方 WebDAV 常见的浏览器 CORS 跨域拦截。
  - 首次输入仅含 `gist` 权限的 Token 时，自动查找已有 `english-plan-state.json` 或创建新私有 Gist；换设备只需粘贴同一个 Token 即可自动发现并合并。
  - `mergeStates(local, remote)` 按日期/ID + `_ts` 无损合并，`deleted` 墓碑表保留 90 天以同步删除操作。
  - 触发时机：启动拉取、切回标签页（`visibilitychange` > 30s）拉取、编辑后 2 秒防抖推送、手动点击同步。

---

## 4. 关键设计约定与已踩坑清单（后续 Agent 必读）

修改代码时请**务必保留**以下机制，避免引入回归问题：

1. **视觉体系（暖纸色 + 赤陶色）**
   - 浅色：`--bg: #f5f1ea`、`--card: #fffdf9`、`--text: #2b2724`、`--accent: #c2643e`、`--ok: #5b7f5e`；深色：暖炭黑 `#1c1a18` 配 `#e08a63`。
   - 标题、日期、统计数字、英文原句用衬线字体（`--serif`）；导航与状态统一使用线条 SVG / 圆点，**不使用杂乱 emoji**。
2. **手机 PWA 返回键（2 层历史栈）**
   - `goTo(view)` 严格维持最多 2 层历史记录：`[today]` 或 `[today, otherTab]`。
   - 非首页之间切换用 `history.replaceState`，回到首页时若 `hasHomeUnder` 为真则调用 `history.back()`。保证在任何非首页按手机返回键回「今日」，在「今日」按返回键直接退出 APP。
3. **原地 DOM 更新（防止打断动效）**
   - 勾选 `.task`、`.toggle-row`（Anki / 里程碑 / 真人口语）、展开 `.phase` 时**禁止整页调用 `render()`**，必须原地更新 DOM，否则会瞬间销毁点击涟漪并让进度条失去平滑增减过渡。
4. **勾选圆圈裁切防护**
   - 全局 `pointerdown` 涟漪会给点击目标加 `.ripple-host { overflow: hidden }`。`.toggle-row` 必须保留水平内边距（`padding: 9px 10px; margin: 0 -10px; border-radius: 10px;`），否则 `.check` 弹性放大时左侧会被切平。
5. **短页面切换防抖动**
   - 仅在桌面端（`@media (min-width: 761px)`）设置 `html { overflow-y: scroll; scrollbar-gutter: stable; }`；`render()` 必须先执行 `window.scrollTo(0, 0)` 再替换 HTML 与播放 `.view-enter` 动画。
6. **120Hz 高刷抽屉性能与移动端排版**
   - 禁止在「计划」页使用多列 `<table>`（手机端会竖向挤字）或用 `grid-template-rows: 0fr → 1fr` 给复杂容器做动画（高刷屏易掉帧）。
   - 当前方案：全宽卡片/步骤列表（`.goal-grid` / `.step-list` / `.info-list`）+ `animateDrawer()` 单次测量高度 + Web Animations API + `translate3d` GPU 合成 + `contain: layout style / paint` + 移动端底栏 `backdrop-filter: blur(10px)`。
7. **禁止禁用手机下拉刷新**
   - 切勿在 `html` / `body` 上设置 `overscroll-behavior-y: none`（会导致 Android Chrome 与 PWA 下拉刷新失效）。
8. **已知平台限制**
   - 部分 Android Chrome WebAPK 底部手势栏（小白条）底色由 Chromium 外壳控制，网页侧已做 `100dvh` + `env(safe-area-inset-*)` 适配。

---

## 5. 本地验证与发布流程

```powershell
# 1. 语法检查
node --check "web\app.js"
node --check "web\data.js"

# 2. 提交并推送到 GitHub Pages（在 web/ 目录下操作）
git -C "web" add .
git -C "web" commit -m "你的提交说明"
git -C "web" push origin main
```

- 每次更新前端或计划后，同步更新 `04_项目日志.md` 和 `web/PROJECT_LOG.md` 并一并推送。
- 若修改了学习计划内容，确保 `01_英语学习总计划.md` 与 `web/data.js` 一致。

---

## 6. 每日变更日志

### 2026-12-01
- **降低前期播客门槛（改为轻松向梯度）**：将第一阶段播客由重度深度访谈调整为低压力、节奏轻松的 YouTube 节目（*Waveform (MKBHD)*、*Wendover Productions*、*Deep Dive with Ali Abdaal*），深度访谈顺延至第二/三阶段（*Hard Fork / The Diary Of A CEO / Lex Clips* → *Dwarkesh Podcast / All-In Podcast / Acquired*）；同步更新总计划文档、网页 `data.js`/`app.js` 与每日定时提醒。

### 2026-11-30
- **播客资源全面切换至 YouTube 频道**：弃用需登录/订阅的 *The Economist* 播客，将 `web/data.js`、`web/app.js` 中 3 个阶段的播客与直达按钮全面更新为免费带文稿的 YouTube 频道（第一阶段 *Lex Clips / Bloomberg Podcasts / The Diary Of A CEO*；第二阶段 *Dwarkesh Podcast / Hard Fork / Huberman Lab*；第三阶段 *All-In Podcast / The Rest Is Politics / The Ezra Klein Show / Acquired*）。

### 2026-11-29
- **视觉升级**：重构 `web/style.css`、`web/index.html` 为暖纸色 + 赤陶色主题，替换为线条 SVG 图标与衬线标题排版。
- **GitHub 私有 Gist 云同步 + PWA 部署**（`1d93696`）：新增 `manifest.json`、`icon.svg`、`mergeStates` 无损合并与自动同步逻辑；配置 GitHub Pages 部署。
- **PWA 返回键与交互动效**（`c3b323a`）：实现 2 层历史栈返回逻辑；新增全局 `pointerdown` 点击涟漪；任务勾选改为原地更新 DOM，修复进度条增减动画并加入流光与 100% 完成变色。
- **消除「表达」页切换抖动**（`c7e9910`）：桌面端固定滚动条槽位，修正 `render()` 滚动与进场动画顺序，消除 `<select>` 二次重排。
- **全面屏安全区适配**（`0e5c0f7`）：统一 `manifest.json` `theme_color` 为 `#f5f1ea`，适配 `100dvh` 与 `env(safe-area-inset-*)`。
- **计划页抽屉动画与 120Hz 高刷优化**（`8bb0d7f`、`8515ab0`、`72664fe`）：将 `<details>` 重构为 Web Animations API 抽屉手风琴，加入 `contain` 隔离与 GPU 合成；修复 `.toggle-row` 勾选圆圈左侧被裁切问题。
- **计划页移动端排版重构**（`c393e34`）：移除「计划」页内导致手机竖向挤字的多列 `<table>`，全面改为全宽卡片与上下行步骤列表。
- **交接文档脱敏**（`8f921df`、`6ddbd65`）：建立通用 Agent 交接文档并移除所有个人隐私信息，使用者信息段留空由新 Agent 询问。
- **修复手机端无法下拉刷新**（`d35148a`）：移除 `web/style.css` 中 `html, body` 的 `overscroll-behavior-y: none`，恢复移动端 Chrome 与 PWA 原生下拉刷新。
- **手机端左右滑动切页 → 重构为 ViewPager 横向大画布**（`c1ab0c2`、`9c8e604`）：6 个页面并排存在于同一个 `.pager-track` 中，无论滑动还是点底栏统一为连续横向滑动（跨多页时中间页面依次掠过），支持跟手同时显示两页、随时打断回弹；外层 `overflow: hidden` 彻底修复左滑时底栏下沉错位的问题。
- **手机端微震动反馈与设置开关**（`1bc65cf`、`5edb8f9`）：基于 `navigator.vibrate` 为页面切换、任务/Anki/里程碑勾选加入触觉反馈；默认时长调至 30ms（适配 Android 线性马达感知阈值），并在「设置」页新增振动开关、轻/中/强三档强度与带 API 状态诊断的「测试振动」按钮。
- **Anki 无感自动化导入**（`ab09ec3`）：在「表达」页与「设置」页接入 **AnkiConnect**（`127.0.0.1:8765`）直推能力，支持自动建牌组、自动识别中英文 Cloze 模板、去重导入、自动触发 AnkiWeb 同步，并支持开启「打开网页/新增表达时自动无感导入」；同时将离线导出升级为带 `#notetype`/`#deck`/`#separator` 智能文件头的格式，方便手机 AnkiDroid 一键导入。
- **每日任务卡片直达训练资源链接**：在 `web/data.js` 与 `web/app.js` 中为每日听/读/发音/Anki 任务自动挂载官方直达链接按钮（如 *The Intelligence*、*Planet Money*、*The Daily*、《经济学人》对应板块、*Rachel's English* / *BBC* 发音、*AnkiWeb*），点击直达且不误触勾选。

### 2026-11-28
- **学习计划制定（v1 → v2）**：建立 A/B 日整块 1 小时深潜闭环、4 周发音专项、计划外 Anki 与泛听、阶段性真人口语体系；输出总计划、进度表、表达本与第一周清单。
- **可交互本地网页 v1**：完成 `web/` 下 6 个页面（今日/计划/打卡/指标/表达/设置），含本地存储、趋势图、热力图、AI 提示词一键复制与 Anki 填空卡导出。

---

## 7. 可选迭代方向

- [ ] 为 PWA 添加轻量 Service Worker 以支持离线打开网页。
- [ ] 为「今日」页增加内置 20/25 分钟倒计时器。
- [ ] 根据使用者第 1 周基线数据与复盘卡点，动态微调 `web/data.js` 中的后续周次节奏与提示词。

---

## 8. 后续更新模板（供后续 Agent 追加）

```markdown
### YYYY-MM-DD
- **变更摘要**（`commit_hash`）：
  - **改动文件**：`web/...`
  - **修改原因与实现**：...
  - **新增/变更的约束**：...
  - **验证情况**：语法检查 / 浏览器或真机验证结果
  - **遗留问题或下一步**：...
```
