// منطق البيانات والحسابات (بلا واجهة)
import { WEEKS, MONTHS, NO_CAPSULE_DAYS, HOLIDAYS, DAY_WEIGHT, BUILDINGS, BUILDING_BY_NAME, costFor, GATE_START, RESERVE_START, habitTargets, SKILL_STEP, SURAHS } from './plan.js';

export const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => iso(new Date());
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export function daysBetween(a, b) { const out = []; for (let d = a; d <= b; d = addDays(d, 1)) out.push(d); return out; }
const DAY_NAMES = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTH_NAMES = ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
export const dayName = s => DAY_NAMES[parse(s).getDay()];
export const longDate = s => { const d = parse(s); return `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`; };
export const shortDate = s => { const d = parse(s); return `${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`; };
export const fmt = v => (Math.round(v * 10) / 10).toString();

export const planTasks = arr => arr.map(t => ({ ...t, building: BUILDING_BY_NAME[t.building] || t.building || 'library', done: 0, carried: false, deleted: false }));
export function newState(tasks = []) {
  const buildings = {};
  for (const b of BUILDINGS) buildings[b.id] = { level: 1, res: 0 };
  return {
    v: 1, created: new Date().toISOString(),
    tasks: planTasks(tasks),
    caps: [], dist: {}, habits: {}, neg: { name: 'العادة السلبية', triggers: [], events: [], resists: [] },
    worship: {}, buildings, hq: 2, era: 0, dayModes: {}, weekModes: {}, skills: {},
    timer: null, lastBackup: null, backupWeeks: [], copiedWeeks: [], dayOrder: {}, seenBadges: null, moments: {}, decor: [], boxes: [], wonders: [], planLog: [], recurring: null, achievements: [], challenges: [], audit: null, sleep: {}, reserveAdds: [],
  };
}
export function migrate(s) { // حماية بسيطة لحقول ناقصة
  const n = newState();
  for (const k of Object.keys(n)) if (s[k] === undefined) s[k] = n[k];
  if (!Array.isArray(s.neg.resists)) s.neg.resists = [];
  return s;
}

export const weekOf = d => WEEKS.find(w => d >= w.start && d <= w.end) || null;
export function currentWeek(d = todayISO()) {
  const w = weekOf(d); if (w) return w;
  return WEEKS.find(w => w.start > d) || WEEKS[WEEKS.length - 1];
}
// أسبوع المراجعة: الأسبوع الجاري، أو آخر أسبوع انتهى (أيام السفر بين أسبوعين تراجع الأسبوع الذي انتهى)
export function reviewWeek(d = todayISO()) {
  const w = weekOf(d); if (w) return w;
  return [...WEEKS].reverse().find(x => x.end < d) || WEEKS[0];
}
export const monthOf = d => MONTHS.find(m => d >= m.start && d <= m.end) || null;
export const monthNumber = d => (monthOf(d) || (d < MONTHS[0].start ? MONTHS[0] : MONTHS[MONTHS.length - 1])).n;

export const liveTasks = s => s.tasks.filter(t => !t.deleted && !t.carried);
export const weekTasks = (s, n) => liveTasks(s).filter(t => t.week === n).sort((a, b) => a.order - b.order);
export function nextTask(s, d = todayISO()) {
  const w = currentWeek(d);
  const later = liveTasks(s).filter(t => t.week >= w.n && t.done < t.planned).sort((a, b) => a.week - b.week || a.order - b.order);
  return later[0] || null;
}
export function weekTarget(s, w) {
  const sum = weekTasks(s, w.n).filter(t => !t.extra).reduce((a, t) => a + t.planned, 0);
  return s.weekModes[w.n] === 'duty' ? Math.min(10, sum) : sum;
}
export const capsIn = (s, a, b) => s.caps.filter(c => c.date >= a && c.date <= b);
export const sumCaps = list => list.reduce((a, c) => a + c.value, 0);

function isOffDay(s, d) {
  if (d >= NO_CAPSULE_DAYS.from && d <= NO_CAPSULE_DAYS.to) return true;
  if (HOLIDAYS.includes(d)) return true;
  return s.dayModes[d] === 'sick' || s.dayModes[d] === 'holiday';
}
// حصة اليوم: من التوزيع إن وُجد، وإلا حصة الأسبوع مقسومة على أيامه بأوزان السعة
export function dayPlan(s, d) {
  const w = weekOf(d); if (!w || isOffDay(s, d)) return 0;
  const dist = s.dist[w.n];
  if (dist && Object.keys(dist).length) return (dist[d] || []).reduce((a, x) => a + x.caps, 0);
  const days = daysBetween(w.start, w.end).filter(x => !isOffDay(s, x));
  const tot = days.reduce((a, x) => a + DAY_WEIGHT[parse(x).getDay()], 0);
  // أسبوعا أمريكا: حصة متساوية في الأيام
  const even = w.n <= 2;
  const share = even ? 1 / days.length : DAY_WEIGHT[parse(d).getDay()] / tot;
  return weekTarget(s, w) * share;
}
export function plannedTo(s, a, b) { return daysBetween(a, b).reduce((x, d) => x + dayPlan(s, d), 0); }
export function monthLate(s, d = todayISO()) {
  const m = monthOf(d); if (!m) return null;
  // المخطط حتى أمس (اليوم لم ينتهِ بعد)، والمنجز حتى الآن
  const y = addDays(d, -1);
  const planned = y < m.start ? 0 : plannedTo(s, m.start, y);
  const done = sumCaps(capsIn(s, m.start, d));
  if (planned < 4) return { m, planned, done, late: 0 };
  return { m, planned, done, late: Math.max(0, (planned - done) / planned) };
}
export function reserveLeft(s) { return RESERVE_START + (s.reserveAdds || []).reduce((a, x) => a + x.n, 0) - sumCaps(s.caps.filter(c => c.reserve)); }
// إنجاز المهمة قبل استهلاك كل كبسولاتها: نصف الباقي (مقرّباً للأعلى) يذهب إلى الاحتياط، والنصف الآخر يُمحى
export function finishTask(s, id) {
  const t = s.tasks.find(x => x.id === id); if (!t || t.closed) return null;
  const left = Math.max(0, Math.round((t.planned - t.done) * 10) / 10), toRes = Math.ceil(left / 2);
  t.plannedOrig = t.planned; t.planned = t.done; t.closed = new Date().toISOString().slice(0, 10);
  if (toRes > 0) (s.reserveAdds = s.reserveAdds || []).push({ taskId: id, n: toRes, date: t.closed });
  logPlan(s, id, 'أُنجزت مبكراً', String(t.plannedOrig), `${fmt(t.done)} (للاحتياط ${toRes})`);
  return { left, toRes };
}

export function addResource(s, bid, v) {
  if (!bid || !s.buildings[bid] || bid === 'embassy') return;
  s.buildings[bid].res = Math.max(0, s.buildings[bid].res + v);
}
export function logCapsule(s, taskId, value, src, reserve = false, meta = null) {
  const t = s.tasks.find(x => x.id === taskId);
  const late = !!(meta && meta.date && meta.date !== todayISO());
  const d = late ? meta.date : todayISO();
  // بعد إكمال حصة اليوم: المورد مضاعف، لكبسولتين في اليوم على الأكثر، ولا مضاعفة بعد 10 مساءً (النوم لا يُمسّ)
  const today = s.caps.filter(c => c.date === d), plan = Math.round(dayPlan(s, d));
  const bonus = !late && plan > 0 && sumCaps(today) >= plan && today.filter(c => c.bonus).length < 2 && new Date().getHours() < 22 && value > 0;
  s.caps.push({ id: 'c' + Date.now(), ts: new Date().toISOString(), date: d, taskId, value, src, reserve, building: t?.building || null, skill: t?.skill || null, bonus, ...(meta || {}) });
  if (t) t.done = Math.round((t.done + value) * 10) / 10;
  if (t) addResource(s, t.building, bonus ? value * 2 : value);
  return bonus;
}
// المستويات الكبيرة (3، 5، 7…) تحتاج إنجازاً حقيقياً مسجّلاً لهذا المبنى، لا الكبسولات وحدها
export const isBigLevel = n => n >= 3 && n % 2 === 1;
export const msNeeded = n => isBigLevel(n) ? (n - 1) / 2 : 0;
export const msHave = (s, bid) => (s.achievements || []).filter(a => a.building === bid).length;
export function upgradeInfo(s, bid) {
  const b = s.buildings[bid]; const next = b.level + 1; const cost = costFor(next);
  const need = msNeeded(next), have = msHave(s, bid), msOk = have >= need;
  return { next, cost, have: b.res, capped: next > s.hq, big: isBigLevel(next), msNeed: need, msHave: have, msOk, ready: b.res >= cost && next <= s.hq && msOk };
}
export function upgrade(s, bid) {
  const u = upgradeInfo(s, bid); if (!u.ready) return false;
  s.buildings[bid].res -= u.cost; s.buildings[bid].level = u.next; return true;
}
const OPEN = BUILDINGS.filter(b => !b.locked).map(b => b.id);
export function hqInfo(s) {
  const behind = OPEN.filter(id => s.buildings[id].level < s.hq);
  return { ready: behind.length === 0, behind };
}
export function upgradeHQ(s) { if (!hqInfo(s).ready) return false; s.hq += 1; return true; }

export function skillLevels(s) {
  const out = {};
  for (const c of s.caps) if (c.skill) out[c.skill] = (out[c.skill] || 0) + c.value;
  return out;
}
export const skillLevel = pts => 1 + Math.floor(pts / SKILL_STEP);

// العادات
export function habitDay(s, d) { return s.habits[d] || (s.habits[d] = {}); }
export function sportWeek(s, w) { return daysBetween(w.start, w.end).filter(d => s.habits[d]?.sport).length; }
export function gateStats(s, d = todayISO()) {
  const from = GATE_START;
  const trial = d < from;
  const start = trial ? WEEKS[0].start : from;
  const days = daysBetween(start, d).filter(x => !(x >= NO_CAPSULE_DAYS.from && x <= NO_CAPSULE_DAYS.to) || true);
  const pct = id => days.length ? days.filter(x => s.habits[x]?.[id]).length / days.length : 0;
  const weeks = WEEKS.filter(w => w.start >= start && w.end < d); // أسابيع مكتملة
  const sportOk = weeks.filter(w => sportWeek(s, w) >= habitTargets(w.n).sport).length;
  const worshipDays = days.filter(x => s.worship[x]);
  const five = days.filter(x => { const p = s.worship[x]?.p || {}; return ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].every(k => p[k]?.d); }).length;
  let firstN = 0, firstD = 0;
  for (const x of days) { const p = s.worship[x]?.p || {}; for (const k in p) if (p[k]?.d) { firstD++; if (p[k].f) firstN++; } }
  return { trial, days: days.length, sleep: pct('sleep'), read: pct('read'), english: pct('english'), sportWeeks: weeks.length, sportOk, five, worshipDays: worshipDays.length, firstPct: firstD ? firstN / firstD : null };
}

// الحفظ
export function hifzPace(s, d = todayISO()) {
  const last7 = daysBetween(addDays(d, -6), d);
  let ayat = 0, total = 0;
  for (const [day, w] of Object.entries(s.worship)) for (const h of (w.h || [])) {
    const n = Math.max(0, h.to - h.from + 1); total += n; if (last7.includes(day)) ayat += n;
  }
  return { week: ayat, total };
}
export const surahName = n => (SURAHS.find(x => x[0] === +n) || [0, '؟'])[1];

// قائمة اليوم: من التوزيع إن وُجد، وإلا بترتيب الخطة حتى تمتلئ الحصة
export function dayList(s, d = todayISO()) {
  const w = weekOf(d), plan = Math.round(dayPlan(s, d));
  const doneOf = id => sumCaps(s.caps.filter(c => c.date === d && c.taskId === id));
  const byId = Object.fromEntries(s.tasks.map(t => [t.id, t]));
  let items = [];
  const dist = w && s.dist[w.n];
  if (dist && Object.keys(dist).length) items = (dist[d] || []).filter(x => byId[x.taskId]).map(x => ({ task: byId[x.taskId], planned: x.caps }));
  else if (plan) {
    let left = plan;
    for (const t of liveTasks(s).filter(t => t.week >= (w || currentWeek(d)).n && t.done < t.planned).sort((a, b) => a.week - b.week || a.order - b.order)) {
      if (left <= 0) break;
      const rem = Math.ceil(t.planned - t.done + doneOf(t.id)); const take = Math.min(left, rem);
      if (take > 0) { items.push({ task: t, planned: take }); left -= take; }
    }
  }
  for (const c of s.caps.filter(c => c.date === d)) if (c.taskId && byId[c.taskId] && !items.some(i => i.task.id === c.taskId)) items.push({ task: byId[c.taskId], planned: 0 });
  items.forEach(i => { i.done = doneOf(i.task.id); });
  const ord = (s.dayOrder || {})[d];
  if (ord) items.sort((a, b) => (ord.indexOf(a.task.id) + 1 || 999) - (ord.indexOf(b.task.id) + 1 || 999));
  return { plan, items };
}

// خريطة الحفظ: لكل سورة عدد الآيات المسجّلة (بلا تكرار)
export function hifzMap(s) {
  const sets = {};
  for (const w of Object.values(s.worship)) for (const h of (w.h || [])) {
    const set = sets[h.s] || (sets[h.s] = new Set());
    for (let a = h.from; a <= h.to; a++) set.add(a);
  }
  return Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, v.size]));
}

// الأوسمة: تُحسب من البيانات، ولا لوم فيها: وسام حصلت عليه، أو وسام لم يأتِ بعد
export function badges(s, d = todayISO()) {
  const total = sumCaps(s.caps), days = [...new Set(s.caps.map(c => c.date))];
  const fullDay = days.some(x => { const p = dayPlan(s, x); return p > 0 && sumCaps(capsIn(s, x, x)) >= Math.round(p); });
  const fullWeek = WEEKS.some(w => w.end < d && sumCaps(capsIn(s, w.start, w.end)) >= weekTarget(s, w));
  const count = id => Object.values(s.habits).filter(h => h[id]).length;
  const fiveDays = Object.values(s.worship).filter(w => ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].every(k => w.p?.[k]?.d)).length;
  const lv = Object.entries(s.buildings).filter(([k]) => k !== 'embassy').map(([, b]) => b.level);
  const mp = hifzMap(s), fullSurah = SURAHS.some(([n, , ay]) => (mp[n] || 0) >= ay);
  return [
    ['first', '🔨', 'أول كبسولة', 'سجّل كبسولتك الأولى', total >= 1],
    ['day', '☀️', 'يوم كامل', 'أكمل حصة يوم واحد', fullDay],
    ['week', '🏅', 'أسبوع كامل', 'أكمل هدف أسبوع', fullWeek],
    ['c25', '🧱', '25 كبسولة', `${fmt(Math.min(total, 25))} من 25`, total >= 25],
    ['c100', '🏛', '100 كبسولة', `${fmt(Math.min(total, 100))} من 100`, total >= 100],
    ['sleep7', '🌙', '7 ليالٍ في الموعد', `${Math.min(count('sleep'), 7)} من 7`, count('sleep') >= 7],
    ['read10', '📖', '10 أيام قراءة', `${Math.min(count('read'), 10)} من 10`, count('read') >= 10],
    ['eng10', '🗣', '10 أيام إنجليزية', `${Math.min(count('english'), 10)} من 10`, count('english') >= 10],
    ['up', '⬆️', 'أول مبنى يرتفع', 'ارفع مبنى إلى المستوى 2', lv.some(l => l >= 2)],
    ['allup', '🏙', 'كل المباني م2', `${lv.filter(l => l >= 2).length} من ${lv.length}`, lv.every(l => l >= 2)],
    ['five7', '🕌', 'الخمس كاملة 7 أيام', `${Math.min(fiveDays, 7)} من 7`, fiveDays >= 7],
    ['surah', '✨', 'أول سورة كاملة', 'سجّل حفظ سورة كاملة', fullSurah],
    ['backup', '🛡', 'أول نسخة مشفّرة', 'من شاشة السبت', (s.backupWeeks || []).length >= 1],
  ].map(([id, ic, name, hint, ok]) => ({ id, ic, name, hint, ok }));
}

// السلسلة الرحيمة: اليوم يُحسب بكبسولة واحدة. الأيام المحمية لا تكسرها. يوم كامل يعطي تجميداً (حدّه 2) يحمي يوماً فائتاً
export function streak(s, d = todayISO()) {
  const caps = {}; for (const c of s.caps) if (c.value > 0) caps[c.date] = (caps[c.date] || 0) + c.value;
  const start = WEEKS[0].start; let cur = 0, best = 0, frz = 0, used = 0;
  const prot = x => isOffDay(s, x) || dayPlan(s, x) === 0;
  for (let x = start; x < d; x = addDays(x, 1)) {
    if (caps[x]) { cur++; if (caps[x] >= Math.round(dayPlan(s, x)) && dayPlan(s, x) > 0) frz = Math.min(2, frz + 1); }
    else if (prot(x)) continue;
    else if (frz > 0) { frz--; used++; }
    else cur = 0;
    best = Math.max(best, cur);
  }
  const today = !!caps[d]; if (today) cur++; best = Math.max(best, cur);
  return { cur, best, frz, used, today };
}

// نصيحة اليوم بقواعد ثابتة: أول قاعدة تنطبق
export function tipOfDay(s, d = todayISO(), names = {}) {
  const w = currentWeek(d);
  const ready = OPEN.filter(id => upgradeInfo(s, id).ready);
  if (ready.length) return { t: `يمكنك رفع ${names[ready[0]] || ''} إلى المستوى ${s.buildings[ready[0]].level + 1} الآن.`, act: 'building', id: ready[0] };
  if (hqInfo(s).ready && OPEN.every(id => s.buildings[id].level >= s.hq)) return { t: 'كل المباني بلغت مستوى المقر: ارفع المقر.', act: 'building', id: 'hq' };
  const late = liveTasks(s).filter(t => t.week < w.n && t.id !== nextTask(s, d)?.id && t.done < t.planned && !t.carried).sort((a, b) => a.week - b.week || a.order - b.order)[0];
  if (late) return { t: `من الأسبوع ${late.week} بقي: ${late.name} (${fmt(late.planned - late.done)} كبسولة).`, act: 'startCap', id: late.id };
  const last = {}; for (const c of s.caps) if (c.building) last[c.building] = c.date > (last[c.building] || '') ? c.date : last[c.building];
  const nx = nextTask(s, d), started = daysBetween(WEEKS[0].start, d).length > 3;
  const idle = !started ? null : OPEN.filter(id => id !== nx?.building && s.tasks.some(t => t.building === id && t.week <= w.n && t.done < t.planned && !t.deleted)).map(id => [id, last[id] ? daysBetween(last[id], d).length - 1 : 99]).sort((a, b) => b[1] - a[1])[0];
  if (idle && idle[1] >= 5) { const t = liveTasks(s).find(x => x.building === idle[0] && x.done < x.planned && x.week <= w.n);
    return { t: `${names[idle[0]] || ''} ينتظرك${idle[1] < 99 ? ` منذ ${idle[1]} أيام` : ''}: كبسولة واحدة في «${t.name}» تحرّكه.`, act: 'startCap', id: t.id }; }
  const gl = daysBetween(d, GATE_START).length - 1;
  if (gl > 0 && gl <= 14) return { t: `بعد ${gl} يوماً تبدأ البوابات تُحسب (3 جانفي). جرّب الآن بلا ضغط.` };
  return null;
}

// لحظات: عودة بعد غياب، وبداية جديدة (أسبوع، شهر، رمضان)
export function moment(s, d = todayISO()) {
  const seen = s.moments || {};
  const lastCap = s.caps.reduce((m, c) => c.date < d && c.date > m ? c.date : m, '');
  const gap = lastCap ? daysBetween(lastCap, d).length - 1 : 0;
  const offGap = lastCap ? daysBetween(addDays(lastCap, 1), addDays(d, -1)).filter(x => !isOffDay(s, x)).length : 0;
  if (gap >= 3 && offGap >= 3 && !s.caps.some(c => c.date === d) && !seen['ret-' + d]) return { key: 'ret-' + d, kind: 'ret', gap };
  const w = weekOf(d), m = MONTHS.find(x => x.start === d);
  if (w && w.start === d && !seen['fresh-' + d]) {
    const pw = WEEKS.find(x => x.n === w.n - 1), last = pw ? sumCaps(capsIn(s, pw.start, pw.end)) : null;
    return { key: 'fresh-' + d, kind: 'fresh', week: w, month: m || null, ramadan: w.ramadan && !(pw && pw.ramadan), last };
  }
  return null;
}

// صندوق الأسبوع: كل أسبوع مكتمل (المنجز ≥ الهدف) يفتح صندوقاً، تختار منه زينة واحدة من 3، بلا حظ
export function boxesReady(s, d = todayISO()) {
  return WEEKS.filter(w => w.end < d && !(s.boxes || []).includes(w.n) && sumCaps(capsIn(s, w.start, w.end)) >= weekTarget(s, w)).map(w => w.n);
}
export function boxChoices(s, all) {
  const owned = (s.decor || []).map(x => x.id);
  return all.filter(([id]) => !owned.includes(id)).slice(0, 3);
}

// المهام المتكررة: نسخة لكل أسبوع تُنشأ وحدها، خارج أهداف الخطة (extra) حتى لا تتغير أرقام الخطة
export function ensureRecurring(s, d = todayISO()) {
  const w = currentWeek(d); let added = false;
  if (s.recurring == null) { s.recurring = [{ id: 'sat', name: 'مراجعة السبت', planned: 1, building: 'wall', skill: null, active: true }]; added = true; }
  for (const r of (s.recurring || []).filter(x => x.active)) {
    const id = `r_${r.id}_w${w.n}`;
    if (!s.tasks.some(t => t.id === id)) { s.tasks.push({ id, week: w.n, order: 900, name: r.name, planned: r.planned, when: '', building: r.building, skill: r.skill, carry: false, done: 0, carried: false, deleted: false, extra: true, rec: r.id }); added = true; }
  }
  return added;
}
// سجل تعديل الخطة: لا يضيع تاريخ أي مهمة
export function logPlan(s, taskId, what, from, to) { (s.planLog = s.planLog || []).push({ ts: new Date().toISOString(), taskId, what, from, to }); if (s.planLog.length > 400) s.planLog.shift(); }

// ———— المجالات (الأحياء) ————
export const AREAS = [
  { id: 'work', name: 'العمل', blds: ['workshop', 'sales'], col: '#d97706' },
  { id: 'learn', name: 'التعلّم', blds: ['library', 'school'], col: '#2563eb' },
  { id: 'money', name: 'المال', blds: ['treasury'], col: '#ca8a04' },
  { id: 'health', name: 'الصحة', blds: ['training'], col: '#16a34a' },
  { id: 'safe', name: 'الأمان', blds: ['wall'], col: '#64748b' },
];
export const areaOf = bid => AREAS.find(a => a.blds.includes(bid)) || null;
export function capsByArea(s, a, b) {
  const out = Object.fromEntries(AREAS.map(x => [x.id, 0]));
  for (const c of capsIn(s, a, b)) { const ar = areaOf(c.building); if (ar) out[ar.id] += c.value; }
  return out;
}
// المخطط مقابل المنجز لمهام أسبوع: المنجز داخل الأسبوع نفسه
export const weekRows = (s, w) => weekTasks(s, w.n).map(t => ({ t, planned: t.planned, done: t.done }));
// يحتاج انتباهاً: أسباب حقيقية فقط، بلا لوم
export function attention(s, d = todayISO()) {
  const w = currentWeek(d), out = [];
  for (const t of liveTasks(s).filter(t => t.week < w.n && t.done < t.planned && !t.extra)) out.push({ k: 'late', t, txt: `من الأسبوع ${t.week}: بقي ${fmt(t.planned - t.done)}` });
  const days = daysBetween(w.start, d < w.end ? d : w.end), el = days.length / 7;
  for (const t of weekTasks(s, w.n).filter(t => !t.extra && t.done < t.planned)) if (el >= 0.57 && t.done / t.planned < el - 0.35) out.push({ k: 'pace', t, txt: `هذا الأسبوع: ${fmt(t.done)} من ${t.planned} وقد مضى ${Math.round(el * 100)}% من الأسبوع` });
  const recent = s.caps.filter(c => c.outcome && c.date >= addDays(d, -14));
  const byT = {}; for (const c of recent) if (c.outcome === 'no') byT[c.taskId] = (byT[c.taskId] || 0) + 1;
  for (const [id, n] of Object.entries(byT)) if (n >= 2) { const t = s.tasks.find(x => x.id === id); if (t && !t.deleted) out.push({ k: 'miss', t, txt: `${n} جلسات لم تحقق هدفها في أسبوعين: قسّم المهمة أو غيّر الطريقة` }); }
  return out.slice(0, 8);
}
// ———— العادة السلبية: المقاومة والاتجاه ————
export function negWeeks(s, d = todayISO(), n = 6) {
  const w = currentWeek(d), out = [];
  for (let i = n - 1; i >= 0; i--) { const x = WEEKS.find(k => k.n === w.n - i); if (!x) continue;
    const ev = s.neg.events.filter(e => e.date >= x.start && e.date <= x.end).length, rs = (s.neg.resists || []).filter(e => e.date >= x.start && e.date <= x.end).length;
    out.push({ w: x, ev, rs }); }
  return out;
}
export function negTrend(s, d = todayISO()) {
  const a = negWeeks(s, d, 4); if (a.length < 2) return null;
  const prev = a.slice(0, -1), cur = a[a.length - 1];
  const avg = prev.reduce((x, k) => x + k.ev, 0) / prev.length;
  const tot = a.reduce((x, k) => x + k.ev + k.rs, 0), rs = a.reduce((x, k) => x + k.rs, 0);
  return { avg, cur: cur.ev, dir: cur.ev < avg ? 'down' : cur.ev > avg ? 'up' : 'flat', resistPct: tot ? rs / tot : null };
}
// ———— التحديات 7/14/30 ————
// يوم ناجح: العادة معلّمة، أو للعادة السلبية: يوم بلا حدث. لا يُصفَّر شيء: كل محاولة تبقى في السجل
export const CH_HABITS = [['sleep', 'النوم'], ['read', 'القراءة'], ['english', 'الإنجليزية'], ['sport', 'الرياضة'], ['neg', 'يوم بلا العادة السلبية']];
export function dayOk(s, hab, x) { return hab === 'neg' ? !s.neg.events.some(e => e.date === x) : !!s.habits[x]?.[hab]; }
export function chProgress(s, c, d = todayISO()) {
  const end = addDays(c.start, Math.ceil(c.days * 1.5) - 1);
  const last = d < end ? addDays(d, -1) : end; // اليوم لم ينتهِ: يُحسب إن عُلّم فقط
  const days = c.start <= last ? daysBetween(c.start, last) : [];
  let ok = days.filter(x => dayOk(s, c.habit, x)).length;
  if (d <= end && c.habit !== 'neg' && dayOk(s, c.habit, d)) ok++;
  const done = ok >= c.days, expired = !done && d > end;
  return { ok: Math.min(ok, c.days), done, expired, end, left: Math.max(0, daysBetween(d, end).length - (d > end ? 1 : 0)) };
}
// ———— المهارات: مراحل تفتحها إنجازات حقيقية ————
export const SKILL_STAGES = [{ n: 'مبتدئ', caps: 0, ach: 0 }, { n: 'ممارس', caps: 10, ach: 1 }, { n: 'متمكّن', caps: 30, ach: 2 }, { n: 'خبير', caps: 60, ach: 4 }];
export function skillStage(s, skill) {
  const caps = skillLevels(s)[skill] || 0, ach = (s.achievements || []).filter(a => a.skill === skill).length;
  let i = 0; while (i + 1 < SKILL_STAGES.length && caps >= SKILL_STAGES[i + 1].caps && ach >= SKILL_STAGES[i + 1].ach) i++;
  return { i, caps, ach, cur: SKILL_STAGES[i], next: SKILL_STAGES[i + 1] || null };
}
// ———— سجل العبادة الهادئ: أرقام فقط، بلا نقاط ولا ألوان حكم ————
export function worshipHistory(s, d = todayISO(), n = 8) {
  const w = currentWeek(d), out = [];
  for (let i = 0; i < n; i++) { const x = WEEKS.find(k => k.n === w.n - i); if (!x) break;
    const days = daysBetween(x.start, x.end < d ? x.end : d);
    const five = days.filter(y => ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].every(k => s.worship[y]?.p?.[k]?.d)).length;
    let f = 0, p = 0; for (const y of days) for (const v of Object.values(s.worship[y]?.p || {})) if (v?.d) { p++; if (v.f) f++; }
    const adh = days.filter(y => Object.values(s.worship[y]?.a || {}).some(Boolean)).length;
    const ay = days.reduce((a, y) => a + (s.worship[y]?.h || []).reduce((b, h) => b + h.to - h.from + 1, 0), 0);
    out.push({ w: x, days: days.length, five, first: p ? Math.round(f / p * 100) : null, adh, ay }); }
  return out;
}

// ———— تدقيق الوقت (أسبوعان) ————
export const AUDIT_DAYS = 14;
export const AUDIT_TYPES = [
  { id: 'phone', ic: '📱', name: 'هاتف وريلز', kind: 'waste' },
  { id: 'idle', ic: '😶', name: 'بلا سبب', kind: 'waste' },
  { id: 'road', ic: '🚗', name: 'طريق وانتظار', kind: 'need' },
  { id: 'good', ic: '✅', name: 'وقت جيد', kind: 'good' },
];
export const AUDIT_SUBS = ['عمل', 'تعلم', 'عائلة', 'أخرى'];
export function ensureAudit(s, d = todayISO()) { if (!s.audit) { s.audit = { start: d, logs: [] }; return true; } return false; }
export function auditActive(s, d = todayISO()) { return !!s.audit && d < addDays(s.audit.start, AUDIT_DAYS); }
export function auditDay(s, d = todayISO()) { return s.audit ? Math.min(AUDIT_DAYS, daysBetween(s.audit.start, d).length) : 0; }
export function auditReport(s, d = todayISO()) {
  const logs = (s.audit?.logs || []), by = {}, sub = {};
  for (const l of logs) { by[l.type] = (by[l.type] || 0) + l.min; if (l.type === 'good') sub[l.sub || 'أخرى'] = (sub[l.sub || 'أخرى'] || 0) + l.min; }
  const days = Math.max(1, auditDay(s, d));
  const waste = (by.phone || 0) + (by.idle || 0);
  const goodFree = (by.good || 0) - (sub['عمل'] || 0);
  return { by, sub, days, waste, wastePerDay: waste / days, freePerDay: (waste + goodFree) / days, ready: s.audit && d >= addDays(s.audit.start, AUDIT_DAYS - 1) };
}
// ———— النوم: الهدف 22:30، والاستيقاظ 5:30 ————
export const SLEEP_BED = '22:30', SLEEP_WAKE = '05:30', SLEEP_GRACE = 10;
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
// الليلة تُنسب إلى تاريخ مسائها: النوم بعد منتصف الليل يُحسب لليوم السابق
export const nightOf = (date = new Date()) => { const d = iso(date); return date.getHours() < 12 ? addDays(d, -1) : d; };
export function bedOnTime(t) { const m = toMin(t); return m >= 12 * 60 && m <= toMin(SLEEP_BED) + SLEEP_GRACE; }
export function sleepHours(n) { if (!n?.bed || !n?.wake) return null; let a = toMin(n.bed), b = toMin(n.wake); if (b <= a) b += 1440; return (b - a) / 60; }
export function sleepStats(s, from, to) {
  const nights = Object.entries(s.sleep || {}).filter(([k]) => k >= from && k <= to).map(([, v]) => v);
  const withBed = nights.filter(n => n.bed), hrs = nights.map(sleepHours).filter(h => h !== null);
  return { nights: withBed.length, onTime: withBed.filter(n => bedOnTime(n.bed)).length, avg: hrs.length ? hrs.reduce((a, b) => a + b, 0) / hrs.length : null, wakeOk: nights.filter(n => n.wake && toMin(n.wake) <= toMin(SLEEP_WAKE) + SLEEP_GRACE).length, wakes: nights.filter(n => n.wake).length };
}
// تسجيل النوم يعلّم عادة النوم (بوابة 80%) إن كان في الوقت
export function setBed(s, night, t) { const n = (s.sleep[night] = s.sleep[night] || {}); n.bed = t; habitDay(s, night).sleep = bedOnTime(t); }
export function setWake(s, night, t) { const n = (s.sleep[night] = s.sleep[night] || {}); n.wake = t; }
