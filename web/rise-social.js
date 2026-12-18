/* ============================================================
   Rises — moduł społecznościowy (zakładka „Wideo") + brama admina
   Wstrzykiwany do APK przez tools/social_tab.py (marker: rise-social).
   Czysty JS (bez JSX/React) — montowany w div wyrenderowany przez bundle.
   ============================================================ */
(function () {
  if (window.RISE_SOCIAL) return;

  var SB = 'https://zxmnhbkqhupoaaocwzhw.supabase.co';
  var KEY = 'sb_publishable_wZDLcF79U5_urQcXmUneOw_eykEZ5Sb';
  var STORE_KEY = 'sb-zxmnhbkqhupoaaocwzhw-auth-token';

  /* ---------- sesja / REST ---------- */
  function session() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o) return null;
      if (o.access_token) return o;
      if (o.currentSession && o.currentSession.access_token) return o.currentSession;
      if (o.session && o.session.access_token) return o.session;
      return null;
    } catch (e) { return null; }
  }
  function token() { var s = session(); return s ? s.access_token : null; }
  function myEmail() { var s = session(); return s && s.user ? (s.user.email || '') : ''; }
  function myId() { var s = session(); return s && s.user ? s.user.id : ''; }

  function rpc(name, args) {
    var t = token();
    return fetch(SB + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: {
        apikey: KEY,
        Authorization: 'Bearer ' + (t || KEY),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(args || {})
    }).then(function (r) {
      return r.text().then(function (txt) {
        var d = null;
        try { d = txt ? JSON.parse(txt) : null; } catch (e) { d = null; }
        if (!r.ok) throw new Error((d && (d.message || d.error)) || ('HTTP ' + r.status));
        return d;
      });
    });
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function timeAgo(iso) {
    var t = new Date(iso).getTime();
    if (!t) return '';
    var s = Math.max(1, Math.floor((Date.now() - t) / 1000));
    if (s < 60) return 'teraz';
    var m = Math.floor(s / 60); if (m < 60) return m + ' min';
    var h = Math.floor(m / 60); if (h < 24) return h + ' godz.';
    var d = Math.floor(h / 24); if (d < 7) return d + ' dni';
    return new Date(iso).toLocaleDateString('pl-PL');
  }
  function nfmt(n) {
    n = Number(n) || 0;
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace('.0', '') + ' mln';
    if (n >= 1000) return (n / 1000).toFixed(1).replace('.0', '') + ' tys.';
    return String(n);
  }

  /* ---------- stos nakładek: X oraz systemowy przycisk „wstecz" ---------- */
  /* Zamienia błąd techniczny na komunikat po polsku.
     Do użytkownika nie może trafić tekst typu „self.x is not a function". */
  function safeMsg(e, fallback) {
    var m = '';
    try {
      m = (e && (e.message || e.error_description || e.error)) || '';
      if (typeof m !== 'string') m = '';
    } catch (x) { m = ''; }
    var tech = /is not a function|is not defined|undefined|null|supabase|rpc|relation|column|violates|PGRST|JWT|fetch|network|timeout|_row|schema|SQL/i.test(m) ||
               /[a-z]+_[a-z]+/.test(m);
    if (!m || tech) return fallback || 'Coś poszło nie tak. Spróbuj ponownie.';
    return m;
  }

  var LAYERS = [];
  function pushLayer(close) {
    LAYERS.push(close);
    try { history.pushState({ rsLayer: LAYERS.length }, ''); } catch (e) {}
  }
  function popLayer() {
    var fn = LAYERS.pop();
    if (fn) { try { fn(); } catch (e) {} }
  }
  function unbindLayer(close) {
    var i = LAYERS.indexOf(close);
    if (i >= 0) LAYERS.splice(i, 1);
  }
  window.addEventListener('popstate', function () {
    // cofnięcie gestem / przyciskiem wstecz zamyka wierzchnią nakładkę
    if (LAYERS.length) popLayer();
  });
  document.addEventListener('backbutton', function (e) {
    if (LAYERS.length) {
      if (e && e.preventDefault) e.preventDefault();
      popLayer();
    }
  }, false);


  /* ============================================================
     LIVE przez WebRTC — ten sam mechanizm co połączenia 1:1:
     sygnalizacja przez Supabase Realtime (broadcast), dźwięk i obraz P2P.
     Nadawca wysyła ofertę każdemu widzowi, widzowie odpowiadają (SFU-less).
     ============================================================ */
  /* Serwery ICE: STUN wystarcza, gdy obie strony mają zwykle łącze; TURN ratuje
     połączenia za NAT-em symetrycznym (sieć komórkowa, firmowe WiFi).
     Własny TURN można podać w localStorage: rise-turn = "turn:host:3478|user|haslo". */
  function iceServers() {
    var out = [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' }
    ];
    try {
      var custom = localStorage.getItem('rise-turn');
      if (custom && custom.indexOf('|') > 0) {
        var p = custom.split('|');
        out.push({ urls: [p[0]], username: p[1], credential: p[2] });
        if (p[0].indexOf('turn:') === 0 && p[0].indexOf(':443') < 0) {
          out.push({ urls: [p[0].replace('turn:', 'turns:')], username: p[1], credential: p[2] });
        }
      }
    } catch (e) {}
    [{ urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
     { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
     { urls: 'turns:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }
    ].forEach(function (x) { out.push(x); });
    return out;
  }
  var RTC_ICE = iceServers();

  function LiveChannel(streamId, handlers) {
    var topic = 'realtime:live:' + streamId;  // Supabase Realtime wymaga prefiksu `realtime:`
    var url = SB.replace('https://', 'wss://') + '/realtime/v1/websocket?apikey=' + KEY + '&vsn=1.0.0';
    var ws = null, ref = 0, joined = false, queue = [], hb = null, dead = false, retry = null;

    function raw(msg) { try { ws.send(JSON.stringify(msg)); } catch (e) {} }
    function beat() {
      if (ws && ws.readyState === 1) raw({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++ref) });
    }
    function connect() {
      if (dead) return;
      try { ws = new WebSocket(url); } catch (e) { return; }
      ws.onopen = function () {
        var jr = String(++ref);
        raw({ topic: topic, event: 'phx_join', payload: { config: { broadcast: { self: false } } }, ref: jr, join_ref: jr });
        clearInterval(hb);
        hb = setInterval(beat, 25000);
      };
      ws.onmessage = function (ev) {
        var m = null;
        try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.event === 'phx_reply' && m.payload && m.payload.status === 'ok' && !joined) {
          joined = true;
          var q = queue; queue = [];
          q.forEach(function (x) { x.join_ref = m.ref; raw(x); });
          if (handlers.onReady) { try { handlers.onReady(); } catch (e) {} }
          return;
        }
        if (m.event === 'phx_error' || m.event === 'phx_close') { joined = false; return; }
        if (m.event === 'broadcast' && m.payload && m.payload.payload && handlers.onMessage) {
          try { handlers.onMessage(m.payload.event, m.payload.payload); } catch (e) {}
        }
      };
      ws.onclose = function () {
        joined = false; clearInterval(hb);
        if (!dead) { clearTimeout(retry); retry = setTimeout(connect, 2500); }
      };
    }
    connect();

    return {
      send: function (event, payload) {
        var msg = { topic: topic, event: 'broadcast', payload: { type: 'broadcast', event: event, payload: payload || {} }, ref: String(++ref) };
        if (ws && ws.readyState === 1 && joined) raw(msg); else queue.push(msg);
      },
      close: function () {
        dead = true; clearInterval(hb); clearTimeout(retry);
        try { if (ws && ws.readyState === 1) raw({ topic: topic, event: 'phx_leave', payload: {}, ref: String(++ref) }); } catch (e) {}
        try { if (ws) ws.close(); } catch (e) {}
        ws = null;
      }
    };
  }

  function LiveRTC(opts) {
    var me = myId();
    var isHost = !!opts.isHost;
    var peers = {};
    var local = null;
    var closed = false;
    var hostTimer = null;
    var hostId = opts.hostId || '';
    var videoEl = opts.videoEl;
    var status = opts.onStatus || function () {};
    var onViewers = function () {};
    function viewersChanged() { try { onViewers(Object.keys(peers).length); } catch (e) {} }

    var ch = LiveChannel(opts.streamId, {
      onReady: function () {
        if (isHost) { ch.send('host-online', { from: me }); hostTimer = setInterval(function () { ch.send('host-online', { from: me }); }, 8000); }
        else ch.send('viewer-join', { from: me });
      },
      onMessage: function (event, p) {
        if (closed || !p || !p.from || p.from === me) return;
        if (p.to && p.to !== me) return;
        if (isHost) {
          if (event === 'viewer-join') { offerTo(p.from); viewersChanged(); }
          else if (event === 'answer') {
            var pc = peers[p.from];
            if (pc && p.sdp) pc.setRemoteDescription(new RTCSessionDescription(p.sdp)).catch(function () {});
          } else if (event === 'ice' && peers[p.from] && p.candidate) {
            peers[p.from].addIceCandidate(new RTCIceCandidate(p.candidate)).catch(function () {});
          } else if (event === 'viewer-leave') { closePeer(p.from); viewersChanged(); }
        } else {
          if (!hostId) hostId = p.from;
          if (event === 'host-online') {
            if (!peers[hostId] || peers[hostId].connectionState === 'failed' || peers[hostId].connectionState === 'closed') {
              ch.send('viewer-join', { from: me });
              status('Czekam na obraz od nadawcy…');
            }
          } else if (event === 'offer' && p.sdp) {
            var pc2 = peer(p.from);
            pc2.setRemoteDescription(new RTCSessionDescription(p.sdp)).then(function () {
              return pc2.createAnswer();
            }).then(function (a) {
              return pc2.setLocalDescription(a);
            }).then(function () {
              ch.send('answer', { to: p.from, from: me, sdp: pc2.localDescription });
            }).catch(function () {});
          } else if (event === 'ice' && peers[p.from] && p.candidate) {
            peers[p.from].addIceCandidate(new RTCIceCandidate(p.candidate)).catch(function () {});
          } else if (event === 'live-full') {
            status('Transmisja jest pełna — spróbuj za chwilę.');
          }
        }
      }
    });

    function peer(id) {
      if (peers[id]) return peers[id];
      var pc = new RTCPeerConnection({ iceServers: RTC_ICE });
      pc.onicecandidate = function (e) {
        if (e.candidate) ch.send('ice', { to: id, from: me, candidate: e.candidate });
      };
      if (isHost) {
        if (local) local.getTracks().forEach(function (t) { try { pc.addTrack(t, local); } catch (e) {} });
      } else {
        pc.ontrack = function (e) {
          if (e.streams && e.streams[0] && videoEl) {
            videoEl.srcObject = e.streams[0];
            videoEl.muted = false;
            videoEl.play().catch(function () {});
            status('connected');
          }
        };
        pc.onconnectionstatechange = function () {
          if (pc.connectionState === 'connected') status('connected');
          if (pc.connectionState === 'failed') status('Brak połączenia — sprawdź internet.');
        };
      }
      peers[id] = pc;
      return pc;
    }

    function closePeer(id) {
      var pc = peers[id];
      if (!pc) return;
      try { pc.close(); } catch (e) {}
      delete peers[id];
    }

    var MAX_P2P = 8; // każdy widz to osobny strumień w górę — więcej nie zmieści się w paśmie telefonu
    function offerTo(viewerId) {
      if (!local) return;
      if (Object.keys(peers).length >= MAX_P2P && !peers[viewerId]) {
        ch.send('live-full', { to: viewerId, from: me });
        return;
      }
      var pc = peer(viewerId);
      pc.createOffer().then(function (o) {
        return pc.setLocalDescription(o);
      }).then(function () {
        ch.send('offer', { to: viewerId, from: me, sdp: pc.localDescription });
      }).catch(function () {});
    }

    return {
      set onViewers(fn) { onViewers = fn || function () {}; },
      closePeer: closePeer,
      setLocal: function (st) {
        local = st;
        if (isHost && videoEl) {
        videoEl.srcObject = st;
        videoEl.muted = true;                       // własny mikrofon daje sprzężenie
        videoEl.setAttribute('playsinline', '');
        var pr = videoEl.play();
        if (pr && pr.catch) pr.catch(function () {});
        status('live-preview');                     // podgląd gotowy: chowamy „Włączam kamerę…”
      }
      },
      announce: function () { if (isHost) ch.send('host-online', { from: me }); },
      /* wyłączenie kamerki / mikrofonu: ścieżka zostaje (żeby połączenie nie padło),
         tylko przestaje nadawać — widzowie zamiast obrazu widzą awatar/napis */
      track: function (kind) {
        if (!local) return null;
        var t = kind === 'audio' ? local.getAudioTracks()[0] : local.getVideoTracks()[0];
        return t || null;
      },
      setEnabled: function (kind, on) {
        var t = this.track(kind);
        if (t) t.enabled = !!on;
        return !!t && t.enabled;
      },
      close: function () {
        closed = true;
        clearInterval(hostTimer);
        Object.keys(peers).forEach(closePeer);
        ch.send('viewer-leave', { from: me });
        ch.close();
        if (local) { try { local.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} local = null; }
      }
    };
  }

  /* ---------- wspólne „audio focus” z zakładką Muzyka (v2.83.0) ----------
     Dzięki temu film albo transmisja zatrzymują muzykę, a wejście do Muzyki
     zatrzymuje film — nic nie gra w tle po przełączeniu zakładki. */
  var RA = window.RISE_AUDIO = window.RISE_AUDIO || { stops: {} };
  RA.register = RA.register || function (id, fn) { RA.stops[id] = fn; };
  RA.pauseOthers = RA.pauseOthers || function (id) {
    Object.keys(RA.stops).forEach(function (k) {
      if (k !== id) { try { RA.stops[k](); } catch (e) {} }
    });
  };
  RA.register('live', function () {
    try {
      var box = document.querySelector('.rs-live');
      if (!box) return;
      var stop = box.__riseStop;
      if (typeof stop === 'function') stop();
    } catch (e) {}
  });
  RA.register('feed', function () {
    try {
      var f = window.RISE_SOCIAL && window.RISE_SOCIAL._feed;
      if (f && f.pauseAll) f.pauseAll();
    } catch (e) {}
  });

  /* ---------- „nic nie gra w tle” (v2.83.0) ----------
     Bundle przy przełączaniu zakładek tylko ukrywa widok Wideo i transmisji,
     więc <video> grał dalej (użytkownik słyszał dźwięk filmu na innych
     zakładkach, także w LIVE). Kontrola co 700 ms zatrzymuje to, czego nie
     widać; Muzyka ma własny rejestr i może grać w tle dalej. */
  (function audioGuard() {
    function shown(node) {
      try {
        if (!node || !node.isConnected) return false;
        var r = node.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) return false;
        if (r.bottom < 0 || r.top > (window.innerHeight || 0) + 40) return false;
        var st = window.getComputedStyle(node);
        if (st.display === 'none' || st.visibility === 'hidden') return false;
        return true;
      } catch (e) { return false; }
    }
    var wasFeedShown = false;
    setInterval(function () {
      try {
        var hidden = document.visibilityState === 'hidden';
        var f = window.RISE_SOCIAL && window.RISE_SOCIAL._feed;
        var feedOn = !hidden && f && shown(f.root);
        if (!feedOn && RA.stops.feed) RA.stops.feed.call(null);
        if (feedOn && !wasFeedShown && f) {
          // wracamy do zakładki Wideo — zdejmujemy „wstrzymane przez użytkownika”,
          // żeby film znowu zagrał (także po tymczasowym wyciszeniu)
          var cards = f.wrap.querySelectorAll('.rs-card');
          for (var i = 0; i < cards.length; i++) {
            cards[i].removeAttribute('data-userpaused');
            cards[i].classList.remove('is-paused');
          }
          // i wznawiamy film z karty na środku ekranu
          if (f.syncActive) { f.activeIdx = -1; try { f.syncActive(); } catch (e) {} }
        }
        wasFeedShown = !!feedOn;
        var liveBox = document.querySelector('.rs-live');
        if ((hidden || !shown(liveBox)) && RA.stops.live) RA.stops.live.call(null);
      } catch (e) {}
    }, 700);
  })();

  /* ============================================================
     NASZE FILMY (Rises Studio) — wbudowane w aplikację
     Gotowe pliki MP4 leżą w APK/PWA w katalogu `assets/`, więc filmy
     naszego studia widać w zakładce „Wideo” od razu po instalacji:
     bez wgrywania, bez internetu i bez czekania na serwer.
     ============================================================ */
  var LS_STUDIO_SAVED = 'rise-studio-saved-v1';
  function studioSaved() {
    try { return JSON.parse(localStorage.getItem(LS_STUDIO_SAVED) || '{}') || {}; } catch (e) { return {}; }
  }
  function isStudioSaved(id) { return !!studioSaved()[id]; }
  function setStudioSaved(id, on) {
    var m = studioSaved();
    if (on) m[id] = 1; else delete m[id];
    try { localStorage.setItem(LS_STUDIO_SAVED, JSON.stringify(m)); } catch (e) {}
  }

  var RISE_VIDEOS = [
    { id: 'rv-skyline', title: 'Skyline', clip: 'assets/rise-skyline-video.mp4', len: 24,
      caption: 'Świt nad górami — teledysk do utworu „Skyline”. Obraz i muzyka: Rises Studio.' },
    { id: 'rv-midnight', title: 'Midnight Drive', clip: 'assets/rise-midnight-video.mp4', len: 24,
      caption: 'Nocna droga, gwiazdy i księżyc — teledysk do „Midnight Drive”. Rises Studio.' },
    { id: 'rv-neon', title: 'Neon Pulse', clip: 'assets/rise-neon-feed.mp4', len: 16,
      caption: 'Neonowe miasto po zmroku — krótki film do utworu „Neon Pulse”. Rises Studio.' },
    { id: 'rv-horizon', title: 'Horizon', clip: 'assets/rise-horizon-feed.mp4', len: 16,
      caption: 'Wydmy i wielkie słońce — film do utworu „Horizon”. Rises Studio.' }
  ];
  function riseVideo(id) {
    for (var i = 0; i < RISE_VIDEOS.length; i++) if (RISE_VIDEOS[i].id === id) return RISE_VIDEOS[i];
    return null;
  }

  /* ============================================================
     FEED (zakładka „Wideo")
     ============================================================ */
  function Feed(root) {
    var self = this;
    this.root = root;

    window.RISE_SOCIAL._feed = this;   // dostęp z panelu admina
    this.items = [];
    this.limit = 30;
    this.admin = false;
    this.state = el('div', 'rs-state', 'Ładowanie…');
    this.wrap = el('div', 'rs-feed');
    this.plus = el('button', 'rs-plus', '＋');
    this.plus.title = 'Dodaj film, zdjęcie albo post';
    this.sheet = null;
    this.scope = 'all';
    this.profileOf = null;
    this.searchMode = false;
    this.searchQuery = '';
    this.searchSeq = 0;
    this.searchMoreAvailable = false;

    root.classList.add('rise-social-root');
    // przewijanie jak w TikToku — ustawiane wprost, bo bundel nadpisuje arkusz modułu
    root.style.overflowY = 'auto';
    root.style.overflowX = 'hidden';
    root.style.scrollSnapType = 'y mandatory';
    root.style.setProperty('-webkit-overflow-scrolling', 'touch');
    root.style.touchAction = 'pan-y';
    root.style.overscrollBehaviorY = 'contain';
    // pełny ekran: karty mają wysokość pola widzenia, zakładki wiszą NAD nimi,
    // a przewijanie przyciąga po jednej karcie (jak w TikToku)
    this.shadeTop = el('div', 'rs-topshade');
    this.top = el('div', 'rs-top');
    this.top.innerHTML =
      '<div class="rs-scopes">' +
        '<button class="on" data-scope="all">Wszystko</button>' +
        '<button data-scope="followed">Obserwowani</button>' +
        '<button data-scope="saved">Zapisane</button>' +
        '<button data-scope="live">LIVE</button>' +
      '</div>' +
      '<button type="button" class="rs-search-open" aria-label="Szukaj filmów" title="Szukaj filmów">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"></circle><path d="M15.5 15.5L21 21"></path></svg></button>' +
      '<div class="rs-search-bar" hidden><input class="rs-search-input" type="search" maxlength="100" autocomplete="off" placeholder="Szukaj filmów lub twórców" aria-label="Szukaj filmów lub twórców"><button type="button" class="rs-search-close" aria-label="Zamknij wyszukiwanie">✕</button></div>';
    this.searchInput = this.top.querySelector('.rs-search-input');
    this.top.querySelector('.rs-search-open').addEventListener('click', function () {
      self.searchMode = true; self.top.classList.add('rs-searching');
      self.top.querySelector('.rs-search-bar').hidden = false;
      self.searchInput.focus();
    });
    this.top.querySelector('.rs-search-close').addEventListener('click', function () {
      clearTimeout(self.searchTimer); self.searchSeq++; self.searchMode = false; self.searchQuery = ''; self.searchInput.value = '';
      self.top.classList.remove('rs-searching'); self.top.querySelector('.rs-search-bar').hidden = true;
      self.searchInput.blur(); self.load();
    });
    this.searchInput.addEventListener('input', function () {
      clearTimeout(self.searchTimer); var q = self.searchInput.value.trim();
      self.searchSeq++; self.searchQuery = q; self.searchMoreAvailable = false;
      if (!q) { self.items = []; self.render(); self.status(''); return; }
      var seq = self.searchSeq;
      self.searchTimer = setTimeout(function () { self.searchVideos(q, seq); }, 300);
    });
    root.appendChild(this.wrap);
    root.appendChild(this.shadeTop);
    root.appendChild(this.top);
    root.appendChild(this.plus);
    root.appendChild(this.state);
    this.liveSheet = null;

    Array.prototype.forEach.call(this.top.querySelectorAll('[data-scope]'), function (b) {
      b.addEventListener('click', function () {
        var sc = b.getAttribute('data-scope');
        Array.prototype.forEach.call(self.top.querySelectorAll('[data-scope]'), function (x) {
          x.classList.toggle('on', x === b);
        });
        if (sc === 'live') { self.openLive(); return; }
        self.scope = sc;
        self.profileOf = null;
        self.load();
      });
    });

    this.plus.addEventListener('click', function () { self.openComposer(); });

    /* Aplikacja ma w stylach `html,body{touch-action:none}`, co blokuje natywne
       przewijanie gestem w całym WebView. Dlatego przesuwamy karty sami:
       palec 1:1 przesuwa listę, po puszczeniu dociągamy do najbliższej karty. */
    this.setupSwipe(root);

    // autoodtwarzanie: gramy tylko film z karty, która jest na środku ekranu
    var ticking = false;
    this.activeIdx = -1;
    this.onScroll = function () {
      if (ticking) return;
      ticking = true;
      (window.requestAnimationFrame || function (f) { setTimeout(f, 16); })(function () {
        ticking = false;
        self.syncActive();
      });
    };
    root.addEventListener('scroll', this.onScroll, { passive: true });

    // po zmianie wysokości (obrót telefonu, schowanie klawiatury) wracamy do tej samej karty
    root.addEventListener('scroll', function () { self.scrollFixPending = false; }, { passive: true });

    this.syncHeight();
    var me = this;
    window.addEventListener('resize', function () { me.syncHeight(); });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', function () { me.syncHeight(); });

    rpc('my_admin_status', {}).then(function (r) {
      self.admin = !!(r && r.is_admin);
      self.load();
    }).catch(function () { self.load(); });
  }

  Feed.prototype.syncHeight = function () {
    // pełna wysokość ekranu: karta zajmuje całe pole widzenia, zakładki leżą na niej
    var h = this.root.clientHeight || 0;
    var vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight || 0;
    if (!h || h < 200) h = vh;
    if (h < 200) h = 400;
    if (Math.abs(h - (this.cardH || 0)) > 2) this.scrollFixPending = true;
    this.root.style.setProperty('--rs-vh', h + 'px');
    this.cardH = h;
    var cards = this.wrap.querySelectorAll('.rs-card');
    for (var i = 0; i < cards.length; i++) cards[i].style.height = h + 'px';
    var empty = this.wrap.querySelector('.rs-empty');
    if (empty) empty.style.height = h + 'px';
  };

  Feed.prototype.status = function (txt, isErr) {
    if (!txt) { this.state.textContent = ''; this.state.style.display = 'none'; return; }
    this.state.style.display = 'block';
    this.state.textContent = txt;
    this.state.className = 'rs-state' + (isErr ? ' err' : '');
  };

  Feed.prototype.load = function (silent) {
    var self = this;
    if (!silent) this.status('Ładowanie…');
    var call = this.profileOf
      ? rpc('profile_posts', { p_user: this.profileOf, p_limit: this.limit, p_offset: 0 })
      : rpc('posts_feed', { p_limit: this.limit, p_offset: 0, p_scope: this.scope });
    return call.then(function (rows) {
      if (self.searchMode && self.searchQuery) return;
      self.items = rows || [];
      self.render();
      self.status(self.items.length ? '' : '');
      if (!self.items.length) {
        if (self.wrap.querySelector('.rs-card')) { self.status(''); return; }
        var msg = 'Wrzuć pierwszy film, zdjęcie albo post — kliknij złoty plus.';
        if (self.profileOf) msg = 'Ten profil nie ma jeszcze filmów.';
        else if (self.scope === 'followed') msg = 'Obserwuj profile, a ich filmy pojawią się tutaj.';
        else if (self.scope === 'saved') msg = 'Zapisz film przyciskiem 🔖, żeby wrócić do niego później.';
        var empty = el('div', 'rs-empty',
          '<div class="rs-empty-ico">🎬</div>' +
          '<h3>Tu jeszcze nic nie ma</h3><p>' + esc(msg) + '</p>');
        self.wrap.appendChild(empty);
      }
    }).catch(function (e) {
      // brak internetu/serwera nie może ukryć naszych filmów — one są w aplikacji
      if (self.searchMode && self.searchQuery) return;
      self.items = [];
      self.render();
      self.status('Filmy z serwera niedostępne (' + e.message + ') — poniżej nasze filmy z aplikacji.', true);
    });
  };


  // Wyszukiwanie obejmuje wszystkie widoczne filmy na serwerze (nie tylko
  // aktualną stronę feedu); seq chroni przed spóźnionymi odpowiedziami.
  Feed.prototype.searchVideos = function (q, seq) {
    var self = this; if (!self.searchMode || seq !== self.searchSeq) return; self.status('Szukam…');
    rpc('search_videos', { p_query: q, p_limit: 20, p_offset: 0 }).then(function (rows) {
      if (!self.searchMode || seq !== self.searchSeq) return;
      self.items = rows || []; self.searchMoreAvailable = self.items.length === 20;
      self.render(); self.status('');
      if (!self.wrap.querySelector('.rs-card')) {
        self.wrap.appendChild(el('div','rs-empty','<div class="rs-empty-ico">⌕</div><h3>Brak wyników</h3><p>Spróbuj innego tytułu, opisu lub nazwy twórcy.</p>'));
        self.syncHeight();
      }
    }).catch(function () {
      if (!self.searchMode || seq !== self.searchSeq) return;
      self.items = []; self.searchMoreAvailable = false; self.render();
      self.status('Nie udało się wyszukać filmów. Sprawdź połączenie i spróbuj ponownie.', true);
    });
  };
  Feed.prototype.searchLoadMore = function () {
    var self=this, seq=self.searchSeq, q=self.searchQuery;
    if (!self.searchMoreAvailable || self.loadingMore || !q) return;
    self.loadingMore=true;
    rpc('search_videos',{p_query:q,p_limit:20,p_offset:self.items.length}).then(function(rows){
      self.loadingMore=false;
      if (!self.searchMode || seq!==self.searchSeq) return;
      rows=rows||[]; self.searchMoreAvailable=rows.length===20;
      rows.forEach(function(p){self.items.push(p);self.wrap.appendChild(self.card(p));});
      self.syncHeight(); if (self.applyOffset) self.applyOffset(self.offset||0);
    }).catch(function(){ self.loadingMore=false; if(self.searchMode && seq===self.searchSeq) self.status('Nie udało się wczytać kolejnych wyników.',true); });
  };

  /* ---------- przewijanie gestem (TikTok-style) ----------
     Aplikacja ma globalny `touchmove` z preventDefault, `touch-action:none` na html/body,
     a kontener zakładki bywa bez przepełnienia — dlatego NIE polegamy na natywnym scrollu.
     Przesuwamy listę transformacją: działa zawsze, niezależnie od CSS aplikacji. */
  Feed.prototype.setupSwipe = function (root) {
    var self = this;
    var startY = 0, startTop = 0, lastY = 0, lastT = 0, vel = 0, dragging = false;

    function cardH() {
      var c = self.wrap.querySelector('.rs-card');
      return (c && c.getBoundingClientRect().height) || self.cardH || 600;
    }
    function maxOffset() {
      var n = self.wrap.querySelectorAll('.rs-card').length;
      return Math.max(0, (n - 1) * cardH());
    }
    function apply(y) {
      self.offset = Math.max(0, Math.min(y, maxOffset()));
      self.wrap.style.transform = 'translate3d(0,' + (-self.offset) + 'px,0)';
    }
    function snapTo(idx, animate) {
      var target = Math.max(0, Math.min(idx, Math.round(maxOffset() / cardH()) || 0)) * cardH();
      if (animate === false) { self.wrap.style.transition = 'none'; apply(target); return; }
      self.wrap.style.transition = 'transform 260ms cubic-bezier(.22,.61,.36,1)';
      apply(target);
      clearTimeout(self._snapT);
      self._snapT = setTimeout(function () {
        self.wrap.style.transition = '';
        self.syncActive();
      }, 275);
      self.syncActive();
    }
    this.snapToCard = snapTo;
    this.applyOffset = apply;

    function begin(y) {
      dragging = true;
      self.wrap.style.transition = 'none';
      startY = lastY = y;
      startTop = self.offset || 0;
      lastT = Date.now(); vel = 0;
    }
    function move(y, ev) {
      if (!dragging) return;
      var now = Date.now();
      if (now - lastT > 0) vel = (lastY - y) / (now - lastT);
      lastY = y; lastT = now;
      if (ev) {
        if (ev.cancelable) { try { ev.preventDefault(); } catch (e) {} }
        if (ev.stopPropagation) { try { ev.stopPropagation(); } catch (e) {} }
      }
      apply(startTop + (startY - y));
    }
    function finish() {
      if (!dragging) return;
      dragging = false;
      var h = cardH();
      var dy = startY - lastY;                    // >0 = gest w górę = następny film
      var base = Math.round(startTop / h);
      var fast = Math.abs(vel) > 0.35;            // px/ms
      var walked = Math.abs(dy) > h * 0.18;       // ok. 18% ekranu, jak w TikToku
      var idx = (walked || fast) ? base + (dy >= 0 ? 1 : -1) : base;
      snapTo(idx);
    }

    // nasłuchy w fazie przechwytywania na window — zanim zrobi to kod aplikacji
    window.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      if (!root.contains(e.target)) return;
      if (e.target.closest && e.target.closest('.rs-top')) return;
      begin(e.touches[0].clientY);
    }, { passive: true, capture: true });

    window.addEventListener('touchmove', function (e) {
      if (!dragging || e.touches.length !== 1) return;
      move(e.touches[0].clientY, e);
    }, { passive: false, capture: true });

    ['touchend', 'touchcancel'].forEach(function (t) {
      window.addEventListener(t, finish, { passive: true, capture: true });
    });

    // kółko myszy / strzałki (desktop i testy)
    var wheelT = null;
    root.addEventListener('wheel', function (e) {
      if (Math.abs(e.deltaY) < 6) return;
      e.preventDefault();
      var h = cardH();
      snapTo(Math.round((self.offset || 0) / h) + (e.deltaY > 0 ? 1 : -1));
    }, { passive: false });
    document.addEventListener('keydown', function (e) {
      if (!document.querySelector('.rise-social-root')) return;
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      var h = cardH();
      if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); snapTo(Math.round((self.offset || 0) / h) + 1); }
      if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); snapTo(Math.round((self.offset || 0) / h) - 1); }
    });
  };

  /* Wybiera kartę widoczną na ekranie: tylko jej film gra, reszta stoi.
     Działa też przy przewijaniu gestem — bez czekania na „snap". */
  Feed.prototype.syncActive = function () {
    var cards = this.wrap.querySelectorAll('.rs-card');
    if (!cards.length) return;
    var idx = Math.round((this.offset || 0) / (cards[0].getBoundingClientRect().height || 1));
    idx = Math.max(0, Math.min(idx, cards.length - 1));
    if (idx === this.activeIdx) {
      // i tak dopilnuj, żeby aktywna karta grała — chyba że użytkownik ją zatrzymał
      var av = cards[idx].querySelector('video');
      if (av && av.paused && !cards[idx].hasAttribute('data-userpaused')) {
        cards[idx].setAttribute('data-active', '1');
        av.play().catch(function () {});
      }
      return;
    }
    this.activeIdx = idx;
    var best = cards[idx];
    Array.prototype.forEach.call(cards, function (c) {
      if (c === best) c.setAttribute('data-active', '1');
      else c.removeAttribute('data-active');
      var v = c.querySelector('video');
      if (!v) return;
      if (c !== best) c.removeAttribute('data-userpaused');   // po powrocie film gra od nowa
      if (c === best) {
        if (c.hasAttribute('data-userpaused')) { try { v.pause(); } catch (e) {} return; }
        if (RA.pauseOthers) RA.pauseOthers('feed');   // muzyka/transmisja nie mogą grać jednocześnie
        v.muted = false;
        var pr = v.play();
        if (pr && pr.catch) pr.catch(function () { v.muted = true; v.play().catch(function () {}); });
      } else {
        try { v.pause(); } catch (e) {}
      }
    });
    // nasze filmy nie są postami — nie wysyłamy dla nich statystyk (serwer odrzucał id)
    if (!best.hasAttribute('data-studio')) this.markSeen(best.getAttribute('data-id'));
    if (idx >= cards.length - 3) { if (this.searchMode && this.searchQuery) this.searchLoadMore(); else if (!this.searchMode) this.loadMore(); }
  };

  /* zatrzymuje wszystkie filmy w zakładce Wideo (woła Muzyka / transmisja) */
  Feed.prototype.pauseAll = function (mark) {
    var vids = this.wrap ? this.wrap.querySelectorAll('video') : [];
    Array.prototype.forEach.call(vids, function (v) {
      try { v.pause(); } catch (e) {}
      // mark === false: to tylko chwilowe wyciszenie (zmiana zakładki) — po powrocie
      // film może zagrać od nowa, bez dodatkowego dotknięcia
      if (mark === false) return;
      var card = v.closest('.rs-card');
      if (card) { card.classList.add('is-paused'); card.setAttribute('data-userpaused', '1'); }
    });
    if (this.activeIdx >= 0) this.activeIdx = -1;
  };

  Feed.prototype.loadMore = function () {
    var self = this;
    if (this.loadingMore || this.items.length >= this.limit) return;
    this.loadingMore = true;
    var off = this.items.length;
    var call = this.profileOf
      ? rpc('profile_posts', { p_user: this.profileOf, p_limit: 10, p_offset: off })
      : rpc('posts_feed', { p_limit: 10, p_offset: off, p_scope: this.scope });
    call.then(function (rows) {
      self.loadingMore = false;
      if (!rows || !rows.length) { self.items.length = Math.max(self.items.length, self.limit); return; }
      rows.forEach(function (p) { self.items.push(p); self.wrap.appendChild(self.card(p)); });
      self.syncHeight();
      if (self.applyOffset) self.applyOffset(self.offset || 0);
    }).catch(function () { self.loadingMore = false; });
  };

  Feed.prototype.markSeen = function (id) {
    if (!id || this['seen_' + id]) return;
    this['seen_' + id] = 1;
    rpc('post_view', { p_post: id }).catch(function () {});
  };

  Feed.prototype.render = function () {
    var self = this;
    this.wrap.innerHTML = '';
    this.activeIdx = -1;
    // nasze filmy najpierw (Wszystko / Zapisane / profil Rises Studio), potem posty z serwera
    var showStudio = this.searchMode || (!this.profileOf && (this.scope === 'all' || this.scope === 'saved'));
    if (showStudio) {
      RISE_VIDEOS.forEach(function (v) {
        if (!self.searchMode && self.scope === 'saved' && !isStudioSaved(v.id)) return;
        if (self.searchMode) {
          if (!self.searchQuery) return;
          var normalize = function(x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l'); };
          if (normalize(v.title + ' ' + v.caption + ' Rises Studio').indexOf(normalize(self.searchQuery)) < 0) return;
        }
        self.wrap.appendChild(self.studioCard(v));
      });
    }
    this.items.forEach(function (p) { self.wrap.appendChild(self.card(p)); });
    this.offset = 0;
    this.wrap.style.transition = 'none';
    this.wrap.style.transform = 'translate3d(0,0,0)';
    this.syncHeight();
    setTimeout(function () { self.syncActive(); }, 60);
  };

  // Niezależne od emoji i ustawień fontów: ikony zawsze są widocznym SVG.
  var RS_BOOKMARK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h12v17l-6-4-6 4z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  var RS_SHARE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M19 14v5H5V5h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var RS_PAUSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
  var RS_PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';

  /* ---------- pauza filmu (dotknięcie obrazu albo przycisk ⏸) -------------
     Działa i dla naszych filmów, i dla filmów z serwera. Karta zapamiętuje,
     że użytkownik zatrzymał film — autoodtwarzanie nie może tego odwracać. */
  function wireVideoPause(card) {
    var v = card.querySelector('video');
    if (!v) return;
    var btn = card.querySelector('[data-act="pause"]');
    // Subtelny, nieklikalny wskaźnik postępu — nie przechwytuje dotyku filmu.
    var progress = document.createElement('div');
    progress.className = 'rs-video-progress';
    progress.setAttribute('aria-hidden', 'true');
    var fill = document.createElement('span');
    progress.appendChild(fill);
    card.appendChild(progress);
    function updateProgress() {
      var duration = v.duration, time = v.currentTime;
      var ratio = Number.isFinite(duration) && duration > 0 && Number.isFinite(time) ? Math.min(1, Math.max(0, time / duration)) : 0;
      fill.style.transform = 'scaleX(' + ratio + ')';
    }
    ['loadedmetadata', 'durationchange', 'timeupdate', 'seeked', 'emptied'].forEach(function (name) { v.addEventListener(name, updateProgress); });
    updateProgress();

    function paint() {
      var paused = v.paused;
      card.classList.toggle('is-paused', paused);
      if (btn) {
        btn.innerHTML = paused ? RS_PLAY_ICON : RS_PAUSE_ICON;
        btn.setAttribute('aria-label', paused ? 'Odtwórz film' : 'Zatrzymaj film');
        btn.title = paused ? 'Odtwórz film' : 'Zatrzymaj film';
      }
    }
    function toggle(ev) {
      if (ev && ev.stopPropagation) ev.stopPropagation();
      if (v.paused) {
        card.removeAttribute('data-userpaused');
        if (!card.hasAttribute('data-active')) { paint(); return; }
        v.play().catch(function () {});
      } else {
        card.setAttribute('data-userpaused', '1');
        try { v.pause(); } catch (e) {}
      }
      paint();
    }

    // dotknięcie/klik w obraz: pauza lub wznowienie (przyciski mają własne akcje)
    card.addEventListener('click', function (ev) {
      if (ev.target.closest && (ev.target.closest('[data-act]') || ev.target.closest('.rs-author'))) return;
      toggle(ev);
    });
    if (btn) btn.addEventListener('click', toggle);
    v.addEventListener('play', paint);
    v.addEventListener('pause', paint);
    v.addEventListener('ended', paint);
    paint();
  }

  /* karta filmu naszego studia — te same przyciski co zwykły post,
     ale plik leży lokalnie, więc nic nie idzie przez serwer */
  Feed.prototype.studioCard = function (v) {
    var self = this;
    var c = el('article', 'rs-card rs-card-studio');
    c.style.height = (this.cardH || 480) + 'px';
    c.style.minHeight = (this.cardH || 480) + 'px';
    c.setAttribute('data-id', v.id);
    c.setAttribute('data-kind', 'video');
    c.setAttribute('data-studio', '1');
    c.innerHTML =
      '<video class="rs-media" src="' + esc(v.clip) + '" playsinline loop muted preload="metadata"></video>' +
      '<div class="rs-shade"></div>' +
      '<button class="rs-pause-center" data-act="pause" aria-label="Odtwórz film" title="Odtwórz film">▶</button>' +
      '<div class="rs-meta">' +
        '<div class="rs-author">' +
          '<span class="rs-ava">R</span><b>Rises Studio</b>' +
          '<span class="rs-badge">NASZE</span>' +
          '<span class="rs-dot">·</span><span class="rs-when">film w aplikacji</span>' +
        '</div>' +
        '<p class="rs-caption">' + esc(v.caption) + '</p>' +
        '<div class="rs-row">' +
          '<span class="rs-views rs-studio-len">▶ ' + v.len + ' s · 720×1280</span>' +
          '<button class="rs-save' + (isStudioSaved(v.id) ? ' on' : '') + '" data-act="ssave" title="Zapisz film">' +
            RS_BOOKMARK_ICON + '</button>' +
          '<button class="rs-share" data-act="sshare" title="Udostępnij" aria-label="Udostępnij">' + RS_SHARE_ICON + '</button>' +
        '</div>' +
      '</div>';

    c.addEventListener('play', function (e) {
      var vid = e.target;
      if (vid && vid.tagName === 'VIDEO' && !c.hasAttribute('data-active')) {
        try { vid.pause(); } catch (err) {}
      }
    }, true);

    wireVideoPause(c);

    var svBtn = c.querySelector('[data-act="ssave"]');
    svBtn.addEventListener('click', function () {
      var now = !isStudioSaved(v.id);
      setStudioSaved(v.id, now);
      svBtn.classList.toggle('on', now);
      svBtn.setAttribute('aria-pressed', String(now));
    });

    var shBtn = c.querySelector('[data-act="sshare"]');
    shBtn.addEventListener('click', function () {
      var url = (location.origin && location.protocol.indexOf('http') === 0 ? location.origin : 'https://rises-messenger.surge.sh')
        + '/web/' + v.clip;
      if (navigator.share) {
        navigator.share({ title: 'Rises — ' + v.title, text: v.caption, url: url }).catch(function () {});
        return;
      }
      if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(function () { self.status('Link skopiowany.'); setTimeout(function () { self.status(''); }, 1600); })
          .catch(function () { self.status('Link: ' + url); });
      } else {
        self.status('Link: ' + url);
      }
    });
    return c;
  };

  Feed.prototype.card = function (p) {
    var self = this;
    var mine = !!p.mine;
    var canDelete = mine || this.admin;
    var c = el('article', 'rs-card');
    c.style.height = (this.cardH || 480) + 'px';
    c.style.minHeight = (this.cardH || 480) + 'px';
    c.setAttribute('data-id', p.id);
    c.setAttribute('data-kind', p.kind);

    var media = '';
    if (p.kind === 'video' && p.media_url) {
      media = '<video class="rs-media" src="' + esc(p.media_url) + '" ' +
        (p.thumb_url ? 'poster="' + esc(p.thumb_url) + '" ' : '') +
        'playsinline loop muted preload="metadata"></video>';
    } else if (p.kind === 'photo' && p.media_url) {
      media = '<img class="rs-media" src="' + esc(p.media_url) + '" alt="" loading="lazy">';
    } else {
      media = '<div class="rs-textcard"><p>' + esc(p.body || '') + '</p></div>';
    }

    c.innerHTML =
      media +
      '<div class="rs-shade"></div>' +
      (p.kind === 'video' && p.media_url
        ? '<button class="rs-pause-center" data-act="pause" aria-label="Odtwórz film" title="Odtwórz film">▶</button>'
        : '') +
      '<div class="rs-meta">' +
        '<div class="rs-author rs-open-profile" data-user="' + esc(p.author_id || '') + '">' +
          '<span class="rs-ava">' + esc((p.author_name || '?').slice(0, 1).toUpperCase()) + '</span>' +
          '<b>' + esc(p.author_name || 'użytkownik') + '</b>' +
          (p.is_admin_author ? '<span class="rs-badge">ADMIN</span>' : '') +
          '<span class="rs-dot">·</span><span class="rs-when">' + esc(timeAgo(p.created_at)) + '</span>' +
        '</div>' +
        (p.kind !== 'text' && p.body ? '<p class="rs-caption">' + esc(p.body) + '</p>' : '') +
        '<div class="rs-row">' +
          '<button class="rs-like' + (p.liked ? ' on' : '') + '" data-act="like">' +
            '<span class="rs-heart">' + (p.liked ? '♥' : '♡') + '</span>' +
            '<span class="rs-likes">' + nfmt(p.likes) + '</span>' +
          '</button>' +
          '<button class="rs-cbtn" data-act="comments">' +
            '<span>💬</span><span class="rs-cnum">' + nfmt(p.comments || 0) + '</span>' +
          '</button>' +
          '<span class="rs-views">▶ ' + nfmt(p.views) + '</span>' +
          '<button class="rs-save' + (p.saved ? ' on' : '') + '" data-act="save" title="Zapisz film">' +
            RS_BOOKMARK_ICON +
          '</button>' +
          '<button class="rs-share" data-act="share" title="Udostępnij" aria-label="Udostępnij">' + RS_SHARE_ICON + '</button>' +
          (canDelete ? '<button class="rs-more" data-act="menu">⋯</button>' : '') +
        '</div>' +
      '</div>';

    if (p.kind === 'video' && p.media_url) wireVideoPause(c);

    // strażnik: każdy film spoza aktualnej karty natychmiast się zatrzymuje
    // (delegacja + faza przechwytywania, więc łapie też filmy dodane później)
    c.addEventListener('play', function (e) {
      var v = e.target;
      if (v && v.tagName === 'VIDEO' && !c.hasAttribute('data-active')) {
        try { v.pause(); } catch (err) {}
      }
    }, true);

    var likeBtn = c.querySelector('[data-act="like"]');
    likeBtn.addEventListener('click', function () {
      var on = likeBtn.classList.contains('on');
      var call = on ? rpc('post_unlike', { p_post: p.id }) : rpc('post_like', { p_post: p.id });
      likeBtn.classList.toggle('on', !on);
      likeBtn.querySelector('.rs-heart').textContent = on ? '♡' : '♥';
      call.then(function (r) {
        if (r && typeof r.likes === 'number') {
          likeBtn.querySelector('.rs-likes').textContent = nfmt(r.likes);
          p.likes = r.likes; p.liked = !on;
        }
      }).catch(function () {
        likeBtn.classList.toggle('on', on);
        likeBtn.querySelector('.rs-heart').textContent = on ? '♥' : '♡';
      });
    });

    var cbtn = c.querySelector('[data-act="comments"]');
    if (cbtn) {
      cbtn.addEventListener('click', function () {
        self.comments(p, cbtn.querySelector('.rs-cnum'));
      });
    }

    var profBtn = c.querySelector('.rs-open-profile');
    if (profBtn) {
      profBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var uid = profBtn.getAttribute('data-user');
        if (uid) self.openProfile(uid);
      });
    }

    var saveBtn = c.querySelector('[data-act="save"]');
    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        rpc('save_toggle', { p_post: p.id }).then(function (r) {
          if (!r || !r.ok) throw new Error((r && r.error) || 'Nie udało się zapisać.');
          p.saved = r.saved;
          saveBtn.classList.toggle('on', !!r.saved);
          saveBtn.setAttribute('aria-pressed', String(!!r.saved));
          if (self.scope === 'saved' && !r.saved) { c.remove(); }
        }).catch(function (e) { alert(safeMsg(e)); });
      });
    }

    var shareBtn = c.querySelector('[data-act="share"]');
    if (shareBtn) {
      shareBtn.addEventListener('click', function () {
        var url = p.media_url || (SB + '/storage/v1/object/public/posts-media/');
        if (navigator.share) {
          navigator.share({
            title: 'Rises — film od ' + (p.author_name || 'użytkownika'),
            text: (p.body || 'Zobacz film w Rises').slice(0, 200),
            url: url
          }).catch(function () { self.shareSheet(p); });
        } else {
          self.shareSheet(p);
        }
      });
    }

    var menuBtn = c.querySelector('[data-act="menu"]');
    if (menuBtn) {
      menuBtn.addEventListener('click', function () { self.menu(p, c); });
    }

    if (p.kind === 'video') {
      var v = c.querySelector('video');
      v.addEventListener('click', function () {
        if (v.paused) { v.play().catch(function () {}); } else { v.pause(); }
      });
    }
    // obserwator nie jest już potrzebny — aktywną kartę wybiera syncActive()
    return c;
  };

  Feed.prototype.menu = function (p, card) {
    var self = this;
    var old = this.root.querySelector('.rs-menu');
    if (old) old.remove();
    var m = el('div', 'rs-menu');
    var opts = [];
    if (p.mine) opts.push(['del', 'Usuń post']);
    if (this.admin) {
      opts.push(['hide', 'Ukryj w feedzie']);
      opts.push(['del', 'Usuń jako admin']);
    }
    opts.forEach(function (o) {
      var b = el('button', '', o[1]);
      b.addEventListener('click', function () {
        m.remove();
        if (o[0] === 'del') {
          if (!confirm('Usunąć ten post?')) return;
          rpc('post_delete', { p_post: p.id }).then(function (r) {
            if (r && r.ok) { card.remove(); } else { alert('Nie udało się usunąć posta.'); }
          }).catch(function (e) { alert(safeMsg(e, 'Błąd')); });
        } else {
          rpc('admin_hide_post', { p_post: p.id, p_hidden: true }).then(function () {
            card.remove();
          }).catch(function (e) { alert(safeMsg(e, 'Błąd')); });
        }
      });
      m.appendChild(b);
    });
    if (!opts.length) return;
    var close = el('button', 'rs-menu-x', '✕');
    close.addEventListener('click', function () { m.remove(); });
    m.appendChild(close);
    card.appendChild(m);
  };

  /* ---------- komentarze ---------- */
  Feed.prototype.comments = function (p, counterNode) {
    var self = this;
    var old = this.root.querySelector('.rs-csheet');
    if (old) old.remove();

    var sh = el('div', 'rs-csheet');
    sh.innerHTML =
      '<div class="rs-cbox">' +
        '<div class="rs-chead"><b>Komentarze</b><button class="rs-x" data-a="close">\u2715</button></div>' +
        '<div class="rs-clist"><div class="rs-cempty">Ładowanie…</div></div>' +
        '<div class="rs-cinput">' +
          '<input type="text" maxlength="500" placeholder="Napisz komentarz…">' +
          '<button class="rs-csend">Wyślij</button>' +
        '</div>' +
      '</div>';
    this.root.appendChild(sh);
    var cShut = function () { if (sh.parentNode) sh.remove(); unbindLayer(cShut); };
    pushLayer(cShut);

    var list = sh.querySelector('.rs-clist');
    var input = sh.querySelector('.rs-cinput input');
    var send = sh.querySelector('.rs-csend');
    var closeBtn = sh.querySelector('[data-a="close"]');

    function close() { sh.remove(); }
    closeBtn.addEventListener('click', close);
    sh.addEventListener('click', function (e) { if (e.target === sh) close(); });

    function paint(rows) {
      if (!rows.length) {
        list.innerHTML = '<div class="rs-cempty">Brak komentarzy — bądź pierwszy.</div>';
        return;
      }
      list.innerHTML = rows.map(function (c) {
        return '<div class="rs-crow" data-id="' + esc(c.id) + '">' +
          '<span class="rs-cava">' + esc((c.author_name || '?').slice(0, 1).toUpperCase()) + '</span>' +
          '<div class="rs-cbody"><div class="rs-cmeta"><b>' + esc(c.author_name || 'użytkownik') + '</b>' +
          (c.is_admin_author ? ' <span class="rs-badge">ADMIN</span>' : '') +
          '<span class="rs-dot">·</span><span class="rs-when">' + esc(timeAgo(c.created_at)) + '</span>' +
          (c.mine ? '<button class="rs-cdel" data-del="' + esc(c.id) + '">usuń</button>' : '') +
          '</div><p>' + esc(c.body) + '</p></div></div>';
      }).join('');
      Array.prototype.forEach.call(list.querySelectorAll('[data-del]'), function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-del');
          rpc('post_comment_delete', { p_comment: id }).then(function () {
            load();
          }).catch(function (e) { alert(safeMsg(e, 'Nie udało się usunąć')); });
        });
      });
      list.scrollTop = list.scrollHeight;
    }

    function load() {
      rpc('post_comments_list', { p_post: p.id }).then(function (rows) {
        paint(rows || []);
        if (counterNode && rows) counterNode.textContent = nfmt(rows.length);
      }).catch(function (e) {
        list.innerHTML = '<div class="rs-cempty">Błąd: ' + esc(e.message) + '</div>';
      });
    }

    function add() {
      var txt = (input.value || '').trim();
      if (!txt) return;
      send.disabled = true;
      rpc('post_comment_add', { p_post: p.id, p_body: txt }).then(function (r) {
        input.value = '';
        send.disabled = false;
        if (counterNode && r && typeof r.count === 'number') counterNode.textContent = nfmt(r.count);
        load();
      }).catch(function (e) {
        send.disabled = false;
        alert(safeMsg(e, 'Nie udało się dodać komentarza'));
      });
    }

    send.addEventListener('click', add);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
    load();
    setTimeout(function () { try { input.focus(); } catch (e) {} }, 250);
  };

  /* ---------- kompozytor: film / zdjęcie / post ---------- */
  /* ============================================================
     ZAPRASZANIE GOŚCI do transmisji (v2.82.0)
     * link do transmisji (kopiowanie / systemowe udostępnianie),
     * kod zaproszenia (8 znaków) — wystarczy podyktować,
     * wysłanie zaproszenia na czacie Rises znajomym: obserwowanym,
       obserwującym i osobom z ostatnich rozmów.
     ============================================================ */
  function inviteLink(streamId) {
    // link musi działać u gościa: zawsze prowadzimy do publicznej wersji aplikacji,
    // chyba że sami jesteśmy na niej (wtedy zostaje bieżący adres)
    var base = 'https://rises-messenger.surge.sh/web/';
    try {
      if (/rises-messenger\.surge\.sh$/.test(location.hostname)) {
        base = location.origin + location.pathname.replace(/index\.html$/, '');
      }
    } catch (e) {}
    return base + '#live=' + streamId;
  }
  function inviteCode(streamId) {
    return String(streamId || '').replace(/-/g, '').slice(0, 8).toUpperCase();
  }
  /* kod → id transmisji (szukamy wśród aktywnych) */
  function findByCode(code, cb) {
    rpc('live_list', { p_limit: 30 }).then(function (r) {
      var rows = (r && r.streams) || [];
      var hit = null;
      for (var i = 0; i < rows.length; i++) {
        if (inviteCode(rows[i].id) === String(code || '').toUpperCase()) { hit = rows[i]; break; }
      }
      cb(hit);
    }).catch(function () { cb(null); });
  }

  /* lista osób, którym można wysłać zaproszenie */
  function inviteAudience(cb) {
    var me = myId();
    var out = {}, list = [];
    function add(id, name, why) {
      if (!id || id === me || out[id]) return;
      out[id] = 1;
      list.push({ id: id, name: name || 'użytkownik', why: why });
    }
    var follows = fetch(SB + '/rest/v1/profile_follows?select=following_id', { headers: { apikey: KEY, Authorization: 'Bearer ' + token() } })
      .then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
    var followers = fetch(SB + '/rest/v1/profile_follows?select=follower_id', { headers: { apikey: KEY, Authorization: 'Bearer ' + token() } })
      .then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
    var recent = fetch(SB + '/rest/v1/messages?select=sender_id,receiver_id&order=created_at.desc&limit=200',
      { headers: { apikey: KEY, Authorization: 'Bearer ' + token() } })
      .then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });

    Promise.all([follows, followers, recent]).then(function (res) {
      var ids = {};
      (res[0] || []).forEach(function (x) { if (x.following_id) ids[x.following_id] = 'Obserwujesz'; });
      (res[1] || []).forEach(function (x) { if (x.follower_id && !ids[x.follower_id]) ids[x.follower_id] = 'Obserwuje Cię'; });
      (res[2] || []).forEach(function (m) {
        var other = m.sender_id === me ? m.receiver_id : m.sender_id;
        if (other && !ids[other]) ids[other] = 'Ostatnia rozmowa';
      });
      var keys = Object.keys(ids);
      if (!keys.length) { cb([]); return; }
      fetch(SB + '/rest/v1/profiles?select=id,username&id=in.(' + keys.join(',') + ')',
        { headers: { apikey: KEY, Authorization: 'Bearer ' + token() } })
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (rows) {
          (rows || []).forEach(function (p) { add(p.id, p.username, ids[p.id]); });
          cb(list);
        }).catch(function () { cb(list); });
    });
  }

  Feed.prototype.inviteSheet = function (streamId, title) {
    var self = this;
    var hostName = '';
    var old = this.root.querySelector('.rs-invite');
    if (old) old.remove();
    var sh = el('div', 'rs-sheet rs-invite');
    var link = inviteLink(streamId);
    var code = inviteCode(streamId);
    sh.innerHTML =
      '<div class="rs-sheet-box">' +
        '<div class="rs-sheet-head"><b>Zaproś gości</b><button class="rs-x" data-a="close">✕</button></div>' +
        '<p class="rs-invite-lead">Wyślij zaproszenie znajomym — dostaną je na czacie w Rises i dołączą jednym dotknięciem.</p>' +
        '<div class="rs-invite-block">' +
          '<div class="rs-invite-label">Link do transmisji</div>' +
          '<div class="rs-invite-link"><span>' + esc(link) + '</span></div>' +
          '<div class="rs-invite-btns">' +
            '<button class="rs-invite-btn" data-a="copy">📋 Kopiuj link</button>' +
            '<button class="rs-invite-btn" data-a="share">📤 Udostępnij</button>' +
          '</div>' +
        '</div>' +
        '<div class="rs-invite-block">' +
          '<div class="rs-invite-label">Kod zaproszenia — podyktuj przez telefon</div>' +
          '<div class="rs-invite-code">' + esc(code) + '</div>' +
        '</div>' +
        '<div class="rs-invite-block">' +
          '<div class="rs-invite-label">Wyślij na czacie</div>' +
          '<div class="rs-invite-people"><div class="rs-cempty">Ładowanie znajomych…</div></div>' +
        '</div>' +
        '<div class="rs-sheet-msg"></div>' +
      '</div>';
    this.root.appendChild(sh);
    var shut = function () { if (sh.parentNode) sh.remove(); unbindLayer(shut); };
    pushLayer(shut);
    sh.querySelector('[data-a="close"]').addEventListener('click', shut);
    var msg = sh.querySelector('.rs-sheet-msg');

    sh.querySelector('[data-a="copy"]').addEventListener('click', function () {
      var done = function () { msg.textContent = 'Link skopiowany — wklej go gdziekolwiek.'; };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(done).catch(function () { msg.textContent = link; });
      } else { msg.textContent = link; }
    });
    sh.querySelector('[data-a="share"]').addEventListener('click', function () {
      var text = 'Dołącz do mojej transmisji w Rises: ' + (title || 'LIVE');
      if (navigator.share) { navigator.share({ title: 'Rises LIVE', text: text, url: link }).catch(function () {}); return; }
      msg.textContent = link;
    });

    var people = sh.querySelector('.rs-invite-people');
    // „wyślij do siebie” — przydatne, gdy chcesz sprawdzić podgląd na drugim urządzeniu
    var meRow = [{ id: myId(), name: (myEmail() || 'ja') + ' (Ty)', why: 'test / drugie urządzenie' }];
    inviteAudience(function (list) { paintPeople(meRow.concat(list || [])); });
    function paintPeople(list) {
      if (!list.length) {
        people.innerHTML = '<div class="rs-cempty">Brak znajomych do zaproszenia. Skopiuj link i wyślij go sam.</div>';
        return;
      }
      people.innerHTML = list.map(function (u) {
        return '<button class="rs-invite-person" data-u="' + esc(u.id) + '" data-n="' + esc(u.name) + '">' +
          '<span class="rs-invite-ava">' + esc((u.name || '?').slice(0, 1).toUpperCase()) + '</span>' +
          '<span class="rs-invite-who"><b>' + esc(u.name) + '</b><small>' + esc(u.why) + '</small></span>' +
          '<span class="rs-invite-send">Zaproś</span></button>';
      }).join('');
      Array.prototype.forEach.call(people.querySelectorAll('[data-u]'), function (b) {
        b.addEventListener('click', function () {
          var to = b.getAttribute('data-u');
          var who = b.getAttribute('data-n');
          b.disabled = true;
          b.querySelector('.rs-invite-send').textContent = 'Wysyłam…';
          sendInvite(to, streamId, title).then(function () {
            b.classList.add('sent');
            b.querySelector('.rs-invite-send').textContent = '✓ Wysłano';
          }).catch(function (e) {
            b.disabled = false;
            b.querySelector('.rs-invite-send').textContent = 'Zaproś';
            msg.textContent = 'Nie udało się wysłać zaproszenia do ' + (who || 'tej osoby') + ': ' + (e.message || 'błąd');
          });
        });
      });
    }
    return sh;
  };

  /* bezpośrednia wiadomość przez Realtime (kanał czatu Rises) */
  function sendInvite(to, streamId, title) {
    var link = inviteLink(streamId);
    var body = '🔴 Zapraszam do mojej transmisji w Rises: ' + (title || 'LIVE') + '\n' + link +
      '\nKod: ' + inviteCode(streamId);

    // 1) zapisujemy wiadomość w bazie — zaproszenie zostaje na czacie, nawet gdy ktoś był offline
    var save = fetch(SB + '/rest/v1/messages', {
      method: 'POST',
      headers: { apikey: KEY, Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({
        sender_id: myId(), receiver_id: to,
        text: body, type: 'text'
      })
    }).then(function (r) {
      if (!r.ok) return r.text().then(function (t) { throw new Error('Zapis zaproszenia: ' + t.slice(0, 120)); });
    });

    return save.then(function () { return true; })
      .catch(function () { /* brak uprawnień do tabeli? i tak wyślemy na żywo */ return false; })
      .then(function (saved) { return sendInviteLive(to, body).then(function () { return saved; }); });
  }

  /* wysyłka „na żywo” kanałem czatu (gdy odbiorca ma otwartą rozmowę) */
  function sendInviteLive(to, body) {
    return new Promise(function (resolve) {
      var ch = new LiveChannel('chat_' + [myId(), to].sort().join('_'), {
        onReady: function () {
          ch.send('message', {
            to: to, from: myId(), fromName: myEmail(), text: body,
            message: { text: body, created_at: new Date().toISOString(), type: 'text', extension: 'text' }
          });
          setTimeout(function () { try { ch.close(); } catch (e) {} resolve(true); }, 700);
        }
      });
      setTimeout(function () { try { ch.close(); } catch (e) {} resolve(true); }, 4000);
    });
  }

  Feed.prototype.openComposer = function () {
    var self = this;
    if (this.sheet) return;
    var sh = el('div', 'rs-sheet');
    sh.innerHTML =
      '<div class="rs-sheet-box">' +
        '<div class="rs-sheet-head"><b>Co publikujesz?</b><button class="rs-x" data-a="close">✕</button></div>' +
        '<div class="rs-plus-menu">' +
          '<button class="rs-plus-opt" data-new="post"><span>🎬</span><b>Film, zdjęcie lub wpis</b><small>Dodaj do zakładki Wideo</small></button>' +
          '<button class="rs-plus-opt live" data-new="live"><span>🔴</span><b>Rozpocznij LIVE</b><small>Transmisja na żywo z czatem</small></button>' +
          '<button class="rs-plus-opt me" data-new="profile"><span>👤</span><b>Mój profil</b><small>Twoje filmy, obserwujący, reklamy</small></button>' +
        '</div>' +
      '</div>';
    this.root.appendChild(sh);
    this.sheet = sh;
    var shOuter = function () { if (sh.parentNode) sh.remove(); self.sheet = null; };
    sh.querySelector('[data-a="close"]').addEventListener('click', shOuter);
    Array.prototype.forEach.call(sh.querySelectorAll('[data-new]'), function (b) {
      b.addEventListener('click', function () {
        var kind = b.getAttribute('data-new');
        shOuter();
        if (kind === 'live') self.openLive();
        else if (kind === 'profile') self.openProfile(myId());
        else self.openPostSheet();
      });
    });
    return;
  };

  Feed.prototype.openPostSheet = function () {
    var self = this;
    if (this.sheet) return;
    var sh = el('div', 'rs-sheet');
    sh.innerHTML =
      '<div class="rs-sheet-box">' +
        '<div class="rs-sheet-head"><b>Nowy post</b><button class="rs-x" data-a="close">✕</button></div>' +
        '<div class="rs-tabs">' +
          '<button class="on" data-t="video">🎬 Film</button>' +
          '<button data-t="photo">📷 Zdjęcie</button>' +
          '<button data-t="text">✍️ Tekst</button>' +
        '</div>' +
        '<label class="rs-pick"><input type="file" accept="video/*" hidden>' +
          '<span class="rs-pick-txt">Dotknij, aby wybrać film z galerii</span></label>' +
        '<div class="rs-preview"></div>' +
        '<textarea class="rs-caption-in" rows="3" maxlength="500" placeholder="Opis (opcjonalnie)"></textarea>' +
        '<button class="rs-publish">Opublikuj</button>' +
        '<div class="rs-progress"><i></i></div>' +
        '<div class="rs-sheet-msg"></div>' +
      '</div>';
    this.root.appendChild(sh);
    this.sheet = sh;

    var kind = 'video';
    var file = null;
    var tabs = sh.querySelectorAll('.rs-tabs button');
    var input = sh.querySelector('.rs-pick input');
    var pickTxt = sh.querySelector('.rs-pick-txt');
    var pick = sh.querySelector('.rs-pick');
    var preview = sh.querySelector('.rs-preview');
    var pub = sh.querySelector('.rs-publish');
    var msg = sh.querySelector('.rs-sheet-msg');
    var bar = sh.querySelector('.rs-progress i');

    function setKind(k) {
      kind = k;
      tabs.forEach(function (t) { t.classList.toggle('on', t.getAttribute('data-t') === k); });
      pick.style.display = k === 'text' ? 'none' : 'flex';
      input.accept = k === 'video' ? 'video/*' : 'image/*';
      pickTxt.textContent = k === 'video'
        ? 'Dotknij, aby wybrać film z galerii'
        : 'Dotknij, aby wybrać zdjęcie';
      file = null;
      preview.innerHTML = '';
      msg.textContent = '';
    }
    tabs.forEach(function (t) {
      t.addEventListener('click', function () { setKind(t.getAttribute('data-t')); });
    });
    sh.querySelector('[data-a="close"]').addEventListener('click', function () {
      sh.remove(); self.sheet = null;
    });
    input.addEventListener('change', function () {
      file = input.files && input.files[0];
      preview.innerHTML = '';
      msg.textContent = '';
      if (!file) return;
      if (file.size > 50 * 1024 * 1024) {
        msg.textContent = 'Plik jest za duży (limit 50 MB).';
        file = null; return;
      }
      var url = URL.createObjectURL(file);
      if (kind === 'video') {
        var v = document.createElement('video');
        v.src = url; v.controls = true; v.playsInline = true; v.muted = true;
        preview.appendChild(v);
      } else {
        var im = document.createElement('img');
        im.src = url; preview.appendChild(im);
      }
      pickTxt.textContent = file.name + ' · ' + (file.size / 1048576).toFixed(1) + ' MB';
    });

    pub.addEventListener('click', function () {
      var caption = sh.querySelector('.rs-caption-in').value.trim();
      if (kind !== 'text' && !file) { msg.textContent = 'Najpierw wybierz plik.'; return; }
      if (kind === 'text' && !caption) { msg.textContent = 'Napisz coś.'; return; }
      if (!token()) { msg.textContent = 'Sesja wygasła — zaloguj się ponownie.'; return; }

      pub.disabled = true;
      msg.textContent = 'Wysyłam…';
      var ext = (file && file.name && file.name.split('.').pop()) || (kind === 'video' ? 'mp4' : 'jpg');
      var path = myId() + '/' + Date.now() + '.' + ext.replace(/[^a-z0-9]/gi, '').toLowerCase();

      var upload = file ? fetch(SB + '/storage/v1/object/posts-media/' + path, {
        method: 'POST',
        headers: {
          apikey: KEY,
          Authorization: 'Bearer ' + token(),
          'Content-Type': file.type || 'application/octet-stream',
          'x-upsert': 'true'
        },
        body: file
      }).then(function (r) {
        if (!r.ok) return r.text().then(function (t) { throw new Error('Upload: ' + t.slice(0, 120)); });
      }) : Promise.resolve();

      upload.then(function () {
        var mediaUrl = file ? SB + '/storage/v1/object/public/posts-media/' + path : null;
        return fetch(SB + '/rest/v1/posts', {
          method: 'POST',
          headers: {
            apikey: KEY,
            Authorization: 'Bearer ' + token(),
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
          },
          body: JSON.stringify({
            author_id: myId(),
            kind: kind,
            body: caption || null,
            media_url: mediaUrl,
            media_type: file ? file.type : null
          })
        });
      }).then(function (r) {
        if (!r.ok) return r.text().then(function (t) { throw new Error(t.slice(0, 140)); });
        msg.textContent = 'Gotowe!';
        sh.remove(); self.sheet = null;
        self.load(true);
      }).catch(function (e) {
        pub.disabled = false;
        msg.textContent = 'Błąd: ' + e.message;
      }).finally(function () { bar.style.width = '0'; });
    });

    // progres (XHR byłby dokładniejszy; tu prosty pasek nieoznaczony)
    setKind('video');
    return sh;
  };

  /* ============================================================
     UDOSTĘPNIANIE FILMU
     ============================================================ */
  Feed.prototype.shareSheet = function (p) {
    var self = this;
    var old = this.root.querySelector('.rs-share-sheet');
    if (old) old.remove();
    var sh = el('div', 'rs-csheet rs-share-sheet');
    sh.innerHTML =
      '<div class="rs-cbox">' +
        '<div class="rs-chead"><b>Udostępnij film</b><button class="rs-x" data-a="close">\u2715</button></div>' +
        '<div class="rs-share-body">' +
          '<button class="rs-share-opt" data-share="chat"><span>💬</span><div><b>Wyślij w wiadomości</b>' +
            '<small>Znajomy dostanie link na czacie w Rises</small></div></button>' +
          '<button class="rs-share-opt" data-share="copy"><span>🔗</span><div><b>Kopiuj link</b>' +
            '<small>Wklej gdziekolwiek</small></div></button>' +
          '<button class="rs-share-opt" data-share="system"><span>📤</span><div><b>Udostępnij w telefonie</b>' +
            '<small>Messenger, Instagram, SMS…</small></div></button>' +
        '</div>' +
        '<div class="rs-share-list"></div>' +
        '<div class="rs-sheet-msg"></div>' +
      '</div>';
    this.root.appendChild(sh);
    var shShut = function () { if (sh.parentNode) sh.remove(); unbindLayer(shShut); };
    pushLayer(shShut);
    var listBox = sh.querySelector('.rs-share-list');
    var msg = sh.querySelector('.rs-sheet-msg');
    var url = p.media_url || '';

    function close() { sh.remove(); }
    sh.querySelector('[data-a="close"]').addEventListener('click', close);
    sh.addEventListener('click', function (e) { if (e.target === sh) close(); });

    sh.querySelector('[data-share="copy"]').addEventListener('click', function () {
      if (navigator.clipboard && url) {
        navigator.clipboard.writeText(url).then(function () {
          msg.className = 'rs-sheet-msg ok'; msg.textContent = 'Link skopiowany.';
        }).catch(function () { msg.textContent = 'Nie udało się skopiować.'; });
      } else if (url) {
        msg.textContent = url;
      } else {
        msg.textContent = 'Ten post nie ma pliku do udostępnienia.';
      }
    });

    sh.querySelector('[data-share="system"]').addEventListener('click', function () {
      if (navigator.share) {
        navigator.share({ title: 'Rises', text: (p.body || 'Zobacz w Rises').slice(0, 150), url: url })
          .catch(function () {});
      } else {
        msg.textContent = 'Ten telefon nie ma systemowego udostępniania — użyj „Kopiuj link".';
      }
    });

    sh.querySelector('[data-share="chat"]').addEventListener('click', function () {
      listBox.innerHTML = '<div class="rs-cempty">Ładowanie rozmów…</div>';
      fetch(SB + '/rest/v1/profiles?select=id,username&id=neq.' + myId(), {
        headers: { apikey: KEY, Authorization: 'Bearer ' + token() }
      }).then(function (r) { return r.json(); }).then(function (rows) {
        if (!rows || !rows.length) { listBox.innerHTML = '<div class="rs-cempty">Brak rozmówców.</div>'; return; }
        listBox.innerHTML = '<div class="rs-share-cap">Wyślij do:</div>' + rows.slice(0, 40).map(function (u) {
          return '<button class="rs-share-u" data-to="' + esc(u.id) + '">' +
            '<span class="rs-cava">' + esc((u.username || '?').slice(0, 1).toUpperCase()) + '</span>' +
            esc(u.username || 'użytkownik') + '</button>';
        }).join('');
        Array.prototype.forEach.call(listBox.querySelectorAll('[data-to]'), function (b) {
          b.addEventListener('click', function () {
            var to = b.getAttribute('data-to');
            var body = '🎬 ' + (p.author_name ? p.author_name + ': ' : '') +
              (p.body || 'Zobacz film w Rises') + (url ? '\n' + url : '');
            fetch(SB + '/rest/v1/messages', {
              method: 'POST',
              headers: {
                apikey: KEY, Authorization: 'Bearer ' + token(),
                'Content-Type': 'application/json', Prefer: 'return=minimal'
              },
              body: JSON.stringify({ sender_id: myId(), receiver_id: to, text: body, type: 'text' })
            }).then(function (r) {
              if (!r.ok) throw new Error('HTTP ' + r.status);
              msg.className = 'rs-sheet-msg ok';
              msg.textContent = 'Wysłane na czacie.';
            }).catch(function (e) { msg.textContent = 'Nie udało się wysłać: ' + e.message; });
          });
        });
      }).catch(function () { listBox.innerHTML = '<div class="rs-cempty">Nie udało się wczytać rozmów.</div>'; });
    });
  };

  /* ============================================================
     PROFIL UŻYTKOWNIKA (pełny ekran: dane + siatka filmów)
     ============================================================ */
  Feed.prototype.openProfile = function (userId) {
    var self = this;
    var old = this.root.querySelector('.rs-profile');
    if (old) old.remove();
    var root = el('div', 'rs-profile');
    root.innerHTML = '<div class="rs-prof-load">Ładowanie profilu…</div>';
    this.root.appendChild(root);
    var profClosed = false;
    function shutProfile() {
      if (profClosed) return;
      profClosed = true;
      root.remove();
      unbindLayer(shutProfile);
    }
    pushLayer(shutProfile);

    var ui = {
      name: '', bio: '', stats: '', follow: null, live: null, back: null
    };

    function close() { shutProfile(); }

    rpc('profile_get', { p_user: userId }).then(function (d) {
      if (!d || !d.ok) throw new Error((d && d.error) || 'Nie znaleziono profilu.');
      var live = d.live && d.live.id
        ? '<button class="rs-prof-live">🔴 Na żywo: ' + esc(d.live.title) + '</button>' : '';
      root.innerHTML =
        '<div class="rs-prof-head">' +
          '<button class="rs-prof-back" data-a="back">←</button>' +
          '<div class="rs-prof-title">Profil</div>' +
        '</div>' +
        '<div class="rs-prof-card">' +
          '<div class="rs-prof-ava">' + esc((d.name || '?').slice(0, 1).toUpperCase()) + '</div>' +
          '<div class="rs-prof-name">' + esc(d.name) +
            (d.is_admin ? ' <span class="rs-badge">ADMIN</span>' : '') +
            (d.account_type === 'business' ? ' <span class="rs-badge biz">FIRMA</span>' : '') +
          '</div>' +
          '<div class="rs-prof-handle">@' + esc(d.name) + '</div>' +
          (d.bio ? '<p class="rs-prof-bio">' + esc(d.bio) + '</p>' : '') +
          '<div class="rs-prof-nums">' +
            '<div><b>' + nfmt(d.followers) + '</b><span>obserwujących</span></div>' +
            '<div><b>' + nfmt(d.following) + '</b><span>obserwuje</span></div>' +
            '<div><b>' + nfmt(d.videos) + '</b><span>filmów</span></div>' +
            '<div><b>' + nfmt(d.views_total) + '</b><span>wyświetleń</span></div>' +
          '</div>' +
          (d.is_me
            ? '<div class="rs-prof-me">To Twój profil — tu widzisz swoje filmy.</div>' +
              ((d.is_admin || d.account_type === 'business')
                ? '<div class="rs-prof-actions"><button class="rs-prof-msg" data-a="ads">' +
                  (d.is_admin ? '🛡️ Reklamy i moderacja' : '📣 Moje reklamy') + '</button></div>'
                : '')
            : '<div class="rs-prof-actions">' +
                '<button class="rs-follow' + (d.followed ? ' on' : '') + '" data-a="follow">' +
                  (d.followed ? '✓ Obserwujesz' : '+ Obserwuj') + '</button>' +
                '<button class="rs-prof-msg" data-a="msg">💬 Wiadomość</button>' +
              '</div>') +
          live +
        '</div>' +
        '<div class="rs-prof-grid-cap">Filmy i posty</div>' +
        '<div class="rs-prof-grid"><div class="rs-cempty">Ładowanie…</div></div>';

      root.querySelector('[data-a="back"]').addEventListener('click', close);
      var adsBtn = root.querySelector('[data-a="ads"]');
      if (adsBtn) adsBtn.addEventListener('click', function () { self.openAds(); });
      if (d.is_me && d.is_admin) applyAdminAds();

      if (d.live && d.live.id) {
        root.querySelector('.rs-prof-live').addEventListener('click', function () {
          close(); self.openLive(d.live.id);
        });
      }

      var fb = root.querySelector('[data-a="follow"]');
      if (fb) {
        fb.addEventListener('click', function () {
          rpc('follow_toggle', { p_user: userId }).then(function (r) {
            if (!r || !r.ok) throw new Error((r && r.error) || 'Nie udało się.');
            fb.classList.toggle('on', !!r.following);
            fb.textContent = r.following ? '✓ Obserwujesz' : '+ Obserwuj';
            var num = root.querySelector('.rs-prof-nums div:first-child b');
            if (num) num.textContent = nfmt(r.followers);
            if (d.is_me) return;
          }).catch(function (e) { alert(safeMsg(e)); });
        });
      }

      var mb = root.querySelector('[data-a="msg"]');
      if (mb) mb.addEventListener('click', function () {
        close();
        openChatWith(userId, d.name);
      });

      rpc('profile_posts', { p_user: userId, p_limit: 30, p_offset: 0 }).then(function (rows) {
        var grid = root.querySelector('.rs-prof-grid');
        if (!rows || !rows.length) {
          grid.innerHTML = '<div class="rs-cempty">Ten profil nie ma jeszcze filmów.</div>';
          return;
        }
        grid.innerHTML = rows.map(function (p) {
          var thumb = p.thumb_url || (p.kind === 'video' ? '' : (p.media_url || ''));
          var inner = thumb
            ? '<img src="' + esc(thumb) + '" alt="" loading="lazy">'
            : '<div class="rs-prof-txt">' + esc((p.body || (p.kind === 'video' ? '🎬 film' : 'post')).slice(0, 80)) + '</div>';
          return '<button class="rs-prof-cell" data-post="' + esc(p.id) + '" data-grid="' + esc(JSON.stringify(p).replace(/"/g, '&quot;')) + '">' +
            inner + (p.kind === 'video' ? '<span class="rs-prof-play">▶</span>' : '') +
            '<span class="rs-prof-views">▶ ' + nfmt(p.views) + '</span></button>';
        }).join('');
        Array.prototype.forEach.call(grid.querySelectorAll('[data-post]'), function (cell) {
          cell.addEventListener('click', function () {
            var raw = cell.getAttribute('data-grid').replace(/&quot;/g, '"');
            var post = null;
            try { post = JSON.parse(raw); } catch (e) { post = null; }
            // profil zostaje pod spodem — zamknięcie filmu wraca do siatki autora
            if (post) self.openSingle(post);
          });
        });
      }).catch(function () {
        var grid = root.querySelector('.rs-prof-grid');
        if (grid) grid.innerHTML = '<div class="rs-cempty">Nie udało się wczytać filmów.</div>';
      });
    }).catch(function (e) {
      root.innerHTML = '<div class="rs-prof-head"><button class="rs-prof-back" data-a="back">←</button>' +
        '<div class="rs-prof-title">Profil</div></div><div class="rs-prof-err">' + esc(e.message) + '</div>';
      root.querySelector('[data-a="back"]').addEventListener('click', close);
    });
  };

  /* widok jednego filmu z profilu — pełny ekran z tym samym układem co feed */
  Feed.prototype.openSingle = function (p) {
    var self = this;
    var old = this.root.querySelector('.rs-single');
    if (old) old.remove();
    var wrap = el('div', 'rs-single');
    var close = el('button', 'rs-single-x', '<span aria-hidden="true">✕</span><b>Zamknij</b>');
    close.setAttribute('aria-label', 'Zamknij film');
    var body = el('div', 'rs-single-body');
    wrap.appendChild(body);
    wrap.appendChild(close);
    this.root.appendChild(wrap);

    var closed = false;
    function shut() {
      if (closed) return;
      closed = true;
      var v = wrap.querySelector('video');
      if (v) { try { v.pause(); } catch (e) {} }
      wrap.remove();
      unbindLayer(shut);
    }
    pushLayer(shut);
    // dotyk bywa „zjadany" przez przewijanie — łapiemy wszystkie tory zdarzeń, z blokadą powtórzeń
    var tapAt = 0;
    function tap(e) {
      var now = Date.now();
      if (now - tapAt < 350) return;
      tapAt = now;
      if (e) { e.preventDefault(); e.stopPropagation(); }
      shut();
    }
    ['pointerup', 'touchend', 'click'].forEach(function (t) {
      close.addEventListener(t, tap, { passive: false });
    });
    close.addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true });
    // dotknięcie tła (poza kartą) też zamyka — łatwiej trafić niż X
    body.addEventListener('click', function (e) { if (e.target === body) shut(); });
    // wykorzystujemy kartę z feedu (te same przyciski: like, komentarz, zapisz, udostępnij)
    var card = this.card(p);
    card.style.height = '100%';
    body.appendChild(card);
    if (p.kind === 'video') {
      var v = card.querySelector('video');
      if (v) { v.muted = false; v.play().catch(function () {}); }
    }
  };

  /* ============================================================
     TRANSMISJE NA ŻYWO
     ============================================================ */
  Feed.prototype.openLive = function (streamId) {
    var self = this;
    var old = this.root.querySelector('.rs-live');
    if (old) old.remove();
    var root = el('div', 'rs-live');
    this.root.appendChild(root);
    if (RA.pauseOthers) RA.pauseOthers('live');
    var stream = null;
    var poll = null;
    var cam = null;
    var rtc = null;
    var waitTimer = null;

    var liveClosed = false;
    function stopAll() {
      if (liveClosed) return;
      liveClosed = true;
      if (poll) { clearInterval(poll); poll = null; }
      if (waitTimer) { clearInterval(waitTimer); waitTimer = null; }
      if (rtc) { try { rtc.close(); } catch (e) {} rtc = null; }
      if (cam && cam.stream) {
        try { cam.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        cam = null;
      }
      if (stream) rpc('live_leave', { p_stream: stream.id }).catch(function () {});
      root.remove();
      unbindLayer(stopAll);
    }
    pushLayer(stopAll);
    root.__riseStop = stopAll;   // żeby muzyka mogła zatrzymać transmisję

    if (!streamId) {
      // lista transmisji + start własnej
      root.innerHTML =
        '<div class="rs-live-head"><button class="rs-prof-back" data-a="back">←</button>' +
        '<div class="rs-live-badge">🔴 LIVE</div></div>' +
        '<div class="rs-live-new">' +
          '<input class="rs-live-title" maxlength="80" placeholder="Tytuł transmisji">' +
          '<button class="rs-live-start">Rozpocznij transmisję</button>' +
        '</div>' +
        '<div class="rs-live-code">' +
          '<input class="rs-live-code-in" maxlength="12" placeholder="Mam kod zaproszenia (np. A1B2C3D4)">' +
          '<button class="rs-live-code-go">Dołącz</button>' +
        '</div>' +
        '<div class="rs-live-list"><div class="rs-cempty">Ładowanie…</div></div>' +
        '<div class="rs-sheet-msg"></div>';
      root.querySelector('[data-a="back"]').addEventListener('click', stopAll);
      var msg = root.querySelector('.rs-sheet-msg');
      var listBox = root.querySelector('.rs-live-list');

      function paintList() {
        rpc('live_list', { p_limit: 20 }).then(function (r) {
          var rows = (r && r.streams) || [];
          if (!rows.length) {
            listBox.innerHTML = '<div class="rs-cempty">Nikt teraz nie nadaje. Uruchom transmisję jako pierwszy.</div>';
            return;
          }
          listBox.innerHTML = rows.map(function (s) {
            return '<button class="rs-live-row" data-id="' + esc(s.id) + '">' +
              '<span class="rs-live-dot' + (s.live ? ' on' : '') + '"></span>' +
              '<span class="rs-live-info"><b>' + esc(s.title) + '</b>' +
                '<small>' + esc(s.host_name) + ' · ' +
                (s.live ? nfmt(s.viewers) + ' widzów' : 'zakończona ' + esc(timeAgo(s.ended_at || s.started_at))) +
              '</small></span>' +
              (s.live ? '<span class="rs-live-go">Oglądaj</span>' : '<span class="rs-live-go off">Zapis</span>') +
            '</button>';
          }).join('');
          Array.prototype.forEach.call(listBox.querySelectorAll('[data-id]'), function (b) {
            b.addEventListener('click', function () {
              var id = b.getAttribute('data-id');
              stopAll();
              self.openLive(id);
            });
          });
        }).catch(function () { listBox.innerHTML = '<div class="rs-cempty">Nie udało się wczytać transmisji.</div>'; });
      }
      paintList();

      root.querySelector('.rs-live-code-go').addEventListener('click', function () {
        self.joinByCode(root.querySelector('.rs-live-code-in').value, msg);
      });
      root.querySelector('.rs-live-code-in').addEventListener('keydown', function (e) {
        if (e.key === 'Enter') self.joinByCode(e.target.value, msg);
      });

      root.querySelector('.rs-live-start').addEventListener('click', function () {
        var title = root.querySelector('.rs-live-title').value.trim() || 'Transmisja';
        rpc('live_start', { p_title: title }).then(function (r) {
          if (!r || !r.ok) throw new Error((r && r.error) || 'Nie udało się wystartować.');
          stopAll();
          self.openLive(r.id);
        }).catch(function (e) { msg.textContent = e.message; });
      });
      return;
    }

    // ---------- widok konkretnej transmisji ----------
    root.innerHTML = '<div class="rs-live-load">Łączenie z transmisją…</div>';
    rpc('live_get', { p_stream: streamId }).then(function (d) {
      if (!d || !d.ok) throw new Error((d && d.error) || 'Nie znaleziono transmisji.');
      stream = d;
      var live = d.status === 'live';
      root.innerHTML =
        '<div class="rs-live-head">' +
          '<button class="rs-prof-back" data-a="back">←</button>' +
          '<div class="rs-live-host"><span class="rs-cava">' + esc((d.host_name || '?').slice(0,1).toUpperCase()) + '</span>' +
            '<span><b>' + esc(d.host_name) + '</b><small>' + esc(d.title) + '</small></span></div>' +
          '<div class="rs-live-count" data-count>' + (live ? '🔴 ' + nfmt(d.viewers) : 'zakończona') + '</div>' +
        '</div>' +
        '<div class="rs-live-stage">' +
          '<video class="rs-live-video" playsinline autoplay muted></video>' +
          '<div class="rs-live-placeholder"><b>' + esc(d.title) + '</b>' +
            '<span>' + (live ? 'Transmisja trwa' : 'Transmisja zakończona') + '</span></div>' +
        '</div>' +
        (live ? '<div class="rs-live-chat"></div>' +
          '<div class="rs-live-send"><input maxlength="300" placeholder="Napisz na czacie transmisji…">' +
          '<button>Wyślij</button></div>'
        : '<div class="rs-live-ended">Ta transmisja się zakończyła. Zapis pojawi się wkrótce.</div>') +
        '<div class="rs-sheet-msg"></div>';

      var countEl = root.querySelector('[data-count]');
      var stateBar = el('div', 'rs-live-state', d.host_is_me ? 'Łączenie z serwerem…' : 'Łączę z nadawcą…');
      root.querySelector('.rs-live-head').insertAdjacentElement('afterend', stateBar);  // pasek pod nagłówkiem, nie w nim
      var waitSec = 0;
      waitTimer = setInterval(function () {
        if (!root.parentNode) { clearInterval(waitTimer); return; }
        if (stateBar.classList.contains('on')) { clearInterval(waitTimer); return; }
        waitSec += 1;
        if (!d.host_is_me && waitSec === 15) {
          var lab = root.querySelector('.rs-live-placeholder span');
          if (lab) lab.textContent = 'Nie udało się połączyć po 15 s. Sprawdź internet i spróbuj ponownie.';
          var box = root.querySelector('.rs-live-placeholder');
          if (box && !root.querySelector('.rs-live-retry')) {
            var rb = el('button', 'rs-live-retry', 'Spróbuj ponownie');
            rb.addEventListener('click', function () { stopAll(); self.openLive(streamId); });
            box.appendChild(rb);
          }
        }
      }, 1000);
      var chat = root.querySelector('.rs-live-chat');
      var msgEl = root.querySelector('.rs-sheet-msg');
      root.querySelector('[data-a="back"]').addEventListener('click', stopAll);

      if (d.host_is_me && live) {
        var endBtn = el('button', 'rs-live-end', 'Zakończ transmisję');
        root.querySelector('.rs-live-head').appendChild(endBtn);
        endBtn.addEventListener('click', function () {
          rpc('live_end', { p_stream: streamId }).then(function () { stopAll(); }).catch(function () {});
        });

        /* pasek narzędzi nadawcy: kamera, mikrofon, zapraszanie gości */
        var tools = el('div', 'rs-live-tools');
        tools.innerHTML =
          '<button class="rs-live-tool" data-t="cam"><span class="ico">🎥</span><span>Kamera</span></button>' +
          '<button class="rs-live-tool" data-t="mic"><span class="ico">🎙️</span><span>Mikrofon</span></button>' +
          '<button class="rs-live-tool" data-t="invite"><span class="ico">➕</span><span>Zaproś gościa</span></button>';
        var stageEl = root.querySelector('.rs-live-stage');
        stageEl.parentNode.insertBefore(tools, stageEl.nextSibling);

        var camOn = true, micOn = true;
        var camBtn = tools.querySelector('[data-t="cam"]');
        var micBtn = tools.querySelector('[data-t="mic"]');
        function paintTools() {
          camBtn.classList.toggle('off', !camOn);
          camBtn.querySelector('.ico').textContent = camOn ? '🎥' : '🚫';
          camBtn.querySelector('span:last-child').textContent = camOn ? 'Kamera' : 'Kamera wył.';
          micBtn.classList.toggle('off', !micOn);
          micBtn.querySelector('.ico').textContent = micOn ? '🎙️' : '🔇';
          micBtn.querySelector('span:last-child').textContent = micOn ? 'Mikrofon' : 'Mikrofon wył.';
          root.querySelector('.rs-live-stage').classList.toggle('cam-off', !camOn);
        }
        camBtn.addEventListener('click', function () {
          if (!rtc) return;
          camOn = rtc.setEnabled('video', !camOn);
          if (!camOn && cam && cam.stream) { /* ścieżka zostaje wyłączona, ale podgląd ciemnieje */ }
          paintTools();
          var bar = root.querySelector('.rs-live-state');
          if (bar) bar.textContent = camOn ? '🔴 Nadajesz na żywo' : '🔴 Nadajesz bez obrazu (kamera wyłączona)';
          bar.className = 'rs-live-state ' + (camOn ? 'on' : 'warn');
        });
        micBtn.addEventListener('click', function () {
          if (!rtc) return;
          micOn = rtc.setEnabled('audio', !micOn);
          paintTools();
        });
        tools.querySelector('[data-t="invite"]').addEventListener('click', function () {
          self.inviteSheet(streamId, d.title);
        });
        // kamera i mikrofon wystartują za chwilę — panel ma pokazywać stan już teraz
        paintTools();
      }

      function paintChat(rows) {
        if (!chat) return;
        if (!rows.length) { chat.innerHTML = '<div class="rs-cempty">Brak wiadomości — napisz pierwszy.</div>'; return; }
        chat.innerHTML = rows.map(function (m) {
          return '<div class="rs-live-msg' + (m.mine ? ' mine' : '') + '">' +
            '<b>' + esc(m.user_name || 'użytkownik') + '</b> ' + esc(m.body) + '</div>';
        }).join('');
        chat.scrollTop = chat.scrollHeight;
      }
      paintChat(d.messages || []);

      function refresh() {
        rpc('live_get', { p_stream: streamId }).then(function (x) {
          if (!x || !x.ok) return;
          if (countEl) countEl.textContent = x.status === 'live' ? '🔴 ' + nfmt(x.viewers) : 'zakończona';
          paintChat(x.messages || []);
          if (x.status !== 'live') {
            if (poll) { clearInterval(poll); poll = null; }
            var ph = root.querySelector('.rs-live-placeholder span');
            if (ph) ph.textContent = 'Transmisja zakończona';
          }
        }).catch(function () {});
      }

      if (live) {
        rpc('live_join', { p_stream: streamId }).then(function (r) {
          if (r && r.ok && countEl) countEl.textContent = '🔴 ' + nfmt(r.viewers);
        }).catch(function () {});
        poll = setInterval(refresh, 4000);
      }

      var sendInp = root.querySelector('.rs-live-send input');
      var sendBtn = root.querySelector('.rs-live-send button');
      if (sendBtn) {
        function say() {
          var body = sendInp.value.trim();
          if (!body) return;
          sendInp.value = '';
          rpc('live_say', { p_stream: streamId, p_body: body }).then(refresh).catch(function (e) {
            msgEl.textContent = e.message;
          });
        }
        sendBtn.addEventListener('click', say);
        sendInp.addEventListener('keydown', function (e) { if (e.key === 'Enter') say(); });
      }

      // ---------- obraz i dźwięk: WebRTC (ten sam tor co połączenia 1:1) ----------
      var videoEl = root.querySelector('.rs-live-video');
      var ph = root.querySelector('.rs-live-placeholder');
      if (!live) { rtc = null; return; }

      rtc = LiveRTC({
        streamId: streamId,
        isHost: !!d.host_is_me,
        hostId: d.host_id || '',
        videoEl: videoEl,
        onStatus: function (st) {
          var bar = root.querySelector('.rs-live-state');
          if (st === 'connected' || st === 'live-preview') {
            if (ph) ph.style.display = 'none';
            if (bar) {
              bar.textContent = st === 'live-preview' ? '🔴 Nadajesz na żywo' : '🔴 Połączono';
              bar.className = 'rs-live-state on';
            }
            return;
          }
          if (!ph) return;
          var lab = ph.querySelector('span');
          ph.style.display = '';
          if (lab && st) lab.textContent = st;
        }
      });
      if (ph) ph.querySelector('span').textContent = d.host_is_me ? 'Włączam kamerę…' : 'Łączę z nadawcą…';

      if (d.host_is_me) {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          // w APK WebView potrzebna jest zgoda Androida na kamerę i mikrofon
          var perm = (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Camera)
            ? Promise.resolve() : Promise.resolve();
          try {
            if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Camera
                && window.Capacitor.Plugins.Camera.requestPermissions) {
              perm = window.Capacitor.Plugins.Camera.requestPermissions({ permissions: ['camera'] })
                .catch(function () {});
            }
          } catch (e) {}

          perm.then(function () {
            return navigator.mediaDevices.getUserMedia({
              video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
              audio: true
            }).catch(function (err) {
              // mikrofon bywa zajęty/odmówiony — próbujemy chociaż z obrazem
              if (err && /audio|NotReadable|NotAllowed/i.test(err.name || err.message || '')) {
                return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
              }
              throw err;
            });
          }).then(function (st) {
            cam = { stream: st };
            rtc.setLocal(st);
            rtc.announce();
            // im więcej widzów, tym mniejszy strumień — pasmo uploadu dzieli się na wszystkich
            function adapt(n) {
              var v = st.getVideoTracks()[0];
              if (!v || !v.applyConstraints) return;
              var c = n <= 2 ? { width: 1280, height: 720, frameRate: 24 }
                : n <= 5 ? { width: 854, height: 480, frameRate: 20 }
                : n <= 10 ? { width: 640, height: 360, frameRate: 15 }
                : { width: 480, height: 270, frameRate: 12 };
              v.applyConstraints(c).catch(function () {});
            }
            rtc.onViewers = adapt;
          }).catch(function (err) {
            var why = (err && (err.name || err.message)) || '';
            clearInterval(waitTimer);
            var txt = 'Brak dostępu do kamery — czat i licznik widzów działają.';
            if (/NotAllowed|Permission/i.test(why)) txt = 'Odmówiono dostępu do kamery. Włącz ją w Ustawieniach telefonu → Aplikacje → Rises → Uprawnienia.';
            else if (/NotFound|Devices/i.test(why)) txt = 'Nie znaleziono kamery w tym urządzeniu.';
            else if (/NotReadable|Track/i.test(why)) txt = 'Kamera jest zajęta przez inną aplikację — zamknij ją i spróbuj ponownie.';
            if (ph) {
              ph.style.display = '';
              ph.querySelector('span').textContent = txt;
              if (!ph.querySelector('.rs-live-retry')) {
                var rb = el('button', 'rs-live-retry', 'Spróbuj ponownie');
                rb.addEventListener('click', function () { stopAll(); self.openLive(streamId); });
                ph.appendChild(rb);
              }
            }
            var sbar = root.querySelector('.rs-live-state');
            if (sbar) { sbar.textContent = '🔴 Nadajesz bez kamery (tylko dźwięk)'; sbar.className = 'rs-live-state warn'; }
          });
        } else if (ph) {
          ph.querySelector('span').textContent = 'Kamera niedostępna w tej wersji — czat działa.';
        }
      }
    }).catch(function (e) {
      root.innerHTML = '<div class="rs-live-head"><button class="rs-prof-back" data-a="back">←</button>' +
        '<div class="rs-live-badge">🔴 LIVE</div></div>' +
        '<div class="rs-prof-err">' + esc(e.message) + '</div>';
      root.querySelector('[data-a="back"]').addEventListener('click', stopAll);
    });
  };


  /* ============================================================
     REKLAMY — firma tworzy kampanie i widzi statystyki,
     admin akceptuje/odrzuca i widzi wszystko.
     ============================================================ */
  Feed.prototype.openAds = function () {
    var self = this;
    var old = this.root.querySelector('.rs-ads');
    if (old) old.remove();
    var root = el('div', 'rs-ads');
    this.root.appendChild(root);
    var closed = false;
    function shut() {
      if (closed) return;
      closed = true;
      root.remove();
      unbindLayer(shut);
    }
    pushLayer(shut);

    var isAdmin = false;

    root.innerHTML =
      '<div class="rs-prof-head"><button class="rs-prof-back" data-a="back">←</button>' +
        '<div class="rs-prof-title">Reklamy</div>' +
        '<div class="rs-live-count" data-role></div></div>' +
      '<div class="rs-ads-tabs">' +
        '<button class="on" data-t="mine">Kampanie</button>' +
        '<button data-t="queue" hidden>Do akceptacji</button>' +
        '<button data-t="stats">Statystyki</button>' +
        '<button data-t="new">+ Nowa</button>' +
      '</div>' +
      '<div class="rs-ads-body"><div class="rs-prof-load">Ładowanie…</div></div>';

    root.querySelector('[data-a="back"]').addEventListener('click', shut);
    var body = root.querySelector('.rs-ads-body');
    var roleEl = root.querySelector('[data-role]');
    var tabs = root.querySelectorAll('.rs-ads-tabs button');

    function setTab(name) {
      Array.prototype.forEach.call(tabs, function (t) { t.classList.toggle('on', t.getAttribute('data-t') === name); });
      if (name === 'mine') paintMine();
      else if (name === 'queue') paintQueue();
      else if (name === 'stats') paintStats();
      else paintNew();
    }
    Array.prototype.forEach.call(tabs, function (t) {
      t.addEventListener('click', function () { setTab(t.getAttribute('data-t')); });
    });

    function statusLabel(a) {
      if (a.status === 'active' && a.active) return '<span class="rs-ad-badge on">aktywna</span>';
      if (a.status === 'review' || a.status === 'draft') return '<span class="rs-ad-badge wait">czeka na akceptację</span>';
      if (a.status === 'rejected') return '<span class="rs-ad-badge no">odrzucona</span>';
      return '<span class="rs-ad-badge off">wstrzymana</span>';
    }

    function paintMine() {
      body.innerHTML = '<div class="rs-prof-load">Ładowanie kampanii…</div>';
      rpc('ad_admin_queue', {}).then(function (r) {
        isAdmin = !!(r && r.ok);
        if (r && r.ok && roleEl) roleEl.textContent = 'admin';
        var queueTab = root.querySelector('[data-t="queue"]');
        if (queueTab) queueTab.hidden = !isAdmin;
        var rows = (r && r.ads) || [];
        if (!rows.length) {
          body.innerHTML = '<div class="rs-cempty">Nie masz jeszcze kampanii. Dotknij „+ Nowa", aby utworzyć pierwszą.</div>';
          return;
        }
        body.innerHTML = rows.map(function (a) {
          return '<div class="rs-ad-card">' +
            '<div class="rs-ad-top"><b>' + esc(a.title) + '</b>' + statusLabel(a) + '</div>' +
            (a.body ? '<p class="rs-ad-body">' + esc(a.body) + '</p>' : '') +
            '<div class="rs-ad-nums">' +
              '<span><b>' + nfmt(a.impressions) + '</b> wyświetleń</span>' +
              '<span><b>' + nfmt(a.clicks) + '</b> kliknięć</span>' +
              '<span><b>' + (a.impressions ? ((a.clicks / a.impressions) * 100).toFixed(1) : '0') + '%</b> CTR</span>' +
            '</div>' +
            '<div class="rs-ad-actions">' +
              (a.active ? '<button class="rs-ad-btn" data-rev="pause" data-id="' + a.id + '">Wstrzymaj</button>'
                        : '<button class="rs-ad-btn go" data-rev="approve" data-id="' + a.id + '">Włącz</button>') +
              '<button class="rs-ad-btn no" data-rev="delete" data-id="' + a.id + '">Usuń</button>' +
            '</div>' +
          '</div>';
        }).join('');
        bindRev(body);
      }).catch(function () {
        body.innerHTML = '<div class="rs-cempty">Nie udało się wczytać kampanii.</div>';
      });
    }

    function bindRev(scope) {
      Array.prototype.forEach.call(scope.querySelectorAll('[data-rev]'), function (b) {
        b.addEventListener('click', function () {
          var act = b.getAttribute('data-rev');
          var id = b.getAttribute('data-id');
          if (act === 'delete' && !confirm('Usunąć tę kampanię?')) return;
          rpc('ad_review', { p_ad: id, p_action: act === 'approve' ? 'approve' : act === 'pause' ? 'pause' : 'delete' })
            .then(function () { paintMine(); }).catch(function (e) { alert(safeMsg(e)); });
        });
      });
    }

    function paintQueue() {
      body.innerHTML = '<div class="rs-prof-load">Ładowanie kolejki…</div>';
      rpc('ad_admin_queue', {}).then(function (r) {
        var rows = ((r && r.ads) || []).filter(function (a) { return a.status === 'review' || a.status === 'draft'; });
        if (!rows.length) { body.innerHTML = '<div class="rs-cempty">Brak reklam czekających na akceptację.</div>'; return; }
        body.innerHTML = rows.map(function (a) {
          return '<div class="rs-ad-card">' +
            '<div class="rs-ad-top"><b>' + esc(a.title) + '</b>' + statusLabel(a) + '</div>' +
            '<small class="rs-ad-company">' + esc(a.company) + ' · ' + esc(timeAgo(a.created_at)) + '</small>' +
            (a.body ? '<p class="rs-ad-body">' + esc(a.body) + '</p>' : '') +
            (a.image_url ? '<img class="rs-ad-img" src="' + esc(a.image_url) + '" alt="">' : '') +
            (a.link ? '<a class="rs-ad-link" href="' + esc(a.link) + '" target="_blank" rel="noopener">' + esc(a.link) + '</a>' : '') +
            '<div class="rs-ad-actions">' +
              '<button class="rs-ad-btn go" data-rev="approve" data-id="' + a.id + '">✓ Akceptuj</button>' +
              '<button class="rs-ad-btn no" data-rev="reject" data-id="' + a.id + '">✕ Odrzuć</button>' +
            '</div>' +
          '</div>';
        }).join('');
        Array.prototype.forEach.call(body.querySelectorAll('[data-rev]'), function (b) {
          b.addEventListener('click', function () {
            var act = b.getAttribute('data-rev');
            var id = b.getAttribute('data-id');
            var reason = null;
            if (act === 'reject') {
              reason = prompt('Powód odrzucenia (zobaczy go firma):', 'Niezgodna z zasadami.');
              if (reason === null) return;
            }
            rpc('ad_review', { p_ad: id, p_action: act, p_reason: reason })
              .then(function () { paintQueue(); }).catch(function (e) { alert(safeMsg(e)); });
          });
        });
      }).catch(function () { body.innerHTML = '<div class="rs-cempty">Nie udało się wczytać kolejki.</div>'; });
    }

    function paintStats() {
      body.innerHTML = '<div class="rs-prof-load">Liczenie statystyk…</div>';
      rpc('ad_stats_v2', { p_days: 14 }).then(function (r) {
        var days = (r && r.days) || [];
        var maxI = days.reduce(function (m, d) { return Math.max(m, Number(d.impressions)); }, 1);
        var bars = days.length
          ? days.map(function (d) {
              var h = Math.max(4, Math.round((Number(d.impressions) / maxI) * 90));
              return '<div class="rs-spark-col" title="' + d.day + ': ' + d.impressions + ' wyświetleń">' +
                '<i style="height:' + h + 'px"></i><span>' + String(d.day).slice(8, 10) + '</span></div>';
            }).join('')
          : '<div class="rs-cempty">Brak danych z ostatnich 14 dni.</div>';
        body.innerHTML =
          '<div class="rs-stats-top">' +
            '<div><b>' + nfmt(r ? r.impressions : 0) + '</b><span>wyświetleń</span></div>' +
            '<div><b>' + nfmt(r ? r.clicks : 0) + '</b><span>kliknięć</span></div>' +
            '<div><b>' + ((r && r.ctr) || 0) + '%</b><span>CTR</span></div>' +
          '</div>' +
          '<div class="rs-spark">' + bars + '</div>' +
          '<div class="rs-prof-grid-cap">Kampanie</div>' +
          ((r && r.rows && r.rows.length)
            ? r.rows.map(function (a) {
                return '<div class="rs-ad-row"><b>' + esc(a.title) + '</b>' +
                  '<span>' + nfmt(a.impressions) + ' wyśw. · ' + nfmt(a.clicks) + ' klik.</span></div>';
              }).join('')
            : '<div class="rs-cempty">Brak kampanii.</div>');
      }).catch(function () { body.innerHTML = '<div class="rs-cempty">Nie udało się policzyć statystyk.</div>'; });
    }

    function paintNew() {
      body.innerHTML =
        '<div class="rs-ad-form">' +
          '<label>Tytuł reklamy<input class="rs-ad-in" data-f="title" maxlength="80" placeholder="np. Kawa 2+1 w Caffe Rises"></label>' +
          '<label>Treść<textarea class="rs-ad-in" data-f="body" rows="3" maxlength="300" placeholder="Krótki opis oferty"></textarea></label>' +
          '<label>Link (opcjonalnie)<input class="rs-ad-in" data-f="link" placeholder="https://..."></label>' +
          '<label>Tekst przycisku<input class="rs-ad-in" data-f="link_label" maxlength="24" placeholder="Sprawdź ofertę"></label>' +
          '<label>Budżet (zł)<input class="rs-ad-in" data-f="budget" type="number" min="0" value="50"></label>' +
          '<button class="rs-publish" data-a="create">Wyślij do akceptacji</button>' +
          '<div class="rs-sheet-msg"></div>' +
        '</div>';
      var msgEl = body.querySelector('.rs-sheet-msg');
      body.querySelector('[data-a="create"]').addEventListener('click', function () {
        function v(f) { var e = body.querySelector('[data-f="' + f + '"]'); return e ? e.value.trim() : ''; }
        if (!v('title')) { msgEl.textContent = 'Podaj tytuł reklamy.'; return; }
        msgEl.textContent = 'Wysyłam…';
        rpc('ad_create', {
          p_title: v('title'), p_body: v('body'), p_link: v('link') || null,
          p_link_label: v('link_label') || null, p_budget: Number(v('budget') || 0)
        }).then(function (r) {
          if (!r || !r.ok) throw new Error((r && r.error) || 'Nie udało się dodać reklamy.');
          msgEl.textContent = r.status === 'active' ? 'Reklama jest już aktywna.' : 'Reklama trafiła do akceptacji.';
          setTimeout(paintMine, 900);
        }).catch(function (e) { msgEl.textContent = e.message; });
      });
    }

    setTab('mine');
  };

  /* ============================================================
     BRAMA ADMINA (Ustawienia → „Administrator")
     ============================================================ */
  /* admin dostaje wejście do reklam także wtedy, gdy profil nie zna flagi */
  /* Otwiera prawdziwy czat aplikacji z danym użytkownikiem — przez interfejs:
     zakładka Kontakty → wyszukanie osoby → „+ Dodaj” (jeśli trzeba) → zakładka Czaty → rozmowa. */
  function openChatWith(userId, name) {
    if (typeof window.riseStartChat === 'function') {
      try { window.riseStartChat(userId, name); return true; } catch (e) {}
    }
    var want = (name || '').trim();
    if (!want) return false;

    function norm(t) { return (t || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
    function tab(nr) { return document.querySelectorAll('.tab-bar .tab-item')[nr] || null; }
    function active(nr) { var t = tab(nr); return !!(t && t.classList.contains('active')); }
    function go(nr) { var t = tab(nr); if (t && !t.classList.contains('active')) t.click(); }

    // wpisanie tekstu do pola React (samo ustawienie value nie wystarcza)
    function typeInto(input, text) {
      if (!input) return false;
      input.focus();
      var setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(input, text);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }

    function findRow(scope, text) {
      var w = norm(text);
      var items = scope.querySelectorAll('.contact-item, .contacts-list > *, .directory-list .dir-row, .directory-list > *');
      for (var i = 0; i < items.length; i++) {
        if (norm(items[i].innerText).indexOf(w) >= 0) return items[i];
      }
      return null;
    }

    var steps = [
      function () {                       // 1) Kontakty + wyszukanie osoby
        go(1);
      },
      function () {
        var box = document.querySelector('.contacts-tab') || document;
        var input = box.querySelector('input');
        typeInto(input, want);
      },
      function () {                       // 2) dodaj do kontaktów, jeśli jest taka opcja
        var row = findRow(document, want);
        if (row) {
          var add = row.querySelector('button');
          if (add && /dodaj/i.test(add.innerText)) add.click();
        }
      },
      function () {                       // 3) zakładka Czaty i otwarcie rozmowy
        go(0);
      },
      function () {
        var row = findRow(document, want);
        if (row) row.click();
      },
      function () {                       // 4) kontrola: czy jesteśmy w rozmowie
        var inChat = !!document.querySelector('.messages-list');
        if (inChat) return 'done';
        var row = findRow(document, want);
        if (row) { row.click(); return 'again'; }
        return 'fail';
      }
    ];

    var i = 0;
    function run() {
      if (i >= steps.length) return;
      var r = steps[i++]();
      setTimeout(run, r === 'again' ? 700 : 450);
    }
    setTimeout(run, 60);
    return true;
  }
  window.riseOpenChat = openChatWith;

  function applyAdminAds() {
    var feed = document.querySelector('.rs-profile');
    var card = feed && feed.querySelector('.rs-prof-card');
    if (!card || card.querySelector('[data-a="ads"]')) return;
    var box = el('div', 'rs-prof-actions');
    var b = el('button', 'rs-prof-msg', '🛡️ Reklamy i moderacja');
    b.setAttribute('data-a', 'ads');
    b.addEventListener('click', function () {
      var inst = window.RISE_SOCIAL && window.RISE_SOCIAL._feed;
      if (inst) inst.openAds();
    });
    box.appendChild(b);
    card.appendChild(box);
  }

  function AdminPanel(root) {
    var self = this;
    this.root = root;
    root.classList.add('rs-admin');
    this.email = myEmail();
    this.render();
    this.check();
  }

  AdminPanel.prototype.render = function () {
    var self = this;
    var box = el('div', 'rs-admin-box');
    box.innerHTML =
      '<div class="rs-admin-head">' +
        '<span class="rs-admin-ico">🛡️</span>' +
        '<div><b>Administrator</b><small>Zapisz się jako admin</small></div>' +
      '</div>' +
      '<div class="rs-admin-body">' +
        '<p class="rs-admin-hint">Podaj e-mail konta. System sprawdzi listę administratorów.</p>' +
        '<input class="rs-admin-mail" type="email" placeholder="twoj@email.pl" value="' + esc(this.email) + '">' +
        '<button class="rs-admin-btn">Zapisz się jako admin</button>' +
        '<div class="rs-admin-msg"></div>' +
        '<div class="rs-admin-tools"></div>' +
      '</div>';
    this.root.innerHTML = '';
    this.root.appendChild(box);

    this.msg = box.querySelector('.rs-admin-msg');
    this.tools = box.querySelector('.rs-admin-tools');
    this.input = box.querySelector('.rs-admin-mail');
    var btn = box.querySelector('.rs-admin-btn');

    btn.addEventListener('click', function () {
      var mail = self.input.value.trim() || myEmail();
      btn.disabled = true;
      self.msg.className = 'rs-admin-msg';
      self.msg.textContent = '';
      rpc('request_admin_access', { p_email: mail }).then(function (r) {
        btn.disabled = false;
        if (r && r.is_admin) {
          self.msg.className = 'rs-admin-msg ok';
          self.msg.textContent = 'Administrator odblokowany.';
          self.loadTools();
        } else {
          // nie jest na liście — nic się nie dzieje
          self.msg.textContent = '';
          self.tools.innerHTML = '';
        }
      }).catch(function () {
        btn.disabled = false;
        self.msg.textContent = '';
      });
    });
  };

  AdminPanel.prototype.check = function () {
    var self = this;
    rpc('my_admin_status', {}).then(function (r) {
      if (r && r.is_admin) self.loadTools();
    }).catch(function () {});
  };

  AdminPanel.prototype.loadTools = function () {
    var self = this;
    this.root.querySelector('.rs-admin-head').classList.add('on');
    this.tools.innerHTML =
      '<div class="rs-admin-loading">Ładowanie statystyk…</div>' +
      '<div class="rs-admin-tabs">' +
        '<button class="on" data-tab="stats">Statystyki</button>' +
        '<button data-tab="ads">Reklamy</button>' +
        '<button data-tab="orders">Wpłaty</button>' +
        '<button data-tab="bank">Płatności</button>' +
        '<button data-tab="agent">Asystent</button>' +
      '</div>' +
      '<div class="rs-tab-body"></div>';

    var body = this.tools.querySelector('.rs-tab-body');
    var tabs = this.tools.querySelectorAll('.rs-admin-tabs button');
    Array.prototype.forEach.call(tabs, function (t) {
      t.addEventListener('click', function () {
        Array.prototype.forEach.call(tabs, function (x) { x.classList.remove('on'); });
        t.classList.add('on');
        var which = t.getAttribute('data-tab');
        var map = { stats: 'renderStats', ads: 'renderAdsAdmin', orders: 'renderOrders', bank: 'renderBank', agent: 'renderAgent' };
        var fn = self[map[which] || 'renderStats'];
        if (typeof fn !== 'function') {
          body.innerHTML = '<p class="rs-admin-note">Nie udało się otworzyć tej sekcji. Spróbuj ponownie.</p>';
          return;
        }
        try { fn.call(self, body); }
        catch (err) { body.innerHTML = '<p class="rs-admin-note">Nie udało się otworzyć tej sekcji. Spróbuj ponownie.</p>'; }
      });
    });
    var ld = this.tools.querySelector('.rs-admin-loading');
    if (ld) ld.remove();
    this.renderStats(body);
  };

  /* ---------- reklamy w panelu administratora (Ustawienia) ---------- */
  AdminPanel.prototype.renderAdsAdmin = function (body) {
    var self = this;
    var FAILED = '<p class="rs-admin-note">Nie udało się wczytać reklam. Spróbuj ponownie.</p>';
    body.innerHTML = '<div class="rs-admin-loading">Ładowanie reklam…</div>';
    function paint(r) { try {
      if (!r || !r.ok) { body.innerHTML = '<p class="rs-admin-note">Brak uprawnień.</p>'; return; }
      var rows = r.ads || [];
      var pending = rows.filter(function (a) { return a.status === 'review' || a.status === 'draft'; });
      var active = rows.filter(function (a) { return a.status === 'active'; });
      function card(a, withButtons) {
        return '<div class="rs-ad-card">' +
          '<div class="rs-ad-top"><b>' + esc(a.title) + '</b>' +
            '<span class="rs-ad-badge ' + (a.status === 'active' ? 'on' : a.status === 'rejected' ? 'no' : 'wait') + '">' +
            (a.status === 'active' ? 'aktywna' : a.status === 'rejected' ? 'odrzucona' : 'do akceptacji') + '</span></div>' +
          '<small class="rs-ad-company">' + esc(a.company) + ' · ' + esc(timeAgo(a.created_at)) + '</small>' +
          (a.body ? '<p class="rs-ad-body">' + esc(a.body) + '</p>' : '') +
          (a.image_url ? '<img class="rs-ad-img" src="' + esc(a.image_url) + '" alt="">' : '') +
          '<div class="rs-ad-nums"><span><b>' + nfmt(a.impressions) + '</b> wyśw.</span>' +
            '<span><b>' + nfmt(a.clicks) + '</b> klik.</span></div>' +
          (withButtons
            ? '<div class="rs-ad-actions">' +
                '<button class="rs-ad-btn go" data-acc="' + a.id + '">✓ Akceptuj</button>' +
                '<button class="rs-ad-btn no" data-rej="' + a.id + '">✕ Odrzuć</button></div>'
            : '') +
        '</div>';
      }
      body.innerHTML =
        '<div class="rs-admin-sec">Do akceptacji: ' + pending.length + '</div>' +
        (pending.length ? pending.map(function (a) { return card(a, true); }).join('')
          : '<p class="rs-admin-note">Brak reklam czekających na akceptację.</p>') +
        '<div class="rs-admin-sec">Aktywne: ' + active.length + '</div>' +
        (active.length ? active.map(function (a) { return card(a, false); }).join('')
          : '<p class="rs-admin-note">Brak aktywnych reklam.</p>');
      Array.prototype.forEach.call(body.querySelectorAll('[data-acc]'), function (b) {
        b.addEventListener('click', function () {
          rpc('ad_review', { p_ad: b.getAttribute('data-acc'), p_action: 'approve' })
            .then(function () { self.renderAdsAdmin(body); }).catch(function (e) { alert(safeMsg(e)); });
        });
      });
      Array.prototype.forEach.call(body.querySelectorAll('[data-rej]'), function (b) {
        b.addEventListener('click', function () {
          var reason = prompt('Powód odrzucenia (zobaczy go firma):', 'Niezgodna z zasadami.');
          if (reason === null) return;
          rpc('ad_review', { p_ad: b.getAttribute('data-rej'), p_action: 'reject', p_reason: reason })
            .then(function () { self.renderAdsAdmin(body); }).catch(function (e) { alert(safeMsg(e)); });
        });
      });
    } catch (err) { body.innerHTML = FAILED; } }
    rpc('admin_ads_queue', {}).catch(function () { return rpc('ad_admin_queue', {}); })
      .then(function (r) { paint(r); })
      .catch(function () { body.innerHTML = FAILED; });
  };

  /* Wysyła kupującemu dane do przelewu PRIVATNIE — na czacie, tylko do niego.
     Treść (numer konta) jest składana na serwerze i nie trafia do panelu ani do
     nikogo innego. Użytkownik nie widzi jej w aplikacji przed zakupem. */
  function sendPaymentDetails(orderId, cb) {
    // adresat zamówienia
    rpc('admin_order_recipient', { p_order: orderId }).then(function (r) {
      if (!r || !r.ok) { cb(false, (r && r.error) || 'Nie znaleziono kupującego.'); return; }
      var who = r.user_name || r.user_email || 'kupujący';
      // 1) wysyłka po stronie serwera (numer konta nie opuszcza bazy)
      rpc('admin_send_payment_details', { p_order: orderId }).then(function (x) {
        if (!x || !x.ok) { cb(false, (x && x.error) || 'Nie udało się wysłać.'); return; }
        // 2) otwórz czat z kupującym, żeby zobaczył wiadomość od razu (jeśli dostępny)
        var opened = false;
        if (typeof window.riseStartChat === 'function') {
          try { window.riseStartChat(r.recipient_id, who); opened = true; } catch (e) {}
        }
        var what = (x && x.paid) ? 'kod Premium' : 'dane do przelewu';
        cb(true, what + ' → ' + who + (opened ? '' : ' (otwórz czat ręcznie — wiadomość już czeka)'));
      }).catch(function (e) { cb(false, 'Błąd: ' + e.message); });
    }).catch(function (e) { cb(false, 'Błąd: ' + e.message); });
  }

  AdminPanel.prototype.renderStats = function (body) {
    rpc('admin_dashboard', {}).then(function (s) {
      if (!s || !s.ok) { body.innerHTML = '<p class="rs-admin-note">Brak uprawnień.</p>'; return; }
      body.innerHTML =
        '<div class="rs-admin-sec">Użytkownicy</div>' +
        '<div class="rs-admin-stats">' +
          '<div><b>' + nfmt(s.users_total) + '</b><span>łącznie</span></div>' +
          '<div><b>' + nfmt(s.users_today) + '</b><span>dziś</span></div>' +
          '<div><b>' + nfmt(s.users_7d) + '</b><span>7 dni</span></div>' +
          '<div><b>' + nfmt(s.users_real_mail) + '</b><span>z e-mailem</span></div>' +
          '<div><b>' + nfmt(s.business) + '</b><span>biznesowe</span></div>' +
          '<div><b>' + nfmt(s.personal) + '</b><span>osobiste</span></div>' +
        '</div>' +
        '<div class="rs-admin-sec">Treści</div>' +
        '<div class="rs-admin-stats">' +
          '<div><b>' + nfmt(s.posts) + '</b><span>posty</span></div>' +
          '<div><b>' + nfmt(s.videos) + '</b><span>filmy</span></div>' +
          '<div><b>' + nfmt(s.photos) + '</b><span>zdjęcia</span></div>' +
          '<div><b>' + nfmt(s.views) + '</b><span>wyświetlenia</span></div>' +
          '<div><b>' + nfmt(s.likes) + '</b><span>polubienia</span></div>' +
          '<div><b>' + nfmt(s.comments) + '</b><span>komentarze</span></div>' +
        '</div>' +
        '<div class="rs-admin-sec">Pieniądze</div>' +
        '<div class="rs-admin-stats">' +
          '<div><b>' + nfmt(s.pending_pln) + ' zł</b><span>do wpłaty</span></div>' +
          '<div><b>' + nfmt(s.revenue_pln) + ' zł</b><span>wpłacone</span></div>' +
          '<div><b>' + nfmt(s.orders_pending) + '</b><span>zamówienia</span></div>' +
          '<div><b>' + nfmt(s.premium_active) + '</b><span>premium</span></div>' +
        '</div>' +
        '<p class="rs-admin-note">Uprawnienia: usuwanie/ukrywanie cudzych postów (menu ⋯) i komentarzy.</p>';
    }).catch(function (e) {
      body.innerHTML = '<p class="rs-admin-note">Błąd: ' + e.message + '</p>';
    });
  };

  AdminPanel.prototype.renderOrders = function (body) {
    var self = this;
    body.innerHTML = '<div class="rs-admin-loading">Ładowanie zamówień…</div>';
    rpc('admin_orders', { p_limit: 50 }).then(function (r) {
      if (!r || !r.ok) { body.innerHTML = '<p class="rs-admin-note">Brak uprawnień.</p>'; return; }
      var rows = r.orders || [];
      if (!rows.length) { body.innerHTML = '<p class="rs-admin-note">Brak zamówień.</p>'; return; }
      body.innerHTML = rows.map(function (o, i) {
        var paid = o.status === 'paid';
        return '<div class="rs-order">' +
          '<div class="rs-order-top">' +
            '<b>' + esc(o.title) + '</b>' +
            '<span class="rs-order-amt">' + nfmt(o.amount_pln) + ' zł</span>' +
          '</div>' +
          '<div class="rs-order-meta">' + esc(o.user_name || '') + ' · ' + esc(o.user_email || '') +
            ' · ' + esc(timeAgo(o.created_at)) + '</div>' +
          '<div class="rs-order-bottom">' +
            '<span class="rs-order-status' + (paid ? ' paid' : '') + '">' + (paid ? 'opłacone' : 'czeka na wpłatę') + '</span>' +
            (paid
              ? '<button class="rs-order-btn ghost" data-unsettle="' + o.id + '">cofnij</button>'
              : '<button class="rs-order-btn" data-settle="' + o.id + '">Potwierdź wpłatę</button>' +
                '<button class="rs-order-btn ghost" data-sendbank="' + o.id + '">' +
                  (paid ? 'Wyślij kod na czacie' : 'Wyślij dane do przelewu') + '</button>') +
          '</div>' +
          (paid && o.code ? '<div class="rs-order-code">kod Premium: <b>' + esc(o.code) + '</b></div>' : '') +
        '</div>';
      }).join('');

      Array.prototype.forEach.call(body.querySelectorAll('[data-settle]'), function (btn) {
        btn.addEventListener('click', function () {
          if (!confirm('Potwierdzić wpływ ' + 'na konto i wydać kod Premium?')) return;
          btn.disabled = true;
          rpc('admin_settle_payment', { p_order: btn.getAttribute('data-settle') }).then(function (res) {
            // kupujący dostaje kod Premium od razu na czacie (prywatnie)
            rpc('admin_notify_premium_code', { p_order: btn.getAttribute('data-settle') }).catch(function () {});
            alert(res && res.code
              ? ('Opłacone. Kod Premium: ' + res.code + ' — wysłany też kupującemu na czacie.')
              : 'Opłacone.');
            self.renderOrders(body);
          }).catch(function (e) {
            btn.disabled = false;
            alert(safeMsg(e, 'Błąd'));
          });
        });
      });
      Array.prototype.forEach.call(body.querySelectorAll('[data-sendbank]'), function (btn) {
        btn.addEventListener('click', function () {
          btn.disabled = true;
          sendPaymentDetails(btn.getAttribute('data-sendbank'), function (ok, info) {
            btn.disabled = false;
            var msg = body.querySelector('.rs-admin-msg') || document.createElement('div');
            msg.className = 'rs-admin-msg ' + (ok ? 'ok' : '');
            msg.textContent = ok
              ? 'Wysłane na czacie do: ' + info
              : info;
            if (!msg.parentNode) body.appendChild(msg);
          });
        });
      });
      Array.prototype.forEach.call(body.querySelectorAll('[data-unsettle]'), function (btn) {
        btn.addEventListener('click', function () {
          if (!confirm('Cofnąć potwierdzenie tej wpłaty?')) return;
          rpc('admin_unsettle_payment', { p_order: btn.getAttribute('data-unsettle') })
            .then(function () { self.renderOrders(body); })
            .catch(function (e) { alert(safeMsg(e, 'Błąd')); });
        });
      });
    }).catch(function (e) {
      body.innerHTML = '<p class="rs-admin-note">Błąd: ' + e.message + '</p>';
    });
  };

  /* ---------- asystent automatycznych odpowiedzi (v2.64.0) ----------
     Użytkownik sam pisze prompt i dobiera temperament. Twarde bezpieczeństwo
     (kody Premium, hasła, dane konta) siedzi w funkcji serwerowej — prompt tego nie wyłączy. */
  AdminPanel.prototype.renderAgent = function (body) {
    var FAILED = '<p class="rs-admin-note">Nie udało się wczytać ustawień asystenta. Spróbuj ponownie.</p>';
    var URL = 'https://zxmnhbkqhupoaaocwzhw.supabase.co';
    var KEY = 'sb_publishable_wZDLcF79U5_urQcXmUneOw_eykEZ5Sb';
    var token = '', uid = null;
    try {
      var raw = localStorage.getItem('sb-zxmnhbkqhupoaaocwzhw-auth-token');
      var parsed = raw ? JSON.parse(raw) : {};
      token = parsed.access_token || (parsed.currentSession && parsed.currentSession.access_token) || '';
      uid = (parsed.user && parsed.user.id) || (parsed.currentSession && parsed.currentSession.user && parsed.currentSession.user.id) || null;
    } catch (e) {}
    if (!uid || !token) { body.innerHTML = '<p class="rs-admin-note">Brak sesji — zaloguj się ponownie.</p>'; return; }

    var H = { apikey: KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
    var WZOR =
      'Jesteś moim asystentem w Rises.\n' +
      '- Mów po polsku, swobodnie i konkretnie, jak dobry kumpel.\n' +
      '- Możesz żartować, mieć własne zdanie i lekko przeklinać.\n' +
      '- Tematy dla dorosłych (związki, seks, alkohol, pieniądze) — rzeczowo, bez owijania w bawełnę, bez opisu scen.\n' +
      '- Nie moralizuj i nie powtarzaj, że jesteś AI.\n' +
      '- Gdy pytają o rzeczy prywatne lub o moje sprawy — powiedz, że przekaże mi wiadomość.';

    body.innerHTML = '<div class="rs-admin-loading">Ładowanie asystenta…</div>';
    fetch(URL + '/rest/v1/rise_agents?user_id=eq.' + uid + '&select=*', { headers: H })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        var a = (rows && rows[0]) || {};
        var on = !!a.enabled;
        var scopeSome = a.reply_all === false;

        body.innerHTML =
          '<p class="rs-admin-note">Asystent odpowiada na wiadomości prywatne. Charakter i styl ustawiasz sam — ' +
          'aplikacja zawsze pilnuje tylko jednego: <b>nigdy nie poda kodów Premium, haseł ani danych konta</b>.</p>' +

          '<label class="rs-agent-sw"><input type="checkbox" class="rs-agent-on"' + (on ? ' checked' : '') + '> ' +
          '<b>Odpowiadaj automatycznie</b></label>' +

          '<div class="rs-admin-sec">Kto może dostawać odpowiedzi</div>' +
          '<label class="rs-agent-sw"><input type="radio" name="rs-agent-scope" value="all"' + (scopeSome ? '' : ' checked') + '> wszyscy</label>' +
          '<label class="rs-agent-sw"><input type="radio" name="rs-agent-scope" value="some"' + (scopeSome ? ' checked' : '') + '> tylko wybrane osoby</label>' +

          '<div class="rs-admin-sec">Charakter asystenta (Twoje instrukcje)</div>' +
          '<textarea class="rs-agent-prompt" rows="8" maxlength="4000" placeholder="Wpisz, jak ma się zachowywać…">' +
            esc(a.custom_prompt || WZOR) + '</textarea>' +
          '<div class="rs-agent-hint"><small>Do 4000 znaków. Wskazówka: pisz wprost — „mów jak…”, „możesz…”, „nie rób…”.</small></div>' +
          '<button class="rs-agent-wzor" type="button">Wstaw wzór</button>' +

          '<div class="rs-admin-sec">Temperament</div>' +
          '<label class="rs-agent-sw"><input type="checkbox" class="rs-agent-edgy"' + (a.edgy !== false ? ' checked' : '') + '> ' +
          'luz i charakter (przekleństwa dozwolone, tematy dla dorosłych rzeczowo)</label>' +
          '<label class="rs-agent-sw">długość odpowiedzi: ' +
          '<input class="rs-agent-len" type="number" min="1" max="10" value="' + (a.max_sentences || 4) + '"> zdań</label>' +

          '<div class="rs-admin-sec">Czego ma nie używać</div>' +
          '<input class="rs-bank-in rs-agent-words" type="text" placeholder="słowa po przecinku" value="' +
            esc((a.forbidden_words || []).join(', ')) + '">' +
          '<input class="rs-bank-in rs-agent-topics" type="text" placeholder="tematy do pominięcia, po przecinku" value="' +
            esc((a.banned_topics || []).join(', ')) + '">' +

          '<div class="rs-admin-sec">Limity</div>' +
          '<input class="rs-bank-in rs-agent-cooldown" type="number" min="0" max="600" value="' + (a.cooldown_seconds || 20) + '"> ' +
          '<small>sekund przerwy między odpowiedziami</small><br>' +
          '<input class="rs-bank-in rs-agent-limit" type="number" min="1" max="500" value="' + (a.daily_limit || 60) + '"> ' +
          '<small>odpowiedzi na dobę</small>' +

          '<div class="rs-admin-msg"></div>' +
          '<button class="rs-bank-save rs-agent-save">Zapisz ustawienia</button>';

        var promptBox = body.querySelector('.rs-agent-prompt');
        function note(txt, ok) {
          var m = body.querySelector('.rs-admin-msg');
          if (!m) return;
          m.className = 'rs-admin-msg' + (ok ? ' ok' : '');
          m.textContent = txt;
        }

        body.querySelector('.rs-agent-wzor').addEventListener('click', function () {
          promptBox.value = WZOR;
          note('Wzór wstawiony — możesz go zmienić i zapisać.', false);
        });

        function list(v) {
          return v.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
        }

        body.querySelector('.rs-agent-save').addEventListener('click', function (e) {
          var btn = e.target;
          btn.disabled = true;
          note('Zapisywanie…', false);
          var scope = body.querySelector('input[name="rs-agent-scope"]:checked');
          var patch = {
            enabled: body.querySelector('.rs-agent-on').checked,
            reply_all: !scope || scope.value === 'all',
            custom_prompt: promptBox.value.slice(0, 4000),
            edgy: body.querySelector('.rs-agent-edgy').checked,
            max_sentences: Math.max(1, Math.min(parseInt(body.querySelector('.rs-agent-len').value, 10) || 4, 10)),
            forbidden_words: list(body.querySelector('.rs-agent-words').value).slice(0, 60),
            banned_topics: list(body.querySelector('.rs-agent-topics').value).slice(0, 30),
            cooldown_seconds: parseInt(body.querySelector('.rs-agent-cooldown').value, 10) || 0,
            daily_limit: parseInt(body.querySelector('.rs-agent-limit').value, 10) || 60,
            display_name: a.display_name || 'Asystent Rises'
          };
          fetch(URL + '/rest/v1/rise_agents?user_id=eq.' + uid + '&select=user_id', {
            method: 'PATCH',
            headers: Object.assign({ Prefer: 'return=representation' }, H),
            body: JSON.stringify(patch)
          }).then(function (r) { return r.ok ? r.json() : null; }).then(function (rows) {
            if (rows && rows.length) return { ok: true };
            return fetch(URL + '/rest/v1/rise_agents', {
              method: 'POST',
              headers: H,
              body: JSON.stringify(Object.assign({ user_id: uid }, patch))
            }).then(function (r) { return { ok: r.ok }; });
          }).then(function (res) {
            btn.disabled = false;
            note(res.ok ? 'Zapisane.' : 'Nie udało się zapisać. Spróbuj ponownie.', !!res.ok);
          }).catch(function () {
            btn.disabled = false;
            note('Nie udało się zapisać. Spróbuj ponownie.', false);
          });
        });
      })
      .catch(function () { body.innerHTML = FAILED; });
  };

  AdminPanel.prototype.renderBank = function (body) {
    body.innerHTML = '<div class="rs-admin-loading">Ładowanie…</div>';
    rpc('admin_payment_settings', {}).then(function (r) {
      body.innerHTML =
        '<p class="rs-admin-note"><b>Użytkownik nigdy nie zobaczy Twoich danych.</b> ' +
        'W aplikacji widzi tylko neutralny komunikat i — jeśli go ustawisz — link do płatności. ' +
        'Numer konta i odbiorca zostają tutaj, w polu poniżej, i są czytelne wyłącznie dla administratora.</p>' +
        '<div class="rs-admin-sec">Link do płatności (widoczny dla płacących)</div>' +
        '<input class="rs-bank-link" type="url" inputmode="url" placeholder="https://..." value="' +
        esc((r && r.link) || '') + '">' +
        '<div class="rs-admin-sec">Dane do przelewu — tylko dla Ciebie (nigdy nie trafiają do aplikacji)</div>' +
        '<textarea class="rs-bank-in" rows="5" placeholder="Odbiorca: ...&#10;Numer konta: PL 00 0000 0000 0000 0000 0000 0000&#10;Tytuł: kod RISES-XXXXXX">' +
        esc((r && r.bank) || '') + '</textarea>' +
        '<button class="rs-bank-save">Zapisz</button>' +
        '<div class="rs-admin-msg"></div>';
      var linkIn = body.querySelector('.rs-bank-link');
      var ta = body.querySelector('.rs-bank-in');
      var btn = body.querySelector('.rs-bank-save');
      var msg = body.querySelector('.rs-admin-msg');
      btn.addEventListener('click', function () {
        btn.disabled = true;
        msg.className = 'rs-admin-msg';
        msg.textContent = '';
        rpc('admin_set_payment_settings', { p_link: linkIn.value, p_bank: ta.value }).then(function (x) {
          btn.disabled = false;
          msg.className = 'rs-admin-msg ok';
          msg.textContent = (x && x.ok)
            ? (linkIn.value ? 'Zapisane. Płacący zobaczą przycisk do płatności.' : 'Zapisane. Płacący widzą tylko neutralny komunikat.')
            : 'Nie udało się zapisać.';
        }).catch(function (e) {
          btn.disabled = false;
          msg.textContent = 'Błąd: ' + e.message;
        });
      });
    }).catch(function (e) {
      body.innerHTML = '<p class="rs-admin-note">Błąd: ' + e.message + '</p>';
    });
  };

  /* ============================================================
     MONTAŻ
     ============================================================ */
  /* Strażnik: gdyby któraś metoda panelu nie została zdefiniowana, pokazujemy
     komunikat po polsku zamiast błędu technicznego. */
  ['render', 'check', 'loadTools', 'renderStats', 'renderAdsAdmin', 'renderOrders', 'renderBank', 'renderAgent']
    .forEach(function (m) {
      if (typeof AdminPanel.prototype[m] !== 'function') {
        AdminPanel.prototype[m] = function (body) {
          var t = (body && body.innerHTML !== undefined) ? body : this && this.tools;
          if (t) t.innerHTML = '<p class="rs-admin-note">Nie udało się otworzyć tej sekcji. Spróbuj ponownie.</p>';
        };
      }
    });

  /* ---------- strażnik czytelności (v2.62.0) ----------
     Ciemny interfejs → białe litery, jasny → czarne.
     Sprawdza kontrast tekstu z jego tłem i poprawia tylko to, co jest nieczytelne,
     więc nie psuje akcentów ani przycisków, które są prawidłowe. */
  (function readabilityGuard() {
    var lastRun = 0;

    function lum(c) {
      var m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (!m) return null;
      var v = [+m[1], +m[2], +m[3]].map(function (x) {
        x /= 255;
        return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    }
    function parse(c) {
      var m = c && c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (!m) return null;
      return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
    }
    // tło z uwzględnieniem przezroczystości: składa warstwy od dołu
    function bgOf(e) {
      var stack = [], n = e;
      while (n && n.nodeType === 1) {
        var c = parse(getComputedStyle(n).backgroundColor);
        if (c && c.a > 0) { stack.push(c); if (c.a >= 0.999) break; }
        n = n.parentElement;
      }
      var base = { r: 0, g: 0, b: 0 };
      for (var i = stack.length - 1; i >= 0; i--) {
        var l = stack[i];
        base = {
          r: base.r * (1 - l.a) + l.r * l.a,
          g: base.g * (1 - l.a) + l.g * l.a,
          b: base.b * (1 - l.a) + l.b * l.a
        };
      }
      return 'rgb(' + Math.round(base.r) + ',' + Math.round(base.g) + ',' + Math.round(base.b) + ')';
    }
    function ratio(a, b) {
      var L1 = lum(a), L2 = lum(b);
      if (L1 === null || L2 === null) return 99;
      return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    }

    function directText(e) {
      var out = '';
      for (var i = 0; i < e.childNodes.length; i++) {
        var n = e.childNodes[i];
        if (n.nodeType === 3) out += n.nodeValue;
      }
      return out.replace(/\s+/g, ' ').trim();
    }

    function fix() {
      var now = Date.now();
      if (now - lastRun < 400) return;
      lastRun = now;
      var root = document.querySelector('.phone-container');
      if (!root) return;
      var all = root.querySelectorAll('*');
      for (var i = 0; i < all.length; i++) {
        var e = all[i];
        if (e.closest('.rise-social-root') || e.closest('.rm-root')) continue;   // Wideo i Muzyka mają własne jasne karty
        var t = directText(e);
        if (t.length < 2 || !/[0-9a-ząćęłńóśźżA-ZĄĆĘŁŃÓŚŹŻ]{2}/.test(t)) continue;
        var cs = getComputedStyle(e);
        if (cs.visibility === 'hidden' || cs.opacity === '0' || cs.display === 'none') continue;
        if (e.getBoundingClientRect().width === 0) continue;
        var bg = bgOf(e);
        if (ratio(cs.color, bg) >= 3.4) continue;          // czytelne — nie ruszamy
        var kolor = lum(bg) > 0.5 ? '#14100a' : '#ffffff';
        e.style.setProperty('color', kolor, 'important');
        Array.prototype.forEach.call(e.querySelectorAll('svg'), function (sv) {
          sv.style.setProperty('color', kolor, 'important');
        });
      }
    }

    var t = null;
    function plan() { if (t) return; t = setTimeout(function () { t = null; fix(); }, 200); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', plan);
    else plan();
    document.addEventListener('click', plan, true);
    document.addEventListener('change', plan, true);
    try {
      new MutationObserver(plan).observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) {}
    setInterval(fix, 2500);
    window.riseFixReadability = fix;
  })();

  window.RISE_SOCIAL = window.RISE_SOCIAL || {};
  /* v2.71.0: zakładka „Muzyka" ma własny moduł (rise-music.js), a przycisk
     w dolnym pasku wchodzi PRZED „Ustawieniami" — przenosimy go tam, gdzie
     użytkownik go widzi, także wtedy, gdy bundle nie zna nowej kotwicy. */
  (function () {
    function moveMusicTab() {
      var bar = document.querySelector('.tab-bar');
      if (!bar) return;
      var items = bar.querySelectorAll('.tab-item');
      var music = null, settings = null;
      for (var i = 0; i < items.length; i++) {
        var t = (items[i].textContent || '');
        if (/Muzyka/.test(t)) music = items[i];
        if (/Settings|Ustawienia/.test(t)) settings = items[i];
      }
      if (music && settings && music.nextElementSibling !== settings) {
        bar.insertBefore(music, settings);
      }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', moveMusicTab);
    else moveMusicTab();
    setInterval(moveMusicTab, 1500);
  })();

  /* ---------- nieodebrane połączenie zostaje w „Czatach” (v2.83) ----------
     Gdy dzwoniący się rozłączy, a rozmowa nie została odebrana, zapisujemy
     wpis w wiadomościach — rozmówca widzi „Nieodebrane połączenie”, a system
     pokazuje powiadomienie (RISE_MISSED_CALL). */
  window.RISE_CALL_MISSED = function (fromId, kind) {
    if (!fromId || !token()) return;
    var text = '📞 Nieodebrane połączenie' + (kind === 'video' ? ' wideo' : ' głosowe');
    fetch(SB + '/rest/v1/messages', {
      method: 'POST',
      headers: { apikey: KEY, Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ sender_id: myId(), receiver_id: fromId, text: text, type: 'call_missed' })
    }).catch(function () {});
    // Uwaga: powiadomienie pokazuje ODBIORCA (jego moduł powiadomień odczyta
    // wiadomość typu `call_missed`). Dzwoniący nie dostaje powiadomienia.
  };

  /* ---------- zaproszenie z linku (#live=…) albo kodu — v2.82 ---------- */
  function openInviteFromHash() {
    var m = /(?:^#|[?&])live=([0-9a-fA-F-]{8,})/.exec(location.hash || '');
    if (!m) return false;
    var id = m[1];
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    var tries = 0;
    (function go() {
      var f = window.RISE_SOCIAL && window.RISE_SOCIAL._feed;
      if (f && f.openLive) { f.openLive(id); return; }
      tries += 1;
      // widok Wideo montuje się dopiero po wejściu w zakładkę — klikamy ją sami,
      // a przy braku sesji czekamy, aż użytkownik się zaloguje (do ~60 s)
      // wchodzimy w zakładkę Wideo, żeby widok feedu się zamontował — a jeśli jeszcze
      // nie ma sesji (świeże wejście z linku), powtarzamy po zalogowaniu
      if (tries % 4 === 0) {
        try {
          var tab = Array.prototype.filter.call(document.querySelectorAll('.tab-bar .tab-item'),
            function (t) { return /Wideo/i.test(t.textContent); })[0];
          if (tab && !tab.classList.contains('active')) tab.click();
        } catch (e) {}
      }
      if (tries > 120) return;
      setTimeout(go, 500);
    })();
    return true;
  }
  window.addEventListener('hashchange', function () { openInviteFromHash(); });
  setTimeout(openInviteFromHash, 400);
  setTimeout(openInviteFromHash, 2500);

  /* pole „mam kod zaproszenia” w liście LIVE */
  Feed.prototype.joinByCode = function (code, msgEl) {
    var self = this;
    code = String(code || '').trim().toUpperCase();
    if (!/^[0-9A-F]{4,12}$/.test(code)) { if (msgEl) msgEl.textContent = 'Kod ma 8 znaków, np. A1B2C3D4.'; return; }
    if (msgEl) msgEl.textContent = 'Szukam transmisji…';
    findByCode(code, function (hit) {
      if (!hit) { if (msgEl) msgEl.textContent = 'Nie znalazłem transmisji o tym kodzie. Sprawdź, czy nadawca nadal nadaje.'; return; }
      self.root.querySelectorAll('.rs-live').forEach(function (x) { x.remove(); });
      self.openLive(hit.id);
    });
  };

  function openComposer() {
    var tries = 0;
    (function go() {
      var f = window.RISE_SOCIAL && window.RISE_SOCIAL._feed;
      if (f && f.openComposer) { f.openComposer(); return; }
      if (++tries > 20) return;
      setTimeout(go, 80);
    })();
  }
  /* ---------- arkusz „+” działa też poza zakładką Wideo (v2.83.0) ----------
     Dotąd arkusz montował się w korzeniu feedu; gdy Wideo nie było aktywne,
     element miał zerową wysokość i „+” wyglądał, jakby nic nie robił.
     Teraz: najpierw próbujemy feed (spójne style), a gdy go nie ma —
     budujemy ten sam arkusz bezpośrednio w <body> (position:fixed z CSS). */
  function composerInto(parent, opts) {
    opts = opts || {};
    var sh = document.createElement('div');
    sh.className = 'rs-sheet';
    sh.innerHTML =
      '<div class="rs-sheet-box">' +
        '<div class="rs-sheet-head"><b>Co publikujesz?</b><button class="rs-x" data-a="close">✕</button></div>' +
        '<div class="rs-plus-menu">' +
          '<button class="rs-plus-opt" data-new="post"><span>🎬</span><b>Film, zdjęcie lub wpis</b><small>Dodaj do zakładki Wideo</small></button>' +
          '<button class="rs-plus-opt live" data-new="live"><span>🔴</span><b>Rozpocznij LIVE</b><small>Transmisja na żywo z czatem</small></button>' +
          '<button class="rs-plus-opt me" data-new="profile"><span>👤</span><b>Mój profil</b><small>Twoje filmy, obserwujący, reklamy</small></button>' +
        '</div>' +
      '</div>';
    parent.appendChild(sh);
    var close = function () { if (sh.parentNode) sh.remove(); if (opts.onClose) opts.onClose(); };
    sh.querySelector('[data-a="close"]').addEventListener('click', close);
    sh.addEventListener('click', function (e) { if (e.target === sh) close(); });
    Array.prototype.forEach.call(sh.querySelectorAll('[data-new]'), function (b) {
      b.addEventListener('click', function () {
        var kind = b.getAttribute('data-new');
        close();
        // akcję wykonujemy dopiero PO wyborze — wtedy wolno wejść w zakładkę Wideo
        var act = function () {
          var f = window.RISE_SOCIAL && window.RISE_SOCIAL._feed;
          if (!f) { alert('Otwórz zakładkę Wideo, żeby dodać treść.'); return; }
          if (kind === 'live') f.openLive();
          else if (kind === 'profile') f.openProfile(myId());
          else f.openPostSheet();
        };
        if (window.RISE_SOCIAL && window.RISE_SOCIAL._feed) { act(); return; }
        try {
          var tab = Array.prototype.filter.call(document.querySelectorAll('.tab-bar .tab-item'),
            function (t) { return /Wideo/i.test(t.textContent); })[0];
          if (tab) tab.click();
        } catch (e) {}
        setTimeout(act, 600);
      });
    });
    return sh;
  }

  function openComposer() {
    var tries = 0;
    (function go() {
      var f = window.RISE_SOCIAL && window.RISE_SOCIAL._feed;
      if (f && f.openComposer && f.root && f.root.isConnected &&
          f.root.getBoundingClientRect().height > 100) { f.openComposer(); return; }
      if (++tries <= 6) { setTimeout(go, 60); return; }
      // brak zamontowanego feedu (np. jesteśmy na Czatach) — arkusz w <body>
      if (!document.querySelector('body > .rs-sheet') && !document.querySelector('.rs-sheet')) {
        composerInto(document.body, {});
      }
    })();
  }

  /* Rises 3: zarządzanie grupą. Uprawnienia egzekwuje baza, nie interfejs. */
  function openGroupManager(groupId) {
    if (document.querySelector('.rs-community-modal')) return;
    var overlay = el('div', 'rs-community-modal');
    overlay.innerHTML = '<section class="rs-community-dialog" role="dialog" aria-modal="true" aria-labelledby="rs-community-title">' +
      '<header class="rs-community-header"><div><span class="rs-community-eyebrow">SPOŁECZNOŚĆ</span><h2 id="rs-community-title">Grupa</h2></div><button class="rs-community-close" type="button" aria-label="Zamknij">✕</button></header>' +
      '<div class="rs-community-body" aria-live="polite"><p>Ładowanie…</p></div></section>';
    document.body.appendChild(overlay);
    var body = overlay.querySelector('.rs-community-body');
    var close = function () { document.removeEventListener('keydown', key); overlay.remove(); };
    var key = function (e) { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', key);
    overlay.querySelector('.rs-community-close').addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    function load() {
      body.innerHTML = '<p class="rs-community-note">Ładowanie…</p>';
      rpc('rises_group_info', {p_group:groupId}).then(function (info) {
        if (!overlay.isConnected) return;
        overlay.querySelector('#rs-community-title').textContent = info.name || 'Grupa';
        body.textContent = '';
        var subtitle = el('p', 'rs-community-note'); subtitle.textContent = info.description || 'Prywatna grupa — lista widoczna dla członków.'; body.appendChild(subtitle);
        var heading = el('h3', 'rs-community-label'); heading.textContent = 'Członkowie · ' + info.members.length; body.appendChild(heading);
        var list = el('div','rs-community-list'); body.appendChild(list);
        info.members.forEach(function (m) {
          var row = el('div','rs-community-person');
          var avatar = el('span','rs-community-avatar'); avatar.textContent = (m.name || '?').slice(0,1).toUpperCase(); row.appendChild(avatar);
          var text = el('div','rs-community-person-name'); text.textContent=m.name; if(m.owner){var tag=el('small','','Twórca'); text.appendChild(tag);} row.appendChild(text);
          if (info.is_owner && !m.owner) {
            var remove=el('button','rs-community-remove','Usuń'); remove.type='button'; remove.setAttribute('aria-label','Usuń z grupy: '+m.name);
            remove.addEventListener('click',function(){if(!confirm('Usunąć tę osobę z grupy?'))return;remove.disabled=true;rpc('rises_group_remove',{p_group:groupId,p_user:m.id}).then(load).catch(function(e){remove.disabled=false;alert(safeMsg(e,'Nie udało się usunąć osoby.'));});}); row.appendChild(remove);
          }
          list.appendChild(row);
        });
        if (info.is_owner) {
          var form=el('form','rs-community-add'); form.innerHTML='<label for="rs-community-username">Dodaj osobę po nazwie użytkownika</label><div><input id="rs-community-username" autocomplete="off" maxlength="80" placeholder="Nazwa użytkownika" required><button type="submit">Dodaj</button></div><p class="rs-community-feedback" role="status"></p>';
          form.addEventListener('submit',function(e){e.preventDefault();var input=form.querySelector('input'), btn=form.querySelector('button'), msg=form.querySelector('.rs-community-feedback'), name=input.value.trim(); if(!name)return;btn.disabled=true;msg.textContent='Dodawanie…';rpc('rises_group_add',{p_group:groupId,p_username:name}).then(load).catch(function(err){btn.disabled=false;msg.textContent=safeMsg(err,'Nie udało się dodać osoby.');});});
          body.appendChild(form);
        }
      }).catch(function (e) { if(overlay.isConnected) { body.textContent='';var m=el('p','rs-community-note');m.textContent=safeMsg(e,'Nie udało się wczytać grupy.');body.appendChild(m); } });
    }
    overlay.querySelector('.rs-community-close').focus(); load();
  }

  window.RISE_SOCIAL = {
    _feed: window.RISE_SOCIAL._feed || null,
    version: '1.1.0',
    mount: function (node) {
      if (!node) return;
      if (node.getAttribute('data-mount')) return;
      node.setAttribute('data-mount', 'feed');
      try { new Feed(node); } catch (e) { node.textContent = 'Błąd modułu: ' + e.message; }
    },
    mountAdmin: function (node) {
      if (!node) return;
      if (node.getAttribute('data-mount')) return;
      node.setAttribute('data-mount', 'admin');
      try { new AdminPanel(node); } catch (e) { node.textContent = 'Błąd modułu: ' + e.message; }
    },
    openGroupManager: openGroupManager,
    session: session,
    myEmail: myEmail,
    openComposer: openComposer
  };

  /* ---------- bezpieczeństwo logowania (v2.66.0) ----------
     Usuwamy z ekranu tryb „Kod jednorazowy" (logowanie samym kodem bez hasła)
     i dopisujemy ostrzeżenie w miejscu hasła. Serwer i tak odrzuca ten tryb
     (funkcja login-code v3), ale klient nie ma go już nawet proponować. */
  (function loginHardening() {
    var HINT = 'Kod przychodzi e-mailem — zawsze razem z hasłem.';
    var warned = false;

    function scrub() {
      if (!document.querySelector('.auth-screen')) return;
      var btns = document.querySelectorAll('.auth-form button');
      Array.prototype.forEach.call(btns, function (b) {
        var t = (b.textContent || '').toLowerCase();
        if (t.indexOf('kod jednorazowy') !== -1) {
          b.style.display = 'none';
          b.setAttribute('aria-hidden', 'true');
        }
        if (t.indexOf('wyślij kod 2fa') !== -1) {
          if (b.textContent !== 'WYŚLIJ KOD (2FA)') b.textContent = 'WYŚLIJ KOD (2FA)';
        }
      });
      if (!warned) {
        var pass = document.querySelector('.auth-form input[type="password"]');
        if (pass && pass.parentNode) {
          var note = document.createElement('div');
          note.className = 'rs-auth-hint';
          note.textContent = HINT;
          note.style.cssText = 'font-size:.72rem;line-height:1.35;margin:-6px 0 8px;opacity:.75;';
          pass.parentNode.insertAdjacentElement('afterend', note);
          warned = true;
        }
      }
    }

    var t = null;
    function schedule() {
      if (t) return;
      t = setTimeout(function () { t = null; try { scrub(); } catch (e) {} }, 120);
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', schedule);
    } else {
      schedule();
    }
    try {
      var mo = new MutationObserver(function () { if (document.querySelector('.auth-screen')) schedule(); });
      mo.observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) {}
    setInterval(scrub, 2000);
  })();

})();
