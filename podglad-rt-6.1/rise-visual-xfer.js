/* Rises — bezpośrednie przekazanie przez ekran i kamerę (build testowy).
 *
 * Kanał: nadawca pokazuje na ekranie kody QR, odbiorca czyta je kamerą.
 * Nie używa internetu, Wi-Fi, Bluetooth ani sieci komórkowej — tylko ekranu
 * i aparatu. Szyfrowanie: AES-GCM z kluczem wyprowadzonym z hasła, które obie
 * osoby wpisują (PBKDF2-SHA256, 200 000 iteracji). Bez hasła kodu nie da się
 * odczytać, więc samo sfotografowanie ekranu nic nie daje.
 *
 * GRANICE: hasło trzeba przekazać osobnym kanałem (ustnie). To nie jest
 * zamiana na mesh/BLE — to osobny sposób na krótką wiadomość, gdy nie ma sieci.
 * Nadawca i odbiorca muszą być obok siebie. Brak potwierdzenia dostarczenia.
 */
(function () {
  if (window.RISE_VISUAL_XFER) return;

  var MAGIC = 'OLV1';
  var CHUNK_CHARS = 120; // bajty danych na jeden kod (po Base64URL)
  var PBKDF2_ITER = 200000;
  var state = { frames: [], index: 0, timer: null, stream: null, raf: null, collecting: false };

  function b64u(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function unb64u(text) {
    var s = text.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function deriveKey(pass, salt) {
    var base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: salt, iterations: PBKDF2_ITER, hash: 'SHA-256' },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  /* Format jednego kodu: OLV1:<id>:<n>/<total>:<base64url> */
  function splitFrames(blob, id) {
    var text = b64u(blob);
    var total = Math.max(1, Math.ceil(text.length / CHUNK_CHARS));
    var frames = [];
    for (var i = 0; i < total; i++) {
      frames.push(MAGIC + ':' + id + ':' + (i + 1) + '/' + total + ':' + text.slice(i * CHUNK_CHARS, (i + 1) * CHUNK_CHARS));
    }
    return frames;
  }

  function joinFrames(strings) {
    var parts = {};
    var id = null;
    var total = 0;
    for (var i = 0; i < strings.length; i++) {
      var m = /^OLV1:([0-9a-f]{6}):(\d+)\/(\d+):([A-Za-z0-9\-_]+)$/.exec(strings[i]);
      if (!m) continue;
      if (id && m[1] !== id) throw new Error('Kody pochodzą z różnych transmisji');
      id = m[1];
      var n = Number(m[2]);
      var t = Number(m[3]);
      if (!total) total = t;
      else if (total !== t) throw new Error('Niespójna liczba kodów');
      parts[n] = unb64u(m[4]);
    }
    if (!total || Object.keys(parts).length !== total) {
      throw new Error('Brakuje części (' + Object.keys(parts).length + '/' + (total || '?') + ')');
    }
    var size = 0;
    var keys = Object.keys(parts).map(Number).sort(function (a, b) { return a - b; });
    keys.forEach(function (k) { size += parts[k].length; });
    var out = new Uint8Array(size);
    var pos = 0;
    keys.forEach(function (k) { out.set(parts[k], pos); pos += parts[k].length; });
    return out;
  }

  async function encrypt(text, pass) {
    var salt = crypto.getRandomValues(new Uint8Array(16));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    var key = await deriveKey(pass, salt);
    var ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(text)));
    var out = new Uint8Array(16 + 12 + ct.length);
    out.set(salt, 0);
    out.set(iv, 16);
    out.set(ct, 28);
    return out;
  }

  async function decrypt(blob, pass) {
    if (blob.length < 40) throw new Error('Za krótkie dane');
    var salt = blob.slice(0, 16);
    var iv = blob.slice(16, 28);
    var ct = blob.slice(28);
    var key = await deriveKey(pass, salt);
    var plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, ct);
    return new TextDecoder().decode(plain);
  }

  /* --- rysowanie kodu QR na ekranie (bez zewnętrznych zasobów) --- */
  function drawQR(canvas, text) {
    var qr = window.qrcode(0, 'M');
    qr.addData(text, 'Byte');
    qr.make();
    var count = qr.getModuleCount();
    var size = Math.min(canvas.parentElement.clientWidth || 320, 360);
    var scale = Math.max(2, Math.floor(size / (count + 4)));
    canvas.width = canvas.height = count * scale + 8 * 4;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000';
    for (var r = 0; r < count; r++) {
      for (var c = 0; c < count; c++) {
        if (qr.isDark(r, c)) ctx.fillRect(4 + c * scale, 4 + r * scale, scale, scale);
      }
    }
  }

  var cleanups = [];
  function onPanelClose(fn) { cleanups.push(fn); }

  function panel(title) {
    cleanups = [];
    var wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;background:#0b0f14;color:#e6edf5;z-index:2147483000;display:flex;flex-direction:column;padding:16px;gap:12px;overflow:auto;font-family:system-ui,sans-serif';
    var h = document.createElement('div');
    h.textContent = title;
    h.style.cssText = 'font-size:1.05rem;font-weight:700';
    var close = document.createElement('button');
    close.textContent = 'Zamknij';
    close.style.cssText = 'align-self:flex-start;background:#1f2a37;color:#e6edf5;border:1px solid #31415a;border-radius:10px;padding:8px 14px;font-size:.9rem';
    close.onclick = function () {
      cleanup();
      for (var i = 0; i < cleanups.length; i++) { try { cleanups[i](); } catch (e) {} }
      cleanups = [];
      wrap.remove();
    };
    wrap.appendChild(h);
    wrap.appendChild(close);
    document.body.appendChild(wrap);
    return wrap;
  }

  function cleanup() {
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    if (state.raf) { cancelAnimationFrame(state.raf); state.raf = null; }
    if (state.stream) {
      state.stream.getTracks().forEach(function (t) { t.stop(); });
      state.stream = null;
    }
    state.frames = [];
    state.index = 0;
    state.collecting = false;
  }

  function sendPanel() {
    var p = panel('Wyślij przez ekran (bez internetu)');
    var info = document.createElement('div');
    info.style.cssText = 'color:#93a4b8;font-size:.85rem';
    info.textContent = 'Wpisz wiadomość i hasło. Druga osoba czyta kody kamerą i wpisuje to samo hasło.';
    var text = document.createElement('textarea');
    text.placeholder = 'Wiadomość';
    text.rows = 3;
    text.style.cssText = 'width:100%;background:#131a22;color:#e6edf5;border:1px solid #243040;border-radius:10px;padding:10px;font-size:.95rem';
    var pass = document.createElement('input');
    pass.type = 'password';
    pass.placeholder = 'Hasło (ustal ustnie)';
    pass.style.cssText = 'width:100%;background:#131a22;color:#e6edf5;border:1px solid #243040;border-radius:10px;padding:10px;font-size:.95rem';
    var go = document.createElement('button');
    go.textContent = 'Pokaż kody';
    go.style.cssText = 'background:#166534;color:#dcfce7;border:none;border-radius:10px;padding:11px 16px;font-size:.95rem;font-weight:600';
    var canvas = document.createElement('canvas');
    canvas.style.cssText = 'background:#fff;border-radius:12px;align-self:center;max-width:100%';
    var counter = document.createElement('div');
    counter.style.cssText = 'text-align:center;color:#93a4b8;font-size:.85rem';
    p.appendChild(info); p.appendChild(text); p.appendChild(pass); p.appendChild(go); p.appendChild(canvas); p.appendChild(counter);

    go.onclick = function () { return startSend(); };

    async function startSend(msgOverride, passOverride) {
      var msg = msgOverride === undefined ? (text.value || '').trim() : String(msgOverride);
      var pw = passOverride === undefined ? (pass.value || '') : String(passOverride);
      if (msgOverride !== undefined) { text.value = msg; pass.value = pw; }
      if (!msg) { info.textContent = 'Wpisz wiadomość.'; return; }
      if (pw.length < 6) { info.textContent = 'Hasło musi mieć co najmniej 6 znaków.'; return; }
      go.disabled = true;
      info.textContent = 'Szyfrowanie…';
      try {
        var blob = await encrypt(msg, pw);
        var id = Array.from(crypto.getRandomValues(new Uint8Array(3))).map(function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
        state.frames = splitFrames(blob, id);
        state.index = 0;
        info.textContent = 'Gotowe. Pokaż ten ekran drugiej osobie.';
        var show = function () {
          drawQR(canvas, state.frames[state.index]);
          counter.textContent = 'Kod ' + (state.index + 1) + ' z ' + state.frames.length + ' — pokazuj po kolei';
        };
        show();
        if (state.timer) clearInterval(state.timer);
        state.timer = setInterval(function () {
          state.index = (state.index + 1) % state.frames.length;
          show();
        }, 2500);
      } catch (e) {
        info.textContent = 'Błąd: ' + (e && e.message ? e.message : e);
      } finally {
        go.disabled = false;
      }
    };
    p.startSend = startSend;
    return p;
  }

  function receivePanel() {
    var p = panel('Odbierz kamerą (bez internetu)');
    var info = document.createElement('div');
    info.style.cssText = 'color:#93a4b8;font-size:.85rem';
    info.textContent = 'Skieruj kamerę na kody na ekranie drugiej osoby. Wpisz to samo hasło.';
    var video = document.createElement('video');
    video.autoplay = true; video.playsInline = true; video.muted = true;
    video.style.cssText = 'width:100%;max-width:420px;border-radius:12px;background:#000;align-self:center';
    var pass = document.createElement('input');
    pass.type = 'password';
    pass.placeholder = 'Hasło (to samo co u nadawcy)';
    pass.style.cssText = 'width:100%;background:#131a22;color:#e6edf5;border:1px solid #243040;border-radius:10px;padding:10px;font-size:.95rem';
    var start = document.createElement('button');
    start.textContent = 'Włącz kamerę';
    start.style.cssText = 'background:#1d4ed8;color:#dbeafe;border:none;border-radius:10px;padding:11px 16px;font-size:.95rem;font-weight:600';
    var result = document.createElement('div');
    result.style.cssText = 'white-space:pre-wrap;background:#0f151c;border:1px solid #243040;border-radius:10px;padding:12px;font-size:.95rem;min-height:40px';
    p.appendChild(info); p.appendChild(video); p.appendChild(pass); p.appendChild(start); p.appendChild(result);

    var seen = {};
    start.onclick = async function () { return startReceive(); };

    async function startReceive(passOverride) {
      if (passOverride !== undefined) pass.value = String(passOverride);
      start.disabled = true;
      try {
        state.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        video.srcObject = state.stream;
        await video.play();
        if (!window.jsQR && typeof jsQR === 'undefined') throw new Error('Brak dekodera QR');
        var decode = window.jsQR || jsQR;
        var canvas = document.createElement('canvas');
        var ctx = canvas.getContext('2d', { willReadFrequently: true });
        state.collecting = true; seen = {};
        var tick = function () {
          if (!state.collecting) return;
          if (video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0);
            var img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            var code = decode(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
            if (code && code.data) {
              var m = /^OLV1:([0-9a-f]{6}):(\d+)\/(\d+):/.exec(code.data);
              if (m) {
                seen[m[2] + '/' + m[3]] = code.data;
                var got = Object.keys(seen).length;
                info.textContent = 'Zebrane kody: ' + got + ' z ' + m[3];
                if (got === Number(m[3])) {
                  state.collecting = false;
                  (async function () {
                    try {
                      if (!pass.value) throw new Error('Wpisz hasło');
                      var blob = joinFrames(Object.keys(seen).map(function (k) { return seen[k]; }));
                      var text = await decrypt(blob, pass.value);
                      result.textContent = text;
                    } catch (e) {
                      result.textContent = 'Nie udało się odczytać: ' + (e && e.message ? e.message : e);
                      state.collecting = true;
                    }
                  })();
                }
              }
            }
          }
          state.raf = requestAnimationFrame(tick);
        };
        tick();
      } catch (e) {
        info.textContent = 'Kamera niedostępna: ' + (e && e.message ? e.message : e);
      } finally {
        start.disabled = false;
      }
    };
    p.startReceive = startReceive;
    return p;
  }


  /* --- kanał dźwiękowy: głośnik -> mikrofon (kilka metrów) --- */
  /* Jeden panel „Dźwięk”. Bez wyboru trybu: leci ultradźwięk 2× i jedna
   * kopia słyszalna (zapas na tanie głośniki). Nadawanie i nasłuch startują
   * same po naciśnięciu jednego przycisku; nasłuch sam rozpoznaje ramkę. */
  function soundPanel() {
    var p = panel('Dźwięk bez internetu');
    var info = document.createElement('div');
    info.style.cssText = 'color:#93a4b8;font-size:.85rem;line-height:1.35';
    info.textContent = 'Ten sam przycisk po obu stronach: jeden telefon nadaje, drugi słucha. Hasło musi być takie samo.';
    var text = document.createElement('textarea');
    text.rows = 2;
    text.placeholder = 'Wiadomość (do ~150 znaków) — wpisz tylko na telefonie, który wysyła';
    text.style.cssText = 'width:100%;background:#131a22;color:#e6edf5;border:1px solid #243040;border-radius:10px;padding:10px';
    var pass = document.createElement('input');
    pass.type = 'password'; pass.placeholder = 'Hasło (ustal ustnie, min. 6 znaków)';
    pass.style.cssText = 'width:100%;background:#131a22;color:#e6edf5;border:1px solid #243040;border-radius:10px;padding:10px';
    var go = document.createElement('button');
    go.textContent = 'Dźwięk';
    go.style.cssText = 'background:#7c2d12;color:#ffedd5;border:none;border-radius:12px;padding:14px 18px;font-weight:700;font-size:1rem;width:100%';
    var meter = document.createElement('div');
    meter.style.cssText = 'height:8px;background:#1f2a37;border-radius:4px;overflow:hidden';
    var fill = document.createElement('div');
    fill.style.cssText = 'height:100%;width:0%;background:#22c55e;transition:width .1s';
    meter.appendChild(fill);
    var status = document.createElement('div');
    status.style.cssText = 'color:#93a4b8;font-size:.85rem;min-height:36px;white-space:pre-wrap';
    var result = document.createElement('div');
    result.style.cssText = 'white-space:pre-wrap;background:#0f151c;border:1px solid #243040;border-radius:10px;padding:12px;min-height:40px;font-size:1rem';
    p.appendChild(info); p.appendChild(text); p.appendChild(pass); p.appendChild(go);
    p.appendChild(status); p.appendChild(meter); p.appendChild(result);

    var S = function () { return window.RISE_SOUND_XFER; };
    var listening = null, playing = null;

    function stopListening() {
      if (!listening) return;
      try { listening.stop(); } catch (e) {}
      listening = null;
    }
    function stopPlaying() {
      if (!playing) return;
      try { playing.stop(); } catch (e) {}
      playing = null;
    }

    function reset() {
      stopListening(); stopPlaying();
      fill.style.width = '0%';
      go.textContent = 'Dźwięk';
      go.style.background = '#7c2d12';
    }

    /* --- nadawanie --- */
    async function send(msg, password, opts) {
      opts = opts || {};
      if (!S()) { status.textContent = 'Brak modułu dźwiękowego.'; return; }
      var blob = await S().encrypt(opts.rawText ? msg : S().packMessage(msg, opts.hops || 0), password);
      if (blob.length > S().maxPayload) throw new Error('Wiadomość za długa (max ~' + (S().maxPayload - 20) + ' bajtów)');
      var plan = S().planTransmission(blob, opts);
      var ctx = new (window.AudioContext || window.webkitAudioContext)();
      try { if (ctx.state === 'suspended') await ctx.resume(); } catch (e) {}
      var totalSec = plan.reduce(function (a, s) { return a + s.pcm.length / S().SAMPLE_RATE; }, 0) + 0.8 * (plan.length - 1);
      status.textContent = opts.longRange
        ? 'Przekazuję dalej niskim tonem… (' + totalSec.toFixed(1) + ' s).'
        : 'Nadaję ultradźwiękiem + niskim tonem… (' + totalSec.toFixed(1) + ' s). Trzymaj telefony obok siebie, nie wyciszaj.';
      var stopped = false;
      playing = { stop: function () { stopped = true; try { ctx.close(); } catch (e) {} } };
      for (var i = 0; i < plan.length && !stopped; i++) {
        var pcm = plan[i].pcm;
        var buf = ctx.createBuffer(1, pcm.length, S().SAMPLE_RATE);
        if (buf.sampleRate !== S().SAMPLE_RATE) {
          var alt = S().resampleTo(pcm, S().SAMPLE_RATE, ctx.sampleRate);
          buf = ctx.createBuffer(1, alt.length, ctx.sampleRate);
          buf.copyToChannel(alt, 0);
        } else {
          buf.copyToChannel(pcm, 0);
        }
        var src = ctx.createBufferSource();
        var gain = ctx.createGain();
        gain.gain.value = 1.0;
        src.buffer = buf; src.connect(gain); gain.connect(ctx.destination);
        var done = new Promise(function (res) { src.onended = res; });
        src.start();
        await done;
        if (i < plan.length - 1 && !stopped) await new Promise(function (r) { setTimeout(r, 800); });
      }
      try { ctx.close(); } catch (e) {}
      playing = null;
      if (!stopped) status.textContent = 'Wysłane. Poproś o potwierdzenie na drugim telefonie.';
    }

    /* --- nasłuch: zbiera dźwięk i próbuje odczytać ramkę co 0,7 s --- */
    async function listen(password) {
      if (!S()) { status.textContent = 'Brak modułu dźwiękowego.'; return; }
      var ctx = new (window.AudioContext || window.webkitAudioContext)();
      try { if (ctx.state === 'suspended') await ctx.resume(); } catch (e) {}
      var stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }
      });
      var src = ctx.createMediaStreamSource(stream);
      var proc = ctx.createScriptProcessor(2048, 1, 1);
      var chunks = [], total = 0, handled = false;
      var rate = ctx.sampleRate;
      var lastTry = 0;
      var maxSamples = Math.round(rate * 24);

      function tryNow(force) {
        if (handled || total < rate * 0.5) return;
        var now = Date.now();
        if (!force && now - lastTry < 700) return;   // nie częściej niż ~1,4× na sekundę
        lastTry = now;
        var all = new Float32Array(total);
        var off = 0;
        for (var i = 0; i < chunks.length; i++) { all.set(chunks[i], off); off += chunks[i].length; }
        var got = S().decodeAny(all, rate);
        if (!got) return;
        handled = true;
        status.textContent = 'Odebrano sygnał. Odszyfrowuję…';
        S().decrypt(got.bytes, password).then(async function (plain) {
          var msg = S().unpackMessage(plain);
          result.textContent = msg.text;
          stopListening();
          // UWAGA: ten panel NIE przekazuje wiadomości dalej. Przekazywaniem
          // zajmuje się moduł OILTCS, który pilnuje identyfikatorów kopert.
          // Wcześniej oba robiły to samo i telefony odpowiadały sobie w kółko.
          status.textContent = 'Gotowe — wiadomość odebrana.';
        }).catch(function () {
          handled = false;
          result.textContent = '';
          status.textContent = 'Odebrano sygnał, ale hasło nie pasuje. Popraw hasło i czekaj dalej.';
        });
      }

      proc.onaudioprocess = function (ev) {
        var d = ev.inputBuffer.getChannelData(0);
        var energy = 0;
        for (var i = 0; i < d.length; i++) energy += d[i] * d[i];
        var rms = Math.sqrt(energy / d.length);
        fill.style.width = Math.min(100, Math.round(rms * 800)) + '%';
        // pomijamy ciszę, żeby nie rosła pamięć
        if (rms > 0.0005 || total > 0) {
          chunks.push(new Float32Array(d));
          total += d.length;
        }
        tryNow();
        if (total >= maxSamples) { chunks = []; total = 0; }
      };

      var mute = ctx.createGain();
      mute.gain.value = 0;           // nasłuch nie może grać na głośnik (sprzężenie)
      src.connect(proc); proc.connect(mute); mute.connect(ctx.destination);
      listening = {
        stop: function () {
          proc.onaudioprocess = null;
          try { proc.disconnect(); src.disconnect(); } catch (e) {}
          stream.getTracks().forEach(function (t) { t.stop(); });
          try { ctx.close(); } catch (e) {}
        }
      };
      status.textContent = 'Słucham… Trzymaj telefon 10–30 cm od głośnika nadającego, nie zasłaniaj mikrofonu.';
    }

    go.onclick = async function () {
      if (listening || playing) { reset(); status.textContent = 'Zatrzymane. Naciśnij „Dźwięk”, żeby zacząć od nowa.'; return; }
      var msg = (text.value || '').trim();
      var pw = (pass.value || '');
      if (pw.length < 6) { status.textContent = 'Wpisz hasło (min. 6 znaków) — takie samo na obu telefonach.'; pass.focus(); return; }
      try {
        if (msg) { await send(msg, pw); }
        else { await listen(pw); go.textContent = 'Stop'; go.style.background = '#7f1d1d'; }
      } catch (e) {
        reset();
        status.textContent = 'Błąd: ' + (e && e.message ? e.message : e);
      }
    };

    return p;
  }

  /* Panel „Sieć”: ile skoków i ile czasu trzeba na dystans, oraz jak dzielą się
   * nagrody. Bez obiecywania cudów — liczby z modelu opóźnień. */
  function meshPanel() {
    var p = panel('Sieć bez internetu — ile to potrwa');
    var R = function () { return window.RISE_MESH_RELAY; };
    var info = document.createElement('div');
    info.style.cssText = 'color:#93a4b8;font-size:.85rem;line-height:1.35';
    info.textContent = 'Wiadomość idzie od telefonu do telefonu. Każdy przystanek to zapis u jednego użytkownika i przekazanie dalej, gdy pojawi się kolejny telefon.';
    var dist = document.createElement('input');
    dist.type = 'number'; dist.value = '1000'; dist.min = '1';
    dist.placeholder = 'Odległość w metrach';
    dist.style.cssText = 'width:100%;background:#131a22;color:#e6edf5;border:1px solid #243040;border-radius:10px;padding:10px';
    var fee = document.createElement('input');
    fee.type = 'number'; fee.value = '10'; fee.min = '0';
    fee.placeholder = 'Opłata w Orbs';
    fee.style.cssText = 'width:100%;background:#131a22;color:#e6edf5;border:1px solid #243040;border-radius:10px;padding:10px';
    var out = document.createElement('div');
    out.style.cssText = 'white-space:pre-wrap;background:#0f151c;border:1px solid #243040;border-radius:10px;padding:12px;font-size:.9rem;line-height:1.45';
    p.appendChild(info); p.appendChild(dist); p.appendChild(fee); p.appendChild(out);

    function render() {
      if (!R()) { out.textContent = 'Brak modułu sieci.'; return; }
      var d = Number(dist.value) || 0;
      var lines = [];
      ['wifi', 'ble', 'sound'].forEach(function (c) {
        var e = R().estimate(d, c, 200);
        var label = c === 'wifi' ? 'Wi-Fi Direct' : (c === 'ble' ? 'Bluetooth' : 'dźwięk');
        lines.push(label + ' (' + R().CARRIERS[c].note + '): ' + e.hops + ' skoków, ' + R().formatDuration(e.totalSeconds));
      });
      var hops = R().estimate(d, 'ble', 200).hops;
      var rewards = R().splitReward(Number(fee.value) || 0, hops);
      lines.push('');
      if (rewards.length) {
        var sum = rewards.reduce(function (a, b) { return a + b; }, 0);
        lines.push('Nagrody: ' + hops + ' przekaźników po ' + rewards[0] + (rewards[0] !== rewards[rewards.length - 1] ? '–' + rewards[rewards.length - 1] : '') + ' Orbs, suma ' + sum + ' = opłata nadawcy (nigdy więcej).');
      } else {
        lines.push('Nagrody: brak opłaty — przekaźnicy nie dostają nic.');
      }
      lines.push('');
      lines.push('Warunek: po drodze musi stać telefon z włączoną aplikacją. Bez telefonów pomiędzy nadawcą a odbiorcą nie ma czego przekazywać.');
      out.textContent = lines.join('\n');
    }
    dist.oninput = render; fee.oninput = render;
    render();
    return p;
  }

  /* Połączenie głosowe — tylko dźwięk, bez wideo (wideo zjada pasmo i baterię).
   * Dwa tryby:
   *  - przez internet (WebRTC, STUN/TURN) — działa na dowolną odległość, ale
   *    wymaga sieci, choćby chwilowo do wymiany ofert;
   *  - offline: telefon nadaje mowę tonami z tarczy częstotliwości, drugi
   *    odbiera i odtwarza. Zasięg metrów, jakość mikrofonowa (~3 kHz),
   *    opóźnienie ~1 s. To rozmowa „na jednym oddechu”, nie swobodna rozmowa. */
  function voicePanel() {
    var p = panel('Połączenie głosowe (bez wideo)');
    var info = document.createElement('div');
    info.style.cssText = 'color:#93a4b8;font-size:.85rem;line-height:1.35';
    info.textContent = 'Tylko głos — wideo obciąża łącze i baterię, więc go nie ma. Wybierz tryb.';
    var out = document.createElement('div');
    out.style.cssText = 'white-space:pre-wrap;background:#0f151c;border:1px solid #243040;border-radius:10px;padding:12px;min-height:60px;font-size:.9rem';

    /* --- tryb online: WebRTC --- */
    var tabOnline = document.createElement('button');
    tabOnline.textContent = 'Przez internet (dowolna odległość)';
    tabOnline.style.cssText = 'width:100%;background:#1d4ed8;color:#dbeafe;border:none;border-radius:10px;padding:12px;font-weight:600';
    var tabOffline = document.createElement('button');
    tabOffline.textContent = 'Bez internetu (kilka metrów)';
    tabOffline.style.cssText = 'width:100%;background:#7c2d12;color:#ffedd5;border:none;border-radius:10px;padding:12px;font-weight:600';
    var box = document.createElement('div');
    box.style.cssText = 'display:flex;flex-direction:column;gap:10px';
    p.appendChild(info); p.appendChild(tabOnline); p.appendChild(box);
    p.appendChild(tabOffline); p.appendChild(out);

    function clearBox() {
      for (var i = 0; i < box.children.length; i++) {
        // nie zatrzymujemy strumieni przy samej zmianie zakładki — robi to onPanelClose
      }
      box.innerHTML = '';
    }

    function input(ph, type) {
      var el = document.createElement('input');
      el.type = type || 'text'; el.placeholder = ph;
      el.style.cssText = 'width:100%;background:#131a22;color:#e6edf5;border:1px solid #243040;border-radius:10px;padding:10px;font-size:.85rem';
      return el;
    }
    function button(label, bg) {
      var b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = 'background:' + bg + ';color:#fff;border:none;border-radius:10px;padding:11px;font-weight:600';
      return b;
    }

    var pc = null, localStream = null;

    function stopCall() {
      if (pc) { try { pc.close(); } catch (e) {} pc = null; }
      if (localStream) { localStream.getTracks().forEach(function (t) { t.stop(); }); localStream = null; }
    }
    onPanelClose(stopCall);

    async function makePeer() {
      localStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false
      });
      pc = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' }
        ]
      });
      localStream.getTracks().forEach(function (t) { pc.addTrack(t, localStream); });
      pc.ontrack = function (ev) {
        var audio = document.createElement('audio');
        audio.autoplay = true;
        audio.srcObject = ev.streams[0];
        document.body.appendChild(audio);
        out.textContent = 'Połączono — rozmawiasz.';
      };
      pc.onconnectionstatechange = function () {
        if (!pc) return;
        if (pc.connectionState === 'failed') out.textContent = 'Połączenie nie udało się (za restrykcyjna sieć — potrzebny TURN).';
        else out.textContent = 'Stan połączenia: ' + pc.connectionState;
      };
      return pc;
    }

    function renderOnline() {
      clearBox();
      var a = document.createElement('div');
      a.style.cssText = 'color:#93a4b8;font-size:.8rem';
      a.textContent = '1. Jeden telefon naciska „Utwórz zaproszenie” i wysyła drugiemu długi tekst (SMS-em, mailem — cokolwiek). 2. Drugi wkleja go, naciska „Dołącz” i odsyła odpowiedź. 3. Pierwszy wkleja odpowiedź i łączy.';
      var offer = document.createElement('textarea'); offer.rows = 3; offer.placeholder = 'Zaproszenie (kod oferty)';
      offer.style.cssText = 'width:100%;background:#131a22;color:#e6edf5;border:1px solid #243040;border-radius:10px;padding:10px;font-size:.75rem';
      var answer = document.createElement('textarea'); answer.rows = 3; answer.placeholder = 'Odpowiedź drugiej strony';
      answer.style.cssText = offer.style.cssText;
      var bMake = button('Utwórz zaproszenie', '#1d4ed8');
      var bJoin = button('Dołącz (mam zaproszenie)', '#0f766e');
      var bFinish = button('Połącz (mam odpowiedź)', '#7c3aed');
      var bStop = button('Zakończ', '#7f1d1d');

      bMake.onclick = async function () {
        try {
          stopCall();
          var peer = await makePeer();
          var off = await peer.createOffer();
          await peer.setLocalDescription(off);
          await new Promise(function (r) { setTimeout(r, 1200); }); // zbieranie ICE
          offer.value = JSON.stringify(peer.localDescription);
          out.textContent = 'Zaproszenie gotowe — wyślij je drugiej osobie.';
        } catch (e) { out.textContent = 'Błąd: ' + (e && e.message ? e.message : e); }
      };
      bJoin.onclick = async function () {
        try {
          stopCall();
          var peer = await makePeer();
          await peer.setRemoteDescription(JSON.parse(offer.value));
          var ans = await peer.createAnswer();
          await peer.setLocalDescription(ans);
          await new Promise(function (r) { setTimeout(r, 1200); });
          answer.value = JSON.stringify(peer.localDescription);
          out.textContent = 'Odpowiedź gotowa — odeślij ją. Gdy druga strona ją wklei, połączenie ruszy.';
        } catch (e) { out.textContent = 'Błąd: ' + (e && e.message ? e.message : e); }
      };
      bFinish.onclick = async function () {
        try {
          if (!pc) { out.textContent = 'Najpierw utwórz zaproszenie.'; return; }
          await pc.setRemoteDescription(JSON.parse(answer.value));
          out.textContent = 'Łączę…';
        } catch (e) { out.textContent = 'Błąd: ' + (e && e.message ? e.message : e); }
      };
      bStop.onclick = function () { stopCall(); out.textContent = 'Zakończone.'; };
      [a, bMake, offer, bJoin, answer, bFinish, bStop].forEach(function (el) { box.appendChild(el); });
      out.textContent = 'Tryb online: rozmowa przez internet, bez wideo.';
    }

    /* --- tryb offline: uczciwa arytmetyka zamiast obietnic --- */
    function renderOffline() {
      clearBox();
      var info2 = document.createElement('div');
      info2.style.cssText = 'color:#93a4b8;font-size:.82rem;line-height:1.45';
      info2.textContent = 'Bez internetu kanał dźwiękowy przenosi około 12 bajtów na sekundę. Sekunda mowy po najmocniejszej kompresji to około 2 kB, czyli ponad 2 minuty nadawania na każdą sekundę mowy. Rozmowa offline w tym kanale jest więc niemożliwa — nie przez brak funkcji, tylko przez przepustowość.';
      var calka = document.createElement('div');
      calka.style.cssText = 'background:#0f151c;border:1px solid #243040;border-radius:10px;padding:12px;font-size:.85rem;line-height:1.5;white-space:pre-wrap';
      var secs = document.createElement('input');
      secs.type = 'number'; secs.value = '1'; secs.min = '1';
      secs.style.cssText = 'width:100%;background:#131a22;color:#e6edf5;border:1px solid #243040;border-radius:10px;padding:10px';
      var btn = button('Policz', '#7c2d12');
      function count() {
        var s2 = Math.max(1, Number(secs.value) || 1);
        var bytes = Math.round(s2 * 2000);          // 8 kHz, 4 bity na próbkę
        var transmit = bytes / 12.5;                 // 100 bit/s kanału
        calka.textContent = s2 + ' s mowy = ok. ' + bytes + ' bajtów\n' +
          'nadawanie: ' + (transmit < 120 ? Math.round(transmit) + ' s' : (transmit / 60).toFixed(1) + ' min') + '\n' +
          'to ' + Math.round(transmit / s2) + '× dłużej niż sama mowa';
      }
      btn.onclick = count; count();
      var info3 = document.createElement('div');
      info3.style.cssText = 'color:#93a4b8;font-size:.82rem;line-height:1.45';
      info3.textContent = 'Dlatego bez internetu wysyłamy tekst (natychmiast, ~150 znaków) albo kod QR. Głos jest dostępny w trybie „Przez internet”.';
      [info2, secs, btn, calka, info3].forEach(function (el) { box.appendChild(el); });
      out.textContent = 'Tryb offline: tekst i kod QR. Głos offline się nie mieści.';
    }

    tabOnline.onclick = renderOnline;
    tabOffline.onclick = renderOffline;
    renderOnline();
    return p;
  }

  function soundSendPanel() { return soundPanel(); }
  function soundReceivePanel() { return soundPanel(); }

  /* Bez paska i bez przycisków: wszystko startuje samo z czatu.
   * Funkcje są wystawione w API i wywoływane przez moduł OILTCS:
   *  - QR wysyła się sam, gdy wiadomość nie mieści się w kanale dźwiękowym,
   *  - QR odbiera się sam, gdy druga strona pokaże kod,
   *  - połączenie głosowe startuje samo, gdy rozmówca o to poprosi. */

  /* --- automatyczne zestawianie połączenia głosowego ---
   * Dane połączenia (SDP) lecą tonami, więc nie trzeba nic wklejać.
   * Działa też bez internetu, jeśli oba telefony są w tej samej sieci Wi-Fi. */
  var callState = { pc: null, stream: null, role: null, ringing: false };

  function callKey() {
    return (window.RISE_AUTO_OILTCS && window.RISE_AUTO_OILTCS.currentKey && window.RISE_AUTO_OILTCS.currentKey()) || null;
  }

  async function transmitTones(blob) {
    var S = window.RISE_SOUND_XFER;
    var pcm = S.encodeShield(blob);
    var ctx = new (window.AudioContext || window.webkitAudioContext)();
    try { if (ctx.state === 'suspended') await ctx.resume(); } catch (e) {}
    var buf, src;
    if (Math.abs(ctx.sampleRate - S.SAMPLE_RATE) < 1) {
      buf = ctx.createBuffer(1, pcm.length, S.SAMPLE_RATE); buf.copyToChannel(pcm, 0);
    } else {
      var alt = S.resampleTo(pcm, S.SAMPLE_RATE, ctx.sampleRate);
      buf = ctx.createBuffer(1, alt.length, ctx.sampleRate); buf.copyToChannel(alt, 0);
    }
    src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination);
    await new Promise(function (r) { src.onended = r; src.start(); });
    try { ctx.close(); } catch (e) {}
  }

  function ringBurst(times) {
    // krótki dzwonek bez plików: dwa tony
    try {
      var ctx = new (window.AudioContext || window.webkitAudioContext)();
      var t0 = ctx.currentTime;
      for (var i = 0; i < (times || 3); i++) {
        [880, 1180].forEach(function (f, k) {
          var o = ctx.createOscillator(), g = ctx.createGain();
          o.frequency.value = f;
          g.gain.setValueAtTime(0.0001, t0 + i * 0.5 + k * 0.18);
          g.gain.exponentialRampToValueAtTime(0.12, t0 + i * 0.5 + k * 0.18 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.5 + k * 0.18 + 0.16);
          o.connect(g); g.connect(ctx.destination);
          o.start(t0 + i * 0.5 + k * 0.18); o.stop(t0 + i * 0.5 + k * 0.18 + 0.18);
        });
      }
      setTimeout(function () { try { ctx.close(); } catch (e) {} }, (times || 3) * 500 + 600);
    } catch (e) {}
  }

  async function makeCallPeer() {
    if (callState.pc) { try { callState.pc.close(); } catch (e) {} }
    if (callState.stream) { callState.stream.getTracks().forEach(function (t) { t.stop(); }); }
    callState.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false
    });
    callState.pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    });
    callState.stream.getTracks().forEach(function (t) { callState.pc.addTrack(t, callState.stream); });
    callState.pc.ontrack = function (ev) {
      var audio = document.createElement('audio');
      audio.autoplay = true; audio.srcObject = ev.streams[0];
      audio.style.display = 'none';
      document.body.appendChild(audio);
    };
    return callState.pc;
  }

  /* Zadzwoń: oferta leci tonami, odpowiedź wraca tonami — bez wklejania. */
  async function autoCall(peerId) {
    var S = window.RISE_SOUND_XFER, C = window.RISE_CALL_SIGNAL;
    var key = callKey();
    if (!S || !C) throw new Error('brak modułów');
    if (!key) throw new Error('najpierw wyślij albo odbierz wiadomość od tej osoby');
    var pc = await makeCallPeer();
    var offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await new Promise(function (r) { setTimeout(r, 1500); });
    var compact = C.compactSdp(pc.localDescription.sdp);
    var payload = { t: 'call-offer', from: 'me', to: peerId || null, sdp: compact };
    var blob = await S.encrypt(S.packMessage(JSON.stringify(payload), 0), key);
    if (blob.length > S.maxPayload) throw new Error('dane połączenia nie mieszczą się w tonach');
    callState.role = 'caller';
    await transmitTones(blob);
    return { ok: true, seconds: (S.encodeShield(blob).length / S.SAMPLE_RATE) };
  }

  /* Odebranie połączenia: odpowiedź leci tonami do dzwoniącego. */
  async function acceptCall(signal) {
    var S = window.RISE_SOUND_XFER, C = window.RISE_CALL_SIGNAL;
    var key = callKey();
    if (!S || !C || !key) return false;
    ringBurst(2);
    var pc = await makeCallPeer();
    await pc.setRemoteDescription({ type: 'offer', sdp: C.expandSdp(signal.sdp, false) });
    var answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await new Promise(function (r) { setTimeout(r, 1500); });
    var compact = C.compactSdp(pc.localDescription.sdp);
    var blob = await S.encrypt(S.packMessage(JSON.stringify({ t: 'call-answer', sdp: compact }), 0), key);
    callState.role = 'callee';
    await transmitTones(blob);
    return true;
  }

  /* Dzwoniący odbiera odpowiedź tonami i zestawia rozmowę. */
  async function applyCallAnswer(signal) {
    var C = window.RISE_CALL_SIGNAL;
    if (!callState.pc || !C) return false;
    await callState.pc.setRemoteDescription({ type: 'answer', sdp: C.expandSdp(signal.sdp, true) });
    return true;
  }

  function endCall() {
    if (callState.pc) { try { callState.pc.close(); } catch (e) {} callState.pc = null; }
    if (callState.stream) { callState.stream.getTracks().forEach(function (t) { t.stop(); }); callState.stream = null; }
    callState.role = null;
  }
  onPanelClose(endCall);

  function attach() { /* celowo puste — brak paska na ekranie */ }

  /* Wywoływane z modułu OILTCS (bez udziału użytkownika). */
  function showQRFor(text, pass) {
    var p = sendPanel();
    if (p.startSend) p.startSend(text, pass);
    return p;
  }

  function receiveQRNow() {
    var p = receivePanel();
    if (p.startReceive) p.startReceive();
    return p;
  }

  function voiceNow() { return voicePanel(); }

  window.RISE_VISUAL_XFER = {
    attach: attach,
    voice: voicePanel,
    voiceNow: voiceNow,
    mesh: meshPanel,
    sound: soundPanel,
    showQRFor: showQRFor,
    autoCall: autoCall,
    acceptCall: acceptCall,
    applyCallAnswer: applyCallAnswer,
    endCall: endCall,
    receiveQRNow: receiveQRNow,
    encrypt: encrypt,
    decrypt: decrypt,
    splitFrames: splitFrames,
    joinFrames: joinFrames
  };

  var boot = function () {
    if (!document.body) { setTimeout(boot, 100); return; }
    attach(document.body);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
