import * as C from './crypto.js';
import * as DB from './store.js';
import * as M from './model.js';
import { prayerTimes, hhmm, CITIES, METHODS } from './prayer.js';
import { WEEKS, BUILDINGS, SKILLS, SKILL_STEP, HABITS, DEFAULT_TRIGGERS, habitTargets, PRAYERS, worshipItems, SURAHS, JUZ_AMMA_AYAT, ERAS, costFor, RESERVE_START, TOTAL, GATE_START } from './plan.js';
import { city, construction, riseY, regions, DECOR, decorPreview, building as buildingSVGRaw } from './draw.js';

const LOCK_MS = 15 * 60 * 1000, FOCUS = 25 * 60, BREAK = 5 * 60;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BNAME = Object.fromEntries(BUILDINGS.map(b => [b.id, b.name]));
const BYID = Object.fromEntries(BUILDINGS.map(b => [b.id, b]));

let S = null, KEY = null, SALT = null, lastActive = Date.now(), saveT = null, tickT = null;
let view = { tab: 'home', screen: null, arg: null, tasksTab: 'week', habitDate: null, worshipDate: null, pick: null };

// ———— الحفظ المشفّر ————
// النسخة الأخيرة في الذاكرة: يحتاجها iOS لفتح المشاركة فوراً عند النقر
let lastBox = null, dirty = false;
async function saveNow() { dirty = false; const box = await C.encryptJSON(KEY, SALT, S); lastBox = box; await DB.put('box', box); }
function save() { dirty = true; clearTimeout(saveT); saveT = setTimeout(() => saveNow().catch(e => toast('خطأ في الحفظ: ' + e.message)), 250); }
function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), ms); }

// ———— القفل ————
function lockNow() { try { rainOff(); } catch {} KEY = null; S = null; renderLock(); }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && KEY && Date.now() - lastActive > LOCK_MS) saveNow().finally(lockNow); });
function touch() { if (KEY && Date.now() - lastActive > LOCK_MS) { saveNow().finally(lockNow); return false; } lastActive = Date.now(); return true; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') touch(); else if (KEY) saveNow(); });

async function boot() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  const box = await DB.get('box');
  if (!box) renderSetup(); else renderLock();
}

function pinPad(title, sub, onDone, extra = '') {
  let v = '';
  $('#app').innerHTML = `<div class="lock"><div class="lock-in">
    <div class="crest">🏰</div><h1>${title}</h1><p class="muted">${sub}</p>
    <div class="dots">${'<i></i>'.repeat(6)}</div><p class="err" id="err"></p>
    <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => `<button ${k === '' ? 'disabled class="ghost"' : ''} data-k="${k}">${k}</button>`).join('')}</div>${extra}</div></div>`;
  const dots = [...document.querySelectorAll('.dots i')];
  const show = () => dots.forEach((d, i) => d.classList.toggle('on', i < v.length));
  document.querySelectorAll('.pad button').forEach(b => b.onclick = async () => {
    const k = b.dataset.k; if (k === '⌫') v = v.slice(0, -1); else if (v.length < 6) v += k; show();
    if (v.length === 6) { const p = v; v = ''; setTimeout(show, 150); await onDone(p); }
  });
}
const err = m => { const e = $('#err'); if (e) e.textContent = m; };

function renderSetup() {
  pinPad('أهلاً بك في إمبراطوريتك', 'اختر رمزاً من 6 أرقام. لا يمكن استرجاعه إن نسيته، إلا من نسخة مشفّرة.', async p1 => {
    pinPad('أعد كتابة الرمز', 'للتأكد', async p2 => {
      if (p1 !== p2) { renderSetup(); setTimeout(() => err('الرمزان مختلفان، أعد المحاولة'), 50); return; }
      $('#app').innerHTML = '<div class="lock"><p>لحظة… تجهيز التشفير</p></div>';
      SALT = C.newSalt(); KEY = await C.deriveKey(p1, SALT); S = M.newState(); await saveNow(); try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {} lastActive = Date.now(); renderPlanAsk();
    });
  }, `<button class="link" id="restoreFirst">لديّ نسخة مشفّرة: استرجعها</button>`);
  $('#restoreFirst').onclick = () => restoreFlow();
}
// ملف الخطة لا يوجد في الكود العام: يُختار مرة واحدة ويُحفظ داخل الصندوق المشفّر
function pickPlan(done) {
  const inp = document.createElement('input'); inp.type = 'file'; 
  inp.onchange = async () => {
    try {
      const f = JSON.parse(await inp.files[0].text());
      if (f.app !== 'empire-plan' || !Array.isArray(f.tasks) || !f.tasks.length) throw 0;
      S.tasks = M.planTasks(f.tasks); S.goals = f.goals || {}; await saveNow(); toast(`أُضيفت ${f.tasks.length} مهمة من الخطة`); done();
    } catch { toast('هذا ليس ملف خطة الإمبراطورية'); }
  };
  inp.click();
}
function renderPlanAsk() {
  $('#app').innerHTML = `<div class="lock"><div class="lock-in"><div class="crest">📜</div><h1>ملف الخطة</h1>
    <p class="muted">اختر الملف <bdi>empire-plan.json</bdi> مرة واحدة. يُحفظ مشفّراً على هاتفك فقط.</p>
    <button class="btn" id="planPick">اختر ملف الخطة</button><button class="link" id="planSkip">لاحقاً (من الإعدادات)</button></div></div>`;
  $('#planPick').onclick = () => pickPlan(start);
  $('#planSkip').onclick = () => start();
}
function renderLock() {
  pinPad('الإمبراطورية', 'اكتب رمزك', async p => {
    const box = await DB.get('box');
    try { const k = await C.deriveKey(p, box.salt); const st = await C.decryptJSON(k, box); KEY = k; SALT = box.salt; lastBox = box; S = M.migrate(st); lastActive = Date.now(); start(); }
    catch { err('الرمز غير صحيح'); }
  });
}

function start() {
  document.onclick = onClick; document.oninput = onInput; document.onchange = onChange;
  if (S.timer) { view.screen = 'capsule'; }
  render();
  clearInterval(tickT); tickT = setInterval(() => { if (view.screen === 'capsule' && KEY) { if (document.visibilityState === 'visible') lastActive = Date.now(); renderCapsuleTick(); } }, 1000);
}

// ———— الإطار ————
const TABS = [['home', '🏰', 'الخريطة'], ['tasks', '✔', 'المهام'], ['skills', '📚', 'المهارات'], ['stats', '📊', 'الإحصاء'], ['habits', '🔁', 'العادات'], ['worship', '🕌', 'العبادة']];
function render() {
  if (!S) return;
  if (S.tasks.length && M.ensureRecurring(S)) save();
  if (S.tasks.length && M.ensureAudit(S)) save();
  const scr = view.screen;
  let body = '';
  if (scr === 'capsule') body = capsuleView();
  else if (scr === 'building') body = buildingView(view.arg);
  else if (scr === 'regions') body = regionsView();
  else if (scr === 'saturday') body = saturdayView();
  else if (scr === 'settings') body = settingsView();
  else if (scr === 'day') body = dayView();
  else if (scr === 'box') body = boxView();
  else if (scr === 'wonders') body = wondersView();
  else if (scr === 'task') body = taskEditView(view.arg);
  else if (scr === 'achv') body = achvView();
  else body = ({ home: homeView, tasks: tasksView, skills: skillsView, stats: statsView, habits: habitsView, worship: worshipView })[view.tab]();
  const top = scr ? `<header class="top"><button class="back" data-act="back">→ رجوع</button><span></span></header>` :
    `<header class="top"><b>${TABS.find(t => t[0] === view.tab)[2]}</b><span><button class="icon" data-act="open" data-s="saturday" aria-label="السبت">🗓</button><button class="icon" data-act="open" data-s="settings" aria-label="الإعدادات">⚙</button></span></header>`;
  const nav = scr === 'capsule' ? '' : `<nav class="nav">${TABS.map(([id, ic, n]) => `<button class="${!scr && view.tab === id ? 'on' : ''}" data-act="tab" data-id="${id}"><b>${ic}</b>${n}</button>`).join('')}</nav>`;
  const key = [scr, view.tab, view.arg].join('|'), same = key === lastKey, oldMain = $('.main'), keep = same && oldMain ? oldMain.scrollTop : 0;
  $('#app').innerHTML = `<div class="shell">${top}<main class="main${same ? '' : ' enter'}">${body}</main>${nav}</div>`;
  if (keep) $('.main').scrollTop = keep; // لا يقفز إلى الأعلى عند كل نقرة
  const th = S.theme || 'auto', hr = new Date().getHours();
  document.body.classList.toggle('dark', th === 'dark' || (th === 'auto' && (hr >= 19 || hr < 5)));
  lastKey = key; wake(scr === 'capsule'); syncRain();
  checkBadges();
}
let lastKey = '';
function checkBadges() {
  const got = M.badges(S).filter(b => b.ok);
  if (!Array.isArray(S.seenBadges)) { S.seenBadges = got.map(b => b.id); save(); return; }
  const fresh = got.filter(b => !S.seenBadges.includes(b.id)); if (!fresh.length) return;
  S.seenBadges.push(...fresh.map(b => b.id)); save();
  setTimeout(() => { toast(fresh.length === 1 ? `وسام جديد ${fresh[0].ic} ${fresh[0].name}` : `${fresh.length} أوسمة جديدة 🎉`); celebrate(true); }, 700);
}
// إبقاء الشاشة مضاءة أثناء الكبسولة (إن دعمه الهاتف)
let wakeL = null;
async function wake(on) {
  try {
    if (on && !wakeL && 'wakeLock' in navigator && document.visibilityState === 'visible') { wakeL = await navigator.wakeLock.request('screen'); wakeL.addEventListener('release', () => { wakeL = null; }); }
    else if (!on && wakeL) { await wakeL.release(); wakeL = null; }
  } catch { wakeL = null; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && view.screen === 'capsule' && S) wake(true); });
// احتفال صغير
function celebrate(big = false) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('div'); c.className = 'confetti'; const cols = ['#d4a72c', '#b4372c', '#2563eb', '#16a34a', '#f59e0b'];
  for (let i = 0; i < (big ? 36 : 18); i++) { const p = document.createElement('i'); p.style.cssText = `--x:${(Math.random() * 2 - 1) * 160}px;--y:${-120 - Math.random() * 220}px;--r:${Math.random() * 720 - 360}deg;background:${cols[i % 5]};animation-delay:${Math.random() * 120}ms`; c.appendChild(p); }
  document.body.appendChild(c); setTimeout(() => c.remove(), 1800);
}

// ———— الشاشة الرئيسية ————
function momentCard(mo) {
  const n = M.nextTask(S);
  if (mo.kind === 'ret') return `<section class="card moment"><b>أهلاً بعودتك 🌿</b><p>غبت ${mo.gap} أيام، ولا حساب لما فات. المباني كما تركتها، ولا شيء هُدم.</p>
    <p class="muted">ابدأ بكبسولة واحدة فقط اليوم، والباقي يأتي.</p><div class="row gap">${n ? `<button class="btn primary grow" data-act="startCap" data-id="${n.id}">▶ كبسولة واحدة</button>` : ''}<button class="btn" data-act="moment" data-k="${mo.key}">لاحقاً</button></div></section>`;
  const title = mo.ramadan ? 'رمضان مبارك 🌙 بداية جديدة' : mo.month ? `${mo.month.name} يبدأ اليوم ✨` : `أسبوع جديد ✨ ${mo.week.label || 'الأسبوع ' + mo.week.n}`;
  return `<section class="card moment fresh"><b>${title}</b><p>صفحة بيضاء: ما فات انتهى، وهذا الأسبوع لك.</p>
    <p class="muted">هدف الأسبوع: ${esc((S.goals || {})[mo.week.n] || '—')} · ${M.weekTarget(S, mo.week)} كبسولة${mo.last > 0 ? ` · الأسبوع الماضي بنيت ${M.fmt(mo.last)} 👏` : ''}</p>
    <div class="row gap"><button class="btn primary grow" data-act="moment" data-k="${mo.key}">لنبدأ</button></div></section>`;
}
function banners() {
  const d = M.todayISO(); let h = '';
  const ml = M.monthLate(S, d);
  if (ml && ml.late > 0.2) h += `<div class="banner warn">⚠ ${ml.m.name} متأخر ${Math.round(ml.late * 100)}% (الحد 20%): تنفيذ أم افتراض؟</div>`;
  if (M.parse(d).getDay() === 6) h += `<div class="banner sat" data-act="open" data-s="saturday">🗓 اليوم السبت: الملخص، النسخة المشفّرة، توزيع الأسبوع ←</div>`;
  const lb = S.lastBackup; if (!lb || (Date.now() - new Date(lb).getTime()) > 7 * 864e5) h += `<div class="banner soft" data-act="open" data-s="saturday">آخر نسخة مشفّرة: ${lb ? M.shortDate(lb.slice(0, 10)) : 'لا شيء بعد'}</div>`;
  if (d >= '2026-12-19' && d <= '2026-12-22') h += `<div class="banner soft">أيام السفر: بلا كبسولات. رحلة آمنة.</div>`;
  return h;
}
function homeView() {
  const d = M.todayISO(), w = M.currentWeek(d), t = M.nextTask(S, d);
  const plan = Math.round(M.dayPlan(S, d)), done = M.sumCaps(M.capsIn(S, d, d));
  const quota = plan ? Array.from({ length: Math.max(plan, Math.ceil(done)) }, (_, i) => `<i class="${i < done ? 'd' : ''}"></i>`).join('') : '';
  const tip = S.tasks.length ? M.tipOfDay(S, d, BNAME) : null;
  const box = M.boxesReady(S, d)[0];
  const mo = S.tasks.length ? M.moment(S, d) : null;
  return `${mo ? momentCard(mo) : ''}${box ? `<div class="banner gift" data-act="open" data-s="box">🎁 صندوق الأسبوع ${box} جاهز: اختر زينة لمدينتك</div>` : ''}${banners()}${tip ? `<div class="tip" ${tip.act ? `data-act="${tip.act}" data-id="${tip.id}"` : ''}><span>💡</span><span>${esc(tip.t)}</span></div>` : ''}
  ${S.tasks.length ? weekGoal(d, w) : ''}
  <section class="card task-card">
    ${t ? `<small class="muted">المهمة التالية · الأسبوع ${t.week} · ${BNAME[t.building]}</small>
    <h2>${esc(t.name)}</h2><small class="muted">${M.fmt(t.done)} من ${t.planned} كبسولات</small>` : (S.tasks.length ? '<h2>كل مهام الخطة منجزة 🎉</h2>' : '<h2>لم تُضف الخطة بعد</h2><button class="btn primary wide" data-act="importPlan">اختر ملف الخطة</button>')}
    ${plan ? `<div class="quota">${quota}</div><small class="muted">حصة اليوم: ${M.fmt(done)} من ${plan}</small> <button class="chip" data-act="open" data-s="day">📅 يومي</button>` : `<small class="muted">${M.weekOf(d) ? 'لا حصة اليوم' : 'خارج أيام الأسابيع'} · المنجز اليوم ${M.fmt(done)}</small>`}
    ${(() => { const k = M.streak(S, d); return `<div class="streak"><span class="${k.today ? 'lit' : ''}">🔥 <b>${k.cur}</b> ${k.cur === 1 ? 'يوم' : 'أيام'}</span><span title="يوم كامل يعطي تجميداً يحمي يوماً فائتاً">❄️ ${k.frz} من 2</span><span class="muted">الأفضل ${k.best}</span></div>${k.today ? '' : '<small class="muted">كبسولة واحدة اليوم تكفي لتستمر السلسلة.</small>'}`; })()}
    <div class="row gap">${t ? `<button class="btn primary grow" data-act="startCap" data-id="${t.id}">▶ ابدأ كبسولة</button><button class="btn plus" data-act="plus" data-id="${t.id}" aria-label="أضف كبسولة"><bdi dir="ltr">+1</bdi></button>` : ''}</div>
    ${t ? ydayChip() : ''}
  </section>
  ${M.auditActive(S, d) ? auditButton(d) : ''}${view.audit ? auditSheet() : ''}
  <section class="city-wrap ${view.bigCity ? 'big' : ''}">
    <div class="city-head"><b>العصر ${S.era} · ${ERAS[S.era].name}</b><span><button class="chip" data-act="open" data-s="regions">الأقاليم</button><button class="chip" data-act="bigcity">${view.bigCity ? 'تصغير' : 'تكبير'}</button></span></div>
    ${city(S, BNAME, new Date().getHours(), gateInfo().map(g => g.col))}
  </section>`;
}

function auditButton(d) {
  const today = (S.audit.logs || []).filter(l => l.date === d), w = today.filter(l => l.type === 'phone' || l.type === 'idle').reduce((a, l) => a + l.min, 0);
  return `<button class="audit-btn" data-act="auditOpen"><span>⏱ أين ذهب وقتي؟</span><small>اليوم ${M.auditDay(S, d)} من ${M.AUDIT_DAYS}${today.length ? ` · ضائع اليوم ${hm(w)}` : ''}</small></button>`;
}
const hm = m => m >= 60 ? `${M.fmt(m / 60)}س` : `${m}د`;
function auditSheet() {
  const a = view.audit;
  if (a.step === 1) return `<div class="sheet"><b>أين ذهب وقتك؟</b><div class="aud-types">${M.AUDIT_TYPES.map(t => `<button class="aud-t ${t.kind}" data-act="auditType" data-id="${t.id}"><span>${t.ic}</span><b>${t.name}</b><small>${{ waste: 'ضائع', need: 'ضروري', good: 'عمل، تعلم، عائلة' }[t.kind]}</small></button>`).join('')}</div><button class="btn wide" data-act="auditClose">إلغاء</button></div>`;
  const t = M.AUDIT_TYPES.find(x => x.id === a.type);
  return `<div class="sheet"><b>${t.ic} ${t.name}: كم من الوقت؟</b>
    ${a.type === 'good' ? `<div class="chips">${M.AUDIT_SUBS.map(x => `<button class="chip lg ${a.sub === x ? 'sel' : ''}" data-act="auditSub" data-id="${x}">${x}</button>`).join('')}</div>` : ''}
    <div class="aud-dur">${[[15, '15د'], [30, '30د'], [60, '1س'], [120, '2س']].map(([m, n]) => `<button class="btn big" data-act="auditSave" data-id="${m}">${n}</button>`).join('')}</div>
    <input id="audNote" maxlength="60" placeholder="ملاحظة (اختيارية)">
    <div class="row gap"><button class="btn grow" data-act="auditBack">→ رجوع</button><button class="btn" data-act="auditClose">إلغاء</button></div></div>`;
}

// هدف الأسبوع أمام العين: الهدف، وما بقي من كبسولاته
function weekGoal(d, w) {
  const tg = M.weekTarget(S, w), dn = M.sumCaps(M.capsIn(S, w.start, w.end)), left = Math.max(0, tg - dn), g = (S.goals || {})[w.n];
  return `<section class="week-goal" data-act="tab" data-id="tasks"><div class="wg-top"><span>🎯 هدف ${w.label || 'الأسبوع ' + w.n}</span><b>${left ? `بقي ${M.fmt(left)} من ${tg}` : 'اكتمل ✓'}</b></div>
    ${g ? `<p>${esc(g)}</p>` : ''}<div class="bar thin ${left ? '' : 'full'}"><i style="width:${tg ? Math.min(100, dn / tg * 100).toFixed(0) : 0}%"></i></div></section>`;
}

// ———— شاشة الكبسولة ————
function timerState() {
  const tm = S.timer; if (!tm) return null;
  const now = Date.now(); const paused = tm.pausedAt ? now - tm.pausedAt : 0;
  const el = Math.floor((now - tm.start - tm.pausedTotal - paused) / 1000);
  return { ...tm, el };
}
function startCapsule(taskId) { S.timer = { taskId, start: Date.now(), pausedTotal: 0, pausedAt: null, phase: 'pre', goal: '' }; save(); view.screen = 'capsule'; render(); }
function capsuleView() {
  const tm = timerState(); if (!tm) { view.screen = null; return homeView(); }
  const t = S.tasks.find(x => x.id === tm.taskId) || {};
  const bid = t.building || 'workshop', lvl = S.buildings[bid]?.level || 1;
  if (tm.phase === 'pre') {
    return `<section class="cap pre"><small class="muted">${BNAME[bid]} · المستوى ${lvl}</small><h2>${esc(t.name)}</h2>
    <div class="cons-sm">${construction(bid, lvl, 0)}</div>
    <label class="goal">ماذا ستُنجز في هذه الجلسة؟ <small class="muted">(اختياري)</small><input id="capGoal" maxlength="80" placeholder="مثلاً: مسودة الفقرة الأولى" value="${esc(tm.goal || '')}"></label>
    <p class="muted">25 دقيقة تركيز، ثم 5 راحة</p><button class="btn primary wide big" data-act="capGo">▶ ابدأ التركيز</button></section>`;
  }
  if (tm.phase === 'ask') {
    return `<section class="cap end"><div class="cons-sm">${construction(bid, lvl, 1, true)}</div><h2>كيف كانت الكبسولة؟</h2><p class="muted">${esc(t.name)}</p>
    ${tm.goal ? `<div class="goal-ask"><b>هدفك: ${esc(tm.goal)}</b><div class="seg">${[['yes', 'أنجزته'], ['part', 'جزئياً'], ['no', 'لا']].map(([k, n], i) => `<label><input type="radio" name="capOut" value="${k}" ${i === 0 ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>` : ''}
    <input id="capNote" maxlength="120" placeholder="سطر واحد: ماذا تحقّق؟ (اختياري)">
    <div class="col gap"><button class="btn primary" data-act="capEnd" data-v="1">كاملة</button><button class="btn" data-act="capEnd" data-v="0.5">نصفها</button><button class="btn" data-act="capEnd" data-v="0">لا</button></div>
    <label class="check"><input type="checkbox" id="fromReserve"> كبسولة تعويض من الاحتياط (بقي ${M.fmt(M.reserveLeft(S))})</label></section>`;
  }
  if (tm.phase === 'break') {
    const left = Math.max(0, BREAK - tm.el);
    return `<section class="cap brk"><h2>راحة</h2><div class="time" id="tm">${mmss(left)}</div><p class="muted">قم، اشرب ماءً، أرح عينيك.</p>
    <div class="row gap"><button class="btn primary grow" data-act="capNext">كبسولة أخرى</button><button class="btn grow" data-act="capDone">انتهيت</button></div></section>`;
  }
  const left = Math.max(0, FOCUS - tm.el), stage = tm.el < 500 ? 0 : tm.el < 1000 ? 1 : 2;
  return `<section class="cap ${tm.pausedAt ? 'paused-all' : ''}"><small class="muted">${BNAME[bid]} تُبنى · المستوى ${lvl}</small><h2>${esc(t.name)}</h2>${tm.goal ? `<p class="goal-line">🎯 ${esc(tm.goal)}</p>` : ''}
    <div id="cons">${construction(bid, lvl, tm.el / FOCUS)}</div>
    <div class="time ${tm.pausedAt ? 'paused' : ''}" id="tm">${mmss(left)}</div><p class="muted" id="tmn">${tm.pausedAt ? 'متوقفة · تابع حين تعود' : 'تركيز'}</p>
    <button class="chip snd" data-act="sound">${S.sound === 'rain' ? '🌧 صوت المطر: يعمل' : '🔈 صوت المطر: مطفأ'}</button>
    <div class="row gap"><button class="btn grow" data-act="capPause">${tm.pausedAt ? '▶ تابع' : '⏸ وقفة'}</button><button class="btn grow" data-act="capStop">■ إنهاء</button></div></section>`;
}
const mmss = s => `${M.pad(Math.floor(s / 60))}:${M.pad(s % 60)}`;
let lastStage = -1;
function renderCapsuleTick() {
  const tm = timerState(); if (!tm) return;
  if (tm.phase === 'focus') {
    if (tm.el >= FOCUS && !tm.pausedAt) { S.timer.phase = 'ask'; save(); beep(); render(); return; }
    const stage = tm.el < 500 ? 0 : tm.el < 1000 ? 1 : 2;
    const e = $('#tm'); if (e) e.textContent = mmss(Math.max(0, FOCUS - tm.el));
    const p = Math.min(1, tm.el / FOCUS), ring = $('#ring'), rr = $('#riseR');
    if (ring) ring.setAttribute('stroke-dashoffset', (2 * Math.PI * 84 * (1 - p)).toFixed(1));
    if (rr) rr.setAttribute('y', riseY(p));
    if (stage !== lastStage) { lastStage = stage; }
  } else if (tm.phase === 'break') {
    const e = $('#tm'); if (e) e.textContent = mmss(Math.max(0, BREAK - tm.el));
    if (tm.el >= BREAK && !S.timer.beeped) { S.timer.beeped = true; beep(); }
  }
}
function beep() { try { navigator.vibrate?.([200, 100, 200]); const a = new AudioContext(), o = a.createOscillator(); o.frequency.value = 660; o.connect(a.destination); o.start(); o.stop(a.currentTime + 0.35); } catch {} }

// ———— المهام ————
function taskRow(t, opts = {}) {
  const dots = Array.from({ length: Math.ceil(t.planned) }, (_, i) => `<i class="${i < t.done ? 'd' : ''}"></i>`).join('');
  return `<div class="task ${t.done >= t.planned ? 'done' : ''}" data-act="taskOpen" data-id="${t.id}">
    <div class="row between"><b>${esc(t.name)}</b>${t.extra ? '<span class="tag">🔁 متكررة</span>' : t.carry ? '<span class="tag">قابلة للترحيل</span>' : ''}</div>
    <div class="row between"><small class="muted">${BNAME[t.building]}</small><small>${t.closed ? '✓ أُنجزت' : `${M.fmt(t.done)} من ${t.planned}`}</small></div>
    <div class="dots-s">${dots}</div>${opts.restore ? `<button class="btn sm" data-act="unCarry" data-id="${t.id}">أرجعها للخطة</button>` : ''}</div>`;
}
function tasksView() {
  const d = M.todayISO(), w = M.currentWeek(d), tab = view.tasksTab;
  const tabs = `<div class="tabs">${[['week', 'الأسبوع'], ['carried', 'المرحّل'], ['all', 'كل الخطة']].map(([k, n]) => `<button class="${tab === k ? 'on' : ''}" data-act="tasksTab" data-id="${k}">${n}</button>`).join('')}</div>`;
  if (tab === 'carried') {
    const list = S.tasks.filter(t => t.carried && !t.deleted);
    return tabs + `<p class="muted">المرحّل يذهب إلى المرحلة 1 ويخرج من مجموع المخطط.</p>` + (list.length ? list.map(t => taskRow(t, { restore: true })).join('') : '<div class="empty">لا مرحّل · ممتاز</div>');
  }
  if (tab === 'all') {
    return tabs + WEEKS.map(x => { const ts = M.weekTasks(S, x.n); const tgt = M.weekTarget(S, x); const dn = M.sumCaps(M.capsIn(S, x.start, x.end));
      return `<details ${x.n === w.n ? 'open' : ''}><summary><b>${x.label || 'الأسبوع ' + x.n}</b> · ${M.shortDate(x.start)} – ${M.shortDate(x.end)} <span class="muted">· منجز ${M.fmt(dn)} من ${tgt}</span></summary>${ts.map(t => taskRow(t)).join('')}</details>`; }).join('')
      + (() => { const del = S.tasks.filter(t => t.deleted); return del.length ? `<details><summary><b>المحذوفة</b> <span class="muted">· ${del.length} · تاريخها محفوظ</span></summary>${del.map(t => `<div class="ln"><span>${esc(t.name)} <small class="muted">· الأسبوع ${t.week} · منجز ${M.fmt(t.done)}</small></span><button class="chip" data-act="taskRestore" data-id="${t.id}">استعد</button></div>`).join('')}</details>` : ''; })()
      + planHistory(null);
  }
  const ts = M.weekTasks(S, w.n), tgt = M.weekTarget(S, w), dn = M.sumCaps(M.capsIn(S, w.start, w.end));
  const duty = S.weekModes[w.n] === 'duty';
  return tabs + `<div class="card"><div class="row between"><b>${w.label || 'الأسبوع ' + w.n} · ${M.shortDate(w.start)} – ${M.shortDate(w.end)}</b><b>${M.fmt(dn)} من ${tgt}</b></div>
    <small class="muted">هدف الأسبوع: ${esc((S.goals || {})[w.n] || '—')}</small>${duty ? '<div class="banner soft">أسبوع مناوبة · 10 كبسولات · مهام خفيفة فقط</div>' : ''}${w.ramadan ? '<div class="banner soft">رمضان · الرياضة خفيفة</div>' : ''}</div>
    ${pastOpen(w)}${ts.map(t => taskRow(t)).join('') || '<div class="empty">لا مهام هذا الأسبوع</div>'}
    <button class="btn wide" data-act="taskNew" data-week="${w.n}">+ أضف مهمة</button>`;
}
// مهام أسابيع مضت ولم تكتمل: تظهر هنا حتى لا تختفي، وتُنقل بلمسة (يُسجَّل النقل في تاريخ الخطة)
const pastList = w => M.liveTasks(S).filter(t => t.week < w.n && t.done < t.planned && !t.closed && !t.extra).sort((a, b) => a.week - b.week || a.order - b.order);
function pastOpen(w) {
  const list = pastList(w); if (!list.length) return '';
  return `<section class="past"><div class="row between"><b>لم تكتمل من الأسابيع الماضية · ${list.length}</b>${list.length > 1 ? `<button class="chip" data-act="taskMoveAll">انقلها كلها</button>` : ''}</div>
    ${list.map(t => `<div class="past-row"><span class="tag">من الأسبوع ${t.week}</span>${taskRow(t)}<button class="chip" data-act="taskMoveHere" data-id="${t.id}">انقلها إلى الأسبوع ${w.n}</button></div>`).join('')}</section>`;
}
function taskEditView(id) {
  const t = id === 'new' ? { id: 'new', name: '', planned: 1, building: 'workshop', week: view.newWeek || M.currentWeek().n, carry: false, done: 0, when: '' } : S.tasks.find(x => x.id === id);
  return `<section class="card form">
    <label>المهمة<input id="tName" value="${esc(t.name)}"></label>
    <div class="row gap"><label class="grow">الكبسولات<input id="tPlanned" type="number" min="0.5" step="0.5" value="${t.planned}"></label>
    <label class="grow">الأسبوع<select id="tWeek">${WEEKS.map(w => `<option value="${w.n}" ${w.n === t.week ? 'selected' : ''}>${w.label || w.n}</option>`).join('')}</select></label></div>
    <label>المبنى<select id="tBld">${BUILDINGS.filter(b => !b.locked).map(b => `<option value="${b.id}" ${b.id === t.building ? 'selected' : ''}>${b.name}</option>`).join('')}</select></label>
    <label>المهارة<select id="tSkill">${SKILLS.map(s => `<option ${s === t.skill ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
    <label class="check"><input type="checkbox" id="tCarry" ${t.carry ? 'checked' : ''}> قابلة للترحيل</label>
    ${t.id === 'new' ? '<label class="check"><input type="checkbox" id="tRepeat"> 🔁 تتكرر كل أسبوع (خارج أرقام الخطة)</label>' : t.rec ? '<label class="check"><input type="checkbox" id="tStopRec"> أوقف تكرار هذه المهمة من الأسبوع القادم</label>' : ''}
    ${t.when ? `<p class="muted small">تنتهي عندما: ${esc(t.when)}</p>` : ''}
    ${t.id !== 'new' ? `<p class="small">المنجز: ${M.fmt(t.done)} من ${t.planned}${t.closed ? ` · ✓ أُنجزت (كانت ${t.plannedOrig})` : ''}</p>` : ''}
    ${t.id !== 'new' && !t.closed && t.done < t.planned ? (() => { const left = Math.round((t.planned - t.done) * 10) / 10, r = Math.ceil(left / 2);
      return `<button class="btn green wide" data-act="taskFinish" data-id="${t.id}">✓ أنجزت المهمة</button><small class="muted">بقي ${M.fmt(left)}: ${r} للاحتياط، والباقي يُمحى من الخطة.</small>`; })() : ''}
    <button class="btn primary wide" data-act="taskSave" data-id="${t.id}">حفظ</button>
    ${t.id !== 'new' ? `<div class="row gap"><button class="btn grow" data-act="startCap" data-id="${t.id}">▶ كبسولة لها</button><button class="btn grow" data-act="plus" data-id="${t.id}"><bdi dir="ltr">+1</bdi></button></div>
    ${ydayChip()}
    ${t.carry && !t.carried ? `<button class="btn wide" data-act="carry" data-id="${t.id}">رحّل إلى المرحلة 1</button>` : ''}
    <button class="btn wide danger" data-act="taskDel" data-id="${t.id}">حذف</button>` : ''}</section>
    ${t.id !== 'new' ? planHistory(t.id) : ''}`;
}

function planHistory(taskId) {
  const log = (S.planLog || []).filter(x => !taskId || x.taskId === taskId).slice(-30).reverse();
  const caps = taskId ? S.caps.filter(c => c.taskId === taskId).slice(-10).reverse() : [];
  if (!log.length && !caps.length) return '';
  const nm = id => S.tasks.find(t => t.id === id)?.name || '';
  return `<section class="card"><b>${taskId ? 'تاريخ المهمة' : 'سجل تعديل الخطة'}</b><ul class="day-log">
    ${log.map(x => `<li><bdi>${M.shortDate(x.ts.slice(0, 10))}</bdi> · ${taskId ? '' : esc(nm(x.taskId)) + ' · '}${esc(x.what)}${x.from || x.to ? `: ${esc(x.from)}${x.from && x.to ? ' ← ' : ''}${esc(x.to)}` : ''}</li>`).join('')}
    ${caps.map(c => `<li><bdi>${M.shortDate(c.date)}</bdi> · كبسولة ${M.fmt(c.value)}${c.goal ? ` · 🎯 ${esc(c.goal)} ${({ yes: '✓', part: '◐', no: '✗' })[c.outcome] || ''}` : ''}${c.note ? ` · ${esc(c.note)}` : ''}</li>`).join('')}</ul></section>`;
}

// ———— المبنى ————
function buildingView(id) {
  if (id === 'hq') {
    const h = M.hqInfo(S);
    return `<section class="card center"><svg viewBox="-90 -130 180 180" class="build-svg">${buildingSVGRaw('hq', S.hq, 0, 30)}</svg>
      <h2>المقر · المستوى ${S.hq}</h2><p class="muted">المقر سقف لكل المباني: لا يتجاوز مبنى مستواه. يرتفع حين تبلغ المباني السبعة المفتوحة مستواه.</p>
      ${h.ready ? `<button class="btn gold wide" data-act="upHQ">ارفع المقر إلى ${S.hq + 1} ⬆</button>` : `<button class="btn wide" disabled>بقي: ${h.behind.map(b => BNAME[b]).join('، ')}</button>`}
      </section>${hqInside()}<section class="card">
      <p class="small muted">العصر ${S.era}: ${ERAS[S.era].name}. العصر التالي يُفتح بقرار الانتقال إلى ${ERAS[S.era + 1]?.phase || '—'} يوم الإتمام، لا بالنقاط.</p></section>`;
  }
  if (id === 'mosque') { view.screen = null; view.tab = 'worship'; return worshipView(); }
  const b = BYID[id];
  if (b.locked) return `<section class="card center"><h2>${b.name} 🔒</h2><p>${b.axis}</p><p class="muted">${b.locked}</p></section>`;
  const st = S.buildings[id], u = M.upgradeInfo(S, id);
  const lv = Array.from({ length: Math.max(5, st.level + 2) }, (_, i) => `<span class="${i < st.level ? 'on' : ''}">${i + 1}</span>`).join('');
  const ts = M.liveTasks(S).filter(t => t.building === id && t.done < t.planned).sort((a, b) => a.week - b.week || a.order - b.order).slice(0, 6);
  const pct = Math.min(100, (st.res / u.cost) * 100);
  return `<section class="bhero"><svg viewBox="-80 -110 160 160" class="build-svg">${buildingSVG(id, st.level)}</svg><div class="lvls">${lv}</div></section>
  <section class="card"><div class="row between"><b>${b.name} · المستوى ${st.level}</b><small class="muted">سقف المقر: ${S.hq}</small></div><small class="muted">${b.axis}</small>
    <div class="row between mt"><span>${b.icon} ${b.res} للمستوى ${u.next}</span><span>${M.fmt(st.res)} من ${u.cost}</span></div><div class="bar"><i style="width:${pct}%"></i></div>
    ${u.big ? `<div class="ms-need ${u.msOk ? 'ok' : ''}">${u.msOk ? '✓' : '🏅'} المستوى ${u.next} كبير: يحتاج ${u.msNeed === 1 ? 'إنجازاً حقيقياً' : u.msNeed + ' إنجازات حقيقية'} في ${b.name} (عندك ${u.msHave})</div>` : ''}
    ${u.ready ? `<button class="btn gold wide" data-act="upgrade" data-id="${id}">ارفع المستوى ⬆</button>` : u.capped ? `<button class="btn wide" disabled>ارفع المقر أولاً (المقر ${S.hq})</button>` : st.res >= u.cost && !u.msOk ? `<button class="btn wide" data-act="achNew" data-b="${id}">🏅 سجّل إنجازاً حقيقياً أولاً</button>` : `<button class="btn wide" disabled>ارفع المستوى (بقي ${M.fmt(u.cost - st.res)})</button>`}</section>
  <section class="card"><b>مهام ${b.name}</b>${ts.length ? ts.map(t => `<div class="ln" data-act="taskOpen" data-id="${t.id}"><span>${esc(t.name)}</span><small class="muted nw">${M.fmt(t.done)} من ${t.planned}</small></div>`).join('') : '<p class="muted">لا مهام مفتوحة</p>'}</section>
  <section class="card"><b>ما يفتحه المستوى ${u.next}</b><p class="muted small">شكل أكبر للمبنى${u.next === 3 || u.next === 5 ? ' (درجة رسم جديدة)' : ''}.</p></section>
  ${achList(S.achievements.filter(a => a.building === id), 'إنجازات ' + b.name)}`;
}
const buildingSVG = (id, lvl) => buildingSVGRaw(id, lvl, 0, 30);
function regionsView() {
  return `<section class="card"><b>الأقاليم الخمسة</b><p class="muted small">كل عصر مرحلة من الخطة. تُفتح بالنتائج لا بالنقاط.</p>${regions(S.era)}
  <p class="small" id="regionInfo">العصر ${S.era}: ${ERAS[S.era].name} (${ERAS[S.era].phase}) · مفتوح</p></section>`;
}

// ———— المهارات ————
function skillsView() {
  const pts = M.skillLevels(S);
  return `<section class="card">${SKILLS.map(s => { const p = pts[s] || 0, l = M.skillLevel(p), r = p % SKILL_STEP, g = M.skillStage(S, s);
    const steps = M.SKILL_STAGES.map((x, i) => `<i class="${i <= g.i ? 'on' : ''}"></i>`).join('');
    let need = 'أعلى مرحلة 🎓';
    if (g.next) { const c = Math.max(0, g.next.caps - g.caps), n = Math.max(0, g.next.ach - g.ach), parts = [];
      if (c > 0) parts.push(`${M.fmt(c)} ${c <= 10 && c > 2 ? 'كبسولات' : 'كبسولة'}`);
      if (n > 0) parts.push(n === 1 ? 'إنجاز واحد' : `${n} إنجازات`);
      need = `ينقصك لمرحلة «${g.next.n}»: ${parts.join(' و')}`; }
    return `<details class="sk"><summary><div class="sk-top"><b>${s}</b><span class="lvl">المستوى ${l}</span></div>
      <div class="sk-mid"><span class="stg">${g.cur.n}</span><span class="stg-dots">${steps}</span></div>
      <div class="bar"><i style="width:${r / SKILL_STEP * 100}%"></i></div><p class="sk-need">${need}</p></summary>
      <div class="sk-more"><p>نحو المستوى ${l + 1}: <b>${M.fmt(r)}</b> من <b>${SKILL_STEP}</b> كبسولات</p><p>كل الكبسولات: <b>${M.fmt(p)}</b></p><p>الإنجازات الحقيقية: <b>${g.ach}</b></p></div></details>`; }).join('')}</section>
  <section class="card"><div class="row between"><b>المستوى والمرحلة</b><button class="chip" data-act="achNew">🏅 أضف إنجازاً</button></div>
    <p class="small"><b>المستوى</b> يرتفع بالكبسولات.<br><b>المرحلة</b> تحتاج الكبسولات وإنجازاً حقيقياً معاً: مقابلة أُجريت، أتمتة تعمل، ميزانية أُغلقت.</p><p class="muted small">المس أي مهارة لترى تفاصيلها.</p></section>`;
}

// ———— الإحصاء ————
function statsView() {
  const d = M.todayISO(), w = M.currentWeek(d), m = M.monthOf(d) || { start: WEEKS[0].start, end: d, name: 'الشهر 1' };
  const wd = M.sumCaps(M.capsIn(S, w.start, w.end)), wt = M.weekTarget(S, w);
  const md = M.sumCaps(M.capsIn(S, m.start, m.end)), mt = Math.round(M.plannedTo(S, m.start, m.end));
  const all = M.sumCaps(S.caps), allT = WEEKS.reduce((a, x) => a + M.weekTarget(S, x), 0);
  const ml = M.monthLate(S, d), g = M.gateStats(S, d), hz = M.hifzPace(S, d);
  const bar = (n, v, goal = 'الهدف 80%') => `<div class="row between mt"><span>${n}</span><span>${Math.round(v * 100)}% <small class="muted">· ${goal}</small></span></div><div class="bar mk"><i style="width:${Math.min(100, v * 100)}%"></i></div>`;
  const weeksChart = view.showChart ? `<div class="chart">${WEEKS.map(x => { const p = M.weekTarget(S, x), dn = M.sumCaps(M.capsIn(S, x.start, x.end)); return `<div class="wk" title="${x.label || 'الأسبوع ' + x.n}: ${M.fmt(dn)} من ${p}"><i class="p" style="height:${p / 38 * 100}%"></i><i class="d" style="height:${dn / 38 * 100}%"></i></div>`; }).join('')}</div><div class="xl">${WEEKS.map(x => `<span>${x.n < 13 ? x.n : 'ع'}</span>`).join('')}</div><div class="legend"><i class="p"></i>المخطط <i class="d"></i>المنجز</div>` : '';
  const tab = view.statsTab || 'week', gAvg = Math.round((g.sleep + g.read + g.english) / 3 * 100), bOk = M.badges(S).filter(b => b.ok).length;
  const tabs = `<div class="stabs">${[['week', 'الأسبوع', `${M.fmt(wd)}/${wt}`], ['gates', 'البوابات', gAvg + '%'], ['journey', 'الرحلة', `${bOk} 🏅`]].map(([k, n, v]) => `<button class="${tab === k ? 'on' : ''}" data-act="statsTab" data-id="${k}">${n}<small>${v}</small></button>`).join('')}</div>`;
  const banner = ml && ml.late > 0.2 ? `<div class="banner warn">⚠ ${ml.m.name} متأخر ${Math.round(ml.late * 100)}% (الحد 20%): تنفيذ أم افتراض؟</div>` : '';
  if (tab === 'gates') return `${tabs}
  <section class="card"><b>بوابة التطور</b> <small class="muted">${g.trial ? '· تجربة، تُحسب من 3 جانفي' : '· من 3 جانفي'}</small>
    <div class="rings">${ring('النوم', g.sleep)}${ring('القراءة', g.read)}${ring('الإنجليزية', g.english)}</div>
    <div class="row between mt"><span>أسابيع الرياضة</span><span>${g.sportOk} من ${g.sportWeeks} <small class="muted">· الهدف 80% من الأسابيع</small></span></div></section>
  <section class="card"><b>تقويم العادات</b> <small class="muted">· آخر 5 أسابيع</small>${heat(d)}</section>
  <section class="card"><b>بوابة العبادة</b>
    <div class="row between mt"><span>الخمس كاملة</span><span>${g.five} من ${g.days} يوماً</span></div>
    <div class="row between mt"><span>أول الوقت</span><span class="muted">${M.parse(d).getDay() === 6 && g.firstPct !== null ? Math.round(g.firstPct * 100) + '%' : 'يُراجع يوم السبت'}</span></div>
    <div class="row between mt"><span>وتيرة الحفظ</span><span>${hz.week} آية في 7 أيام</span></div></section>
  <section class="card"><b>بوابة المال</b><div class="row between mt"><span>قرار نوع العمل</span><span class="muted">الأسبوع 9</span></div><small class="muted">الأرقام في جدول الأرقام، هنا الحالة فقط.</small></section>`;
  if (tab === 'journey') return `${tabs}
  ${timeline(d)}
  ${achList(S.achievements.slice(-4).reverse(), 'سجل الإنجازات', true)}
  <section class="card"><b>الأوسمة</b> <small class="muted">· ${M.badges(S).filter(b => b.ok).length} من ${M.badges(S).length}</small>
    <div class="era"><span>العصر ${S.era} · ${ERAS[S.era].name}</span><span><bdi>${Math.round(all / allT * 100)}%</bdi> نحو ${ERAS[S.era + 1]?.name || '—'}</span></div><div class="bar-p"><i style="width:${Math.min(100, all / allT * 100).toFixed(1)}%"></i></div>
    <div class="badges">${M.badges(S).map(b => `<div class="bdg ${b.ok ? 'ok' : ''}"><span>${b.ic}</span><b>${b.name}</b><small>${b.ok ? 'حصلت عليه' : b.hint}</small></div>`).join('')}</div></section>
`;
  return `${tabs}${banner}
  <section class="card" data-act="chart"><b>الكبسولات</b> <small class="muted">· لمسة = رسم الأسابيع</small>
    <div class="kpi"><div><b>${M.fmt(wd)} من ${wt}</b><small>الأسبوع</small></div><div><b>${M.fmt(md)} من ${mt}</b><small>${m.name}</small></div><div><b>${M.fmt(all)} من ${allT}</b><small>المرحلة</small></div></div>
    <div class="mini3"><div><b>${M.fmt(M.reserveLeft(S))}</b><small>احتياط باقٍ</small></div><div><b>${S.tasks.filter(t => t.carried && !t.deleted).length}</b><small>مهام مرحّلة</small></div>${ml ? `<div><b>${Math.round(ml.late * 100)}%</b><small>تأخر الشهر</small></div>` : ''}</div>${weeksChart}</section>
  ${attentionCard(d)}${planVsDone(w)}${areaCard(w)}${auditCard(d)}`;
}

function auditCard(d) {
  if (!S.audit) return '';
  const r = M.auditReport(S, d), st = M.sleepStats(S, S.audit.start, d);
  if (!(S.audit.logs || []).length && !st.nights) return '';
  const mx = Math.max(1, ...Object.values(r.by));
  return `<section class="card"><b>تدقيق الوقت</b> <small class="muted">· اليوم ${r.days} من ${M.AUDIT_DAYS}${r.ready ? ' · التقرير جاهز ✓' : ''}</small>
    ${M.AUDIT_TYPES.map(t => `<div class="area aud"><span class="nm">${t.ic} ${t.name}</span><span class="ab"><i class="${t.kind}" style="width:${((r.by[t.id] || 0) / mx * 100).toFixed(0)}%"></i></span><span class="v">${hm(r.by[t.id] || 0)}</span></div>`).join('')}
    ${Object.keys(r.sub).length ? `<small class="muted">الوقت الجيد: ${Object.entries(r.sub).map(([k, v]) => `${k} ${hm(v)}`).join(' · ')}</small>` : ''}
    <div class="mini3"><div><b>${hm(Math.round(r.wastePerDay))}</b><small>ضائع في اليوم</small></div><div><b>≈ ${hm(Math.round(r.freePerDay))}</b><small>وقت حر في اليوم (تقدير)</small></div><div><b>${st.avg === null ? '—' : M.fmt(st.avg) + 'س'}</b><small>متوسط النوم</small></div></div>
    <div class="mini3"><div><b>${st.onTime} من ${st.nights}</b><small>نوم في الوقت</small></div><div><b>${st.wakeOk} من ${st.wakes}</b><small>استيقاظ في الوقت</small></div></div>
    <small class="muted">الوقت الحر تقدير: مجموع ما سجّلته ضائعاً أو جيداً خارج العمل. ما لم تسجّله لا يدخل.</small></section>`;
}
function planVsDone(w) {
  const rows = M.weekRows(S, w); if (!rows.length) return '';
  return `<section class="card"><b>المخطط مقابل المنجز</b> <small class="muted">· ${w.label || 'الأسبوع ' + w.n}</small>
    ${rows.map(r => { const p = Math.min(100, r.done / r.planned * 100); return `<div class="pvd" data-act="taskOpen" data-id="${r.t.id}"><div class="row between"><span class="nm">${esc(r.t.name)}</span><span><bdi>${M.fmt(r.done)}</bdi> من <bdi>${r.planned}</bdi></span></div><div class="bar thin ${r.done >= r.planned ? 'full' : ''}"><i style="width:${p.toFixed(0)}%"></i></div></div>`; }).join('')}</section>`;
}
function attentionCard(d) {
  const a = M.attention(S, d);
  return `<section class="card"><b>يحتاج انتباهاً</b>${a.length ? a.map(x => `<div class="att ${x.k}" data-act="taskOpen" data-id="${x.t.id}"><b>${esc(x.t.name)}</b><small class="muted">${x.txt}</small></div>`).join('') : '<p class="muted small">لا شيء الآن. الخطة تسير. 🌿</p>'}</section>`;
}
function areaCard(w) {
  const wk = M.capsByArea(S, w.start, w.end), all = M.capsByArea(S, WEEKS[0].start, WEEKS[WEEKS.length - 1].end);
  const mx = Math.max(1, ...Object.values(wk));
  return `<section class="card"><b>الكبسولات حسب المجال</b> <small class="muted">· هذا الأسبوع</small>
    ${M.AREAS.map(a => `<div class="area"><span class="nm"><i style="background:${a.col}"></i>${a.name}</span><span class="ab"><i style="width:${(wk[a.id] / mx * 100).toFixed(0)}%;background:${a.col}"></i></span><span class="v"><bdi>${M.fmt(wk[a.id])}</bdi></span></div>`).join('')}</section>`;
}
// خط الأسابيع الـ13: نقطة لكل أسبوع بنسبة إنجازه، ومعالم الخطة وإنجازاتك الكبرى فوقه
function timeline(d) {
  const ws = WEEKS.filter(x => x.n <= 13), cw = M.currentWeek(d), X = i => 18 + i * (324 / (ws.length - 1));
  const fixed = { 5: 'بداية البوابات (3 جانفي)', 9: 'قرار نوع العمل', 10: 'رمضان' };
  let g = `<line x1="18" y1="40" x2="342" y2="40" stroke="var(--line)" stroke-width="3" stroke-linecap="round"/>`;
  const curI = ws.findIndex(x => x.n === cw.n); if (curI > 0) g += `<line x1="18" y1="40" x2="${X(curI).toFixed(1)}" y2="40" stroke="#d4a72c" stroke-width="3" stroke-linecap="round"/>`;
  ws.forEach((x, i) => {
    const tg = M.weekTarget(S, x), dn = M.sumCaps(M.capsIn(S, x.start, x.end)), r = tg ? Math.min(1, dn / tg) : 0, past = x.end < d, cur = x.n === cw.n;
    const ms = S.achievements.filter(a => a.milestone && a.date >= x.start && a.date <= x.end);
    const fill = past || cur ? (r >= 0.8 ? '#16a34a' : r >= 0.5 ? '#d4a72c' : r > 0 ? '#e7a99a' : '#cbd5e1') : 'var(--card)';
    g += `<g data-act="tlWeek" data-id="${x.n}" style="cursor:pointer"><rect x="${X(i) - 12}" y="6" width="24" height="64" fill="transparent"/>`;
    g += `<circle cx="${X(i).toFixed(1)}" cy="40" r="${cur ? 9 : 7}" fill="${fill}" stroke="${cur ? '#14213d' : '#94a3b8'}" stroke-width="${cur ? 2.5 : 1.2}"/>`;
    if (fixed[x.n]) g += `<path d="M${X(i).toFixed(1)},22 l-4,-7 h8 z" fill="#64748b"/>`;
    if (ms.length) g += `<text x="${X(i).toFixed(1)}" y="18" text-anchor="middle" font-size="13">🏅</text>`;
    g += `<text x="${X(i).toFixed(1)}" y="64" text-anchor="middle" font-size="10" fill="var(--muted)">${x.n}</text></g>`;
  });
  const sel = WEEKS.find(x => x.n === (view.tlWeek || cw.n)) || cw;
  const ms = S.achievements.filter(a => a.milestone && a.date >= sel.start && a.date <= sel.end);
  const info = `<b>${sel.label || 'الأسبوع ' + sel.n}</b> · ${M.shortDate(sel.start)} – ${M.shortDate(sel.end)}<br><span class="muted">الهدف: ${esc((S.goals || {})[sel.n] || '—')}</span><br>${M.fmt(M.sumCaps(M.capsIn(S, sel.start, sel.end)))} من ${M.weekTarget(S, sel)} كبسولة${fixed[sel.n] ? ' · ▼ ' + fixed[sel.n] : ''}${ms.length ? '<br>🏅 ' + ms.map(a => esc(a.title)).join('، ') : ''}`;
  return `<section class="card"><b>خط الأسابيع الـ13</b> <small class="muted">· المس أسبوعاً</small><svg viewBox="0 0 360 74" class="tl" role="img" aria-label="خط الأسابيع">${g}</svg><p class="small tl-info">${info}</p></section>`;
}
// سجل الإنجازات: صورة صغيرة واحدة لكل إنجاز، مشفّرة مع البيانات
function achList(list, title, more = false) {
  return `<section class="card"><div class="row between"><b>${title}</b><span>${more ? '<button class="chip" data-act="open" data-s="achv">الكل</button>' : ''}<button class="chip" data-act="achNew" data-b="${list[0]?.building || ''}">🏅 أضف</button></span></div>
    ${list.length ? list.map(achRow).join('') : '<p class="muted small">لا إنجازات بعد. الإنجاز الحقيقي: شيء حدث في العالم، لا كبسولة.</p>'}</section>`;
}
function achRow(a, i) {
  return `<div class="ach">${a.thumb ? `<img src="${a.thumb}" alt="">` : `<span class="ach-ic">${a.milestone ? '🏅' : '★'}</span>`}<div><b>${esc(a.title)}</b><small class="muted">${M.shortDate(a.date)}${a.building ? ' · ' + BNAME[a.building] : ''}${a.skill ? ' · ' + esc(a.skill) : ''}${a.milestone ? ' · معلم' : ''}</small>${a.note ? `<small>${esc(a.note)}</small>` : ''}</div></div>`;
}
function achvView() {
  const b0 = view.achB || '';
  return `<section class="card form"><b>إنجاز حقيقي جديد</b>
    <label>ما الذي تحقق؟<input id="aTitle" maxlength="80" placeholder="مثال: أول مقابلة بيع أُجريت"></label>
    <label>التاريخ<input id="aDate" type="date" value="${M.todayISO()}"></label>
    <label>المبنى<select id="aBld"><option value="">بلا مبنى</option>${BUILDINGS.filter(b => !b.locked).map(b => `<option value="${b.id}" ${b0 === b.id ? 'selected' : ''}>${b.name}</option>`).join('')}</select></label>
    <label>المهارة<select id="aSkill"><option value="">بلا مهارة</option>${SKILLS.map(k => `<option>${k}</option>`).join('')}</select></label>
    <label class="check"><input type="checkbox" id="aMs"> معلم من الخطة (يظهر على خط الأسابيع)</label>
    <label>ملاحظة<input id="aNote" maxlength="120"></label>
    <div class="row gap"><button class="btn" data-act="achPhoto">📷 صورة صغيرة</button>${view.achThumb ? `<img class="ach-prev" src="${view.achThumb}" alt=""><button class="chip" data-act="achPhotoDel">إزالة</button>` : '<small class="muted">اختيارية · تُصغَّر وتُشفَّر</small>'}</div>
    <button class="btn primary wide" data-act="achSave">احفظ الإنجاز</button></section>
  <section class="card"><b>كل الإنجازات</b> <small class="muted">· ${S.achievements.length}</small>${S.achievements.length ? S.achievements.map((a, i) => ({ a, i })).reverse().map(({ a, i }) => `<div class="ach-wrap">${achRow(a)}<button class="chip" data-act="achDel" data-i="${i}">حذف</button></div>`).join('') : '<p class="muted small">لا شيء بعد.</p>'}</section>`;
}
// صورة مصغّرة: أطول ضلع 160 بكسل، JPEG بجودة 0.6 (نحو 5 إلى 12 كيلوبايت)
function pickThumb() {
  const inp = document.createElement('input'); inp.type = 'file';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      const url = URL.createObjectURL(f); const img = new Image();
      await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
      const k = 160 / Math.max(img.naturalWidth, img.naturalHeight), w = Math.max(1, Math.round(img.naturalWidth * Math.min(1, k))), h = Math.max(1, Math.round(img.naturalHeight * Math.min(1, k)));
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); URL.revokeObjectURL(url);
      view.achForm = achForm(); view.achThumb = c.toDataURL('image/jpeg', 0.6); render(); achFill();
    } catch { toast('تعذّر فتح الصورة'); }
  };
  inp.click();
}
const achForm = () => ({ t: $('#aTitle')?.value, d: $('#aDate')?.value, b: $('#aBld')?.value, k: $('#aSkill')?.value, m: $('#aMs')?.checked, n: $('#aNote')?.value });
function achFill() { const f = view.achForm; if (!f) return; $('#aTitle').value = f.t || ''; $('#aDate').value = f.d || M.todayISO(); $('#aBld').value = f.b || ''; $('#aSkill').value = f.k || ''; $('#aMs').checked = !!f.m; $('#aNote').value = f.n || ''; }

// حلقة نسبة مع علامة الهدف 80%
function ring(name, v) {
  const R = 30, C = 2 * Math.PI * R, ok = v >= 0.8, a = -Math.PI / 2 + 0.8 * 2 * Math.PI;
  return `<div class="ring"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="${R}" fill="none" stroke="#e5e7eb" stroke-width="8"/>
    <circle cx="40" cy="40" r="${R}" fill="none" stroke="${ok ? '#16a34a' : '#d4a72c'}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - Math.min(1, v))).toFixed(1)}" transform="rotate(-90 40 40)"/>
    <line x1="${(40 + 24 * Math.cos(a)).toFixed(1)}" y1="${(40 + 24 * Math.sin(a)).toFixed(1)}" x2="${(40 + 36 * Math.cos(a)).toFixed(1)}" y2="${(40 + 36 * Math.sin(a)).toFixed(1)}" stroke="#14213d" stroke-width="2"/>
    <text x="40" y="45" text-anchor="middle" font-size="16" font-weight="700" fill="#14213d">${Math.round(v * 100)}%</text></svg><small>${name}</small></div>`;
}
// تقويم: كل يوم مربع، لونه بعدد العادات المنجزة (النوم، القراءة، الإنجليزية، الرياضة)
function heat(d) {
  const end = M.parse(d), dow = (end.getDay() + 1) % 7; // السبت أول الأسبوع
  const first = M.addDays(d, -(28 + dow));
  const names = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];
  let cells = '';
  for (let i = 0; i < 35; i++) {
    const x = M.addDays(first, i), h = S.habits[x] || {}, n = ['sleep', 'read', 'english', 'sport'].filter(k => h[k]).length;
    cells += x > d ? '<i class="fut"></i>' : `<i class="l${n}" title="${M.shortDate(x)}: ${n} من 4"></i>`;
  }
  return `<div class="heat">${names.map(n => `<b>${n}</b>`).join('')}${cells}</div><div class="legend heat-lg">أقل <i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i> أكثر</div>`;
}

function hifzGrid() {
  const mp = M.hifzMap(S);
  const done = SURAHS.filter(x => x[0] !== 67).reduce((a, x) => a + Math.min(x[2], mp[x[0]] || 0), 0);
  const tiles = SURAHS.map(([n, name, ay]) => { const v = Math.min(1, (mp[n] || 0) / ay);
    return `<div class="sr ${v >= 1 ? 'full' : v > 0 ? 'part' : ''}" style="--v:${(v * 100).toFixed(0)}%" title="${name}: ${mp[n] || 0} من ${ay}"><span>${name}</span></div>`; }).join('');
  return `<div class="hifz-head"><b>جزء عمّ</b><span><bdi>${done}</bdi> من <bdi>${JUZ_AMMA_AYAT}</bdi> آية</span></div><div class="bar-p"><i style="width:${(done / JUZ_AMMA_AYAT * 100).toFixed(1)}%"></i></div><div class="hifz-grid">${tiles}</div>`;
}

// ———— العادات ————
function habitsView() {
  const d = view.habitDate || M.todayISO(), w = M.currentWeek(d), hd = S.habits[d] || {}, tg = habitTargets(w.n);
  const sp = M.sportWeek(S, w);
  const ev = S.neg.events, wk = ev.filter(e => e.date >= w.start && e.date <= w.end).length;
  const pw = WEEKS.find(x => x.n === w.n - 1); const prev = pw ? ev.filter(e => e.date >= pw.start && e.date <= pw.end).length : null;
  const dayNav = `<div class="row between"><b>${d === M.todayISO() ? 'اليوم · ' : ''}${M.longDate(d)}</b><span>${d === M.todayISO() ? '<button class="chip" data-act="habitDay" data-d="-1">سجّل أمس</button>' : '<button class="chip" data-act="habitDay" data-d="0">اليوم</button>'}</span></div>`;
  const row = (id, name, sub, on) => `<div class="hb" data-act="habit" data-id="${id}" data-d="${d}"><span class="ck ${on ? 'on' : ''}">${on ? '✓' : ''}</span><div><b>${name}</b><small class="muted">${sub}</small></div></div>`;
  return `${dayNav}
    ${sleepCard(d)}
    ${row('read', 'القراءة', 'الهدف ' + tg.read, hd.read)}
    ${row('english', 'الإنجليزية', 'لمسة = تمّت اليوم', hd.english)}
    ${row('sport', 'الرياضة اليوم', `هذا الأسبوع ${sp} من ${tg.sport} ${tg.sportNote}`, hd.sport)}
    <section class="neg"><b>${esc(S.neg.name)}</b><div class="mini3"><div><b>${wk}</b><small>حدث هذا الأسبوع</small></div><div><b>${S.neg.resists.filter(e => e.date >= w.start && e.date <= w.end).length}</b><small>قاومتَ</small></div>${prev !== null ? `<div><b>${prev}</b><small>الأسبوع الماضي</small></div>` : ''}</div>
      <div class="row gap"><button class="btn neg-btn grow" data-act="negOpen">حدث الآن</button><button class="btn resist-btn grow" data-act="resistOpen">✊ قاومتُ</button></div><small class="muted">بلا لوم: التسجيل نفسه خطوة، والمقاومة تُحسب لك.</small>${negTrendView(d)}</section>
    ${view.negPick ? negPicker(view.negPick === 'resist') : ''}
    ${challengesView(d)}`;
}
function sleepCard(d) {
  const night = d === M.todayISO() ? M.nightOf(new Date()) : d, prev = M.addDays(night, -1);
  const n = S.sleep[night] || {}, pn = S.sleep[prev] || {};
  const now = new Date(), early = now.getHours() < 12 && d === M.todayISO(), morning = early && now.getHours() >= 4;
  // صباحاً: الاستيقاظ يُكمل ليلة أمس. بعد منتصف الليل يبقى «نمت» متاحاً
  const wakeNight = early ? night : prev, wn = S.sleep[wakeNight] || {};
  const h = M.sleepHours(morning ? n : pn);
  const bedN = morning ? null : night;
  return `<section class="card sleep"><div class="row between"><b>النوم</b><small class="muted">الهدف: نوم 10:30 م · استيقاظ 5:30 ص</small></div>
    <div class="sl-row">
      <div class="sl"><button class="btn ${!morning && n.bed ? 'done' : ''}" data-act="sleepBed" ${morning ? 'disabled' : ''}>🌙 نمت</button>${!morning ? `<input type="time" id="sleepBed" data-n="${night}" value="${n.bed || ''}" aria-label="وقت النوم">` : `<small class="muted">نمت ${n.bed || '—'}</small>`}</div>
      <div class="sl"><button class="btn ${wn.wake ? 'done' : ''}" data-act="sleepWake">☀️ استيقظت</button><input type="time" id="sleepWake" data-n="${wakeNight}" value="${wn.wake || ''}" aria-label="وقت الاستيقاظ"></div>
    </div>
    <div class="mini3"><div><b>${(morning ? n.bed : n.bed) ? (M.bedOnTime(n.bed) ? '✓' : '✗') : '—'}</b><small>في الوقت ${morning ? 'أمس' : 'الليلة'}</small></div><div><b>${h === null ? '—' : M.fmt(h)}</b><small>ساعات آخر ليلة</small></div><div><b>${(() => { const st = M.sleepStats(S, M.addDays(M.todayISO(), -7), M.todayISO()); return st.avg === null ? '—' : M.fmt(st.avg); })()}</b><small>متوسط 7 ليالٍ</small></div></div>
    <small class="muted">«نمت» قبل 10:40 يعلّم عادة النوم وحده. أخطأت الوقت؟ عدّله من الخانة.</small></section>`;
}
function negTrendView(d) {
  const a = M.negWeeks(S, d, 6), tr = M.negTrend(S, d); if (a.length < 2) return '';
  const mx = Math.max(1, ...a.map(x => Math.max(x.ev, x.rs)));
  const bars = a.map(x => `<div class="nw"><span class="b"><i class="ev" style="height:${(x.ev / mx * 100).toFixed(0)}%"></i><i class="rs" style="height:${(x.rs / mx * 100).toFixed(0)}%"></i></span><small>${x.w.n}</small></div>`).join('');
  const txt = tr ? (tr.dir === 'down' ? `↘ أقل من متوسط الأسابيع السابقة (${M.fmt(tr.avg)})` : tr.dir === 'up' ? `↗ أكثر من المتوسط (${M.fmt(tr.avg)}): ما المحفز الأكثر؟` : `→ مثل المتوسط (${M.fmt(tr.avg)})`) + (tr.resistPct !== null ? ` · نسبة المقاومة ${Math.round(tr.resistPct * 100)}%` : '') : '';
  return `<div class="ntrend">${bars}</div><div class="legend"><i class="ev"></i>حدث <i class="rs"></i>قاومت</div><small class="muted">${txt}</small>`;
}
function challengesView(d) {
  const act = S.challenges.filter(c => !c.closed), old = S.challenges.filter(c => c.closed);
  const name = h => (M.CH_HABITS.find(x => x[0] === h) || [, h])[1];
  const card = c => { const p = M.chProgress(S, c, d);
    const dots = Array.from({ length: c.days }, (_, i) => `<i class="${i < p.ok ? 'on' : ''}"></i>`).join('');
    return `<div class="ch ${p.done ? 'done' : p.expired ? 'exp' : ''}"><div class="row between"><b>${name(c.habit)} · ${c.days} يوماً</b><small class="muted">المحاولة ${c.attempt || 1}</small></div>
      <small class="muted">الحد الأدنى: ${esc(c.min)}</small><div class="ch-dots d${c.days}">${dots}</div>
      <small>${p.done ? '✓ أتممت التحدي 🎉' : p.expired ? `انتهت المهلة: حققت ${p.ok} من ${c.days}، وهي محفوظة لك` : `<b>${p.ok}</b> من ${c.days} يوماً<br><span class="muted">المهلة حتى ${M.shortDate(p.end)}، واليوم الفائت لا يمحو ما سبقه</span>`}</small>
      ${p.done ? `<button class="chip" data-act="chClose" data-id="${c.id}">إلى السجل</button>` : p.expired ? `<div class="row gap"><button class="btn" data-act="chRetry" data-id="${c.id}">أعد المحاولة</button><button class="chip" data-act="chClose" data-id="${c.id}">إلى السجل</button></div>` : ''}</div>`; };
  const form = view.chForm ? `<div class="sheet-in form"><label>العادة<select id="chHab">${M.CH_HABITS.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
    <div class="seg">${[7, 14, 30].map((n, i) => `<label><input type="radio" name="chDays" value="${n}" ${i === 0 ? 'checked' : ''}><span>${n} يوماً</span></label>`).join('')}</div>
    <label>الحد الأدنى الواقعي<input id="chMin" maxlength="60" placeholder="مثال: صفحتان، أو 5 دقائق"></label>
    <div class="row gap"><button class="btn primary grow" data-act="chStart">ابدأ</button><button class="btn" data-act="chCancel">إلغاء</button></div></div>` : '';
  const hist = old.length ? `<details class="sec"><summary>سجل المحاولات (${old.length})</summary>${old.slice().reverse().map(c => { const p = M.chProgress(S, c, d); return `<div class="ln"><span>${name(c.habit)} · ${c.days} يوماً · م${c.attempt || 1}</span><small class="muted">${p.ok} من ${c.days}${p.done ? ' ✓' : ''}</small></div>`; }).join('')}</details>` : '';
  return `<section class="card"><div class="row between"><b>التحديات</b><button class="chip" data-act="chNew">${view.chForm ? 'إخفاء' : '+ تحدٍّ جديد'}</button></div>${form}
    ${act.length ? act.map(card).join('') : (view.chForm ? '' : '<p class="muted small">7 أو 14 أو 30 يوماً بحدّ أدنى صغير. اليوم الفائت لا يمحو ما سبقه.</p>')}${hist}</section>`;
}
function negPicker(resist = false) {
  const trig = [...new Set([...DEFAULT_TRIGGERS, ...S.neg.triggers])];
  if (resist) return `<div class="sheet"><b>قاومتَ ✊ ما الذي كان يدفعك؟</b><div class="chips">${trig.map(t => `<button class="chip lg" data-act="negResist" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div><button class="btn wide" data-act="negResist" data-t="">بلا تحديد</button><button class="btn wide" data-act="negClose">إلغاء</button></div>`;
  return `<div class="sheet"><b>ما الذي سبقها؟</b><div class="chips">${trig.map(t => `<button class="chip lg" data-act="negLog" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
    <div class="row gap"><input id="newTrig" placeholder="محفز جديد"><button class="btn" data-act="negNew">أضف</button></div><button class="btn wide" data-act="negClose">إلغاء</button></div>`;
}

// ———— العبادة ————
function worshipView() {
  const d = view.worshipDate || M.todayISO(), mo = M.monthNumber(d), it = worshipItems(mo), w = S.worship[d] || {};
  const p = w.p || {}, a = w.a || {}, x = w.x || {};
  const tog = (on, label, act, k) => `<button class="tg ${on ? 'on' : ''}" data-act="${act}" data-k="${k}" data-d="${d}">${label}</button>`;
  const hz = M.hifzPace(S, d);
  const remaining = JUZ_AMMA_AYAT - hz.total;
  const eta = hz.week > 0 ? Math.ceil(Math.max(0, remaining) / hz.week) : null;
  return `<div class="worship">
  <div class="row between"><b>${d === M.todayISO() ? 'اليوم · ' : ''}${M.longDate(d)}</b>${d === M.todayISO() ? '<button class="chip" data-act="worshipDay" data-d="-1">سجّل أمس</button>' : '<button class="chip" data-act="worshipDay" data-d="0">اليوم</button>'}</div>
  <details open class="sec"><summary>الصلوات</summary>${prayerHead(d)}${PRAYERS.map(pr => `<div class="pr ${PT && PT.cur === pr.id && d === M.todayISO() ? 'now' : ''}"><b>${pr.name}${PT ? ` <small class="muted"><bdi>${hhmm(PT.t[pr.id])}</bdi></small>` : ''}</b><span>${tog(p[pr.id]?.d, 'صُلّيت', 'pray', pr.id + ':d')}${tog(p[pr.id]?.f, 'أول الوقت', 'pray', pr.id + ':f')}</span></div>`).join('')}</details>
  <details open class="sec"><summary>الأذكار</summary><div class="chips">${it.adhkar.map(z => tog(a[z.id], z.name, 'dhikr', z.id)).join('')}</div>
    ${it.extra.length ? `<div class="chips">${it.extra.map(z => tog(x[z.id], z.name, 'extra', z.id)).join('')}</div>` : ''}</details>
  <details open class="sec"><summary>الحفظ</summary>
    ${(w.h || []).map((h, i) => `<div class="ln"><span>سورة ${M.surahName(h.s)} من ${h.from} إلى ${h.to}</span><button class="chip" data-act="hifzDel" data-i="${i}" data-d="${d}">حذف</button></div>`).join('')}
    <div class="row gap wrap"><select id="hS">${SURAHS.map(s => `<option value="${s[0]}" ${(view.lastSurah || 78) == s[0] ? 'selected' : ''}>${s[1]} (${s[2]})</option>`).join('')}</select>
    <input id="hF" type="number" min="1" placeholder="من" class="num"><input id="hT" type="number" min="1" placeholder="إلى" class="num"><button class="btn" data-act="hifzAdd" data-d="${d}">سجّل</button></div>
    ${hifzGrid()}
    <div class="mini3"><div><b>${hz.week}</b><small>آية في 7 أيام</small></div><div><b>${hz.total}</b><small>آية محفوظة</small></div>${eta ? `<div><b>${eta}</b><small>أسبوعاً لجزء عمّ</small></div>` : ''}</div></details>
  ${it.ramadan ? `<details open class="sec"><summary>رمضان</summary><div class="chips">${tog(w.fast, 'صائم', 'fast', 'fast')}</div>
    <label class="row gap">ختمة التلاوة: أجزاء اليوم <input id="khatma" type="number" min="0" step="0.5" class="num" value="${w.k || ''}" data-d="${d}"></label>
    <small class="muted">مجموع الختمة: ${M.fmt(Object.values(S.worship).reduce((s2, v) => s2 + (+v.k || 0), 0))} من 30 جزءاً</small></details>` : ''}
  <details class="sec calm"><summary>السجل الهادئ</summary><p class="small muted">للتأمل لا للمحاسبة: أرقام فقط، بلا نقاط، ولا شيء منها يدخل المدينة.</p>
    <table class="calm-t"><thead><tr><th>الأسبوع</th><th>الخمس كاملة</th><th>أول الوقت</th><th>الأذكار</th><th>آيات</th></tr></thead><tbody>
    ${M.worshipHistory(S, M.todayISO(), 8).map(r => `<tr><td>${r.w.n}</td><td>${r.five} من ${r.days}</td><td>${r.first === null ? '—' : r.first + '%'}</td><td>${r.adh} من ${r.days}</td><td>${r.ay}</td></tr>`).join('')}</tbody></table></details>
  </div>`;
}

// ———— السبت ————
function summaryText() {
  const d = M.todayISO(), w = M.reviewWeek(d), tgt = M.weekTarget(S, w), dn = M.sumCaps(M.capsIn(S, w.start, w.end));
  const late = M.weekTasks(S, w.n).filter(t => t.done < t.planned).map(t => `${t.name.split(':')[0].split('(')[0].trim()} (${M.fmt(t.planned - t.done)})`);
  const days = M.daysBetween(w.start, w.end > d ? d : w.end);
  const hc = id => days.filter(x => S.habits[x]?.[id]).length;
  const ev = S.neg.events.filter(e => e.date >= w.start && e.date <= w.end);
  const cnt = {}; ev.forEach(e => cnt[e.trigger] = (cnt[e.trigger] || 0) + 1);
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
  const five = days.filter(x => PRAYERS.every(p => S.worship[x]?.p?.[p.id]?.d)).length;
  let fN = 0, fD = 0; days.forEach(x => PRAYERS.forEach(p => { const v = S.worship[x]?.p?.[p.id]; if (v?.d) { fD++; if (v.f) fN++; } }));
  const ayat = days.reduce((s2, x) => s2 + (S.worship[x]?.h || []).reduce((a, h) => a + h.to - h.from + 1, 0), 0);
  const ml = M.monthLate(S, d);
  const res = M.sumCaps(M.capsIn(S, w.start, w.end).filter(c => c.reserve));
  return [
    `ملخص السبت · ${w.label || 'الأسبوع ' + w.n} (${M.shortDate(w.start)} – ${M.shortDate(w.end)})`,
    `الكبسولات: منجز ${M.fmt(dn)} من ${tgt}${S.weekModes[w.n] === 'duty' ? ' (أسبوع مناوبة)' : ''}`,
    `المتأخر: ${late.length ? late.join('، ') : 'لا شيء'}`,
    ml ? `${ml.m.name}: التأخر ${Math.round(ml.late * 100)}%${ml.late > 0.2 ? ' ⚠ فوق 20%' : ''}` : '',
    (() => { const st = M.sleepStats(S, w.start, w.end); return st.nights ? `النوم: في الوقت ${st.onTime} من ${st.nights}${st.avg !== null ? ` · متوسط ${M.fmt(st.avg)} ساعات` : ''}` : ''; })(),
    (() => { if (!S.audit || !(S.audit.logs || []).length) return ''; const r = M.auditReport(S); return `تدقيق الوقت: ضائع ${hm(Math.round(r.wastePerDay))} في اليوم · وقت حر ≈ ${hm(Math.round(r.freePerDay))} (تقدير)`; })(),
    `العادات: النوم ${hc('sleep')} من ${days.length} · القراءة ${hc('read')} من ${days.length} · الإنجليزية ${hc('english')} من ${days.length} · الرياضة ${hc('sport')} من ${habitTargets(w.n).sport}`,
    `${S.neg.name}: ${ev.length} مرات${top ? ` · أكثر محفز: ${top[0]} (${top[1]})` : ''} · قاومتُ ${(S.neg.resists || []).filter(e => e.date >= w.start && e.date <= w.end).length}`,
    (() => { const a = (S.achievements || []).filter(x => x.date >= w.start && x.date <= w.end); return a.length ? `الإنجازات: ${a.map(x => x.title).join('، ')}` : ''; })(),
    `العبادة: الخمس كاملة ${five} من ${days.length} · أول الوقت ${fD ? Math.round(fN / fD * 100) : 0}% · الحفظ ${ayat} آية`,
    `الاحتياط: ${M.fmt(res)} هذا الأسبوع (بقي ${M.fmt(M.reserveLeft(S))}) · المرحّل: ${S.tasks.filter(t => t.carried && !t.deleted).length}`,
  ].filter(Boolean).join('\n');
}
function ydayChip() {
  return `<button class="chip yday ${view.yday ? 'sel' : ''}" data-act="yday">${view.yday ? '✓ الكبسولة التالية تُسجَّل لأمس' : 'نسيت كبسولة أمس؟ المس هنا ثم +1'}</button>`;
}
function saturdayView() {
  const w = M.reviewWeek(), nw = WEEKS.find(x => x.n === w.n + 1);
  const copied = S.copiedWeeks.includes(w.n), backed = S.backupWeeks.includes(w.n), distd = nw && S.dist[nw.n] && Object.keys(S.dist[nw.n]).length;
  return `<section class="card"><h3 class="step"><span class="n ${copied ? 'ok' : ''}">${copied ? '✓' : 1}</span>الملخص</h3><pre id="sum">${esc(summaryText())}</pre><button class="btn primary wide" data-act="copySum">انسخ الملخص</button></section>
  <section class="card"><h3 class="step"><span class="n ${backed ? 'ok' : ''}">${backed ? '✓' : 2}</span>النسخة المشفّرة</h3><small class="muted">آخر نسخة: ${S.lastBackup ? M.longDate(S.lastBackup.slice(0, 10)) : 'لا شيء بعد'} · مشفّرة برمز الفتح</small><button class="btn green wide" data-act="backup">أنشئ النسخة وشاركها</button></section>
  <section class="card"><h3 class="step"><span class="n ${distd ? 'ok' : ''}">${distd ? '✓' : 3}</span>الأسبوع القادم</h3>${nw ? satMove(nw) + distView(nw) : '<p class="muted">لا أسبوع بعد هذا.</p>'}</section>
  <section class="card"><h3 class="step"><span class="n">📷</span>تقرير الأسبوع صورة</h3><small class="muted">مدينتك وأرقام الأسبوع في صورة واحدة تحفظها أو تشاركها. لا شيء يغادر هاتفك إلا إن شاركته.</small>
    <div id="repBox">${reportURL ? `<img src="${reportURL}" class="rep-img" alt="تقرير الأسبوع">` : ''}</div>
    <div class="row gap">${reportURL ? '<button class="btn green grow" data-act="repShare">شارك أو احفظ الصورة</button>' : ''}<button class="btn grow" data-act="repMake">${reportURL ? 'أعد التجهيز' : 'جهّز الصورة'}</button></div></section>`;
}
const openBefore = n => M.liveTasks(S).filter(t => t.week < n && t.done < t.planned && !t.closed && !t.extra);
function satMove(nw) {
  const list = openBefore(nw.n); if (!list.length) return '';
  return `<div class="past"><div class="row between"><b>لم تكتمل · ${list.length}</b><button class="chip" data-act="satMoveAll" data-w="${nw.n}">انقلها كلها إلى الأسبوع ${nw.n}</button></div>
    <small class="muted">${list.map(t => esc(t.name.split(':')[0].split('(')[0].trim()) + ` (${M.fmt(t.planned - t.done)})`).join('، ')}</small></div>`;
}
function distView(w) {
  const ts = M.weekTasks(S, w.n), days = M.daysBetween(w.start, w.end), dist = S.dist[w.n] || {};
  const used = id => days.reduce((a, d) => a + (dist[d] || []).filter(x => x.taskId === id).reduce((b, x) => b + x.caps, 0), 0);
  return `<small class="muted">${w.label || 'الأسبوع ' + w.n} · ${M.weekTarget(S, w)} كبسولة · المس مهمة ثم يوماً</small>
   <div class="chips">${ts.map(t => { const u = used(t.id); return `<button class="chip ${view.pick === t.id ? 'sel' : ''} ${u >= t.planned ? 'full' : ''}" data-act="pick" data-id="${t.id}">${esc(t.name.split(':')[0].split('(')[0].trim())} ${u}/${t.planned}</button>`; }).join('')}</div>
   ${days.map(d => { const list = dist[d] || []; const tot = list.reduce((a, x) => a + x.caps, 0);
     return `<div class="day" data-act="putDay" data-d="${d}" data-w="${w.n}"><div class="row between"><b>${M.dayName(d)} ${M.parse(d).getDate()}</b><small>${tot}</small></div>${list.map((x, i) => `<button class="chip sm" data-act="unput" data-d="${d}" data-w="${w.n}" data-i="${i}">${esc((S.tasks.find(t => t.id === x.taskId)?.name || '').split(':')[0].split('(')[0].trim())} ×${x.caps} ✕</button>`).join('')}</div>`; }).join('')}
   <div class="row gap"><button class="btn grow" data-act="autoDist" data-w="${w.n}">وزّع تلقائياً</button><button class="btn grow" data-act="clearDist" data-w="${w.n}">امسح التوزيع</button></div>`;
}
function autoDistribute(n) {
  const w = WEEKS.find(x => x.n === n), days = M.daysBetween(w.start, w.end).filter(d => M.dayPlan({ ...S, dist: {} }, d) > 0);
  const quota = Object.fromEntries(days.map(d => [d, Math.round(M.dayPlan({ ...S, dist: {} }, d))]));
  const dist = {}; let di = 0;
  for (const t of M.weekTasks(S, n)) {
    let left = Math.ceil(t.planned - t.done);
    while (left > 0 && di < days.length) {
      const d = days[di]; const used = (dist[d] || []).reduce((a, x) => a + x.caps, 0); const room = quota[d] - used;
      if (room <= 0) { di++; continue; }
      const take = Math.min(room, left); (dist[d] = dist[d] || []).push({ taskId: t.id, caps: take }); left -= take;
    }
    if (left > 0) { const d = days[days.length - 1]; (dist[d] = dist[d] || []).push({ taskId: t.id, caps: left }); }
  }
  S.dist[n] = dist;
}

// البوابات الثلاث في السور، والأرض المغلقة في الضباب
function gateInfo() {
  const g = M.gateStats(S);
  const dev = Math.min(g.sleep, g.read, g.english), wor = g.days ? g.five / g.days : 0;
  const col = v => v >= 0.8 ? '#16a34a' : v > 0 ? '#d97706' : '#4b5563';
  return [
    { name: 'بوابة المال', col: '#4b5563', t: 'بوابة المال: قرار نوع العمل في الأسبوع 9. الأرقام في جدول الأرقام، لا هنا.' },
    { name: 'بوابة التطور', col: col(dev), t: `بوابة التطور: أضعف عادة ${Math.round(dev * 100)}% من 80%${g.trial ? ' (تجربة حتى 3 جانفي)' : ''}.` },
    { name: 'بوابة العبادة', col: col(wor), t: `بوابة العبادة: الخمس كاملة في ${g.five} من ${g.days} يوماً.` },
  ];
}
const FOG = [
  'أرض الشركة الأولى 🔒 تُفتح في العصر 1 بأول دخل حقيقي، لا بالنقاط.',
  'أرض المكتب 🔒 تُفتح بأول موظف يعمل معك.',
  'بيت الأسرة 🔒 يُفتح بعلامة ما قبل الزواج.',
  'أرض المعالم العظيمة 🔒 كل إنجاز كبير في حياتك يصير معلماً هنا.',
];

// ———— المقر من الداخل: الشعار واللقب والرؤية وقاعة الأوسمة ————
const RANKS = ['مؤسس', 'بنّاء', 'حارس', 'قائد', 'أمير', 'سيّد'];
const titleOf = () => `${RANKS[Math.min(RANKS.length - 1, Math.max(0, S.hq - 2))]} ${ERAS[S.era].name}`;
function emblem() {
  const sym = [
    '<path d="M-14,10 L0,-12 L14,10 Z" fill="#fde68a"/><path d="M-4,10 L0,2 L4,10 Z" fill="#7c2d12"/>',
    '<rect x="-10" y="-10" width="20" height="20" fill="#fde68a"/><path d="M-10,-10 v-5 h5 v5 M-2,-10 v-5 h4 v5 M5,-10 v-5 h5 v5" fill="#fde68a"/>',
    '<path d="M-14,10 V-4 L-7,-12 L0,-4 L7,-12 L14,-4 V10 Z" fill="#fde68a"/>',
    '<path d="M-14,8 L-10,-10 L-4,0 L0,-14 L4,0 L10,-10 L14,8 Z" fill="#fde68a"/>',
    '<circle r="12" fill="#fde68a"/><path d="M-12,0 h24 M0,-12 v24 M-8,-8 l16,16 M8,-8 l-16,16" stroke="#7c2d12" stroke-width="1.5"/>',
  ][S.era] || '';
  const rings = Math.min(4, S.hq - 1);
  return `<svg viewBox="-40 -44 80 88" class="emblem"><path d="M0,-40 L34,-28 V4 C34,24 18,36 0,42 C-18,36 -34,24 -34,4 V-28 Z" fill="#14213d" stroke="#d4a72c" stroke-width="3"/>
    ${Array.from({ length: rings }, (_, i) => `<circle cy="-30" cx="${(i - (rings - 1) / 2) * 9}" r="2.6" fill="#d4a72c"/>`).join('')}<g transform="translate(0,6)">${sym}</g></svg>`;
}
function hqInside() {
  const got = M.badges(S).filter(b => b.ok);
  return `<section class="card center hq-id">${emblem()}<h2 class="title">${titleOf()}</h2><small class="muted">الشعار يتغيّر مع كل عصر، والنجوم مع مستوى المقر</small></section>
  <section class="card form"><b>رؤيتي</b><small class="muted" style="display:block">بكلماتك، تراها كلما دخلت المقر. محفوظة مشفّرة عندك.</small>
    <textarea id="vision" rows="4" placeholder="أين أريد أن أكون بعد عشر سنوات؟">${esc(S.vision || '')}</textarea><button class="btn" data-act="saveVision">احفظ الرؤية</button></section>
  <section class="card"><b>قاعة الأوسمة</b> <small class="muted">· ${got.length} من ${M.badges(S).length}</small>
    ${got.length ? `<div class="badges">${got.map(b => `<div class="bdg ok"><span>${b.ic}</span><b>${b.name}</b></div>`).join('')}</div>` : '<p class="muted">أول وسام يأتي مع أول كبسولة.</p>'}</section>`;
}

// ———— مواقيت الصلاة ————
let PT = null;
function cityFor(d) { const pr = S.prayer || {}; const id = pr.next && pr.next.city && d >= pr.next.from ? pr.next.city : pr.city; return CITIES.find(c => c.id === id) || null; }
function prayerHead(d) {
  const c = cityFor(d); PT = null;
  if (!c) return `<p class="small muted">اختر مدينتك في الإعدادات ⚙ لترى المواقيت. <button class="chip" data-act="open" data-s="settings">اختر</button></p>`;
  const t = prayerTimes(d, c.lat, c.lng, c.method), now = new Date(), ids = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  let cur = null; for (const id of ids) if (now >= t[id]) cur = id; if (cur === 'fajr' && now >= t.sunrise) cur = null;
  const nxt = ids.find(id => t[id] > now); PT = { t, cur };
  let line = '';
  if (d === M.todayISO() && nxt) { const m = Math.round((t[nxt] - now) / 60000); line = ` · القادمة ${PRAYERS.find(p => p.id === nxt).name} بعد ${Math.floor(m / 60) ? Math.floor(m / 60) + ' س ' : ''}${m % 60} د`; }
  return `<p class="small muted">${c.name} · الشروق <bdi>${hhmm(t.sunrise)}</bdi>${line}</p>`;
}

// ———— صوت هادئ للكبسولة: مطر مولَّد في الهاتف، بلا ملفات ولا إنترنت ————
let AC = null, rainNode = null;
function rainOn() {
  try {
    if (rainNode) return; AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume();
    const len = AC.sampleRate * 3, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2 + w * 0.04; }
    const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
    const g = AC.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.5, AC.currentTime + 1.5);
    src.connect(f).connect(g).connect(AC.destination); src.start(); rainNode = { src, g };
  } catch { rainNode = null; }
}
function rainOff() { if (!rainNode) return; try { const { src, g } = rainNode; g.gain.linearRampToValueAtTime(0, AC.currentTime + 0.6); setTimeout(() => src.stop(), 700); } catch {} rainNode = null; }
function syncRain() { const tm = S && S.timer; const want = S && S.sound === 'rain' && view.screen === 'capsule' && tm && tm.phase === 'focus' && !tm.pausedAt; if (want) rainOn(); else rainOff(); }

// ———— تقرير الأسبوع صورة ————
let reportURL = null, reportBlob = null;
async function makeReport() {
  const w = M.reviewWeek(), W = 1080, H = 1500, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d'); x.direction = 'rtl'; x.textAlign = 'right';
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#14213d'); g.addColorStop(1, '#1e3a5f'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const F = (sz, wt = 700) => `${wt} ${sz}px "Segoe UI", Tahoma, "Noto Sans Arabic", Arial, sans-serif`;
  x.fillStyle = '#fde68a'; x.font = F(58); x.fillText('الإمبراطورية', W - 60, 100);
  x.fillStyle = '#fff'; x.font = F(40, 400); x.fillText(`${w.label || 'الأسبوع ' + w.n} · ${M.longDate(w.start)} – ${M.longDate(w.end)}`, W - 60, 160);
  x.fillStyle = '#cbd5e1'; x.font = F(34, 400); x.fillText(`${titleOf()} · المقر ${S.hq}`, W - 60, 210);
  const svg = city(S, BNAME, 12, gateInfo().map(q => q.col)).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="790" ').replace(/<animateMotion[^>]*\/>/g, '')
    .replace('</svg>', '<style>.lbl{font:10px Tahoma,sans-serif;fill:#1f2937;paint-order:stroke;stroke:#fffbeb;stroke-width:3px}.smoke circle{fill:#cbd5e1;opacity:.5}</style></svg>');
  const img = new Image(); const u = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = u; });
  x.save(); x.beginPath(); x.roundRect ? x.roundRect(40, 250, 1000, 790, 28) : x.rect(40, 250, 1000, 790); x.clip(); x.drawImage(img, 40, 250, 1000, 790); x.restore(); URL.revokeObjectURL(u);
  const dn = M.sumCaps(M.capsIn(S, w.start, w.end)), tg = M.weekTarget(S, w), k = M.streak(S), gs = M.gateStats(S), bd = M.badges(S).filter(b => b.ok).length;
  const rows = [['الكبسولات', `${M.fmt(dn)} من ${tg}`], ['السلسلة', `${k.cur} أيام · الأفضل ${k.best}`], ['النوم · القراءة · الإنجليزية', `${Math.round(gs.sleep * 100)}% · ${Math.round(gs.read * 100)}% · ${Math.round(gs.english * 100)}%`], ['الأوسمة', `${bd} من ${M.badges(S).length}`]];
  rows.forEach(([a, b], i) => { const y = 1110 + i * 82; x.fillStyle = '#ffffff14'; x.fillRect(40, y - 52, 1000, 70);
    x.textAlign = 'right'; x.fillStyle = '#cbd5e1'; x.font = F(36, 400); x.fillText(a, W - 70, y);
    x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = F(40); x.direction = 'rtl'; x.fillText(b, 70, y); x.textAlign = 'right'; });
  const pct = tg ? Math.min(1, dn / tg) : 0; x.fillStyle = '#ffffff22'; x.fillRect(40, 1440, 1000, 18); x.fillStyle = '#4ade80'; x.fillRect(1040 - 1000 * pct, 1440, 1000 * pct, 18);
  reportBlob = await new Promise(r => cv.toBlob(r, 'image/png'));
  if (reportURL) URL.revokeObjectURL(reportURL); reportURL = URL.createObjectURL(reportBlob);
}
async function shareReport() {
  if (!reportBlob) return;
  const file = new File([reportBlob], `empire-week-${M.reviewWeek().n}.png`, { type: 'image/png' });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = reportURL; a.download = file.name; a.click(); toast('نُزّلت الصورة');
}

// ———— المعالم العظيمة: إنجازات الحياة الكبرى تصير معالم في المدينة ————
const WONDER_IDEAS = ['أول دخل حقيقي من عملي الخاص', 'أول عميل يدفع', 'إكمال حفظ جزء عمّ', 'ختم المرحلة 0 كاملة', 'صندوق الطوارئ مكتمل', 'الزواج'];
function wondersView() {
  const ws = S.wonders || [];
  return `<section class="card center"><div class="gift-big">🏛</div><h2>المعالم العظيمة</h2><p class="muted">ليست نقاطاً: كل معلم إنجاز حقيقي في حياتك، تسجّله بيدك حين يحدث، فيقوم في المدينة مسلّةً ذهبية لا تزول.</p></section>
  <section class="card"><b>معالمك</b>${ws.length ? `<ul class="day-log">${ws.map((w, i) => `<li>🏛 <b>${esc(w.name)}</b> · <bdi>${M.longDate(w.date)}</bdi> <button class="chip" data-act="wonderDel" data-i="${i}">حذف</button></li>`).join('')}</ul>` : '<p class="muted">لا معالم بعد. أولها قريب.</p>'}</section>
  <section class="card form"><b>سجّل معلماً تحقّق</b><div class="chips">${WONDER_IDEAS.filter(n => !ws.some(w => w.name === n)).map(n => `<button class="chip" data-act="wonderPick" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div>
    <label>أو اكتب اسمه<input id="wName" maxlength="60" placeholder="مثلاً: أول مقابلة ناجحة"></label><label>تاريخه<input id="wDate" type="date" value="${M.todayISO()}"></label>
    <button class="btn gold wide" data-act="wonderAdd">ابنِ المعلم 🏛</button><small class="muted">سجّل فقط ما تحقّق فعلاً.</small></section>`;
}

// ———— صندوق الأسبوع ————
function boxView() {
  const n = M.boxesReady(S)[0]; if (!n) { view.screen = null; return homeView(); }
  const ch = M.boxChoices(S, DECOR);
  return `<section class="card center"><div class="gift-big">🎁</div><h2>صندوق الأسبوع ${n}</h2><p class="muted">أكملت هدف الأسبوع. اختر زينة واحدة تُضاف إلى مدينتك.</p>
    ${ch.length ? `<div class="decor-pick">${ch.map(([id, name]) => `<button class="decor-opt" data-act="pickDecor" data-id="${id}" data-w="${n}">${decorPreview(id)}<b>${name}</b></button>`).join('')}</div>`
      : `<p>اكتملت كل الزينة 👑</p><button class="btn primary" data-act="pickDecor" data-id="" data-w="${n}">حسناً</button>`}</section>`;
}

// ———— يومي ————
function dayView() {
  const d = M.todayISO(), { plan, items } = M.dayList(S, d), done = M.sumCaps(M.capsIn(S, d, d));
  const rows = items.map((it, i) => {
    const n = Math.max(it.planned, Math.ceil(it.done));
    const slots = Array.from({ length: n }, (_, k) => `<i class="${k + 1 <= it.done ? 'd' : k + 0.5 <= it.done ? 'h' : ''}"></i>`).join('');
    const full = it.planned && it.done >= it.planned;
    return `<li class="day-row ${full ? 'full' : ''}"><div class="day-ord"><button class="icon sm" data-act="dayMove" data-id="${it.task.id}" data-k="-1" ${i ? '' : 'disabled'} aria-label="أعلى">▲</button><button class="icon sm" data-act="dayMove" data-id="${it.task.id}" data-k="1" ${i < items.length - 1 ? '' : 'disabled'} aria-label="أسفل">▼</button></div>
      <div class="grow"><b>${esc(it.task.name)}</b><small class="muted">${BNAME[it.task.building] || ''} · ${M.fmt(it.done)} من ${it.planned || '—'} اليوم</small><div class="quota">${slots}</div></div>
      ${full ? '<span class="ok">✓</span>' : `<button class="btn primary" data-act="startCap" data-id="${it.task.id}">▶</button>`}</li>`;
  }).join('');
  const log = M.capsIn(S, d, d).slice().reverse().map(c => `<li><bdi>${new Date(c.ts).toTimeString().slice(0, 5)}</bdi> · ${esc(S.tasks.find(t => t.id === c.taskId)?.name || '—')} · <b>${M.fmt(c.value)}</b></li>`).join('');
  return `<section class="card"><b>يومي · ${M.longDate(d)}</b><div class="bar-p"><i style="width:${plan ? Math.min(100, done / plan * 100) : 0}%"></i></div><small class="muted">${M.fmt(done)} من ${plan} كبسولات اليوم</small></section>
  <section class="card"><b>كبسولات اليوم بالترتيب</b>${items.length ? `<ol class="day-list">${rows}</ol>` : '<p class="muted">لا حصة اليوم. استرح، أو ابدأ من شاشة المهام.</p>'}</section>
  <section class="card"><b>سجل اليوم</b>${log ? `<ul class="day-log">${log}</ul>` : '<p class="muted">لا كبسولات بعد.</p>'}</section>`;
}

// ———— الإعدادات ————
function settingsView() {
  const w = M.currentWeek(), d = M.todayISO();
  return `<section class="card form"><b>الأسبوع ${w.n}</b>
    <label class="check"><input type="checkbox" id="dutyWeek" ${S.weekModes[w.n] === 'duty' ? 'checked' : ''}> أسبوع مناوبة (10 كبسولات)</label>
    ${S.weekModes[w.n] === 'duty' ? `<p class="small muted">النقص يُعوَّض: 6 من الاحتياط على 3 أسابيع + 6 ترحيل. أول المهام القابلة للترحيل: ${M.liveTasks(S).filter(t => t.carry && t.done < t.planned).slice(0, 2).map(t => esc(t.name)).join('، ') || 'لا شيء'}</p>` : ''}
    <b class="mt">اليوم ${M.longDate(d)}</b>
    <div class="chips">${[['', 'عادي'], ['sick', 'مرض'], ['holiday', 'عطلة']].map(([k, n]) => `<button class="chip ${(S.dayModes[d] || '') === k ? 'sel' : ''}" data-act="dayMode" data-k="${k}">${n}</button>`).join('')}</div></section>
  ${S.tasks.length ? '' : '<section class="card form"><b>ملف الخطة</b><button class="btn primary wide" data-act="importPlan">اختر ملف الخطة</button></section>'}
  <section class="card form"><b>مواقيت الصلاة</b>
    <label>مدينتك الآن<select id="prCity"><option value="">اختر</option>${CITIES.map(c => `<option value="${c.id}" ${(S.prayer || {}).city === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}</select></label>
    <label>ثم من تاريخ<input id="prFrom" type="date" value="${(S.prayer || {}).next?.from || '2026-12-23'}"></label>
    <label>المدينة الثانية<select id="prNext"><option value="">لا شيء</option>${CITIES.map(c => `<option value="${c.id}" ${(S.prayer || {}).next?.city === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}</select></label>
    <button class="btn" data-act="savePrayer">احفظ المدينة</button>
    <small class="muted">الحساب في هاتفك بلا إنترنت، وقد يختلف دقيقة أو دقيقتين عن أذان مسجدك. أمريكا: طريقة ISNA. الجزائر: طريقة الوزارة.</small></section>
  <section class="card form"><b>المظهر</b><div class="chips">${[['auto', 'تلقائي (ليلي من 7 مساءً)'], ['light', 'فاتح'], ['dark', 'داكن']].map(([k, n]) => `<button class="chip ${(S.theme || 'auto') === k ? 'sel' : ''}" data-act="theme" data-k="${k}">${n}</button>`).join('')}</div></section>
  <section class="card form"><b>العادة السلبية</b><label>اسمها (يظهر لك وحدك)<input id="negName" value="${esc(S.neg.name)}"></label></section>
  <section class="card form"><b>النسخ والاسترجاع</b><button class="btn green wide" data-act="backup">أنشئ نسخة مشفّرة وشاركها</button>
    <button class="btn wide" data-act="restore">استرجع من نسخة</button><small class="muted">الاسترجاع يستبدل كل البيانات الحالية بالنسخة.</small></section>
  <section class="card form"><b>الأمان</b><button class="btn wide" data-act="lock">اقفل الآن</button><small class="muted">يُقفل وحده بعد 15 دقيقة بلا استعمال.</small></section>
  <p class="muted small center">الإمبراطورية · الإصدار 1.4 · بياناتك مشفّرة في هذا الجهاز فقط</p>`;
}

// ———— النسخ والاسترجاع ————
async function doBackup() {
  if (dirty || !lastBox) await saveNow(); const box = lastBox;
  const name = `empire-backup-${M.todayISO()}.json`;
  const file = new File([JSON.stringify(box)], name, { type: 'application/json' });
  const w = M.reviewWeek();
  const mark = () => { S.lastBackup = new Date().toISOString(); if (!S.backupWeeks.includes(w.n)) { S.backupWeeks.push(w.n); M.addResource(S, 'wall', 1); } save(); render(); };
  // Android/Chrome لا يشارك ملفات .json: نشارك النسخة نفسها ملفاً نصياً .txt، والاسترجاع يقبل الاثنين
  const txt = new File([JSON.stringify(box)], name.replace(/\.json$/, '.txt'), { type: 'text/plain' });
  let why = navigator.share ? (navigator.canShare ? '' : 'nocan') : 'noshare';
  try {
    for (const f of [file, txt]) { const ok = navigator.canShare && navigator.canShare({ files: [f] }); why += (f === file ? 'j' : 't') + (ok ? 1 : 0);
      if (ok) { await navigator.share({ files: [f], title: 'نسخة الإمبراطورية' }); mark(); toast('شُوركت النسخة'); return; } }
  } catch (e) { if (e.name === 'AbortError') return; why += '-' + e.name; }
  // المتصفح لم يفتح المشاركة: ننزّل الملف ونقول أين هو وكيف يُرسل
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); mark();
  toast(`نُزّلت النسخة في التنزيلات (Downloads). أرسلها إلى بريدك من Gmail: إرفاق ملف ← التنزيلات. [${why}]`, 9000);
}
function restoreFlow() {
  const inp = document.createElement('input'); inp.type = 'file'; 
  inp.onchange = async () => {
    let box; try { box = JSON.parse(await inp.files[0].text()); if (box.app !== 'empire') throw 0; } catch { toast('الملف ليس نسخة من الإمبراطورية'); return; }
    pinPad('استرجاع النسخة', 'اكتب رمز هذه النسخة', async p => {
      try { const k = await C.deriveKey(p, box.salt); const st = await C.decryptJSON(k, box); await DB.put('box', box); KEY = k; SALT = box.salt; lastBox = box; S = M.migrate(st); lastActive = Date.now(); view = { ...view, tab: 'stats', screen: null }; start(); toast('استُرجعت النسخة: ' + M.fmt(M.sumCaps(S.caps)) + ' كبسولة'); }
      catch { err('الرمز غير صحيح لهذه النسخة'); }
    });
  };
  inp.click();
}

// ———— الأحداث ————
// تراجع: كل نقرة تغيّر البيانات يمكن التراجع عنها خلال 6 ثوانٍ
const NO_UNDO = new Set(['tab', 'back', 'open', 'bigcity', 'building', 'region', 'startCap', 'capPause', 'capStop', 'capNext', 'capDone', 'chart', 'backup', 'restore', 'lock', 'theme', 'habitDay', 'worshipDay', 'tasksTab', 'taskOpen', 'taskNew', 'importPlan', 'copySum', 'negOpen', 'negClose', 'moment', 'fog', 'gate', 'repMake', 'repShare', 'sound', 'wonderPick', 'capGo', 'undo', 'tlWeek', 'achNew', 'achPhoto', 'achPhotoDel', 'resistOpen', 'chNew', 'chCancel', 'statsTab', 'auditOpen', 'auditType', 'auditSub', 'auditBack', 'auditClose', 'yday']);
let undoT = null;
function offerUndo(snap) {
  let u = $('#undo'); if (!u) { u = document.createElement('div'); u.id = 'undo'; document.body.appendChild(u); }
  u.innerHTML = '<span>سُجّل</span><button type="button">↶ تراجع</button>'; u.classList.add('on');
  u.querySelector('button').onclick = () => { S = JSON.parse(snap); save(); u.classList.remove('on'); clearTimeout(undoT); render(); toast('تراجعتُ عن آخر خطوة'); };
  clearTimeout(undoT); undoT = setTimeout(() => u.classList.remove('on'), 6000);
}
async function onClick(e) {
  const el = e.target.closest('[data-act]'); if (!el || !S) return;
  if (!touch()) return;
  const a = el.dataset.act, id = el.dataset.id;
  const before = NO_UNDO.has(a) ? null : JSON.stringify(S);
  switch (a) {
    case 'importPlan': pickPlan(render); return;
    case 'tab': view.tab = id; view.screen = null; view.negPick = false; break;
    case 'back': view.screen = null; break;
    case 'open': view.screen = el.dataset.s; break;
    case 'bigcity': view.bigCity = !view.bigCity; break;
    case 'building': view.screen = 'building'; view.arg = id; if (id === 'mosque') { view.screen = null; view.tab = 'worship'; } break;
    case 'region': { const i = +id; const inf = $('#regionInfo'); if (inf) inf.textContent = `العصر ${i}: ${ERAS[i].name} (${ERAS[i].phase}) · ${i <= S.era ? 'مفتوح' : 'يُفتح بالانتقال إلى ' + ERAS[i].phase}`; return; }
    case 'startCap': startCapsule(id); return;
    case 'dayMove': { const d = M.todayISO(), ids = M.dayList(S, d).items.map(i => i.task.id), i = ids.indexOf(id), j = i + +el.dataset.k;
      if (i < 0 || j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; S.dayOrder = S.dayOrder || {}; S.dayOrder[d] = ids; save(); break; }
    case 'theme': S.theme = el.dataset.k; save(); break;
    case 'moment': S.moments = S.moments || {}; S.moments[el.dataset.k] = 1; save(); break;
    case 'pickDecor': { S.boxes = S.boxes || []; S.decor = S.decor || []; S.boxes.push(+el.dataset.w); if (id) S.decor.push({ id, week: +el.dataset.w }); save(); view.screen = null; view.tab = 'home';
      if (id) { toast('أُضيفت ' + (DECOR.find(x => x[0] === id) || [, ''])[1] + ' إلى مدينتك'); celebrate(true); } break; }
    case 'saveVision': S.vision = $('#vision').value.trim(); save(); toast('حُفظت رؤيتك'); break;
    case 'fog': if (+id === 3) { view.screen = 'wonders'; break; } toast(FOG[+id], 5000); return;
    case 'gate': toast(gateInfo()[+id].t, 5000); return;
    case 'repMake': try { el.disabled = true; await makeReport(); } catch (e) { toast('تعذّر تجهيز الصورة'); } break;
    case 'repShare': shareReport(); return;
    case 'sound': S.sound = S.sound === 'rain' ? 'off' : 'rain'; save(); break;
    case 'savePrayer': S.prayer = { city: $('#prCity').value, next: $('#prNext').value ? { city: $('#prNext').value, from: $('#prFrom').value || '2026-12-23' } : null }; save(); toast('حُفظت المدينة'); break;
    case 'wonderPick': $('#wName').value = el.dataset.n; return;
    case 'wonderAdd': { const n = $('#wName').value.trim(); if (!n) { toast('اكتب اسم المعلم أو اختر واحداً'); return; }
      S.wonders = S.wonders || []; S.wonders.push({ name: n, date: $('#wDate').value || M.todayISO() }); save(); toast('قام معلم جديد في مدينتك 🏛'); celebrate(true); break; }
    case 'wonderDel': if (!confirmInline(el, 'اضغط مرة أخرى للحذف')) return; S.wonders.splice(+el.dataset.i, 1); save(); break;
    case 'capGo': S.timer = { ...S.timer, goal: ($('#capGoal')?.value || '').trim(), start: Date.now(), pausedTotal: 0, pausedAt: null, phase: 'focus' }; save(); break;
    case 'yday': view.yday = !view.yday; break;
    case 'plus': { const yd = view.yday ? M.addDays(M.todayISO(), -1) : null; view.yday = false;
      const bon = M.logCapsule(S, id, 1, 'plus', false, yd ? { date: yd } : null); save(); if (yd) { toast(`+1 سُجّلت لأمس (${M.shortDate(yd)})`); break; } const bb = S.tasks.find(t => t.id === id)?.building; toast(`+${bon ? 2 : 1} ${BYID[bb]?.res || ''} ← ${BNAME[bb] || ''}${bon ? ' · ×2 بعد الحصة 🔥' : ''}`); break; }
    case 'capPause': { const tm = S.timer; if (tm.pausedAt) { tm.pausedTotal += Date.now() - tm.pausedAt; tm.pausedAt = null; } else tm.pausedAt = Date.now(); save(); break; }
    case 'capStop': S.timer.pausedAt = S.timer.pausedAt || Date.now(); S.timer.phase = 'ask'; save(); break;
    case 'capEnd': { const v = +el.dataset.v, rsv = $('#fromReserve')?.checked; const t = S.tasks.find(x => x.id === S.timer.taskId);
      const meta = { goal: S.timer.goal || '', outcome: S.timer.goal ? (document.querySelector('input[name="capOut"]:checked')?.value || '') : '', note: ($('#capNote')?.value || '').trim() };
      const bon = v > 0 ? M.logCapsule(S, S.timer.taskId, v, 'timer', rsv, meta) : false;
      if (v === 0 && (meta.note || meta.goal)) (S.capNotes = S.capNotes || []).push({ ts: new Date().toISOString(), taskId: S.timer.taskId, ...meta, value: 0 });
      S.timer = { taskId: S.timer.taskId, start: Date.now(), pausedTotal: 0, pausedAt: null, phase: 'break' }; save();
      if (v > 0 && t) { toast(`+${bon ? v * 2 : v} ${BYID[t.building].res} ← ${BNAME[t.building]}${bon ? ' · ×2 بعد الحصة 🔥' : ''}`); celebrate(bon); } break; }
    case 'capNext': { const n = M.nextTask(S); S.timer = null; if (n) { startCapsule(n.id); return; } view.screen = null; save(); break; }
    case 'capDone': S.timer = null; view.screen = null; save(); break;
    case 'tasksTab': view.tasksTab = id; break;
    case 'taskOpen': view.screen = 'task'; view.arg = id; break;
    case 'taskNew': view.screen = 'task'; view.arg = 'new'; view.newWeek = +el.dataset.week; break;
    case 'taskSave': { const name = $('#tName').value.trim(); if (!name) { toast('اكتب اسم المهمة'); return; }
      const vals = { name, planned: Math.max(0.5, +$('#tPlanned').value || 1), week: +$('#tWeek').value, building: $('#tBld').value, skill: $('#tSkill').value, carry: $('#tCarry').checked };
      const rep = $('#tRepeat')?.checked;
      if (id === 'new' && rep) { const rid = 'u' + Date.now(); (S.recurring = S.recurring || []).push({ id: rid, name, planned: vals.planned, building: vals.building, skill: vals.skill, active: true }); M.ensureRecurring(S); M.logPlan(S, 'r_' + rid, 'أُضيفت متكررة', '', name); }
      else if (id === 'new') { const nid = 't' + Date.now(); S.tasks.push({ id: nid, order: 100 + S.tasks.length, done: 0, carried: false, deleted: false, when: '', ...vals }); M.logPlan(S, nid, 'أُضيفت', '', name); }
      else { const t = S.tasks.find(t => t.id === id); const N = { name: 'الاسم', planned: 'الكبسولات', week: 'الأسبوع', building: 'المبنى', skill: 'المهارة', carry: 'قابلة للترحيل' };
        for (const k of Object.keys(vals)) if (String(t[k]) !== String(vals[k])) M.logPlan(S, id, N[k], k === 'building' ? BNAME[t[k]] : String(t[k] ?? ''), k === 'building' ? BNAME[vals[k]] : String(vals[k]));
        Object.assign(t, vals);
        if (t.rec && $('#tStopRec')?.checked) { const r = S.recurring.find(x => x.id === t.rec); if (r) { r.active = false; M.logPlan(S, id, 'أُوقف التكرار', r.name, ''); } } }
      save(); view.screen = null; view.tab = 'tasks'; toast('حُفظت'); break; }
    case 'taskDel': if (!confirmInline(el, 'اضغط مرة أخرى للحذف')) return; { const t = S.tasks.find(t => t.id === id); t.deleted = true; M.logPlan(S, id, 'حُذفت', t.name, ''); } save(); view.screen = null; break;
    case 'taskFinish': { const r = M.finishTask(S, id); if (!r) return; save(); view.screen = null; toast(r.left ? `وفّرت ${M.fmt(r.left)}: ${r.toRes} للاحتياط ✓` : 'أُنجزت المهمة ✓', 4000); celebrate(true); break; }
    case 'satMoveAll': { const n = +el.dataset.w, list = openBefore(n);
      for (const t of list) { M.logPlan(S, t.id, 'الأسبوع', String(t.week), String(n)); t.week = n; t.order = (t.order || 0) - 1000; }
      save(); toast(`نُقلت ${list.length} مهام إلى الأسبوع ${n}`); break; }
    case 'taskMoveHere': case 'taskMoveAll': { const w = M.currentWeek(); const list = a === 'taskMoveAll' ? pastList(w) : [S.tasks.find(t => t.id === id)];
      for (const t of list) { M.logPlan(S, t.id, 'الأسبوع', String(t.week), String(w.n)); t.week = w.n; t.order = (t.order || 0) - 1000; }
      save(); toast(list.length > 1 ? `نُقلت ${list.length} مهام إلى الأسبوع ${w.n}` : `نُقلت إلى الأسبوع ${w.n}`); break; }
    case 'taskRestore': { const t = S.tasks.find(t => t.id === id); t.deleted = false; M.logPlan(S, id, 'استُعيدت', '', t.name); save(); toast('استُعيدت المهمة'); break; }
    case 'carry': S.tasks.find(t => t.id === id).carried = true; M.logPlan(S, id, 'رُحّلت', '', 'المرحلة 1'); save(); view.screen = null; toast('رُحّلت إلى المرحلة 1'); break;
    case 'unCarry': e.stopPropagation(); S.tasks.find(t => t.id === id).carried = false; save(); break;
    case 'upgrade': if (M.upgrade(S, id)) { save(); toast('ارتفع ' + BNAME[id] + ' إلى المستوى ' + S.buildings[id].level + ' 🎉'); celebrate(true); } break;
    case 'upHQ': if (M.upgradeHQ(S)) { save(); toast('ارتفع المقر إلى ' + S.hq + ' 🎉'); celebrate(true); } break;
    case 'chart': view.showChart = !view.showChart; break;
    case 'tlWeek': view.tlWeek = +id; break;
    case 'statsTab': view.statsTab = id; lastKey = ''; break;
    case 'auditOpen': view.audit = { step: 1 }; break;
    case 'auditClose': view.audit = null; break;
    case 'auditBack': view.audit = { step: 1 }; break;
    case 'auditType': view.audit = { step: 2, type: id, sub: id === 'good' ? 'عمل' : null }; break;
    case 'auditSub': view.audit.sub = id; break;
    case 'auditSave': { const a = view.audit; S.audit.logs.push({ ts: new Date().toISOString(), date: M.todayISO(), type: a.type, sub: a.sub || null, min: +id, note: ($('#audNote')?.value || '').trim() });
      view.audit = null; save(); toast(`سُجّل ${hm(+id)} ${M.AUDIT_TYPES.find(t => t.id === a.type).name}`); break; }
    case 'sleepBed': { const t = new Date(), hh = `${M.pad(t.getHours())}:${M.pad(t.getMinutes())}`; M.setBed(S, M.nightOf(t), hh); save(); toast(M.bedOnTime(hh) ? 'تصبح على خير 🌙 في الوقت' : 'تصبح على خير 🌙'); break; }
    case 'sleepWake': { const t = new Date(), hh = `${M.pad(t.getHours())}:${M.pad(t.getMinutes())}`; const n = t.getHours() < 12 ? M.addDays(M.todayISO(), -1) : M.todayISO(); M.setWake(S, n, hh); save(); toast('صباح الخير ☀️'); break; }
    case 'achNew': view.screen = 'achv'; view.achB = el.dataset.b || ''; view.achThumb = null; view.achForm = null; break;
    case 'achPhoto': pickThumb(); return;
    case 'achPhotoDel': view.achForm = achForm(); view.achThumb = null; render(); achFill(); return;
    case 'achSave': { const f = achForm(); if (!f.t || !f.t.trim()) { toast('اكتب ما الذي تحقق'); return; }
      S.achievements.push({ id: 'a' + Date.now(), date: f.d || M.todayISO(), title: f.t.trim(), building: f.b || null, skill: f.k || null, milestone: !!f.m, note: (f.n || '').trim(), thumb: view.achThumb || null });
      view.achThumb = null; view.achForm = null; save(); toast('سُجّل الإنجاز 🏅'); celebrate(true); view.screen = null; break; }
    case 'achDel': if (!confirmInline(el, 'اضغط مرة أخرى للحذف')) return; S.achievements.splice(+el.dataset.i, 1); save(); break;
    case 'resistOpen': view.negPick = 'resist'; break;
    case 'negResist': S.neg.resists.push({ ts: new Date().toISOString(), date: M.todayISO(), trigger: el.dataset.t || '' }); view.negPick = false; save(); toast('أحسنت ✊ قاومتَ هذه المرة'); celebrate(false); break;
    case 'chNew': view.chForm = !view.chForm; break;
    case 'chCancel': view.chForm = false; break;
    case 'chStart': { const hab = $('#chHab').value, days = +(document.querySelector('input[name="chDays"]:checked')?.value || 7), min = ($('#chMin').value || '').trim();
      if (!min) { toast('اكتب الحد الأدنى الواقعي'); return; }
      S.challenges.push({ id: 'ch' + Date.now(), habit: hab, days, min, start: M.todayISO(), attempt: S.challenges.filter(c => c.habit === hab && c.days === days).length + 1 }); view.chForm = false; save(); toast('بدأ التحدي. الحد الأدنى يكفي.'); break; }
    case 'chRetry': { const c = S.challenges.find(x => x.id === id); c.closed = true;
      S.challenges.push({ id: 'ch' + Date.now(), habit: c.habit, days: c.days, min: c.min, start: M.todayISO(), attempt: (c.attempt || 1) + 1 }); save(); toast('محاولة جديدة، والسابقة محفوظة'); break; }
    case 'chClose': { const c = S.challenges.find(x => x.id === id); c.closed = true; save(); break; }
    case 'habit': { const d = el.dataset.d, hd = M.habitDay(S, d), on = !hd[id]; hd[id] = on;
      const bid = { read: 'library', english: 'school', sport: 'training' }[id]; if (bid) M.addResource(S, bid, on ? 1 : -1); save(); break; }
    case 'habitDay': view.habitDate = el.dataset.d === '0' ? null : M.addDays(M.todayISO(), -1); break;
    case 'negOpen': view.negPick = true; break;
    case 'negClose': view.negPick = false; break;
    case 'negLog': S.neg.events.push({ ts: new Date().toISOString(), date: M.todayISO(), trigger: el.dataset.t }); view.negPick = false; save(); toast('سُجّل. ما البديل الأفضل في المرة القادمة؟'); break;
    case 'negNew': { const v = $('#newTrig').value.trim(); if (v && !S.neg.triggers.includes(v)) { S.neg.triggers.push(v); save(); } break; }
    case 'worshipDay': view.worshipDate = el.dataset.d === '0' ? null : M.addDays(M.todayISO(), -1); break;
    case 'pray': { const [p, k] = el.dataset.k.split(':'); const w = S.worship[el.dataset.d] = S.worship[el.dataset.d] || {}; w.p = w.p || {}; const v = w.p[p] = w.p[p] || {};
      v[k] = !v[k]; if (k === 'f' && v.f) v.d = true; if (k === 'd' && !v.d) v.f = false; save(); break; }
    case 'dhikr': case 'extra': { const w = S.worship[el.dataset.d] = S.worship[el.dataset.d] || {}; const key = a === 'dhikr' ? 'a' : 'x'; w[key] = w[key] || {}; w[key][el.dataset.k] = !w[key][el.dataset.k]; save(); break; }
    case 'fast': { const w = S.worship[el.dataset.d] = S.worship[el.dataset.d] || {}; w.fast = !w.fast; save(); break; }
    case 'hifzAdd': { const s = +$('#hS').value, f = +$('#hF').value, t = +$('#hT').value, max = SURAHS.find(x => x[0] === s)[2];
      if (!f || !t || f > t || t > max) { toast(`الآيات من 1 إلى ${max}، و«من» ≤ «إلى»`); return; }
      const w = S.worship[el.dataset.d] = S.worship[el.dataset.d] || {}; (w.h = w.h || []).push({ s, from: f, to: t }); view.lastSurah = s; save(); break; }
    case 'hifzDel': S.worship[el.dataset.d].h.splice(+el.dataset.i, 1); save(); break;
    case 'copySum': { const txt = summaryText(); try { await navigator.clipboard.writeText(txt); } catch { const r = document.createRange(); r.selectNode($('#sum')); getSelection().removeAllRanges(); getSelection().addRange(r); document.execCommand('copy'); }
      const w = M.reviewWeek(); if (!S.copiedWeeks.includes(w.n)) S.copiedWeeks.push(w.n); save(); toast('نُسخ الملخص ✓'); break; }
    case 'backup': await doBackup(); return;
    case 'restore': if (!confirmInline(el, 'اضغط مرة أخرى: ستُستبدل البيانات الحالية')) return; restoreFlow(); return;
    case 'lock': await saveNow(); lockNow(); return;
    case 'pick': view.pick = view.pick === id ? null : id; break;
    case 'putDay': { if (e.target.closest('[data-act="unput"]') || !view.pick) { if (!view.pick) toast('المس مهمة أولاً'); if (!view.pick) return; }
      const n = +el.dataset.w, d = el.dataset.d; const dist = S.dist[n] = S.dist[n] || {}; const list = dist[d] = dist[d] || [];
      const ex = list.find(x => x.taskId === view.pick); if (ex) ex.caps++; else list.push({ taskId: view.pick, caps: 1 }); save(); break; }
    case 'unput': { e.stopPropagation(); const n = +el.dataset.w, d = el.dataset.d, l = S.dist[n][d]; const x = l[+el.dataset.i]; x.caps--; if (x.caps <= 0) l.splice(+el.dataset.i, 1); save(); break; }
    case 'autoDist': autoDistribute(+el.dataset.w); save(); break;
    case 'clearDist': S.dist[+el.dataset.w] = {}; save(); break;
    case 'dayMode': { const d = M.todayISO(); if (el.dataset.k) S.dayModes[d] = el.dataset.k; else delete S.dayModes[d]; save(); break; }
    default: return;
  }
  const y = document.querySelector('.main')?.scrollTop || 0;
  render();
  if (before && JSON.stringify(S) !== before) offerUndo(before);
  const m = document.querySelector('.main'); if (m && ['habit', 'pray', 'dhikr', 'extra', 'fast', 'pick', 'putDay', 'unput', 'hifzAdd', 'hifzDel', 'negNew', 'chart', 'plus', 'unCarry', 'dayMode', 'yday'].includes(a)) m.scrollTop = y;
}
function confirmInline(el, msg) { if (el.dataset.armed) return true; el.dataset.armed = '1'; el.textContent = msg; setTimeout(() => { delete el.dataset.armed; }, 4000); return false; }
function onInput(e) {
  if (!S) return;
  if (e.target.id === 'negName') { S.neg.name = e.target.value || 'العادة السلبية'; save(); }
}
function onChange(e) {
  if (!S || !touch()) return;
  if (e.target.id === 'dutyWeek') { const n = M.currentWeek().n; if (e.target.checked) S.weekModes[n] = 'duty'; else delete S.weekModes[n]; save(); render(); }
  if (e.target.id === 'sleepBed' && e.target.value) { M.setBed(S, e.target.dataset.n, e.target.value); save(); render(); }
  if (e.target.id === 'sleepWake' && e.target.value) { M.setWake(S, e.target.dataset.n, e.target.value); save(); render(); }
  if (e.target.id === 'khatma') { const d = e.target.dataset.d; const w = S.worship[d] = S.worship[d] || {}; w.k = +e.target.value || 0; save(); render(); }
}

boot();
// Safari يتجاهل user-scalable أحياناً: نمنع تكبير الإصبعين. الضغط المزدوج يمنعه touch-action في CSS
document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });
