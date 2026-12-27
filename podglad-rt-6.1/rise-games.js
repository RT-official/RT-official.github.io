/* ============================================================
   RT — sekcja „Gry” (rise-games.js), agent 1, planowana v3.46.8
   * Zakładka „Gry” w dolnym pasku (div#rise-games-tab z bundla).
   * Lista gier, rekordy w pamięci telefonu, ekran gry z „Wróć”.
   * Wszystko działa bez internetu, bez zasobów z sieci.
   * Gry rejestrują się przez kolejkę (kolejność ładowania plików
     nie ma znaczenia):
       (window.RISE_GAMES_QUEUE = window.RISE_GAMES_QUEUE || []).push({
         id, name, icon, desc, color, author,
         lowerIsBetter?, formatScore?(n),
         start(host, ctx) -> { destroy() }
       });
     ctx = { reportScore(n, sub?) -> {best,isRecord}, best(sub?), exit(),
             toast(text), vibrate(ms) }
   Wbudowane gry: 2048, Wąż, Saper. Paczka agenta 2: rise-games-pack2.js.
   ============================================================ */
(function () {
  'use strict';
  if (window.RISE_GAMES) return;

  var LS_BEST = 'rt-games-best-v1';
  var LS_LAST = 'rt-games-last-v1';
  var games = [], byId = {};
  var root = null, current = null, toastTimer = null;

  /* ---------- narzędzia ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function readJSON(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function fmtTime(sec) { sec = Math.max(0, Math.round(sec)); var m = Math.floor(sec / 60), s = sec % 60; return m + ':' + (s < 10 ? '0' : '') + s; }

  function bestKey(id, sub) { return sub ? id + ':' + sub : id; }
  function getBest(id, sub) { var b = readJSON(LS_BEST, {}); var v = b[bestKey(id, sub)]; return typeof v === 'number' ? v : null; }
  function report(game, n, sub) {
    n = Number(n); if (!isFinite(n)) return { best: getBest(game.id, sub), isRecord: false };
    var b = readJSON(LS_BEST, {}), k = bestKey(game.id, sub), old = b[k];
    var better = typeof old !== 'number' || (game.lowerIsBetter ? n < old : n > old);
    if (better && (game.lowerIsBetter || n > 0)) { b[k] = n; writeJSON(LS_BEST, b); return { best: n, isRecord: typeof old === 'number' || n > 0 }; }
    return { best: typeof old === 'number' ? old : null, isRecord: false };
  }
  function fmtScore(game, n) {
    if (n == null) return '—';
    if (typeof game.formatScore === 'function') { try { return game.formatScore(n); } catch (e) {} }
    return String(n);
  }

  /* ---------- styl (tylko klasy .rtg-) ---------- */
  var CSS = [
    '.rtg-root{height:100%;width:100%;display:flex;flex-direction:column;background:transparent;color:var(--text-primary,#1b2333);font-family:inherit;overflow:hidden;-webkit-user-select:none;user-select:none}',
    '.rtg-list{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:18px 16px 96px}',
    '.rtg-h{display:flex;align-items:flex-end;justify-content:space-between;margin:4px 2px 4px}',
    '.rtg-h h2{margin:0;font-size:1.5rem;font-weight:800;letter-spacing:-.01em}',
    '.rtg-sub{margin:0 2px 16px;font-size:.8rem;color:var(--text-muted,#6b7385)}',
    '.rtg-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}',
    '.rtg-card{position:relative;display:flex;flex-direction:column;align-items:flex-start;text-align:left;gap:6px;padding:14px;border-radius:18px;border:1px solid var(--border-subtle,#e4e7ee);background:var(--bg-surface,#fff);color:inherit;cursor:pointer;min-height:132px;box-shadow:0 1px 2px rgba(15,23,42,.04);transition:transform .12s ease,box-shadow .12s ease;font:inherit}',
    '.rtg-card:active{transform:scale(.97)}',
    '.rtg-ico{width:46px;height:46px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:1.6rem;color:#fff;margin-bottom:2px}',
    '.rtg-ico svg{width:26px;height:26px}',
    '.rtg-name{font-weight:800;font-size:.95rem;line-height:1.2}',
    '.rtg-desc{font-size:.72rem;color:var(--text-muted,#6b7385);line-height:1.35}',
    '.rtg-best{margin-top:auto;font-size:.7rem;font-weight:700;color:#a87300;background:#fff4d1;border-radius:999px;padding:3px 8px}',
    '.rtg-new{position:absolute;top:10px;right:10px;font-size:.6rem;font-weight:800;color:#fff;background:#ef4444;border-radius:999px;padding:2px 6px}',
    '.rtg-new.own{background-color:#7c3aed}',
    '.rtg-card.pin{border:2px dashed #f5c518;background-color:#fffbea}',
    '.rtg-foot{margin:18px 2px 0;font-size:.7rem;color:var(--text-muted,#6b7385);text-align:center}',
    '.rtg-bar{display:flex;align-items:center;gap:10px;padding:10px 12px;border-bottom:1px solid var(--border-subtle,#e4e7ee);background:var(--bg-surface,#fff);flex-shrink:0}',
    '.rtg-back{width:38px;height:38px;border-radius:12px;border:1px solid var(--border-subtle,#e4e7ee);background:transparent;color:inherit;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}',
    '.rtg-back svg{width:22px;height:22px}',
    '.rtg-title{flex:1;min-width:0;font-weight:800;font-size:1rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.rtg-rec{font-size:.72rem;font-weight:700;color:#a87300;background:#fff4d1;border-radius:999px;padding:4px 10px;white-space:nowrap}',
    '.rtg-host{flex:1;position:relative;overflow:hidden;min-height:0}',
    '.rtg-toast{position:absolute;left:50%;bottom:90px;transform:translateX(-50%);background:rgba(17,24,39,.92);color:#fff;font-size:.8rem;font-weight:600;padding:9px 14px;border-radius:12px;pointer-events:none;opacity:0;transition:opacity .2s;z-index:5;max-width:86%;text-align:center}',
    '.rtg-toast.on{opacity:1}',
    '.rtg-err{padding:24px;text-align:center;color:var(--text-muted,#6b7385);font-size:.85rem}',
    /* wspólne elementy gier */
    '.rtg-root .rtg-btn{border:none;border-radius:12px;padding:10px 16px;font-weight:800;font-size:.85rem;cursor:pointer;background:#f5c518;color:#241a08;font-family:inherit}',
    /* motyw RT wyłącza background-image (!important) w .phone-container — tylko jednolite kolory */
    '.rtg-root .rgp-15 button{background-color:#f5c518}',
    '.rtg-root .rtg-btn.ghost{background:transparent;border:1px solid var(--border-subtle,#e4e7ee);color:inherit}',
    '.rtg-root .rtg-btn.on{background:#241a08;color:#ffd766}',
    '.rtg-stats{display:flex;gap:8px;justify-content:center;padding:12px 12px 4px;flex-wrap:wrap}',
    '.rtg-stat{min-width:76px;background:var(--bg-surface,#fff);border:1px solid var(--border-subtle,#e4e7ee);border-radius:12px;padding:6px 10px;text-align:center}',
    '.rtg-stat b{display:block;font-size:1.05rem}',
    '.rtg-stat span{font-size:.62rem;font-weight:700;color:var(--text-muted,#6b7385);text-transform:uppercase;letter-spacing:.04em}',
    '.rtg-over{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(255,255,255,.82);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);z-index:4;text-align:center;padding:20px}',
    '.rtg-over h3{margin:0;font-size:1.5rem;font-weight:900;color:#1b2333}',
    '.rtg-over p{margin:0;font-size:.9rem;color:#4b5563}',
    '.rtg-row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;padding:8px 12px}',
    /* 2048 */
    '.rtg-2048 .b{position:relative;margin:10px auto 0;background:#bbada0;border-radius:14px;padding:8px;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;touch-action:none}',
    '.rtg-2048 .c{border-radius:8px;background:rgba(238,228,218,.35);display:flex;align-items:center;justify-content:center;font-weight:900;color:#776e65;aspect-ratio:1/1}',
    '.rtg-2048 .c.p{animation:rtgPop .14s ease}',
    '@keyframes rtgPop{0%{transform:scale(.6)}100%{transform:scale(1)}}',
    /* wąż */
    '.rtg-snake canvas{display:block;margin:8px auto 0;border-radius:14px;background:#0f172a;touch-action:none}',
    '.rtg-pad{display:grid;grid-template-columns:repeat(3,56px);grid-template-rows:repeat(2,48px);gap:6px;justify-content:center;margin:10px auto 0}',
    '.rtg-pad button{border:1px solid var(--border-subtle,#e4e7ee);background:var(--bg-surface,#fff);border-radius:12px;font-size:1.1rem;color:inherit;cursor:pointer;touch-action:manipulation}',
    /* saper */
    '.rtg-mines .b{margin:8px auto 0;display:grid;gap:3px;touch-action:manipulation}',
    '.rtg-mines .c{border-radius:6px;background:#cbd5e1;display:flex;align-items:center;justify-content:center;font-weight:900;cursor:pointer;aspect-ratio:1/1;font-size:.95rem;box-shadow:inset 0 -2px 0 rgba(0,0,0,.12)}',
    '.rtg-mines .c.o{background:#f1f5f9;box-shadow:none}',
    '.rtg-mines .c.x{background:#fecaca}'
  ].join('\n');
  function ensureCSS() {
    if (document.getElementById('rtg-style')) return;
    var s = document.createElement('style'); s.id = 'rtg-style'; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  /* ---------- rejestr ---------- */
  function register(g) {
    try {
      if (!g || typeof g !== 'object' || !g.id || typeof g.start !== 'function') return false;
      g.id = String(g.id).replace(/[^a-z0-9_-]/gi, '').toLowerCase();
      if (!g.id || byId[g.id]) return false;
      g.name = g.name || g.id;
      games.push(g); byId[g.id] = g;
      if (root && !current) paintList();
      return true;
    } catch (e) { return false; }
  }
  function unregister(id) {
    id = String(id || '').toLowerCase();
    if (!byId[id]) return false;
    if (current && current.id === id) closeGame();
    delete byId[id];
    for (var i = games.length - 1; i >= 0; i--) if (games[i].id === id) games.splice(i, 1);
    if (root && !current) paintList();
    return true;
  }
  function refresh() { if (root && !current) paintList(); }
  function ordered() {
    var pin = [], base = [], own = [];
    games.forEach(function (g) { (g.pin ? pin : g.user ? own : base).push(g); });
    return pin.concat(own, base);
  }

  /* ikony kreskowe dla wbudowanych gier (emoji wyglądają różnie na różnych telefonach) */
  function isvg(b) { return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + b + '</svg>'; }
  var ICON_SVG = {
    '2048': isvg('<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.8"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="1.8"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="1.8"/><rect x="13" y="13" width="7.5" height="7.5" rx="1.8" fill="currentColor"/>'),
    snake: isvg('<path d="M4 17.5h9.5a3 3 0 0 0 0-6h-3a3 3 0 0 1 0-6H19"/><circle cx="19.6" cy="5.5" r=".6" fill="currentColor"/>'),
    mines: isvg('<circle cx="11.5" cy="13" r="6"/><path d="M15.8 8.7 18 6.5M19.5 3.5v1.6M21.5 6h-1.6M20.7 4.3l-1.1 1.1"/><path d="M9 11.2a2.6 2.6 0 0 1 2-1.6"/>')
  };

  /* ---------- lista gier ---------- */
  function paintList() {
    if (!root) return;
    var seen = readJSON(LS_LAST, {});
    var html = '<div class="rtg-list"><div class="rtg-h"><h2>Gry</h2></div>' +
      '<p class="rtg-sub">Działają bez internetu. Rekordy zostają w telefonie.</p><div class="rtg-grid">';
    ordered().forEach(function (g) {
      var best = getBest(g.id);
      html += '<button class="rtg-card' + (g.pin ? ' pin' : '') + '" data-g="' + esc(g.id) + '">' +
        (g.user ? '<span class="rtg-new own">TWOJA</span>' : (g.pin || seen[g.id]) ? '' : '<span class="rtg-new">NOWA</span>') +
        '<span class="rtg-ico" style="background:' + esc(g.color || '#f2b705') + '">' + (ICON_SVG[g.id] || esc(g.icon || '🎮')) + '</span>' +
        '<span class="rtg-name">' + esc(g.name) + '</span>' +
        '<span class="rtg-desc">' + esc(g.desc || '') + '</span>' +
        (best != null ? '<span class="rtg-best">Rekord: ' + esc(fmtScore(g, best)) + '</span>' : '') +
        '</button>';
    });
    var cnt = games.filter(function (g) { return !g.pin; }).length;
    html += '</div><p class="rtg-foot">' + cnt + ' ' + (cnt === 1 ? 'gra' : (cnt % 10 >= 2 && cnt % 10 <= 4 && (cnt % 100 < 10 || cnt % 100 >= 20) ? 'gry' : 'gier')) + ' · RT Gry</p></div>';
    root.innerHTML = '';
    var wrap = el('div', 'rtg-root', html);
    root.appendChild(wrap);
    wrap.addEventListener('click', function (e) {
      var c = e.target.closest && e.target.closest('[data-g]');
      if (c) openGame(c.getAttribute('data-g'));
    });
  }

  /* ---------- ekran gry ---------- */
  var BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>';

  function closeGame() {
    if (current) {
      try { current.inst && current.inst.destroy && current.inst.destroy(); } catch (e) {}
      current = null;
    }
  }

  function openGame(id) {
    var g = byId[id]; if (!g || !root) return;
    closeGame();
    var seen = readJSON(LS_LAST, {}); seen[id] = Date.now(); writeJSON(LS_LAST, seen);
    root.innerHTML = '';
    var wrap = el('div', 'rtg-root');
    var bar = el('div', 'rtg-bar',
      '<button class="rtg-back" aria-label="Wróć do listy gier" title="Wróć">' + BACK + '</button>' +
      '<div class="rtg-title">' + esc(g.name) + '</div>' +
      '<div class="rtg-rec"></div>');
    var host = el('div', 'rtg-host');
    var toast = el('div', 'rtg-toast');
    wrap.appendChild(bar); wrap.appendChild(host); wrap.appendChild(toast);
    root.appendChild(wrap);
    var recEl = bar.querySelector('.rtg-rec');
    function paintRec() { var b = getBest(g.id); recEl.textContent = 'Rekord: ' + fmtScore(g, b); recEl.style.display = b == null ? 'none' : ''; }
    paintRec();

    var ctx = {
      reportScore: function (n, sub) { var r = report(g, n, sub); paintRec(); return r; },
      best: function (sub) { return getBest(g.id, sub); },
      exit: function () { closeGame(); paintList(); },
      toast: function (t) {
        toast.textContent = String(t || ''); toast.classList.add('on');
        clearTimeout(toastTimer); toastTimer = setTimeout(function () { toast.classList.remove('on'); }, 1800);
      },
      vibrate: function (ms) { try { navigator.vibrate && navigator.vibrate(ms || 20); } catch (e) {} },
      formatTime: fmtTime
    };
    bar.querySelector('.rtg-back').addEventListener('click', ctx.exit);
    current = { id: id, inst: null, host: host };
    try {
      current.inst = g.start(host, ctx) || null;
    } catch (e) {
      host.innerHTML = '<div class="rtg-err">Nie udało się uruchomić gry.<br><small>' + esc(e && e.message) + '</small></div>';
    }
  }

  /* ---------- montowanie w zakładce ---------- */
  function mount(node) {
    if (!node || node.getAttribute('data-mount')) return;
    node.setAttribute('data-mount', 'games');
    ensureCSS();
    closeGame();
    root = node;
    paintList();
  }

  // Zakładka znika z DOM po przejściu do innej — wtedy zatrzymujemy grę.
  function watch() {
    var n = document.getElementById('rise-games-tab');
    if (n && !n.getAttribute('data-mount')) mount(n);
    if (root && !root.isConnected) { closeGame(); root = null; }
  }

  // Ikona zakładki w stylu reszty paska (rise-redesign zna tylko swoje etykiety)
  var PAD_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M7.2 7.4h9.6a4.2 4.2 0 0 1 4.1 3.4l.9 4.8a2.6 2.6 0 0 1-4.5 2.2l-2-2.2H8.7l-2 2.2a2.6 2.6 0 0 1-4.5-2.2l.9-4.8a4.2 4.2 0 0 1 4.1-3.4Z"/>' +
    '<path d="M7.8 10.4v3M6.3 11.9h3"/><circle cx="15.6" cy="11" r=".9"/><circle cx="17.4" cy="12.9" r=".9"/></svg>';
  function patchTab() {
    var items = document.querySelectorAll('.tab-bar .rtg-tabbtn');
    for (var i = 0; i < items.length; i++) {
      var ic = items[i].querySelector('.tab-icon');
      if (ic && !ic.querySelector('svg')) ic.innerHTML = PAD_ICON;
    }
  }

  function tick() { try { watch(); patchTab(); } catch (e) {} }
  function start() {
    try { new MutationObserver(tick).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    setInterval(tick, 1500);
    tick();
  }

  /* ---------- API + kolejka ---------- */
  window.RISE_GAMES = { version: '1.1.0', register: register, unregister: unregister, refresh: refresh, mount: mount, list: function () { return games.slice(); }, open: openGame };
  var q = window.RISE_GAMES_QUEUE;
  window.RISE_GAMES_QUEUE = { push: function () { for (var i = 0; i < arguments.length; i++) register(adapt(arguments[i])); return games.length; } };

  /* Zgodność z API agenta 2: RiseGames.register({id, name, emoji, desc, mount(host, api)}).
     mount może zwrócić funkcję sprzątającą albo obiekt z destroy()/unmount(). */
  function adapt(g) {
    if (!g || typeof g !== 'object') return g;
    if (typeof g.start === 'function') return g;
    if (typeof g.mount !== 'function') return g;
    return {
      id: g.id, name: g.name || g.title, icon: g.icon || g.emoji, desc: g.desc || g.description || '',
      color: g.color, author: g.author || 'agent-2', lowerIsBetter: g.lowerIsBetter, formatScore: g.formatScore,
      start: function (host, ctx) {
        var r = g.mount(host, ctx);
        return { destroy: function () {
          try {
            if (typeof r === 'function') r();
            else if (r && typeof r.destroy === 'function') r.destroy();
            else if (r && typeof r.unmount === 'function') r.unmount();
            else if (typeof g.unmount === 'function') g.unmount(host);
          } catch (e) {}
        } };
      }
    };
  }
  var rgQ = window.RiseGames && window.RiseGames._queue;
  if (!window.RiseGames || !window.RiseGames.__agent2hub) {
    window.RiseGames = { register: function (g) { return register(adapt(g)); }, list: window.RISE_GAMES.list, open: openGame };
  }

  /* ============================================================
     GRA 1: 2048
     ============================================================ */
  register({
    id: '2048', name: '2048', icon: '🔢', color: '#f59e0b', author: 'agent-1',
    desc: 'Przesuwaj kafelki i łącz te same liczby.',
    start: function (host, ctx) {
      var N = 4, grid, score, over, won, keepGoing;
      var COLORS = { 2: ['#eee4da', '#776e65'], 4: ['#ede0c8', '#776e65'], 8: ['#f2b179', '#fff'], 16: ['#f59563', '#fff'], 32: ['#f67c5f', '#fff'],
        64: ['#f65e3b', '#fff'], 128: ['#edcf72', '#fff'], 256: ['#edcc61', '#fff'], 512: ['#edc850', '#fff'], 1024: ['#edc53f', '#fff'], 2048: ['#edc22e', '#fff'] };
      var box = el('div', 'rtg-2048',
        '<div class="rtg-stats"><div class="rtg-stat"><span>Wynik</span><b data-s>0</b></div><div class="rtg-stat"><span>Rekord</span><b data-b>0</b></div></div>' +
        '<div class="b"></div><div class="rtg-row"><button class="rtg-btn ghost" data-new>Nowa gra</button></div>');
      host.appendChild(box);
      var board = box.querySelector('.b'), sEl = box.querySelector('[data-s]'), bEl = box.querySelector('[data-b]');
      function size() {
        var w = Math.min(host.clientWidth - 24, host.clientHeight - 150, 440);
        board.style.width = Math.max(220, w) + 'px';
      }
      function empty() { var r = []; for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) if (!grid[y][x]) r.push([y, x]); return r; }
      function add() { var e = empty(); if (!e.length) return null; var p = e[Math.floor(Math.random() * e.length)]; grid[p[0]][p[1]] = Math.random() < 0.9 ? 2 : 4; return p; }
      function canMove() {
        if (empty().length) return true;
        for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
          if (x < N - 1 && grid[y][x] === grid[y][x + 1]) return true;
          if (y < N - 1 && grid[y][x] === grid[y + 1][x]) return true;
        }
        return false;
      }
      function paint(newP) {
        var cw = (parseFloat(board.style.width) - 16 - 24) / 4;
        var h = '';
        for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
          var v = grid[y][x], c = COLORS[v] || ['#3c3a32', '#fff'];
          var fs = v >= 1024 ? 0.3 : v >= 128 ? 0.36 : 0.44;
          h += '<div class="c' + (newP && newP[0] === y && newP[1] === x ? ' p' : '') + '" style="' +
            (v ? 'background:' + c[0] + ';color:' + c[1] + ';' : '') + 'font-size:' + Math.round(cw * fs) + 'px">' + (v || '') + '</div>';
        }
        board.innerHTML = h;
        sEl.textContent = score;
        bEl.textContent = Math.max(score, ctx.best() || 0);
      }
      function overlay(title, text, buttons) {
        var o = el('div', 'rtg-over', '<h3>' + title + '</h3><p>' + text + '</p><div class="rtg-row">' + buttons + '</div>');
        board.appendChild(o);
        o.addEventListener('click', function (e) {
          var t = e.target.getAttribute && e.target.getAttribute('data-a');
          if (t === 'new') reset();
          if (t === 'keep') { keepGoing = true; o.remove(); }
        });
      }
      function move(dir) { // 0 lewo, 1 prawo, 2 góra, 3 dół
        if (over) return;
        var moved = false, gained = 0;
        for (var i = 0; i < N; i++) {
          var line = [];
          for (var j = 0; j < N; j++) {
            var y = dir < 2 ? i : (dir === 2 ? j : N - 1 - j);
            var x = dir < 2 ? (dir === 0 ? j : N - 1 - j) : i;
            line.push(grid[y][x]);
          }
          var vals = line.filter(Boolean), out = [];
          for (var k = 0; k < vals.length; k++) {
            if (vals[k] === vals[k + 1]) { out.push(vals[k] * 2); gained += vals[k] * 2; k++; }
            else out.push(vals[k]);
          }
          while (out.length < N) out.push(0);
          for (var m = 0; m < N; m++) {
            var yy = dir < 2 ? i : (dir === 2 ? m : N - 1 - m);
            var xx = dir < 2 ? (dir === 0 ? m : N - 1 - m) : i;
            if (grid[yy][xx] !== out[m]) moved = true;
            grid[yy][xx] = out[m];
          }
        }
        if (!moved) return;
        score += gained;
        var p = add();
        paint(p);
        ctx.reportScore(score);
        if (!won && !keepGoing && grid.some(function (row) { return row.indexOf(2048) >= 0; })) {
          won = true; ctx.vibrate(60);
          overlay('2048! 🎉', 'Wygrałeś. Grasz dalej?', '<button class="rtg-btn" data-a="keep">Graj dalej</button><button class="rtg-btn ghost" data-a="new">Nowa gra</button>');
        } else if (!canMove()) {
          over = true; ctx.vibrate(80);
          var rec = ctx.best() === score && score > 0;
          overlay('Koniec gry', 'Wynik: <b>' + score + '</b>' + (rec ? ' · nowy rekord! 🏆' : ''), '<button class="rtg-btn" data-a="new">Zagraj jeszcze raz</button>');
        }
      }
      function reset() {
        grid = []; for (var y = 0; y < N; y++) grid.push([0, 0, 0, 0]);
        score = 0; over = false; won = false; keepGoing = false;
        add(); add(); size(); paint();
      }
      // sterowanie: przesunięcie palcem + strzałki
      var sx = 0, sy = 0, st = false;
      function ts(e) { var t = e.touches ? e.touches[0] : e; sx = t.clientX; sy = t.clientY; st = true; }
      function te(e) {
        if (!st) return; st = false;
        var t = e.changedTouches ? e.changedTouches[0] : e;
        var dx = t.clientX - sx, dy = t.clientY - sy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
        if (Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 0 : 1); else move(dy < 0 ? 2 : 3);
      }
      function tm(e) { if (st && e.cancelable) e.preventDefault(); }
      function kd(e) {
        var k = { ArrowLeft: 0, ArrowRight: 1, ArrowUp: 2, ArrowDown: 3 }[e.key];
        if (k != null) { e.preventDefault(); move(k); }
      }
      board.addEventListener('touchstart', ts, { passive: true });
      board.addEventListener('touchmove', tm, { passive: false });
      board.addEventListener('touchend', te);
      board.addEventListener('mousedown', ts);
      window.addEventListener('mouseup', te);
      window.addEventListener('keydown', kd);
      window.addEventListener('resize', size);
      box.querySelector('[data-new]').addEventListener('click', reset);
      reset();
      return {
        destroy: function () {
          window.removeEventListener('mouseup', te);
          window.removeEventListener('keydown', kd);
          window.removeEventListener('resize', size);
        }
      };
    }
  });

  /* ============================================================
     GRA 2: WĄŻ
     ============================================================ */
  register({
    id: 'snake', name: 'Wąż', icon: '🐍', color: '#16a34a', author: 'agent-1',
    desc: 'Zbieraj jabłka, rośnij i nie uderz w siebie.',
    start: function (host, ctx) {
      var C = 18, cell, snake, dir, nextDir, food, score, timer = null, running = false, dead = false, speed;
      var box = el('div', 'rtg-snake',
        '<div class="rtg-stats"><div class="rtg-stat"><span>Jabłka</span><b data-s>0</b></div><div class="rtg-stat"><span>Rekord</span><b data-b>0</b></div></div>' +
        '<div style="position:relative"><canvas></canvas><div data-ov></div></div>' +
        '<div class="rtg-pad"><span></span><button data-d="up" aria-label="Góra">▲</button><span></span>' +
        '<button data-d="left" aria-label="Lewo">◀</button><button data-d="down" aria-label="Dół">▼</button><button data-d="right" aria-label="Prawo">▶</button></div>');
      host.appendChild(box);
      var cv = box.querySelector('canvas'), g2 = cv.getContext('2d'), ov = box.querySelector('[data-ov]');
      var sEl = box.querySelector('[data-s]'), bEl = box.querySelector('[data-b]');
      var DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
      function size() {
        var w = Math.min(host.clientWidth - 24, host.clientHeight - 210, 440);
        cell = Math.max(12, Math.floor(Math.max(216, w) / C));
        var px = cell * C, dpr = window.devicePixelRatio || 1;
        cv.style.width = px + 'px'; cv.style.height = px + 'px';
        cv.width = px * dpr; cv.height = px * dpr; g2.setTransform(dpr, 0, 0, dpr, 0, 0);
        ov.style.cssText = 'position:absolute;left:50%;top:8px;transform:translateX(-50%);width:' + px + 'px;height:' + px + 'px;border-radius:14px;overflow:hidden';
        draw();
      }
      function placeFood() {
        var free = [];
        for (var y = 0; y < C; y++) for (var x = 0; x < C; x++) if (!snake.some(function (p) { return p[0] === x && p[1] === y; })) free.push([x, y]);
        food = free[Math.floor(Math.random() * free.length)] || null;
      }
      function draw() {
        if (!snake) return;
        var px = cell * C;
        g2.fillStyle = '#0f172a'; g2.fillRect(0, 0, px, px);
        g2.fillStyle = 'rgba(255,255,255,.035)';
        for (var y = 0; y < C; y++) for (var x = (y % 2); x < C; x += 2) g2.fillRect(x * cell, y * cell, cell, cell);
        if (food) {
          g2.fillStyle = '#ef4444'; g2.beginPath();
          g2.arc(food[0] * cell + cell / 2, food[1] * cell + cell / 2, cell * 0.38, 0, Math.PI * 2); g2.fill();
          g2.fillStyle = '#22c55e'; g2.fillRect(food[0] * cell + cell / 2, food[1] * cell + cell * 0.08, cell * 0.12, cell * 0.2);
        }
        snake.forEach(function (p, i) {
          g2.fillStyle = i === 0 ? '#facc15' : (i % 2 ? '#22c55e' : '#16a34a');
          var r = Math.max(2, cell * 0.25), x0 = p[0] * cell + 1, y0 = p[1] * cell + 1, s = cell - 2;
          g2.beginPath();
          if (g2.roundRect) g2.roundRect(x0, y0, s, s, r); else g2.rect(x0, y0, s, s);
          g2.fill();
        });
      }
      function overlay(html) { ov.innerHTML = html ? '<div class="rtg-over">' + html + '</div>' : ''; }
      function stop() { running = false; clearTimeout(timer); timer = null; }
      function loop() {
        if (!running) return;
        step();
        if (running) timer = setTimeout(loop, speed);
      }
      function step() {
        dir = nextDir;
        var h = [snake[0][0] + dir[0], snake[0][1] + dir[1]];
        var eat = food && h[0] === food[0] && h[1] === food[1];
        var body = eat ? snake : snake.slice(0, -1);
        if (h[0] < 0 || h[1] < 0 || h[0] >= C || h[1] >= C || body.some(function (p) { return p[0] === h[0] && p[1] === h[1]; })) {
          stop(); dead = true; ctx.vibrate(120);
          var rec = ctx.best() === score && score > 0;
          overlay('<h3>Koniec gry</h3><p>Jabłka: <b>' + score + '</b>' + (rec ? ' · nowy rekord! 🏆' : '') + '</p><button class="rtg-btn" data-a="go">Zagraj jeszcze raz</button>');
          draw(); return;
        }
        snake.unshift(h);
        if (eat) {
          score++; ctx.vibrate(15); ctx.reportScore(score);
          speed = Math.max(70, 150 - score * 3);
          placeFood();
          if (!food) { stop(); overlay('<h3>Mistrz! 🏆</h3><p>Zapełniłeś całą planszę.</p><button class="rtg-btn" data-a="go">Jeszcze raz</button>'); }
        } else snake.pop();
        sEl.textContent = score; bEl.textContent = Math.max(score, ctx.best() || 0);
        draw();
      }
      function reset() {
        var m = Math.floor(C / 2);
        snake = [[m, m], [m - 1, m], [m - 2, m]]; dir = DIRS.right; nextDir = dir;
        score = 0; dead = false; speed = 150; placeFood();
        sEl.textContent = 0; bEl.textContent = ctx.best() || 0;
        draw();
      }
      function go() { if (dead) reset(); overlay(''); if (!running) { running = true; loop(); } }
      function turn(name) {
        var d = DIRS[name]; if (!d) return;
        if (d[0] === -dir[0] && d[1] === -dir[1]) return; // bez zawracania w miejscu
        nextDir = d;
        if (!running && !dead) go();
      }
      function pauseOv() { if (running) { stop(); overlay('<h3>Pauza</h3><button class="rtg-btn" data-a="go">Graj dalej</button>'); } }
      ov.addEventListener('click', function (e) { if (e.target.getAttribute && e.target.getAttribute('data-a') === 'go') go(); });
      box.querySelector('.rtg-pad').addEventListener('click', function (e) { var d = e.target.getAttribute && e.target.getAttribute('data-d'); if (d) turn(d); });
      var sx = 0, sy = 0, st = false;
      function ts(e) { var t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = true; }
      function tm(e) {
        if (!st) return; if (e.cancelable) e.preventDefault();
        var t = e.touches[0], dx = t.clientX - sx, dy = t.clientY - sy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
        turn(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'));
        sx = t.clientX; sy = t.clientY;
      }
      function te() { st = false; }
      function kd(e) {
        var k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' }[e.key];
        if (k) { e.preventDefault(); turn(k); }
        if (e.key === ' ') { e.preventDefault(); running ? pauseOv() : go(); }
      }
      function vis() { if (document.hidden) pauseOv(); }
      ov.addEventListener('touchstart', ts, { passive: true });
      ov.addEventListener('touchmove', tm, { passive: false });
      ov.addEventListener('touchend', te);
      window.addEventListener('keydown', kd);
      window.addEventListener('resize', size);
      document.addEventListener('visibilitychange', vis);
      reset(); size();
      overlay('<h3>Wąż</h3><p>Przesuwaj palcem po planszy albo używaj strzałek.</p><button class="rtg-btn" data-a="go">Start</button>');
      return {
        destroy: function () {
          stop();
          window.removeEventListener('keydown', kd);
          window.removeEventListener('resize', size);
          document.removeEventListener('visibilitychange', vis);
        }
      };
    }
  });

  /* ============================================================
     GRA 3: SAPER
     ============================================================ */
  var LEVELS = { easy: { w: 9, h: 9, m: 10, n: 'Łatwy' }, mid: { w: 10, h: 13, m: 22, n: 'Średni' }, hard: { w: 12, h: 16, m: 40, n: 'Trudny' } };
  register({
    id: 'mines', name: 'Saper', icon: '💣', color: '#64748b', author: 'agent-1',
    desc: 'Odkryj pola, omijając miny. Liczby podpowiadają.',
    lowerIsBetter: true, formatScore: fmtTime,
    start: function (host, ctx) {
      var lvl = 'easy', L, cells, opened, flags, started, done, t0, tick = null, flagMode = false, lp = null, lpFired = false;
      var NUMC = ['', '#2563eb', '#16a34a', '#dc2626', '#7c3aed', '#b45309', '#0891b2', '#111827', '#6b7280'];
      var box = el('div', 'rtg-mines',
        '<div class="rtg-row" data-lv></div>' +
        '<div class="rtg-stats" style="padding-top:2px"><div class="rtg-stat"><span>Miny</span><b data-m>0</b></div><div class="rtg-stat"><span>Czas</span><b data-t>0:00</b></div><div class="rtg-stat"><span>Rekord</span><b data-b>—</b></div></div>' +
        '<div style="position:relative"><div class="b"></div><div data-ov></div></div>' +
        '<div class="rtg-row"><button class="rtg-btn ghost" data-flag>🚩 Tryb flag: wył.</button><button class="rtg-btn ghost" data-new>Nowa gra</button></div>' +
        '<p style="text-align:center;font-size:.7rem;color:var(--text-muted,#6b7385);margin:2px 12px">Przytrzymaj pole, żeby postawić flagę.</p>');
      host.appendChild(box);
      var board = box.querySelector('.b'), ov = box.querySelector('[data-ov]');
      var mEl = box.querySelector('[data-m]'), tEl = box.querySelector('[data-t]'), bEl = box.querySelector('[data-b]');
      var flagBtn = box.querySelector('[data-flag]'), lvBox = box.querySelector('[data-lv]');
      function paintLevels() {
        lvBox.innerHTML = Object.keys(LEVELS).map(function (k) {
          return '<button class="rtg-btn ' + (k === lvl ? 'on' : 'ghost') + '" data-l="' + k + '">' + LEVELS[k].n + '</button>';
        }).join('');
      }
      function idx(x, y) { return y * L.w + x; }
      function around(i) {
        var x = i % L.w, y = Math.floor(i / L.w), r = [];
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          var nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < L.w && ny < L.h) r.push(idx(nx, ny));
        }
        return r;
      }
      function size() {
        var maxW = Math.min(host.clientWidth - 20, 460), maxH = host.clientHeight - 230;
        var c = Math.floor(Math.min((maxW - (L.w - 1) * 3) / L.w, (maxH - (L.h - 1) * 3) / L.h));
        c = Math.max(22, Math.min(c, 44));
        board.style.gridTemplateColumns = 'repeat(' + L.w + ',' + c + 'px)';
        board.style.width = (c * L.w + 3 * (L.w - 1)) + 'px';
        board.style.fontSize = Math.round(c * 0.5) + 'px';
      }
      function reset() {
        L = LEVELS[lvl]; cells = []; opened = {}; flags = {}; started = false; done = false;
        clearInterval(tick); tick = null; tEl.textContent = '0:00';
        for (var i = 0; i < L.w * L.h; i++) cells.push({ mine: false, n: 0 });
        var b = ctx.best(lvl); bEl.textContent = b == null ? '—' : fmtTime(b);
        ov.innerHTML = ''; paintLevels(); size(); paint();
      }
      function plant(safe) {
        var forbid = {}; forbid[safe] = 1; around(safe).forEach(function (j) { forbid[j] = 1; });
        var pool = []; for (var i = 0; i < cells.length; i++) if (!forbid[i]) pool.push(i);
        for (var k = 0; k < L.m && pool.length; k++) { var p = Math.floor(Math.random() * pool.length); cells[pool[p]].mine = true; pool.splice(p, 1); }
        cells.forEach(function (c, i) { c.n = around(i).filter(function (j) { return cells[j].mine; }).length; });
        started = true; t0 = Date.now();
        tick = setInterval(function () { tEl.textContent = fmtTime((Date.now() - t0) / 1000); }, 500);
      }
      function paint(boom) {
        var h = '';
        for (var i = 0; i < cells.length; i++) {
          var c = cells[i], cls = 'c', txt = '', sty = '';
          if (opened[i]) {
            cls += ' o';
            if (c.mine) { cls += ' x'; txt = '💣'; }
            else if (c.n) { txt = c.n; sty = 'color:' + NUMC[c.n]; }
          } else if (flags[i]) txt = '🚩';
          else if (done && c.mine) txt = '💣';
          if (boom === i) cls += ' x';
          h += '<div class="' + cls + '" data-i="' + i + '" style="' + sty + '">' + txt + '</div>';
        }
        board.innerHTML = h;
        mEl.textContent = L.m - Object.keys(flags).length;
      }
      function openCell(i) {
        if (done || opened[i] || flags[i]) return;
        if (!started) plant(i);
        if (cells[i].mine) { opened[i] = 1; return lose(i); }
        var stack = [i];
        while (stack.length) {
          var j = stack.pop();
          if (opened[j] || flags[j]) continue;
          opened[j] = 1;
          if (cells[j].n === 0) around(j).forEach(function (k) { if (!opened[k]) stack.push(k); });
        }
        if (Object.keys(opened).length === cells.length - L.m) return win();
        paint();
      }
      function chord(i) { // dotknięcie odkrytej liczby z kompletem flag odkrywa sąsiadów
        var nb = around(i), f = nb.filter(function (j) { return flags[j]; }).length;
        if (f === cells[i].n) nb.forEach(function (j) { if (!opened[j] && !flags[j]) openCell(j); });
      }
      function toggleFlag(i) {
        if (done || opened[i]) return;
        if (flags[i]) delete flags[i]; else flags[i] = 1;
        ctx.vibrate(25); paint();
      }
      function lose(i) {
        done = true; clearInterval(tick); ctx.vibrate(150); paint(i);
        ov.innerHTML = '<div class="rtg-over" style="background:rgba(255,255,255,.55)"><h3>Bum! 💥</h3><p>Trafiłeś na minę.</p><button class="rtg-btn" data-a="new">Spróbuj jeszcze raz</button></div>';
      }
      function win() {
        done = true; clearInterval(tick);
        var sec = Math.max(1, Math.round((Date.now() - t0) / 1000));
        var r = ctx.reportScore(sec, lvl);
        if (lvl === 'easy') ctx.reportScore(sec);
        bEl.textContent = fmtTime(r.best);
        ctx.vibrate(60); paint();
        ov.innerHTML = '<div class="rtg-over"><h3>Wygrana! 🎉</h3><p>' + LEVELS[lvl].n + ' · czas <b>' + fmtTime(sec) + '</b>' + (r.isRecord || r.best === sec ? ' · rekord! 🏆' : '') + '</p><button class="rtg-btn" data-a="new">Nowa gra</button></div>';
      }
      board.addEventListener('pointerdown', function (e) {
        var c = e.target.closest && e.target.closest('[data-i]'); if (!c) return;
        lpFired = false; clearTimeout(lp);
        var i = +c.getAttribute('data-i');
        lp = setTimeout(function () { lpFired = true; toggleFlag(i); }, 420);
      });
      function cancelLp() { clearTimeout(lp); }
      board.addEventListener('pointerup', cancelLp);
      board.addEventListener('pointerleave', cancelLp);
      board.addEventListener('pointercancel', cancelLp);
      board.addEventListener('contextmenu', function (e) {
        e.preventDefault();
        var c = e.target.closest && e.target.closest('[data-i]');
        if (c && !lpFired) { lpFired = true; toggleFlag(+c.getAttribute('data-i')); }
      });
      board.addEventListener('click', function (e) {
        var c = e.target.closest && e.target.closest('[data-i]'); if (!c) return;
        if (lpFired) { lpFired = false; return; }
        var i = +c.getAttribute('data-i');
        if (opened[i]) chord(i);
        else if (flagMode) toggleFlag(i);
        else openCell(i);
      });
      ov.addEventListener('click', function (e) { if (e.target.getAttribute && e.target.getAttribute('data-a') === 'new') reset(); });
      lvBox.addEventListener('click', function (e) { var l = e.target.getAttribute && e.target.getAttribute('data-l'); if (l) { lvl = l; reset(); } });
      flagBtn.addEventListener('click', function () {
        flagMode = !flagMode;
        flagBtn.textContent = '🚩 Tryb flag: ' + (flagMode ? 'wł.' : 'wył.');
        flagBtn.className = 'rtg-btn ' + (flagMode ? 'on' : 'ghost');
      });
      box.querySelector('[data-new]').addEventListener('click', reset);
      window.addEventListener('resize', size);
      reset();
      return { destroy: function () { clearInterval(tick); clearTimeout(lp); window.removeEventListener('resize', size); } };
    }
  });

  // gry, które zgłosiły się przed załadowaniem tego pliku (np. paczka agenta 2)
  if (q && q.length) for (var i = 0; i < q.length; i++) register(adapt(q[i]));
  if (rgQ && rgQ.length) for (var j = 0; j < rgQ.length; j++) register(adapt(rgQ[j]));

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
