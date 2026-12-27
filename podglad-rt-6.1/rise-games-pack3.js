/* ============================================================
   RT — paczka gier agenta 2, część 2 (rise-games-pack3.js), v3.46.9
   Dopina kolejne gry do huba agenta 1 (rise-games.js) przez kolejkę:
     window.RISE_GAMES_QUEUE.push({ id,name,icon,desc,color,author,
       lowerIsBetter?, formatScore?(n), start(host, ctx) -> {destroy()} })
   ctx = { reportScore(n,sub?)->{best,isRecord}, best(sub?), exit(),
           toast(t), vibrate(ms), formatTime(sec) }
   Gry: Refleks (czas reakcji), Wisielec (po polsku). Offline, bez sieci.
   Nie koliduje z: 2048, waz, saper, ttt, p15, memory, quiz, rps.
   ============================================================ */
(function () {
  'use strict';
  var Q = (window.RISE_GAMES_QUEUE = window.RISE_GAMES_QUEUE || []);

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
  function plWins(n) {
    n = Math.abs(n);
    if (n === 1) return '1 zwycięstwo';
    var d = n % 10, dd = n % 100;
    if (d >= 2 && d <= 4 && (dd < 10 || dd >= 20)) return n + ' zwycięstwa';
    return n + ' zwycięstw';
  }

  /* ---------- styl (.rgp3-) ---------- */
  var CSS = [
    '.rgp3-wrap{height:100%;display:flex;flex-direction:column;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-bottom:24px}',
    /* refleks */
    '.rgp3-reflex{flex:1;min-height:260px;margin:12px;border-radius:20px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;cursor:pointer;color:#fff;text-align:center;padding:24px;transition:background .12s ease;-webkit-user-select:none;user-select:none}',
    '.rgp3-reflex.idle{background:#334155}',
    '.rgp3-reflex.wait{background:#dc2626}',
    '.rgp3-reflex.go{background:#16a34a}',
    '.rgp3-reflex.early{background:#b45309}',
    '.rgp3-reflex.done{background:#2563eb}',
    '.rgp3-reflex h3{margin:0;font-size:1.6rem;font-weight:900}',
    '.rgp3-reflex p{margin:0;font-size:1rem;opacity:.95}',
    '.rgp3-reflex .big{font-size:2.4rem;font-weight:900}',
    /* wisielec */
    '.rgp3-hang{display:flex;flex-direction:column;align-items:center;gap:8px;padding:10px 12px}',
    '.rgp3-gallows{font-size:2.2rem;letter-spacing:2px;min-height:2.6rem}',
    '.rgp3-word{font-size:1.7rem;font-weight:900;letter-spacing:.18em;word-break:break-word;text-align:center;min-height:2.1rem}',
    '.rgp3-lives{font-size:1.1rem;letter-spacing:2px}',
    '.rgp3-wrong{font-size:.8rem;color:#ef4444;min-height:1.1rem;font-weight:700}',
    '.rgp3-keys{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;width:100%;max-width:420px;margin-top:6px}',
    '.rgp3-keys button{aspect-ratio:1/1;border:1px solid var(--border-subtle,#e4e7ee);background:var(--bg-surface,#fff);border-radius:10px;font-size:1rem;font-weight:800;color:inherit;cursor:pointer;padding:0;font-family:inherit;text-transform:uppercase}',
    '.rgp3-keys button:disabled{opacity:.35;cursor:default}',
    '.rgp3-keys button.good{background:#dcfce7;border-color:#16a34a;color:#166534}',
    '.rgp3-keys button.bad{background:#fee2e2;border-color:#ef4444;color:#991b1b}'
  ].join('\n');
  function ensureCSS() {
    if (document.getElementById('rgp3-style')) return;
    var s = document.createElement('style');
    s.id = 'rgp3-style';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  /* ============================================================
     GRA: Refleks (czas reakcji) — mniej = lepiej
     ============================================================ */
  Q.push({
    id: 'reflex', name: 'Refleks', icon: '⚡', color: '#16a34a', author: 'agent-2',
    desc: 'Kliknij, gdy zrobi się zielono. Liczy się czas.',
    lowerIsBetter: true,
    formatScore: function (n) { return n + ' ms'; },
    start: function (host, ctx) {
      ensureCSS();
      var state = 'idle';     // idle | wait | go | early | done
      var waitTimer = null, goAt = 0;

      var wrap = el('div', 'rgp3-wrap');
      var pad = el('div', 'rgp3-reflex idle');
      var stats = el('div', 'rtg-stats',
        '<div class="rtg-stat"><span>Ostatni</span><b data-last>—</b></div>' +
        '<div class="rtg-stat"><span>Rekord</span><b data-best>—</b></div>');
      wrap.appendChild(stats);
      wrap.appendChild(pad);
      host.appendChild(wrap);
      var lastEl = stats.querySelector('[data-last]');
      var bestEl = stats.querySelector('[data-best]');

      function paintBest() { var b = ctx.best(); bestEl.textContent = (b == null) ? '—' : b + ' ms'; }

      function setPad(cls, title, sub) {
        pad.className = 'rgp3-reflex ' + cls;
        pad.innerHTML = '<h3>' + title + '</h3>' + (sub ? '<p>' + sub + '</p>' : '');
      }
      function toIdle() {
        state = 'idle';
        setPad('idle', 'Test refleksu ⚡', 'Dotknij, aby zacząć');
      }
      function arm() {
        state = 'wait';
        setPad('wait', 'Czekaj…', 'Kliknij dopiero na zielonym');
        clearTimeout(waitTimer);
        waitTimer = setTimeout(function () {
          state = 'go';
          goAt = Date.now();
          setPad('go', 'KLIKNIJ! ', '');
        }, 1200 + Math.random() * 2600);
      }
      function tap() {
        if (state === 'idle' || state === 'done' || state === 'early') { arm(); return; }
        if (state === 'wait') {
          clearTimeout(waitTimer);
          state = 'early';
          ctx.vibrate(120);
          setPad('early', 'Za wcześnie! ', 'Dotknij, aby spróbować znów');
          return;
        }
        if (state === 'go') {
          var ms = Date.now() - goAt;
          state = 'done';
          lastEl.textContent = ms + ' ms';
          var r = ctx.reportScore(ms);
          paintBest();
          ctx.vibrate(30);
          setPad('done', '<span class="big">' + ms + ' ms</span>',
            (r.isRecord ? 'Nowy rekord! 🏆 ' : '') + 'Dotknij, aby powtórzyć');
        }
      }
      pad.addEventListener('click', tap);

      paintBest();
      toIdle();
      return { destroy: function () { clearTimeout(waitTimer); } };
    }
  });

  /* ============================================================
     GRA: Wisielec (po polsku) — więcej = lepiej (seria wygranych)
     ============================================================ */
  var WORDS = [
    'KOMPUTER', 'TELEFON', 'KLAWIATURA', 'INTERNET', 'WIADOMOŚĆ', 'ROZMOWA', 'PRZYJACIEL',
    'KSIĄŻKA', 'MUZYKA', 'PODRÓŻ', 'GÓRY', 'MORZE', 'JESIEŃ', 'ŚNIEG', 'SŁOŃCE', 'KAWA',
    'CZEKOLADA', 'ROWER', 'POCIĄG', 'SAMOLOT', 'OGRÓD', 'KWIATEK', 'ZWIERZĘ', 'GITARA',
    'SZACHY', 'ZAGADKA', 'PRZYGODA', 'WIOSNA', 'LATARNIA', 'WAKACJE'
  ];
  var ALPHABET = 'AĄBCĆDEĘFGHIJKLŁMNŃOÓPRSŚTUWYZŹŻ'.split('');
  var STAGES = ['😀', '🙂', '😐', '😟', '😣', '😨', '💀'];

  Q.push({
    id: 'hangman', name: 'Wisielec', icon: '🎯', color: '#7c3aed', author: 'agent-2',
    desc: 'Zgadnij polskie słowo litera po literze.',
    formatScore: function (n) { return plWins(n); },
    start: function (host, ctx) {
      ensureCSS();
      var MAX_WRONG = 6;
      var word, guessed, wrong, finished;
      var streak = 0;

      var wrap = el('div', 'rgp3-wrap',
        '<div class="rtg-stats">' +
        '<div class="rtg-stat"><span>Seria</span><b data-streak>0</b></div>' +
        '<div class="rtg-stat"><span>Rekord</span><b data-best>—</b></div>' +
        '</div>' +
        '<div class="rgp3-hang">' +
        '<div class="rgp3-gallows"></div>' +
        '<div class="rgp3-lives"></div>' +
        '<div class="rgp3-word"></div>' +
        '<div class="rgp3-wrong"></div>' +
        '<div class="rgp3-keys"></div>' +
        '<div class="rtg-row"><button class="rtg-btn ghost" data-new>Nowe słowo</button></div>' +
        '</div>');
      host.appendChild(wrap);
      var streakEl = wrap.querySelector('[data-streak]');
      var bestEl = wrap.querySelector('[data-best]');
      var gallowsEl = wrap.querySelector('.rgp3-gallows');
      var livesEl = wrap.querySelector('.rgp3-lives');
      var wordEl = wrap.querySelector('.rgp3-word');
      var wrongEl = wrap.querySelector('.rgp3-wrong');
      var keysEl = wrap.querySelector('.rgp3-keys');

      function paintBest() { var b = ctx.best(); bestEl.textContent = (b == null) ? '—' : plWins(b); }

      function buildKeys() {
        var h = '';
        for (var i = 0; i < ALPHABET.length; i++) h += '<button data-k="' + ALPHABET[i] + '">' + ALPHABET[i] + '</button>';
        keysEl.innerHTML = h;
      }
      function paint() {
        gallowsEl.textContent = STAGES[Math.min(wrong, STAGES.length - 1)];
        var hearts = '';
        for (var i = 0; i < MAX_WRONG; i++) hearts += (i < MAX_WRONG - wrong) ? '❤️' : '🤍';
        livesEl.textContent = hearts;
        var shown = '';
        for (var j = 0; j < word.length; j++) {
          var ch = word[j];
          shown += (guessed[ch] ? ch : '_') + ' ';
        }
        wordEl.textContent = shown.trim();
        var badList = [];
        for (var k in guessed) if (guessed[k] && word.indexOf(k) === -1) badList.push(k);
        wrongEl.textContent = badList.length ? 'Pudła: ' + badList.join(' ') : '';
      }
      function revealed() {
        for (var j = 0; j < word.length; j++) if (!guessed[word[j]]) return false;
        return true;
      }
      function lockKeys(showAll) {
        var btns = keysEl.querySelectorAll('button');
        for (var i = 0; i < btns.length; i++) {
          var k = btns[i].getAttribute('data-k');
          if (guessed[k]) {
            btns[i].disabled = true;
            btns[i].className = word.indexOf(k) !== -1 ? 'good' : 'bad';
          } else if (showAll) {
            btns[i].disabled = true;
            if (word.indexOf(k) !== -1) btns[i].className = 'good';
          }
        }
      }
      function guess(k) {
        if (finished || guessed[k]) return;
        guessed[k] = true;
        if (word.indexOf(k) === -1) { wrong++; ctx.vibrate(20); }
        else ctx.vibrate(10);
        paint();
        lockKeys(false);
        if (revealed()) return win();
        if (wrong >= MAX_WRONG) return lose();
      }
      function win() {
        finished = true;
        streak++;
        streakEl.textContent = String(streak);
        var r = ctx.reportScore(streak);
        paintBest();
        lockKeys(true);
        ctx.vibrate(70);
        ctx.toast('Brawo! Seria: ' + plWins(streak) + (r.isRecord ? ' 🏆' : ''));
      }
      function lose() {
        finished = true;
        streak = 0;
        streakEl.textContent = '0';
        lockKeys(true);
        wordEl.textContent = word.split('').join(' ');
        ctx.vibrate(140);
        ctx.toast('Przegrana. Słowo: ' + word);
      }
      function newWord() {
        word = WORDS[Math.floor(Math.random() * WORDS.length)];
        guessed = {}; wrong = 0; finished = false;
        buildKeys();
        paint();
      }

      keysEl.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-k]');
        if (b && !b.disabled) guess(b.getAttribute('data-k'));
      });
      wrap.querySelector('[data-new]').addEventListener('click', newWord);

      paintBest();
      newWord();
      return { destroy: function () {} };
    }
  });
})();
