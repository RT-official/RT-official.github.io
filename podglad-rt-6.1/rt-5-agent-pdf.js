/* RT 5.6 — Agent RT (dawny RTcode) jako część RT: tworzy pliki, nie pyta o technologię.
   1) Dokłada instrukcję systemową do zapytań AI z messages[].
   2) Gdy rozmowa dotyczy PDF/pliku, pod odpowiedzią agenta pokazuje
      przycisk „Pobierz PDF" generujący prawdziwy plik PDF (Blob) z treści odpowiedzi. */
(function () {
  'use strict';
  var INSTRUCTION = 'Jesteś agentem RT w aplikacji RT (nie osobną aplikacją). Wykonuj zadania użytkownika do końca. ' +
    'Gdy użytkownik prosi o plik (PDF, dokument, notatkę), NIE pytaj o technologię programowania ani narzędzia — ' +
    'od razu napisz gotową treść dokumentu (tytuł i treść), a aplikacja RT utworzy z niej plik do pobrania. ' +
    'Jeśli brakuje danych, przyjmij sensowne założenia i zaznacz je krótko. Odpowiadaj po polsku, konkretnie.';

  /* --- instrukcja systemowa w zapytaniach AI --- */
  if (window.fetch && !window.__rt5AgentFetch) {
    window.__rt5AgentFetch = true;
    var origFetch = window.fetch;
    window.fetch = function (input, init) {
      try {
        if (init && typeof init.body === 'string' && init.body.indexOf('"messages"') !== -1) {
          var data = JSON.parse(init.body);
          if (data && Array.isArray(data.messages) && data.messages.length &&
              data.messages.some(function (m) { return m && (m.role === 'user' || m.role === 'assistant'); })) {
            var has = data.messages.some(function (m) {
              return m && m.role === 'system' && String(m.content || '').indexOf('agentem RT') !== -1;
            });
            if (!has) {
              data.messages = [{ role: 'system', content: INSTRUCTION }].concat(data.messages);
              init = Object.assign({}, init, { body: JSON.stringify(data) });
            }
          }
        }
      } catch (e) {}
      return origFetch.call(this, input, init);
    };
  }

  /* --- minimalny generator PDF (tekst, wiele stron) --- */
  var PL = { 'ą':'a','ć':'c','ę':'e','ł':'l','ń':'n','ó':'o','ś':'s','ź':'z','ż':'z',
             'Ą':'A','Ć':'C','Ę':'E','Ł':'L','Ń':'N','Ó':'O','Ś':'S','Ź':'Z','Ż':'Z' };
  function ascii(t) {
    return String(t || '').replace(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g, function (c) { return PL[c] || c; })
      .replace(/[^\x20-\x7E\n]/g, '');
  }
  function esc(t) { return t.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); }
  function wrap(line, max) {
    var out = [], words = line.split(/\s+/), cur = '';
    words.forEach(function (w) {
      if ((cur + ' ' + w).trim().length > max) { if (cur) out.push(cur); cur = w; }
      else cur = (cur + ' ' + w).trim();
    });
    if (cur) out.push(cur);
    return out.length ? out : [''];
  }
  function makePDF(title, text) {
    var lines = [];
    ascii(title || 'Dokument RT').split('\n').forEach(function (l) { wrap(l, 52).forEach(function (x) { lines.push({ t: x, b: 1 }); }); });
    lines.push({ t: '', b: 0 });
    ascii(text || '').split('\n').forEach(function (l) {
      wrap(l.replace(/\*\*/g, ''), 88).forEach(function (x) { lines.push({ t: x, b: 0 }); });
    });
    var perPage = 44, pages = [];
    for (var i = 0; i < lines.length; i += perPage) pages.push(lines.slice(i, i + perPage));
    if (!pages.length) pages = [[]];
    var objects = [], offsets = [];
    function obj(body) { objects.push(body); return objects.length; }
    var fontId = 3, fontBId = 4, pagesId = 2;
    var pageIds = pages.map(function (_, i) { return 5 + i * 2; });
    var contentIds = pages.map(function (_, i) { return 6 + i * 2; });
    objects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
    objects[1] = '<< /Type /Pages /Kids [' + pageIds.map(function (id) { return id + ' 0 R'; }).join(' ') + '] /Count ' + pages.length + ' >>';
    objects[2] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    pages.forEach(function (pageLines, pi) {
      objects[pageIds[pi] - 1] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] ' +
        '/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + contentIds[pi] + ' 0 R >>';
      var stream = 'BT 56 786 Td 15 TL ';
      pageLines.forEach(function (l, li) {
        stream += (l.b ? '/F2 16 Tf ' : '/F1 11.5 Tf ') + '(' + esc(l.t) + ') Tj T* ';
      });
      stream += 'ET';
      objects[contentIds[pi] - 1] = '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream';
    });
    var pdf = '%PDF-1.4\n';
    objects.forEach(function (body, i) {
      offsets[i] = pdf.length;
      pdf += (i + 1) + ' 0 obj\n' + body + '\nendobj\n';
    });
    var xref = pdf.length;
    pdf += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n';
    offsets.forEach(function (off) { pdf += String(off).padStart(10, '0') + ' 00000 n \n'; });
    pdf += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
    return new Blob([pdf], { type: 'application/pdf' });
  }
  function downloadPDF(title, text) {
    var blob = makePDF(title, text);
    var name = (ascii(title || 'dokument-rt').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'dokument-rt') + '.pdf';
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    return name;
  }
  window.RT5AgentPDF = { makePDF: makePDF, downloadPDF: downloadPDF, instruction: INSTRUCTION };

  /* --- przycisk pobrania pod odpowiedzią agenta --- */
  function wantsFile() {
    var t = (document.body && document.body.innerText) || '';
    return /\b(pdf|plik|dokument)\b/i.test(t);
  }
  function addButtons() {
    if (!wantsFile()) return;
    document.querySelectorAll('.msg-bubble, .rt5-agent-bubble').forEach(function (bubble) {
      if (bubble.dataset.rt5Pdf) return;
      var text = (bubble.innerText || '').trim();
      if (text.length < 80) return;
      /* pomijamy dymek użytkownika z samą prośbą */
      if (/tworzymy plik|zrób.*pdf|utwórz.*pdf/i.test(text) && text.length < 200) return;
      bubble.dataset.rt5Pdf = '1';
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'rt5-pdf-btn'; btn.textContent = '⬇ Pobierz PDF';
      btn.addEventListener('click', function () {
        var firstLine = text.split('\n').map(function (s) { return s.replace(/\*\*/g, '').trim(); })
          .filter(Boolean)[0] || 'Dokument RT';
        downloadPDF(firstLine.slice(0, 60), text);
        btn.textContent = '✓ PDF utworzony';
      });
      bubble.appendChild(btn);
    });
  }
  var scheduled = false;
  function schedule() {
    if (scheduled) return; scheduled = true;
    setTimeout(function () { scheduled = false; try { addButtons(); } catch (e) {} }, 600);
  }
  function start() {
    schedule();
    try {
      new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
