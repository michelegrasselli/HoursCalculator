/* ============================================================
   HoursCalculator by MG — export Excel (.xlsx) senza librerie
   Scrive un file Office Open XML in un archivio ZIP non compresso.
   ============================================================ */
window.HCXlsx = (function () {
  'use strict';

  var C = window.HCCalc;
  var enc = new TextEncoder();

  /* --------------------------- zip --------------------------- */
  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(files) {
    var now = new Date();
    var dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    var dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    var chunks = [], central = [], offset = 0;
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = enc.encode(f.data), crc = crc32(data);
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, dosTime, true); h.setUint16(12, dosDate, true); h.setUint32(14, crc, true);
      h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      chunks.push(new Uint8Array(h.buffer), name, data);
      var cd = new DataView(new ArrayBuffer(46));
      cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true);
      cd.setUint16(10, 0, true); cd.setUint16(12, dosTime, true); cd.setUint16(14, dosDate, true); cd.setUint32(16, crc, true);
      cd.setUint32(20, data.length, true); cd.setUint32(24, data.length, true); cd.setUint16(28, name.length, true);
      cd.setUint16(30, 0, true); cd.setUint16(32, 0, true); cd.setUint16(34, 0, true); cd.setUint16(36, 0, true);
      cd.setUint32(38, 0, true); cd.setUint32(42, offset, true);
      central.push(new Uint8Array(cd.buffer), name);
      offset += 30 + name.length + data.length;
    });
    var cdSize = central.reduce(function (a, b) { return a + b.length; }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    var all = chunks.concat(central, [new Uint8Array(end.buffer)]);
    var total = all.reduce(function (a, b) { return a + b.length; }, 0);
    var out = new Uint8Array(total), off = 0;
    all.forEach(function (b) { out.set(b, off); off += b.length; });
    return out;
  }

  /* --------------------------- fogli --------------------------- */
  // stili: 0 normale, 1 grassetto, 2 euro, 3 euro grassetto, 4 titolo, 5 intestazione, 6 percentuale, 7 grigio, 8 ore, 9 ore grassetto
  var ST = { n: 0, b: 1, eur: 2, eurb: 3, title: 4, head: 5, pct: 6, muted: 7, h: 8, hb: 9 };
  function xmlEsc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; })
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  }
  function colName(i) {
    var s = '';
    i++;
    while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }
  /** rows: array di array; cella = valore oppure {v, s} */
  function sheetXml(rows, widths) {
    var out = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
    if (widths && widths.length) {
      out += '<cols>' + widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>';
    }
    out += '<sheetData>';
    rows.forEach(function (row, ri) {
      out += '<row r="' + (ri + 1) + '">';
      (row || []).forEach(function (cell, ci) {
        if (cell === null || cell === undefined || cell === '') return;
        var v = cell, s = 0;
        if (typeof cell === 'object') { v = cell.v; s = cell.s || 0; }
        if (v === null || v === undefined) return;
        var ref = colName(ci) + (ri + 1);
        if (typeof v === 'number' && isFinite(v)) {
          out += '<c r="' + ref + '"' + (s ? ' s="' + s + '"' : '') + '><v>' + (Math.round(v * 10000) / 10000) + '</v></c>';
        } else {
          out += '<c r="' + ref + '" t="inlineStr"' + (s ? ' s="' + s + '"' : '') + '><is><t xml:space="preserve">' + xmlEsc(v) + '</t></is></c>';
        }
      });
      out += '</row>';
    });
    return out + '</sheetData></worksheet>';
  }
  var STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;"/><numFmt numFmtId="165" formatCode="#,##0.##"/></numFmts>' +
    '<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="15"/><color rgb="FF4F46E5"/><name val="Calibri"/></font><font><sz val="10"/><color rgb="FF64748B"/><name val="Calibri"/></font></fonts>' +
    '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFEEF2FF"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="10">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' +
    '<xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="165" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>' +
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

  function head(labels) { return labels.map(function (l) { return { v: l, s: ST.head }; }); }
  function e(v, bold) { return { v: Math.round((v || 0) * 100) / 100, s: bold ? ST.eurb : ST.eur }; }
  function h(v, bold) { return { v: Math.round((v || 0) * 100) / 100, s: bold ? ST.hb : ST.h }; }
  function b(v) { return { v: v, s: ST.b }; }

  function matrixSheet(res, key) {
    var f = key === 'hours' ? h : e;
    var rows = [head(['Fase'].concat(res.cats.map(function (k) { return k.name; })).concat(['Totale']))];
    res.phases.forEach(function (p) {
      rows.push([b((p.index + 1) + '. ' + (p.name || '(senza nome)'))].concat(res.cats.map(function (k) {
        var c = p.byCat[k.id];
        return f(c ? c[key] : 0);
      })).concat([f(p[key], true)]));
    });
    rows.push([b('Totale')].concat(res.cats.map(function (k) { return f(k[key], true); }))
      .concat([f(key === 'hours' ? res.totalHours : res.totalCost, true)]));
    return sheetXml(rows, [30].concat(res.cats.map(function () { return 16; })).concat([14]));
  }

  function build(project, res) {
    res = res || C.compute(project);
    var base = res.totalHours || 1;

    // Riepilogo
    var sum = [
      [{ v: 'HoursCalculator by MG V0', s: ST.title }],
      [{ v: 'by Michele Grasselli', s: ST.muted }],
      [],
      [b('Progetto'), project.name],
      [b('Fasi'), project.phases.length],
      [b('Ore totali'), h(res.totalHours, true)],
      [b('Costo manodopera'), e(res.totalCost, true)],
      [b('Giorni-uomo (8 h)'), h(res.totalHours / C.HOURS_DAY)],
      [b('Settimane-uomo (40 h)'), h(res.totalHours / C.HOURS_WEEK)],
      [b('Costo medio orario'), e(res.avgRate)],
      [],
      head(['Fase', 'Durata', 'Unità', 'Giorni lavorativi', 'Dettaglio settimane', 'Ore secche', 'Ore', 'Costo', '% ore'])
    ];
    res.phases.forEach(function (p) {
      var ph = project.phases[p.index];
      sum.push([b((p.index + 1) + '. ' + (p.name || '(senza nome)')), ph.duration, ph.unit, p.days, ph.detailed ? 'Sì' : 'No',
        h(p.extraHours), h(p.hours), e(p.cost), { v: p.hours / base, s: ST.pct }]);
    });
    sum.push([b('Totale'), '', '', res.totalDays, '', '', h(res.totalHours, true), e(res.totalCost, true), { v: res.totalHours ? 1 : 0, s: ST.pct }]);
    sum.push([]);
    sum.push(head(['Risorsa', 'Costo orario', 'Ore', 'Giorni-uomo', 'Costo', '% ore']));
    res.cats.forEach(function (k) {
      sum.push([k.name, e(k.rate), h(k.hours), h(k.hours / C.HOURS_DAY), e(k.cost), { v: k.hours / base, s: ST.pct }]);
    });
    sum.push([b('Totale'), e(res.avgRate), h(res.totalHours, true), h(res.totalHours / C.HOURS_DAY, true), e(res.totalCost, true)]);

    // Dettaglio: una riga per fase/risorsa, con le settimane
    var maxW = res.phases.reduce(function (m, p) { return Math.max(m, p.periods.length); }, 0);
    var wkHead = [];
    for (var i = 0; i < maxW; i++) wkHead.push('S' + (i + 1));
    var det = [head(['Fase', 'Risorsa', 'Costo orario', 'Modalità', 'N. risorse (medio)', 'Ore da durata', 'Ore secche', 'Ore totali', 'Costo'].concat(wkHead))];
    project.phases.forEach(function (ph, pi) {
      var rp = res.phases[pi];
      ph.resources.forEach(function (r, ri) {
        var row = rp.rows[ri];
        var line = [b((pi + 1) + '. ' + (ph.name || '(senza nome)')), C.catName(project, r.cat), e(row.rate),
          ph.detailed ? 'per settimana' : 'costante', row.avgQty, h(row.timeHours), h(row.extra), h(row.hours, true), e(row.cost)];
        rp.periods.forEach(function (p, wi) { line.push(ph.detailed ? (r.weeks[wi] || 0) : C.pos(r.qty)); });
        det.push(line);
      });
    });
    det.push([]);
    det.push([{ v: 'Le colonne S1, S2… indicano il numero di risorse in ogni settimana (5 giorni lavorativi; l\'ultima può essere parziale).', s: ST.muted }]);

    det.push([{ v: 'Ore secche: ore fisse aggiunte alla risorsa nella fase, non moltiplicate per giorni o settimane.', s: ST.muted }]);

    // Costi orari
    var rt = [head(['Risorsa', 'Costo orario (€/h)'])];
    project.rates.forEach(function (r) { rt.push([r.name, e(r.rate)]); });

    var sheets = [
      { name: 'Riepilogo', xml: sheetXml(sum, [32, 16, 12, 16, 18, 12, 14, 16, 10]) },
      { name: 'Ore fasi x risorse', xml: matrixSheet(res, 'hours') },
      { name: 'Costi fasi x risorse', xml: matrixSheet(res, 'cost') },
      { name: 'Dettaglio', xml: sheetXml(det, [30, 30, 13, 14, 17, 13, 12, 12, 14].concat(wkHead.map(function () { return 7; }))) },
      { name: 'Costi orari', xml: sheetXml(rt, [34, 18]) }
    ];

    var files = [
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        sheets.map(function (sh, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') +
        '</Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
        sheets.map(function (sh, i) { return '<sheet name="' + sh.name + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        sheets.map(function (sh, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
        '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: 'xl/styles.xml', data: STYLES }
    ];
    sheets.forEach(function (sh, i) { files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: sh.xml }); });
    return zip(files);
  }

  return { build: build };
})();
