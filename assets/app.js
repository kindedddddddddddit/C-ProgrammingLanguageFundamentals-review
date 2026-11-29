/* ============================================================
   C++ 复习簿 · 前端逻辑
   数据来自 data/*.js：CPP_CHAPTERS / CPP_EXAMPLES / CPP_QUIZ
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
    quizChapter: 'all',
    answers: new Map(),   // quiz id -> chosen option index
    rendered: new Set(),  // 已渲染视图缓存
    currentChapter: null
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

  const totalTopics = CHAPTERS.reduce((n, c) => n + c.topics.length, 0);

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

    document.getElementById('count-examples').textContent = EXAMPLES.length;
    document.getElementById('count-quiz').textContent = QUIZ.length;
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

    main.innerHTML = `
      <section class="hero">
        <p class="hero-eyebrow">Programming Language Basics / C++</p>
        <h1>C++ 程序设计语言基础 · 考点复习簿</h1>
        <p>把十份课件拆成 ${CHAPTERS.length} 章可检索的考点：先看结论与代码，再对照陷阱提醒，最后用随堂测验自查。整册按“基本知识 → 编程技能 → 刨根问底”三层组织，与课件章节一一对应。</p>
        <div class="hero-stats">
          <div class="hero-stat"><b>${CHAPTERS.length}</b><span>章课件</span></div>
          <div class="hero-stat"><b>${totalTopics}</b><span>个考点</span></div>
          <div class="hero-stat"><b>${EXAMPLES.length}</b><span>道例题</span></div>
          <div class="hero-stat"><b>${QUIZ.length}</b><span>道自测</span></div>
        </div>
      </section>

      <div class="section-head">
        <h2>四种用法</h2>
        <span class="section-note">按“缺什么补什么”选入口</span>
      </div>
      <div class="route-grid">
        <a class="route-card" href="#topics">
          <span class="route-kicker">01 / NOTES</span>
          <b>从头过一遍考点</b>
          <p>按章顺序读，每页含结论、对照表和常见错误。</p>
        </a>
        <a class="route-card" href="#examples">
          <span class="route-kicker">02 / EXAMPLES</span>
          <b>看例题学写法</b>
          <p>先自己判断输出，再展开思路与逐行解释。</p>
        </a>
        <a class="route-card" href="#quiz">
          <span class="route-kicker">03 / QUIZ</span>
          <b>按章刷选择题</b>
          <p>选完立刻判分，附错因说明，可重做。</p>
        </a>
        <a class="route-card" href="#t-6-6">
          <span class="route-kicker">04 / TRAPS</span>
          <b>直接查易错点</b>
          <p>const 三态、悬空指针、切片、悬空 else 都在这里。</p>
        </a>
      </div>

      <div class="section-head">
        <h2>章节索引</h2>
        <span class="section-note">完整覆盖 10 份课件</span>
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

  /* ---------------- 考点笔记 ---------------- */
  function renderTopics() {
    const sections = CHAPTERS.map((ch) => `
      <section class="chapter-section" id="c-${ch.id}" data-chapter-section="${ch.id}">
        <div class="chapter-head">
          <div class="ch-kicker">第 ${esc(ch.no)} 章 · ${ch.topics.length} 个考点</div>
          <h1>${esc(ch.title)}</h1>
          <p>${esc(ch.summary)}</p>
        </div>
        ${ch.topics.map((t) => `
          <article class="topic" id="t-${t.id}">
            <div class="topic-head">
              <span class="topic-no">${esc(t.no)}</span>
              <h3>${esc(t.title)}</h3>
              <div class="topics-tags">${(t.tags || []).map((x) => `<span class="tag">${esc(x)}</span>`).join('')}</div>
            </div>
            <div class="topic-body">${t.html}</div>
          </article>`).join('')}
      </section>`).join('');

    main.innerHTML = sections;
    observeChapters();
  }

  let chapterObserver = null;
  function observeChapters() {
    if (chapterObserver) chapterObserver.disconnect();
    if (!('IntersectionObserver' in window)) return;
    chapterObserver = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible.length) markChapter(visible[0].target.dataset.chapterSection);
    }, { rootMargin: '-84px 0px -70% 0px', threshold: 0 });
    main.querySelectorAll('[data-chapter-section]').forEach((el) => chapterObserver.observe(el));
  }

  /* ---------------- 例题库 ---------------- */
  function renderExamples() {
    const groups = CHAPTERS.map((ch) => {
      const list = EXAMPLES.filter((e) => e.chapter === ch.id);
      if (!list.length) return '';
      return `
        <div class="section-head">
          <h2>${esc(ch.no)} · ${esc(ch.title)}</h2>
          <span class="section-note">${list.length} 道</span>
        </div>
        ${list.map((e) => `
          <article class="example" id="e-${e.id}">
            <div class="example-head">
              <span class="ex-no">${esc(e.no)}</span>
              <h3>${esc(e.title)}</h3>
            </div>
            <div class="example-body">
              <div class="example-q">${e.question}</div>
              <details>
                <summary>展开思路与答案</summary>
                <div class="answer">${e.answer}</div>
              </details>
            </div>
          </article>`).join('')}`;
    }).join('');

    main.innerHTML = `
      <div class="chapter-head">
        <div class="ch-kicker">EXAMPLES · ${EXAMPLES.length} 道</div>
        <h1>例题库</h1>
        <p>全部来自课件里的课堂示例与“读程序写结果”练习。先自己算一遍，再展开核对。</p>
      </div>
      ${groups}`;
  }

  /* ---------------- 随堂测验 ---------------- */
  function quizSet() {
    return state.quizChapter === 'all'
      ? QUIZ
      : QUIZ.filter((q) => q.chapter === state.quizChapter);
  }

  function renderQuiz() {
    const chips = [{ id: 'all', label: '全部' }].concat(
      CHAPTERS.map((ch) => ({ id: ch.id, label: ch.no }))
    );
    const list = quizSet();

    main.innerHTML = `
      <div class="chapter-head">
        <div class="ch-kicker">QUIZ · ${QUIZ.length} 道</div>
        <h1>随堂测验</h1>
        <p>单选题，点选后立即判分并给出错因。切换章节会重置本组作答记录。</p>
      </div>
      <div class="quiz-bar" role="group" aria-label="按章筛选">
        <span class="label">范围</span>
        ${chips.map((c) => `<button class="chip" type="button" data-quiz-chapter="${c.id}" aria-pressed="${state.quizChapter === c.id}">${esc(c.label)}</button>`).join('')}
        <span class="quiz-score" id="quiz-score"></span>
        <button class="quiz-reset" type="button" id="quiz-reset">重做</button>
      </div>
      <div id="quiz-list">
        ${list.map((q, i) => `
          <article class="q-card" id="q-${q.id}" data-qid="${q.id}">
            <div class="q-head">
              <span class="q-no">${String(i + 1).padStart(2, '0')}</span>
              <p class="q-text">${q.q}</p>
            </div>
            <div class="opts">
              ${q.options.map((op, k) => `
                <button class="opt" type="button" data-qid="${q.id}" data-opt="${k}">
                  <span class="opt-key">${'ABCD'[k]}</span>
                  <span class="opt-body">${op}</span>
                </button>`).join('')}
            </div>
            <div class="q-explain" hidden></div>
          </article>`).join('')}
      </div>`;

    list.forEach((q) => {
      if (state.answers.has(q.id)) paintQuestion(q, state.answers.get(q.id), false);
    });
    updateScore();
  }

  function paintQuestion(q, chosen, animate) {
    const card = main.querySelector(`[data-qid="${q.id}"].q-card`);
    if (!card) return;
    const correct = q.answer;
    card.classList.add('is-answered');
    card.querySelectorAll('.opt').forEach((btn) => {
      const k = Number(btn.dataset.opt);
      btn.disabled = true;
      btn.classList.remove('is-correct', 'is-wrong');
      if (k === correct) btn.classList.add('is-correct');
      else if (k === chosen) btn.classList.add('is-wrong');
      if (animate && k === chosen) btn.classList.add('is-wrong');
    });
    const box = card.querySelector('.q-explain');
    box.hidden = false;
    box.innerHTML = `<b>${chosen === correct ? '答对了。' : '答案：' + 'ABCD'[correct] + '。'}</b>${q.explain}`;
  }

  function updateScore() {
    const list = quizSet();
    const answered = list.filter((q) => state.answers.has(q.id));
    const right = answered.filter((q) => state.answers.get(q.id) === q.answer).length;
    const el = document.getElementById('quiz-score');
    if (el) {
      el.innerHTML = `正确 <b>${right}</b> / 已答 ${answered.length} / 共 ${list.length}`;
    }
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
      kind: '例题', title: `${e.no} ${e.title}`, href: `#e-${e.id}`,
      meta: '例题库', text: `${plain(e.question)} ${plain(e.answer)}`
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

  function ensureView(view) {
    if (state.rendered.has(view)) return;
    if (view === 'home') renderHome();
    if (view === 'topics') renderTopics();
    if (view === 'examples') renderExamples();
    if (view === 'quiz') renderQuiz();
    state.rendered.add(view);
  }

  function scrollToTarget(el) {
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - 76;
    // 距离很远时直接跳，避免长距离平滑滚动让人等
    const behavior = Math.abs(top - window.scrollY) > 1800 ? 'auto' : 'smooth';
    window.scrollTo({ top, behavior });
  }

  let suppressScroll = false;

  function route() {
    const hash = decodeURIComponent(location.hash.replace(/^#/, ''));
    let view = 'home';
    let target = null;

    if (hash === 'topics' || hash === 'examples' || hash === 'quiz') view = hash;
    else if (/^c-/.test(hash)) { view = 'topics'; target = hash; }
    else if (/^t-/.test(hash)) { view = 'topics'; target = hash; }
    else if (/^e-/.test(hash)) { view = 'examples'; target = hash; }
    else if (/^q-/.test(hash)) { view = 'quiz'; target = hash; }

    state.view = view;
    setTab(view);

    // 视图未变且没有目标：保持现状
    if (!state.rendered.has(view)) {
      ensureView(view);
      if (view === 'topics') markChapter(target && target.startsWith('c-') ? target.slice(2) : (CHAPTERS[0] && CHAPTERS[0].id));
    }

    if (view === 'topics') {
      if (target && target.startsWith('c-')) markChapter(target.slice(2));
    }

    if (target) {
      // 等内容插入并完成布局后再定位：两次 rAF 保证元素已有尺寸
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const el = document.getElementById(target);
        if (!el) return;
        if (el.tagName === 'ARTICLE' || el.classList.contains('chapter-section')) scrollToTarget(el);
        else el.scrollIntoView();
        el.classList.add('is-flash');
        setTimeout(() => el.classList.remove('is-flash'), 1400);
      }));
    } else if (!suppressScroll) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    suppressScroll = false;
    sidebar.classList.remove('is-open');
    menuToggle.setAttribute('aria-expanded', 'false');
  }

  /* ---------------- 事件 ---------------- */
  document.addEventListener('click', (e) => {
    const quizChip = e.target.closest('[data-quiz-chapter]');
    if (quizChip) {
      state.quizChapter = quizChip.dataset.quizChapter;
      state.rendered.delete('quiz');
      ensureView('quiz');
      return;
    }

    const reset = e.target.closest('#quiz-reset');
    if (reset) {
      quizSet().forEach((q) => state.answers.delete(q.id));
      state.rendered.delete('quiz');
      ensureView('quiz');
      return;
    }

    const opt = e.target.closest('.opt');
    if (opt && !opt.disabled) {
      const q = QUIZ.find((x) => x.id === opt.dataset.qid);
      if (!q || state.answers.has(q.id)) return;
      state.answers.set(q.id, Number(opt.dataset.opt));
      paintQuestion(q, Number(opt.dataset.opt), true);
      updateScore();
      return;
    }

    const hit = e.target.closest('[data-search-hit]');
    if (hit) {
      searchDialog.close();
      // 让 hashchange 生效；若目标相同则手动路由
      setTimeout(() => {
        if (location.hash === hit.getAttribute('href')) route();
      }, 0);
      return;
    }

    // 侧栏目录：点章节时展开该组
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

  document.getElementById('theme-toggle').addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    if (dark) delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = 'dark';
    try { localStorage.setItem('cpp-review-theme', dark ? 'light' : 'dark'); } catch (err) {}
    const icon = document.querySelector('.theme-icon');
    if (icon) icon.textContent = dark ? '☾' : '☀';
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
    }
  });

  /* ---------------- 启动 ---------------- */
  buildSidebar();
  const icon = document.querySelector('.theme-icon');
  if (icon) icon.textContent = document.documentElement.dataset.theme === 'dark' ? '☀' : '☾';
  ensureView('home');
  route();
})();
