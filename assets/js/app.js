/* ============================================================
   Тесты по билетам · ГВС и ЛВС + термины + свой билет
   Логика: режимы ГВС / ЛВС / ГВС + ЛВС / Термины / Свой билет,
   уровень «Лёгкий» и «Хардкор», 4 варианта, мгновенная
   проверка, итоги, повтор ошибок, палитры, статистика,
   глоссарий терминов и таблицы IP-адресов.
   ============================================================ */
(() => {
  'use strict';

  const DATA = window.TICKET_TESTS;
  if (!DATA) {
    document.body.innerHTML = '<p style="padding:24px;font-family:sans-serif">Не загружены данные тестов (assets/js/tests.js).</p>';
    return;
  }

  const $ = (sel) => document.querySelector(sel);
  const Q = DATA.questions;
  const TICKETS = DATA.tickets;
  const TERMS = DATA.terms || [];
  const LEAK_TICKETS = (window.LEAK_TESTS && window.LEAK_TESTS.tickets) || [];
  const LEAK_TOTAL = LEAK_TICKETS.reduce((n, t) => n + t.items.length, 0);
  const LEAK_GVS = LEAK_TICKETS.flatMap(t => t.items.filter(it => it.n >= 6).map(it => ({ ticket: t.id, q: it.q, k: it.k, a: it.a })));
  const IMG_BASE = 'assets/img/leak/';
  const TERMS_PER_SESSION = 10;
  const CUSTOM_PER_HALF = 5;
  const MODE_NAME = { gvs: 'ГВС', lvs: 'ЛВС', all: 'ГВС + ЛВС', terms: 'Термины', custom: 'Свой билет', leak: 'Слитые' };
  const DIFF_NAME = { easy: 'Лёгкий', hard: 'Хардкор' };
  const LETTERS = ['А', 'Б', 'В', 'Г'];
  const STATS_MODES = [['gvs', 'ГВС'], ['lvs', 'ЛВС'], ['all', 'ГВС + ЛВС'], ['terms', 'Термины'], ['custom', 'Свой билет'], ['leak', 'Слитые']];
  const STATS_KEY = 'tests.stats.v1';
  const THEME_KEY = 'tests.theme.v1';
  const DIFF_KEY = 'tests.diff.v1';
  const PUNCT = '.,:;!?)]»';

  const home = $('#screen-home');
  const play = $('#screen-play');
  const result = $('#screen-result');
  const ref = $('#screen-ref');
  const study = $('#screen-study');

  const state = {
    mode: 'gvs',
    difficulty: 'easy',
    ticketId: null,
    leakTicketId: null,
    leakSection: 'all',
    study: null,
    session: null,
    theme: 'paper',
    refTab: 'glossary',
  };

  // ------------------------------------------------------------
  //  Вспомогательные функции
  // ------------------------------------------------------------
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function ticketTitle(t) {
    if (!t) return '';
    return t.id.endsWith('v2')
      ? 'Билет ' + t.id.slice(0, -2) + ' (вар. 2)'
      : 'Билет ' + t.id;
  }

  function findTicket(id) {
    return TICKETS.find(t => t.id === id) || null;
  }

  function randomTicket(excludeId) {
    const pool = TICKETS.filter(t => t.id !== excludeId);
    const list = pool.length ? pool : TICKETS;
    return list[Math.floor(Math.random() * list.length)];
  }

  function findLeakTicket(id) {
    return LEAK_TICKETS.find(t => t.id === id) || null;
  }

  function randomLeakTicket(excludeId) {
    const pool = LEAK_TICKETS.filter(t => t.id !== excludeId);
    const list = pool.length ? pool : LEAK_TICKETS;
    return list[Math.floor(Math.random() * list.length)] || null;
  }

  const LEAK_SECTIONS = [['all', 'Весь билет'], ['lvs', 'ЛВС (1–5)'], ['gvs', 'ГВС (6–10)']];

  function leakSectionItems(ticket, section) {
    if (!ticket) return [];
    if (section === 'lvs') return ticket.items.filter(it => it.n <= 5);
    if (section === 'gvs') return ticket.items.filter(it => it.n >= 6);
    return ticket.items;
  }

  function idsBySubject(subject) {
    return Object.keys(Q).filter(id => Q[id].s === subject);
  }

  function show(screen) {
    [home, play, result, ref, study].forEach(s => s.classList.toggle('is-active', s === screen));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ------------------------------------------------------------
  //  Палитра
  // ------------------------------------------------------------
  const THEMES = [
    { id: 'paper', name: 'Бумага', ico: '☀' },
    { id: 'cool', name: 'Прохлада', ico: '❄' },
    { id: 'dark', name: 'Тёмная', ico: '☾' },
  ];

  function applyTheme(id) {
    const t = THEMES.find(x => x.id === id) || THEMES[0];
    state.theme = t.id;
    if (t.id === 'paper') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', t.id);
    $('#themeName').textContent = t.name;
    $('#themeIco').textContent = t.ico;
    try { localStorage.setItem(THEME_KEY, t.id); } catch (e) { /* ignore */ }
  }

  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) { /* ignore */ }
    applyTheme(THEMES.some(t => t.id === saved) ? saved : 'paper');
    $('#btnTheme').addEventListener('click', () => {
      const i = THEMES.findIndex(t => t.id === state.theme);
      applyTheme(THEMES[(i + 1) % THEMES.length].id);
    });
  }

  // ------------------------------------------------------------
  //  Статистика
  // ------------------------------------------------------------
  function loadStats() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(STATS_KEY) || 'null'); } catch (e) { s = null; }
    if (!s || typeof s !== 'object') s = {};
    STATS_MODES.forEach(([m]) => {
      if (!s[m]) s[m] = { best: 0, runs: 0 };
    });
    return s;
  }

  function saveStats(s) {
    try { localStorage.setItem(STATS_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
  }

  function plural(n, forms) {
    const a = Math.abs(n) % 100;
    const b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b === 1) return forms[0];
    if (b >= 2 && b <= 4) return forms[1];
    return forms[2];
  }

  function renderStats() {
    const s = loadStats();
    const runs = STATS_MODES.reduce((n, [m]) => n + s[m].runs, 0);
    const box = $('#stats');
    if (!runs) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = '';
    STATS_MODES.forEach(([m, name]) => {
      const cell = el('div', 'stat');
      cell.appendChild(el('span', 'stat-name', name));
      const v = s[m].runs
        ? s[m].best + '% · ' + s[m].runs + ' ' + plural(s[m].runs, ['тест', 'теста', 'тестов'])
        : '—';
      cell.appendChild(el('span', 'stat-val', v));
      box.appendChild(cell);
    });
  }

  // ------------------------------------------------------------
  //  Главный экран
  // ------------------------------------------------------------
  function renderTickets() {
    const box = $('#ticketChips');
    box.innerHTML = '';
    if (state.mode === 'leak') {
      const mkLeak = (id, label) => {
        const b = el('button', 'chip-btn' + (state.leakTicketId === id ? ' is-on' : ''), label);
        b.type = 'button';
        b.dataset.leak = id || '';
        b.setAttribute('aria-pressed', String(state.leakTicketId === id));
        box.appendChild(b);
      };
      mkLeak(null, 'Случайный');
      LEAK_TICKETS.forEach(t => mkLeak(t.id, t.id));
      return;
    }
    const mk = (id, label) => {
      const b = el('button', 'chip-btn' + (state.ticketId === id ? ' is-on' : ''), label);
      b.type = 'button';
      b.dataset.ticket = id || '';
      b.setAttribute('aria-pressed', String(state.ticketId === id));
      box.appendChild(b);
    };
    mk(null, 'Случайный');
    TICKETS.forEach(t => {
      const label = t.id.endsWith('v2')
        ? t.id.slice(0, -2) + ' (вар. 2)'
        : t.id;
      mk(t.id, label);
    });
  }

  function renderMode() {
    document.querySelectorAll('.mode').forEach(b => {
      b.classList.toggle('is-on', b.dataset.mode === state.mode);
    });
  }

  function renderDifficulty() {
    const isTerms = state.mode === 'terms';
    const shown = isTerms ? 'hard' : state.difficulty;
    $('#difficulty').classList.toggle('is-disabled', isTerms);
    document.querySelectorAll('.diff').forEach(b => {
      b.classList.toggle('is-on', b.dataset.diff === shown);
      b.disabled = isTerms;
      b.setAttribute('aria-pressed', String(b.dataset.diff === shown));
    });
    let note = '';
    if (isTerms) note = 'термины всегда идут в хардкоре';
    else if (state.mode === 'leak') note = 'хардкор — варианты одной длины, отличаются ключевыми деталями';
    $('#diffNote').textContent = note;
  }

  function renderStartNote() {
    $('#btnStudy').hidden = true;
    if (state.mode === 'leak') {
      const lt = state.leakTicketId ? findLeakTicket(state.leakTicketId) : null;
      const n = lt ? leakSectionItems(lt, state.leakSection).length : (state.leakSection === 'all' ? '8–10' : '5');
      const sec = LEAK_SECTIONS.find(s => s[0] === state.leakSection)[1];
      $('#startNote').textContent = 'Слитые · ' + sec + ' · ' + DIFF_NAME[state.difficulty].toLowerCase()
        + ' · ' + (lt ? 'билет ' + lt.id + ' · ' + n + ' вопросов' : 'случайный билет · ' + n + ' вопросов');
      $('#btnStart').textContent = 'Начать тест по слитым';
      $('#btnStudy').hidden = false;
      $('#btnStudy').textContent = lt ? 'Изучать билет ' + lt.id : 'Изучать случайный билет';
      $('#ticketNote').textContent = lt ? 'выбран вручную' : 'выпадет случайный';
      return;
    }
    const t = state.ticketId ? findTicket(state.ticketId) : null;
    const where = t ? ticketTitle(t).toLowerCase() : 'случайный билет';
    if (state.mode === 'terms') {
      $('#startNote').textContent = 'Термины · ' + TERMS_PER_SESSION + ' вопросов из ' + TERMS.length + ' · хардкор';
      $('#btnStart').textContent = 'Начать тест по терминам';
    } else if (state.mode === 'custom') {
      const nL = Math.min(CUSTOM_PER_HALF, idsBySubject('lvs').length);
      const nG = Math.min(CUSTOM_PER_HALF, idsBySubject('gvs').length);
      $('#startNote').textContent = 'Свой билет · ' + DIFF_NAME[state.difficulty].toLowerCase()
        + ' · ' + (nL + nG) + ' случайных вопросов (' + nL + ' ЛВС + ' + nG + ' ГВС)';
      $('#btnStart').textContent = 'Собрать свой билет';
    } else {
      const n = state.mode === 'all' ? 10 : 5;
      $('#startNote').textContent = MODE_NAME[state.mode] + ' · ' + DIFF_NAME[state.difficulty].toLowerCase()
        + ' · ' + where + ' · ' + n + ' вопросов';
      $('#btnStart').textContent = 'Начать тест';
    }
    $('#ticketNote').textContent = t ? 'выбран вручную' : 'выпадет случайный';
  }

  function renderLeakSection() {
    const box = $('#leakSection');
    const show = state.mode === 'leak';
    box.hidden = !show;
    if (!show) return;
    const chips = $('#leakSectionChips');
    chips.innerHTML = '';
    LEAK_SECTIONS.forEach(([id, label]) => {
      const b = el('button', 'chip-btn' + (state.leakSection === id ? ' is-on' : ''), label);
      b.type = 'button';
      b.dataset.section = id;
      b.setAttribute('aria-pressed', String(state.leakSection === id));
      chips.appendChild(b);
    });
    const lt = state.leakTicketId ? findLeakTicket(state.leakTicketId) : null;
    const n = lt ? leakSectionItems(lt, state.leakSection).length : null;
    $('#leakSectionNote').textContent = lt ? 'в билете ' + lt.id + ': ' + n + ' вопросов' : 'ЛВС — вопросы 1–5, ГВС — 6–10';
  }

  function renderHomeBlocks() {
    const noTicket = state.mode === 'terms' || state.mode === 'custom';
    $('#ticketsBlock').hidden = noTicket;
    renderLeakSection();
    renderDifficulty();
    renderStartNote();
  }

  function goHome() {
    state.session = null;
    renderMode();
    renderTickets();
    renderHomeBlocks();
    renderStats();
    show(home);
  }

  // ------------------------------------------------------------
  //  Справочник: глоссарий и таблицы
  // ------------------------------------------------------------
  function setRefTab(tab) {
    state.refTab = tab;
    document.querySelectorAll('#refTabs .tab').forEach(b => {
      const on = b.dataset.tab === tab;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', String(on));
    });
    $('#tab-glossary').hidden = tab !== 'glossary';
    $('#tab-ip').hidden = tab !== 'ip';
    $('#tab-leak-gvs').hidden = tab !== 'leak-gvs';
  }

  function renderLeakGvs(filter) {
    const q = String(filter || '').trim().toLowerCase();
    const box = $('#leakGvsList');
    box.innerHTML = '';
    const matches = LEAK_GVS.filter(x => !q || x.q.toLowerCase().includes(q));
    matches.forEach(x => {
      const card = el('article', 'gloss-item');
      const head = el('div', 'gloss-head');
      head.appendChild(el('span', 'gloss-badge', '(Билет ' + x.ticket + ')'));
      card.appendChild(head);
      card.appendChild(el('p', 'gloss-def', x.q));

      const wrap = el('div', 'leak-gvs-ans-wrap');
      wrap.hidden = true;
      if (x.k) {
        const ans = el('div', 'leak-gvs-ans');
        ans.appendChild(el('span', 'leak-gvs-ans-label', 'Ответ: '));
        ans.appendChild(el('span', 'leak-gvs-ans-text', x.k));
        wrap.appendChild(ans);
      }
      if (x.a && x.a !== x.k) {
        const more = el('details', 'study-more');
        const sum = el('summary', null, 'Полный ответ из PDF');
        more.appendChild(sum);
        more.appendChild(el('p', 'study-more-text', x.a));
        wrap.appendChild(more);
      }

      const btn = el('button', 'btn small leak-gvs-toggle', 'Показать ответ');
      btn.type = 'button';
      btn.addEventListener('click', () => {
        wrap.hidden = !wrap.hidden;
        btn.textContent = wrap.hidden ? 'Показать ответ' : 'Скрыть ответ';
      });

      card.appendChild(btn);
      card.appendChild(wrap);
      box.appendChild(card);
    });
    $('#leakGvsEmpty').hidden = matches.length > 0;
    $('#leakGvsCount').textContent = q
      ? 'найдено ' + matches.length + ' из ' + LEAK_GVS.length
      : LEAK_GVS.length + ' ' + plural(LEAK_GVS.length, ['вопрос', 'вопроса', 'вопросов']);
    $('#btnLeakGvsToggle').textContent = 'Раскрыть все ответы';
  }

  function toggleLeakGvs() {
    const cards = document.querySelectorAll('#leakGvsList .gloss-item');
    if (!cards.length) return;
    const anyHidden = Array.from(cards).some(c => c.querySelector('.leak-gvs-ans-wrap').hidden);
    cards.forEach(c => {
      c.querySelector('.leak-gvs-ans-wrap').hidden = !anyHidden;
      c.querySelector('.leak-gvs-toggle').textContent = anyHidden ? 'Скрыть ответ' : 'Показать ответ';
    });
    $('#btnLeakGvsToggle').textContent = anyHidden ? 'Скрыть все ответы' : 'Раскрыть все ответы';
  }

  function renderGlossary(filter) {
    const q = String(filter || '').trim().toLowerCase();
    const box = $('#glossary');
    box.innerHTML = '';
    const list = TERMS.slice().sort((a, b) => a.t.localeCompare(b.t, 'ru'));
    const matches = list.filter(t => {
      if (!q) return true;
      const def = t.o[t.c];
      return (t.t + ' ' + def + ' ' + (t.e || '')).toLowerCase().includes(q);
    });
    matches.forEach(t => {
      const card = el('article', 'gloss-item');
      const head = el('div', 'gloss-head');
      head.appendChild(el('h3', 'gloss-term', t.t));
      head.appendChild(el('span', 'gloss-badge', 'термин'));
      card.appendChild(head);
      card.appendChild(el('p', 'gloss-def', t.o[t.c]));
      if (t.e) card.appendChild(el('p', 'gloss-exp', t.e));
      box.appendChild(card);
    });
    $('#glossaryEmpty').hidden = matches.length > 0;
    $('#glossaryCount').textContent = q
      ? 'найдено ' + matches.length + ' из ' + TERMS.length
      : TERMS.length + ' ' + plural(TERMS.length, ['термин', 'термина', 'терминов']);
  }

  function openRef(tab) {
    setRefTab(tab || 'glossary');
    renderGlossary($('#glossarySearch').value);
    renderLeakGvs($('#leakGvsSearch').value);
    show(ref);
  }

  // ------------------------------------------------------------
  //  Данные вопроса
  // ------------------------------------------------------------
  function ticketSpec(id, difficulty) {
    const q = Q[id];
    if (difficulty === 'hard' && q.hard) {
      return {
        id,
        subject: q.s === 'gvs' ? 'ГВС' : 'ЛВС',
        text: q.q,
        options: q.hard.o,
        correct: q.hard.c,
        explain: q.e,
        parts: { lead: q.hard.lead, tail: q.hard.tail, v: q.hard.v },
      };
    }
    return {
      id,
      subject: q.s === 'gvs' ? 'ГВС' : 'ЛВС',
      text: q.q,
      options: q.o,
      correct: q.c,
      explain: q.e,
      parts: null,
    };
  }

  function termSpec(t) {
    return {
      id: 'term:' + t.id,
      subject: 'Термин',
      text: 'Что означает термин «' + t.t + '»?',
      options: t.o,
      correct: t.c,
      explain: t.e,
      parts: null,
    };
  }

  function hardParts(opts) {
    const n = opts.length;
    if (n < 2) return null;
    const minLen = Math.min(...opts.map(o => o.length));
    let i = 0;
    while (i < minLen && opts.every(o => o[i] === opts[0][i])) i++;
    let j = 0;
    while (j < minLen - i && opts.every(o => o[o.length - 1 - j] === opts[0][opts[0].length - 1 - j])) j++;
    const lead = opts[0].slice(0, i);
    const tail = opts[0].slice(opts[0].length - j);
    const v = opts.map(o => o.slice(i, o.length - j));
    return { lead, tail, v };
  }

  function leakSpec(it, difficulty) {
    const opts = difficulty === 'hard' ? it.h : it.e;
    const spec = {
      id: 'leak:' + it.id,
      subject: 'Слитые',
      text: it.q,
      options: opts,
      correct: 0,
      explain: it.k,
      parts: null,
      imgs: it.imgs || [],
    };
    if (difficulty === 'hard') spec.parts = hardParts(opts);
    return spec;
  }

  function appendImgs(container, imgs, cls) {
    (imgs || []).forEach(name => {
      const a = el('a', 'q-img' + (cls ? ' ' + cls : ''));
      a.href = IMG_BASE + name;
      a.target = '_blank';
      a.rel = 'noopener';
      const img = el('img');
      img.src = IMG_BASE + name;
      img.alt = 'Рисунок к вопросу';
      img.loading = 'lazy';
      a.appendChild(img);
      container.appendChild(a);
    });
  }

  function makeItem(spec) {
    const order = shuffle([0, 1, 2, 3]);
    return { spec, order, correctPos: order.indexOf(spec.correct) };
  }

  // ------------------------------------------------------------
  //  Сессия
  // ------------------------------------------------------------
  function startSession(mode, ticketId, opts) {
    opts = opts || {};
    const difficulty = opts.difficulty || state.difficulty;
    const prevTicket = state.session && state.session.ticket ? state.session.ticket.id : null;
    const currentId = state.session && state.session.mode === mode ? prevTicket : null;
    let ticket = null;
    let specs = [];

    if (opts.specs) {
      specs = shuffle(opts.specs);
      if (ticketId && mode === 'leak') ticket = findLeakTicket(ticketId);
      else if (ticketId && mode !== 'terms' && mode !== 'custom') ticket = findTicket(ticketId);
    } else if (mode === 'terms') {
      specs = shuffle(TERMS).slice(0, Math.min(TERMS_PER_SESSION, TERMS.length)).map(termSpec);
    } else if (mode === 'custom') {
      const ids = shuffle(idsBySubject('lvs')).slice(0, CUSTOM_PER_HALF)
        .concat(shuffle(idsBySubject('gvs')).slice(0, CUSTOM_PER_HALF));
      specs = shuffle(ids).map(id => ticketSpec(id, difficulty));
    } else if (mode === 'leak') {
      ticket = ticketId ? findLeakTicket(ticketId) : randomLeakTicket(currentId);
      if (!ticket) return;
      specs = leakSectionItems(ticket, opts.section || state.leakSection).map(it => leakSpec(it, difficulty));
    } else {
      ticket = ticketId ? findTicket(ticketId) : randomTicket(currentId);
      let ids;
      if (mode === 'all') ids = shuffle(ticket.lvs).concat(shuffle(ticket.gvs));
      else ids = shuffle(ticket[mode]);
      specs = ids.map(id => ticketSpec(id, difficulty));
    }

    if (!specs.length) return;

    state.mode = mode;
    state.difficulty = difficulty;
    state.session = {
      mode,
      difficulty,
      section: mode === 'leak' ? (opts.section || state.leakSection) : null,
      ticket,
      items: specs.map(makeItem),
      answers: new Array(specs.length).fill(null),
      idx: 0,
      retry: !!opts.retry,
    };

    $('#pMode').textContent = mode === 'leak'
      ? 'Слитые · ' + LEAK_SECTIONS.find(s => s[0] === (opts.section || state.leakSection))[1].toLowerCase() + ' · ' + DIFF_NAME[difficulty].toLowerCase()
      : MODE_NAME[mode] + (mode === 'terms' ? '' : ' · ' + DIFF_NAME[difficulty].toLowerCase());
    $('#pTicker').textContent = ticket ? ticketTitle(ticket)
      : mode === 'terms' ? specs.length + ' из ' + TERMS.length
      : mode === 'leak' ? 'Слитые'
      : 'Свой билет';
    show(play);
    renderQuestion();
  }

  function renderStudy() {
    const ticket = state.study;
    if (!ticket) return;
    $('#sTitle').textContent = ticketTitle(ticket) + ' · ' + ticket.items.length + ' вопросов';
    $('#sTicker').textContent = ticketTitle(ticket);
    $('#sCount').textContent = ticket.items.length + ' вопросов';
    $('#btnStudyToggleAll').textContent = 'Показать все ответы';
    const list = $('#studyList');
    list.innerHTML = '';
    ticket.items.forEach(it => {
      const card = el('article', 'study-item');
      const top = el('div', 'study-top');
      top.appendChild(el('span', 'chip subject', 'Вопрос ' + it.n));
      card.appendChild(top);
      card.appendChild(el('h2', 'study-q', it.q));
      if (it.imgs && it.imgs.length) {
        const imgs = el('div', 'q-imgs');
        appendImgs(imgs, it.imgs);
        card.appendChild(imgs);
      }
      const ans = el('div', 'study-ans');
      ans.hidden = true;
      ans.appendChild(el('p', 'study-a', it.k || it.a));
      if (it.a && it.k && it.a !== it.k) {
        const more = el('details', 'study-more');
        const sum = el('summary', null, 'Полный ответ из PDF');
        more.appendChild(sum);
        more.appendChild(el('p', 'study-more-text', it.a));
        ans.appendChild(more);
      }
      const btn = el('button', 'btn small study-toggle', 'Показать ответ');
      btn.type = 'button';
      btn.addEventListener('click', () => {
        ans.hidden = !ans.hidden;
        btn.textContent = ans.hidden ? 'Показать ответ' : 'Скрыть ответ';
      });
      card.appendChild(btn);
      card.appendChild(ans);
      list.appendChild(card);
    });
  }

  function openStudy(ticket) {
    if (!ticket) return;
    state.study = ticket;
    renderStudy();
    show(study);
  }

  function toggleAllStudy() {
    const items = document.querySelectorAll('#studyList .study-item');
    if (!items.length) return;
    const anyHidden = Array.from(items).some(c => c.querySelector('.study-ans').hidden);
    items.forEach(c => {
      c.querySelector('.study-ans').hidden = !anyHidden;
      c.querySelector('.study-toggle').textContent = anyHidden ? 'Скрыть ответ' : 'Показать ответ';
    });
    $('#btnStudyToggleAll').textContent = anyHidden ? 'Скрыть все ответы' : 'Показать все ответы';
  }

  function fillOptionText(node, spec, orig) {
    const parts = spec.parts;
    if (!parts) {
      node.textContent = spec.options[orig];
      return;
    }
    const v = parts.v[orig];
    node.appendChild(el('span', 'opt-common', parts.lead + ' '));
    node.appendChild(el('span', 'opt-key', v));
    if (parts.tail) {
      const sep = PUNCT.indexOf(parts.tail[0]) >= 0 ? '' : ' ';
      node.appendChild(el('span', 'opt-common', sep + parts.tail));
    }
  }

  function renderQuestion() {
    const s = state.session;
    const item = s.items[s.idx];
    const answered = s.answers[s.idx];
    const n = s.items.length;

    $('#qSubject').textContent = item.spec.subject;
    $('#qNum').textContent = String(s.idx + 1).padStart(2, '0');
    $('#pCount').textContent = (s.idx + 1) + ' / ' + n;
    $('#bar').style.width = ((s.idx + (answered ? 1 : 0)) / n * 100) + '%';
    $('#qText').textContent = item.spec.text;
    const imgsBox = $('#qImgs');
    imgsBox.innerHTML = '';
    const imgs = item.spec.imgs || [];
    imgsBox.hidden = !imgs.length;
    appendImgs(imgsBox, imgs);

    const box = $('#options');
    box.innerHTML = '';
    box.classList.toggle('is-hard', !!item.spec.parts);
    item.order.forEach((orig, pos) => {
      const btn = el('button', 'opt');
      btn.type = 'button';
      btn.dataset.pos = String(pos);
      const key = el('span', 'key', LETTERS[pos]);
      const txt = el('span', 'opt-text');
      fillOptionText(txt, item.spec, orig);
      btn.appendChild(key);
      btn.appendChild(txt);
      box.appendChild(btn);
    });

    const fb = $('#feedback');
    fb.hidden = true;
    fb.className = 'feedback';
    fb.innerHTML = '';

    $('#btnNext').disabled = !answered;
    $('#btnNext').textContent = s.idx === n - 1 ? 'Показать результат' : 'Далее';
    $('#playHint').textContent = answered ? 'Ответ принят' : 'Выберите один вариант';

    if (answered) paintAnswer(answered, false);
  }

  function paintAnswer(ans, focus) {
    const item = state.session.items[state.session.idx];
    const opts = document.querySelectorAll('#options .opt');
    opts.forEach(btn => {
      const pos = Number(btn.dataset.pos);
      btn.disabled = true;
      btn.classList.remove('is-correct', 'is-wrong', 'is-muted');
      if (pos === item.correctPos) btn.classList.add('is-correct');
      else if (pos === ans.pick) btn.classList.add('is-wrong');
      else btn.classList.add('is-muted');
    });

    const fb = $('#feedback');
    fb.hidden = false;
    fb.innerHTML = '';
    if (ans.ok) {
      fb.className = 'feedback ok';
      fb.appendChild(el('b', null, 'Верно'));
      if (item.spec.explain) fb.appendChild(el('span', 'why', item.spec.explain));
    } else {
      fb.className = 'feedback err';
      fb.appendChild(el('b', null, 'Неверно — правильный вариант подсвечен зелёным'));
      if (item.spec.explain) fb.appendChild(el('span', 'why', item.spec.explain));
    }
    if (focus) fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function pickOption(pos) {
    const s = state.session;
    if (!s || s.answers[s.idx]) return;
    const item = s.items[s.idx];
    const ans = { pick: pos, ok: pos === item.correctPos };
    s.answers[s.idx] = ans;
    paintAnswer(ans, true);
    $('#bar').style.width = ((s.idx + 1) / s.items.length * 100) + '%';
    $('#btnNext').disabled = false;
    $('#playHint').textContent = 'Ответ принят';
  }

  function nextQuestion() {
    const s = state.session;
    if (!s || !s.answers[s.idx]) return;
    if (s.idx < s.items.length - 1) {
      s.idx++;
      renderQuestion();
    } else {
      finish();
    }
  }

  // ------------------------------------------------------------
  //  Итоги
  // ------------------------------------------------------------
  function verdict(percent) {
    if (percent === 100) return 'Все ответы верные';
    if (percent >= 80) return 'Отличный результат';
    if (percent >= 60) return 'Неплохо, но есть пробелы';
    if (percent >= 40) return 'Стоит повторить материал';
    return 'Нужно разобрать тему заново';
  }

  function modeLabel(s) {
    if (s.mode === 'terms') return 'Термины · хардкор';
    if (s.mode === 'leak') {
      const sec = LEAK_SECTIONS.find(x => x[0] === s.section);
      return 'Слитые · ' + (sec ? sec[1] : 'Весь билет') + ' · ' + DIFF_NAME[s.difficulty]
        + (s.ticket ? ' · ' + ticketTitle(s.ticket) : '');
    }
    return MODE_NAME[s.mode] + ' · ' + DIFF_NAME[s.difficulty]
      + (s.ticket ? ' · ' + ticketTitle(s.ticket) : '');
  }

  function finish() {
    const s = state.session;
    const total = s.items.length;
    let correct = 0;
    s.answers.forEach(a => { if (a && a.ok) correct++; });
    const percent = Math.round(correct / total * 100);

    const st = loadStats();
    const cur = st[s.mode];
    cur.runs += 1;
    if (percent > cur.best) cur.best = percent;
    saveStats(st);

    $('#ring').style.setProperty('--p', String(percent));
    $('#rScore').textContent = String(percent);
    $('#rMode').textContent = modeLabel(s);
    $('#rTitle').textContent = verdict(percent);
    $('#rLead').textContent = correct + ' из ' + total + ' правильных ответов';

    const row = $('#scoreRow');
    row.innerHTML = '';
    [['Верно', correct], ['Ошибок', total - correct], ['Точность', percent + '%']].forEach(([name, val]) => {
      const cell = el('div', 'score-cell');
      cell.appendChild(el('span', 'stat-name', name));
      cell.appendChild(el('b', null, String(val)));
      row.appendChild(cell);
    });

    const wrong = s.items.filter((it, i) => !s.answers[i] || !s.answers[i].ok);
    $('#btnRetryWrong').hidden = wrong.length === 0;
    $('#btnRetryWrong').textContent = 'Повторить ошибки (' + wrong.length + ')';

    $('#btnAgain').textContent = s.mode === 'terms' ? 'Ещё термины'
      : s.mode === 'custom' ? 'Ещё свой билет'
      : s.mode === 'leak' ? 'Ещё слитый билет'
      : 'Ещё билет';

    renderReview();
    renderStats();
    show(result);
  }

  function renderReview() {
    const s = state.session;
    const box = $('#review');
    box.innerHTML = '';
    s.items.forEach((item, i) => {
      const ans = s.answers[i] || { pick: -1, ok: false };
      const card = el('div', 'rev-item' + (ans.ok ? '' : ' bad'));
      card.appendChild(el('p', 'rev-q', item.spec.text));

      const you = el('div', 'rev-row you ' + (ans.ok ? 'ok' : 'bad'));
      you.appendChild(el('span', 'rev-tag', 'Ваш ответ'));
      const youVal = ans.pick >= 0 ? item.spec.options[item.order[ans.pick]] : '—';
      you.appendChild(el('span', 'rev-val', youVal));
      card.appendChild(you);

      if (!ans.ok) {
        const right = el('div', 'rev-row');
        right.appendChild(el('span', 'rev-tag', 'Правильно'));
        right.appendChild(el('span', 'rev-val', item.spec.options[item.spec.correct]));
        card.appendChild(right);
      }

      if (item.spec.imgs && item.spec.imgs.length) {
        const imgs = el('div', 'rev-imgs');
        appendImgs(imgs, item.spec.imgs, 'small');
        card.appendChild(imgs);
      }
      if (item.spec.explain) card.appendChild(el('p', 'rev-exp', item.spec.explain));
      box.appendChild(card);
    });
  }

  // ------------------------------------------------------------
  //  События
  // ------------------------------------------------------------
  function bind() {
    $('#modes').addEventListener('click', (e) => {
      const b = e.target.closest('.mode');
      if (!b) return;
      state.mode = b.dataset.mode;
      renderMode();
      renderTickets();
      renderHomeBlocks();
    });

    $('#diffBtns').addEventListener('click', (e) => {
      const b = e.target.closest('.diff');
      if (!b || state.mode === 'terms') return;
      state.difficulty = b.dataset.diff;
      try { localStorage.setItem(DIFF_KEY, state.difficulty); } catch (err) { /* ignore */ }
      renderDifficulty();
      renderStartNote();
    });

    $('#ticketChips').addEventListener('click', (e) => {
      const bl = e.target.closest('[data-leak]');
      if (bl) {
        state.leakTicketId = bl.dataset.leak || null;
        renderTickets();
        renderLeakSection();
        renderStartNote();
        return;
      }
      const b = e.target.closest('[data-ticket]');
      if (!b) return;
      state.ticketId = b.dataset.ticket || null;
      renderTickets();
      renderStartNote();
    });

    $('#leakSectionChips').addEventListener('click', (e) => {
      const b = e.target.closest('[data-section]');
      if (!b) return;
      state.leakSection = b.dataset.section;
      renderLeakSection();
      renderStartNote();
    });

    $('#btnStart').addEventListener('click', () => {
      startSession(state.mode, state.mode === 'leak' ? state.leakTicketId : state.ticketId);
    });

    $('#btnStudy').addEventListener('click', () => {
      openStudy(state.leakTicketId ? findLeakTicket(state.leakTicketId) : randomLeakTicket(null));
    });
    $('#btnStudyBack').addEventListener('click', goHome);
    $('#btnStudyToggleAll').addEventListener('click', toggleAllStudy);
    $('#btnStudyTest').addEventListener('click', () => {
      if (state.study) startSession('leak', state.study.id);
    });

    $('#options').addEventListener('click', (e) => {
      const b = e.target.closest('.opt');
      if (!b || b.disabled) return;
      pickOption(Number(b.dataset.pos));
    });

    $('#btnNext').addEventListener('click', nextQuestion);

    $('#btnExit').addEventListener('click', () => {
      const s = state.session;
      const answered = s ? s.answers.filter(Boolean).length : 0;
      if (answered && !window.confirm('Выйти из теста? Ответы этой попытки не сохранятся.')) return;
      goHome();
    });

    $('#brandBtn').addEventListener('click', () => {
      if (state.session) goHome();
      else show(home);
    });

    $('#btnAgain').addEventListener('click', () => {
      if (state.mode === 'leak') state.leakTicketId = null;
      else state.ticketId = null;
      renderTickets();
      renderStartNote();
      startSession(state.mode, null);
    });

    $('#btnRetryWrong').addEventListener('click', () => {
      const s = state.session;
      if (!s) return;
      const wrong = s.items.filter((it, i) => !s.answers[i] || !s.answers[i].ok);
      if (!wrong.length) return;
      startSession(s.mode, s.ticket ? s.ticket.id : null, {
        specs: wrong.map(it => it.spec),
        retry: true,
        difficulty: s.difficulty,
      });
    });

    $('#btnHome').addEventListener('click', goHome);

    $('#btnRefBack').addEventListener('click', goHome);
    $('#btnGlossary').addEventListener('click', () => openRef('glossary'));
    $('#btnIp').addEventListener('click', () => openRef('ip'));
    $('#btnLeakGvs').addEventListener('click', () => openRef('leak-gvs'));
    $('#refTabs').addEventListener('click', (e) => {
      const b = e.target.closest('.tab');
      if (!b) return;
      setRefTab(b.dataset.tab);
    });
    $('#glossarySearch').addEventListener('input', (e) => renderGlossary(e.target.value));
    $('#leakGvsSearch').addEventListener('input', (e) => renderLeakGvs(e.target.value));
    $('#btnLeakGvsToggle').addEventListener('click', toggleLeakGvs);

    document.addEventListener('keydown', (e) => {
      if (!play.classList.contains('is-active') || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      const digit = '1234'.indexOf(key);
      const letter = ['а', 'б', 'в', 'г'].indexOf(key);
      const latin = 'abcd'.indexOf(key);
      if (digit >= 0) { pickOption(digit); e.preventDefault(); }
      else if (letter >= 0) { pickOption(letter); e.preventDefault(); }
      else if (latin >= 0) { pickOption(latin); e.preventDefault(); }
      else if (e.key === 'Enter') {
        const btn = $('#btnNext');
        if (!btn.disabled) { nextQuestion(); e.preventDefault(); }
      }
    });
  }

  // ------------------------------------------------------------
  //  Старт
  // ------------------------------------------------------------
  function init() {
    const total = Object.keys(Q).length;
    $('#dataInfo').textContent = total + ' вопросов · ' + LEAK_TOTAL + ' в слитых · ' + TERMS.length + ' терминов · ' + TICKETS.length + ' билетов';
    $('#refGlossNote').textContent = TERMS.length + ' ' + plural(TERMS.length, ['термин', 'термина', 'терминов']) + ' с определениями';
    $('#refLeakGvsNote').textContent = LEAK_GVS.length + ' ' + plural(LEAK_GVS.length, ['вопрос', 'вопроса', 'вопросов']) + ' ГВС из слитых билетов';
    $('#termsCount').textContent = TERMS_PER_SESSION + ' из ' + TERMS.length;
    $('#footInfo').textContent = total + ' ' + plural(total, ['вопрос', 'вопроса', 'вопросов'])
      + ' · ' + TERMS.length + ' ' + plural(TERMS.length, ['термин', 'термина', 'терминов'])
      + ' · ' + TICKETS.length + ' билетов'
      + ' · ' + LEAK_TICKETS.length + ' слитых ' + plural(LEAK_TICKETS.length, ['билет', 'билета', 'билетов'])
      + ' · 6 режимов';
    if (LEAK_TICKETS.length) {
      $('#leakCount').textContent = LEAK_TICKETS.length + ' ' + plural(LEAK_TICKETS.length, ['билет', 'билета', 'билетов']);
    } else {
      $('#modeLeak').hidden = true;
    }
    try {
      const d = localStorage.getItem(DIFF_KEY);
      if (d === 'easy' || d === 'hard') state.difficulty = d;
    } catch (e) { /* ignore */ }
    initTheme();
    renderMode();
    renderTickets();
    renderHomeBlocks();
    renderStats();
    renderGlossary('');
    bind();
    show(home);
  }

  init();
})();
