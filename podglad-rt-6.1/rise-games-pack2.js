/* ============================================================
   RT — paczka gier agenta 2 (rise-games-pack2.js), v3.46.7
   Dopina gry do huba agenta 1 (rise-games.js) przez kolejkę:
     window.RISE_GAMES_QUEUE.push({ id,name,icon,desc,color,author,
       lowerIsBetter?, formatScore?(n), start(host, ctx) -> {destroy()} })
   ctx = { reportScore(n,sub?)->{best,isRecord}, best(sub?), exit(),
           toast(t), vibrate(ms), formatTime(sec) }
   Gry: Kółko i krzyżyk (AI nie do pokonania / łatwy / 2 graczy),
        Piętnastka (15-puzzle). Wszystko offline, bez zasobów z sieci.
   ============================================================ */
(function () {
  'use strict';
  var Q = (window.RISE_GAMES_QUEUE = window.RISE_GAMES_QUEUE || []);

  /* ---------- drobne narzędzia ---------- */
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function plWins(n) { // liczebnik: 1 zwycięstwo, 2-4 zwycięstwa, reszta zwycięstw
    n = Math.abs(n);
    if (n === 1) return '1 zwycięstwo';
    var d = n % 10, dd = n % 100;
    if (d >= 2 && d <= 4 && (dd < 10 || dd >= 20)) return n + ' zwycięstwa';
    return n + ' zwycięstw';
  }
  function plMoves(n) {
    n = Math.abs(n);
    if (n === 1) return '1 ruch';
    var d = n % 10, dd = n % 100;
    if (d >= 2 && d <= 4 && (dd < 10 || dd >= 20)) return n + ' ruchy';
    return n + ' ruchów';
  }

  /* ---------- styl (tylko klasy .rgp-) ---------- */
  var CSS = [
    '.rgp-wrap{height:100%;display:flex;flex-direction:column;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-bottom:24px}',
    '.rgp-modes{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;padding:12px 12px 2px}',
    '.rgp-status{text-align:center;font-weight:800;font-size:1rem;padding:10px 12px 2px;min-height:1.2em}',
    /* kółko i krzyżyk */
    '.rgp-ttt{width:min(86vw,320px);margin:12px auto 0;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;touch-action:manipulation}',
    '.rgp-ttt button{aspect-ratio:1/1;border:1px solid var(--border-subtle,#e4e7ee);background:var(--bg-surface,#fff);border-radius:16px;font-size:2.6rem;font-weight:900;line-height:1;color:inherit;cursor:pointer;display:flex;align-items:center;justify-content:center;font-family:inherit}',
    '.rgp-ttt button:disabled{cursor:default}',
    '.rgp-ttt button .x{color:#2563eb}',
    '.rgp-ttt button .o{color:#ef4444}',
    '.rgp-ttt button.win{background:#fff4d1;border-color:#f2b705}',
    /* piętnastka */
    '.rgp-15{width:min(86vw,320px);margin:12px auto 0;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;touch-action:manipulation;aspect-ratio:1/1}',
    '.rgp-15 button{border:none;border-radius:12px;background:linear-gradient(135deg,#ffd766,#f2b705);color:#241a08;font-size:1.5rem;font-weight:900;cursor:pointer;display:flex;align-items:center;justify-content:center;font-family:inherit;box-shadow:0 1px 2px rgba(15,23,42,.12)}',
    '.rgp-15 button.empty{background:transparent;box-shadow:none;cursor:default}',
    '.rgp-15 button:active:not(.empty){transform:scale(.95)}'
  ].join('\n');
  function ensureCSS() {
    if (document.getElementById('rgp2-style')) return;
    var s = document.createElement('style');
    s.id = 'rgp2-style';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  /* ============================================================
     GRA: Kółko i krzyżyk
     ============================================================ */
  var LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];
  function winnerOf(b) {
    for (var i = 0; i < LINES.length; i++) {
      var l = LINES[i];
      if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]) return { who: b[l[0]], line: l };
    }
    for (var j = 0; j < 9; j++) if (!b[j]) return null;
    return { who: 'draw', line: null };
  }
  // minimax: zwraca wynik z punktu widzenia 'ai'. depth premiuje szybsze wygrane.
  function minimax(b, ai, human, turn, depth) {
    var w = winnerOf(b);
    if (w) {
      if (w.who === ai) return 10 - depth;
      if (w.who === human) return depth - 10;
      return 0;
    }
    var best = turn === ai ? -Infinity : Infinity;
    for (var i = 0; i < 9; i++) {
      if (b[i]) continue;
      b[i] = turn;
      var sc = minimax(b, ai, human, turn === ai ? human : ai, depth + 1);
      b[i] = '';
      if (turn === ai) { if (sc > best) best = sc; }
      else { if (sc < best) best = sc; }
    }
    return best;
  }
  function bestMove(b, ai, human) {
    var move = -1, best = -Infinity;
    for (var i = 0; i < 9; i++) {
      if (b[i]) continue;
      b[i] = ai;
      var sc = minimax(b, ai, human, human, 1);
      b[i] = '';
      if (sc > best) { best = sc; move = i; }
    }
    return move;
  }
  function emptyCells(b) {
    var a = [];
    for (var i = 0; i < 9; i++) if (!b[i]) a.push(i);
    return a;
  }

  Q.push({
    id: 'ttt', name: 'Kółko i krzyżyk', icon: '⭕', color: '#2563eb', author: 'agent-2',
    desc: 'Zagraj z AI (nie do pokonania) albo we dwoje.',
    formatScore: function (n) { return plWins(n); },
    start: function (host, ctx) {
      ensureCSS();
      var mode = 'hard';            // 'hard' | 'easy' | '2p'
      var board, turn, locked, finished;
      var human = 'X', ai = 'O';    // w trybie 2p: X zaczyna, O drugi
      var streak = { hard: 0, easy: 0 };
      var aiTimer = null;

      var wrap = el('div', 'rgp-wrap',
        '<div class="rgp-modes">' +
        '<button class="rtg-btn" data-m="hard">AI: trudny</button>' +
        '<button class="rtg-btn ghost" data-m="easy">AI: łatwy</button>' +
        '<button class="rtg-btn ghost" data-m="2p">2 graczy</button>' +
        '</div>' +
        '<div class="rgp-status"></div>' +
        '<div class="rgp-ttt"></div>' +
        '<div class="rtg-row"><button class="rtg-btn ghost" data-new>Nowa gra</button></div>');
      host.appendChild(wrap);
      var modesBox = wrap.querySelector('.rgp-modes');
      var statusEl = wrap.querySelector('.rgp-status');
      var grid = wrap.querySelector('.rgp-ttt');

      function sym(v) {
        if (v === 'X') return '<span class="x">✕</span>';
        if (v === 'O') return '<span class="o">◯</span>';
        return '';
      }
      function paint(winLine) {
        var h = '';
        for (var i = 0; i < 9; i++) {
          var isWin = winLine && winLine.indexOf(i) !== -1;
          h += '<button data-i="' + i + '"' + (board[i] || locked || finished ? ' disabled' : '') +
            (isWin ? ' class="win"' : '') + '>' + sym(board[i]) + '</button>';
        }
        grid.innerHTML = h;
      }
      function setStatus(t) { statusEl.textContent = t; }
      function modeLabel() {
        return mode === '2p' ? 'Gracz' : (mode === 'hard' ? 'AI (trudny)' : 'AI (łatwy)');
      }

      function reset() {
        clearTimeout(aiTimer);
        board = ['', '', '', '', '', '', '', '', ''];
        turn = 'X'; locked = false; finished = false;
        paint(null);
        if (mode === '2p') setStatus('Ruch gracza ✕');
        else setStatus('Twój ruch (✕)');
      }

      function finishRound(w) {
        finished = true;
        paint(w.line);
        if (mode === '2p') {
          if (w.who === 'draw') setStatus('Remis 🤝');
          else setStatus('Wygrywa ' + (w.who === 'X' ? '✕' : '◯') + ' 🎉');
          ctx.vibrate(60);
          return;
        }
        if (w.who === human) {
          streak[mode] += 1;
          var r = ctx.reportScore(streak[mode], mode);
          ctx.vibrate(80);
          setStatus('Wygrałeś! 🎉 Seria: ' + plWins(streak[mode]) +
            (r.isRecord ? ' · rekord! 🏆' : ''));
        } else if (w.who === ai) {
          streak[mode] = 0;
          ctx.vibrate(140);
          setStatus('AI wygrało 🤖 Seria wyzerowana.');
        } else {
          ctx.vibrate(40);
          setStatus('Remis 🤝 (seria bez zmian)');
        }
      }

      function afterMove() {
        var w = winnerOf(board);
        if (w) { finishRound(w); return true; }
        return false;
      }

      function aiPlay() {
        if (finished) return;
        locked = true;
        paint(null);
        aiTimer = setTimeout(function () {
          var cells = emptyCells(board);
          if (!cells.length) { locked = false; return; }
          var idx;
          if (mode === 'easy') {
            // 70% losowo, 30% optymalnie — da się wygrać i budować serię
            idx = Math.random() < 0.7 ? cells[Math.floor(Math.random() * cells.length)] : bestMove(board, ai, human);
          } else {
            idx = bestMove(board, ai, human);
          }
          if (idx == null || idx < 0) idx = cells[0];
          board[idx] = ai;
          locked = false;
          if (!afterMove()) { turn = human; paint(null); setStatus('Twój ruch (✕)'); }
        }, 260);
      }

      grid.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-i]');
        if (!b || finished || locked) return;
        var i = +b.getAttribute('data-i');
        if (board[i]) return;
        if (mode === '2p') {
          board[i] = turn;
          if (!afterMove()) {
            turn = turn === 'X' ? 'O' : 'X';
            paint(null);
            setStatus('Ruch gracza ' + (turn === 'X' ? '✕' : '◯'));
          }
          return;
        }
        // tryb z AI — człowiek gra X
        board[i] = human;
        if (!afterMove()) aiPlay();
      });

      modesBox.addEventListener('click', function (e) {
        var m = e.target.getAttribute && e.target.getAttribute('data-m');
        if (!m || m === mode) return;
        mode = m;
        var btns = modesBox.querySelectorAll('[data-m]');
        for (var k = 0; k < btns.length; k++) {
          btns[k].className = 'rtg-btn' + (btns[k].getAttribute('data-m') === mode ? '' : ' ghost');
        }
        reset();
      });
      wrap.querySelector('[data-new]').addEventListener('click', reset);

      reset();
      return { destroy: function () { clearTimeout(aiTimer); } };
    }
  });

  /* ============================================================
     GRA: Piętnastka (15-puzzle)
     ============================================================ */
  Q.push({
    id: 'p15', name: 'Piętnastka', icon: '🔢', color: '#10b981', author: 'agent-2',
    desc: 'Ułóż liczby 1–15. Liczy się mało ruchów.',
    lowerIsBetter: true,
    formatScore: function (n) { return plMoves(n); },
    start: function (host, ctx) {
      ensureCSS();
      var N = 4, SIZE = N * N;
      var tiles, blank, moves, t0, tick, solvedState = false;

      var wrap = el('div', 'rgp-wrap',
        '<div class="rtg-stats">' +
        '<div class="rtg-stat"><span>Ruchy</span><b data-moves>0</b></div>' +
        '<div class="rtg-stat"><span>Czas</span><b data-time>0:00</b></div>' +
        '<div class="rtg-stat"><span>Rekord</span><b data-best>—</b></div>' +
        '</div>' +
        '<div class="rgp-15"></div>' +
        '<div class="rtg-row"><button class="rtg-btn" data-shuffle>Pomieszaj</button>' +
        '<button class="rtg-btn ghost" data-new>Od nowa</button></div>');
      host.appendChild(wrap);
      var grid = wrap.querySelector('.rgp-15');
      var movesEl = wrap.querySelector('[data-moves]');
      var timeEl = wrap.querySelector('[data-time]');
      var bestEl = wrap.querySelector('[data-best]');

      function paintBest() {
        var b = ctx.best();
        bestEl.textContent = (b == null) ? '—' : plMoves(b);
      }
      function startTimer() {
        if (tick) return;
        t0 = Date.now();
        tick = setInterval(function () {
          timeEl.textContent = ctx.formatTime((Date.now() - t0) / 1000);
        }, 500);
      }
      function stopTimer() { clearInterval(tick); tick = null; }

      function isSolved() {
        for (var i = 0; i < SIZE - 1; i++) if (tiles[i] !== i + 1) return false;
        return tiles[SIZE - 1] === 0;
      }
      function paint() {
        var h = '';
        for (var i = 0; i < SIZE; i++) {
          var v = tiles[i];
          if (v === 0) h += '<button class="empty" data-i="' + i + '" disabled></button>';
          else h += '<button data-i="' + i + '">' + v + '</button>';
        }
        grid.innerHTML = h;
      }
      function neighbors(i) {
        var r = Math.floor(i / N), c = i % N, a = [];
        if (r > 0) a.push(i - N);
        if (r < N - 1) a.push(i + N);
        if (c > 0) a.push(i - 1);
        if (c < N - 1) a.push(i + 1);
        return a;
      }
      function solvedTiles() {
        var a = [];
        for (var i = 1; i < SIZE; i++) a.push(i);
        a.push(0);
        return a;
      }
      function shuffle() {
        // mieszanie przez losowe legalne ruchy — zawsze rozwiązywalne
        tiles = solvedTiles();
        blank = SIZE - 1;
        var prev = -1;
        for (var k = 0; k < 300; k++) {
          var nb = neighbors(blank).filter(function (x) { return x !== prev; });
          var pick = nb[Math.floor(Math.random() * nb.length)];
          tiles[blank] = tiles[pick]; tiles[pick] = 0;
          prev = blank; blank = pick;
        }
        if (isSolved()) { shuffle(); return; }
        moves = 0; solvedState = false;
        movesEl.textContent = '0';
        timeEl.textContent = '0:00';
        stopTimer();
        paint();
      }
      function reset() { shuffle(); }

      function tryMove(i) {
        if (solvedState) return;
        if (neighbors(i).indexOf(blank) === -1) return;
        tiles[blank] = tiles[i]; tiles[i] = 0; blank = i;
        moves += 1;
        movesEl.textContent = String(moves);
        startTimer();
        ctx.vibrate(12);
        paint();
        if (isSolved()) win();
      }
      function win() {
        solvedState = true;
        stopTimer();
        var r = ctx.reportScore(moves);
        paintBest();
        ctx.vibrate(80);
        var ov = el('div', 'rtg-over',
          '<h3>Ułożone! 🎉</h3><p>' + plMoves(moves) +
          (r.isRecord ? ' · rekord! 🏆' : '') + '</p>' +
          '<button class="rtg-btn" data-again>Zagraj jeszcze raz</button>');
        grid.parentNode.appendChild(ov);
        ov.addEventListener('click', function (e) {
          if (e.target.getAttribute && e.target.getAttribute('data-again') === '') { ov.remove(); shuffle(); }
        });
      }

      grid.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-i]');
        if (!b) return;
        tryMove(+b.getAttribute('data-i'));
      });
      function onKey(e) {
        var k = e.key, target = -1, r = Math.floor(blank / N), c = blank % N;
        if (k === 'ArrowUp' && r < N - 1) target = blank + N;        // kafelek poniżej w górę
        else if (k === 'ArrowDown' && r > 0) target = blank - N;
        else if (k === 'ArrowLeft' && c < N - 1) target = blank + 1;
        else if (k === 'ArrowRight' && c > 0) target = blank - 1;
        if (target >= 0) { e.preventDefault(); tryMove(target); }
      }
      document.addEventListener('keydown', onKey);
      wrap.querySelector('[data-shuffle]').addEventListener('click', shuffle);
      wrap.querySelector('[data-new]').addEventListener('click', reset);

      paintBest();
      shuffle();
      return { destroy: function () { stopTimer(); document.removeEventListener('keydown', onKey); } };
    }
  });
})();
