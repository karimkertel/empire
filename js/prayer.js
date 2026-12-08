// مواقيت الصلاة محسوبة في الهاتف بلا إنترنت (طريقة PrayTimes الفلكية المعروفة).
// الدقة المتوقعة ±2 دقيقة؛ المرجع النهائي أذان مسجدك.
export const METHODS = {
  isna: { name: 'أمريكا الشمالية ISNA', fajr: 15, isha: 15, maghribAdd: 0 },
  dz: { name: 'وزارة الشؤون الدينية الجزائرية', fajr: 18, isha: 17, maghribAdd: 3 },
  mwl: { name: 'رابطة العالم الإسلامي', fajr: 18, isha: 17, maghribAdd: 0 },
};
export const CITIES = [
  { id: 'nyc', name: 'نيويورك', lat: 40.7128, lng: -74.006, method: 'isna' },
  { id: 'nj', name: 'نيوجيرسي (نيوارك)', lat: 40.7357, lng: -74.1724, method: 'isna' },
  { id: 'phl', name: 'فيلادلفيا', lat: 39.9526, lng: -75.1652, method: 'isna' },
  { id: 'dc', name: 'واشنطن', lat: 38.9072, lng: -77.0369, method: 'isna' },
  { id: 'bos', name: 'بوسطن', lat: 42.3601, lng: -71.0589, method: 'isna' },
  { id: 'alg', name: 'الجزائر العاصمة', lat: 36.7538, lng: 3.0588, method: 'dz' },
  { id: 'ora', name: 'وهران', lat: 35.6969, lng: -0.6331, method: 'dz' },
  { id: 'con', name: 'قسنطينة', lat: 36.365, lng: 6.6147, method: 'dz' },
  { id: 'set', name: 'سطيف', lat: 36.1911, lng: 5.4137, method: 'dz' },
  { id: 'ann', name: 'عنابة', lat: 36.9, lng: 7.7667, method: 'dz' },
  { id: 'bat', name: 'باتنة', lat: 35.5559, lng: 6.1741, method: 'dz' },
  { id: 'bli', name: 'البليدة', lat: 36.47, lng: 2.8277, method: 'dz' },
  { id: 'tle', name: 'تلمسان', lat: 34.8783, lng: -1.315, method: 'dz' },
  { id: 'bej', name: 'بجاية', lat: 36.7509, lng: 5.0567, method: 'dz' },
  { id: 'tiz', name: 'تيزي وزو', lat: 36.7169, lng: 4.0497, method: 'dz' },
  { id: 'bis', name: 'بسكرة', lat: 34.85, lng: 5.7333, method: 'dz' },
  { id: 'oua', name: 'ورقلة', lat: 31.9493, lng: 5.3250, method: 'dz' },
  { id: 'djf', name: 'الجلفة', lat: 34.6704, lng: 3.25, method: 'dz' },
  { id: 'msi', name: 'المسيلة', lat: 35.7058, lng: 4.5419, method: 'dz' },
];
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
const fix = (a, b) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; };
const sin = d => Math.sin(rad(d)), cos = d => Math.cos(rad(d)), tan = d => Math.tan(rad(d));
const asin = x => deg(Math.asin(x)), acos = x => deg(Math.acos(x)), atan2 = (y, x) => deg(Math.atan2(y, x)), acot = x => deg(Math.atan(1 / x));
function sun(jd) {
  const D = jd - 2451545.0, g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
  const L = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360), e = 23.439 - 0.00000036 * D;
  const RA = fix(atan2(cos(e) * sin(L), cos(L)) / 15, 24);
  return { decl: asin(sin(e) * sin(L)), eqt: q / 15 - RA };
}
function julian(y, m, d) { if (m <= 2) { y -= 1; m += 12; } const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4); return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5; }

// يعيد أوقات اليوم (dateISO) كأشياء Date بتوقيت الهاتف
export function prayerTimes(dateISO, lat, lng, methodId = 'mwl') {
  const M = METHODS[methodId] || METHODS.mwl;
  const [y, m, d] = dateISO.split('-').map(Number);
  const jd = julian(y, m, d) - lng / (15 * 24);
  const mid = t => fix(12 - sun(jd + t).eqt, 24);
  const angleT = (ang, t, ccw) => { const { decl } = sun(jd + t), noon = mid(t);
    const T = acos((-sin(ang) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat))) / 15; return noon + (ccw ? -T : T); };
  const asrT = (f, t) => { const { decl } = sun(jd + t); return angleT(-acot(f + tan(Math.abs(lat - decl))), t, false); };
  // تقريب أولي ثم إعادة حساب مرة
  let t = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, maghrib: 18, isha: 18 };
  for (let k = 0; k < 2; k++) {
    const p = x => x / 24;
    t = { fajr: angleT(M.fajr, p(t.fajr), true), sunrise: angleT(0.833, p(t.sunrise), true), dhuhr: mid(p(t.dhuhr)),
      asr: asrT(1, p(t.asr)), maghrib: angleT(0.833, p(t.maghrib), false), isha: angleT(M.isha, p(t.isha), false) };
  }
  t.maghrib += M.maghribAdd / 60;
  const out = {};
  for (const [k, h] of Object.entries(t)) { const utc = h - lng / 15; out[k] = new Date(Date.UTC(y, m - 1, d) + Math.round(utc * 3600) * 1000); }
  return out;
}
export const hhmm = dt => `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
