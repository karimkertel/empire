// الثوابت المأخوذة من «خطة المرحلة 0» ومن المواصفات المعتمدة (7 ديسمبر 2026)
export const WEEKS = [
  { n: 1, start: '2026-12-07', end: '2026-12-12', target: 38, goal: 'التطبيق على الهاتف يوم السبت + بداية الأمان والمال' },
  { n: 2, start: '2026-12-13', end: '2026-12-18', target: 33, goal: 'المال والنسخ والذكاء الاصطناعي ج1 قبل السفر' },
  { n: 3, start: '2026-12-23', end: '2026-12-26', target: 16, goal: 'العودة: الأتمتة والإيقاع الأسبوعي' },
  { n: 4, start: '2026-12-27', end: '2027-01-02', target: 22, goal: 'اختيار القطاع والمقابلة 1' },
  { n: 5, start: '2027-01-03', end: '2027-01-09', target: 22, goal: 'المشروع 2 والمقابلة 2' },
  { n: 6, start: '2027-01-10', end: '2027-01-16', target: 22, goal: 'المقابلتان 3 و4 وورقة التقييم' },
  { n: 7, start: '2027-01-17', end: '2027-01-23', target: 22, goal: 'المقابلتان 5 و6 ورأس المال' },
  { n: 8, start: '2027-01-24', end: '2027-01-30', target: 21, goal: 'بحث أقوى 3 مشكلات ومحادثات التحقق' },
  { n: 9, start: '2027-01-31', end: '2027-02-06', target: 21, goal: 'قرار نوع العمل' },
  { n: 10, start: '2027-02-07', end: '2027-02-13', target: 16, goal: 'بداية المشروع 3 والعرض', ramadan: true },
  { n: 11, start: '2027-02-14', end: '2027-02-20', target: 18, goal: 'المشروع والعرض الكامل', ramadan: true },
  { n: 12, start: '2027-02-21', end: '2027-02-26', target: 16, goal: 'أول دليل عملي: 3 مكالمات', ramadan: true },
  { n: 13, start: '2027-02-27', end: '2027-03-09', target: 12, goal: 'العشر الأواخر: الأرقام والبوابات والقرار', ramadan: true, label: 'العشر الأواخر' },
];
export const TOTAL = 279;
export const RESERVE_START = 13;
export const MONTHS = [
  { n: 1, start: '2026-12-07', end: '2027-01-02', name: 'الشهر 1' },
  { n: 2, start: '2027-01-03', end: '2027-01-30', name: 'الشهر 2' },
  { n: 3, start: '2027-01-31', end: '2027-02-26', name: 'الشهر 3' },
  { n: 4, start: '2027-02-27', end: '2027-03-09', name: 'العشر الأواخر' },
];
export const NO_CAPSULE_DAYS = { from: '2026-12-19', to: '2026-12-22', label: 'سفر' };
export const HOLIDAYS = ['2027-01-01', '2027-01-12'];
export const GATE_START = '2027-01-03';
// سعة الأسبوع في الجزائر: الأحد – الخميس 2، الجمعة 3، السبت 9 (getDay: 0 = الأحد)
export const DAY_WEIGHT = [2, 2, 2, 2, 2, 3, 9];

export const BUILDINGS = [
  { id: 'workshop', name: 'الورشة', axis: 'الذكاء والأتمتة والتطبيق', res: 'ترس', icon: '⚙' },
  { id: 'sales', name: 'قاعة البيع', axis: 'المقابلات والعرض والتسويق', res: 'ختم', icon: '✒' },
  { id: 'treasury', name: 'الخزينة', axis: 'المال والميزانية والصناديق', res: 'قطعة نقد', icon: '◎' },
  { id: 'school', name: 'مدرسة اللغات', axis: 'الإنجليزية', res: 'لفافة', icon: '✉' },
  { id: 'training', name: 'ساحة التدريب', axis: 'الجسد', res: 'طاقة', icon: '⚡' },
  { id: 'library', name: 'المكتبة', axis: 'القراءة والتخطيط والقرار', res: 'كتاب', icon: '▤' },
  { id: 'wall', name: 'السور', axis: 'الأمان والنسخ', res: 'حجر', icon: '▦' },
  { id: 'embassy', name: 'السفارة', axis: 'الجمهور والمرشد والمجتمع', res: '', icon: '⚑', locked: 'تُفتح في المرحلة 1' },
];
export const BUILDING_BY_NAME = Object.fromEntries(BUILDINGS.map(b => [b.name, b.id]));
// المستوى 2 بـ4، والمستوى 3 بـ8، ثم +6 لكل مستوى
export function costFor(nextLevel) {
  if (nextLevel <= 1) return 0;
  if (nextLevel === 2) return 4;
  return 8 + 6 * (nextLevel - 3);
}
export const SKILLS = ['الذكاء والأتمتة', 'البيع والمقابلات', 'المال', 'الأمان والنسخ', 'الإنجليزية', 'الجسد', 'التخطيط والقرار'];
export const SKILL_STEP = 10;

export const ERAS = [
  { n: 0, name: 'المعسكر', phase: 'المرحلة 0' },
  { n: 1, name: 'البلدة', phase: 'المرحلة 1' },
  { n: 2, name: 'المدينة', phase: 'المرحلة 2' },
  { n: 3, name: 'العاصمة', phase: 'المرحلة 3' },
  { n: 4, name: 'القابضة', phase: 'المرحلة 4' },
];

export const HABITS = [
  { id: 'sleep', name: 'النوم في الساعة الثابتة', short: 'النوم', building: null },
  { id: 'read', name: 'القراءة', short: 'القراءة', building: 'library' },
  { id: 'english', name: 'الإنجليزية', short: 'الإنجليزية', building: 'school' },
];
export const DEFAULT_TRIGGERS = ['ملل', 'تعب', 'وحدة', 'هاتف في السرير', 'ضغط'];
export function habitTargets(weekN) {
  if (weekN <= 1) return { read: '5 دقائق', sport: 2, sportNote: 'خفيفة' };
  if (weekN <= 3) return { read: '10 دقائق', sport: weekN === 2 ? 2 : 3, sportNote: weekN === 2 ? 'خفيفة' : '' };
  return { read: '15 دقيقة', sport: 3, sportNote: weekN >= 10 ? 'خفيفة (رمضان)' : '' };
}

export const PRAYERS = [
  { id: 'fajr', name: 'الفجر' }, { id: 'dhuhr', name: 'الظهر' }, { id: 'asr', name: 'العصر' },
  { id: 'maghrib', name: 'المغرب' }, { id: 'isha', name: 'العشاء' },
];
export function worshipItems(month) {
  const adhkar = [{ id: 'morning', name: 'الصباح' }, { id: 'evening', name: 'المساء' }, { id: 'after', name: 'بعد الصلوات' }];
  const extra = [];
  if (month >= 2) { adhkar.push({ id: 'sleep', name: 'النوم' }, { id: 'wird', name: 'الورد' }); extra.push({ id: 'rawatib', name: 'الرواتب' }); }
  if (month >= 3) extra.push({ id: 'witr', name: 'الوتر' }, { id: 'tarawih', name: 'التراويح' });
  const ramadan = month >= 3;
  return { adhkar, extra, ramadan };
}
// جزء عمّ + الملك: [رقم السورة، الاسم، عدد الآيات]
export const SURAHS = [
  [67, 'الملك', 30], [78, 'النبأ', 40], [79, 'النازعات', 46], [80, 'عبس', 42], [81, 'التكوير', 29], [82, 'الانفطار', 19],
  [83, 'المطففين', 36], [84, 'الانشقاق', 25], [85, 'البروج', 22], [86, 'الطارق', 17], [87, 'الأعلى', 19],
  [88, 'الغاشية', 26], [89, 'الفجر', 30], [90, 'البلد', 20], [91, 'الشمس', 15], [92, 'الليل', 21],
  [93, 'الضحى', 11], [94, 'الشرح', 8], [95, 'التين', 8], [96, 'العلق', 19], [97, 'القدر', 5],
  [98, 'البينة', 8], [99, 'الزلزلة', 8], [100, 'العاديات', 11], [101, 'القارعة', 11], [102, 'التكاثر', 8],
  [103, 'العصر', 3], [104, 'الهمزة', 9], [105, 'الفيل', 5], [106, 'قريش', 4], [107, 'الماعون', 7],
  [108, 'الكوثر', 3], [109, 'الكافرون', 6], [110, 'النصر', 3], [111, 'المسد', 5], [112, 'الإخلاص', 4],
  [113, 'الفلق', 5], [114, 'الناس', 6],
];
export const JUZ_AMMA_AYAT = 564;
