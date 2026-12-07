/* ============================================================
   HoursCalculator by MG — modello dati e motore di calcolo
   1 giorno = 8 ore · 1 settimana = 5 giorni = 40 ore
   ============================================================ */
window.HCCalc = (function () {
  'use strict';

  var HOURS_DAY = 8;
  var DAYS_WEEK = 5;
  var HOURS_WEEK = HOURS_DAY * DAYS_WEEK;

  // usati solo se il file costi-orari.txt non è leggibile
  var FALLBACK_RATES_TEXT = [
    'Acquisti = 30,5', 'Amministrazione = 30,5', 'Centro lavorazioni meccaniche = 30,5',
    'Laboratorio meccatronico = 31', 'Logistica = 30', 'PMPE = 36', 'Progettazione elettrica = 34,5',
    'Progettazione idraulica = 33', 'Progettazione meccanica = 32,5', 'Progettazione software = 36',
    'Sistemi elettronici = 38'
  ].join('\n');

  var DEFAULT_PHASES = ['Progettazione', 'Procurement', 'Assemblaggio', 'Messa a punto', 'FAT',
    'Disassemblaggio', 'Spedizione', 'Installazione', 'SAT'];

  var PALETTE = ['#4f46e5', '#0d9488', '#d97706', '#db2777', '#2563eb', '#7c3aed', '#059669',
    '#ea580c', '#0891b2', '#be123c', '#65a30d', '#9333ea', '#0284c7', '#b45309', '#475569'];

  function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function round(v, d) { var f = Math.pow(10, d == null ? 2 : d); return Math.round((v || 0) * f) / f; }

  /** numero da testo, accetta la virgola; null se non valido */
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = String(v == null ? '' : v).trim().replace(/\s/g, '').replace(/€/g, '');
    if (!s) return null;
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
    s = s.replace(',', '.');
    if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(s)) return null;
    var n = parseFloat(s);
    return isFinite(n) ? n : null;
  }
  function pos(v) { var n = num(v); return n === null ? 0 : Math.max(0, round(n, 4)); }

  function slugId(name) {
    var s = String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return s || 'cat';
  }

  /* -------------------------- file dei costi -------------------------- */
  /**
   * Legge il testo di costi-orari.txt: "Nome = costo" per riga, # commento.
   * Restituisce { rates: [{id, name, rate}], errors: [string] }.
   */
  function parseRatesText(text) {
    var rates = [], errors = [], seen = {};
    String(text || '').split(/\r?\n/).forEach(function (line, i) {
      var l = line.trim();
      if (!l || l.charAt(0) === '#' || l.indexOf('//') === 0) return;
      if (/^HC_COSTI\s*\(\s*`?$/.test(l) || /^`\s*\)\s*;?$/.test(l)) return;
      var m = l.match(/^(.+?)\s*[=:;\t]\s*(-?[\d.,]+)\s*(?:€\s*(?:\/\s*h)?|eur.*)?$/i);
      var v = m ? num(m[2]) : null;
      if (!m || v === null || v < 0) { errors.push('riga ' + (i + 1) + ': "' + l + '"'); return; }
      var name = m[1].replace(/\s+/g, ' ').trim();
      var id = slugId(name), base = id, k = 2;
      if (seen[id]) {
        // stesso nome ripetuto: vale l'ultima riga
        rates.forEach(function (r) { if (r.id === id) r.rate = round(v, 4); });
        return;
      }
      while (seen[id]) id = base + '-' + (k++);
      seen[id] = true;
      rates.push({ id: id, name: name, rate: round(v, 4) });
    });
    return { rates: rates, errors: errors };
  }
  function fallbackRates() { return parseRatesText(FALLBACK_RATES_TEXT).rates; }

  /* ------------------------------ modello ------------------------------ */
  function newPhase(name) {
    return { id: uid(), name: name || 'Nuova fase', unit: 'settimane', duration: 0, detailed: false, resources: [] };
  }
  function newProject(rates) {
    return {
      version: 1,
      name: 'Nuovo progetto',
      rates: (rates || fallbackRates()).map(function (r) { return { id: r.id, name: r.name, rate: r.rate }; }),
      phases: DEFAULT_PHASES.map(function (n) { return newPhase(n); })
    };
  }

  function phaseDays(ph) {
    var d = pos(ph.duration);
    return round(ph.unit === 'giorni' ? d : d * DAYS_WEEK, 4);
  }
  /** suddivisione in settimane da 5 giorni: [{index, days}] */
  function periods(ph) {
    var days = phaseDays(ph), out = [], i = 0;
    while (days > 1e-9 && i < 520) {
      var d = Math.min(DAYS_WEEK, days);
      out.push({ index: i, days: round(d, 4) });
      days = round(days - d, 4);
      i++;
    }
    return out;
  }
  /** allinea l'array settimane di ogni risorsa al numero di settimane della fase */
  function syncWeeks(ph) {
    var n = periods(ph).length;
    ph.resources.forEach(function (r) {
      if (!Array.isArray(r.weeks)) r.weeks = [];
      var fill = r.weeks.length ? r.weeks[r.weeks.length - 1] : pos(r.qty);
      while (r.weeks.length < n) r.weeks.push(fill);
      if (r.weeks.length > n) r.weeks.length = n;
    });
  }
  /** ore legate alla durata (risorse x giorni x 8 h) */
  function timeHours(ph, r, pers) {
    pers = pers || periods(ph);
    if (!ph.detailed) return pos(r.qty) * phaseDays(ph) * HOURS_DAY;
    var h = 0;
    pers.forEach(function (p, i) { h += pos(r.weeks && r.weeks[i]) * p.days * HOURS_DAY; });
    return h;
  }
  /** ore totali della risorsa nella fase: ore da durata + ore secche */
  function resHours(ph, r, pers) { return timeHours(ph, r, pers) + pos(r.extra); }
  /** numero medio di risorse equivalente (conserva le ore da durata, escluse le ore secche) */
  function avgQty(ph, r) {
    var d = phaseDays(ph);
    return d ? round(timeHours(ph, r) / (d * HOURS_DAY), 6) : pos(r.qty);
  }

  function rateMap(project) {
    var m = {};
    project.rates.forEach(function (r, i) { m[r.id] = { id: r.id, name: r.name, rate: pos(r.rate), color: PALETTE[i % PALETTE.length], order: i }; });
    return m;
  }
  function catName(project, id) {
    for (var i = 0; i < project.rates.length; i++) if (project.rates[i].id === id) return project.rates[i].name;
    return id;
  }

  /* ------------------------------ calcolo ------------------------------ */
  function compute(project) {
    var rm = rateMap(project);
    var cats = {}, res = { phases: [], cats: [], totalHours: 0, totalCost: 0, totalDays: 0, rates: rm };
    project.phases.forEach(function (ph, pi) {
      var pers = periods(ph);
      var out = { id: ph.id, index: pi, name: ph.name, days: phaseDays(ph), weeks: pers.length, periods: pers,
        hours: 0, cost: 0, extraHours: 0, byCat: {}, rows: [], weekHours: pers.map(function () { return 0; }), weekCost: pers.map(function () { return 0; }) };
      ph.resources.forEach(function (r) {
        var rate = rm[r.cat] ? rm[r.cat].rate : 0;
        var th = timeHours(ph, r, pers), ex = pos(r.extra), h = th + ex, c = h * rate;
        out.extraHours += ex;
        var wh = pers.map(function (p, i) { return (ph.detailed ? pos(r.weeks && r.weeks[i]) : pos(r.qty)) * p.days * HOURS_DAY; });
        wh.forEach(function (v, i) { out.weekHours[i] += v; out.weekCost[i] += v * rate; });
        out.rows.push({ id: r.id, cat: r.cat, hours: h, cost: c, timeHours: th, extra: ex, weekHours: wh, rate: rate, avgQty: avgQty(ph, r) });
        out.hours += h; out.cost += c;
        var bc = out.byCat[r.cat] || (out.byCat[r.cat] = { hours: 0, cost: 0 });
        bc.hours += h; bc.cost += c;
        var k = cats[r.cat] || (cats[r.cat] = { id: r.cat, hours: 0, cost: 0 });
        k.hours += h; k.cost += c;
      });
      res.phases.push(out);
      res.totalHours += out.hours; res.totalCost += out.cost; res.totalDays += out.days;
    });
    res.cats = Object.keys(cats).map(function (id) {
      var k = cats[id], r = rm[id] || { name: id, rate: 0, color: '#94a3b8', order: 999 };
      return { id: id, name: r.name, rate: r.rate, color: r.color, order: r.order, hours: k.hours, cost: k.cost };
    }).sort(function (a, b) { return a.order - b.order; });
    res.avgRate = res.totalHours ? res.totalCost / res.totalHours : 0;
    return res;
  }

  /* ---------------------- validazione import / storage ---------------------- */
  function normalize(p, fileRates) {
    if (!p || typeof p !== 'object' || !Array.isArray(p.phases)) throw new Error('File non valido: mancano le fasi.');
    var out = { version: 1, name: String(p.name || 'Progetto importato').slice(0, 80), rates: [], phases: [] };
    var seen = {};
    (Array.isArray(p.rates) ? p.rates : []).forEach(function (r) {
      if (!r || !r.name) return;
      var id = String(r.id || slugId(r.name));
      if (seen[id]) return;
      seen[id] = true;
      out.rates.push({ id: id, name: String(r.name).slice(0, 60), rate: pos(r.rate) });
    });
    (fileRates || fallbackRates()).forEach(function (r) {
      if (!seen[r.id]) { seen[r.id] = true; out.rates.push({ id: r.id, name: r.name, rate: r.rate }); }
    });
    p.phases.forEach(function (ph) {
      if (!ph) return;
      var n = newPhase(String(ph.name || 'Fase').slice(0, 60));
      n.id = String(ph.id || n.id);
      n.unit = ph.unit === 'giorni' ? 'giorni' : 'settimane';
      n.duration = pos(ph.duration);
      n.detailed = !!ph.detailed;
      var used = {};
      (Array.isArray(ph.resources) ? ph.resources : []).forEach(function (r) {
        if (!r || !r.cat || used[r.cat]) return;
        used[r.cat] = true;
        if (!seen[r.cat]) { seen[r.cat] = true; out.rates.push({ id: String(r.cat), name: String(r.cat), rate: 0 }); }
        n.resources.push({ id: String(r.id || uid()), cat: String(r.cat), qty: pos(r.qty), extra: pos(r.extra),
          weeks: Array.isArray(r.weeks) ? r.weeks.map(pos) : [] });
      });
      syncWeeks(n);
      out.phases.push(n);
    });
    return out;
  }

  return {
    HOURS_DAY: HOURS_DAY, DAYS_WEEK: DAYS_WEEK, HOURS_WEEK: HOURS_WEEK, PALETTE: PALETTE,
    DEFAULT_PHASES: DEFAULT_PHASES,
    uid: uid, round: round, num: num, pos: pos, slugId: slugId,
    parseRatesText: parseRatesText, fallbackRates: fallbackRates,
    newPhase: newPhase, newProject: newProject, phaseDays: phaseDays, periods: periods, syncWeeks: syncWeeks,
    timeHours: timeHours, resHours: resHours, avgQty: avgQty, rateMap: rateMap, catName: catName, compute: compute, normalize: normalize
  };
})();
