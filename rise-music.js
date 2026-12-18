/* ============================================================
   Rises — zakładka „Muzyka" v2 (v2.72.0)
   * Słuchaj: biblioteka syntezowana + ULUBIONE + własne pliki
     (MP3, MP4, M4A, FLAC, WAV, OGG, AAC, WEBM) wgrane z telefonu.
   * Twórz: pady, metronom, nagrywanie z mikrofonu.
   Pliki trzymamy w IndexedDB (pamięć urządzenia) — nie wysyłamy ich
   na serwer, więc nie zajmują limitu hostingu i działają offline.
   Wstrzykiwane do APK przez tools/social_tab.py (marker: rise-music).
   ============================================================ */
(function () {
  if (window.RISE_MUSIC) return;

  /* ---------- AUDIO FOCUS (v2.83.0) ----------
     Tylko jedna rzecz gra w danej chwili: muzyka, film w Wideo albo transmisja.
     Każdy moduł rejestruje swoje „zatrzymaj”, a przed startem woła pauseOthers. */
  var RA = window.RISE_AUDIO = window.RISE_AUDIO || { stops: {} };
  RA.register = RA.register || function (id, fn) { RA.stops[id] = fn; };
  RA.pauseOthers = RA.pauseOthers || function (id) {
    Object.keys(RA.stops).forEach(function (k) {
      if (k !== id) { try { RA.stops[k](); } catch (e) {} }
    });
  };

  var LS_FAV = 'rise-music-ulubione-v1';
  var LS_PREF = 'rise-music-preferencje-v1';
  var DB_NAME = 'rise-music', DB_STORE = 'pliki';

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
  function pref(key, def) {
    try { var v = localStorage.getItem(LS_PREF + ':' + key); return v == null ? def : JSON.parse(v); }
    catch (e) { return def; }
  }
  function setPref(key, v) {
    try { localStorage.setItem(LS_PREF + ':' + key, JSON.stringify(v)); } catch (e) {}
  }
  function mmss(s) {
    s = Math.max(0, Math.round(s || 0));
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }
  function bytes(n) {
    n = Number(n) || 0;
    if (n > 1048576) return (n / 1048576).toFixed(1).replace('.0', '') + ' MB';
    if (n > 1024) return Math.round(n / 1024) + ' kB';
    return n + ' B';
  }

  /* ---------- SERWER (Supabase Storage + tabela music_files) ----------------
     Pliki idą do prywatnego bucketu `rise-music`, w folderze użytkownika.
     W pamięci telefonu trzymamy tylko kopię do słuchania offline (≤ 15 MB). */
  var SB = 'https://zxmnhbkqhupoaaocwzhw.supabase.co';
  var KEY = 'sb_publishable_wZDLcF79U5_urQcXmUneOw_eykEZ5Sb';
  var STORE_KEY = 'sb-zxmnhbkqhupoaaocwzhw-auth-token';
  var BUCKET = 'rise-music';

  function sess() {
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
  function tok() { var s = sess(); return s ? s.access_token : null; }
  function uid() { var s = sess(); return s && s.user ? s.user.id : null; }
  function hdr(extra) {
    var h = { apikey: KEY, Authorization: 'Bearer ' + (tok() || KEY) };
    for (var k in extra) h[k] = extra[k];
    return h;
  }
  function ext(name, mime, video) {
    var m = /\.([a-z0-9]{2,5})$/i.exec(name || '');
    if (m) return m[1].toLowerCase();
    if ((mime || '').indexOf('video') === 0) return 'mp4';
    return video ? 'mp4' : 'mp3';
  }

  /* wysyłka pliku na serwer; zwraca wpis z bazy */
  function uploadToServer(file, isVideo, meta) {
    // klucz w Storage musi być unikalny; identyfikator rekordu w bazie nadaje Postgres (uuid)
    var slug = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    var path = uid() + '/' + slug + '.' + ext(file.name, file.type, isVideo);
    return fetch(SB + '/storage/v1/object/' + BUCKET + '/' + path, {
      method: 'POST',
      headers: hdr({ 'Content-Type': file.type || (isVideo ? 'video/mp4' : 'audio/mpeg'), 'x-upsert': 'true' }),
      body: file
    }).then(function (r) {
      if (!r.ok) return r.text().then(function (t) { throw new Error('Wysyłka nie udała się (' + r.status + ')'); });
      return fetch(SB + '/rest/v1/music_files', {
        method: 'POST',
        headers: hdr({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
        body: JSON.stringify({
          name: file.name, size: file.size, mime: file.type || '',
          is_video: !!isVideo, storage_path: path
        })
      });
    }).then(function (r) {
      if (!r.ok) return r.text().then(function (t) { throw new Error('Nie zapisano wpisu (' + r.status + ')'); });
      return r.json().then(function (rows) { return (rows && rows[0]) || { id: id, name: file.name, size: file.size, storage_path: path, is_video: isVideo }; });
    });
  }

  /* ---------- 2a. SPOŁECZNOŚĆ: publikacja utworów i odsłuch u innych ---------
     Model jak w serwisie streamingowym:
       * „Moje pliki”      — prywatne, tylko dla właściciela (bucket rise-music),
       * „Opublikowane”    — każdy zalogowany widzi i słucha (bucket music-public),
       * liczniki odsłuchów w tabeli music_plays (jeden wiersz = jedno odtworzenie).
     Publikacja kopiuje plik do publicznego bucketu i zapisuje metadane w
     music_published; wycofanie usuwa oba wpisy. */
  var PUB_BUCKET = 'music-public';
  var COVER_BUCKET = 'music-covers';

  function myName() {
    try {
      var raw = localStorage.getItem('rise-profile-name');
      if (raw) return raw;
    } catch (e) {}
    var s2 = sess();
    var em = (s2 && s2.user && s2.user.email) || '';
    return em ? em.split('@')[0] : 'Użytkownik Rises';
  }

  function publicUrl(path) {
    return SB + '/storage/v1/object/public/' + PUB_BUCKET + '/' + path;
  }
  function coverUrl(path) {
    return path ? SB + '/storage/v1/object/public/' + COVER_BUCKET + '/' + path : '';
  }

  /* Zdjęcie okładki: przycinamy do kwadratu i zmniejszamy do 512 px w telefonie,
     więc na serwer idzie ~40–80 kB zamiast kilku megabajtów z aparatu. */
  function makeCover(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type || '')) {
        reject(new Error('Okładka musi być zdjęciem (JPG, PNG, WEBP).'));
        return;
      }
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        try {
          var side = Math.min(img.width, img.height);
          var out = 512;
          var cv = document.createElement('canvas');
          cv.width = out; cv.height = out;
          var cx = cv.getContext('2d');
          cx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, out, out);
          URL.revokeObjectURL(url);
          cv.toBlob(function (blob) {
            if (!blob) { reject(new Error('Nie udało się przetworzyć zdjęcia.')); return; }
            blob.name = 'cover.jpg';
            resolve(blob);
          }, 'image/jpeg', 0.86);
        } catch (e) {
          URL.revokeObjectURL(url);
          reject(new Error('Nie udało się przetworzyć zdjęcia.'));
        }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Nie udało się odczytać zdjęcia.')); };
      img.src = url;
    });
  }

  function uploadCover(blob, slug) {
    var path = uid() + '/' + slug + '-cover.jpg';
    return fetch(SB + '/storage/v1/object/' + COVER_BUCKET + '/' + path, {
      method: 'POST',
      headers: hdr({ 'Content-Type': 'image/jpeg', 'x-upsert': 'true' }),
      body: blob
    }).then(function (r) {
      if (!r.ok) return r.text().then(function () { throw new Error('Nie udało się wysłać okładki (' + r.status + ')'); });
      return path;
    });
  }

  /* lista opublikowanych utworów (bez plików własnych) */
  function listPublished() {
    return fetch(SB + '/rest/v1/music_published?select=*&order=created_at.desc&limit=100', { headers: hdr() })
      .then(function (r) { return r.ok ? r.json() : []; })
      .catch(function () { return []; });
  }
  function listPlays() {
    return fetch(SB + '/rest/v1/music_plays?select=track_id,user_id', { headers: hdr() })
      .then(function (r) { return r.ok ? r.json() : []; })
      .catch(function () { return []; });
  }
  /* publikacja: plik → bucket publiczny, metadane → music_published */
  function publishTrack(file, meta) {
    if (!tok()) return Promise.reject(new Error('Zaloguj się, aby opublikować utwór.'));
    var slug = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    var path = uid() + '/' + slug + '.' + ext(file.name, file.type, false);
    var coverPath = null;
    var prep = meta.cover
      ? makeCover(meta.cover).then(function (blob) {
          return uploadCover(blob, slug).then(function (p) { coverPath = p; });
        })
      : Promise.resolve();
    return prep.then(function () {
      return fetch(SB + '/storage/v1/object/' + PUB_BUCKET + '/' + path, {
        method: 'POST',
        headers: hdr({ 'Content-Type': file.type || 'audio/mpeg', 'x-upsert': 'true' }),
        body: file
      });
    }).then(function (r) {
      if (!r.ok) return r.text().then(function () { throw new Error('Wysyłka nie udała się (' + r.status + ')'); });
      return fetch(SB + '/rest/v1/music_published', {
        method: 'POST',
        headers: hdr({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
        body: JSON.stringify({
          title: meta.title, artist: meta.artist || myName(), caption: meta.caption || '',
          storage_path: path, mime: file.type || 'audio/mpeg', size: file.size,
          cover_path: coverPath
        })
      });
    }).then(function (r) {
      if (!r.ok) return r.text().then(function () { throw new Error('Nie zapisano publikacji (' + r.status + ')'); });
      return r.json().then(function (rows) { return (rows && rows[0]) || {}; });
    });
  }

  /* zmiana okładki już opublikowanego utworu */
  function setCover(row, imageFile) {
    if (!row || !row.id) return Promise.reject(new Error('Brak utworu.'));
    var slug = 'c' + Date.now().toString(36);
    return makeCover(imageFile).then(function (blob) {
      return uploadCover(blob, slug).then(function (path) {
        return fetch(SB + '/rest/v1/music_published?id=eq.' + encodeURIComponent(row.id), {
          method: 'PATCH',
          headers: hdr({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
          body: JSON.stringify({ cover_path: path })
        }).then(function (r) {
          if (!r.ok) throw new Error('Nie zapisano okładki (' + r.status + ')');
          // stara okładka nie jest już potrzebna
          if (row.cover_path) {
            fetch(SB + '/storage/v1/object/' + COVER_BUCKET + '/' + row.cover_path, { method: 'DELETE', headers: hdr() }).catch(function () {});
          }
          return path;
        });
      });
    });
  }
  function removeCover(row) {
    if (!row || !row.id) return Promise.resolve();
    return fetch(SB + '/rest/v1/music_published?id=eq.' + encodeURIComponent(row.id), {
      method: 'PATCH',
      headers: hdr({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ cover_path: null })
    }).then(function () {
      if (row.cover_path) {
        fetch(SB + '/storage/v1/object/' + COVER_BUCKET + '/' + row.cover_path, { method: 'DELETE', headers: hdr() }).catch(function () {});
      }
    });
  }

  function unpublishTrack(row) {
    var jobs = [];
    if (row.id) jobs.push(fetch(SB + '/rest/v1/music_published?id=eq.' + encodeURIComponent(row.id), { method: 'DELETE', headers: hdr() }).catch(function () {}));
    if (row.storage_path) jobs.push(fetch(SB + '/storage/v1/object/' + PUB_BUCKET + '/' + row.storage_path, { method: 'DELETE', headers: hdr() }).catch(function () {}));
    if (row.cover_path) jobs.push(fetch(SB + '/storage/v1/object/' + COVER_BUCKET + '/' + row.cover_path, { method: 'DELETE', headers: hdr() }).catch(function () {}));
    return Promise.all(jobs);
  }
  function registerPlay(trackId) {
    if (!tok() || !trackId) return Promise.resolve();
    return fetch(SB + '/rest/v1/music_plays', {
      method: 'POST',
      headers: hdr({ 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates' }),
      body: JSON.stringify({ track_id: trackId })
    }).catch(function () {});
  }

  function listServer() {
    if (!tok()) return Promise.resolve(null);
    return fetch(SB + '/rest/v1/music_files?select=*&order=created_at.desc', { headers: hdr() })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }
  function signUrl(path) {
    return fetch(SB + '/storage/v1/object/sign/' + BUCKET + '/' + path, {
      method: 'POST',
      headers: hdr({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ expiresIn: 3600 })
    }).then(function (r) {
      if (!r.ok) throw new Error('Brak dostępu do pliku (' + r.status + ')');
      return r.json();
    }).then(function (d) { return SB + '/storage/v1' + d.signedURL; });
  }
  function deleteServer(rec) {
    var p = [];
    if (rec.id) p.push(fetch(SB + '/rest/v1/music_files?id=eq.' + encodeURIComponent(rec.id), { method: 'DELETE', headers: hdr() }).catch(function () {}));
    if (rec.storage_path) p.push(fetch(SB + '/storage/v1/object/' + BUCKET + '/' + rec.storage_path, { method: 'DELETE', headers: hdr() }).catch(function () {}));
    return Promise.all(p);
  }

  /* ---------- IndexedDB: własne pliki użytkownika -------------------------- */
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      try {
        var r = indexedDB.open(DB_NAME, 1);
        r.onupgradeneeded = function () {
          var d = r.result;
          if (!d.objectStoreNames.contains(DB_STORE)) d.createObjectStore(DB_STORE, { keyPath: 'id' });
        };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { rej(r.error); };
      } catch (e) { rej(e); }
    });
    return dbp;
  }
  function dbAll() {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(DB_STORE, 'readonly').objectStore(DB_STORE).getAll();
        t.onsuccess = function () { res(t.result || []); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }
  function dbPut(rec) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(DB_STORE, 'readwrite').objectStore(DB_STORE).put(rec);
        t.onsuccess = function () { res(rec); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }
  function dbDel(id) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(DB_STORE, 'readwrite').objectStore(DB_STORE).delete(id);
        t.onsuccess = function () { res(true); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }

  /* ---------- 1. BIBLIOTEKA (syntezowana na żywo) -------------------------- */
  var TRACKS = [];  /* 3.0: biblioteka utworów to teraz utwory społeczności, nie syntezator */

  /* ---------- 1b. NASZE UTWORY I TELEDYSKI (wbudowane w aplikację) ---------
     Prawdziwe pliki (MP3 320 kb/s, teledyski MP4 720x1280) leżą w APK
     w katalogu `assets/`. Są autorskie — skomponowane i zmiksowane dla
     Rises — więc działają bez internetu i bez logowania. */
  var BUILTIN = [
    { id: 'b-skyline', title: 'Skyline', sub: 'Chillout · 92 BPM · 320 kb/s', len: 64,
      src: 'assets/rise-skyline.mp3' },
    { id: 'b-midnight', title: 'Midnight Drive', sub: 'Synthwave · 118 BPM · 320 kb/s', len: 64,
      src: 'assets/rise-midnight.mp3' },
    { id: 'b-neon', title: 'Neon Pulse', sub: 'Electronic · 126 BPM · 320 kb/s', len: 64,
      src: 'assets/rise-neon.mp3' },
    { id: 'b-horizon', title: 'Horizon', sub: 'Ambient · 76 BPM · 320 kb/s', len: 72,
      src: 'assets/rise-horizon.mp3' },
    { id: 'bv-skyline', title: 'Skyline — teledysk', sub: 'świt nad górami · 720×1280 · z dźwiękiem', len: 24,
      src: 'assets/rise-skyline-video.mp4', video: true },
    { id: 'bv-midnight', title: 'Midnight Drive — teledysk', sub: 'noc, gwiazdy, księżyc · 720×1280', len: 24,
      src: 'assets/rise-midnight-video.mp4', video: true }
  ];
  function builtin(id) {
    for (var i = 0; i < BUILTIN.length; i++) if (BUILTIN[i].id === id) return BUILTIN[i];
    return null;
  }

  function track(id) {
    for (var i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === id) return TRACKS[i];
    return null;
  }
  function trackLen(t) { return Math.round((16 * (60 / t.bpm)) + 2.2); }

  /* ---------- 2. SILNIK DŹWIĘKU (synteza) ---------------------------------- */
  var Ctx = {
    ctx: null, master: null, reverb: null,
    ensure: function () {
      if (this.ctx && this.ctx.state !== 'closed') {
        if (this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) {} }
        return this.ctx;
      }
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      var c = new AC();
      var m = c.createGain(); m.gain.value = 0.9; m.connect(c.destination);
      try {
        var len = Math.floor(c.sampleRate * 1.8);
        var buf = c.createBuffer(2, len, c.sampleRate);
        for (var ch = 0; ch < 2; ch++) {
          var d = buf.getChannelData(ch);
          for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6) * 0.45;
        }
        var conv = c.createConvolver(); conv.buffer = buf;
        var wet = c.createGain(); wet.gain.value = 0.26;
        conv.connect(wet); wet.connect(m); this.reverb = conv;
      } catch (e) { this.reverb = null; }
      this.ctx = c; this.master = m;
      return c;
    }
  };
  function tone(freq, when, dur, type, gain, withReverb, detune) {
    var c = Ctx.ctx; if (!c) return null;
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    if (detune) o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, gain || 0.18), when + Math.max(0.008, dur * 0.12));
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g); g.connect(Ctx.master);
    if (withReverb && Ctx.reverb) g.connect(Ctx.reverb);
    o.start(when); o.stop(when + dur + 0.05);
    return o;
  }
  function noiseBurst(when, dur, gain, hp) {
    var c = Ctx.ctx; if (!c) return;
    var len = Math.floor(c.sampleRate * dur);
    var buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var s = c.createBufferSource(); s.buffer = buf;
    var g = c.createGain(); g.gain.value = gain || 0.12;
    var f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 1200;
    s.connect(f); f.connect(g); g.connect(Ctx.master);
    s.start(when);
  }
  function playSynth(t, onTick, onEnd) {
    var c = Ctx.ensure(); if (!c) return null;
    var beat = 60 / t.bpm, startAt = c.currentTime + 0.06, total = trackLen(t), nodes = [];
    var chordStep = beat * 2;
    for (var ci = 0; ci < t.chords.length * 2; ci++) {
      var ch = t.chords[ci % t.chords.length];
      for (var k = 0; k < ch.length; k++) {
        nodes.push(tone(t.root * Math.pow(2, ch[k] / 12), startAt + ci * chordStep,
          chordStep * 1.6, t.pad ? 'sine' : 'triangle', 0.075, true, (k - 1) * 4));
      }
    }
    var noteStep = beat * 0.5;
    for (var li = 0; li < t.lead.length * 3; li++) {
      nodes.push(tone(t.root * Math.pow(2, t.lead[li % t.lead.length] / 12),
        startAt + 4 * chordStep + li * noteStep, noteStep * 1.5, t.wave, 0.10, true, 0));
    }
    for (var bi = 0; bi < Math.ceil(total / beat); bi++) {
      if (bi % 4 === 0) noiseBurst(startAt + bi * beat, 0.10, 0.05, 300);
      if (bi % 4 === 2) noiseBurst(startAt + bi * beat, 0.06, 0.035, 4200);
    }
    var startedAt = Date.now();
    var timer = setInterval(function () {
      var passed = (Date.now() - startedAt) / 1000;
      if (onTick) onTick(Math.min(1, passed / total));
      if (passed >= total) { clearInterval(timer); if (onEnd) onEnd(); }
    }, 200);
    return {
      kind: 'synth',
      stop: function () {
        clearInterval(timer);
        var now = Ctx.ctx ? Ctx.ctx.currentTime : 0;
        nodes.forEach(function (n) { try { n.stop(now + 0.02); } catch (e) {} });
      }
    };
  }

  /* ---------- 3. STAN ------------------------------------------------------ */
  var state = {
    tab: 'sluchaj', mood: 'wszystkie', onlyFav: false,
    files: [], published: [], plays: {}, myPlays: {},
    q: '', playing: null, progress: 0, ready: false
  };

  /* wyszukiwanie: bez rozróżniania wielkości liter i polskich znaków
     („zloty” znajdzie „Złoty”, „proba” — „Próba”) */
  function norm(t) {
    return String(t == null ? '' : t).toLowerCase()
      .replace(/ą/g, 'a').replace(/ć/g, 'c').replace(/ę/g, 'e').replace(/ł/g, 'l')
      .replace(/ń/g, 'n').replace(/ó/g, 'o').replace(/ś/g, 's').replace(/[żź]/g, 'z')
      .replace(/\s+/g, ' ').trim();
  }
  function matches(q, parts) {
    var n = norm(q);
    if (!n) return true;
    var hay = norm(parts.filter(Boolean).join(' '));
    return n.split(' ').every(function (w) { return hay.indexOf(w) !== -1; });
  }
  function searchOn() { return !!norm(state.q); }
  function playCount(id) { return (state.plays[id] || 0); }
  var favs = {};
  try { favs = JSON.parse(localStorage.getItem(LS_FAV) || '{}') || {}; } catch (e) { favs = {}; }
  function isFav(key) { return !!favs[key]; }
  function toggleFav(key) {
    if (favs[key]) delete favs[key]; else favs[key] = 1;
    try { localStorage.setItem(LS_FAV, JSON.stringify(favs)); } catch (e) {}
  }

  /* ---------- 4a. IKONY (inline SVG — bez emoji w interfejsie) ---------------- */
  function ic(name, size) {
    var d = {
      play: '<path d="M8.5 5.6 19 12 8.5 18.4Z" fill="currentColor" stroke="none"/>',
      pause: '<path d="M9 5.8v12.4M15 5.8v12.4"/>',
      stop: '<rect x="6.6" y="6.6" width="10.8" height="10.8" rx="2.2"/>',
      note: '<path d="M15.5 18.2V7.4l4.2-1v9.6"/><circle cx="13" cy="18.2" r="2.5"/><circle cx="19.4" cy="16" r="2.2"/>',
      film: '<rect x="3.4" y="6.4" width="17.2" height="12.6" rx="2.6"/><path d="M3.4 10.2h17.2M8.2 6.4 6.6 3.9M13.6 6.4l-1.6-2.5"/>',
      trash: '<path d="M5.4 7.6h13.2M9.6 7.6V5.4h4.8v2.2M7.4 7.6l.9 11.2a1.6 1.6 0 0 0 1.6 1.5h4.2a1.6 1.6 0 0 0 1.6-1.5l.9-11.2"/>',
      star: '<path d="m12 4.6 2.3 4.8 5.2.7-3.8 3.6.9 5.2-4.6-2.5-4.6 2.5.9-5.2L4.5 10l5.2-.7Z"/>',
      upload: '<path d="M12 16.4V5.2m0 0L7.4 9.8M12 5.2l4.6 4.6M4.6 18.4h14.8"/>',
      check: '<path d="m5.4 12.6 4.2 4.2 9-9.4"/>',
      close: '<path d="M6.4 6.4l11.2 11.2M17.6 6.4 6.4 17.6"/>',
      users: '<circle cx="9" cy="9" r="3.2"/><path d="M3.6 19c.5-3 2.7-4.7 5.4-4.7S13.9 16 14.4 19"/><path d="M16 8.2a3 3 0 0 1 0 5.6"/><path d="M17.6 14.6c1.7.6 2.7 2.1 3 4.4"/>',
      globe: '<circle cx="12" cy="12" r="8.2"/><path d="M3.8 12h16.4M12 3.8c2.2 2.3 3.3 5 3.3 8.2S14.2 17.9 12 20.2C9.8 17.9 8.7 15.2 8.7 12S9.8 6.1 12 3.8Z"/>',
      headphones: '<path d="M4.5 15.5v-2.2a7.5 7.5 0 0 1 15 0v2.2"/><rect x="3.2" y="14" width="4.2" height="6.2" rx="2.1"/><rect x="16.6" y="14" width="4.2" height="6.2" rx="2.1"/>',
      mic: '<rect x="9.2" y="3.4" width="5.6" height="10.4" rx="2.8"/><path d="M6 11.4a6 6 0 0 0 12 0M12 17.6v3"/>',
      spark: '<path d="M12 3.6l1.8 4.6 4.6 1.8-4.6 1.8L12 16.4l-1.8-4.6L5.6 10l4.6-1.8Z"/>',
      search: '<circle cx="10.8" cy="10.8" r="6.2"/><path d="m15.4 15.4 4.4 4.4"/>',
      image: '<rect x="3.6" y="4.8" width="16.8" height="14.4" rx="2.6"/><circle cx="9" cy="9.8" r="1.7"/><path d="m4.4 17.2 4.6-4.4 3.4 3.2 3-2.6 4.2 3.8"/>'
    }[name] || '';
    var s2 = size || 18;
    return '<svg viewBox="0 0 24 24" width="' + s2 + '" height="' + s2 + '" fill="none" stroke="currentColor" ' +
      'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  }

  /* ---------- 4. WIDOK ----------------------------------------------------- */
  var root = null, audioEl = null, videoBox = null, tickTimer = null;

  function playerHtml() {
    var p = state.playing;
    var title = 'Nic nie leci', sub = 'wybierz utwór z listy', icon = ic('headphones', 20), cover = '';
    if (p) {
      if (p.kind === 'synth') {
        var t = track(p.id);
        title = t ? t.title : '—'; sub = t ? (t.mood + ' · ' + t.bpm + ' BPM') : ''; icon = ic('note', 20);
      } else {
        title = p.name || 'Utwór';
        cover = p.cover || '';
        sub = p.builtin
          ? ('Rises Studio · ' + (p.video ? 'teledysk' : 'utwór'))
          : (p.artist
              ? (p.artist + (p.video ? ' · wideo' : '') + (p.size ? ' · ' + bytes(p.size) : ''))
              : ((p.video ? 'wideo · ' : 'utwór · ') + bytes(p.size)));
        icon = p.video ? ic('film', 20) : ic('note', 20);
      }
    }
    var playing = !!(p && !p.paused && p.kind === 'file');
    return '<div class="rm-cover' + (cover ? ' rm-cover-img' : '') + '">' +
        (cover ? '<img src="' + esc(cover) + '" alt="">' : icon) + '</div>' +
      '<div class="rm-meta"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span>' +
        '<div class="rm-progress"><i style="width:' + Math.round((state.progress || 0) * 100) + '%"></i></div>' +
      '</div>' +
      '<div class="rm-ctrl">' +
        '<button class="rm-round" data-rm="toggle" title="' + (playing ? 'Pauza' : 'Odtwórz') + '">' +
          (playing ? ic('pause') : ic('play')) + '</button>' +
        '<button class="rm-round ghost" data-rm="stop" title="Zatrzymaj">' + ic('stop') + '</button>' +
      '</div>';
  }

  function starBtn(key, label) {
    return '<button class="rm-star' + (isFav(key) ? ' on' : '') + '" data-fav="' + esc(key) + '" ' +
      'title="' + (isFav(key) ? 'Usuń z ulubionych' : 'Dodaj do ulubionych') + '" aria-label="Ulubione: ' + esc(label) + '">' +
      ic('star', 15) + '</button>';
  }

  function fileRow(f, i) {
    var key = 'f:' + f.id;
    var active = state.playing && state.playing.key === key;
    return '<div class="rm-track' + (active ? ' on' : '') + '" data-file="' + esc(f.id) + '">' +
      '<span class="rm-num">' + (active ? ic('pause', 15) : (f.video ? ic('film', 15) : ic('note', 15))) + '</span>' +
      '<span class="rm-t"><b>' + esc(f.name) + '</b><span>' + (f.video ? 'wideo' : 'audio') +
        ' · ' + bytes(f.size) + (f.isRec ? ' · nagranie' : '') +
        (f.onServer ? ' · serwer ☁' : ' · tylko w telefonie') + '</span></span>' +
      (f.video ? '' : '<button class="rm-icon-btn" data-pub-file="' + esc(f.id) + '" title="Opublikuj ten plik">' + ic('globe', 15) + '</button>') +
      '<button class="rm-icon-btn" data-del-file="' + esc(f.id) + '" title="Usuń plik">' + ic('trash', 15) + '</button>' +
      starBtn(key, f.name) +
    '</div>';
  }

  function builtinRow(b) {
    var key = 'b:' + b.id;
    var active = state.playing && state.playing.key === 'f:' + b.id;
    return '<div class="rm-track' + (active ? ' on' : '') + '" data-builtin="' + esc(b.id) + '">' +
      '<span class="rm-num">' + (active ? ic('pause', 15) : (b.video ? ic('film', 15) : ic('note', 15))) + '</span>' +
      '<span class="rm-t"><b>' + esc(b.title) + '</b><span>' + esc(b.sub) + '</span></span>' +
      '<span class="rm-len">' + mmss(b.len) + '</span>' +
      starBtn(key, b.title) +
    '</div>';
  }

  /* wiersz opublikowanego utworu (widoczny dla wszystkich) */
  function publishedRow(t) {
    var active = state.playing && state.playing.key === 'p:' + t.id;
    var mine = t.user_id === uid();
    var plays = playCount(t.id);
    return '<div class="rm-track' + (active ? ' on' : '') + '" data-pub="' + esc(t.id) + '">' +
      (t.cover_path
        ? '<span class="rm-cover-sm"><img src="' + esc(coverUrl(t.cover_path)) + '" alt="" loading="lazy">' +
          (active ? '<i class="rm-cover-play">' + ic('pause', 12) + '</i>' : '') + '</span>'
        : '<span class="rm-num">' + (active ? ic('pause', 15) : ic('play', 15)) + '</span>') +
      '<span class="rm-t"><b>' + esc(t.title) + '</b><span>' + esc(t.artist || 'Rises') +
        (t.caption ? ' · ' + esc(t.caption) : '') + '</span></span>' +
      '<span class="rm-plays" title="Odsłuchy">' + ic('headphones', 13) + ' ' + plays + '</span>' +
      (mine ? '<button class="rm-icon-btn" data-edit-cover="' + esc(t.id) + '" title="' + (t.cover_path ? 'Zmień okładkę' : 'Dodaj okładkę') + '">' + ic(t.cover_path ? 'image' : 'image', 15) + '</button>' : '') +
      (mine ? '<button class="rm-icon-btn" data-unpub="' + esc(t.id) + '" title="Wycofaj publikację">' + ic('close', 15) + '</button>' : '') +
      '</div>';
  }

  function searchBar() {
    var q = state.q || '';
    return '<div class="rm-search">' +
        ic('search', 16) +
        '<input type="search" data-rm-q value="' + esc(q) + '" placeholder="Szukaj utworu, autora, opisu…" autocomplete="off" enterkeyhint="search">' +
        (q ? '<button class="rm-search-x" data-rm-qclear title="Wyczyść">' + ic('close', 14) + '</button>' : '') +
      '</div>';
  }

  function listenView() {
    var q = state.q || '';
    var pubs = state.published || [];
    var files = state.files.filter(function (f) { return !f.video; });

    var pubHit = pubs.filter(function (t) { return matches(q, [t.title, t.artist, t.caption]); });
    var mineAll = pubs.filter(function (t) { return t.user_id === uid(); });
    var mine = pubHit.filter(function (t) { return t.user_id === uid(); });
    var others = pubHit.filter(function (t) { return t.user_id !== uid(); });

    var studioHit = BUILTIN.filter(function (b) {
      return !b.video && matches(q, [b.title, b.mood, b.sub, b.kind, 'studio rises']);
    });
    var videoHit = BUILTIN.filter(function (b) {
      return b.video && matches(q, [b.title, b.mood, b.sub, b.kind, 'studio rises teledysk']);
    });
    var fileHit = files.filter(function (f) { return matches(q, [f.name, f.type]); });

    var searching = searchOn();
    var total = others.length + mine.length + studioHit.length + videoHit.length + fileHit.length;

    var head = searchBar();
    if (searching) {
      head += '<div class="rm-search-info">' +
        (total ? 'Znaleziono ' + total + (total === 1 ? ' wynik' : (total < 5 ? ' wyniki' : ' wyników')) + ' dla „' + esc(q) + '”'
               : 'Brak wyników dla „' + esc(q) + '”') +
        (total ? '' : ' — sprawdź pisownię albo poszukaj po autorze.') + '</div>';
    }

    if (searching && !total) {
      return head + '<div class="rm-empty">Nic nie pasuje. Wyszukiwanie obejmuje utwory społeczności, Rises Studio, teledyski i Twoje pliki.</div>';
    }

    var empty = '<div class="rm-empty">Nikt jeszcze nic nie opublikował. Wejdź w „Publikuj”, wyślij utwór z telefonu i pojawi się tutaj — dla wszystkich.</div>';

    return head +
      (searching ? '' :
        '<div class="rm-chips">' +
          '<button class="on" data-mood="wszystkie">Wszystkie</button>' +
          '<button data-goto-pub="1">Moje publikacje (' + mineAll.length + ')</button>' +
        '</div>') +
      (others.length || !searching
        ? '<div class="rm-section-title">' + ic('globe', 13) + ' Opublikowane przez społeczność</div>' +
          (others.length ? others.map(publishedRow).join('')
            : (mineAll.length
                ? '<div class="rm-empty">Inni użytkownicy jeszcze nic nie opublikowali — Twoje utwory są tu pierwsze. Gdy ktoś doda swój, pojawi się w tej sekcji.</div>'
                : empty))
        : '') +
      (mine.length ? '<div class="rm-section-title">' + ic('users', 13) + ' Twoje publikacje</div>' + mine.map(publishedRow).join('') : '') +
      (studioHit.length
        ? '<div class="rm-section-title">' + ic('note', 13) + ' Utwory w aplikacji · Rises Studio</div>' + studioHit.map(builtinRow).join('')
        : '') +
      (videoHit.length
        ? '<div class="rm-section-title">' + ic('film', 13) + ' Teledyski</div>' + videoHit.map(builtinRow).join('')
        : '') +
      (!searching || fileHit.length
        ? '<div class="rm-section-title">' + ic('headphones', 13) + ' Moje pliki (prywatne)</div>' +
          (fileHit.length ? fileHit.map(fileRow).join('')
            : '<div class="rm-empty">Brak prywatnych plików. Możesz je wysłać w „Publikuj” (wtedy zobaczą je inni) albo trzymać tylko dla siebie.</div>')
        : '');
  }

  /* ---------- 4b. WIDOK „PUBLIKUJ” ----------------------------------------- */
  var pubDraft = { file: null, title: '', caption: '', cover: null, coverUrl: '' };

  function publishView() {
    var d = pubDraft;
    var pubs = (state.published || []).filter(function (t) { return t.user_id === uid(); });
    var totalPlays = pubs.reduce(function (a, t) { return a + playCount(t.id); }, 0);
    return '<div class="rm-card">' +
        '<h3>Publikuj utwór</h3>' +
        '<p class="hint">Wybierz plik audio (MP3, M4A, WAV, OGG — do 50 MB), nadaj tytuł i opublikuj. ' +
          'Utwór trafi na serwer publiczny: każdy zalogowany użytkownik zobaczy go w „Słuchaj” i będzie mógł odtworzyć.</p>' +
        '<div class="rm-pub">' +
          '<button class="rm-btn main" data-rm="pubpick">' + ic('upload', 16) + ' Wybierz plik audio</button>' +
          '<input type="file" data-pubinput accept="audio/*,.mp3,.m4a,.aac,.flac,.wav,.ogg,.opus" hidden>' +
          '<div class="rm-pub-file" data-pub-file>' + (d.file ? esc(d.file.name) + ' · ' + bytes(d.file.size) : 'Nie wybrano pliku') + '</div>' +
          '<div class="rm-cover-pick">' +
            '<button class="rm-cover-slot' + (d.coverUrl ? ' ma' : '') + '" data-rm="coverpick" title="Wybierz okładkę">' +
              (d.coverUrl ? '<img src="' + esc(d.coverUrl) + '" alt="Okładka">' : ic('image', 22)) +
            '</button>' +
            '<div class="rm-cover-txt">' +
              '<b>Okładka utworu</b>' +
              '<span>' + (d.cover ? esc(d.cover.name) : 'Opcjonalnie — zdjęcie z telefonu, przycinane do kwadratu') + '</span>' +
              '<span class="rm-cover-acts">' +
                '<button class="rm-link" data-rm="coverpick">' + (d.cover ? 'Zmień' : 'Dodaj zdjęcie') + '</button>' +
                (d.cover ? '<button class="rm-link" data-rm="coverclear">Usuń</button>' : '') +
              '</span>' +
            '</div>' +
          '</div>' +
          '<input type="file" data-coverinput accept="image/*" hidden>' +
          '<label class="rm-field"><span>Tytuł</span>' +
            '<input type="text" data-pub-title maxlength="80" placeholder="np. Nocny spacer" value="' + esc(d.title) + '"></label>' +
          '<label class="rm-field"><span>Opis (opcjonalnie)</span>' +
            '<input type="text" data-pub-caption maxlength="120" placeholder="np. ambient, 88 BPM" value="' + esc(d.caption) + '"></label>' +
          '<button class="rm-btn main" data-rm="pubgo"' + (d.file ? '' : ' disabled') + '>' + ic('globe', 16) + ' Opublikuj na serwerze</button>' +
          '<div class="rm-status" data-rm-pub-status>Utwór będzie widoczny dla wszystkich użytkowników Rises.</div>' +
        '</div>' +
      '</div>' +
      '<div class="rm-card">' +
        '<h3>Twoje publikacje</h3>' +
        '<p class="hint">Odsłuchy: ' + totalPlays + ' · utwory: ' + pubs.length + '. Wycofanie usuwa utwór z listy i z serwera.</p>' +
        (pubs.length ? pubs.map(publishedRow).join('') : '<div class="rm-empty">Jeszcze nic nie opublikowałeś.</div>') +
      '</div>' +
      '<div class="rm-card">' +
        '<h3>Nagraj na telefonie</h3>' +
        '<p class="hint">Nagraj pomysł od razu — potem wróć tutaj i opublikuj nagranie jednym przyciskiem.</p>' +
        '<div class="rm-btns">' +
          '<button class="rm-btn rec" data-rm="rec">' + ic('mic', 15) + ' Nagrywaj</button>' +
          '<button class="rm-btn" data-rm="stoprec" disabled>' + ic('stop', 15) + ' Zatrzymaj</button>' +
        '</div>' +
        '<div class="rm-status" data-rm-status>Gotowe do nagrania.</div>' +
      '</div>';
  }

  var PADS = [
    { n: 'Stopa', i: '🥁', k: 'kick' }, { n: 'Werbel', i: '🎯', k: 'snare' },
    { n: 'Hat', i: '🔔', k: 'hat' }, { n: 'Klas', i: '👏', k: 'clap' },
    { n: 'Tom', i: '🪘', k: 'tom' }, { n: 'Krowa', i: '🔩', k: 'cow' },
    { n: 'Klawisz', i: '🎹', k: 'bass' }, { n: 'Iskra', i: '✨', k: 'spark' }
  ];

  function paint() {
    if (!root) return;
    root.innerHTML =
      '<div class="rm-head"><h2>Muzyka</h2>' +
        '<div class="rm-switch">' +
          '<button data-rm-tab="sluchaj" class="' + (state.tab === 'sluchaj' ? 'on' : '') + '">Słuchaj</button>' +
          '<button data-rm-tab="publikuj" class="' + (state.tab === 'publikuj' ? 'on' : '') + '">Publikuj</button>' +
        '</div>' +
      '</div>' +
      '<div class="rm-player">' + playerHtml() + '</div>' +
      '<div class="rm-body">' + (state.tab === 'sluchaj' ? listenView() : publishView()) + '</div>' +
      '<input type="file" data-cover-pick-global accept="image/*" hidden>';
    wire();
    if (!tickTimer) tickTimer = setInterval(syncProgress, 400);
  }

  function syncProgress() {
    if (!root || !document.body.contains(root)) return;
    var bar = root.querySelector('.rm-progress i');
    if (bar) bar.style.width = Math.round((state.progress || 0) * 100) + '%';
    var btn = root.querySelector('[data-rm="toggle"]');
    if (btn) btn.innerHTML = state.playing && !state.playing.paused ? ic('pause') : ic('play');
  }

  /* ---------- 5. ODTWARZANIE ---------------------------------------------- */
  function stopAll() {
    if (state.playing && state.playing.handle) { try { state.playing.handle.stop(); } catch (e) {} }
    if (audioEl) {
      try { audioEl.pause(); } catch (e) {}
      try { if (audioEl.parentNode) audioEl.parentNode.removeChild(audioEl); } catch (e) {}
      audioEl = null;
    }
    if (videoBox) { try { videoBox.remove(); } catch (e) {} videoBox = null; }
    state.playing = null; state.progress = 0;
  }

  function playSynthTrack(id) {
    if (RA.pauseOthers) RA.pauseOthers('music');
    stopAll();
    var t = track(id); if (!t) return;
    Ctx.ensure();
    var handle = playSynth(t, function (p) { state.progress = p; }, function () {
      state.playing = null; state.progress = 0; paint();
    });
    state.playing = { kind: 'synth', key: 't:' + id, id: id, handle: handle };
    state.progress = 0;
    paint();
  }

  function playFile(rec) {
    if (!rec) return;
    var video = !!rec.video;
    if (!rec.blob) {
      var statusEl = root && root.querySelector('[data-rm-upload-status]');
      if (statusEl) statusEl.textContent = 'Pobieram plik z serwera…';
      signUrl(rec.storage_path).then(function (url) {
        playUrl(rec, url, video);
        var st2 = root && root.querySelector('[data-rm-upload-status]');
        if (st2) st2.textContent = 'Plik leci z serwera.';
      }).catch(function (e) {
        if (statusEl) statusEl.textContent = 'Nie udało się otworzyć pliku z serwera: ' + (e.message || 'błąd') +
          '. Jeśli jesteś offline — odtwórz go, gdy wróci internet.';
      });
      return;
    }
    playUrl(rec, URL.createObjectURL(rec.blob), video);
  }

  function playUrl(rec, url, video) {
    if (RA.pauseOthers) RA.pauseOthers('music');
    stopAll();
    var a = document.createElement(video ? 'video' : 'audio');
    a.src = url;
    a.controls = false;
    a.style.width = '100%';
    a.style.display = 'block';
    a.volume = Math.min(1, pref('vol', 80) / 100);
    a.addEventListener('timeupdate', function () {
      if (a.duration) state.progress = Math.min(1, a.currentTime / a.duration);
    });
    a.addEventListener('ended', function () {
      state.progress = 0; state.playing = null; closeVideo(); paint();
    });
    a.addEventListener('pause', function () { if (state.playing) { state.playing.paused = true; syncProgress(); } });
    a.addEventListener('play', function () { if (state.playing) { state.playing.paused = false; syncProgress(); } });
    audioEl = a;
    mediaSession(a, { title: rec.name || 'Rises', artist: rec.builtin ? 'Rises Studio' : 'Rises' });
    state.playing = { kind: 'file', key: 'f:' + rec.id, id: rec.id, name: rec.name, size: rec.size,
      artist: rec.artist || '', cover: rec.cover || '',
      video: video, builtin: !!rec.builtin, blobUrl: url, paused: false };
    state.progress = 0;
    if (video) {
      videoBox = el('div', 'rm-video-overlay');
      videoBox.innerHTML = '<div class="rm-video-box"><div class="rm-video-head"><b>' + esc(rec.name) + '</b>' +
        '<button class="rm-round ghost" data-video-close title="Zamknij">✕</button></div></div>';
      videoBox.querySelector('.rm-video-box').appendChild(a);
      document.body.appendChild(videoBox);
      videoBox.querySelector('[data-video-close]').onclick = function () { stopAll(); paint(); };
    }
    if (!video) {
      a.setAttribute('data-rm-audio', '1');
      a.style.display = 'none';
      document.body.appendChild(a);
    }
    var p = a.play();
    if (p && p.catch) p.catch(function () {});
    paint();
  }
  function closeVideo() {
    if (videoBox) { try { videoBox.remove(); } catch (e) {} videoBox = null; }
  }

  function playPublished(row) {
    if (!row) return;
    if (state.playing && state.playing.key === 'p:' + row.id) { stopAll(); paint(); return; }
    playUrl({ id: 'p-' + row.id, name: row.title, size: row.size, artist: row.artist,
      video: false, builtin: false, cover: row.cover_path ? coverUrl(row.cover_path) : '' },
      publicUrl(row.storage_path), false);
    state.playing.key = 'p:' + row.id;
    registerPlay(row.id).then(function () {
      return listPlays().then(function (plays) {
        var c = {};
        (plays || []).forEach(function (p) { c[p.track_id] = (c[p.track_id] || 0) + 1; });
        state.plays = c;
        paint();
      });
    }).catch(function () {});
    paint();
  }

  function playBuiltin(id) {
    var b = builtin(id);
    if (!b) return;
    if (state.playing && state.playing.key === 'f:' + b.id) { stopAll(); paint(); return; }
    playUrl({ id: b.id, name: b.title, size: 0, video: !!b.video, builtin: true }, b.src, !!b.video);
  }

  function togglePlay() {
    var p = state.playing;
    if (!p) { playSynthTrack(TRACKS[0].id); return; }
    if (p.kind === 'synth') { stopAll(); paint(); return; }
    if (!audioEl) return;
    if (audioEl.paused) { audioEl.play().catch(function () {}); } else { audioEl.pause(); }
  }

  /* ---------- 6. WGRYWANIE PLIKÓW ----------------------------------------- */
  function addFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return Promise.resolve(0);
    var statusEl = root && root.querySelector('[data-rm-upload-status]');
    var online = !!tok();

    function say(txt) { if (statusEl) statusEl.textContent = txt; }
    function isTrivial(f) {
      var type = (f.type || '').toLowerCase(), name = f.name || '';
      var isAudio = type.indexOf('audio/') === 0 || /\.(mp3|m4a|aac|flac|wav|ogg|opus|oga|wma|amr)$/i.test(name);
      var isVideo = type.indexOf('video/') === 0 || /\.(mp4|m4v|webm|3gp|mov)$/i.test(name);
      return { audio: isAudio, video: isVideo, ok: isAudio || isVideo };
    }

    if (!online) {
      say('Wysyłka na serwer wymaga zalogowania — zapisuję plik tylko w tym telefonie.');
    } else {
      say('Wysyłam ' + files.length + (files.length === 1 ? ' plik' : ' pliki') + ' na serwer…');
    }

    var sent = 0, local = 0, skipped = [], firstErr = '';
    return files.reduce(function (chain, f) {
      return chain.then(function () {
        var kind = isTrivial(f);
        if (!kind.ok) { skipped.push(f.name || 'plik'); return; }
        if (f.size > 50 * 1048576) { skipped.push((f.name || 'plik') + ' (ponad 50 MB)'); return; }
        var start = function () {
          if (!online) return Promise.resolve(null);
          return uploadToServer(f, kind.video).then(function (row) { sent++; return row; })
            .catch(function (e) { if (!firstErr) firstErr = e.message || 'błąd wysyłki'; return null; });
        };
        return start().then(function (row) {
          return dbPut({
            id: (row && row.id) || ('f' + Date.now() + Math.random().toString(36).slice(2, 7)),
            name: f.name, size: f.size, type: f.type || '', video: kind.video, blob: f,
            added: Date.now(), isRec: false,
            storage_path: row ? row.storage_path : null, onServer: !!row
          }).then(function () { local++; });
        });
      });
    }, Promise.resolve()).then(function () {
      return refreshFiles().then(function () {
        paint();
        var st = root && root.querySelector('[data-rm-upload-status]');
        if (!st) return;
        var parts = [];
        if (sent) parts.push('na serwer: ' + sent);
        if (local) parts.push('w telefonie: ' + local);
        if (parts.length) st.textContent = 'Dodano (' + parts.join(', ') + '). Dotknij pliku, aby odtworzyć.';
        else st.textContent = 'Nie rozpoznano formatu. Obsługiwane: MP3, MP4, M4A, WAV, OGG, WEBM.';
        if (firstErr) st.textContent += ' Serwer: ' + firstErr + '.';
        if (skipped.length) st.textContent += ' Pominięto: ' + skipped.slice(0, 3).join(', ');
      });
    });
  }

  function refreshCommunity() {
    if (!tok()) { state.published = []; state.plays = {}; return Promise.resolve(); }
    return Promise.all([listPublished(), listPlays()]).then(function (res) {
      var pubs = res[0] || [], plays = res[1] || [];
      var counts = {}, mine = {};
      plays.forEach(function (p) {
        counts[p.track_id] = (counts[p.track_id] || 0) + 1;
        if (p.user_id === uid()) mine[p.track_id] = 1;
      });
      state.published = pubs;
      state.plays = counts;
      state.myPlays = mine;
    }).catch(function () { state.published = []; });
  }

  function refreshFiles() {
    var localP = dbAll().catch(function () { return []; });
    var serverP = listServer().catch(function () { return null; });
    return Promise.all([localP, serverP]).then(function (res) {
      var localRows = res[0] || [], serverRows = res[1];
      var byPath = {}, out = [];
      localRows.forEach(function (r) {
        byPath[r.storage_path || ''] = r;
        out.push(r);
      });
      if (serverRows) {
        serverRows.forEach(function (sr) {
          if (byPath[sr.storage_path]) {
            var loc = byPath[sr.storage_path];
            loc.id = sr.id; loc.onServer = true; loc.storage_path = sr.storage_path;
            return;
          }
          out.push({
            id: sr.id, name: sr.name, size: sr.size, type: sr.mime, video: sr.is_video,
            blob: null, added: new Date(sr.created_at).getTime() || 0,
            storage_path: sr.storage_path, onServer: true, isRec: /^Nagranie/.test(sr.name || '')
          });
        });
      }
      state.files = out.sort(function (a, b) { return (b.added || 0) - (a.added || 0); });
      state.online = !!serverRows;
      state.ready = true;
    });
  }

  /* ---------- 7. PADY / METRONOM / NAGRYWANIE ----------------------------- */
  function padSound(kind, when) {
    var c = Ctx.ensure(); if (!c) return;
    var t0 = when || c.currentTime;
    var vol = (pref('vol', 80) / 100) * 1.1;
    if (kind === 'kick') {
      var o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, t0);
      o.frequency.exponentialRampToValueAtTime(48, t0 + 0.16);
      g.gain.setValueAtTime(0.55 * vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34);
      o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + 0.36);
    } else if (kind === 'snare' || kind === 'clap') {
      noiseBurst(t0, kind === 'clap' ? 0.09 : 0.14, 0.22 * vol, kind === 'clap' ? 1600 : 1000);
      tone(kind === 'clap' ? 190 : 240, t0, 0.10, 'triangle', 0.12 * vol, false, 0);
    } else if (kind === 'hat') {
      noiseBurst(t0, 0.05, 0.16 * vol, 6500);
    } else if (kind === 'tom') {
      var o2 = c.createOscillator(), g2 = c.createGain();
      o2.type = 'sine';
      o2.frequency.setValueAtTime(220, t0);
      o2.frequency.exponentialRampToValueAtTime(110, t0 + 0.2);
      g2.gain.setValueAtTime(0.4 * vol, t0);
      g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
      o2.connect(g2); g2.connect(c.destination); o2.start(t0); o2.stop(t0 + 0.32);
    } else if (kind === 'cow') {
      tone(540, t0, 0.22, 'square', 0.09 * vol, true, 0);
      tone(810, t0, 0.18, 'square', 0.06 * vol, true, 0);
    } else if (kind === 'bass') {
      tone(98, t0, 0.5, 'sawtooth', 0.16 * vol, false, 0);
      tone(147, t0, 0.45, 'triangle', 0.09 * vol, false, 0);
    } else if (kind === 'spark') {
      tone(1320, t0, 0.3, 'triangle', 0.07 * vol, true, 0);
      tone(1980, t0 + 0.04, 0.25, 'sine', 0.05 * vol, true, 0);
    }
  }

  var metronome = null;
  function toggleMetronome(btn, statusEl) {
    var c = Ctx.ensure(); if (!c) return;
    if (metronome) {
      clearInterval(metronome); metronome = null;
      btn.textContent = 'Metronom'; btn.classList.remove('main');
      if (statusEl) statusEl.textContent = 'Metronom wyłączony.';
      return;
    }
    var bpm = pref('tempo', 96), beatMs = 60000 / bpm, n = 0;
    btn.textContent = 'Metronom (' + bpm + ' BPM)'; btn.classList.add('main');
    if (statusEl) statusEl.textContent = 'Metronom gra w tempie ' + bpm + ' BPM.';
    metronome = setInterval(function () {
      var now = Ctx.ctx ? Ctx.ctx.currentTime : 0;
      noiseBurst(now, 0.04, n % 4 === 0 ? 0.20 : 0.11, n % 4 === 0 ? 2600 : 5200);
      n++;
    }, beatMs);
  }

  var rec = { media: null, chunks: [], stream: null, startedAt: 0, mime: '' };

  function startRec(btnRec, btnStop, statusEl) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      statusEl.textContent = 'Ten telefon nie udostępnia nagrywania (brak wsparcia mikrofonu).';
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var mr, mime = '';
      var cands = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      for (var i = 0; i < cands.length; i++) {
        if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(cands[i])) { mime = cands[i]; break; }
      }
      try { mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); }
      catch (e) { statusEl.textContent = 'Nie udało się uruchomić nagrywania w tej przeglądarce.'; return; }
      rec.stream = stream; rec.chunks = []; rec.startedAt = Date.now(); rec.mime = mr.mimeType || 'audio/webm';
      mr.ondataavailable = function (e) { if (e.data && e.data.size) rec.chunks.push(e.data); };
      mr.onstop = function () {
        var secs = Math.max(1, Math.round((Date.now() - rec.startedAt) / 1000));
        try { rec.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        if (!rec.chunks.length) { statusEl.textContent = 'Nic nie nagrano.'; return; }
        var blob = new Blob(rec.chunks, { type: rec.mime.split(';')[0] });
        var stamp = new Date().toLocaleString('pl-PL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        var recId = 'r' + Date.now();
        var recFile = new File([blob], 'Nagranie ' + stamp + '.webm', { type: blob.type || 'audio/webm' });
        var send = tok()
          ? uploadToServer(recFile, false, { id: recId }).catch(function () { return null; })
          : Promise.resolve(null);
        send.then(function (row) {
          return dbPut({
            id: (row && row.id) || recId,
            name: 'Nagranie ' + stamp + ' (' + secs + ' s)',
            size: blob.size, type: blob.type, video: false, blob: blob,
            added: Date.now(), isRec: true,
            storage_path: row ? row.storage_path : null, onServer: !!row
          });
        }).then(refreshFiles).then(function () {
          // wygodna ścieżka: nagranie od razu ląduje w formularzu publikacji
          pubDraft = { file: recFile, title: 'Nagranie ' + stamp, caption: '', cover: null, coverUrl: '' };
          state.tab = 'publikuj';
          paint();
          var st = root && root.querySelector('[data-rm-pub-status]');
          if (st) st.textContent = 'Nagranie gotowe (' + secs + ' s) — nadaj tytuł i opublikuj.';
        }).catch(function () {
          statusEl.textContent = 'Nie udało się zapisać nagrania w pamięci telefonu.';
        });
      };
      mr.start();
      rec.media = mr;
      btnRec.classList.add('on'); btnRec.textContent = '● Nagrywam…';
      btnStop.disabled = false;
      statusEl.textContent = 'Nagrywam… mów lub zagraj na padach.';
    }).catch(function () {
      statusEl.textContent = 'Brak dostępu do mikrofonu. Zezwól aplikacji na mikrofon w ustawieniach telefonu.';
    });
  }
  function stopRec(btnRec, btnStop, statusEl) {
    if (rec.media && rec.media.state !== 'inactive') { try { rec.media.stop(); } catch (e) {} }
    btnRec.classList.remove('on'); btnRec.textContent = '● Nagrywaj';
    btnStop.disabled = true;
    if (statusEl && !/Zapisano|Nic nie/.test(statusEl.textContent)) statusEl.textContent = 'Przetwarzam nagranie…';
  }

  /* ---------- 8. ZDARZENIA ------------------------------------------------- */
  function wire() {
    root.querySelectorAll('[data-rm-tab]').forEach(function (b) {
      b.onclick = function () { state.tab = b.getAttribute('data-rm-tab'); paint(); };
    });
    root.querySelectorAll('[data-track]').forEach(function (b) {
      b.onclick = function (ev) {
        if (ev.target.closest('[data-fav]')) return;
        var id = b.getAttribute('data-track');
        if (state.playing && state.playing.key === 't:' + id) { stopAll(); paint(); }
        else playSynthTrack(id);
      };
    });
    root.querySelectorAll('[data-file]').forEach(function (b) {
      b.onclick = function (ev) {
        if (ev.target.closest('[data-fav]') || ev.target.closest('[data-del-file]')) return;
        var id = b.getAttribute('data-file');
        var f = state.files.filter(function (x) { return x.id === id; })[0];
        if (!f) return;
        if (state.playing && state.playing.key === 'f:' + id) { stopAll(); paint(); return; }
        playFile(f);
      };
    });
    root.querySelectorAll('[data-builtin]').forEach(function (b) {
      b.onclick = function (ev) {
        if (ev.target.closest('[data-fav]')) return;
        playBuiltin(b.getAttribute('data-builtin'));
      };
    });
    root.querySelectorAll('[data-fav]').forEach(function (b) {
      b.onclick = function (ev) {
        ev.stopPropagation();
        toggleFav(b.getAttribute('data-fav'));
        paint();
      };
    });
    root.querySelectorAll('[data-del-file]').forEach(function (b) {
      b.onclick = function (ev) {
        ev.stopPropagation();
        var id = b.getAttribute('data-del-file');
        if (state.playing && state.playing.key === 'f:' + id) stopAll();
        var rec0 = state.files.filter(function (x) { return x.id === id; })[0] || {};
        var del = rec0.onServer ? deleteServer(rec0) : Promise.resolve();
        del.then(function () { return dbDel(id); }).then(refreshFiles).then(paint);
      };
    });
    root.querySelectorAll('[data-mood]').forEach(function (b) {
      b.onclick = function () { state.mood = b.getAttribute('data-mood'); state.onlyFav = false; paint(); };
    });
    root.querySelectorAll('[data-favfilter]').forEach(function (b) {
      b.onclick = function () { state.onlyFav = !state.onlyFav; paint(); };
    });
    root.querySelectorAll('[data-rm]').forEach(function (b) {
      var act = b.getAttribute('data-rm');
      b.onclick = function () {
        if (act === 'toggle') togglePlay();
        else if (act === 'stop') { stopAll(); paint(); }
        else if (act === 'pick') {
          var inp = root.querySelector('[data-fileinput]');
          if (inp) inp.click();
        } else if (act === 'rec') {
          startRec(b, root.querySelector('[data-rm="stoprec"]'), root.querySelector('[data-rm-status]'));
        } else if (act === 'stoprec') {
          stopRec(root.querySelector('[data-rm="rec"]'), b, root.querySelector('[data-rm-status]'));
        } else if (act === 'metronom') {
          toggleMetronome(b, root.querySelector('[data-rm-status]'));
        } else if (act === 'coverpick') {
          var ci = root.querySelector('[data-coverinput]');
          if (ci) ci.click();
        } else if (act === 'coverclear') {
          pubDraft.cover = null;
          if (pubDraft.coverUrl) { try { URL.revokeObjectURL(pubDraft.coverUrl); } catch (e) {} }
          pubDraft.coverUrl = '';
          paint();
        } else if (act === 'pubpick') {
          var pi = root.querySelector('[data-pubinput]');
          if (pi) pi.click();
        } else if (act === 'pubgo') {
          var st0 = root.querySelector('[data-rm-pub-status]');
          if (!pubDraft.file) { if (st0) st0.textContent = 'Najpierw wybierz plik audio.'; return; }
          if (!tok()) { if (st0) st0.textContent = 'Zaloguj się, aby publikować utwory.'; return; }
          var tIn = root.querySelector('[data-pub-title]'), cIn = root.querySelector('[data-pub-caption]');
          var title = ((tIn && tIn.value) || pubDraft.title || pubDraft.file.name || 'Utwór').trim().slice(0, 80);
          var caption = ((cIn && cIn.value) || pubDraft.caption || '').trim().slice(0, 120);
          if (!title) title = 'Utwór';
          b.disabled = true;
          if (st0) st0.textContent = 'Wysyłam utwór na serwer… większe pliki chwilę zajmą.';
          publishTrack(pubDraft.file, { title: title, caption: caption, artist: myName(), cover: pubDraft.cover }).then(function () {
            if (pubDraft.coverUrl) { try { URL.revokeObjectURL(pubDraft.coverUrl); } catch (e) {} }
            pubDraft = { file: null, title: '', caption: '', cover: null, coverUrl: '' };
            return refreshCommunity();
          }).then(function () {
            state.tab = 'sluchaj';
            paint();
            var up = root.querySelector('[data-rm-upload-status]');
            if (up) up.textContent = 'Utwór opublikowany — widzą go wszyscy użytkownicy.';
          }).catch(function (e) {
            b.disabled = false;
            if (st0) st0.textContent = 'Nie udało się opublikować: ' + (e.message || 'błąd') + '.';
          });
        }
      };
    });
    var inp = root.querySelector('[data-fileinput]');
    if (inp) inp.onchange = function () { addFiles(inp.files); inp.value = ''; };

    // ---- publikacja utworu ----
    var pin = root.querySelector('[data-pubinput]');
    if (pin) pin.onchange = function () {
      var f = pin.files && pin.files[0];
      if (!f) return;
      pubDraft.file = f;
      if (!pubDraft.title) pubDraft.title = (f.name || '').replace(/\.[a-z0-9]{2,5}$/i, '');
      paint();
    };
    var cin = root.querySelector('[data-coverinput]');
    if (cin) cin.onchange = function () {
      var f = cin.files && cin.files[0];
      if (!f) return;
      pubDraft.cover = f;
      try { pubDraft.coverUrl = URL.createObjectURL(f); } catch (e) { pubDraft.coverUrl = ''; }
      paint();
    };
    var ttl = root.querySelector('[data-pub-title]');
    if (ttl) ttl.oninput = function () { pubDraft.title = ttl.value; };
    var cap = root.querySelector('[data-pub-caption]');
    if (cap) cap.oninput = function () { pubDraft.caption = cap.value; };
    var qin = root.querySelector('[data-rm-q]');
    if (qin) {
      qin.oninput = function () {
        state.q = qin.value;
        paint();
        var again = root.querySelector('[data-rm-q]');
        if (again) {
          again.focus();
          var pos = state.q.length;
          try { again.setSelectionRange(pos, pos); } catch (e) {}
        }
      };
      qin.onkeydown = function (ev) {
        if (ev.key === 'Escape') { state.q = ''; paint(); }
      };
      if (norm(state.q)) { try { qin.focus({ preventScroll: true }); } catch (e) {} }
    }
    var qx = root.querySelector('[data-rm-qclear]');
    if (qx) qx.onclick = function (ev) { ev.stopPropagation(); state.q = ''; paint(); };
    root.querySelectorAll('[data-goto-pub]').forEach(function (b) {
      b.onclick = function () { state.tab = 'publikuj'; paint(); };
    });
    root.querySelectorAll('[data-pub]').forEach(function (b) {
      b.onclick = function (ev) {
        if (ev.target.closest('[data-unpub]')) return;
        var id = b.getAttribute('data-pub');
        var row = (state.published || []).filter(function (x) { return x.id === id; })[0];
        if (row) playPublished(row);
      };
    });
    root.querySelectorAll('[data-pub-file]').forEach(function (b) {
      b.onclick = function (ev) {
        ev.stopPropagation();
        var id = b.getAttribute('data-pub-file');
        var f = state.files.filter(function (x) { return x.id === id; })[0];
        if (!f || !f.blob) { state.tab = 'publikuj'; paint(); return; }
        state.tab = 'publikuj';
        pubDraft = { file: f.blob, title: (f.name || 'Utwór').replace(/\.[a-z0-9]{2,5}$/i, ''), caption: '', cover: null, coverUrl: '' };
        paint();
        var st = root.querySelector('[data-rm-pub-status]');
        if (st) st.textContent = 'Plik gotowy do publikacji — sprawdź tytuł i opublikuj.';
      };
    });
    root.querySelectorAll('[data-edit-cover]').forEach(function (b) {
      b.onclick = function (ev) {
        ev.stopPropagation();
        var id = b.getAttribute('data-edit-cover');
        var row = (state.published || []).filter(function (x) { return x.id === id; })[0];
        if (!row) return;
        var pick = root.querySelector('[data-cover-pick-global]');
        if (!pick) return;
        pick.value = '';
        pick.setAttribute('data-target', id);
        pick.click();
      };
    });
    var gp = root.querySelector('[data-cover-pick-global]');
    if (gp) gp.onchange = function () {
      var f = gp.files && gp.files[0];
      var id = gp.getAttribute('data-target');
      if (!f || !id) return;
      var row = (state.published || []).filter(function (x) { return x.id === id; })[0];
      if (!row) return;
      var st = root.querySelector('[data-rm-upload-status]');
      if (st) st.textContent = 'Wysyłam nową okładkę…';
      setCover(row, f).then(refreshCommunity).then(function () {
        paint();
        var st2 = root.querySelector('[data-rm-upload-status]');
        if (st2) st2.textContent = 'Okładka zmieniona.';
      }).catch(function (e) {
        var st3 = root.querySelector('[data-rm-upload-status]');
        if (st3) st3.textContent = 'Nie udało się zmienić okładki: ' + (e.message || 'błąd') + '.';
      });
    };
    root.querySelectorAll('[data-unpub]').forEach(function (b) {
      b.onclick = function (ev) {
        ev.stopPropagation();
        var id = b.getAttribute('data-unpub');
        var row = (state.published || []).filter(function (x) { return x.id === id; })[0];
        if (!row) return;
        if (state.playing && state.playing.key === 'p:' + id) stopAll();
        var st = root.querySelector('[data-rm-pub-status]');
        if (st) st.textContent = 'Wycofuję publikację…';
        unpublishTrack(row).then(refreshCommunity).then(paint);
      };
    });
    root.querySelectorAll('[data-pad]').forEach(function (b) {
      var fire = function (ev) {
        if (ev && ev.cancelable) { try { ev.preventDefault(); } catch (e) {} }
        padSound(b.getAttribute('data-pad'));
        b.classList.add('hit');
        setTimeout(function () { b.classList.remove('hit'); }, 130);
      };
      b.addEventListener('touchstart', fire, { passive: false });
      b.addEventListener('mousedown', fire);
    });
    root.querySelectorAll('[data-rm-in]').forEach(function (r) {
      r.oninput = function () {
        var k = r.getAttribute('data-rm-in'), v = Number(r.value);
        setPref(k, v);
        var out = root.querySelector('[data-out="' + k + '"]');
        if (out) out.textContent = k === 'tempo' ? v + ' BPM' : v + '%';
        if (k === 'vol' && audioEl) audioEl.volume = Math.min(1, v / 100);
        if (k === 'tempo' && metronome) {
          clearInterval(metronome); metronome = null;
          toggleMetronome(root.querySelector('[data-rm="metronom"]'), root.querySelector('[data-rm-status]'));
        }
      };
    });
  }

  /* ---------- 9. MONTAŻ ---------------------------------------------------- */
  function mount(box) {
    if (!box || box.getAttribute('data-mount')) return;
    box.setAttribute('data-mount', '1');
    box.classList.add('rise-music-tab');
    root = el('div', 'rm-root');
    box.appendChild(root);
    paint();
    refreshFiles().then(refreshCommunity).then(paint).catch(paint);
  }

  /* ---------- MUZYKA W TLE: panel na ekranie blokady / w słuchawkach ---------- */
  function mediaSession(forEl, meta) {
    try {
      if (!navigator.mediaSession) return;
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: meta.title || 'Rises',
        artist: meta.artist || 'Rises Studio',
        album: 'Rises — Biblioteka'
      });
      navigator.mediaSession.setActionHandler('play', function () { try { forEl.play(); } catch (e) {} });
      navigator.mediaSession.setActionHandler('pause', function () { try { forEl.pause(); } catch (e) {} });
      navigator.mediaSession.setActionHandler('stop', function () { try { stopAll(); paint(); } catch (e) {} });
    } catch (e) {}
  }

  RA.register('music', function () { try { stopAll(); } catch (e) {} });

  window.RISE_MUSIC = {
    mount: mount, tracks: TRACKS, files: function () { return state.files; },
    published: function () { return state.published; },
    play: playSynthTrack, playFile: playFile, playBuiltin: playBuiltin,
    playPublished: playPublished, publish: publishTrack, unpublish: unpublishTrack,
    setCover: setCover, removeCover: removeCover,
    refresh: function () { return refreshFiles().then(refreshCommunity).then(paint); },
    search: function (q) { state.q = q || ''; if (root) paint(); return state.q; },
    builtin: BUILTIN, stop: stopAll, addFiles: addFiles
  };
})();
