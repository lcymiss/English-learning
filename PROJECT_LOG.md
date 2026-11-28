# English Learning 项目日志与 Agent 交接文档

> **用途**：本文档既是每日项目变更日志，也是完整的 **Agent 交接说明书**。将本文件交给任意新的 AI Agent，即可完整理解项目背景、技术架构、已踩过的坑与交互约束，直接复现并继续迭代。

---

## 1. 项目概览与用户画像

- **目标**：帮助用户在 **15–18 个月**内，通过每天 **整块 1 小时**（+ 计划外每天 10 分钟 Anki + 每周 3 小时以上泛听）达成以下目标：
  - **听力**：无字幕听完 1 小时母语播客（12–18 个月达标）
  - **阅读**：快速读懂《经济学人》级长文（12–18 个月达标）
  - **写作**：所思即所写，25 分钟流畅写出 400–500 词（约 18 个月）
  - **口语**：与真人母语者流畅深聊 30 分钟，达 C1（18 个月；近母语为长期方向）
- **用户起点**：雅思 6.5–7.0 / 托福 90+（约 B2+）
- **兴趣领域**：商业/金融/时政（《经济学人》）、科技/职场、学术思辨
- **学习方式**：自学 + AI（语音对话、三层写作精修），第 3 个月起加入隔周真人口语
- **使用设备**：
  - Windows 电脑
  - **vivo X200 Ultra（OriginOS 5，2K 120Hz 屏幕）** —— 通过 Chrome「添加到主屏幕」以 PWA 方式使用
  - iPad / 平板
- **线上地址**：https://lcymiss.github.io/English-learning/
- **GitHub 仓库**：https://github.com/lcymiss/English-learning（Public，`main` 分支根目录部署 GitHub Pages）

---

## 2. 目录结构与文件职责

```text
d:\Documents\Agent\Antigravity\English Learning\
├── 01_英语学习总计划.md        # v2 总计划（权威内容源，与 web/data.js 保持同步）
├── 02_进度追踪表.md            # Markdown 版进度追踪与指标表
├── 03_表达积累本.md            # Markdown 版表达积累表
├── 04_项目日志.md              # 本文件（工作区备份，与 web/PROJECT_LOG.md 同步）
├── weeks/
│   └── 第01周_2026-11-30.md    # 第一周逐日清单（基线测试 + 发音元音专项）
└── web/                        # Git 仓库根目录（推送至 GitHub Pages）
    ├── index.html              # 单页应用入口、侧边/底部 SVG 导航、PWA meta
    ├── style.css               # 暖纸色 + 赤陶色主题、深色模式、动效与响应式布局
    ├── data.js                 # 计划静态数据（GOALS/RULES/PRON/WRITING/PROMPTS/PHASES/WEEK1）
    ├── app.js                  # 路由、6 大视图、本地存储、Gist 云同步、动效控制
    ├── manifest.json           # PWA 配置（standalone，theme_color: #f5f1ea）
    ├── icon.svg                # PWA 应用图标
    └── PROJECT_LOG.md          # 本文件的 GitHub 同步副本
```

> **注意**：Git 仓库初始化在 `web/` 目录内（`web/.git`），只托管纯前端静态代码与本日志，**绝不提交**用户的个人 Token 或隐私学习记录。

---

## 3. 技术架构与数据模型

- **技术栈**：零构建、零依赖的原生 HTML + CSS + ES6 JavaScript（无打包器，修改即生效）。
- **页面视图（6 个）**：`today`（今日）、`plan`（计划）、`checkin`（打卡）、`metrics`（指标）、`expr`（表达）、`settings`（设置）。
- **本地存储 Key**：
  1. `english-plan-v1`（同步到云端）：
     ```json
     {
       "version": 1,
       "updatedAt": 1764370000000,
       "settings": { "startDate": "2026-11-30", "accent": "us | uk | ''" },
       "days": { "YYYY-MM-DD": { "items": { "0": true }, "anki": false, "ext": 20, "note": "", "_ts": 0 } },
       "weeks": { "1": { "human": false, "progress": "", "block": "", "adjust": "", "_ts": 0 } },
       "metrics": [{ "id": "...", "date": "YYYY-MM-DD", "wpm": "", "listen": "", "speak": "", "write": "", "note": "", "_ts": 0 }],
       "expressions": [{ "id": "...", "date": "YYYY-MM-DD", "expr": "", "meaning": "", "source": "", "mine": "", "anki": false, "used": false, "_ts": 0 }],
       "milestones": { "p1-0": true },
       "deleted": { "<id>": 1764370000000 }
     }
     ```
  2. `english-plan-sync-v1`（**仅存本机，绝不上传/导出**）：
     ```json
     { "token": "ghp_...", "gistId": "...", "lastSync": 0 }
     ```
- **云同步机制（GitHub 私有 Gist）**：
  - 放弃了校园网盘 WebDAV（存在 CORS 跨域拦截），采用 GitHub Private Gist（文件名 `english-plan-state.json`）。
  - 首次输入 Token 时自动查找已有 `english-plan-state.json` 或创建新私有 Gist；换设备只需粘贴同一个 Token 即可自动发现。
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
6. **120Hz 高刷抽屉性能**
   - 禁止用 `grid-template-rows: 0fr → 1fr` 给包含多张 `<table>` 的阶段抽屉做动画（会每帧触发表格重排掉帧）。
   - 当前方案：`animateDrawer()` 单次测量高度 + Web Animations API + `translate3d` GPU 合成 + `.card/.phase/.phase-drawer/.phase-body` 启用 `contain: layout style / paint` + 移动端底栏 `backdrop-filter: blur(10px)`。
7. **已知平台限制（无需再折腾）**
   - OriginOS 5 + Android Chrome WebAPK 底部小白条的底色由 Chromium 外壳控制，网页侧已做 `100dvh` + `env(safe-area-inset-*)` 适配，用户已接受现状。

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

- 每次更新完前端或计划后，同步更新 `04_项目日志.md` 和 `web/PROJECT_LOG.md` 并一并推送。
- 若修改了学习计划内容，确保 `01_英语学习总计划.md` 与 `web/data.js` 一致。

---

## 6. 每日变更日志

### 2026-11-29
- **视觉升级**：重构 `web/style.css`、`web/index.html` 为暖纸色 + 赤陶色主题，替换为线条 SVG 图标与衬线标题排版。
- **GitHub 私有 Gist 云同步 + PWA 部署**（`1d93696`）：新增 `manifest.json`、`icon.svg`、`mergeStates` 无损合并与自动同步逻辑；初始化 `web/` 仓库并推送至 `lcymiss/English-learning` 开启 GitHub Pages。
- **PWA 返回键与交互动效**（`c3b323a`）：实现 2 层历史栈返回逻辑；新增全局 `pointerdown` 点击涟漪；任务勾选改为原地更新 DOM，修复进度条增减动画并加入流光与 100% 完成变色。
- **消除「表达」页切换抖动**（`c7e9910`）：桌面端固定滚动条槽位，修正 `render()` 滚动与进场动画顺序，消除 `<select>` 二次重排。
- **全面屏安全区适配**（`0e5c0f7`）：统一 `manifest.json` `theme_color` 为 `#f5f1ea`，适配 `100dvh` 与 `env(safe-area-inset-*)`。
- **计划页抽屉动画与 120Hz 高刷优化**（`8bb0d7f`、`8515ab0`、`72664fe`）：将 `<details>` 重构为 Web Animations API 抽屉手风琴，加入 `contain` 隔离与 GPU 合成以适配 vivo X200 Ultra 120Hz 屏幕；修复 `.toggle-row` 勾选圆圈左侧被裁切问题。
- **建立 Agent 级项目日志与交接文档**（`8f921df`）：创建并升级 `04_项目日志.md` 与 `web/PROJECT_LOG.md` 并同步至 GitHub。
- **计划页移动端排版重构**：移除「计划」页内导致手机竖向挤字的多列 `<table>`（目标预期、每周结构、发音专项、A/B 日步骤、真人口语渠道、费用说明），全面改为全宽卡片与上下行时间线（`.goal-grid` / `.step-list` / `.info-list`），同时进一步降低了 120Hz 抽屉展开的布局开销。

### 2026-11-28
- **学习计划制定（v1 → v2）**：明确用户画像与 18 个月现实预期；制定 A/B 日整块 1 小时深潜闭环、4 周发音专项、计划外 Anki 与泛听、第 3 个月起真人口语；输出 `01_英语学习总计划.md`、`02_进度追踪表.md`、`03_表达积累本.md`、`weeks/第01周_2026-11-30.md`。
- **可交互本地网页 v1**：完成 `web/` 下 6 个页面（今日/计划/打卡/指标/表达/设置），含本地存储、趋势图、热力图、AI 提示词一键复制与 Anki 填空卡导出。

---

## 7. 待办与下一步方向

- [ ] 2026-11-30（周一）正式启动第 1 周，完成 4 项基线指标测试并录入网页。
- [ ] 第 1 周结束后（2026-12-06），根据实际基线数据与复盘卡点，评估是否微调 `web/data.js` 中的第 2 周节奏或提示词。
- [ ] 可选增强：为 PWA 添加轻量 Service Worker 以支持离线打开网页；为「今日」页增加内置 20/25 分钟倒计时器。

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
