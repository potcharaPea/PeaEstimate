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
  let sess = null, prof = null, st = 'ยังไม่ได้ซิงก์', timers = {}, state = 'idle'; /* state: idle | pending | ok | error | offline */
  const setState = (s, msg) => { state = s; if (msg) st = msg; if (typeof onSyncState === 'function') onSyncState() };
  const idOfP = path => String(path).split('/').pop().replace(/\.jpg$/i, '');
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
  /* data (jsonb) รวมค่าตั้งของงาน: เกณฑ์คำแนะนำ (rules), จำนวนลูกถ้วยล่าสุด (insLast), คำแนะนำที่กด "ไม่ใช้" รายเสา (dismiss) — ไม่ต้องแก้ตาราง */
  const jobRow = j => ({ id: j.id, office: j.office || '', name: j.name, type: j.type, del: !!j.del, cts: j.updatedAt || Date.now(), updated_by: j.by || '',
    data: { counters: j.counters || null, presets: j.presets || [], defWire: j.defWire, defGuy: j.defGuy, autoSpan: j.autoSpan, created: j.created,
      rules: j.rules || null, insLast: j.insLast || null, flip: j.flip || {}, gis: j.gis || {},
      dismiss: Object.fromEntries((j.points || []).filter(p => p.dismiss && Object.keys(p.dismiss).length).map(p => [p.id, p.dismiss])) } });
  const ptRow = (j, p) => ({ id: p.id, job_id: j.id, cat: p.cat, no: p.no, label: p.label, lat: p.lat, lng: p.lng, acc: p.acc, src: p.src || '', kind: p.kind || null,
    height: p.height || '', struct: p.struct || '', struct_rm: p.structRm || '', items: p.items || [], guys: p.guys || [], equip: p.equip || [], note: p.note || '', done: !!p.done, del: !!p.del,
    photo_paths: p.photoPaths || [], cts: p.ts || p.created || Date.now(), updated_by: p.by || '' });
  const spRow = (j, s) => ({ id: s.id, job_id: j.id, a_id: s.a, b_id: s.b, volt: s.volt, wire: s.wire || '', code: s.code || '', phases: s.phases, st: s.st,
    rem_wire: s.remWire || '', rem_phases: s.remPhases || s.phases, len_manual: s.lenManual || null, del: !!s.del, cts: s.ts || Date.now(), updated_by: s.by || '' });
  const fromPt = r => ({ id: r.id, cat: r.cat, no: r.no, label: r.label, lat: r.lat, lng: r.lng, acc: r.acc, src: r.src, kind: r.kind, height: r.height, struct: r.struct, structRm: r.struct_rm,
    items: r.items || [], guys: r.guys || [], equip: r.equip || [], note: r.note, done: r.done, del: r.del, photoPaths: r.photo_paths || [], photos: (r.photo_paths || []).map(idOfP), ts: r.cts, by: r.updated_by });
  const fromSp = r => ({ id: r.id, a: r.a_id, b: r.b_id, volt: r.volt, wire: r.wire, code: r.code, phases: r.phases, st: r.st, remWire: r.rem_wire, remPhases: r.rem_phases, lenManual: r.len_manual, del: r.del, ts: r.cts, by: r.updated_by });

  const ready = () => enabled && sess && prof && prof.approved;

  /* ---------- push ---------- */
  async function push(j) {
    if (!ready()) return;
    if (j.demo) return; // งานตัวอย่างอยู่ในเครื่องเท่านั้น
    if (j.office !== prof.office && !prof.is_admin) { st = `งาน "${j.name}" เป็นของ ${j.office} — เก็บไว้ในเครื่อง`; return }
    if (typeof migratePhotos === 'function') await migratePhotos(j); /* งานเก่าที่ยังไม่เคยเปิดในเวอร์ชันนี้ */
    const since = j._pushedAt || 0, t0 = Date.now();
    await upsert('jobs', [jobRow(j)]);
    await upsert('points', j.points.filter(p => (p.ts || p.created || 0) > since).map(p => ptRow(j, p)));
    await upsert('spans', j.spans.filter(s => (s.ts || 0) > since).map(s => spRow(j, s)));
    await pushPhotos(j);
    j._remote = true; j._pushedAt = t0; await dbPut(j);
  }
  /* รูป: อ้างด้วย id (ชื่อไฟล์ = id) ไม่ใช่ลำดับ — ลบ/เพิ่มรูปจากเครื่องไหนก็ไม่สลับกัน · ย่อเหลือ ~100-200KB แล้ว · เครื่องอื่นโหลดลงตอนเปิดดู */
  async function pushPhotos(j) {
    for (const p of j.points) {
      if (p.del) continue; p.photoPaths = p.photoPaths || [];
      for (const id of p.photos || []) {
        if (p.photoPaths.some(x => idOfP(x) === id)) continue;
        const data = typeof phGetLocal === 'function' ? await phGetLocal(id) : null; if (!data) continue;
        const path = `${j.id}/${p.id}/${id}.jpg`;
        const r = await fetch(BASE + '/storage/v1/object/photos/' + path, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + await token(), 'Content-Type': 'image/jpeg' }, body: EXP.dataURLBytes(data) });
        if (!r.ok) { const t = await r.text(); if (!(r.status === 409 || /duplicate|already exists/i.test(t))) throw new Error('อัปโหลดรูปไม่สำเร็จ ' + r.status) } /* เคยอัปแล้วแต่บันทึกไม่ทัน = ใช้ไฟล์เดิม */
        p.photoPaths.push(path); p.ts = Date.now(); await upsert('points', [ptRow(j, p)]);
      }
    }
  }
  async function getPhoto(path) {
    const r = await fetch(BASE + '/storage/v1/object/authenticated/photos/' + path, { headers: { apikey: KEY, Authorization: 'Bearer ' + await token() } });
    if (!r.ok) throw new Error('โหลดรูปไม่สำเร็จ ' + r.status);
    const b = await r.blob(); return new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(null); fr.readAsDataURL(b) });
  }
  const failMsg = e => navigator.onLine ? 'ซิงก์ไม่สำเร็จ: ' + e.message : 'ออฟไลน์ — จะซิงก์เมื่อมีสัญญาณ';
  function queue(j, retry) {
    if (!ready() || !j) return;
    clearTimeout(timers[j.id]); setState('pending');
    timers[j.id] = setTimeout(() => push(j).then(() => setState('ok', 'ซิงก์ล่าสุด ' + new Date().toLocaleTimeString('th-TH')))
      .catch(e => { setState(navigator.onLine ? 'error' : 'offline', failMsg(e));
        timers[j.id] = setTimeout(() => queue(j, true), navigator.onLine ? 60000 : 20000) }), retry ? 0 : 1500); /* ไม่สำเร็จ → ลองใหม่เองทุก 1 นาที */
  }

  /* ---------- pull ---------- */
  async function pull(j) {
    const since = j._pulledAt || '1970-01-01T00:00:00Z', q = `job_id=eq.${j.id}&updated_at=gt.${encodeURIComponent(since)}&order=updated_at.asc`;
    const [jr, pts, sps] = await Promise.all([api(`/rest/v1/jobs?select=${JOB_COLS}&id=eq.${j.id}`), api('/rest/v1/points?select=*&' + q), api('/rest/v1/spans?select=*&' + q)]);
    let last = since, changed = false;
    const merge = (arr, rows, conv) => rows.forEach(r => { const o = conv(r), i = arr.findIndex(x => x.id === o.id);
      if (i < 0) { arr.push(o); changed = true }
      else if ((o.ts || 0) > (arr[i].ts || 0)) { const L = arr[i];
        if (o.photos) { /* รูปที่ถ่ายในเครื่องนี้แต่ยังไม่ได้อัป ต้องไม่หาย */
          const up = new Set((L.photoPaths || []).map(idOfP)); o.photos = [...o.photos, ...(L.photos || []).filter(id => !up.has(id) && !o.photos.includes(id))] }
        Object.assign(L, o); changed = true }
      if (r.updated_at > last) last = r.updated_at });
    merge(j.points, pts || [], fromPt); merge(j.spans, sps || [], fromSp);
    if (jr && jr[0] && jr[0].cts > (j.updatedAt || 0)) { const r = jr[0]; changed = true;
      Object.assign(j, { name: r.name, office: r.office, del: r.del, updatedAt: r.cts, by: r.updated_by }, r.data || {}) }
    if (j.dismiss) { j.points.forEach(p => { if (j.dismiss[p.id]) p.dismiss = Object.assign({}, p.dismiss, j.dismiss[p.id]) }); delete j.dismiss }
    j._pulledAt = last; j._remote = true; await dbPut(j);
    return changed;
  }
  let syncing = null, lastSync = 0;
  function syncAll() { if (!syncing) syncing = doSync().finally(() => { syncing = null }); return syncing } /* กันซิงก์ซ้อนกัน */
  async function doSync() {
    if (!ready()) { if (sess) await refreshProfile().catch(() => { }); if (!ready()) return }
    lastSync = Date.now(); let changed = false;
    try {
      /* งานที่เปิดอยู่ใช้ตัวในหน่วยความจำ — ไม่งั้นของที่ดึงมาจะถูกทับตอนแก้ครั้งถัดไป */
      const open = typeof job !== 'undefined' && job ? job : null;
      const local = (await dbAll()).map(x => open && x.id === open.id ? open : x), byId = {}; local.forEach(j => byId[j.id] = j);
      for (const j of local) await push(j);
      const remote = await api(`/rest/v1/jobs?select=${JOB_COLS}&order=updated_at.desc&limit=300`) || [];
      for (const r of remote) {
        let j = byId[r.id];
        if (!j) { if (r.del) continue; j = Object.assign({ id: r.id, name: r.name, office: r.office, type: r.type, updatedAt: 0, points: [], spans: [], presets: [] }, r.data || {}) }
        if (await pull(j)) changed = true;
      }
      setState('ok', 'ซิงก์ล่าสุด ' + new Date().toLocaleTimeString('th-TH'));
    } catch (e) { setState(navigator.onLine ? 'error' : 'offline', failMsg(e)) }
    if (changed && typeof onSynced === 'function') onSynced();
  }
  async function init() {
    if (!enabled) return;
    window.addEventListener('online', () => syncAll());
    window.addEventListener('offline', () => { if (ready()) setState('offline', 'ออฟไลน์ — จะซิงก์เมื่อมีสัญญาณ') });
    /* ดึงงานที่คนอื่นแก้: ทุก 2 นาทีตอนเปิดแอปอยู่ และทุกครั้งที่สลับกลับมาที่แอป */
    setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine && ready()) syncAll() }, 120000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && navigator.onLine && ready() && Date.now() - lastSync > 30000) syncAll() });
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
  /* ---------- แผนที่ กฟภ. (bucket gismap) — ใช้โดย gispack.js ---------- */
  async function getFile(path) { /* ไม่มีไฟล์ → null */
    const r = await fetch(BASE + '/storage/v1/object/authenticated/gismap/' + path, { headers: { apikey: KEY, Authorization: 'Bearer ' + await token() } });
    if (r.status === 400 || r.status === 404) return null; if (!r.ok) throw new Error('โหลดแผนที่ไม่ได้ ' + r.status); return r.arrayBuffer();
  }
  async function putFile(path, bytes) {
    const r = await fetch(BASE + '/storage/v1/object/gismap/' + path, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/octet-stream', 'x-upsert': 'true' }, body: bytes });
    if (!r.ok) throw new Error('อัปโหลดไม่ได้ ' + r.status + ' ' + (await r.text()).slice(0, 120));
  }
  return { getFile, putFile, enabled, init, signUp, signIn, signOut, recover, refreshProfile, profile: () => (enabled && sess ? prof : null), queue, syncAll, status: () => st, getPhoto,
    state: () => (ready() ? state : 'off'),
    offices: () => offs, loadOffices, addOffice, delOffice, listProfiles, updateProfile, myId: () => sess && sess.user && sess.user.id };
})();
window.CLOUD = CLOUD;
