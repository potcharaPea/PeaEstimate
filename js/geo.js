/* geo.js — คำนวณพิกัด ระยะ ทิศ และแปลง WGS84 → UTM
   ผัง กฟภ. (Esrith PEA) ใช้ UTM โซน 47N (WGS84) บังคับทั้งประเทศ
   เช่น 16.8197,104.1362 → X≈1,047,851 (ตรวจกับกริดผัง 45-011289 ปป.บ้านป่าไม้ แล้ว) */
'use strict';
const GEO = (() => {
  const R = 6371008.8, D2R = Math.PI / 180;
  function dist(a, b) { // เมตร (haversine) a,b = {lat,lng}
    const dLat = (b.lat - a.lat) * D2R, dLng = (b.lng - a.lng) * D2R;
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * D2R) * Math.cos(b.lat * D2R) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(s));
  }
  function bearing(a, b) { // องศาจากทิศเหนือ ตามเข็มนาฬิกา
    const p1 = a.lat * D2R, p2 = b.lat * D2R, dl = (b.lng - a.lng) * D2R;
    const y = Math.sin(dl) * Math.cos(p2), x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    return (Math.atan2(y, x) / D2R + 360) % 360;
  }
  function dest(a, brg, m) { // จุดปลายจาก a ไปทิศ brg ระยะ m เมตร
    const d = m / R, t = brg * D2R, p1 = a.lat * D2R, l1 = a.lng * D2R;
    const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(t));
    const l2 = l1 + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
    return { lat: p2 / D2R, lng: l2 / D2R };
  }
  // WGS84 → UTM (zone กำหนดเองได้ ค่าเริ่มต้น 47 ตามผัง กฟภ.)
  function utm(lat, lng, zone) {
    zone = zone || 47;
    const a = 6378137, f = 1 / 298.257223563, e2 = f * (2 - f), ep2 = e2 / (1 - e2), k0 = 0.9996;
    const ph = lat * D2R, lam = lng * D2R, lam0 = ((zone - 1) * 6 - 180 + 3) * D2R;
    const sn = Math.sin(ph), cs = Math.cos(ph), tn = Math.tan(ph);
    const N = a / Math.sqrt(1 - e2 * sn * sn), T = tn * tn, C = ep2 * cs * cs, A = cs * (lam - lam0);
    const e4 = e2 * e2, e6 = e4 * e2;
    const M = a * ((1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * ph
      - (3 * e2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * Math.sin(2 * ph)
      + (15 * e4 / 256 + 45 * e6 / 1024) * Math.sin(4 * ph)
      - (35 * e6 / 3072) * Math.sin(6 * ph));
    const x = k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120) + 500000;
    let y = k0 * (M + N * tn * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720));
    if (lat < 0) y += 10000000;
    return { x, y, zone };
  }
  const PRJ_WGS84 = 'GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]]';
  function prjUTM(zone) {
    zone = zone || 47;
    return 'PROJCS["WGS_1984_UTM_Zone_' + zone + 'N",GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["False_Easting",500000.0],PARAMETER["False_Northing",0.0],PARAMETER["Central_Meridian",' + ((zone - 1) * 6 - 180 + 3) + '.0],PARAMETER["Scale_Factor",0.9996],PARAMETER["Latitude_Of_Origin",0.0],UNIT["Meter",1.0]]';
  }
  // ทิศของสายยึดโยงอัตโนมัติ: ชี้ "ออกจาก" แรงดึงของสาย
  // เสาปลายสาย → ตรงข้ามกับสายเส้นเดียว, เสาเลี้ยว → ตรงข้ามกับเส้นแบ่งครึ่งมุม
  function guyBearing(pole, neighbors) {
    if (!neighbors.length) return 0;
    let sx = 0, sy = 0;
    neighbors.forEach(n => { const b = bearing(pole, n) * D2R; sx += Math.sin(b); sy += Math.cos(b) });
    if (Math.hypot(sx, sy) < 1e-6) { // แนวตรงพอดี — ตั้งฉากกับแนวสาย
      return (bearing(pole, neighbors[0]) + 90) % 360;
    }
    return ((Math.atan2(sx, sy) / D2R) + 180 + 360) % 360;
  }
  return { dist, bearing, dest, utm, guyBearing, PRJ_WGS84, prjUTM };
})();
