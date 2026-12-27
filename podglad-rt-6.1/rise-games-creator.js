/* ============================================================
   RT — Kreator gier (rise-games-creator.js), agent 1, v3.46.10
   * Karta „Stwórz grę” w hubie Gry (rise-games.js >= 1.1.0).
   * Trzy sposoby: AI (edge function rt-game-ai), wklej/wpisz kod
     HTML/JS, szablony (window.RT_GAME_TEMPLATES, paczka agenta 2).
   * „Moje gry”: zapis w telefonie (localStorage) + kopia w chmurze
     (tabela rt_user_games, RLS: tylko właściciel).
   * BEZPIECZEŃSTWO: gra użytkownika działa WYŁĄCZNIE w iframe
     sandbox="allow-scripts" (bez allow-same-origin) + CSP bez sieci.
     Nie ma dostępu do localStorage aplikacji (klucz E2EE, sesja),
     wiadomości, konta ani internetu. Komunikacja tylko przez
     postMessage z mostkiem window.RT:
       RT.score(n)  RT.exit()  RT.toast(t)  RT.vibrate(ms)
       RT.save(obj) RT.load()  + zastępczy localStorage (64 KB/gra)
   ============================================================ */
(function () {
  'use strict';
  if (window.RT_GAME_CREATOR) return;

  var LS_GAMES = 'rt-user-games-v1';
  var LS_DATA = 'rt-ugame-data-';
  var LS_CONSENT = 'rt-game-user-api-consent-v1';
  var LS_DRAFT = 'rt-game-draft-v1';
  var MAX_HTML = 200000, MAX_DATA = 65536, MAX_GAMES = 60;
  var SB_REF = 'zxmnhbkqhupoaaocwzhw';
  var SB_URL = 'https://' + SB_REF + '.supabase.co';
  var SB_KEY = 'sb_publishable_wZDLcF79U5_urQcXmUneOw_eykEZ5Sb';
  var CONSENT_PROVIDER = 'openrouter-nvidia-v2';

  /* ---------- narzędzia ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function readJSON(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function newId() { var s = ''; var a = 'abcdefghijklmnopqrstuvwxyz0123456789'; for (var i = 0; i < 10; i++) s += a[Math.floor(Math.random() * a.length)]; return 'u-' + s; }
  function cleanName(s) { return String(s || '').replace(/[<>`]/g, '').trim().slice(0, 40) || 'Moja gra'; }
  function cleanIcon(s) { s = String(s || '').trim(); if (!s) return '🎮'; var arr = Array.from ? Array.from(s) : s.split(''); return arr.slice(0, 2).join('').slice(0, 8); }
  function nowIso() { return new Date().toISOString(); }

  /* ---------- sesja Supabase (tylko odczyt tokenu) ---------- */
  function session() {
    try {
      var ls = window.localStorage, key = null;
      for (var i = 0; i < ls.length; i++) { var k = ls.key(i); if (/^sb-.*-auth-token(\.0)?$/.test(k || '')) { key = k.replace(/\.0$/, ''); break; } }
      if (!key) return null;
      var raw = ls.getItem(key) || '';
      if (raw.charAt(0) !== '{') { var extra = ls.getItem(key + '.0'); if (extra) raw = extra; }
      var obj = JSON.parse(raw);
      var ses = obj && (obj.access_token ? obj : (obj.currentSession || null));
      if (!ses || !ses.access_token) return null;
      var b64 = ses.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      var p = JSON.parse(atob(b64));
      if (!p || !p.sub) return null;
      if (p.exp && p.exp * 1000 < Date.now() - 5000) return null;
      return { token: ses.access_token, uid: p.sub };
    } catch (e) { return null; }
  }

  /* ---------- magazyn gier ---------- */
  function loadGames() { var a = readJSON(LS_GAMES, []); return Array.isArray(a) ? a.filter(function (g) { return g && /^u-[a-z0-9]{4,24}$/.test(g.id) && typeof g.html === 'string'; }) : []; }
  function saveGames(list) { return writeJSON(LS_GAMES, list); }
  function getGame(id) { var l = loadGames(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }

  function upsertGame(g) {
    var list = loadGames(), found = false;
    for (var i = 0; i < list.length; i++) if (list[i].id === g.id) { list[i] = g; found = true; }
    if (!found) {
      if (list.filter(function (x) { return !x.deleted; }).length >= MAX_GAMES) return 'limit';
      list.unshift(g);
    }
    if (!saveGames(list)) return 'full';
    hubRegister(g);
    cloudPush(g);
    return 'ok';
  }
  function deleteGame(id) {
    var list = loadGames();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) {
      list[i] = { id: id, name: list[i].name, icon: list[i].icon, html: '', source: list[i].source || 'code', deleted: true, updated: nowIso() };
      cloudPush(list[i]);
    }
    saveGames(list);
    try { localStorage.removeItem(LS_DATA + id); } catch (e) {}
    try { window.RISE_GAMES && window.RISE_GAMES.unregister(id); } catch (e) {}
  }

  /* ---------- chmura (kopia zapasowa, tylko właściciel) ---------- */
  function cloudPush(g) {
    var s = session(); if (!s) return;
    try {
      fetch(SB_URL + '/rest/v1/rt_user_games?on_conflict=owner,id', {
        method: 'POST',
        headers: { apikey: SB_KEY, Authorization: 'Bearer ' + s.token, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ owner: s.uid, id: g.id, name: cleanName(g.name), icon: cleanIcon(g.icon), html: g.deleted ? '' : String(g.html || '').slice(0, MAX_HTML), source: g.source || 'code', deleted: !!g.deleted, updated_at: g.updated || nowIso() })
      }).catch(function () {});
    } catch (e) {}
  }
  var pulled = false;
  function cloudPull(done) {
    var s = session(); if (!s) { done && done(false); return; }
    fetch(SB_URL + '/rest/v1/rt_user_games?select=id,name,icon,html,source,deleted,updated_at&order=updated_at.desc&limit=200', {
      headers: { apikey: SB_KEY, Authorization: 'Bearer ' + s.token }
    }).then(function (r) { return r.ok ? r.json() : []; }).then(function (rows) {
      if (!Array.isArray(rows)) rows = [];
      var list = loadGames(), map = {}, changed = false;
      list.forEach(function (g) { map[g.id] = g; });
      rows.forEach(function (r) {
        var loc = map[r.id];
        var remoteNewer = !loc || String(r.updated_at) > String(loc.updated || '');
        if (!remoteNewer) { if (loc && String(r.updated_at) < String(loc.updated || '')) cloudPush(loc); return; }
        var g = { id: r.id, name: r.name, icon: r.icon, html: r.html || '', source: r.source, deleted: !!r.deleted, updated: r.updated_at };
        if (loc) { for (var i = 0; i < list.length; i++) if (list[i].id === r.id) list[i] = g; } else list.push(g);
        map[r.id] = g; changed = true;
        if (g.deleted) { try { window.RISE_GAMES && window.RISE_GAMES.unregister(g.id); } catch (e) {} }
        else hubRegister(g);
      });
      // lokalne gry, których nie ma w chmurze -> wyślij
      var remoteIds = {}; rows.forEach(function (r) { remoteIds[r.id] = 1; });
      list.forEach(function (g) { if (!remoteIds[g.id]) cloudPush(g); });
      if (changed) saveGames(list);
      pulled = true;
      done && done(changed);
    }).catch(function () { done && done(false); });
  }

  /* ---------- piaskownica ---------- */
  var CSP = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; worker-src blob:; form-action 'none'; base-uri 'none'";
  var BRIDGE = function () {
    var P = window.parent, D = window.__RT_DATA__ || {};
    delete window.__RT_DATA__;
    function post(m) { m.rt = 1; try { P.postMessage(m, '*'); } catch (e) {} }
    var store = (D && typeof D === 'object') ? D : {};
    var tm = null;
    function persist() { clearTimeout(tm); tm = setTimeout(function () { post({ t: 'save', data: store }); }, 250); }
    var has = Object.prototype.hasOwnProperty;
    var ls = {
      getItem: function (k) { k = String(k); return has.call(store, k) ? store[k] : null; },
      setItem: function (k, v) { store[String(k)] = String(v); persist(); },
      removeItem: function (k) { delete store[String(k)]; persist(); },
      clear: function () { store = {}; persist(); },
      key: function (i) { return Object.keys(store)[i] || null; }
    };
    try { Object.defineProperty(ls, 'length', { get: function () { return Object.keys(store).length; } }); } catch (e) {}
    var mem = {}, ss = {
      getItem: function (k) { return has.call(mem, k) ? mem[k] : null; }, setItem: function (k, v) { mem[String(k)] = String(v); },
      removeItem: function (k) { delete mem[k]; }, clear: function () { mem = {}; }, key: function (i) { return Object.keys(mem)[i] || null; }, length: 0
    };
    try { Object.defineProperty(window, 'localStorage', { value: ls, configurable: true }); } catch (e) {}
    try { Object.defineProperty(window, 'sessionStorage', { value: ss, configurable: true }); } catch (e) {}
    window.alert = function (s) { post({ t: 'toast', s: String(s).slice(0, 200) }); };
    window.confirm = function () { return true; };
    window.prompt = function (m, d) { return d == null ? '' : String(d); };
    window.RT = {
      score: function (n) { post({ t: 'score', n: Number(n) }); },
      exit: function () { post({ t: 'exit' }); },
      toast: function (s) { post({ t: 'toast', s: String(s).slice(0, 200) }); },
      vibrate: function (ms) { post({ t: 'vib', ms: Number(ms) || 20 }); },
      save: function (o) { try { store.__rt = JSON.stringify(o); persist(); } catch (e) {} },
      load: function () { try { return JSON.parse(store.__rt || 'null'); } catch (e) { return null; } }
    };
    window.addEventListener('error', function (e) { post({ t: 'err', s: String((e && e.message) || 'Błąd').slice(0, 200), l: (e && e.lineno) || 0 }); });
    window.addEventListener('unhandledrejection', function (e) { post({ t: 'err', s: String((e && e.reason && e.reason.message) || e.reason || 'Błąd').slice(0, 200), l: 0 }); });
  };

  function buildDoc(html, data) {
    var body = String(html || '').replace(/^\uFEFF/, '').replace(/^\s*<!doctype[^>]*>/i, '');
    var dataJson = JSON.stringify(data || {}).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    var looksHtml = /^\s*</.test(body);
    if (!looksHtml) body = '<body><script>\n' + body.replace(/<\/script/gi, '<\\/script') + '\n</script></body>';
    return '<!doctype html><html><head><meta charset="utf-8">' +
      '<meta http-equiv="Content-Security-Policy" content="' + CSP + '">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">' +
      '<style>html,body{margin:0;padding:0;height:100%;overscroll-behavior:none;-webkit-tap-highlight-color:transparent}</style>' +
      '<script>window.__RT_DATA__=' + dataJson + ';(' + BRIDGE.toString() + ')();</script>' +
      '</head>' + body;
  }

  /* uruchamia grę w piaskownicy wewnątrz host; zwraca {destroy} */
  function runSandbox(host, html, opt) {
    opt = opt || {};
    var frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.setAttribute('referrerpolicy', 'no-referrer');
    frame.setAttribute('allow', 'autoplay');
    frame.setAttribute('title', opt.title || 'Gra');
    frame.className = 'rtc-frame';
    var data = {};
    if (opt.id) { var d = readJSON(LS_DATA + opt.id, {}); if (d && typeof d === 'object') data = d; }
    frame.srcdoc = buildDoc(html, data);
    var errShown = 0;
    function onMsg(e) {
      if (!frame.contentWindow || e.source !== frame.contentWindow) return;
      var m = e.data; if (!m || m.rt !== 1 || typeof m.t !== 'string') return;
      if (m.t === 'score') {
        var n = Math.round(Number(m.n)); if (!isFinite(n)) return;
        n = Math.max(-1e9, Math.min(1e9, n));
        opt.onScore && opt.onScore(n);
      } else if (m.t === 'save' && opt.id) {
        try { var s = JSON.stringify(m.data || {}); if (s.length <= MAX_DATA) localStorage.setItem(LS_DATA + opt.id, s); else opt.onToast && opt.onToast('Gra zapisuje za dużo danych (limit 64 KB).'); } catch (er) {}
      } else if (m.t === 'exit') { opt.onExit && opt.onExit(); }
      else if (m.t === 'toast') { opt.onToast && opt.onToast(String(m.s || '').slice(0, 200)); }
      else if (m.t === 'vib') { try { navigator.vibrate && navigator.vibrate(Math.min(400, Math.max(5, Number(m.ms) || 20))); } catch (er) {} }
      else if (m.t === 'err') { errShown++; opt.onError && opt.onError(String(m.s || ''), Number(m.l) || 0, errShown); }
    }
    window.addEventListener('message', onMsg);
    host.appendChild(frame);
    return { frame: frame, destroy: function () { window.removeEventListener('message', onMsg); try { frame.srcdoc = ''; frame.remove(); } catch (e) {} } };
  }

  /* ---------- rejestracja w hubie ---------- */
  function asHubGame(g) {
    return {
      id: g.id, name: g.name, icon: g.icon || '🎮', color: '#7c3aed', user: true, author: 'Ty',
      desc: 'Twoja gra · ' + (g.source === 'ai' ? 'AI' : g.source === 'tpl' ? 'szablon' : 'kod'),
      start: function (host, ctx) {
        var cur = getGame(g.id) || g;
        host.style.background = '#000';
        var sb = runSandbox(host, cur.html, {
          id: g.id, title: cur.name,
          onScore: function (n) { ctx.reportScore(n); },
          onExit: function () { ctx.exit(); },
          onToast: function (t) { ctx.toast(t); },
          onError: function (s, l, k) { if (k === 1) ctx.toast('Błąd w grze: ' + s + (l ? ' (linia ' + l + ')' : '')); }
        });
        return { destroy: function () { sb.destroy(); host.style.background = ''; } };
      }
    };
  }
  function hubRegister(g) {
    if (!g || g.deleted) return;
    var H = window.RISE_GAMES;
    if (H && H.unregister) { H.unregister(g.id); H.register(asHubGame(g)); }
    else (window.RISE_GAMES_QUEUE = window.RISE_GAMES_QUEUE || []).push(asHubGame(g));
  }

  /* ---------- szablony ---------- */
  var STARTER = [
    { id: 'tpl-start', name: 'Pusty start', icon: '📄', desc: 'Minimalny szkielet z RT.score()', html:
'<!doctype html>\n<html lang="pl">\n<head>\n<meta charset="utf-8">\n<style>\n  body{margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:sans-serif;background:#111827;color:#fff}\n  button{font-size:22px;padding:14px 28px;border:0;border-radius:14px;background:#f5c518;color:#241a08;font-weight:800}\n</style>\n</head>\n<body>\n<h1 id="w">0</h1>\n<button id="b">Kliknij!</button>\n<script>\n  var punkty = 0;\n  document.getElementById("b").onclick = function () {\n    punkty++;\n    document.getElementById("w").textContent = punkty;\n    if (window.RT) RT.score(punkty);   // zapisuje rekord w RT\n  };\n</script>\n</body>\n</html>\n' },
    { id: 'tpl-tap', name: 'Łap kropki', icon: '🎯', desc: '30 sekund, łap pojawiające się kropki', html:
'<!doctype html>\n<html lang="pl"><head><meta charset="utf-8">\n<style>\nhtml,body{margin:0;height:100%;overflow:hidden;background:#0f172a;color:#fff;font-family:sans-serif;touch-action:none}\n#hud{position:fixed;top:0;left:0;right:0;display:flex;justify-content:space-between;padding:12px 16px;font-weight:800;font-size:18px}\n#dot{position:fixed;width:64px;height:64px;border-radius:50%;background:#f5c518;display:none}\n#ov{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;background:rgba(15,23,42,.9)}\nbutton{font-size:20px;padding:12px 26px;border:0;border-radius:14px;background:#f5c518;color:#241a08;font-weight:800}\n</style></head><body>\n<div id="hud"><span id="s">Punkty: 0</span><span id="t">30 s</span></div>\n<div id="dot"></div>\n<div id="ov"><h2>Łap kropki</h2><p>Dotknij żółtej kropki jak najwięcej razy w 30 sekund.</p><button id="go">Start</button></div>\n<script>\nvar dot=document.getElementById("dot"),ov=document.getElementById("ov"),pts=0,left=30,timer=null;\nfunction place(){var w=innerWidth-70,h=innerHeight-120;dot.style.left=(Math.random()*w+3)+"px";dot.style.top=(Math.random()*h+60)+"px";}\nfunction start(){pts=0;left=30;upd();ov.style.display="none";dot.style.display="block";place();clearInterval(timer);timer=setInterval(function(){left--;upd();if(left<=0)end();},1000);}\nfunction upd(){document.getElementById("s").textContent="Punkty: "+pts;document.getElementById("t").textContent=left+" s";}\nfunction end(){clearInterval(timer);dot.style.display="none";ov.innerHTML="<h2>Koniec!</h2><p>Wynik: "+pts+"</p><button id=go>Zagraj ponownie</button>";ov.style.display="flex";document.getElementById("go").onclick=start;if(window.RT)RT.score(pts);}\ndot.addEventListener("pointerdown",function(){pts++;upd();place();if(window.RT)RT.vibrate(15);});\ndocument.getElementById("go").onclick=start;\n</script></body></html>\n' }
  ];
  function templates() {
    var ext = Array.isArray(window.RT_GAME_TEMPLATES) ? window.RT_GAME_TEMPLATES : [];
    var seen = {}, out = [];
    STARTER.concat(ext).forEach(function (t) { if (t && t.id && typeof t.html === 'string' && !seen[t.id]) { seen[t.id] = 1; out.push(t); } });
    return out;
  }

  /* ---------- AI ---------- */
  function aiGenerate(prompt, previous) {
    var s = session();
    if (!s) return Promise.reject({ msg: 'Zaloguj się do RT, żeby tworzyć gry z AI.' });
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var to = setTimeout(function () { try { ctl && ctl.abort(); } catch (e) {} }, 170000);
    var body = { prompt: prompt, consent: true, consent_provider: CONSENT_PROVIDER };
    if (previous) body.previous = String(previous).slice(0, 80000);
    return fetch(SB_URL + '/functions/v1/rt-game-ai', {
      method: 'POST', signal: ctl ? ctl.signal : undefined,
      headers: { apikey: SB_KEY, Authorization: 'Bearer ' + s.token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) {
      clearTimeout(to);
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.ok && j && j.html) return j;
        var map = {
          401: 'Sesja wygasła — zaloguj się ponownie.',
          413: 'Kod jest za długi, żeby AI go poprawiło.',
          428: 'Potrzebna zgoda na wysłanie opisu do AI.',
          429: 'Dzienny limit gier z AI (5) został wykorzystany. Spróbuj jutro albo wklej własny kod.',
          502: 'AI nie zwróciło poprawnej gry. Spróbuj ponownie lub opisz grę inaczej.',
          503: 'AI jest chwilowo niedostępne.'
        };
        throw { msg: map[r.status] || ('Błąd AI (' + r.status + ').') };
      });
    }, function () { clearTimeout(to); throw { msg: 'Brak połączenia z AI albo przekroczono czas. Sprawdź internet i spróbuj ponownie.' }; });
  }

  /* ---------- style ---------- */
  var CSS = [
    '.rtc{position:absolute;inset:0;display:flex;flex-direction:column;background-color:var(--bg-app,#f6f7fb);color:var(--text-primary,#1b2333)}',
    '.rtc *{box-sizing:border-box}',
    '.rtc input,.rtc textarea{-webkit-user-select:text;user-select:text}',
    '.rtc-tabs{display:flex;gap:6px;padding:10px 12px 6px;overflow-x:auto;flex-shrink:0;-webkit-overflow-scrolling:touch}',
    '.rtc-tab{flex-shrink:0;border:1px solid var(--border-subtle,#e4e7ee);background-color:var(--bg-surface,#fff);color:inherit;border-radius:999px;padding:8px 13px;font:inherit;font-size:.8rem;font-weight:800;cursor:pointer}',
    '.rtc-tab.on{background-color:#7c3aed;border-color:#7c3aed;color:#fff}',
    '.rtc-body{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:6px 14px 120px}',
    '.rtc-card{background-color:var(--bg-surface,#fff);border:1px solid var(--border-subtle,#e4e7ee);border-radius:16px;padding:14px;margin:8px 0}',
    '.rtc h3{margin:0 0 6px;font-size:1rem;font-weight:900}',
    '.rtc p.m{margin:0 0 10px;font-size:.78rem;color:var(--text-muted,#6b7385);line-height:1.4}',
    '.rtc label.l{display:block;font-size:.72rem;font-weight:800;color:var(--text-muted,#6b7385);margin:8px 0 4px;text-transform:uppercase;letter-spacing:.04em}',
    '.rtc input.t,.rtc textarea{width:100%;border:1px solid var(--border-subtle,#d9dde6);border-radius:12px;padding:10px 12px;font:inherit;font-size:.92rem;background-color:var(--bg-surface,#fff);color:inherit;outline:none}',
    '.rtc input.t:focus,.rtc textarea:focus{border-color:#7c3aed}',
    '.rtc textarea.code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.74rem;line-height:1.45;min-height:280px;white-space:pre;overflow:auto;tab-size:2;background-color:#0f172a;color:#e2e8f0;border-color:#0f172a}',
    '.rtc textarea.pr{min-height:96px;resize:vertical}',
    '.rtc-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}',
    '.rtc-row2{display:flex;gap:8px}',
    '.rtc-row2 .ic{width:72px;flex-shrink:0;text-align:center}',
    '.rtc-b{border:none;border-radius:12px;padding:10px 14px;font:inherit;font-weight:800;font-size:.84rem;cursor:pointer;background-color:#f5c518;color:#241a08}',
    '.rtc-b.v{background-color:#7c3aed;color:#fff}',
    '.rtc-b.g{background-color:transparent;border:1px solid var(--border-subtle,#d9dde6);color:inherit}',
    '.rtc-b.r{background-color:#fee2e2;color:#b91c1c}',
    '.rtc-b[disabled]{opacity:.5}',
    '.rtc-chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}',
    '.rtc-chip{border:1px dashed #a78bfa;background-color:#f5f3ff;color:#5b21b6;border-radius:999px;padding:6px 10px;font:inherit;font-size:.74rem;font-weight:700;cursor:pointer}',
    '.rtc-note{font-size:.72rem;color:#166534;background-color:#dcfce7;border-radius:10px;padding:8px 10px;margin-top:10px;line-height:1.4}',
    '.rtc-warn{font-size:.74rem;color:#92400e;background-color:#fef3c7;border-radius:10px;padding:8px 10px;margin-top:10px;line-height:1.4}',
    '.rtc-err{font-size:.76rem;color:#b91c1c;background-color:#fee2e2;border-radius:10px;padding:8px 10px;margin-top:10px;line-height:1.4;white-space:pre-wrap}',
    '.rtc-cons{display:flex;gap:8px;align-items:flex-start;font-size:.74rem;line-height:1.4;margin-top:10px;color:var(--text-muted,#4b5563)}',
    '.rtc-cons input{margin-top:2px;width:18px;height:18px;flex-shrink:0}',
    '.rtc-spin{display:inline-block;width:16px;height:16px;border:3px solid rgba(255,255,255,.4);border-top-color:#fff;border-radius:50%;animation:rtcS 1s linear infinite;vertical-align:-3px;margin-right:6px}',
    '@keyframes rtcS{to{transform:rotate(360deg)}}',
    '.rtc-item{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--border-subtle,#eef0f4)}',
    '.rtc-item:first-of-type{border-top:none}',
    '.rtc-item .e{width:42px;height:42px;border-radius:12px;background-color:#7c3aed;color:#fff;display:flex;align-items:center;justify-content:center;font-size:1.3rem;flex-shrink:0}',
    '.rtc-item .n{flex:1;min-width:0}',
    '.rtc-item .n b{display:block;font-size:.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.rtc-item .n span{font-size:.7rem;color:var(--text-muted,#6b7385)}',
    '.rtc-item .a{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}',
    '.rtc-item .a .rtc-b{padding:7px 10px;font-size:.74rem}',
    '.rtc-empty{text-align:center;padding:26px 10px;color:var(--text-muted,#6b7385);font-size:.85rem}',
    '.rtc-prev{position:absolute;inset:0;z-index:20;display:flex;flex-direction:column;background-color:#000}',
    '.rtc-pbar{display:flex;align-items:center;gap:8px;padding:8px 10px;background-color:#111827;color:#fff;flex-shrink:0}',
    '.rtc-pbar b{flex:1;font-size:.85rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.rtc-pbar .sc{font-size:.74rem;font-weight:800;color:#241a08;background-color:#f5c518;border-radius:999px;padding:3px 9px}',
    '.rtc-pbar .rtc-b{padding:7px 12px}',
    '.rtc-phost{flex:1;position:relative;min-height:0}',
    '.rtc-perr{position:absolute;left:8px;right:8px;bottom:8px;z-index:2;font-size:.72rem;color:#fff;background-color:rgba(185,28,28,.92);border-radius:10px;padding:8px 10px;white-space:pre-wrap;max-height:30%;overflow:auto}',
    '.rtc-frame{position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background-color:#fff}',
    '.rtc-toast{position:absolute;left:50%;top:64px;transform:translateX(-50%);background-color:rgba(17,24,39,.94);color:#fff;font-size:.8rem;font-weight:600;padding:9px 14px;border-radius:12px;pointer-events:none;opacity:0;transition:opacity .2s;z-index:30;max-width:88%;text-align:center}',
    '.rtc-toast.on{opacity:1}'
  ].join('\n');
  function ensureCSS() {
    if (document.getElementById('rtc-style')) return;
    var s = document.createElement('style'); s.id = 'rtc-style'; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  function copyText(t) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return fallback(); }); } catch (e) {}
    return Promise.resolve(fallback());
    function fallback() {
      try { var ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); var ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; }
    }
  }

  var IDEAS = [
    'Flappy z rakietą omijającą asteroidy, coraz szybciej',
    'Łapanie spadających owoców koszykiem, bomby odejmują życie',
    'Arkanoid z cegłami w kolorach RT',
    'Gra w zgadywanie stolic Europy, 10 pytań',
    'Skakanie po platformach w górę jak Doodle Jump',
    'Wyścig: omijaj samochody na 3 pasach'
  ];

  /* ---------- studio ---------- */
  function startStudio(host, ctx) {
    ensureCSS();
    if (!pulled) cloudPull(function (ch) { if (ch && view === 'mine') paint(); });
    var root = el('div', 'rtc');
    var tabs = el('div', 'rtc-tabs');
    var body = el('div', 'rtc-body');
    var toastEl = el('div', 'rtc-toast');
    root.appendChild(tabs); root.appendChild(body); root.appendChild(toastEl);
    host.appendChild(root);
    var toastT = null;
    function toast(t) { toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 2200); }

    var draft = readJSON(LS_DRAFT, null) || { id: null, name: '', icon: '🎮', html: '', source: 'code' };
    var view = draft.html ? 'code' : 'ai';
    var busy = false, preview = null, alive = true;
    function saveDraft() { writeJSON(LS_DRAFT, draft); }

    function paintTabs() {
      var T = [['ai', '✨ Stwórz z AI'], ['code', '⌨️ Kod'], ['tpl', '📋 Szablony'], ['mine', '🗂 Moje gry (' + loadGames().filter(function (g) { return !g.deleted; }).length + ')']];
      tabs.innerHTML = T.map(function (t) { return '<button class="rtc-tab' + (view === t[0] ? ' on' : '') + '" data-v="' + t[0] + '">' + esc(t[1]) + '</button>'; }).join('');
    }
    tabs.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-v]'); if (b && !busy) { view = b.getAttribute('data-v'); paint(); } });

    function paint() {
      if (!alive) return;
      paintTabs();
      body.scrollTop = 0;
      if (view === 'ai') paintAI(); else if (view === 'code') paintCode(); else if (view === 'tpl') paintTpl(); else paintMine();
    }

    /* --- AI --- */
    function paintAI() {
      var consent = readJSON(LS_CONSENT, false) === true;
      var s = session();
      body.innerHTML =
        '<div class="rtc-card"><h3>✨ Opisz grę, AI ją napisze</h3>' +
        '<p class="m">Napisz po polsku, w co chcesz grać: zasady, sterowanie, styl. AI przygotuje gotową grę, którą możesz przetestować, poprawić i zapisać w „Moich grach”.</p>' +
        '<textarea class="pr" id="rtcP" maxlength="1500" placeholder="np. Gra, w której sterujesz żabą i omijasz samochody. Im dłużej przeżyjesz, tym więcej punktów."></textarea>' +
        '<div class="rtc-chips">' + IDEAS.map(function (x, i) { return '<button class="rtc-chip" data-i="' + i + '">' + esc(x) + '</button>'; }).join('') + '</div>' +
        (consent ? '' : '<label class="rtc-cons"><input type="checkbox" id="rtcC"><span>Zgadzam się, aby opis gry został wysłany do dostawcy AI wybranego w API AI · RT ID, a bez konfiguracji do dotychczasowego dostawcy OpenRouter/NVIDIA (może być płatny) w celu napisania kodu. Nie wpisuj danych osobowych.</span></label>') +
        (s ? '' : '<div class="rtc-warn">Aby korzystać z AI, musisz być zalogowany w RT. Kod możesz wklejać bez logowania.</div>') +
        '<div class="rtc-row"><button class="rtc-b v" id="rtcGo">✨ Wygeneruj grę</button></div>' +
        '<div id="rtcOut"></div>' +
        '<p class="m" style="margin-top:10px">Limit: 5 gier z AI dziennie. Generowanie trwa zwykle 10–60 sekund. Wygenerowany kod uruchamia się w zamkniętej piaskownicy — bez internetu i bez dostępu do Twojego konta.</p></div>';
      var P = body.querySelector('#rtcP');
      P.value = draft.lastPrompt || '';
      body.querySelector('.rtc-chips').addEventListener('click', function (e) { var c = e.target.closest('[data-i]'); if (c) { P.value = IDEAS[+c.getAttribute('data-i')]; P.focus(); } });
      body.querySelector('#rtcGo').addEventListener('click', function () {
        var txt = P.value.trim();
        var out = body.querySelector('#rtcOut');
        if (txt.length < 4) { out.innerHTML = '<div class="rtc-err">Opisz grę trochę dokładniej (min. 4 znaki).</div>'; return; }
        var C = body.querySelector('#rtcC');
        if (C && !C.checked) { out.innerHTML = '<div class="rtc-err">Zaznacz zgodę na wysłanie opisu do AI.</div>'; return; }
        if (C) writeJSON(LS_CONSENT, true);
        draft.lastPrompt = txt; saveDraft();
        runAI(txt, null, this, out);
      });
    }

    function runAI(txt, previous, btn, out) {
      if (busy) return;
      busy = true; btn.disabled = true;
      var label = btn.innerHTML;
      btn.innerHTML = '<span class="rtc-spin"></span>AI pisze grę…';
      out.innerHTML = '<div class="rtc-note">To może potrwać do minuty. Nie zamykaj tego ekranu.</div>';
      aiGenerate(txt, previous).then(function (j) {
        busy = false; if (!alive) return;
        draft = { id: previous ? draft.id : null, name: previous ? (draft.name || j.name) : j.name, icon: previous ? (draft.icon || j.icon) : j.icon, html: j.html, source: 'ai', lastPrompt: draft.lastPrompt };
        saveDraft();
        view = 'code'; paint();
        toast(previous ? 'AI poprawiło grę — przetestuj ją' : 'Gra gotowa! Przetestuj i zapisz');
        openPreview();
      }, function (er) {
        busy = false; if (!alive) return;
        btn.disabled = false; btn.innerHTML = label;
        out.innerHTML = '<div class="rtc-err">' + esc(er && er.msg || 'Nie udało się.') + '</div>';
      });
    }

    /* --- KOD --- */
    function paintCode() {
      body.innerHTML =
        '<div class="rtc-card"><h3>' + (draft.id ? '✏️ Edytujesz: ' + esc(draft.name) : '⌨️ Wklej albo napisz kod gry') + '</h3>' +
        '<p class="m">HTML z &lt;script&gt; albo sam JavaScript. Wynik zapiszesz wywołując <b>RT.score(punkty)</b>. Kod działa w piaskownicy: bez internetu i bez dostępu do konta.</p>' +
        '<div class="rtc-row2"><div style="flex:1"><label class="l">Nazwa</label><input class="t" id="rtcN" maxlength="40" placeholder="Moja gra"></div>' +
        '<div class="ic"><label class="l">Ikona</label><input class="t" id="rtcI" maxlength="8" style="text-align:center"></div></div>' +
        '<label class="l">Kod</label><textarea class="code" id="rtcK" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" placeholder="&lt;!doctype html&gt;&#10;&lt;html&gt;…&lt;/html&gt;"></textarea>' +
        '<div class="rtc-row">' +
        '<button class="rtc-b" id="rtcT">▶ Testuj</button>' +
        '<button class="rtc-b v" id="rtcS">💾 ' + (draft.id ? 'Zapisz zmiany' : 'Dodaj do Moich gier') + '</button>' +
        '<button class="rtc-b g" id="rtcV">📋 Wklej</button>' +
        '<button class="rtc-b g" id="rtcF">📂 Z pliku</button>' +
        '<button class="rtc-b g" id="rtcX">🗑 Nowa</button>' +
        '</div><input type="file" id="rtcFile" accept=".html,.htm,.js,.txt,text/html,text/plain" style="display:none">' +
        '<div id="rtcMsg"></div></div>' +
        '<div class="rtc-card"><h3>✨ Popraw z AI</h3><p class="m">Napisz, co zmienić w tym kodzie (np. „dodaj poziomy trudności”, „napraw sterowanie dotykiem”).</p>' +
        '<textarea class="pr" id="rtcFix" maxlength="1500" style="min-height:64px" placeholder="Co poprawić?"></textarea>' +
        '<div class="rtc-row"><button class="rtc-b v" id="rtcFixGo">✨ Popraw grę</button></div><div id="rtcFixOut"></div></div>';
      var N = body.querySelector('#rtcN'), I = body.querySelector('#rtcI'), K = body.querySelector('#rtcK'), M = body.querySelector('#rtcMsg');
      N.value = draft.name || ''; I.value = draft.icon || '🎮'; K.value = draft.html || '';
      function sync() { draft.name = N.value; draft.icon = I.value; draft.html = K.value; saveDraft(); }
      N.addEventListener('input', sync); I.addEventListener('input', sync); K.addEventListener('input', sync);
      K.addEventListener('keydown', function (e) {
        if (e.key === 'Tab') { e.preventDefault(); var s = K.selectionStart, en = K.selectionEnd; K.value = K.value.slice(0, s) + '  ' + K.value.slice(en); K.selectionStart = K.selectionEnd = s + 2; sync(); }
      });
      body.querySelector('#rtcT').addEventListener('click', function () { sync(); if (!draft.html.trim()) { M.innerHTML = '<div class="rtc-err">Najpierw wklej albo wpisz kod.</div>'; return; } M.innerHTML = ''; openPreview(); });
      body.querySelector('#rtcS').addEventListener('click', function () {
        sync();
        var html = draft.html;
        if (!html.trim()) { M.innerHTML = '<div class="rtc-err">Kod jest pusty.</div>'; return; }
        if (html.length > MAX_HTML) { M.innerHTML = '<div class="rtc-err">Kod jest za długi (maks. 200 000 znaków).</div>'; return; }
        var g = { id: draft.id || newId(), name: cleanName(draft.name), icon: cleanIcon(draft.icon), html: html, source: draft.source || 'code', updated: nowIso() };
        var r = upsertGame(g);
        if (r === 'limit') { M.innerHTML = '<div class="rtc-err">Masz już ' + MAX_GAMES + ' gier. Usuń którąś w „Moich grach”.</div>'; return; }
        if (r === 'full') { M.innerHTML = '<div class="rtc-err">Brak miejsca w pamięci telefonu na tę grę.</div>'; return; }
        draft = { id: g.id, name: g.name, icon: g.icon, html: g.html, source: g.source };
        saveDraft();
        toast('Zapisano „' + g.name + '” — znajdziesz ją na liście gier');
        paint();
        M = body.querySelector('#rtcMsg');
        M.innerHTML = '<div class="rtc-note">Gra „' + esc(g.name) + '” jest w „Moich grach” i na liście Gry (fioletowa karta „TWOJA”).' + (session() ? ' Kopia zapisana na koncie RT.' : '') + '</div>';
      });
      body.querySelector('#rtcV').addEventListener('click', function () {
        try {
          if (navigator.clipboard && navigator.clipboard.readText) {
            navigator.clipboard.readText().then(function (t) {
              if (t) { K.value = t; draft.source = 'code'; sync(); toast('Wklejono kod'); } else toast('Schowek jest pusty');
            }, function () { K.focus(); toast('Przytrzymaj pole kodu i wybierz „Wklej”'); });
          } else { K.focus(); toast('Przytrzymaj pole kodu i wybierz „Wklej”'); }
        } catch (e) { K.focus(); }
      });
      var F = body.querySelector('#rtcFile');
      body.querySelector('#rtcF').addEventListener('click', function () { F.click(); });
      F.addEventListener('change', function () {
        var f = F.files && F.files[0]; if (!f) return;
        if (f.size > MAX_HTML * 2) { M.innerHTML = '<div class="rtc-err">Plik jest za duży.</div>'; return; }
        var rd = new FileReader();
        rd.onload = function () { K.value = String(rd.result || ''); if (!N.value) N.value = f.name.replace(/\.[a-z]+$/i, '').slice(0, 40); draft.source = 'code'; sync(); toast('Wczytano ' + f.name); };
        rd.readAsText(f);
      });
      body.querySelector('#rtcX').addEventListener('click', function () {
        if (draft.html && !window.confirm('Wyczyścić edytor i zacząć nową grę? (zapisane gry zostają)')) return;
        draft = { id: null, name: '', icon: '🎮', html: '', source: 'code' }; saveDraft(); paint();
      });
      body.querySelector('#rtcFixGo').addEventListener('click', function () {
        sync();
        var txt = body.querySelector('#rtcFix').value.trim(), out = body.querySelector('#rtcFixOut');
        if (!draft.html.trim()) { out.innerHTML = '<div class="rtc-err">Najpierw potrzebny jest kod gry.</div>'; return; }
        if (txt.length < 4) { out.innerHTML = '<div class="rtc-err">Napisz, co poprawić.</div>'; return; }
        if (readJSON(LS_CONSENT, false) !== true) {
          if (!window.confirm('Kod gry i Twoja prośba zostaną wysłane do dostawcy AI wybranego w API AI · RT ID, a bez konfiguracji do dotychczasowego dostawcy OpenRouter/NVIDIA (może być płatny). Kontynuować?')) return;
          writeJSON(LS_CONSENT, true);
        }
        runAI(txt, draft.html, this, out);
      });
    }

    /* --- podgląd --- */
    function openPreview() {
      closePreview();
      var wrap = el('div', 'rtc-prev');
      wrap.innerHTML = '<div class="rtc-pbar"><button class="rtc-b g" style="color:#fff;border-color:#374151" id="rtcPX">✕ Zamknij</button><b>' + esc(cleanName(draft.name)) + ' — test</b><span class="sc" style="display:none"></span><button class="rtc-b" id="rtcPR">↻</button></div><div class="rtc-phost"></div>';
      root.appendChild(wrap);
      var ph = wrap.querySelector('.rtc-phost'), sc = wrap.querySelector('.sc');
      var errs = [];
      function boot() {
        if (preview && preview.sb) preview.sb.destroy();
        var old = ph.querySelector('.rtc-perr'); if (old) old.remove();
        errs = [];
        preview.sb = runSandbox(ph, draft.html, {
          preview: true, title: 'Test gry',
          onScore: function (n) { sc.style.display = ''; sc.textContent = 'Wynik: ' + n; },
          onExit: closePreview,
          onToast: toast,
          onError: function (s, l) {
            if (errs.length >= 5) return;
            errs.push(s + (l ? ' (linia ' + Math.max(1, l) + ')' : ''));
            var box = ph.querySelector('.rtc-perr') || ph.appendChild(el('div', 'rtc-perr'));
            box.textContent = '⚠ Błędy w kodzie:\n' + errs.join('\n') + '\nMożesz poprosić AI: „napraw błąd …”.';
          }
        });
      }
      preview = { wrap: wrap, sb: null };
      wrap.querySelector('#rtcPX').addEventListener('click', closePreview);
      wrap.querySelector('#rtcPR').addEventListener('click', boot);
      boot();
    }
    function closePreview() {
      if (!preview) return;
      try { preview.sb && preview.sb.destroy(); preview.wrap.remove(); } catch (e) {}
      preview = null;
    }

    /* --- szablony --- */
    function paintTpl() {
      var list = templates();
      body.innerHTML = '<div class="rtc-card"><h3>📋 Szablony</h3><p class="m">Gotowe gry do przerobienia. Wybierz, zmień kod albo poproś AI o zmiany, potem zapisz jako swoją.</p>' +
        list.map(function (t, i) {
          return '<div class="rtc-item"><span class="e">' + esc(t.icon || '🎮') + '</span><span class="n"><b>' + esc(t.name) + '</b><span>' + esc(t.desc || '') + '</span></span>' +
            '<span class="a"><button class="rtc-b g" data-p="' + i + '">▶</button><button class="rtc-b v" data-u="' + i + '">Użyj</button></span></div>';
        }).join('') + '</div>';
      body.querySelector('.rtc-card').addEventListener('click', function (e) {
        var u = e.target.closest('[data-u]'), p = e.target.closest('[data-p]');
        var t = list[+(u || p || { getAttribute: function () { return -1; } }).getAttribute(u ? 'data-u' : 'data-p')];
        if (!t) return;
        if (draft.html && draft.html !== t.html && !draft.id && !window.confirm('Zastąpić kod w edytorze tym szablonem?')) return;
        draft = { id: null, name: t.name, icon: t.icon || '🎮', html: t.html, source: 'tpl' }; saveDraft();
        if (u) { view = 'code'; paint(); toast('Szablon w edytorze'); } else openPreview();
      });
    }

    /* --- moje gry --- */
    function paintMine() {
      var list = loadGames().filter(function (g) { return !g.deleted; });
      if (!list.length) {
        body.innerHTML = '<div class="rtc-card"><div class="rtc-empty">Nie masz jeszcze własnych gier.<br>Stwórz grę z AI albo wklej kod.</div><div class="rtc-row" style="justify-content:center"><button class="rtc-b v" data-go="ai">✨ Stwórz z AI</button><button class="rtc-b" data-go="code">⌨️ Wklej kod</button></div></div>';
        body.querySelector('.rtc-card').addEventListener('click', function (e) { var b = e.target.closest('[data-go]'); if (b) { view = b.getAttribute('data-go'); paint(); } });
        return;
      }
      body.innerHTML = '<div class="rtc-card"><h3>🗂 Moje gry</h3><p class="m">Zapisane w telefonie' + (session() ? ' i na Twoim koncie RT (kopia zapasowa).' : '. Zaloguj się, aby mieć kopię na koncie.') + ' Pojawiają się też na liście Gry.</p>' +
        list.map(function (g) {
          return '<div class="rtc-item"><span class="e">' + esc(g.icon || '🎮') + '</span><span class="n"><b>' + esc(g.name) + '</b><span>' + (g.source === 'ai' ? 'AI' : g.source === 'tpl' ? 'Szablon' : 'Kod') + ' · ' + Math.ceil((g.html || '').length / 1024) + ' KB</span></span>' +
            '<span class="a"><button class="rtc-b" data-a="play" data-id="' + esc(g.id) + '">▶ Graj</button><button class="rtc-b g" data-a="edit" data-id="' + esc(g.id) + '">✏️</button><button class="rtc-b g" data-a="copy" data-id="' + esc(g.id) + '">📋</button><button class="rtc-b r" data-a="del" data-id="' + esc(g.id) + '">🗑</button></span></div>';
        }).join('') + '<p class="m" style="margin-top:10px">📋 kopiuje kod gry — możesz go wysłać znajomemu, a on wklei go w zakładce „Kod”.</p></div>';
      body.querySelector('.rtc-card').addEventListener('click', function (e) {
        var b = e.target.closest('[data-a]'); if (!b) return;
        var id = b.getAttribute('data-id'), a = b.getAttribute('data-a'), g = getGame(id); if (!g) return;
        if (a === 'play') { try { window.RISE_GAMES.open(id); } catch (er) {} }
        else if (a === 'edit') { draft = { id: g.id, name: g.name, icon: g.icon, html: g.html, source: g.source }; saveDraft(); view = 'code'; paint(); }
        else if (a === 'copy') { copyText(g.html).then(function (ok) { toast(ok ? 'Skopiowano kod „' + g.name + '”' : 'Nie udało się skopiować'); }); }
        else if (a === 'del') {
          if (!window.confirm('Usunąć grę „' + g.name + '”? Tej operacji nie można cofnąć.')) return;
          deleteGame(id);
          if (draft.id === id) { draft.id = null; saveDraft(); }
          toast('Usunięto'); paint();
        }
      });
    }

    paint();
    return { destroy: function () { alive = false; closePreview(); clearTimeout(toastT); try { root.remove(); } catch (e) {} } };
  }

  /* ---------- start ---------- */
  (window.RISE_GAMES_QUEUE = window.RISE_GAMES_QUEUE || []).push({
    id: 'studio', name: 'Stwórz grę', icon: '➕', color: '#7c3aed', pin: true, author: 'agent-1',
    desc: 'Z AI albo wklej własny kod',
    start: startStudio
  });
  loadGames().forEach(function (g) { if (!g.deleted) (window.RISE_GAMES_QUEUE = window.RISE_GAMES_QUEUE || []).push(asHubGame(g)); });
  // kopia z chmury po zalogowaniu (cicho, raz na uruchomienie)
  setTimeout(function () { if (!pulled) cloudPull(function (ch) { if (ch && window.RISE_GAMES && window.RISE_GAMES.refresh) window.RISE_GAMES.refresh(); }); }, 6000);

  window.RT_GAME_CREATOR = { version: '1.0.0', buildDoc: buildDoc, run: runSandbox, list: loadGames, templates: templates, openAI: function(){if(document.getElementById('rt-ai-game-studio'))return;var layer=document.createElement('section');layer.id='rt-ai-game-studio';layer.style.cssText='position:fixed;inset:0;z-index:2147482000;background:var(--field,#fff);overflow:auto;padding:12px;';var close=document.createElement('button');close.type='button';close.textContent='← Wróć';var host=document.createElement('div');layer.appendChild(close);layer.appendChild(host);document.body.appendChild(layer);var app=startStudio(host,{});close.onclick=function(){if(app&&app.destroy)app.destroy();layer.remove();};} };
})();
