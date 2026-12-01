/* export.js — ตัวเขียนไฟล์ล้วน ๆ (ไม่พึ่งไลบรารีภายนอก ใช้ได้ตอนออฟไลน์)
   ZIP (store), Shapefile (Point/PolyLine + DBF UTF-8 + .cpg), CSV, Excel XML, KML, GeoJSON */
'use strict';
const EXP = (() => {
  const enc = new TextEncoder();
  const u8 = s => (s instanceof Uint8Array) ? s : enc.encode(String(s));

  /* ---------- ZIP (no compression) ---------- */
  const CRC = (() => { const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 }
    return t })();
  function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0 }
  function zip(files) { // files: [{name, data}]
    const parts = [], central = []; let off = 0;
    const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF,
      dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
    files.forEach(f => {
      const name = enc.encode(f.name), data = u8(f.data), crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); // UTF-8 names
      h.setUint16(8, 0, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
      h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(10, 0, true); c.setUint16(12, dt, true); c.setUint16(14, dd, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + data.length;
    });
    const cSize = central.reduce((s, b) => s + b.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, cSize, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/zip' });
  }

  /* ---------- Shapefile ---------- */
  // fields: [{n:'NAME'(<=10 ASCII), t:'C'|'N', l:len, d:dec}]
  // features: [{coords:[[x,y],...] (Point = 1 coord), attrs:{NAME:value}}]
  function shapefile(type, features, fields) {
    const isPt = type === 'point', st = isPt ? 1 : 3;
    let xmin = Infinity, ymin = Infinity, xmax = -Infinity, ymax = -Infinity;
    features.forEach(f => f.coords.forEach(([x, y]) => { xmin = Math.min(xmin, x); xmax = Math.max(xmax, x); ymin = Math.min(ymin, y); ymax = Math.max(ymax, y) }));
    if (!features.length) { xmin = ymin = xmax = ymax = 0 }
    const recLens = features.map(f => isPt ? 20 : 44 + 4 + 16 * f.coords.length); // content bytes
    const shpLen = 100 + recLens.reduce((s, l) => s + 8 + l, 0), shxLen = 100 + 8 * features.length;
    const shp = new DataView(new ArrayBuffer(shpLen)), shx = new DataView(new ArrayBuffer(shxLen));
    [[shp, shpLen], [shx, shxLen]].forEach(([v, len]) => {
      v.setInt32(0, 9994, false); v.setInt32(24, len / 2, false); v.setInt32(28, 1000, true); v.setInt32(32, st, true);
      v.setFloat64(36, xmin, true); v.setFloat64(44, ymin, true); v.setFloat64(52, xmax, true); v.setFloat64(60, ymax, true);
    });
    let o = 100;
    features.forEach((f, i) => {
      shx.setInt32(100 + i * 8, o / 2, false); shx.setInt32(104 + i * 8, recLens[i] / 2, false);
      shp.setInt32(o, i + 1, false); shp.setInt32(o + 4, recLens[i] / 2, false); o += 8;
      shp.setInt32(o, st, true);
      if (isPt) { shp.setFloat64(o + 4, f.coords[0][0], true); shp.setFloat64(o + 12, f.coords[0][1], true); o += 20; return }
      const xs = f.coords.map(c => c[0]), ys = f.coords.map(c => c[1]);
      shp.setFloat64(o + 4, Math.min(...xs), true); shp.setFloat64(o + 12, Math.min(...ys), true);
      shp.setFloat64(o + 20, Math.max(...xs), true); shp.setFloat64(o + 28, Math.max(...ys), true);
      shp.setInt32(o + 36, 1, true); shp.setInt32(o + 40, f.coords.length, true); shp.setInt32(o + 44, 0, true);
      let p = o + 48; f.coords.forEach(([x, y]) => { shp.setFloat64(p, x, true); shp.setFloat64(p + 8, y, true); p += 16 });
      o = p;
    });
    return { shp: new Uint8Array(shp.buffer), shx: new Uint8Array(shx.buffer), dbf: dbf(features.map(f => f.attrs), fields), cpg: 'UTF-8' };
  }
  function cutBytes(s, max) { // ตัดสตริง UTF-8 ไม่ให้ขาดกลางตัวอักษร
    let b = enc.encode(s); if (b.length <= max) return b;
    let str = s; while (enc.encode(str).length > max) str = str.slice(0, -1); return enc.encode(str);
  }
  function dbf(rows, fields) {
    const recLen = 1 + fields.reduce((s, f) => s + f.l, 0), hLen = 32 + 32 * fields.length + 1;
    const buf = new Uint8Array(hLen + recLen * rows.length + 1), v = new DataView(buf.buffer), d = new Date();
    buf[0] = 3; buf[1] = d.getFullYear() - 1900; buf[2] = d.getMonth() + 1; buf[3] = d.getDate();
    v.setUint32(4, rows.length, true); v.setUint16(8, hLen, true); v.setUint16(10, recLen, true);
    fields.forEach((f, i) => { const p = 32 + i * 32;
      for (let k = 0; k < Math.min(10, f.n.length); k++) buf[p + k] = f.n.charCodeAt(k);
      buf[p + 11] = f.t.charCodeAt(0); buf[p + 16] = f.l; buf[p + 17] = f.d || 0 });
    buf[hLen - 1] = 0x0D;
    let o = hLen;
    rows.forEach(r => {
      buf[o++] = 0x20;
      fields.forEach(f => {
        let val = r[f.n]; val = val == null ? '' : val;
        if (f.t === 'N') val = (val === '' || isNaN(val)) ? '' : Number(val).toFixed(f.d || 0);
        const b = cutBytes(String(val), f.l), pad = f.l - b.length;
        buf.fill(0x20, o, o + f.l);
        buf.set(b, f.t === 'N' ? o + pad : o);
        o += f.l;
      });
    });
    buf[o] = 0x1A;
    return buf;
  }

  /* ---------- CSV / Excel XML / KML ---------- */
  const csvCell = v => { v = v == null ? '' : String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v };
  const csv = rows => '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  const xe = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function xls(sheets) { // [{name, rows:[[...]], head:rowIndexOfHeader}]
    let x = '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>' +
      '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">' +
      '<Styles><Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#DDE3F3" ss:Pattern="Solid"/></Style><Style ss:ID="t"><Font ss:Bold="1" ss:Size="13"/></Style></Styles>';
    sheets.forEach(s => {
      x += '<Worksheet ss:Name="' + xe(String(s.name).replace(/[\[\]\*\?\/\\:]/g, ' ').slice(0, 31)) + '"><Table>';
      s.rows.forEach((r, i) => {
        const st = i === s.head ? ' ss:StyleID="h"' : (i === 0 ? ' ss:StyleID="t"' : '');
        x += '<Row>' + r.map(c => '<Cell' + st + '><Data ss:Type="' + (typeof c === 'number' && isFinite(c) ? 'Number' : 'String') + '">' + xe(c) + '</Data></Cell>').join('') + '</Row>';
      });
      x += '</Table></Worksheet>';
    });
    return x + '</Workbook>';
  }
  function kml(name, placemarks) { // [{name, desc, color:'ff0000ff'(aabbggrr), point:[lng,lat] | line:[[lng,lat],...]}]
    let k = '<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>' + xe(name) + '</name>';
    placemarks.forEach(p => {
      k += '<Placemark><name>' + xe(p.name) + '</name><description>' + xe(p.desc || '') + '</description>';
      if (p.point) k += '<Style><IconStyle><color>' + p.color + '</color><scale>0.8</scale></IconStyle><LabelStyle><scale>0.7</scale></LabelStyle></Style><Point><coordinates>' + p.point.join(',') + '</coordinates></Point>';
      else k += '<Style><LineStyle><color>' + p.color + '</color><width>3</width></LineStyle></Style><LineString><coordinates>' + p.line.map(c => c.join(',')).join(' ') + '</coordinates></LineString>';
      k += '</Placemark>';
    });
    return k + '</Document></kml>';
  }
  function dataURLBytes(u) { const b = atob(u.split(',')[1] || ''); const a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a }
  function download(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  }
  return { zip, shapefile, csv, xls, kml, dataURLBytes, download, crc32 };
})();
