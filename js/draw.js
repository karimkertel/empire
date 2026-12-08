// رسم المدينة بمنظور مائل ثابت (SVG). الأشكال تكبر مع المستوى في ثلاث درجات.
const P = (pts) => pts.map(p => p.join(',')).join(' ');
// صندوق مائل: مركز القاعدة (x,y)، نصف العرض w، الارتفاع h
function box(x, y, w, h, c) {
  const d = w / 2;
  const top = [[x, y - h - d], [x + w, y - h], [x, y - h + d], [x - w, y - h]];
  const left = [[x - w, y - h], [x, y - h + d], [x, y + d], [x - w, y]];
  const right = [[x + w, y - h], [x, y - h + d], [x, y + d], [x + w, y]];
  const ao = Math.min(0.18, 5 / Math.max(h, 1));
  return `<g stroke="#000" stroke-opacity=".14" stroke-width=".6" stroke-linejoin="round"><polygon points="${P(top)}" fill="${c[0]}"/><polygon points="${P(left)}" fill="${c[1]}"/><polygon points="${P(right)}" fill="${c[2]}"/></g>`
    + faceQuad(x, y, w, h, 'L', 0, 1, 0, ao, '#000', 'opacity=".1"') + faceQuad(x, y, w, h, 'R', 0, 1, 0, ao, '#000', 'opacity=".12"')
    + `<polyline points="${P([[x - w, y - h], [x, y - h + d], [x + w, y - h]])}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".8"/>`;
}
function roof(x, y, w, h, color, k = 0.9) { // سقف هرمي فوق صندوق ارتفاعه h
  const d = w / 2, t = y - h;
  const apex = [x, t - d - w * k];
  let g = `<polygon points="${P([[x - w, t], apex, [x, t + d]])}" fill="${shade(color, -12)}"/><polygon points="${P([[x + w, t], apex, [x, t + d]])}" fill="${shade(color, -28)}"/>`;
  // خطوط القرميد
  for (const f of [0.33, 0.66]) g += `<line x1="${(x - w + (apex[0] - x + w) * f).toFixed(1)}" y1="${(t + (apex[1] - t) * f).toFixed(1)}" x2="${(x + (apex[0] - x) * f).toFixed(1)}" y2="${(t + d + (apex[1] - t - d) * f).toFixed(1)}" stroke="#000" stroke-opacity=".15" stroke-width=".7"/>`;
  return g + `<line x1="${apex[0]}" y1="${apex[1].toFixed(1)}" x2="${x}" y2="${(t + d).toFixed(1)}" stroke="#fff" stroke-opacity=".35" stroke-width=".9"/>`;
}
function shade(hex, pct) {
  const n = parseInt(hex.slice(1), 16);
  const f = v => Math.max(0, Math.min(255, Math.round(v + v * pct / 100)));
  return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join('');
}
const tri = c => [c, shade(c, -15), shade(c, -32)];
// رباعي على وجه الصندوق: side 'L' أو 'R'، u على عرض الوجه (0..1)، v على الارتفاع (0..1)
function faceQuad(x, y, w, h, side, u0, u1, v0, v1, fill, extra = '') {
  const d = w / 2, sg = side === 'L' ? -1 : 1;
  const pt = (u, v) => [x + sg * w * (1 - u), y + d * u - h * v].map(n => +n.toFixed(1));
  return `<polygon points="${P([pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1)])}" fill="${fill}" ${extra}/>`;
}
// نوافذ صفوف على وجه، وباب
function windows(x, y, w, h, side, rows, cols, fill = '#fef3c7') {
  let g = ''; rows = Math.min(rows, 3);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const u0 = 0.12 + c * (0.76 / cols), v0 = 0.18 + r * (0.7 / rows);
    g += faceQuad(x, y, w, h, side, u0, u0 + 0.76 / cols * 0.55, v0, v0 + 0.7 / rows * 0.5, fill, 'class="win" opacity=".9" stroke="#3b2a14" stroke-opacity=".35" stroke-width=".5"');
  }
  return g;
}
const door = (x, y, w, h, side, fill = '#5b3a1e') => faceQuad(x, y, w, h, side, 0.38, 0.62, 0, Math.min(0.55, 14 / h), fill);
// قطعة أرض مائلة تحت المبنى، وظل
function plot(x, y, r, c = '#e7dcc0') {
  return `<polygon points="${P([[x, y - r / 2], [x + r, y], [x, y + r / 2], [x - r, y]])}" fill="${c}" stroke="#fff" stroke-opacity=".5"/>`;
}
const flagPole = (x, y, hgt, c) => `<rect x="${x - 0.8}" y="${y - hgt}" width="1.6" height="${hgt}" fill="#374151"/><polygon class="flag" points="${x + 0.8},${y - hgt} ${x + 9},${y - hgt + 3} ${x + 0.8},${y - hgt + 6}" fill="${c}"/>`;
const shadow = (x, y, w) => `<ellipse cx="${x + w * 0.35}" cy="${y + w * 0.3}" rx="${w * 1.15}" ry="${w * 0.45}" fill="#000" opacity=".12"/>`;
function tree(x, y, k = 1) {
  return `<g><ellipse cx="${x + 2 * k}" cy="${y}" rx="${5 * k}" ry="${2 * k}" fill="#000" opacity=".12"/><rect x="${x - 1.2 * k}" y="${y - 7 * k}" width="${2.4 * k}" height="${7 * k}" fill="#7c4a1e"/><circle cx="${x}" cy="${y - 11 * k}" r="${6 * k}" fill="#4d7c0f"/><circle cx="${x + 2 * k}" cy="${y - 10 * k}" r="${3.6 * k}" fill="#3f6212"/><circle cx="${x - 2.5 * k}" cy="${y - 13 * k}" r="${3.5 * k}" fill="#65a30d"/><circle cx="${x - 3 * k}" cy="${y - 14.5 * k}" r="${1.4 * k}" fill="#a3e635" opacity=".7"/></g>`;
}
// خمس درجات: كل مستوى من 1 إلى 5 له شكل، وما بعد 5 يبقى على الخامس
function tier(level) { return Math.max(1, Math.min(5, level)); }

// ألوان البوابات الثلاث في السور (المال، التطور، العبادة) تُضبط قبل الرسم
let GATE_COL = [];
export function building(id, level, x, y) {
  const t = tier(level);
  const s = 0.9 + 0.05 * t; // يكبر مع المستوى
  const w = 18 * s, h = (16 + 4 * t) * s;
  let g = id === 'hq' || id === 'training' ? '' : shadow(x, y, w);
  switch (id) {
    case 'workshop':
      g += box(x, y, w, h, tri('#d9c49a')) + door(x, y, w, h, 'L') + windows(x, y, w, h, 'R', t, 2, '#fde68a');
      g += `<rect x="${x + w * 0.3}" y="${y - h - w * 1.3}" width="${5 * s}" height="${w}" fill="#6b7280"/>`;
      g += `<g class="smoke"><circle cx="${x + w * 0.3 + 2.5 * s}" cy="${y - h - w * 1.3 - 4}" r="${3 * s}"/><circle cx="${x + w * 0.3 + 2.5 * s}" cy="${y - h - w * 1.3 - 4}" r="${3 * s}"/></g>`;
      g += `<circle cx="${x - w * 0.45}" cy="${y - h * 0.45}" r="${5 * s}" fill="none" stroke="#4b5563" stroke-width="${2.5 * s}"/>`;
      if (t >= 2) g += box(x + w * 0.9, y + w * 0.35, w * 0.45, h * 0.55, tri('#cbb385'));
      if (t >= 4) g += `<rect x="${x - w * 0.2}" y="${y - h - w * 1.1}" width="${4 * s}" height="${w * 0.8}" fill="#6b7280"/>`;
      if (t >= 5) g += `<circle cx="${x - w * 0.45}" cy="${y - h * 0.45}" r="${5 * s}" fill="none" stroke="#d4a72c" stroke-width="${2.5 * s}"/>`;
      break;
    case 'sales':
      g += box(x, y, w, h, tri('#e8d6b0')) + windows(x, y, w, h, 'R', t, 2);
      for (let i = 0; i < 3; i++) g += `<rect x="${x - w * 0.9 + i * w * 0.32}" y="${y - h * 0.85 + i * w * 0.16}" width="${2.5 * s}" height="${h * 0.8}" fill="#fff" opacity=".85"/>`;
      g += `<polygon points="${P([[x - w, y - h], [x, y - h + w / 2], [x, y - h + w / 2 + 6 * s], [x - w, y - h + 6 * s]])}" fill="#b91c1c" opacity=".85"/>`;
      if (t >= 3) g += roof(x, y, w, h, '#c08457', 0.45);
      if (t >= 4) g += flagPole(x - w * 0.8, y - h - 4, 14 * s, '#b91c1c');
      if (t >= 5) g += box(x + w * 0.95, y + w * 0.3, w * 0.4, h * 1.25, tri('#e8d6b0')) + roof(x + w * 0.95, y + w * 0.3, w * 0.4, h * 1.25, '#c08457', 0.9);
      break;
    case 'treasury':
      g += box(x, y, w, h, tri('#e6dcc4')) + door(x, y, w, h, 'L', '#78350f') + windows(x, y, w, h, 'R', 1, t);
      g += `<ellipse cx="${x}" cy="${y - h}" rx="${w * 0.75}" ry="${w * 0.38}" fill="#d4a72c"/><path d="M${x - w * 0.75},${y - h} a${w * 0.75},${w * 0.75} 0 0 1 ${w * 1.5},0" fill="#e0b84a"/>`;
      if (t >= 2) g += `<circle cx="${x}" cy="${y - h - w * 0.8}" r="${3 * s}" fill="#fde68a"/>`;
      if (t >= 4) for (let i = 0; i < 3; i++) g += faceQuad(x, y, w, h, 'L', 0.1 + i * 0.32, 0.18 + i * 0.32, 0, 0.92, '#f8f5ec');
      if (t >= 5) g += `<ellipse cx="${x + w * 0.9}" cy="${y - h * 0.5}" rx="${w * 0.4}" ry="${w * 0.2}" fill="#d4a72c"/>` + box(x + w * 0.9, y + w * 0.4, w * 0.4, h * 0.5, tri('#e6dcc4'));
      break;
    case 'school':
      g += box(x, y, w, h, tri('#c7d7ea')) + door(x, y, w, h, 'L', '#1e3a5f') + windows(x, y, w, h, 'R', t, 3, '#eff6ff');
      g += roof(x, y, w, h, '#3b5b8c');
      g += `<line x1="${x}" y1="${y - h - w * 1.4}" x2="${x}" y2="${y - h - w * 2.2}" stroke="#374151" stroke-width="1.5"/><polygon points="${x},${y - h - w * 2.2} ${x + 10 * s},${y - h - w * 2} ${x},${y - h - w * 1.8}" fill="#2563eb"/>`;
      if (t >= 2) g += box(x - w * 0.9, y + w * 0.35, w * 0.45, h * 0.6, tri('#b6c8de'));
      if (t >= 4) g += box(x + w * 0.9, y + w * 0.35, w * 0.45, h * 0.6, tri('#b6c8de')) + windows(x + w * 0.9, y + w * 0.35, w * 0.45, h * 0.6, 'R', 1, 2, '#eff6ff');
      if (t >= 5) g += `<circle cx="${x - w * 0.5}" cy="${y - h * 0.62}" r="${4 * s}" fill="#fff" stroke="#1e3a5f" stroke-width="1.2"/><path d="M${x - w * 0.5},${y - h * 0.62} v-${2.6 * s} M${x - w * 0.5},${y - h * 0.62} h${2 * s}" stroke="#1e3a5f" stroke-width="1"/>`;
      break;
    case 'training':
      g += `<polygon points="${P([[x, y - w * 0.6], [x + w * 1.3, y], [x, y + w * 0.6], [x - w * 1.3, y]])}" fill="#c9a86a"/>`;
      g += `<polygon points="${P([[x, y - w * 0.6], [x + w * 1.3, y], [x, y + w * 0.6], [x - w * 1.3, y]])}" fill="none" stroke="#7c5a2b" stroke-width="2" stroke-dasharray="3 2"/>`;
      g += box(x - w * 0.7, y - w * 0.1, w * 0.35, h * 0.7, tri('#a16207'));
      if (t >= 2) g += `<line x1="${x + w * 0.4}" y1="${y - h * 0.9}" x2="${x + w * 0.4}" y2="${y}" stroke="#374151" stroke-width="2"/><line x1="${x + w * 0.1}" y1="${y - h * 0.9}" x2="${x + w * 0.7}" y2="${y - h * 0.9}" stroke="#374151" stroke-width="2"/>`;
      if (t >= 3) g += `<polygon points="${x + w * 0.2},${y + w * 0.35} ${x + w * 0.55},${y - w * 0.35} ${x + w * 0.9},${y + w * 0.35}" fill="#fef3c7" stroke="#a16207"/>`;
      if (t >= 4) g += flagPole(x + w * 1.1, y - 2, 16 * s, '#16a34a');
      if (t >= 5) g += flagPole(x - w * 1.2, y - 2, 16 * s, '#16a34a') + `<circle cx="${x}" cy="${y}" r="${4 * s}" fill="#d4a72c"/>`;
      break;
    case 'library':
      g += box(x, y, w, h, tri('#e4d3b8')) + door(x, y, w, h, 'L', '#7c2d12') + windows(x, y, w, h, 'R', t, 2, '#fef9c3');
      g += `<path d="M${x - w},${y - h} Q${x - w / 2},${y - h - w * 0.9} ${x},${y - h + w / 2 - 2} Q${x + w / 2},${y - h - w * 0.9} ${x + w},${y - h}" fill="#7c2d12" stroke="#5b1f0b" stroke-width="1.5"/>`;
      if (t >= 2) g += box(x + w * 0.95, y + w * 0.3, w * 0.45, h * 0.8, tri('#d8c3a0'));
      if (t >= 4) g += box(x - w * 0.95, y + w * 0.3, w * 0.45, h * 0.7, tri('#d8c3a0')) + windows(x - w * 0.95, y + w * 0.3, w * 0.45, h * 0.7, 'L', 1, 1, '#fef9c3');
      if (t >= 5) g += `<path d="M${x - 5 * s},${y - h - w * 0.2} a${5 * s},${6 * s} 0 0 1 ${10 * s},0 z" fill="#d4a72c"/>`;
      break;
    case 'wall':
      for (let i = -1; i <= 1; i++) { const gx = x + i * w * 0.9, gy = y + i * w * 0.45, gh = h * (0.6 + 0.1 * t);
        g += box(gx, gy, w * 0.45, gh, tri('#9ca3af')) + faceQuad(gx, gy, w * 0.45, gh, 'R', 0.25, 0.75, 0, Math.min(0.7, 13 / gh), GATE_COL[i + 1] || '#4b5563', 'class="gate"'); }
      if (t >= 2) g += box(x + w * 1.8, y + w * 0.9, w * 0.5, h * 1.1, tri('#8b929c'));
      if (t >= 4) g += box(x - w * 1.8, y - w * 0.9, w * 0.5, h * 1.1, tri('#8b929c'));
      if (t >= 5) g += flagPole(x + w * 1.8, y + w * 0.9 - h * 1.1 - 2, 14 * s, '#1d4ed8') + flagPole(x - w * 1.8, y - w * 0.9 - h * 1.1 - 2, 14 * s, '#1d4ed8');
      break;
    case 'embassy':
      g += box(x, y, w, h, tri('#d1d5db'));
      g += `<text x="${x}" y="${y - h * 0.3}" text-anchor="middle" font-size="${14 * s}" fill="#374151">🔒</text>`;
      break;
    case 'mosque':
      g += shadow(x, y, w) + box(x, y, w * 0.95, h * 0.8, tri('#f5f5f4')) + faceQuad(x, y, w * 0.95, h * 0.8, 'L', 0.35, 0.65, 0, 0.6, '#065f46');
      g += `<path d="M${x - w * 0.55},${y - h * 0.8} a${w * 0.55},${w * 0.6} 0 0 1 ${w * 1.1},0" fill="#d6d3d1"/>`;
      g += `<rect x="${x + w * 0.75}" y="${y - h * 2}" width="${4 * s}" height="${h * 2}" fill="#e7e5e4" stroke="#a8a29e" stroke-width=".6"/><circle cx="${x + w * 0.75 + 2 * s}" cy="${y - h * 2}" r="${2.6 * s}" fill="#a8a29e"/>`;
      break;
    case 'hq': {
      const W = 24 + 2 * Math.min(level, 6), H = 20 + 3 * Math.min(level, 6), top = y - H - W * 0.5 - W * 0.45;
      g += shadow(x, y, W) + box(x, y, W, H, tri('#efd387')) + door(x, y, W, H, 'L', '#7c2d12') + windows(x, y, W, H, 'L', 2, 2, '#fff7d6').replace(/^/, '') + windows(x, y, W, H, 'R', 2, 3, '#fff7d6');
      g += roof(x, y, W, H, '#b4372c', 0.45);
      g += `<rect x="${x - 1}" y="${top - 16}" width="2" height="16" fill="#374151"/><polygon class="flag" points="${x + 1},${top - 16} ${x + 13},${top - 12} ${x + 1},${top - 8}" fill="#b7791f"/>`;
      break;
    }
  }
  return `<g class="bld" data-b="${id}">${g}</g>`;
}

// زينة المدينة من صندوق الأسبوع
export const DECOR = [
  ['fountain', 'نافورة'], ['garden', 'حديقة ورد'], ['lanterns', 'فوانيس'], ['palms', 'نخلتان'],
  ['statue', 'تمثال الفارس'], ['market', 'كشك سوق'], ['well', 'بئر'], ['banners', 'رايات'], ['pond', 'بركة'], ['bench', 'مقعد وظلّة'],
];
const DSLOTS = [[150, 120], [212, 120], [146, 176], [216, 176], [60, 92], [300, 92], [34, 176], [326, 150], [84, 238], [276, 236]];
export function decor(id, x, y) {
  switch (id) {
    case 'fountain': return `<ellipse cx="${x}" cy="${y}" rx="11" ry="5.5" fill="#94a3b8"/><ellipse cx="${x}" cy="${y - 1}" rx="9" ry="4.2" fill="#7dd3fc"/><rect x="${x - 1.2}" y="${y - 10}" width="2.4" height="9" fill="#cbd5e1"/><path class="jet" d="M${x},${y - 10} q-5,-6 -7,3 M${x},${y - 10} q5,-6 7,3" stroke="#38bdf8" fill="none" stroke-width="1.2"/>`;
    case 'garden': return `<ellipse cx="${x}" cy="${y}" rx="11" ry="5" fill="#65a30d"/>` + [[-5, -1, '#f43f5e'], [0, -3, '#facc15'], [5, -1, '#ec4899'], [-2, 1, '#fb923c'], [3, 1, '#f43f5e']].map(([dx, dy, c]) => `<circle cx="${x + dx}" cy="${y + dy}" r="1.8" fill="${c}"/>`).join('');
    case 'lanterns': return [-7, 7].map(dx => `<rect x="${x + dx - 0.7}" y="${y - 14}" width="1.4" height="14" fill="#374151"/><rect class="lamp" x="${x + dx - 2.5}" y="${y - 18}" width="5" height="5" rx="1" fill="#fbbf24"/>`).join('');
    case 'palms': return [[-6, 0], [6, 2]].map(([dx, dy]) => `<path d="M${x + dx},${y + dy} q1,-8 0,-15" stroke="#92400e" stroke-width="2" fill="none"/><path d="M${x + dx},${y + dy - 15} q-7,-2 -9,3 M${x + dx},${y + dy - 15} q7,-2 9,3 M${x + dx},${y + dy - 15} q-3,-6 -8,-6 M${x + dx},${y + dy - 15} q3,-6 8,-6" stroke="#16a34a" stroke-width="2.2" fill="none"/>`).join('');
    case 'statue': return `<rect x="${x - 5}" y="${y - 4}" width="10" height="5" fill="#a8a29e"/><path d="M${x - 4},${y - 4} l2,-7 h5 l1,7 z" fill="#78716c"/><circle cx="${x + 1}" cy="${y - 14}" r="2.2" fill="#78716c"/><path d="M${x + 3},${y - 13} l5,-6" stroke="#78716c" stroke-width="1.2"/>`;
    case 'market': return `<rect x="${x - 8}" y="${y - 7}" width="16" height="8" fill="#d6b47a"/><path d="M${x - 10},${y - 7} h20 l-2,-5 h-16 z" fill="#dc2626"/><path d="M${x - 6},${y - 12} v5 M${x - 1},${y - 12} v5 M${x + 4},${y - 12} v5" stroke="#fff" stroke-width="1.5"/><circle cx="${x - 3}" cy="${y - 4}" r="1.5" fill="#f97316"/><circle cx="${x + 2}" cy="${y - 4}" r="1.5" fill="#84cc16"/>`;
    case 'well': return `<ellipse cx="${x}" cy="${y - 4}" rx="6" ry="3" fill="#1e3a5f"/><path d="M${x - 6},${y - 4} v4 a6,3 0 0 0 12,0 v-4" fill="#a8a29e"/><path d="M${x - 6},${y - 4} v-9 M${x + 6},${y - 4} v-9 M${x - 8},${y - 13} h16" stroke="#7c4a1e" stroke-width="1.6"/>`;
    case 'banners': return [-8, 0, 8].map((dx, i) => `<rect x="${x + dx - 0.6}" y="${y - 18}" width="1.2" height="18" fill="#374151"/><path class="flag" d="M${x + dx + 0.6},${y - 18} h6 l-2,3 l2,3 h-6 z" fill="${['#b91c1c', '#d4a72c', '#1d4ed8'][i]}"/>`).join('');
    case 'pond': return `<ellipse cx="${x}" cy="${y}" rx="13" ry="6" fill="#38bdf8" opacity=".85"/><ellipse cx="${x - 3}" cy="${y - 1}" rx="3" ry="1.3" fill="#fff" opacity=".6"/><circle cx="${x + 6}" cy="${y + 1}" r="1.8" fill="#16a34a"/>`;
    case 'bench': return `<path d="M${x - 9},${y - 16} h18 l-3,-4 h-12 z" fill="#0f766e"/><path d="M${x - 7},${y - 16} v12 M${x + 7},${y - 16} v12" stroke="#374151" stroke-width="1"/><rect x="${x - 6}" y="${y - 5}" width="12" height="2.2" fill="#92400e"/>`;
  }
  return '';
}
export function decorPreview(id) { return `<svg viewBox="-20 -26 40 34" class="decor-svg">${decor(id, 0, 2)}</svg>`; }

export const LAYOUT = {
  library: [180, 36], workshop: [110, 82], school: [250, 82], sales: [82, 140],
  hq: [180, 148], training: [278, 140], treasury: [118, 198], mosque: [180, 222], wall: [244, 198], embassy: [318, 222],
};
const LABEL_DY = { hq: 22, wall: 26 };
// الأحياء: أرض ملوّنة خفيفة تحت مباني كل مجال، واسم الحي
export const DISTRICTS = [
  { id: 'work', name: 'حيّ العمل', col: '#f59e0b', pts: [[110, 82], [82, 140]], lab: [40, 84] },
  { id: 'learn', name: 'حيّ التعلّم', col: '#3b82f6', pts: [[180, 36], [250, 82]], lab: [306, 24] },
  { id: 'money', name: 'حيّ المال', col: '#eab308', pts: [[118, 198]], lab: [70, 214] },
  { id: 'health', name: 'حيّ الصحة', col: '#22c55e', pts: [[278, 140]], lab: [324, 120] },
];
function districts() {
  let g = '', t = '';
  for (const D of DISTRICTS) {
    for (const [x, y] of D.pts) g += `<polygon points="${P([[x, y - 26], [x + 50, y + 2], [x, y + 30], [x - 50, y + 2]])}" fill="${D.col}" opacity=".16" stroke="${D.col}" stroke-opacity=".35" stroke-dasharray="3 3"/>`;
    if (D.pts.length === 2) { const [[a, b], [c, e]] = D.pts; g += `<line x1="${a}" y1="${b + 2}" x2="${c}" y2="${e + 2}" stroke="${D.col}" stroke-opacity=".16" stroke-width="40" stroke-linecap="round"/>`; }
    t += `<g class="dist"><rect x="${D.lab[0] - 28}" y="${D.lab[1] - 10}" width="56" height="15" rx="7.5" fill="#fff" fill-opacity=".8" stroke="${D.col}" stroke-width="1"/><text x="${D.lab[0]}" y="${D.lab[1] + 1}" text-anchor="middle" font-size="9" font-weight="700" fill="#1f2937">${D.name}</text></g>`;
  }
  return { g, t };
}

// لون الوقت: فجر، نهار، مغرب، ليل
export function skyOf(hour) {
  if (hour >= 5 && hour < 7) return { k: 'dawn', c: '#fb923c', o: 0.16 };
  if (hour >= 7 && hour < 17) return { k: 'day', c: '#fff', o: 0 };
  if (hour >= 17 && hour < 19) return { k: 'dusk', c: '#db2777', o: 0.2 };
  return { k: 'night', c: '#0b1736', o: 0.5 };
}
const ROUTES = ['M110,82 L250,152', 'M250,152 L110,82', 'M250,82 L110,152', 'M82,140 L180,190 L278,140', 'M278,140 L180,190 L82,140', 'M118,198 L180,228 L244,198', 'M180,36 L180,148', 'M244,198 L180,228 L118,198'];
function people(n) {
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cols = ['#b91c1c', '#1d4ed8', '#15803d', '#a16207', '#7c3aed', '#0f766e', '#be185d', '#374151'];
  let g = '';
  for (let i = 0; i < n; i++) {
    const r = ROUTES[i % ROUTES.length], dur = 14 + (i * 3) % 9;
    const body = `<ellipse cx="0" cy="0" rx="2.2" ry="1" fill="#000" opacity=".2"/><rect x="-1.6" y="-6" width="3.2" height="5" rx="1.2" fill="${cols[i % 8]}"/><circle cx="0" cy="-7.6" r="1.7" fill="#f1c9a5"/>`;
    g += still ? '' : `<g class="person">${body}<animateMotion dur="${dur}s" repeatCount="indefinite" path="${r}" begin="-${i * 2.3}s"/></g>`;
  }
  return g;
}
export function city(state, names, hour = new Date().getHours(), gates = []) {
  GATE_COL = gates;
  const sky = skyOf(hour);
  let s = `<svg viewBox="0 -24 360 284" class="city-svg sky-${sky.k}" role="img" aria-label="المدينة">`;
  s += `<defs><radialGradient id="grass"><stop offset="0" stop-color="#d4e6b5"/><stop offset=".6" stop-color="#bcd09c"/><stop offset="1" stop-color="#9aa39a"/></radialGradient></defs>`;
  s += `<rect y="-24" width="360" height="284" fill="url(#grass)"/>`;
  for (const [cx, cy, rx, ry] of [[30, 30, 80, 45], [340, 40, 70, 45], [20, 250, 90, 45], ...((state.wonders || []).length ? [] : [[345, 255, 70, 40]])]) s += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#9ca3af" opacity=".55"/>`;
  s += `<text x="52" y="244" text-anchor="middle" font-size="10" fill="#374151" class="fogtxt">🔒 بيت الأسرة</text>`;
  // طرق وقطع أرض
 s += `<g stroke="#b9ab88" stroke-width="11" stroke-linecap="round" fill="none" opacity=".5"><path d="M110,82 L250,152 M250,82 L110,152 M82,140 L180,190 L278,140 M118,198 L180,228 L244,198 M180,36 L180,148"/></g>`;
  s += `<g stroke="#e9dfc6" stroke-width="9" stroke-linecap="round" fill="none" opacity=".9"><path d="M110,82 L250,152 M250,82 L110,152 M82,140 L180,190 L278,140 M118,198 L180,228 L244,198 M180,36 L180,148"/></g>`;
  const dz = districts(); s += dz.g;
  for (const id of Object.keys(LAYOUT)) { const [x, y] = LAYOUT[id]; s += plot(x, y + 2, id === 'hq' ? 44 : 32, id === 'embassy' ? '#d6d3d1' : '#efe6cf'); }
  for (const [tx, ty, k] of [[40, 110, 1], [55, 175, 0.9], [320, 110, 1], [315, 175, 0.85], [148, 112, 0.7], [214, 112, 0.7], [150, 250, 0.8], [292, 248, 0.8], [70, 70, 0.8], [292, 62, 0.8], [225, 20, 0.7], [135, 20, 0.7]]) s += tree(tx, ty, k);
  let labels = '', hits = '';
  const order = ['library', 'workshop', 'school', 'sales', 'hq', 'training', 'treasury', 'mosque', 'wall', 'embassy'];
  for (const id of order) {
    const [x, y] = LAYOUT[id];
    const lvl = id === 'hq' ? state.hq : id === 'mosque' ? 1 : (state.buildings[id]?.level || 1);
    s += building(id, lvl, x, y);
    const lab = id === 'hq' ? `المقر · م${state.hq}` : id === 'mosque' ? 'المسجد' : id === 'embassy' ? 'السفارة' : `${names[id]} · م${lvl}`;
    labels += `<text x="${x}" y="${y + (LABEL_DY[id] || 20)}" text-anchor="middle" class="lbl">${lab}</text>`;
    hits += `<rect x="${x - 30}" y="${y - 50}" width="60" height="${(LABEL_DY[id] || 20) + 54}" fill="transparent" data-act="building" data-id="${id}" style="cursor:pointer"/>`;
  }
  // المعالم العظيمة: مسلّات ذهبية في أرض المعالم (أسفل اليمين)، يزول الضباب حين يُبنى أولها
  (state.wonders || []).slice(0, 5).forEach((wd, i) => { const [x, y] = [[300, 252], [322, 244], [344, 254], [312, 262], [338, 266]][i];
    s += `<g class="wonder"><polygon points="${x - 5},${y} ${x + 5},${y} ${x + 3},${y - 22} ${x},${y - 27} ${x - 3},${y - 22}" fill="#d4a72c" stroke="#92400e" stroke-width=".6"/><rect x="${x - 7}" y="${y}" width="14" height="3" fill="#a8a29e"/></g>`; });
  (state.decor || []).forEach((dc, i) => { const sl = DSLOTS[i % DSLOTS.length]; s += decor(dc.id, sl[0], sl[1]); });
  const walkers = Math.min(8, 2 + (state.hq || 2) - 2 + Math.floor((state.caps || []).length / 25));
  s += people(walkers);
  if (sky.o) {
    s += `<rect y="-24" width="360" height="284" fill="${sky.c}" opacity="${sky.o}" pointer-events="none"/>`;
    if (sky.k === 'night') {
      s += (s.match(/<polygon[^>]*class="win"[^>]*\/>/g) || []).map(w => w.replace(/fill="[^"]*"/, 'fill="#fde68a"').replace('opacity=".9"', 'opacity=".95" class="glow"')).join('');
      for (const [x, y] of [[30, -10], [70, 4], [300, -14], [340, 6], [250, -18], [120, -16], [200, -20]]) s += `<circle cx="${x}" cy="${y}" r="1" fill="#fff" class="star"/>`;
    }
  }
  [[20, 8, 55, 30], [335, 30, 60, 40], [34, 248, 50, 18], [345, 258, 45, 14]].forEach(([cx, cy, rx, ry], i) => { hits += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="transparent" data-act="fog" data-id="${i}" style="cursor:pointer"/>`; });
  { const [wx, wy] = LAYOUT.wall, t = tier(state.buildings.wall?.level || 1), sc = 0.9 + 0.05 * t, ww = 18 * sc;
    for (let i = -1; i <= 1; i++) hits += `<rect x="${wx + i * ww * 0.9 - 3}" y="${wy + i * ww * 0.45 - 16}" width="${ww * 0.45 + 6}" height="20" fill="transparent" data-act="gate" data-id="${i + 1}" style="cursor:pointer"/>`; }
  return s + dz.t + labels + hits + `</svg>`;
}

// شاشة الكبسولة: أساس، ثم المبنى يرتفع مع التقدّم، ورافعة وعمّال، وحلقة تقدّم
export const riseY = p => (70 - Math.max(0, (p - 0.15) / 0.85) * 175).toFixed(1);
let consN = 0;
export function construction(id, level, p = 0, done = false) {
  const cid = 'rise' + (++consN);
  const R = 84, C = 2 * Math.PI * R;
  let s = `<svg viewBox="-95 -115 190 180" class="build-svg">`;
  s += `<circle cx="0" cy="-22" r="${R}" fill="#fff" opacity=".45"/><circle cx="0" cy="-22" r="${R}" fill="none" stroke="#e5e7eb" stroke-width="5"/>`;
  s += `<circle id="ring" cx="0" cy="-22" r="${R}" fill="none" stroke="${done ? '#16a34a' : '#d4a72c'}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - (done ? 1 : p))).toFixed(1)}" transform="rotate(-90 0 -22) scale(1 1)"/>`;
  s += plot(0, 32, 50, '#e7dcc0');
  s += `<polygon points="0,10 44,32 0,54 -44,32" fill="#b8a582"/><polygon points="-44,32 0,54 0,60 -44,38" fill="#9c8a68"/><polygon points="44,32 0,54 0,60 44,38" fill="#857555"/>`;
  if (done) return s + `<g class="done-b">${building(id, level, 0, 30)}</g><g class="spark"><circle cx="-40" cy="-60" r="2.5"/><circle cx="42" cy="-50" r="2"/><circle cx="0" cy="-95" r="3"/><circle cx="-55" cy="0" r="2"/><circle cx="58" cy="-10" r="2.5"/></g></svg>`;
  s += `<defs><clipPath id="${cid}"><rect id="riseR" x="-95" y="${riseY(p)}" width="190" height="300"/></clipPath></defs>`;
  s += `<g opacity=".15">${building(id, level + 1, 0, 30)}</g><g clip-path="url(#${cid})">${building(id, level + 1, 0, 30)}</g>`;
  s += `<g stroke="#92400e" stroke-width="1.6" fill="none" opacity=".5"><path d="M-50,-25 V42 M50,-25 V42 M-50,5 H50 M-50,28 H50"/></g>`;
  s += `<g class="crane"><path d="M66,-92 V50" stroke="#ca8a04" stroke-width="3"/><g class="crane-arm"><path d="M66,-92 H10" stroke="#ca8a04" stroke-width="3"/><g class="hook"><path d="M18,-92 V-70" stroke="#374151" stroke-width="1"/><rect x="13" y="-70" width="10" height="7" fill="#b45309"/></g></g></g>`;
  for (const [x, y, d] of [[-30, 50, 0], [24, 52, 0.5]]) s += `<g class="worker" style="animation-delay:${d}s"><rect x="${x - 2}" y="${y - 8}" width="4" height="7" rx="1.5" fill="#f59e0b"/><circle cx="${x}" cy="${y - 10.5}" r="2.3" fill="#f1c9a5"/><rect x="${x - 2.6}" y="${y - 13.6}" width="5.2" height="2" rx="1" fill="#facc15"/></g>`;
  return s + '</svg>';
}

// خريطة الأقاليم الخمسة (العصور)
export function regions(eraNow) {
  const pos = [[180, 150, 'المعسكر'], [95, 95, 'البلدة'], [265, 95, 'المدينة'], [95, 205, 'العاصمة'], [265, 205, 'القابضة']];
  let s = `<svg viewBox="0 0 360 290" class="city-svg"><rect width="360" height="290" fill="#cfd8c4"/>`;
  pos.forEach(([x, y, n], i) => {
    const open = i <= eraNow;
    s += `<polygon points="${x},${y - 48} ${x + 70},${y - 12} ${x + 70},${y + 28} ${x},${y + 52} ${x - 70},${y + 28} ${x - 70},${y - 12}" fill="${open ? '#b8d39a' : '#9ca3af'}" stroke="#fff" stroke-width="3" opacity="${open ? 1 : .75}" data-act="region" data-id="${i}"/>`;
    s += `<text x="${x}" y="${y - 4}" text-anchor="middle" class="lbl" style="font-size:13px;font-weight:700">العصر ${i}</text><text x="${x}" y="${y + 14}" text-anchor="middle" class="lbl" style="font-size:12px">${open ? '' : '🔒 '}${n}</text>`;
  });
  return s + '</svg>';
}
