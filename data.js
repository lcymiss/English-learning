/* 计划内容数据（与 01_英语学习总计划.md 保持一致） */

const GOALS = [
  { skill: '听力', goal: '无字幕听完 1 小时播客', expect: '12–18 个月', check: '一次性听完 1 期多人播客，写出 5 个以上要点且基本正确，能听懂笑点' },
  { skill: '阅读', goal: '快速读懂《经济学人》级长文', expect: '12–18 个月', check: '10 分钟读完 2,500 词长文，说出论点与作者态度' },
  { skill: '写作', goal: '所思即所写', expect: '约 18 个月', check: '不打草稿 25 分钟写出 400–500 词清晰、自然的英文' },
  { skill: '口语', goal: '与母语者流畅交谈', expect: '18 个月达到 C1', check: '与真人母语者深聊 30 分钟，能接话、反驳、举例' },
];

const RULES = [
  '盲听时不看字幕、不暂停。听完先用英文写 5 个要点，再对照文字稿核对。',
  '阅读前 15 分钟不查词，靠上下文猜。',
  '写作不准先写中文再翻译，卡住就用简单英文绕过去。',
  '新表达当天记进表达本，当天做成 Anki 卡片。',
  '超时不要紧，跳过不行。没做完就挪到第二天。',
  '1 小时之外：每天 Anki 10 分钟；每周额外泛听 3 小时以上。',
];

const PRON = [
  { title: '元音', focus: '长短音（ship/sheep、full/fool）、/æ/ 与 /e/（bad/bed）、弱读 /ə/', how: '看 {res} 教学视频 5 分钟 → 最小对立词跟读 5 分钟 → 录音对比 5 分钟' },
  { title: '难辅音', focus: 'th、v/w、l/n、r，词尾辅音不吞也不加元音', how: '看 {res} 教学视频 5 分钟 → 跟读 5 分钟 → 录音对比 5 分钟' },
  { title: '重音与弱读', focus: '单词重音、句子重音、to/for/and/of 的弱读', how: '拿播客文字稿标出重音后朗读，录音和原音对比' },
  { title: '连读与语调', focus: '辅音连元音、同辅音合并、陈述/疑问/列举语调', how: '选 1 分钟播客片段完整模仿语调，录音和原音对比' },
];

const WRITING = [
  'Do you agree with the article\'s position? Give one reason it might be right and one reason it might be wrong.',
  'Explain the main idea to a smart friend who knows nothing about the topic. Then say whether it matters for ordinary people, and why.',
  'Write a short email to your manager recommending one action your company should take in response to the trend in this article.',
  'What is the strongest counter-argument to the article? Make the case as persuasively as you can.',
  'Predict what will happen in this story over the next five years. What would change your mind?',
  'Who wins and who loses from the development described in the article? Explain the mechanism.',
  'Summarise the article\'s core argument in three sentences, then add one point the author missed.',
  'How would this issue look different in China? Compare the two contexts.',
  'Write a LinkedIn-style post sharing one insight from the article with your professional network.',
];

const PROMPTS = {
  A: { name: 'AI 对话', text: `We are going to have a 20-minute discussion on [TOPIC]. I'll summarise it for 2 minutes first. Then ask me follow-up questions like a curious colleague. Speak at a natural native speed with idiomatic language. Do NOT stop to correct me mid-talk. When I say "debrief", give me: (1) 5 moments where my phrasing sounded non-native or wordy, with natural native alternatives; (2) 2 recurring habits (intonation, fillers, or sentence structure) I should fix next time. Keep it concise.` },
  DEBATE: { name: 'AI 辩论', text: `Let's debate [TOPIC]. Take the opposite side of whatever I argue and push back hard but fairly, like a sharp peer. Speak naturally at native speed. Do NOT correct me mid-talk. When I say "debrief", give me 5 native alternatives for my weakest sentences and 2 habits to fix. Keep it concise.` },
  NATIVE: { name: '母语语速模拟', text: `Let's role-play a [roundtable discussion / executive briefing / academic Q&A] about [TOPIC]. Speak exactly like a native speaker would with peers: natural speed, idioms, interruptions, rhetorical questions. Do not simplify for me. When I say "debrief", list the 5 phrases I should have used and 2 habits to fix.` },
  B: { name: '写作精修', text: `Act as a senior editor at The Economist. Review my draft in 3 layers:
(1) Fix Chinglish, unnatural collocations, and clutter while preserving my exact thought;
(2) Provide a polished native rewrite that maximizes clarity, nuance, and rhythm;
(3) Highlight the 3 highest-leverage upgrades so I can apply them next time.
Keep your feedback concise.

My draft:
[PASTE]` },
  S: { name: '表达抽查', text: `Here are the expressions I collected this week: [PASTE LIST]. Quiz me on them one at a time: give me a Chinese situation, and I must respond in English using the right expression. Correct me briefly after each answer.` },
  PRON: { name: '发音反馈', text: `I'm going to read this passage aloud: [PASTE]. Listen and point out words where my vowel sounds, word stress, or linking were noticeably off. Be specific and brief.` },
};

/* 每个阶段：起止月份（相对开始日期）、材料、每日模板
   模板占位符：{pod} 播客 {read} 阅读材料 {wp} 写作题 {pron} 发音内容 {res} 发音频道 */
const PHASES = [
  {
    id: 'p1', name: '发音 + 去翻译化', months: [0, 3], level: 'B2+ → C1 入门',
    goal: '4 周发音专项；不再脑内翻译；无字幕专注听 25 分钟',
    materials: ['听（YouTube 轻松向）：Waveform (MKBHD)、Deep Dive with Ali Abdaal、Wendover Productions', '读：《经济学人》Leaders / Business / Science & Technology', '发音：Rachel\'s English（美音）或 BBC Learning English（英音），二选一'],
    podcasts: ['Waveform (MKBHD)', 'Wendover Productions', 'Deep Dive with Ali Abdaal'],
    reading: ['《经济学人》Leaders 社论', '《经济学人》Science & Technology', '《经济学人》Business / Finance & Economics'],
    sundayNote: '第 1–8 周：轻松长播客 + 复盘；第 9 周起隔周换成 30 分钟真人口语',
    tpl: {
      A_pron: [
        { t: '00–20m', title: '盲听', desc: '在 YouTube 轻松听 {pod} 前 20 分钟（关字幕、不暂停），像看日常视频一样抓大意，听完写 5 个要点。' },
        { t: '20–35m', title: '发音专项', desc: '{pron}', prompt: 'PRON' },
        { t: '35–55m', title: 'AI 对话', desc: '先用英文复述 2 分钟，再让 AI 以朋友/同事身份轻松聊。', prompt: 'A' },
        { t: '55–60m', title: '复盘', desc: '让 AI 列出 5 句最中式的话 + 母语版本，记入表达本并做成 Anki 卡。' },
      ],
      A: [
        { t: '00–20m', title: '盲听', desc: '在 YouTube 盲听 {pod}（关闭字幕、不暂停）。听完写 5 个要点。' },
        { t: '20–30m', title: '核对 + 跟读', desc: '点开 YouTube「显示文稿」核对要点；挑最难的 1–2 分钟跟读 3 遍。' },
        { t: '30–50m', title: 'AI 对话', desc: '复述 2 分钟 + AI 追问。', prompt: 'A' },
        { t: '50–60m', title: '复盘（含缓冲）', desc: '整理母语替换句，记表达本，做 Anki 卡。' },
      ],
      B: [
        { t: '00–20m', title: '限时盲读', desc: '读 {read} 1–2 篇（约 1,000 词），不查词。' },
        { t: '20–25m', title: '摘录表达', desc: '查 ≤ 8 个关键词，摘录 5 个搭配。' },
        { t: '25–45m', title: '写作 150–200 词', desc: '题目：{wp}' },
        { t: '45–60m', title: 'AI 精修 + 朗读', desc: '三层精修，读完反馈，朗读改后版本。', prompt: 'B' },
      ],
      S: [
        { t: '00–40m', title: '长播客盲听', desc: '在 YouTube 听 40 分钟轻松科技闲聊（Waveform 整期或 Ali Abdaal 访谈），重在培养“听着不累”的习惯。' },
        { t: '40–50m', title: '重听难点', desc: '重听本周最难的片段。' },
        { t: '50–55m', title: '表达抽查', desc: '用 AI 抽查本周表达。', prompt: 'S' },
        { t: '55–60m', title: '周复盘', desc: '英文口头总结 3 分钟，并在「打卡」页填写周复盘。' },
      ],
      S_human: [
        { t: '00–30m', title: '真人口语', desc: '30 分钟真人自由聊（HelloTalk / Tandem 语言交换，或 italki / Preply 社区导师）。' },
        { t: '30–50m', title: '盲听', desc: '盲听一期 YouTube 播客并写要点。' },
        { t: '50–60m', title: '周复盘', desc: '记下真人对话里卡住的表达，填写周复盘。' },
      ],
    },
    milestones: ['20 分钟 Waveform / Wendover：5 个要点至少 4 个正确', '800 词《经济学人》6 分钟内读完', '录音对比第 1 周，元音、重音明显改善', '完成至少 2 次真人口语'],
  },
  {
    id: 'p2', name: '提速与思辨', months: [3, 9], level: '稳固 C1',
    goal: '阅读 200 WPM；60 分钟双人播客能听懂；真人对话不怯场',
    materials: ['听（YouTube 进阶向）：Hard Fork、The Diary Of A CEO、Lex Clips', '读：《经济学人》Briefing、Financial Times、Stratechery、Aeon', '写作参考书：On Writing Well（William Zinsser）'],
    podcasts: ['Hard Fork', 'The Diary Of A CEO', 'Lex Clips'],
    reading: ['《经济学人》Briefing', 'Stratechery / Financial Times', 'Aeon 长文'],
    sundayNote: '单周一次性听完 60 分钟播客；双周 30 分钟真人口语',
    tpl: {
      A: [
        { t: '00–25m', title: '盲听', desc: '在 YouTube 盲听 {pod} 的前半段或后半段（两次 A 日听完一期）。' },
        { t: '25–30m', title: '要点核对', desc: '写要点并对照 YouTube 文稿核对。' },
        { t: '30–50m', title: 'AI 反方辩论', desc: '每次回答撑满"观点 → 机制 → 例子 → 让步"。', prompt: 'DEBATE' },
        { t: '50–60m', title: '复盘 + 语调模仿', desc: '整理替换句；模仿 1 段主持人的语调。' },
      ],
      B: [
        { t: '00–20m', title: '计时阅读', desc: '计时读 {read}，目标 180–220 WPM。' },
        { t: '20–25m', title: '摘录表达', desc: '摘录 5 个搭配。' },
        { t: '25–45m', title: '写作 250–350 词', desc: '题目：{wp}' },
        { t: '45–60m', title: 'AI 精修', desc: '重点看逻辑跳跃、模糊用词、句式单调。', prompt: 'B' },
      ],
      S: [
        { t: '00–55m', title: '整期盲听', desc: '一次性无字幕听完 1 期 60 分钟 YouTube 播客（如 Hard Fork / The Diary Of A CEO），写 6 个以上要点。' },
        { t: '55–60m', title: '周复盘', desc: '在「打卡」页填写周复盘。' },
      ],
      S_human: [
        { t: '00–30m', title: '真人口语', desc: '30 分钟真人对话，尽量聊商业/科技话题。' },
        { t: '30–50m', title: '表达抽查', desc: '用 AI 抽查本周表达。', prompt: 'S' },
        { t: '50–60m', title: '周复盘', desc: '记下卡住的表达，填写周复盘。' },
      ],
    },
    milestones: ['一次性听完 60 分钟 Hard Fork / The Diary Of A CEO，6 个以上要点基本正确', '阅读速度稳定 200 WPM', '20 分钟写出 300 词无明显中式表达的观点文', '与真人连续聊 30 分钟不明显卡顿'],
  },
  {
    id: 'p3', name: '复杂语境输出', months: [9, 18], level: 'C1+',
    goal: '达成 4 项目标',
    materials: ['听（YouTube 深度向）：Dwarkesh Podcast、All-In Podcast、Acquired、The Rest Is Politics', '读：《经济学人》全刊、The New Yorker、The Atlantic、本领域论文/白皮书'],
    podcasts: ['Dwarkesh Podcast', 'All-In Podcast', 'The Rest Is Politics'],
    reading: ['The New Yorker / The Atlantic 特稿', '《经济学人》全刊挑读', '本领域英文论文 / 白皮书'],
    sundayNote: '每周 30 分钟真人口语 + 长播客或长文写作（单双周交替）',
    tpl: {
      A: [
        { t: '00–25m', title: '盲听', desc: '盲听 {pod}（多人、快语速、多口音）。' },
        { t: '25–30m', title: '话术整理', desc: '整理嘉宾"打断、委婉反驳、自嘲、总结"的说法。' },
        { t: '30–55m', title: '母语语速模拟', desc: '让 AI 不放慢语速，模拟圆桌讨论 / 汇报 / 答辩。', prompt: 'NATIVE' },
        { t: '55–60m', title: '复盘', desc: '整理替换句，做 Anki 卡。' },
      ],
      B: [
        { t: '00–20m', title: '速读长文', desc: '速读 {read}（2,000–3,000 词），目标 250 WPM。' },
        { t: '20–45m', title: '写作 400–500 词', desc: '不列提纲直接写，追求细腻度。题目：{wp}' },
        { t: '45–60m', title: '自改 + AI 终审', desc: '先自己朗读、修改拗口的地方，再交给 AI。', prompt: 'B' },
      ],
      S_listen: [
        { t: '00–30m', title: '真人口语', desc: '30 分钟真人对话。' },
        { t: '30–60m', title: '长播客', desc: '盲听多人长播客（如 Acquired）。' },
      ],
      S_write: [
        { t: '00–30m', title: '真人口语', desc: '30 分钟真人对话。' },
        { t: '30–60m', title: '长文写作', desc: '写 600–800 词长文。', prompt: 'B' },
      ],
    },
    milestones: ['无字幕听完 1 小时多人播客，要点基本正确，能听懂玩笑', '10 分钟读完 2,500 词长文，说出作者态度', '与真人母语者深聊 30 分钟', '不打草稿 25 分钟写出 400–500 词清晰英文'],
  },
  {
    id: 'p4', name: '长期精进', months: [18, null], level: '向 C2 推进',
    goal: '语域切换、长作品、英文成为日常工具',
    materials: ['新闻、搜索、YouTube、专业书默认使用英文', '每两周 1 篇 1,000–1,500 词文章，发到 Medium / Substack / 博客'],
    podcasts: ['任选感兴趣的播客'], reading: ['任选深度长文'],
    sundayNote: '真人交流常态化',
    tpl: {
      A: [
        { t: '00–25m', title: '盲听', desc: '盲听任选的深度播客。' },
        { t: '25–55m', title: '语域切换对话', desc: '同一话题分别用闲聊、职场汇报、评论三种风格说一遍。', prompt: 'NATIVE' },
        { t: '55–60m', title: '复盘', desc: '整理表达。' },
      ],
      B: [
        { t: '00–20m', title: '阅读', desc: '任选深度长文。' },
        { t: '20–50m', title: '长作品写作', desc: '推进本期 1,000–1,500 词文章。' },
        { t: '50–60m', title: '修改', desc: '朗读修改 + AI 终审。', prompt: 'B' },
      ],
      S: [
        { t: '00–30m', title: '真人口语', desc: '30 分钟真人对话。' },
        { t: '30–60m', title: '自由安排', desc: '补本周薄弱项。' },
      ],
    },
    milestones: ['发布第一篇英文长文', '用英文完成一次工作汇报或公开分享'],
  },
];

/* 第 1 周逐日清单（按星期：1=周一 … 6=周六，0=周日） */
const WEEK1 = {
  1: { title: '基线①：听力', items: [
    { t: '00–20m', title: '盲听', desc: '在 YouTube 选一期 Waveform (MKBHD) 科技数码闲聊（听前 20 分钟），关字幕、不暂停，轻松抓大意。' },
    { t: '20–25m', title: '基线测试①：听力', desc: '用英文写 5 个要点，点开 YouTube「显示文稿」数出正确个数，记到「指标」页。', metric: true },
    { t: '25–40m', title: '发音：/iː/ vs /ɪ/', desc: 'sheep/ship、leave/live、feel/fill。看 {res} 视频 5 分钟 → 跟读 5 分钟 → 录音 5 分钟。保存这段录音作为发音基线。', prompt: 'PRON' },
    { t: '40–55m', title: 'AI 对话', desc: '复述 2 分钟 + AI 追问。今天不测时长，先熟悉流程。', prompt: 'A' },
    { t: '55–60m', title: '复盘', desc: '替换句记入表达本，做 Anki 卡。' },
  ] },
  2: { title: '基线②：阅读', items: [
    { t: '00–08m', title: '基线测试②：阅读', desc: '选一篇 Leaders 社论（约 800 词）计时读完，算 WPM，记到「指标」页。', metric: true },
    { t: '08–20m', title: '重读', desc: '再读一遍，标出看不懂的句子。' },
    { t: '20–25m', title: '摘录表达', desc: '查 ≤ 8 个关键词，摘录 5 个搭配。' },
    { t: '25–45m', title: '写作 150–200 词', desc: '题目：' + WRITING[0] },
    { t: '45–60m', title: 'AI 精修 + 朗读', desc: '三层精修，朗读改后版本。', prompt: 'B' },
  ] },
  3: { title: '基线③：口语', items: [
    { t: '00–20m', title: '盲听', desc: '在 YouTube 选一条 Wendover Productions（商业/科技/物流科普，约 15–20 分钟），关字幕盲听写 5 个要点。' },
    { t: '20–35m', title: '发音：/æ/ vs /e/、/uː/ vs /ʊ/', desc: 'bad/bed、man/men、had/head；fool/full、pool/pull。', prompt: 'PRON' },
    { t: '35–55m', title: '基线测试③：口语', desc: 'AI 对话，记录没有超过 5 秒卡顿的最长连续时间，记到「指标」页。对话中用上 2 个周二摘录的表达。', prompt: 'A', metric: true },
    { t: '55–60m', title: '复盘', desc: '记表达本，做 Anki 卡。' },
  ] },
  4: { title: '基线④：写作', items: [
    { t: '00–20m', title: '盲读', desc: '盲读《经济学人》Science & Technology 1–2 篇。' },
    { t: '20–25m', title: '摘录表达', desc: '查词 + 摘录 5 个搭配。' },
    { t: '25–45m', title: '基线测试④：写作', desc: '严格计时 20 分钟，记录字数，记到「指标」页。题目：' + WRITING[1], metric: true },
    { t: '45–60m', title: 'AI 精修 + 朗读', desc: '三层精修，朗读改后版本。', prompt: 'B' },
  ] },
  5: { title: '首次 AI 辩论', items: [
    { t: '00–20m', title: '盲听', desc: '在 YouTube 听 Deep Dive with Ali Abdaal（效率/职场/生活轻松聊，听前 20 分钟），写 5 个要点。' },
    { t: '20–35m', title: '发音：弱读 /ə/', desc: '练 about、banana、problem、the、to、of 在句子里的弱读；用 YouTube 文稿读 3 句，和原音对比。', prompt: 'PRON' },
    { t: '35–55m', title: 'AI 辩论', desc: '让 AI 持反方观点。', prompt: 'DEBATE' },
    { t: '55–60m', title: '复盘', desc: '记表达本，做 Anki 卡。' },
  ] },
  6: { title: '职场写作', items: [
    { t: '00–20m', title: '盲读', desc: '盲读《经济学人》Finance & Economics 1–2 篇。' },
    { t: '20–25m', title: '摘录表达', desc: '查词 + 摘录 5 个搭配。' },
    { t: '25–45m', title: '写邮件 150–200 词', desc: '题目：' + WRITING[2] + '（练职场语域：简洁、有结论）' },
    { t: '45–60m', title: 'AI 精修', desc: '和周二的作文对比，找出自己的进步。', prompt: 'B' },
  ] },
  0: { title: '综合日', items: [
    { t: '00–40m', title: '长播客盲听', desc: '在 YouTube 听 40 分钟 Waveform 轻松科技闲聊（或 Ali Abdaal 访谈），找“像听中文播客一样放松”的感觉。' },
    { t: '40–50m', title: '发音复习', desc: '把周一录的元音再录一遍，和基线对比。' },
    { t: '50–55m', title: '表达抽查', desc: '用 AI 抽查本周表达。', prompt: 'S' },
    { t: '55–60m', title: '周复盘', desc: '在「打卡」页填写第 1 周复盘。' },
  ] },
};

const CHANNELS = [
  { name: 'HelloTalk / Tandem', cost: '免费', note: '语言交换：你教中文，对方陪你练英文；质量不稳定，需要多试几个人' },
  { name: 'italki / Preply 社区导师', cost: '约 $8–20 / 30 分钟', note: '自由聊天，可指定商业/科技话题' },
  { name: 'Cambly', cost: '按月订阅', note: '随时上线，母语者多，适合临时练' },
];

const COSTS = [
  { item: '《经济学人》', note: '需付费订阅。替代：官网每月少量免费文章、图书馆电子版，或 Aeon / The Guardian 等免费深度长文' },
  { item: 'AI 工具', note: '语音模式部分需要付费会员' },
  { item: 'YouTube 播客 / Anki（安卓、电脑）', note: '免费（Anki iOS 版收费）' },
  { item: '真人口语', note: '可以完全免费（语言交换），付费每月约 $20–40' },
];

const RESOURCE_LINKS = {
  'Waveform (MKBHD)': { label: '打开 Waveform (YouTube)', url: 'https://www.youtube.com/@Waveform' },
  'Wendover Productions': { label: '打开 Wendover (YouTube)', url: 'https://www.youtube.com/@Wendoverproductions' },
  'Deep Dive with Ali Abdaal': { label: '打开 Ali Abdaal (YouTube)', url: 'https://www.youtube.com/@DeepDivewithAliAbdaal' },
  'Lex Clips': { label: '打开 Lex Clips (YouTube)', url: 'https://www.youtube.com/@LexClips' },
  'The Diary Of A CEO': { label: '打开 The Diary Of A CEO', url: 'https://www.youtube.com/@TheDiaryOfACEO' },
  'Dwarkesh Podcast': { label: '打开 Dwarkesh Podcast', url: 'https://www.youtube.com/@DwarkeshPatel' },
  'Hard Fork': { label: '打开 Hard Fork (YouTube)', url: 'https://www.youtube.com/@hardfork' },
  'All-In Podcast': { label: '打开 All-In Podcast', url: 'https://www.youtube.com/@allin' },
  'The Rest Is Politics': { label: '打开 The Rest Is Politics', url: 'https://www.youtube.com/@restispolitics' },
  'Acquired': { label: '打开 Acquired (YouTube)', url: 'https://www.youtube.com/@AcquiredFM' },
  '《经济学人》Leaders 社论': { label: '打开《经济学人》Leaders', url: 'https://www.economist.com/leaders' },
  '《经济学人》Science & Technology': { label: '打开《经济学人》科技版', url: 'https://www.economist.com/science-and-technology' },
  '《经济学人》Business / Finance & Economics': { label: '打开《经济学人》财经版', url: 'https://www.economist.com/finance-and-economics' },
  '《经济学人》Briefing': { label: '打开《经济学人》Briefing', url: 'https://www.economist.com/briefing' },
  'Stratechery / Financial Times': { label: '打开 Financial Times', url: 'https://www.ft.com/' },
  'Aeon 长文': { label: '打开 Aeon', url: 'https://aeon.co/' },
  'The New Yorker / The Atlantic 特稿': { label: '打开 The New Yorker', url: 'https://www.newyorker.com/' },
  '《经济学人》全刊挑读': { label: '打开《经济学人》', url: 'https://www.economist.com/' },
  pron_us: { label: "打开 Rachel's English", url: 'https://www.youtube.com/@rachelsenglish' },
  pron_uk: { label: '打开 BBC 发音教程', url: 'https://www.bbc.co.uk/learningenglish/english/features/pronunciation' },
};
