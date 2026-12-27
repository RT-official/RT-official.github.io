/* Rises — kolejka wiadomości bez internetu (v2, build testowy).
 *
 * Zmiany względem v1:
 *  - konto czytane przez sesję klienta Supabase (auth.getSession) z zapasem w localStorage,
 *  - eksport isNetworkError/wait używany przez pętlę ponawiania w czacie.
 *
 * GRANICE: to kolejka na tym urządzeniu, nie sieć mesh. Rozmowy nie są objęte.
 */
(function () {
  if (window.RISE_OFFLINE_QUEUE_V1) return;
  var STORE = 'rise-offline-v1';
  var MAX_ITEMS = 100;
  var MAX_CHARS = 200000;
  var MAX_ATTEMPTS = 8;
  var BASE_DELAY = 3000;
  var MAX_DELAY = 300000;
  var state = { items: [], sending: false, timer: null, template: null };

  function online() {
    try { return navigator.onLine !== false; } catch (e) { return true; }
  }

  function isNetworkError(error) {
    if (!error) return true;
    var msg = String((error && (error.message || error.error_description)) || error || '').toLowerCase();
    var code = String((error && error.code) || '');
    if (!online()) return true;
    if (/failed to fetch|networkerror|network request failed|timeout|timed out|load failed/.test(msg)) return true;
    if (/^5\d\d$/.test(code)) return true;
    return false;
  }

  function wait(ms) {
    return new Promise(function (r) { setTimeout(r, Math.max(0, ms || 0)); });
  }

  function readStorageAccount() {
    try {
      var names = [];
      if (typeof localStorage.length === 'number') {
        for (var i = 0; i < localStorage.length; i++) names.push(localStorage.key(i));
      } else {
        names = Object.keys(localStorage);
      }
      var key = names.filter(function (k) {
        return /^sb-.*-auth-token(\.0)?$/.test(k);
      })[0];
      if (!key) return null;
      var rawText = localStorage.getItem(key) || '';
      if (/\.0$/.test(key) === false) {
        var next = localStorage.getItem(key + '.0');
        if (next && rawText.charAt(0) !== '{') rawText = next;
      }
      var raw = JSON.parse(rawText || 'null');
      var token = raw && (raw.access_token ? raw : (raw.currentSession || raw));
      if (!token || !token.access_token) return null;
      var payload = token.access_token.split('.')[1];
      if (!payload) return null;
      var b64 = payload.replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      var json = JSON.parse(atob(b64));
      return json && json.sub ? json.sub : null;
    } catch (e) {
      return null;
    }
  }

  /* Konto bierzemy z sesji klienta Supabase — to samo źródło co wysyłka. */
  async function readAccount() {
    try {
      if (state.template && state.template.auth && state.template.auth.getSession) {
        var res = await state.template.auth.getSession();
        var session = res && res.data && res.data.session;
        if (session && session.user && session.user.id) return session.user.id;
      }
    } catch (e) {
      /* przechodzimy do zapasu */
    }
    return readStorageAccount();
  }

  function load() {
    try {
      var parsed = JSON.parse(localStorage.getItem(STORE) || 'null');
      state.items = (parsed && Array.isArray(parsed.items)) ? parsed.items : [];
    } catch (e) {
      state.items = [];
    }
  }

  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({ v: 2, items: state.items }));
    } catch (e) {
      /* brak miejsca: zostaje to, co w pamięci procesu */
    }
  }

  function totalChars() {
    return state.items.reduce(function (n, i) {
      return n + (i.payload && i.payload.text ? String(i.payload.text).length : 0);
    }, 0);
  }

  function trim() {
    while (state.items.length > MAX_ITEMS || totalChars() > MAX_CHARS) {
      if (state.items.length <= 1) break;
      state.items.shift();
    }
  }

  function remember(template) {
    if (template && template.from) state.template = template;
    return state.template;
  }

  async function deliver(item, client) {
    var result = await client.from('messages').insert(item.payload).select();
    if (result && result.error) throw result.error;
    if (!result || !result.data || !result.data[0]) throw new Error('Brak potwierdzenia serwera');
    return result.data[0];
  }

  async function flush() {
    if (state.sending) return;
    prune();
    if (!online()) { schedule(BASE_DELAY); return; }
    if (!state.template || !state.items.length) return;
    state.sending = true;
    var progressed = 0;
    try {
      var account = await readAccount();
      if (!account) return;
      while (state.items.length) {
        var item = state.items[0];
        if (item.inflight) {
          state.items.shift();
          save();
          continue;
        }
        if (item.userId && item.userId !== account) {
          state.items.shift();
          save();
          continue;
        }
        if (item.nextAt && Date.now() < item.nextAt) break;
        try {
          var fresh = await readAccount();
          if (!fresh || (item.userId && fresh !== item.userId)) break;
          var row = await deliver(item, state.template);
          state.items.shift();
          progressed++;
          save();
          notify('onDelivered', item, row);
        } catch (error) {
          item.attempts = (item.attempts || 0) + 1;
          if (!isNetworkError(error) || item.attempts >= MAX_ATTEMPTS) {
            state.items.shift();
            save();
            notify('onFailed', item, error);
            continue;
          }
          item.nextAt = Date.now() + Math.min(BASE_DELAY * Math.pow(2, item.attempts - 1), MAX_DELAY);
          save();
          break;
        }
      }
    } finally {
      state.sending = false;
    }
    if (state.items.length) schedule(progressed ? BASE_DELAY : BASE_DELAY * 4);
  }

  function notify(name, item, value) {
    var api = window.RISE_OFFLINE_QUEUE_V1;
    if (!api || typeof api[name] !== 'function') return;
    try { api[name](item, value); } catch (e) {}
  }

  function schedule(ms) {
    if (state.timer) clearTimeout(state.timer);
    state.timer = setTimeout(function () {
      state.timer = null;
      flush().catch(function () {});
    }, Math.max(1000, ms || BASE_DELAY));
  }

  function enqueue(payload, userId) {
    load();
    var item = {
      id: 'q' + Date.now() + Math.random().toString(36).slice(2, 8),
      payload: payload,
      userId: userId || null,
      attempts: 0,
      createdAt: Date.now()
    };
    state.items.push(item);
    trim();
    save();
    return item;
  }

  /* Elementy obsłużone przez pętlę czatu (item.inflight) nie są ponawiane w tle. */
  function prune() {
    var before = state.items.length;
    state.items = state.items.filter(function (i) { return !i.inflight; });
    if (state.items.length !== before) save();
  }

  function remove(item) {
    if (!item) return;
    var before = state.items.length;
    state.items = state.items.filter(function (i) { return i && i.id !== item.id; });
    if (state.items.length !== before) save();
  }

  window.RISE_OFFLINE_QUEUE_V1 = {
    version: '2',
    enabled: true,
    isNetworkError: isNetworkError,
    wait: wait,
    /* Wywoływane przez łatę w czacie przy każdej wysyłce. */
    capture: function (client, payload, userId) {
      remember(client);
      if (!online()) {
        enqueue(payload, userId);
        return { queued: true };
      }
      return { queued: false };
    },
    noteFailure: function (client, payload, userId) {
      remember(client);
      enqueue(payload, userId);
      schedule(BASE_DELAY);
    },
    /* Opakowuje wywołanie insert w czacie: komunikat jest od razu zapisany
       lokalnie, a jego wysłanie czeka na sieć. Aplikacja dostaje wynik
       dopiero po udanym zapisie, więc etykieta „Wysyłanie…” znika sama. */
    wrap: function (client, payload, userId) {
      remember(client);
      var item = enqueue(payload, userId);
      item.inflight = true;
      return {
        from: function (table) {
          var chain = client.from(table);
          if (table !== 'messages' || !chain || typeof chain.insert !== 'function') return chain;
          return {
            insert: function () {
              return {
                select: function () { return deliverWithRetry(item, client); }
              };
            }
          };
        }
      };
    },
    flush: flush,
    count: function () { load(); return state.items.length; },
    onDelivered: null,
    onFailed: null
  };

  /* Wysyłka z ponawianiem dla wywołania z czatu. Zapis lokalny już istnieje,
     więc przerwanie aplikacji nie gubi treści — po restarcie zajmie się nią flush(). */
  async function deliverWithRetry(item, client) {
    for (var attempt = 1; ; attempt++) {
      while (!online()) await wait(1500);
      var account = await readAccount();
      if (!account || (item.userId && account !== item.userId)) {
        remove(item);
        throw new Error('Konto niedostępne');
      }
      try {
        var row = await deliver(item, client);
        remove(item);
        return { data: [row] };
      } catch (error) {
        if (!isNetworkError(error) || attempt >= 120) {
          remove(item);
          throw error;
        }
        await wait(Math.min(BASE_DELAY * Math.pow(2, Math.min(attempt, 6)), MAX_DELAY));
      }
    }
  }

  window.addEventListener('online', function () { schedule(500); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') schedule(500);
  });
  setInterval(function () { if (state.items.length) schedule(1000); }, 15000);
  load();
  if (state.items.length) schedule(2000);
})();
