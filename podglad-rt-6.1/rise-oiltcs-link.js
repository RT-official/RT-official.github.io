/* RT — OILTCS: warstwa dostarczania (ramka R4), v3.46.6.
 *
 * Co ten moduł naprawia (znalezione w kodzie v3.46.5, nie zgadywane):
 *
 *  1. Czat wołał relay(myNode(), peer, text), a funkcja ma podpis
 *     relay(text, from, to) — leciał identyfikator telefonu zamiast treści.
 *  2. Odbiorca uznawał wiadomość za swoją tylko przy to === node-id, a czat
 *     adresował identyfikatorem konta — wiadomość nigdy nie była „dla mnie".
 *  3. Przekaźnik szyfrował i podpisywał wiadomość OD NOWA swoim kluczem,
 *     ale w imieniu nadawcy — odbiorca odrzucał ją albo przypinał zły klucz.
 *  4. Każdy odbiór dostawał losowe id, więc ochrona przed duplikatami
 *     w ścieżce przekazywania nie działała.
 *
 * Zasady R4:
 *  - nadawca podpisuje ramkę RAZ; przekaźniki niosą ją bajt w bajt,
 *  - id wiadomości = skrót (od, do, ważność, treść) — taki sam na każdym telefonie,
 *  - pamięć „już widziane" przetrwa restart (72 h),
 *  - odbiorca odsyła podpisane potwierdzenie A1|id; nadawca widzi „dostarczone",
 *  - brak potwierdzenia = ponowienie z rosnącą przerwą; duplikat u odbiorcy
 *    = ponowne potwierdzenie (zgubione potwierdzenie nie blokuje stanu),
 *  - przekaźnik niesie kopię i oddaje ją telefonom, które pojawią się później
 *    (store-and-forward); potwierdzenie, które przez niego przechodzi,
 *    kasuje kopię,
 *  - od = node-id telefonu (podpis, przypięcie klucza i weryfikacja QR działają
 *    jak dotąd), do = node-id odbiorcy, gdy go znamy, inaczej id konta;
 *    w treści (przed szyfrowaniem) jedzie U1|konto nadawcy|konto odbiorcy|tekst,
 *    więc wiadomość trafia do tej samej rozmowy co z serwera.
 *
 * GRANICE: nic tu nie zostało sprawdzone na prawdziwym radiu ani telefonie.
 * Testy: node tools/link-selftest.mjs (symulacja kilku telefonów).
 *
 * Ramka:  R4|od|do|ważność|klucz podpisu|klucz szyfrowania|podpis|treść
 * Podpis: "R4" \u0001 od \u0001 do \u0001 ważność \u0001 treść
 */
(function (root) {
  if (root.RISE_OILTCS_LINK) return;

  var SEEN_KEY = 'rise-oiltcs-seen-v2';
  var CARRY_KEY = 'rise-oiltcs-carry-v2';
  var OUT_KEY = 'rise-oiltcs-outbox-v2';
  var MAP_KEY = 'rise-oiltcs-user-nodes-v1';   /* konto -> telefon, pierwszy kontakt (TOFU) */
  var DIR_KEY = 'rise-oiltcs-dir-v1';          /* katalog z serwera, z dowodem klucza */
  var PUB_KEY = 'rise-oiltcs-dir-pub-v1';
  var SB = 'https://zxmnhbkqhupoaaocwzhw.supabase.co';
  var PUBLISHABLE = 'sb_publishable_wZDLcF79U5_urQcXmUneOw_eykEZ5Sb';
  var DIR_EVERY = 30 * 60 * 1000;
  var LIFETIME = 72 * 3600 * 1000;
  var SEEN_MAX = 2000;
  var CARRY_MAX = 150;
  var OUT_MAX = 200;
  var FANOUT = 4;                      /* ilu najbliższym telefonom oddajemy ramkę */
  var RETRY_MS = [60e3, 120e3, 240e3, 480e3, 960e3, 1800e3];
  var ACK_GAP = 60e3;                  /* ponowne potwierdzenie najwyżej raz na minutę */
  var TICK_MS = 15000;

  var clock = function () { return Date.now(); };
  var seen = {}, carry = [], outbox = [], userNodes = {}, ackSent = {}, dir = {};
  var stats = { sent: 0, relayed: 0, delivered: 0, acked: 0, dropped: 0, rejected: 0, retried: 0 };
  var legacyHandle = null, timer = null, booted = false;

  function ls() { try { return root.localStorage; } catch (e) { return null; } }
  function readJson(k, d) { var s = ls(); if (!s) return d; try { var v = JSON.parse(s.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function writeJson(k, v) { var s = ls(); if (!s) return; try { s.setItem(k, JSON.stringify(v)); } catch (e) {} }

  function load() {
    seen = readJson(SEEN_KEY, {}) || {};
    carry = readJson(CARRY_KEY, []) || [];
    outbox = readJson(OUT_KEY, []) || [];
    userNodes = readJson(MAP_KEY, {}) || {};
    dir = readJson(DIR_KEY, {}) || {};
    if (!Array.isArray(carry)) carry = [];
    if (!Array.isArray(outbox)) outbox = [];
  }
  function saveSeen() {
    var now = clock(), keys = Object.keys(seen);
    keys.forEach(function (k) { if (seen[k] < now) delete seen[k]; });
    keys = Object.keys(seen);
    if (keys.length > SEEN_MAX) {
      keys.sort(function (a, b) { return seen[a] - seen[b]; })
        .slice(0, keys.length - SEEN_MAX).forEach(function (k) { delete seen[k]; });
    }
    writeJson(SEEN_KEY, seen);
  }
  function saveCarry() { if (carry.length > CARRY_MAX) carry = carry.slice(-CARRY_MAX); writeJson(CARRY_KEY, carry); }
  function saveOut() { if (outbox.length > OUT_MAX) outbox = outbox.slice(-OUT_MAX); writeJson(OUT_KEY, outbox); }

  /* --- skrót do id (synchroniczny, nie do bezpieczeństwa — podpis jest osobno) --- */
  function h53(str, seed) {
    var h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  }
  function msgId(from, to, exp, body) {
    var s = [from || '', to || '', exp || 0, body || ''].join('\u0001');
    return 'm' + h53(s, 1) + h53(s, 7);
  }

  /* --- kim jestem --- */
  function myNode() {
    var O = root.RISE_AUTO_OILTCS;
    if (O && O.nodeId) { try { return O.nodeId(); } catch (e) {} }
    var s = ls(); var id = s && s.getItem('rise-node-id');
    if (!id) { id = 'node-' + Math.random().toString(36).slice(2, 10); if (s) try { s.setItem('rise-node-id', id); } catch (e) {} }
    return id;
  }
  function myUser() {
    var s = ls(); if (!s) return null;
    try {
      var names = [];
      if (typeof s.length === 'number') for (var i = 0; i < s.length; i++) names.push(s.key(i));
      var key = null;
      for (var j = 0; j < names.length; j++) if (/^sb-.*-auth-token$/.test(names[j] || '')) { key = names[j]; break; }
      if (!key) return s.getItem('rise-oiltcs-me') || null;
      var o = JSON.parse(s.getItem(key) || '{}');
      var ses = o && (o.access_token ? o : o.currentSession);
      if (ses && ses.user && ses.user.id) return ses.user.id;
      if (ses && ses.access_token) {
        var b = ses.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        while (b.length % 4) b += '=';
        return JSON.parse(root.atob(b)).sub || null;
      }
    } catch (e) {}
    return null;
  }
  function isMine(to) { return !!to && (to === myNode() || (!!myUser() && to === myUser())); }

  /* --- ramka --- */
  function pack(f) {
    return ['R4', clean(f.from), clean(f.to), f.exp, f.key || '', f.encKey || '', f.sig || ''].join('|') + '|' + f.body;
  }
  function clean(v) { return String(v || '').replace(/\|/g, '/'); }
  function unpack(text) {
    var s = String(text || '');
    if (s.indexOf('R4|') !== 0) return null;
    var p = s.split('|');
    if (p.length < 8) return null;
    return { from: p[1], to: p[2], exp: parseInt(p[3], 10) || 0, key: p[4], encKey: p[5], sig: p[6], body: p.slice(7).join('|'), raw: s };
  }
  function payloadOf(f) { return ['R4', f.from, f.to, String(f.exp), f.body].join('\u0001'); }

  async function signNew(to, body, exp) {
    var S = root.RISE_SIGN;
    if (!S || !S.init || !(await S.init())) return null;
    var f = { from: myNode(), to: to, exp: exp || (clock() + LIFETIME), body: body };
    var sg = await S.sign(payloadOf(f));
    if (!sg) return null;
    f.sig = sg.sig;
    f.key = await S.publicKeyRaw();
    f.encKey = root.RISE_CRYPTO && root.RISE_CRYPTO.myKey ? (root.RISE_CRYPTO.myKey() || '') : '';
    f.raw = pack(f);
    f.id = msgId(f.from, f.to, f.exp, f.body);
    return f;
  }

  async function verify(f) {
    var S = root.RISE_SIGN;
    if (!S || !S.verify || !f.key || !f.sig) return { ok: false, reason: 'brak podpisu' };
    try {
      var raw = S.unb64 ? S.unb64(f.key) : null;
      if (!raw) return { ok: false, reason: 'zły klucz' };
      S.learnKey(f.key, raw);
      if (!(await S.verify(f.key, payloadOf(f), f.sig))) { S.noteRejected && S.noteRejected(); return { ok: false, reason: 'podpis nie zgadza się' }; }
      var V = root.RISE_VERIFY;
      if (V && V.checkSender) {
        var chk = V.checkSender(f.from, f.key);
        if (chk.known && !chk.verified) return { ok: false, reason: 'tożsamość nie zgadza się z potwierdzoną (QR)' };
      }
      var pin = S.pin(f.from, f.key);
      if (!pin.ok) return { ok: false, reason: pin.reason };
      S.noteVerified && S.noteVerified();
      return { ok: true };
    } catch (e) { return { ok: false, reason: 'błąd weryfikacji' }; }
  }

  /* --- radio: komu można oddać ramkę --- */
  function neighbours() {
    var out = [];
    var B = root.RISE_BLE;
    if (B && B.has && B.has() && B.peers) {
      try { (B.peers() || []).slice(0, 12).forEach(function (p) { if (p && p.mac) out.push({ mac: p.mac, via: 'ble' }); }); } catch (e) {}
    }
    var BT = root.RISE_BT;
    if (BT && BT.enabled && BT.enabled()) {
      var macs = readJson('rise-peer-macs', {}) || {};
      Object.keys(macs).forEach(function (k) { if (macs[k]) out.push({ mac: macs[k], via: 'bt' }); });
      (readJson('rise-stations', []) || []).forEach(function (st) { if (st && st.address) out.push({ mac: st.address, via: 'bt' }); });
    }
    var uniq = {}, res = [];
    out.forEach(function (n) { if (!uniq[n.mac]) { uniq[n.mac] = 1; res.push(n); } });
    return res;
  }
  function sendTo(n, raw) {
    try {
      if (n.via === 'ble') return !!root.RISE_BLE.send(n.mac, raw);
      return !!root.RISE_BT.sendText(n.mac, raw);
    } catch (e) { return false; }
  }
  /* Oddaje ramkę telefonom, które jej jeszcze nie dostały. Zwraca ile poszło. */
  function spread(entry, limit) {
    entry.given = entry.given || {};
    var n = 0;
    var list = neighbours();
    for (var i = 0; i < list.length && n < (limit || FANOUT); i++) {
      if (entry.given[list[i].mac]) continue;
      if (sendTo(list[i], entry.raw)) { entry.given[list[i].mac] = clock(); n++; }
    }
    return n;
  }

  /* --- wysyłka wiadomości czatu --- */
  async function sendChat(toUser, text, opts) {
    opts = opts || {};
    if (!toUser || !text) return { ok: false, reason: 'brak odbiorcy albo treści' };
    var me = myUser() || '';
    var toNode = nodeOf(toUser);
    var to = toNode || toUser;
    var plain = 'U1|' + clean(me) + '|' + clean(toUser) + '|' + String(text);
    var body = await seal(to, plain);
    var f = await signNew(to, body);
    if (!f) return { ok: false, reason: 'brak klucza podpisu' };
    seen[f.id] = f.exp; saveSeen();
    var entry = { id: f.id, raw: f.raw, exp: f.exp, toUser: toUser, text: String(text).slice(0, 2000),
      st: 'queued', tries: 0, next: clock() + RETRY_MS[0], given: {}, at: clock() };
    var n = spread(entry);
    entry.tries = n ? 1 : 0;
    if (n) { entry.st = 'radio'; stats.sent++; }
    outbox.push(entry); saveOut();
    if (n) emit('rise-oiltcs-status', { id: f.id, toUser: toUser, text: entry.text, status: 'radio' });
    return { ok: true, id: f.id, transmitted: n, encrypted: body.indexOf('RSX1:') === 0 };
  }

  async function seal(to, plain) {
    var C = root.RISE_CRYPTO, M = root.RISE_MARK;
    var toKey = C && C.peerKey ? C.peerKey(to) : null;
    var tresc = plain;
    if (M && M.stamp) {
      try {
        tresc = await M.stamp(plain, {
          serial: clock().toString(36) + Math.random().toString(36).slice(2, 7),
          toNode: to, toKey: toKey, fromNode: myNode(), fromKey: C && C.myKey ? C.myKey() : null, seq: 0
        });
      } catch (e) { tresc = plain; }
    }
    if (C && toKey && C.sealFor) {
      try { var z = await C.sealFor(to, tresc); if (z) return z; } catch (e) {}
    }
    return tresc;
  }

  async function open(f) {
    var C = root.RISE_CRYPTO, M = root.RISE_MARK;
    var t = String(f.body || '');
    var sealed = !!(C && C.isSealed && C.isSealed(t));
    if (sealed) {
      t = await C.openFrom(f.from, t);
      if (!t) return { ok: false, reason: 'nie da się odszyfrować' };
    }
    if (M && M.read) {
      var r = M.read(t);
      if (r.mark && M.check) {
        var chk = await M.check(t, {
          toNode: f.to, toKey: sealed && C.myKey ? C.myKey() : null,
          fromNode: f.from, fromKey: C && C.peerKey ? C.peerKey(f.from) : null
        });
        if (!chk.ok) return { ok: false, reason: chk.reason };
      }
      t = r.text;
    }
    return { ok: true, text: t, sealed: sealed };
  }

  /* --- odbiór --- */
  async function handle(text, fromMac) {
    var f = unpack(text);
    if (!f) return legacyHandle ? legacyHandle(text, fromMac) : false;
    if (!f.exp || f.exp < clock() || f.exp > clock() + LIFETIME + 3600e3) { stats.dropped++; return false; }
    if (f.from === myNode()) return false;                        /* moja ramka wróciła */
    f.id = msgId(f.from, f.to, f.exp, f.body);
    var isAck = f.body.indexOf('A1|') === 0;
    var mine = isMine(f.to);

    if (seen[f.id]) {
      stats.dropped++;
      if (mine && !isAck) { await ack(f); return false; }          /* nadawca chyba nie dostał potwierdzenia */
      /* przekaźnik: nadawca ponawia — po przerwie oddajemy kopię jeszcze raz wszystkim */
      for (var i = 0; i < carry.length; i++) {
        var c = carry[i];
        if (c.id !== f.id) continue;
        if (clock() - (c.reset || c.at || 0) >= ACK_GAP) {
          c.given = {}; c.reset = clock();
          if (fromMac) c.given[fromMac] = clock();
          if (spread(c)) stats.relayed++;
          saveCarry();
        }
        break;
      }
      return false;
    }
    var v = await verify(f);
    if (!v.ok) { stats.rejected++; return false; }
    /* klucz szyfrowania z ramki — dopiero PO sprawdzeniu podpisu */
    if (f.encKey && root.RISE_CRYPTO && root.RISE_CRYPTO.learnPeer) { try { root.RISE_CRYPTO.learnPeer(f.from, f.encKey); } catch (e) {} }
    seen[f.id] = f.exp; saveSeen();

    if (isAck) {
      var ackId = f.body.slice(3).split('|')[0];
      if (mine) { markDelivered(ackId, f.from, f.key); return true; }
      carry = carry.filter(function (c) { return c.id !== ackId; });   /* doszło — nie noś dalej */
      keep(f, fromMac);
      return true;
    }
    if (mine) return deliver(f);
    keep(f, fromMac);
    return true;
  }

  function keep(f, fromMac) {
    var entry = { id: f.id, raw: f.raw, exp: f.exp, given: {}, at: clock() };
    if (fromMac) entry.given[fromMac] = clock();
    if (spread(entry)) stats.relayed++;
    carry.push(entry); saveCarry();
  }

  async function deliver(f) {
    var o = await open(f);
    if (!o.ok) { stats.rejected++; return false; }
    var fromUser = null, toUser = null, text = o.text;
    if (text.indexOf('U1|') === 0) {
      var p = text.split('|');
      fromUser = p[1] || null; toUser = p[2] || null; text = p.slice(3).join('|');
    }
    var me = myUser();
    if (toUser && me && toUser !== me) { stats.dropped++; return false; }   /* nie do tego konta */
    var who = 'telefon';
    if (fromUser) {
      var b = bind(fromUser, f.from, f.key);
      if (!b.ok) { stats.rejected++; stats.spoof = (stats.spoof || 0) + 1; return false; }
      who = b.how;
    }
    stats.delivered++;
    var trust = 'nieznany';
    try {
      var V = root.RISE_VERIFY;
      if (V && V.trustOf) trust = (V.trustOf(f.from, f.key) || {}).level || trust;
    } catch (e) {}
    emit('rise-mesh-message', { from: fromUser || f.from, node: f.from, text: text, at: clock(), trust: trust, account: who, id: f.id, encrypted: o.sealed });
    await ack(f);
    return true;
  }

  async function ack(f) {
    var last = ackSent[f.id] || 0;
    if (clock() - last < ACK_GAP) return false;
    ackSent[f.id] = clock();
    var a = await signNew(f.from, 'A1|' + f.id + '|' + clock().toString(36), f.exp);   /* każde potwierdzenie ma własne id */
    if (!a) return false;
    seen[a.id] = a.exp; saveSeen();
    var entry = { id: a.id, raw: a.raw, exp: a.exp, given: {}, at: clock() };
    spread(entry, FANOUT);
    carry.push(entry); saveCarry();
    stats.acked++;
    return true;
  }

  function markDelivered(id, ackNode, ackKey) {
    for (var i = 0; i < outbox.length; i++) {
      var e = outbox[i];
      if (e.id !== id || e.st === 'delivered') continue;
      if (ackNode && e.toUser) bind(e.toUser, ackNode, ackKey);   /* poznajemy telefon odbiorcy (TOFU / katalog) */
      e.st = 'delivered'; e.deliveredAt = clock(); saveOut();
      emit('rise-oiltcs-status', { id: id, toUser: e.toUser, text: e.text, status: 'delivered' });
      return true;
    }
    return false;
  }

  /* --- konto <-> telefon ---
   * 1) katalog z serwera (wpis z poprawnym dowodem klucza) jest rozstrzygający,
   * 2) bez katalogu: pierwszy telefon, z którego przyszło dane konto, wygrywa (TOFU);
   *    inny telefon podający się za to samo konto jest odrzucany. */
  function dirEntries(user) { return Array.isArray(dir[user]) ? dir[user] : []; }
  function nodeOf(user) {
    var d = dirEntries(user);
    if (d.length) return d.slice().sort(function (a, b) { return (b.at || 0) - (a.at || 0); })[0].node;
    return userNodes[user] || null;
  }
  function ownerOfNode(node) {
    var users = Object.keys(dir);
    for (var i = 0; i < users.length; i++) {
      var d = dirEntries(users[i]);
      for (var j = 0; j < d.length; j++) if (d[j].node === node) return { user: users[i], sign: d[j].sign };
    }
    return null;
  }
  function bind(user, node, key) {
    var owner = ownerOfNode(node);
    if (owner) {
      if (owner.user !== user) return { ok: false, reason: 'ten telefon należy do innego konta' };
      if (owner.sign && key && owner.sign !== key) return { ok: false, reason: 'klucz nie zgadza się z katalogiem' };
      return { ok: true, how: 'katalog' };
    }
    if (dirEntries(user).length) return { ok: false, reason: 'konto ma inne telefony w katalogu' };
    var pinned = userNodes[user];
    if (pinned && pinned !== node) return { ok: false, reason: 'konto było już z innego telefonu' };
    if (!pinned) { userNodes[user] = node; writeJson(MAP_KEY, userNodes); }
    return { ok: true, how: 'pierwszy kontakt' };
  }

  /* --- katalog na serwerze: publikujemy swój telefon, pobieramy cudze --- */
  function authToken() {
    var s = ls(); if (!s) return null;
    try {
      for (var i = 0; i < s.length; i++) {
        var k = s.key(i);
        if (!/^sb-.*-auth-token$/.test(k || '')) continue;
        var o = JSON.parse(s.getItem(k) || '{}');
        var ses = o && (o.access_token ? o : o.currentSession);
        if (ses && ses.access_token) return ses.access_token;
      }
    } catch (e) {}
    return null;
  }
  function dirText(user, node, enc) { return 'OILTCS-DIR|' + user + '|' + node + '|' + (enc || ''); }

  async function syncDirectory(force) {
    var tok = authToken(), me = myUser();
    if (!root.fetch || !tok || !me) return { ok: false, reason: 'brak sesji albo sieci' };
    var S = root.RISE_SIGN, C = root.RISE_CRYPTO;
    var H = { apikey: PUBLISHABLE, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' };
    var published = false, fetched = 0;
    try {
      if (S && S.init && (await S.init())) {
        var node = myNode(), sign = await S.publicKeyRaw(), enc = C && C.myKey ? (C.myKey() || '') : '';
        var sigOf = node + '|' + sign + '|' + enc;
        var last = readJson(PUB_KEY, {}) || {};
        if (force || last.sig !== sigOf || clock() - (last.at || 0) > 7 * 86400e3) {
          var proof = await S.sign(dirText(me, node, enc));
          if (proof) {
            var r = await root.fetch(SB + '/rest/v1/oiltcs_nodes?on_conflict=user_id,node_id', {
              method: 'POST', headers: Object.assign({ Prefer: 'resolution=merge-duplicates,return=minimal' }, H),
              body: JSON.stringify({ user_id: me, node_id: node, sign_key: sign, enc_key: enc || null, proof: proof.sig, updated_at: new Date(clock()).toISOString() })
            });
            if (r && r.ok) { published = true; writeJson(PUB_KEY, { sig: sigOf, at: clock() }); }
          }
        }
      }
      var g = await root.fetch(SB + '/rest/v1/oiltcs_nodes?select=user_id,node_id,sign_key,enc_key,proof,updated_at&order=updated_at.desc&limit=3000', { headers: H });
      if (g && g.ok) {
        var rows = await g.json();
        var next = {};
        for (var i = 0; i < rows.length; i++) {
          var row = rows[i];
          if (!row || !row.user_id || !row.node_id || !row.sign_key || !row.proof) continue;
          var good = false;
          try {
            var raw = S.unb64(row.sign_key);
            S.learnKey(row.sign_key, raw);
            good = await S.verify(row.sign_key, dirText(row.user_id, row.node_id, row.enc_key || ''), row.proof);
          } catch (e) { good = false; }
          if (!good) { stats.badDir = (stats.badDir || 0) + 1; continue; }
          (next[row.user_id] = next[row.user_id] || []).push({ node: row.node_id, sign: row.sign_key, enc: row.enc_key || '', at: Date.parse(row.updated_at) || 0 });
          if (row.enc_key && C && C.learnPeer && row.node_id !== myNode()) { try { C.learnPeer(row.node_id, row.enc_key); } catch (e) {} }
          fetched++;
        }
        dir = next; writeJson(DIR_KEY, dir);
      }
    } catch (e) { return { ok: false, reason: 'błąd sieci', published: published, fetched: fetched }; }
    return { ok: true, published: published, fetched: fetched };
  }

  /* --- pętla: nowe telefony w pobliżu, ponowienia, sprzątanie --- */
  function tick() {
    var now = clock(), changed = false;
    carry = carry.filter(function (c) { return c.exp > now; });
    carry.forEach(function (c) { if (spread(c)) { changed = true; stats.relayed++; } });
    outbox.forEach(function (e) {
      if (e.st === 'delivered' || e.exp < now) return;
      var n = spread(e);                                   /* ktoś nowy w pobliżu */
      if (!n && now >= e.next && e.tries < RETRY_MS.length + 1) {
        e.given = {};                                      /* ponowienie: od nowa wszystkim */
        n = spread(e);
        e.next = now + RETRY_MS[Math.min(e.tries, RETRY_MS.length - 1)];
        if (n) stats.retried++;
      }
      if (n) {
        e.tries++; changed = true;
        if (e.st === 'queued') { e.st = 'radio'; stats.sent++; emit('rise-oiltcs-status', { id: e.id, toUser: e.toUser, text: e.text, status: 'radio' }); }
      }
    });
    outbox = outbox.filter(function (e) { return e.exp > now || e.st !== 'delivered'; });
    if (changed) { saveCarry(); saveOut(); }
    return changed;
  }

  function emit(type, detail) {
    try {
      if (root.dispatchEvent && typeof root.CustomEvent === 'function') root.dispatchEvent(new root.CustomEvent(type, { detail: detail }));
    } catch (e) {}
  }

  function boot() {
    if (booted) return true;
    var O = root.RISE_AUTO_OILTCS;
    if (!O) { if (root.setTimeout) root.setTimeout(boot, 200); return false; }
    booted = true;
    load();
    legacyHandle = O.handleRadioText && !O.handleRadioText.__r4 ? O.handleRadioText : null;
    var h = function (text, mac) { return handle(text, mac); };
    h.__r4 = true;
    O.handleRadioText = h;
    var dirSync = function () { syncDirectory(false).catch(function () {}); };
    if (root.setTimeout) root.setTimeout(function () { if (!root.__RT_TEST__) dirSync(); }, 3000);
    if (root.addEventListener) root.addEventListener('online', dirSync);
    if (root.setInterval && !root.__RT_TEST__) root.setInterval(dirSync, DIR_EVERY);
    if (root.setInterval) timer = root.setInterval(function () {
      try { if (!root.document || !root.document.visibilityState || root.document.visibilityState === 'visible') tick(); } catch (e) {}
    }, TICK_MS);
    return true;
  }

  root.RISE_OILTCS_LINK = {
    active: true,
    boot: boot,
    sendChat: sendChat,
    syncDirectory: syncDirectory,
    nodeOf: nodeOf,
    handle: handle,
    tick: tick,
    msgId: msgId,
    unpack: unpack,
    status: function (id) { for (var i = 0; i < outbox.length; i++) if (outbox[i].id === id) return outbox[i].st; return null; },
    state: function () {
      return { seen: Object.keys(seen).length, carrying: carry.length,
        waiting: outbox.filter(function (e) { return e.st !== 'delivered'; }).length,
        knownPeople: Object.keys(userNodes).length, stats: JSON.parse(JSON.stringify(stats)) };
    },
    _setClock: function (fn) { clock = fn || function () { return Date.now(); }; }
  };

  if (root.document && root.document.readyState === 'loading' && root.document.addEventListener) root.document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
