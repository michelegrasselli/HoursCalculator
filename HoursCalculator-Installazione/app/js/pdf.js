/* ============================================================
   HoursCalculator by MG — generatore PDF (senza dipendenze)
   A4 orizzontale, font standard Helvetica, scritto a mano.
   ============================================================ */
window.HCPdf = (function () {
  'use strict';

  var C = window.HCCalc;
  var PAGE_W = 841.89, PAGE_H = 595.28, M = 34;
  var CW = PAGE_W - 2 * M;
  var INK = [0.06, 0.09, 0.16], MUTED = [0.39, 0.45, 0.55], FAINT = [0.9, 0.92, 0.95];
  var ACCENT = [0.31, 0.27, 0.9], ACCENT_SOFT = [0.93, 0.94, 1], HEAD_FILL = [0.97, 0.98, 1];
  var GREEN = [0.02, 0.47, 0.34];

  /* --------------------------- testo --------------------------- */
  // larghezze Helvetica (1/1000 em) per i caratteri 32..126
  var HW = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  function sanitize(str) {
    var map = { '€': '\x80', '–': '\x96', '—': '\x97', '‘': '\x91', '’': '\x92', '“': '\x93', '”': '\x94', '…': '\x85', '·': '\xB7' };
    return String(str == null ? '' : str).normalize('NFC')
      .replace(/→/g, '->').replace(/−/g, '-').replace(/[  ]/g, ' ')
      .replace(/[‘’“”–—€…]/g, function (c) { return map[c]; })
      .replace(/\r?\n/g, ' ').replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[^\x00-\xFF]/g, '?');
  }
  function width(str, size, bold) {
    var s = sanitize(str), w = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      w += (c >= 32 && c <= 126 ? HW[c - 32] : 556) * (bold ? 1.06 : 1);
    }
    return w * size / 1000;
  }
  function fit(str, maxW, size, bold) {
    var s = String(str);
    if (width(s, size, bold) <= maxW) return s;
    while (s.length > 1 && width(s + '...', size, bold) > maxW) s = s.slice(0, -1);
    return s + '...';
  }
  /** divide in al massimo n righe */
  function wrap(str, maxW, size, bold, n) {
    var words = String(str).split(/\s+/), lines = [], cur = '';
    words.forEach(function (w) {
      var t = cur ? cur + ' ' + w : w;
      if (width(t, size, bold) <= maxW || !cur) cur = t;
      else { lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    if (lines.length > n) { lines = lines.slice(0, n); lines[n - 1] = fit(lines[n - 1] + ' ...', maxW, size, bold); }
    return lines.map(function (l) { return fit(l, maxW, size, bold); });
  }
  function esc(str) { return sanitize(str).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); }
  function num(n) { return (Math.round(n * 100) / 100).toString(); }
  function rgb(c) { return num(c[0]) + ' ' + num(c[1]) + ' ' + num(c[2]); }
  function hex(h) {
    var m = /^#?([0-9a-f]{6})$/i.exec(h || '');
    if (!m) return MUTED;
    var v = parseInt(m[1], 16);
    return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255];
  }
  function itNum(v, dec) {
    var n = Math.round((v || 0) * Math.pow(10, dec)) / Math.pow(10, dec);
    var neg = n < 0; n = Math.abs(n);
    var int = Math.floor(n), frac = Math.round((n - int) * Math.pow(10, dec));
    if (frac === Math.pow(10, dec)) { int++; frac = 0; }
    var s = String(int).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-' : '') + s + (dec ? ',' + String(frac).padStart(dec, '0') : '');
  }
  function eur(v) { return itNum(v, 2) + ' €'; }
  function hrs(v) {
    var r = Math.round((v || 0) * 100) / 100;
    var s = itNum(r, 2).replace(/,00$/, '').replace(/(,\d)0$/, '$1');
    return s + ' h';
  }
  function n2(v) { return hrs(v).replace(/ h$/, ''); }
  function ex(v) { return v ? '+' + hrs(v) : '-'; }

  /* --------------------------- pagina --------------------------- */
  function Doc() { this.pages = []; this.newPage(); }
  Doc.prototype.newPage = function () {
    this.ops = [];
    this.pages.push(this.ops);
    this.y = PAGE_H - M - 4;
  };
  Doc.prototype.ensure = function (h) { if (this.y - h < M + 20) { this.newPage(); return true; } return false; };
  Doc.prototype.text = function (x, y, str, size, opts) {
    opts = opts || {};
    var t = sanitize(str);
    var px = x;
    if (opts.align === 'right') px = x - width(t, size, opts.bold);
    else if (opts.align === 'center') px = x - width(t, size, opts.bold) / 2;
    this.ops.push('BT /' + (opts.bold ? 'F2' : 'F1') + ' ' + num(size) + ' Tf ' + rgb(opts.color || INK) + ' rg ' + num(px) + ' ' + num(y) + ' Td (' + esc(t) + ') Tj ET');
  };
  Doc.prototype.rect = function (x, y, w, h, fill) {
    this.ops.push('q ' + rgb(fill) + ' rg ' + num(x) + ' ' + num(y) + ' ' + num(w) + ' ' + num(h) + ' re f Q');
  };
  Doc.prototype.line = function (x1, y1, x2, y2, w, color) {
    this.ops.push('q ' + rgb(color || FAINT) + ' RG ' + num(w || 0.6) + ' w ' + num(x1) + ' ' + num(y1) + ' m ' + num(x2) + ' ' + num(y2) + ' l S Q');
  };
  Doc.prototype.heading = function (title, sub) {
    this.ensure(60);
    this.y -= 14;
    this.rect(M, this.y - 3, 3, 14, ACCENT);
    this.text(M + 10, this.y, title, 12, { bold: true });
    if (sub) this.text(M + 18 + width(title, 12, true), this.y, sub, 8.5, { color: MUTED });
    this.y -= 12;
  };
  /**
   * Tabella con intestazione (anche su 2 righe) ripetuta a ogni cambio pagina.
   * cols: [{label, w, align, swatch}] (w in frazione di CW); rows: [{cells:[], bold, fill, color}]
   */
  Doc.prototype.table = function (cols, rows, opts) {
    opts = opts || {};
    var self = this, rh = opts.rowH || 15, size = opts.size || 8.5;
    var xs = [], x = M;
    cols.forEach(function (c) { xs.push(x); x += c.w * CW; });
    var heads = cols.map(function (c) { return wrap(c.raw ? c.label : c.label.toUpperCase(), c.w * CW - 8, 6.6, true, c.raw ? 3 : 2); });
    var lines = heads.reduce(function (m, h) { return Math.max(m, h.length); }, 1);
    var hh = rh + (lines - 1) * 8;
    function head() {
      self.rect(M, self.y - hh + 4, CW, hh, HEAD_FILL);
      cols.forEach(function (c, i) {
        var w = c.w * CW, tx = c.align === 'right' ? xs[i] + w - 5 : c.align === 'center' ? xs[i] + w / 2 : xs[i] + 5;
        var hl = heads[i], y0 = self.y - hh + 8.5 + (hl.length - 1) * 8;
        hl.forEach(function (l, k) {
          self.text(tx, y0 - k * 8, l, 6.6, { bold: true, color: MUTED, align: c.align });
        });
        if (c.swatch) self.rect(c.align === 'right' ? xs[i] + w - 9 : xs[i] + 5, self.y + 1, 4, 4, c.swatch);
      });
      self.line(M, self.y - hh + 4, M + CW, self.y - hh + 4, 0.6, [0.84, 0.86, 0.91]);
      self.y -= hh;
    }
    this.ensure(hh + rh * 3);
    head();
    rows.forEach(function (r) {
      if (self.ensure(rh + 2)) head();
      if (r.fill) self.rect(M, self.y - rh + 4, CW, rh, r.fill);
      cols.forEach(function (c, i) {
        var w = c.w * CW;
        var val = r.cells[i];
        if (val === undefined || val === null || val === '') return;
        var bold = r.bold || (c.bold && !r.light);
        var s = fit(String(val), w - 10, size, bold);
        var tx = c.align === 'right' ? xs[i] + w - 5 : c.align === 'center' ? xs[i] + w / 2 : xs[i] + 5;
        var col = r.color || (val === '-' ? [0.8, 0.83, 0.88] : c.color) || INK;
        self.text(tx, self.y - rh + 8.5, s, size, { bold: bold, align: c.align, color: col });
      });
      self.line(M, self.y - rh + 4, M + CW, self.y - rh + 4, 0.4);
      self.y -= rh;
    });
    this.y -= 6;
  };

  /* --------------------------- contenuto --------------------------- */
  function matrix(doc, res, key, fmt) {
    var cats = res.cats;
    var nameW = 0.17, totW = 0.09;
    var cw = cats.length ? (1 - nameW - totW) / cats.length : 0;
    var cols = [{ label: 'Fase', w: nameW, bold: true }].concat(cats.map(function (k) {
      return { label: k.name, w: cw, align: 'right', swatch: hex(k.color), raw: true };
    })).concat([{ label: 'Totale', w: totW, align: 'right', bold: true }]);
    var rows = res.phases.map(function (p) {
      return { cells: [(p.index + 1) + '. ' + (p.name || '(senza nome)')].concat(cats.map(function (k) {
        var b = p.byCat[k.id];
        return b && b[key] ? fmt(b[key]) : '-';
      })).concat([p[key] ? fmt(p[key]) : '-']) };
    });
    rows.push({ cells: ['Totale'].concat(cats.map(function (k) { return fmt(k[key]); }))
      .concat([fmt(key === 'hours' ? res.totalHours : res.totalCost)]), bold: true, fill: ACCENT_SOFT });
    doc.table(cols, rows, { size: cats.length > 8 ? 7.2 : 8 });
  }

  function build(project, res) {
    res = res || C.compute(project);
    var doc = new Doc();

    // intestazione
    doc.rect(M, doc.y - 52, CW, 58, ACCENT_SOFT);
    doc.rect(M, doc.y - 52, 4, 58, ACCENT);
    doc.text(M + 14, doc.y - 8, 'HOURSCALCULATOR BY MG V0', 7.5, { bold: true, color: ACCENT });
    doc.text(M + 14, doc.y - 26, fit(project.name, CW - 240, 17, true), 17, { bold: true });
    doc.text(M + 14, doc.y - 41, 'Stima ore di manodopera da planning  ·  ' + project.phases.length + ' fasi  ·  1 giorno = 8 h, 1 settimana = 5 giorni = 40 h', 9, { color: MUTED });
    doc.text(M + CW - 12, doc.y - 12, 'HoursCalculator', 13, { bold: true, color: ACCENT, align: 'right' });
    doc.text(M + CW - 12, doc.y - 23, 'BY MICHELE GRASSELLI', 6.5, { color: MUTED, align: 'right' });
    var d = new Date();
    doc.text(M + CW - 12, doc.y - 41, 'Creato il ' + String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(), 8, { color: MUTED, align: 'right' });
    doc.y -= 66;

    // box totali
    var bw = (CW - 24) / 5, bx = M;
    [
      ['ORE TOTALI', hrs(res.totalHours), ACCENT],
      ['COSTO MANODOPERA', eur(res.totalCost), GREEN],
      ['GIORNI-UOMO', n2(res.totalHours / C.HOURS_DAY), null],
      ['SETTIMANE-UOMO', n2(res.totalHours / C.HOURS_WEEK), null],
      ['COSTO MEDIO ORARIO', eur(res.avgRate) + '/h', null]
    ].forEach(function (b) {
      doc.rect(bx, doc.y - 38, bw, 42, b[2] || HEAD_FILL);
      doc.text(bx + 10, doc.y - 11, b[0], 6.8, { bold: true, color: b[2] ? [1, 1, 1] : MUTED });
      doc.text(bx + 10, doc.y - 29, b[1], b[2] ? 15 : 13, { bold: true, color: b[2] ? [1, 1, 1] : INK });
      bx += bw + 6;
    });
    doc.y -= 50;

    // riepilogo per attività
    doc.heading('Riepilogo per attività');
    var base = res.totalHours || 1;
    var pRows = res.phases.map(function (p) {
      var ph = project.phases[p.index];
      var dur = ph.duration ? n2(ph.duration) + ' ' + (ph.unit === 'giorni' ? (ph.duration === 1 ? 'giorno' : 'giorni') : (ph.duration === 1 ? 'settimana' : 'settimane')) : '-';
      var resList = ph.resources.length ? ph.resources.length + (ph.detailed ? ' (dettaglio settimanale)' : '') : '-';
      return { cells: [(p.index + 1) + '. ' + (p.name || '(senza nome)'), dur, p.days ? n2(p.days) : '-', resList,
        p.hours ? hrs(p.hours) : '-', p.hours ? eur(p.cost) : '-', p.hours ? (p.hours / base * 100).toFixed(1).replace('.', ',') + '%' : '-'] };
    });
    pRows.push({ cells: ['Totale', '', n2(res.totalDays), '', hrs(res.totalHours), eur(res.totalCost), '100%'], bold: true, fill: ACCENT_SOFT });
    doc.table([
      { label: 'Fase', w: 0.26, bold: true }, { label: 'Durata', w: 0.13 }, { label: 'Giorni lav.', w: 0.09, align: 'right' },
      { label: 'Risorse', w: 0.17, color: MUTED }, { label: 'Ore', w: 0.12, align: 'right', bold: true },
      { label: 'Costo', w: 0.14, align: 'right', bold: true }, { label: '% ore', w: 0.09, align: 'right', color: MUTED }
    ], pRows);

    // riepilogo per risorsa
    doc.heading('Riepilogo per risorsa');
    if (!res.cats.length) {
      doc.text(M + 5, doc.y - 6, 'Nessuna risorsa assegnata.', 9, { color: MUTED });
      doc.y -= 20;
    } else {
      var cRows = res.cats.map(function (k) {
        return { cells: [k.name, eur(k.rate) + '/h', hrs(k.hours), n2(k.hours / C.HOURS_DAY), eur(k.cost), (k.hours / base * 100).toFixed(1).replace('.', ',') + '%'] };
      });
      cRows.push({ cells: ['Totale', eur(res.avgRate) + '/h (medio)', hrs(res.totalHours), n2(res.totalHours / C.HOURS_DAY), eur(res.totalCost), '100%'], bold: true, fill: ACCENT_SOFT });
      doc.table([
        { label: 'Risorsa', w: 0.3, bold: true }, { label: 'Costo orario', w: 0.16, align: 'right' },
        { label: 'Ore', w: 0.14, align: 'right', bold: true }, { label: 'Giorni-uomo', w: 0.12, align: 'right' },
        { label: 'Costo', w: 0.17, align: 'right', bold: true }, { label: '% ore', w: 0.11, align: 'right', color: MUTED }
      ], cRows);
    }

    if (res.cats.length) {
      doc.heading('Ore per attività e risorsa');
      matrix(doc, res, 'hours', n2);
      doc.heading('Costi per attività e risorsa', 'in euro');
      matrix(doc, res, 'cost', function (v) { return itNum(v, 2); });
    }

    // dettaglio fasi
    doc.heading('Dettaglio fasi', 'numero di risorse per categoria · + ore secche: ore fisse non moltiplicate per la durata');
    project.phases.forEach(function (ph, pi) {
      var rp = res.phases[pi];
      if (!ph.resources.length) return;
      var title = (pi + 1) + '. ' + (ph.name || '(senza nome)');
      if (ph.detailed && rp.periods.length) {
        var maxCols = 14, chunks = [];
        for (var s = 0; s < rp.periods.length; s += maxCols) chunks.push(rp.periods.slice(s, s + maxCols));
        chunks.forEach(function (ch, ci) {
          var nameW = 0.22, totW = 0.1, hW = 0.1, exW = 0.08;
          var ww = (1 - nameW - totW - hW - exW) / Math.max(ch.length, 4);
          var cols = [{ label: title + (chunks.length > 1 ? ' (' + (ci + 1) + '/' + chunks.length + ')' : ''), w: nameW, bold: true }]
            .concat(ch.map(function (p) { return { label: 'S' + (p.index + 1) + (p.days < C.DAYS_WEEK ? ' ' + n2(p.days) + 'gg' : ''), w: ww, align: 'right' }; }))
            .concat([{ label: '+ Ore secche', w: exW, align: 'right' }, { label: 'Ore', w: hW, align: 'right', bold: true }, { label: 'Costo', w: totW, align: 'right', bold: true }]);
          var rows = ph.resources.map(function (r, ri) {
            var row = rp.rows[ri];
            return { cells: [C.catName(project, r.cat)].concat(ch.map(function (p) { return n2(r.weeks[p.index] || 0); }))
              .concat([ex(row.extra), hrs(row.hours), eur(row.cost)]) };
          });
          rows.push({ cells: ['Totale ' + n2(rp.days) + ' gg'].concat(ch.map(function (p) { return hrs(rp.weekHours[p.index]); }))
            .concat([ex(rp.extraHours), hrs(rp.hours), eur(rp.cost)]), bold: true, fill: HEAD_FILL });
          doc.table(cols, rows, { size: 7.6, rowH: 14 });
        });
      } else {
        var rows2 = ph.resources.map(function (r, ri) {
          var row = rp.rows[ri];
          return { cells: [C.catName(project, r.cat), ph.detailed ? '-' : n2(r.qty), ex(row.extra), n2(rp.days) + ' gg', eur(row.rate) + '/h', hrs(row.hours), eur(row.cost)] };
        });
        rows2.push({ cells: ['Totale', '', ex(rp.extraHours), '', '', hrs(rp.hours), eur(rp.cost)], bold: true, fill: HEAD_FILL });
        doc.table([
          { label: title, w: 0.3, bold: true }, { label: 'N. risorse', w: 0.1, align: 'right' },
          { label: '+ Ore secche', w: 0.1, align: 'right' },
          { label: 'Durata', w: 0.1, align: 'right' }, { label: 'Costo orario', w: 0.12, align: 'right' },
          { label: 'Ore', w: 0.13, align: 'right', bold: true }, { label: 'Costo', w: 0.15, align: 'right', bold: true }
        ], rows2, { size: 8, rowH: 14 });
      }
    });

    // costi orari usati
    doc.heading('Costi orari applicati');
    var rr = project.rates, half = Math.ceil(rr.length / 2), rateRows = [];
    for (var i = 0; i < half; i++) {
      var a = rr[i], b = rr[i + half];
      rateRows.push({ cells: [a.name, eur(a.rate) + '/h', b ? b.name : '', b ? eur(b.rate) + '/h' : ''] });
    }
    doc.table([
      { label: 'Risorsa', w: 0.32 }, { label: 'Costo orario', w: 0.18, align: 'right', bold: true },
      { label: 'Risorsa', w: 0.32 }, { label: 'Costo orario', w: 0.18, align: 'right', bold: true }
    ], rateRows);

    // piè di pagina
    var total = doc.pages.length;
    doc.pages.forEach(function (ops, pi) {
      ops.push('q ' + rgb(FAINT) + ' RG 0.6 w ' + num(M) + ' ' + num(M + 6) + ' m ' + num(M + CW) + ' ' + num(M + 6) + ' l S Q');
      var o = doc.ops; doc.ops = ops;
      doc.text(M, M - 6, 'HoursCalculator by MG V0  ·  by Michele Grasselli  ·  ' + sanitize(project.name), 7, { color: MUTED });
      doc.text(M + CW, M - 6, 'Pagina ' + (pi + 1) + ' di ' + total, 7, { color: MUTED, align: 'right' });
      doc.ops = o;
    });

    return serialize(doc.pages.map(function (ops) { return ops.join('\n') + '\n'; }), project.name);
  }

  /* --------------------------- scrittura --------------------------- */
  function toLatin1(str) {
    var out = new Uint8Array(str.length);
    for (var i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xff;
    return out;
  }
  function serialize(contents, title) {
    var parts = [], length = 0, offsets = [];
    function raw(s) { var b = toLatin1(s); parts.push(b); length += b.length; }
    function obj(n, body) { offsets[n] = length; raw(n + ' 0 obj\n' + body + '\nendobj\n'); }
    var pageCount = contents.length, total = 5 + pageCount * 2;
    raw('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    var kids = [];
    for (var i = 0; i < pageCount; i++) kids.push((6 + i * 2) + ' 0 R');
    obj(2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + pageCount + ' >>');
    obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    obj(5, '<< /Title (' + esc(title || 'Progetto') + ') /Author (Michele Grasselli) /Creator (HoursCalculator by MG V0) /Producer (HoursCalculator by MG V0) >>');
    for (i = 0; i < pageCount; i++) {
      var body = contents[i];
      obj(6 + i * 2, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + num(PAGE_W) + ' ' + num(PAGE_H) +
        '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /ProcSet [/PDF /Text] >> /Contents ' + (7 + i * 2) + ' 0 R >>');
      obj(7 + i * 2, '<< /Length ' + toLatin1(body).length + ' >>\nstream\n' + body + 'endstream');
    }
    var xrefPos = length;
    var xref = 'xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n';
    for (i = 1; i <= total; i++) xref += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    raw(xref);
    raw('trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R /Info 5 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n');
    var out = new Uint8Array(length), off = 0;
    parts.forEach(function (p) { out.set(p, off); off += p.length; });
    return out;
  }

  return { build: build };
})();
