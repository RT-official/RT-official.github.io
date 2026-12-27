/* Rises — zestawianie połączenia głosowego bez wklejania tekstów.
 *
 * Problem: WebRTC potrzebuje wymiany oferty i odpowiedzi (SDP). Bez serwera
 * sygnalizacji nie ma jak jej przekazać. Rozwiązanie: te dane lecą tonami
 * (tarcza częstotliwości), a sama rozmowa idzie potem przez sieć lokalną.
 *
 * To działa nawet BEZ INTERNETU, gdy oba telefony są w tej samej sieci Wi-Fi
 * (router bez dostępu do świata): dźwięk przenosi ofertę, a głos idzie
 * bezpośrednio po sieci lokalnej.
 *
 * SDP jest przycinane do tego, co naprawdę potrzebne (ufrag, pwd, fingerprint,
 * kandydaci), więc mieści się w jednej ramce dźwiękowej.
 */
(function (root) {
  var MAGIC = 'RSIG1';

  /* Wyciąga z SDP tylko to, co konieczne. */
  function compactSdp(sdp) {
    var out = { u: '', p: '', f: '', s: 'actpass', m: '0', c: [] };
    var lines = String(sdp).split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (line.indexOf('a=ice-ufrag:') === 0) out.u = line.slice(12);
      else if (line.indexOf('a=ice-pwd:') === 0) out.p = line.slice(10);
      else if (line.indexOf('a=fingerprint:') === 0) out.f = line.slice(14);
      else if (line.indexOf('a=setup:') === 0) out.s = line.slice(8);
      else if (line.indexOf('a=mid:') === 0) out.m = line.slice(6);
      else if (line.indexOf('a=candidate:') === 0) {
        var parts = line.slice(12).split(' ');
        var ip = parts[4] || '';
        if (!ip) continue;
        var kind = parts[7] || 'host';
        // Chrome/WebView ukrywa lokalne adresy za nazwami mDNS (.local).
        // Taki kandydat JEST potrzebny, gdy oba telefony są w tej samej sieci
        // (także na hotspocie) — bez niego zostaje tylko srflx, czyli internet.
        out.c.push([ip, Number(parts[5]) || 0, kind]);
      }
    }
    return out;
  }

  /* Odtwarza minimalne SDP z danych skróconych. */
  function expandSdp(compact, isAnswer) {
    var lines = [
      'v=0',
      'o=- 0 0 IN IP4 127.0.0.1',
      's=-',
      't=0 0',
      'a=group:BUNDLE ' + compact.m,
      'm=audio 9 UDP/TLS/RTP/SAVPF 111',
      'c=IN IP4 0.0.0.0',
      'a=ice-ufrag:' + compact.u,
      'a=ice-pwd:' + compact.p,
      'a=fingerprint:' + compact.f,
      'a=setup:' + (isAnswer ? 'active' : compact.s),
      'a=mid:' + compact.m,
      'a=sendrecv',
      'a=rtcp-mux',
      'a=rtpmap:111 opus/48000/2',
      'a=rtcp-fb:111 nack'
    ];
    (compact.c || []).forEach(function (c, i) {
      lines.push('a=candidate:' + (i + 1) + ' 1 udp ' + (2130706431 - i) + ' ' + c[0] + ' ' + c[1] + ' typ ' + (c[2] || 'host'));
    });
    return lines.join('\r\n') + '\r\n';
  }

  /* Wiadomość sygnalizacyjna -> bajty. */
  function encodeSignal(msg) {
    var text = JSON.stringify(msg);
    var bytes = new TextEncoder().encode(MAGIC + text);
    return bytes;
  }

  function decodeSignal(bytes) {
    var text = new TextDecoder().decode(bytes);
    if (text.indexOf(MAGIC) !== 0) return null;
    try { return JSON.parse(text.slice(MAGIC.length)); } catch (e) { return null; }
  }

  /* Dzielenie na kawałki, gdy wiadomość nie mieści się w jednej ramce. */
  function chunkBytes(bytes, size) {
    var chunk = size || 400;
    var total = Math.max(1, Math.ceil(bytes.length / chunk));
    var out = [];
    for (var i = 0; i < total; i++) {
      var slice = bytes.slice(i * chunk, (i + 1) * chunk);
      var frame = new Uint8Array(slice.length + 5);
      frame[0] = 1;                      // wersja
      frame[1] = i;                      // numer kawałka
      frame[2] = total;                  // ile kawałków
      frame[3] = (bytes.length >> 8) & 0xff;
      frame[4] = bytes.length & 0xff;
      frame.set(slice, 5);
      out.push(frame);
    }
    return out;
  }

  function joinChunks(frames) {
    if (!frames || !frames.length) return null;
    var total = frames[0][2];
    var length = (frames[0][3] << 8) | frames[0][4];
    var parts = new Array(total);
    var have = 0;
    for (var i = 0; i < frames.length; i++) {
      var f = frames[i];
      if (f[0] !== 1 || f[2] !== total) continue;
      var idx = f[1];
      if (idx >= total) continue;
      if (!parts[idx]) have++;
      parts[idx] = f.slice(5);
    }
    if (have !== total) return null;
    var out = new Uint8Array(length);
    var pos = 0;
    for (var k = 0; k < total; k++) {
      out.set(parts[k], pos);
      pos += parts[k].length;
    }
    return out;
  }

  /* Ile zajmie przesłanie sygnalizacji tonami (sekundy). */
  function estimateSeconds(byteLength) {
    var S = root.RISE_SOUND_XFER;
    if (!S) return null;
    var pcm = S.encodeShield(new Uint8Array(byteLength));
    return pcm.length / S.SAMPLE_RATE;
  }

  var api = {
    compactSdp: compactSdp,
    expandSdp: expandSdp,
    encodeSignal: encodeSignal,
    decodeSignal: decodeSignal,
    chunkBytes: chunkBytes,
    joinChunks: joinChunks,
    estimateSeconds: estimateSeconds,
    MAGIC: MAGIC
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RISE_CALL_SIGNAL = api;
})(typeof window !== 'undefined' ? window : globalThis);
