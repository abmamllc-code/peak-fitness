/* Original PEAK illustrations. One male figure, black and #0066FF.
   No third-party photos. Two frames per lift: 0 start, 1 finish. */
import { mkdirSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '../assets/exercises');
mkdirSync(outDir, { recursive: true });

const SKIN = '#efc3a0';
const HAIR = '#24180f';
const SHIRT = '#0066FF';
const SHIRT2 = '#0047b3';
const SHORTS = '#071833';
const SHOE = '#10131a';
const STEEL = '#d5dae6';
const STEEL2 = '#8e97ab';
const PAD = '#16356b';
const INK = '#05070e';

const P = (x, y, deg, len) => {
  const a = deg * Math.PI / 180;
  return [+(x + Math.cos(a) * len).toFixed(1), +(y + Math.sin(a) * len).toFixed(1)];
};
const limb = (x1, y1, x2, y2, w, fill) => {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len * w / 2, ny = dx / len * w / 2;
  return `<polygon points="${[x1 + nx, y1 + ny, x2 + nx, y2 + ny, x2 - nx, y2 - ny, x1 - nx, y1 - ny].map(n => +n.toFixed(1)).join(' ')}" fill="${fill}"/>`;
};
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const rect = (x, y, w, h, fill, rx = 4) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const line = (x1, y1, x2, y2, stroke, w = 4) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"/>`;

function man(o) {
  const hip = [o.hx, o.hy];
  const sh = P(o.hx, o.hy, o.torso, 36);
  const hd = P(sh[0], sh[1], o.head ?? o.torso, 18);
  const arm = (ua, fa, w, fill) => {
    const e = P(sh[0], sh[1], ua, 18);
    const h = P(e[0], e[1], fa, 16);
    return limb(sh[0], sh[1], e[0], e[1], w, fill) + limb(e[0], e[1], h[0], h[1], w - 1, fill) + dot(h[0], h[1], 4.2, SKIN);
  };
  const leg = (th, shn, w, fill) => {
    const k = P(hip[0], hip[1], th, 20);
    const f = P(k[0], k[1], shn, 18);
    return limb(hip[0], hip[1], k[0], k[1], w, fill) + limb(k[0], k[1], f[0], f[1], w - 1, fill) + dot(f[0], f[1], 5, SHOE);
  };
  const farA = arm(o.ua2 ?? o.ua, o.fa2 ?? o.fa, 8, SHIRT2);
  const farL = leg(o.th2 ?? o.th, o.sn2 ?? o.sn, 11, '#c99878');
  const nearL = leg(o.th, o.sn, 12, SKIN);
  const nearA = arm(o.ua, o.fa, 9, SHIRT);
  const jaw = o.face === 'left' ? -1 : 1;
  return `${farL}${farA}
    ${limb(hip[0], hip[1], sh[0], sh[1], 16, SHIRT)}
    ${dot(hip[0], hip[1] - 2, 9, SHORTS)}
    ${nearL}${nearA}
    ${dot(hd[0], hd[1], 10, SKIN)}
    <path d="M${hd[0] - 10} ${hd[1] - 1} Q${hd[0]} ${hd[1] - 16} ${hd[0] + 10} ${hd[1] - 1} L${hd[0] + 8} ${hd[1] - 4} Q${hd[0]} ${hd[1] - 11} ${hd[0] - 8} ${hd[1] - 4} Z" fill="${HAIR}"/>
    ${dot(hd[0] + 4 * jaw, hd[1] + 1, 1.2, INK)}`;
}

function stack(x, y) {
  return `${rect(x, y, 18, 70, STEEL2, 2)}${rect(x + 3, y + 8, 12, 10, STEEL, 1)}${rect(x + 3, y + 20, 12, 10, '#0066FF', 1)}${rect(x + 3, y + 32, 12, 10, STEEL, 1)}`;
}
function bench(x, y, w, angle) {
  const rad = angle * Math.PI / 180;
  const x2 = x + Math.cos(rad) * w, y2 = y + Math.sin(rad) * w;
  return line(x, y, x2, y2, PAD, 14) + line(x, y + 16, x, y + 36, STEEL, 4) + line(x2, y2 + 10, x2, y2 + 30, STEEL, 4);
}

const frames = {
  smith: [
    () => bench(78, 118, 120, -18) + line(70, 40, 70, 160, STEEL, 5) + line(210, 40, 210, 160, STEEL, 5) + line(70, 96, 210, 96, STEEL, 7) + man({ hx: 132, hy: 132, torso: -108, ua: -20, fa: -10, th: 70, sn: 80 }),
    () => bench(78, 118, 120, -18) + line(70, 40, 70, 160, STEEL, 5) + line(210, 40, 210, 160, STEEL, 5) + line(70, 58, 210, 58, STEEL, 7) + man({ hx: 132, hy: 132, torso: -108, ua: -70, fa: -80, th: 70, sn: 80 }),
  ],
  fly: [
    () => rect(120, 150, 50, 12, PAD) + line(145, 162, 145, 186, STEEL, 5) + line(40, 90, 110, 118, PAD, 12) + line(250, 90, 180, 118, PAD, 12) + man({ hx: 146, hy: 148, torso: -90, ua: 150, fa: 170, ua2: 30, fa2: 10, th: 80, sn: 90 }),
    () => rect(120, 150, 50, 12, PAD) + line(145, 162, 145, 186, STEEL, 5) + line(90, 100, 130, 118, PAD, 12) + line(200, 100, 162, 118, PAD, 12) + man({ hx: 146, hy: 148, torso: -90, ua: 110, fa: 140, ua2: 70, fa2: 40, th: 80, sn: 90 }),
  ],
  mdip: [
    () => rect(118, 128, 56, 14, PAD) + line(146, 142, 146, 180, STEEL, 5) + line(96, 118, 96, 150, STEEL, 6) + line(200, 118, 200, 150, STEEL, 6) + man({ hx: 146, hy: 126, torso: -90, ua: 80, fa: 90, ua2: 100, fa2: 90, th: 75, sn: 88 }),
    () => rect(118, 128, 56, 14, PAD) + line(146, 142, 146, 180, STEEL, 5) + line(96, 150, 96, 176, STEEL, 6) + line(200, 150, 200, 176, STEEL, 6) + man({ hx: 146, hy: 126, torso: -90, ua: 100, fa: 110, ua2: 80, fa2: 110, th: 75, sn: 88 }),
  ],
  latraise: [
    () => stack(36, 70) + line(54, 78, 90, 110, STEEL2, 3) + man({ hx: 150, hy: 120, torso: -90, ua: 40, fa: 20, th: 80, sn: 88, face: 'left' }),
    () => stack(36, 70) + line(54, 100, 118, 92, STEEL2, 3) + man({ hx: 150, hy: 120, torso: -90, ua: -10, fa: -20, th: 80, sn: 88, face: 'left' }),
  ],
  preacher: [
    () => line(70, 150, 150, 96, PAD, 16) + line(70, 158, 70, 186, STEEL, 5) + line(150, 104, 150, 186, STEEL, 5) + rect(150, 150, 40, 12, PAD) + man({ hx: 176, hy: 148, torso: -80, ua: -150, fa: -168, th: 78, sn: 90 }),
    () => line(70, 150, 150, 96, PAD, 16) + line(70, 158, 70, 186, STEEL, 5) + line(150, 104, 150, 186, STEEL, 5) + rect(150, 150, 40, 12, PAD) + man({ hx: 176, hy: 148, torso: -80, ua: -120, fa: -100, th: 78, sn: 90 }),
  ],
  curl: [
    () => line(118, 150, 168, 150, STEEL, 6) + man({ hx: 150, hy: 128, torso: -90, ua: 80, fa: 88, th: 82, sn: 90 }),
    () => line(128, 108, 168, 108, STEEL, 6) + man({ hx: 150, hy: 128, torso: -90, ua: 70, fa: 10, th: 82, sn: 90 }),
  ],
  pulldown: [
    () => line(150, 24, 150, 70, STEEL2, 3) + line(108, 36, 192, 36, STEEL, 6) + rect(128, 150, 44, 12, PAD) + man({ hx: 150, hy: 148, torso: -90, ua: -60, fa: -80, ua2: -120, fa2: -100, th: 80, sn: 90 }),
    () => line(150, 24, 150, 96, STEEL2, 3) + line(108, 92, 192, 92, STEEL, 6) + rect(128, 150, 44, 12, PAD) + man({ hx: 150, hy: 148, torso: -90, ua: 20, fa: 40, ua2: 160, fa2: 140, th: 80, sn: 90 }),
  ],
  tbar: [
    () => line(40, 150, 200, 150, STEEL, 6) + man({ hx: 120, hy: 118, torso: -20, ua: 20, fa: 10, th: 70, sn: 80 }),
    () => line(40, 150, 200, 118, STEEL, 6) + man({ hx: 120, hy: 118, torso: -20, ua: -20, fa: -40, th: 70, sn: 80 }),
  ],
  dsrow: [
    () => line(48, 108, 130, 128, PAD, 14) + line(48, 118, 48, 184, STEEL, 5) + rect(148, 156, 52, 12, PAD) + line(128, 130, 96, 142, STEEL, 5) + line(128, 130, 158, 142, STEEL, 5) + man({ hx: 178, hy: 154, torso: -35, ua: 175, fa: 190, th: 88, sn: 96 }),
    () => line(48, 108, 130, 128, PAD, 14) + line(48, 118, 48, 184, STEEL, 5) + rect(148, 156, 52, 12, PAD) + line(160, 136, 128, 158, STEEL, 5) + line(160, 136, 198, 158, STEEL, 5) + man({ hx: 178, hy: 154, torso: -35, ua: 130, fa: 160, th: 88, sn: 96 }),
  ],
  cablerow: [
    () => stack(28, 80) + line(46, 100, 110, 124, STEEL2, 3) + rect(150, 150, 50, 12, PAD) + line(120, 162, 120, 186, STEEL, 4) + man({ hx: 170, hy: 148, torso: -80, ua: 170, fa: 180, th: 70, sn: 85 }),
    () => stack(28, 80) + line(46, 110, 150, 124, STEEL2, 3) + rect(150, 150, 50, 12, PAD) + line(120, 162, 120, 186, STEEL, 4) + man({ hx: 170, hy: 148, torso: -80, ua: 120, fa: 150, th: 70, sn: 85 }),
  ],
  rope: [
    () => stack(40, 30) + line(58, 36, 120, 70, STEEL2, 3) + line(58, 36, 150, 70, STEEL2, 3) + man({ hx: 150, hy: 120, torso: -90, ua: 40, fa: 70, ua2: 140, fa2: 110, th: 82, sn: 90 }),
    () => stack(40, 30) + line(58, 70, 130, 130, STEEL2, 3) + line(58, 70, 160, 130, STEEL2, 3) + man({ hx: 150, hy: 120, torso: -90, ua: 80, fa: 100, ua2: 100, fa2: 80, th: 82, sn: 90 }),
  ],
  ohrope: [
    () => stack(36, 90) + line(54, 100, 150, 70, STEEL2, 3) + man({ hx: 160, hy: 128, torso: -90, ua: -80, fa: -40, th: 82, sn: 90, face: 'left' }),
    () => stack(36, 90) + line(54, 120, 168, 48, STEEL2, 3) + man({ hx: 160, hy: 128, torso: -90, ua: -100, fa: -80, th: 82, sn: 90, face: 'left' }),
  ],
  revfly: [
    () => line(80, 100, 150, 124, PAD, 14) + rect(150, 150, 40, 12, PAD) + man({ hx: 168, hy: 148, torso: -16, ua: 10, fa: 20, th: 80, sn: 90 }),
    () => line(80, 100, 150, 124, PAD, 14) + rect(150, 150, 40, 12, PAD) + man({ hx: 168, hy: 148, torso: -16, ua: -40, fa: -20, th: 80, sn: 90 }),
  ],
  legpress: [
    () => rect(150, 118, 46, 16, PAD) + line(196, 126, 250, 100, STEEL, 8) + line(196, 134, 196, 180, STEEL, 5) + man({ hx: 168, hy: 116, torso: -40, ua: 40, fa: 70, th: 10, sn: 8 }),
    () => rect(150, 118, 46, 16, PAD) + line(196, 126, 268, 118, STEEL, 8) + line(196, 134, 196, 180, STEEL, 5) + man({ hx: 168, hy: 116, torso: -40, ua: 50, fa: 80, th: -10, sn: -8 }),
  ],
  sldl: [
    () => stack(24, 64) + rect(108, 146, 78, 14, PAD) + line(146, 160, 146, 188, STEEL, 5) + line(78, 172, 130, 158, STEEL, 6) + line(186, 128, 214, 108, PAD, 14) + man({ hx: 148, hy: 144, torso: -35, ua: 15, fa: 35, th: 62, sn: 74 }),
    () => stack(24, 64) + rect(108, 146, 78, 14, PAD) + line(146, 160, 146, 188, STEEL, 5) + line(78, 172, 130, 158, STEEL, 6) + line(186, 102, 216, 82, PAD, 14) + man({ hx: 148, hy: 144, torso: -85, ua: 0, fa: 20, th: 62, sn: 74 }),
  ],
  legext: [
    () => rect(110, 120, 60, 14, PAD) + line(170, 134, 170, 180, STEEL, 5) + line(176, 128, 230, 128, STEEL, 5) + line(214, 120, 236, 120, PAD, 10) + man({ hx: 140, hy: 118, torso: -90, ua: 30, fa: 50, th: 10, sn: 8 }),
    () => rect(110, 120, 60, 14, PAD) + line(170, 134, 170, 180, STEEL, 5) + line(176, 128, 240, 100, STEEL, 5) + line(226, 96, 248, 96, PAD, 10) + man({ hx: 140, hy: 118, torso: -90, ua: 30, fa: 50, th: -30, sn: -40 }),
  ],
  legcurl: [
    () => rect(110, 120, 64, 14, PAD) + line(174, 134, 174, 180, STEEL, 5) + line(150, 150, 210, 160, STEEL, 5) + line(200, 152, 222, 152, PAD, 10) + man({ hx: 140, hy: 118, torso: -90, ua: 20, fa: 40, th: 20, sn: 30 }),
    () => rect(110, 120, 64, 14, PAD) + line(174, 134, 174, 180, STEEL, 5) + line(150, 150, 190, 130, STEEL, 5) + line(180, 122, 202, 122, PAD, 10) + man({ hx: 140, hy: 118, torso: -90, ua: 20, fa: 40, th: 20, sn: 110 }),
  ],
  adduct: [
    () => rect(120, 140, 56, 14, PAD) + line(148, 154, 148, 186, STEEL, 5) + line(100, 130, 130, 146, PAD, 10) + line(196, 130, 166, 146, PAD, 10) + man({ hx: 148, hy: 138, torso: -90, ua: 20, fa: 40, th: 40, sn: 70, th2: 140, sn2: 110 }),
    () => rect(120, 140, 56, 14, PAD) + line(148, 154, 148, 186, STEEL, 5) + line(120, 150, 140, 150, PAD, 10) + line(176, 150, 156, 150, PAD, 10) + man({ hx: 148, hy: 138, torso: -90, ua: 20, fa: 40, th: 70, sn: 85, th2: 110, sn2: 95 }),
  ],
  calf: [
    () => line(90, 168, 200, 168, STEEL, 8) + line(150, 40, 150, 90, STEEL, 5) + line(120, 48, 180, 48, PAD, 12) + man({ hx: 150, hy: 120, torso: -90, ua: 20, fa: 40, th: 88, sn: 92 }),
    () => line(90, 168, 200, 168, STEEL, 8) + line(150, 28, 150, 78, STEEL, 5) + line(120, 36, 180, 36, PAD, 12) + man({ hx: 150, hy: 104, torso: -90, ua: 20, fa: 40, th: 80, sn: 70 }),
  ],
  abcrunch: [
    () => rect(120, 140, 60, 14, PAD) + line(150, 154, 150, 186, STEEL, 5) + line(168, 110, 196, 90, PAD, 12) + man({ hx: 146, hy: 138, torso: -50, ua: 10, fa: 40, th: 70, sn: 85 }),
    () => rect(120, 140, 60, 14, PAD) + line(150, 154, 150, 186, STEEL, 5) + line(160, 96, 188, 80, PAD, 12) + man({ hx: 146, hy: 138, torso: -80, ua: -10, fa: 20, th: 70, sn: 85 }),
  ],
};

const wrap = body => `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" width="300" height="200">
  <rect width="300" height="200" fill="#05070e"/>
  ${body}
</svg>`;

for (const [key, pair] of Object.entries(frames)) {
  pair.forEach((fn, i) => writeFileSync(join(outDir, `${key}-${i}.svg`), wrap(fn())));
}
console.log('drew', Object.keys(frames).length * 2, 'frames');
