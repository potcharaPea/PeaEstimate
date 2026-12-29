/* wires.js — แนวพาดสายแบบผัง กฟภ.: เส้นสายไม่ลากผ่านกลางเสา แต่ขนานไปข้างแนวเสา
   วัดจากระบบจำหน่ายเดิม 3 อำเภอ (เสา 33,528 ต้น, 29 ธ.ค. 2569): แรงสูงห่างเสา 4 ม. อยู่ฝั่งถนน 94% · แรงต่ำห่างเสา 6 ม. อยู่ฝั่งบ้าน 92%
   → เสาที่มีทั้งคู่ = ขนาบเสาคนละข้าง · สวิตช์อยู่บนเส้นแรงสูง · หม้อแปลงอยู่ข้างเสาในแนวเสา
   ข้อมูลช่วงสายยังเป็น เสา a → เสา b เหมือนเดิม (ระยะช่วงเสา / BOM คิดจากเสา) — ไฟล์นี้คิดแค่ตำแหน่งเส้นที่วาดและส่งออก
   ฝั่ง: แต่ละแนวเริ่มที่ช่วงแรก (เลขเสาน้อยสุด) = แรงสูงอยู่ขวามือ แล้วช่วงถัดไปตามฝั่งเดิม · ผู้ใช้สลับเองเก็บใน job.flip { idช่วง: 1|-1 } */
'use strict';
const WR = (() => {
  const OFF = { MV: 4, LV: 6 }, KY = 110600, KX = 111320 * Math.cos(16.5 * Math.PI / 180);
  const xy = p => [p.lng * KX, p.lat * KY], ll = q => ({ lat: q[1] / KY, lng: q[0] / KX });
  const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1], crs = (a, b) => a[0] * b[1] - a[1] * b[0], len = a => Math.hypot(a[0], a[1]);
  const right = u => [u[1], -u[0]], vk = s => s.volt === 'LV' ? 'LV' : 'MV';
  /* เรียงช่วงแบบเดียวกันทุกเครื่อง (ลำดับในอาร์เรย์หลังซิงก์ไม่แน่นอน) */
  function live() {
    return spans().map(s => { const a = P(s.a), b = P(s.b); if (a.lat == null || b.lat == null) return null; const A = xy(a), B = xy(b), d = [B[0] - A[0], B[1] - A[1]], n = len(d); if (n < .01) return null;
      return { s, a, b, A, B, u: [d[0] / n, d[1] / n], hi: Math.max(a.no, b.no), lo: Math.min(a.no, b.no) } }).filter(Boolean)
      .sort((x, y) => x.hi - y.hi || x.lo - y.lo || (x.s.volt < y.s.volt ? 1 : x.s.volt > y.s.volt ? -1 : 0) || (x.s.id < y.s.id ? -1 : 1));
  }
  const out = (r, pid) => r.s.a === pid ? r.u : [-r.u[0], -r.u[1]];
  function sides(R) { /* r.g = +1 แรงสูงอยู่ขวามือเมื่อเดิน a→b */
    const at = {}, F = job.flip || {}; R.forEach(r => [r.s.a, r.s.b].forEach(k => (at[k] = at[k] || []).push(r)));
    R.forEach(r => { r.g = 0 });
    R.forEach(r => { let best = null;
      for (const k of [r.s.a, r.s.b]) for (const t of at[k]) { if (t === r || !t.g) continue; const pair = (t.s.a === r.s.a && t.s.b === r.s.b) || (t.s.a === r.s.b && t.s.b === r.s.a), c = pair ? 9 : -dot(out(r, k), out(t, k));
        if (!best || c > best.c) best = { c, g: pair ? (t.s.a === r.s.a ? t.g : -t.g) : (r.s.a === k) !== (t.s.a === k) ? t.g : -t.g } }
      r.root = !best; r.g = F[r.s.id] || (best ? best.g : 1) });
    return at;
  }
  /* mpp = เมตรต่อพิกเซล (0 = ระยะจริง ใช้ตอนส่งออก) · ซูมออกแล้วเส้นยังต้องพ้นตัวเสา → มีระยะขั้นต่ำเป็นพิกเซล */
  function solve(mpp, z) {
    const R = live(), at = sides(R), m = z >= 18 ? [15, 18] : z === 17 ? [11, 13] : z === 16 ? [8, 9] : [5, 6], off = { MV: Math.max(OFF.MV, (mpp || 0) * m[0]), LV: Math.max(OFF.LV, (mpp || 0) * m[1]) };
    R.forEach(r => { const n = right(r.u), k = vk(r.s), d = off[k] * r.g * (k === 'MV' ? 1 : -1); r.v = [n[0] * d, n[1] * d]; r.end = {} });
    const feet = {};
    for (const pid in at) { const p = xy(P(pid));
      for (const k of ['MV', 'LV']) { const G = at[pid].filter(r => vk(r.s) === k).map(r => ({ r, o: out(r, pid), f: add(p, r.v, 1) })); if (!G.length) continue;
        /* คู่ที่เป็นแนวเดียวกันที่สุด = สายวิ่งผ่าน ที่เหลือ = สายแยก */
        let pr = null; for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) { const c = dot(G[i].o, G[j].o); if (c < .8 && (!pr || c < pr.c)) pr = { c, a: G[i], b: G[j] } }
        let pt = null;
        if (pr) { const { a, b } = pr, x = crs(a.o, b.o), same = dot(a.r.v, right([-a.o[0], -a.o[1]])) * dot(b.r.v, right(b.o)) > 0;
          if (!same) pt = a.f; /* สลับฝั่งที่ต้นนี้ → ช่วงถัดไปลากเฉียงข้ามไป */
          else if (Math.abs(x) < .06) pt = [(a.f[0] + b.f[0]) / 2, (a.f[1] + b.f[1]) / 2];
          else { const t = crs([b.f[0] - a.f[0], b.f[1] - a.f[1]], b.o) / x; pt = add(a.f, a.o, t); if (len([pt[0] - p[0], pt[1] - p[1]]) > off[k] * 3.2) pt = [(a.f[0] + b.f[0]) / 2, (a.f[1] + b.f[1]) / 2] }
          a.e = b.e = pt }
        G.forEach(g => { if (!g.e && pr) { let best = null; /* สายแยก: ลากไปชนเส้นหลัก */
            for (const t of [pr.a, pr.b]) { const x = crs(g.o, t.o); if (Math.abs(x) < .2) continue; const d = [t.f[0] - g.f[0], t.f[1] - g.f[1]], q = crs(d, t.o) / x, w = crs(d, g.o) / x; if (Math.abs(q) < off[k] * 4 && w > -off[k] * 1.6 && (!best || Math.abs(q) < Math.abs(best))) best = q }
            if (best != null) g.e = add(g.f, g.o, best) }
          g.r.end[pid] = g.e || g.f });
        const E = pt || G[0].f, L = G.slice().sort((a, b) => b.r.hi - a.r.hi || b.r.lo - a.r.lo);
        (feet[pid] = feet[pid] || {})[k] = { x: E[0] - p[0], y: E[1] - p[1], o: L.map(g => g.o), d: L.map(g => len([g.r.B[0] - g.r.A[0], g.r.B[1] - g.r.A[1]])) } } }
    const line = {}; R.forEach(r => { line[r.s.id] = [ll(r.end[r.s.a]), ll(r.end[r.s.b])] });
    return { line, feet };
  }
  /* สลับฝั่ง: all = ทั้งแนวที่ต่อกัน · ไม่งั้นตั้งแต่ช่วงนี้ไป */
  function flip(id, all) {
    const R = live(), at = sides(R), r = R.find(x => x.s.id === id); if (!r) return; const F = job.flip = Object.assign({}, job.flip);
    const pairOf = x => R.filter(t => t !== x && ((t.s.a === x.s.a && t.s.b === x.s.b) || (t.s.a === x.s.b && t.s.b === x.s.a)));
    if (!all) { F[id] = -r.g; pairOf(r).forEach(t => { F[t.s.id] = -t.g }); return }
    const set = new Set([r]), q = [r]; while (q.length) { const x = q.pop(); for (const k of [x.s.a, x.s.b]) for (const t of at[k]) if (!set.has(t)) { set.add(t); q.push(t) } }
    const C = R.filter(x => set.has(x)); C.forEach(x => { if (x.root || F[x.s.id]) F[x.s.id] = -x.g });
  }
  const pair = s => spans().find(t => t.id !== s.id && t.volt !== s.volt && ((t.a === s.a && t.b === s.b) || (t.a === s.b && t.b === s.a)));
  const addPair = (s, w) => { const lv = s.volt === 'MV', n = Object.assign({}, s, { id: uid(), volt: lv ? 'LV' : 'MV', wire: w ? w.wire : WIRES[lv ? 'LV' : 'MV'][0], code: '', phases: w ? w.phases : lv ? 4 : 3, remWire: '', remPhases: w ? w.phases : lv ? 4 : 3 }); if (n.st === 'both') n.st = 'cons'; touch(n); job.spans.push(n); return n };
  const reFlip = (j, map) => { if (j.flip) j.flip = Object.fromEntries(Object.entries(j.flip).filter(([k]) => map[k]).map(([k, v]) => [map[k], v])) }; /* ทำสำเนา/นำเข้า: id ช่วงเปลี่ยน */
  return { solve, flip, pair, addPair, reFlip, OFF };
})();
