/* ============================================================
   RT — dodatkowe gry agenta 1 (rise-games-extra.js), v3.46.8
   Dopina się do huba rise-games.js przez RISE_GAMES_QUEUE (kolejność
   ładowania plików nie ma znaczenia).
   Gry: Memory (pary), Quiz (wiedza ogólna po polsku),
        Kamień, papier, nożyce (z komputerem).
   Wszystko offline. CSS tylko z prefiksem .rtg-memory / .rtg-quiz / .rtg-rps,
   klucze localStorage z prefiksem rt-games-<id>-.
   ============================================================ */
(function () {
  'use strict';
  var Q = (window.RISE_GAMES_QUEUE = window.RISE_GAMES_QUEUE || []);

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function plural(n, one, few, many) {
    var d = n % 10, dd = n % 100;
    if (n === 1) return one;
    if (d >= 2 && d <= 4 && (dd < 10 || dd >= 20)) return few;
    return many;
  }

  var CSS = [
    /* memory */
    '.rtg-memory .b{display:grid;gap:8px;margin:8px auto 0;perspective:800px}',
    '.rtg-memory .k{position:relative;aspect-ratio:1/1;cursor:pointer;border:none;padding:0;background:transparent}',
    '.rtg-memory .k i{position:absolute;inset:0;border-radius:12px;display:flex;align-items:center;justify-content:center;backface-visibility:hidden;-webkit-backface-visibility:hidden;transition:transform .32s ease;font-style:normal}',
    '.rtg-memory .k .f{background:#f5c518;box-shadow:inset 0 -3px 0 rgba(0,0,0,.12)}',
    '.rtg-memory .k .f:after{content:"RT";font-weight:900;color:rgba(36,26,8,.35);font-size:.9em}',
    '.rtg-memory .k .v{background:var(--bg-surface,#fff);border:1px solid var(--border-subtle,#e4e7ee);transform:rotateY(180deg)}',
    '.rtg-memory .k.u .f{transform:rotateY(180deg)}',
    '.rtg-memory .k.u .v{transform:rotateY(360deg)}',
    '.rtg-memory .k.m .v{background:#dcfce7;border-color:#86efac}',
    /* quiz */
    '.rtg-quiz{height:100%;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:0 14px 90px}',
    '.rtg-quiz .bar{height:6px;border-radius:99px;background:var(--border-subtle,#e4e7ee);overflow:hidden;margin:6px 2px 14px}',
    '.rtg-quiz .bar i{display:block;height:100%;background:#f2b705;transition:width .25s linear}',
    '.rtg-quiz .q{font-size:1.08rem;font-weight:800;line-height:1.35;margin:0 2px 14px}',
    '.rtg-quiz .cat{font-size:.68rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#a87300;margin:12px 2px 6px}',
    '.rtg-quiz .a{display:block;width:100%;text-align:left;margin:0 0 9px;padding:13px 14px;border-radius:14px;border:1.5px solid var(--border-subtle,#e4e7ee);background:var(--bg-surface,#fff);color:inherit;font:inherit;font-size:.92rem;font-weight:600;cursor:pointer}',
    '.rtg-quiz .a.ok{border-color:#22c55e;background:#dcfce7;color:#14532d}',
    '.rtg-quiz .a.no{border-color:#ef4444;background:#fee2e2;color:#7f1d1d}',
    '.rtg-quiz .a:disabled{cursor:default}',
    '.rtg-quiz .info{font-size:.8rem;color:var(--text-muted,#6b7385);margin:4px 2px 12px;line-height:1.4}',
    '.rtg-quiz .start{text-align:center;padding:40px 10px}',
    '.rtg-quiz .start h3{margin:0 0 6px;font-size:1.4rem}',
    /* kamień papier nożyce */
    '.rtg-rps{height:100%;display:flex;flex-direction:column;align-items:center;padding:0 12px}',
    '.rtg-rps .arena{display:flex;align-items:center;justify-content:center;gap:18px;margin:18px 0 6px}',
    '.rtg-rps .hand{width:96px;height:96px;border-radius:24px;background:var(--bg-surface,#fff);border:1px solid var(--border-subtle,#e4e7ee);display:flex;align-items:center;justify-content:center;font-size:3rem}',
    '.rtg-rps .hand.shake{animation:rtgRpsShake .5s ease}',
    '@keyframes rtgRpsShake{0%,100%{transform:translateY(0)}25%,75%{transform:translateY(-12px)}50%{transform:translateY(0)}}',
    '.rtg-rps .who{font-size:.68rem;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:var(--text-muted,#6b7385);text-align:center;margin-top:6px}',
    '.rtg-rps .vs{font-weight:900;color:var(--text-muted,#6b7385)}',
    '.rtg-rps .res{min-height:28px;font-size:1.15rem;font-weight:900;margin:6px 0 10px;text-align:center}',
    '.rtg-rps .pick{display:flex;gap:10px;justify-content:center;margin-top:6px}',
    '.rtg-rps .pick button{width:88px;height:88px;border-radius:22px;border:1.5px solid var(--border-subtle,#e4e7ee);background:var(--bg-surface,#fff);font-size:2.4rem;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;color:inherit;touch-action:manipulation}',
    '.rtg-rps .pick button span{font-size:.62rem;font-weight:800}',
    '.rtg-rps .pick button:active{transform:scale(.95)}',
    '.rtg-rps .pick button:disabled{opacity:.5}'
  ].join('\n');
  function ensureCSS() {
    if (document.getElementById('rtg-extra-style')) return;
    var s = document.createElement('style'); s.id = 'rtg-extra-style'; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  /* ============================================================
     MEMORY
     ============================================================ */
  var MEM_SETS = ['🍎', '🐶', '🚗', '⚽', '🎸', '🌙', '🍕', '🐱', '🚀', '🌵', '🎈', '🐢', '🍩', '⭐', '🦊', '🎧', '🍓', '🐝'];
  var MEM_LV = { easy: { c: 4, r: 3, n: 'Łatwy' }, mid: { c: 4, r: 4, n: 'Średni' }, hard: { c: 5, r: 6, n: 'Trudny' } };
  Q.push({
    id: 'memory', name: 'Memory', icon: '🧠', color: '#8b5cf6', author: 'agent-1',
    desc: 'Znajdź pary obrazków. Im mniej ruchów, tym lepiej.',
    lowerIsBetter: true, formatScore: function (n) { return n + ' ' + plural(n, 'ruch', 'ruchy', 'ruchów'); },
    start: function (host, ctx) {
      ensureCSS();
      var lvl = 'easy', cards, open, matched, moves, lock, t0, timer = null, waitT = null;
      var box = el('div', 'rtg-memory',
        '<div class="rtg-row" data-lv></div>' +
        '<div class="rtg-stats" style="padding-top:2px"><div class="rtg-stat"><span>Ruchy</span><b data-m>0</b></div><div class="rtg-stat"><span>Pary</span><b data-p>0</b></div><div class="rtg-stat"><span>Rekord</span><b data-b>—</b></div></div>' +
        '<div style="position:relative"><div class="b"></div><div data-ov></div></div>' +
        '<div class="rtg-row"><button class="rtg-btn ghost" data-new>Nowa gra</button></div>');
      host.appendChild(box);
      var board = box.querySelector('.b'), ov = box.querySelector('[data-ov]'), lvBox = box.querySelector('[data-lv]');
      var mEl = box.querySelector('[data-m]'), pEl = box.querySelector('[data-p]'), bEl = box.querySelector('[data-b]');
      function size() {
        var L = MEM_LV[lvl];
        var w = Math.min(host.clientWidth - 24, 440), h = host.clientHeight - 200;
        var c = Math.floor(Math.min((w - (L.c - 1) * 8) / L.c, (h - (L.r - 1) * 8) / L.r));
        c = Math.max(44, Math.min(c, 96));
        board.style.gridTemplateColumns = 'repeat(' + L.c + ',' + c + 'px)';
        board.style.width = (c * L.c + 8 * (L.c - 1)) + 'px';
        board.style.fontSize = Math.round(c * 0.5) + 'px';
      }
      function paintLv() {
        lvBox.innerHTML = Object.keys(MEM_LV).map(function (k) {
          return '<button class="rtg-btn ' + (k === lvl ? 'on' : 'ghost') + '" data-l="' + k + '">' + MEM_LV[k].n + '</button>';
        }).join('');
      }
      function reset() {
        clearTimeout(waitT); var L = MEM_LV[lvl], pairs = (L.c * L.r) / 2;
        var pick = shuffle(MEM_SETS.slice()).slice(0, pairs);
        cards = shuffle(pick.concat(pick)); open = []; matched = {}; moves = 0; lock = false; t0 = 0;
        var b = ctx.best(lvl); bEl.textContent = b == null ? '—' : b;
        mEl.textContent = 0; pEl.textContent = '0/' + pairs; ov.innerHTML = '';
        board.innerHTML = cards.map(function (e, i) {
          return '<button class="k" data-i="' + i + '" aria-label="Karta"><i class="f"></i><i class="v">' + e + '</i></button>';
        }).join('');
        paintLv(); size();
      }
      function flip(i) {
        if (lock || matched[i] || open.indexOf(i) >= 0) return;
        if (!t0) t0 = Date.now();
        var k = board.children[i]; k.classList.add('u'); open.push(i);
        if (open.length < 2) return;
        moves++; mEl.textContent = moves;
        var a = open[0], b2 = open[1];
        if (cards[a] === cards[b2]) {
          matched[a] = matched[b2] = 1; open = [];
          board.children[a].classList.add('m'); board.children[b2].classList.add('m');
          ctx.vibrate(20);
          var got = Object.keys(matched).length / 2, all = cards.length / 2;
          pEl.textContent = got + '/' + all;
          if (got === all) finish();
        } else {
          lock = true;
          waitT = setTimeout(function () {
            board.children[a].classList.remove('u'); board.children[b2].classList.remove('u');
            open = []; lock = false;
          }, 750);
        }
      }
      function finish() {
        var r = ctx.reportScore(moves, lvl);
        if (lvl === 'easy') ctx.reportScore(moves);
        bEl.textContent = r.best;
        var sec = Math.round((Date.now() - t0) / 1000);
        setTimeout(function () {
          ov.innerHTML = '<div class="rtg-over"><h3>Brawo! 🎉</h3><p>' + MEM_LV[lvl].n + ': ' + moves + ' ' + plural(moves, 'ruch', 'ruchy', 'ruchów') +
            ' · ' + ctx.formatTime(sec) + (r.best === moves ? ' · rekord! 🏆' : '') + '</p><button class="rtg-btn" data-a="new">Zagraj jeszcze raz</button></div>';
        }, 400);
      }
      board.addEventListener('click', function (e) { var k = e.target.closest && e.target.closest('[data-i]'); if (k) flip(+k.getAttribute('data-i')); });
      ov.addEventListener('click', function (e) { if (e.target.getAttribute && e.target.getAttribute('data-a') === 'new') reset(); });
      lvBox.addEventListener('click', function (e) { var l = e.target.getAttribute && e.target.getAttribute('data-l'); if (l) { lvl = l; reset(); } });
      box.querySelector('[data-new]').addEventListener('click', reset);
      window.addEventListener('resize', size);
      reset();
      return { destroy: function () { clearTimeout(waitT); clearInterval(timer); window.removeEventListener('resize', size); } };
    }
  });

  /* ============================================================
     QUIZ — [kategoria, pytanie, poprawna, błędna1, błędna2, błędna3, ciekawostka]
     ============================================================ */
  var QZ = [
    ['Polska', 'Która rzeka jest najdłuższa w Polsce?', 'Wisła', 'Odra', 'Warta', 'Bug', 'Wisła ma ok. 1047 km i w całości płynie przez Polskę.'],
    ['Polska', 'Jaki jest najwyższy szczyt Polski?', 'Rysy', 'Śnieżka', 'Giewont', 'Kasprowy Wierch', 'Polski wierzchołek Rysów ma 2499 m n.p.m.'],
    ['Polska', 'W którym roku Polska wstąpiła do Unii Europejskiej?', '2004', '1999', '2007', '1989', 'Stało się to 1 maja 2004 roku.'],
    ['Polska', 'Kto napisał „Pana Tadeusza”?', 'Adam Mickiewicz', 'Juliusz Słowacki', 'Henryk Sienkiewicz', 'Bolesław Prus', 'Epopeja ukazała się w 1834 roku w Paryżu.'],
    ['Polska', 'Jakie miasto było stolicą Polski przed Warszawą?', 'Kraków', 'Gniezno', 'Poznań', 'Wrocław', 'Dwór przeniósł się do Warszawy na przełomie XVI i XVII wieku.'],
    ['Polska', 'Ile województw ma Polska?', '16', '12', '18', '49', 'Obecny podział obowiązuje od 1999 roku.'],
    ['Polska', 'Nad jakim morzem leży Polska?', 'Bałtyckim', 'Północnym', 'Czarnym', 'Śródziemnym', 'Polskie wybrzeże ma ok. 500 km długości.'],
    ['Polska', 'Która polska noblistka odkryła polon i rad?', 'Maria Skłodowska-Curie', 'Wisława Szymborska', 'Olga Tokarczuk', 'Irena Sendlerowa', 'Jako pierwsza osoba zdobyła dwie Nagrody Nobla.'],
    ['Polska', 'Kto skomponował „Polonez As-dur” op. 53, zwany „Heroicznym”?', 'Fryderyk Chopin', 'Stanisław Moniuszko', 'Karol Szymanowski', 'Henryk Wieniawski', 'Chopin skomponował go w 1842 roku.'],
    ['Polska', 'Jak nazywa się smok z krakowskiej legendy?', 'Smok Wawelski', 'Smok Tatrzański', 'Smok Wiślany', 'Smok Królewski', 'Według legendy pokonał go szewczyk Skuba.'],
    ['Geografia', 'Jaka jest stolica Australii?', 'Canberra', 'Sydney', 'Melbourne', 'Perth', 'Canberrę zbudowano jako kompromis między Sydney a Melbourne.'],
    ['Geografia', 'Który ocean jest największy?', 'Spokojny', 'Atlantycki', 'Indyjski', 'Arktyczny', 'Ocean Spokojny zajmuje około jednej trzeciej powierzchni Ziemi.'],
    ['Geografia', 'Na którym kontynencie leży Egipt?', 'W Afryce', 'W Azji', 'W Europie', 'W Ameryce Południowej', 'Niewielka część Egiptu, Półwysep Synaj, leży w Azji.'],
    ['Geografia', 'Jaki jest najwyższy szczyt świata?', 'Mount Everest', 'K2', 'Mont Blanc', 'Kilimandżaro', 'Mount Everest ma ok. 8849 m n.p.m.'],
    ['Geografia', 'Jaka jest stolica Kanady?', 'Ottawa', 'Toronto', 'Vancouver', 'Montreal', 'Ottawa leży w prowincji Ontario.'],
    ['Geografia', 'Które państwo ma największą powierzchnię?', 'Rosja', 'Kanada', 'Chiny', 'USA', 'Rosja zajmuje ponad 17 mln km².'],
    ['Geografia', 'Przez które miasto przepływa Tamiza?', 'Londyn', 'Paryż', 'Dublin', 'Edynburg', 'Tamiza ma ok. 346 km długości.'],
    ['Geografia', 'Jaka jest stolica Japonii?', 'Tokio', 'Kioto', 'Osaka', 'Seul', 'Kioto było stolicą przez ponad tysiąc lat, do 1868 roku.'],
    ['Nauka', 'Jaki symbol chemiczny ma złoto?', 'Au', 'Ag', 'Zł', 'Go', 'Od łacińskiego „aurum”.'],
    ['Nauka', 'Która planeta jest najbliżej Słońca?', 'Merkury', 'Wenus', 'Mars', 'Ziemia', 'Rok na Merkurym trwa tylko 88 ziemskich dni.'],
    ['Nauka', 'W jakiej temperaturze wrze woda (na poziomie morza)?', '100°C', '90°C', '120°C', '80°C', 'Wysoko w górach woda wrze w niższej temperaturze.'],
    ['Nauka', 'Ile kości ma dorosły człowiek?', '206', '186', '256', '306', 'Noworodek ma ich więcej, część zrasta się z wiekiem.'],
    ['Nauka', 'Jaki gaz rośliny pobierają z powietrza do fotosyntezy?', 'Dwutlenek węgla', 'Tlen', 'Azot', 'Wodór', 'W zamian oddają tlen.'],
    ['Nauka', 'Która planeta jest największa w Układzie Słonecznym?', 'Jowisz', 'Saturn', 'Neptun', 'Ziemia', 'Zmieściłoby się w nim ponad 1300 Ziem.'],
    ['Nauka', 'Ile wynosi prędkość światła w próżni (w przybliżeniu)?', '300 000 km/s', '30 000 km/s', '3 000 km/s', '3 000 000 km/s', 'Dokładnie 299 792,458 km/s.'],
    ['Nauka', 'Który narząd pompuje krew w organizmie?', 'Serce', 'Wątroba', 'Płuca', 'Nerki', 'Serce bije średnio 60–100 razy na minutę.'],
    ['Nauka', 'Jaki jest wzór chemiczny wody?', 'H₂O', 'CO₂', 'O₂', 'NaCl', 'Dwa atomy wodoru i jeden atom tlenu.'],
    ['Technologia', 'Co oznacza skrót „Wi-Fi” w codziennym użyciu?', 'Bezprzewodową sieć lokalną', 'Rodzaj kabla', 'System operacyjny', 'Typ baterii', 'To nazwa handlowa standardów IEEE 802.11.'],
    ['Technologia', 'Ile bitów ma jeden bajt?', '8', '4', '16', '10', 'Jeden bajt może zapisać 256 różnych wartości.'],
    ['Technologia', 'Która firma rozwija system Android?', 'Google', 'Apple', 'Microsoft', 'Nokia', 'Google kupił firmę Android Inc. w 2005 roku.'],
    ['Technologia', 'Do czego służy Bluetooth?', 'Do łączności bezprzewodowej na krótki dystans', 'Do ładowania baterii', 'Do nawigacji satelitarnej', 'Do drukowania 3D', 'RT używa go m.in. do wiadomości bez internetu.'],
    ['Sport', 'Ilu zawodników jednej drużyny jest na boisku w piłce nożnej?', '11', '10', '9', '12', 'Razem z bramkarzem.'],
    ['Sport', 'Co ile lat odbywają się letnie igrzyska olimpijskie?', 'Co 4 lata', 'Co 2 lata', 'Co 3 lata', 'Co 5 lat', 'Zimowe igrzyska również odbywają się co 4 lata, przesunięte o 2 lata.'],
    ['Sport', 'W jakim sporcie słynął Adam Małysz?', 'W skokach narciarskich', 'W biathlonie', 'W kolarstwie', 'W pływaniu', 'Zdobył m.in. 4 medale olimpijskie.'],
    ['Sport', 'Ile punktów daje rzut za linią 6,75 m w koszykówce (FIBA)?', '3', '2', '4', '1', 'Rzut z bliższej odległości daje 2 punkty.'],
    ['Sport', 'Jak nazywa się najsłynniejszy turniej tenisowy na trawie?', 'Wimbledon', 'Roland Garros', 'US Open', 'Australian Open', 'Rozgrywany jest w Londynie od 1877 roku.'],
    ['Różne', 'Ile minut ma doba?', '1440', '1240', '1600', '960', '24 godziny × 60 minut.'],
    ['Różne', 'Ile dni ma rok przestępny?', '366', '365', '364', '360', 'Dodatkowy dzień to 29 lutego.'],
    ['Różne', 'Który kolor powstaje ze zmieszania niebieskiego i żółtego?', 'Zielony', 'Fioletowy', 'Pomarańczowy', 'Brązowy', 'Tak działa mieszanie farb (subtraktywne).'],
    ['Różne', 'Ile nóg ma pająk?', '8', '6', '10', '12', 'Owady mają 6 nóg, pająki nie są owadami.'],
    ['Różne', 'Jak nazywa się najszybsze zwierzę lądowe?', 'Gepard', 'Lew', 'Antylopa', 'Koń', 'Na krótkim odcinku osiąga ok. 100 km/h.'],
    ['Różne', 'Który ptak jest symbolem w godle Polski?', 'Orzeł biały', 'Sokół', 'Bocian', 'Jastrząb', 'Biały orzeł w koronie na czerwonym tle.']
  ];
  var QZ_N = 10, QZ_T = 15;
  Q.push({
    id: 'quiz', name: 'Quiz', icon: '❓', color: '#0ea5e9', author: 'agent-1',
    desc: '10 pytań z wiedzy ogólnej. Szybka odpowiedź = więcej punktów.',
    formatScore: function (n) { return n + ' pkt'; },
    start: function (host, ctx) {
      ensureCSS();
      var set, i, pts, good, left, timer = null, nextT = null, answered;
      var box = el('div', 'rtg-quiz');
      host.appendChild(box);
      function stop() { clearInterval(timer); timer = null; clearTimeout(nextT); }
      function intro() {
        stop();
        var b = ctx.best();
        box.innerHTML = '<div class="start"><div style="font-size:3rem">🧠</div><h3>Quiz RT</h3>' +
          '<p class="info">' + QZ_N + ' losowych pytań, ' + QZ_T + ' sekund na każde.<br>Za poprawną odpowiedź 100 pkt + premia za czas.</p>' +
          (b != null ? '<p class="info"><b>Twój rekord: ' + b + ' pkt</b></p>' : '') +
          '<button class="rtg-btn" data-a="go">Zaczynamy</button></div>';
      }
      function begin() { set = shuffle(QZ.slice()).slice(0, QZ_N); i = 0; pts = 0; good = 0; show(); }
      function show() {
        stop(); answered = false; left = QZ_T;
        var q = set[i], opts = shuffle([q[2], q[3], q[4], q[5]]);
        box.innerHTML =
          '<div class="rtg-stats"><div class="rtg-stat"><span>Pytanie</span><b>' + (i + 1) + '/' + QZ_N + '</b></div><div class="rtg-stat"><span>Punkty</span><b>' + pts + '</b></div><div class="rtg-stat"><span>Czas</span><b data-t>' + left + '</b></div></div>' +
          '<div class="bar"><i style="width:100%"></i></div>' +
          '<div class="cat">' + esc(q[0]) + '</div><p class="q">' + esc(q[1]) + '</p>' +
          opts.map(function (o) { return '<button class="a" data-o="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') +
          '<div data-info></div>';
        var tEl = box.querySelector('[data-t]'), bar = box.querySelector('.bar i');
        timer = setInterval(function () {
          left -= 0.25;
          if (left <= 0) { left = 0; answer(null); }
          tEl.textContent = Math.ceil(left); bar.style.width = (left / QZ_T * 100) + '%';
        }, 250);
      }
      function answer(choice) {
        if (answered) return; answered = true; clearInterval(timer); timer = null;
        var q = set[i], ok = choice === q[2];
        if (ok) { var add = 100 + Math.round(left * 10); pts += add; good++; ctx.vibrate(15); }
        else ctx.vibrate(60);
        Array.prototype.forEach.call(box.querySelectorAll('.a'), function (b) {
          b.disabled = true;
          var v = b.getAttribute('data-o');
          if (v === q[2]) b.classList.add('ok'); else if (v === choice) b.classList.add('no');
        });
        box.querySelector('[data-info]').innerHTML = '<p class="info">' + (choice == null ? '⏱️ Koniec czasu. ' : ok ? '✅ Dobrze! ' : '❌ Niestety. ') + esc(q[6]) + '</p>' +
          '<div class="rtg-row"><button class="rtg-btn" data-a="next">' + (i + 1 < QZ_N ? 'Dalej' : 'Wynik') + '</button></div>';
      }
      function next() { i++; if (i < QZ_N) show(); else end(); }
      function end() {
        stop();
        var r = ctx.reportScore(pts);
        var msg = good >= 9 ? 'Mistrz wiedzy! 🏆' : good >= 7 ? 'Świetnie! 🎉' : good >= 4 ? 'Nieźle! 👍' : 'Spróbuj jeszcze raz 💪';
        box.innerHTML = '<div class="start"><div style="font-size:3rem">' + (good >= 7 ? '🏆' : '📚') + '</div><h3>' + msg + '</h3>' +
          '<p class="info">Poprawne odpowiedzi: <b>' + good + '/' + QZ_N + '</b><br>Wynik: <b>' + pts + ' pkt</b>' + (r.best === pts && pts > 0 ? ' · nowy rekord!' : '') + '</p>' +
          '<button class="rtg-btn" data-a="go">Zagraj jeszcze raz</button></div>';
      }
      box.addEventListener('click', function (e) {
        var t = e.target.closest ? e.target.closest('[data-o],[data-a]') : null; if (!t) return;
        if (t.hasAttribute('data-o')) answer(t.getAttribute('data-o'));
        var a = t.getAttribute('data-a');
        if (a === 'go') begin(); else if (a === 'next') next();
      });
      intro();
      return { destroy: stop };
    }
  });

  /* ============================================================
     KAMIEŃ, PAPIER, NOŻYCE
     ============================================================ */
  var RPS = [{ k: 'r', e: '✊', n: 'Kamień' }, { k: 'p', e: '✋', n: 'Papier' }, { k: 's', e: '✌️', n: 'Nożyce' }];
  var BEATS = { r: 's', p: 'r', s: 'p' };
  Q.push({
    id: 'rps', name: 'Kamień, papier, nożyce', icon: '✊', color: '#ef4444', author: 'agent-1',
    desc: 'Pokonaj komputer. Rekord to najdłuższa seria zwycięstw.',
    formatScore: function (n) { return n + ' ' + plural(n, 'wygrana', 'wygrane', 'wygranych') + ' z rzędu'; },
    start: function (host, ctx) {
      ensureCSS();
      var LS = 'rt-games-rps-hist', hist = [], me = 0, cpu = 0, streak = 0, busy = false, t = null;
      try { hist = JSON.parse(localStorage.getItem(LS) || '[]').slice(-30); } catch (e) { hist = []; }
      var box = el('div', 'rtg-rps',
        '<div class="rtg-stats" style="width:100%"><div class="rtg-stat"><span>Ty</span><b data-me>0</b></div><div class="rtg-stat"><span>Komputer</span><b data-cpu>0</b></div><div class="rtg-stat"><span>Seria</span><b data-st>0</b></div></div>' +
        '<div class="arena"><div><div class="hand" data-hme>❔</div><div class="who">Ty</div></div><div class="vs">VS</div><div><div class="hand" data-hcpu>❔</div><div class="who">Komputer</div></div></div>' +
        '<div class="res" data-res>Wybierz ruch</div>' +
        '<div class="pick">' + RPS.map(function (x) { return '<button data-k="' + x.k + '">' + x.e + '<span>' + x.n + '</span></button>'; }).join('') + '</div>' +
        '<div class="rtg-row" style="margin-top:12px"><button class="rtg-btn ghost" data-reset>Od nowa</button></div>');
      host.appendChild(box);
      var q = function (s) { return box.querySelector(s); };
      function cpuPick() {
        // komputer lekko „uczy się” Twoich nawyków (ostatnie ruchy), ale z dużą dawką losowości
        if (hist.length >= 4 && Math.random() < 0.4) {
          var cnt = { r: 0, p: 0, s: 0 };
          hist.slice(-12).forEach(function (h) { cnt[h]++; });
          var fav = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0];
          for (var k in BEATS) if (BEATS[k] === fav) return k; // to, co bije Twój ulubiony ruch
        }
        return RPS[Math.floor(Math.random() * 3)].k;
      }
      function byK(k) { for (var i = 0; i < RPS.length; i++) if (RPS[i].k === k) return RPS[i]; }
      function play(k) {
        if (busy) return; busy = true;
        Array.prototype.forEach.call(box.querySelectorAll('.pick button'), function (b) { b.disabled = true; });
        var hm = q('[data-hme]'), hc = q('[data-hcpu]');
        hm.textContent = '✊'; hc.textContent = '✊'; hm.classList.add('shake'); hc.classList.add('shake');
        q('[data-res]').textContent = 'Kamień… papier… nożyce…';
        var c = cpuPick();
        t = setTimeout(function () {
          hm.classList.remove('shake'); hc.classList.remove('shake');
          hm.textContent = byK(k).e; hc.textContent = byK(c).e;
          hist.push(k); hist = hist.slice(-30);
          try { localStorage.setItem(LS, JSON.stringify(hist)); } catch (e) {}
          var res;
          if (k === c) res = '🤝 Remis';
          else if (BEATS[k] === c) { me++; streak++; res = '🎉 Wygrywasz!'; ctx.vibrate(20); var r = ctx.reportScore(streak); if (r.isRecord && streak >= 3) ctx.toast('Nowy rekord serii: ' + streak + '! 🏆'); }
          else { cpu++; streak = 0; res = '😬 Komputer wygrywa'; ctx.vibrate(60); }
          q('[data-res]').textContent = res;
          q('[data-me]').textContent = me; q('[data-cpu]').textContent = cpu; q('[data-st]').textContent = streak;
          Array.prototype.forEach.call(box.querySelectorAll('.pick button'), function (b) { b.disabled = false; });
          busy = false;
        }, 520);
      }
      box.querySelector('.pick').addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-k]'); if (b) play(b.getAttribute('data-k')); });
      q('[data-reset]').addEventListener('click', function () {
        me = cpu = streak = 0; q('[data-me]').textContent = 0; q('[data-cpu]').textContent = 0; q('[data-st]').textContent = 0;
        q('[data-hme]').textContent = '❔'; q('[data-hcpu]').textContent = '❔'; q('[data-res]').textContent = 'Wybierz ruch';
      });
      return { destroy: function () { clearTimeout(t); } };
    }
  });
})();
