/* Rises — przekaz dźwiękiem (głośnik → mikrofon), bez internetu i bez radia.
 *
 * Modulacja: 4-FSK. Ramka: preambuła, długość, dane, CRC-16. Dane szyfrowane
 * AES-GCM kluczem z hasła (PBKDF2, 200 tys. iteracji).
 *
 * WERSJA 2 — naprawia dwa błędy, które uniemożliwiały odbiór na prawdziwym
 * telefonie:
 *   1. dekoder zakładał 48 kHz, a mikrofon telefonu nagrywa zwykle 44,1 kHz →
 *      dodano resampling wejścia do 48 kHz,
 *   2. dekoder wymagał idealnego wyrównania ramki → dodano szukanie
 *      preambuły z dokładnością do próbki oraz śledzenie zegara symboli
 *      (timing recovery), które kompensuje też różnicę zegarów obu urządzeń.
 *
 * OGRANICZENIA: zasięg rzędu kilku metrów w ciszy, podatność na hałas i echo,
 * brak potwierdzenia dostarczenia, brak korekcji błędów poza CRC (błędna ramka
 * jest odrzucana w całości). To nie jest łącze radiowe i nie działa na kilometr.
 */
(function (root) {
  var PROFILES = {
    // domyślny: ultradźwięki, tony szeroko rozstawione, głośno i wyraźnie
    ultra: { tones: [15500, 16500, 17500, 18500], symbolHz: 50, gain: 0.95 },
    // zapas: słyszalny, gdy głośnik telefonu nie przenosi ultradźwięków
    audible: { tones: [1200, 1700, 2200, 2700], symbolHz: 50, gain: 0.75 },
    // zasięgowy: niskie tony, tłumione w powietrzu znacznie słabiej niż
    // ultradźwięki i mniej wrażliwe na zasłonięcie głośnika dłonią
    far: { tones: [600, 1000, 1400, 1800], symbolHz: 40, gain: 0.95 },
    // „tarcza”: cztery niezależne pasma. Każde państwo telefonów głuchnie na
    // innym paśmie — wysyłamy to samo wszędzie i odbieramy tam, gdzie słychać.
    band1: { tones: [700, 1100, 1500, 1900], symbolHz: 40, gain: 0.30 },
    band2: { tones: [2200, 2600, 3000, 3400], symbolHz: 40, gain: 0.30 },
    band3: { tones: [6000, 6600, 7200, 7800], symbolHz: 40, gain: 0.28 },
    band4: { tones: [15500, 16500, 17500, 18500], symbolHz: 40, gain: 0.28 }
  };
  var DEFAULT_PROFILE = 'ultra';
  var SAMPLE_RATE = 48000;
  var PREAMBLE = [3, 0, 3, 0, 3, 0, 1, 2];  // wzorzec synchronizacji
  var LEAD_SYMBOLS = 12;        // cisza na początku
  var MAX_PAYLOAD = 512;

  function crc16(bytes, start, end) {
    var crc = 0xffff;
    for (var i = start; i < end; i++) {
      crc ^= bytes[i] << 8;
      for (var b = 0; b < 8; b++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
    return crc & 0xffff;
  }

  function bitsPerSymbol(tones) { return Math.round(Math.log(tones.length) / Math.LN2); }

  function bytesToSymbols(bytes, tones) {
    var bits = bitsPerSymbol(tones);
    var mask = tones.length - 1;
    var out = [];
    for (var i = 0; i < bytes.length; i++) {
      for (var b = 8 - bits; b >= 0; b -= bits) out.push((bytes[i] >> b) & mask);
    }
    return out;
  }

  function symbolsToBytes(symbols, tones) {
    var bits = bitsPerSymbol(tones);
    var out = [];
    var acc = 0, have = 0;
    for (var i = 0; i < symbols.length; i++) {
      if (symbols[i] < 0 || symbols[i] >= tones.length) throw new Error('zły symbol');
      acc = (acc << bits) | symbols[i];
      have += bits;
      if (have >= 8) { out.push((acc >> (have - 8)) & 0xff); have -= 8; }
    }
    return out;
  }

  var SHIELD_BANDS = ['band1', 'band2', 'band3', 'band4'];

  /* Tarcza: ten sam ładunek we wszystkich pasmach jednocześnie, złożony w jeden
   * sygnał. Odbiornik wybiera pasmo, w którym ramka przechodzi CRC. */
  function encodeShield(bytes) {
    var parts = SHIELD_BANDS.map(function (b) { return encodeBytes(bytes, b); });
    var len = 0;
    for (var i = 0; i < parts.length; i++) len = Math.max(len, parts[i].length);
    var out = new Float32Array(len);
    for (var q = 0; q < parts.length; q++) {
      var pcm = parts[q];
      for (var k = 0; k < pcm.length; k++) out[k] += pcm[k];
    }
    // zabezpieczenie przed przesterowaniem
    var peak = 0;
    for (var m = 0; m < out.length; m++) if (Math.abs(out[m]) > peak) peak = Math.abs(out[m]);
    if (peak > 0.97) for (var n = 0; n < out.length; n++) out[n] *= 0.97 / peak;
    return out;
  }

  /* Bajty -> próbki PCM (Float32, mono). */
  function encodeBytes(bytes, profileName) {
    var prof = PROFILES[profileName || DEFAULT_PROFILE];
    if (!prof) throw new Error('nieznany profil');
    if (!bytes || bytes.length === 0 || bytes.length > MAX_PAYLOAD) throw new Error('zła długość');
    var frame = new Uint8Array(2 + bytes.length + 2);
    frame[0] = (bytes.length >> 8) & 0xff;
    frame[1] = bytes.length & 0xff;
    frame.set(bytes, 2);
    var crc = crc16(frame, 2, 2 + bytes.length);
    frame[2 + bytes.length] = (crc >> 8) & 0xff;
    frame[3 + bytes.length] = crc & 0xff;

    var symbols = PREAMBLE.concat(bytesToSymbols(frame, prof.tones));
    var perSymbol = Math.round(SAMPLE_RATE / prof.symbolHz);
    var samples = new Float32Array(perSymbol * (symbols.length + LEAD_SYMBOLS));
    var gain = prof.gain === undefined ? 0.8 : prof.gain;
    for (var s = 0; s < symbols.length; s++) {
      var f = prof.tones[symbols[s]];
      for (var n = 0; n < perSymbol; n++) {
        var idx = (s + LEAD_SYMBOLS) * perSymbol + n;
        // łagodna obwiednia na brzegach symbolu ogranicza trzaski i echo
        var env = Math.min(1, n / 96, (perSymbol - n) / 96);
        samples[idx] = gain * env * Math.sin((2 * Math.PI * f * n) / SAMPLE_RATE);
      }
    }
    return samples;
  }

  /* --- warstwa sygnałowa --- */

  function resampleTo48k(input, sampleRate) {
    if (!sampleRate || Math.abs(sampleRate - SAMPLE_RATE) < 1) return input;
    var ratio = SAMPLE_RATE / sampleRate;
    var outLen = Math.floor(input.length * ratio);
    var out = new Float32Array(outLen);
    for (var i = 0; i < outLen; i++) {
      var p = i / ratio;
      var i0 = Math.floor(p);
      var f = p - i0;
      var a = input[i0] || 0;
      var b = input[i0 + 1] === undefined ? a : input[i0 + 1];
      out[i] = a * (1 - f) + b * f;
    }
    return out;
  }

  /* Energia pojedynczego tonu (Goertzel) w oknie. */
  function tonePower(buf, start, len, freq) {
    var w = (2 * Math.PI * freq) / SAMPLE_RATE;
    var coeff = 2 * Math.cos(w);
    var s0 = 0, s1 = 0, s2 = 0;
    for (var i = 0; i < len; i++) {
      var v = buf[start + i];
      if (v === undefined) v = 0;
      s0 = v + coeff * s1 - s2;
      s2 = s1; s1 = s0;
    }
    return s1 * s1 + s2 * s2 - coeff * s1 * s2;
  }

  /* Który ton góruje w oknie [start, start+len). Zwraca {sym, margin}. */
  function bestTone(buf, start, len, tones) {
    var best = -1, bestP = 0, secondP = 0;
    for (var t = 0; t < tones.length; t++) {
      var p = tonePower(buf, start, len, tones[t]);
      if (p > bestP) { secondP = bestP; bestP = p; best = t; }
      else if (p > secondP) secondP = p;
    }
    if (bestP <= 0) return { sym: -1, margin: 0 };
    return { sym: best, margin: bestP / (secondP + 1e-9) };
  }

  /* Dopasowanie preambuły w punkcie start z dokładnością do próbki.
   * Zwraca wynik (liczba trafionych symboli) i przesunięcie fazy. */
  function matchPreamble(buf, start, perSymbol, tones) {
    var edge = Math.round(perSymbol * 0.12);
    var win = perSymbol - 2 * edge;
    var hit = 0, margin = 0;
    for (var k = 0; k < PREAMBLE.length; k++) {
      var at = start + k * perSymbol + edge;
      if (at < 0 || at + win > buf.length) return { hit: hit, ok: false };
      var r = bestTone(buf, at, win, tones);
      if (r.sym === PREAMBLE[k]) { hit++; margin += Math.min(r.margin, 8); }
    }
    return { hit: hit, ok: hit >= PREAMBLE.length, slack: margin / 8 };
  }

  /* Odczyt zadanej liczby symboli od pozycji `pos` z odzyskiwaniem zegara.
   * Pozycja jest zmiennoprzecinkowa, a okno pomiarowe pomija brzegi symbolu,
   * żeby sąsiednie tony nie „przeciekały” przy skokach fazy. */
  function readSymbols(buf, pos, per, tones, count) {
    var edge = Math.round(per * 0.12);
    var win = per - 2 * edge;
    var syms = [];
    var p = pos;
    var track = 0;   // wolno zmieniająca się korekta fazy (max ±1/8 symbolu)
    for (var i = 0; i < count; i++) {
      var pick = null;
      for (var ph = -per / 8; ph <= per / 8 + 0.01; ph += per / 16) {
        var at = Math.round(p + ph);
        if (at < 0 || at + per > buf.length) continue;
        // ostatni symbol nieraz nie ma pełnego ogona — bierzemy tyle, ile jest
        var len = Math.min(win, buf.length - (at + edge));
        if (len < win * 0.6) continue;
        var r = bestTone(buf, at + edge, len, tones);
        if (r.sym < 0) continue;
        if (!pick || r.margin > pick.margin) pick = { sym: r.sym, margin: r.margin, off: ph };
      }
      if (!pick) break;
      syms.push(pick.sym);
      track = track * 0.7 + pick.off * 0.3;
      if (track > per / 8) track = per / 8;
      if (track < -per / 8) track = -per / 8;
      p = p + per + track;
    }
    return syms;
  }

  /* Próbki -> bajty. Zwraca null, gdy nie ma poprawnej ramki. */
  function decodeBytes(samples, profileName, sampleRate) {
    var prof = PROFILES[profileName || DEFAULT_PROFILE];
    if (!prof) return null;
    var buf = resampleTo48k(samples, sampleRate);
    var per = Math.round(SAMPLE_RATE / prof.symbolHz);
    var tones = prof.tones;
    var bits = bitsPerSymbol(tones);
    var total = Math.floor(buf.length / per);
    if (total < PREAMBLE.length + 8) return null;

    /* 1. Zgrubne szukanie preambuły co pół symbolu, bez progu pewności —
     *    w hałasie próg pewności gubił ramki, więc liczy się tylko zgodność
     *    tonów na ośmiu symbolach preambuły. */
    var edge0 = Math.round(per * 0.12);
    var win0 = per - 2 * edge0;
    var coarse = [];
    for (var s0 = 0; s0 + PREAMBLE.length * per <= buf.length; s0 += Math.round(per / 2)) {
      var hit0 = 0;
      for (var k0 = 0; k0 < PREAMBLE.length; k0++) {
        var at0 = s0 + k0 * per + edge0;
        if (at0 + win0 > buf.length) break;
        var r0 = bestTone(buf, at0, win0, tones);
        if (r0.sym === PREAMBLE[k0]) hit0++;
      }
      if (hit0 >= PREAMBLE.length - 1) coarse.push(s0);
    }
    if (!coarse.length) return null;

    /* 2. Doprecyzowanie startu co 1/16 symbolu — ramka w nagraniu zaczyna się
     *    w dowolnym miejscu, więc musi być tolerancja na ułamek symbolu. */
    var starts = [];
    for (var c = 0; c < coarse.length && starts.length < 40; c++) {
      for (var d = -per / 2; d <= per / 2; d += per / 16) {
        var st = Math.round(coarse[c] + d);
        if (st < 0 || st + PREAMBLE.length * per > buf.length) continue;
        var m = matchPreamble(buf, st, per, tones);
        if (m.ok) starts.push({ at: st + PREAMBLE.length * per, score: m.hit * 10 + (m.slack || 0) });
      }
    }
    if (!starts.length) return null;
    starts.sort(function (a, b) { return b.score - a.score; });

    /* 3. Czytaj dokładnie tyle symboli, ile wynika z nagłówka długości. */
    for (var q = 0; q < Math.min(starts.length, 3); q++) {
      var head = readSymbols(buf, starts[q].at, per, tones, 16);
      if (head.length < 16) continue;
      var headBytes;
      try { headBytes = symbolsToBytes(head, tones); } catch (e) { continue; }
      if (headBytes.length < 2) continue;
      var length = (headBytes[0] << 8) | headBytes[1];
      if (!length || length > MAX_PAYLOAD) continue;
      var need = Math.ceil(((2 + length + 2) * 8) / bits);
      var syms = readSymbols(buf, starts[q].at, per, tones, need);
      if (syms.length < need) continue;
      var bytes;
      try { bytes = symbolsToBytes(syms, tones); } catch (e) { continue; }
      if (bytes.length < 3 + length) continue;
      var want = (bytes[2 + length] << 8) | bytes[3 + length];
      if (crc16(bytes, 2, 2 + length) !== want) continue;
      return new Uint8Array(bytes.slice(2, 2 + length));
    }
    return null;
  }

  /* Próbuje wszystkich profili; zwraca {bytes, profile} albo null. */
  function decodeAny(samples, sampleRate) {
    var order = ['ultra', 'far', 'audible', 'band1', 'band2', 'band3', 'band4'];
    for (var i = 0; i < order.length; i++) {
      var got = decodeBytes(samples, order[i], sampleRate);
      if (got) return { bytes: got, profile: order[i] };
    }
    return null;
  }

  /* Plan transmisji: ultradźwięki 2×, potem jedna kopia słyszalna, żeby
   * dotarło także na telefonach ze słabym głośnikiem. Bez żadnego menu. */
  function planTransmission(bytes, opts) {
    opts = opts || {};
    if (opts.longRange) {
      // tryb przekaźnika: tylko zasięgowy profil, żeby nie tracić czasu
      return [{ profile: 'far', pcm: encodeBytes(bytes, 'far') }];
    }
    return [{ profile: 'shield', pcm: encodeShield(bytes) }];
  }

  /* --- szyfrowanie (jak w kanale QR) --- */
  async function deriveKey(pass, salt) {
    var base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: salt, iterations: 200000, hash: 'SHA-256' },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encrypt(text, pass) {
    var salt = crypto.getRandomValues(new Uint8Array(8));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    var key = await deriveKey(pass, salt);
    var ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(text)));
    var out = new Uint8Array(8 + 12 + ct.length);
    out.set(salt, 0); out.set(iv, 8); out.set(ct, 20);
    return out;
  }

  async function decrypt(blob, pass) {
    if (blob.length < 24) throw new Error('za krótkie dane');
    var key = await deriveKey(pass, blob.slice(0, 8));
    var plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: blob.slice(8, 20) }, key, blob.slice(20));
    return new TextDecoder().decode(plain);
  }

  /* Zmiana częstotliwości próbkowania (potrzebna, gdy przeglądarka gra
   * w 44,1 kHz, a modulacja jest liczona dla 48 kHz). */
  function resampleTo(input, from, to) {
    if (Math.abs(from - to) < 1) return input;
    var ratio = to / from;
    var outLen = Math.floor(input.length * ratio);
    var out = new Float32Array(outLen);
    for (var i = 0; i < outLen; i++) {
      var p = i / ratio;
      var i0 = Math.floor(p);
      var f = p - i0;
      var a = input[i0] || 0;
      var b = input[i0 + 1] === undefined ? a : input[i0 + 1];
      out[i] = a * (1 - f) + b * f;
    }
    return out;
  }

  /* Koperta w treści: licznik skoków pozwala przekaźnikom wiedzieć, ile razy
   * wiadomość była już przekazywana. Zwykły tekst nadal jest obsługiwany. */
  function packMessage(text, hops) {
    return JSON.stringify({ r: 1, h: hops || 0, b: String(text) });
  }

  function unpackMessage(plain) {
    try {
      var o = JSON.parse(plain);
      if (o && o.r === 1 && typeof o.b === 'string') return { text: o.b, hops: o.h || 0, packaged: true };
    } catch (e) {}
    return { text: plain, hops: 0, packaged: false };
  }

  var api = {
    encodeBytes: encodeBytes,
    encodeShield: encodeShield,
    SHIELD_BANDS: SHIELD_BANDS,
    packMessage: packMessage,
    unpackMessage: unpackMessage,
    resampleTo: resampleTo,
    decodeBytes: decodeBytes,
    decodeAny: decodeAny,
    planTransmission: planTransmission,
    encrypt: encrypt,
    decrypt: decrypt,
    PROFILES: PROFILES,
    DEFAULT_PROFILE: DEFAULT_PROFILE,
    SAMPLE_RATE: SAMPLE_RATE,
    maxPayload: MAX_PAYLOAD
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RISE_SOUND_XFER = api;
})(typeof window !== 'undefined' ? window : globalThis);
