'use strict';

/* ========== 状态 ========== */
const KEY = 'english-plan-v1';
const SYNC_KEY = 'english-plan-sync-v1';
const GIST_FILE = 'english-plan-state.json';
const WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const TYPE_LABEL = { A: 'A 日 · 听说', B: 'B 日 · 读写', S: '综合日' };

function defaultState() {
  return {
    version: 1, updatedAt: 0,
    settings: { startDate: '2026-11-30', accent: '', haptic: true, hapticMs: 30, ankiDeck: 'English Expressions', ankiUrl: 'http://127.0.0.1:8765', ankiAuto: false },
    days: {},        // 'YYYY-MM-DD': { items: {0:true}, anki: bool, ext: 分钟, note: '', _ts }
    weeks: {},       // '1': { human: bool, progress, block, adjust, _ts }
    metrics: [],     // { id, date, wpm, listen, speak, write, ext, note, _ts }
    expressions: [], // { id, date, expr, meaning, source, mine, anki, used, _ts }
    milestones: {},  // 'p1-0': true
    deleted: {},     // id: timestamp (用于跨设备同步删除)
  };
}
function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.version) {
      const d = defaultState();
      return { ...d, ...s, settings: { ...d.settings, ...s.settings }, deleted: s.deleted || {} };
    }
  } catch (e) { /* ignore */ }
  return defaultState();
}
let state = loadState();
function saveLocal() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { toast('保存失败：' + e.message); }
}
function save(opts) {
  state.updatedAt = Date.now();
  saveLocal();
  if (typeof markDirtyExcept === 'function') markDirtyExcept(activeView);
  if (!opts || !opts.noSync) scheduleSync();
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ========== 日期 ========== */
function parseD(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function fmtD(dt) { return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0'); }
function addDays(s, n) { const d = parseD(s); d.setDate(d.getDate() + n); return fmtD(d); }
function addMonths(s, n) { const d = parseD(s); d.setMonth(d.getMonth() + n); return fmtD(d); }
function diffDays(a, b) { const A = parseD(a), B = parseD(b); return Math.round((Date.UTC(B.getFullYear(), B.getMonth(), B.getDate()) - Date.UTC(A.getFullYear(), A.getMonth(), A.getDate())) / 864e5); }
function today() { return fmtD(new Date()); }
function fmtCN(s) { const d = parseD(s); return `${d.getMonth() + 1}月${d.getDate()}日 ${WD[d.getDay()]}`; }
function fmtShort(s) { const d = parseD(s); return `${d.getMonth() + 1}/${d.getDate()}`; }

/* ========== 计划逻辑 ========== */
function phaseIdx(date) {
  const s = state.settings.startDate;
  if (date < s) return -1;
  for (let i = 0; i < 3; i++) if (date < addMonths(s, PHASES[i].months[1])) return i;
  return 3;
}
function phaseRange(i) {
  const s = state.settings.startDate, P = PHASES[i];
  return { start: addMonths(s, P.months[0]), end: P.months[1] == null ? null : addDays(addMonths(s, P.months[1]), -1) };
}
function weekOf(date) { return Math.floor(diffDays(state.settings.startDate, date) / 7) + 1; }
function weekStart(w) { return addDays(state.settings.startDate, (w - 1) * 7); }
function resName() {
  const a = state.settings.accent;
  return a === 'us' ? "Rachel's English" : a === 'uk' ? 'BBC Learning English' : "Rachel's English / BBC Learning English";
}
function fill(str, ctx) { return str.replace(/\{(\w+)\}/g, (m, k) => (ctx[k] != null ? ctx[k] : m)); }

function pronLinks() {
  const a = state.settings.accent;
  if (a === 'us') return [RESOURCE_LINKS.pron_us];
  if (a === 'uk') return [RESOURCE_LINKS.pron_uk];
  return [RESOURCE_LINKS.pron_us, RESOURCE_LINKS.pron_uk];
}

function attachLinks(items, ctx, week, wd) {
  return items.map(it => {
    const links = [];
    const text = (it.title || '') + ' ' + (it.desc || '');
    if (ctx.pod && RESOURCE_LINKS[ctx.pod] && /盲听/.test(it.title)) links.push(RESOURCE_LINKS[ctx.pod]);
    if (ctx.read && RESOURCE_LINKS[ctx.read] && /读|阅读/.test(it.title)) links.push(RESOURCE_LINKS[ctx.read]);
    if (week === 1) {
      if (wd === 1 && /盲听/.test(it.title)) links.push(RESOURCE_LINKS['Waveform (MKBHD)']);
      if (wd === 2 && /阅读/.test(it.title)) links.push(RESOURCE_LINKS['《经济学人》Leaders 社论']);
      if (wd === 3 && /盲听/.test(it.title)) links.push(RESOURCE_LINKS['Wendover Productions']);
      if (wd === 4 && /盲读/.test(it.title)) links.push(RESOURCE_LINKS['《经济学人》Science & Technology']);
      if (wd === 5 && /盲听/.test(it.title)) links.push(RESOURCE_LINKS['Deep Dive with Ali Abdaal']);
      if (wd === 6 && /盲读/.test(it.title)) links.push(RESOURCE_LINKS['《经济学人》Business / Finance & Economics']);
    }
    if (/Waveform/i.test(text)) links.push(RESOURCE_LINKS['Waveform (MKBHD)']);
    if (/Ali Abdaal/i.test(text)) links.push(RESOURCE_LINKS['Deep Dive with Ali Abdaal']);
    if (/Hard Fork/i.test(text)) links.push(RESOURCE_LINKS['Hard Fork']);
    if (/The Diary Of A CEO/i.test(text)) links.push(RESOURCE_LINKS['The Diary Of A CEO']);
    if (/Acquired/i.test(text)) links.push(RESOURCE_LINKS['Acquired']);
    if (it.prompt === 'PRON') links.push(...pronLinks());
    // 去重
    const seen = new Set();
    const uniq = links.filter(l => l && !seen.has(l.url) && seen.add(l.url));
    return { ...it, links: uniq };
  });
}

function dayPlan(date) {
  const week = weekOf(date), wd = parseD(date).getDay();
  const type = wd === 0 ? 'S' : (wd % 2 ? 'A' : 'B');
  const pi = phaseIdx(date);
  if (pi < 0) return { date, week: 0, wd, type, phase: -1, items: [], title: '' };
  const P = PHASES[pi];
  const ctx = { res: resName() };
  if (week === 1 && WEEK1[wd]) {
    const raw = WEEK1[wd].items.map(it => ({ ...it, desc: fill(it.desc, ctx) }));
    return { date, week, wd, type, phase: pi, title: WEEK1[wd].title, items: attachLinks(raw, ctx, week, wd) };
  }
  const slot = type === 'A' ? (wd - 1) / 2 : type === 'B' ? wd / 2 - 1 : 0;
  ctx.pod = P.podcasts[slot % P.podcasts.length];
  ctx.read = P.reading[slot % P.reading.length];
  ctx.wp = WRITING[(week * 3 + slot) % WRITING.length];
  let key = type, title = '';
  if (type === 'A' && pi === 0 && week <= 4) {
    key = 'A_pron';
    const pr = PRON[week - 1];
    ctx.pron = fill(`第 ${week} 周 · ${pr.title}：${pr.focus}。${pr.how}。`, ctx);
    title = '发音专项：' + pr.title;
  }
  if (type === 'S') {
    if (pi === 0) key = (week >= 9 && week % 2 === 0) ? 'S_human' : 'S';
    else if (pi === 1) key = week % 2 === 0 ? 'S_human' : 'S';
    else if (pi === 2) key = week % 2 ? 'S_listen' : 'S_write';
    else key = 'S';
    if (key !== 'S' || pi === 3) title = '真人口语';
  }
  const raw = P.tpl[key].map(it => ({ ...it, desc: fill(it.desc, ctx) }));
  return { date, week, wd, type, phase: pi, title, items: attachLinks(raw, ctx, week, wd) };
}

function getDay(date, create) {
  let r = state.days[date];
  if (!r && create) r = state.days[date] = { items: {}, anki: false, ext: 0, note: '' };
  return r || { items: {}, anki: false, ext: 0, note: '' };
}
function dayRatio(date) {
  const p = dayPlan(date); if (!p.items.length) return 0;
  const r = getDay(date); let n = 0;
  p.items.forEach((_, i) => { if (r.items[i]) n++; });
  return n / p.items.length;
}

/* ========== 工具 ========== */
const $ = s => document.querySelector(s);
function haptic(kind = 'tap') {
  if (state.settings.haptic === false) return false;
  const base = Number(state.settings.hapticMs) || 30;
  const pattern = Array.isArray(kind) ? kind
    : kind === 'done' ? [base, 50, Math.round(base * 1.4)]
    : kind === 'light' ? Math.max(15, Math.round(base * 0.75))
    : base;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      return !!navigator.vibrate(pattern);
    }
  } catch (e) { /* ignore */ }
  return false;
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1800); }
function copyText(text) {
  const done = () => toast('已复制');
  if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done)); }
  else fallbackCopy(text, done);
}
function fallbackCopy(text, cb) {
  const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); cb(); } catch (e) { toast('复制失败'); } ta.remove();
}
function download(name, content, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 100);
}

/* ========== 视图：今日 ========== */
let curDate = null;
function viewToday() {
  const s = state.settings.startDate, t = today();
  if (!curDate) curDate = t < s ? s : t;
  const p = dayPlan(curDate), rec = getDay(curDate);
  let h = `<div class="day-nav">
    <button class="icon-btn" data-act="prev" aria-label="前一天">‹</button>
    <div class="day-title"><div class="big">${fmtCN(curDate)}</div>
      <div class="sub">${curDate === t ? '今天' : `<button class="link" data-act="gotoday">回到今天</button>`}</div></div>
    <button class="icon-btn" data-act="next" aria-label="后一天">›</button></div>`;
  if (t < s) h += `<div class="banner">计划将于 ${fmtCN(s)} 开始，还有 ${diffDays(t, s)} 天。可以先预览每天的安排。</div>`;
  if (p.phase < 0) return h + `<div class="card empty">这一天在计划开始之前。<br><br><button class="btn primary" data-act="gostart">查看第 1 天</button></div>`;

  const done = p.items.filter((_, i) => rec.items[i]).length, pct = Math.round(done / p.items.length * 100);
  h += `<div class="chips"><span class="chip">第 ${p.week} 周</span><span class="chip">第${'一二三四'[p.phase]}阶段 · ${PHASES[p.phase].name}</span>
    <span class="chip">${TYPE_LABEL[p.type]}</span>${p.title ? `<span class="chip gray">${esc(p.title)}</span>` : ''}</div>
    <div class="card"><div class="row"><b class="grow">核心 1 小时</b><span class="muted prog-count" id="prog-count">${done}/${p.items.length}</span></div>
    <div class="progress"><div id="prog-fill" class="${pct === 100 ? 'complete' : ''}" style="width:${pct}%"></div></div></div>`;
  h += p.items.map((it, i) => `<div class="task ${rec.items[i] ? 'done' : ''}" data-act="task" data-i="${i}">
      <div class="check">${rec.items[i] ? '✓' : ''}</div>
      <div class="task-body"><div class="task-top"><span class="time">${it.t}</span><span class="task-title">${esc(it.title)}</span></div>
      <p>${esc(it.desc)}</p>
      ${it.prompt || it.metric || (it.links && it.links.length) ? `<div class="actions">
        ${(it.links || []).map(l => `<a class="btn sm" href="${l.url}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join('')}
        ${it.prompt ? `<button class="btn sm" data-act="copyprompt" data-k="${it.prompt}">复制「${PROMPTS[it.prompt].name}」提示词</button>` : ''}
        ${it.metric ? `<a class="btn sm" href="#metrics">去记录指标</a>` : ''}</div>` : ''}
      </div></div>`).join('');

  h += `<div class="card"><div class="row" style="margin-bottom:4px"><h2 class="grow" style="margin:0">1 小时之外</h2><a class="btn sm" href="https://ankiweb.net/" target="_blank" rel="noopener">AnkiWeb ↗</a></div>
    <div class="toggle-row" data-act="anki"><div class="check ${rec.anki ? 'on' : ''}">${rec.anki ? '✓' : ''}</div><span>Anki 复习 10 分钟</span></div>
    <label class="field"><span>今日泛听（分钟）</span><input type="number" min="0" step="5" data-field="ext" value="${rec.ext || ''}" placeholder="通勤、做饭时听了多久"></label>
    <label class="field"><span>今日笔记</span><textarea data-field="note" placeholder="今天的卡点、心得、想问 AI 的问题…">${esc(rec.note)}</textarea></label></div>`;

  h += `<div class="card"><h2>快速记录表达</h2>
    <div class="grid2"><label class="field"><span>表达</span><input type="text" id="q-expr" placeholder="如 shore up"></label>
    <label class="field"><span>含义</span><input type="text" id="q-mean" placeholder="加强、支撑"></label></div>
    <label class="field"><span>原句（可选）</span><input type="text" id="q-src" placeholder="The central bank cut rates to shore up confidence."></label>
    <button class="btn primary" data-act="quickadd">添加到表达本</button>
    <span class="muted">　今天已记 ${state.expressions.filter(e => e.date === curDate).length} 条</span></div>`;
  return h;
}
function onToday(act, el) {
  if (act === 'prev') curDate = addDays(curDate, -1);
  else if (act === 'next') curDate = addDays(curDate, 1);
  else if (act === 'gotoday') curDate = today();
  else if (act === 'gostart') curDate = state.settings.startDate;
  else if (act === 'task') {
    const r = getDay(curDate, true), i = el.dataset.i;
    const nextDone = !r.items[i];
    r.items[i] = nextDone; r._ts = Date.now(); save();
    // 原地更新 DOM，让进度条增减与点击涟漪动画流畅播放
    el.classList.toggle('done', nextDone);
    const chk = el.querySelector('.check');
    if (chk) {
      chk.textContent = nextDone ? '✓' : '';
      chk.classList.remove('pop'); void chk.offsetWidth;
      if (nextDone) chk.classList.add('pop');
    }
    const p = dayPlan(curDate);
    const done = p.items.filter((_, idx) => r.items[idx]).length;
    const pct = Math.round(done / p.items.length * 100);
    if (nextDone) haptic(pct === 100 ? 'done' : 'light');
    const fillEl = $('#prog-fill'), cntEl = $('#prog-count');
    if (fillEl) {
      fillEl.style.width = pct + '%';
      fillEl.classList.toggle('complete', pct === 100);
      fillEl.classList.add('grow-pulse');
      clearTimeout(fillEl._pt);
      fillEl._pt = setTimeout(() => fillEl.classList.remove('grow-pulse'), 450);
    }
    if (cntEl) {
      cntEl.textContent = `${done}/${p.items.length}`;
      cntEl.classList.remove('bump'); void cntEl.offsetWidth;
      cntEl.classList.add('bump');
      clearTimeout(cntEl._bt);
      cntEl._bt = setTimeout(() => cntEl.classList.remove('bump'), 280);
    }
    return true;
  }
  else if (act === 'anki') {
    const r = getDay(curDate, true); r.anki = !r.anki; r._ts = Date.now(); save();
    if (r.anki) haptic('light');
    const chk = el.querySelector('.check');
    if (chk) {
      chk.classList.toggle('on', r.anki);
      chk.textContent = r.anki ? '✓' : '';
      chk.classList.remove('pop'); void chk.offsetWidth;
      if (r.anki) chk.classList.add('pop');
    }
    return true;
  }
  else if (act === 'quickadd') {
    const expr = $('#q-expr').value.trim(); if (!expr) return toast('请先填写表达');
    state.expressions.unshift({ id: uid(), date: curDate, expr, meaning: $('#q-mean').value.trim(), source: $('#q-src').value.trim(), mine: '', anki: false, used: false, _ts: Date.now() });
    save(); toast('已添加');
    if (state.settings.ankiAuto) pushToAnki({ silent: true });
  } else return false;
  render(); return true;
}

/* ========== 视图：计划 ========== */
function routineList(items, ctx) {
  return `<div class="step-list">${items.map(it => `<div class="step-item"><div class="step-head"><span class="time">${it.t}</span><b>${esc(it.title)}</b></div><div class="step-desc">${esc(fill(it.desc, ctx))}</div></div>`).join('')}</div>`;
}
function viewPlan() {
  const cur = phaseIdx(today());
  let h = `<h1>总计划</h1>
  <div class="card"><h2>目标与现实预期</h2>
  <div class="goal-grid">${GOALS.map(g => `<div class="goal-item">
    <div class="goal-top"><span class="goal-skill">${g.skill}</span><span class="chip">${g.expect}</span></div>
    <div class="goal-main">${g.goal}</div>
    <div class="goal-check">验收：${g.check}</div></div>`).join('')}</div>
  <p class="muted" style="margin:10px 0 0">“接近母语”是长期方向，不是 18 个月的验收标准。</p></div>
  <div class="card"><h2>每周结构</h2>
  <div class="info-list">
    <div class="info-item"><div class="info-top"><b>周一 / 三 / 五</b><span class="chip">A 日 · 听说</span></div></div>
    <div class="info-item"><div class="info-top"><b>周二 / 四 / 六</b><span class="chip">B 日 · 读写</span></div></div>
    <div class="info-item"><div class="info-top"><b>周日</b><span class="chip gray">综合日（长播客 / 真人口语 / 复盘）</span></div></div>
  </div>
  <h3>通用规则</h3><ul class="clean">${RULES.map(r => `<li>${r}</li>`).join('')}</ul></div>
  <h2 style="margin-top:20px">阶段详情</h2>`;
  PHASES.forEach((P, i) => {
    const r = phaseRange(i), ctx = { pod: P.podcasts.join(' / '), read: P.reading.join(' / '), wp: '（每天轮换题目）', pron: '按周轮换：元音 → 难辅音 → 重音与弱读 → 连读与语调', res: resName() };
    const ms = P.milestones.map((m, j) => { const k = `${P.id}-${j}`, on = state.milestones[k];
      return `<div class="toggle-row" data-act="ms" data-k="${k}"><div class="check ${on ? 'on' : ''}">${on ? '✓' : ''}</div><span>${esc(m)}</span></div>`; }).join('');
    const msDone = P.milestones.filter((_, j) => state.milestones[`${P.id}-${j}`]).length;
    const isOpen = i === Math.max(cur, 0);
    h += `<div class="phase ${isOpen ? 'open' : ''}" data-pid="${P.id}"><button type="button" class="phase-head" data-act="phase" aria-expanded="${isOpen}"><div>
      <div class="phase-name">第${'一二三四'[i]}阶段：${P.name} ${i === cur ? '<span class="chip">进行中</span>' : ''}</div>
      <div class="muted">${r.start} ~ ${r.end || '长期'} · ${P.level} · 里程碑 <span class="ms-count">${msDone}/${P.milestones.length}</span></div></div>
      <span class="phase-arrow" aria-hidden="true">⌄</span></button>
      <div class="phase-drawer" style="height:${isOpen ? 'auto' : '0px'}"><div class="phase-body"><p><b>目标：</b>${P.goal}</p><h3>材料</h3><ul class="clean">${P.materials.map(m => `<li>${esc(m)}</li>`).join('')}</ul>
      ${P.tpl.A_pron ? `<h3>第 1–4 周发音专项</h3><div class="step-list">${PRON.map((p, k) => `<div class="step-item"><div class="step-head"><span class="time">第 ${k + 1} 周</span><b>${p.title}</b></div><div class="step-desc">${esc(p.focus)}</div></div>`).join('')}</div>
        <h3>A 日（第 1–4 周）</h3>${routineList(P.tpl.A_pron, ctx)}<h3>A 日（第 5 周起）</h3>` : '<h3>A 日</h3>'}
      ${routineList(P.tpl.A, ctx)}<h3>B 日</h3>${routineList(P.tpl.B, ctx)}
      <h3>周日</h3><p class="muted">${P.sundayNote}</p><h3>验收里程碑</h3>${ms}</div></div></div>`;
  });
  h += `<div class="card"><h2>真人口语渠道（第 3 个月起）</h2><div class="info-list">
    ${CHANNELS.map(c => `<div class="info-item"><div class="info-top"><b>${c.name}</b><span class="chip gray">${c.cost}</span></div><div class="info-note">${c.note}</div></div>`).join('')}</div></div>
  <div class="card"><h2>费用说明</h2><div class="info-list">
    ${COSTS.map(c => `<div class="info-item"><div class="info-top"><b>${c.item}</b></div><div class="info-note">${c.note}</div></div>`).join('')}</div></div>
  <div class="card"><h2>AI 提示词</h2>${Object.entries(PROMPTS).map(([k, p]) => `<div class="row" style="margin-top:12px"><b class="grow">${p.name}</b>
    <button class="btn sm" data-act="copyprompt" data-k="${k}">复制</button></div><div class="prompt-box">${esc(p.text)}</div>`).join('')}</div>`;
  return h;
}
function animateDrawer(box, open) {
  const drawer = box.querySelector('.phase-drawer'), body = box.querySelector('.phase-body');
  if (!drawer || !body) return;
  if (drawer._anim) { drawer._anim.cancel(); drawer._anim = null; }
  if (body._anim) { body._anim.cancel(); body._anim = null; }
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !drawer.animate) {
    drawer.style.height = open ? 'auto' : '0px';
    return;
  }
  // 单次测量目标高度，动画期间内部表格隔离重排，由 GPU 合成位移与透明度以跑满 120Hz
  const startH = drawer.getBoundingClientRect().height;
  const endH = open ? body.offsetHeight : 0;
  drawer.style.willChange = 'height';
  body.style.willChange = 'transform, opacity';
  drawer.style.height = startH + 'px';
  const dAnim = drawer.animate(
    [{ height: startH + 'px' }, { height: endH + 'px' }],
    { duration: open ? 320 : 250, easing: open ? 'cubic-bezier(0.22, 1, 0.36, 1)' : 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' }
  );
  const bAnim = body.animate(
    open
      ? [{ opacity: 0, transform: 'translate3d(0, -10px, 0)' }, { opacity: 1, transform: 'translate3d(0, 0, 0)' }]
      : [{ opacity: 1, transform: 'translate3d(0, 0, 0)' }, { opacity: 0, transform: 'translate3d(0, -8px, 0)' }],
    { duration: open ? 260 : 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
  );
  drawer._anim = dAnim; body._anim = bAnim;
  dAnim.onfinish = () => {
    drawer.style.height = open ? 'auto' : '0px';
    drawer.style.willChange = '';
    body.style.willChange = '';
    dAnim.cancel(); bAnim.cancel();
    drawer._anim = null; body._anim = null;
  };
}
function onPlan(act, el) {
  if (act === 'phase') {
    const box = el.closest('.phase');
    if (box) {
      const next = !box.classList.contains('open');
      box.classList.toggle('open', next);
      el.setAttribute('aria-expanded', String(next));
      animateDrawer(box, next);
    }
    return true;
  }
  if (act === 'ms') {
    const k = el.dataset.k, next = !state.milestones[k];
    state.milestones[k] = next; save();
    if (next) haptic('light');
    const chk = el.querySelector('.check');
    if (chk) { chk.classList.toggle('on', next); chk.textContent = next ? '✓' : ''; chk.classList.remove('pop'); void chk.offsetWidth; if (next) chk.classList.add('pop'); }
    const box = el.closest('.phase'), pid = box && box.dataset.pid;
    const P = PHASES.find(p => p.id === pid), cnt = box && box.querySelector('.ms-count');
    if (P && cnt) cnt.textContent = `${P.milestones.filter((_, j) => state.milestones[`${P.id}-${j}`]).length}/${P.milestones.length}`;
    return true;
  }
  return false;
}

/* ========== 视图：打卡 ========== */
let curWeek = null;
function streak() {
  const s = state.settings.startDate; let d = today(), n = 0;
  if (dayRatio(d) < 1) d = addDays(d, -1);
  while (d >= s && dayRatio(d) === 1) { n++; d = addDays(d, -1); }
  return n;
}
function viewCheckin() {
  const t = today(), s = state.settings.startDate, nowWeek = t < s ? 1 : weekOf(t);
  if (!curWeek) curWeek = nowWeek;
  const ws = weekStart(curWeek), wr = state.weeks[curWeek] || {};
  let ext = 0; const cells = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(ws, i), p = dayPlan(d), r = getDay(d), ratio = dayRatio(d);
    ext += Number(r.ext) || 0;
    cells.push(`<div class="cell ${d === t ? 'today' : ''}" data-act="goday" data-d="${d}"><div class="d">${WD[p.wd].slice(1)}</div>
      <div class="ty">${fmtShort(d)} · ${p.type === 'S' ? '综' : p.type}</div>
      <div class="st"><span class="dot ${ratio === 1 ? 'full' : ratio > 0 ? 'part' : ''}"></span></div><div class="ty">${r.anki ? 'Anki✓' : 'Anki–'}</div></div>`);
  }
  const we = addDays(ws, 6), newExpr = state.expressions.filter(e => e.date >= ws && e.date <= we).length;
  const fullDays = Object.keys(state.days).filter(d => dayRatio(d) === 1).length;
  const ankiDays = Object.values(state.days).filter(r => r.anki).length;
  const totalExt = Object.values(state.days).reduce((a, r) => a + (Number(r.ext) || 0), 0);

  let heat = '';
  const maxW = Math.max(nowWeek, curWeek, 4);
  for (let w = 1; w <= maxW; w++) {
    heat += '<div class="col">';
    for (let i = 0; i < 7; i++) {
      const d = addDays(weekStart(w), i), ratio = dayRatio(d), lv = ratio === 0 ? 0 : ratio < .5 ? 1 : ratio < 1 ? 2 : (getDay(d).anki ? 4 : 3);
      heat += `<div class="hc l${lv} ${d > t ? 'future' : ''}" title="${d}" data-act="goday" data-d="${d}"></div>`;
    }
    heat += '</div>';
  }
  return `<h1>打卡</h1>
  <div class="card"><div class="stats">
    <div class="stat"><div class="n">${streak()}</div><div class="l">连续完成（天）</div></div>
    <div class="stat"><div class="n">${fullDays}</div><div class="l">累计完成核心 1 小时</div></div>
    <div class="stat"><div class="n">${ankiDays}</div><div class="l">Anki 打卡天数</div></div>
    <div class="stat"><div class="n">${(totalExt / 60).toFixed(1)}</div><div class="l">累计泛听（小时）</div></div>
    <div class="stat"><div class="n">${state.expressions.length}</div><div class="l">表达总数</div></div></div></div>
  <div class="card"><h2>每日热力图</h2><div class="heat">${heat}</div>
    <p class="muted">每列是一周（周一到周日）。颜色越深完成度越高，最深色表示核心 1 小时 + Anki 都完成。点格子可以跳到那一天。</p></div>
  <div class="card"><div class="day-nav"><button class="icon-btn" data-act="wprev">‹</button>
    <div class="day-title"><div class="big">第 ${curWeek} 周</div><div class="sub">${ws} ~ ${we}${curWeek <= 4 && phaseIdx(ws) === 0 ? ' · 发音：' + PRON[curWeek - 1].title : ''}</div></div>
    <button class="icon-btn" data-act="wnext">›</button></div>
    <div class="week-grid">${cells.join('')}</div>
    <p class="muted legend"><span><i class="dot full"></i>完成</span><span><i class="dot part"></i>部分完成</span><span><i class="dot"></i>未开始</span><span>· 点某一天去勾选任务</span></p>
    <div class="stats" style="margin-top:12px">
      <div class="stat"><div class="n">${(ext / 60).toFixed(1)}</div><div class="l">本周泛听（小时）· 目标 3+</div></div>
      <div class="stat"><div class="n">${newExpr}</div><div class="l">本周新增表达</div></div></div>
    <div class="toggle-row" data-act="human"><div class="check ${wr.human ? 'on' : ''}">${wr.human ? '✓' : ''}</div><span>本周进行了真人口语</span></div>
    <h3>周复盘</h3>
    <label class="field"><span>最大进步</span><textarea data-wfield="progress">${esc(wr.progress)}</textarea></label>
    <label class="field"><span>最大卡点</span><textarea data-wfield="block">${esc(wr.block)}</textarea></label>
    <label class="field"><span>下周调整</span><textarea data-wfield="adjust">${esc(wr.adjust)}</textarea></label></div>`;
}
function onCheckin(act, el) {
  if (act === 'wprev') curWeek = Math.max(1, curWeek - 1);
  else if (act === 'wnext') curWeek++;
  else if (act === 'goday') { curDate = el.dataset.d; goTo('today'); return true; }
  else if (act === 'human') {
    const w = state.weeks[curWeek] = state.weeks[curWeek] || {}; w.human = !w.human; w._ts = Date.now(); save();
    if (w.human) haptic('light');
    const chk = el.querySelector('.check');
    if (chk) { chk.classList.toggle('on', w.human); chk.textContent = w.human ? '✓' : ''; chk.classList.remove('pop'); void chk.offsetWidth; if (w.human) chk.classList.add('pop'); }
    return true;
  }
  else return false;
  render(); return true;
}

/* ========== 视图：指标 ========== */
const METRICS = [
  { k: 'wpm', name: '阅读速度', unit: 'WPM' },
  { k: 'listen', name: '听力要点正确数', unit: '/5' },
  { k: 'speak', name: '连续口语时长', unit: '分钟' },
  { k: 'write', name: '20 分钟写作字数', unit: '词' },
];
function chart(m, rows) {
  const pts = rows.filter(r => r[m.k] !== '' && r[m.k] != null && !isNaN(r[m.k])).map(r => ({ d: r.date, v: Number(r[m.k]) }));
  const last = pts.length ? pts[pts.length - 1].v : '–';
  let svg = '';
  if (pts.length) {
    const W = 300, H = 110, pad = 14, vs = pts.map(p => p.v), min = Math.min(...vs), max = Math.max(...vs), span = max - min || 1;
    const xy = pts.map((p, i) => [pts.length === 1 ? W / 2 : pad + i * (W - 2 * pad) / (pts.length - 1), H - pad - (p.v - min) / span * (H - 2 * pad)]);
    svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="${xy.map(p => p.join(',')).join(' ')}"/>
      ${xy.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="var(--accent)"><title>${pts[i].d}: ${pts[i].v}</title></circle>`).join('')}</svg>`;
  } else svg = `<div class="empty" style="padding:30px 0">暂无数据</div>`;
  return `<div class="chart"><div class="ct"><span>${m.name}</span><b>${last} ${pts.length ? m.unit : ''}</b></div>${svg}</div>`;
}
function viewMetrics() {
  const s = state.settings.startDate, t = today(), rows = [...state.metrics].sort((a, b) => a.date < b.date ? -1 : 1);
  let w = 1; while (weekStart(w) < t && addDays(weekStart(w), 6) < t) w += 4;
  return `<h1>核心指标</h1>
  <div class="banner">每 4 周测一次。下一次：第 ${w} 周（${weekStart(w)} ~ ${addDays(weekStart(w), 6)}）</div>
  <div class="card"><div class="charts">${METRICS.map(m => chart(m, rows)).join('')}</div></div>
  <div class="card"><h2>新增记录</h2>
    <div class="grid2"><label class="field"><span>日期</span><input type="date" id="m-date" value="${t < s ? s : t}"></label>
    <label class="field"><span>阅读速度（WPM）</span><input type="number" id="m-wpm" placeholder="字数 ÷ 分钟数"></label>
    <label class="field"><span>听力要点正确数（0–5）</span><input type="number" id="m-listen" min="0" max="5"></label>
    <label class="field"><span>连续口语时长（分钟）</span><input type="number" id="m-speak" step="0.5"></label>
    <label class="field"><span>20 分钟写作字数</span><input type="number" id="m-write"></label>
    <label class="field"><span>备注</span><input type="text" id="m-note"></label></div>
    <button class="btn primary" data-act="addmetric">保存</button></div>
  <div class="card"><h2>历史记录</h2>${rows.length ? `<div class="table-wrap"><table><tr><th>日期</th><th>WPM</th><th>听力</th><th>口语</th><th>写作</th><th>备注</th><th></th></tr>
    ${rows.map(r => `<tr><td>${r.date}</td><td>${esc(r.wpm)}</td><td>${esc(r.listen)}</td><td>${esc(r.speak)}</td><td>${esc(r.write)}</td><td class="muted">${esc(r.note)}</td>
    <td><button class="btn sm danger" data-act="delmetric" data-id="${r.id}">删除</button></td></tr>`).join('')}</table></div>` : '<div class="empty">还没有记录。第 1 周的 4 项基线测完后记在这里。</div>'}
  <h3>测量方法</h3><ul class="clean muted">
    <li>阅读速度：800 词左右的《经济学人》文章计时，WPM = 字数 ÷ 分钟数</li>
    <li>听力：盲听 1 期约 20 分钟轻松向 YouTube 播客（如 Waveform / Wendover），写 5 个要点，对照 YouTube 文稿数出正确个数</li>
    <li>口语：与 AI 对话时，没有超过 5 秒卡顿的最长连续时间</li>
    <li>写作：20 分钟内写完的、可读的英文字数</li></ul></div>`;
}
function onMetrics(act, el) {
  if (act === 'addmetric') {
    const v = id => $('#m-' + id).value.trim();
    if (!v('date')) return toast('请选择日期'), true;
    if (!['wpm', 'listen', 'speak', 'write'].some(k => v(k))) return toast('至少填写一项指标'), true;
    state.metrics.push({ id: uid(), date: v('date'), wpm: v('wpm'), listen: v('listen'), speak: v('speak'), write: v('write'), note: v('note'), _ts: Date.now() });
    save(); toast('已保存');
  } else if (act === 'delmetric') {
    if (!confirm('删除这条记录？')) return true;
    state.deleted[el.dataset.id] = Date.now();
    state.metrics = state.metrics.filter(m => m.id !== el.dataset.id); save();
  } else return false;
  render(); return true;
}

/* ========== 视图：表达本 ========== */
const exprUI = { q: '', filter: 'all', form: false, edit: null };
function viewExpr() {
  const q = exprUI.q.toLowerCase();
  const list = state.expressions.filter(e => (exprUI.filter === 'all' || (exprUI.filter === 'noanki' && !e.anki) || (exprUI.filter === 'unused' && !e.used))
    && (!q || [e.expr, e.meaning, e.source, e.mine].join(' ').toLowerCase().includes(q)));
  const ed = exprUI.edit ? state.expressions.find(e => e.id === exprUI.edit) || {} : {};
  const pending = state.expressions.filter(e => !e.anki).length;
  return `<h1>表达本</h1>
  <div class="card"><div class="row"><input type="text" class="grow" style="width:auto;min-width:140px" id="e-q" placeholder="搜索表达、含义、例句…" value="${esc(exprUI.q)}">
    <select id="e-filter" style="width:auto"><option value="all" ${exprUI.filter === 'all' ? 'selected' : ''}>全部</option><option value="noanki" ${exprUI.filter === 'noanki' ? 'selected' : ''}>未加入 Anki</option><option value="unused" ${exprUI.filter === 'unused' ? 'selected' : ''}>还没用过</option></select>
    <button class="btn primary" data-act="eform">${exprUI.form ? '收起' : '＋ 新增'}</button></div>
    <div class="row" style="margin-top:10px"><span class="muted grow">共 ${state.expressions.length} 条，${pending} 条未加入 Anki</span>
    <button class="btn sm primary" data-act="ankipush" ${pending ? '' : 'disabled'}>一键导入 Anki</button>
    <button class="btn sm" data-act="eanki" ${pending ? '' : 'disabled'}>导出智能文件</button></div></div>
  ${exprUI.form ? `<div class="card"><h2>${exprUI.edit ? '编辑' : '新增'}表达</h2>
    <div class="grid2"><label class="field"><span>表达 *</span><input type="text" id="e-expr" value="${esc(ed.expr)}" placeholder="shore up"></label>
    <label class="field"><span>含义</span><input type="text" id="e-mean" value="${esc(ed.meaning)}" placeholder="加强、支撑（摇摇欲坠的东西）"></label></div>
    <label class="field"><span>原句（出处）</span><textarea id="e-src" placeholder="The central bank cut rates to shore up confidence. (The Economist)">${esc(ed.source)}</textarea></label>
    <label class="field"><span>我的造句</span><textarea id="e-mine" placeholder="The company is raising prices to shore up its margins.">${esc(ed.mine)}</textarea></label>
    <button class="btn primary" data-act="esave">保存</button> ${exprUI.edit ? '<button class="btn" data-act="ecancel">取消</button>' : ''}</div>` : ''}
  ${list.length ? list.map(e => `<div class="expr"><div class="expr-head"><span class="expr-word">${esc(e.expr)}</span><span class="muted">${e.date}</span></div>
    ${e.meaning ? `<div>${esc(e.meaning)}</div>` : ''}${e.source ? `<div class="src">${esc(e.source)}</div>` : ''}${e.mine ? `<div class="mine">${esc(e.mine)}</div>` : ''}
    <div class="flags"><button class="flag ${e.anki ? 'on' : ''}" data-act="eflag" data-f="anki" data-id="${e.id}">${e.anki ? '✓ ' : ''}已加入 Anki</button>
    <button class="flag ${e.used ? 'on' : ''}" data-act="eflag" data-f="used" data-id="${e.id}">${e.used ? '✓ ' : ''}已在口语/写作中用过</button>
    <span class="grow"></span><button class="link" data-act="eedit" data-id="${e.id}">编辑</button>
    <button class="link" style="color:var(--danger)" data-act="edel" data-id="${e.id}">删除</button></div></div>`).join('')
    : `<div class="card empty">${state.expressions.length ? '没有符合条件的表达' : '还没有表达。阅读、听播客时遇到地道搭配就记下来。'}</div>`}`;
}
function afterExpr() {
  const f = $('#e-filter'); if (f) f.value = exprUI.filter;
  const q = $('#e-q'); if (q) q.oninput = () => { exprUI.q = q.value; const pos = q.selectionStart; render(); const n = $('#e-q'); n.focus(); n.setSelectionRange(pos, pos); };
  if (f) f.onchange = () => { exprUI.filter = f.value; render(); };
}
function onExpr(act, el) {
  const id = el.dataset.id, find = () => state.expressions.find(e => e.id === id);
  if (act === 'eform') { exprUI.form = !exprUI.form; exprUI.edit = null; }
  else if (act === 'ecancel') { exprUI.form = false; exprUI.edit = null; }
  else if (act === 'eedit') { exprUI.form = true; exprUI.edit = id; window.scrollTo(0, 0); }
  else if (act === 'esave') {
    const expr = $('#e-expr').value.trim(); if (!expr) return toast('请填写表达'), true;
    const data = { expr, meaning: $('#e-mean').value.trim(), source: $('#e-src').value.trim(), mine: $('#e-mine').value.trim(), _ts: Date.now() };
    const target = exprUI.edit && state.expressions.find(e => e.id === exprUI.edit);
    if (target) Object.assign(target, data);
    else state.expressions.unshift({ id: uid(), date: today(), anki: false, used: false, ...data });
    exprUI.form = false; exprUI.edit = null; save(); toast('已保存');
    if (state.settings.ankiAuto) pushToAnki({ silent: true });
  }
  else if (act === 'eflag') { const e = find(); e[el.dataset.f] = !e[el.dataset.f]; e._ts = Date.now(); save(); }
  else if (act === 'edel') { if (!confirm('删除这条表达？')) return true; state.deleted[id] = Date.now(); state.expressions = state.expressions.filter(e => e.id !== id); save(); }
  else if (act === 'ankipush') { pushToAnki({ silent: false }); return true; }
  else if (act === 'eanki') {
    const list = state.expressions.filter(e => !e.anki);
    const deck = (state.settings.ankiDeck || 'English Expressions').trim();
    const lines = [
      '#separator:tab',
      '#html:false',
      '#notetype:Cloze',
      '#deck:' + deck,
      '#tags column:3',
      ...list.map(e => {
        const c = buildCloze(e);
        return c.front + '\t' + c.back + '\tenglish-plan';
      }),
    ];
    download(`anki-${today()}.txt`, lines.join('\n'), 'text/plain;charset=utf-8');
    if (confirm(`已导出 ${list.length} 条（已内置 Cloze 模板与「${deck}」牌组头信息，Anki / AnkiDroid 导入时无需手动选配置）。\n\n是否把这些表达标记为"已加入 Anki"？`)) { const now = Date.now(); list.forEach(e => { e.anki = true; e._ts = now; }); save(); }
  }
  else return false;
  render(); return true;
}

/* ========== Anki 无感自动化导入（AnkiConnect + 智能文件头） ========== */
function buildCloze(e) {
  const clean = s => String(s || '').replace(/[\t\r\n]+/g, ' ').trim();
  const src = clean(e.source), ex = clean(e.expr), mean = clean(e.meaning), mine = clean(e.mine);
  const i = src.toLowerCase().indexOf(ex.toLowerCase());
  const front = i >= 0
    ? src.slice(0, i) + '{{c1::' + src.slice(i, i + ex.length) + '}}' + src.slice(i + ex.length)
    : `{{c1::${ex}}}${src ? ' — ' + src : ''}`;
  const back = mean + (mine ? (mean ? ' ｜ ' : '') + mine : '');
  return { front, back };
}

async function ankiCall(action, params = {}) {
  const url = (state.settings.ankiUrl || 'http://127.0.0.1:8765').trim();
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, version: 6, params }),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.result;
}

let ankiBusy = false;
async function pushToAnki({ silent = false } = {}) {
  if (ankiBusy) return;
  const list = state.expressions.filter(e => !e.anki);
  if (!list.length) {
    if (!silent) toast('没有待导入的表达');
    return;
  }
  ankiBusy = true;
  try {
    const deck = (state.settings.ankiDeck || 'English Expressions').trim();
    await ankiCall('createDeck', { deck });
    const models = await ankiCall('modelNames');
    const clozeModel = models.find(m => /^cloze$/i.test(m)) || models.find(m => /cloze|填空/i.test(m)) || 'Cloze';
    const fields = await ankiCall('modelFieldNames', { modelName: clozeModel });
    const f1 = fields[0] || 'Text', f2 = fields[1] || 'Back Extra';
    let added = 0, skipped = 0;
    const now = Date.now();
    for (const e of list) {
      const c = buildCloze(e);
      try {
        await ankiCall('addNote', {
          note: {
            deckName: deck,
            modelName: clozeModel,
            fields: { [f1]: c.front, [f2]: c.back },
            options: { allowDuplicate: false, duplicateScope: 'deck' },
            tags: ['english-plan'],
          },
        });
        e.anki = true; e._ts = now; added++;
      } catch (err) {
        if (/duplicate/i.test(String(err.message))) {
          e.anki = true; e._ts = now; skipped++;
        } else {
          throw err;
        }
      }
    }
    if (added > 0 || skipped > 0) {
      save();
      render('expr');
      // 触发 Anki Desktop 同步到 AnkiWeb，让手机 AnkiDroid 自动收到新卡
      try { await ankiCall('sync'); } catch (e) { /* 未登录 AnkiWeb 时忽略 */ }
    }
    if (!silent) {
      toast(added ? `已直推 ${added} 条到 Anki 并触发同步` + (skipped ? `（跳过 ${skipped} 条重复）` : '') : `已跳过 ${skipped} 条重复表达`);
    } else if (added > 0) {
      toast(`已自动导入 ${added} 条到 Anki`);
    }
  } catch (err) {
    if (!silent) {
      toast('未连上本机 Anki（手机端请点「导出智能文件」，电脑端需打开 Anki 并配好 AnkiConnect）');
    }
  } finally {
    ankiBusy = false;
  }
}

/* ========== 云同步（GitHub 私有 Gist） ========== */
function loadSyncCfg() {
  try { return Object.assign({ token: '', gistId: '', lastSync: 0 }, JSON.parse(localStorage.getItem(SYNC_KEY) || '{}')); }
  catch (e) { return { token: '', gistId: '', lastSync: 0 }; }
}
let syncCfg = loadSyncCfg();
const syncUI = { status: syncCfg.token ? 'idle' : 'off', msg: '' };
let syncTimer = null, syncInFlight = false;

function saveSyncCfg() {
  try { localStorage.setItem(SYNC_KEY, JSON.stringify(syncCfg)); } catch (e) { /* ignore */ }
}

function mergeStates(local, remote) {
  if (!remote || !remote.version) return local;
  const d = defaultState();
  const L = { ...d, ...local, deleted: { ...(local.deleted || {}) } };
  const R = { ...d, ...remote, deleted: { ...(remote.deleted || {}) } };
  const lTs = L.updatedAt || 0, rTs = R.updatedAt || 0;

  // 合并删除记录（保留 90 天内的）
  const cutoff = Date.now() - 90 * 864e5;
  const deleted = {};
  for (const id of new Set([...Object.keys(L.deleted), ...Object.keys(R.deleted)])) {
    const ts = Math.max(L.deleted[id] || 0, R.deleted[id] || 0);
    if (ts > cutoff) deleted[id] = ts;
  }

  // 按 key 合并对象（days / weeks）
  const mergeMap = (a, b) => {
    const out = {};
    for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
      if (!a[k]) out[k] = b[k];
      else if (!b[k]) out[k] = a[k];
      else out[k] = ((b[k]._ts || rTs) > (a[k]._ts || lTs)) ? b[k] : a[k];
    }
    return out;
  };

  // 按 id 合并列表（metrics / expressions）
  const mergeList = (a, b) => {
    const map = new Map();
    for (const item of (a || [])) if (item && item.id) map.set(item.id, item);
    for (const item of (b || [])) {
      if (!item || !item.id) continue;
      const cur = map.get(item.id);
      if (!cur || (item._ts || rTs) > (cur._ts || lTs)) map.set(item.id, item);
    }
    return [...map.values()].filter(item => {
      const delTs = deleted[item.id];
      return !delTs || (item._ts || 0) > delTs;
    });
  };

  const expressions = mergeList(L.expressions, R.expressions).sort((a, b) => (b._ts || 0) - (a._ts || 0));
  const metrics = mergeList(L.metrics, R.metrics).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const milestones = {};
  for (const k of new Set([...Object.keys(L.milestones || {}), ...Object.keys(R.milestones || {})])) {
    milestones[k] = !!(L.milestones[k] || R.milestones[k]);
  }

  return {
    version: 1,
    updatedAt: Math.max(lTs, rTs),
    settings: rTs > lTs ? { ...L.settings, ...R.settings } : { ...R.settings, ...L.settings },
    days: mergeMap(L.days, R.days),
    weeks: mergeMap(L.weeks, R.weeks),
    metrics,
    expressions,
    milestones,
    deleted,
  };
}

async function gistApi(path, opts = {}) {
  const res = await fetch('https://api.github.com' + path, {
    ...opts,
    headers: {
      'Accept': 'application/vnd.github+json',
      'Authorization': 'Bearer ' + syncCfg.token,
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.headers || {}),
    },
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try { const j = await res.json(); if (j && j.message) msg = j.message; } catch (e) { /* ignore */ }
    if (res.status === 401) msg = 'Token 无效或已过期';
    else if (res.status === 404) msg = '找不到对应的 Gist（可清空 Gist ID 重新自动查找）';
    throw new Error(msg);
  }
  return res.json();
}

async function findOrCreateGist() {
  if (syncCfg.gistId) {
    try { return await gistApi('/gists/' + encodeURIComponent(syncCfg.gistId)); }
    catch (e) { if (!e.message.includes('找不到')) throw e; syncCfg.gistId = ''; }
  }
  const list = await gistApi('/gists?per_page=100');
  const found = list.find(g => g.files && g.files[GIST_FILE]);
  if (found) {
    syncCfg.gistId = found.id;
    saveSyncCfg();
    return await gistApi('/gists/' + encodeURIComponent(found.id));
  }
  const created = await gistApi('/gists', {
    method: 'POST',
    body: JSON.stringify({
      description: 'English Plan 云同步数据（自动生成，请勿手动修改）',
      public: false,
      files: { [GIST_FILE]: { content: JSON.stringify(state, null, 2) } },
    }),
  });
  syncCfg.gistId = created.id;
  saveSyncCfg();
  return created;
}

function updateSyncUI() {
  const pill = typeof document !== 'undefined' && document.getElementById('sync-pill');
  if (!pill) return;
  pill.className = 'sync-pill ' + (syncUI.status === 'ok' ? 'ok' : syncUI.status === 'syncing' ? 'syncing' : syncUI.status === 'err' ? 'err' : '');
  const txt = pill.querySelector('.stxt');
  if (!syncCfg.token) txt.textContent = '未开启云同步';
  else if (syncUI.status === 'syncing') txt.textContent = '同步中…';
  else if (syncUI.status === 'err') txt.textContent = '同步失败（点重试）';
  else if (syncCfg.lastSync) {
    const dt = new Date(syncCfg.lastSync);
    txt.textContent = `已同步 ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  } else txt.textContent = '已连接 Gist';
}

async function syncNow({ silent = false, push = true } = {}) {
  if (!syncCfg.token) {
    if (!silent) { goTo('settings'); toast('请先在设置中填写 GitHub Token'); }
    return;
  }
  if (syncInFlight) return;
  syncInFlight = true;
  syncUI.status = 'syncing'; syncUI.msg = '';
  updateSyncUI();
  try {
    const gist = await findOrCreateGist();
    const file = gist.files && gist.files[GIST_FILE];
    let remote = null;
    if (file && file.content) {
      try { remote = JSON.parse(file.content); } catch (e) { /* ignore malformed */ }
    }
    const before = JSON.stringify(state);
    const merged = remote ? mergeStates(state, remote) : state;
    const remoteStr = remote ? JSON.stringify(remote) : '';
    const mergedStr = JSON.stringify(merged);
    if (mergedStr !== before) {
      state = merged;
      saveLocal();
    }
    if (push && mergedStr !== remoteStr) {
      await gistApi('/gists/' + encodeURIComponent(syncCfg.gistId), {
        method: 'PATCH',
        body: JSON.stringify({ files: { [GIST_FILE]: { content: JSON.stringify(state, null, 2) } } }),
      });
    }
    syncCfg.lastSync = Date.now();
    saveSyncCfg();
    syncUI.status = 'ok'; syncUI.msg = '';
    if (!silent) toast('同步完成');
    if (mergedStr !== before || current() === 'settings') renderAll();
    if (state.settings.ankiAuto && state.expressions.some(e => !e.anki)) pushToAnki({ silent: true });
  } catch (e) {
    syncUI.status = 'err'; syncUI.msg = e.message;
    if (!silent) toast('同步失败：' + e.message);
    if (current() === 'settings') render();
  } finally {
    syncInFlight = false;
    updateSyncUI();
  }
}

function scheduleSync() {
  if (!syncCfg.token) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => syncNow({ silent: true, push: true }), 2000);
}

/* ========== 视图：设置 ========== */
let showToken = false;
function viewSettings() {
  const a = state.settings.accent;
  const hOn = state.settings.haptic !== false;
  const hMs = Number(state.settings.hapticMs) || 30;
  const connected = !!syncCfg.token;
  const lastText = syncCfg.lastSync ? new Date(syncCfg.lastSync).toLocaleString() : '尚未同步';
  return `<h1>设置</h1>
  <div class="card"><h2>计划</h2>
    <label class="field"><span>开始日期（建议选周一）</span><input type="date" id="s-start" value="${state.settings.startDate}"></label>
    <label class="field"><span>发音方向</span><select id="s-accent"><option value="">还没决定</option><option value="us" ${a === 'us' ? 'selected' : ''}>美音 · Rachel's English</option><option value="uk" ${a === 'uk' ? 'selected' : ''}>英音 · BBC Learning English</option></select></label></div>
  <div class="card"><h2>交互与振动（移动端）</h2>
    <div class="toggle-row" data-act="togglehaptic"><div class="check ${hOn ? 'on' : ''}">${hOn ? '✓' : ''}</div><span>切换页面与打钩时启用振动反馈</span></div>
    <label class="field" style="margin-top:8px"><span>振动强度</span>
      <select id="s-hms" ${hOn ? '' : 'disabled'}>
        <option value="18" ${hMs === 18 ? 'selected' : ''}>轻（18ms）</option>
        <option value="30" ${hMs === 30 ? 'selected' : ''}>中（30ms · 推荐）</option>
        <option value="50" ${hMs === 50 ? 'selected' : ''}>强（50ms）</option>
      </select></label>
    <div class="row"><button class="btn sm" data-act="testhaptic">测试振动</button><span class="muted" id="haptic-diag"></span></div>
    <p class="muted" style="margin:8px 0 0">若点测试仍无震感，请检查手机「设置 → 声音与振动 → 触感反馈 / 系统触感」是否开启，以及是否关闭了省电/免打扰模式。</p></div>
  <div class="card"><h2>云同步（GitHub 私有 Gist）</h2>
    ${connected
      ? `<div class="chips"><span class="chip ${syncUI.status === 'err' ? 'gray' : 'ok'}">${syncUI.status === 'syncing' ? '同步中…' : syncUI.status === 'err' ? '同步失败' : '已连接'}</span>
          <span class="chip gray">上次同步：${lastText}</span></div>
          ${syncUI.msg ? `<div class="banner">错误：${esc(syncUI.msg)}</div>` : ''}`
      : `<p class="muted">把打卡、指标和表达本自动同步到你的 <b>GitHub 私有 Gist</b>，在电脑、安卓手机和 iPad 上实时共享。Token 只保存在当前设备浏览器里。</p>
         <ol class="sync-steps">
           <li>打开 <a href="https://github.com/settings/tokens/new?description=English%20Plan%20Sync&scopes=gist" target="_blank" rel="noopener">GitHub 新建 Token 页面</a>（已自动勾选 <code>gist</code> 权限）</li>
           <li>有效期选 <b>No expiration</b>（或 1 年），点 <b>Generate token</b> 并复制</li>
           <li>粘贴到下方并点「连接并同步」；换新设备时只需再粘一次 Token，会自动找到云端数据</li>
         </ol>`}
    <label class="field"><span>GitHub Token（仅需 gist 权限）</span>
      <div class="token-row"><input type="${showToken ? 'text' : 'password'}" id="g-token" value="${esc(syncCfg.token)}" placeholder="ghp_xxxxxxxxxxxxxxxxxxxx" autocomplete="off">
      <button type="button" class="btn sm" data-act="toggletok">${showToken ? '隐藏' : '显示'}</button></div></label>
    <label class="field"><span>Gist ID（留空会自动查找或创建私有 Gist）</span>
      <input type="text" id="g-id" value="${esc(syncCfg.gistId)}" placeholder="自动填充"></label>
    <div class="row">
      <button class="btn primary" data-act="gconnect">${connected ? '立即同步' : '连接并同步'}</button>
      ${syncCfg.gistId ? `<a class="btn" href="https://gist.github.com/${encodeURIComponent(syncCfg.gistId)}" target="_blank" rel="noopener">查看 Gist</a>` : ''}
      ${connected ? `<button class="btn danger" data-act="gdisconnect">断开连接</button>` : ''}
    </div></div>
  <div class="card"><h2>Anki 无感自动导入</h2>
    <p class="muted">电脑端安装 <b>AnkiConnect</b> 插件后，打开网页或新增表达可自动直推到 Anki 并触发 AnkiWeb 同步到手机；手机端可使用「导出智能文件」直接导入 AnkiDroid。</p>
    <div class="toggle-row" data-act="toggleankiauto"><div class="check ${state.settings.ankiAuto ? 'on' : ''}">${state.settings.ankiAuto ? '✓' : ''}</div><span>检测到本机 Anki 运行时，自动导入未加入的表达</span></div>
    <div class="grid2" style="margin-top:8px">
      <label class="field"><span>目标牌组名称</span><input type="text" id="s-adeck" value="${esc(state.settings.ankiDeck || 'English Expressions')}" placeholder="English Expressions"></label>
      <label class="field"><span>AnkiConnect 地址</span><input type="text" id="s-aurl" value="${esc(state.settings.ankiUrl || 'http://127.0.0.1:8765')}" placeholder="http://127.0.0.1:8765"></label>
    </div>
    <div class="row">
      <button class="btn sm" data-act="ankitest">测试连接</button>
      <button class="btn sm" data-act="ankicors">复制 CORS 配置</button>
      <span class="muted" id="anki-diag"></span>
    </div>
    <ol class="sync-steps" style="margin-top:10px">
      <li>电脑打开 Anki → <b>工具 → 插件 → 获取插件</b>，输入代码 <code>2055492159</code> 安装 <b>AnkiConnect</b></li>
      <li>在插件列表选中 <b>AnkiConnect → 配置</b>，把上方复制的配置里的 <code>webCorsOriginList</code> 粘贴进去，重启 Anki</li>
      <li>保持 Anki 开启，点击上方「测试连接」成功即可开启无感自动导入</li>
    </ol></div>
  <div class="card"><h2>本地备份</h2>
    <p class="muted">最后修改：${state.updatedAt ? new Date(state.updatedAt).toLocaleString() : '暂无记录'}</p>
    <div class="row"><button class="btn" data-act="export">导出备份（JSON）</button>
    <button class="btn" data-act="import">导入备份</button><input type="file" id="s-file" accept=".json,application/json" hidden>
    <button class="btn danger" data-act="reset">清空所有数据</button></div></div>`;
}
function afterSettings() {
  const st = $('#s-start'), ac = $('#s-accent'), hm = $('#s-hms'), ad = $('#s-adeck'), au = $('#s-aurl'), f = $('#s-file');
  st.onchange = () => { if (!st.value) return; state.settings.startDate = st.value; curDate = null; curWeek = null; save(); renderAll(); toast('开始日期已更新'); };
  ac.onchange = () => { state.settings.accent = ac.value; save(); renderAll(); toast('已保存'); };
  if (hm) hm.onchange = () => { state.settings.hapticMs = Number(hm.value) || 30; save(); haptic('tap'); toast('振动强度已更新'); };
  if (ad) ad.onchange = () => { state.settings.ankiDeck = ad.value.trim() || 'English Expressions'; save(); toast('牌组名称已保存'); };
  if (au) au.onchange = () => { state.settings.ankiUrl = au.value.trim() || 'http://127.0.0.1:8765'; save(); toast('AnkiConnect 地址已保存'); };
  f.onchange = () => {
    const file = f.files[0]; if (!file) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const s = JSON.parse(rd.result); if (!s || !s.version || !s.settings) throw new Error('格式不正确');
        if (!confirm('导入会覆盖当前所有数据，确定吗？')) return;
        localStorage.setItem(KEY, JSON.stringify(s)); state = loadState(); curDate = null; curWeek = null; save(); toast('导入成功'); renderAll();
      } catch (e) { toast('导入失败：' + e.message); }
    };
    rd.readAsText(file);
  };
}
function onSettings(act) {
  if (act === 'export') download(`english-plan-backup-${today()}.json`, JSON.stringify(state, null, 2), 'application/json');
  else if (act === 'import') $('#s-file').click();
  else if (act === 'toggletok') { showToken = !showToken; render(); }
  else if (act === 'togglehaptic') {
    const next = state.settings.haptic === false;
    state.settings.haptic = next; save();
    if (next) haptic('tap');
    render('settings');
  }
  else if (act === 'testhaptic') {
    const diag = $('#haptic-diag');
    const ms = Number(state.settings.hapticMs) || 30;
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      if (diag) diag.textContent = '当前浏览器不支持 Web 振动 API';
      toast('当前浏览器不支持振动');
      return true;
    }
    const ok = navigator.vibrate([ms, 60, ms]);
    if (diag) diag.textContent = ok ? `已发送 ${ms}ms 双震指令（系统已接收）` : '浏览器拦截了振动指令';
    toast(ok ? '已触发测试振动' : '振动被浏览器拦截');
  }
  else if (act === 'toggleankiauto') {
    state.settings.ankiAuto = !state.settings.ankiAuto; save();
    if (state.settings.ankiAuto) { haptic('light'); pushToAnki({ silent: true }); }
    render('settings');
  }
  else if (act === 'ankicors') {
    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://你的用户名.github.io';
    copyText(JSON.stringify({ apiKey: null, apiLogPath: null, ignoreOriginList: [], webBindAddress: '127.0.0.1', webBindPort: 8765, webCorsOriginList: ['http://localhost', origin] }, null, 2));
  }
  else if (act === 'ankitest') {
    const diag = $('#anki-diag');
    if (diag) diag.textContent = '连接中…';
    ankiCall('version').then(ver => {
      if (diag) diag.textContent = `连接成功（AnkiConnect v${ver}）`;
      toast('AnkiConnect 连接成功');
    }).catch(() => {
      if (diag) diag.textContent = '连接失败（请确认电脑已打开 Anki 并配好 CORS）';
      toast('未连上 AnkiConnect');
    });
  }
  else if (act === 'gconnect') {
    const token = $('#g-token').value.trim(), gistId = $('#g-id').value.trim();
    if (!token) return toast('请先粘贴 GitHub Token'), true;
    syncCfg.token = token; syncCfg.gistId = gistId;
    saveSyncCfg();
    syncNow({ silent: false, push: true });
  }
  else if (act === 'gdisconnect') {
    if (!confirm('断开同步只会清除本设备的 Token，不会删除云端和本地数据。确定吗？')) return true;
    syncCfg = { token: '', gistId: '', lastSync: 0 }; saveSyncCfg();
    syncUI.status = 'off'; syncUI.msg = ''; updateSyncUI(); render(); toast('已断开');
  }
  else if (act === 'reset') { if (confirm('确定清空所有数据？此操作不可恢复。建议先导出备份。') && confirm('再确认一次：清空所有打卡、指标和表达？')) { state = defaultState(); save(); curDate = null; curWeek = null; renderAll(); toast('已清空'); } }
  else return false;
  return true;
}

/* ========== 路由与移动端 ViewPager 大画布（2 层返回栈 + 实时跟手可打断） ========== */
const VIEWS = {
  today: { render: viewToday, on: onToday },
  plan: { render: viewPlan, on: onPlan },
  checkin: { render: viewCheckin, on: onCheckin },
  metrics: { render: viewMetrics, on: onMetrics },
  expr: { render: viewExpr, on: onExpr, after: afterExpr },
  settings: { render: viewSettings, on: onSettings, after: afterSettings },
};
const TAB_ORDER = ['today', 'plan', 'checkin', 'metrics', 'expr', 'settings'];
let activeView = 'today';
let hasHomeUnder = false;
const dirtyPanes = new Set();

function isMobile() {
  return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(max-width: 760px)').matches;
}
function markDirtyExcept(view) {
  TAB_ORDER.forEach(v => { if (v !== view) dirtyPanes.add(v); });
}
function current() {
  if (typeof location !== 'undefined') {
    const v = location.hash.slice(1);
    if (VIEWS[v]) return v;
  }
  return activeView || 'today';
}

function initPager() {
  const main = $('#main');
  if (!main || document.getElementById('pager-track')) return;
  main.innerHTML = `<div class="pager"><div class="pager-track" id="pager-track">${TAB_ORDER.map(v => `<section class="page" id="page-${v}" data-page="${v}"></section>`).join('')}</div></div>`;
}

function renderPane(v) {
  const el = document.getElementById('page-' + v);
  if (!el) return;
  const top = el.scrollTop;
  el.innerHTML = VIEWS[v].render();
  if (VIEWS[v].after) VIEWS[v].after();
  el.scrollTop = top;
  dirtyPanes.delete(v);
}

function refreshDirtyRange(fromIdx, toIdx) {
  const lo = Math.max(0, Math.min(fromIdx, toIdx));
  const hi = Math.min(TAB_ORDER.length - 1, Math.max(fromIdx, toIdx));
  for (let i = lo; i <= hi; i++) {
    const v = TAB_ORDER[i];
    if (dirtyPanes.has(v)) renderPane(v);
  }
}

function setNavActive(v) {
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('active', a.dataset.view === v));
  TAB_ORDER.forEach(k => {
    const el = document.getElementById('page-' + k);
    if (el) el.classList.toggle('active', k === v);
  });
}

function getTrackX() {
  const track = document.getElementById('pager-track');
  if (!track) return 0;
  const tf = getComputedStyle(track).transform;
  if (!tf || tf === 'none') return -TAB_ORDER.indexOf(activeView) * (track.clientWidth || window.innerWidth);
  try { return new DOMMatrix(tf).m41; } catch (e) {
    const m = tf.match(/matrix\([^,]+,[^,]+,[^,]+,[^,]+,\s*([^,]+),/);
    return m ? parseFloat(m[1]) : 0;
  }
}

function slideToView(view, { animate = true } = {}) {
  const idx = TAB_ORDER.indexOf(view);
  if (idx < 0) return;
  const track = document.getElementById('pager-track');
  setNavActive(view);
  if (!track) return;
  if (!isMobile()) {
    track.style.transition = '';
    track.style.transform = '';
    if (dirtyPanes.has(view)) renderPane(view);
    return;
  }
  const w = track.clientWidth || window.innerWidth || 1;
  const curVisualIdx = Math.max(0, Math.min(TAB_ORDER.length - 1, Math.round(-getTrackX() / w)));
  refreshDirtyRange(curVisualIdx, idx);
  const dist = Math.abs(idx - curVisualIdx);
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!animate || reduced) {
    track.style.transition = 'none';
    track.style.transform = `translate3d(${-idx * 100}%, 0, 0)`;
    return;
  }
  // 跨多页切换时适当拉长时长，让中间页面清晰掠过
  const ms = Math.min(270 + dist * 65, 480);
  track.style.transition = `transform ${ms}ms cubic-bezier(0.22, 1, 0.36, 1)`;
  track.style.transform = `translate3d(${-idx * 100}%, 0, 0)`;
}

function goTo(view, opts) {
  if (!VIEWS[view]) view = 'today';
  const cur = current();
  if (view === cur) {
    if (isMobile()) {
      slideToView(view, { animate: true });
      if (!opts || !opts.fromDrag) {
        const pane = document.getElementById('page-' + view);
        if (pane) pane.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return;
  }
  if (view === 'today') {
    haptic('tap');
    if (hasHomeUnder) {
      history.back();
      return;
    }
    history.replaceState({ tab: 'today' }, '', '#today');
    activeView = 'today';
  } else if (cur === 'today') {
    haptic('tap');
    history.pushState({ tab: view }, '', '#' + view);
    hasHomeUnder = true;
    activeView = view;
  } else {
    haptic('tap');
    history.replaceState({ tab: view }, '', '#' + view);
    hasHomeUnder = true;
    activeView = view;
  }
  if (dirtyPanes.has(view)) renderPane(view);
  slideToView(view, { animate: true });
  if (!isMobile()) window.scrollTo(0, 0);
}

function renderAll() {
  initPager();
  const v = current();
  activeView = v;
  TAB_ORDER.forEach(k => renderPane(k));
  slideToView(v, { animate: false });
  updateSyncUI();
}

function render(targetView) {
  initPager();
  const v = targetView || current();
  activeView = current();
  renderPane(v);
  setNavActive(activeView);
  updateSyncUI();
}

/* ========== 点击涟漪反馈 ========== */
const RIPPLE_SEL = '.btn, .icon-btn, .task, #nav a, .week-grid .cell, .flag, .toggle-row, .sync-pill, .phase-head';
function spawnRipple(e) {
  const target = e.target && e.target.closest && e.target.closest(RIPPLE_SEL);
  if (!target || target.disabled) return;
  target.classList.add('ripple-host');
  const rect = target.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 2.1;
  const x = (e.clientX || rect.left + rect.width / 2) - rect.left - size / 2;
  const y = (e.clientY || rect.top + rect.height / 2) - rect.top - size / 2;
  const wave = document.createElement('span');
  wave.className = 'ripple-wave';
  wave.style.cssText = `width:${size}px;height:${size}px;left:${x}px;top:${y}px`;
  target.appendChild(wave);
  wave.addEventListener('animationend', () => wave.remove(), { once: true });
  setTimeout(() => wave.remove(), 650);
}

if (typeof document !== 'undefined' && document.getElementById('main')) {
  // 初始化 2 层历史栈
  const initHash = location.hash.slice(1);
  if (initHash && VIEWS[initHash] && initHash !== 'today') {
    history.replaceState({ tab: 'today' }, '', '#today');
    history.pushState({ tab: initHash }, '', '#' + initHash);
    hasHomeUnder = true;
    activeView = initHash;
  } else {
    history.replaceState({ tab: 'today' }, '', '#today');
    hasHomeUnder = false;
    activeView = 'today';
  }

  window.addEventListener('popstate', () => {
    const v = current();
    hasHomeUnder = (v !== 'today');
    activeView = v;
    if (dirtyPanes.has(v)) renderPane(v);
    slideToView(v, { animate: true });
    if (!isMobile()) window.scrollTo(0, 0);
  });

  window.addEventListener('resize', () => slideToView(current(), { animate: false }));

  // 手机端实时跟手 ViewPager 滑动（同时显示相邻两页，随时可打断并回弹）
  let drag = null;
  function inHScroll(el) {
    while (el && el !== document.body) {
      if (el.classList && el.classList.contains('page')) return false;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return true;
      if (el.scrollWidth > el.clientWidth + 4) {
        const ov = getComputedStyle(el).overflowX;
        if (ov === 'auto' || ov === 'scroll') return true;
      }
      el = el.parentElement;
    }
    return false;
  }
  $('#main').addEventListener('touchstart', e => {
    if (!isMobile() || e.touches.length !== 1) { drag = null; return; }
    const t = e.touches[0], edge = 24;
    if (t.clientX < edge || t.clientX > window.innerWidth - edge || inHScroll(e.target)) { drag = null; return; }
    const track = document.getElementById('pager-track');
    if (!track) return;
    const w = track.clientWidth || window.innerWidth || 1;
    const curX = getTrackX();
    const expectedX = -TAB_ORDER.indexOf(activeView) * w;
    const interrupted = Math.abs(curX - expectedX) > 2;
    if (interrupted) {
      // 立即接管正在滑行中的大画布，实现随时打断
      track.style.transition = 'none';
      track.style.transform = `translate3d(${curX}px, 0, 0)`;
    }
    const anchorIdx = Math.max(0, Math.min(TAB_ORDER.length - 1, Math.round(-curX / w)));
    refreshDirtyRange(anchorIdx - 1, anchorIdx + 1);
    drag = { x0: t.clientX, y0: t.clientY, baseX: curX, curX, w, t0: Date.now(), locked: null, interrupted, anchorIdx };
  }, { passive: true });

  $('#main').addEventListener('touchmove', e => {
    if (!drag || e.touches.length !== 1) return;
    const t = e.touches[0], dx = t.clientX - drag.x0, dy = t.clientY - drag.y0;
    if (!drag.locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      drag.locked = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'h' : 'v';
      if (drag.locked === 'h') {
        const track = document.getElementById('pager-track');
        if (track) track.style.transition = 'none';
      }
    }
    if (drag.locked !== 'h') return;
    e.preventDefault();
    const track = document.getElementById('pager-track');
    if (!track) return;
    const minX = -(TAB_ORDER.length - 1) * drag.w, maxX = 0;
    let nx = drag.baseX + dx;
    if (nx > maxX) nx = maxX + (nx - maxX) * 0.26;
    else if (nx < minX) nx = minX + (nx - minX) * 0.26;
    drag.curX = nx;
    track.style.transform = `translate3d(${nx}px, 0, 0)`;
    const previewIdx = Math.max(0, Math.min(TAB_ORDER.length - 1, Math.round(-nx / drag.w)));
    setNavActive(TAB_ORDER[previewIdx]);
  }, { passive: false });

  function endDrag(e) {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.locked !== 'h') {
      if (d.interrupted) slideToView(activeView, { animate: true });
      return;
    }
    const t = (e.changedTouches && e.changedTouches[0]) || { clientX: d.x0 };
    const dx = t.clientX - d.x0, dt = Math.max(Date.now() - d.t0, 1);
    const vx = dx / dt;
    let targetIdx;
    if (Math.abs(vx) > 0.32 && Math.abs(dx) > 24) {
      targetIdx = d.anchorIdx + (vx < 0 ? 1 : -1);
    } else {
      targetIdx = Math.round(-d.curX / d.w);
    }
    targetIdx = Math.max(0, Math.min(TAB_ORDER.length - 1, targetIdx));
    goTo(TAB_ORDER[targetIdx], { fromDrag: true });
  }
  $('#main').addEventListener('touchend', endDrag, { passive: true });
  $('#main').addEventListener('touchcancel', endDrag, { passive: true });

  // 拦截底部/侧边导航点击
  $('#nav').addEventListener('click', e => {
    const a = e.target.closest('a[data-view]');
    if (!a) return;
    e.preventDefault();
    goTo(a.dataset.view);
  });

  // 全局点击涟漪（pointerdown 保证手机触控零延迟）
  document.addEventListener('pointerdown', spawnRipple, { passive: true });

  $('#main').addEventListener('click', e => {
    const extLink = e.target.closest('a[target="_blank"]');
    if (extLink) return;
    const navLink = e.target.closest('a[href^="#"]');
    if (navLink) {
      const targetView = navLink.getAttribute('href').slice(1);
      if (VIEWS[targetView]) { e.preventDefault(); goTo(targetView); return; }
    }
    const el = e.target.closest('[data-act]'); if (!el) return;
    const act = el.dataset.act;
    if (act === 'copyprompt') { e.stopPropagation(); copyText(PROMPTS[el.dataset.k].text); return; }
    if (el.tagName === 'A') return;
    const pane = el.closest('.page');
    const viewName = (pane && pane.dataset.page) || current();
    VIEWS[viewName].on(act, el);
  });
  $('#main').addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.field) { const r = getDay(curDate, true); r[el.dataset.field] = el.dataset.field === 'ext' ? Number(el.value) || 0 : el.value; r._ts = Date.now(); save(); }
    else if (el.dataset.wfield) { const w = state.weeks[curWeek] = state.weeks[curWeek] || {}; w[el.dataset.wfield] = el.value; w._ts = Date.now(); save(); }
  });
  const pill = document.getElementById('sync-pill');
  if (pill) pill.addEventListener('click', () => syncNow({ silent: false, push: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && syncCfg.token && Date.now() - syncCfg.lastSync > 30000) {
      syncNow({ silent: true, push: true });
    }
  });
  renderAll();
  if (syncCfg.token) syncNow({ silent: true, push: true });
  else if (state.settings.ankiAuto) pushToAnki({ silent: true });
}
