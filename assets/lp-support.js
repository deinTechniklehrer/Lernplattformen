/* Lernplattformen – gemeinsames Hilfsmodul (deinTechniklehrer, CC BY-NC-SA 4.0)
   Lernenergie-Balken, Hinweis und Hilfe nach drei Fehlversuchen, Zusammenfassung für die Abgabe,
   Arbeitsstand in PDF/HTML speichern und daraus wieder laden. */
(function () {
  'use strict';
  var C = window.LP_CFG || {};
  var SLUG = C.slug || location.pathname;
  var EK = 'lp-energy:' + SLUG;
  var E;
  try { E = JSON.parse(localStorage.getItem(EK) || '{}') || {}; } catch (e) { E = {}; }
  E.t = E.t || {};
  var SNAP = {};
  /* Rückmeldung je Aufgabe (seit 26.11.2026): nur lokal und im Arbeitsstand der PDF, Senden an Tally nur freiwillig per Link */
  var FK = 'lp-feedback:' + SLUG, F;
  try { F = JSON.parse(localStorage.getItem(FK) || '{}') || {}; } catch (e) { F = {}; }
  F.v = F.v || {}; F.s = F.s || {}; F.o = F.o || {};
  /* Daumen (g hoch, m mittel, n runter) schließen sich gegenseitig aus, u/h/f lassen sich dazu wählen; Wert = Codes hintereinander, z. B. 'nuh' */
  var FTH = [['g', 'Daumen hoch', 0], ['m', 'Daumen mittel', -90], ['n', 'Daumen runter', 180]];
  var FFL = [['u', 'unverständlich'], ['h', 'Hilfe hat nicht geholfen'], ['f', 'Fehler in der Aufgabe']];
  var FORD = 'gmnuhf';
  Object.keys(F.v).forEach(function (k) { var c = String(F.v[k]).replace(/[^gmnuhf]/g, ''); if (c) F.v[k] = c; else delete F.v[k]; });
  function thumb(rot) { return '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" style="transform:rotate(' + rot + 'deg)"><path fill="currentColor" d="M2 10h4v11H2zM8 21h9.2a2 2 0 0 0 2-1.6l1.6-7.5A2 2 0 0 0 18.8 9.5H14l.8-4a2.2 2.2 0 0 0-4.1-1.5L8 9.6z"/></svg>'; }
  function saveF() { try { localStorage.setItem(FK, JSON.stringify(F)); } catch (e) { } }
  var lastCheck = 0;
  function saveE() { try { localStorage.setItem(EK, JSON.stringify(E)); } catch (e) { } }

  /* ---------- Hilfen ---------- */
  function mk(tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }
  function txt(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function b64u(str) { var b = new TextEncoder().encode(str), s = ''; for (var i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64u(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var bin = atob(s), b = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return new TextDecoder().decode(b); }

  /* Klicks auf „Prüfen“ merken, damit nur echte Prüfungen zählen */
  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest && ev.target.closest('button');
    if (b && /pr(ü|ue)f/i.test(b.textContent || '')) lastCheck = Date.now();
  }, true);

  function snap(c) {
    if (!c) return '';
    var q = function (sel) { return [].filter.call(c.querySelectorAll(sel), function (n) { return !n.closest('.lp-fbrow'); }); };
    var v = q('input,select,textarea').map( function (i) { return (i.type === 'checkbox' || i.type === 'radio') ? (i.checked ? '1' : '0') : i.value; }).join('|');
    var st = q('[aria-pressed],[aria-checked],[aria-selected]').map( function (n) { return (n.getAttribute('aria-pressed') || '') + (n.getAttribute('aria-checked') || '') + (n.getAttribute('aria-selected') || ''); }).join('');
    var on = q('.on,.sel,.selected,.picked,.active,.chosen').map( function (n) { return n.textContent.length; }).join(',');
    var cl = c.cloneNode(true);
    [].forEach.call(cl.querySelectorAll('.fb,.lp-hint,.res,.msg,[aria-live],.state,.why,.lp-fbrow'), function (n) { n.remove(); });
    return v + '#' + st + '#' + on + '#' + txt(cl.textContent).slice(0, 6000);
  }

  /* ---------- Lernenergie ---------- */
  function val(r) { if (r.a) return 30; return Math.max(30, 100 - 20 * (r.f || 0)); }
  function energy() { var rs = Object.keys(E.t).map(function (k) { return E.t[k]; }); if (!rs.length) return null; return Math.round(rs.reduce(function (s, r) { return s + val(r); }, 0) / rs.length); }
  function stuck() { return Object.keys(E.t).map(function (k) { return E.t[k]; }).filter(function (r) { return r.f >= 2 || r.a; }).sort(function (a, b) { return (b.f || 0) - (a.f || 0); }); }
  function zone(p) { return p >= 70 ? 'g' : p >= 40 ? 'y' : 'r'; }
  function zoneTxt(p) { return p >= 70 ? 'im grünen Bereich' : p >= 40 ? 'im gelben Bereich' : 'im roten Bereich'; }
  function stuckTxt(r) { return (r.f || 0) + ' Fehlversuch' + (r.f === 1 ? '' : 'e') + (r.a ? ', mit Lösungshilfe' : r.ok ? ', dann gelöst' : ', noch nicht gelöst'); }

  var pill, panel;
  var HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.5 3 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3.1 1.6-1.9 3.1-3.1 5.2-3.1 3.8 0 5.9 4 4.4 7.3C19.5 16.4 12 21 12 21z"/></svg>';
  function paint(hit) {
    var p = energy();
    if (p === null) { if (pill) pill.hidden = true; return; }
    if (!pill) {
      pill = mk('button', 'lp-pill'); pill.type = 'button';
      pill.setAttribute('aria-expanded', 'false');
      pill.innerHTML = HEART + '<span class="lp-bar"><i></i></span><b></b>';
      pill.onclick = function () { var o = panel.hidden; panel.hidden = !o; pill.setAttribute('aria-expanded', String(o)); if (o) fillPanel(); };
      panel = mk('div', 'lp-panel'); panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Lernenergie');
      document.body.append(pill, panel);
      if (C.bottom) { pill.style.setProperty('--lp-b', C.bottom + 'px'); panel.style.setProperty('--lp-b', C.bottom + 'px'); }
    }
    pill.hidden = false;
    pill.className = 'lp-pill z-' + zone(p) + (hit ? ' hit' : '');
    pill.querySelector('i').style.width = p + '%';
    pill.querySelector('b').textContent = p + ' %';
    pill.setAttribute('aria-label', 'Lernenergie ' + p + ' Prozent, ' + zoneTxt(p) + '. Tippen für Details.');
    if (hit) setTimeout(function () { pill && pill.classList.remove('hit'); }, 700);
    if (panel && !panel.hidden) fillPanel();
  }
  function fillPanel() {
    var p = energy(), s = stuck();
    panel.innerHTML = '<button class="lp-x" type="button" aria-label="Schließen">×</button><h4>Deine Lernenergie: ' + p + ' %</h4>' +
      '<p>Richtig beim ersten Versuch hält deine Energie voll. Jeder Fehlversuch kostet etwas. Mit guten Antworten bei den nächsten Aufgaben steigt sie wieder.</p>' +
      (s.length ? '<p><b>Hier hat es gehakt:</b></p><ul>' + s.slice(0, 8).map(function (r) { return '<li>' + esc(r.l) + ' <span>(' + stuckTxt(r) + ')</span></li>'; }).join('') + '</ul>' : '<p>Bisher keine Aufgabe mit mehreren Fehlversuchen.</p>') +
      '<p class="lp-small">Der Stand erscheint auch in deiner Ergebnis-PDF.</p>';
    panel.querySelector('.lp-x').onclick = function () { panel.hidden = true; pill.setAttribute('aria-expanded', 'false'); };
  }

  /* ---------- Hinweis und Hilfe ---------- */
  function findInfo(c) {
    var out = [];
    [].forEach.call(c.querySelectorAll('details.info, .info-box, .infobody'), function (d) { if (out.indexOf(d) < 0) out.push(d); });
    var skip = function (n) { return !n.matches || n.matches('.task, article.task, h2, h3, header, nav, .st-head, .pagehead, .modnav, .pager, .lp-hint, .lp-up, .lp-pill, .lp-panel, .lp-kifrei, script, style') || txt(n.textContent).length < 80; };
    var node = c, levels = 0;
    while (!out.length && node && node !== document.body && levels < 3) {
      var sib = node.previousElementSibling, n = 0;
      while (sib && out.length < 2 && n < 8) { if (!skip(sib)) out.push(sib); sib = sib.previousElementSibling; n++; }
      node = node.parentElement; levels++;
    }
    return out;
  }
  function markInfo(list) {
    var any = 0;
    list.forEach(function (el) {
      if (el.tagName === 'DETAILS') el.open = true;
      var p = el.closest && el.closest('details'); if (p) p.open = true;
      [].forEach.call(el.querySelectorAll('b, strong, mark, dfn, .term, .key, em'), function (b) { if (txt(b.textContent).length > 1) { b.classList.add('lp-mark'); any++; } });
    });
    if (!any) list.forEach(function (el) { el.classList.add('lp-markbox'); });
    if (list[0]) list[0].scrollIntoView({ behavior: 'smooth', block: 'start' });
    return any;
  }
  function clearHint(c, key) { if (!c) return; [].forEach.call(c.querySelectorAll('.lp-hint'), function (n) { if (!key || n.dataset.k === key) n.remove(); }); }
  function showHint(key, c, at0) {
    if (!c || [].some.call(c.querySelectorAll('.lp-hint'), function (n) { return n.dataset.k === key; })) return;
    var box = mk('div', 'lp-hint'); box.dataset.k = key;
    box.setAttribute('role', 'status');
    box.innerHTML = '<p><b>Bitte lies dir die Information noch einmal genau durch</b> und versuche dann, die Aufgabe zu lösen.</p><button class="lp-help" type="button">Hilfe anzeigen</button><p class="lp-helpnote" hidden></p>';
    var foot = c.querySelector('.ex-foot') || null;
    var fbs = c.querySelectorAll('.fb'); var fb = fbs.length ? fbs[fbs.length - 1] : null;
    var at = at0 || foot || fb;
    if (at && at.parentNode) at.parentNode.insertBefore(box, at.nextSibling); else c.appendChild(box);
    var btn = box.querySelector('.lp-help'), note = box.querySelector('.lp-helpnote');
    btn.onclick = function () {
      var list = (C.help && C.help(c)) || findInfo(c);
      if (!list.length) { note.hidden = false; note.textContent = 'Lies den Text über der Aufgabe noch einmal Satz für Satz. Achte auf die fett gedruckten Fachbegriffe.'; return; }
      var any = markInfo(list);
      note.hidden = false;
      note.textContent = any ? 'Die wichtigsten Stellen sind jetzt gelb markiert. Lies sie und versuche es dann noch einmal.' : 'Der wichtige Abschnitt ist jetzt gelb umrandet. Lies ihn und versuche es dann noch einmal.';
      E.t[key] && (E.t[key].h = 1); saveE();
    };
  }

  /* ---------- Ergebnisse melden ---------- */
  function fbRow(key, c) {
    if (C.feedback === false || !c || !c.closest) return;
    var t = c.closest('article.task, .task, .card') || c;
    var old = [].filter.call(t.querySelectorAll('.lp-fbrow'), function (n) { return n.dataset.k === key; })[0];
    if (old) return;
    var row = mk('div', 'lp-fbrow'); row.dataset.k = key; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Rückmeldung zu dieser Aufgabe, freiwillig, mehrere Antworten möglich');
    row.appendChild(mk('span', 'lp-fbl', 'Rückmeldung (freiwillig):'));
    var cur = function () { return String(F.v[key] || ''); };
    var put = function (c) { c = FORD.split('').filter(function (x) { return c.indexOf(x) >= 0; }).join(''); if (c) F.v[key] = c; else delete F.v[key]; saveF(); upd(); };
    var bs = [];
    FTH.forEach(function (o) {
      var b = mk('button', 'lp-fbb lp-th', thumb(o[2])); b.type = 'button'; b.setAttribute('aria-label', o[1]); b.title = o[1]; b.dataset.c = o[0];
      b.onclick = function () { var c = cur(); var had = c.indexOf(o[0]) >= 0; c = c.replace(/[gmn]/g, ''); put(had ? c : c + o[0]); };
      row.appendChild(b); bs.push(b);
    });
    FFL.forEach(function (o) {
      var b = mk('button', 'lp-fbb'); b.type = 'button'; b.textContent = o[1]; b.dataset.c = o[0];
      b.onclick = function () { var c = cur(); put(c.indexOf(o[0]) >= 0 ? c.replace(o[0], '') : c + o[0]); };
      row.appendChild(b); bs.push(b);
    });
    var note = mk('span', 'lp-fbn'); row.appendChild(note);
    function upd() { var c = cur(); bs.forEach(function (b) { b.setAttribute('aria-pressed', String(c.indexOf(b.dataset.c) >= 0)); }); note.textContent = c ? 'Danke! Bleibt auf deinem Gerät.' : ''; }
    upd(); t.appendChild(row);
  }
  function unsent() { return Object.keys(F.v).filter(function (k) { return F.s[k] !== F.v[k]; }); }
  function askSend() {
    if (!C.tally || document.querySelector('.lp-ask')) return;
    var u = unsent(); if (!u.some(function (k) { return F.o[k] !== F.v[k]; })) return;
    var list = '', used = [];
    u.forEach(function (k) { var e = k + ':' + F.v[k]; if ((list + ',' + e).length > 1500) return; list += (list ? ',' : '') + e; used.push(k); });
    var url = C.tally + (C.tally.indexOf('?') < 0 ? '?' : '&') + 'plattform=' + encodeURIComponent(SLUG) + '&feedback=' + encodeURIComponent(list);
    var box = mk('div', 'lp-ask'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'lp-ask-h');
    box.innerHTML = '<div class="lp-askin"><p id="lp-ask-h"><b>Feedback senden?</b> Damit hilfst du sehr, die Lernplattform zu verbessern!</p>' +
      '<p class="lp-askm">Gesendet werden nur der Name der Lernplattform und ' + (used.length === 1 ? 'deine Rückmeldung' : 'deine ' + used.length + ' Rückmeldungen') + ' zu den Aufgaben, kein Name und keine Klasse. Das Formular öffnet sich beim Dienst Tally in einem neuen Tab.</p>' +
      '<div class="lp-askb"><a class="lp-ok" target="_blank" rel="noopener noreferrer">Senden</a><button type="button" class="lp-no">Nein, danke</button></div></div>';
    var a = box.querySelector('a'); a.href = url;
    var close = function () { box.remove(); };
    a.onclick = function () { used.forEach(function (k) { F.s[k] = F.v[k]; }); u.forEach(function (k) { F.o[k] = F.v[k]; }); saveF(); setTimeout(close, 50); };
    box.querySelector('.lp-no').onclick = function () { u.forEach(function (k) { F.o[k] = F.v[k]; }); saveF(); close(); };
    box.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') box.querySelector('.lp-no').click(); });
    document.body.appendChild(box); a.focus();
  }
  function result(key, ok, label, c, at) {
    if (!key) return;
    try { fbRow(key, c); } catch (e) { }
    var r = E.t[key] || (E.t[key] = { f: 0, ok: false, l: label || key });
    if (label) r.l = txt(label);
    if (r.ok) { if (ok) clearHint(c, key); return; }
    if (ok) { r.ok = true; saveE(); clearHint(c, key); paint(false); return; }
    var s = snap(c);
    if (SNAP[key] === s) return;            /* nichts geändert: nicht noch einmal zählen */
    SNAP[key] = s;
    r.f = (r.f || 0) + 1; saveE(); paint(true);
    if (r.f >= 3) showHint(key, c, at);
  }
  function assist(key, label) { var r = E.t[key] || (E.t[key] = { f: 0, ok: false, l: label || key }); if (label) r.l = txt(label); if (!r.ok) { r.a = true; saveE(); paint(false); } }
  function fb(fbEl, cls) {
    if (!fbEl || !fbEl.id || Date.now() - lastCheck > 2500) return;
    var key = fbEl.id.replace(/^fb-/, '');
    if (C.ignore && new RegExp(C.ignore).test(key)) return;
    var c = fbEl.closest('article.task, .task') || fbEl.parentElement;
    var sec = c.closest('section'); var h2 = sec && sec.querySelector('h2');
    var num = c.querySelector('.num'); var h3 = c.querySelector('h3');
    var label = [h2 ? txt(h2.textContent) : '', (num && /\d/.test(num.textContent) ? 'Aufgabe ' + txt(num.textContent) + ': ' : '') + (h3 ? txt(h3.textContent) : '')].filter(Boolean).join(' · ');
    setTimeout(function () { if (cls !== 'ok' && /noch nicht alle|unsortiert|fehlen noch|fehlt noch|erst alle|noch keine|nicht vollständig/i.test(fbEl.textContent || '')) return; result(key, cls === 'ok', label, c, fbEl); }, 0);
  }

  /* ---------- Zusammenfassung für die Abgabe ---------- */
  function textLines() {
    var p = energy(), s = stuck(), L = ['', '== LERNENERGIE =='];
    if (p === null) { L.push('Noch keine Aufgabe geprüft.'); return L; }
    L.push('Lernenergie: ' + p + ' % (' + zoneTxt(p) + ')');
    if (s.length) { L.push('Hier hat es gehakt:'); s.forEach(function (r) { L.push('  - ' + r.l + ' (' + stuckTxt(r) + ')'); }); }
    else L.push('Keine Aufgabe mit mehreren Fehlversuchen.');
    return L;
  }
  /* voll = true beim Speichern einer Datei: zusätzlich e (Zusammenfassung für den Badge-Pass). w = Vor- und Nachname, Klasse. */
  function stateCode(voll) {
    if (WON) whoSync();
    var ls = {}; (C.keys || []).concat([EK, FK], ZON ? [ZK] : [], WON ? [WK] : []).forEach(function (k) { try { var v = localStorage.getItem(k); if (v != null) ls[k] = v; } catch (e) { } });
    var o = { s: SLUG, d: new Date().toISOString(), ls: ls };
    if (WON) { o.w = { n: W.n || '', k: W.k || '' }; if (voll) { try { o.e = ergebnis(); } catch (e) { } } }
    if (voll && window.LPD && LPD.img && Object.keys(LPD.img).length) o.img = LPD.img;  // Fotos der Abgaben (Arduino, src_tpl/ardu-pdf.js)
    return 'LPS0.' + b64u(JSON.stringify(o));
  }
  function htmlSummary() {
    var p = energy(), s = stuck();
    var h = '<h2>Lernenergie</h2>';
    if (p === null) h += '<p>Noch keine Aufgabe geprüft.</p>';
    else {
      var col = p >= 70 ? '#1f8a4c' : p >= 40 ? '#c98a00' : '#c23b2e';
      h += '<div style="display:flex;align-items:center;gap:12px;margin:8px 0"><div style="flex:0 0 260px;height:16px;border-radius:9px;background:#e4e8ea;overflow:hidden"><div style="height:100%;width:' + p + '%;background:' + col + '"></div></div><b>' + p + ' %</b> <span>(' + zoneTxt(p) + ')</span></div>';
      h += s.length ? '<p><b>Hier hat es gehakt:</b></p><ul>' + s.map(function (r) { return '<li>' + esc(r.l) + ' (' + stuckTxt(r) + ')</li>'; }).join('') + '</ul>' : '<p>Keine Aufgabe mit mehreren Fehlversuchen.</p>';
    }
    if (ZON && Z.log.length) h += '<h2>Meine Ziele</h2><table style="border-collapse:collapse;font-size:14px"><tr><th style="text-align:left;padding:4px 8px">Datum</th><th style="text-align:left;padding:4px 8px">Ziel</th><th style="text-align:left;padding:4px 8px">Ergebnis</th><th style="text-align:left;padding:4px 8px">Nächstes Mal</th></tr>' + zRows(10).map(function (g) { return '<tr><td style="padding:4px 8px;border-top:1px solid #ccc">' + dm(g.d) + '</td><td style="padding:4px 8px;border-top:1px solid #ccc">' + esc(zText(g)) + '</td><td style="padding:4px 8px;border-top:1px solid #ccc">' + (g.e ? ZE[g.e] : 'nicht eingeschätzt') + '</td><td style="padding:4px 8px;border-top:1px solid #ccc">' + esc(g.n || '') + '</td></tr>'; }).join('') + '</table>';
    zAfterSave();
    if (C.keys && C.keys.length) setTimeout(askSend, 700);
    if (C.keys && C.keys.length) h += '<script type="application/json" id="lp-state">' + stateCode(true) + '<\/script><p style="font-size:12px;color:#56676b">In dieser Datei steckt dein Arbeitsstand. Du kannst sie in der Lernplattform wieder hochladen und weiterarbeiten.</p>';
    return h;
  }
  var CP = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
  function clean(t) { return String(t || '').replace(/→/g, '->').replace(/−/g, '-').split('').filter(function (ch) { var c = ch.charCodeAt(0); return c === 10 || (c >= 32 && c <= 126) || (c >= 160 && c <= 255) || CP.indexOf(ch) >= 0; }).join(''); }
  function addSection(d) {
    var k = d.internal.scaleFactor, u = function (mm) { return mm * 72 / 25.4 / k; };
    var W = d.internal.pageSize.getWidth(), M = u(18), y = u(24);
    var p = energy(), s = stuck();
    d.addPage();
    d.setFont('helvetica', 'bold'); d.setFontSize(16); d.setTextColor(3, 85, 145);
    d.text(clean('Lernenergie und Übungsverlauf'), M, y); y += u(10);
    d.setFont('helvetica', 'normal'); d.setFontSize(10.5); d.setTextColor(20, 35, 47);
    if (p === null) { d.text('Noch keine Aufgabe geprüft.', M, y); y += u(8); }
    else {
      var col = p >= 70 ? [31, 138, 76] : p >= 40 ? [201, 138, 0] : [194, 59, 46];
      d.setFillColor(228, 232, 234); d.roundedRect(M, y - u(5), u(110), u(7), u(3), u(3), 'F');
      d.setFillColor(col[0], col[1], col[2]); d.roundedRect(M, y - u(5), Math.max(u(4), u(110) * p / 100), u(7), u(3), u(3), 'F');
      d.setFont('helvetica', 'bold'); d.setFontSize(13); d.text(p + ' %', M + u(115), y); d.setFont('helvetica', 'normal'); d.setFontSize(10.5);
      d.text(clean('(' + zoneTxt(p) + ')'), M + u(132), y); y += u(10);
      d.splitTextToSize(clean('Richtig beim ersten Versuch hält die Lernenergie voll. Jeder Fehlversuch kostet etwas, mit Lösungshilfe zählt eine Aufgabe nur wenig. Gute Antworten bei weiteren Aufgaben heben den Wert wieder.'), W - 2 * M).forEach(function (l) { d.text(l, M, y); y += u(5); });
      y += u(3);
      d.setFont('helvetica', 'bold'); d.text(clean(s.length ? 'Hier hat es gehakt:' : 'Keine Aufgabe mit mehreren Fehlversuchen.'), M, y); y += u(6); d.setFont('helvetica', 'normal');
      s.forEach(function (r) { d.splitTextToSize(clean('- ' + r.l + ' (' + stuckTxt(r) + ')'), W - 2 * M - u(4)).forEach(function (l, i) { if (y > d.internal.pageSize.getHeight() - u(20)) { d.addPage(); y = u(24); } d.text(l, M + (i ? u(3) : 0), y); y += u(5); }); });
    }
    if (ZON && Z.log.length) {
      var H = d.internal.pageSize.getHeight(), cw = [u(18), u(78), u(26), W - 2 * M - u(122)];
      y += u(8); if (y > H - u(40)) { d.addPage(); y = u(24); }
      d.setFont('helvetica', 'bold'); d.setFontSize(13); d.setTextColor(3, 85, 145); d.text(clean('Meine Ziele'), M, y); y += u(7);
      d.setFontSize(9.5); d.setTextColor(20, 35, 47); var x = M; ['Datum', 'Ziel', 'Ergebnis', 'Nächstes Mal'].forEach(function (t, i) { d.text(clean(t), x, y); x += cw[i]; }); y += u(2);
      d.setDrawColor(200, 206, 210); d.line(M, y, W - M, y); y += u(4.5); d.setFont('helvetica', 'normal');
      zRows(10).forEach(function (g) {
        var cols = [dm(g.d), zText(g), g.e ? ZE[g.e] : 'nicht eingeschätzt', g.n || ''].map(function (t, i) { return d.splitTextToSize(clean(t), cw[i] - u(2)); });
        var n = Math.max.apply(null, cols.map(function (c) { return c.length; })); if (y + n * u(4.3) > H - u(18)) { d.addPage(); y = u(24); }
        var x2 = M; cols.forEach(function (c, i) { d.text(c, x2, y); x2 += cw[i]; }); y += n * u(4.3) + u(1.5); d.line(M, y - u(3.2), W - M, y - u(3.2));
      });
    }
    if (C.keys && C.keys.length) { y += u(6); d.setFontSize(9); d.setTextColor(86, 103, 107); d.splitTextToSize(clean('In dieser PDF steckt dein Arbeitsstand. Über „PDF laden“ in der Lernplattform kannst du damit weiterarbeiten.'), W - 2 * M).forEach(function (l) { d.text(l, M, y); y += u(4.5); }); }
  }
  /* KI-Hinweis unten auf der letzten Seite jeder A4-PDF (seit 07.12.2026, wie in der Fußzeile der Seiten).
     Nicht im Badge-Nachweis für Bewerbungen (__lpSkip). Liegt 2,5 mm über dem Rand, unter den üblichen Fußzeilen (y ≤ 291 mm). */
  function kiLine(d, upm) {
    try {
      d.setPage(d.internal.getNumberOfPages());
      var W = d.internal.pageSize.getWidth(), H = d.internal.pageSize.getHeight();
      d.setFont('helvetica', 'normal'); d.setFontSize(7); d.setTextColor(110, 120, 124);
      d.text(clean('Erstellt mit Unterstützung von KI, geprüft von Daniel Beyrodt · CC BY-NC-SA 4.0'), W / 2, H - 2.5 * upm, { align: 'center' });
    } catch (e) { }
  }
  /* Name und Klasse klein oben auf jeder Seite, wenn die Plattform selbst kein Klassenfeld in ihre PDF druckt (seit 16.12.2026) */
  function whoLine(d, upm) {
    if (!WON || C.who.k || !(W.n || W.k)) return;
    try {
      for (var i = 1, n = d.internal.getNumberOfPages(); i <= n; i++) {
        d.setPage(i); d.setFont('helvetica', 'normal'); d.setFontSize(8.5); d.setTextColor(70, 84, 90);
        d.text(clean(W.n + ' · Klasse ' + W.k), d.internal.pageSize.getWidth() - 16 * upm, 8 * upm, { align: 'right' });
      }
    } catch (e) { }
  }
  function wrapPdf() {
    var ns = window.jspdf; if (!ns || !ns.jsPDF || ns.jsPDF.__lp) return;
    var J0 = ns.jsPDF;
    var J = function () {
      var d = new (Function.prototype.bind.apply(J0, [null].concat([].slice.call(arguments))))();
      var out = d.output.bind(d), sv = d.save && d.save.bind(d), done = false;
      var fin = function () {
        if (done || d.__lpSkip) return; done = true;  // __lpSkip: PDF ohne Arbeitsstand (Badge-Nachweis für Bewerbungen)
        try {
          var w = d.internal.pageSize.getWidth(), h = d.internal.pageSize.getHeight(), k = d.internal.scaleFactor, mm = function (v) { return v * k * 25.4 / 72; };
          if (Math.min(mm(w), mm(h)) >= 190 && Math.max(mm(w), mm(h)) >= 270) {
            if (C.pdfSection !== false) addSection(d);
            if (C.keys && C.keys.length) { d.setProperties({ keywords: stateCode(true) }); setTimeout(askSend, 700); zAfterSave(); }
            whoLine(d, w / mm(w));
            kiLine(d, w / mm(w));
          }
        } catch (e) { }
      };
      d.output = function () { fin(); return out.apply(null, arguments); };
      if (sv) d.save = function () { fin(); return sv.apply(null, arguments); };
      return d;
    };
    J.prototype = J0.prototype; for (var p in J0) { try { J[p] = J0[p]; } catch (e) { } } J.API = J0.API; J.__lp = 1;
    ns.jsPDF = J;
  }
  wrapPdf();

  /* ---------- Vor- und Nachname und Klasse: Pflicht vor dem Speichern (seit 16.12.2026, Badge-Pass mit strengem Abgleich) ----------
     LP_CFG.who = {n: [Selektoren Namensfeld], k: [Selektoren Klassenfeld] | null, f: [Feld Name, Feld Klasse] im Stand der Plattform (C.keys[0])}.
     Ohne who (Fortbildungen, AI Badge, Badge-Pass, Boards) ändert sich nichts. Speicher lp-wer:<kürzel> = {n, k, eins, p}, geht in den Arbeitsstand.
     lp-wer (ohne Kürzel) = zuletzt auf diesem Gerät eingetragen, nur als Vorschlag im Kasten. Plattformen ohne eigenes Klassenfeld bekommen es hier.
     Plattformen, deren Namensfeld auf einer anderen Seite liegt, setzen window.LPD.setWho(name, klasse). */
  var WON = !!(C.who && C.keys && C.keys.length), WK = 'lp-wer:' + SLUG, WD = 'lp-wer', W = {};
  try { W = JSON.parse(localStorage.getItem(WK) || '{}') || {}; } catch (e) { W = {}; }
  function saveW() { try { localStorage.setItem(WK, JSON.stringify(W)); } catch (e) { } }
  function wNorm(s) { return String(s == null ? '' : s).normalize('NFC').toLowerCase().replace(/[’‘´`ʼ]/g, "'").replace(/[\s.\-­‐-―]+/g, ''); }
  function wEls(list) { var r = []; (list || []).forEach(function (q) { [].forEach.call(document.querySelectorAll(q), function (n) { r.push(n); }); }); return r; }
  function wState(i) { try { var S = JSON.parse(localStorage.getItem(C.keys[0]) || 'null') || {}; return S[(C.who.f || ['name'])[i]]; } catch (e) { return ''; } }
  function wVal(i) {
    if (window.LPD && LPD.who) { try { var a = LPD.who(); if (a && a[i] != null) return txt(a[i]); } catch (e) { } }
    if (i && !C.who.k) return txt(W.k);
    var e = wEls(i ? C.who.k : C.who.n); return txt(e.length ? e[0].value : wState(i));
  }
  function whoSync() { var n = wVal(0), k = wVal(1); if (n !== (W.n || '') || k !== (W.k || '')) { W.n = n; W.k = k; saveW(); } }
  function wPass() { try { var p = JSON.parse(localStorage.getItem('awt-badges-v1') || 'null'); return p && p.name && p.kl ? { n: p.name, k: p.kl } : null; } catch (e) { return null; } }
  function wBadges() { return document.documentElement.classList.contains('lp-badges'); }
  function wTwo(n) { return txt(n).split(' ').filter(function (x) { return x.replace(/[^A-Za-zÀ-ɏ]/g, '').length; }).length > 1; }
  function wSame(a, b) { return wNorm(a.n) === wNorm(b.n) && wNorm(a.k) === wNorm(b.k); }
  function whoOpen() {
    whoSync(); if (!wNorm(W.k) || !(wTwo(W.n) || (W.eins && W.eins === wNorm(W.n)))) return true;
    var p = wBadges() && wPass(); return !!(p && !wSame(p, W) && W.p !== wNorm(p.n) + '|' + wNorm(p.k));
  }
  function whoSet(n, k) {
    W.n = n; W.k = k; saveW(); try { localStorage.setItem(WD, JSON.stringify({ n: n, k: k })); } catch (e) { }
    if (window.LPD && LPD.setWho) { try { LPD.setWho(n, k); } catch (e) { } }
    [[C.who.n, n], [(C.who.k || []).concat(['#lpKl']), k]].forEach(function (x) { wEls(x[0]).forEach(function (el) { el.value = x[1]; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }); });
    W.n = n; W.k = k; saveW();
  }
  function whoDlg(cont) {
    whoSync(); var p = wPass(), dev = {}; try { dev = JSON.parse(localStorage.getItem(WD) || '{}') || {}; } catch (e) { }
    var sug = p || dev, n0 = W.n || sug.n || '', k0 = W.k || sug.k || '';
    if (sug.n && !wTwo(n0) && wNorm(sug.n).indexOf(wNorm(n0)) === 0) n0 = sug.n;
    var diff = p && (W.n || W.k) && !wSame(p, { n: n0, k: k0 });
    var box = zDlg('<p id="lp-z-h" class="lp-zh"><b>Vor- und Nachname und Klasse</b></p><p>Trag beides ein, bevor du speicherst. Es steht dann auf deiner Datei.</p>' +
      (p && diff ? '<p class="lpb lp-znext">In deinem Badge-Pass steht: <b>' + esc(p.n) + ', Klasse ' + esc(p.k) + '</b>. <button type="button" class="lp-no" data-z="pass">So übernehmen</button></p>' : '<p class="lpb lp-askm">Schreib beides so wie in deinem Badge-Pass, sonst nimmt der Pass die Datei nicht an.</p>') +
      '<label class="lp-zin"><span>Vor- und Nachname</span><input type="text" id="lpWn" maxlength="40" autocomplete="name" required value="' + esc(n0) + '" placeholder="z. B. Mia Schulz"></label>' +
      '<label class="lp-zin"><span>Klasse</span><input type="text" id="lpWk" maxlength="10" autocomplete="off" required value="' + esc(k0) + '" placeholder="z. B. 8b"></label>' +
      '<div class="lp-pdfwarn">' + warnHtml() + '</div><p class="lp-znote" aria-live="polite"></p><div class="lp-askb"><button type="button" class="lp-ok" data-z="ok">Weiter zum Speichern</button><button type="button" class="lp-no" data-z="skip">Abbrechen</button></div>');
    var q = function (s) { return box.querySelector(s); }, n = q('#lpWn'), k = q('#lpWk'), note = q('.lp-znote'), eins = null;
    if (q('[data-z="pass"]')) q('[data-z="pass"]').onclick = function () { n.value = p.n; k.value = p.k; };
    q('[data-z="skip"]').onclick = function () { box.remove(); };
    var ok = q('[data-z="ok"]'); ok.onclick = function () {
      var a = txt(n.value), b = txt(k.value);
      if (!wNorm(a)) { note.textContent = 'Trag deinen Vor- und Nachnamen ein.'; n.focus(); return; }
      if (!wTwo(a) && eins !== wNorm(a)) { eins = wNorm(a); note.textContent = 'Da fehlt noch ein Teil deines Namens. Hast du nur einen Namen, tippe noch einmal auf „Weiter zum Speichern“.'; n.focus(); return; }
      if (!wNorm(b)) { note.textContent = 'Trag deine Klasse ein, zum Beispiel 8b.'; k.focus(); return; }
      if (!wTwo(a)) W.eins = wNorm(a); else delete W.eins;
      if (p) W.p = wNorm(p.n) + '|' + wNorm(p.k);
      whoSet(a, b); box.remove(); if (cont) cont();
    };
    [n, k].forEach(function (i) { i.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); ok.click(); } }); });
    (n.value && wTwo(n.value) ? k : n).focus();
  }
  /* Klassenfeld neben dem Namensfeld, wo die Plattform keins hat */
  function whoField() {
    if (!WON || C.who.k) return; var n = wEls(C.who.n)[0]; if (!n || document.getElementById('lpKl')) return;
    var l0 = document.querySelector('label[for="' + n.id + '"]'), l = mk('label', l0 ? l0.className : '', l0 && l0.querySelector('b') ? '<b>Klasse</b>' : 'Klasse'); l.htmlFor = 'lpKl';
    var i = mk('input', n.className); i.type = 'text'; i.id = 'lpKl'; i.maxLength = 10; i.autocomplete = 'off'; i.placeholder = 'z. B. 8b'; i.value = W.k || '';
    i.oninput = function () { W.k = txt(i.value); saveW(); };
    n.parentNode.insertBefore(l, n.nextSibling); l.parentNode.insertBefore(i, l.nextSibling);
  }
  function isSave(b) { var t = txt(b.textContent); return /PDF|Lernnachweis|Planungsmappe/i.test(t) && /speicher|erstell|herunter|sichern/i.test(t) && !/laden|^weiter|ohne Namen/i.test(t); }
  /* Warnhinweis an jedem Speicherknopf (Daniel, 18.12.2026): nicht in Notability speichern, sondern als Datei.
     Eine aus Notability wieder exportierte PDF verliert den Arbeitsstand (LPS0 in den PDF-Eigenschaften) und der Badge-Pass nimmt sie nicht an. */
  var WARN_SVG = '<svg viewBox="0 0 48 43" aria-hidden="true"><path d="M24 2.5 46 40.5H2Z" fill="#f9c80e" stroke="#111" stroke-width="3.2" stroke-linejoin="round"/><path d="M24 14v15" stroke="#111" stroke-width="5" stroke-linecap="round"/><circle cx="24" cy="35" r="2.9" fill="#111"/></svg>';
  function warnHtml() {
    return WARN_SVG + '<p><b>Achtung: Nicht in Notability speichern!</b> Speichere die PDF direkt als Datei, zum Beispiel in der App „Dateien“. ' +
      'Eine PDF, die du in Notability ablegst und wieder exportierst, verliert deinen Arbeitsstand' + (WON ? ' und lässt sich im Badge-Pass nicht eintragen.' : ' und lässt sich hier nicht mehr laden.') + '</p>';
  }
  function mountWarn() {
    if (C.pdfWarn === false) return;
    [].forEach.call(document.querySelectorAll('button'), function (b) {
      if (b.dataset.lpWarn || b.id === 'nwGo' || b.id === 'bpBtn' || b.closest('.lp-ask, .lp-up, .lps, .lps-side, .lp-panel, .lp-pdfwarn') || !(isSave(b) || /^(Lernstand als PDF|Weiterarbeiten: PDF speichern)/.test(txt(b.textContent)))) return;
      b.dataset.lpWarn = '1';
      var t = b; while (t.parentNode && t.parentNode !== document.body && /flex|grid|inline/.test(getComputedStyle(t.parentNode).display) && t.parentNode.children.length < 5) t = t.parentNode;
      var nx = t.nextElementSibling; if (nx && nx.classList.contains('lp-pdfwarn')) return;
      var w = mk('div', 'lp-pdfwarn'); w.setAttribute('role', 'note'); w.innerHTML = warnHtml(); t.parentNode.insertBefore(w, t.nextSibling);
    });
  }
  if (WON) document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest && ev.target.closest('button'); if (!b || b.closest('.lp-ask, .lp-up, .lps, .lps-side, .lp-panel') || !isSave(b) || !whoOpen()) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    var t = txt(b.textContent), go = function () { if (!b.isConnected) b = [].filter.call(document.querySelectorAll('button'), function (x) { return txt(x.textContent) === t; })[0]; if (b) b.click(); };
    whoDlg(function () { if (b.isConnected) go(); else setTimeout(go, 60); });
  }, true);

  /* ---------- Zusammenfassung für den Badge-Pass (seit 16.12.2026) ----------
     Steckt als e im Arbeitsstand jeder gespeicherten Datei, der Badge-Pass legt sie ab, die Seite „Auswertung Badge-Pässe“ zeigt sie Lehrkräften.
     Quelle: window.LPD, gesetzt in der Plattform. Entweder {T, S, ids, label, done} (Aufgaben-Plattformen) oder {tasks()} und optional prog(), lv(), dry(), test().
     e = {v, p Fortschritt %, d/n erledigt/gesamt, r/rn richtig/geprüfte Aufgaben, le Lernenergie, k [[Kapitel, erledigt, gesamt]], a [Aufgaben], lv, dry, t Test %}.
     Aufgabe = {l Titel, s 1 erledigt, g 1 automatisch geprüft, f Fehlversuche, h Hilfen (T Tipp, E Teillösung, L Lösung gezeigt, M Musterlösung verglichen, I Info-Hilfe), t offene Antwort}. Ohne Fotos und Zeichnungen. */
  var TMAX = 4000;
  function eTasks() {
    var D = window.LPD; if (!D) return [];
    if (D.tasks) return D.tasks().map(function (x) { return x; });
    var S = D.S, help = S.help || {}, tip = S.tip || {}, mus = S.muster || {};
    return D.ids.map(function (id) {
      var t = D.T[id], o = { id: id, l: D.label[id], s: D.done(id) ? 1 : 0, h: '' }, a = (S.a || {})[id];
      var frei = /^(open|est|draw|plan)$/.test(t.type); if (!frei) o.g = 1;
      if (help[id] || tip['q-' + id]) o.h += help[id] === 2 ? 'TE' : 'T'; if (mus[id]) o.h += 'M';
      if (t.type === 'open') o.t = String(a || '').trim();
      else if (t.type === 'est' && a != null) o.t = 'Schätzung: ' + a + ' ' + (t.unit || '');
      else if (t.type === 'draw' && a && a.t) o.t = t.fields.map(function (f, i) { return (a.t[i] || '').trim() ? f + ': ' + a.t[i].trim() : ''; }).filter(Boolean).join('\n');
      else if (t.type === 'plan') o.t = t.f.map(function (fd) { var v = String((S.bp || {})[fd[0]] || '').trim(); return v ? fd[1].split(/[:?(]/)[0].trim() + ': ' + v : ''; }).filter(Boolean).join('\n');
      return o;
    }).concat(D.extra ? D.extra() : []);
  }
  function ergebnis() {
    var D = window.LPD || {}, A = eTasks(), seen = {}, ch = [], o = { v: 1 };
    A.forEach(function (a) { var r = E.t[a.id]; if (r) { seen[a.id] = 1; if (r.f) a.f = r.f; if (r.a && !/[EL]/.test(a.h || '')) a.h = (a.h || '') + 'L'; if (r.h) a.h = (a.h || '') + 'I'; if (!a.l) a.l = r.l; } });
    if (!D.nurTasks) Object.keys(E.t).forEach(function (k) { if (seen[k]) return; var r = E.t[k]; A.push({ l: r.l || k, s: r.ok ? 1 : 0, g: 1, f: r.f || 0, h: (r.a ? 'L' : '') + (r.h ? 'I' : '') }); });
    try { ch = ((window.LPShell && LPShell.chapters && LPShell.chapters()) || []).filter(function (c) { return c && c.total > 0; }); } catch (e) { }
    var d = ch.reduce(function (x, c) { return x + c.done; }, 0), n = ch.reduce(function (x, c) { return x + c.total; }, 0);
    var g = A.filter(function (a) { return a.g; });
    o.n = A.length; o.d = A.filter(function (a) { return a.s; }).length; o.rn = g.length; o.r = g.filter(function (a) { return a.s; }).length;
    var pr = D.prog ? D.prog() : null; o.p = pr != null && !isNaN(pr) ? Math.round(pr) : n ? Math.round(100 * d / n) : o.n ? Math.round(100 * o.d / o.n) : 0;
    o.le = energy(); if (ch.length) o.k = ch.map(function (c) { return [txt(c.label), c.done, c.total]; });
    o.a = A.map(function (a) { var x = { l: txt(a.l).slice(0, 160), s: a.s ? 1 : 0 }; if (a.g) x.g = 1; if (a.f) x.f = a.f; if (a.h) x.h = a.h; if (a.t) x.t = String(a.t).slice(0, TMAX); return x; });
    ['lv', 'dry', 'test'].forEach(function (k) { if (D[k]) { var v = D[k](); if (v != null) o[k] = v; } });
    return o;
  }

  /* ---------- Stundenziel (seit 29.11.2026, Karte „Mein Ziel“) ----------
     Einmal pro Tag und überspringbar: Kasten „Mein Ziel heute“ mit Kapiteln (aus LPShell) und freiem Feld. Beim Speichern der PDF bzw. des
     Lernnachweises „Geschafft?“ (ja/teilweise/nein, Kapitel als Vorschlag aus dem Stand), danach freiwillig „Nächstes Mal starte ich mit …“.
     Protokoll in lp-ziel:<kürzel> = {log:[{d:'JJJJ-MM-TT', z, k:[[id, Name]], ke:{id:1|0}, e:'j'|'t'|'n'|null, n}], seen:'JJJJ-MM-TT'}.
     Kommt in den Arbeitsstand (LPS0). Nichts wird gesendet. Abschalten mit LP_CFG.ziel = false (Boards, Fortbildungen, AI Badge, Badge-Pass). */
  var ZK = 'lp-ziel:' + SLUG, Z;
  try { Z = JSON.parse(localStorage.getItem(ZK) || '{}') || {}; } catch (e) { Z = {}; }
  Z.log = Array.isArray(Z.log) ? Z.log : [];
  var ZON = C.ziel !== false && !!(C.keys && C.keys.length);
  var ZE = { j: 'geschafft', t: 'teilweise', n: 'noch offen' };
  var CUP = '<svg viewBox="0 0 24 24" aria-hidden="true" class="lp-cup"><path fill="currentColor" d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.3A5 5 0 0 1 13 14.9V17h3v2H8v-2h3v-2.1A5 5 0 0 1 8.3 12H8a4 4 0 0 1-4-4V5h3V3zm0 4H6v1a2 2 0 0 0 1.2 1.8A5 5 0 0 1 7 8V7zm10 0v1a5 5 0 0 1-.2 1.8A2 2 0 0 0 18 8V7h-1zM6 20h12v2H6z"/></svg>';
  function saveZ() { try { localStorage.setItem(ZK, JSON.stringify(Z)); } catch (e) { } }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function dm(iso) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''); return m ? m[3] + '.' + m[2] + '.' : ''; }
  function zCur() { var l = Z.log[Z.log.length - 1]; return l && l.e == null && l.d === today() ? l : null; }
  function zPrev() { for (var i = Z.log.length - 1; i >= 0; i--) { var l = Z.log[i]; if (l.d === today()) continue; return l; } return null; }
  function zChapters() { var L = []; try { L = window.LPShell && LPShell.chapters ? LPShell.chapters() : []; } catch (e) { } return (L || []).filter(function (c) { return c && c.total > 0 && !c.lock; }); }
  function zChapDone(id) { var c = zChapters().filter(function (x) { return String(x.id) === String(id); })[0]; return !!(c && c.total > 0 && c.done >= c.total); }
  function zText(g) { var k = (g.k || []).map(function (x) { return x[1]; }).join(', '); return [g.z, k ? 'Kapitel: ' + k : ''].filter(Boolean).join(' · '); }
  var zchip = null;
  function zPaint() {
    if (!ZON) return; var g = zCur();
    if (!zchip) { zchip = mk('button', 'lp-zchip'); zchip.type = 'button'; zchip.onclick = function () { zShow('view'); }; document.body.appendChild(zchip); if (C.bottom) zchip.style.setProperty('--lp-b', C.bottom + 'px'); }
    zchip.hidden = !g; if (!g) return;
    var t = zText(g); zchip.innerHTML = CUP + '<span>' + esc(t.length > 34 ? t.slice(0, 32) + ' …' : t) + '</span>';
    zchip.setAttribute('aria-label', 'Mein Ziel heute: ' + t + '. Tippen zum Ansehen oder Ändern.');
  }
  function zDlg(inner) {
    var old = document.querySelector('.lp-zdlg'); if (old) old.remove();
    var box = mk('div', 'lp-ask lp-zdlg'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'lp-z-h');
    box.innerHTML = '<div class="lp-askin">' + inner + '</div>'; document.body.appendChild(box);
    box.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { var n = box.querySelector('[data-z="spaeter"],[data-z="zu"],[data-z="skip"]'); if (n) n.click(); } });
    return box;
  }
  function zShow(mode) {
    var prev = zPrev(), cur = zCur(), ch = zChapters(), h = '';
    h += '<p id="lp-z-h" class="lp-zh">' + CUP + '<b>Mein Ziel heute</b></p>';
    if (mode === 'view' && cur) {
      h += '<p>' + esc(zText(cur)) + '</p><p class="lp-askm">Am Ende fragt die Lernplattform beim Speichern, ob du dein Ziel geschafft hast.</p>' +
        '<div class="lp-askb"><button type="button" class="lp-ok" data-z="aendern">Ziel ändern</button><button type="button" class="lp-no" data-z="zu">Schließen</button></div>';
    } else {
      if (prev && prev.e !== 'j' && !cur) h += '<div class="lp-zprev"><p>Dein Ziel vom ' + dm(prev.d) + ': <b>' + esc(zText(prev)) + '</b> – ' + (prev.e === 't' ? 'teilweise geschafft' : 'noch offen') + '</p>' +
        '<div class="lp-askb"><button type="button" class="lp-ok" data-z="weiter">Weiter daran arbeiten</button><button type="button" class="lp-no" data-z="neu">Neues Ziel</button></div></div>';
      var last = Z.log[Z.log.length - 1];
      if (last && last.n) h += '<p class="lp-znext">Nächstes Mal starte ich mit: <b>' + esc(last.n) + '</b></p>';
      h += '<div class="lp-zform"' + (prev && prev.e !== 'j' && !cur ? ' hidden' : '') + '>';
      if (ch.length) h += '<p class="lp-askm">Kapitel, die ich heute schaffen will (freiwillig):</p><div class="lp-zch">' + ch.map(function (c) {
        var on = cur && (cur.k || []).some(function (x) { return String(x[0]) === String(c.id); });
        return '<label><input type="checkbox" value="' + esc(c.id) + '"' + (on ? ' checked' : '') + '><span>' + esc(c.label) + (c.done >= c.total ? ' <i>(schon erledigt)</i>' : ' <i>(' + c.done + '/' + c.total + ')</i>') + '</span></label>'; }).join('') + '</div>';
      h += '<label class="lp-zin"><span>Heute will ich …</span><input type="text" maxlength="120" autocomplete="off" value="' + esc(cur ? cur.z || '' : '') + '"></label>' +
        '<p class="lp-znote" aria-live="polite"></p><div class="lp-askb"><button type="button" class="lp-ok" data-z="fest">Ziel festlegen</button><button type="button" class="lp-no" data-z="spaeter">Später</button></div></div>';
    }
    var box = zDlg(h), q = function (s) { return box.querySelector(s); };
    var close = function () { Z.seen = today(); saveZ(); box.remove(); zPaint(); };
    var b;
    if ((b = q('[data-z="zu"]'))) b.onclick = function () { box.remove(); };
    if ((b = q('[data-z="aendern"]'))) b.onclick = function () { box.remove(); zShow('start'); };
    if ((b = q('[data-z="spaeter"]'))) b.onclick = close;
    if ((b = q('[data-z="neu"]'))) b.onclick = function () { q('.lp-zprev').hidden = true; q('.lp-zform').hidden = false; var i = q('.lp-zin input'); if (i) i.focus(); };
    if ((b = q('[data-z="weiter"]'))) b.onclick = function () { Z.log.push({ d: today(), z: prev.z || '', k: (prev.k || []).slice(), e: null }); Z.log = Z.log.slice(-30); close(); };
    if ((b = q('[data-z="fest"]'))) b.onclick = function () {
      var z = txt(q('.lp-zin input').value).slice(0, 120), k = [].map.call(box.querySelectorAll('.lp-zch input:checked'), function (i) { var c = ch.filter(function (x) { return String(x.id) === i.value; })[0]; return [i.value, c ? txt(c.label) : i.value]; });
      if (!z && !k.length) { q('.lp-znote').textContent = 'Schreib dein Ziel auf oder hake ein Kapitel an. Oder tippe auf „Später“.'; return; }
      if (cur) { cur.z = z; cur.k = k; } else Z.log.push({ d: today(), z: z, k: k, e: null });
      Z.log = Z.log.slice(-30); close();
    };
    var f = box.querySelector('.lp-askb button'); if (f) f.focus();
  }
  function zRate(g, cont) {
    var h = '<p id="lp-z-h" class="lp-zh">' + CUP + '<b>Geschafft?</b></p><p>Dein Ziel: ' + esc(zText(g)) + '</p>';
    if ((g.k || []).length) h += '<div class="lp-zch">' + g.k.map(function (x) { return '<label><input type="checkbox" value="' + esc(x[0]) + '"' + (zChapDone(x[0]) ? ' checked' : '') + '><span>' + esc(x[1]) + ' geschafft</span></label>'; }).join('') + '</div><p class="lp-askm">Der Haken ist ein Vorschlag aus deinem Stand. Ändere ihn, wenn er nicht stimmt.</p>';
    h += '<div class="lp-zres" role="group" aria-label="Ziel geschafft?"><button type="button" data-e="j">Ja</button><button type="button" data-e="t">Teilweise</button><button type="button" data-e="n">Nein</button></div>' +
      '<label class="lp-zin"><span>Nächstes Mal starte ich mit … (freiwillig)</span><input type="text" maxlength="120" autocomplete="off"></label>' +
      '<p class="lp-znote" aria-live="polite"></p><div class="lp-askb"><button type="button" class="lp-ok" data-z="ok">' + (cont ? 'Weiter zum Speichern' : 'Fertig') + '</button><button type="button" class="lp-no" data-z="skip">Überspringen</button></div>';
    var box = zDlg(h), q = function (s) { return box.querySelector(s); }, e = null;
    var sug = function () { var cb = box.querySelectorAll('.lp-zch input'); if (!cb.length) return; var n = [].filter.call(cb, function (c) { return c.checked; }).length; if (!g.z) setE(n === cb.length ? 'j' : n ? 't' : 'n'); };
    var setE = function (v) { e = v; [].forEach.call(box.querySelectorAll('.lp-zres button'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.e === v)); }); };
    [].forEach.call(box.querySelectorAll('.lp-zres button'), function (b) { b.onclick = function () { setE(b.dataset.e); }; });
    [].forEach.call(box.querySelectorAll('.lp-zch input'), function (c) { c.onchange = sug; }); sug();
    var done = function () { box.remove(); zPaint(); if (cont) cont(); };
    q('[data-z="skip"]').onclick = done;
    q('[data-z="ok"]').onclick = function () {
      if (!e) { q('.lp-znote').textContent = 'Tippe auf Ja, Teilweise oder Nein.'; return; }
      g.e = e; g.ke = {}; [].forEach.call(box.querySelectorAll('.lp-zch input'), function (c) { g.ke[c.value] = c.checked ? 1 : 0; });
      var n = txt(q('.lp-zin input').value).slice(0, 120); if (n) g.n = n; saveZ(); done();
    };
    var f = box.querySelector('.lp-zres button'); if (f) f.focus();
  }
  var zBusy = false, zAsked = 0;
  document.addEventListener('click', function (ev) {
    if (!ZON || zBusy) return;
    var b = ev.target && ev.target.closest && ev.target.closest('button, a'); if (!b || b.closest('.lp-ask, .lp-up, .lps, .lps-side, .lp-panel')) return;
    var t = b.textContent || '';
    if (!(/PDF|Lernnachweis|Planungsmappe/i.test(t) && /speicher|erstell|herunter|sichern/i.test(t)) || /laden|hochladen/i.test(t)) return;
    var g = zCur(); if (!g) return;
    ev.preventDefault(); ev.stopImmediatePropagation(); zAsked = Date.now();
    zRate(g, function () { zBusy = true; try { b.click(); } finally { zBusy = false; } });
  }, true);
  function zAfterSave() { if (!ZON || Date.now() - zAsked < 8000) return; var g = zCur(); if (g) setTimeout(function () { if (!document.querySelector('.lp-ask')) zRate(g, null); }, 900); }
  function zRows(n) { return Z.log.slice(-(n || 10)); }
  function zBoot() { if (!ZON) return; zPaint(); if (Z.seen !== today() && !zCur()) setTimeout(function () { if (!document.querySelector('.lp-ask')) zShow('start'); }, 900); }

  /* ---------- Aus PDF oder HTML weiterarbeiten ---------- */
  function codeFrom(text) {
    var all = (text.match(/LPS0\.[A-Za-z0-9_-]{20,}/g) || []).sort(function (a, b) { return b.length - a.length; });
    for (var i = 0; i < all.length; i++) for (var cut = 0; cut <= 4; cut++) { var c = all[i].slice(0, all[i].length - cut); try { var o = JSON.parse(unb64u(c.slice(5))); if (o && o.ls) return o; } catch (e) { } }
    return null;
  }
  function mountUpload(anchor, mode) {
    if (!anchor || anchor.dataset.lpUp) return; anchor.dataset.lpUp = '1';
    var accept = C.accept || '.pdf,application/pdf', label = C.uploadLabel || 'PDF laden';
    var lab = mk('label', 'lp-btn'); lab.innerHTML = esc(label) + '<input type="file" accept="' + accept + '">';
    var note = mk('p', 'lp-note'); note.hidden = true; note.setAttribute('aria-live', 'polite');
    var inp = lab.querySelector('input'), pending = null;
    inp.onchange = function () {
      var f = inp.files && inp.files[0]; inp.value = ''; if (!f) return;
      note.hidden = false; note.textContent = 'Datei wird gelesen …';
      f.arrayBuffer().then(function (buf) {
        var o = codeFrom(new TextDecoder('latin1').decode(new Uint8Array(buf)));
        if (!o) { note.textContent = C.noCodeText || 'In dieser Datei steckt kein Arbeitsstand. Das klappt nur mit Dateien, die du hier in der Lernplattform gespeichert hast. Bildschirmfotos oder Dateien, die du aus Notability wieder exportiert hast, enthalten ihn nicht. Speichere die PDF deshalb direkt als Datei, nicht in Notability.'; return; }
        if (o.s !== SLUG) { note.textContent = 'Diese Datei gehört zu einer anderen Lernplattform.'; return; }
        pending = o;
        var dt = new Date(o.d), when = isNaN(dt) ? '' : ' vom ' + dt.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' Uhr';
        note.innerHTML = 'Gefunden: Arbeitsstand' + esc(when) + '. Dein aktueller Stand auf diesem Gerät wird ersetzt. <button type="button" class="lp-ok">Ja, Stand laden</button>';
        note.querySelector('.lp-ok').onclick = function () {
          try { Object.keys(pending.ls).forEach(function (k) { localStorage.setItem(k, pending.ls[k]); }); }
          catch (e) { note.textContent = 'Speichern auf diesem Gerät ist nicht möglich (zum Beispiel im privaten Fenster).'; return; }
          note.textContent = 'Geladen. Die Seite startet neu …'; try { sessionStorage.setItem('lp-geladen', SLUG); } catch (e) { }
          Promise.resolve(pending.img && window.LPD && LPD.setImg ? LPD.setImg(pending.img) : 0).catch(function () { }).then(function () { setTimeout(function () { location.reload(); }, 400); });
        };
      }).catch(function () { note.textContent = 'Die Datei konnte nicht gelesen werden.'; });
    };
    if (mode === 'row') { anchor.parentNode.appendChild(lab); anchor.parentNode.parentNode.insertBefore(note, anchor.parentNode.nextSibling); }
    else {
      var box = mk('div', 'lp-up'); box.innerHTML = '<p><b>' + esc(C.uploadTitle || 'Mit gespeicherter PDF weiterarbeiten') + '</b> ' + esc(C.uploadText || 'Lade die PDF hoch, die du hier gespeichert hast. Darin steckt dein Arbeitsstand.') + '</p>';
      box.appendChild(lab); box.appendChild(note);
      if (mode === 'append') anchor.appendChild(box); else anchor.parentNode.insertBefore(box, anchor.nextSibling);
    }
  }
  function mountAnchors() {
    (C.anchors || []).forEach(function (a) {
      [].forEach.call(document.querySelectorAll(a.sel), function (n) { var t = a.closest ? n.closest(a.closest) : n; if (t) mountUpload(t, a.mode); });
    });
  }
  var mt = null;
  function boot() {
    wrapPdf(); mountAnchors(); mountWarn(); whoField(); paint(false); zBoot();
    var wt = null; new MutationObserver(function () { clearTimeout(wt); wt = setTimeout(mountWarn, 150); }).observe(document.body, { childList: true, subtree: true });
    /* nach „PDF laden“: Name und Klasse wieder in die Felder, falls der Stand der Plattform sie (noch) nicht enthielt */
    if (WON) { var neu = 0; try { neu = sessionStorage.getItem('lp-geladen') === SLUG; sessionStorage.removeItem('lp-geladen'); } catch (e) { } if (neu && W.n && !wVal(0)) whoSet(W.n, W.k || ''); else whoSync(); }
    if (C.anchors && C.anchors.length) new MutationObserver(function () { clearTimeout(mt); mt = setTimeout(mountAnchors, 120); }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.addEventListener('load', wrapPdf);

  window.LP = { result: result, assist: assist, fb: fb, textLines: textLines, htmlSummary: htmlSummary, energy: energy, stuck: stuck, stateCode: stateCode, _codeFrom: codeFrom, _askSend: askSend, _unsent: unsent, wer: function () { if (WON) whoSync(); return { n: W.n || '', k: W.k || '' }; }, ergebnis: ergebnis, _werFrage: function () { whoDlg(null); }, ziel: { log: function () { return Z.log; }, show: function () { zShow('start'); }, rate: function () { var g = zCur(); if (g) zRate(g, null); } } };
})();
