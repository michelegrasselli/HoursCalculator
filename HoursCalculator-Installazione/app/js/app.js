/* ============================================================
   HoursCalculator by MG — interfaccia ed eventi
   ============================================================ */
(function () {
  'use strict';

  var C = window.HCCalc;
  var STORE = 'hourscalculator.project.v1';
  var UI_STORE = 'hourscalculator.ui.v1';
  var RATES_FILE = 'costi-orari.txt';

  var state = {
    project: null,
    res: null,
    view: 'h',            // 'h' ore · 'eur' euro
    fileRates: null,      // costi letti da costi-orari.txt
    fileSrc: '',
    fileMissing: false,
    fileErrors: []
  };

  var $ = function (id) { return document.getElementById(id); };
  var hFmt = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2, useGrouping: 'always' });
  var eurFmt = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
  function fh(v) { return hFmt.format(C.round(v, 2)) + ' h'; }
  function feur(v) { return eurFmt.format(C.round(v, 2)); }
  function fnum(v) { return hFmt.format(C.round(v, 2)); }
  function fv(h, c) { return state.view === 'eur' ? feur(c) : fh(h); }
  function fin(v) { return v ? String(C.round(v, 4)).replace('.', ',') : '0'; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function slug(s) {
    return String(s || 'progetto').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'progetto';
  }
  function phaseById(id) { return state.project.phases.filter(function (p) { return p.id === id; })[0]; }
  function rateColor(id) { var m = state.res && state.res.rates[id]; return m ? m.color : '#94a3b8'; }

  /* ----------------------------- storage ----------------------------- */
  function load() {
    try {
      var raw = localStorage.getItem(STORE);
      if (raw) return C.normalize(JSON.parse(raw), state.fileRates);
    } catch (e) { /* dati corrotti: si riparte */ }
    return C.newProject(state.fileRates);
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state.project)); } catch (e) { /* storage pieno o bloccato */ }
  }
  function loadUi() {
    try {
      var u = JSON.parse(localStorage.getItem(UI_STORE) || '{}');
      if (u.view === 'eur') state.view = 'eur';
      if (u.ratesCollapsed) $('rates').classList.add('collapsed');
    } catch (e) { /* ignora */ }
  }
  function saveUi() {
    try {
      localStorage.setItem(UI_STORE, JSON.stringify({ view: state.view, ratesCollapsed: $('rates').classList.contains('collapsed') }));
    } catch (e) { /* ignora */ }
  }
  function snapshot() { return JSON.stringify(state.project); }
  function restore(snap) {
    state.project = C.normalize(JSON.parse(snap), state.fileRates);
    renderAll();
  }

  /* ---------------------------- file costi ---------------------------- */
  /** Carica costi-orari.txt come script (funziona anche aprendo index.html con doppio clic). */
  function loadRatesFile(done) {
    var sources = [RATES_FILE, '../' + RATES_FILE], i = 0, text = null, src = '';
    window.HC_COSTI = function (t) { if (text === null) text = String(t); };
    (function next() {
      if (text !== null || i >= sources.length) { done(text, src); return; }
      src = sources[i++];
      var s = document.createElement('script');
      s.src = src + '?t=' + Date.now();
      s.onload = s.onerror = function () { s.remove(); next(); };
      document.head.appendChild(s);
    })();
  }
  function applyRatesText(text, src) {
    var p = text !== null ? C.parseRatesText(text) : { rates: [], errors: [] };
    if (p.rates.length) {
      state.fileRates = p.rates; state.fileSrc = src; state.fileMissing = false; state.fileErrors = p.errors;
    } else {
      state.fileRates = C.fallbackRates(); state.fileSrc = ''; state.fileMissing = true; state.fileErrors = p.errors;
    }
  }
  /** copia nel progetto i costi del file (le categorie solo del progetto restano) */
  function ratesFromFile(fileRates) {
    var byId = {};
    state.project.rates.forEach(function (r) { byId[r.id] = r; });
    var out = fileRates.map(function (r) { return { id: r.id, name: r.name, rate: r.rate }; });
    var ids = {};
    out.forEach(function (r) { ids[r.id] = true; });
    state.project.rates.forEach(function (r) { if (!ids[r.id]) out.push(r); });
    state.project.rates = out;
  }

  /* ----------------------------- feedback ----------------------------- */
  var toastTimer = null;
  function toast(msg, undoSnap) {
    var t = $('toast');
    t.innerHTML = '<span>' + esc(msg) + '</span>' + (undoSnap ? '<button type="button">Annulla</button>' : '');
    t.hidden = false;
    if (undoSnap) {
      t.querySelector('button').onclick = function () { restore(undoSnap); t.hidden = true; };
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, undoSnap ? 6000 : 3200);
  }
  function confirmBox(title, text, okLabel) {
    return new Promise(function (resolve) {
      var dlg = $('confirmDlg');
      $('confirmTitle').textContent = title;
      $('confirmText').textContent = text;
      $('confirmOk').textContent = okLabel || 'Conferma';
      dlg.returnValue = '';
      dlg.onclose = function () { resolve(dlg.returnValue === 'ok'); };
      dlg.showModal();
    });
  }

  /* ----------------------------- render ----------------------------- */
  function renderAll() {
    $('projectName').value = state.project.name;
    state.res = C.compute(state.project);
    renderView();
    renderRates();
    renderPhases();
    refresh();
  }
  function refresh() {
    save();
    state.res = C.compute(state.project);
    updatePhaseOutputs();
    renderMatrix();
    renderSummary();
    renderStats();
    renderRatesState();
  }
  function renderView() {
    document.querySelectorAll('.unit-switch button').forEach(function (b) {
      var on = b.dataset.view === state.view;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  }

  /* ---- costi orari ---- */
  function renderRates() {
    $('ratesGrid').innerHTML = state.project.rates.map(function (r, i) {
      var id = 'rate-' + i;
      return '<div class="rate" data-id="' + esc(r.id) + '" title="' + esc(r.name) + '">' +
        '<span class="sw" style="background:' + C.PALETTE[i % C.PALETTE.length] + '"></span>' +
        '<label for="' + id + '">' + esc(r.name) + '</label>' +
        '<input id="' + id + '" type="text" inputmode="decimal" autocomplete="off" data-rate="' + esc(r.id) + '" value="' + fin(r.rate) + '">' +
        '<em>€/h</em></div>';
    }).join('');
  }
  function renderRatesState() {
    var fileMap = {};
    (state.fileRates || []).forEach(function (r) { fileMap[r.id] = r.rate; });
    var changed = 0;
    document.querySelectorAll('#ratesGrid .rate').forEach(function (el) {
      var r = state.project.rates.filter(function (x) { return x.id === el.dataset.id; })[0];
      var diff = r && fileMap[r.id] !== undefined && C.round(fileMap[r.id], 4) !== C.round(r.rate, 4);
      el.classList.toggle('changed', !!diff);
      if (diff) changed++;
    });
    $('ratesBadge').hidden = !changed;
    $('ratesBadge').textContent = changed === 1 ? '1 costo diverso dal file' : changed + ' costi diversi dal file';
    $('ratesSource').textContent = state.fileMissing
      ? '€/h · file costi non trovato, valori interni'
      : '€/h · default da ' + RATES_FILE;
    var warn = '';
    if (state.fileMissing) {
      warn = 'Il file "' + RATES_FILE + '" non è stato trovato o non è valido: uso i costi orari interni. ' +
        'Controlla che il file sia nella cartella dell\'app e che la prima e l\'ultima riga non siano state modificate.';
    } else if (state.fileErrors.length) {
      warn = 'Righe ignorate in ' + RATES_FILE + ' (formato atteso "Nome = costo"): ' + state.fileErrors.join(' · ');
    }
    $('ratesWarn').hidden = !warn;
    $('ratesWarn').textContent = warn;
  }

  /* ---- fasi ---- */
  var ICON = {
    up: '<svg viewBox="0 0 16 16"><path d="M4 9.8l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    down: '<svg viewBox="0 0 16 16"><path d="M4 6.2l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    dup: '<svg viewBox="0 0 16 16"><rect x="5" y="5" width="8.5" height="8.5" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3 10.5V4a1.5 1.5 0 0 1 1.5-1.5H11" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    del: '<svg viewBox="0 0 16 16"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    x: '<svg viewBox="0 0 16 16"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
  };

  function durHint(ph) {
    var d = C.phaseDays(ph);
    if (!d) return 'imposta la durata';
    var other = ph.unit === 'giorni' ? fnum(d / C.DAYS_WEEK) + ' sett.' : fnum(d) + ' gg';
    return '= ' + other + ' · ' + fnum(d * C.HOURS_DAY) + ' h per risorsa';
  }

  function phaseHtml(ph, pi) {
    var n = state.project.phases.length;
    var used = {};
    ph.resources.forEach(function (r) { used[r.cat] = true; });
    var free = state.project.rates.filter(function (r) { return !used[r.id]; });
    var pers = C.periods(ph);

    var head = '<div class="phase-head">' +
      '<span class="phase-num">' + (pi + 1) + '</span>' +
      '<input class="phase-name" data-f="name" maxlength="60" spellcheck="false" value="' + esc(ph.name) + '" aria-label="Nome della fase">' +
      '<div class="dur" title="Durata della fase">' +
        '<input type="text" inputmode="decimal" autocomplete="off" data-f="duration" placeholder="0" value="' + (ph.duration ? fin(ph.duration) : '') + '" aria-label="Durata">' +
        '<div class="units">' +
          '<button type="button" data-unit="giorni" class="' + (ph.unit === 'giorni' ? 'on' : '') + '">giorni</button>' +
          '<button type="button" data-unit="settimane" class="' + (ph.unit === 'settimane' ? 'on' : '') + '">settimane</button>' +
        '</div></div>' +
      '<span class="dur-hint" data-out="hint">' + esc(durHint(ph)) + '</span>' +
      '<label class="switch" title="Risorse diverse per ogni settimana della fase">' +
        '<input type="checkbox" data-f="detailed"' + (ph.detailed ? ' checked' : '') + '>' +
        '<span class="switch-track"><span class="switch-thumb"></span></span>' +
        '<span class="switch-text">Dettaglio settimane</span></label>' +
      '<div class="phase-right">' +
        '<span class="phase-total" data-out="total"></span>' +
        '<button type="button" class="icon-btn" data-act="up" title="Sposta su"' + (pi === 0 ? ' disabled' : '') + '>' + ICON.up + '</button>' +
        '<button type="button" class="icon-btn" data-act="down" title="Sposta giù"' + (pi === n - 1 ? ' disabled' : '') + '>' + ICON.down + '</button>' +
        '<button type="button" class="icon-btn" data-act="dup" title="Duplica fase">' + ICON.dup + '</button>' +
        '<button type="button" class="icon-btn del" data-act="del" title="Elimina fase">' + ICON.del + '</button>' +
      '</div></div>';

    var body = '';
    if (ph.resources.length) {
      if (!ph.detailed) {
        body = '<div class="ptable-wrap"><table class="ptable"><thead><tr>' +
          '<th class="l">Risorsa</th><th class="r">Costo orario</th><th>N. risorse</th><th title="Ore fisse che si sommano alle ore della risorsa in questa fase (non moltiplicate per giorni o settimane)">+ Ore secche</th><th class="r">Ore</th><th class="r">Costo</th><th></th>' +
          '</tr></thead><tbody>' +
          ph.resources.map(function (r) {
            var rate = (state.res.rates[r.cat] || {}).rate || 0;
            return '<tr data-rid="' + esc(r.id) + '">' +
              '<td class="l"><span class="cat"><span class="sw" style="background:' + rateColor(r.cat) + '"></span>' + esc(C.catName(state.project, r.cat)) + '</span></td>' +
              '<td class="r muted" data-out="rate">' + feur(rate) + '/h</td>' +
              '<td><input class="qty' + (C.pos(r.qty) ? '' : ' zero') + '" type="text" inputmode="decimal" autocomplete="off" data-f="qty" value="' + fin(r.qty) + '" aria-label="Numero di risorse"></td>' +
              '<td><input class="qty extra' + (C.pos(r.extra) ? '' : ' zero') + '" type="text" inputmode="decimal" autocomplete="off" data-f="extra" value="' + fin(r.extra) + '" title="Ore fisse che si sommano alle ore della risorsa in questa fase (non moltiplicate per giorni o settimane)" aria-label="Ore secche aggiuntive"></td>' +
              '<td class="r val" data-out="hours"></td>' +
              '<td class="r val" data-out="cost"></td>' +
              '<td class="x"><button type="button" class="icon-btn del" data-act="delres" title="Rimuovi risorsa">' + ICON.x + '</button></td>' +
              '</tr>';
          }).join('') +
          '</tbody><tfoot><tr><td class="l">Totale fase</td><td></td><td data-out="qtysum"></td><td data-out="exsum"></td><td class="r" data-out="fhours"></td><td class="r" data-out="fcost"></td><td></td></tr></tfoot></table></div>';
      } else {
        var ths = pers.map(function (p, i) {
          return '<th class="wk">S' + (i + 1) + (p.days < C.DAYS_WEEK ? '<small>' + fnum(p.days) + ' gg</small>' : '<small>5 gg</small>') + '</th>';
        }).join('');
        body = '<div class="ptable-wrap"><table class="ptable detailed"><thead><tr>' +
          '<th class="l">Risorsa · n. risorse per settimana</th>' + ths + '<th class="spacer"></th><th title="Ore fisse che si sommano alle ore della risorsa in questa fase (non moltiplicate per giorni o settimane)">+ Ore secche</th><th class="r">' + (state.view === 'eur' ? 'Costo' : 'Ore') + '</th><th></th>' +
          '</tr></thead><tbody>' +
          ph.resources.map(function (r) {
            var cells = pers.map(function (p, i) {
              var v = r.weeks[i];
              return '<td class="wk"><input class="qty sm' + (C.pos(v) ? '' : ' zero') + '" type="text" inputmode="decimal" autocomplete="off" data-f="week" data-w="' + i + '" value="' + fin(v) + '" aria-label="Risorse settimana ' + (i + 1) + '"></td>';
            }).join('');
            return '<tr data-rid="' + esc(r.id) + '">' +
              '<td class="l"><span class="cat"><span class="sw" style="background:' + rateColor(r.cat) + '"></span>' + esc(C.catName(state.project, r.cat)) + '</span>' +
              (pers.length > 1 ? '<button type="button" class="fill-btn" data-act="fill" title="Copia il valore della settimana 1 in tutte le settimane">S1 → tutte</button>' : '') + '</td>' +
              cells + '<td class="spacer"></td>' + '<td><input class="qty extra' + (C.pos(r.extra) ? '' : ' zero') + '" type="text" inputmode="decimal" autocomplete="off" data-f="extra" value="' + fin(r.extra) + '" title="Ore fisse che si sommano alle ore della risorsa in questa fase (non moltiplicate per giorni o settimane)" aria-label="Ore secche aggiuntive"></td>' + '<td class="r val" data-out="row"></td>' +
              '<td class="x"><button type="button" class="icon-btn del" data-act="delres" title="Rimuovi risorsa">' + ICON.x + '</button></td>' +
              '</tr>';
          }).join('') +
          '</tbody><tfoot><tr><td class="l">Totale settimana</td>' +
          pers.map(function (p, i) { return '<td data-out="wk" data-w="' + i + '"></td>'; }).join('') +
          '<td class="spacer"></td><td data-out="exsum"></td><td class="r" data-out="ftotal"></td><td></td></tr></tfoot></table></div>';
      }
    }
    var empty = ph.resources.length ? '' : '<div class="phase-empty">Nessuna risorsa assegnata a questa fase.</div>';
    var foot = '<div class="phase-foot">' +
      (free.length ? '<select class="add-res" data-act="addres" aria-label="Aggiungi risorsa"><option value="">+ Aggiungi risorsa…</option>' +
        free.map(function (r) { return '<option value="' + esc(r.id) + '">' + esc(r.name) + '</option>'; }).join('') + '</select>'
        : '<span class="note">Tutte le categorie sono già assegnate.</span>') +
      (ph.detailed ? '<span class="note">' + (pers.length ? 'Ogni cella è il numero di risorse in quella settimana (anche 0 o frazioni).' : 'Imposta la durata della fase per vedere le settimane da dettagliare.') + '</span>' : '') +
      (ph.resources.length ? '<span class="note">+ Ore secche: ore fisse sommate al totale della risorsa, non moltiplicate per la durata.</span>' : '') +
      '</div>';

    return '<section class="card phase' + (ph.resources.length || ph.detailed ? ' has-body' : '') + '" data-id="' + esc(ph.id) + '">' +
      head + body + empty + foot + '</section>';
  }

  function renderPhases() {
    $('phases').innerHTML = state.project.phases.map(phaseHtml).join('') ||
      '<div class="card phase-empty" style="padding:18px">Nessuna fase. Usa <b>+ Fase</b> per aggiungerne una.</div>';
  }
  /** ri-disegna una fase mantenendo il focus sull'elemento indicato */
  function rerenderPhase(ph, focusSel) {
    var el = document.querySelector('.phase[data-id="' + ph.id + '"]');
    if (!el) { renderPhases(); return; }
    var active = document.activeElement, caret = null;
    if (!focusSel && active && el.contains(active) && active.dataset && active.dataset.f) {
      var tr = active.closest('tr');
      focusSel = (tr ? 'tr[data-rid="' + tr.dataset.rid + '"] ' : '') + '[data-f="' + active.dataset.f + '"]' +
        (active.dataset.w ? '[data-w="' + active.dataset.w + '"]' : '');
      try { caret = active.selectionStart; } catch (e) { caret = null; }
    }
    var pi = state.project.phases.indexOf(ph);
    var tmp = document.createElement('div');
    tmp.innerHTML = phaseHtml(ph, pi);
    el.replaceWith(tmp.firstChild);
    if (focusSel) {
      var f = document.querySelector('.phase[data-id="' + ph.id + '"] ' + focusSel);
      if (f) {
        f.focus();
        if (caret !== null && f.setSelectionRange) { try { f.setSelectionRange(caret, caret); } catch (e) { /* ignora */ } }
      }
    }
  }

  function updatePhaseOutputs() {
    var res = state.res;
    res.phases.forEach(function (rp) {
      var el = document.querySelector('.phase[data-id="' + rp.id + '"]');
      if (!el) return;
      var ph = phaseById(rp.id);
      var tot = el.querySelector('[data-out="total"]');
      tot.textContent = fv(rp.hours, rp.cost);
      tot.classList.toggle('zero', !rp.hours);
      el.querySelector('[data-out="hint"]').textContent = durHint(ph);
      var qsum = 0;
      rp.rows.forEach(function (row) {
        var tr = el.querySelector('tr[data-rid="' + row.id + '"]');
        if (!tr) return;
        var o;
        if ((o = tr.querySelector('[data-out="hours"]'))) o.textContent = fh(row.hours);
        if ((o = tr.querySelector('[data-out="cost"]'))) o.textContent = feur(row.cost);
        if ((o = tr.querySelector('[data-out="row"]'))) o.textContent = fv(row.hours, row.cost);
        if ((o = tr.querySelector('[data-out="rate"]'))) o.textContent = feur(row.rate) + '/h';
        qsum += row.avgQty;
      });
      var o2;
      el.querySelectorAll('[data-out="exsum"]').forEach(function (td) { td.textContent = rp.extraHours ? '+' + fh(rp.extraHours) : ''; });
      if ((o2 = el.querySelector('[data-out="qtysum"]'))) o2.textContent = fnum(qsum) + ' ris.';
      if ((o2 = el.querySelector('[data-out="fhours"]'))) o2.textContent = fh(rp.hours);
      if ((o2 = el.querySelector('[data-out="fcost"]'))) o2.textContent = feur(rp.cost);
      if ((o2 = el.querySelector('[data-out="ftotal"]'))) o2.textContent = fv(rp.hours, rp.cost);
      el.querySelectorAll('[data-out="wk"]').forEach(function (td) {
        var i = +td.dataset.w;
        td.textContent = fv(rp.weekHours[i] || 0, rp.weekCost[i] || 0);
      });
    });
  }

  /* ---- matrice fasi × risorse ---- */
  function renderMatrix() {
    var res = state.res, eur = state.view === 'eur';
    $('matrixSub').textContent = (eur ? 'costi in euro' : 'ore') + ' per fase e risorsa';
    if (!res.cats.length) {
      $('matrix').innerHTML = '<div class="matrix-empty">Assegna delle risorse alle fasi per vedere il riepilogo.</div>';
      return;
    }
    var cell = function (h, c) { return h ? (eur ? feur(c) : fnum(h)) : '–'; };
    var html = '<table class="mtable"><thead><tr><th>Fase</th>' +
      res.cats.map(function (k) { return '<th><span class="sw" style="background:' + k.color + '"></span>' + esc(k.name) + '</th>'; }).join('') +
      '<th class="tot">Totale' + (eur ? ' €' : ' ore') + '</th></tr></thead><tbody>';
    res.phases.forEach(function (rp) {
      html += '<tr><td>' + esc(rp.name || '(senza nome)') + '</td>' +
        res.cats.map(function (k) {
          var b = rp.byCat[k.id];
          return '<td class="' + (b && b.hours ? '' : 'z') + '">' + cell(b ? b.hours : 0, b ? b.cost : 0) + '</td>';
        }).join('') +
        '<td class="tot' + (rp.hours ? '' : ' z') + '">' + cell(rp.hours, rp.cost) + '</td></tr>';
    });
    html += '</tbody><tfoot><tr><td>Totale</td>' +
      res.cats.map(function (k) { return '<td>' + cell(k.hours, k.cost) + '</td>'; }).join('') +
      '<td class="tot">' + cell(res.totalHours, res.totalCost) + '</td></tr></tfoot></table>';
    $('matrix').innerHTML = html;
  }

  /* ---- riepilogo laterale ---- */
  function srow(color, name, h, c, max) {
    var v = state.view === 'eur' ? c : h;
    var pct = max ? Math.max(0, Math.min(100, v / max * 100)) : 0;
    var other = state.view === 'eur' ? fh(h) : feur(c);
    return '<div class="srow"><div class="name">' + (color ? '<span class="sw" style="background:' + color + '"></span>' : '') +
      '<span title="' + esc(name) + '">' + esc(name) + '</span></div>' +
      '<div class="val">' + fv(h, c) + '<small>' + other + '</small></div>' +
      '<div class="bar"><i style="width:' + pct.toFixed(1) + '%' + (color ? ';background:' + color : '') + '"></i></div></div>';
  }
  function renderSummary() {
    var res = state.res, eur = state.view === 'eur';
    var key = eur ? 'cost' : 'hours';
    var phases = res.phases.filter(function (p) { return p.hours > 0; });
    var maxP = phases.reduce(function (m, p) { return Math.max(m, p[key]); }, 0);
    var maxC = res.cats.reduce(function (m, k) { return Math.max(m, k[key]); }, 0);
    var html = '<div class="sum-hero' + (eur ? ' eur' : '') + '">' +
      '<div class="lbl">' + (eur ? 'Costo manodopera progetto' : 'Ore totali progetto') + '</div>' +
      '<div class="big">' + fv(res.totalHours, res.totalCost) + '</div>' +
      '<div class="sub">' + (eur ? fh(res.totalHours) : feur(res.totalCost)) + ' · costo medio ' + feur(res.avgRate) + '/h</div></div>' +
      '<div class="sum-kpis">' +
        '<div><small>Fasi</small><b>' + phases.length + ' / ' + res.phases.length + '</b></div>' +
        '<div><small>Giorni-uomo</small><b>' + fnum(res.totalHours / C.HOURS_DAY) + '</b></div>' +
        '<div><small>Sett.-uomo</small><b>' + fnum(res.totalHours / C.HOURS_WEEK) + '</b></div>' +
      '</div>';
    html += '<div class="sum-sec"><h4>Per attività</h4>' + (phases.length
      ? phases.map(function (p) { return srow(null, (p.index + 1) + '. ' + (p.name || '(senza nome)'), p.hours, p.cost, maxP); }).join('')
      : '<div class="sum-empty">Nessuna ora calcolata: imposta durata e risorse delle fasi.</div>') + '</div>';
    html += '<div class="sum-sec"><h4>Per risorsa</h4>' + (res.cats.length
      ? res.cats.map(function (k) { return srow(k.color, k.name, k.hours, k.cost, maxC); }).join('') +
        '<div class="srow total"><div class="name"><span>Totale</span></div><div class="val">' + fv(res.totalHours, res.totalCost) + '</div></div>'
      : '<div class="sum-empty">Nessuna risorsa assegnata.</div>') + '</div>';
    $('summary').innerHTML = html;
  }

  function renderStats() {
    var res = state.res, eur = state.view === 'eur';
    var withRes = res.phases.filter(function (p) { return p.hours > 0; }).length;
    $('statsbar').innerHTML =
      '<span><b>' + res.phases.length + '</b> fasi (' + withRes + ' con ore)</span><span class="dot"></span>' +
      '<span>durata fasi sommate <b>' + fnum(res.totalDays) + '</b> gg = <b>' + fnum(res.totalDays / C.DAYS_WEEK) + '</b> sett.</span><span class="dot"></span>' +
      '<span><b>' + fh(res.totalHours) + '</b> · <b>' + fnum(res.totalHours / C.HOURS_DAY) + '</b> giorni-uomo</span><span class="dot"></span>' +
      '<span><b>' + feur(res.totalCost) + '</b></span>' +
      '<span class="pill' + (eur ? ' eur' : '') + '">Totale ' + fv(res.totalHours, res.totalCost) + '</span>';
    $('projectMeta').textContent = res.phases.length + ' fasi · ' + fh(res.totalHours) + ' · ' + feur(res.totalCost);
    document.title = (state.project.name ? state.project.name + ' — ' : '') + 'HoursCalculator by MG V0';
  }

  /* ----------------------------- azioni ----------------------------- */
  function addPhase() {
    var ph = C.newPhase('Nuova fase');
    state.project.phases.push(ph);
    renderPhases();
    refresh();
    var el = document.querySelector('.phase[data-id="' + ph.id + '"]');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      var inp = el.querySelector('.phase-name');
      inp.focus(); inp.select();
    }
  }

  function onPhasesInput(e) {
    var t = e.target, f = t.dataset.f;
    var el = t.closest('.phase');
    if (!el || !f) return;
    var ph = phaseById(el.dataset.id);
    if (!ph) return;
    if (f === 'name') { ph.name = t.value.slice(0, 60); refresh(); return; }
    if (f === 'duration') {
      var before = C.periods(ph).length;
      var v = C.num(t.value);
      ph.duration = v === null ? 0 : Math.max(0, Math.min(5000, C.round(v, 4)));
      t.classList.toggle('bad', t.value.trim() !== '' && v === null);
      if (ph.detailed) {
        C.syncWeeks(ph);
        if (C.periods(ph).length !== before) rerenderPhase(ph);
      }
      refresh();
      return;
    }
    var tr = t.closest('tr');
    var r = tr && ph.resources.filter(function (x) { return x.id === tr.dataset.rid; })[0];
    if (!r) return;
    var q = C.num(t.value);
    t.classList.toggle('bad', t.value.trim() !== '' && (q === null || q < 0));
    q = q === null ? 0 : Math.max(0, Math.min(f === 'extra' ? 1000000 : 999, C.round(q, 4)));
    t.classList.toggle('zero', !q);
    if (f === 'qty') r.qty = q;
    else if (f === 'extra') r.extra = q;
    else if (f === 'week') r.weeks[+t.dataset.w] = q;
    refresh();
  }
  function onPhasesChange(e) {
    var t = e.target;
    var el = t.closest('.phase');
    if (!el) return;
    var ph = phaseById(el.dataset.id);
    if (!ph) return;
    if (t.dataset.f === 'detailed') {
      var snap = snapshot();
      if (t.checked) {
        ph.detailed = true;
        ph.resources.forEach(function (r) { r.weeks = []; });
        C.syncWeeks(ph);
      } else {
        var varied = ph.resources.some(function (r) {
          return r.weeks.some(function (w) { return C.round(w, 4) !== C.round(r.weeks[0], 4); });
        });
        ph.resources.forEach(function (r) { r.qty = C.avgQty(ph, r); });
        ph.detailed = false;
        if (varied) toast('Dettaglio settimane disattivato: uso il numero medio di risorse (stesse ore)', snap);
      }
      rerenderPhase(ph, '[data-f="detailed"]');
      refresh();
    } else if (t.dataset.f === 'duration' || t.dataset.f === 'qty' || t.dataset.f === 'week' || t.dataset.f === 'extra') {
      // normalizza il testo dopo la modifica
      var v = C.num(t.value);
      if (t.dataset.f === 'duration') t.value = ph.duration ? fin(ph.duration) : '';
      else t.value = fin(v === null ? 0 : Math.max(0, v));
      t.classList.remove('bad');
    } else if (t.dataset.act === 'addres' && t.value) {
      var r = { id: C.uid(), cat: t.value, qty: 1, extra: 0, weeks: [] };
      ph.resources.push(r);
      C.syncWeeks(ph);
      rerenderPhase(ph, 'tr[data-rid="' + r.id + '"] ' + (ph.detailed ? '[data-f="week"]' : '[data-f="qty"]'));
      var f = document.querySelector('.phase[data-id="' + ph.id + '"] tr[data-rid="' + r.id + '"] input');
      if (f) f.select();
      refresh();
    }
  }
  function onPhasesClick(e) {
    var unitBtn = e.target.closest('[data-unit]');
    var btn = e.target.closest('button[data-act]');
    var el = e.target.closest('.phase');
    if (!el || (!btn && !unitBtn)) return;
    var ph = phaseById(el.dataset.id);
    if (!ph) return;
    var list = state.project.phases, pi = list.indexOf(ph);
    if (unitBtn) {
      if (ph.unit === unitBtn.dataset.unit) return;
      ph.unit = unitBtn.dataset.unit;
      C.syncWeeks(ph);
      rerenderPhase(ph);
      refresh();
      return;
    }
    var act = btn.dataset.act, snap = snapshot();
    if (act === 'up' || act === 'down') {
      var j = act === 'up' ? pi - 1 : pi + 1;
      if (j < 0 || j >= list.length) return;
      list.splice(pi, 1);
      list.splice(j, 0, ph);
      renderPhases();
      refresh();
      var moved = document.querySelector('.phase[data-id="' + ph.id + '"] [data-act="' + act + '"]');
      if (moved && !moved.disabled) moved.focus();
    } else if (act === 'dup') {
      var copy = JSON.parse(JSON.stringify(ph));
      copy.id = C.uid();
      copy.name = (ph.name + ' (copia)').slice(0, 60);
      copy.resources.forEach(function (r) { r.id = C.uid(); });
      list.splice(pi + 1, 0, copy);
      renderPhases();
      refresh();
      toast('Fase duplicata', snap);
    } else if (act === 'del') {
      list.splice(pi, 1);
      renderPhases();
      refresh();
      toast('Fase "' + (ph.name || 'senza nome') + '" eliminata', snap);
    } else if (act === 'delres' || act === 'fill') {
      var tr = btn.closest('tr');
      var r = ph.resources.filter(function (x) { return x.id === tr.dataset.rid; })[0];
      if (!r) return;
      if (act === 'delres') {
        ph.resources = ph.resources.filter(function (x) { return x !== r; });
        toast(C.catName(state.project, r.cat) + ' rimossa da ' + (ph.name || 'fase'), snap);
      } else {
        r.weeks = r.weeks.map(function () { return r.weeks[0] || 0; });
      }
      rerenderPhase(ph);
      refresh();
    }
  }

  /* ----------------------------- import / export ----------------------------- */
  function download(bytesOrText, type, filename) {
    var blob = new Blob([bytesOrText], { type: type });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 2000);
  }
  function baseName() { return slug(state.project.name); }
  function exportJson() {
    var data = { app: 'HoursCalculator by MG V0', exportedAt: new Date().toISOString() };
    Object.keys(state.project).forEach(function (k) { data[k] = state.project[k]; });
    download(JSON.stringify(data, null, 2), 'application/json', baseName() + '.hours.json');
    toast('Progetto esportato in JSON');
  }
  function exportXlsx() {
    try {
      download(window.HCXlsx.build(state.project, C.compute(state.project)), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', baseName() + '.xlsx');
      toast('File Excel creato');
    } catch (err) { console.error(err); toast('Errore nella creazione del file Excel'); }
  }
  function exportPdf() {
    try {
      download(window.HCPdf.build(state.project, C.compute(state.project)), 'application/pdf', baseName() + '.pdf');
      toast('PDF creato');
    } catch (err) { console.error(err); toast('Errore nella creazione del PDF'); }
  }
  function importFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var p = C.normalize(JSON.parse(String(reader.result)), state.fileRates);
        var snap = snapshot();
        state.project = p;
        renderAll();
        toast('Progetto "' + p.name + '" importato', snap);
      } catch (err) {
        toast('Impossibile importare: ' + (err && err.message ? err.message : 'file non valido'));
      }
    };
    reader.readAsText(file);
  }
  function importRatesFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var p = C.parseRatesText(String(reader.result));
      if (!p.rates.length) { toast('Nessun costo valido nel file (formato "Nome = costo")'); return; }
      var snap = snapshot();
      state.fileRates = p.rates; state.fileMissing = false; state.fileErrors = p.errors; state.fileSrc = file.name;
      ratesFromFile(p.rates);
      renderAll();
      toast(p.rates.length + ' costi orari caricati da ' + file.name + (p.errors.length ? ' (' + p.errors.length + ' righe ignorate)' : ''), snap);
    };
    reader.readAsText(file);
  }

  /* ----------------------------- eventi ----------------------------- */
  function bind() {
    $('projectName').addEventListener('input', function (e) {
      state.project.name = e.target.value.slice(0, 80);
      refresh();
    });
    document.querySelectorAll('.unit-switch button').forEach(function (b) {
      b.addEventListener('click', function () {
        if (state.view === b.dataset.view) return;
        state.view = b.dataset.view;
        saveUi();
        renderView();
        renderPhases();
        refresh();
      });
    });

    $('ratesGrid').addEventListener('input', function (e) {
      var inp = e.target.closest('input[data-rate]');
      if (!inp) return;
      var r = state.project.rates.filter(function (x) { return x.id === inp.dataset.rate; })[0];
      if (!r) return;
      var v = C.num(inp.value);
      r.rate = v === null ? 0 : Math.max(0, Math.min(10000, C.round(v, 4)));
      refresh();
    });
    $('ratesGrid').addEventListener('change', function (e) {
      var inp = e.target.closest('input[data-rate]');
      if (!inp) return;
      var r = state.project.rates.filter(function (x) { return x.id === inp.dataset.rate; })[0];
      if (r) inp.value = fin(r.rate);
    });
    $('btnRatesReset').addEventListener('click', function () {
      // rilegge il file (potrebbe essere stato modificato con l'app aperta)
      loadRatesFile(function (text, src) {
        if (text !== null) applyRatesText(text, src);
        var snap = snapshot();
        ratesFromFile(state.fileRates);
        renderAll();
        toast(state.fileMissing ? 'File non trovato: ripristinati i costi interni' : 'Costi orari ripristinati da ' + RATES_FILE, snap);
      });
    });
    $('btnRatesLoad').addEventListener('click', function () { $('ratesFileInput').click(); });
    $('ratesFileInput').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (f) importRatesFile(f);
      e.target.value = '';
    });
    $('btnRatesToggle').addEventListener('click', function () {
      var c = $('rates').classList.toggle('collapsed');
      $('btnRatesToggle').setAttribute('aria-expanded', c ? 'false' : 'true');
      saveUi();
    });

    var ph = $('phases');
    ph.addEventListener('input', onPhasesInput);
    ph.addEventListener('change', onPhasesChange);
    ph.addEventListener('click', onPhasesClick);
    ph.addEventListener('keydown', function (e) {
      // Invio: passa al campo numerico successivo
      if (e.key !== 'Enter' || !e.target.matches('input')) return;
      e.preventDefault();
      var all = Array.prototype.slice.call(document.querySelectorAll('#phases input[type=text], #phases .phase-name'));
      var i = all.indexOf(e.target);
      if (i >= 0 && all[i + 1]) { all[i + 1].focus(); if (all[i + 1].select) all[i + 1].select(); }
      else e.target.blur();
    });
    $('btnAddPhase').addEventListener('click', addPhase);
    $('addPhase').addEventListener('click', addPhase);

    $('btnNew').addEventListener('click', function () {
      confirmBox('Nuovo progetto', 'Il progetto corrente verrà sostituito da uno nuovo con le fasi predefinite e i costi orari del file. Esportalo in JSON prima se vuoi conservarlo.', 'Nuovo progetto').then(function (ok) {
        if (!ok) return;
        var snap = snapshot();
        state.project = C.newProject(state.fileRates);
        renderAll();
        toast('Nuovo progetto creato', snap);
      });
    });
    $('btnImport').addEventListener('click', function () { $('fileInput').click(); });
    $('fileInput').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (f) importFile(f);
      e.target.value = '';
    });
    $('btnJson').addEventListener('click', exportJson);
    $('btnXlsx').addEventListener('click', exportXlsx);
    $('btnPdf').addEventListener('click', exportPdf);
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); exportJson(); }
    });
  }

  /* ----------------------------- avvio ----------------------------- */
  loadRatesFile(function (text, src) {
    applyRatesText(text, src);
    state.project = load();
    loadUi();
    bind();
    renderAll();
    // per verifiche dalla console
    window.HCApp = { state: state, refresh: refresh, renderAll: renderAll };
  });
})();
