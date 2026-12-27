/* ============================================================
   RT — Tryb lekki (rise-lite.js), agent 1, v3.46.14
   Ładowany SYNCHRONICZNIE (bez defer) przed modułami rise-*.js.

   1. Rozpoznaje urządzenie: pamięć (navigator.deviceMemory), rdzenie,
      wersja Androida i WebView z UA, oszczędzanie danych, krótki test CPU.
   2. Słabe urządzenie => Tryb lekki (automatycznie, można zmienić w Opcjach):
      - szkło interfejsu 'none', bez rozmycia tła (backdrop-filter),
        bez ozdobnych animacji i przejść,
      - ciężkie moduły (QR/ekran, dźwięk, sygnał połączeń, Muzyka)
        ładują się PÓŹNIEJ, gdy aplikacja już działa — nie blokują startu,
      - Kreator gier + szablony nie ładują się wcale (gry wbudowane zostają).
   3. Pełny tryb: tagi wstawiane document.write w tym samym miejscu
      co wcześniej => mocne telefony działają dokładnie jak dotąd.

   API: window.RT_LITE = { on, mode, reason[], info{}, set(mode), tag(src),
                           loadLater(), every(baseMs, liteMs?), factor, version }
        zdarzenie window 'rt-lite' (detail = RT_LITE) po starcie.
        html[data-rt-lite="1"] gdy tryb lekki jest włączony.
   localStorage 'rt-lite-v1' = { mode:'auto'|'on'|'off', det:{...}, t, prevGlass, told }
   ============================================================ */
(function () {
  'use strict';
  if (window.RT_LITE) return;

  var KEY = 'rt-lite-v1', GLASS = 'rises-glass-style', VER = '1.0.0';
  var DET_TTL = 7 * 24 * 3600 * 1000;

  /* moduły ładowane później w trybie lekkim (kolejność ma znaczenie) */
  var LATER = ['rise-music.js', 'rise-sound-xfer.js', 'rise-call-signal.js', 'rise-visual-libs.js', 'rise-visual-xfer.js'];
  /* moduły pomijane w trybie lekkim */
  var OFF = ['rise-games-templates.js', 'rise-games-templates2.js', 'rise-games-creator.js'];

  function read() { try { var v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } }
  function write(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }

  /* ---------- rozpoznanie urządzenia ---------- */
  function bench() {
    try {
      var t0 = (performance && performance.now) ? performance.now() : Date.now();
      var a = 0, arr = [];
      for (var i = 0; i < 200000; i++) { a += Math.sqrt(i) * Math.sin(i); }
      for (var j = 0; j < 4000; j++) arr.push((j * 7919) % 4001);
      arr.sort(function (x, y) { return x - y; });
      var s = JSON.stringify({ a: a, b: arr.slice(0, 50) }); JSON.parse(s);
      var t1 = (performance && performance.now) ? performance.now() : Date.now();
      return Math.round((t1 - t0) * 10) / 10;
    } catch (e) { return null; }
  }
  function detect() {
    var ua = navigator.userAgent || '';
    var m = /Android\s+(\d+(?:\.\d+)?)/i.exec(ua), c = /Chrome\/(\d+)/.exec(ua);
    var conn = navigator.connection || {};
    return {
      mem: typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : null,
      cores: typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : null,
      android: m ? parseFloat(m[1]) : null,
      chrome: c ? parseInt(c[1], 10) : null,
      screen: (screen && screen.width ? screen.width + '×' + screen.height : '?') + ' @' + (window.devicePixelRatio || 1),
      saveData: !!conn.saveData,
      ms: bench()
    };
  }
  function weakReasons(d) {
    var r = [];
    if (d.mem != null && d.mem <= 2) r.push('mało pamięci (' + d.mem + ' GB)');
    if (d.cores != null && d.cores <= 4 && (d.mem == null || d.mem <= 3)) r.push('słaby procesor (' + d.cores + ' ' + plCores(d.cores) + ')');
    if (d.android != null && d.android < 9) r.push('stary Android (' + d.android + ')');
    if (d.chrome != null && d.chrome < 90) r.push('stary WebView (Chrome ' + d.chrome + ')');
    if (d.ms != null && d.ms > 35) r.push('wolny test CPU (' + d.ms + ' ms)');
    if (d.saveData) r.push('włączone oszczędzanie danych');
    return r;
  }

  var st = read();
  if (['auto', 'on', 'off'].indexOf(st.mode) < 0) st.mode = 'auto';
  if (!st.det || !st.t || Date.now() - st.t > DET_TTL || st.v !== VER) { st.det = detect(); st.t = Date.now(); st.v = VER; }
  var reasons = weakReasons(st.det);
  var on = st.mode === 'on' || (st.mode === 'auto' && reasons.length > 0);

  /* szkło: w trybie lekkim 'none', poprzedni wybór zapamiętany i przywracany */
  try {
    var g = localStorage.getItem(GLASS);
    if (on) {
      if (st.prevGlass === undefined) st.prevGlass = g;
      if (g !== 'none') localStorage.setItem(GLASS, 'none');
    } else if (st.prevGlass !== undefined) {
      if (st.prevGlass == null) localStorage.removeItem(GLASS); else localStorage.setItem(GLASS, st.prevGlass);
      delete st.prevGlass;
    }
  } catch (e) {}
  write(st);

  var root = document.documentElement;
  if (on) {
    root.setAttribute('data-rt-lite', '1');
    root.setAttribute('data-rise-glass', 'none');
    var css = document.createElement('style'); css.id = 'rt-lite-style';
    css.textContent = [
      'html[data-rt-lite="1"] *,html[data-rt-lite="1"] *::before,html[data-rt-lite="1"] *::after{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;animation-duration:.01ms!important;animation-iteration-count:1!important;animation-delay:0s!important;transition-duration:.01ms!important;transition-delay:0s!important;scroll-behavior:auto!important}',
      /* wskaźniki ładowania mają się dalej kręcić */
      'html[data-rt-lite="1"] [class*="spin"],html[data-rt-lite="1"] [class*="spin"]::before,html[data-rt-lite="1"] [class*="loader"],html[data-rt-lite="1"] [class*="typing"] *{animation-duration:1s!important;animation-iteration-count:infinite!important}',
      'html[data-rt-lite="1"] .rise-liquid-lens{box-shadow:none!important}'
    ].join('\n');
    (document.head || root).appendChild(css);
  }

  /* ---------- ładowanie modułów ---------- */
  var queued = [], skipped = [], loading = false, loaded = {};
  function writeTag(src) { document.write('<script src="' + src + '" defer><\/script>'); }
  function tag(src) {
    src = String(src);
    if (!on) { try { writeTag(src); } catch (e) { addScript(src); } return; }
    if (OFF.indexOf(src) >= 0) { skipped.push(src); return; }
    if (LATER.indexOf(src) >= 0) { queued.push(src); return; }
    try { writeTag(src); } catch (e) { addScript(src); }
  }
  function addScript(src, cb) {
    if (loaded[src]) { cb && cb(); return; }
    loaded[src] = 1;
    var s = document.createElement('script');
    s.src = src; s.async = false;
    s.onload = s.onerror = function () { cb && cb(); };
    document.body.appendChild(s);
  }
  function loadLater(only) {
    var list = only ? queued.filter(function (x) { return only.indexOf(x) >= 0; }) : queued.slice();
    list.forEach(function (src) { addScript(src); });
    if (!only) loading = true;
  }
  function scheduleLater() {
    if (!on || !queued.length) return;
    var go = function () {
      if (loading) return;
      if (window.requestIdleCallback) requestIdleCallback(function () { loadLater(); }, { timeout: 5000 });
      else loadLater();
    };
    if (document.readyState === 'complete') setTimeout(go, 4000);
    else window.addEventListener('load', function () { setTimeout(go, 4000); });
    // Muzyka od razu, jeśli ktoś wejdzie w zakładkę wcześniej
    document.addEventListener('click', function (e) {
      try {
        var t = e.target && e.target.closest && e.target.closest('.tab-item');
        if (t && /Muzyka|Music/i.test(t.textContent || '')) loadLater(['rise-music.js']);
      } catch (er) {}
    }, true);
  }

  function setMode(mode) {
    if (['auto', 'on', 'off'].indexOf(mode) < 0) return;
    var s = read(); s.mode = mode; write(s);
  }

  var API = window.RT_LITE = {
    version: VER, on: on, mode: st.mode, reason: reasons, info: st.det,
    later: LATER.slice(), off: OFF.slice(), skipped: skipped, queued: queued,
    set: setMode, tag: tag, loadLater: loadLater,
    /* interwały: setInterval(fn, RT_LITE.every(5000)) -> 5000 w pełnym, 15000 w lekkim;
       RT_LITE.every(5000, 12000) -> własna wartość w lekkim; RT_LITE.every(2000, 0) -> 0 = "wyłącz" (moduł sam decyduje).
       Zmiana trybu działa dopiero po restarcie aplikacji, więc timerów nie trzeba restartować. */
    factor: 3,
    every: function (baseMs, liteMs) {
      baseMs = +baseMs || 0;
      if (!on) return baseMs;
      if (liteMs != null && isFinite(+liteMs)) return +liteMs;
      return Math.round(baseMs * API.factor);
    },
    redetect: function () { var s = read(); s.det = detect(); s.t = Date.now(); write(s); return s.det; }
  };

  /* ---------- UI: karta w Opcjach, komunikat, karta w Grach ---------- */
  var UI_CSS = [
    '#rt-lite-card .rtl-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border:1px solid var(--border-subtle,#e4e7ee);border-radius:12px;background-color:var(--bg-surface,#fff)}',
    '#rt-lite-card label{font-size:.85rem;font-weight:600}',
    '#rt-lite-card .rtl-st{margin:8px 2px 0;font-size:.76rem;line-height:1.45;color:var(--text-muted,#6b7385)}',
    '#rt-lite-card .rtl-st b{color:var(--text-primary,#1b2333)}',
    '#rt-lite-card .rtl-ok{display:none;margin-top:10px;border:0;border-radius:12px;padding:10px 14px;font:inherit;font-weight:800;font-size:.84rem;background-color:#f5c518;color:#241a08;cursor:pointer}',
    '#rt-lite-card .rtl-ok.on{display:inline-block}',
    '#rt-lite-toast{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:2147483000;max-width:88%;background-color:#111827;color:#fff;font-size:.82rem;font-weight:600;line-height:1.4;padding:11px 14px;border-radius:14px;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.25)}'
  ].join('\n');
  function ensureUiCss() {
    if (document.getElementById('rt-lite-ui')) return;
    var s = document.createElement('style'); s.id = 'rt-lite-ui'; s.textContent = UI_CSS; (document.head || root).appendChild(s);
  }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function plCores(n) { var a = n % 10, b = n % 100; return n === 1 ? 'rdzeń' : (a >= 2 && a <= 4 && (b < 10 || b >= 20)) ? 'rdzenie' : 'rdzeni'; }
  function infoText() {
    var d = st.det || {}, p = [];
    if (d.mem != null) p.push('pamięć ~' + d.mem + ' GB');
    if (d.cores != null) p.push(d.cores + ' ' + plCores(d.cores));
    if (d.android != null) p.push('Android ' + d.android);
    if (d.ms != null) p.push('test CPU ' + d.ms + ' ms');
    return p.join(' · ');
  }
  function mountCard() {
    var tab = document.querySelector('.settings-tab'); if (!tab) return;
    var content = tab.querySelector('.settings-content'); if (!content || content.querySelector('#rt-lite-card')) return;
    ensureUiCss();
    var card = document.createElement('section');
    card.id = 'rt-lite-card'; card.className = 'settings-group';
    card.innerHTML =
      '<h3>TRYB LEKKI</h3>' +
      '<div class="rtl-row"><label for="rt-lite-select">Tryb lekki</label>' +
      '<select id="rt-lite-select" class="settings-select">' +
      '<option value="auto">Automatycznie</option><option value="on">Zawsze włączony</option><option value="off">Wyłączony</option></select></div>' +
      '<p class="rtl-st">Teraz: <b>' + (on ? 'włączony' : 'wyłączony') + '</b>' +
      (st.mode === 'auto' ? (reasons.length ? ' — wykryto: ' + esc(reasons.join(', ')) : ' — urządzenie jest wystarczająco mocne') : ' — ustawione ręcznie') +
      '.<br>Urządzenie: ' + esc(infoText()) + '.<br>' +
      'W trybie lekkim: bez efektu szkła, rozmycia i animacji; Muzyka, przekaz QR/dźwiękiem i sygnał połączeń wczytują się chwilę po starcie; Kreator gier jest wyłączony (gry działają).</p>' +
      '<button type="button" class="rtl-ok">Zastosuj i uruchom ponownie</button>';
    var sel = card.querySelector('select'), ok = card.querySelector('.rtl-ok');
    sel.value = st.mode;
    sel.addEventListener('change', function () { ok.classList.toggle('on', sel.value !== st.mode); });
    ok.addEventListener('click', function () { setMode(sel.value); try { location.reload(); } catch (e) {} });
    var glass = content.querySelector('#rises-glass-settings');
    if (glass && glass.nextSibling) content.insertBefore(card, glass.nextSibling);
    else if (glass) content.appendChild(card);
    else content.insertBefore(card, content.firstChild);
  }
  function toastOnce() {
    if (!on || st.mode !== 'auto' || st.told) return;
    var s = read(); s.told = Date.now(); write(s); st.told = s.told;
    setTimeout(function () {
      ensureUiCss();
      var t = document.createElement('div'); t.id = 'rt-lite-toast';
      t.textContent = 'Wykryto słabsze urządzenie — włączono Tryb lekki, żeby RT działał płynniej. Zmienisz to w Opcjach.';
      document.body.appendChild(t);
      t.addEventListener('click', function () { t.remove(); });
      setTimeout(function () { try { t.remove(); } catch (e) {} }, 7000);
    }, 5000);
  }
  function gamesCard() {
    if (!on || skipped.indexOf('rise-games-creator.js') < 0) return;
    (window.RISE_GAMES_QUEUE = window.RISE_GAMES_QUEUE || []).push({
      id: 'studio-lite', name: 'Stwórz grę', icon: '➕', color: '#94a3b8', pin: true, author: 'agent-1',
      desc: 'Wyłączone w Trybie lekkim',
      start: function (host) {
        var w = document.createElement('div');
        w.style.cssText = 'padding:28px 22px;text-align:center;line-height:1.5';
        w.innerHTML = '<div style="font-size:2.4rem">🪶</div><h3 style="margin:8px 0">Kreator gier jest wyłączony</h3>' +
          '<p style="font-size:.85rem;color:var(--text-muted,#6b7385);margin:0 0 16px">Na tym urządzeniu działa Tryb lekki, żeby RT był szybszy. Kreator (AI i własny kod) jest dostępny w pełnej wersji.</p>' +
          '<button type="button" style="border:0;border-radius:12px;padding:11px 16px;font:inherit;font-weight:800;background-color:#f5c518;color:#241a08">Wyłącz Tryb lekki i uruchom ponownie</button>';
        w.querySelector('button').addEventListener('click', function () { setMode('off'); try { location.reload(); } catch (e) {} });
        host.appendChild(w);
        return { destroy: function () { try { w.remove(); } catch (e) {} } };
      }
    });
  }

  function boot() {
    scheduleLater();
    gamesCard();
    toastOnce();
    var pend = 0;
    var tick = function () { pend = 0; try { mountCard(); } catch (e) {} };
    var soon = function () { if (!pend) pend = setTimeout(tick, 400); };
    try { new MutationObserver(soon).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    setInterval(tick, 2000); tick();
    try { window.dispatchEvent(new CustomEvent('rt-lite', { detail: API })); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
