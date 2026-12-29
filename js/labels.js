/* labels.js — ป้ายกำกับเสาบนแผนที่ + จัดที่วางเอง
   ป้าย 2 ชั้น: เลขเสาบนพื้นสีตามงาน (น้ำเงิน = ใหม่, แดง = รื้อ, ดำ = เดิม) · บรรทัดล่าง = ขนาดเสา / หัวเสาแบบผัง
   หลบ: แนวสาย เสา อุปกรณ์ สายยึดโยง หมุด ข้อความขนาดสาย และป้ายอื่น · ต้องวางห่างจากเสา = มีเส้นชี้กลับมาที่เสา
   ที่ไม่พอ → ย่อเหลือเลขเสา → ยังไม่พอ = ซ่อน (ซูมเข้าก็ขึ้น) · คิดใหม่ทุกครั้งที่ซูมหรือวาดใหม่ เลื่อนแผนที่ไม่ต้องคิดใหม่
   drawFeatures (app.js) เติมสิ่งกีดขวางผ่าน LAB.reset / seg / box / wire / pole แล้วเรียก LAB.layout */
'use strict';
const LAB = (() => {
  let segs = [], boxes = [], labs = [], wires = [], dists = [];
  const R = [9, 16, 26, 40, 58, 80]; /* ระยะจากเสาถึงขอบป้าย (px) — ลองใกล้สุดก่อน */
  const DIRS = Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8, c = Math.cos(a), s = Math.sin(a); return { c, s, k: c > .99 ? 0 : c < -.99 ? 1 : Math.abs(c) > .3 ? 2 : 4 } }); /* ชอบขวา ซ้าย เฉียง แล้วค่อยบน/ล่าง */
  const reset = () => { segs = []; boxes = []; labs = []; wires = []; dists = [] };
  const seg = (a, b, t) => segs.push({ a, b, t: t || 4 });
  /* สิ่งกีดขวางที่ผูกกับจุดบนแผนที่ แต่ขนาดเป็น px: x,y = ระยะเยื้อง · eq = ย่อ/ซ่อนตามซูมเหมือนอุปกรณ์ */
  const box = (ll, x, y, w, h, eq) => boxes.push({ ll, x, y, w, h, eq });
  const ray = (ll, x1, y1, x2, y2, eq) => boxes.push({ ll, x1, y1, x2, y2, eq });
  const wire = (a, b, m, from, row) => wires.push({ a, b, m, from, row: row || 0 }); /* from = กลางแนวเสา → ข้อความอยู่ฝั่งตรงข้าม · row = แถวที่ */
  const dist = (a, b, m) => dists.push({ a, b, m });
  const mk = (p, cls, html) => L.marker([p.lat, p.lng], { interactive: false, keyboard: false, zIndexOffset: 3000, icon: L.divIcon({ className: 'pl ' + cls, iconSize: [0, 0], html }) }).addTo(featLayer);
  function pole(p, act) {
    const k = p.kind === 'new' ? 'new' : p.kind === 'remove' ? 'rem' : 'old', tag = k === 'new' ? '(IN)' : k === 'rem' ? '(RM)' : '';
    const ct = isIns() && job.counters ? job.counters.map(c => { const q = ctrQty(p, c); return q ? `<b class="${c.st === 'cons' ? 'i' : 'r'}">${c.st === 'cons' ? '+' : '−'}${q}</b>` : '' }).join(' ') : '';
    const h = p.height ? `<b class="${k === 'rem' ? 'r' : k === 'new' ? 'i' : ''}">${esc(p.height)}${tag}</b>` : '';
    const d = ct || [h, p.struct ? `<b class="i st">${esc(p.struct)}</b>` : '', p.structRm ? `<b class="r st">RM ${esc(p.structRm)}</b>` : ''].filter(Boolean).join(' ');
    const m = mk(p, k + (act ? ' act' : ''), `<svg class="ld" width="1" height="1"><path class="w"/><path/></svg><div class="bx"><i>${esc(p.label)}</i>${d ? `<span>${d}</span>` : ''}</div>`);
    labs.push({ p, m, act, always: !!ct, short: h }); return m;
  }
  /* เส้นตัดกรอบไหม (Liang–Barsky) */
  function hit(x1, y1, x2, y2, l, t, r, b) {
    let u = 0, v = 1; const dx = x2 - x1, dy = y2 - y1;
    for (const [p, q] of [[-dx, x1 - l], [dx, r - x1], [-dy, y1 - t], [dy, b - y1]]) { if (!p) { if (q < 0) return false } else { const k = q / p; if (p < 0) { if (k > u) u = k } else if (k < v) v = k; if (u > v) return false } }
    return true;
  }
  /* จุดบนกรอบที่ใกล้เสาที่สุด = ปลายเส้นชี้ */
  const tip = (c, o) => [Math.max(c.l, Math.min(o.x, c.r)), Math.max(c.t, Math.min(o.y, c.b))];
  const cross = (c, o) => o.r > c.l && o.l < c.r && o.b > c.t && o.t < c.b;
  function layout() {
    if (!map || !job) return;
    const z = map.getZoom(), far = z < 16 ? 2 : z < 18 ? 1 : 0, quick = mode === 'quick', brief = z < 19, pt = ll => map.latLngToLayerPoint(ll), eqS = far === 2 ? 0 : far === 1 ? .6 : 1;
    const S = segs.map(s => { const a = pt(s.a), b = pt(s.b); return { x1: a.x, y1: a.y, x2: b.x, y2: b.y, t: s.t, c: 160 } }), B = [];
    boxes.forEach(o => { const k = o.eq ? eqS : 1; if (!k) return; const c = pt(o.ll);
      if (o.w == null) return S.push({ x1: c.x + o.x1 * k, y1: c.y + o.y1 * k, x2: c.x + o.x2 * k, y2: c.y + o.y2 * k, t: 3, c: 110 });
      const x = c.x + o.x * k, y = c.y + o.y * k, w = o.w * k / 2, h = o.h * k / 2; B.push({ l: x - w, r: x + w, t: y - h, b: y + h, c: o.eq ? 200 : 400 }) });
    /* ระยะช่วงเสา: กลางระหว่างเสาสองต้น · ชนอุปกรณ์ → เลื่อนไปตามแนว */
    const T = [[.5, 0], [.6, 0], [.4, 0], [.7, 0], [.3, 0], [.5, 10], [.5, -10], [.5, 24], [.5, -24]]; /* [ตำแหน่งตามแนว, เยื้องข้าง px] */
    dists.forEach(o => { const e = o.m.getElement(); if (!e) return; const a = pt(o.a), b = pt(o.b), ok = Math.hypot(b.x - a.x, b.y - a.y) > 46 && (quick || !far); e.style.display = ok ? '' : 'none';
      if (ok) { const D = Math.hypot(b.x - a.x, b.y - a.y), bx = ([t, o]) => { const x = a.x + (b.x - a.x) * t - (b.y - a.y) / D * o, y = a.y + (b.y - a.y) * t + (b.x - a.x) / D * o; return { x, y, l: x - 14, r: x + 14, t: y - 6, b: y + 6 } }, free = k => !B.some(q => cross(bx(k), q)), t = T.find(k => { const c = bx(k); return free(k) && !S.some(s => s.c === 160 && hit(s.x1, s.y1, s.x2, s.y2, c.l + 1, c.t + 1, c.r - 1, c.b - 1)) }) || T.find(free) || T[0], { x, y } = bx(t);
        e.firstChild.style.transform = `translate(-50%,-50%) translate(${x - (a.x + b.x) / 2}px,${y - (a.y + b.y) / 2}px)`; B.push({ l: x - 14, r: x + 14, t: y - 6, b: y + 6, c: 150 }) } });
    /* ข้อความขนาดสาย: วางขนานข้างเส้น · สายสั้นกว่าข้อความ = ซ่อน (แตะเส้นดูได้) */
    const wel = wires.map(w => w.m.getElement() && w.m.getElement().firstChild); wel.forEach(e => { if (e) e.style.display = '' });
    const ww = wel.map(e => e ? e.offsetWidth : 0);
    /* สายขนาดเดียวกันต่อกันหลายช่วง → เขียนห่างๆ ไม่ซ้ำทุกช่วง (ช่วงใกล้กันกว่า 300 px ในแนวเดียวกัน = เขียนครั้งเดียว) */
    const put = [], same = (t, x, y, r) => put.some(q => q.t === t && Math.hypot(q.x - x, q.y - y) < 300 && Math.abs(Math.sin(q.r - r)) < .3);
    wires.forEach((w, i) => { const e = wel[i]; if (!e) return; const a = pt(w.a), b = pt(w.b), len = Math.hypot(b.x - a.x, b.y - a.y), n = ww[i];
      if (!n || far || len < n + 26) { e.style.display = 'none'; return }
      let rot = Math.atan2(b.y - a.y, b.x - a.x); if (rot > Math.PI / 2) rot -= Math.PI; if (rot <= -Math.PI / 2 + .001) rot += Math.PI;
      const cen = o => [(a.x + b.x) / 2 - Math.sin(rot) * o, (a.y + b.y) / 2 + Math.cos(rot) * o], c0 = Math.cos(rot) * n / 2, s0 = Math.sin(rot) * n / 2;
      const f = pt(w.from), far1 = o => { const [x, y] = cen(o); return Math.hypot(x - f.x, y - f.y) }, off = (8 + w.row * 11) * (far1(9) > far1(-9) ? 1 : -1);
      /* ทับอุปกรณ์ → เลื่อนไปตามเส้น ยังไม่ได้ = ซ่อน (แตะเส้นดูได้) */
      if (same(e.textContent, (a.x + b.x) / 2, (a.y + b.y) / 2, rot)) { e.style.display = 'none'; return }
      const m = (len - n) / 2 - 6, c1 = cen(off), sh = [0, .5, -.5, 1, -1].map(k => k * m).find(k => { const x = c1[0] + Math.cos(rot) * k, y = c1[1] + Math.sin(rot) * k; return !B.some(q => q.c !== 400 && hit(x - c0, y - s0, x + c0, y + s0, q.l - 4, q.t - 4, q.r + 4, q.b + 4)) });
      if (sh == null) { e.style.display = 'none'; return }
      e.style.transform = `translate(-50%,-50%) rotate(${rot}rad) translate(${sh}px,${off}px)`; const cx = c1[0] + Math.cos(rot) * sh, cy = c1[1] + Math.sin(rot) * sh;
      put.push({ t: e.textContent, x: cx, y: cy, r: rot }); S.push({ x1: cx - c0, y1: cy - s0, x2: cx + c0, y2: cy + s0, t: 8, c: 120 }) });
    const P2 = labs.map(o => { const el = o.m.getElement(); el.classList.remove('min', 'off'); el.classList.toggle('sm', far > 0); return { o, el, bx: el.querySelector('.bx'), at: pt(o.m.getLatLng()), box: null } });
    P2.forEach(q => { q.el.classList.toggle('min', brief && !q.o.always) });
    P2.forEach(q => { q.w = q.bx.offsetWidth; q.h = q.bx.offsetHeight; q.w0 = q.bx.firstChild.offsetWidth + 2; q.h0 = q.bx.firstChild.offsetHeight + 2 }); /* วัดรวดเดียว ไม่ให้เบราว์เซอร์จัดหน้าใหม่ทุกป้าย */
    const many = P2.length > 60;
    const near = P2.map(q => { const g = (far === 2 ? 60 : far === 1 && many ? 80 : 130) + q.w, a = { l: q.at.x - g, r: q.at.x + g, t: q.at.y - g, b: q.at.y + g };
      return { S: S.filter(s => hit(s.x1, s.y1, s.x2, s.y2, a.l, a.t, a.r, a.b)), B: B.filter(b => cross(a, b)), L: P2.filter(x => x !== q && Math.abs(x.at.x - q.at.x) < g * 2 && Math.abs(x.at.y - q.at.y) < g * 2) } });
    /* ซูมไกล/งานใหญ่: ลองวงใกล้พอ ไม่งั้นมือถือหน่วงและเส้นชี้รก */
    const rings = far === 2 ? R.slice(0, 2) : far === 1 && many ? R.slice(0, 3) : R;
    const place = (q, n, w, h) => { let best = null;
      for (const r of rings) { for (const d of DIRS) {
        const x = q.at.x + d.c * (r + w / 2), y = q.at.y + d.s * (r + h / 2), c = { l: x - w / 2, r: x + w / 2, t: y - h / 2, b: y + h / 2, far: r }; let k = r * .7 + d.k;
        for (const b of n.B) if (cross(c, b)) k += b.c;
        for (const s of n.S) if (hit(s.x1, s.y1, s.x2, s.y2, c.l - s.t, c.t - s.t, c.r + s.t, c.b + s.t)) k += s.c;
        for (const o of n.L) if (o.box && cross({ l: c.l - 2, r: c.r + 2, t: c.t - 2, b: c.b + 2 }, o.box)) k += 350;
        if (r > 14 && k < 100) { /* เส้นชี้ไม่พาดเสา / อุปกรณ์ / ป้ายอื่น และเลี่ยงข้ามสาย */
          const [ex, ey] = tip(c, q.at), D = Math.hypot(ex - q.at.x, ey - q.at.y) || 1, sx = q.at.x + (ex - q.at.x) * 13 / D, sy = q.at.y + (ey - q.at.y) * 13 / D;
          for (const b of n.B) if (b.c > 200 && !(Math.abs((b.l + b.r) / 2 - q.at.x) < 2 && Math.abs((b.t + b.b) / 2 - q.at.y) < 2) && hit(sx, sy, ex, ey, b.l, b.t, b.r, b.b)) k += 100;
          for (const o of n.L) if (o.box && hit(sx, sy, ex, ey, o.box.l, o.box.t, o.box.r, o.box.b)) k += 100;
          for (const s of n.S) if (s.c === 160 && ((s.x2 - s.x1) * (sy - s.y1) - (s.y2 - s.y1) * (sx - s.x1)) * ((s.x2 - s.x1) * (ey - s.y1) - (s.y2 - s.y1) * (ex - s.x1)) < 0 && ((ex - sx) * (s.y1 - sy) - (ey - sy) * (s.x1 - sx)) * ((ex - sx) * (s.y2 - sy) - (ey - sy) * (s.x2 - sx)) < 0) k += 45 }
        if (!best || k < best.k) { best = c; best.k = k } }
        if (best.k < r * .7 + 30) break } /* วงใกล้มีที่ว่างแล้ว ไม่ต้องลองวงไกล */
      return best };
    for (let pass = 0; pass < (far && many ? 1 : 2); pass++) P2.map((q, i) => i).sort((a, b) => !!P2[b].o.act - !!P2[a].o.act).forEach(i => { const q = P2[i], n = near[i]; q.box = null; q.min = false;
      let c = place(q, n, q.w, q.h); if (c.k >= 100 && q.h > q.h0 + 4) { const s = place(q, n, q.w0, q.h0); if (s.k < c.k) { c = s; q.min = true } }
      q.box = c.k < 100 || q.o.act ? c : null });
    P2.forEach(q => { const c = q.box; if (!c) return q.el.classList.add('off'); if (q.min) q.el.classList.add('min');
      const l = c.l - q.at.x, t = c.t - q.at.y; q.bx.style.transform = `translate(${l.toFixed(1)}px,${t.toFixed(1)}px)`;
      const [ex, ey] = tip(c, q.at).map((v, i) => v - (i ? q.at.y : q.at.x)), D = Math.hypot(ex, ey), d = c.far > 14 ? `M${(ex / D * 8).toFixed(1)} ${(ey / D * 8).toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}` : '';
      q.el.querySelectorAll('path').forEach(e => e.setAttribute('d', d)) });
  }
  return { reset, seg, box, ray, wire, dist, pole, layout };
})();
