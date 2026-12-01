/* cloud.js — ซิงก์กับ Supabase ผ่าน REST (ไม่ต้องโหลดไลบรารี)
   ทำงานเมื่อ config.js มี supabaseUrl + supabaseKey (publishable key) เท่านั้น — ไม่มีก็เป็นโหมดในเครื่องล้วน
   ⚠️ ยังไม่ได้ทดสอบกับโปรเจกต์จริง (รอผู้ใช้สร้างโปรเจกต์) — ดู supabase/README.md
   - สมาชิก: สมัครด้วยอีเมล + รหัสผ่าน (Supabase Auth) → ผู้ดูแลอนุมัติใน table profiles → เห็น/แก้งานของหน่วยงานตัวเอง
   - เครื่องเป็นต้นฉบับ (offline-first) · ส่งเฉพาะแถวที่เปลี่ยน · เซิร์ฟเวอร์เก็บแถวที่ cts ใหม่กว่า (last-writer-wins ต่อแถว) */
'use strict';
const CLOUD = (() => {
  const cfg = window.PEA_CONFIG || {};
  const BASE = (cfg.supabaseUrl || '').replace(/\/$/, ''), KEY = cfg.supabaseKey || '';
  const enabled = !!(BASE && KEY);
  const SK = 'pea2-sb-session', PK = 'pea2-sb-profile';
  let sess = null, prof = null, st = 'ยังไม่ได้ซิงก์', timers = {};
  try { sess = JSON.parse(localStorage.getItem(SK) || 'null'); prof = JSON.parse(localStorage.getItem(PK) || 'null') } catch (e) { }

  async function authFetch(path, body) {
    const r = await fetch(BASE + '/auth/v1' + path, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(thaiErr(j.msg || j.error_description || j.message || ('ผิดพลาด ' + r.status)));
    return j;
  }
  function thaiErr(m) {
    if (/invalid login/i.test(m)) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
    if (/already registered/i.test(m)) return 'อีเมลนี้สมัครไว้แล้ว';
    if (/not confirmed/i.test(m)) return 'ยังไม่ได้ยืนยันอีเมล — เปิดลิงก์ในอีเมลก่อน';
    return m;
  }
  function keep(s) { sess = s; if (sess && !sess.expires_at) sess.expires_at = Math.floor(Date.now() / 1000) + (sess.expires_in || 3600); localStorage.setItem(SK, JSON.stringify(sess)) }
  async function token() {
    if (!sess) throw new Error('ยังไม่ได้เข้าสู่ระบบ');
    if (sess.expires_at * 1000 < Date.now() + 60000) {
      try { keep(await authFetch('/token?grant_type=refresh_token', { refresh_token: sess.refresh_token })) }
      catch (e) { if (navigator.onLine) { await signOut(); } throw e }
    }
    return sess.access_token;
  }
  async function api(path, opt) {
    opt = opt || {}; const tok = await token();
    const r = await fetch(BASE + path, Object.assign({}, opt, { headers: Object.assign({ apikey: KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, opt.headers || {}) }));
    if (!r.ok) { const t = await r.text(); throw new Error(r.status + ' ' + t.slice(0, 200)) }
    const txt = await r.text(); return txt ? JSON.parse(txt) : null;
  }
  const upsert = (table, rows) => rows.length ? api('/rest/v1/' + table + '?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows) }) : null;

  /* ---------- สมาชิก ---------- */
  async function signUp(email, password, name, office) {
    // name/office ใน user_metadata ใช้แค่ตั้งต้นโปรไฟล์ — สิทธิ์จริงอยู่ที่ profiles.approved / profiles.office (แก้ได้เฉพาะผู้ดูแล)
    const r = await authFetch('/signup', { email, password, data: { name, office } });
    if (r.access_token) { keep(r); await refreshProfile(); return { needConfirm: false } }
    return { needConfirm: true };
  }
  async function signIn(email, password) { keep(await authFetch('/token?grant_type=password', { email, password })); await refreshProfile() }
  async function signOut() {
    try { if (sess) await fetch(BASE + '/auth/v1/logout', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + sess.access_token } }) } catch (e) { }
    sess = null; prof = null; localStorage.removeItem(SK); localStorage.removeItem(PK);
  }
  const recover = email => authFetch('/recover', { email });
  async function refreshProfile() {
    if (!sess) return null;
    const uidv = sess.user && sess.user.id;
    const rows = await api('/rest/v1/profiles?select=id,name,email,office,approved,is_admin&id=eq.' + uidv);
    prof = rows && rows[0] ? Object.assign({ email: sess.user.email }, rows[0]) : { email: sess.user.email, approved: false };
    localStorage.setItem(PK, JSON.stringify(prof)); return prof;
  }

  /* ---------- แปลงแถว ---------- */
  const JOB_COLS = 'id,office,name,type,data,del,cts,updated_at,updated_by';
  const jobRow = j => ({ id: j.id, office: j.office || '', name: j.name, type: j.type, del: !!j.del, cts: j.updatedAt || Date.now(), updated_by: j.by || '',
    data: { counters: j.counters || null, presets: j.presets || [], defWire: j.defWire, defGuy: j.defGuy, autoSpan: j.autoSpan, created: j.created } });
  const ptRow = (j, p) => ({ id: p.id, job_id: j.id, cat: p.cat, no: p.no, label: p.label, lat: p.lat, lng: p.lng, acc: p.acc, src: p.src || '', kind: p.kind || null,
    height: p.height || '', struct: p.struct || '', struct_rm: p.structRm || '', items: p.items || [], guys: p.guys || [], equip: p.equip || [], note: p.note || '', done: !!p.done, del: !!p.del,
    photo_paths: p.photoPaths || [], cts: p.ts || p.created || Date.now(), updated_by: p.by || '' });
  const spRow = (j, s) => ({ id: s.id, job_id: j.id, a_id: s.a, b_id: s.b, volt: s.volt, wire: s.wire || '', code: s.code || '', phases: s.phases, st: s.st,
    rem_wire: s.remWire || '', rem_phases: s.remPhases || s.phases, len_manual: s.lenManual || null, del: !!s.del, cts: s.ts || Date.now(), updated_by: s.by || '' });
  const fromPt = r => ({ id: r.id, cat: r.cat, no: r.no, label: r.label, lat: r.lat, lng: r.lng, acc: r.acc, src: r.src, kind: r.kind, height: r.height, struct: r.struct, structRm: r.struct_rm,
    items: r.items || [], guys: r.guys || [], equip: r.equip || [], note: r.note, done: r.done, del: r.del, photoPaths: r.photo_paths || [], photos: [], ts: r.cts, by: r.updated_by });
  const fromSp = r => ({ id: r.id, a: r.a_id, b: r.b_id, volt: r.volt, wire: r.wire, code: r.code, phases: r.phases, st: r.st, remWire: r.rem_wire, remPhases: r.rem_phases, lenManual: r.len_manual, del: r.del, ts: r.cts, by: r.updated_by });

  const ready = () => enabled && sess && prof && prof.approved;

  /* ---------- push ---------- */
  async function push(j) {
    if (!ready()) return;
    if (j.demo) return; // งานตัวอย่างอยู่ในเครื่องเท่านั้น
    if (j.office !== prof.office) { st = `งาน "${j.name}" เป็นของ ${j.office} — เก็บไว้ในเครื่อง`; return }
    const since = j._pushedAt || 0, t0 = Date.now();
    await upsert('jobs', [jobRow(j)]);
    await upsert('points', j.points.filter(p => (p.ts || p.created || 0) > since).map(p => ptRow(j, p)));
    await upsert('spans', j.spans.filter(s => (s.ts || 0) > since).map(s => spRow(j, s)));
    await pushPhotos(j);
    j._remote = true; j._pushedAt = t0; await dbPut(j);
  }
  async function pushPhotos(j) { // รูปถูกย่อเหลือ ~100-200KB ในเครื่องแล้ว · โหลดลงเฉพาะตอนเปิดดู เพื่อประหยัด egress
    for (const p of j.points) {
      const ph = p.photos || []; p.photoPaths = p.photoPaths || [];
      for (let i = p.photoPaths.length; i < ph.length; i++) {
        const path = `${j.id}/${p.id}/${Date.now()}_${i}.jpg`;
        const r = await fetch(BASE + '/storage/v1/object/photos/' + path, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + await token(), 'Content-Type': 'image/jpeg' }, body: EXP.dataURLBytes(ph[i]) });
        if (!r.ok) throw new Error('อัปโหลดรูปไม่สำเร็จ ' + r.status);
        p.photoPaths.push(path); p.ts = Date.now(); await upsert('points', [ptRow(j, p)]);
      }
    }
  }
  function queue(j) {
    if (!ready() || !j) return;
    clearTimeout(timers[j.id]);
    timers[j.id] = setTimeout(() => push(j).then(() => { st = 'ซิงก์ล่าสุด ' + new Date().toLocaleTimeString('th-TH') })
      .catch(e => { st = navigator.onLine ? 'ซิงก์ไม่สำเร็จ: ' + e.message : 'ออฟไลน์ — จะซิงก์เมื่อมีสัญญาณ' }), 1500);
  }

  /* ---------- pull ---------- */
  async function pull(j) {
    const since = j._pulledAt || '1970-01-01T00:00:00Z', q = `job_id=eq.${j.id}&updated_at=gt.${encodeURIComponent(since)}&order=updated_at.asc`;
    const [jr, pts, sps] = await Promise.all([api(`/rest/v1/jobs?select=${JOB_COLS}&id=eq.${j.id}`), api('/rest/v1/points?select=*&' + q), api('/rest/v1/spans?select=*&' + q)]);
    let last = since;
    const merge = (arr, rows, conv) => rows.forEach(r => { const o = conv(r), i = arr.findIndex(x => x.id === o.id);
      if (i < 0) arr.push(o); else if ((o.ts || 0) > (arr[i].ts || 0)) arr[i] = Object.assign(arr[i], o, { photos: arr[i].photos || [] });
      if (r.updated_at > last) last = r.updated_at });
    merge(j.points, pts || [], fromPt); merge(j.spans, sps || [], fromSp);
    if (jr && jr[0] && jr[0].cts > (j.updatedAt || 0)) { const r = jr[0]; Object.assign(j, { name: r.name, office: r.office, del: r.del, updatedAt: r.cts, by: r.updated_by }, r.data || {}) }
    j._pulledAt = last; j._remote = true; await dbPut(j);
  }
  async function syncAll() {
    if (!ready()) { if (sess) await refreshProfile().catch(() => { }); if (!ready()) return }
    try {
      const local = await dbAll(), byId = {}; local.forEach(j => byId[j.id] = j);
      for (const j of local) await push(j);
      const remote = await api(`/rest/v1/jobs?select=${JOB_COLS}&order=updated_at.desc&limit=300`) || [];
      for (const r of remote) {
        let j = byId[r.id];
        if (!j) { if (r.del) continue; j = Object.assign({ id: r.id, name: r.name, office: r.office, type: r.type, updatedAt: 0, points: [], spans: [], presets: [] }, r.data || {}) }
        await pull(j);
      }
      st = 'ซิงก์ล่าสุด ' + new Date().toLocaleTimeString('th-TH');
    } catch (e) { st = navigator.onLine ? 'ซิงก์ไม่สำเร็จ: ' + e.message : 'ออฟไลน์ — จะซิงก์เมื่อมีสัญญาณ' }
  }
  async function init() {
    if (!enabled) return;
    window.addEventListener('online', () => syncAll());
    if (sess) { refreshProfile().then(() => syncAll()).catch(() => { }) }
  }
  /* ---------- หน่วยงาน (อ่านได้โดยไม่ต้องล็อกอิน เพื่อใช้ตอนสมัคร) ---------- */
  let offs = []; try { offs = JSON.parse(localStorage.getItem('pea2-sb-offices') || '[]') } catch (e) { }
  async function loadOffices() {
    const r = await fetch(BASE + '/rest/v1/offices?select=name&order=name', { headers: { apikey: KEY } });
    if (!r.ok) return offs; offs = (await r.json()).map(x => x.name); localStorage.setItem('pea2-sb-offices', JSON.stringify(offs)); return offs;
  }
  async function addOffice(name) { await api('/rest/v1/offices', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify([{ name }]) }); if (!offs.includes(name)) offs.push(name) }
  async function delOffice(name) { await api('/rest/v1/offices?name=eq.' + encodeURIComponent(name), { method: 'DELETE' }); offs = offs.filter(x => x !== name) }
  /* ---------- ผู้ดูแล: จัดการสมาชิก (สิทธิ์ตรวจที่ฐานข้อมูล: RLS + trigger guard_profile) ---------- */
  const listProfiles = () => api('/rest/v1/profiles?select=id,name,email,office,approved,is_admin,created_at&order=approved.asc,created_at.desc');
  const updateProfile = (id, patch) => api('/rest/v1/profiles?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch) });
  return { enabled, init, signUp, signIn, signOut, recover, refreshProfile, profile: () => (enabled && sess ? prof : null), queue, syncAll, status: () => st,
    offices: () => offs, loadOffices, addOffice, delOffice, listProfiles, updateProfile, myId: () => sess && sess.user && sess.user.id };
})();
window.CLOUD = CLOUD;
