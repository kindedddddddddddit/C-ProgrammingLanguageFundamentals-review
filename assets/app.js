/* ============================================================
   C++ 复习簿 · 前端逻辑
   数据来自 data/*.js：CPP_CHAPTERS / CPP_EXAMPLES / CPP_QUIZ
   路由：#home | #topics | #c-<章> | #t-<节> | #examples | #x-<章> | #e-<例> | #quiz
   ============================================================ */
(function () {
  'use strict';

  const CHAPTERS = window.CPP_CHAPTERS || [];
  const EXAMPLES = window.CPP_EXAMPLES || [];
  const QUIZ = window.CPP_QUIZ || [];

  const main = document.getElementById('main');
  const chapterNav = document.getElementById('chapter-nav');
  const sidebar = document.getElementById('sidebar');
  const menuToggle = document.getElementById('menu-toggle');
  const searchDialog = document.getElementById('search-dialog');
  const searchInput = document.getElementById('search-query');
  const searchResults = document.getElementById('search-results');

  const state = {
    view: 'home',
    quiz: null,           // 当前这一轮测试：{ items, idx, marks, startedAt, finishedAt }
    currentChapter: null,
    currentTopic: null
  };

  /* ---------------- 小工具 ---------------- */
  const esc = (s) => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const plain = (html) => {
    const d = document.createElement('div');
    d.innerHTML = html;
    return (d.textContent || '').replace(/\s+/g, ' ').trim();
  };

  const clip = (text, n) => (text.length > n ? text.slice(0, n) + '…' : text);

  const totalTopics = CHAPTERS.reduce((n, c) => n + c.topics.length, 0);
  const flatTopics = [];
  CHAPTERS.forEach((ch) => ch.topics.forEach((t) => flatTopics.push({ ch, t })));

  const findChapter = (id) => CHAPTERS.find((c) => c.id === id);
  const findTopic = (id) => {
    for (const ch of CHAPTERS) {
      const t = ch.topics.find((x) => x.id === id);
      if (t) return { ch, t };
    }
    return null;
  };
  const chapterOfExample = (e) => findChapter(e.chapter) || CHAPTERS[0];

  /* ---------------- 代码高亮（VS Code Dark+ 配色） ---------------- */
  const KW = new Set(['if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break',
    'continue', 'return', 'goto', 'try', 'catch', 'throw', 'new', 'delete', 'sizeof',
    'operator', 'using', 'namespace', 'template', 'typename', 'this', 'true', 'false',
    'nullptr', 'NULL', 'and', 'or', 'not']);
  const TYPE = new Set(['int', 'char', 'float', 'double', 'void', 'bool', 'long', 'short',
    'signed', 'unsigned', 'const', 'static', 'extern', 'register', 'volatile', 'inline',
    'class', 'struct', 'union', 'enum', 'public', 'private', 'protected', 'virtual',
    'friend', 'explicit', 'auto', 'typedef', 'mutable', 'constexpr', 'wchar_t', 'size_t']);

  function highlightCode(src) {
    let out = '';
    let i = 0;
    const n = src.length;
    const push = (cls, text) => {
      out += cls ? `<span class="${cls}">${esc(text)}</span>` : esc(text);
    };

    while (i < n) {
      const ch = src[i];
      const next = src[i + 1];

      // 行注释
      if (ch === '/' && next === '/') {
        let j = src.indexOf('\n', i);
        if (j < 0) j = n;
        push('t-cmt', src.slice(i, j));
        i = j;
        continue;
      }
      // 块注释
      if (ch === '/' && next === '*') {
        let j = src.indexOf('*/', i + 2);
        j = j < 0 ? n : j + 2;
        push('t-cmt', src.slice(i, j));
        i = j;
        continue;
      }
      // 预处理指令（行首 #）
      if (ch === '#') {
        const lineStart = src.lastIndexOf('\n', i - 1) + 1;
        if (/^\s*$/.test(src.slice(lineStart, i))) {
          let j = src.indexOf('\n', i);
          if (j < 0) j = n;
          const line = src.slice(i, j);
          // #include <...> 里的尖括号内容不算标签
          push('t-pre', line);
          i = j;
          continue;
        }
      }
      // 字符串 / 字符
      if (ch === '"' || ch === "'") {
        let j = i + 1;
        while (j < n) {
          if (src[j] === '\\') { j += 2; continue; }
          if (src[j] === ch) { j++; break; }
          if (src[j] === '\n') break;
          j++;
        }
        push('t-str', src.slice(i, j));
        i = j;
        continue;
      }
      // 数字
      if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(next || ''))) {
        let j = i;
        while (j < n && /[0-9a-fA-FxX.]/.test(src[j])) {
          // 允许 0x1F、1e5、1.5f
          if ((src[j] === 'e' || src[j] === 'E') && /[+-]/.test(src[j + 1] || '')) j++;
          j++;
        }
        push('t-num', src.slice(i, j));
        i = j;
        continue;
      }
      // 标识符
      if (/[A-Za-z_]/.test(ch)) {
        let j = i;
        while (j < n && /[A-Za-z0-9_]/.test(src[j])) j++;
        const word = src.slice(i, j);
        let k = j;
        while (k < n && (src[k] === ' ' || src[k] === '\t')) k++;
        if (KW.has(word)) push('t-kw', word);
        else if (TYPE.has(word)) push('t-type', word);
        else if (src[k] === '(') push('t-fn', word);
        else push('t-var', word);
        i = j;
        continue;
      }
      // 其它字符原样输出（合并连续空白与符号，减少 span 数量）
      let j = i + 1;
      while (j < n && !/[A-Za-z0-9_"'#]/.test(src[j]) && src[j] !== '/' ) j++;
      push(null, src.slice(i, j));
      i = j;
    }
    return out;
  }

  function applyHighlight(root) {
    root.querySelectorAll('pre.code > code').forEach((code) => {
      if (code.dataset.hl === '1') return;
      const src = code.textContent.replace(/\t/g, '    ');
      code.innerHTML = highlightCode(src);
      code.dataset.hl = '1';
    });
  }

  /* ---------------- 侧栏目录 ---------------- */
  function buildSidebar() {
    chapterNav.innerHTML = CHAPTERS.map((ch) => `
      <div class="nav-group" data-chapter="${ch.id}">
        <a class="ch" href="#c-${ch.id}" data-chapter-link="${ch.id}">
          <span class="ch-no">${esc(ch.no)}</span><span>${esc(ch.title)}</span>
        </a>
        <div class="topics">
          ${ch.topics.map((t) => `<a href="#t-${t.id}" data-topic-link="${t.id}">${esc(t.no)} ${esc(t.title)}</a>`).join('')}
        </div>
      </div>`).join('');

    const ce = document.getElementById('count-examples');
    const cq = document.getElementById('count-quiz');
    if (ce) ce.textContent = EXAMPLES.length;
    if (cq) cq.textContent = quizPool().length;
  }

  function openGroup(chapterId) {
    chapterNav.querySelectorAll('.nav-group').forEach((g) => {
      g.classList.toggle('is-open', g.dataset.chapter === chapterId);
    });
  }

  function markChapter(chapterId) {
    chapterNav.querySelectorAll('[data-chapter-link]').forEach((a) => {
      if (a.dataset.chapterLink === chapterId) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    if (chapterId) openGroup(chapterId);
    state.currentChapter = chapterId;
  }

  function markTopic(topicId) {
    chapterNav.querySelectorAll('[data-topic-link]').forEach((a) => {
      if (a.dataset.topicLink === topicId) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    state.currentTopic = topicId;
  }

  /* ---------------- 面包屑 / 翻页 ---------------- */
  function crumb(parts) {
    return `<nav class="crumb" aria-label="位置">${parts.map((p, i) => {
      const sep = i ? '<span class="crumb-sep">/</span>' : '';
      return sep + (p.href
        ? `<a href="${p.href}">${esc(p.label)}</a>`
        : `<span aria-current="page">${esc(p.label)}</span>`);
    }).join('')}</nav>`;
  }

  function pager(prev, next) {
    return `<div class="pager">
      ${prev ? `<a class="pg prev" href="${prev.href}"><span>上一节</span><b>${esc(prev.label)}</b></a>` : '<span class="pg is-empty"></span>'}
      ${next ? `<a class="pg next" href="${next.href}"><span>下一节</span><b>${esc(next.label)}</b></a>` : '<span class="pg is-empty"></span>'}
    </div>`;
  }

  /* ---------------- 首页 ---------------- */
  function renderHome() {
    const chapterCards = CHAPTERS.map((ch) => `
      <a class="chapter-card" href="#c-${ch.id}">
        <div class="cc-top">
          <span class="cc-no">${esc(ch.no)}</span>
          <h3>${esc(ch.title)}</h3>
        </div>
        <p>${esc(ch.summary)}</p>
        <span class="cc-foot">${ch.topics.length} 个考点 · ${esc(ch.topics[0].title)} 起</span>
      </a>`).join('');

    const examCount = EXAMPLES.filter((e) => e.kind === 'exam').length;

    main.innerHTML = `
      <section class="hero">
        <p class="hero-eyebrow">Programming Language Basics / C++</p>
        <h1>C++ 程序设计语言基础 · 考点复习簿</h1>
        <p>把课件拆成 ${CHAPTERS.length} 章、${totalTopics} 个独立考点的短页面：一次只读一节，看完就用例题和自测验收。整册按“基本知识 → 编程技能 → 刨根问底”三层组织，与课件章节一一对应。</p>
        <div class="hero-stats">
          <div class="hero-stat"><b>${CHAPTERS.length}</b><span>章</span></div>
          <div class="hero-stat"><b>${totalTopics}</b><span>个考点</span></div>
          <div class="hero-stat"><b>${EXAMPLES.length}</b><span>道例题</span></div>
          <div class="hero-stat"><b>${quizPool().length}</b><span>道可测</span></div>
        </div>
        ${examCount ? `<p class="hero-note">其中 ${examCount} 道来自历年期末真题：每题都给出简答与解析，卷面没印答案的按知识点补全，选项自相矛盾的整题剔除。</p>` : ''}
      </section>

      <div class="section-head">
        <h2>四种用法</h2>
        <span class="section-note">按“缺什么补什么”选入口</span>
      </div>
      <div class="route-grid">
        <a class="route-card" href="#topics">
          <span class="route-kicker">01 / NOTES</span>
          <b>从头过一遍考点</b>
          <p>一章一页、一节一页，每页只讲一个知识点。</p>
        </a>
        <a class="route-card" href="#examples">
          <span class="route-kicker">02 / EXAMPLES</span>
          <b>看例题学写法</b>
          <p>课件示例 + 历年真题，先自己判断再展开。</p>
        </a>
        <a class="route-card" href="#quiz">
          <span class="route-kicker">03 / QUIZ</span>
          <b>随机抽 20 题开测</b>
          <p>每轮题目都不一样，做完记成绩，可反复测。</p>
        </a>
        <a class="route-card" href="#t-6-6">
          <span class="route-kicker">04 / TRAPS</span>
          <b>直接查易错点</b>
          <p>const 三态、悬空指针、切片、悬空 else 都在这里。</p>
        </a>
      </div>

      <div class="section-head">
        <h2>章节索引</h2>
        <span class="section-note">每章点进去是该章考点目录</span>
      </div>
      <div class="chapter-board">${chapterCards}</div>

      <div class="section-head"><h2>复习建议</h2></div>
      <div class="topic">
        <div class="topic-body">
          <p>课件把每章都切成“基本知识 / 编程技能 / 刨根问底”三块，考试的重心通常落在前两块，而“刨根问底”决定了你能不能解释清楚<em>为什么</em>。建议按下面顺序推进：</p>
          <ol>
            <li><strong>先铺底（第 1–2 章）</strong>：数制与补码、类型与求值规则。这部分是后面所有“输出是什么”型题目的判据。</li>
            <li><strong>再练流程（第 3–4 章）</strong>：控制语句、数组与结构。把 <code>for</code> 的三种变形、<code>switch</code> 贯穿、二维数组行优先地址算熟。</li>
            <li><strong>攻硬骨头（第 5–6 章）</strong>：函数传参、作用域与生存期、指针与引用。这里丢分最多，务必把“值传递改不了实参”和 <code>const</code> 三种写法区分清楚。</li>
            <li><strong>收口（第 7–8 章）</strong>：类、构造/析构、复制构造、继承与虚基类。按“谁先构造、谁先析构”的时间线记忆。</li>
          </ol>
          <div class="tip"><b>用法提示</b>按 <kbd>/</kbd> 可以直接搜“补码”“深拷贝”“行指针”这类关键词，搜索结果会跳到对应考点。</div>
        </div>
      </div>`;
  }

  /* ---------------- 考点：总览 ---------------- */
  function renderTopics() {
    const cards = CHAPTERS.map((ch) => `
      <a class="chapter-card" href="#c-${ch.id}">
        <div class="cc-top">
          <span class="cc-no">${esc(ch.no)}</span>
          <h3>${esc(ch.title)}</h3>
        </div>
        <p>${esc(ch.summary)}</p>
        <ol class="cc-list">
          ${ch.topics.slice(0, 3).map((t) => `<li>${esc(t.no)} ${esc(t.title)}</li>`).join('')}
          ${ch.topics.length > 3 ? `<li class="more">… 还有 ${ch.topics.length - 3} 个考点</li>` : ''}
        </ol>
        <span class="cc-foot">${ch.topics.length} 个考点</span>
      </a>`).join('');

    main.innerHTML = `
      <div class="chapter-head">
        <div class="ch-kicker">NOTES · ${CHAPTERS.length} 章 ${totalTopics} 节</div>
        <h1>考点笔记</h1>
        <p>每章下按节拆分，点进任意一节就能看到完整讲解、对照表和常见错误。左侧目录可以随时跳转。</p>
      </div>
      <div class="chapter-board">${cards}</div>`;
  }

  /* ---------------- 考点：单章目录 ---------------- */
  function renderChapter(chId) {
    const idx = CHAPTERS.findIndex((c) => c.id === chId);
    const ch = CHAPTERS[idx];
    if (!ch) { renderTopics(); return; }
    const prevCh = CHAPTERS[idx - 1];
    const nextCh = CHAPTERS[idx + 1];

    const rows = ch.topics.map((t) => {
      const desc = clip(plain(t.html), 88);
      return `
        <a class="topic-row" href="#t-${t.id}" id="c-${ch.id}-${t.id}">
          <span class="tr-no">${esc(t.no)}</span>
          <span class="tr-main">
            <b>${esc(t.title)}</b>
            <em>${esc(desc)}</em>
          </span>
          <span class="tr-tags">${(t.tags || []).map((x) => `<span class="tag">${esc(x)}</span>`).join('')}</span>
          <span class="tr-go" aria-hidden="true">→</span>
        </a>`;
    }).join('');

    main.innerHTML = `
      ${crumb([{ label: '考点笔记', href: '#topics' }, { label: `第 ${ch.no} 章 ${ch.title}` }])}
      <div class="chapter-head">
        <div class="ch-kicker">第 ${esc(ch.no)} 章 · ${ch.topics.length} 个考点</div>
        <h1>${esc(ch.title)}</h1>
        <p>${esc(ch.summary)}</p>
      </div>
      <div class="topic-index">${rows}</div>
      <div class="pager">
        ${prevCh ? `<a class="pg prev" href="#c-${prevCh.id}"><span>上一章</span><b>${esc(prevCh.no)} ${esc(prevCh.title)}</b></a>` : '<span class="pg is-empty"></span>'}
        ${nextCh ? `<a class="pg next" href="#c-${nextCh.id}"><span>下一章</span><b>${esc(nextCh.no)} ${esc(nextCh.title)}</b></a>` : '<span class="pg is-empty"></span>'}
      </div>`;
    applyHighlight(main);
  }

  /* ---------------- 考点：单节 ---------------- */
  function renderTopic(topicId) {
    const found = findTopic(topicId);
    if (!found) { renderTopics(); return; }
    const { ch, t } = found;
    const pos = flatTopics.findIndex((x) => x.t.id === topicId);
    const prev = flatTopics[pos - 1];
    const next = flatTopics[pos + 1];

    main.innerHTML = `
      ${crumb([
        { label: '考点笔记', href: '#topics' },
        { label: `第 ${ch.no} 章 ${ch.title}`, href: `#c-${ch.id}` },
        { label: t.no }
      ])}
      <article class="topic topic-solo" id="t-${t.id}">
        <div class="topic-head">
          <span class="topic-no">${esc(t.no)}</span>
          <h1>${esc(t.title)}</h1>
          <div class="topics-tags">${(t.tags || []).map((x) => `<span class="tag">${esc(x)}</span>`).join('')}</div>
        </div>
        <div class="topic-body">${t.html}</div>
      </article>
      ${pager(
        prev ? { href: `#t-${prev.t.id}`, label: `${prev.t.no} ${prev.t.title}` } : null,
        next ? { href: `#t-${next.t.id}`, label: `${next.t.no} ${next.t.title}` } : null
      )}
      <p class="back-chapter"><a href="#c-${ch.id}">← 返回第 ${esc(ch.no)} 章目录</a></p>`;
    applyHighlight(main);
    markChapter(ch.id);
    markTopic(t.id);
  }

  /* ---------------- 例题：总览 ---------------- */
  function renderExamples() {
    const cards = CHAPTERS.map((ch) => {
      const list = EXAMPLES.filter((e) => e.chapter === ch.id);
      const real = list.filter((e) => e.kind === 'exam').length;
      return `
        <a class="chapter-card" href="#x-${ch.id}">
          <div class="cc-top">
            <span class="cc-no">${esc(ch.no)}</span>
            <h3>${esc(ch.title)}</h3>
          </div>
          <p>${real ? `含 ${real} 道历年真题` : '课件示例题'}</p>
          <span class="cc-foot">${list.length} 道例题</span>
        </a>`;
    }).join('');

    main.innerHTML = `
      <div class="chapter-head">
        <div class="ch-kicker">EXAMPLES · ${EXAMPLES.length} 道</div>
        <h1>例题库</h1>
        <p>按章分页，每章一页。课件示例与历年期末考试真题混排，题下都标了出处；每题都配了简答与解析，先自己算一遍再展开核对。</p>
      </div>
      <div class="chapter-board">${cards}</div>`;
  }

  /* ---------------- 例题：单章 ---------------- */
  function renderChapterExamples(chId) {
    const idx = CHAPTERS.findIndex((c) => c.id === chId);
    const ch = CHAPTERS[idx];
    if (!ch) { renderExamples(); return; }
    const list = EXAMPLES.filter((e) => e.chapter === ch.id);
    const prevCh = CHAPTERS[idx - 1];
    const nextCh = CHAPTERS[idx + 1];

    const cards = list.map((e) => `
      <article class="example" id="e-${e.id}">
        <div class="example-head">
          <span class="ex-no">${esc(e.no)}</span>
          <h3>${esc(e.title)}</h3>
        </div>
        ${e.source ? `<div class="ex-source">${esc(e.source)}</div>` : ''}
        <div class="example-body">
          <div class="example-q">${e.question}</div>
          <details>
            <summary>展开答案与解析</summary>
            <div class="answer">${
              e.kind === 'exam'
                ? `<div class="ans-row"><span class="ans-tag">答案</span><div class="ans-text">${e.answer}</div></div>
                   <div class="ans-row"><span class="ans-tag why">解析</span><div class="ans-text">${e.explain || ''}</div></div>`
                : `${e.answer}${e.explain ? `<div class="ans-row"><span class="ans-tag why">解析</span><div class="ans-text">${e.explain}</div></div>` : ''}`
            }</div>
          </details>
        </div>
      </article>`).join('');

    main.innerHTML = `
      ${crumb([{ label: '例题库', href: '#examples' }, { label: `第 ${ch.no} 章 ${ch.title}` }])}
      <div class="chapter-head">
        <div class="ch-kicker">第 ${esc(ch.no)} 章 · ${list.length} 道</div>
        <h1>${esc(ch.title)}</h1>
        <p>${esc(ch.summary)}</p>
      </div>
      ${cards || '<p class="search-empty">这一章还没有例题。</p>'}
      <div class="pager">
        ${prevCh ? `<a class="pg prev" href="#x-${prevCh.id}"><span>上一章</span><b>${esc(prevCh.no)} ${esc(prevCh.title)}</b></a>` : '<span class="pg is-empty"></span>'}
        ${nextCh ? `<a class="pg next" href="#x-${nextCh.id}"><span>下一章</span><b>${esc(nextCh.no)} ${esc(nextCh.title)}</b></a>` : '<span class="pg is-empty"></span>'}
      </div>`;
    applyHighlight(main);
    markChapter(ch.id);
  }

  /* ---------------- 随堂测验 ----------------
     每一轮从题库里随机抽 20 道：真题的选择 / 判断 / 填空 + 课件随堂单选。
     抽题用 Fisher–Yates，随机源优先 crypto.getRandomValues。
     ------------------------------------------ */
  const QUIZ_SIZE = 20;
  const QUIZ_QUOTA = { mcq: 12, tf: 4, fill: 4 };
  const QUIZ_LABEL = { mcq: '选择题', tf: '判断题', fill: '填空题' };
  const QUIZ_KEY = 'cpp-review-quiz-history-v1';

  let poolCache = null;

  function quizPool() {
    if (poolCache) return poolCache;
    const pool = [];
    EXAMPLES.forEach((e) => {
      const z = e.quiz;
      if (!z) return;
      pool.push({
        id: e.id,
        kind: z.type,
        chapter: e.chapter,
        source: e.source || '例题库',
        // 选择题的选项会单独渲染成按钮，题干里自带的选项列表要摘掉
        html: e.question.replace(/<ol class="opt-list">[\s\S]*?<\/ol>/g, ''),
        options: z.options || null,
        answer: z.answer,
        explain: e.explain ? plain(e.explain) : ''
      });
    });
    QUIZ.forEach((q) => {
      pool.push({
        id: q.id,
        kind: 'mcq',
        chapter: q.chapter,
        source: '课件随堂题',
        html: /<(p|pre|div|ul|ol)\b/i.test(q.q) ? q.q : `<p>${q.q}</p>`,
        options: q.options,
        answer: q.answer,
        explain: q.explain || ''
      });
    });
    poolCache = pool;
    return pool;
  }

  function randInt(n) {
    const c = window.crypto;
    if (c && c.getRandomValues && n > 0) {
      const buf = new Uint32Array(1);
      const span = Math.floor(4294967296 / n) * n;
      let x = 0;
      do { c.getRandomValues(buf); x = buf[0]; } while (x >= span);
      return x % n;
    }
    return Math.floor(Math.random() * n);
  }

  function shuffled(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = randInt(i + 1);
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function drawQuiz() {
    const pool = quizPool();
    const groups = { mcq: [], tf: [], fill: [] };
    pool.forEach((q) => { (groups[q.kind] || (groups[q.kind] = [])).push(q); });
    const picks = [];
    Object.keys(QUIZ_QUOTA).forEach((k) => {
      picks.push.apply(picks, shuffled(groups[k] || []).slice(0, QUIZ_QUOTA[k]));
    });
    if (picks.length < QUIZ_SIZE) {
      const used = new Set(picks.map((q) => q.id));
      const rest = shuffled(pool.filter((q) => !used.has(q.id)));
      picks.push.apply(picks, rest.slice(0, QUIZ_SIZE - picks.length));
    }
    return shuffled(picks).slice(0, QUIZ_SIZE);
  }

  function startQuiz() {
    const items = drawQuiz();
    state.quiz = {
      items,
      idx: 0,
      marks: items.map(() => null),
      startedAt: Date.now(),
      finishedAt: 0
    };
    renderQuiz();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* 填空题判分：先做保守归一化，再按「或 / 、/ 括注」拆出可接受答案 */
  const normText = (s) => String(s == null ? '' : s)
    .replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[\s\u3000]+/g, '')
    .replace(/[，。；：、,.;:!?！？"'“”‘’（）()[\]【】<>《》]/g, '')
    .toLowerCase();

  function acceptSet(ans) {
    const out = new Set();
    const add = (s) => { const k = normText(s); if (k) out.add(k); };
    const raw = String(ans || '');
    add(raw);
    const cleaned = raw.replace(/[（(]([^（()）]{2,})[）)]/g,
      (m, inner) => (/[\u4e00-\u9fa5]{2,}/.test(inner) ? ' ' : m));
    add(cleaned);
    [raw, cleaned].forEach((s) => s.split(/或|或者|\/|／|、|;|；/).forEach(add));
    const m = raw.match(/^(.+?)[（(]([^（()）]+)[）)]$/);
    if (m) { add(m[1]); add(m[2]); }
    return out;
  }

  function judgeQuiz(q, value) {
    if (q.kind === 'fill') return acceptSet(q.answer).has(normText(value));
    if (q.kind === 'tf') return value === q.answer;
    return Number(value) === q.answer;
  }

  function loadHistory() {
    try {
      const arr = JSON.parse(localStorage.getItem(QUIZ_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (err) { return []; }
  }

  function pushHistory(rec) {
    const list = loadHistory();
    list.unshift(rec);
    try { localStorage.setItem(QUIZ_KEY, JSON.stringify(list.slice(0, 40))); } catch (err) {}
  }

  function fmtSpan(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    const m = Math.floor(s / 60);
    return m ? `${m} 分 ${String(s % 60).padStart(2, '0')} 秒` : `${s} 秒`;
  }

  function fmtClock(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function fmtDate(ts) {
    const d = new Date(ts);
    const p = (n) => String(n).padStart(2, '0');
    return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function renderQuiz() {
    if (!state.quiz) return renderQuizHome();
    if (state.quiz.finishedAt) return renderQuizResult();
    return renderQuizQuestion();
  }

  /* ---- 起始页 ---- */
  function renderQuizHome() {
    const pool = quizPool();
    const count = { mcq: 0, tf: 0, fill: 0 };
    pool.forEach((q) => { count[q.kind] += 1; });
    const hist = loadHistory();
    const rounds = hist.length;
    const totalScore = hist.reduce((n, h) => n + h.score, 0);
    const totalQ = hist.reduce((n, h) => n + h.total, 0);
    const avg = totalQ ? Math.round((totalScore / totalQ) * 100) : 0;

    const rows = hist.slice(0, 10).map((h, i) => {
      const rate = Math.round((h.score / h.total) * 100);
      const tone = rate >= 85 ? 'ok' : rate >= 60 ? 'mid' : 'low';
      return `<li class="hist-row">
        <span class="hr-no">第 ${rounds - i} 轮</span>
        <span class="hr-score">${h.score}<i>/${h.total}</i></span>
        <span class="hr-bar"><i class="tone-${tone}" style="width:${rate}%"></i></span>
        <span class="hr-rate">${rate}%</span>
        <span class="hr-time">${fmtSpan(h.ms)}</span>
        <span class="hr-at">${fmtDate(h.at)}</span>
      </li>`;
    }).join('');

    main.innerHTML = `
      <section class="quiz-hero">
        <p class="hero-eyebrow">Quiz / 每次 20 题</p>
        <h1>随堂测验</h1>
        <p>点开始就抽题：从 <b>${pool.length}</b> 道可判分的题目里随机取 ${QUIZ_SIZE} 道 —— 历年真题的选择、判断、填空，加上课件里的随堂单选。每轮题目不重复，做完记一次成绩，想练几轮就练几轮。</p>
        <div class="qh-stats">
          <div class="qh-stat"><b>${pool.length}</b><span>题库总量</span></div>
          <div class="qh-stat"><b>${QUIZ_SIZE}</b><span>每轮题量</span></div>
          <div class="qh-stat"><b>${count.mcq}<i>/</i>${count.tf}<i>/</i>${count.fill}</b><span>选择 / 判断 / 填空</span></div>
          <div class="qh-stat"><b>${rounds}</b><span>已完成轮次</span></div>
        </div>
        <div class="qh-actions">
          <button class="btn-start" type="button" id="quiz-start">开始测试</button>
          ${rounds ? `<span class="qh-avg">历史平均正确率 <b>${avg}%</b></span>` : '<span class="qh-avg">还没有记录，这一轮就是第 1 次。</span>'}
        </div>
        <p class="qh-tip">选择题、判断题点一下立刻判分；填空题按关键词比对，判错但你有道理，可以在答案框里点「我答的也算对」把分改回来。</p>
      </section>

      <div class="section-head">
        <h2>历史成绩</h2>
        <span class="section-note">本机保存，最多留 40 轮</span>
      </div>
      ${rounds
        ? `<ol class="hist">${rows}</ol>
           <p class="hist-foot"><button class="btn-mini ghost" type="button" id="quiz-clear">清空历史记录</button></p>`
        : '<p class="quiz-empty">还没有测过。点上面的「开始测试」，第一轮成绩会出现在这里。</p>'}
    `;
  }

  /* ---- 答题页 ---- */
  function renderQuizQuestion() {
    const s = state.quiz;
    const q = s.items[s.idx];
    const m = s.marks[s.idx];
    const total = s.items.length;
    const right = s.marks.filter((x) => x && x.ok).length;
    const done = m ? s.idx + 1 : s.idx;
    const pct = Math.round((done / total) * 100);

    let inputs = '';
    if (q.kind === 'mcq') {
      inputs = `<div class="opts">${q.options.map((op, k) => `
        <button class="opt" type="button" data-qpick="${k}">
          <span class="opt-key">${'ABCD'[k]}</span>
          <span class="opt-body">${op}</span>
        </button>`).join('')}</div>`;
    } else if (q.kind === 'tf') {
      inputs = `<div class="opts opts-tf">
        <button class="opt" type="button" data-qpick="1"><span class="opt-key">√</span><span class="opt-body">正确</span></button>
        <button class="opt" type="button" data-qpick="0"><span class="opt-key">×</span><span class="opt-body">错误</span></button>
      </div>`;
    } else {
      inputs = `<div class="fill-row">
        <input id="q-fill" class="fill-input" type="text" autocomplete="off" spellcheck="false" aria-label="你的答案" placeholder="把要填的内容写在这里，回车提交">
        <button class="btn-mini" type="button" id="q-submit">提交</button>
      </div>`;
    }

    main.innerHTML = `
      <div class="quiz-top">
        <div class="qt-bar"><i id="q-bar" style="width:${pct}%"></i></div>
        <div class="qt-meta">
          <span class="qt-step">第 <b>${s.idx + 1}</b> / ${total} 题</span>
          <span class="qt-right" id="q-right">答对 ${right}</span>
          <span class="qt-timer" id="q-timer">${fmtClock(Date.now() - s.startedAt)}</span>
          <button class="quiz-quit" type="button" id="q-quit">退出</button>
        </div>
      </div>

      <article class="q-card q-live">
        <div class="q-tags">
          <span class="q-type">${QUIZ_LABEL[q.kind]}</span>
          <span class="q-src">${esc(q.source)}</span>
        </div>
        <div class="q-body">${q.html}</div>
        ${inputs}
        <div class="q-explain" id="q-explain" hidden></div>
        <div class="q-foot">
          <span class="q-hint">${q.kind === 'mcq' ? '点选项即判分，也可按 1–4 作答' : q.kind === 'tf' ? '按 1 判对、2 判错' : '回车提交，答案不分大小写'}</span>
          <button class="btn-next" type="button" id="q-next" disabled>${m ? (s.idx + 1 >= total ? '看成绩' : '下一题') : '先答题'}</button>
        </div>
      </article>`;

    applyHighlight(main);
    if (m) {
      paintQuizAnswer();
    } else if (q.kind === 'fill') {
      const inp = document.getElementById('q-fill');
      if (inp) setTimeout(() => inp.focus(), 40);
    }
  }

  function explainHtml(q, m) {
    const parts = [];
    if (q.kind === 'fill') parts.push(`<b>${m.ok ? '答对了。' : '参考答案：' + esc(q.answer)}</b>`);
    else if (q.kind === 'tf') parts.push(`<b>${m.ok ? '答对了。' : '答案：' + (q.answer ? '正确' : '错误')}</b>`);
    else {
      const key = 'ABCD'[q.answer];
      const txt = q.options && q.options[q.answer] ? clip(plain(q.options[q.answer]), 56) : '';
      parts.push(`<b>${m.ok ? '答对了。' : '答案：' + key + '。' + (txt ? ' ' + esc(txt) : '')}</b>`);
    }
    if (q.explain) parts.push(`<span class="q-why"><b class="q-why-tag">解析</b>${q.explain}</span>`);
    if (!m.ok && q.kind === 'fill' && !m.manual) {
      parts.push('<button class="btn-mini ghost" type="button" id="q-override">我答的也算对</button>');
    }
    return parts.join('');
  }

  function paintQuizAnswer() {
    const s = state.quiz;
    const q = s.items[s.idx];
    const m = s.marks[s.idx];
    if (!m) return;

    if (q.kind === 'fill') {
      const inp = document.getElementById('q-fill');
      if (inp) inp.disabled = true;
      const sub = document.getElementById('q-submit');
      if (sub) sub.disabled = true;
    } else {
      main.querySelectorAll('[data-qpick]').forEach((btn) => {
        const k = Number(btn.dataset.qpick);
        const val = q.kind === 'tf' ? k === 1 : k;
        btn.disabled = true;
        if (val === q.answer) btn.classList.add('is-correct');
        else if (val === m.value) btn.classList.add('is-wrong');
      });
    }

    const box = document.getElementById('q-explain');
    if (box) {
      box.hidden = false;
      box.innerHTML = explainHtml(q, m);
    }
    const next = document.getElementById('q-next');
    if (next) {
      next.disabled = false;
      next.textContent = s.idx + 1 >= s.items.length ? '看成绩' : '下一题';
    }
    const right = s.marks.filter((x) => x && x.ok).length;
    const meta = document.getElementById('q-right');
    if (meta) meta.textContent = `答对 ${right}`;
    const bar = document.getElementById('q-bar');
    if (bar) bar.style.width = `${Math.round(((s.idx + 1) / s.items.length) * 100)}%`;
    const hint = main.querySelector('.q-hint');
    if (hint) hint.textContent = q.kind === 'fill' ? '判错了？答案框里有「我答的也算对」' : '回车或点右下角进入下一题';
  }

  function answerQuiz(value) {
    const s = state.quiz;
    if (!s || s.marks[s.idx]) return;
    const q = s.items[s.idx];
    s.marks[s.idx] = { value, ok: judgeQuiz(q, value), manual: false };
    paintQuizAnswer();
  }

  function nextQuiz() {
    const s = state.quiz;
    if (!s || !s.marks[s.idx]) return;
    if (s.idx + 1 >= s.items.length) return finishQuiz();
    s.idx += 1;
    renderQuiz();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function finishQuiz() {
    const s = state.quiz;
    if (!s || s.finishedAt) return;
    s.finishedAt = Date.now();
    const right = s.marks.filter((m) => m && m.ok).length;
    pushHistory({
      at: s.finishedAt,
      ms: s.finishedAt - s.startedAt,
      score: right,
      total: s.items.length,
      ids: s.items.map((q) => q.id)
    });
    renderQuiz();
  }

  /* ---- 成绩页 ---- */
  function answerText(q, value) {
    if (q.kind === 'tf') return value === true ? '正确' : value === false ? '错误' : '未答';
    if (q.kind === 'fill') return value == null ? '未答' : String(value);
    return value == null ? '未答' : 'ABCD'[Number(value)];
  }

  function renderQuizResult() {
    const s = state.quiz;
    const total = s.items.length;
    const right = s.marks.filter((m) => m && m.ok).length;
    const rate = Math.round((right / total) * 100);
    const verdict = rate >= 90 ? '这套题基本没坑，稳。'
      : rate >= 75 ? '大部分掌握，错的这几道值得单独再过一遍。'
      : rate >= 60 ? '基础还在，但要分清「蒙对」和「会做」。'
      : '先回考点笔记把相关小节读一遍，再来一轮。';

    const rows = s.items.map((q, i) => {
      const m = s.marks[i] || { value: null, ok: false };
      const correct = q.kind === 'fill' ? q.answer
        : q.kind === 'tf' ? (q.answer ? '正确' : '错误')
        : `${'ABCD'[q.answer]}${q.options ? '. ' + plain(q.options[q.answer]) : ''}`;
      return `<li class="rv ${m.ok ? 'is-ok' : 'is-no'}">
        <span class="rv-mark" aria-hidden="true">${m.ok ? '✓' : '✗'}</span>
        <div class="rv-body">
          <p class="rv-q">${esc(clip(plain(q.html), 76))}</p>
          <p class="rv-a">
            <span class="rv-mine">你：${esc(clip(answerText(q, m.value), 40))}</span>
            <span class="rv-key">对：${esc(clip(correct, 60))}</span>
          </p>
          <p class="rv-tags">
            <span>${QUIZ_LABEL[q.kind]}</span>
            <span>${esc(q.source)}</span>
            ${/^ex-/.test(q.id) ? `<a href="#e-${q.id}">看原文</a>` : ''}
          </p>
        </div>
      </li>`;
    }).join('');

    main.innerHTML = `
      <section class="result">
        <div class="res-score"><b>${right}</b><span>/${total}</span></div>
        <div class="res-bar"><i style="width:${rate}%"></i></div>
        <p class="res-meta">正确率 ${rate}% · 用时 ${fmtSpan(s.finishedAt - s.startedAt)} · ${fmtDate(s.finishedAt)}</p>
        <p class="res-word">${verdict}</p>
        <div class="res-acts">
          <button class="btn-start sm" type="button" id="quiz-again">再来一轮</button>
          <button class="btn-mini ghost" type="button" id="quiz-home">回到测验首页</button>
        </div>
      </section>

      <div class="section-head">
        <h2>逐题回顾</h2>
        <span class="section-note">标「看原文」的可以跳到例题库对应位置</span>
      </div>
      <ol class="review">${rows}</ol>
      <p class="res-again"><button class="btn-start sm" type="button" id="quiz-again-2">换一套新的 20 题</button></p>`;
  }

  /* ---------------- 搜索 ---------------- */
  let searchIndex = null;
  function buildIndex() {
    if (searchIndex) return searchIndex;
    const items = [];
    CHAPTERS.forEach((ch) => {
      items.push({
        kind: '章节', title: `第 ${ch.no} 章 ${ch.title}`, href: `#c-${ch.id}`,
        meta: `${ch.topics.length} 个考点`, text: ch.summary
      });
      ch.topics.forEach((t) => items.push({
        kind: '考点', title: `${t.no} ${t.title}`, href: `#t-${t.id}`,
        meta: `第 ${ch.no} 章`, text: `${(t.tags || []).join(' ')} ${plain(t.html)}`
      }));
    });
    EXAMPLES.forEach((e) => items.push({
      kind: e.kind === 'exam' ? '真题' : '例题', title: `${e.no} ${e.title}`,
      href: `#e-${e.id}`,
      meta: e.source || '例题库', text: `${plain(e.question)} ${plain(e.answer)} ${plain(e.explain || '')}`
    }));
    QUIZ.forEach((q) => {
      const ch = CHAPTERS.find((c) => c.id === q.chapter);
      items.push({
        kind: '自测', title: plain(q.q).slice(0, 60), href: '#quiz',
        meta: ch ? `第 ${ch.no} 章` : '随堂测验',
        text: `${plain(q.q)} ${plain(q.options.join(' '))} ${plain(q.explain)}`
      });
    });
    searchIndex = items;
    return items;
  }

  function snippet(text, kw) {
    const i = text.toLowerCase().indexOf(kw.toLowerCase());
    if (i < 0) return esc(text.slice(0, 70)) + (text.length > 70 ? '…' : '');
    const start = Math.max(0, i - 26);
    const raw = (start > 0 ? '…' : '') + text.slice(start, start + 90) + (text.length > start + 90 ? '…' : '');
    return esc(raw);
  }

  function highlight(html, kw) {
    if (!kw) return html;
    const re = new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    return html.replace(re, (m) => `<mark>${m}</mark>`);
  }

  function runSearch(raw) {
    const kw = raw.trim();
    if (!kw) {
      searchResults.innerHTML = '<p class="search-empty">输入关键词，比如「指针」「构造函数」「悬空」。</p>';
      return;
    }
    const low = kw.toLowerCase();
    const hits = buildIndex()
      .map((it) => {
        let score = 0;
        if (it.title.toLowerCase().includes(low)) score += 6;
        if (it.meta.toLowerCase().includes(low)) score += 1;
        const body = it.text.toLowerCase();
        let idx = body.indexOf(low);
        let count = 0;
        while (idx >= 0 && count < 12) { count++; idx = body.indexOf(low, idx + low.length); }
        score += count;
        return { it, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 24);

    if (!hits.length) {
      searchResults.innerHTML = `<p class="search-empty">没有找到「${esc(kw)}」，换个说法试试，例如「引用」「继承方式」。</p>`;
      return;
    }
    searchResults.innerHTML = hits.map(({ it }) => `
      <a href="${it.href}" data-search-hit>
        <div class="sr-meta">${esc(it.kind)} · ${esc(it.meta)}</div>
        <div class="sr-title">${highlight(esc(it.title), kw)}</div>
        <div class="sr-snippet">${highlight(snippet(it.text, kw), kw)}</div>
      </a>`).join('');
  }

  function openSearch() {
    if (!searchDialog.open) searchDialog.showModal();
    searchInput.value = '';
    runSearch('');
    setTimeout(() => searchInput.focus(), 20);
  }

  /* ---------------- 路由 ---------------- */
  function setTab(name) {
    document.querySelectorAll('.tabs a').forEach((a) => {
      if (a.dataset.tab === name) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  function route() {
    const hash = decodeURIComponent(location.hash.replace(/^#/, ''));
    let scrollTarget = null;

    if (hash === 'topics') { state.view = 'topics'; renderTopics(); }
    else if (/^c-(ch\d+)$/.test(hash)) { state.view = 'topics'; renderChapter(RegExp.$1); }
    else if (/^t-/.test(hash)) { state.view = 'topics'; renderTopic(hash.slice(2)); }
    else if (hash === 'examples') { state.view = 'examples'; renderExamples(); }
    else if (/^x-(ch\d+)$/.test(hash)) { state.view = 'examples'; renderChapterExamples(RegExp.$1); }
    else if (/^e-/.test(hash)) {
      state.view = 'examples';
      const ex = EXAMPLES.find((x) => x.id === hash.slice(2));
      renderChapterExamples(ex ? ex.chapter : CHAPTERS[0].id);
      scrollTarget = hash;
    }
    else if (hash === 'quiz' || /^q-/.test(hash)) { state.view = 'quiz'; renderQuiz(); }
    else { state.view = 'home'; renderHome(); }

    setTab(state.view);

    if (scrollTarget) {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const el = document.getElementById(scrollTarget);
        if (!el) return;
        const top = el.getBoundingClientRect().top + window.scrollY - 76;
        window.scrollTo({ top, behavior: 'auto' });
        el.classList.add('is-flash');
        setTimeout(() => el.classList.remove('is-flash'), 1400);
        const det = el.querySelector('details');
        if (det) det.open = true;
      }));
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }

    if (state.view === 'topics' && !/^[ct]-/.test(hash)) {
      // 总览页不高亮具体章
      chapterNav.querySelectorAll('[data-chapter-link]').forEach((a) => a.removeAttribute('aria-current'));
      markTopic(null);
    }
    if (state.view === 'examples' && !/^[xe]-/.test(hash)) {
      chapterNav.querySelectorAll('[data-chapter-link]').forEach((a) => a.removeAttribute('aria-current'));
      markTopic(null);
    }

    sidebar.classList.remove('is-open');
    menuToggle.setAttribute('aria-expanded', 'false');
  }

  /* ---------------- 事件 ---------------- */
  document.addEventListener('click', (e) => {
    if (e.target.closest('#quiz-start') || e.target.closest('#quiz-again') || e.target.closest('#quiz-again-2')) {
      startQuiz();
      return;
    }

    if (e.target.closest('#quiz-home')) {
      state.quiz = null;
      renderQuiz();
      return;
    }

    if (e.target.closest('#q-quit')) {
      if (window.confirm('退出这一轮？已经答过的题不会计分。')) {
        state.quiz = null;
        renderQuiz();
      }
      return;
    }

    if (e.target.closest('#q-next')) {
      nextQuiz();
      return;
    }

    const pick = e.target.closest('[data-qpick]');
    if (pick && !pick.disabled) {
      const s = state.quiz;
      if (!s || s.marks[s.idx]) return;
      const k = Number(pick.dataset.qpick);
      answerQuiz(s.items[s.idx].kind === 'tf' ? k === 1 : k);
      return;
    }

    if (e.target.closest('#q-submit')) {
      const inp = document.getElementById('q-fill');
      if (!inp) return;
      if (!inp.value.trim()) { inp.focus(); return; }
      answerQuiz(inp.value.trim());
      return;
    }

    if (e.target.closest('#q-override')) {
      const s = state.quiz;
      if (!s || !s.marks[s.idx] || s.marks[s.idx].ok) return;
      s.marks[s.idx].ok = true;
      s.marks[s.idx].manual = true;
      paintQuizAnswer();
      return;
    }

    if (e.target.closest('#quiz-clear')) {
      if (window.confirm('清空本机的所有测验记录？')) {
        try { localStorage.removeItem(QUIZ_KEY); } catch (err) {}
        renderQuiz();
      }
      return;
    }

    const hit = e.target.closest('[data-search-hit]');
    if (hit) {
      searchDialog.close();
      setTimeout(() => {
        if (location.hash === hit.getAttribute('href')) route();
      }, 0);
      return;
    }

    const chLink = e.target.closest('[data-chapter-link]');
    if (chLink) openGroup(chLink.dataset.chapterLink);

    const topicLink = e.target.closest('[data-topic-link]');
    if (topicLink) {
      const grp = topicLink.closest('.nav-group');
      if (grp) openGroup(grp.dataset.chapter);
    }
  });

  window.addEventListener('hashchange', route);

  document.querySelector('.search-open').addEventListener('click', openSearch);
  document.getElementById('search-close').addEventListener('click', () => searchDialog.close());
  searchInput.addEventListener('input', (e) => runSearch(e.target.value));
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const first = searchResults.querySelector('a');
      if (first) { searchDialog.close(); location.hash = first.getAttribute('href'); }
    }
  });

  function syncThemeUi() {
    const dark = document.documentElement.dataset.theme === 'dark';
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;
    const icon = btn.querySelector('.theme-icon');
    const label = btn.querySelector('.theme-label');
    if (icon) icon.textContent = dark ? '☀' : '☾';
    if (label) label.textContent = dark ? '浅色' : '深色';
    btn.setAttribute('aria-pressed', String(dark));
    btn.setAttribute('aria-label', dark ? '切换到浅色主题' : '切换到深色主题');
    btn.title = dark ? '当前深色，点击切到浅色' : '当前浅色，点击切到深色';
  }

  document.getElementById('theme-toggle').addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    if (dark) delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = 'dark';
    try { localStorage.setItem('cpp-review-theme', dark ? 'light' : 'dark'); } catch (err) {}
    syncThemeUi();
  });

  menuToggle.addEventListener('click', () => {
    const open = sidebar.classList.toggle('is-open');
    menuToggle.setAttribute('aria-expanded', String(open));
  });

  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || e.target.isContentEditable;
    if (e.key === '/' && !typing) {
      e.preventDefault();
      openSearch();
    } else if (e.key === 'Escape' && searchDialog.open) {
      searchDialog.close();
    } else if (state.view === 'quiz' && state.quiz && !state.quiz.finishedAt && !searchDialog.open) {
      const s = state.quiz;
      const answered = !!s.marks[s.idx];
      const q = s.items[s.idx];
      if (e.key === 'Enter') {
        e.preventDefault();
        if (typing) {
          const inp = document.getElementById('q-fill');
          if (inp && inp === e.target && !answered && inp.value.trim()) answerQuiz(inp.value.trim());
        } else {
          nextQuiz();
        }
        return;
      }
      if (typing || answered) return;
      const key = e.key.toLowerCase();
      if (q.kind === 'mcq') {
        const idx = '1234'.indexOf(key) >= 0 ? '1234'.indexOf(key) : 'abcd'.indexOf(key);
        if (idx >= 0 && idx < q.options.length) { e.preventDefault(); answerQuiz(idx); }
      } else if (q.kind === 'tf') {
        if (key === '1' || key === 'a') { e.preventDefault(); answerQuiz(true); }
        else if (key === '2' || key === 'b') { e.preventDefault(); answerQuiz(false); }
      }
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !typing && !searchDialog.open) {
      if (state.view !== 'topics') return;
      const pg = main.querySelector(e.key === 'ArrowLeft' ? '.pager .pg.prev' : '.pager .pg.next');
      if (pg && pg.href) location.hash = pg.getAttribute('href');
    }
  });

  /* 答题计时：只在答题页存在 #q-timer 时更新，避免整页重绘 */
  setInterval(() => {
    const el = document.getElementById('q-timer');
    if (!el || !state.quiz || state.quiz.finishedAt) return;
    el.textContent = fmtClock(Date.now() - state.quiz.startedAt);
  }, 1000);

  /* ---------------- 启动 ---------------- */
  buildSidebar();
  syncThemeUi();
  route();
})();
