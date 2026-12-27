/* PEAK Fitness — single-file app. Data lives in localStorage on this device. */
(function () {
'use strict';

/* ================= Utilities ================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
const round1 = n => Math.round(n * 10) / 10;
const fmt = (n, d = 1) => { const r = Math.round(n * Math.pow(10, d)) / Math.pow(10, d); return r.toLocaleString('en-GB', { maximumFractionDigits: d }); };
const fmtInt = n => Math.round(n).toLocaleString('en-GB');
const titleCase = s => s.trim().replace(/\s+/g, ' ').replace(/\b([a-z])/g, m => m.toUpperCase());
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
let CLOCK = 0; // test-only clock offset in ms (window.PEAK.setClock)
const now = () => new Date(Date.now() + CLOCK);
const today = () => iso(now());
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
function isoWeek(dateStr) {
  const d = parseISO(dateStr || today());
  const utc = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  return Math.ceil((((utc - yearStart) / 86400000) + 1) / 7);
}
const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 864e5);
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DOWL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const shortDate = s => { const d = parseISO(s); return d.getDate() + ' ' + MON[d.getMonth()]; };
const dayLabel = s => { const t = today(); if (s === t) return 'Today'; if (s === addDays(t, -1)) return 'Yesterday'; if (s === addDays(t, 1)) return 'Tomorrow'; const d = parseISO(s); return DOW[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; };
const longDate = s => { const d = parseISO(s); return DOWL[d.getDay()] + ' ' + d.getDate() + ' ' + MONL[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); };
const signed = (n, d = 1) => (n > 0 ? '+' : n < 0 ? '−' : '±') + fmt(Math.abs(n), d);
const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

const I = {
  chev: '<svg class="chev" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
  chevR: '<svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength="20"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  trend: '<svg viewBox="0 0 24 24"><path d="M3 17l5-5 4 3 8-8M15 7h5v5"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
  scale: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 9.5a4 4 0 0 1 6 0l-2 2.5"/></svg>',
  bulb: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.2 11.1c.5.4.9 1 .9 1.6V17h4.6v-1.3c0-.6.4-1.2.9-1.6A6 6 0 0 0 12 3z"/></svg>',
};

/* ================= Store ================= */
const KEY = 'peakfit.data.v1';
/* Adnan's 7-day meals. Breakfast, lunch and dinner only. Snacks stay empty. */
const WEEK_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const mealLine = (tag, name, items) => ({ id: tag, tag, name, items, cals: 0, p: 0, c: 0, f: 0 });
const WEEK_PLAN = {
  Monday: [
    mealLine('breakfast', 'Breakfast', '5 eggs, 500g potatoes'),
    mealLine('lunch', 'Lunch', '150g chicken breast, 250g rice, broccoli'),
    mealLine('dinner', 'Dinner', '500g sweet potato, 150g beef, carrots, broccoli'),
  ],
  Tuesday: [
    mealLine('breakfast', 'Breakfast', '2 tuna cans, 350g rice, mayonnaise, sweet corn'),
    mealLine('lunch', 'Lunch', '500g potatoes, 1 chicken breast'),
    mealLine('dinner', 'Dinner', '500g potatoes, 1 steak, broccoli'),
  ],
  Wednesday: [
    mealLine('breakfast', 'Breakfast', '5 eggs, 500g potatoes'),
    mealLine('lunch', 'Lunch', '150g chicken breast, 250g rice, broccoli'),
    mealLine('dinner', 'Dinner', '500g sweet potato, 150g beef, carrots, broccoli'),
  ],
  Thursday: [
    mealLine('breakfast', 'Breakfast', '3 eggs, 500g potatoes'),
    mealLine('lunch', 'Lunch', '200g salmon, 300g rice'),
    mealLine('dinner', 'Dinner', '600g sweet potato, 270g white fish'),
  ],
  Friday: [
    mealLine('breakfast', 'Breakfast', '4 eggs, 500g potatoes'),
    mealLine('lunch', 'Lunch', '150g chicken breast, 250g rice, broccoli'),
    mealLine('dinner', 'Dinner', '150g chicken breast, 250g rice, broccoli'),
  ],
  Saturday: [
    mealLine('breakfast', 'Breakfast', '5 eggs, 500g potatoes'),
    mealLine('lunch', 'Lunch', '600g potatoes, 270g white fish'),
    mealLine('dinner', 'Dinner', '500g potatoes, 1 steak, broccoli'),
  ],
  Sunday: [
    mealLine('breakfast', 'Breakfast', '2 tuna cans, 350g rice, mayonnaise, sweet corn'),
    mealLine('lunch', 'Lunch', '150g chicken breast, 250g rice, broccoli'),
    mealLine('dinner', 'Dinner', '500g sweet potato, 150g beef, cottage cheese, broccoli'),
  ],
};
const weekdayOf = date => DOWL[parseISO(date).getDay()];
const planForDate = date => (WEEK_PLAN[weekdayOf(date)] || []).map(m => Object.assign({ done: false }, m));
const SEED_PLAN = () => planForDate(today());
const SEED_TARGETS = () => ({ kcal: 0, p: 0, c: 0, f: 0 });

/* Adnan's Push / Pull / Legs. Order, sets, reps and rest are fixed. */
const CYCLE = ['push', 'pull', 'legs', 'rest'];
const DAYNAME = { push: 'Push', pull: 'Pull', legs: 'Legs', rest: 'Rest', empty: 'Workout' };
const SPLIT = {
  push: { title: 'PUSH', muscles: 'Chest, shoulders, biceps', line: 'Incline press and chest, then shoulders and biceps.' },
  pull: { title: 'PULL', muscles: 'Back, triceps, rear delts', line: 'Pulls first. Then triceps and rear delts.' },
  legs: { title: 'LEGS', muscles: 'Quads, hamstrings, adductors, calves, abs', line: 'Press and hinge, then the legs, calves, and abs.' },
};
const EX = (name, sets, reps, repText, rest, muscles, pose, how, cues, mistakes, easier, harder, alias) =>
  ({ name, sets, reps, repText, rest, muscles, pose, how, cues, mistakes, easier, harder, alias: alias || [] });
const LIB = {
  smith: EX('Incline Smith Machine Press', 2, 8, '8', 180, 'Upper chest, front delts, triceps', 'smith',
    ['Bar straight up and down.'],
    ['Bar straight up and down.'],
    ['Bench too steep, so the shoulders take over.', 'Bouncing the bar off the chest.', 'Lifting the hips to finish the rep.'],
    'A higher seat, or a lighter load.', 'Pause on the chest, or slow the lowering to three seconds.', ['Smith Machine Incline Bench Press', 'Smith Incline Bench Press']),
  fly: EX('Pec Deck', 2, 8, '8', 180, 'Chest', 'fly',
    ['Back flat on the seat. Elbows soft bent, like a chicken wing.'],
    ['Back flat on the seat. Elbows soft bent, like a chicken wing.'],
    ['Straightening the arms and turning it into a press.', 'Bouncing at the stretch.', 'Shrugging to move the weight.'],
    'A smaller range, or a lighter pin.', 'A one-second squeeze when the handles meet.', ['Machine Seated Chest Fly', 'Butterfly', 'Pec Deck Machine']),
  mdip: EX('Machine Seated Dip', 2, 8, '8', 180, 'Triceps, chest', 'mdip',
    ['Sit with your back on the pad and grip the handles at your sides.', 'Press down until the arms are straight, then control the handles back up until the elbows are about 90 degrees.', 'Breathe out as you press and in as the handles come back up.'],
    ['Back stays on the pad.', 'Elbows point back, not straight out.', 'Stop the return at about 90 degrees. Don’t let the shoulders roll forward.'],
    ['Shrugging as you press.', 'Snapping the elbows straight.', 'Letting the handles fly back up.'],
    'A lighter pin, or a smaller range.', 'A pause with the arms straight, or a slower return.', ['Dip Machine', 'Seated Dip Machine', 'Machine Dip']),
  latraise: EX('Cable Lateral Raise', 2, 8, '8', 180, 'Side delts', 'latraise',
    ['Cable starts at knee height. One arm, wrist wrap, pulling out to the side.'],
    ['Cable starts at knee height. One arm, wrist wrap, pulling out to the side.'],
    ['Swinging from the hips.', 'Shrugging the shoulder to the ear.', 'Bending the arm more as the set gets hard.'],
    'A lighter pin, or a seated cable raise.', 'A pause at the top.', ['Cable Lateral Raises']),
  dblat: EX('Dumbbell Lateral Raise', 2, 8, '8', 180, 'Side delts', 'dblat',
    ['Dumbbells slightly in front of the body.'],
    ['Dumbbells slightly in front of the body.'],
    ['Swinging the dumbbells up.', 'Shrugging the shoulders to the ears.', 'Bending the arms more as the set gets hard.'],
    'Lighter dumbbells.', 'A pause at the top.', ['Dumbbell Lateral Raises', 'Dumbbell Side Raise']),
  preacher: EX('Machine Seated Preacher Curl', 2, 8, '8', 180, 'Biceps', 'preacher',
    ['Armpits resting on the pad.'],
    ['Armpits resting on the pad.'],
    ['Lifting the arms off the pad.', 'Dropping the weight at the bottom.', 'Cutting the range short.'],
    'A lighter pin.', 'A slower lower, or a pause at the bottom.', ['Machine Preacher Curl', 'Preacher Curl', 'Machine Preacher Curls']),
  curl: EX('Standing Bicep Curl', 2, 8, '8', 180, 'Biceps', 'curl',
    ['Lean into the working arm, alternating sides.'],
    ['Lean into the working arm, alternating sides.'],
    ['Swinging the weight up.', 'Letting the elbows drift forward.', 'Cutting the lower short.'],
    'A lighter load.', 'A slower lower.', ['Standing Curl', 'Bicep Curl', 'Barbell Curl']),
  pulldown: EX('Wide Grip Lat Pulldown', 2, 8, '8', 180, 'Lats, biceps', 'pulldown',
    ['Elbows come straight down. Back straight.'],
    ['Elbows come straight down. Back straight.'],
    ['Yanking with the lower back.', 'Pulling the bar behind the head.', 'Half reps that never straighten the arms.'],
    'A band pulldown, or a lighter pin.', 'A slower return, or a pause at the chest.', ['Lat Pulldown', 'Wide-Grip Lat Pulldown']),
  tbar: EX('T-Bar Row', 2, 8, '8', 180, 'Mid back, lats', 'tbar',
    ['Stand over the bar and hinge until the back is flat and the chest is up.', 'Pull the handle to the lower chest, squeeze, then lower until the arms are straight.', 'Breathe out as you pull and in as you lower.'],
    ['The bar stays close to the body.', 'The hinge stays the same the whole set.', 'Don’t jerk the weight up with the lower back.'],
    ['Standing up as you pull.', 'Rounding the back.', 'Half reps that never reach the chest.'],
    'A lighter load.', 'A pause at the chest.', ['T Bar Row', 'T-Bar Row with Handle']),
  dsrow: EX('Diverging Seated Row', 2, 8, '8', 180, 'Mid back, lats', 'dsrow',
    ['Elbows stay up. Never snap them down.'],
    ['Elbows stay up. Never snap them down.'],
    ['Leaning back off the pad.', 'Pulling the handles straight up instead of back toward the hips.', 'Letting the weight drop instead of controlling it back.'],
    'A lighter load.', 'A slower return.', ['Diverging Row', 'Diverging Seated Machine Row']),
  cablerow: EX('Cable Seated Row', 2, 8, '8', 180, 'Mid back, lats, biceps', 'cablerow',
    ['One arm. Pull to the side, and stop at the back.'],
    ['One arm. Pull to the side, and stop at the back.'],
    ['Rocking back and forth to use momentum.', 'Pulling so high it becomes a shrug.', 'Cutting the reach short.'],
    'A lighter pin.', 'A pause at the ribs, or a slower reach.', ['Seated Cable Row', 'Seated Cable Rows']),
  rope: EX('Cable Rope Tricep Extension', 2, 8, '8', 180, 'Triceps', 'rope',
    ['Tucked to the chest, hinged forward, straight down, elbows locked.'],
    ['Tucked to the chest, hinged forward, straight down, elbows locked.'],
    ['Using one rope, which shortens the range.', 'Letting the elbows drift forward.', 'Leaning over the cable to use bodyweight.'],
    'A lighter pin.', 'A pause at the bottom with the hands apart.', ['Rope Tricep Extension', 'Triceps Pushdown']),
  ohrope: EX('Cable Rope Overhead Triceps Extension', 2, 8, '8', 180, 'Triceps', 'ohrope',
    ['Rope over the head, turned away, lunged forward, elbows forward and tucked.'],
    ['Rope over the head, turned away, lunged forward, elbows forward and tucked.'],
    ['Turning to face the stack.', 'Letting the elbows flare out to the sides.', 'Cutting the stretch short behind the head.'],
    'A lighter pin.', 'A pause with the arms straight overhead.', ['Triceps Overhead Extension with Rope', 'Cable Rope Overhead Tricep Extension']),
  revfly: EX('Machine Seated Single Arm Reverse Fly', 2, 8, '8', 180, 'Rear delts, upper back', 'revfly',
    ['Sit sideways. Cross the arm to the opposite handle for a full range.'],
    ['Sit sideways. Cross the arm to the opposite handle for a full range.'],
    ['Using the lower back to swing.', 'Turning it into a row.', 'Going so heavy the arm never reaches the shoulder.'],
    'Both arms together on a lighter pin.', 'A pause with the arm out to the side.', ['Reverse Fly', 'Rear Delt Fly']),
  legpress: EX('Machine Seated Leg Press', 2, 8, '8', 180, 'Quads, glutes', 'legpress',
    ['Sit with your back on the pad and your feet on the plate, about shoulder width.', 'Lower until the knees are about 90 degrees, then press until the legs are straight without locking hard.', 'Breathe in as the plate comes back and out as you press.'],
    ['Back stays on the pad.', 'Knees track over the toes.', 'Don’t lock the knees hard.'],
    ['Letting the lower back peel off the pad.', 'Locking the knees with a snap.', 'A range so short the quads never work.'],
    'A lighter pin.', 'A pause with the knees bent.', ['Leg Press', 'Leg Press Machine', 'Angled Machine Leg Press', 'Angled Leg Press']),
  sldl: EX('Straight Leg Deadlift', 2, 8, '8', 180, 'Hamstrings, lower back', 'sldl',
    ['Stand with the bar close, feet about hip width, and a soft knee bend that stays the same.', 'Hinge at the hips and lower the bar along the legs until the hamstrings stretch, with the back flat.', 'Stand up by driving the hips through. The bar stays close the whole rep.', 'Breathe in as you lower and out as you stand up.'],
    ['The knee bend stays the same. Don’t squat it.', 'Back stays flat. Don’t round it.', 'The bar stays against the legs.'],
    ['Rounding the back to reach lower.', 'Bending the knees more as the set gets hard.', 'Jerking the bar off the floor.'],
    'A lighter bar, or stop higher.', 'A slower lower, or a pause at the bottom.', ['Straight-Leg Deadlift', 'Barbell Straight Leg Deadlift', 'Stiff-Legged Barbell Deadlift', 'Stiff Leg Deadlift', 'Machine Seated Back Extension', '45° Back Extension', '45 Back Extension', '45 Degree Back Extension', 'Back Extension', 'Hyperextension']),
  legext: EX('Machine Seated Leg Extension', 2, 8, '8', 180, 'Quads', 'legext',
    ['Sit tall, the pad on the lower shins, knees in line with the machine’s pivot.', 'Straighten the knees, squeeze, then lower until the knees are bent again.', 'Breathe out as you straighten and in as you lower.'],
    ['Don’t swing the stack.', 'Hips stay down on the seat.', 'Control the lower. Don’t drop the weight.'],
    ['Kicking the weight up.', 'Lifting the hips off the seat.', 'Cutting the bend short.'],
    'A lighter pin.', 'A pause with the legs straight.', ['Leg Extension', 'Leg Extensions']),
  legcurl: EX('Machine Seated Leg Curl', 2, 8, '8', 180, 'Hamstrings', 'legcurl',
    ['Sit with the pad on the back of the ankles and the thighs supported. Start with the legs nearly straight.', 'Curl the heels under the seat, squeeze, then let the weight return until the knees are almost straight.', 'Breathe out as you curl and in as the legs straighten.'],
    ['Hips stay down. Don’t lift them to cheat the pad.', 'Squeeze at the shortest point.', 'A full stretch at the start of each rep.'],
    ['Swinging the stack.', 'Cutting the stretch short.', 'Letting the hips rise off the seat.'],
    'A lighter pin.', 'A two-second squeeze at the bottom.', ['Seated Leg Curl']),
  adduct: EX('Machine Seated Hip Adduction', 2, 8, '8', 180, 'Adductors', 'adduct',
    ['Sit tall, pads on the insides of the knees, legs open.', 'Squeeze the legs together, then let them open again under control.', 'Breathe out as you squeeze and in as the legs open.'],
    ['Sit tall. Don’t lean to one side.', 'A short squeeze when the legs meet.', 'The return is slow. Don’t let the stack yank the legs open.'],
    ['Using momentum.', 'A range so small the inner thighs never work.', 'Pulling with the hands.'],
    'A lighter pin, or a smaller range.', 'A pause when the legs meet.', ['Thigh Adductor', 'Hip Adduction']),
  calf: EX('Machine Calf Press', 2, 8, '8', 180, 'Calves', 'calf',
    ['Sit in the press with the balls of your feet on the lower edge of the plate and your heels free.', 'Point the toes to press the plate, pause, then let the heels drop until you feel a stretch.', 'Knees stay softly straight. Don’t bounce.'],
    ['Balls of the feet on the plate. Heels free.', 'Knees stay softly straight.', 'Pause at the top. A full stretch at the bottom.'],
    ['Bouncing.', 'Bending the knees and using the quads.', 'A tiny range of motion.'],
    'A lighter load.', 'A pause at the top, or one leg at a time.', ['Calf Press', 'Machine Standing Calf Raise', 'Standing Calf Raise', 'Standing Calf Raises']),
  abcrunch: EX('Machine Ab Crunch', 2, 8, '8', 180, 'Abs', 'abcrunch',
    ['Sit in the machine with the pads on your chest or shoulders and your feet anchored.', 'Curl the ribs toward the hips, then return under control until the torso is tall.', 'Breathe out as you crunch and in as you return.'],
    ['The hips stay down. The spine curls.', 'Don’t pull with the arms.', 'A short squeeze at the shortest point.'],
    ['Yanking the pads with the hands.', 'Lifting the hips off the seat.', 'Bouncing through the rep.'],
    'A lighter pin.', 'A pause at the shortest point.', ['Ab Crunch Machine', 'Ab Crunch', 'Seated Ab Crunch']),
};
const TX = key => { const x = LIB[key]; return { id: uid(), key, name: x.name, sets: x.sets, reps: x.reps, rest: x.rest, note: '' }; };
const LEG_BASE = ['legpress', 'sldl', 'legext', 'legcurl', 'adduct', 'calf', 'abcrunch'];
function renameLegPress(templates) {
  if (!templates) return false;
  let changed = false;
  ['push', 'pull', 'legs'].forEach(day => {
    (templates[day] || []).forEach(t => {
      if (!t) return;
      const angled = normExName(t.name) === 'angled machine leg press' || normExName(t.name) === 'angled leg press';
      if (t.key !== 'legpress' && !angled) return;
      const lib = LIB.legpress;
      if (t.name !== lib.name || t.key !== 'legpress') {
        t.name = lib.name;
        t.key = 'legpress';
        changed = true;
      }
    });
  });
  return changed;
}
function renameHinge(templates) {
  if (!templates) return false;
  const old = new Set(['barbell straight leg deadlift', 'stiff legged barbell deadlift', 'stiff leg deadlift', 'straight leg deadlift']);
  let changed = false;
  ['push', 'pull', 'legs'].forEach(day => {
    (templates[day] || []).forEach(t => {
      if (!t) return;
      if (t.key !== 'sldl' && !old.has(normExName(t.name))) return;
      const lib = LIB.sldl;
      if (t.name !== lib.name || t.key !== 'sldl') {
        t.name = lib.name;
        t.key = 'sldl';
        changed = true;
      }
    });
  });
  return changed;
}
function renameCalf(templates) {
  if (!templates) return false;
  const old = new Set(['machine standing calf raise', 'standing calf raise', 'standing calf raises']);
  let changed = false;
  ['push', 'pull', 'legs'].forEach(day => {
    (templates[day] || []).forEach(t => {
      if (!t) return;
      if (t.key !== 'calf' && !old.has(normExName(t.name))) return;
      const lib = LIB.calf;
      if (t.name !== lib.name || t.key !== 'calf') {
        t.name = lib.name;
        t.key = 'calf';
        changed = true;
      }
    });
  });
  return changed;
}
const SEED_TEMPLATES = () => ({
  push: ['smith', 'fly', 'latraise', 'curl', 'dblat', 'preacher'].map(TX),
  pull: ['dsrow', 'pulldown', 'cablerow', 'rope', 'ohrope', 'revfly'].map(TX),
  legs: LEG_BASE.map(TX),
});
const OLD_PROGRAMME = new Set(['barbell bench press', 'seated overhead press', 'incline dumbbell press', 'dumbbell lateral raise', 'cable triceps pushdown', 'overhead triceps extension', 'barbell deadlift', 'lat pulldown', 'seated cable row', 'face pull', 'dumbbell curl', 'hammer curl', 'barbell back squat', 'romanian deadlift', 'leg press', 'seated leg curl', 'standing calf raise', 'cable crunch']);
const PREVIOUS_PPL = new Set(['smith machine incline bench press', 'machine seated chest fly', 'dip', 'cable lateral raise', 'machine preacher curl', 'wide grip lat pulldown', 't bar row', 'cable seated row', 'cable rope tricep extension', 'barbell skullcrusher', 'machine seated single arm reverse fly', 'angled machine leg press', 'barbell straight leg deadlift', 'machine seated leg extension', 'machine seated leg curl', 'machine seated hip adduction', 'machine standing calf raise']);
function normExName(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
function programmeSignature(templates) {
  return ['push', 'pull', 'legs'].map(d => (templates[d] || []).map(t => [normExName(t.name), num(t.sets), num(t.reps), num(t.rest)].join(':')).join('|')).join('||');
}
function isNamedProgramme(templates, names, expect) {
  return ['push', 'pull', 'legs'].every(d => {
    const list = templates[d] || [];
    return list.length === expect[d] && list.every(t => names.has(normExName(t.name)));
  });
}
const TBAR_PPL = new Set(['smith machine incline bench press', 'machine seated chest fly', 'machine seated dip', 'cable lateral raise', 'machine preacher curl', 'wide grip lat pulldown', 't bar row', 'cable seated row', 'cable rope tricep extension', 'cable rope overhead triceps extension', 'machine seated single arm reverse fly', 'angled machine leg press', 'barbell straight leg deadlift', 'machine seated leg extension', 'machine seated leg curl', 'machine seated hip adduction', 'machine standing calf raise']);
function isOldProgramme(templates) {
  return isNamedProgramme(templates, OLD_PROGRAMME, { push: 6, pull: 6, legs: 6 });
}
function isTbarPpl(templates) {
  return isNamedProgramme(templates, TBAR_PPL, { push: 5, pull: 6, legs: 6 });
}
const CSROW_PPL = new Set(['smith machine incline bench press', 'machine seated chest fly', 'machine seated dip', 'cable lateral raise', 'machine preacher curl', 'wide grip lat pulldown', 'chest supported machine row', 'cable seated row', 'cable rope tricep extension', 'cable rope overhead triceps extension', 'machine seated single arm reverse fly', 'angled machine leg press', 'barbell straight leg deadlift', 'machine seated leg extension', 'machine seated leg curl', 'machine seated hip adduction', 'machine standing calf raise']);
function isCsrowPpl(templates) {
  return isNamedProgramme(templates, CSROW_PPL, { push: 5, pull: 6, legs: 6 });
}
const DSROW_PPL = new Set(['smith machine incline bench press', 'machine seated chest fly', 'machine seated dip', 'cable lateral raise', 'machine preacher curl', 'wide grip lat pulldown', 'diverging seated row', 'cable seated row', 'cable rope tricep extension', 'cable rope overhead triceps extension', 'machine seated single arm reverse fly', 'angled machine leg press', 'barbell straight leg deadlift', 'machine seated leg extension', 'machine seated leg curl', 'machine seated hip adduction', 'machine standing calf raise']);
function isDsrowPpl(templates) {
  return isNamedProgramme(templates, DSROW_PPL, { push: 5, pull: 6, legs: 6 });
}
function isPreviousPpl(templates) {
  return isNamedProgramme(templates, PREVIOUS_PPL, { push: 5, pull: 6, legs: 6 });
}
function isCurrentPpl(templates) {
  const keys = d => (templates && templates[d] || []).map(t => t && t.key);
  if (keys('push').join(',') !== 'smith,fly,mdip,latraise,preacher') return false;
  if (keys('pull').join(',') !== 'pulldown,dsrow,cablerow,rope,ohrope,revfly') return false;
  const legs = keys('legs');
  return legs.slice(0, 6).join(',') === 'legpress,sldl,legext,legcurl,adduct,calf' && legs.includes('abcrunch');
}
function isPushWithoutDips(templates) {
  const keys = (templates && templates.push || []).map(t => t && t.key);
  return keys.join(',') === 'smith,fly,latraise,curl,dblat,preacher';
}
function isDipPush(templates) {
  const keys = (templates && templates.push || []).map(t => t && t.key);
  return keys.join(',') === 'smith,fly,mdip,latraise,curl,dblat,preacher';
}
function dropPushDip(templates) {
  if (!templates || !Array.isArray(templates.push)) return false;
  const next = templates.push.filter(t => t && t.key !== 'mdip' && normExName(t.name) !== 'machine seated dip');
  if (next.length === templates.push.length) return false;
  templates.push = next;
  return true;
}
function isPushDipExercise(ex) {
  if (!ex) return false;
  if (ex.key === 'mdip') return true;
  const name = normExName(ex.name);
  return name === 'machine seated dip' || name === 'seated dip' || name === 'dip machine' || name === 'machine dip' || name === 'seated dip machine';
}

function blank() {
  return {
    version: 2,
    plan: SEED_PLAN(),                  // repeating daily meal plan
    targets: SEED_TARGETS(),            // daily kcal + macro targets
    gym: { time: '18:00', anchor: { date: today(), idx: 0 }, templates: SEED_TEMPLATES() },
    shop: { month: {}, week: {}, weekOf: '', extras: [] },
    days: {},                           // { 'YYYY-MM-DD': { meals: [ {id,name,cals,items,p,c,f,done} ] } }
    workouts: {},                       // { 'YYYY-MM-DD': { exercises: [ {id,name,sets:[{id,reps,weight}]} ] } }
    saved: [],                          // earlier sessions kept when a second workout starts the same day
    bodyweight: [],                     // [ {id,date,value} ] (kg)
    heightCm: null,                     // centimetres; both profiles show feet and inches
    bodyFat: [],                        // [ {id,date,bf} ] scale body fat %
    measure: { unit: 'in', types: ['Chest', 'Arms', 'Waist'], entries: [] }, // entries: {id,date,type,value}
    xp: { total: 0, seen: {}, celebrated: 1 },
  };
}
function normalizeAthlete(d) {
  try {
    if (!d || typeof d !== 'object') return blank();
    const b = blank(), g = d.gym && typeof d.gym === 'object' ? d.gym : {};
    const out = {
      version: 2,
      plan: Array.isArray(d.plan) ? d.plan : b.plan,
      targets: Object.assign(b.targets, d.targets || {}),
      gym: Object.assign(b.gym, g, { templates: Object.assign(b.gym.templates, g.templates || {}) }),
      shop: Object.assign(b.shop, d.shop || {}),
      days: d.days && typeof d.days === 'object' ? d.days : {},
      workouts: d.workouts && typeof d.workouts === 'object' ? d.workouts : {},
      saved: Array.isArray(d.saved) ? d.saved.filter(w => w && w.date && w.id) : [],
      bodyweight: Array.isArray(d.bodyweight) ? d.bodyweight : [],
      heightCm: num(d.heightCm) > 0 ? num(d.heightCm) : null,
      bodyFat: bodyFatFromSaved(d),
      measure: Object.assign(b.measure, d.measure || {}),
      xp: {
        total: d.xp && num(d.xp.total) || 0,
        seen: d.xp && d.xp.seen && typeof d.xp.seen === 'object' ? d.xp.seen : {},
        celebrated: d.xp && num(d.xp.celebrated) || 1,
      },
    };
    // Replace any older meal plan. Keep a tick only when that day's breakfast, lunch or dinner was already ticked.
    out.plan = planForDate(today());
    out.targets = SEED_TARGETS();
    Object.keys(out.days).forEach(k => {
      const day = out.days[k];
      if (!day || typeof day !== 'object') return;
      const saved = Array.isArray(day.meals) ? day.meals : [];
      day.meals = planForDate(k).map(m => {
        const hit = saved.find(x => x && x.tag === m.tag && x.items === m.items);
        return Object.assign({}, m, { done: !!(hit && hit.done) });
      });
    });
    const seedTemplates = SEED_TEMPLATES();
    const seedNames = new Set(['push', 'pull', 'legs'].flatMap(d => seedTemplates[d].map(t => normExName(t.name))));
    const newShape = { push: 6, pull: 6, legs: 7 };
    const namesMatchNew = ['push', 'pull', 'legs'].every(d => {
      const list = out.gym.templates[d] || [];
      return list.length === newShape[d] && list.every(t => seedNames.has(normExName(t.name)));
    });
    if (programmeSignature(out.gym.templates) !== programmeSignature(seedTemplates) && (isOldProgramme(out.gym.templates) || isPreviousPpl(out.gym.templates) || isTbarPpl(out.gym.templates) || isCsrowPpl(out.gym.templates) || isDsrowPpl(out.gym.templates) || isCurrentPpl(out.gym.templates) || isDipPush(out.gym.templates) || isPushWithoutDips(out.gym.templates) || namesMatchNew)) {
      out.gym.templates = seedTemplates;
    }
    dropPushDip(out.gym.templates);
    renameLegPress(out.gym.templates);
    renameHinge(out.gym.templates);
    renameCalf(out.gym.templates);
    alignLiveSessions(out.workouts, out.gym.templates);
    Object.keys(out.workouts).forEach(k => { const w = out.workouts[k]; if (w && w.tick) delete w.tick; });
    const tw = out.workouts[today()];
    if (tw && !tw.start && !(tw.exercises || []).some(e => (e.sets || []).some(s => s.done || num(s.weight) > 0))) delete out.workouts[today()];
    return out;
  } catch (e) { console.warn('PEAK: could not read saved data', e); return blank(); }
}
const STORE_KEY = 'peakfit.profiles.v1';
let STORE = null;
let ACTIVE = null;
function profileShell(id, name, role, theme, data) {
  const row = { id, name, role, theme: theme || 'dark', updatedAt: new Date().toISOString() };
  if (role === 'trainer') row.title = 'Trainer';
  else row.data = data;
  return row;
}
function persistStore() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(STORE)); }
  catch (e) { toast('Could not save — storage is full or blocked', { err: true }); }
}
const PRE_V70_BACKUP = 'peakfit.backup.pre-v70';
function keepPreV70Backup(raw) {
  if (!raw) return;
  try {
    if (localStorage.getItem(PRE_V70_BACKUP) != null) return;
    localStorage.setItem(PRE_V70_BACKUP, raw);
  } catch (_) {}
}
const PRE_V71_BACKUP = 'peakfit.backup.pre-v71';
function keepPreV71Backup(raw) {
  if (!raw) return;
  try {
    if (localStorage.getItem(PRE_V71_BACKUP) != null) return;
    localStorage.setItem(PRE_V71_BACKUP, raw);
  } catch (_) {}
}
const PRE_V72_BACKUP = 'peakfit.backup.pre-v72';
function keepPreV72Backup(raw) {
  if (!raw) return;
  try {
    if (localStorage.getItem(PRE_V72_BACKUP) != null) return;
    localStorage.setItem(PRE_V72_BACKUP, raw);
  } catch (_) {}
}
function bootProfiles() {
  const raw = localStorage.getItem(STORE_KEY);
  keepPreV70Backup(raw);
  keepPreV71Backup(raw);
  keepPreV72Backup(raw);
  if (raw) {
    try { STORE = JSON.parse(raw); } catch (_) { STORE = null; }
  }
  let dirty = false;
  if (!STORE || !STORE.profiles || !STORE.profiles.adnan) {
    let adnan = blank(), theme = 'dark';
    try {
      const leg = localStorage.getItem(KEY);
      if (leg) adnan = normalizeAthlete(JSON.parse(leg));
      theme = localStorage.getItem('peakfit.theme') || theme;
    } catch (_) {}
    STORE = {
      version: 1,
      activeId: null,
      picked: false,
      profiles: {
        adnan: profileShell('adnan', 'Adnan', 'athlete', theme, adnan),
        adam: profileShell('adam', 'Adam', 'athlete', 'dark', blank()),
        ali: profileShell('ali', 'Ali', 'athlete', 'dark', blank()),
        ismail: profileShell('ismail', 'Ismail', 'trainer', 'dark'),
      },
    };
    dirty = true;
  }
  if (!STORE.profiles.adam) { STORE.profiles.adam = profileShell('adam', 'Adam', 'athlete', 'dark', blank()); dirty = true; }
  if (!STORE.archive || !STORE.archive.adam) {
    STORE.archive = STORE.archive || {};
    STORE.archive.adam = JSON.parse(JSON.stringify(STORE.profiles.adam));
    dirty = true;
  }
  if (STORE.profiles.adam) STORE.profiles.adam.hidden = true;
  if (!STORE.profiles.ali) {
    const theme = (STORE.profiles.adam && STORE.profiles.adam.theme) || 'dark';
    STORE.profiles.ali = profileShell('ali', 'Ali', 'athlete', theme, blank());
    dirty = true;
  }
  if (STORE.profiles.ali) STORE.profiles.ali.name = 'Ali';
  if (STORE.activeId === 'adam') { STORE.activeId = 'ali'; dirty = true; }
  if (!STORE.profiles.ismail) { STORE.profiles.ismail = profileShell('ismail', 'Ismail', 'trainer', 'dark'); dirty = true; }
  if (STORE.profiles.ismail && STORE.profiles.ismail.role !== 'trainer') { STORE.profiles.ismail.role = 'trainer'; dirty = true; }
  if (STORE.profiles.ismail && STORE.profiles.ismail.data) { delete STORE.profiles.ismail.data; dirty = true; }
  if (STORE.activeId && STORE.profiles[STORE.activeId]) {
    if (!STORE.picked) { STORE.picked = true; dirty = true; }
  } else if (STORE.activeId || STORE.picked) {
    STORE.activeId = null;
    STORE.picked = false;
    dirty = true;
  }
  ['adnan', 'ali'].forEach(id => {
    const p = STORE.profiles[id];
    if (!p || !p.data || p.hidden) return;
    let next = normalizeAthlete(p.data);
    if (id === 'ali') next = overlayAliProgramme(next);
    const oldGym = JSON.stringify((p.data.gym && p.data.gym.templates) || {});
    const newGym = JSON.stringify(next.gym.templates || {});
    const oldPlan = JSON.stringify(p.data.plan || []);
    const newPlan = JSON.stringify(next.plan || []);
    const oldWork = JSON.stringify(p.data.workouts || {});
    const newWork = JSON.stringify(next.workouts || {});
    if (oldGym !== newGym || oldWork !== newWork || (id === 'ali' && oldPlan !== newPlan)) { p.data = next; dirty = true; }
  });
  ACTIVE = STORE.picked && STORE.activeId ? STORE.activeId : null;
  if (dirty) persistStore();
}
function overlayAliProgramme(data) {
  const src = STORE.profiles.adnan && STORE.profiles.adnan.data;
  if (!data || !src) return data;
  if (src.gym && src.gym.templates) {
    data.gym = data.gym || {};
    data.gym.templates = JSON.parse(JSON.stringify(src.gym.templates));
  }
  if (Array.isArray(src.plan)) data.plan = JSON.parse(JSON.stringify(src.plan));
  if (src.targets) data.targets = JSON.parse(JSON.stringify(src.targets));
  if (data.gym && data.gym.templates) dropPushDip(data.gym.templates);
  alignLiveSessions(data.workouts, data.gym && data.gym.templates);
  return data;
}
function load() {
  bootProfiles();
  const p = ACTIVE && STORE.profiles[ACTIVE];
  if (!p || p.role !== 'athlete' || p.hidden) return blank();
  let data = normalizeAthlete(p.data || {});
  if (ACTIVE === 'ali') data = overlayAliProgramme(data);
  return data;
}
let S = load();
function save() {
  if (!ACTIVE || !STORE.profiles[ACTIVE] || STORE.profiles[ACTIVE].role !== 'athlete') return;
  const p = STORE.profiles[ACTIVE];
  p.data = S;
  p.theme = document.documentElement.getAttribute('data-theme') || p.theme || 'dark';
  p.updatedAt = new Date().toISOString();
  persistStore();
  if (!syncing) scheduleSync();
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

/* Counters stay on the saved record so a tick is only counted once. Nothing in the UI reads them. */
function fullDay(date) {
  const day = S.days[date];
  const meals = day && Array.isArray(day.meals) ? day.meals : [];
  return meals.length > 0 && meals.every(m => m.done);
}
function streakCount(date) {
  let n = 0, d = date;
  while (fullDay(d) && n < 60) { n++; d = addDays(d, -1); }
  return n;
}
function grant(id, amount) {
  if (!S.xp) S.xp = { total: 0, seen: {}, celebrated: 1 };
  if (S.xp.seen[id]) return false;
  S.xp.seen[id] = amount;
  S.xp.total += amount;
  return true;
}
function noteDay(date) {
  if (!fullDay(date)) return;
  grant('day:' + date, 50);
  const streak = streakCount(date);
  if (streak >= 2) grant('streak:' + date, 15 * Math.min(streak, 10));
}

/* UI state (not persisted except tab) */
const U = {
  tab: 'gym',
  mealsDate: today(), gymDate: today(), period: '30',
  open: new Set(), measType: null, lastExercise: null,
  mealsMode: localStorage.getItem('peakfit.mealsMode') === 'shop' ? 'shop' : 'meals', shopFilter: 'all', sumOpen: false, tplEdit: null, hintIdx: 0,
};
const HV = {
  routinesOpen: true, routine: null, feedMore: {}, restPick: null, addEx: false, settings: false, discard: false,
  exName: null, exTab: 'summary', exMetric: 'weight', weekMetric: 'volume', weekRange: '3M',
  pane: null, measRange: '3M', measKind: 'bw', exSearch: '', calMonth: null, logSheet: null,
};

/* ================= Meals model ================= */
function getMeals(date) {
  const base = planForDate(date);
  const saved = S.days[date] && Array.isArray(S.days[date].meals) ? S.days[date].meals : [];
  return base.map(m => {
    const hit = saved.find(x => x && (x.tag === m.tag || x.id === m.id));
    return Object.assign({}, m, { done: !!(hit && hit.done) });
  });
}
function materialize(date) {
  S.days[date] = { meals: getMeals(date).map(m => Object.assign({}, m)) };
  return S.days[date].meals;
}
function findMeal(date, id) { return materialize(date).find(m => m.id === id); }
function matchesPlan(date) {
  const a = getMeals(date), b = planForDate(date);
  return a.length === b.length && a.every((m, i) => m.name === b[i].name && (m.items || '') === (b[i].items || ''));
}
function dateInWeekOf(date, dayName) {
  const want = WEEK_ORDER.indexOf(dayName);
  const cur = mod(parseISO(date).getDay() - 1, 7);
  return addDays(date, want - cur);
}
function mealTotals(date) {
  const ms = getMeals(date); const t = { planned: 0, eaten: 0, done: 0, n: ms.length, p: 0, c: 0, f: 0 };
  ms.forEach(m => { t.planned += num(m.cals); if (m.done) { t.eaten += num(m.cals); t.done++; t.p += num(m.p); t.c += num(m.c); t.f += num(m.f); } });
  return t;
}

/* ================= Gym model ================= */
const exKey = n => String(n || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/s$/, '');
const mod = (a, n) => ((a % n) + n) % n;
const loggedSet = s => !!s.done || num(s.weight) > 0;
const loggedEx = e => e.sets.some(loggedSet);
const loggedWorkout = w => !!w && (w.exercises.some(loggedEx) || !!w.end);
const untouchedWorkout = w => !w || (!w.start && !w.exercises.some(loggedEx));
function cycleDay(date) {
  const w = S.workouts[date]; if (w && w.day) return w.day;
  const a = S.gym.anchor || { date: today(), idx: 0 };
  return CYCLE[mod((a.idx || 0) + daysBetween(a.date, date), CYCLE.length)];
}
const gymMin = () => { const [h, m] = String(S.gym.time || '18:00').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const restLabel = sec => num(sec) === 180 ? '3–4 min' : (sec >= 60 ? (sec % 60 ? fmt(sec / 60, 1) : sec / 60) + ' min rest' : sec + 's rest');
const restClock = sec => { const s = Math.max(0, Math.round(num(sec) || 180)); return Math.floor(s / 60) + 'm ' + String(s % 60).padStart(2, '0') + 's'; };
function tplFor(name) { const k = exKey(name); for (const d of ['push', 'pull', 'legs']) { const t = (S.gym.templates[d] || []).find(x => exKey(x.name) === k); if (t) return t; } return null; }
function alignLiveWorkout(w, templates) {
  if (!w || w.end || !w.start || !w.day) return false;
  const tpl = (templates && templates[w.day]) || [];
  if (!Array.isArray(w.exercises)) w.exercises = [];
  let changed = false;
  if (w.guide && w.guide.phase === 'warmup') { w.guide.phase = 'work'; w.guide.i = 0; changed = true; }
  (w.exercises || []).forEach((ex, i) => {
    const slot = tpl[i];
    if (!ex || !slot) return;
    const lib = slot.key && LIB[slot.key];
    const name = (lib && lib.name) || slot.name;
    if (!name) return;
    if (normExName(ex.name) === normExName(name) && (!slot.key || ex.key === slot.key)) return;
    const oldRow = normExName(ex.name) === 't bar row' || normExName(ex.name) === 'chest supported machine row' || ex.key === 'csrow';
    if (ex.key && slot.key && ex.key !== slot.key && LIB[ex.key] && !oldRow) return;
    if (!(ex.key && LIB[ex.key]) && !libFor(ex.name) && !oldRow) return;
    ex.name = name;
    if (slot.key) ex.key = slot.key;
    if (num(slot.rest)) ex.rest = num(slot.rest);
    changed = true;
  });
  const have = new Set((w.exercises || []).map(ex => ex.key).filter(Boolean));
  tpl.forEach(slot => {
    if (!slot || !slot.key || have.has(slot.key)) return;
    const lib = LIB[slot.key];
    const name = (lib && lib.name) || slot.name;
    if (!name) return;
    w.exercises.push({
      id: uid(), key: slot.key, name, rest: num(slot.rest) || 180, note: slot.note || '',
      sets: Array.from({ length: Math.max(1, Math.min(10, num(slot.sets) || 1)) }, () => ({ id: uid(), reps: '', weight: '', done: false, target: num(slot.reps) || '' })),
    });
    have.add(slot.key);
    changed = true;
  });
  if (syncSession(w, tpl)) changed = true;
  return changed;
}
function fitArmScheme(ex, sets, reps, rest) {
  let changed = false;
  if (num(ex.rest) !== rest) { ex.rest = rest; changed = true; }
  const old = Array.isArray(ex.sets) ? ex.sets : [];
  const logged = [], empty = [];
  old.forEach(s => ((s && (s.done || num(s.weight) > 0)) ? logged : empty).push(s));
  let next;
  if (logged.length >= sets) next = logged.slice();
  else {
    next = logged.concat(empty.slice(0, sets - logged.length));
    while (next.length < sets) next.push({ id: uid(), reps: '', weight: '', done: false, target: reps });
  }
  next.forEach(s => { if (num(s.target) !== reps) { s.target = reps; changed = true; } });
  old.forEach(s => { if (s && !next.includes(s)) next.push(s); });
  if (next.length !== old.length || next.some((s, i) => s !== old[i])) { ex.sets = next; changed = true; }
  return changed;
}
function syncSession(w, tpl) {
  if (!w || w.end || !w.start || !Array.isArray(tpl) || !tpl.length) return false;
  if (!Array.isArray(w.exercises)) w.exercises = [];
  const byKey = new Map();
  const loose = [];
  w.exercises.forEach(ex => {
    if (!ex) return;
    if (ex.key && LIB[ex.key]) { if (!byKey.has(ex.key)) byKey.set(ex.key, ex); }
    else loose.push(ex);
  });
  const next = [];
  let changed = false;
  tpl.forEach(slot => {
    const ex = slot.key && byKey.get(slot.key);
    if (ex) {
      byKey.delete(slot.key);
      const name = (LIB[slot.key] && LIB[slot.key].name) || slot.name;
      if (ex.name !== name) { ex.name = name; changed = true; }
      if (fitArmScheme(ex, num(slot.sets) || 2, num(slot.reps) || 8, num(slot.rest) || 180)) changed = true;
      next.push(ex);
    } else {
      next.push({
        id: uid(), key: slot.key || '', name: (LIB[slot.key] && LIB[slot.key].name) || slot.name,
        rest: num(slot.rest) || 180, note: slot.note || '',
        sets: Array.from({ length: Math.max(1, num(slot.sets) || 1) }, () => ({ id: uid(), reps: '', weight: '', done: false, target: num(slot.reps) || '' })),
      });
      changed = true;
    }
  });
  const keepLogged = ex => {
    if (w.day === 'push' && isPushDipExercise(ex)) { changed = true; return; }
    const logged = (ex.sets || []).some(s => s && (s.done || num(s.weight) > 0));
    if (!logged) { changed = true; return; }
    if (num(ex.rest) !== 180) { ex.rest = 180; changed = true; }
    next.push(ex);
  };
  byKey.forEach(keepLogged);
  loose.forEach(keepLogged);
  if (w.exercises.length !== next.length || w.exercises.some((ex, i) => ex !== next[i])) {
    w.exercises = next;
    changed = true;
  }
  if (w.guide && w.guide.phase === 'work' && w.guide.i >= w.exercises.length) {
    w.guide.i = Math.max(0, w.exercises.length - 1);
    changed = true;
  }
  return changed;
}
function alignLiveSessions(workouts, templates) {
  Object.keys(workouts || {}).forEach(date => alignLiveWorkout(workouts[date], templates));
}
function fromTemplate(day) {
  return (S.gym.templates[day] || []).map(t => ({ id: uid(), key: t.key || '', name: t.name, rest: num(t.rest) || 180, note: t.note || '',
    sets: Array.from({ length: Math.max(1, Math.min(10, num(t.sets) || 1)) }, () => ({ id: uid(), reps: '', weight: '', done: false, target: num(t.reps) || '' })) }));
}
/* Today's workout is preloaded from the cycle's template */
function seedToday() { /* A session starts when Start is tapped, not when the tab opens. */ }
function realign(day) {
  const d = today(); S.gym.anchor = { date: d, idx: CYCLE.indexOf(day) };
  const w = S.workouts[d];
  if (untouchedWorkout(w)) { if (day === 'rest') delete S.workouts[d]; else S.workouts[d] = { day, exercises: fromTemplate(day) }; }
  else w.day = day;
}
function getWorkout(date) { return S.workouts[date] || { exercises: [] }; }
function ensureWorkout(date) { if (!S.workouts[date]) S.workouts[date] = { day: cycleDay(date), exercises: [] }; return S.workouts[date]; }
function pruneWorkout(date) { const w = S.workouts[date]; if (w && !w.exercises.length && !w.start) delete S.workouts[date]; }
function allExerciseNames() {
  const map = new Map();
  ['push', 'pull', 'legs'].forEach(d => (S.gym.templates[d] || []).forEach(t => map.set(exKey(t.name), t.name)));
  Object.keys(S.workouts).sort().forEach(d => S.workouts[d].exercises.forEach(e => map.set(exKey(e.name), e.name)));
  return Array.from(map.values());
}
function nameKeys(name) {
  const k = exKey(name), keys = new Set([k]);
  Object.values(LIB).forEach(x => {
    const all = [x.name, ...(x.alias || [])].map(exKey);
    if (all.includes(k)) all.forEach(a => keys.add(a));
  });
  return keys;
}
function libFor(name) {
  const k = exKey(name);
  return Object.values(LIB).find(x => exKey(x.name) === k || (x.alias || []).some(a => exKey(a) === k)) || null;
}
function earlierSessions(beforeDate, includeSameDay) {
  const rows = [];
  Object.keys(S.workouts).forEach(d => { if (d < beforeDate && S.workouts[d]) rows.push({ date: d, w: S.workouts[d] }); });
  (S.saved || []).forEach(w => { if (w && w.date && (w.date < beforeDate || (includeSameDay && w.date === beforeDate))) rows.push({ date: w.date, w }); });
  return rows.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
}
function lastTime(name, beforeDate) {
  const keys = nameKeys(name);
  for (const row of earlierSessions(beforeDate, true)) {
    const e = (row.w.exercises || []).find(x => keys.has(exKey(x.name)) && loggedEx(x) && x.kind !== 'warmup' && x.kind !== 'down');
    if (e) return { date: row.date, sets: e.sets.filter(loggedSet) };
  }
  return null;
}
const wKey = w => String(Math.round(num(w) * 10) / 10);
function priorSets(name, date, earlier) {
  const keys = nameKeys(name), out = [];
  const take = s => { if (s && num(s.weight) > 0 && num(s.reps) > 0 && (s.done || loggedSet(s))) out.push(s); };
  earlierSessions(date, true).forEach(row => {
    (row.w.exercises || []).forEach(ex => {
      if (!keys.has(exKey(ex.name)) || ex.kind === 'warmup' || ex.kind === 'down') return;
      (ex.sets || []).forEach(take);
    });
  });
  (earlier || []).forEach(s => { if (s && s.done) take(s); });
  return out;
}
function prKinds(name, date, sets, index) {
  const set = sets[index];
  if (!set || !set.done) return [];
  const w = num(set.weight), r = num(set.reps);
  if (!(w > 0) || !(r > 0)) return [];
  let maxW = 0, bestE = 0;
  const repsAt = {};
  priorSets(name, date, sets.slice(0, index)).forEach(s => {
    const sw = num(s.weight), sr = num(s.reps);
    maxW = Math.max(maxW, sw);
    bestE = Math.max(bestE, epley(sw, sr));
    const k = wKey(sw);
    repsAt[k] = Math.max(repsAt[k] || 0, sr);
  });
  const kinds = [];
  if (w > maxW) kinds.push('weight');
  if (repsAt[wKey(w)] && r > repsAt[wKey(w)]) kinds.push('reps');
  if (epley(w, r) > bestE) kinds.push('e1rm');
  return kinds;
}
function stampPrs(date) {
  const w = S.workouts[date]; if (!w) return [];
  const prs = [];
  (w.exercises || []).forEach(ex => {
    if (!ex || ex.kind === 'warmup' || ex.kind === 'down') return;
    (ex.sets || []).forEach((s, i) => {
      const kinds = prKinds(ex.name, date, ex.sets, i);
      s.pr = kinds;
      if (kinds.length) prs.push({ name: ex.name, weight: num(s.weight), reps: num(s.reps), kinds });
    });
  });
  w.prs = prs;
  return prs;
}
function lastSession(name, beforeDate) {
  const keys = nameKeys(name);
  for (const row of earlierSessions(beforeDate, true)) {
    const e = (row.w.exercises || []).find(x => keys.has(exKey(x.name)) && x.kind !== 'warmup' && x.kind !== 'down' && loggedEx(x));
    if (e) return e;
  }
  return null;
}
function prevLabel(name, date, index) {
  const lt = lastSession(name, date);
  const s = lt && lt.sets[index];
  if (!s || !(num(s.weight) > 0 || num(s.reps) > 0)) return '—';
  const w = num(s.weight), r = num(s.reps);
  const wTxt = useLb() ? fmtPlate(w) : (w % 1 ? fmt(w, 1) : String(Math.round(w)));
  const rTxt = r % 1 ? fmt(r, 1) : String(Math.round(r));
  if (w > 0 && r > 0) return wTxt + ' × ' + rTxt;
  if (w > 0) return wTxt + ' ' + wUnit();
  return rTxt + ' reps';
}
const topSet = sets => sets.reduce((best, s) => (!best || num(s.weight) > num(best.weight) || (num(s.weight) === num(best.weight) && num(s.reps) > num(best.reps))) ? s : best, null);
const setsSummary = sets => {
  if (!sets.length) return 'No sets yet';
  const reps = sets.map(s => num(s.reps));
  const same = sets.every(s => num(s.reps) === reps[0] && num(s.weight) === num(sets[0].weight));
  const wBit = w => (useLb() ? fmtPlate(w) : fmt(num(w))) + ' ' + wUnit();
  if (same) return sets.length + ' × ' + reps[0] + (num(sets[0].weight) ? ' at ' + wBit(sets[0].weight) : '');
  const t = topSet(sets);
  return sets.length + ' sets, top ' + (num(t.weight) ? wBit(t.weight) + ' × ' : '') + num(t.reps);
};
const volume = sets => sets.reduce((a, s) => a + num(s.reps) * num(s.weight), 0);
function liftSeries() {
  const map = new Map();
  Object.keys(S.workouts).sort().forEach(d => S.workouts[d].exercises.forEach(e => {
    if (!loggedEx(e)) return; const t = topSet(e.sets.filter(loggedSet)); const k = exKey(e.name);
    if (e.kind === 'warmup' || e.kind === 'down') return;
    if (!map.has(k)) map.set(k, { name: e.name, points: [] });
    const s = map.get(k); s.name = e.name; s.points.push({ date: d, value: num(t.weight), reps: num(t.reps) });
  }));
  return Array.from(map.values());
}
const SCORE_KEYS = new Set(['smith', 'pulldown', 'tbar', 'legpress', 'sldl']);
const LIFT_ROWS = [
  { key: 'smith', name: 'Incline press' },
  { key: 'pulldown', name: 'Lat pulldown' },
  { key: 'tbar', name: 'T-bar row' },
  { key: 'dsrow', name: 'Diverging seated row' },
  { key: 'legpress', name: 'Leg press' },
  { key: 'sldl', name: 'Straight leg deadlift' },
  { key: 'fly', name: 'Pec deck' },
  { key: 'mdip', name: 'Seated dip' },
  { key: 'latraise', name: 'Lateral raise' },
  { key: 'dblat', name: 'Dumbbell lateral raise' },
  { key: 'preacher', name: 'Preacher curl' },
  { key: 'curl', name: 'Standing curl' },
  { key: 'cablerow', name: 'Cable row' },
  { key: 'rope', name: 'Rope extension' },
  { key: 'ohrope', name: 'Overhead rope extension' },
  { key: 'revfly', name: 'Reverse fly' },
  { key: 'legext', name: 'Leg extension' },
  { key: 'legcurl', name: 'Leg curl' },
  { key: 'adduct', name: 'Hip adduction' },
  { key: 'calf', name: 'Calf press' },
  { key: 'abcrunch', name: 'Ab crunch' },
];
function epley(weight, reps) {
  if (!(weight > 0) || !(reps > 0)) return 0;
  return weight * (1 + reps / 30);
}
function mainOf(name) {
  const n = String(name || '');
  if (/smith/i.test(n) && /incline/i.test(n)) return 'smith';
  if (/t-?\s*bar/i.test(n)) return 'tbar';
  if (/diverg/i.test(n) && /row/i.test(n)) return 'dsrow';
  if (/chest/i.test(n) && /support/i.test(n) && /row/i.test(n)) return 'dsrow';
  if (/back extension|hyperextension/i.test(n)) return 'sldl';
  if (/straight[\s-]*leg|stiff[\s-]*leg/i.test(n)) return 'sldl';
  if (/pulldown|pull-down|pull down/i.test(n)) return 'pulldown';
  if (/leg press/i.test(n)) return 'legpress';
  if (/chest fly|pec deck|butterfly/i.test(n)) return 'fly';
  if (/seated/i.test(n) && /dip/i.test(n)) return 'mdip';
  if (/dip machine|machine dip/i.test(n)) return 'mdip';
  if (/dumbbell/i.test(n) && /lateral raise/i.test(n)) return 'dblat';
  if (/lateral raise/i.test(n)) return 'latraise';
  if (/preacher/i.test(n)) return 'preacher';
  if (/standing/i.test(n) && /curl/i.test(n)) return 'curl';
  if (/bicep/i.test(n) && /curl/i.test(n)) return 'curl';
  if (/overhead/i.test(n) && /tricep/i.test(n) && /rope|cable/i.test(n)) return 'ohrope';
  if (/rope/i.test(n) && /tricep/i.test(n)) return 'rope';
  if (/reverse fly|rear delt/i.test(n)) return 'revfly';
  if (/leg extension/i.test(n)) return 'legext';
  if (/leg curl/i.test(n)) return 'legcurl';
  if (/adduct/i.test(n)) return 'adduct';
  if (/calf (raise|press)/i.test(n)) return 'calf';
  if (/ab crunch|crunch machine/i.test(n)) return 'abcrunch';
  if (/seated row|cable row/i.test(n)) return 'cablerow';
  const lib = libFor(name);
  if (!lib) return null;
  const key = Object.keys(LIB).find(k => LIB[k] === lib);
  return LIFT_ROWS.some(m => m.key === key) ? key : null;
}
function bestE1(sets) {
  let best = 0;
  (sets || []).forEach(s => {
    if (!s || (!s.done && !(num(s.weight) > 0))) return;
    best = Math.max(best, epley(num(s.weight), num(s.reps)));
  });
  return best;
}
function scoreChange(points, asOf) {
  if (!points || points.length < 2) return null;
  const cur = points[points.length - 1];
  const cut = addDays(asOf || cur.date, -7);
  const prior = points.filter(p => p.date <= cut);
  const base = prior.length ? prior[prior.length - 1] : points[0];
  if (!base || !(base.value > 0)) return null;
  if (base === cur) return { pct: 0, week: true, baseDate: base.date };
  return { pct: (cur.value - base.value) / base.value * 100, week: base.date <= cut, baseDate: base.date };
}
function consistencyOf(src, asOf) {
  const start = addDays(asOf, -6);
  let sessions = 0;
  const workouts = (src && src.workouts) || {};
  const countSession = (d, w) => {
    if (d < start || d > asOf) return;
    const hit = w && Array.isArray(w.exercises) && w.exercises.some(ex => ex && ex.kind !== 'warmup' && ex.kind !== 'down' && (ex.sets || []).some(s => s && (s.done || num(s.weight) > 0)));
    if (hit || (w && w.end)) sessions++;
  };
  Object.keys(workouts).forEach(d => countSession(d, workouts[d]));
  ((src && src.saved) || []).forEach(w => countSession(w && w.date, w));
  const days = (src && src.days) || {};
  let done = 0, total = 0;
  Object.keys(days).forEach(d => {
    if (d < start || d > asOf) return;
    const meals = days[d] && days[d].meals;
    if (!Array.isArray(meals) || !meals.length) return;
    total += meals.length;
    done += meals.filter(m => m && m.done).length;
  });
  return { sessions, mealsPct: total ? Math.round(100 * done / total) : null };
}
function strengthBook(data, who) {
  const src = data || S;
  const workouts = (src && src.workouts) || {};
  const latest = {}, liftPoints = {};
  LIFT_ROWS.forEach(m => { liftPoints[m.key] = []; });
  const points = [];
  const byDate = {};
  const addSession = (date, w) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || '')) || !w || !Array.isArray(w.exercises)) return;
    (byDate[date] = byDate[date] || []).push(w);
  };
  Object.keys(workouts).forEach(d => addSession(d, workouts[d]));
  ((src && src.saved) || []).forEach(w => addSession(w && w.date, w));
  Object.keys(byDate).sort().forEach(date => {
    const dayBest = {};
    byDate[date].forEach(w => w.exercises.forEach(ex => {
      if (!ex || ex.kind === 'warmup' || ex.kind === 'down') return;
      const key = mainOf(ex.name);
      if (!key || !liftPoints[key]) return;
      const e = bestE1(ex.sets);
      if (e > 0) dayBest[key] = Math.max(dayBest[key] || 0, e);
    }));
    if (!Object.keys(dayBest).length) return;
    let scored = false;
    Object.keys(dayBest).forEach(key => {
      latest[key] = dayBest[key];
      liftPoints[key].push({ date, value: round1(dayBest[key]) });
      if (SCORE_KEYS.has(key)) scored = true;
    });
    if (!scored) return;
    const total = Object.keys(latest).reduce((a, k) => a + (SCORE_KEYS.has(k) ? latest[k] : 0), 0);
    points.push({ date, value: round1(total) });
  });
  const asOf = today();
  const bw = sortByDate((src.bodyweight || []).filter(b => b && num(b.value) > 0)).map(b => ({ date: String(b.date).slice(0, 10), value: num(b.value) }));
  return {
    who: who || '',
    points,
    change: scoreChange(points, asOf),
    lifts: LIFT_ROWS.map(m => {
      const pts = liftPoints[m.key];
      return { key: m.key, name: m.name, points: pts, value: pts.length ? pts[pts.length - 1].value : 0, change: scoreChange(pts, asOf) };
    }),
    body: bw.length ? { points: bw, value: bw[bw.length - 1].value, date: bw[bw.length - 1].date, change: scoreChange(bw, asOf) } : null,
    consistency: consistencyOf(src, asOf),
  };
}
function rangePoints(points, range, asOf) {
  if (!points || !points.length || range === 'ALL') return (points || []).slice();
  const days = range === '1W' ? 7 : range === '1M' ? 30 : 90;
  const cut = addDays(asOf || today(), -days);
  const inside = points.filter(p => p.date >= cut);
  const before = points.filter(p => p.date < cut);
  if (before.length && inside.length) return [before[before.length - 1]].concat(inside);
  return inside.length ? inside : (before.length ? [before[before.length - 1]] : []);
}
function chgText(pct) {
  if (pct == null || !isFinite(pct)) return '';
  return (pct >= 0 ? '+' : '−') + fmt(Math.abs(pct), 1) + '%';
}
function paintStrength() {
  const bar = $('#strengthBar'); if (!bar) return;
  const book = strengthBook(S);
  const ready = book.points.length >= 2;
  const score = ready ? (useLb() ? e1Lb(book.points[book.points.length - 1].value) : Math.round(book.points[book.points.length - 1].value)) : null;
  $('#tickN').textContent = ready ? fmt(score, 0) : '—';
  const chg = $('#tickChg');
  chg.className = 'tick-chg';
  if (!ready) chg.textContent = 'Two sessions to start';
  else if (!book.change) chg.textContent = 'Flat';
  else {
    chg.textContent = chgText(book.change.pct);
    chg.classList.add(book.change.pct >= 0 ? 'up' : 'down');
  }
  $('#tickSpark').innerHTML = ready ? sparkSVG(book.points.slice(-16)) : '';
  bar.setAttribute('aria-label', ready && book.change
    ? 'Strength score ' + fmt(score, 0) + (useLb() ? ' lb' : '') + ', ' + (book.change.pct >= 0 ? 'up ' : 'down ') + fmt(Math.abs(book.change.pct), 1) + ' percent ' + (book.change.week ? 'versus last week' : 'since ' + shortDate(book.change.baseDate))
    : 'Strength score. Log two sessions to start.');
}
let MKT = { range: '3M', key: 'total', book: null };
function seriesFor(key, book) {
  if (!book) return [];
  if (key === 'body') return book.body ? book.body.points : [];
  if (key === 'total') return book.points || [];
  const lift = (book.lifts || []).find(l => l.key === key);
  return lift ? lift.points : [];
}
function titleFor(key, book) {
  const who = book && book.who ? book.who + ' · ' : '';
  if (key === 'body') return who + 'Body weight';
  if (key === 'total') return who + 'Strength score';
  const lift = (book.lifts || []).find(l => l.key === key);
  return who + (lift ? lift.name : 'Strength score');
}
function paintMarket() {
  const book = MKT.book || strengthBook(S);
  MKT.book = book;
  const mode = MKT.key === 'body' ? 'body' : MKT.key === 'total' ? 'score' : 'plate';
  const all = shownSeries(seriesFor(MKT.key, book), mode);
  const shown = rangePoints(all, MKT.range, today());
  $('#mktK').textContent = titleFor(MKT.key, book);
  const last = all.length ? all[all.length - 1].value : null;
  $('#mktN').textContent = last == null ? '—' : fmt(last, MKT.key === 'body' ? 1 : 0);
  const chg = $('#mktChg');
  chg.className = 'mkt-chg';
  if (all.length < 2) chg.textContent = 'Two sessions to start';
  else if (shown.length < 2 || !(shown[0].value > 0)) chg.textContent = 'Not enough in this range';
  else {
    const pct = (shown[shown.length - 1].value - shown[0].value) / shown[0].value * 100;
    chg.textContent = chgText(pct) + '  ' + MKT.range;
    chg.classList.add(pct >= 0 ? 'up' : 'down');
  }
  $('#mktChart').innerHTML = shown.length >= 2 ? chartSVG(shown, wUnit()) : `<p class="mkt-empty">${all.length < 2 ? 'Log two sessions and this chart starts.' : 'Nothing in this range yet.'}</p>`;
  $$('#mktRanges button').forEach(b => b.classList.toggle('on', b.dataset.range === MKT.range));
  const more = $('#mktMore');
  if (MKT.key !== 'total') { more.innerHTML = ''; return; }
  const row = l => {
    const pct = l.points.length >= 2 && l.change ? l.change.pct : null;
    const cls = pct == null ? '' : pct >= 0 ? 'up' : 'down';
    const pctTxt = pct == null ? (l.points.length ? 'New' : '—') : chgText(pct);
    const liftN = l.value ? (useLb() ? fmt(e1Lb(l.value), 0) : fmt(l.value, 0)) : '—';
    return `<button type="button" class="hold" data-lift="${l.key}"><span><b>${esc(l.name)}</b><span class="sub">${l.points.length ? 'Estimated 1-rep max' : 'No sets yet'}</span></span>${l.points.length >= 2 ? sparkSVG(shownSeries(l.points, 'score').slice(-12)) : '<svg class="spark" viewBox="0 0 64 24"></svg>'}<span class="hold-n"><strong>${liftN}</strong><span class="${cls}">${pctTxt}</span></span></button>`;
  };
  let body = '';
  if (book.body) {
    const b = book.body;
    const pct = b.points.length >= 2 && b.change ? b.change.pct : null;
    const bodyN = useLb() ? bodyLb(b.value) : b.value;
    body = `<button type="button" class="hold" data-lift="body"><span><b>Body weight</b><span class="sub">${wUnit()}</span></span>${b.points.length >= 2 ? sparkSVG(shownSeries(b.points, 'body').slice(-12)) : '<svg class="spark" viewBox="0 0 64 24"></svg>'}<span class="hold-n"><strong>${fmt(bodyN, 1)}</strong><span class="${pct == null ? '' : pct >= 0 ? 'up' : 'down'}">${pct == null ? 'New' : chgText(pct)}</span></span></button>`;
  }
  const c = book.consistency || { sessions: 0, mealsPct: null };
  const meals = c.mealsPct == null ? 'No meals logged this week' : c.mealsPct + '% meals hit';
  more.innerHTML = `<p class="mkt-h">Holdings</p>${(book.lifts || []).map(row).join('')}${body}<p class="mkt-line">${c.sessions} workout${c.sessions === 1 ? '' : 's'} / week · ${meals}</p>`;
}
function openMarket(book) {
  MKT.book = book || strengthBook(S);
  MKT.key = 'total';
  $('#mkt').hidden = false;
  paintMarket();
}
function closeMarket() {
  const el = $('#mkt'); if (!el) return;
  if (MKT.key !== 'total') { MKT.key = 'total'; paintMarket(); return; }
  el.hidden = true;
}

/* ================= Deltas ================= */
const PERIODS = { last: 'Last', '7': '7 days', '30': '30 days', all: 'All' };
const PERIOD_KEYS = ['last', '7', '30', 'all'];
const periodPhrase = p => ({ last: 'since last time', '7': 'this week', '30': 'this month', all: 'overall' }[p]);
function delta(points, period) {
  if (!points.length) return null;
  const cur = points[points.length - 1];
  let ref = null;
  if (points.length > 1) {
    if (period === 'last') ref = points[points.length - 2];
    else if (period === 'all') ref = points[0];
    else {
      const cutoff = addDays(cur.date, -Number(period));
      const before = points.filter(p => p.date <= cutoff);
      ref = before.length ? before[before.length - 1] : points.find(p => p.date >= cutoff && p !== cur) || null;
      if (ref === cur) ref = null;
    }
  }
  return { cur, ref, diff: ref ? cur.value - ref.value : 0, repsDiff: ref && ref.reps != null ? cur.reps - ref.reps : 0 };
}
function deltaChip(d, unit, opts = {}) {
  if (!d || !d.ref) return '<span class="delta">New</span>';
  const v = round1(d.diff);
  if (v === 0 && opts.reps && d.repsDiff) return `<span class="delta ${d.repsDiff > 0 ? 'up' : 'down'}">${d.repsDiff > 0 ? '+' : '−'}${Math.abs(d.repsDiff)} reps</span>`;
  if (v === 0) return '<span class="delta">± 0 ' + unit + '</span>';
  const cls = opts.neutral ? 'gold' : (v > 0) !== !!opts.invert ? 'up' : 'down';
  return `<span class="delta ${cls}">${signed(v)} ${unit}</span>`;
}

/* ================= Rendering: shared ================= */
function dayswitch(kind, date, allowFuture) {
  const nextDisabled = !allowFuture && date >= today();
  return `<div class="dayswitch">
    <button class="day-label" data-act="today" data-kind="${kind}" style="text-align:left">
      <div class="day-title">${dayLabel(date)}</div><div class="day-sub">${longDate(date)}</div>
    </button>
    <div class="day-nav">
      <button class="icon-btn" data-act="day" data-kind="${kind}" data-d="-1" aria-label="Previous day">${I.left}</button>
      <button class="icon-btn" data-act="day" data-kind="${kind}" data-d="1" aria-label="Next day" ${nextDisabled ? 'disabled' : ''}>${I.right}</button>
    </div></div>`;
}
const isOpen = id => U.open.has(id) ? ' open' : '';

const mealGuide = () => null;

/* ================= Hevy v72 UI ================= */
function athleteName() {
  const p = ACTIVE && STORE && STORE.profiles[ACTIVE];
  return (p && p.name) || 'Adnan';
}
function athleteMark() { return profileInitials(athleteName()); }
function paintNavTitle() {
  const el = $('#navTitle'); if (!el) return;
  const w = S.workouts[today()];
  const live = U.tab === 'gym' && w && w.start && !w.end && w.guide && w.guide.open !== false && w.guide.phase !== 'done';
  const panes = { statistics: 'Statistics', exercises: 'Exercises', measures: 'Measures', calendar: 'Calendar' };
  const titles = { meals: 'Food', shop: 'Shop', gym: live ? 'Log Workout' : 'Workout', progress: HV.pane ? panes[HV.pane] : 'Progress' };
  el.textContent = titles[U.tab] || 'Workout';
}
function closeHv() {
  HV.routine = null; HV.restPick = null; HV.addEx = false; HV.settings = false; HV.discard = false; HV.logSheet = null;
  gymGuideEx = null; HV.exName = null;
  paintHvSheet();
}
function thumbBits(ex) {
  const c = coachOf(ex);
  const key = (c && c.pose) || (ex && ex.key) || '';
  if (!EX_PHOTOS.has(key)) return { key: '', html: '<span class="hv-ph">•</span>' };
  return { key, html: `<img src="assets/exercises/${key}-still.webp" alt="" width="36" height="36">` };
}
function workoutFeedRows() {
  const rows = [];
  Object.keys(S.workouts || {}).forEach(d => { if (loggedWorkout(S.workouts[d])) rows.push({ date: d, w: S.workouts[d], id: d, saved: false }); });
  (S.saved || []).forEach(w => { if (w && loggedWorkout(w)) rows.push({ date: w.date, w, id: w.id, saved: true }); });
  return rows.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
}
function sessionVolume(w) {
  return ((w && w.exercises) || []).reduce((a, e) => a + volume(((e && e.sets) || []).filter(loggedSet)), 0);
}
function sessionRecords(w) {
  return ((w && w.prs) || []).length;
}
function feedCardHTML(row) {
  const w = row.w, xs = (w.exercises || []).filter(e => e && e.kind !== 'warmup' && e.kind !== 'down' && loggedEx(e));
  const more = !!HV.feedMore[row.id];
  const shown = more ? xs : xs.slice(0, 3);
  const extra = Math.max(0, xs.length - 3);
  const mins = w.dur ? Math.max(1, Math.round(w.dur / 60000)) : (w.start && w.end ? Math.max(1, Math.round((w.end - w.start) / 60000)) : 0);
  const attr = row.saved ? `data-act="goto-saved" data-id="${esc(row.id)}"` : `data-act="goto-gym" data-date="${esc(row.date)}"`;
  return `<article class="hv-feed">
    <button type="button" class="hv-feed-h" ${attr} style="width:100%;text-align:left;color:inherit">
      <span class="hv-av">${esc(athleteMark())}</span>
      <span><b>${esc(athleteName())}</b><span>${esc(longDate(row.date))}</span></span>
    </button>
    <h3>${esc(DAYNAME[w.day] || 'Workout')}</h3>
    <div class="hv-feed-stats">
      <div><span>Time</span><b>${mins ? mins + ' min' : '—'}</b></div>
      <div><span>Volume</span><b>${fmtVol(sessionVolume(w))} ${esc(wUnit())}</b></div>
      <div><span>Records</span><b>${sessionRecords(w) ? sessionRecords(w) + ' 🏅' : '—'}</b></div>
    </div>
    ${shown.map(ex => {
      const n = (ex.sets || []).filter(loggedSet).length;
      const th = thumbBits(ex);
      return `<div class="hv-exrow">${th.html}<div><b>${esc(ex.name)}</b><span>${n} set${n === 1 ? '' : 's'}</span></div></div>`;
    }).join('')}
    ${extra && !more ? `<button type="button" class="hv-see" data-act="feed-more" data-id="${esc(row.id)}">See ${extra} more exercise${extra === 1 ? '' : 's'}</button>` : ''}
  </article>`;
}
function startEmptyWorkout() {
  const d = today(), cur = S.workouts[d];
  if (cur && cur.start && !cur.end) { toast('Finish the current workout first'); return; }
  if (cur && cur.end) parkSavedSession(d, cur);
  S.workouts[d] = { day: 'empty', empty: true, exercises: [], start: Date.now(), tick: Date.now(), active: 0, guide: { phase: 'work', i: 0, open: true } };
  save(); U.gymDate = d; HV.routine = null; render(); window.scrollTo({ top: 0 });
}
function discardLiveWorkout() {
  const d = today(), w = S.workouts[d];
  if (w && w.start && !w.end) delete S.workouts[d];
  stopRest(); HV.discard = false; gymGuideEx = null;
  save(); render(); window.scrollTo({ top: 0 });
}
function exerciseSessions(name) {
  const keys = nameKeys(name), rows = [];
  Object.keys(S.workouts || {}).forEach(d => {
    const e = ((S.workouts[d] && S.workouts[d].exercises) || []).find(x => keys.has(exKey(x.name)) && loggedEx(x));
    if (e) rows.push({ date: d, ex: e });
  });
  (S.saved || []).forEach(w => {
    const e = ((w && w.exercises) || []).find(x => keys.has(exKey(x.name)) && loggedEx(x));
    if (e) rows.push({ date: w.date, ex: e });
  });
  return rows.sort((a, b) => a.date < b.date ? -1 : 1);
}
function exerciseMetricSeries(name, metric) {
  return exerciseSessions(name).map(row => {
    const sets = (row.ex.sets || []).filter(loggedSet);
    let value = 0;
    if (metric === 'e1') value = Math.max(0, ...sets.map(s => epley(num(s.weight), num(s.reps))));
    else if (metric === 'vol') value = Math.max(0, ...sets.map(s => num(s.weight) * num(s.reps)));
    else value = Math.max(0, ...sets.map(s => num(s.weight)));
    return { date: row.date, value: useLb() && metric !== 'e1' ? (metric === 'vol' ? Math.round(value * LB_PER_KG) : plateLb(value)) : value };
  }).filter(p => p.value > 0);
}
function exerciseRecords(name) {
  const sets = [];
  exerciseSessions(name).forEach(row => (row.ex.sets || []).filter(loggedSet).forEach(s => sets.push(s)));
  const heaviest = sets.reduce((b, s) => !b || num(s.weight) > num(b.weight) ? s : b, null);
  const best1 = sets.reduce((b, s) => { const v = epley(num(s.weight), num(s.reps)); return !b || v > b.v ? { s, v } : b; }, null);
  const bestSet = sets.reduce((b, s) => { const v = num(s.weight) * num(s.reps); return !b || v > b.v ? { s, v } : b; }, null);
  let bestSess = 0;
  exerciseSessions(name).forEach(row => { bestSess = Math.max(bestSess, volume((row.ex.sets || []).filter(loggedSet))); });
  const showW = kg => (useLb() ? fmtPlate(kg) : fmt(num(kg), num(kg) % 1 ? 1 : 0)) + ' ' + wUnit();
  const showV = kg => fmtVol(kg) + ' ' + wUnit();
  return [
    ['Heaviest Weight', heaviest && num(heaviest.weight) ? showW(heaviest.weight) : '—'],
    ['Best 1RM', best1 && best1.v ? showW(best1.v) : '—'],
    ['Best Set Volume', bestSet && bestSet.v ? showV(bestSet.v) : '—'],
    ['Best Session Volume', bestSess ? showV(bestSess) : '—'],
  ];
}
function currentExercise() {
  if (HV.exName) return { name: HV.exName, key: (libFor(HV.exName) && Object.keys(LIB).find(k => LIB[k] === libFor(HV.exName))) || '' };
  const w = S.workouts[U.gymDate] || S.workouts[today()];
  return w && gymGuideEx ? (w.exercises || []).find(x => x && x.id === gymGuideEx) : null;
}
function exerciseDetailHTML() {
  const e = currentExercise(); if (!e) return '';
  const c = coachOf(e) || { name: e.name, muscles: '', pose: e.key || '', how: [], cues: [], mistakes: [] };
  const tab = HV.exTab || 'summary';
  const metric = HV.exMetric || 'weight';
  const series = exerciseMetricSeries(e.name, metric);
  const recs = exerciseRecords(e.name);
  const hist = exerciseSessions(e.name).slice().reverse();
  const summary = `${series.length ? chartSVG(series, metric === 'vol' ? wUnit() : wUnit()) : '<p class="td-empty">Log this lift to see the chart.</p>'}
    <div class="hv-pills">
      <button type="button" class="${metric === 'weight' ? 'on' : ''}" data-act="ex-metric" data-m="weight">Heaviest Weight</button>
      <button type="button" class="${metric === 'e1' ? 'on' : ''}" data-act="ex-metric" data-m="e1">One Rep Max</button>
      <button type="button" class="${metric === 'vol' ? 'on' : ''}" data-act="ex-metric" data-m="vol">Best Set Volume</button>
    </div>
    <p class="hv-sec">Personal Records</p>
    ${recs.map(([k, v]) => `<div class="hv-pr"><span>🏅 ${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}`;
  const history = hist.length ? hist.map(row => `<div class="hv-hist"><b>${esc(longDate(row.date))}</b><span>${esc(setsSummary((row.ex.sets || []).filter(loggedSet)))}</span></div>`).join('') : '<p class="td-empty">No history yet</p>';
  const howto = `${exercisePhoto(c.pose, e.name)}${blockList('How to do it', c.how || [], 'g-steps')}${blockList('Form cues', c.cues || [], 'g-cues')}${blockList('Avoid', c.mistakes || [], 'g-bad')}<p class="g-credit">Animation: ExerciseDB, 3D male model.</p>`;
  return `<div class="hv-grip"></div>
    <div class="hv-sheet-top"><button type="button" class="hv-back" data-act="hv-close" aria-label="Back">‹</button><h2>${esc(e.name)}</h2><span></span></div>
    <div class="hv-tabs">
      <button type="button" class="${tab === 'summary' ? 'on' : ''}" data-act="ex-tab" data-t="summary">Summary</button>
      <button type="button" class="${tab === 'history' ? 'on' : ''}" data-act="ex-tab" data-t="history">History</button>
      <button type="button" class="${tab === 'howto' ? 'on' : ''}" data-act="ex-tab" data-t="howto">How to</button>
    </div>
    ${tab === 'history' ? history : tab === 'howto' ? howto : summary}`;
}
function routineSheetHTML(day) {
  const xs = S.gym.templates[day] || [];
  return `<div class="hv-grip"></div>
    <div class="hv-sheet-top"><button type="button" class="hv-back" data-act="hv-close">‹</button><h2>${esc(DAYNAME[day] || 'Routine')}</h2><span></span></div>
    <div class="hv-exlist">${xs.map(t => {
      const lib = (t.key && LIB[t.key]) || libFor(t.name);
      const key = (lib && lib.pose) || t.key || '';
      const img = EX_PHOTOS.has(key) ? `<img src="assets/exercises/${key}-still.webp" alt="">` : '<span class="hv-ph">•</span>';
      return `<button type="button" data-act="open-ex" data-name="${esc(t.name)}">${img}<span><b>${esc(t.name)}</b><span class="faint"> ${esc((num(t.sets) || 2) + ' × ' + ((lib && lib.repText) || t.reps || 8))}</span></span></button>`;
    }).join('')}</div>
    <button type="button" class="hv-start" data-act="gym-begin" data-day="${esc(day)}" style="margin-top:14px">Start Routine</button>`;
}
function restPickHTML() {
  const w = S.workouts[today()];
  const ex = w && (w.exercises || []).find(x => x.id === HV.restPick);
  const cur = num(ex && ex.rest) || 180;
  const opts = [[0, 'OFF'], [60, '1m'], [120, '2m'], [180, '3m'], [210, '3m 30s'], [240, '4m']];
  return `<div class="hv-grip"></div><div class="hv-sheet-top"><span></span><h2>Rest Timer</h2><button type="button" class="hv-back" data-act="hv-close">✕</button></div>
    <div class="hv-pick">${opts.map(([s, l]) => `<button type="button" class="${cur === s ? 'on' : ''}" data-act="rest-set" data-s="${s}">${l}</button>`).join('')}</div>`;
}
function addExHTML() {
  const names = allExerciseNames();
  return `<div class="hv-grip"></div><div class="hv-sheet-top"><button type="button" class="hv-back" data-act="hv-close">‹</button><h2>Add Exercise</h2><span></span></div>
    <form data-form="add-ex" autocomplete="off"><input class="field" name="ex" placeholder="Search or add exercise"></form>
    <div class="hv-exlist">${names.map(n => `<button type="button" data-act="add-ex-pick" data-name="${esc(n)}">${thumbBits({ name: n, key: (libFor(n) && libFor(n).pose) || '' }).html}<b>${esc(n)}</b></button>`).join('')}</div>`;
}
function settingsHTML() {
  return `<div class="hv-grip"></div><div class="hv-sheet-top"><span></span><h2>Settings</h2><button type="button" class="hv-back" data-act="hv-close">✕</button></div>
    <div class="hv-pick">
      <button type="button" data-act="switch-person">Switch person</button>
      <button type="button" data-act="export">Export backup</button>
      <button type="button" data-act="import">Restore backup</button>
      <button type="button" data-act="check-update">Check for updates</button>
    </div>
    ${updateRowHTML('updateStateSheet')}`;
}
function discardHTML() {
  return `<div class="hv-grip"></div><h2 style="text-align:center;margin:8px 0 16px">Discard this workout?</h2>
    <button type="button" class="hv-start" data-act="gym-discard-yes" style="background:#FF453A">Discard Workout</button>
    <button type="button" class="hv-see" data-act="hv-close" style="text-align:center;margin-top:8px">Keep logging</button>`;
}
function logSheetHTML() {
  if (HV.logSheet === 'bw') return `<div class="hv-grip"></div><h2 style="text-align:center">Log Weight</h2>
    <form class="inline-add" data-form="bw" autocomplete="off"><input class="field" name="v" inputmode="decimal" placeholder="Today's weight, ${wUnit()}"><button class="pill pill-gold" type="submit">Log</button></form>`;
  if (HV.logSheet === 'bf') return `<div class="hv-grip"></div><h2 style="text-align:center">Log Body Fat %</h2>
    <form data-form="bodyfat" autocomplete="off"><label class="bf-label">Body fat (%)<input class="field" name="bf" inputmode="decimal" placeholder="13.4"></label><button class="pill pill-gold bf-save" type="submit">Save</button></form>`;
  return '';
}
function paintHvSheet() {
  const host = $('#hvSheet'), card = $('#hvCard');
  if (!host || !card) return;
  let html = '';
  if (gymGuideEx || HV.exName) html = exerciseDetailHTML();
  else if (HV.routine) html = routineSheetHTML(HV.routine);
  else if (HV.restPick) html = restPickHTML();
  else if (HV.addEx) html = addExHTML();
  else if (HV.settings) html = settingsHTML();
  else if (HV.discard) html = discardHTML();
  else if (HV.logSheet) html = logSheetHTML();
  host.hidden = !html;
  card.innerHTML = html;
  if (html) restartDraw(card);
}
function weekBuckets(metric) {
  const n = HV.weekRange === '1M' ? 4 : HV.weekRange === 'ALL' ? 16 : 12;
  const end = weekMonday(today());
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const start = addDays(end, -7 * i);
    let value = 0, workouts = 0;
    for (let d = 0; d < 7; d++) {
      const date = addDays(start, d); if (date > today()) break;
      const w = S.workouts[date];
      if (!w || !loggedWorkout(w)) continue;
      workouts++;
      if (metric === 'duration') value += w.dur ? w.dur / 60000 : 0;
      else if (metric === 'reps') value += (w.exercises || []).reduce((a, e) => a + (e.sets || []).filter(loggedSet).reduce((b, s) => b + num(s.reps), 0), 0);
      else value += sessionVolume(w);
    }
    out.push({ start, value, workouts });
  }
  return out;
}
function weekChartHTML() {
  const metric = HV.weekMetric || 'volume';
  const rows = weekBuckets(metric);
  const hi = Math.max(1, ...rows.map(r => r.value));
  const weekNow = rows[rows.length - 1] || { value: 0, workouts: 0 };
  const headline = metric === 'duration' ? Math.round(weekNow.value) + ' min' : metric === 'reps' ? fmtInt(weekNow.value) + ' reps' : fmtVol(weekNow.value) + ' ' + wUnit();
  return `<section class="hv-week">
    <div class="hv-week-h"><div><b>${esc(headline)}</b><div class="faint">This week · ${weekNow.workouts} workout${weekNow.workouts === 1 ? '' : 's'}</div></div>
      <button type="button" class="chip" data-act="week-range">${HV.weekRange === '1M' ? 'Last month' : HV.weekRange === 'ALL' ? 'All time' : 'Last 3 months'} ▾</button></div>
    <div class="hv-bars">${rows.map(r => `<i style="height:${Math.max(2, Math.round(r.value / hi * 100))}%"></i>`).join('')}<em class="hi">${fmt(hi, 0)}</em><em class="mid">${fmt(hi / 2, 0)}</em><em class="lo">0</em></div>
    <div class="hv-pills">
      <button type="button" class="${metric === 'duration' ? 'on' : ''}" data-act="week-metric" data-m="duration">Duration</button>
      <button type="button" class="${metric === 'volume' ? 'on' : ''}" data-act="week-metric" data-m="volume">Volume</button>
      <button type="button" class="${metric === 'reps' ? 'on' : ''}" data-act="week-metric" data-m="reps">Reps</button>
    </div>
  </section>`;
}
function progressHomeHTML() {
  const workouts = workoutFeedRows().length;
  const bw = sortByDate(S.bodyweight || []);
  const lastW = bw[bw.length - 1];
  const streak = streakCount(today());
  return `<div class="hv-profile">
      <span class="hv-av">${esc(athleteMark())}</span>
      <div><h2>${esc(athleteName())}</h2>
        <div class="hv-pstats">
          <div><span>Workouts</span><b>${workouts}</b></div>
          <div><span>Streak</span><b>${streak}</b></div>
          <div><span>Weight</span><b>${lastW ? (useLb() ? fmt(bodyLb(lastW.value), 1) : fmt(lastW.value)) + ' ' + wUnit() : '—'}</b></div>
        </div>
      </div>
    </div>
    ${weekChartHTML()}
    <div class="hv-grid">
      <button type="button" class="hv-tile" data-act="progress-pane" data-p="statistics">${I.trend}<b>Statistics</b></button>
      <button type="button" class="hv-tile" data-act="progress-pane" data-p="exercises">${I.clock}<b>Exercises</b></button>
      <button type="button" class="hv-tile" data-act="progress-pane" data-p="measures">${I.scale}<b>Measures</b></button>
      <button type="button" class="hv-tile" data-act="progress-pane" data-p="calendar">${I.moon}<b>Calendar</b></button>
    </div>`;
}
function rangeCut(points, range) {
  if (!points.length || range === 'ALL') return points;
  const days = range === '1W' ? 7 : range === '1M' ? 31 : 93;
  const from = addDays(today(), 1 - days);
  return points.filter(p => p.date >= from);
}
function measuresPaneHTML() {
  const bw = shownSeries(sortByDate(S.bodyweight || []), 'body');
  const bf = bodyFatReadings(S.bodyFat).map(r => ({ date: r.date, value: r.bf }));
  const kind = HV.measKind || 'bw';
  const series = rangeCut(kind === 'bf' ? bf : bw, HV.measRange || '3M');
  const lastBf = bf[bf.length - 1];
  return `<button type="button" class="hv-pane-back" data-act="progress-back">‹ Progress</button>
    <div class="hv-pills">
      <button type="button" class="${kind === 'bw' ? 'on' : ''}" data-act="meas-kind" data-k="bw">Bodyweight</button>
      <button type="button" class="${kind === 'bf' ? 'on' : ''}" data-act="meas-kind" data-k="bf">Body Fat %</button>
    </div>
    ${series.length ? chartSVG(series, kind === 'bf' ? '%' : wUnit()) : '<p class="td-empty">No readings yet</p>'}
    <div class="hv-pills">${['1W', '1M', '3M', 'ALL'].map(r => `<button type="button" class="${(HV.measRange || '3M') === r ? 'on' : ''}" data-act="meas-range" data-r="${r}">${r}</button>`).join('')}</div>
    <div class="live-foot-row">
      <button type="button" data-act="log-weight">+ Log Weight</button>
      <button type="button" data-act="log-bf">+ Log BF%</button>
    </div>
    ${kind === 'bf' ? bodyFatHistoryHTML(bodyFatReadings(S.bodyFat), false) : (bw.length ? `<div class="history">${sortByDate(S.bodyweight).slice().reverse().slice(0, 20).map(e => `<div class="hrow"><span class="d">${dayLabel(e.date)}</span><span>${useLb() ? fmt(bodyLb(e.value), 1) : fmt(e.value)} ${wUnit()}</span></div>`).join('')}</div>` : '')}
    ${lastBf ? `<p class="faint" style="margin-top:10px">Latest BF% ${fmt(lastBf.value, 1)}%</p>` : ''}`;
}
function statisticsPaneHTML() {
  const start = weekMonday(today());
  const days = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(start, i);
    const w = S.workouts[date];
    days.push({ date, on: !!(w && loggedWorkout(w)), label: 'MTWTFSS'[i] });
  }
  const muscles = {};
  workoutFeedRows().slice(0, 20).forEach(row => (row.w.exercises || []).forEach(ex => {
    const n = (ex.sets || []).filter(loggedSet).length; if (!n) return;
    const c = coachOf(ex); const m = (c && c.muscles) || 'Other';
    muscles[m] = (muscles[m] || 0) + n;
  }));
  const hi = Math.max(1, ...Object.values(muscles));
  const book = strengthBook(S);
  const score = book && book.points && book.points.length ? Math.round(book.points[book.points.length - 1].value) : '—';
  return `<button type="button" class="hv-pane-back" data-act="progress-back">‹ Progress</button>
    <div class="hv-days">${days.map(d => `<button type="button" class="${d.on ? 'on' : ''}"><span>${d.label}</span><i>${parseISO(d.date).getDate()}</i></button>`).join('')}</div>
    <p class="hv-sec">Strength score</p><p style="font-size:28px;font-weight:700">${score}</p>
    <p class="hv-sec">Sets per muscle</p>
    ${Object.keys(muscles).slice(0, 8).map(m => `<div class="hv-muscle"><p><span>${esc(m)}</span><b>${muscles[m]}</b></p><i><span style="width:${Math.round(muscles[m] / hi * 100)}%"></span></i></div>`).join('') || '<p class="td-empty">Log a workout to see set counts.</p>'}`;
}
function exercisesPaneHTML() {
  const q = (HV.exSearch || '').toLowerCase();
  const names = allExerciseNames().filter(n => !q || n.toLowerCase().includes(q));
  return `<button type="button" class="hv-pane-back" data-act="progress-back">‹ Progress</button>
    <input class="field" id="exSearch" placeholder="Search exercises" value="${esc(HV.exSearch || '')}">
    <div class="hv-exlist">${names.map(n => `<button type="button" data-act="open-ex" data-name="${esc(n)}">${thumbBits({ name: n }).html}<b>${esc(n)}</b></button>`).join('')}</div>`;
}
function calendarPaneHTML() {
  const month = HV.calMonth || today().slice(0, 8) + '01';
  const d0 = parseISO(month);
  const first = new Date(d0.getFullYear(), d0.getMonth(), 1);
  const startPad = (first.getDay() + 6) % 7;
  const days = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate();
  let cells = '';
  for (let i = 0; i < startPad; i++) cells += '<span></span>';
  for (let d = 1; d <= days; d++) {
    const date = iso(new Date(d0.getFullYear(), d0.getMonth(), d));
    const on = !!(S.workouts[date] && loggedWorkout(S.workouts[date]));
    cells += on ? `<b>${d}</b>` : `<span>${d}</span>`;
  }
  return `<button type="button" class="hv-pane-back" data-act="progress-back">‹ Progress</button>
    <div class="hv-week-h"><button type="button" class="chip" data-act="cal-shift" data-d="-1">‹</button><b>${MONL[d0.getMonth()]} ${d0.getFullYear()}</b><button type="button" class="chip" data-act="cal-shift" data-d="1">›</button></div>
    <div class="hv-cal">${cells}</div>
    ${photoCardHTML()}`;
}

/* ================= Meals view ================= */
function modeSeg() {
  const i = U.mealsMode === 'shop' ? 1 : 0;
  return `<div class="seg" id="mealSeg"><span class="seg-ind" style="width:calc((100% - 12px)/2);transform:translateX(calc(${i} * (100% + 4px)))"></span>
    <button class="${i ? '' : 'on'}" data-act="meal-mode" data-m="today">Today</button><button class="${i ? 'on' : ''}" data-act="meal-mode" data-m="shop">Shopping</button></div>`;
}
function weekSwitch(date) {
  const current = weekdayOf(date);
  const start = weekMonday(date);
  return `<div class="hv-days" role="tablist" aria-label="Day of the week">${WEEK_ORDER.map((day, i) => {
    const d = addDays(start, i);
    return `<button type="button" class="${day === current ? 'on' : ''}" role="tab" aria-selected="${day === current ? 'true' : 'false'}" data-act="week-day" data-day="${day}"><span>${'MTWTFSS'[i]}</span><i>${parseISO(d).getDate()}</i></button>`;
  }).join('')}</div>`;
}
function mealRow(m) {
  return `<article class="meal-row${m.done ? ' done' : ''}" data-meal="${m.id}">
      <button type="button" class="check" data-act="tick" aria-label="Tick off ${esc(m.name)}">${I.check}</button>
      <div class="meal-row-copy"><b>${esc(m.name)}</b><span>${esc(m.items)}</span></div>
    </article>`;
}
function renderMeals() {
  const date = U.mealsDate, meals = getMeals(date);
  const rows = meals.map(m => mealRow(m)).join('');
  const t = mealTotals(date);
  const pct = t.n ? t.done / t.n : 0;
  $('#view-meals').innerHTML = `${weekSwitch(date)}
    ${hintSlot('meals')}
    <div class="hv-mealbar" id="mealSummary"><p>${t.done} / ${t.n} meals</p>${peakMeter(pct, 'Meals ticked off')}</div>
    ${meals.length ? `<div class="meal-day" id="mealList">${rows}</div>` : `<div class="list"><div class="empty"><b>No meals for this day</b></div></div>`}`;
  paintHvSheet();
}
function mealSummaryInner(date) {
  const t = mealTotals(date);
  const pct = t.n ? t.done / t.n : 0;
  const C = 2 * Math.PI * 42;
  return `<div class="ring${pct >= 1 ? ' is-complete' : ''}"><svg viewBox="0 0 100 100"><circle class="track" cx="50" cy="50" r="42"/><circle class="bar" cx="50" cy="50" r="42" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}"/></svg>
      <div class="ring-label"><div class="ring-pct">${Math.round(pct * 100)}%</div></div></div>
    <div class="sum-main"><div class="sum-cals">${esc(weekdayOf(date))}</div>
      <div class="sum-sub">${t.done} of ${t.n} meal${t.n === 1 ? '' : 's'} ticked off${t.n && t.done === t.n ? ', all done' : ''}</div>
      ${peakMeter(pct, 'Meals ticked off')}</div>`;
}
function refreshMealSummary() {
  const box = $('#mealSummary'); if (!box) return;
  const t = mealTotals(U.mealsDate), pct = t.n ? t.done / t.n : 0;
  const label = $('p', box); if (label) label.textContent = t.done + ' / ' + t.n + ' meals';
  const meter = $('.peak-meter', box); if (meter) meter.outerHTML = peakMeter(pct, 'Meals ticked off');
}

/* ================= Shopping ================= */
const SHOP = {
  month: [],
  week: [
    ['eggs', 'Eggs', ''],
    ['potatoes', 'Potatoes', ''],
    ['sweetpotato', 'Sweet potato', ''],
    ['rice', 'Rice', ''],
    ['chickenbreast', 'Chicken breast', ''],
    ['beef', 'Beef', ''],
    ['steak', 'Steak', ''],
    ['salmon', 'Salmon', ''],
    ['whitefish', 'White fish', ''],
    ['tuna', 'Tuna cans', ''],
    ['broccoli', 'Broccoli', ''],
    ['carrots', 'Carrots', ''],
    ['mayo', 'Mayonnaise', ''],
    ['corn', 'Sweet corn', ''],
    ['cottage', 'Cottage cheese', ''],
  ],
};
const SHOP_STORES = [{ id: 'haris', name: 'Haris & Co' }, { id: 'morrisons', name: 'Morrisons' }, { id: 'veg', name: 'Veg market' }];
const ALI_STORES = [
  { id: 'elsayed', name: 'El-Sayed Meat Market' },
  { id: 'hashems', name: 'Hashem’s' },
  { id: 'papaya', name: 'Papaya Food Market' },
];
const SHOP_AT = {
  chickenbreast: ['haris', 'morrisons'],
  beef: ['haris', 'morrisons'], steak: ['haris', 'morrisons'],
  salmon: ['haris', 'morrisons'], whitefish: ['haris', 'morrisons'], tuna: ['haris', 'morrisons'],
  eggs: ['morrisons', 'veg'], potatoes: ['veg', 'morrisons'], sweetpotato: ['veg', 'morrisons'],
  broccoli: ['veg', 'morrisons'], carrots: ['veg', 'morrisons'], corn: ['veg', 'morrisons'],
  rice: ['haris', 'morrisons'], mayo: ['morrisons'], cottage: ['morrisons'],
};
const SHOP_AT_ALI = {
  chickenbreast: ['elsayed', 'hashems'],
  beef: ['elsayed', 'hashems'], steak: ['elsayed', 'hashems'],
  salmon: ['elsayed', 'hashems'], whitefish: ['elsayed', 'hashems'], tuna: ['hashems', 'papaya'],
  eggs: ['hashems', 'papaya'], potatoes: ['papaya'], sweetpotato: ['papaya'],
  broccoli: ['papaya'], carrots: ['papaya'], corn: ['papaya'],
  rice: ['hashems', 'papaya'], mayo: ['hashems', 'papaya'], cottage: ['hashems', 'papaya'],
};
const SHOP_WHERE = [
  '<b>Haris & Co</b> for chicken breast, beef, steak, salmon, white fish and rice.',
  '<b>Morrisons</b> for eggs, tuna, mayonnaise, cottage cheese and the rest of the week.',
  '<b>Veg market</b> for potatoes, sweet potato, broccoli, carrots and sweet corn.',
];
const SHOP_WHERE_ALI = [
  '<b>El-Sayed Meat Market</b>, 26018 Ford Rd, Dearborn Heights, MI 48127, for chicken breast, beef, steak, salmon and white fish.',
  '<b>Hashem’s Roastery & Meat Market</b>, 26509 Ford Rd, Dearborn Heights, MI 48127, for meat and the cupboard shop.',
  '<b>Papaya Food Market</b>, 25633 W Warren Ave, Dearborn Heights, MI 48127, for potatoes, sweet potato, vegetables and groceries.',
  'No prices are listed. UK prices are not used.',
];
function forAli() { return ACTIVE === 'ali'; }
const LB_PER_KG = 2.20462;
const CM_PER_IN = 2.54;
function useLb() { return forAli(); }
function plateLb(kg) { return Math.round(num(kg) * LB_PER_KG * 2) / 2; }
function bodyLb(kg) { return Math.round(num(kg) * LB_PER_KG * 10) / 10; }
function e1Lb(kg) { return Math.round(num(kg) * LB_PER_KG); }
function wUnit() { return useLb() ? 'lb' : 'kg'; }
function fmtPlate(kg) {
  const w = useLb() ? plateLb(kg) : num(kg);
  if (!(w > 0)) return '';
  return w % 1 ? fmt(w, 1) : String(Math.round(w));
}
function fieldWeight(kg) {
  if (!(num(kg) > 0)) return '';
  return useLb() ? fmtPlate(kg) : String(num(kg));
}
function readPlate(raw, stored) {
  const text = String(raw == null ? '' : raw).trim();
  if (text === '') return '';
  if (!useLb()) return num(text);
  const shown = num(stored) > 0 ? plateLb(stored) : null;
  const typed = num(text);
  if (shown != null && Math.abs(typed - shown) < 0.001) return num(stored);
  return (Math.round(typed * 2) / 2) / LB_PER_KG;
}
function readBody(raw, stored) {
  const text = String(raw == null ? '' : raw).trim();
  if (!text || !(num(text) > 0)) return 0;
  if (!useLb()) return round1(num(text));
  const typed = Math.round(num(text) * 10) / 10;
  if (num(stored) > 0 && typed === bodyLb(stored)) return num(stored);
  return typed / LB_PER_KG;
}
function heightInches(cm) { return Math.round(num(cm) / CM_PER_IN); }
function heightLabel(cm) {
  if (!(num(cm) > 0)) return '';
  const inches = heightInches(cm);
  return Math.floor(inches / 12) + "'" + (inches % 12) + '"';
}
function readHeight(ft, inch, stored) {
  const inches = Math.round(num(ft) * 12 + num(inch));
  if (!(inches > 0)) return null;
  if (num(stored) > 0 && heightInches(stored) === inches) return num(stored);
  return Math.round(inches * CM_PER_IN * 10) / 10;
}
function shownSeries(points, mode) {
  if (!useLb()) return points || [];
  return (points || []).map(p => ({
    date: p.date,
    value: mode === 'body' ? bodyLb(p.value) : mode === 'plate' ? plateLb(p.value) : e1Lb(p.value),
    reps: p.reps,
  }));
}
function fmtVol(kg) {
  const v = useLb() ? num(kg) * LB_PER_KG : num(kg);
  return v >= 10000 ? fmt(v / 1000, 1) + 'k' : fmtInt(v);
}
function shopStoreList() { return forAli() ? ALI_STORES : SHOP_STORES; }
function shopAtMap() { return forAli() ? SHOP_AT_ALI : SHOP_AT; }
function shopWhereList() { return forAli() ? SHOP_WHERE_ALI : SHOP_WHERE; }
const SHOP_PREP = [];
const SHOP_DO = {};
const weekStart = d => addDays(d, -mod(parseISO(d).getDay() - 1, 7)); // Monday
function shopSync() { const ws = weekStart(today()); if (S.shop.weekOf !== ws) { S.shop.week = {}; S.shop.weekOf = ws; save(); } }
const monthItems = () => SHOP.month.flatMap(g => g.items);
function allShopItems() {
  return monthItems().map(([id, name, qty]) => ({ list: 'month', id, name, qty }))
    .concat(SHOP.week.map(([id, name, qty]) => ({ list: 'week', id, name, qty })))
    .concat(S.shop.extras.map(x => ({ list: 'extras', id: x.id, name: x.name, qty: '' })));
}
const shopName = x => x.name.replace(/\(.*?\)/g, ' ').replace(/,.*$/, '').trim();
const isGot = (list, id) => list === 'extras' ? !!(S.shop.extras.find(x => x.id === id) || {}).done : !!S.shop[list][id];
function setGot(list, id, v) { if (list === 'extras') { const x = S.shop.extras.find(y => y.id === id); if (x) x.done = v; } else if (v) S.shop[list][id] = true; else delete S.shop[list][id]; }
function shopCount(list) {
  const ids = list === 'month' ? monthItems().map(i => i[0]) : list === 'week' ? SHOP.week.map(i => i[0]) : S.shop.extras.map(x => x.id);
  return { got: ids.filter(id => isGot(list, id)).length, n: ids.length };
}
function shopStores(id) { return (shopAtMap()[id] || []).map(k => shopStoreList().find(s => s.id === k)).filter(Boolean); }
function shopRow(list, id, name, qty, del) {
  const tags = shopStores(id);
  const at = tags.length ? `<div class="shop-at">${tags.map(s => `<span>${esc(s.name)}</span>`).join('')}</div>` : '';
  const prep = SHOP_DO[id];
  return `<div class="srow${isGot(list, id) ? ' done' : ''}" data-list="${list}" data-sid="${esc(id)}">
    <button class="check" data-act="shop-tick" aria-label="Tick ${esc(name)}">${I.check}</button>
    <div class="shop-copy">
      <div class="item-title">${esc(name)}</div>
      ${qty ? `<div class="shop-qty">${esc(qty)}</div>` : ''}
      ${at}
      ${prep ? `<div class="shop-do">${prep.map(p => `<p>${esc(p)}</p>`).join('')}</div>` : ''}
    </div>
    ${del ? `<button class="del" data-act="shop-del" aria-label="Remove ${esc(name)}">${I.x}</button>` : ''}</div>`;
}
function renderShop() {
  shopSync();
  if (!U.shopShown) { U.open.add('shop-month'); U.open.add('shop-week'); U.shopShown = true; }
  const filt = U.shopFilter || 'all';
  const shown = id => filt === 'all' || (shopAtMap()[id] || []).includes(filt);
  const m = shopCount('month'), w = shopCount('week'), x = shopCount('extras');
  const all = m.got + w.got + x.got, total = m.n + w.n + x.n;
  const card = (id, kicker, count, sub, body) => `<div class="card${isOpen(id)}" data-card="${id}">
    <div class="card-head" data-act="toggle"><div class="grow"><div class="card-kicker">${kicker}</div>
      <div class="card-big"><span data-count="${id}">${count}</span></div><div class="item-sub" style="margin-top:2px">${sub}</div></div>
      <div class="head-right">${I.chev}</div></div>
    <div class="expand"><div class="expand-in"><div class="expand-body">${body}</div></div></div></div>`;
  const cnt = c => `${c.got}<small>of ${c.n}</small>`;
  const monthVis = SHOP.month.map(g => ({ g, items: g.items.filter(([id]) => shown(id)) })).filter(g => g.items.length);
  const weekVis = SHOP.week.filter(([id]) => shown(id));
  const monthBody = monthVis.map(g => `<div class="shop-g"><div class="shop-gh">${g.g.g}${g.g.note ? `<span>${g.g.note}</span>` : ''}</div>
      ${g.items.map(([id, n, q]) => shopRow('month', id, n, q)).join('')}</div>`).join('') +
    `<div class="actions"><span class="faint" style="font-size:12.5px">Ticks stay until your next big shop</span><button class="pill pill-sm" data-act="shop-reset" data-list="month">New shop</button></div>`;
  const weekBody = `<div class="shop-g">${weekVis.map(([id, n, q]) => shopRow('week', id, n, q)).join('')}</div>
    <div class="actions"><span class="faint" style="font-size:12.5px">Clears itself every Monday</span><button class="pill pill-sm" data-act="shop-reset" data-list="week">Reset</button></div>`;
  const extraBody = `${S.shop.extras.length ? `<div class="shop-g">${S.shop.extras.map(e => shopRow('extras', e.id, e.name, '', true)).join('')}</div>` : ''}
    <form class="inline-add" data-form="shop-add" autocomplete="off" style="margin-top:${S.shop.extras.length ? 12 : 0}px"><input class="field" name="v" placeholder="Add an item, e.g. oats"><button class="pill pill-gold" type="submit">Add</button></form>`;
  const tips = (id, kicker, sub, list) => `<div class="card card-sm${isOpen(id)}" data-card="${id}"><div class="card-head" data-act="toggle"><div class="grow"><div class="card-kicker">${kicker}</div>${sub ? `<div class="item-sub">${sub}</div>` : ''}</div><div class="head-right">${I.chev}</div></div>
    <div class="expand"><div class="expand-in"><div class="expand-body"><ul class="tips">${list.map(t => `<li>${t}</li>`).join('')}</ul></div></div></div></div>`;
  const filtBar = `<div class="shop-filt" role="tablist" aria-label="Filter by store">${[{ id: 'all', name: 'All' }, ...shopStoreList()].map(s =>
    `<button class="chip${filt === s.id ? ' on' : ''}" data-act="shop-filter" data-store="${s.id}">${esc(s.name)}</button>`).join('')}</div>`;
  $('#view-shop').innerHTML = `
    <div class="panel shop-sum"><div class="grow"><div class="card-kicker">This week</div>
      <div class="sum-cals"><span data-count="all-got" style="color:inherit;font-size:inherit">${all}</span> <span>of <span data-count="all-n" style="font-size:inherit">${total}</span> in the trolley</span></div></div>
      ${peakMeter(total ? all / total : 0, 'Shopping progress')}</div>
    ${filtBar}
    ${monthVis.length ? card('shop-month', 'Big monthly shop', cnt(m), 'Meat, frozen and cupboard', monthBody) : ''}
    ${weekVis.length ? card('shop-week', 'This week', cnt(w), 'Foods from the 7-day meals', weekBody) : ''}
    ${filt === 'all' ? card('shop-extras', 'Your extras', x.n ? cnt(x) : '<span class="faint">—</span>', x.n ? 'Things you’ve added' : 'Add anything else you need', extraBody) : ''}
    ${tips('shop-where', 'Where to shop', '', shopWhereList())}
    `;
}
function refreshShopCounts() {
  const m = shopCount('month'), w = shopCount('week'), x = shopCount('extras'), all = m.got + w.got + x.got, total = m.n + w.n + x.n;
  const set = (k, html) => { const el = $(`[data-count="${k}"]`); if (el) el.innerHTML = html; };
  set('shop-month', `${m.got}<small>of ${m.n}</small>`); set('shop-week', `${w.got}<small>of ${w.n}</small>`); if (x.n) set('shop-extras', `${x.got}<small>of ${x.n}</small>`);
  set('all-got', all); set('all-n', total);
  const meter = $('.shop-sum .peak-meter'); if (meter) meter.outerHTML = peakMeter(total ? all / total : 0, 'Shopping progress');
}

/* ================= Gym view ================= */
const clock = ms => { const t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, sec = t % 60; return h ? h + ':' + pad(m) + ':' + pad(sec) : m + ':' + pad(sec); };
const hhmm = ms => { const d = new Date(ms + CLOCK); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
function sessionMs(w) {
  if (!w || !w.start) return 0;
  return (w.active || 0) + (w.tick ? Math.max(0, Date.now() - w.tick) : 0);
}
function parkGym() {
  const w = S.workouts[today()];
  if (!w || !w.start || w.end || !w.tick) return;
  w.active = (w.active || 0) + Math.max(0, Date.now() - w.tick);
  delete w.tick; save();
}
function wakeGym() {
  const w = S.workouts[today()];
  if (!w || !w.start || w.end || !w.guide || w.guide.phase === 'done' || w.guide.open === false) return;
  if (!w.tick) { w.tick = Date.now(); save(); }
}
function dayMinutes(day) {
  const xs = S.gym.templates[day] || [];
  const rest = xs.reduce((a, x) => a + num(x.sets) * (num(x.rest) || 90), 0);
  const work = xs.reduce((a, x) => a + num(x.sets) * 45, 0);
  return Math.round((rest + work) / 60);
}
function coachOf(ex) {
  if (!ex) return null;
  if (ex.key && LIB[ex.key]) return LIB[ex.key];
  return libFor(ex.name);
}
function lastLine(name, date) {
  const lt = lastTime(name, date); if (!lt) return 'Last time: none yet';
  const t = topSet(lt.sets);
  return t && num(t.weight) ? `Last time: ${useLb() ? fmtPlate(t.weight) : fmt(num(t.weight))} ${wUnit()} × ${num(t.reps)}` : `Last time: ${setsSummary(lt.sets)}`;
}
const EX_PHOTOS = new Set(['smith', 'fly', 'mdip', 'latraise', 'dblat', 'preacher', 'curl', 'pulldown', 'tbar', 'dsrow', 'cablerow', 'rope', 'ohrope', 'revfly', 'legpress', 'sldl', 'legext', 'legcurl', 'adduct', 'calf', 'abcrunch']);
function exercisePhoto(key, title) {
  if (!EX_PHOTOS.has(key)) return '';
  const alt = esc(title);
  const note = key === 'revfly' ? '<p class="ex-note">vice versa for other side.</p>' : '';
  return `<figure class="ex-photo"><img class="ex-move" src="assets/exercises/${key}.webp" alt="${alt}" width="180" height="180" loading="lazy"><img class="ex-still" src="assets/exercises/${key}-still.webp" alt="" width="180" height="180" loading="lazy"></figure>${note}`;
}
function guideOrder(w) {
  return (w.exercises || []).map((_, i) => ({ phase: 'work', i }));
}
function guideAt(w) {
  const order = guideOrder(w), g = w.guide || { phase: 'work', i: 0 };
  if (!order.length) return { order, idx: 0 };
  if (g.phase === 'down') return { order, idx: order.length - 1 };
  if (g.phase === 'warmup') return { order, idx: 0 };
  let idx = order.findIndex(s => s.phase === g.phase && s.i === g.i);
  if (idx < 0) idx = 0;
  return { order, idx };
}
let gymPreview = null, gymMove = null, gymSaved = null, gymGuideEx = null;
function parkSavedSession(date, w) {
  if (!w || !w.end) return;
  if (!Array.isArray(S.saved)) S.saved = [];
  const copy = JSON.parse(JSON.stringify(w));
  delete copy.tick;
  delete copy.guide;
  copy.date = date;
  copy.id = copy.id || ('kept-' + date + '-' + (copy.end || 0) + '-' + (copy.day || ''));
  if (!S.saved.some(x => x && x.id === copy.id)) S.saved.push(copy);
}
function startSession(day) {
  unlockAudio();
  if (day === 'empty') { startEmptyWorkout(); return; }
  const d = today(), cur = S.workouts[d];
  if (cur && cur.start && !cur.end) {
    if (cur.day !== day) { toast(`Finish ${DAYNAME[cur.day] || 'Workout'} first`); return; }
    alignLiveWorkout(cur, S.gym.templates);
    if (!cur.guide || !cur.guide.phase || cur.guide.phase === 'done' || cur.guide.phase === 'warmup') cur.guide = { phase: 'work', i: 0, open: true };
    else cur.guide.open = true;
    cur.tick = Date.now(); save(); U.gymDate = d; render(); window.scrollTo({ top: 0 }); return;
  }
  if (cur && cur.end) {
    if (cur.day === day) { cur.guide = { phase: 'done', i: 0 }; save(); U.gymDate = d; render(); return; }
    parkSavedSession(d, cur);
  }
  S.workouts[d] = { day, exercises: fromTemplate(day), start: Date.now(), tick: Date.now(), active: 0, guide: { phase: 'work', i: 0, open: true } };
  S.gym.anchor = { date: d, idx: Math.max(0, CYCLE.indexOf(day)) };
  save(); U.gymDate = d; render(); window.scrollTo({ top: 0 });
}
function closeGym() {
  gymPreview = null;
  gymMove = null;
  const w = S.workouts[today()];
  if (w && w.guide && w.guide.phase === 'done') w.guide = null;
  else if (w && w.start && !w.end) {
    if (w.tick) { w.active = (w.active || 0) + Math.max(0, Date.now() - w.tick); delete w.tick; }
    if (!w.guide) w.guide = { phase: 'work', i: 0, open: false };
    else if (w.guide.phase === 'warmup') { w.guide.phase = 'work'; w.guide.i = 0; w.guide.open = false; }
    else w.guide.open = false;
  }
  save(); render(); window.scrollTo({ top: 0 });
}
function shiftGuide(dir) {
  const w = S.workouts[today()]; if (!w || !w.guide) return;
  const { order, idx } = guideAt(w);
  const next = order[Math.max(0, Math.min(order.length - 1, idx + dir))];
  w.guide = { phase: next.phase, i: next.i, open: w.guide.open !== false };
  if (!w.tick) w.tick = Date.now();
  save(); render(); window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
}
function finishSession() {
  const w = S.workouts[today()]; if (!w) return;
  w.dur = sessionMs(w); w.end = Date.now(); delete w.tick;
  stampPrs(today());
  w.guide = { phase: 'done', i: 0 };
  gymGuideEx = null;
  grant('workout:' + today(), 100);
  stopRest(); save(); render(); window.scrollTo({ top: 0 });
}
function renderGym() {
  const date = U.gymDate;
  if (date === today()) wakeGym();
  if (gymSaved) {
    const saved = (S.saved || []).find(x => x && x.id === gymSaved);
    document.body.classList.remove('guiding');
    if (!saved) gymSaved = null;
    else { $('#view-gym').innerHTML = `${hintSlot('gym')}${renderGymLog(saved.date, saved)}`; return; }
  }
  const w = S.workouts[date];
  if (w && !w.empty && alignLiveWorkout(w, S.gym && S.gym.templates)) save();
  const guiding = date === today() && w && w.guide && w.guide.phase && w.guide.phase !== 'done' && w.guide.open !== false && w.start && !w.end;
  document.body.classList.toggle('guiding', !!guiding);
  let body;
  if (date !== today()) body = renderGymLog(date, w);
  else if (w && w.guide && w.guide.phase === 'done') body = renderGymSummary(w);
  else if (guiding) body = renderGymLive(w);
  else if (gymPreview && !(w && w.start && !w.end)) body = renderGymPreview(gymPreview);
  else body = renderGymLand(w);
  const hist = date === today() && !guiding && !gymPreview && !(w && w.guide && w.guide.phase === 'done') ? renderGymHist(date) : '';
  $('#view-gym').innerHTML = `${hintSlot('gym')}${body}${hist}`;
  paintMoveSheet();
  paintRest();
  paintNavTitle();
  paintHvSheet();
}
function paintMoveSheet() {
  let host = $('#moveHost');
  if (!host) { host = document.createElement('div'); host.id = 'moveHost'; document.body.appendChild(host); }
  host.innerHTML = moveSheetHTML();
}
function moveSheetHTML() {
  if (!gymMove || !DAYNAME[gymMove]) return '';
  const name = DAYNAME[gymMove];
  return `<div class="move-sheet" role="dialog" aria-label="Move on to ${esc(name)}">
    <button type="button" class="move-scrim" data-act="gym-move-cancel" aria-label="Cancel"></button>
    <div class="move-card">
      <p class="move-copy">Today’s workout is already saved. Move on to ${esc(name)}?</p>
      <button type="button" class="pill pill-gold move-yes" data-act="gym-move-yes" data-day="${gymMove}">Yes, start ${esc(name)}</button>
      <button type="button" class="move-cancel" data-act="gym-move-cancel">Cancel</button>
    </div>
  </div>`;
}
function planList(day) {
  const xs = S.gym.templates[day] || [];
  return `<ol class="gym-plan">${xs.map((t, i) => {
    const lib = (t.key && LIB[t.key]) || libFor(t.name);
    const sets = num(t.sets) || (lib && lib.sets) || 0;
    const reps = (lib && lib.repText) || t.reps || '';
    const rest = restLabel(num(t.rest) || (lib && lib.rest) || 180);
    return `<li><span class="gym-n">${i + 1}</span><span class="gym-ex">${esc(t.name)}</span><span class="gym-rx">${esc(sets + ' × ' + reps + ' · ' + rest)}</span></li>`;
  }).join('')}</ol>`;
}
function nextSession(from) {
  for (let i = 1; i <= 4; i++) {
    const date = addDays(from, i), day = cycleDay(date);
    if (day !== 'rest') return { date, day };
  }
  return { date: addDays(from, 1), day: 'push' };
}
function renderGymLand(w) {
  const live = w && w.start && !w.end;
  const card = day => {
    const xs = S.gym.templates[day] || [];
    const on = live && w.day === day;
    const done = w && w.end && w.day === day;
    const label = on ? 'Resume' : done ? 'View Summary' : 'Start Routine';
    const preview = xs.map(t => t.name).join(', ');
    return `<article class="hv-routine">
      <div class="hv-routine-h"><button type="button" data-act="gym-routine" data-day="${day}" style="color:inherit;text-align:left"><b>${esc(DAYNAME[day])}</b></button>
        <button type="button" class="hv-more" data-act="gym-routine" data-day="${day}" aria-label="${esc(DAYNAME[day])} details">···</button></div>
      <button type="button" class="hv-preview" data-act="gym-routine" data-day="${day}" style="width:100%;text-align:left">${esc(preview)}</button>
      <button type="button" class="hv-start${on ? ' hv-resume' : ''}" data-act="${on || done ? 'gym-start' : 'gym-begin'}" data-day="${day}">${label}</button>
    </article>`;
  };
  const folder = `<button type="button" class="hv-folder" data-act="routines-toggle"><span>${HV.routinesOpen ? '▾' : '▸'} My Routines (3)</span><i></i></button>`;
  const resume = live ? `<button type="button" class="hv-start hv-resume" data-act="gym-start" data-day="${esc(w.day || 'empty')}" style="margin-bottom:8px">Resume ${esc(DAYNAME[w.day] || 'Workout')}</button>` : '';
  return `<div class="gym-land">
    <p class="hv-sec">Quick Start</p>
    ${resume}
    <button type="button" class="hv-quick" data-act="gym-empty"><span>+</span> Start Empty Workout</button>
    <p class="hv-sec">Routines</p>
    ${folder}
    ${HV.routinesOpen ? ['push', 'pull', 'legs'].map(card).join('') : ''}
  </div>`;
}
function renderGymHist(date) {
  const live = S.workouts[today()];
  const rows = workoutFeedRows().filter(r => !(r.date === today() && live && live.start && !live.end && !r.saved)).slice(0, 8);
  if (!rows.length) return '';
  return `<p class="hv-sec">Recent Workouts</p>${rows.map(feedCardHTML).join('')}`;
}
function renderGymLog(date, w) {
  const rows = (w && w.exercises || []).map(e => `<div class="item"><div class="item-head"><div class="item-main"><div class="item-title">${esc(e.name)}</div><div class="item-sub">${esc(setsSummary(e.sets.filter(loggedSet)))}</div></div></div></div>`).join('');
  return `<button class="pill pill-sm gym-back" data-act="gym-today">Today</button>
    <h2 class="gym-screen-title">${esc(longDate(date))}</h2>
    <p class="gym-screen-sub">${w && w.day && DAYNAME[w.day] ? DAYNAME[w.day] : 'Logged session'}${w && w.dur ? ' · ' + Math.max(1, Math.round(w.dur / 60000)) + ' min' : ''}</p>
    ${rows ? `<div class="list">${rows}</div>` : '<div class="list"><div class="empty"><b>Nothing logged this day</b></div></div>'}`;
}
function blockList(title, items, cls) {
  return `<section class="g-block"><h3>${title}</h3><ol class="${cls}">${items.map(t => `<li>${esc(t)}</li>`).join('')}</ol></section>`;
}
function liveWorkoutStats(w) {
  const exercises = (w && w.exercises) || [];
  const doneSets = exercises.reduce((a, e) => a + ((e && e.sets) || []).filter(s => s && s.done).length, 0);
  const planned = exercises.reduce((a, e) => a + ((e && e.sets) || []).length, 0);
  const vol = exercises.reduce((a, e) => a + volume(((e && e.sets) || []).filter(s => s && s.done)), 0);
  return { doneSets, planned, vol };
}
function livePrefill(ex, index, set) {
  const prev = lastSession(ex.name, today());
  const ref = prev && prev.sets && prev.sets[index];
  const weight = num(set.weight) > 0 ? set.weight : (ref && num(ref.weight) > 0 ? ref.weight : '');
  const reps = num(set.reps) > 0 ? set.reps : (ref && num(ref.reps) > 0 ? ref.reps : (set.target || ''));
  return { weight, reps };
}
function liveThumb(ex) {
  const c = coachOf(ex);
  const key = (c && c.pose) || ex.key || '';
  if (!EX_PHOTOS.has(key)) return `<button type="button" class="live-thumb live-thumb-fallback" data-act="gym-guide" data-ex="${esc(ex.id)}" aria-label="Exercise guide">${I.info}</button>`;
  return `<button type="button" class="live-thumb" data-act="gym-guide" data-ex="${esc(ex.id)}" aria-label="${esc(ex.name)} guide">
    <img class="ex-move" src="assets/exercises/${key}.webp" alt="" width="44" height="44" loading="lazy">
    <img class="ex-still" src="assets/exercises/${key}-still.webp" alt="" width="44" height="44" loading="lazy">
  </button>`;
}
function liveSetRow(ex, set, index) {
  const fill = livePrefill(ex, index, set);
  const prev = prevLabel(ex.name, today(), index);
  return `<div class="live-set${set.done ? ' is-done' : ''}" data-set="${esc(set.id)}">
    <span class="live-n">${index + 1}</span>
    <button type="button" class="live-prev" data-act="use-prev">${esc(prev)}</button>
    <input class="field live-kg" data-sf="weight" inputmode="decimal" value="${esc(fieldWeight(fill.weight))}" placeholder="0" aria-label="Weight ${wUnit()}">
    <input class="field live-reps" data-sf="reps" inputmode="numeric" value="${esc(num(fill.reps) || fill.reps || '')}" placeholder="${esc(String(set.target || '0'))}" aria-label="Reps">
    <button type="button" class="set-check live-check${set.done ? ' on' : ''}" data-act="set-done" aria-label="Set ${index + 1} done">${I.check}</button>
    ${(set.pr && set.pr.length) ? '<span class="pr-chip">🏅 PR</span>' : ''}
  </div>`;
}
function renderGymGuideSheet(w) {
  return '';
}
function renderGymLive(w) {
  const stats = liveWorkoutStats(w);
  const unit = wUnit();
  const pct = stats.planned ? Math.round(stats.doneSets / stats.planned * 100) : 0;
  const cards = (w.exercises || []).filter(e => e && e.kind !== 'warmup' && e.kind !== 'down').map(e => {
    const done = (e.sets || []).filter(s => s && s.done).length;
    const total = (e.sets || []).length;
    const complete = total > 0 && done === total;
    const restSec = num(e.rest);
    const restTxt = restSec === 0 ? 'OFF' : restClock(restSec || 180).replace('m ', 'min ').replace(/s$/, 's');
    return `<article class="live-card${complete ? ' is-complete' : ''}" data-ex="${esc(e.id)}">
      <header class="live-card-h">
        ${liveThumb(e)}
        <div class="live-card-copy"><button type="button" class="live-name" data-act="gym-guide" data-ex="${esc(e.id)}">${esc(e.name)}</button><p>${done}/${total} sets</p></div>
        <button type="button" class="live-menu" data-act="del-ex" aria-label="Remove exercise">⋮</button>
      </header>
      <input class="live-note" data-nf="note" value="${esc(e.note || '')}" placeholder="Add notes here...">
      <button type="button" class="live-restrow" data-act="rest-pick" data-ex="${esc(e.id)}">${I.clock}<span>Rest Timer: ${esc(restTxt)}</span></button>
      <div class="live-cols"><span>Set</span><span>Previous</span><span>${esc(unit)}</span><span>Reps</span><span>✓</span></div>
      <div class="live-sets">${(e.sets || []).map((s, i) => liveSetRow(e, s, i)).join('')}</div>
      <button type="button" class="live-add" data-act="add-set">+ Add Set</button>
    </article>`;
  }).join('');
  return `<div class="live-log">
    <div class="live-head" id="liveHead">
      <div class="live-head-top">
        <button type="button" class="live-close" data-act="gym-land" aria-label="Collapse">⌄</button>
        <p class="live-day">Log Workout</p>
        <button type="button" class="live-watch" data-act="rest-toggle" aria-label="Rest timer">${I.clock}</button>
        <button type="button" class="live-finish" data-act="gym-finish">Finish</button>
      </div>
      <div class="live-prog" id="liveProg"><i style="width:${pct}%"></i></div>
      <div class="live-stats">
        <div><span>Duration</span><b data-timer="live">${clock(sessionMs(w))}</b></div>
        <div><span>Volume</span><b id="liveVol">${fmtVol(stats.vol)} ${esc(unit)}</b></div>
        <div><span>Sets</span><b id="liveSets">${stats.doneSets} / ${stats.planned}</b></div>
      </div>
    </div>
    ${cards || '<p class="td-empty" style="padding:24px 16px">Add an exercise to start logging sets.</p>'}
    <div class="live-foot">
      <button type="button" class="live-add-ex" data-act="add-ex-open">+ Add Exercise</button>
      <div class="live-foot-row">
        <button type="button" data-act="open-settings">Settings</button>
        <button type="button" class="danger" data-act="gym-discard">Discard Workout</button>
      </div>
    </div>
    <div class="live-rest" id="liveRest" hidden>
      <span class="live-rest-fill" id="liveRestFill"></span>
      <button type="button" class="live-rest-btn" data-rest="sub">−15s</button>
      <b id="liveRestTime">3:00</b>
      <button type="button" class="live-rest-btn" data-rest="add">+15s</button>
      <button type="button" class="live-rest-skip" data-rest="skip">Skip</button>
    </div>
  </div>`;
}
function paintLiveHead() {
  const w = S.workouts[today()];
  if (!w || !$('#liveHead')) return;
  const stats = liveWorkoutStats(w);
  const timer = $('[data-timer="live"]');
  if (timer) timer.textContent = clock(sessionMs(w));
  if ($('#liveVol')) $('#liveVol').textContent = fmtVol(stats.vol) + ' ' + wUnit();
  if ($('#liveSets')) $('#liveSets').textContent = stats.doneSets + ' / ' + stats.planned;
  const prog = $('#liveProg i'); if (prog) prog.style.width = (stats.planned ? Math.round(stats.doneSets / stats.planned * 100) : 0) + '%';
  $$('.live-card').forEach(card => {
    const ex = (w.exercises || []).find(x => x && x.id === card.dataset.ex);
    if (!ex) return;
    const done = (ex.sets || []).filter(s => s && s.done).length;
    const total = (ex.sets || []).length;
    card.classList.toggle('is-complete', total > 0 && done === total);
    const line = $('.live-card-copy p', card);
    if (line) line.textContent = done + '/' + total + ' sets';
  });
}
function renderGymGuide(w) {
  return renderGymLive(w);
}
function renderGymPreview(day) {
  const meta = SPLIT[day];
  const xs = S.gym.templates[day] || [];
  const total = xs.reduce((a, t) => a + (num(t.sets) || 0), 0);
  const rows = xs.map((t, i) => {
    const lib = (t.key && LIB[t.key]) || libFor(t.name);
    const sets = num(t.sets) || (lib && lib.sets) || 0;
    const reps = (lib && lib.repText) || t.reps || '';
    const rest = restLabel(num(t.rest) || (lib && lib.rest) || 180);
    const lt = lastTime(t.name, today());
    const top = lt && topSet((lt.sets || []).filter(s => num(s.weight) > 0));
    const prev = top && num(top.weight) ? `<span class="sum-prev">Previous top set ${esc(useLb() ? fmtPlate(top.weight) : fmt(num(top.weight), num(top.weight) % 1 ? 1 : 0))} ${wUnit()} × ${esc(String(num(top.reps)))}</span>` : '';
    return `<li><b>${esc(t.name)}</b><span>${esc(sets + ' × ' + reps + ' · ' + rest)}</span>${prev}</li>`;
  }).join('');
  return `<div class="gym-sum">
    <button type="button" class="gym-x" data-act="gym-preview-close" aria-label="Close">${I.x}</button>
    <p class="g-kicker">Today</p>
    <h2 class="gym-screen-title">${esc(meta.title)}</h2>
    <p class="g-muscles">${esc(meta.muscles)}</p>
    <p class="gym-meta"><span>${total} sets</span><span>About ${dayMinutes(day)} min</span></p>
    <ol class="gym-sum-list">${rows}</ol>
    <button type="button" class="pill pill-gold gym-go" data-act="gym-begin" data-day="${day}">Start workout</button>
  </div>`;
}
function renderGymSummary(w) {
  const sets = w.exercises.reduce((a, e) => a + e.sets.filter(loggedSet).length, 0);
  const planned = w.exercises.reduce((a, e) => a + e.sets.length, 0);
  const vol = w.exercises.reduce((a, e) => a + volume(e.sets.filter(loggedSet)), 0);
  const mins = Math.max(1, Math.round((w.dur || sessionMs(w)) / 60000));
  const rows = w.exercises.map(e => {
    const done = e.sets.filter(loggedSet), t = topSet(done);
    const bit = done.length ? (t && num(t.weight) ? `${useLb() ? fmtPlate(t.weight) : fmt(num(t.weight))} ${wUnit()} × ${num(t.reps)}` : setsSummary(done)) : 'Skipped';
    return `<div class="item"><div class="item-head"><div class="item-main"><div class="item-title">${esc(e.name)}</div><div class="item-sub">${done.length}/${e.sets.length} sets</div></div><div class="item-val">${esc(bit)}</div></div></div>`;
  }).join('');
  const kindWord = { weight: 'heaviest', reps: 'most reps', e1rm: 'best 1RM' };
  const prs = (w.prs || []).map(p => `<li><b>${esc(p.name)}</b> · ${esc(useLb() ? fmtPlate(p.weight) : fmt(p.weight, p.weight % 1 ? 1 : 0))} ${wUnit()} × ${esc(String(p.reps))} · ${esc((p.kinds || []).map(k => kindWord[k] || k).join(', '))}</li>`).join('');
  const prBlock = prs ? `<section class="g-block"><h3>PRs</h3><ul class="pr-list">${prs}</ul></section>` : '';
  return `<p class="g-kicker">Finished · ${DAYNAME[w.day] || ''}</p><h2 class="gym-screen-title">Session saved</h2>
    ${prBlock}
    <div class="panel stats live-summary"><div class="stat"><div class="stat-v">${mins}</div><div class="stat-l">Minutes</div></div>
      <div class="stat"><div class="stat-v">${sets}<span class="stat-of">/${planned}</span></div><div class="stat-l">Sets</div></div>
      <div class="stat"><div class="stat-v">${fmtVol(vol)}</div><div class="stat-l">Volume ${wUnit()}</div></div></div>
    <div class="list">${rows}</div>
    <button class="pill pill-gold gym-start" data-act="gym-land">Back to gym</button>`;
}
function paintPrChip(row, kinds) {
  if (!row) return;
  let chip = $('.pr-chip', row);
  if (kinds && kinds.length) {
    if (!chip) { chip = document.createElement('span'); chip.className = 'pr-chip'; chip.textContent = 'PR'; row.appendChild(chip); }
  } else if (chip) chip.remove();
}
function refreshExerciseHead(item, e) {
  if (!e) return;
  const badge = item && $('.badge-n', item);
  if (badge) badge.textContent = e.sets.filter(loggedSet).length + '/' + e.sets.length;
  const sub = item && $('.item-sub', item);
  if (sub) sub.textContent = setsSummary(e.sets) + ' · ' + restLabel(num(e.rest) || 180);
  const val = item && $('.item-val', item);
  const t = topSet(e.sets);
  if (val) val.textContent = t && num(t.weight) ? (useLb() ? fmtPlate(t.weight) : fmt(num(t.weight))) + ' ' + wUnit() : '';
}
function addExercise(date, name) {
  name = titleCase(name); if (!name) return null;
  const w = ensureWorkout(date);
  const keys = nameKeys(name);
  let e = w.exercises.find(x => keys.has(exKey(x.name)));
  if (!e) {
    const known = libFor(name), tp = tplFor(name);
    e = { id: uid(), key: known ? (Object.keys(LIB).find(k => LIB[k] === known) || '') : '', name: known ? known.name : name, rest: tp ? num(tp.rest) || 180 : (known ? known.rest : 180), note: tp ? tp.note || '' : '', sets: [] };
    w.exercises.push(e);
  }
  U.lastExercise = e.name; return e;
}

/* ================= Chart (hand-rolled SVG, monotone curve) ================= */
let chartN = 0;
function monotonePath(pts) {
  const n = pts.length; if (n === 1) return `M${pts[0][0]},${pts[0][1]}`;
  const dx = [], dy = [], m = [], t = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; dy[i] = pts[i + 1][1] - pts[i][1]; m[i] = dx[i] ? dy[i] / dx[i] : 0; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) { if (m[i] === 0) { t[i] = t[i + 1] = 0; continue; } const a = t[i] / m[i], b = t[i + 1] / m[i], h = a * a + b * b; if (h > 9) { const k = 3 / Math.sqrt(h); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; } }
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < n - 1; i++) { const h = dx[i] / 3; d += ` C${pts[i][0] + h},${pts[i][1] + t[i] * h} ${pts[i + 1][0] - h},${pts[i + 1][1] - t[i + 1] * h} ${pts[i + 1][0]},${pts[i + 1][1]}`; }
  return d;
}
function chartSVG(points, unit, raw) {
  if (!points.length) return `<div class="empty" style="padding:18px 0">No entries yet</div>`;
  const id = 'g' + (++chartN), W = Math.max(240, Math.round(Math.min(window.innerWidth || 380, 520) - 66)), H = 168, L = 4, R = 34, T = 14, B = 22;
  const vals = points.map(p => p.value).concat((raw || []).map(p => p.value)); let lo = Math.min(...vals), hi = Math.max(...vals);
  const padv = (hi - lo) * 0.18 || Math.max(1, hi * 0.02); lo -= padv; hi += padv;
  const t0 = parseISO(points[0].date).getTime(), t1 = parseISO(points[points.length - 1].date).getTime();
  const X = (p, i) => points.length === 1 ? W / 2 : t1 === t0 ? L + (W - L - R) * i / (points.length - 1) : L + (W - L - R) * (parseISO(p.date).getTime() - t0) / (t1 - t0);
  const Y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  const xy = points.map((p, i) => [round1(X(p, i)), round1(Y(p.value))]);
  const line = monotonePath(xy), last = xy[xy.length - 1];
  const area = `${line} L${last[0]},${H - B} L${xy[0][0]},${H - B} Z`;
  const grid = [0, 0.5, 1].map(f => `<line x1="0" x2="${W - R}" y1="${T + (H - T - B) * f}" y2="${T + (H - T - B) * f}"/>`).join('');
  const ylabs = [hi, (hi + lo) / 2, lo].map((v, i) => `<text class="yl" x="${W}" y="${T + (H - T - B) * (i / 2) + 3}" text-anchor="end">${fmt(v, 1)}</text>`).join('');
  const daily = raw && raw.length ? raw : points;
  const mark = daily.map((p, i) => {
    const prev = i ? daily[i - 1] : null;
    return { x: round1(X(p, i)), y: round1(Y(p.value)), v: p.value, d: p.date, prev: prev ? prev.value : null };
  });
  const data = esc(JSON.stringify(mark));
  const r = mark.length > 40 ? 3.1 : 4.2;
  const dots = mark.map(p => `<circle class="day-dot" data-day="${esc(p.d)}" cx="${p.x}" cy="${p.y}" r="${r}"/><circle class="day-hit" data-day="${esc(p.d)}" cx="${p.x}" cy="${p.y}" r="12"/>`).join('');
  return `<div class="chart draw" data-points="${data}" data-unit="${esc(unit)}" data-w="${W}">
    <svg viewBox="0 0 ${W} ${H}">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--gold)" stop-opacity=".28"/><stop offset="1" stop-color="var(--gold)" stop-opacity="0"/></linearGradient></defs>
      <g class="grid">${grid}</g>${ylabs}
      ${points.length > 1 ? `<path class="area" d="${area}" style="fill:url(#${id})"/><path class="line" d="${line}" pathLength="1"/>` : ''}
      <g class="days">${dots}</g>
      <line class="cursor" x1="0" x2="0" y1="${T - 6}" y2="${H - B}"/>
      <circle class="cursor-dot" cx="0" cy="0" r="3.6"/>
      <text class="ax" x="0" y="${H - 5}">${shortDate(points[0].date)}</text>
      ${points.length > 1 ? `<text class="ax" x="${W - R}" y="${H - 5}" text-anchor="end">${shortDate(points[points.length - 1].date)}</text>` : ''}
    </svg><div class="chart-tip"></div></div>`;
}
function sparkSVG(points) {
  if (points.length < 2) return '<svg class="spark" viewBox="0 0 64 24"></svg>';
  const vals = points.map(p => p.value), lo = Math.min(...vals), hi = Math.max(...vals) || 1;
  const xy = points.map((p, i) => [round1(2 + 60 * i / (points.length - 1)), round1(hi === lo ? 12 : 21 - 18 * (p.value - lo) / (hi - lo))]);
  return `<svg class="spark" viewBox="0 0 64 24"><path d="${monotonePath(xy)}"/></svg>`;
}
/* Scrub: touch/drag across a chart to read values */
function bindChartScrub(root) {
  root.addEventListener('pointermove', onScrub); root.addEventListener('pointerdown', onScrub);
  ['pointerleave', 'pointerup', 'pointercancel'].forEach(ev => root.addEventListener(ev, e => { const c = e.target.closest && e.target.closest('.chart'); if (c && !c.dataset.picked) c.classList.remove('scrub'); }));
}
function chartDelta(point) {
  if (!point || point.prev == null) return '';
  const d = Math.round((point.v - point.prev) * 10) / 10;
  return (d > 0 ? '+' : d < 0 ? '−' : '') + fmt(Math.abs(d), 1);
}
function paintChartPick(chart, point, sticky) {
  if (!chart || !point) return;
  const svg = $('svg', chart), r = svg.getBoundingClientRect(), W = +chart.dataset.w;
  const cur = $('.cursor', chart), dot = $('.cursor-dot', chart), tip = $('.chart-tip', chart);
  cur.setAttribute('x1', point.x); cur.setAttribute('x2', point.x); dot.setAttribute('cx', point.x); dot.setAttribute('cy', point.y);
  $$('.day-dot', chart).forEach(node => node.classList.toggle('on', node.dataset.day === point.d));
  const unit = chart.dataset.unit || '';
  const delta = chartDelta(point);
  tip.textContent = shortDate(point.d) + ' · ' + fmt(point.v, 1) + (unit ? ' ' + unit : '') + (delta ? ' · ' + delta : '');
  tip.style.left = Math.max(48, Math.min(r.width - 48, point.x / W * r.width)) + 'px';
  chart.classList.add('scrub');
  if (sticky) chart.dataset.picked = point.d;
  if (chart.closest('#trainerDetail') && TD.key === 'body') paintTrainerPick(point, sticky);
}
function paintTrainerPick(point, sticky) {
  if (!$('#tdN')) return;
  const delta = chartDelta(point);
  $('#tdK').textContent = shortDate(point.d);
  $('#tdN').textContent = fmt(point.v, 1) + ' kg';
  const chg = $('#tdChg');
  if (chg) {
    chg.className = 'td-chg';
    chg.textContent = delta ? delta + ' kg from previous weigh-in' : 'First weigh-in in this view';
  }
  const back = $('#tdCurrent');
  if (back) back.hidden = !sticky;
}
function clearTrainerPick() {
  const chart = $('#tdChart .chart');
  if (chart) { delete chart.dataset.picked; chart.classList.remove('scrub'); $$('.day-dot', chart).forEach(node => node.classList.remove('on')); }
  const back = $('#tdCurrent'); if (back) back.hidden = true;
  paintTrainerChart();
}
function onScrub(e) {
  const hit = e.target.closest && e.target.closest('[data-day]');
  const c = e.target.closest && e.target.closest('.chart'); if (!c) return;
  const pts = JSON.parse(c.dataset.points || '[]'); if (!pts.length) return;
  let best = pts[0];
  if (hit && hit.dataset.day) best = pts.find(p => p.d === hit.dataset.day) || best;
  else {
    const svg = $('svg', c), r = svg.getBoundingClientRect(), W = +c.dataset.w;
    const x = (e.clientX - r.left) / r.width * W;
    pts.forEach(p => { if (Math.abs(p.x - x) < Math.abs(best.x - x)) best = p; });
  }
  paintChartPick(c, best, e.type === 'pointerdown' || !!hit);
}

/* ================= Weekly progress photos (this phone only) ================= */
const POSES = [
  { id: 'front', line: 'Front' },
  { id: 'bicep', line: 'Double bicep' },
  { id: 'right', line: 'Right side' },
  { id: 'left', line: 'Left side' },
  { id: 'back', line: 'Back' },
  { id: 'legs', line: 'Legs' },
];
const OLD_POSES = [
  { id: 'front', line: 'Front relaxed' },
  { id: 'side', line: 'Side relaxed (left side)' },
  { id: 'back', line: 'Back relaxed' },
  { id: 'flex', line: 'Front flexed (double biceps)' },
];
const PHOTO_TIPS = 'Sunday, after the toilet and before food or water. Same spot, same lighting, same distance: phone at chest height, about 2 metres, full body from head to knees. Same clothing (shorts). No pump.';
let PHOTO_CACHE = { profile: null, ready: false, weeks: [], saved: [] };
let PHOTO_FRAMES = new Map();
let PHOTO_UI = { open: false, mode: 'guide', week: null, pose: 'front', left: null, right: null, pickMissed: false, adjust: null };
let photoPending = null;
let photoLoading = false, photoAgain = false, photoGen = 0;
function weekMonday(isoDate) {
  const day = isoDate || today();
  return addDays(day, -((parseISO(day).getDay() + 6) % 7));
}
function weekSunday(isoDate) {
  const day = isoDate || today();
  return addDays(day, -parseISO(day).getDay());
}
function isSunday(isoDate) { return !!isoDate && parseISO(isoDate).getDay() === 0; }
function photoId(profile, week, slot) { return profile + '|' + week + '|' + slot; }
function photoDb() {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => { if (!settled) { settled = true; reject(new Error('photos timed out')); } }, 4000);
    const finish = (fn, value) => { if (settled) return; settled = true; clearTimeout(timer); fn(value); };
    const req = indexedDB.open('peakfit.photos.v1', 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('shots')) {
        const st = db.createObjectStore('shots', { keyPath: 'id' });
        st.createIndex('profile', 'profile');
      }
      if (!db.objectStoreNames.contains('frames')) db.createObjectStore('frames', { keyPath: 'id' });
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      if (settled) { db.close(); return; }
      finish(resolve, db);
    };
    req.onerror = () => finish(reject, req.error);
  });
}
function photoStore(mode, run) {
  return photoDb().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction('shots', mode);
    run(tx.objectStore('shots'));
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  }));
}
function photoIdOwner(row) {
  const prefix = String(row && row.id || '').split('|')[0];
  if (prefix === 'adnan' || prefix === 'ali' || prefix === 'adam') return prefix;
  return '';
}
function photoProfileOwner(row) {
  if (row && (row.profile === 'adnan' || row.profile === 'ali' || row.profile === 'adam')) return row.profile;
  return '';
}
function photoShownOwner(owner) {
  return owner === 'adam' ? 'ali' : owner;
}
function photoConflict(row) {
  const id = photoShownOwner(photoIdOwner(row));
  const profile = photoShownOwner(photoProfileOwner(row));
  return !!(id && profile && id !== profile);
}
function photoDisplayOwners(row) {
  const id = photoShownOwner(photoIdOwner(row));
  if (id === 'adnan' || id === 'ali') return [id];
  const profile = photoShownOwner(photoProfileOwner(row));
  return profile === 'adnan' || profile === 'ali' ? [profile] : [];
}
function photoBelongs(row, profile) {
  return photoDisplayOwners(row).includes(profile);
}
function photoAll(profile) {
  return photoDb().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction('shots', 'readonly');
    const req = tx.objectStore('shots').getAll();
    let rows = [];
    req.onsuccess = () => { rows = req.result || []; };
    tx.oncomplete = () => { db.close(); resolve(rows.filter(row => photoBelongs(row, profile))); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  }));
}
function blobToBase64(blob) {
  return blob.arrayBuffer().then(buf => {
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  });
}
function base64ToBlob(data, mime) {
  const bin = atob(String(data || ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime || 'image/jpeg' });
}
let photoSyncing = false;
async function syncAthletePhotos() {
  if (!SYNC || !SYNC_USER || SYNC_USER.role !== 'athlete' || !ACTIVE || photoSyncing) return;
  if (!navigator.onLine) return;
  const profile = ACTIVE;
  photoSyncing = true;
  try {
    const rows = await photoAll(profile);
    for (const row of rows) {
      if (ACTIVE !== profile || !row || !row.id || !row.blob) continue;
      const data = await blobToBase64(row.blob);
      await api('/api/photos', { method: 'PUT', body: { id: row.id, week: row.week, slot: row.slot, mime: row.blob.type || 'image/jpeg', data, updatedAt: row.at || Date.now() } });
    }
    const listed = await api('/api/photos');
    if (listed && Array.isArray(listed.photos)) {
      let added = false;
      for (const item of listed.photos) {
        if (!item || !item.id || ACTIVE !== profile) continue;
        const existing = await photoGet(item.id);
        if (existing) continue;
        const file = await api('/api/photos/file?id=' + encodeURIComponent(item.id));
        if (!file || !file.data) continue;
        const owner = photoShownOwner(photoIdOwner(item) || item.owner || '');
        await photoPut({ id: item.id, profile: owner || profile, week: item.week, slot: item.slot, blob: base64ToBlob(file.data, file.mime), at: Number(item.updatedAt) || Date.now() });
        added = true;
      }
      if (added && ACTIVE === profile) { PHOTO_CACHE.ready = false; await refreshPhotos(); }
    }
  } catch (_) {}
  photoSyncing = false;
}
async function pullTrainerPhotos(profile) {
  const listed = await api('/api/photos?athlete=' + encodeURIComponent(profile));
  if (!listed || !Array.isArray(listed.photos)) return null;
  const rows = [];
  for (const item of listed.photos) {
    if (!item || !item.id) continue;
    const file = await api('/api/photos/file?id=' + encodeURIComponent(item.id) + '&athlete=' + encodeURIComponent(profile));
    if (!file || !file.data) continue;
    rows.push({ id: item.id, profile: item.owner || profile, week: item.week, slot: item.slot, blob: base64ToBlob(file.data, file.mime), at: item.updatedAt });
  }
  return rows;
}
function photoGet(id) {
  return photoDb().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction('shots', 'readonly');
    const req = tx.objectStore('shots').get(id);
    let row = null;
    req.onsuccess = () => { row = req.result || null; };
    tx.oncomplete = () => { db.close(); resolve(row); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  }));
}
function photoPut(row) { return photoStore('readwrite', st => { st.put(row); }); }
function photoDelete(id) { return photoStore('readwrite', st => { st.delete(id); }); }
function revokePhotoUrls() {
  const drop = w => Object.keys(w.shots || {}).forEach(k => { const s = w.shots[k]; if (s && s.url) URL.revokeObjectURL(s.url); });
  (PHOTO_CACHE.weeks || []).forEach(drop);
  (PHOTO_CACHE.saved || []).forEach(drop);
}
function groupPhotos(rows) {
  const map = new Map();
  const ordered = (rows || []).slice().sort((a, b) => {
    const aOld = String(a && a.id || '').startsWith('adam|') ? 1 : 0;
    const bOld = String(b && b.id || '').startsWith('adam|') ? 1 : 0;
    return aOld - bOld;
  });
  ordered.forEach(r => {
    if (!r || !r.week || !r.blob) return;
    if (!map.has(r.week)) map.set(r.week, { week: r.week, shots: {} });
    const week = map.get(r.week);
    const slot = r.slot || 'photo';
    const key = week.shots[slot] && week.shots[slot].id !== r.id ? slot + '::' + r.id : slot;
    if (week.shots[key] && week.shots[key].id === r.id) return;
    week.shots[key] = { url: URL.createObjectURL(r.blob), blob: r.blob, id: r.id, slot, profile: r.profile };
  });
  return Array.from(map.values()).sort((a, b) => a.week < b.week ? 1 : -1);
}
function weekCount(w) {
  if (!w || !w.shots) return 0;
  if (isSunday(w.week)) return POSES.filter(p => w.shots[p.id]).length + Object.keys(w.shots).filter(k => k.includes('::')).length;
  return Object.keys(w.shots).length;
}
function sundayList() {
  const current = weekSunday(today());
  const set = new Set();
  for (let i = 0; i < 53; i++) set.add(addDays(current, -7 * i));
  (PHOTO_CACHE.weeks || []).forEach(w => { if (w && isSunday(w.week)) set.add(w.week); });
  return Array.from(set).filter(w => /^\d{4}-\d{2}-\d{2}$/.test(w)).sort((a, b) => a < b ? 1 : -1);
}
function legacyWeeks() {
  return (PHOTO_CACHE.weeks || []).filter(w => w && w.week && !isSunday(w.week) && weekCount(w) > 0);
}
function missedSundays() {
  const current = weekSunday(today());
  return sundayList().filter(w => w !== current && weekCount(weekBy(w)) === 0);
}
function weekBy(date) { return (PHOTO_CACHE.weeks || []).find(w => w.week === date) || null; }
function savedWeeks() {
  return (PHOTO_CACHE.weeks || []).filter(w => w && weekCount(w) > 0).slice().sort((a, b) => a.week < b.week ? 1 : -1);
}
const POSE_ALIAS = { bicep: ['flex'], left: ['side'] };
function shotFor(week, poseId) {
  if (!week || !week.shots) return null;
  if (week.shots[poseId]) return week.shots[poseId];
  const aliases = POSE_ALIAS[poseId] || [];
  for (let i = 0; i < aliases.length; i++) if (week.shots[aliases[i]]) return week.shots[aliases[i]];
  return null;
}
function weekSlides(week) {
  if (!week || !week.shots) return [];
  const used = new Set();
  const slides = [];
  const take = (slot, line) => {
    const shot = week.shots[slot];
    if (!shot || used.has(slot)) return;
    used.add(slot);
    slides.push({ id: slot, line: line, url: shot.url, shotId: shot.id });
  };
  POSES.forEach(p => {
    if (week.shots[p.id]) take(p.id, p.line);
    else (POSE_ALIAS[p.id] || []).forEach(id => take(id, p.line));
  });
  Object.keys(week.shots).forEach(slot => {
    if (used.has(slot)) return;
    const base = slot.split('::')[0];
    const known = POSES.find(p => p.id === base) || OLD_POSES.find(p => p.id === base);
    const earlier = String(week.shots[slot].id || '').startsWith('adam|');
    take(slot, (known ? known.line : 'Photo') + (earlier ? ' · earlier photo' : slot.includes('::') ? ' · kept photo' : ''));
  });
  return slides;
}
async function refreshPhotos() {
  if (!ACTIVE || isTrainer()) return;
  if (photoLoading) { photoAgain = true; return; }
  if (PHOTO_CACHE.ready && PHOTO_CACHE.profile === ACTIVE) return;
  const token = ACTIVE;
  const gen = photoGen;
  photoLoading = true;
  try {
    const rows = await photoAll(token);
    const frames = await frameAll().catch(() => []);
    if (ACTIVE === token && gen === photoGen) {
      revokePhotoUrls();
      PHOTO_FRAMES = new Map((frames || []).map(f => [f.id, f]));
      PHOTO_CACHE = { profile: token, ready: true, weeks: groupPhotos(rows), saved: [] };
      queueBodyFrames();
    }
  } catch (e) {
    console.warn('PEAK photos', e);
    if (ACTIVE === token && gen === photoGen) PHOTO_CACHE = { profile: token, ready: true, weeks: [], saved: [] };
  }
  photoLoading = false;
  if (photoAgain) { photoAgain = false; if (ACTIVE === token && gen === photoGen) PHOTO_CACHE.ready = false; await refreshPhotos(); return; }
  if (ACTIVE !== token || gen !== photoGen) { if (ACTIVE && !isTrainer()) refreshPhotos(); return; }
  if (U.tab === 'progress') render();
  if (PHOTO_UI.open) paintPhotos();
}
function resetPhotos() {
  photoGen++;
  closePhotos();
  revokePhotoUrls();
  PHOTO_CACHE = { profile: null, ready: false, weeks: [], saved: [] };
}
function jpegBlob(source, sw, sh) {
  const scale = Math.min(1, 1080 / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale)), h = Math.max(1, Math.round(sh * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  canvas.getContext('2d').drawImage(source, 0, 0, w, h);
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('compress')), 'image/jpeg', 0.8));
}
function compressPhoto(file) {
  return createImageBitmap(file).then(async bmp => {
    try { return await jpegBlob(bmp, bmp.width, bmp.height); }
    finally { if (bmp.close) bmp.close(); }
  }).catch(() => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); jpegBlob(img, img.naturalWidth, img.naturalHeight).then(resolve, reject); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
    img.src = url;
  }));
}
function photoDateHint(file) {
  const fresh = file && file.lastModified && Date.now() - file.lastModified < 120000;
  return readExifDate(file).then(exif => {
    const date = exif || (!fresh && file.lastModified ? new Date(file.lastModified) : null);
    if (!date || isNaN(date.getTime())) return '';
    const y = date.getFullYear();
    if (y < 2015 || date.getTime() > Date.now() + 86400000) return '';
    return 'This photo is dated ' + DOWL[date.getDay()] + ' ' + date.getDate() + ' ' + MON[date.getMonth()] + ' ' + y + '.';
  }).catch(() => '');
}
function readExifDate(file) {
  if (!file || !file.slice) return Promise.resolve(null);
  return file.slice(0, Math.min(file.size || 0, 262144)).arrayBuffer().then(buf => {
    const b = new Uint8Array(buf);
    if (b.length < 16 || b[0] !== 0xff || b[1] !== 0xd8) return null;
    let i = 2;
    while (i + 8 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1];
      if (marker === 0xda || marker === 0xd9) break;
      const len = (b[i + 2] << 8) | b[i + 3];
      if (len < 2 || i + 2 + len > b.length) break;
      if (marker === 0xe1) {
        const date = exifDateIn(b, i + 4, i + 2 + len);
        if (date) return date;
      }
      i += 2 + len;
    }
    return null;
  }).catch(() => null);
}
function exifDateIn(bytes, start, end) {
  const ascii = (o, n) => { let s = ''; for (let i = 0; i < n && o + i < bytes.length; i++) s += String.fromCharCode(bytes[o + i]); return s; };
  if (ascii(start, 6) !== 'Exif\0\0') return null;
  const tiff = start + 6;
  const le = bytes[tiff] === 0x49 && bytes[tiff + 1] === 0x49;
  if (!le && !(bytes[tiff] === 0x4d && bytes[tiff + 1] === 0x4d)) return null;
  const u16 = o => o + 1 >= end ? 0 : le ? bytes[o] | (bytes[o + 1] << 8) : (bytes[o] << 8) | bytes[o + 1];
  const u32 = o => o + 3 >= end ? 0 : le ? (bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16) | (bytes[o + 3] << 24)) >>> 0 : ((bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3]) >>> 0;
  if (u16(tiff + 2) !== 42) return null;
  const parsed = (strAt, count) => {
    if (strAt < tiff || strAt + 10 > end) return null;
    const m = ascii(strAt, Math.min(count, 19)).match(/^(\d{4}):(\d{2}):(\d{2})/);
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return isNaN(d.getTime()) ? null : d;
  };
  const walk = off => {
    const p = tiff + off;
    if (p < tiff || p + 2 > end) return null;
    const n = u16(p);
    let taken = null, modified = null, sub = 0;
    for (let i = 0; i < n; i++) {
      const e = p + 2 + i * 12;
      if (e + 12 > end) break;
      const tag = u16(e), type = u16(e + 2), count = u32(e + 4), val = u32(e + 8);
      if (tag === 0x8769 && type === 4) sub = val;
      if ((tag === 0x9003 || tag === 0x0132) && type === 2 && count >= 10) {
        const d = parsed(count <= 4 ? e + 8 : tiff + val, count);
        if (tag === 0x9003) taken = d; else modified = d;
      }
    }
    return { taken, modified, sub };
  };
  const first = walk(u32(tiff + 4));
  if (!first) return null;
  if (first.sub) {
    const inner = walk(first.sub);
    if (inner && inner.taken) return inner.taken;
  }
  return first.taken || first.modified;
}
function libraryWeeks() { return sundayList(); }
function photoCardHTML() {
  if (!ACTIVE || isTrainer()) return '';
  const week = weekSunday(today());
  const due = isSunday(today());
  const n = weekCount(weekBy(week));
  const ready = PHOTO_CACHE.ready && PHOTO_CACHE.profile === ACTIVE;
  const when = 'Sunday ' + shortDate(week);
  const label = !ready ? 'Progress photos' : n > 0 ? 'Review this Sunday' : 'Add this Sunday';
  return `<section class="photo-card${due ? ' is-due' : ''}" id="photoCard">
    <p class="photo-kicker">Progress photos</p>
    <h2>Sunday updates</h2>
    <p class="photo-when">${esc(when)}</p>
    <p class="photo-count">${ready ? n + ' of ' + POSES.length : '…'}</p>
    <button type="button" class="pill pill-gold photo-go" data-act="photos-open">${esc(label)}</button>
  </section>`;
}
function poseBlock(week, pose, editable) {
  const shot = week && week.shots[pose.id];
  const thumb = shot ? `<span class="pose-thumb"><img src="${shot.url}" alt="${esc(pose.line)}"></span>` : `<span class="pose-thumb">Add</span>`;
  const del = editable && shot ? `<button type="button" class="photo-del" data-photo-del="${pose.id}" aria-label="Delete ${esc(pose.line)}">${I.x}</button>` : '';
  const actions = editable ? `<label class="pose-take">${shot ? 'Replace photo' : 'Add photo'}<input class="pose-file" type="file" accept="image/*" capture="environment" data-photo-slot="${pose.id}" data-photo-from="camera" aria-label="${shot ? 'Replace' : 'Add'} photo, ${esc(pose.line)}"></label>
    <label class="pose-lib">Choose from library<input class="pose-file" type="file" accept="image/*" data-photo-slot="${pose.id}" data-photo-from="library" aria-label="Choose from library, ${esc(pose.line)}"></label>` : '';
  return `<div class="pose${shot ? ' has' : ''}" data-pose="${pose.id}">
    <div class="pose-top">${thumb}<span class="pose-line">${esc(pose.line)}</span>${del}</div>
    ${actions}
  </div>`;
}
function libraryPanel() {
  if (!photoPending) return '';
  const pose = POSES.find(p => p.id === photoPending.slot);
  const current = PHOTO_UI.week && isSunday(PHOTO_UI.week) ? PHOTO_UI.week : weekSunday(today());
  const opts = libraryWeeks().map(w => `<option value="${w}"${w === current ? ' selected' : ''}>${w === weekSunday(today()) ? 'Today · ' : ''}${esc(shortDate(w))}</option>`).join('');
  const hint = photoPending.hint ? `<p class="photo-note">${esc(photoPending.hint)}</p>` : '';
  return `<section class="photo-pick">
    <p class="photo-kicker">Choose from library</p>
    <h2 class="pose-line">${esc(pose ? pose.line : 'Photo')}</h2>
    ${hint}
    <label class="cmp-pick">Week<select data-photo-library-week>${opts}</select></label>
    <button type="button" class="pill pill-gold photo-go" data-act="photos-save-library">Save photo</button>
    <button type="button" class="pose-cancel" data-act="photos-cancel-library">Cancel</button>
  </section>`;
}
function historyGrid() {
  const weeks = PHOTO_CACHE.weeks || [];
  if (!weeks.length) return '<p class="photo-note">No weeks saved yet.</p>';
  return `<div class="photo-grid">${weeks.map(w => {
    const shot = POSES.map(p => w.shots[p.id]).find(Boolean) || Object.keys(w.shots || {}).map(k => w.shots[k]).find(Boolean);
    const img = shot ? `<img src="${shot.url}" alt="">` : '<div class="ph"></div>';
    return `<button type="button" class="photo-week" data-photo-week="${w.week}" data-photo-kind="${isSunday(w.week) ? 'sunday' : 'earlier'}">${img}<b>${esc(shortDate(w.week))}</b><span>${isSunday(w.week) ? weekCount(w) + ' of ' + POSES.length : weekCount(w) + ' saved'}</span></button>`;
  }).join('')}</div>`;
}
function missedPicker(weeks) {
  const opts = weeks.map(w => `<option value="${w}">${esc(shortDate(w))}</option>`).join('');
  return `<section class="photo-pick">
    <p class="photo-kicker">Missed Sunday</p>
    <label class="cmp-pick">Sunday<select data-photo-missed-week>${opts}</select></label>
    <button type="button" class="pill pill-gold photo-go" data-act="photos-missed-open">Open Sunday</button>
    <button type="button" class="pose-cancel" data-act="photos-missed-cancel">Cancel</button>
  </section>`;
}
function paintList() {
  const current = weekSunday(today());
  const sundays = sundayList();
  const todayRow = sundays.filter(w => w === current).map(w => `<button type="button" class="sunday-row is-today" data-photo-week="${w}" data-photo-kind="sunday"><b>Today</b><span>${weekCount(weekBy(w))} of ${POSES.length}</span></button>`).join('');
  const compareBtn = savedWeeks().length >= 2 ? `<button type="button" class="pill pill-gold photo-go" data-act="photos-compare">Compare weeks</button>` : '';
  const rest = sundays.filter(w => w !== current && weekCount(weekBy(w)) > 0).map(w => `<button type="button" class="sunday-row" data-photo-week="${w}" data-photo-kind="sunday"><b>${esc(shortDate(w))}</b><span>${weekCount(weekBy(w))} of ${POSES.length}</span></button>`).join('');
  const earlier = legacyWeeks();
  const oldRows = earlier.map(w => `<button type="button" class="earlier-row" data-photo-week="${w.week}" data-photo-kind="earlier"><b>${esc(shortDate(w.week))}</b><span>${weekCount(w)} saved</span></button>`).join('');
  const missed = missedSundays();
  const missedBlock = !missed.length ? '' : PHOTO_UI.pickMissed ? missedPicker(missed) : `<button type="button" class="pose-lib photo-missed" data-act="photos-missed">Add a missed Sunday</button>`;
  return `<button type="button" class="td-back" data-act="photos-back">Back</button>
    <p class="photo-kicker">Progress photos</p>
    <h2 class="gym-screen-title">Sundays</h2>
    <p class="photo-note">Each Sunday is one update. Today is included. A saved week opens as photos.</p>
    ${todayRow}
    ${compareBtn}
    ${rest}
    ${earlier.length ? `<p class="photo-h">Earlier updates</p><p class="photo-note">Saved on their original date. Left as they were.</p>${oldRows}` : ''}
    ${missedBlock}
    <p class="photo-note">${esc(photoStoreNote())}</p>`;
}
function photoStoreNote() {
  return SYNC ? 'Saved on this phone and synced so Ismail can see them.' : 'Saved on this phone only. Not sent to sync.';
}
const BODY_TARGET = 0.78;
let poseTask = null;
let poseBroken = false;
function frameAll() {
  return photoDb().then(db => new Promise((resolve, reject) => {
    if (!db.objectStoreNames.contains('frames')) { db.close(); resolve([]); return; }
    const tx = db.transaction('frames', 'readonly');
    const req = tx.objectStore('frames').getAll();
    let rows = [];
    req.onsuccess = () => { rows = req.result || []; };
    tx.oncomplete = () => { db.close(); resolve(rows); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  }));
}
function framePut(row) {
  return photoDb().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction('frames', 'readwrite');
    tx.objectStore('frames').put(row);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  }));
}
function frameDelete(id) {
  return photoDb().then(db => new Promise((resolve, reject) => {
    if (!db.objectStoreNames.contains('frames')) { db.close(); resolve(); return; }
    const tx = db.transaction('frames', 'readwrite');
    tx.objectStore('frames').delete(id);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  }));
}
function loadPose() {
  if (poseBroken) return Promise.reject(new Error('pose'));
  if (!poseTask) poseTask = import('./assets/pose/vision_bundle.mjs').then(async mod => {
    const vision = await mod.FilesetResolver.forVisionTasks('./assets/pose/wasm');
    return mod.PoseLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: './assets/pose/pose_landmarker_lite.task', delegate: 'CPU' },
      runningMode: 'IMAGE',
      numPoses: 1,
      minPoseDetectionConfidence: 0.35,
      minPosePresenceConfidence: 0.35
    });
  }).catch(err => { poseTask = null; poseBroken = true; throw err; });
  return poseTask;
}
function bodyBox(marks, iw, ih) {
  if (!marks || marks.length < 6) return null;
  const on = marks.map((p, i) => p && (p.visibility == null || p.visibility >= 0.4) ? i : -1).filter(i => i >= 0);
  if (![11, 12, 23, 24].some(i => on.includes(i))) return null;
  let minX = 1, minY = 1, maxX = 0, maxY = 0, n = 0;
  on.forEach(i => {
    const p = marks[i];
    if (p.x < 0 || p.y < 0 || p.x > 1 || p.y > 1) return;
    minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
    n++;
  });
  if (n < 6 || maxX - minX < 0.05 || maxY - minY < 0.1) return null;
  const pw = (maxX - minX) * 0.1, ph = (maxY - minY) * 0.08;
  minX = Math.max(0, minX - pw); minY = Math.max(0, minY - ph);
  maxX = Math.min(1, maxX + pw); maxY = Math.min(1, maxY + ph);
  return { x: minX * iw, y: minY * ih, w: (maxX - minX) * iw, h: (maxY - minY) * ih };
}
function detectBody(blob) {
  return loadPose().then(pose => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const res = pose.detect(img);
        const marks = res && res.landmarks && res.landmarks[0];
        const box = bodyBox(marks, img.naturalWidth, img.naturalHeight);
        URL.revokeObjectURL(url);
        resolve(box ? { iw: img.naturalWidth, ih: img.naturalHeight, box } : null);
      } catch (err) { URL.revokeObjectURL(url); reject(err); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
    img.src = url;
  }));
}
let frameChain = Promise.resolve();
function queueBodyFrames() {
  if (poseBroken) return;
  (PHOTO_CACHE.weeks || []).forEach(w => Object.keys(w.shots || {}).forEach(slot => {
    const shot = w.shots[slot];
    if (!shot || !shot.id || !shot.blob || PHOTO_FRAMES.has(shot.id)) return;
    frameChain = frameChain.then(() => detectBody(shot.blob).then(found => {
      const row = found
        ? { id: shot.id, iw: found.iw, ih: found.ih, box: found.box, source: 'pose', at: Date.now() }
        : { id: shot.id, source: 'none', at: Date.now() };
      return framePut(row).then(() => {
        PHOTO_FRAMES.set(shot.id, row);
        const wipe = $('.wipe', $('#photos'));
        if (wipe && PHOTO_UI.open) layoutFrames(wipe);
      });
    }).catch(err => { console.warn('PEAK pose', err); }));
  }));
}
function viewOf(img) {
  const pane = img.closest('.wipe-hold') || img.parentElement;
  const r = pane.getBoundingClientRect();
  return { w: r.width || window.innerWidth, h: r.height || window.innerHeight };
}
function frameBox(frame, iw, ih) {
  if (!frame || !frame.box) return null;
  const sx = frame.iw ? iw / frame.iw : 1;
  const sy = frame.ih ? ih / frame.ih : 1;
  const b = frame.box;
  return { x: b.x * sx, y: b.y * sy, w: b.w * sx, h: b.h * sy };
}
function coverBox(iw, ih, view) {
  const s = Math.max(view.w / iw, view.h / ih);
  const visW = view.w / s, visH = view.h / s;
  const w = visW * BODY_TARGET, h = visH * BODY_TARGET;
  return { x: (iw - w) / 2, y: (ih - h) / 2, w, h };
}
function setCover(img) {
  img.classList.add('is-cover');
  img.classList.remove('is-framed');
  img.style.width = '';
  img.style.height = '';
  img.style.transform = '';
  img.style.transformOrigin = '';
}
function paintFrame(img, box, view) {
  if (!box || !(box.h > 1) || !(box.w > 1)) { setCover(img); return; }
  const scale = (view.h * BODY_TARGET) / box.h;
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  img.classList.remove('is-cover');
  img.classList.add('is-framed');
  img.style.width = img.naturalWidth + 'px';
  img.style.height = img.naturalHeight + 'px';
  img.style.transformOrigin = '0 0';
  img.style.transform = 'translate(' + (view.w / 2 - cx * scale) + 'px,' + (view.h / 2 - cy * scale) + 'px) scale(' + scale + ')';
}
function applyFrame(img) {
  if (!img) return;
  const run = () => {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) return;
    const id = img.dataset.frameId;
    const adj = PHOTO_UI.adjust && PHOTO_UI.adjust.boxes && id && PHOTO_UI.adjust.boxes[id];
    const box = adj ? adj.box : frameBox(id && PHOTO_FRAMES.get(id), iw, ih);
    if (!box) { setCover(img); return; }
    paintFrame(img, box, viewOf(img));
  };
  if (img.complete && img.naturalWidth) run();
  else if (img.complete) markPhotoUnreadable(img);
  else {
    img.addEventListener('load', run, { once: true });
    img.addEventListener('error', () => markPhotoUnreadable(img), { once: true });
  }
}
function markPhotoUnreadable(img) {
  if (!img || img.dataset.unreadable === '1') return;
  img.dataset.unreadable = '1';
  img.hidden = true;
  img.removeAttribute('alt');
  img.removeAttribute('src');
  const host = img.closest('.wipe-hold, figure, .pose-thumb, .photo-week') || img.parentElement;
  if (!host || host.querySelector('.photo-unreadable')) return;
  const note = document.createElement('p');
  note.className = 'photo-unreadable';
  note.textContent = 'This saved file can’t be displayed.';
  host.appendChild(note);
}
function layoutFrames(root) {
  if (!root) return;
  $$('.wipe-frame', root).forEach(applyFrame);
  $$('img', root).forEach(img => {
    if (img.complete && !img.naturalWidth) markPhotoUnreadable(img);
    else img.addEventListener('error', () => markPhotoUnreadable(img), { once: true });
  });
}
function framePhoto(src, alt, shotId) {
  const id = shotId ? ' data-frame-id="' + esc(shotId) + '"' : '';
  return '<img class="wipe-frame is-cover"' + id + ' src="' + (src ? esc(src) : '') + '" alt="">';
}
function adjustChrome() {
  return '<div class="wipe-actions"><button type="button" class="wipe-edit" data-act="photos-adjust">Adjust</button><button type="button" class="wipe-edit" data-act="photos-adjust-save" hidden>Save</button><button type="button" class="wipe-edit" data-act="photos-adjust-cancel" hidden>Cancel</button></div><p class="wipe-hint" hidden>Drag and pinch</p>';
}
function showAdjustChrome(on) {
  $$('[data-act=photos-adjust]', $('#photos')).forEach(b => { b.hidden = on; });
  $$('[data-act=photos-adjust-save], [data-act=photos-adjust-cancel]', $('#photos')).forEach(b => { b.hidden = !on; });
  $$('.wipe-hint', $('#photos')).forEach(b => { b.hidden = !on; });
}
function ensureAdjustBox(img) {
  const id = img.dataset.frameId;
  if (!id || !PHOTO_UI.adjust) return null;
  if (!PHOTO_UI.adjust.boxes) PHOTO_UI.adjust.boxes = {};
  if (PHOTO_UI.adjust.boxes[id]) return PHOTO_UI.adjust.boxes[id];
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const known = frameBox(PHOTO_FRAMES.get(id), iw, ih);
  const box = known ? { x: known.x, y: known.y, w: known.w, h: known.h } : coverBox(iw, ih, viewOf(img));
  PHOTO_UI.adjust.boxes[id] = { box, iw, ih };
  return PHOTO_UI.adjust.boxes[id];
}
function bindAdjust(root) {
  const pts = new Map();
  let drag = null;
  root.addEventListener('pointerdown', e => {
    if (!PHOTO_UI.adjust) return;
    if (e.target.closest('button, a, input, select, label')) return;
    const img = PHOTO_UI.mode === 'show' ? $('.wipe-a .wipe-frame', root) : (e.clientX < root.getBoundingClientRect().left + root.getBoundingClientRect().width * (PHOTO_UI.split == null ? 0.5 : PHOTO_UI.split) ? $('.wipe-old .wipe-frame', root) : $('.wipe-new .wipe-frame', root));
    if (!img || !img.dataset.frameId || !img.naturalWidth) return;
    const rec = ensureAdjustBox(img);
    if (!rec) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { root.setPointerCapture(e.pointerId); } catch (_) {}
    if (!drag || drag.id !== img.dataset.frameId) drag = { id: img.dataset.frameId, x: e.clientX, y: e.clientY, box: { x: rec.box.x, y: rec.box.y, w: rec.box.w, h: rec.box.h }, pinch: 0 };
    if (pts.size >= 2) {
      const pair = Array.from(pts.values());
      drag.pinch = Math.hypot(pair[0].x - pair[1].x, pair[0].y - pair[1].y) || 1;
      drag.box = { x: rec.box.x, y: rec.box.y, w: rec.box.w, h: rec.box.h };
      drag.x = e.clientX;
      drag.y = e.clientY;
    }
  });
  root.addEventListener('pointermove', e => {
    if (!PHOTO_UI.adjust || !drag || !pts.has(e.pointerId)) return;
    const p = pts.get(e.pointerId);
    p.x = e.clientX; p.y = e.clientY;
    const img = root.querySelector('.wipe-frame[data-frame-id="' + drag.id + '"]');
    const rec = img && PHOTO_UI.adjust.boxes[drag.id];
    if (!img || !rec) return;
    if (pts.size >= 2 && drag.pinch) {
      const pair = Array.from(pts.values());
      const dist = Math.hypot(pair[0].x - pair[1].x, pair[0].y - pair[1].y) || 1;
      const factor = Math.max(0.2, Math.min(5, dist / drag.pinch));
      const cx = drag.box.x + drag.box.w / 2, cy = drag.box.y + drag.box.h / 2;
      const h = Math.max(24, Math.min(img.naturalHeight * 3, drag.box.h / factor));
      const w = drag.box.w * (h / drag.box.h);
      rec.box.w = w; rec.box.h = h; rec.box.x = cx - w / 2; rec.box.y = cy - h / 2;
    } else {
      const view = viewOf(img);
      const scale = (view.h * BODY_TARGET) / drag.box.h;
      rec.box.x = drag.box.x - (e.clientX - drag.x) / scale;
      rec.box.y = drag.box.y - (e.clientY - drag.y) / scale;
      rec.box.w = drag.box.w;
      rec.box.h = drag.box.h;
    }
    paintFrame(img, rec.box, viewOf(img));
  });
  const end = e => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (drag && pts.size === 1) {
      const rec = PHOTO_UI.adjust && PHOTO_UI.adjust.boxes[drag.id];
      const left = pts.values().next().value;
      if (rec && left) drag = { id: drag.id, x: left.x, y: left.y, box: { x: rec.box.x, y: rec.box.y, w: rec.box.w, h: rec.box.h }, pinch: 0 };
    }
    if (pts.size === 0) drag = null;
  };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
}
function paintGuide() {
  const weekDate = PHOTO_UI.week || weekSunday(today());
  const week = weekBy(weekDate);
  const sunday = isSunday(weekDate);
  const current = weekDate === weekSunday(today());
  const poses = sunday ? POSES : OLD_POSES.filter(p => week && week.shots && week.shots[p.id]);
  return `<button type="button" class="td-back" data-act="photos-back">Back</button>
    <p class="photo-kicker">${sunday ? (current ? 'Today' : 'Sunday') : 'Earlier update'}</p>
    <h2 class="gym-screen-title">${esc(shortDate(weekDate))}</h2>
    ${sunday ? `<p class="photo-tips">${esc(PHOTO_TIPS)}</p>${libraryPanel()}` : '<p class="photo-note">These photos stay on their original date.</p>'}
    ${poses.map(p => poseBlock(week, p, sunday)).join('')}
    ${keptPhotoBlocks(week)}
    <p class="photo-note">${esc(photoStoreNote())}</p>`;
}
function keptPhotoBlocks(week) {
  if (!week || !week.shots) return '';
  return Object.keys(week.shots).filter(key => key.includes('::')).map(key => {
    const shot = week.shots[key];
    const base = key.split('::')[0];
    const pose = POSES.find(p => p.id === base) || OLD_POSES.find(p => p.id === base);
    const line = ((pose && pose.line) || 'Photo') + (String(shot.id || '').startsWith('adam|') ? ' · earlier photo' : ' · kept photo');
    return `<div class="pose has"><div class="pose-top"><span class="pose-thumb"><img src="${shot.url}" alt="${esc(line)}"></span><span class="pose-line">${esc(line)}</span></div></div>`;
  }).join('');
}
function paintShow() {
  const weekDate = PHOTO_UI.week;
  const slides = weekSlides(weekBy(weekDate));
  if (!slides.length) {
    return `<button type="button" class="wipe-close" data-act="photos-back">Close</button>
      <p class="photo-note">No photos saved for this week.</p>`;
  }
  if (!(PHOTO_UI.slide >= 0) || PHOTO_UI.slide >= slides.length) PHOTO_UI.slide = 0;
  const slide = slides[PHOTO_UI.slide];
  const sunday = isSunday(weekDate);
  const edit = sunday ? `<button type="button" class="wipe-edit" data-act="photos-edit">Add or replace</button>` : '';
  const compare = savedWeeks().length >= 2 ? `<button type="button" class="wipe-edit" data-act="photos-compare">Compare</button>` : '';
  const dots = slides.map((s, i) => `<button type="button" class="${i === PHOTO_UI.slide ? 'on' : ''}" data-slide="${i}" aria-label="${esc(s.line)}"></button>`).join('');
  return `<div class="wipe" data-wipe="slide">
    <div class="wipe-hold wipe-a">${framePhoto(slide.url, slide.line, slide.shotId)}</div>
    <div class="wipe-hold wipe-b" hidden><img class="wipe-frame is-cover" alt=""></div>
    <div class="wipe-line" hidden></div>
    <div class="wipe-hud">
      <button type="button" class="wipe-close" data-act="photos-back">Close</button>
      <p class="wipe-date">${esc(shortDate(weekDate))}</p>
      <h2 class="wipe-pose">${esc(slide.line)}</h2>
    </div>
    <div class="wipe-foot">
      <div class="slide-dots">${dots}</div>
      <div class="wipe-actions">${edit}${compare}</div>
      ${adjustChrome()}
    </div>
  </div>`;
}
function paintCompare() {
  const weeks = savedWeeks();
  const ids = weeks.map(w => w.week);
  if (!ids.includes(PHOTO_UI.right)) PHOTO_UI.right = ids[0] || null;
  if (!ids.includes(PHOTO_UI.left)) PHOTO_UI.left = ids.find(id => id !== PHOTO_UI.right) || ids[0] || null;
  if (PHOTO_UI.left && PHOTO_UI.right && PHOTO_UI.left > PHOTO_UI.right) {
    const swap = PHOTO_UI.left;
    PHOTO_UI.left = PHOTO_UI.right;
    PHOTO_UI.right = swap;
  }
  if (!POSES.some(p => p.id === PHOTO_UI.pose)) PHOTO_UI.pose = 'front';
  const pose = POSES.find(p => p.id === PHOTO_UI.pose) || POSES[0];
  const split = PHOTO_UI.split == null ? 0.5 : PHOTO_UI.split;
  const pct = Math.round(split * 1000) / 10;
  const pane = (date, cls, clip) => {
    const shot = shotFor(weekBy(date), pose.id);
    const style = clip ? ` style="clip-path:inset(0 0 0 ${pct}%)"` : '';
    if (!shot) return `<div class="wipe-hold wipe-empty ${cls}"${style}></div>`;
    return `<div class="wipe-hold ${cls}"${style}>${framePhoto(shot.url, pose.line, shot.id)}</div>`;
  };
  const side = (date, edge) => {
    const shot = shotFor(weekBy(date), pose.id);
    return `<p class="wipe-side ${edge}">${date ? esc(shortDate(date)) : '—'}${shot ? '' : ' · No photo'}</p>`;
  };
  const weekOpts = selected => weeks.map(w => `<option value="${w.week}"${w.week === selected ? ' selected' : ''}>${w.week === weekSunday(today()) ? 'Today · ' : ''}${esc(shortDate(w.week))}</option>`).join('');
  const picks = weeks.length ? `<label class="cmp-pick">Older<select data-photo-side="left">${weekOpts(PHOTO_UI.left)}</select></label>
    <label class="cmp-pick">Newer<select data-photo-side="right">${weekOpts(PHOTO_UI.right)}</select></label>` : '<p class="photo-note">Save two weeks to compare them.</p>';
  return `<div class="wipe" data-wipe="compare">
    ${pane(PHOTO_UI.left, 'wipe-old', false)}
    ${pane(PHOTO_UI.right, 'wipe-new', true)}
    <div class="wipe-line" style="left:${pct}%"></div>
    ${side(PHOTO_UI.left, 'left')}
    ${side(PHOTO_UI.right, 'right')}
    <div class="wipe-hud">
      <button type="button" class="wipe-close" data-act="photos-back">Close</button>
      <p class="wipe-date">Compare</p>
      <h2 class="wipe-pose">${esc(pose.line)}</h2>
    </div>
    <div class="wipe-foot">
      <div class="cmp-poses">${POSES.map(p => `<button type="button" class="chip${p.id === PHOTO_UI.pose ? ' on' : ''}" data-photo-pose="${p.id}">${esc(p.line)}</button>`).join('')}</div>
      <div class="wipe-picks">${picks}</div>
      ${adjustChrome()}
    </div>
  </div>`;
}
function paintPhotos() {
  const root = $('#photosBody'); if (!root) return;
  const el = $('#photos');
  el.hidden = false;
  const mode = PHOTO_UI.mode;
  el.classList.toggle('is-wipe', mode === 'show' || mode === 'compare');
  root.innerHTML = mode === 'compare' ? paintCompare() : mode === 'show' ? paintShow() : mode === 'guide' ? paintGuide() : paintList();
  $$('img', root).forEach(img => {
    if (img.complete && !img.naturalWidth) markPhotoUnreadable(img);
    else img.addEventListener('error', () => markPhotoUnreadable(img), { once: true });
  });
  if (PHOTO_UI.snapTop) { el.scrollTop = 0; PHOTO_UI.snapTop = false; }
  bindWipe();
}
function bindWipe() {
  const root = $('.wipe', $('#photos'));
  if (!root) return;
  layoutFrames(root);
  bindAdjust(root);
  if (root.dataset.wipe === 'compare') bindCompareLine(root);
  else bindSlideWipe(root);
}
function bindSlideWipe(root) {
  const slides = weekSlides(weekBy(PHOTO_UI.week));
  const over = $('.wipe-b', root);
  const overImg = $('.wipe-frame', over);
  const line = $('.wipe-line', root);
  let drag = null;
  const box = () => root.getBoundingClientRect();
  root.addEventListener('pointerdown', e => {
    if (PHOTO_UI.adjust) return;
    if (e.target.closest('button, a, input, select, label')) return;
    drag = { x: e.clientX, y: e.clientY, dir: 0, pid: e.pointerId, xPos: e.clientX - box().left };
    try { root.setPointerCapture(e.pointerId); } catch (_) {}
  });
  root.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.pid) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.dir) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) { drag.dir = 'skip'; return; }
      const next = dx < 0 ? 1 : -1;
      const i = PHOTO_UI.slide || 0;
      if (i + next < 0 || i + next >= slides.length) { drag.dir = 'skip'; return; }
      drag.dir = next;
      overImg.src = slides[i + next].url;
      overImg.alt = slides[i + next].line;
      if (slides[i + next].shotId) overImg.dataset.frameId = slides[i + next].shotId;
      applyFrame(overImg);
      over.hidden = false;
      line.hidden = false;
    }
    if (drag.dir !== 1 && drag.dir !== -1) return;
    const r = box();
    const x = Math.max(0, Math.min(r.width, e.clientX - r.left));
    drag.xPos = x;
    line.style.left = x + 'px';
    over.style.clipPath = drag.dir > 0 ? `inset(0 0 0 ${x}px)` : `inset(0 ${r.width - x}px 0 0)`;
  });
  const finish = e => {
    if (!drag || (e && e.pointerId !== drag.pid)) return;
    const dir = drag.dir;
    const x = drag.xPos;
    drag = null;
    const clear = () => {
      over.hidden = true;
      over.style.clipPath = '';
      over.style.transition = '';
      overImg.removeAttribute('src');
      overImg.alt = '';
      delete overImg.dataset.frameId;
      line.hidden = true;
      line.style.left = '';
      line.style.transition = '';
    };
    if (dir !== 1 && dir !== -1) { clear(); return; }
    const w = box().width || 1;
    const past = dir > 0 ? x < w / 2 : x > w / 2;
    const target = past ? (dir > 0 ? 0 : w) : (dir > 0 ? w : 0);
    line.style.transition = 'left 180ms ease';
    over.style.transition = 'clip-path 180ms ease';
    line.style.left = target + 'px';
    over.style.clipPath = dir > 0 ? `inset(0 0 0 ${target}px)` : `inset(0 ${Math.max(0, w - target)}px 0 0)`;
    let ended = false;
    const done = () => {
      if (ended) return;
      ended = true;
      if (past && PHOTO_UI.mode === 'show') {
        PHOTO_UI.slide = (PHOTO_UI.slide || 0) + dir;
        paintPhotos();
      } else clear();
    };
    over.addEventListener('transitionend', ev => { if (ev.propertyName === 'clip-path') done(); });
    setTimeout(done, 220);
  };
  root.addEventListener('pointerup', finish);
  root.addEventListener('pointercancel', finish);
}
function bindCompareLine(root) {
  const over = $('.wipe-new', root);
  const line = $('.wipe-line', root);
  if (!over || !line) return;
  let pid = null;
  const place = clientX => {
    const r = root.getBoundingClientRect();
    if (!r.width) return;
    const x = Math.max(0, Math.min(r.width, clientX - r.left));
    PHOTO_UI.split = x / r.width;
    line.style.left = x + 'px';
    over.style.clipPath = `inset(0 0 0 ${x}px)`;
  };
  root.addEventListener('pointerdown', e => {
    if (PHOTO_UI.adjust) return;
    if (e.target.closest('button, a, input, select, label')) return;
    pid = e.pointerId;
    try { root.setPointerCapture(e.pointerId); } catch (_) {}
    place(e.clientX);
  });
  root.addEventListener('pointermove', e => {
    if (pid !== e.pointerId) return;
    place(e.clientX);
  });
  const end = e => { if (!e || pid === e.pointerId) pid = null; };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
}
function openPhotos() {
  PHOTO_UI.open = true;
  PHOTO_UI.mode = 'list';
  PHOTO_UI.week = weekSunday(today());
  PHOTO_UI.pickMissed = false;
  PHOTO_UI.snapTop = true;
  $('#photos').hidden = false;
  paintPhotos();
  if (!PHOTO_CACHE.ready || PHOTO_CACHE.profile !== ACTIVE) refreshPhotos();
}
function closePhotos() {
  PHOTO_UI.open = false;
  PHOTO_UI.pickMissed = false;
  photoPending = null;
  const el = $('#photos');
  if (el) { el.hidden = true; el.classList.remove('is-wipe'); }
}
async function savePhoto(week, slot, file) {
  if (!ACTIVE || !file) return;
  const profile = ACTIVE;
  try {
    const blob = await compressPhoto(file);
    let id = photoId(profile, week, slot);
    const existing = await photoGet(id).catch(() => null);
    if (existing && photoConflict(existing)) id = id + '|' + Date.now();
    await photoPut({ id, profile, week, slot, blob, at: Date.now() });
    await frameDelete(id).catch(() => {});
    PHOTO_FRAMES.delete(id);
    PHOTO_CACHE.ready = false;
    await refreshPhotos();
    syncAthletePhotos();
  } catch (_) { toast('Couldn’t read that photo. Try another one.', { err: true }); }
}
async function deletePhoto(week, slot) {
  const shot = weekBy(week) && weekBy(week).shots[slot];
  const blob = shot && shot.blob;
  const profile = ACTIVE;
  const id = shot && shot.id;
  if (!id) return;
  const existing = await photoGet(id).catch(() => null);
  if (!existing || photoConflict(existing) || !photoBelongs(existing, profile)) return;
  await photoDelete(id);
  await frameDelete(id).catch(() => {});
  PHOTO_FRAMES.delete(id);
  PHOTO_CACHE.ready = false;
  await refreshPhotos();
  if (SYNC && navigator.onLine) api('/api/photos?id=' + encodeURIComponent(id), { method: 'DELETE' });
  if (blob) toast('Photo deleted', { undo: () => { photoPut({ id, profile, week, slot, blob, at: Date.now() }).then(() => { PHOTO_CACHE.ready = false; refreshPhotos(); syncAthletePhotos(); }); } });
}

/* ================= Progress view ================= */
function avg7(bw) {
  return bw.map(p => { const from = addDays(p.date, -6), win = bw.filter(x => x.date >= from && x.date <= p.date);
    return { date: p.date, value: round1(win.reduce((a, x) => a + num(x.value), 0) / win.length), n: win.length }; });
}
function sortByDate(a) { return a.slice().sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : 0); }
function cleanBodyFat(v) {
  const bf = Math.round(num(v) * 10) / 10;
  if (!isFinite(bf) || bf <= 0 || bf >= 70) return null;
  return bf;
}
function bodyFatFromSaved(d) {
  const rows = Array.isArray(d && d.bodyFat) ? d.bodyFat : [];
  const kept = bodyFatReadings(rows);
  if (kept.length) return kept;
  return bodyFatReadings(Array.isArray(d && d.calipers) ? d.calipers : []);
}
function bodyFatReadings(rows) {
  const byDate = new Map();
  (rows || []).forEach(r => {
    if (!r || !r.date || cleanBodyFat(r.bf) == null) return;
    byDate.set(r.date, { id: r.id || uid(), date: r.date, bf: cleanBodyFat(r.bf) });
  });
  return Array.from(byDate.values()).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
}
function bodyFatDayLabel(date) { return date === today() ? 'Today' : shortDate(date); }
function bodyFatHistoryHTML(rows, trainer) {
  if (!rows.length) return trainer ? '<p class="td-empty">No body fat readings</p>' : '';
  return `<div class="history bf-history">${rows.slice().reverse().map(r => `<div class="hrow"><span class="d">${esc(bodyFatDayLabel(r.date))}</span><span>${fmt(num(r.bf), 1)}%</span></div>`).join('')}</div>`;
}
function peakMeter(pct, label) {
  const p = Math.max(0, Math.min(1, num(pct)));
  const width = Math.round(p * 1000) / 10;
  return `<div class="peak-meter${p >= 1 ? ' is-complete' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p * 100)}" aria-label="${esc(label)}"><i style="width:${width}%"></i><b style="left:25%"></b><b style="left:50%"></b><b style="left:75%"></b><b style="left:100%"></b></div>`;
}
function dayCheckin(date) {
  const meals = getMeals(date);
  const workout = S.workouts[date];
  const rest = cycleDay(date) === 'rest';
  const trained = !!(workout && (workout.end || (workout.exercises || []).some(ex => (ex.sets || []).some(s => s && (s.done || num(s.weight) > 0)))));
  return [
    { id: 'meals', label: 'Meals', done: meals.length > 0 && meals.every(m => m.done) },
    { id: 'workout', label: rest ? 'Rest day' : 'Workout', done: rest || trained },
    { id: 'weigh', label: 'Weigh-in', done: (S.bodyweight || []).some(b => b && b.date === date && num(b.value) > 0) },
    { id: 'bf', label: 'Body fat', done: (S.bodyFat || []).some(r => r && r.date === date && cleanBodyFat(r.bf) != null) },
  ];
}
function checkinStreak() {
  let n = 0, d = dayCheckin(today()).every(s => s.done) ? today() : addDays(today(), -1);
  while (n < 60 && dayCheckin(d).every(s => s.done)) { n++; d = addDays(d, -1); }
  return n;
}
function weekCheckins() {
  const start = addDays(today(), -mod(parseISO(today()).getDay() - 1, 7));
  let done = 0;
  for (let i = 0; i < 7; i++) {
    const date = addDays(start, i);
    if (date > today()) break;
    if (dayCheckin(date).every(s => s.done)) done++;
  }
  const elapsed = Math.min(7, daysBetween(start, today()) + 1);
  return { done, elapsed, pct: elapsed ? done / elapsed : 0 };
}
function checkinCardHTML() {
  const steps = dayCheckin(today());
  const done = steps.filter(s => s.done).length;
  const streak = checkinStreak();
  const week = weekCheckins();
  const complete = done === steps.length;
  return `<section class="checkin panel${complete ? ' is-complete' : ''}">
    <div class="checkin-top">
      <div><p class="card-kicker">Today's check-in</p><div class="card-big">${done}<small>of ${steps.length}</small></div></div>
    </div>
    ${peakMeter(done / steps.length, "Today's check-in")}
    <div class="checkin-steps">${steps.map(s => `<span class="${s.done ? 'on' : ''}">${esc(s.label)}</span>`).join('')}</div>
    <div class="checkin-meta"><span>${streak ? streak + ' day streak' : 'No streak yet'}</span><span>Week ${week.done}/${week.elapsed}</span></div>
    ${peakMeter(week.pct, 'Weekly check-ins')}
    ${complete ? '<p class="checkin-done">Check-in complete</p>' : ''}
  </section>`;
}
function renderProgress() {
  const P = U.period, keys = PERIOD_KEYS, pi = keys.indexOf(P);
  const seg = `<div class="seg" id="periodSeg"><span class="seg-ind" style="width:calc((100% - 20px)/4);transform:translateX(calc(${pi} * (100% + 4px)))"></span>
    ${keys.map(k => `<button class="${k === P ? 'on' : ''}" data-act="period" data-p="${k}">${PERIODS[k]}</button>`).join('')}</div>`;

  /* Bodyweight stays in kg for Adnan and lb for Ali. Height is feet and inches for both, stored as cm. */
  const bw = sortByDate(S.bodyweight), avg = avg7(bw);
  const viewAvg = shownSeries(avg, 'body'), viewBw = shownSeries(bw, 'body');
  const bd = delta(useLb() ? viewAvg : avg, P), lastW = bw[bw.length - 1];
  const bwTxt = v => useLb() ? fmt(bodyLb(v), 1) : fmt(v);
  const ht = num(S.heightCm);
  const htIn = ht ? heightInches(ht) : 0;
  const htForm = `<form class="inline-add" data-form="height" autocomplete="off"><input class="field ht-ft" name="ft" inputmode="numeric" placeholder="ft" aria-label="Feet" value="${ht ? Math.floor(htIn / 12) : ''}"><input class="field ht-in" name="in" inputmode="numeric" placeholder="in" aria-label="Inches" value="${ht ? htIn % 12 : ''}"><button class="pill pill-gold" type="submit">Save height</button></form>`;
  const bwCard = `<div class="card${isOpen('card-bw')}" data-card="card-bw">
    <div class="card-head" data-act="toggle"><div class="grow"><div class="card-kicker">Bodyweight · 7-day average</div>
      <div class="card-big">${bd ? (useLb() ? fmt(bd.cur.value, 1) : fmt(bd.cur.value)) + '<small>' + wUnit() + '</small>' : '<span class="faint">—</span>'}</div>
      <div class="item-sub" style="margin-top:2px">${lastW ? (lastW.date === today() ? 'Today ' : 'Last weigh-in ') + bwTxt(lastW.value) + ' ' + wUnit() + (lastW.date === today() ? '' : ', ' + shortDate(lastW.date)) + (bd && bd.ref ? ' · avg was ' + (useLb() ? fmt(bd.ref.value, 1) : fmt(bd.ref.value)) + ' on ' + shortDate(bd.ref.date) : '') : 'Log your first weigh-in'}${ht ? ' · Height ' + heightLabel(ht) : ''}</div></div>
      <div class="head-right">${bd ? deltaChip(bd, wUnit(), { neutral: true }) : ''}${I.chev}</div></div>
    <div class="expand"><div class="expand-in"><div class="expand-body">
      <div class="hint">${I.scale}<span>Weigh every morning after the toilet, before food. Progress goes off the weekly average, not single days.</span></div>
      ${bw.length ? chartSVG(useLb() ? viewAvg : avg, wUnit() + ' avg', useLb() ? viewBw : bw) : ''}
      <form class="inline-add" data-form="bw" autocomplete="off"><input class="field" name="v" inputmode="decimal" placeholder="Today's weight, ${wUnit()}"><button class="pill pill-gold" type="submit">Log</button></form>
      ${htForm}
      ${bw.length ? `<div class="history" style="margin-top:12px">${bw.slice().reverse().slice(0, 30).map(e => `<div class="hrow"><span class="d">${dayLabel(e.date)}</span><span>${bwTxt(e.value)} ${wUnit()}</span><button class="del" data-act="del-bw" data-id="${e.id}" aria-label="Delete">${I.x}</button></div>`).join('')}</div>` : ''}
    </div></div></div></div>`;

  /* Strength (automatic from gym log) */
  const lifts = liftSeries().map(l => {
    const points = useLb() ? shownSeries(l.points, 'plate') : l.points;
    return Object.assign({}, l, { points, d: delta(points, P) });
  }).filter(l => l.d && l.d.cur.value > 0);
  const ranked = lifts.filter(l => l.d.ref).sort((a, b) => (b.d.diff - a.d.diff) || (b.d.repsDiff - a.d.repsDiff));
  const star = ranked.find(l => l.d.diff > 0 || (l.d.diff === 0 && l.d.repsDiff > 0));
  const improved = ranked.filter(l => l.d.diff > 0 || (l.d.diff === 0 && l.d.repsDiff > 0)).length;
  const starText = star ? (star.d.diff > 0 ? `${esc(star.name)} ${signed(round1(star.d.diff))} ${wUnit()} ${periodPhrase(P)}` : `${esc(star.name)} +${star.d.repsDiff} reps ${periodPhrase(P)}`) : '';
  const strCard = `<div class="card${isOpen('card-str')}" data-card="card-str">
    <div class="card-head" data-act="toggle"><div style="min-width:0"><div class="card-kicker">Strength</div>
      <div class="card-big">${lifts.length ? improved + '<small>of ' + ranked.length + ' lifts up</small>' : '<span class="faint">—</span>'}</div>
      <div class="item-sub" style="margin-top:2px">${lifts.length ? (star ? 'Top mover: ' + starText : ranked.length ? 'No gains ' + periodPhrase(P) + ' yet' : 'Log a lift twice to see your progress') : 'Worked out from your gym log'}</div></div>
      <div class="head-right">${I.chev}</div></div>
    <div class="expand"><div class="expand-in">
      ${star ? `<div class="standout">${I.trend}<span><b>${starText}</b></span></div>` : ''}
      <div class="expand-body">${lifts.length ? lifts.sort((a, b) => b.d.cur.date.localeCompare(a.d.cur.date)).map(l => `<div class="lift"><div class="grow"><div class="lift-name">${esc(l.name)}</div>
        <div class="lift-sub">Top set ${useLb() ? fmt(l.d.cur.value, l.d.cur.value % 1 ? 1 : 0) : fmt(l.d.cur.value)} ${wUnit()} × ${l.d.cur.reps}, ${shortDate(l.d.cur.date)}</div></div>${sparkSVG(l.points)}${deltaChip(l.d, wUnit(), { reps: true })}</div>`).join('')
        : '<div class="empty" style="padding:10px 0 4px">Your lifts appear here automatically once you log workouts in Gym.</div>'}</div>
    </div></div></div>`;

  /* Measurements */
  const M = S.measure, unit = M.unit, mu = t => /%/.test(t) ? '%' : unit;
  if (!U.measType || !M.types.includes(U.measType)) U.measType = (M.types.find(t => M.entries.some(e => e.type === t)) || M.types[0] || null);
  const seriesOf = t => sortByDate(M.entries.filter(e => e.type === t));
  const summ = M.types.map(t => ({ t, d: delta(seriesOf(t), P) }));
  const withData = summ.filter(x => x.d);
  const sel = U.measType ? seriesOf(U.measType) : [];
  const measCard = `<div class="card${isOpen('card-meas')}" data-card="card-meas">
    <div class="card-head" data-act="toggle"><div class="grow"><div class="card-kicker">Measurements</div>
      ${withData.length ? withData.slice(0, 4).map(x => `<div class="lift" style="padding:8px 0"><div class="grow"><span class="lift-name">${esc(x.t)}</span></div><span class="num muted">${fmt(x.d.cur.value)} ${mu(x.t)}</span>${deltaChip(x.d, mu(x.t), { neutral: true })}</div>`).join('')
        : `<div class="card-big"><span class="faint">—</span></div><div class="item-sub" style="margin-top:2px">Track chest, arms, waist and anything else</div>`}</div>
      <div class="head-right" style="margin-left:0">${I.chev}</div></div>
    <div class="expand"><div class="expand-in"><div class="expand-body">
      <div class="meas-pills">${M.types.map(t => `<button class="chip${t === U.measType ? ' on' : ''}" data-act="meas-type" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      ${U.measType ? chartSVG(sel, mu(U.measType)) : ''}
      <form class="inline-add" data-form="meas" autocomplete="off">
        <select class="field" name="t">${M.types.map(t => `<option${t === U.measType ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>
        <input class="field" name="v" inputmode="decimal" placeholder="${unit === 'in' ? 'Inches' : 'cm'}"><button class="pill pill-gold" type="submit">Log</button></form>
      ${sel.length ? `<div class="history" style="margin-top:12px">${sel.slice().reverse().slice(0, 20).map(e => `<div class="hrow"><span class="d">${dayLabel(e.date)}</span><span>${fmt(e.value)} ${mu(e.type)}</span><button class="del" data-act="del-meas" data-id="${e.id}" aria-label="Delete">${I.x}</button></div>`).join('')}</div>` : ''}
      <form class="inline-add" data-form="meas-type" autocomplete="off"><input class="field" name="t" placeholder="New measurement, e.g. Thighs"><button class="pill" type="submit">Add</button></form>
      <div class="actions"><span class="faint" style="font-size:13px">Units</span><div class="row">
        <button class="chip${unit === 'in' ? ' on' : ''}" data-act="meas-unit" data-u="in">in</button><button class="chip${unit === 'cm' ? ' on' : ''}" data-act="meas-unit" data-u="cm">cm</button>
        ${U.measType ? `<button class="chip" data-act="del-meas-type">Remove ${esc(U.measType)}</button>` : ''}</div></div>
    </div></div></div></div>`;

  const bfRows = bodyFatReadings(S.bodyFat);
  const lastBf = bfRows[bfRows.length - 1];
  const prevBf = bfRows.length > 1 ? bfRows[bfRows.length - 2] : null;
  const bfChange = lastBf && prevBf ? Math.round((lastBf.bf - prevBf.bf) * 10) / 10 : null;
  const todayBf = bfRows.find(r => r.date === today());
  if (!U.bfShown) { U.open.add('card-bf'); U.bfShown = true; }
  const bfCard = `<div class="card${isOpen('card-bf')}" data-card="card-bf">
    <div class="card-head" data-act="toggle"><div><div class="card-kicker">Body Fat %</div>
      <div class="card-big">${lastBf ? fmt(num(lastBf.bf), 1) + '<small>%</small>' : '<span class="faint">—</span>'}</div>
      <div class="item-sub" style="margin-top:2px">${lastBf ? bodyFatDayLabel(lastBf.date) + (bfChange == null ? '' : ' · ' + (bfChange > 0 ? '+' : '') + fmt(bfChange, 1) + ' vs previous') : 'Log the body fat from your scale'}</div></div>
      <div class="head-right">${bfRows.length > 1 ? sparkSVG(bfRows.map(r => ({ date: r.date, value: r.bf }))) : ''}${I.chev}</div></div>
    <div class="expand"><div class="expand-in"><div class="expand-body">
      <form data-form="bodyfat" autocomplete="off">
        <label class="bf-label">Body fat (%)<input class="field" name="bf" inputmode="decimal" placeholder="13.4" value="${todayBf ? fmt(todayBf.bf, 1) : ''}"></label>
        <button class="pill pill-gold bf-save" type="submit">${todayBf ? "Update today's BF%" : "Save today's BF%"}</button>
      </form>
      ${bfRows.length > 1 ? `<div class="bf-spark">${sparkSVG(bfRows.map(r => ({ date: r.date, value: r.bf })))}</div>` : ''}
      ${bodyFatHistoryHTML(bfRows, false)}
    </div></div></div></div>`;

  const pane = HV.pane === 'measures' ? measuresPaneHTML()
    : HV.pane === 'statistics' ? statisticsPaneHTML()
    : HV.pane === 'exercises' ? exercisesPaneHTML()
    : HV.pane === 'calendar' ? calendarPaneHTML()
    : progressHomeHTML();
  $('#view-progress').innerHTML = hintSlot('progress') + pane;
  if (ACTIVE && !isTrainer() && (!PHOTO_CACHE.ready || PHOTO_CACHE.profile !== ACTIVE)) refreshPhotos();
  paintNavTitle();
  paintHvSheet();
  restartDraw($('#view-progress'));
}

function render() {
  paintStrength();
  if (U.tab !== 'gym') document.body.classList.remove('guiding');
  if (U.tab === 'meals') renderMeals();
  else if (U.tab === 'shop') renderShop();
  else if (U.tab === 'gym') renderGym();
  else renderProgress();
  if (U.tab !== 'gym') paintMoveSheet();
  paintNavTitle();
  if (U.tab !== 'gym' && U.tab !== 'progress' && U.tab !== 'meals') paintHvSheet();
}

/* ================= Interactions ================= */
const views = $('#views');
function afterRender(focusSel) {
  if (U.justAdded) { const el = $(`[data-meal="${U.justAdded}"],[data-ex="${U.justAdded}"]`); if (el) el.classList.add('enter'); U.justAdded = null; }
  if (focusSel) { const f = $(focusSel); if (f) setTimeout(() => f.focus({ preventScroll: false }), 60); }
}
function restartDraw(scope) { $$('.chart', scope).forEach(c => { c.classList.remove('draw'); void c.offsetWidth; c.classList.add('draw'); }); }
function leave(el, fn) {
  if (!el || reduceMotion()) return fn();
  el.style.transition = 'opacity 160ms cubic-bezier(.2,0,0,1), transform 160ms cubic-bezier(.2,0,0,1)';
  el.style.opacity = '0'; el.style.transform = 'translateX(14px)';
  setTimeout(fn, 160);
}
function commit(focusSel) { save(); render(); afterRender(focusSel); }

function onViewClick(e) {
  const a = e.target.closest('[data-act]'); if (!a) return;
  const act = a.dataset.act, item = a.closest('.item,.card,[data-ex],[data-meal]');
  const mealId = item && item.dataset.meal, exId = item && item.dataset.ex;
  switch (act) {
    case 'tick': {
      e.stopPropagation();
      const m = findMeal(U.mealsDate, mealId); m.done = !m.done;
      if (m.done) grant('meal:' + U.mealsDate + ':' + m.id, 25);
      noteDay(U.mealsDate);
      save();
      if (U.tab === 'meals') { render(); break; }
      item.classList.toggle('done', m.done);
      if (m.done) { a.classList.remove('pop'); void a.offsetWidth; a.classList.add('pop'); }
      refreshMealSummary(); break;
    }
    case 'toggle': {
      const id = mealId || exId || item.dataset.card; if (!id) break;
      const open = !item.classList.contains('open');
      item.classList.toggle('open', open); open ? U.open.add(id) : U.open.delete(id);
      if (open) { restartDraw(item); if (exId) { const e2 = getWorkout(U.gymDate).exercises.find(x => x.id === exId); if (e2) U.lastExercise = e2.name; } }
      break;
    }
    case 'collapse': item.classList.remove('open'); U.open.delete(mealId || exId); break;
    case 'eye': {
      e.stopPropagation();
      const id = a.closest('[data-meal]') && a.closest('[data-meal]').dataset.meal;
      if (id) openEye(id); break;
    }
    case 'sum': { const box = $('#mealSummary'); U.sumOpen = !U.sumOpen; box.classList.toggle('open', U.sumOpen); break; }
    case 'nudge': dismissHint(a.dataset.id); break;
    case 'shop-filter': {
      const store = a.dataset.store || 'all'; if (store === U.shopFilter) break;
      U.shopFilter = store; render(); break;
    }
    case 'shop-tick': {
      const row = a.closest('.srow'), list = row.dataset.list, id = row.dataset.sid, v = !isGot(list, id);
      setGot(list, id, v);
      if (v) grant('shop:' + list + ':' + id, 10);
      save(); row.classList.toggle('done', v);
      if (v) { const c = $('.check', row); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
      refreshShopCounts(); break;
    }
    case 'shop-del': { const row = a.closest('.srow'); leave(row, () => { S.shop.extras = S.shop.extras.filter(x => x.id !== row.dataset.sid); commit(); }); break; }
    case 'shop-reset': {
      const list = a.dataset.list, prev = JSON.stringify(S.shop[list]);
      S.shop[list] = {}; commit(); toast(list === 'month' ? 'Ticks cleared for your next big shop' : 'Weekly top-up cleared', { undo: () => { S.shop[list] = JSON.parse(prev); commit(); } }); break;
    }
    case 'set-done': {
      unlockAudio();
      const ex = getWorkout(U.gymDate).exercises.find(x => x.id === exId), row = a.closest('.set, .live-set'), s = ex.sets.find(x => x.id === row.dataset.set);
      s.done = !s.done;
      const w = ensureWorkout(U.gymDate); let started = false;
      if (s.done) {
        const i = ex.sets.indexOf(s), lt = lastSession(ex.name, U.gymDate), ref = lt && lt.sets && lt.sets[i], tp = tplFor(ex.name);
        if (!num(s.weight) && ref && num(ref.weight)) s.weight = num(ref.weight);
        if (!num(s.reps)) s.reps = (ref && num(ref.reps)) || s.target || (tp && num(tp.reps)) || '';
        if (U.gymDate === today() && !w.start) { w.start = Date.now(); delete w.end; delete w.dur; started = true; }
        const left = getWorkout(U.gymDate).exercises.some(x => x.sets.some(y => !y.done));
        const restSec = ex.rest == null || ex.rest === '' ? 180 : num(ex.rest);
        if (left && restSec > 0) startRest(restSec, ex.name); else stopRest();
        grant('set:' + U.gymDate + ':' + s.id, 10);
      } else if (REST && REST.name === ex.name) stopRest();
      save();
      stampPrs(U.gymDate);
      if (started) { render(); toast('Workout started, timer running'); break; }
      a.classList.toggle('on', s.done); row.classList.toggle('is-done', s.done);
      row.classList.remove('sweep'); if (s.done && !reduceMotion()) { void row.offsetWidth; row.classList.add('sweep'); }
      if (s.done) { a.classList.remove('pop'); void a.offsetWidth; a.classList.add('pop'); }
      $('[data-sf="reps"]', row).value = num(s.reps) || ''; $('[data-sf="weight"]', row).value = fieldWeight(s.weight);
      paintPrChip(row, s.pr);
      refreshExerciseHead(item, ex); paintLiveHead(); paintRest(); break;
    }
    case 'use-prev': {
      const ex = getWorkout(U.gymDate).exercises.find(x => x.id === exId), row = a.closest('.set, .live-set'), s = ex && ex.sets.find(x => x.id === row.dataset.set);
      if (!s) break;
      const ref = lastSession(ex.name, U.gymDate);
      const prev = ref && ref.sets[ex.sets.indexOf(s)];
      if (!prev) break;
      if (num(prev.weight)) s.weight = num(prev.weight);
      if (num(prev.reps)) s.reps = num(prev.reps);
      save();
      if (s.done) { stampPrs(U.gymDate); paintPrChip(row, s.pr); }
      $('[data-sf="reps"]', row).value = num(s.reps) || ''; $('[data-sf="weight"]', row).value = fieldWeight(s.weight);
      refreshExerciseHead(item, ex); break;
    }
    case 'gym-start': {
      const day = a.dataset.day;
      const cur = S.workouts[today()];
      const same = !!(cur && cur.day === day);
      if (same && cur.start && !cur.end) { startSession(day === 'empty' ? (cur.day || 'empty') : day); break; }
      if (same && cur.end) { cur.guide = { phase: 'done', i: 0 }; save(); render(); break; }
      if (cur && cur.start && !cur.end) { toast(`Finish ${DAYNAME[cur.day] || 'Workout'} first`); break; }
      if (cur && cur.end) { gymMove = day; gymPreview = null; render(); break; }
      gymMove = null; startSession(day); break;
    }
    case 'gym-move-yes': {
      const day = a.dataset.day || gymMove;
      const startNow = gymPreview === day;
      gymMove = null;
      if (startNow) { gymPreview = null; startSession(day); }
      else { gymPreview = day; render(); window.scrollTo({ top: 0 }); }
      break;
    }
    case 'gym-move-cancel': gymMove = null; gymPreview = null; render(); break;
    case 'goto-saved': gymSaved = a.dataset.id; gymMove = null; render(); window.scrollTo({ top: 0 }); break;
    case 'gym-begin': {
      const day = a.dataset.day || gymPreview || HV.routine;
      const cur = S.workouts[today()];
      HV.routine = null;
      if (cur && cur.end && cur.day !== day) { gymMove = day; if (!gymPreview) gymPreview = day; render(); break; }
      gymPreview = null; gymMove = null; startSession(day); break;
    }
    case 'gym-preview-close': gymPreview = null; render(); window.scrollTo({ top: 0 }); break;
    case 'photos-open': openPhotos(); break;
    case 'gym-next': {
      const gw = S.workouts[today()];
      if (!gw || !gw.guide) break;
      const at = guideAt(gw);
      if (gw.guide.phase === 'down' || at.idx >= at.order.length - 1) finishSession();
      else shiftGuide(1); break;
    }
    case 'gym-prev': shiftGuide(-1); break;
    case 'gym-finish': gymGuideEx = null; finishSession(); break;
    case 'gym-land': gymGuideEx = null; closeGym(); break;
    case 'gym-guide': gymGuideEx = a.dataset.ex || exId; render(); break;
    case 'gym-guide-close': gymGuideEx = null; render(); break;
    case 'gym-today': gymSaved = null; gymMove = null; U.gymDate = today(); render(); window.scrollTo({ top: 0 }); break;
    case 'session-start': {
      unlockAudio();
      const w = ensureWorkout(today()); w.start = Date.now(); delete w.end; delete w.dur; U.open.delete('card-session');
      commit(); toast('Workout started, timer running'); break;
    }
    case 'session-finish': {
      e.stopPropagation();
      const w = ensureWorkout(today()); w.end = Date.now(); w.dur = w.end - (w.start || w.end); grant('workout:' + today(), 100); stopRest();
      commit(); toast(`Workout saved, ${Math.max(1, Math.round(w.dur / 60000))} min`, { undo: () => { delete w.end; delete w.dur; commit(); } }); break;
    }
    case 'cycle': { realign(a.dataset.day); commit(); toast(`Today is ${DAYNAME[a.dataset.day]} day`); break; }
    case 'tpl-edit': U.tplEdit = a.dataset.k; U.open.delete('card-session'); render(); window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' }); break;
    case 'tpl-add': { const t = TX('New exercise', 2, 8, 180); S.gym.templates[U.tplEdit].push(t); save(); render(); const inp = $(`[data-tpl="${t.id}"] [data-tf="name"]`); if (inp) { inp.closest('.tpl-row').classList.add('enter'); setTimeout(() => { inp.focus(); inp.select(); }, 60); } break; }
    case 'tpl-del': { const row = a.closest('.tpl-row'); leave(row, () => { S.gym.templates[U.tplEdit] = S.gym.templates[U.tplEdit].filter(t => t.id !== row.dataset.tpl); commit(); }); break; }
    case 'tpl-done': {
      const k = U.tplEdit, d = today(); U.tplEdit = null;
      S.gym.templates[k] = S.gym.templates[k].filter(t => String(t.name).trim());
      if (cycleDay(d) === k && untouchedWorkout(S.workouts[d])) S.workouts[d] = { day: k, exercises: fromTemplate(k) };
      commit(); toast(`${DAYNAME[k]} template saved`); break;
    }
    case 'add-meal': case 'del-meal': case 'save-plan': break;
    case 'week-day': {
      U.mealsDate = dateInWeekOf(U.mealsDate, a.dataset.day);
      render(); break;
    }
    case 'day': case 'today': {
      const k = a.dataset.kind, prop = k === 'meals' ? 'mealsDate' : 'gymDate';
      U[prop] = act === 'today' ? today() : addDays(U[prop], +a.dataset.d);
      if (k === 'gym' && U[prop] > today()) U[prop] = today();
      render(); $('#view-' + k).style.animation = 'none'; void views.offsetWidth; $('#view-' + k).style.animation = ''; break;
    }
    case 'add-set': {
      const ex = getWorkout(U.gymDate).exercises.find(x => x.id === exId);
      const last = ex.sets[ex.sets.length - 1], lt = lastTime(ex.name, U.gymDate);
      const tmpl = last || (lt && lt.sets[0]) || { reps: '', weight: '' };
      const s = { id: uid(), reps: num(tmpl.reps) || '', weight: num(tmpl.weight) || '' };
      ex.sets.push(s); U.open.add(exId); U.lastExercise = ex.name; save(); render();
      const row = $(`[data-set="${s.id}"]`); if (row) { row.classList.add('enter'); } break;
    }
    case 'del-set': {
      const ex = getWorkout(U.gymDate).exercises.find(x => x.id === exId), row = a.closest('.set, .live-set');
      if (!ex || !row || ex.sets.length < 2) break;
      leave(row, () => { ex.sets = ex.sets.filter(s => s.id !== row.dataset.set); commit(); }); break;
    }
    case 'del-ex': leave(item, () => { const w = ensureWorkout(U.gymDate); w.exercises = w.exercises.filter(x => x.id !== exId); pruneWorkout(U.gymDate); commit(); }); break;
    case 'goto-gym': U.gymDate = a.dataset.date; render(); window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' }); break;
    case 'period': {
      U.period = a.dataset.p; const keys = PERIOD_KEYS;
      const ind = $('#periodSeg .seg-ind'); ind.style.transform = `translateX(calc(${keys.indexOf(U.period)} * (100% + 4px)))`;
      $$('#periodSeg button').forEach(b => b.classList.toggle('on', b === a));
      setTimeout(() => { renderProgress(); }, 140); break;
    }
    case 'del-bw': leave(a.closest('.hrow'), () => { S.bodyweight = S.bodyweight.filter(x => x.id !== a.dataset.id); commit(); }); break;
    case 'meas-type': U.measType = a.dataset.t; renderProgress(); restartDraw($('[data-card="card-meas"]')); break;
    case 'del-meas': leave(a.closest('.hrow'), () => { S.measure.entries = S.measure.entries.filter(x => x.id !== a.dataset.id); commit(); }); break;
    case 'meas-unit': S.measure.unit = a.dataset.u; commit(); break;
    case 'del-meas-type': {
      const t = U.measType, n = S.measure.entries.filter(x => x.type === t).length;
      if (n && !confirm(`Remove ${t} and its ${n} entr${n === 1 ? 'y' : 'ies'}?`)) break;
      S.measure.types = S.measure.types.filter(x => x !== t); S.measure.entries = S.measure.entries.filter(x => x.type !== t); U.measType = null; commit(); break;
    }
    case 'switch-person': closeHv(); askSwitch(); break;
    case 'export': exportData(); break;
    case 'import': importData(); break;
    case 'gym-empty': startEmptyWorkout(); break;
    case 'gym-routine': HV.routine = a.dataset.day; paintHvSheet(); break;
    case 'routines-toggle': HV.routinesOpen = !HV.routinesOpen; render(); break;
    case 'feed-more': HV.feedMore[a.dataset.id] = true; render(); break;
    case 'hv-close': closeHv(); break;
    case 'open-settings': HV.settings = true; paintHvSheet(); break;
    case 'gym-discard': HV.discard = true; paintHvSheet(); break;
    case 'gym-discard-yes': discardLiveWorkout(); break;
    case 'add-ex-open': HV.addEx = true; paintHvSheet(); break;
    case 'add-ex-pick': {
      const name = a.dataset.name; if (!name) break;
      const ex = addExercise(U.gymDate, name);
      if (ex && !ex.sets.length) { const lt = lastTime(ex.name, U.gymDate), tp = tplFor(ex.name); const n = tp ? Math.max(1, num(tp.sets)) : 1; for (let i = 0; i < n; i++) ex.sets.push({ id: uid(), reps: lt ? num(lt.sets[0].reps) : tp ? num(tp.reps) : '', weight: '', done: false }); }
      HV.addEx = false; commit(); break;
    }
    case 'rest-pick': HV.restPick = a.dataset.ex || exId; paintHvSheet(); break;
    case 'rest-set': {
      const w = S.workouts[today()];
      const ex = w && (w.exercises || []).find(x => x.id === HV.restPick);
      if (ex) ex.rest = num(a.dataset.s);
      HV.restPick = null; save(); render(); break;
    }
    case 'rest-toggle': {
      if (REST) stopRest();
      else startRest(180, 'Rest');
      break;
    }
    case 'ex-tab': HV.exTab = a.dataset.t; paintHvSheet(); break;
    case 'ex-metric': HV.exMetric = a.dataset.m; paintHvSheet(); break;
    case 'open-ex': HV.exName = a.dataset.name; HV.exTab = 'summary'; paintHvSheet(); break;
    case 'week-metric': HV.weekMetric = a.dataset.m; renderProgress(); break;
    case 'week-range': HV.weekRange = HV.weekRange === '3M' ? '1M' : HV.weekRange === '1M' ? 'ALL' : '3M'; renderProgress(); break;
    case 'progress-pane': HV.pane = a.dataset.p; renderProgress(); window.scrollTo({ top: 0 }); break;
    case 'progress-back': HV.pane = null; renderProgress(); window.scrollTo({ top: 0 }); break;
    case 'meas-kind': HV.measKind = a.dataset.k; renderProgress(); break;
    case 'meas-range': HV.measRange = a.dataset.r; renderProgress(); break;
    case 'log-weight': HV.logSheet = 'bw'; paintHvSheet(); break;
    case 'log-bf': HV.logSheet = 'bf'; paintHvSheet(); break;
    case 'cal-shift': {
      const base = parseISO(HV.calMonth || today().slice(0, 8) + '01');
      base.setMonth(base.getMonth() + (+a.dataset.d || 0));
      HV.calMonth = iso(new Date(base.getFullYear(), base.getMonth(), 1));
      renderProgress(); break;
    }
  }
}
views.addEventListener('click', onViewClick);
if ($('#hvSheet')) $('#hvSheet').addEventListener('click', onViewClick);
if ($('#navSettings')) $('#navSettings').addEventListener('click', () => { HV.settings = true; paintHvSheet(); });

views.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.mf) {
    return;
  } else if (t.dataset.sf) {
    const item = t.closest('[data-ex]'), ex = getWorkout(U.gymDate).exercises.find(x => x.id === item.dataset.ex);
    const row = t.closest('[data-set]');
    const s = ex.sets.find(x => x.id === row.dataset.set);
    s[t.dataset.sf] = t.dataset.sf === 'weight' ? readPlate(t.value, s.weight) : num(t.value);
    save();
    if (s.done) { stampPrs(U.gymDate); paintPrChip(row, s.pr); }
    refreshExerciseHead(item, ex); paintLiveHead();
  } else if (t.dataset.nf === 'note') {
    const item = t.closest('[data-ex]'), ex = item && getWorkout(U.gymDate).exercises.find(x => x.id === item.dataset.ex);
    if (ex) { ex.note = t.value; save(); }
  } else if (t.id === 'exSearch') {
    HV.exSearch = t.value; renderProgress();
    const again = $('#exSearch'); if (again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
  } else if (t.dataset.tf && U.tplEdit) {
    const tp = S.gym.templates[U.tplEdit].find(x => x.id === t.closest('[data-tpl]').dataset.tpl), f = t.dataset.tf;
    tp[f] = f === 'name' ? t.value : num(t.value); save();
  }
});
views.addEventListener('change', e => {
  if (e.target.name === 't' && e.target.closest('[data-form="meas"]')) { U.measType = e.target.value; renderProgress(); }
  if (e.target.dataset.gs === 'time' && /^\d{1,2}:\d{2}$/.test(e.target.value)) { S.gym.time = e.target.value; save(); refreshHint(); const k = $('[data-card="card-session"] .card-kicker'); if (k) k.textContent = `${DAYNAME[cycleDay(today())]} day · Gym ${S.gym.time}`; toast('Gym time set to ' + S.gym.time); }
});

views.addEventListener('submit', e => {
  const f = e.target.closest('[data-form]'); if (!f) return; e.preventDefault();
  const kind = f.dataset.form, fd = new FormData(f);
  if (kind === 'add-ex') {
    const name = String(fd.get('ex') || '').trim(); if (!name) return;
    const ex = addExercise(U.gymDate, name); if (!ex.sets.length) { const lt = lastTime(ex.name, U.gymDate), tp = tplFor(ex.name); const n = tp ? Math.max(1, num(tp.sets)) : 1; for (let i = 0; i < n; i++) ex.sets.push({ id: uid(), reps: lt ? num(lt.sets[0].reps) : tp ? num(tp.reps) : '', weight: '', done: false }); }
    U.open.add(ex.id); U.justAdded = ex.id; commit(`[data-ex="${ex.id}"] [data-sf="reps"]`);
  } else if (kind === 'bw') {
    const raw = String(fd.get('v') || ''); if (!(num(raw) > 0)) return;
    const todayBw = (S.bodyweight || []).find(x => x.date === today());
    const stored = readBody(raw, todayBw && todayBw.value);
    if (!(stored > 0)) return;
    logBodyweight(stored); U.open.add('card-bw'); commit(); restartDraw($('[data-card="card-bw"]')); toast('Logged bodyweight ' + (useLb() ? fmt(bodyLb(stored), 1) + ' lb' : fmt(stored) + ' kg'));
  } else if (kind === 'bodyfat') {
    const bf = cleanBodyFat(fd.get('bf'));
    if (bf == null) { toast('Enter a body fat % above 0 and below 70', { err: true }); return; }
    S.bodyFat = bodyFatReadings(S.bodyFat);
    const hit = S.bodyFat.find(r => r.date === today());
    if (hit) hit.bf = bf;
    else S.bodyFat.push({ id: uid(), date: today(), bf });
    U.open.add('card-bf');
    commit();
    toast((hit ? 'Updated' : 'Saved') + ' body fat ' + fmt(bf, 1) + '%');
  } else if (kind === 'height') {
    const next = readHeight(fd.get('ft'), fd.get('in'), S.heightCm);
    if (!(next > 0)) return;
    S.heightCm = next; U.open.add('card-bw'); commit(); toast('Height ' + heightLabel(next));
  } else if (kind === 'meas') {
    const v = num(fd.get('v')), t = String(fd.get('t') || ''); if (!v || !t) return; logMeasure(t, v); U.measType = t; commit(); restartDraw($('[data-card="card-meas"]')); toast(`Logged ${t} ${fmt(v)} ${S.measure.unit}`);
  } else if (kind === 'meas-type') {
    const t = titleCase(String(fd.get('t') || '')); if (!t) return; ensureMeasType(t); U.measType = t; commit();
  } else if (kind === 'shop-add') {
    const v = String(fd.get('v') || '').trim(); if (!v) return; const r = addShopItem(v); U.open.add('shop-extras'); commit('[data-form="shop-add"] .field'); toast(r);
  }
});
if ($('#hvSheet')) $('#hvSheet').addEventListener('submit', e => {
  const f = e.target.closest('[data-form]'); if (!f) return; e.preventDefault();
  const kind = f.dataset.form, fd = new FormData(f);
  if (kind === 'add-ex') {
    const name = String(fd.get('ex') || '').trim(); if (!name) return;
    const ex = addExercise(U.gymDate, name); if (!ex.sets.length) { const lt = lastTime(ex.name, U.gymDate), tp = tplFor(ex.name); const n = tp ? Math.max(1, num(tp.sets)) : 1; for (let i = 0; i < n; i++) ex.sets.push({ id: uid(), reps: lt ? num(lt.sets[0].reps) : tp ? num(tp.reps) : '', weight: '', done: false }); }
    HV.addEx = false; commit();
  } else if (kind === 'bw') {
    const raw = String(fd.get('v') || ''); if (!(num(raw) > 0)) return;
    const todayBw = (S.bodyweight || []).find(x => x.date === today());
    const stored = readBody(raw, todayBw && todayBw.value);
    if (!(stored > 0)) return;
    logBodyweight(stored); HV.logSheet = null; commit(); toast('Logged bodyweight');
  } else if (kind === 'bodyfat') {
    const bf = cleanBodyFat(fd.get('bf'));
    if (bf == null) { toast('Enter a body fat % above 0 and below 70', { err: true }); return; }
    S.bodyFat = bodyFatReadings(S.bodyFat);
    const hit = S.bodyFat.find(r => r.date === today());
    if (hit) hit.bf = bf; else S.bodyFat.push({ id: uid(), date: today(), bf });
    HV.logSheet = null; commit(); toast('Saved body fat');
  }
});

function logBodyweight(v, date = today()) {
  const value = useLb() ? Math.round(num(v) * 10000) / 10000 : round1(v);
  const ex = S.bodyweight.find(x => x.date === date);
  if (ex) ex.value = value; else S.bodyweight.push({ id: uid(), date, value });
}
function ensureMeasType(t) { const hit = S.measure.types.find(x => x.toLowerCase() === t.toLowerCase()); if (hit) return hit; S.measure.types.push(t); return t; }
function logMeasure(t, v, date = today()) {
  t = ensureMeasType(t);
  const ex = S.measure.entries.find(x => x.date === date && x.type === t);
  if (ex) ex.value = round1(v); else S.measure.entries.push({ id: uid(), date, type: t, value: round1(v) });
  return t;
}

function addShopItem(raw) {
  const name = titleCase(raw.replace(/^(?:some|a|an|the)\s+/i, ''));
  const hit = allShopItems().find(x => exKey(shopName(x)) === exKey(name) || exKey(x.name) === exKey(name));
  if (hit) { setGot(hit.list, hit.id, false); return `${hit.name} is already on your list`; }
  S.shop.extras.push({ id: uid(), name, done: false }); return `Added ${name} to shopping`;
}

/* ================= Time-aware hints ================= */
const HKEY = 'peakfit.hints';
function hintState() { try { const h = JSON.parse(localStorage.getItem(HKEY)); if (h && h.date === today()) return h; } catch (_) {} return { date: today(), off: [] }; }
function computeHints(at) {
  at = at || now();
  const d = iso(at), t = at.getHours() * 60 + at.getMinutes(), G = gymMin(), day = cycleDay(d), train = day !== 'rest';
  const ms = getMeals(d), tag = k => ms.find(m => m.tag === k), open = m => m && !m.done;
  const breakfast = tag('breakfast'), lunch = tag('lunch'), dinner = tag('dinner');
  const w = S.workouts[d], started = !!(w && w.start), finished = !!(w && w.end), live = started && !finished;
  const out = [];
  const add = (id, text, tabs) => out.push({ id, text, tabs: tabs || ['meals', 'gym'] });
  if (t >= 300 && t < 690 && !S.bodyweight.some(b => b.date === d)) add('weigh', 'Weigh in now: after the toilet, before food', ['meals', 'progress']);
  if (live) add('live', 'Tick each set and your rest timer starts by itself', ['gym']);
  if (!started && t >= G - 20 && t < G + 45) add('soon', t < G ? `Gym in ${G - t} min. Open Gym and tap Start` : 'Gym time. Open Gym and tap Start');
  if (open(breakfast) && t >= 420 && t < 690) add('breakfast', `Breakfast: ${breakfast.items}`, ['meals']);
  if (open(lunch) && t >= 720 && t < 960) add('lunch', `Lunch: ${lunch.items}`, ['meals']);
  if (open(dinner) && !live && t >= 1080 && t < 1410) add('dinner', `Dinner: ${dinner.items}`, ['meals']);
  const off = hintState().off;
  return out.filter(h => !off.includes(h.id));
}
function hintsFor(tab) {
  if (tab === 'shop') return [];
  if (tab === 'meals' && U.mealsDate !== today()) return [];
  if (tab === 'gym' && (U.gymDate !== today() || U.tplEdit)) return [];
  return computeHints().filter(h => h.tabs.includes(tab));
}
function hintInner(h) { return h ? `<button class="nudge" data-act="nudge" data-id="${h.id}" aria-label="${esc(h.text)}. Tap to dismiss"><span class="nudge-dot"></span><span class="nudge-t">${esc(h.text)}</span><span class="nudge-x">${I.x}</span></button>` : ''; }
function pickHint(tab) { const hs = hintsFor(tab); return hs.length ? hs[U.hintIdx % hs.length] : null; }
function hintSlot(tab) { const h = pickHint(tab); return `<div class="nudge-slot" data-key="${h ? esc(h.id + h.text) : ''}">${hintInner(h)}</div>`; }
function refreshHint() {
  const slot = $(`#view-${U.tab} .nudge-slot`); if (!slot) return;
  const h = pickHint(U.tab), key = h ? h.id + h.text : '';
  if (slot.dataset.key === key) return;
  slot.dataset.key = key;
  const cur = $('.nudge', slot);
  if (cur && !reduceMotion()) { cur.classList.add('out'); setTimeout(() => { if (slot.dataset.key === key) slot.innerHTML = hintInner(h); }, 180); }
  else slot.innerHTML = hintInner(h);
}
function dismissHint(id) { const st = hintState(); if (!st.off.includes(id)) st.off.push(id); localStorage.setItem(HKEY, JSON.stringify(st)); refreshHint(); }

/* ================= Rest timer ================= */
const RKEY = 'peakfit.rest';
let REST = (() => { try { const r = JSON.parse(localStorage.getItem(RKEY)); return r && r.end > Date.now() - 30000 ? r : null; } catch (_) { return null; } })();
const restBar = $('#restBar');
function startRest(sec, name) {
  REST = { end: Date.now() + sec * 1000, total: sec, name };
  localStorage.setItem(RKEY, JSON.stringify(REST)); paintRest();
  if (navigator.vibrate) { try { navigator.vibrate(25); } catch (_) {} }
}
function stopRest() { REST = null; localStorage.removeItem(RKEY); paintRest(); }
function paintRest() {
  const left = REST ? Math.max(0, REST.end - Date.now()) : 0;
  const live = $('#liveRest');
  const liveOn = !!(REST && live);
  if (live) {
    live.hidden = !REST;
    live.classList.toggle('show', !!REST);
    live.classList.toggle('ending', !!REST && left < 5500);
    if (REST) {
      if ($('#liveRestTime')) $('#liveRestTime').textContent = clock(left + 999);
      if ($('#liveRestFill')) $('#liveRestFill').style.transform = `scaleX(${Math.min(1, left / Math.max(1, REST.total * 1000))})`;
    }
  }
  if (!restBar) return;
  const showDock = !!REST && !liveOn && U.tab === 'gym';
  document.body.classList.toggle('resting', showDock);
  if (!showDock) { restBar.classList.remove('show', 'ending'); return; }
  $('#restTime').textContent = clock(left + 999);
  $('#restName').textContent = REST.name || '';
  $('#restFill').style.transform = `scaleX(${Math.min(1, left / (REST.total * 1000))})`;
  restBar.classList.toggle('ending', left < 5500);
  restBar.classList.add('show');
}
function onRestAction(kind) {
  if (!REST) return;
  if (kind === 'add') { REST.end += 15000; REST.total += 15; localStorage.setItem(RKEY, JSON.stringify(REST)); paintRest(); return; }
  if (kind === 'sub') {
    REST.end -= 15000;
    REST.total = Math.max(15, REST.total - 15);
    if (REST.end <= Date.now()) { stopRest(); return; }
    localStorage.setItem(RKEY, JSON.stringify(REST)); paintRest(); return;
  }
  stopRest();
}
let AC = null;
function unlockAudio() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (_) {} }
function chime() {
  if (!AC) return;
  try { const t0 = AC.currentTime; [[784, 0], [1046.5, 0.2]].forEach(([f, d]) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(0.16, t0 + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.45);
    o.connect(g); g.connect(AC.destination); o.start(t0 + d); o.stop(t0 + d + 0.5); }); } catch (_) {}
}
function restDone() {
  const late = Date.now() - REST.end > 30000; stopRest();
  if (late) return;
  if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) { try { navigator.vibrate([180, 90, 180]); } catch (_) {} }
  chime(); toast('Rest done. Next set');
}
if (restBar) restBar.addEventListener('click', e => {
  const b = e.target.closest('[data-rest]'); if (!b || !REST) return;
  onRestAction(b.dataset.rest);
});
views.addEventListener('click', e => {
  const b = e.target.closest('[data-rest]'); if (!b || !REST) return;
  onRestAction(b.dataset.rest);
});

/* One clock drives the session timer, rest countdown and hint rotation */
let hintAt = Date.now();
function tick() {
  $$('[data-timer="session"]').forEach(el => { const w = S.workouts[el.dataset.date]; if (w && w.start && !w.end) el.textContent = clock(Date.now() - w.start); });
  $$('[data-timer="live"]').forEach(el => { const w = S.workouts[today()]; if (w && w.start && !w.end) el.textContent = clock(sessionMs(w)); });
  if (REST) { if (Date.now() >= REST.end) restDone(); else paintRest(); }
  if (Date.now() - hintAt >= 15000) { hintAt = Date.now(); U.hintIdx++; refreshHint(); }
}
setInterval(tick, 500);

/* Backup */
function snapshotStore() {
  if (ACTIVE && STORE && STORE.profiles[ACTIVE] && STORE.profiles[ACTIVE].role === 'athlete') {
    STORE.profiles[ACTIVE].data = S;
    STORE.profiles[ACTIVE].updatedAt = new Date().toISOString();
    persistStore();
  }
  return STORE;
}
function exportData() {
  const payload = { app: 'peak-fitness', version: 1, savedAt: new Date().toISOString(), store: snapshotStore() };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), name = `peak-fitness-backup-${today()}.json`;
  const file = window.File ? new File([blob], name, { type: 'application/json' }) : null;
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: 'PEAK Fitness backup' }).catch(() => {}); return; }
  const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = name; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function restoreBackupObject(d) {
  if (!d || typeof d !== 'object') return false;
  const store = d.store && d.store.profiles ? d.store : (d.profiles && d.profiles.adnan ? d : null);
  if (store) {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
    return true;
  }
  if (!d.workouts || typeof d.workouts !== 'object') return false;
  const id = ACTIVE && STORE.profiles[ACTIVE] && STORE.profiles[ACTIVE].role === 'athlete' ? ACTIVE : 'adnan';
  if (!STORE.profiles[id]) return false;
  STORE.profiles[id].data = d;
  persistStore();
  return true;
}
function importData() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = () => { const file = inp.files[0]; if (!file) return; file.text().then(txt => {
    try {
      const d = JSON.parse(txt);
      if (!confirm('Restore this backup? Workouts, meals, weigh-ins and body fat will be replaced. Progress photos stay as they are.')) return;
      if (!restoreBackupObject(d)) throw 0;
      location.reload();
    } catch (_) { toast('That file is not a PEAK Fitness backup', { err: true }); }
  }); };
  inp.click();
}

/* ================= Tabs ================= */
const TABS = ['meals', 'shop', 'gym', 'progress'];
function setTab(tab, initial) {
  closeEye();
  U.tab = tab; localStorage.setItem('peakfit.tab', tab);
  $$('.tab').forEach(b => b.classList.toggle('is-active', b.dataset.tab === tab));
  $('#tabInd').style.transform = `translateX(${TABS.indexOf(tab) * 100}%)`;
  $$('.view').forEach(v => { v.hidden = v.dataset.view !== tab; });
  render(); afterRender();
  if (!initial) window.scrollTo({ top: 0 });
}
$('#tabbar').addEventListener('click', e => { const b = e.target.closest('.tab'); if (b && b.dataset.tab !== U.tab) setTab(b.dataset.tab); });
window.addEventListener('scroll', () => $('.topbar').classList.toggle('scrolled', window.scrollY > 4), { passive: true });

/* ================= Theme ================= */
function applyTheme(t, animate) {
  const html = document.documentElement;
  if (animate && !reduceMotion()) { html.classList.add('theme-fade'); getComputedStyle(html).getPropertyValue('--bg'); }
  html.setAttribute('data-theme', 'dark');
  const mt = $('meta[name="theme-color"]'); if (mt) mt.setAttribute('content', '#000000');
  if (animate) { clearTimeout(applyTheme._t); applyTheme._t = setTimeout(() => html.classList.remove('theme-fade'), 340); }
}
$('#themeBtn').addEventListener('click', () => {
  const t = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  applyTheme(t, true);
  if (ACTIVE && STORE.profiles[ACTIVE]) { STORE.profiles[ACTIVE].theme = t; persistStore(); }
});

/* ================= Toast ================= */
let toastT;
function toast(msg, opts = {}) {
  const el = $('#toast');
  el.className = 'toast' + (opts.err ? ' err' : '') + (opts.undo ? ' has-action' : '');
  el.innerHTML = `<span class="t-dot"></span><span class="t-msg">${esc(msg)}</span>${opts.undo ? '<button class="pill pill-sm">Undo</button>' : ''}`;
  if (opts.undo) $('button', el).onclick = () => { opts.undo(); el.classList.remove('show'); };
  void el.offsetWidth; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), opts.undo ? 5000 : 2600);
}

/* ================= Voice: parsing ================= */
const SMALL = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const isNumWord = w => w in SMALL || w in TENS || w === 'hundred' || w === 'thousand';
function wordsToNumbers(text) {
  const tk = text.split(/\s+/).filter(Boolean), out = [];
  for (let i = 0; i < tk.length;) {
    if (isNumWord(tk[i]) || (/^\d+$/.test(tk[i]) && tk[i + 1] === 'point')) {
      let total = 0, cur = 0;
      if (/^\d+$/.test(tk[i])) { cur = +tk[i]; i++; }
      else {
        while (i < tk.length && (isNumWord(tk[i]) || (tk[i] === 'and' && isNumWord(tk[i + 1] || '') && (cur || total)))) {
          const w = tk[i++]; if (w === 'and') continue;
          if (w in SMALL) cur += SMALL[w]; else if (w in TENS) cur += TENS[w];
          else if (w === 'hundred') cur = (cur || 1) * 100; else if (w === 'thousand') { total += (cur || 1) * 1000; cur = 0; }
        }
      }
      let n = String(total + cur);
      if (tk[i] === 'point' && tk[i + 1] && (tk[i + 1] in SMALL || /^\d+$/.test(tk[i + 1]))) {
        i++; let dec = '';
        while (i < tk.length && ((tk[i] in SMALL && SMALL[tk[i]] < 10) || /^\d+$/.test(tk[i]))) { dec += (tk[i] in SMALL) ? SMALL[tk[i]] : tk[i]; i++; }
        n += '.' + dec;
      }
      out.push(n);
    } else out.push(tk[i++]);
  }
  return out.join(' ');
}
function normalise(raw) {
  let s = ' ' + String(raw).toLowerCase().replace(/[’']/g, "'").replace(/[,!?;:]/g, ' ').replace(/(\d)\s*\.\s*(\d)/g, '$1.$2').replace(/\.(?!\d)/g, ' ') + ' ';
  s = s.replace(/\b(please|can you|could you|just|um|uh|okay|ok|hey)\b/g, ' ');
  s = wordsToNumbers(s.replace(/\s+/g, ' ').trim());
  s = s.replace(/(\d+(?:\.\d+)?) and a half\b/g, (_, n) => String(+n + 0.5)).replace(/(\d+(?:\.\d+)?)\s*(?:and\s+)?a half\b/g, (_, n) => String(+n + 0.5));
  s = s.replace(/\b(kilos?|kilograms?|kgs|kilogram)\b/g, 'kg').replace(/(\d)\s*kg\b/g, '$1 kg')
       .replace(/\b(pounds?|lbs?)\b/g, 'lb').replace(/\b(repetitions?|reps?)\b/g, 'reps')
       .replace(/(\d)\s*[x×*]\s*(\d)/g, '$1 x $2').replace(/\b(times|by)\b(?=\s*\d)/g, 'x')
       .replace(/\b(calories|calorie|cals?|kcals?|kilocalories)\b/g, 'kcal')
       .replace(/\b(centimet(?:er|re)s?|cms?)\b/g, 'cm').replace(/\b(inches|inch|ins)\b/g, 'in')
       .replace(/\btic\b|\bticked\b|\btake\b(?= off)/g, 'tick');
  return s.replace(/\s+/g, ' ').trim();
}
const toKg = (v, u) => {
  const pounds = u === 'lb' || (!u && useLb());
  if (!pounds) return v;
  if (useLb()) return v / LB_PER_KG;
  return Math.round(v * 0.45359237 * 2) / 2;
};
function dice(a, b) {
  a = a.replace(/[^a-z0-9]/g, ''); b = b.replace(/[^a-z0-9]/g, ''); if (!a || !b) return 0; if (a === b) return 1;
  const bg = s => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const g = s.substr(i, 2); m.set(g, (m.get(g) || 0) + 1); } return m; };
  const A = bg(a), B = bg(b); let hit = 0; A.forEach((n, g) => { hit += Math.min(n, B.get(g) || 0); });
  return 2 * hit / Math.max(1, a.length - 1 + b.length - 1);
}
function bestMatchScore(query, list, getName) {
  const q = query.toLowerCase().replace(/\b(my|the|a|an|meal|for|today|some)\b/g, ' ').replace(/\s+/g, ' ').trim(); if (!q || !list.length) return { x: null, score: 0 };
  const ord = { first: 0, '1st': 0, second: 1, '2nd': 1, third: 2, '3rd': 2, fourth: 3, '4th': 3, fifth: 4, '5th': 4, sixth: 5, last: -1 };
  if (q in ord) { const x = list[ord[q] < 0 ? list.length - 1 : ord[q]]; return { x: x || null, score: x ? 1 : 0 }; }
  if (/^\d+$/.test(q)) return list[+q - 1] ? { x: list[+q - 1], score: 1 } : { x: null, score: 0 };
  let best = null, score = 0;
  list.forEach(x => {
    const n = getName(x).toLowerCase(); let sc = n === q ? 1 : (n.includes(q) || q.includes(n)) ? 0.9 : dice(n, q);
    if (sc > score) { score = sc; best = x; }
  });
  return { x: best, score };
}
function bestMatch(query, list, getName, min = 0.5) { const r = bestMatchScore(query, list, getName); return r.score >= min ? r.x : null; }
/* Meal or shopping item? Shopping wins when it's named, when you're on the list, or when it's a clearly better match */
function tickTarget(q, date) {
  const explicit = /\b(shopping|list|trolley|basket)\b/.test(q);
  const q2 = q.replace(/\b(?:from|on|off|in|to)?\s*(?:the |my )?(?:shopping list|shopping|list|trolley|basket)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const meal = bestMatchScore(q2, getMeals(date), x => x.name), shop = bestMatchScore(q2, allShopItems(), shopName);
  const onList = U.tab === 'shop';
  if (shop.x && shop.score >= 0.5 && (explicit || onList || !meal.x || meal.score < 0.5 || shop.score > meal.score + 0.05)) return { kind: 'shop', x: shop.x };
  if (meal.x && meal.score >= 0.5) return { kind: 'meal', x: meal.x };
  return { kind: null, q: q2 };
}
function shopResult(it, v) { setGot(it.list, it.id, v); U.open.add('shop-' + it.list); return { msg: `${v ? 'Ticked off' : 'Unticked'} ${it.name}`, tab: 'shop' }; }
const KNOWN_MEAS = ['chest', 'arms', 'arm', 'bicep', 'biceps', 'waist', 'hips', 'hip', 'thigh', 'thighs', 'neck', 'shoulders', 'shoulder', 'calves', 'calf', 'forearm', 'forearms', 'body fat', 'bodyfat', 'glutes', 'stomach', 'belly'];
const NUM = '(\\d+(?:\\.\\d+)?)';
const cleanExName = s => s.replace(/\b(i|just|did|done|have|log|logged|add|added|record|recorded|today|set|for|on|of|with|at|do|and|then|my|some|exercise)\b/g, ' ').replace(/\s+/g, ' ').trim();

/* Returns { msg, tab } after applying, or throws/returns null if not understood */
function interpret(raw) {
  const s = normalise(raw); if (!s) return null;
  let m;

  // Theme
  if ((m = s.match(/\b(dark|light)\s*(mode|theme)\b/))) { applyTheme(m[1], true); if (ACTIVE && STORE.profiles[ACTIVE]) { STORE.profiles[ACTIVE].theme = m[1]; persistStore(); } return { msg: `Switched to ${m[1]} mode` }; }

  // Shopping: "add to shopping oats", "add oats to my shopping list", "shopping list add oats"
  if ((m = s.match(/^(?:add|put|stick|need)\s+(?:to|on|onto|in)\s+(?:the\s+|my\s+)?(?:shopping(?:\s+list)?|list)\s+(.+)$/) || s.match(/^(?:add|put|stick)\s+(.+?)\s+(?:to|on|onto|in)\s+(?:the\s+|my\s+)?(?:shopping(?:\s+list)?|list|trolley|basket)$/) || s.match(/^shopping(?:\s+list)?\s+(?:add\s+)?(.+)$/))) {
    const msg = addShopItem(m[1]); U.open.add('shop-extras'); return { msg, tab: 'shop' };
  }
  // Shopping: "got the rice", "bought bananas"
  if ((m = s.match(/^(?:i\s+)?(?:have\s+)?(?:got|bought|picked up|grabbed)\s+(?:the\s+|some\s+)?(.+)$/))) {
    const it = bestMatch(m[1].replace(/\b(?:from|on|off)?\s*(?:the |my )?(?:shopping list|shopping|list)\b/g, ' '), allShopItems(), shopName);
    if (it) return shopResult(it, true);
    return { fail: `“${m[1]}” isn’t on your shopping list. Say “add ${m[1]} to shopping”` };
  }

  // Untick a meal
  if ((m = s.match(/^(?:untick|uncheck|unmark|untik)\s+(?:off\s+)?(.+)$/) || s.match(/^i (?:didn't|did not) (?:have|eat)\s+(.+)$/))) {
    const date = today(), tg = tickTarget(m[1], date);
    if (tg.kind === 'shop') return shopResult(tg.x, false);
    if (!tg.kind) return { fail: `No meal or shopping item called “${m[1]}”` };
    const meal = tg.x; findMeal(date, meal.id).done = false; U.mealsDate = date; return { msg: `Unticked ${meal.name}`, tab: 'meals' };
  }

  // Gym: sets / reps / weight
  const L = [
    [new RegExp(`(\\d+)\\s*sets?\\s*(?:of\\s*)?(\\d+)\\s*(?:reps)?\\s*(?:at|with|@|of|on|using)?\\s*${NUM}\\s*(kg|lb)?`), m => ({ sets: +m[1], reps: +m[2], w: toKg(+m[3], m[4]) })],
    [new RegExp(`(\\d+)\\s*x\\s*(\\d+)\\s*(?:reps)?\\s*(?:at|with|@|on|using)\\s*${NUM}\\s*(kg|lb)?`), m => ({ sets: +m[1], reps: +m[2], w: toKg(+m[3], m[4]) })],
    [new RegExp(`(\\d+)\\s*x\\s*(\\d+)\\s*(?:reps)?\\s*x\\s*${NUM}\\s*(kg|lb)?`), m => ({ sets: +m[1], reps: +m[2], w: toKg(+m[3], m[4]) })],
    [new RegExp(`${NUM}\\s*(kg|lb)\\s*(\\d+)\\s*x\\s*(\\d+)`), m => ({ sets: +m[3], reps: +m[4], w: toKg(+m[1], m[2]) })],
    [new RegExp(`${NUM}\\s*(kg|lb)?\\s*(?:for|x)\\s*(\\d+)\\s*reps(?:\\s*(?:for|x)?\\s*(\\d+)\\s*sets?)?`), m => ({ sets: m[4] ? +m[4] : 1, reps: +m[3], w: toKg(+m[1], m[2]) })],
    [new RegExp(`${NUM}\\s*(kg|lb)\\s*(?:for|x)\\s*(\\d+)(?:\\s*(?:for|x)?\\s*(\\d+)\\s*sets?)?`), m => ({ sets: m[4] ? +m[4] : 1, reps: +m[3], w: toKg(+m[1], m[2]) })],
    [new RegExp(`(\\d+)\\s*reps\\s*(?:at|with|@|of|on|using)\\s*${NUM}\\s*(kg|lb)?(?:\\s*(?:for|x)?\\s*(\\d+)\\s*sets?)?`), m => ({ sets: m[4] ? +m[4] : 1, reps: +m[1], w: toKg(+m[2], m[3]) })],
    [/(\d+)\s*sets?\s*of\s*(\d+)(?:\s*reps)?/, m => ({ sets: +m[1], reps: +m[2], w: 0 })],
    [/(\d+)\s*x\s*(\d+)(?:\s*reps)?/, m => ({ sets: +m[1], reps: +m[2], w: 0 })],
    [/(\d+)\s*reps\b/, m => ({ sets: 1, reps: +m[1], w: 0 })],
  ];
  for (const [re, fn] of L) {
    if (!(m = s.match(re))) continue;
    const p = fn(m); if (!p.reps || p.sets > 20 || p.reps > 200) continue;
    let name = cleanExName(s.slice(0, m.index)) || cleanExName(s.slice(m.index + m[0].length));
    name = name.replace(/\b(sets?|reps|kg|lb|x)\b/g, ' ').replace(/\d+(\.\d+)?/g, ' ').replace(/\s+/g, ' ').trim();
    const date = U.tab === 'gym' ? U.gymDate : today(); if (date === today()) seedToday();
    const known = name ? bestMatch(name, getWorkout(date).exercises.map(e => e.name).concat(allExerciseNames()), x => x, 0.72) : null;
    name = known || name || U.lastExercise;
    if (!name) return { fail: 'Which exercise? Try “bench press 3 sets of 8 at 80 kilos”' };
    const ex = addExercise(date, name); let left = p.sets;
    const storedW = p.w ? (useLb() ? p.w : round1(p.w)) : '';
    for (const st of ex.sets) { if (!left) break; if (!loggedSet(st)) { st.reps = p.reps; st.weight = storedW; st.done = true; left--; } }
    for (let i = 0; i < left; i++) ex.sets.push({ id: uid(), reps: p.reps, weight: storedW, done: true });
    U.gymDate = date; U.open.add(ex.id);
    return { msg: `${ex.name}: ${p.sets} × ${p.reps}${p.w ? ' at ' + (useLb() ? fmtPlate(p.w) : fmt(p.w)) + ' ' + wUnit() : ''}`, tab: 'gym' };
  }

  // Bodyweight
  if ((m = s.match(new RegExp(`\\b(?:body\\s?weight|weighed(?: in)?(?: at)?|i weigh|i'm|i am|my weight(?: is)?|weight(?: is| today| this morning)?|weigh in(?: at)?|weigh-in)\\b\\D*?${NUM}\\s*(kg|lb|stone)?`))) && !/\b(set|reps)\b/.test(s)) {
    let v = +m[1];
    if (m[2] === 'stone') v = v * 6.35029318;
    else if (m[2] === 'lb' || (!m[2] && useLb())) v = useLb() ? v / LB_PER_KG : v * 0.45359237;
    if (/\b(i'm|i am)\b/.test(m[0]) && !/kg|lb|stone|weigh/.test(s)) { /* "i'm 30" — ignore */ }
    else if (v > 25 && v < 350) { logBodyweight(useLb() ? v : round1(v)); U.open.add('card-bw'); return { msg: `Logged bodyweight ${useLb() ? fmt(bodyLb(v), 1) + ' lb' : fmt(v) + ' kg'}`, tab: 'progress' }; }
  }

  // Add exercise
  if ((m = s.match(/^(?:add|new|start|log)\s+(?:an?\s+)?(?:exercise|movement|lift)\s+(.+)$/))) {
    const date = U.tab === 'gym' ? U.gymDate : today(), ex = addExercise(date, m[1]); U.gymDate = date; U.open.add(ex.id);
    return { msg: `Added ${ex.name}`, tab: 'gym' };
  }

  // Add meal (with optional kcal)
  if ((m = s.match(new RegExp(`^(?:add|new|create)\\s+(?:a\\s+)?(?:meal\\s+(?:called\\s+)?)?(.+?)(?:\\s+(?:with|at|of|is)?\\s*${NUM}\\s*kcal)?$`))) && (/\bmeal\b/.test(s) || m[2] || /\b(breakfast|lunch|dinner|snack|supper|shake|brunch|pre workout|post workout)\b/.test(s)) && !/\b(measurement|measure)\b/.test(s)) {
    return { fail: 'Meals come from the 7-day plan. Tick breakfast, lunch or dinner.' };
  }

  // Set a meal's calories: "breakfast is 600 calories"
  if ((m = s.match(new RegExp(`^(?:set\\s+)?(.+?)\\s+(?:is|to|=|has)?\\s*${NUM}\\s*kcal$`))) && !/^(?:tick|check|mark|had|ate|i had|i ate)\b/.test(s)) {
    const date = U.mealsDate, meal = bestMatch(m[1], getMeals(date), x => x.name);
    if (meal) { findMeal(date, meal.id).cals = +m[2]; return { msg: `${meal.name} set to ${fmtInt(+m[2])} kcal`, tab: 'meals' }; }
  }

  // Tick a meal
  if ((m = s.match(/^(?:tick|check|mark|cross|complete|finish(?:ed)?)(?:\s+off)?\s+(.+?)(?:\s+(?:off|done|as done|as eaten|complete|completed))?$/) ||
       s.match(/^(?:i\s+)?(?:have\s+|just\s+)?(?:had|ate|eaten|finished|done with|completed)\s+(?:my\s+)?(.+)$/) ||
       s.match(/^(.+?)\s+(?:done|eaten|finished|ticked|complete|completed)$/))) {
    const date = today(); let q = m[1].trim(), cals = 0, c;
    if ((c = q.match(new RegExp(`\\s*(?:with|at|of|which was|was)?\\s*${NUM}\\s*kcal$`)))) { cals = +c[1]; q = q.slice(0, c.index).trim(); }
    const tg = cals ? { kind: (bestMatch(q, getMeals(date), x => x.name) ? 'meal' : null), x: bestMatch(q, getMeals(date), x => x.name) } : tickTarget(q, date);
    if (tg.kind === 'shop') return shopResult(tg.x, true);
    const meal = tg.kind === 'meal' ? tg.x : null; if (tg.q) q = tg.q;
    U.mealsDate = date;
    if (meal) { const mm = findMeal(date, meal.id); mm.done = true; return { msg: `Ticked off ${meal.name}`, tab: 'meals' }; }
    return { fail: `No meal or shopping item called “${q}”.` };
  }

  // Measurements: "waist 34", "add measurement neck 15.5", "my arms are 15 inches"
  if ((m = s.match(new RegExp(`^(?:add\\s+|log\\s+|new\\s+)?(?:a\\s+)?(?:measurement|measure|measured)?\\s*(?:for\\s+)?(?:my\\s+)?([a-z][a-z ]*?)(?:\\s+(?:measurement|is|are|at|of|to|measures|measured at))?\\s*${NUM}\\s*(cm|in|%|percent)?$`)))) {
    let t = m[1].trim(), v = +m[2]; const explicit = /\b(measurement|measure|measured)\b/.test(s);
    if (m[3] && m[3] !== S.measure.unit && m[3] !== '%' && m[3] !== 'percent') v = m[3] === 'cm' ? v / 2.54 : v * 2.54;
    const existing = bestMatch(t, S.measure.types, x => x, 0.7);
    if (/^body ?fat$/.test(t)) t = 'Body fat %';
    const type = existing || ((explicit || KNOWN_MEAS.includes(t) || t === 'Body fat %') ? titleCase(t.replace(/^body fat %$/i, 'Body fat %')) : null);
    if (type) { const tt = logMeasure(type, v); U.measType = tt; U.open.add('card-meas'); return { msg: `Logged ${tt} ${fmt(v)} ${/%/.test(tt) ? '%' : S.measure.unit}`, tab: 'progress' }; }
  }

  // Bare meal name: "breakfast"
  if (U.tab === 'shop') { const it = bestMatch(s, allShopItems(), shopName, 0.8); if (it) return shopResult(it, !isGot(it.list, it.id)); }
  const bare = bestMatch(s, getMeals(today()), x => x.name, 0.8);
  if (bare) { findMeal(today(), bare.id).done = true; U.mealsDate = today(); return { msg: `Ticked off ${bare.name}`, tab: 'meals' }; }
  return null;
}

function runCommand(text) {
  const before = JSON.stringify(S), beforeUI = { tab: U.tab, mealsDate: U.mealsDate, gymDate: U.gymDate };
  let res; try { res = interpret(text); } catch (err) { console.error(err); res = null; }
  if (!res || res.fail) { S = JSON.parse(before); return { ok: false, reason: res && res.fail }; }
  save();
  if (res.tab && res.tab !== U.tab) setTab(res.tab); else { render(); afterRender(); }
  toast(res.msg, { undo: () => { S = JSON.parse(before); save(); Object.assign(U, { mealsDate: beforeUI.mealsDate, gymDate: beforeUI.gymDate }); render(); toast('Undone'); } });
  return { ok: true, msg: res.msg };
}

/* ================= Voice: capture ================= */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const sheet = $('#voiceSheet'), vInput = $('#voiceInput'), vStatus = $('#voiceStatus'), vNote = $('#voiceNote'), micBtn = $('#micBtn');
let rec = null, listening = false, finalText = '';
const IPHONE_HOME_VOICE = 'Voice isn’t supported in the home-screen app on iPhone — use the keyboard mic instead';
function iosPhone() {
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
function homeScreen() {
  return navigator.standalone === true || !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches);
}
function openSheet() { sheet.classList.add('open'); sheet.setAttribute('aria-hidden', 'false'); }
function closeSheet() { stopListening(); sheet.classList.remove('open', 'listening'); sheet.setAttribute('aria-hidden', 'true'); micBtn.classList.remove('listening'); vInput.blur(); }
function setStatus(t) { vStatus.textContent = t; }
function voiceNote(t, alert) { vNote.textContent = t || ''; vNote.classList.toggle('is-alert', !!(alert && t)); }
function stopListening() {
  listening = false;
  sheet.classList.remove('listening');
  micBtn.classList.remove('listening');
  const r = rec;
  if (!r) return;
  r.onend = null; r.onerror = null; r.onresult = null; r.onstart = null;
  try { r.abort(); } catch (_) {}
}
function voiceFallback(message) {
  stopListening();
  setStatus('Type or dictate');
  voiceNote(message, true);
  try { vInput.focus({ preventScroll: true }); } catch (_) { try { vInput.focus(); } catch (e) {} }
}
function startListening() {
  voiceNote(''); vInput.value = ''; finalText = '';
  if (!window.isSecureContext && location.protocol !== 'file:') {
    voiceFallback('Voice needs a secure connection. Tap the box and use the keyboard’s mic to dictate.');
    return;
  }
  if (iosPhone() && homeScreen()) { voiceFallback(IPHONE_HOME_VOICE); return; }
  if (!SR) {
    voiceFallback(location.protocol === 'file:'
      ? 'Voice needs the app opened from its web link (not a file). For now, tap the box and use the keyboard’s mic to dictate.'
      : 'Voice capture isn’t available in this browser. Tap the box and use the keyboard’s mic to dictate, then Apply.');
    return;
  }
  const ios = iosPhone();
  rec = new SR();
  rec.lang = 'en-GB';
  rec.continuous = false;
  rec.interimResults = !ios;
  rec.maxAlternatives = 1;
  let started = false, voiceError = '';
  rec.onstart = () => { started = true; listening = true; sheet.classList.add('listening'); micBtn.classList.add('listening'); setStatus('Listening…'); };
  rec.onresult = ev => {
    let interim = ''; finalText = '';
    for (let i = 0; i < ev.results.length; i++) { const r = ev.results[i]; if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript; }
    vInput.value = (finalText + ' ' + interim).trim(); setStatus(finalText ? 'Got it' : 'Listening…');
  };
  rec.onerror = ev => {
    if (!ev || ev.error === 'aborted') return;
    const map = {
      'not-allowed': 'Microphone access is blocked. Allow it in Settings › Safari › Microphone, or type below.',
      'service-not-allowed': ios ? 'Voice isn’t allowed on this iPhone. Tap the box and use the keyboard mic.' : 'Voice isn’t allowed here. Tap the box and use the keyboard’s mic instead.',
      'no-speech': 'Didn’t hear anything. Tap the mic to try again.',
      'audio-capture': 'No microphone found.',
      network: 'Voice needs a connection on this device. Type below instead.'
    };
    voiceError = map[ev.error] || ('Voice stopped (' + ev.error + '). Type below instead.');
    voiceNote(voiceError, true);
    setStatus('Type or dictate');
  };
  rec.onend = () => {
    const was = listening, err = voiceError, heard = started;
    stopListening();
    const text = (finalText || vInput.value).trim();
    if (was && text && !err) { apply(text); return; }
    if (err || !heard) {
      if (!vNote.textContent) voiceNote(err || 'Voice didn’t start. Tap the box and use the keyboard mic.', true);
      setStatus('Type or dictate');
      try { vInput.focus({ preventScroll: true }); } catch (_) {}
      return;
    }
    setStatus('Tap the mic to talk, or type');
  };
  setStatus('Starting…');
  sheet.classList.add('listening');
  micBtn.classList.add('listening');
  try { rec.start(); }
  catch (_) { voiceFallback('Could not start the microphone. Type below instead.'); }
}
function apply(text) {
  const r = runCommand(text);
  if (r.ok) { setStatus('Done'); setTimeout(closeSheet, 250); }
  else { setStatus('Didn’t catch that — edit and Apply'); vInput.value = text; vNote.textContent = r.reason || 'Try phrases like the examples below.'; }
}
document.body.addEventListener('click', e => {
  const yes = e.target.closest('[data-act=gym-move-yes]');
  const no = e.target.closest('[data-act=gym-move-cancel]');
  if (!yes && !no) return;
  e.preventDefault();
  if (no) { gymMove = null; gymPreview = null; render(); return; }
  const day = yes.dataset.day || gymMove;
  const startNow = gymPreview === day;
  gymMove = null;
  if (startNow) { gymPreview = null; startSession(day); }
  else { gymPreview = day; render(); window.scrollTo({ top: 0 }); }
});
micBtn.addEventListener('click', () => {
  if (sheet.classList.contains('open')) {
    if (listening) { try { rec && rec.stop(); } catch (_) {} return; }
    startListening();
    return;
  }
  openSheet();
  startListening();
});
sheet.addEventListener('click', e => { if (e.target.hasAttribute('data-close')) closeSheet(); const h = e.target.closest('[data-hint]'); if (h) { stopListening(); vInput.value = h.dataset.hint; vInput.focus(); setStatus('Edit, then Apply'); } });
$('#voiceForm').addEventListener('submit', e => { e.preventDefault(); stopListening(); const t = vInput.value.trim(); if (t) apply(t); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (sheet.classList.contains('open')) closeSheet();
  if ($('#eyePop').classList.contains('open')) closeEye();
  if ($('#mkt') && !$('#mkt').hidden) closeMarket();
});

/* ================= Meal eye overlay ================= */
let eyeFrom = null, eyeDrag = null;
function eyeSteps(g, which) {
  const at = g.boxAt || [];
  return g.steps.filter((_, i) => which === 'box' ? at.includes(i) : !at.includes(i));
}
function openEye(id) {
  const meal = findMeal(U.mealsDate, id); if (!meal) return;
  const g = mealGuide(meal);
  const card = document.querySelector(`[data-meal="${id}"]`);
  const pop = $('#eyePop'), panel = $('#eyeCard');
  const cook = g ? eyeSteps(g, 'cook') : [];
  const boxes = g ? eyeSteps(g, 'box') : [];
  const keep = g && !(g.boxAt || []).length ? g.safety : [];
  panel.innerHTML = `<div class="eye-bar"><div class="card-kicker">Meal</div><button type="button" class="eye-x" data-eye-close>${I.x}<span>Close</span></button></div>
    <div class="eye-scroll" id="eyeScroll">
      ${g ? `<img class="meal-photo" src="${g.photo}" alt="${esc(g.alt)}">` : ''}
      <h2 id="eyeTitle">${esc(meal.name)}</h2>
      ${g ? `<p class="g-lead">${esc(g.why)} ${esc(g.batch)}</p>` : `<p class="g-lead">${esc(meal.items || 'No cook guide for this one.')}</p>`}
      ${g ? `<section class="g-block"><h3>Ingredients</h3>
        <div class="ing-table"><div class="ing-h"><span>Item</span><span>One portion</span><span>One cook</span></div>
        ${g.ings.map(([n, a, b]) => `<div class="ing-r"><span>${esc(n)}</span><span>${esc(a)}</span><span>${esc(b)}</span></div>`).join('')}</div></section>
        <section class="g-block"><h3>How to cook it</h3><ol class="g-steps">${cook.map(([t, d]) => `<li><b>${esc(t)}.</b> ${esc(d)}</li>`).join('') || '<li>Nothing to cook.</li>'}</ol></section>
        <section class="g-block"><h3>Boxes</h3><ol class="g-steps">${boxes.map(([t, d]) => `<li><b>${esc(t)}.</b> ${esc(d)}</li>`).join('') || keep.map(s => `<li>${esc(s)}</li>`).join('') || '<li>Nothing to box up.</li>'}</ol></section>
        ${g.safety && (g.boxAt || []).length ? `<div class="guide-safety"><b>Food safety</b><ul>${g.safety.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>` : ''}
        <p class="g-credit">Photo: ${esc(g.credit)} · ${esc(g.licence)}</p>` : ''}
    </div>`;
  const r = card ? card.getBoundingClientRect() : { top: 120, left: 16, width: 300, height: 88 };
  eyeFrom = r;
  pop.hidden = false;
  panel.style.transition = 'none';
  panel.style.transform = 'none';
  panel.style.top = r.top + 'px';
  panel.style.left = r.left + 'px';
  panel.style.width = r.width + 'px';
  panel.style.height = Math.max(72, Math.min(r.height, 140)) + 'px';
  panel.style.opacity = '0.55';
  pop.classList.add('open');
  const go = () => {
    const wide = Math.min(window.innerWidth - 24, 496);
    panel.style.transition = '';
    panel.style.top = '8vh';
    panel.style.left = ((window.innerWidth - wide) / 2) + 'px';
    panel.style.width = wide + 'px';
    panel.style.height = '80vh';
    panel.style.opacity = '1';
  };
  if (reduceMotion()) go();
  else requestAnimationFrame(() => requestAnimationFrame(go));
  const sc = $('#eyeScroll'); if (sc) sc.scrollTop = 0;
}
function closeEye() {
  const pop = $('#eyePop'), panel = $('#eyeCard');
  if (!pop || !pop.classList.contains('open')) return;
  const done = () => { pop.classList.remove('open'); pop.hidden = true; panel.style.transform = 'none'; };
  if (!eyeFrom || reduceMotion()) { done(); return; }
  panel.style.top = eyeFrom.top + 'px';
  panel.style.left = eyeFrom.left + 'px';
  panel.style.width = eyeFrom.width + 'px';
  panel.style.height = Math.max(72, Math.min(eyeFrom.height, 140)) + 'px';
  panel.style.opacity = '0';
  setTimeout(done, 320);
}
$('#eyePop').addEventListener('click', e => { if (e.target.hasAttribute('data-eye-close') || e.target.closest('[data-eye-close]')) closeEye(); });
$('#eyeCard').addEventListener('pointerdown', e => {
  if (e.target.closest('button, a, input, textarea')) return;
  eyeDrag = { y: e.clientY, pointer: e.pointerId };
});
$('#eyeCard').addEventListener('pointermove', e => {
  if (!eyeDrag || e.pointerId !== eyeDrag.pointer) return;
  const dy = Math.max(0, e.clientY - eyeDrag.y);
  $('#eyeCard').style.transform = `translateY(${dy}px)`;
});
$('#eyeCard').addEventListener('pointerup', e => {
  if (!eyeDrag || e.pointerId !== eyeDrag.pointer) return;
  const dy = e.clientY - eyeDrag.y;
  eyeDrag = null;
  if (dy > 90) closeEye();
  else $('#eyeCard').style.transform = '';
});
$('#eyeCard').addEventListener('pointercancel', () => { eyeDrag = null; const c = $('#eyeCard'); if (c) c.style.transform = ''; });

/* ================= Boot ================= */
bindChartScrub(views);
setTab('gym', true);
// Roll the day over if the app stays open past midnight
let bootDay = today();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { parkGym(); return; }
  wakeGym();
  if (today() !== bootDay) { if (U.mealsDate === bootDay) U.mealsDate = today(); if (U.gymDate === bootDay) U.gymDate = today(); bootDay = today(); render(); }
  else refreshHint();
  tick();
});
window.addEventListener('pagehide', parkGym);
function profileInitials(name) {
  if (name === 'Adnan') return 'Ad';
  if (name === 'Ali') return 'Al';
  if (name === 'Ismail') return 'Is';
  return String(name || '?').slice(0, 2);
}
function isTrainer() {
  const p = ACTIVE && STORE.profiles[ACTIVE];
  return !!(p && p.role === 'trainer');
}
function paintProfile() {
  const trainer = isTrainer();
  document.body.classList.toggle('is-trainer', trainer);
  const panel = $('#trainer');
  if (panel) panel.hidden = !trainer;
}
function showWho(opts) {
  const root = $('#who'); if (!root) return;
  $('#whoCards').innerHTML = ['adnan', 'ali'].map(id => {
    const p = STORE.profiles[id];
    return `<button type="button" class="who-card" data-profile="${id}"><span class="who-av">${profileInitials(p.name)}</span><span class="who-copy"><b>${esc(p.name)}</b></span></button>`;
  }).join('');
  const cancel = $('#whoCancel');
  if (cancel) cancel.hidden = !(opts && opts.cancel && STORE.picked);
  $('#signIn').hidden = true;
  document.body.classList.remove('gate-wait');
  root.hidden = false;
}
function chooseProfile(id) {
  const next = STORE.profiles[id]; if (!next) return;
  if (ACTIVE && ACTIVE !== id && STORE.profiles[ACTIVE] && STORE.profiles[ACTIVE].role === 'athlete') {
    STORE.profiles[ACTIVE].data = S;
    STORE.profiles[ACTIVE].theme = document.documentElement.getAttribute('data-theme') || 'dark';
    STORE.profiles[ACTIVE].updatedAt = new Date().toISOString();
  }
  stopRest();
  closeTrainerDetail();
  resetPhotos();
  STORE.picked = true;
  STORE.activeId = id;
  ACTIVE = id;
  applyTheme(next.theme || 'dark', false);
  $('#who').hidden = true;
  $('#signIn').hidden = true;
  document.body.classList.remove('gate-wait');
  if (next.role === 'trainer') {
    TRAINER_VISIT = false;
    persistStore();
    paintProfile();
    renderTrainer();
    return;
  }
  document.body.classList.remove('is-trainer');
  const panel = $('#trainer'); if (panel) panel.hidden = true;
  S = normalizeAthlete(next.data || {});
  if (id === 'ali') S = overlayAliProgramme(S);
  next.data = S;
  persistStore();
  paintProfile();
  U.mealsDate = today();
  U.gymDate = today();
  setTab('gym', true);
  paintStrength();
}
function askSwitch() {
  if (SYNC) showSignIn({ cancel: true });
  else showWho({ cancel: true });
}
var SYNC = null, SYNC_USER = null, syncing = false, syncTimer = null;
function setSyncStatus(text) {
  const note = $('#syncNote'); if (!note || !SYNC) return;
  note.hidden = !text;
  note.textContent = text || '';
}
function syncToken() { return localStorage.getItem('peakfit.sync.token') || ''; }
async function api(path, opts) {
  if (!SYNC) return null;
  const headers = { 'Content-Type': 'application/json' };
  const token = syncToken();
  if (token) headers.Authorization = 'Bearer ' + token;
  try {
    const res = await fetch(SYNC.workerUrl + path, { method: (opts && opts.method) || 'GET', headers, body: opts && opts.body ? JSON.stringify(opts.body) : undefined });
    const data = await res.json().catch(() => ({}));
    if (res.status === 409) return data;
    if (!res.ok) return { error: data.error || 'Request failed', status: res.status };
    return data;
  } catch (_) { return null; }
}
function showSignIn(opts) {
  const form = $('#signIn'); if (!form) return;
  $('#who').hidden = true;
  form.hidden = false;
  document.body.classList.remove('gate-wait');
  const out = $('#signOutBtn');
  if (out) out.hidden = true;
  const cancel = $('#signCancel');
  if (cancel) cancel.hidden = !(opts && opts.cancel && STORE.picked);
  const err = $('#signInErr'); if (err) err.textContent = '';
}
async function signIn(username, pin) {
  const err = $('#signInErr');
  if (err) err.textContent = '';
  const data = await api('/api/login', { method: 'POST', body: { username, pin } });
  if (!data || !data.token || !data.user) {
    if (err) err.textContent = (data && data.error) || 'Can’t reach the server. You can keep using the phone offline after you have signed in once.';
    return;
  }
  localStorage.setItem('peakfit.sync.token', data.token);
  await enterAccount(data.user);
}
async function enterAccount(user) {
  SYNC_USER = user;
  $('#signIn').hidden = true;
  setSyncStatus('Signed in');
  if (user.role === 'trainer') {
    if (ACTIVE && STORE.profiles[ACTIVE] && STORE.profiles[ACTIVE].role === 'athlete') {
      STORE.profiles[ACTIVE].data = S;
      STORE.profiles[ACTIVE].theme = document.documentElement.getAttribute('data-theme') || 'dark';
    }
    STORE.picked = true;
    STORE.activeId = 'ismail';
    ACTIVE = 'ismail';
    if (STORE.profiles.ismail) STORE.profiles.ismail.theme = document.documentElement.getAttribute('data-theme') || STORE.profiles.ismail.theme || 'dark';
    persistStore();
    applyTheme((STORE.profiles.ismail && STORE.profiles.ismail.theme) || 'dark', false);
    $('#who').hidden = true;
    document.body.classList.remove('gate-wait');
    paintProfile();
    renderTrainer();
    return;
  }
  const localId = user.id === 'adam' ? 'ali' : user.id;
  if (STORE.profiles[localId] && !STORE.profiles[localId].hidden) chooseProfile(localId);
  await reconcile();
  await syncAthletePhotos();
}
async function reconcile() {
  if (!SYNC || !SYNC_USER || SYNC_USER.role !== 'athlete' || !ACTIVE) return;
  if (!navigator.onLine) { setSyncStatus('Offline. Saved on this phone'); return; }
  setSyncStatus('Syncing…');
  const remote = await api('/api/state');
  if (!remote || remote.error) { setSyncStatus('Offline. Saved on this phone'); return; }
  const local = STORE.profiles[ACTIVE];
  if (!remote.state) { await pushState(0, true); await syncAthletePhotos(); return; }
  const localAt = Date.parse(local.updatedAt || 0) || 0;
  const remoteAt = Date.parse(remote.state.updatedAt || 0) || 0;
  if (remoteAt > localAt) { applyRemote(remote.state); setSyncStatus('Synced'); await syncAthletePhotos(); return; }
  await pushState(remote.state.rev, true);
  await syncAthletePhotos();
}
function applyRemote(state) {
  syncing = true;
  S = normalizeAthlete(state.data || {});
  const p = STORE.profiles[ACTIVE];
  p.data = S;
  p.updatedAt = state.updatedAt || p.updatedAt;
  p.syncRev = state.rev || 0;
  if (state.theme) { p.theme = state.theme; applyTheme(state.theme, false); }
  persistStore();
  render();
  paintStrength();
  syncing = false;
}
async function pushState(baseRev, retry) {
  if (!SYNC || !ACTIVE || !STORE.profiles[ACTIVE] || STORE.profiles[ACTIVE].role !== 'athlete') return;
  if (!navigator.onLine) { setSyncStatus('Offline. Saved on this phone'); return; }
  const local = STORE.profiles[ACTIVE];
  const res = await api('/api/state', { method: 'PUT', body: { baseRev, updatedAt: local.updatedAt, localDate: today(), theme: local.theme || 'dark', data: local.data } });
  if (!res || (res.error && !res.conflict)) { setSyncStatus('Offline. Saved on this phone'); return; }
  if (res.conflict && res.state) {
    const remoteAt = Date.parse(res.state.updatedAt || 0) || 0;
    const localAt = Date.parse(local.updatedAt || 0) || 0;
    if (retry && localAt > remoteAt) { await pushState(res.state.rev, false); return; }
    applyRemote(res.state);
    setSyncStatus('Synced');
    return;
  }
  if (res.error) { setSyncStatus(res.error); return; }
  if (res.rev) local.syncRev = res.rev;
  persistStore();
  setSyncStatus('Synced');
}
function scheduleSync() {
  if (!SYNC || !SYNC_USER || SYNC_USER.role !== 'athlete' || syncing) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => { const rev = (STORE.profiles[ACTIVE] && STORE.profiles[ACTIVE].syncRev) || 0; pushState(rev, true); }, 1200);
}
function dayTitle(day) { return DAYNAME[day] || day || 'Workout'; }
function prettyDate(iso) {
  const s = String(iso || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? shortDate(s) : '';
}
function mealsDone(days, date) {
  const meals = days && days[date] && Array.isArray(days[date].meals) ? days[date].meals : [];
  return meals.length > 0 && meals.every(m => m && m.done);
}
function workoutList(workouts) {
  if (!workouts || typeof workouts !== 'object') return [];
  const out = [];
  Object.keys(workouts).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse().forEach(date => {
    const w = workouts[date];
    if (!w || !Array.isArray(w.exercises)) return;
    let sets = 0, volume = 0;
    w.exercises.forEach(ex => (ex.sets || []).forEach(s => {
      if (!s || (!s.done && !(num(s.weight) > 0))) return;
      sets++;
      volume += (num(s.reps) || 0) * (num(s.weight) || 0);
    }));
    if (sets || w.end) out.push({ date, day: w.day || '', sets, volume: Math.round(volume) });
  });
  return out.slice(0, 4);
}
function summarizeAthlete(raw) {
  const data = normalizeAthlete(raw || {});
  const date = today();
  const dayMeals = (data.days[date] && data.days[date].meals) || [];
  let streak = 0, cursor = mealsDone(data.days, date) ? date : addDays(date, -1);
  while (cursor && mealsDone(data.days, cursor) && streak < 60) { streak++; cursor = addDays(cursor, -1); }
  const workouts = workoutList(data.workouts);
  const bw = sortByDate(data.bodyweight || []);
  const last = bw.length ? bw[bw.length - 1] : null;
  const anyMeal = Object.keys(data.days || {}).some(d => ((data.days[d] && data.days[d].meals) || []).some(m => m && m.done));
  const book = strengthBook(data, '');
  return {
    streak,
    meals: { done: dayMeals.filter(m => m && m.done).length, total: dayMeals.length },
    workouts, bodyweight: last && num(last.value) > 0 ? { value: last.value, date: last.date } : null,
    book,
    logged: book.points.length > 0 || anyMeal || workouts.length > 0 || !!(last && num(last.value) > 0),
  };
}
function localAdnan() {
  return localAthlete('adnan');
}
function localAthlete(id) {
  const p = STORE.profiles[id];
  if (!p || !p.data) return null;
  const name = id === 'ali' ? 'Ali' : (p.name || 'Adnan');
  return Object.assign({ id, name, data: p.data }, summarizeAthlete(p.data));
}
function trainerLb() { return TRAINER_WHO === 'ali'; }
function trainerBody(kg) {
  if (!(num(kg) > 0)) return '—';
  return trainerLb() ? fmt(bodyLb(kg), 1) + ' lb' : fmt(num(kg)) + ' kg';
}
function trainerUnit() { return trainerLb() ? 'lb' : 'kg'; }
let TRAINER_WHO = 'adnan';
let TRAINER_PHOTOS = [];
function rosterLogged(a) {
  if (!a) return false;
  const meals = a.meals || {};
  return !!(a.streak || meals.done || (a.workouts && a.workouts.length) || a.bodyweight || (a.lastWorkout && a.lastWorkout.sets) || (a.book && a.book.points && a.book.points.length) || (a.strength && a.strength.points && a.strength.points.length));
}
let TRAINER_DATA = null;
let TRAINER_SYNCED = { adnan: null, ali: null };
let TRAINER_VISIT = false;
let TRAINER_NEWS = { workouts: [], prs: [] };
function toneClass(kind, value) {
  if (value == null) return 'mid';
  if (kind === 'wo') return value >= 3 ? 'good' : value >= 2 ? 'mid' : 'bad';
  if (kind === 'meals') return value >= 85 ? 'good' : value >= 60 ? 'mid' : 'bad';
  if (kind === 'pr') return value > 0 ? 'good' : 'mid';
  return value > 0.05 ? 'good' : value < -0.05 ? 'bad' : 'mid';
}
function weekSlice(data, monday) {
  const end = addDays(monday, 6), inWeek = d => d >= monday && d <= end;
  const workouts = Object.keys((data && data.workouts) || {}).filter(d => inWeek(d) && loggedWorkout(data.workouts[d]) && data.workouts[d].day !== 'rest');
  const kept = ((data && data.saved) || []).filter(w => w && inWeek(w.date) && loggedWorkout(w) && w.day !== 'rest');
  let prs = 0;
  workouts.forEach(d => { prs += ((data.workouts[d].prs) || []).length; });
  kept.forEach(w => { prs += (w.prs || []).length; });
  let done = 0, total = 0;
  Object.keys((data && data.days) || {}).forEach(d => {
    if (!inWeek(d)) return;
    const meals = (data.days[d] && data.days[d].meals) || [];
    if (!meals.length) return;
    total += meals.length;
    done += meals.filter(m => m && m.done).length;
  });
  return { workouts: workouts.length + kept.length, mealsPct: total ? Math.round(100 * done / total) : null, prs };
}
function avgEnding(list, end) {
  const start = addDays(end, -6);
  const rows = (list || []).filter(b => b && b.date >= start && b.date <= end && num(b.value) > 0);
  if (!rows.length) return null;
  return rows.reduce((a, b) => a + num(b.value), 0) / rows.length;
}
function scoreOn(data, date) {
  const pts = strengthBook(data, '').points.filter(p => p.date <= date);
  return pts.length ? pts[pts.length - 1].value : null;
}
function weekCompare(data) {
  const src = data || {};
  const thisMon = weekMonday(today()), lastMon = addDays(thisMon, -7);
  const cur = weekSlice(src, thisMon), prev = weekSlice(src, lastMon);
  const nowS = scoreOn(src, today()), thenS = scoreOn(src, addDays(lastMon, 6));
  const bwNow = avgEnding(src.bodyweight, today()), bwThen = avgEnding(src.bodyweight, addDays(today(), -7));
  return {
    wo: cur.workouts, woPrev: prev.workouts,
    meals: cur.mealsPct,
    score: nowS != null && thenS != null ? nowS - thenS : null,
    bw: bwNow != null && bwThen != null ? bwNow - bwThen : null,
    prs: cur.prs,
  };
}
function weekBlock(data) {
  const w = weekCompare(data);
  const row = (label, text, kind, value) => `<span class="wk-row"><span>${label}</span><b class="${toneClass(kind, value)}">${text}</b></span>`;
  const scoreTxt = w.score == null ? '—' : (w.score > 0 ? '+' : w.score < 0 ? '−' : '') + fmt(Math.abs(w.score), 0);
  const bwTxt = w.bw == null ? '—' : (w.bw > 0 ? '+' : w.bw < 0 ? '−' : '') + (trainerLb() ? fmt(bodyLb(Math.abs(w.bw)), 1) : fmt(Math.abs(w.bw), 1)) + ' ' + trainerUnit();
  return `<span class="wk"><span class="wk-h">This week vs last week</span>
    ${row('Workouts', w.wo + '/3', 'wo', w.wo)}
    ${row('Meals ticked', w.meals == null ? '—' : w.meals + '%', 'meals', w.meals)}
    ${row('Strength score', scoreTxt, 'score', w.score)}
    ${row('Weight avg', bwTxt, 'bw', w.bw)}
    ${row('PRs', String(w.prs), 'pr', w.prs)}
  </span>`;
}
function newsSince(data, seen) {
  const empty = { workouts: [], prs: [] };
  if (!seen || !data) return empty;
  const t = Date.parse(seen);
  if (!t) return empty;
  const workouts = [], prs = [];
  Object.keys(data.workouts || {}).forEach(date => {
    const w = data.workouts[date];
    if (!w || !loggedWorkout(w)) return;
    const when = num(w.end) > 1e11 ? num(w.end) : Date.parse(date + 'T12:00:00');
    if (!(when > t)) return;
    workouts.push({ date, day: w.day || '' });
    (w.prs || []).forEach(p => prs.push(Object.assign({ date }, p)));
  });
  return { workouts, prs };
}
function noteTrainerVisit(data) {
  if (TRAINER_VISIT) return;
  TRAINER_NEWS = newsSince(data, localStorage.getItem('peakfit.trainer.seen') || '');
  localStorage.setItem('peakfit.trainer.seen', new Date().toISOString());
  TRAINER_VISIT = true;
}
function newsLine() {
  const n = TRAINER_NEWS || { workouts: [], prs: [] };
  if (!n.workouts.length && !n.prs.length) return '';
  const bits = [];
  if (n.workouts.length) bits.push(n.workouts.length + (n.workouts.length === 1 ? ' workout' : ' workouts'));
  if (n.prs.length) bits.push(n.prs.length + (n.prs.length === 1 ? ' PR' : ' PRs'));
  return `<p class="news-line">New since you last checked: ${esc(bits.join(', '))}</p>`;
}
function newsDetail() {
  const n = TRAINER_NEWS || { workouts: [], prs: [] };
  if (!n.workouts.length && !n.prs.length) return '';
  const rows = n.workouts.map(w => `<li><b>${esc(prettyDate(w.date) || w.date)}</b> · ${esc(dayTitle(w.day))}</li>`).join('')
    + n.prs.map(p => `<li><b>PR</b> · ${esc(p.name)} · ${esc(prettyDate(p.date) || '')}</li>`).join('');
  return `<section class="td-new"><h2>New since you last checked</h2><ul class="td-sets">${rows}</ul></section>`;
}
function trainerCard(a) {
  const meals = a.meals || {};
  const mealLine = meals.total ? meals.done + ' of ' + meals.total + ' meals ticked today' : 'No meals ticked today';
  const list = (a.workouts && a.workouts.length) ? a.workouts : (a.lastWorkout ? [a.lastWorkout] : []);
  const latest = list[0];
  const setsLabel = n => n === 1 ? '1 set' : (n || 0) + ' sets';
  const latestLine = latest
    ? (prettyDate(latest.date) || latest.date || '') + ' · ' + dayTitle(latest.day) + ' · ' + setsLabel(latest.sets || 0) + ' · ' + fmtInt(trainerLb() ? (latest.volume || 0) * LB_PER_KG : (latest.volume || 0)) + ' ' + trainerUnit()
    : 'No workouts saved';
  const book = a.book || a.strength || { points: [], lifts: [], change: null };
  const ready = book.points && book.points.length >= 2;
  const n = ready ? fmt(book.points[book.points.length - 1].value, 0) : '—';
  const pct = ready && book.change ? book.change.pct : null;
  const chg = !ready ? 'Two sessions to start' : pct == null ? 'Flat' : chgText(pct);
  const cls = pct == null ? '' : pct >= 0 ? 'up' : 'down';
  return `<button type="button" class="trainer-card trainer-open" data-open-detail="${esc(a.id || 'adnan')}">
    <span class="trainer-name">${esc(a.name || 'Adnan')}</span>
    ${weekBlock(a.data || TRAINER_DATA)}
    <span class="trainer-tick"><span class="trainer-tick-copy"><span class="tick-k">Strength score</span><span class="tick-row"><b>${n}</b><span class="tick-chg ${cls}">${chg}</span></span></span>${ready ? sparkSVG(book.points.slice(-12)) : ''}</span>
    <span class="trainer-line">${a.streak ? a.streak + ' day streak' : 'No streak yet'}</span>
    <span class="trainer-line">${mealLine}</span>
    <span class="trainer-line">${esc(latestLine)}</span>
    <span class="trainer-more">Open progress</span>
  </button>`;
}
function paintLocalRoster() {
  const note = $('#trainerNote'), box = $('#trainerRoster');
  if (!box) return;
  TRAINER_SYNCED = { adnan: null, ali: null };
  const adnan = localAthlete('adnan');
  TRAINER_DATA = adnan && adnan.data ? adnan.data : null;
  if (TRAINER_DATA) noteTrainerVisit(TRAINER_DATA);
  if (note) note.hidden = true;
  box.innerHTML = '';
  TRAINER_WHO = 'adnan';
  openTrainerDetail('adnan');
}
let TD = { range: '3M', key: 'total', book: null };
function closeTrainerDetail() {
  const el = $('#trainerDetail');
  if (el) el.hidden = true;
}
function loggedSetLines(sets) {
  return (sets || []).filter(s => s && (s.done || num(s.weight) > 0 || num(s.reps) > 0)).map(s => {
    const w = num(s.weight), r = num(s.reps);
    const wTxt = w % 1 ? fmt(w, 1) : String(Math.round(w));
    const rTxt = r % 1 ? fmt(r, 1) : String(Math.round(r));
    const lb = Math.round(w * LB_PER_KG * 2) / 2;
    const shown = trainerLb() && w > 0 ? (lb % 1 ? fmt(lb, 1) : String(Math.round(lb))) : wTxt;
    if (w > 0 && r > 0) return shown + ' ' + trainerUnit() + ' × ' + rTxt;
    if (w > 0) return shown + ' ' + trainerUnit();
    if (r > 0) return rTxt + ' reps';
    return 'Ticked';
  });
}
let TV = { tab: 'weight', mealDay: '', plan: 'push', pose: 'front', left: '', right: '', weeks: [], allWeeks: false, allDays: false };
function trainerKg(kg) { return fmt(num(kg), 1) + ' kg'; }
function trainerWeighIns(data) {
  return sortByDate(((data && data.bodyweight) || []).filter(b => b && b.date && num(b.value) > 0));
}
function trainerWeightWeeks(data) {
  const map = new Map();
  trainerWeighIns(data).forEach(b => {
    const mon = weekMonday(b.date);
    if (!map.has(mon)) map.set(mon, []);
    map.get(mon).push(b);
  });
  return Array.from(map.keys()).sort().reverse().map(mon => {
    const rows = map.get(mon);
    const avg = rows.reduce((sum, b) => sum + num(b.value), 0) / rows.length;
    return { mon, avg, n: rows.length };
  });
}
function trainerMealTicks(data, date) {
  const saved = data && data.days && data.days[date] && Array.isArray(data.days[date].meals) ? data.days[date].meals : [];
  if (saved.length) return saved.filter(m => m && m.name).map(m => ({ name: m.name, items: m.items || '', done: !!m.done }));
  return planForDate(date).map(m => ({ name: m.name, items: m.items, done: false }));
}
function trainerMealPlanHTML(data) {
  if (!TV.mealDay) TV.mealDay = weekdayOf(today());
  const startDay = weekMonday(today());
  const pills = WEEK_ORDER.map((day, i) => `<button type="button" class="${day === TV.mealDay ? 'on' : ''}" data-td-meal="${day}"><span>${'MTWTFSS'[i]}</span><i>${parseISO(addDays(startDay, i)).getDate()}</i></button>`).join('');
  const meals = (WEEK_PLAN[TV.mealDay] || []).map(m => `<article class="td-block"><h3>${esc(m.name)}</h3><p class="td-meal-items">${esc(m.items)}</p></article>`).join('');
  const todayTicks = trainerMealTicks(data, today());
  const todayDone = todayTicks.filter(m => m.done).length;
  const start = weekMonday(today());
  const weekRows = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(start, i);
    if (date > today()) break;
    const ticks = trainerMealTicks(data, date);
    weekRows.push(`<li><b>${esc(shortDate(date))}</b> ${ticks.filter(m => m.done).length} of ${ticks.length} ticked</li>`);
  }
  return `<section class="td-sec" id="tdMeals"><h2>Meals</h2>
    <div class="hv-days">${pills}</div>
    ${meals}
    <h3 class="td-sub">Ticked today</h3>
    <p class="td-line">${todayDone} of ${todayTicks.length} ticked</p>
    <ul class="td-meals">${todayTicks.map(m => `<li class="${m.done ? 'on' : ''}">${esc(m.name)}</li>`).join('')}</ul>
    <h3 class="td-sub">Ticked this week</h3>
    <ul class="td-bw">${weekRows.join('')}</ul>
  </section>`;
}
function trainerPlansHTML(data) {
  const templates = (data && data.gym && data.gym.templates) || SEED_TEMPLATES();
  const pills = ['push', 'pull', 'legs'].map(day => `<button type="button" class="td-pill${TV.plan === day ? ' on' : ''}" data-td-plan="${day}">${DAYNAME[day]}</button>`).join('');
  const rows = (templates[TV.plan] || []).map(t => {
    const lib = (t.key && LIB[t.key]) || null;
    const sets = num(t.sets) || (lib && lib.sets) || 0;
    const reps = (lib && lib.repText) || t.reps || '';
    const rest = restLabel(num(t.rest) || (lib && lib.rest) || 180);
    const restTxt = /rest/i.test(rest) ? rest : rest + ' rest';
    return `<li><b>${esc(t.name)}</b><span>${esc(sets + ' × ' + reps + ' · ' + restTxt)}</span></li>`;
  }).join('');
  return `<section class="td-sec" id="tdPlans"><h2>Workout plans</h2><div class="td-pills">${pills}</div><ul class="td-plan">${rows}</ul></section>`;
}
function trainerLoggedHTML(data) {
  const workouts = (data && data.workouts) || {};
  const sessions = Object.keys(workouts).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse().map(date => {
    const w = workouts[date];
    if (!w || !Array.isArray(w.exercises)) return '';
    const blocks = w.exercises.filter(ex => ex && ex.kind !== 'warmup' && ex.kind !== 'down').map(ex => {
      const lines = loggedSetLines(ex.sets);
      if (!lines.length) return '';
      return `<p class="td-ex">${esc(ex.name)}</p><ul class="td-sets">${lines.map(line => `<li>${esc(line)}</li>`).join('')}</ul>`;
    }).join('');
    if (!blocks) return '';
    const title = (prettyDate(date) || date) + (w.day && DAYNAME[w.day] ? ' · ' + DAYNAME[w.day] : '');
    return `<article class="td-block"><h3>${esc(title)}</h3>${blocks}</article>`;
  }).join('');
  const prs = [];
  Object.keys(workouts).sort().reverse().forEach(date => {
    ((workouts[date] && workouts[date].prs) || []).forEach(p => prs.push({ date, name: p.name, weight: p.weight, reps: p.reps }));
  });
  ((data && data.saved) || []).forEach(w => (w.prs || []).forEach(p => prs.push({ date: w.date, name: p.name, weight: p.weight, reps: p.reps })));
  const prHTML = prs.length ? `<ul class="td-bw">${prs.map(p => `<li><b>${esc(p.name)}</b> ${esc(fmt(num(p.weight), num(p.weight) % 1 ? 1 : 0))} kg × ${esc(String(num(p.reps)))} · ${esc(shortDate(p.date))}</li>`).join('')}</ul>` : '<p class="td-empty">No PRs saved</p>';
  return `<section class="td-sec"><h2>Logged workouts</h2>${sessions || '<p class="td-empty">No workouts saved</p>'}</section>
    <section class="td-sec"><h2>PRs</h2>${prHTML}</section>`;
}
function trainerWeightHTML(data) {
  const rows = trainerWeighIns(data);
  const last = rows[rows.length - 1];
  const weeks = trainerWeightWeeks(data);
  const shownWeeks = TV.allWeeks ? weeks : weeks.slice(0, 4);
  const days = rows.slice().reverse();
  const shownDays = TV.allDays ? days : days.slice(0, 7);
  const weekHTML = shownWeeks.length ? shownWeeks.map(w => `<li><b>${esc(shortDate(w.mon))}</b> ${trainerKg(w.avg)} avg · ${w.n} weigh-in${w.n === 1 ? '' : 's'}</li>`).join('') : '';
  const dayHTML = shownDays.length ? shownDays.map(b => `<li><b>${esc(shortDate(b.date))}</b> ${trainerKg(b.value)}</li>`).join('') : '';
  return `<section class="td-sec" id="tdWeight"><h2>Weight</h2>
    <p class="td-line">${last ? 'Latest weigh-in · ' + esc(shortDate(last.date)) : 'No weigh-ins'}</p>
    <h3 class="td-sub">Weekly averages</h3>
    ${weekHTML ? `<ul class="td-bw${TV.allWeeks ? ' td-scroll' : ''}">${weekHTML}</ul>` : '<p class="td-empty">No weekly averages yet</p>'}
    ${weeks.length > 4 ? `<button type="button" class="td-more" data-td-more="weeks">${TV.allWeeks ? 'Show fewer weeks' : 'Show all weeks'}</button>` : ''}
    <h3 class="td-sub">Daily weigh-ins</h3>
    ${dayHTML ? `<ul class="td-bw${TV.allDays ? ' td-scroll' : ''}">${dayHTML}</ul>` : '<p class="td-empty">No weigh-ins</p>'}
    ${days.length > 7 ? `<button type="button" class="td-more" data-td-more="days">${TV.allDays ? 'Show fewer days' : 'Show all days'}</button>` : ''}
  </section>`;
}
function trainerBodyFatHTML(data) {
  const rows = bodyFatReadings(data && data.bodyFat);
  const last = rows[rows.length - 1];
  const prev = rows.length > 1 ? rows[rows.length - 2] : null;
  const delta = last && prev ? Math.round((last.bf - prev.bf) * 10) / 10 : null;
  const deltaTxt = delta == null ? '' : ' · ' + (delta > 0 ? '+' : delta < 0 ? '−' : '') + Math.abs(delta).toFixed(1);
  const recent = rows.slice().reverse().slice(0, 4);
  const hist = recent.length ? `<ul class="td-bw">${recent.map(r => `<li><b>${esc(shortDate(r.date))}</b> ${fmt(num(r.bf), 1)}%</li>`).join('')}</ul>` : '';
  return `<section class="td-sec td-bf-card"><h2>Body fat</h2>${last ? `<p class="td-bf"><b>${fmt(num(last.bf), 1)}%</b> · ${esc(shortDate(last.date))}${esc(deltaTxt)}</p>${hist}` : '<p class="td-empty">No body fat readings</p>'}</section>`;
}
function trainerConsistencyHTML(data) {
  const start = weekMonday(today());
  const slice = weekSlice(data, start);
  const summary = summarizeAthlete(data);
  const days = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(start, i);
    const w = data && data.workouts && data.workouts[date];
    days.push({ date, on: !!(w && ((w.exercises || []).some(ex => (ex.sets || []).some(s => s && (s.done || num(s.weight) > 0))) || w.end)), label: 'MTWTFSS'[i] });
  }
  return `<section class="td-sec"><h2>This week</h2>
    <div class="hv-days">${days.map(d => `<button type="button" class="${d.on ? 'on' : ''}"><span>${d.label}</span><i>${parseISO(d.date).getDate()}</i></button>`).join('')}</div>
    <p class="td-line">${slice.workouts} workout${slice.workouts === 1 ? '' : 's'}</p>
    <p class="td-line">${slice.mealsPct == null ? 'No meals ticked this week' : slice.mealsPct + '% meals ticked'}</p>
    <p class="td-line">${summary.streak ? summary.streak + ' day streak' : 'No streak yet'}</p>
  </section>`;
}
function trainerData() {
  return normalizeAthlete(TRAINER_SYNCED.adnan || (localAthlete('adnan') || {}).data || TRAINER_DATA || {});
}
function paintTrainerStrip(data) {
  const rows = trainerWeighIns(data);
  const last = rows[rows.length - 1];
  const slice = weekSlice(data, weekMonday(today()));
  if ($('#tdStripW')) $('#tdStripW').textContent = last ? trainerKg(last.value) : '—';
  if ($('#tdStripWeek')) $('#tdStripWeek').textContent = slice.workouts + ' workouts · ' + (slice.mealsPct == null ? 'no meals' : slice.mealsPct + '% meals');
}
function paintTrainerTabs() {
  const tab = TV.tab || 'weight';
  $$('#tdTabs button').forEach(b => b.classList.toggle('on', b.dataset.tdTab === tab));
  if ($('#tdWeightPane')) $('#tdWeightPane').hidden = tab !== 'weight';
  if ($('#tdMealsPane')) $('#tdMealsPane').hidden = tab !== 'meals';
  if ($('#tdWorkoutsPane')) $('#tdWorkoutsPane').hidden = tab !== 'workouts';
  if ($('#tdPhotosPane')) $('#tdPhotosPane').hidden = tab !== 'photos';
}
function paintTrainerPanes(data) {
  paintTrainerStrip(data);
  paintTrainerTabs();
  if ($('#tdWeightLists')) $('#tdWeightLists').innerHTML = trainerWeightHTML(data) + trainerBodyFatHTML(data);
  if ($('#tdMealsPane')) $('#tdMealsPane').innerHTML = trainerMealPlanHTML(data);
  if ($('#tdWorkoutLists')) $('#tdWorkoutLists').innerHTML = trainerConsistencyHTML(data) + trainerPlansHTML(data) + trainerLoggedHTML(data);
}
function trainerHistory(data) {
  return trainerWeightHTML(data) + trainerConsistencyHTML(data) + trainerBodyFatHTML(data) + trainerMealPlanHTML(data) + trainerPlansHTML(data) + trainerLoggedHTML(data);
}
function trainerShot(week, pose) {
  if (!week || !week.shots) return null;
  if (week.shots[pose] && week.shots[pose].url) return week.shots[pose];
  const alias = (POSE_ALIAS[pose] || []).find(id => week.shots[id] && week.shots[id].url);
  return alias ? week.shots[alias] : null;
}
function trainerPhotoDates(pose) {
  return (TV.weeks || []).filter(w => trainerShot(w, pose)).map(w => w.week).sort();
}
function trainerCompareHTML() {
  const dates = trainerPhotoDates(TV.pose);
  if (!TV.left || !dates.includes(TV.left)) TV.left = dates[0] || '';
  if (!TV.right || !dates.includes(TV.right)) TV.right = dates[dates.length - 1] || '';
  const shot = date => trainerShot((TV.weeks || []).find(w => w.week === date), TV.pose);
  const left = shot(TV.left), right = shot(TV.right);
  const posePills = POSES.map(p => `<button type="button" class="td-pill${TV.pose === p.id ? ' on' : ''}" data-td-pose="${p.id}">${esc(p.line)}</button>`).join('');
  const options = side => dates.map(d => `<option value="${d}"${(side === 'left' ? TV.left : TV.right) === d ? ' selected' : ''}>${esc(shortDate(d))}</option>`).join('');
  const pane = (label, item, date) => `<figure>${item && item.url ? `<img src="${item.url}" alt="">` : '<div class="td-miss">No photo</div>'}<figcaption>${esc(label)} · ${esc(date ? shortDate(date) : '—')}</figcaption></figure>`;
  return `<section class="td-sec" id="tdPhotos"><h2>Progress photos</h2>
    <div class="td-pills">${posePills}</div>
    <div class="td-compare">${pane('First', left, TV.left)}${pane('Latest', right, TV.right)}</div>
    <div class="td-compare-nav">
      <button type="button" class="icon-btn" data-td-photo="left-prev" aria-label="Earlier left photo">${I.left}</button>
      <select class="field" data-td-photo-date="left">${options('left')}</select>
      <button type="button" class="icon-btn" data-td-photo="left-next" aria-label="Later left photo">${I.right}</button>
    </div>
    <div class="td-compare-nav">
      <button type="button" class="icon-btn" data-td-photo="right-prev" aria-label="Earlier right photo">${I.left}</button>
      <select class="field" data-td-photo-date="right">${options('right')}</select>
      <button type="button" class="icon-btn" data-td-photo="right-next" aria-label="Later right photo">${I.right}</button>
    </div>
  </section>`;
}
function shiftTrainerPhoto(side, dir) {
  const dates = trainerPhotoDates(TV.pose);
  const cur = side === 'left' ? TV.left : TV.right;
  const i = Math.max(0, dates.indexOf(cur));
  const next = dates[Math.min(dates.length - 1, Math.max(0, i + dir))] || '';
  if (side === 'left') TV.left = next; else TV.right = next;
  const host = $('#tdPhotos'); if (host) host.outerHTML = trainerCompareHTML();
}
function holdRow(key, name, sub, points, value, change, digits) {
  const pct = points.length >= 2 && change ? change.pct : null;
  const cls = pct == null ? '' : pct >= 0 ? 'up' : 'down';
  const pctTxt = pct == null ? (points.length ? 'New' : '—') : chgText(pct);
  return `<button type="button" class="td-hold${TD.key === key ? ' on' : ''}" data-td-lift="${esc(key)}"><span><b>${esc(name)}</b><span class="sub">${esc(sub)}</span></span>${points.length >= 2 ? sparkSVG(points.slice(-12)) : '<svg class="spark" viewBox="0 0 64 24"></svg>'}<span class="td-hold-n"><strong>${value ? fmt(value, digits) : '—'}</strong><span class="${cls}">${pctTxt}</span></span></button>`;
}
function paintTrainerHolds() {
  const book = TD.book; if (!book || !$('#tdHolds')) return;
  const pts = book.points || [];
  let html = holdRow('total', 'Strength score', 'Sum of the main lifts', pts, pts.length ? pts[pts.length - 1].value : 0, book.change, 0);
  (book.lifts || []).forEach(l => { if (l.points && l.points.length) html += holdRow(l.key, l.name, 'Estimated 1-rep max', l.points, l.value, l.change, 0); });
  if (book.body) {
    const pts = trainerLb() ? book.body.points.map(p => ({ date: p.date, value: bodyLb(p.value) })) : book.body.points;
    const val = trainerLb() ? bodyLb(book.body.value) : book.body.value;
    html += holdRow('body', 'Body weight', trainerUnit(), pts, val, book.body.change, 1);
  }
  $('#tdHolds').innerHTML = html;
}
function paintTrainerChart() {
  const book = TD.book; if (!book) return;
  const raw = seriesFor(TD.key, book);
  const all = TD.key === 'body' && trainerLb() ? raw.map(p => ({ date: p.date, value: bodyLb(p.value) })) : raw;
  const shown = rangePoints(all, TD.range, today());
  if ($('#tdK')) $('#tdK').textContent = TD.key === 'body' ? 'Current weight' : titleFor(TD.key, book);
  const last = all.length ? all[all.length - 1].value : null;
  if ($('#tdN')) $('#tdN').textContent = last == null ? '—' : fmt(last, TD.key === 'body' ? 1 : 0) + (TD.key === 'body' ? ' kg' : '');
  const chg = $('#tdChg');
  if (chg) {
    chg.className = 'td-chg';
    if (all.length < 2) chg.textContent = 'Two sessions to start';
    else if (shown.length < 2 || !(shown[0].value > 0)) chg.textContent = 'Not enough in this range';
    else {
      const pct = (shown[shown.length - 1].value - shown[0].value) / shown[0].value * 100;
      chg.textContent = chgText(pct) + '  ' + TD.range;
      chg.classList.add(pct >= 0 ? 'up' : 'down');
    }
  }
  if ($('#tdChart')) $('#tdChart').innerHTML = shown.length >= 2 ? chartSVG(shown, TD.key === 'total' ? '' : trainerUnit()) : `<p class="td-empty">${all.length < 2 ? 'Two sessions and this chart starts.' : 'Nothing in this range yet.'}</p>`;
  const back = $('#tdCurrent'); if (back) back.hidden = true;
  $$('#tdRanges button').forEach(b => b.classList.toggle('on', b.dataset.tdRange === TD.range));
  $$('#tdHolds .td-hold').forEach(b => b.classList.toggle('on', b.dataset.tdLift === TD.key));
}
function trainerPhotoHTML(weeks) {
  if (!weeks.length) return '<section class="td-sec" id="tdPhotos"><h2>Progress photos</h2><p class="td-empty">No progress photos on this phone</p></section>';
  const blocks = weeks.map(w => {
    const shots = Object.keys(w.shots || {}).map(slot => {
      const shot = w.shots[slot];
      const base = slot.split('::')[0];
      const pose = POSES.find(p => p.id === base) || OLD_POSES.find(p => p.id === base);
      const line = ((pose && pose.line) || base) + (shot && String(shot.id || '').startsWith('adam|') ? ' · earlier photo' : slot.includes('::') ? ' · kept photo' : '');
      return shot && shot.url ? `<figure><img src="${shot.url}" alt=""><figcaption>${esc(line)}</figcaption></figure>` : '';
    }).join('');
    return `<article class="td-block"><h3>${esc(prettyDate(w.week) || w.week)}</h3><div class="td-photos">${shots}</div></article>`;
  }).join('');
  const note = SYNC ? 'Synced from the athlete’s phone.' : 'On this phone only. Not uploaded.';
  return `<section class="td-sec" id="tdPhotos"><h2>Progress photos</h2><p class="td-empty">${note}</p>${blocks}</section>`;
}
async function trainerPhotoRows(profile) {
  if (SYNC && SYNC_USER && SYNC_USER.role === 'trainer' && navigator.onLine) {
    const remote = await pullTrainerPhotos(profile);
    if (remote) return remote;
  }
  return photoAll(profile);
}
async function paintTrainerPhotos(profile) {
  const host = $('#tdPhotos');
  if (!host) return;
  try {
    const rows = await trainerPhotoRows(profile);
    if (TRAINER_WHO !== profile) return;
    TRAINER_PHOTOS.forEach(url => URL.revokeObjectURL(url));
    const weeks = groupPhotos(rows).filter(w => weekCount(w) > 0);
    TRAINER_PHOTOS = [];
    weeks.forEach(w => Object.keys(w.shots || {}).forEach(slot => { if (w.shots[slot] && w.shots[slot].url) TRAINER_PHOTOS.push(w.shots[slot].url); }));
    TV.weeks = weeks;
    const dates = trainerPhotoDates(TV.pose);
    TV.left = dates[0] || '';
    TV.right = dates[dates.length - 1] || '';
    host.outerHTML = dates.length ? trainerCompareHTML() : '<section class="td-sec" id="tdPhotos"><h2>Progress photos</h2><p class="td-empty">No progress photos on this phone</p></section>';
    const shown = $('#tdPhotos');
    if (shown) $$('img', shown).forEach(img => {
      if (img.complete && !img.naturalWidth) markPhotoUnreadable(img);
      else img.addEventListener('error', () => markPhotoUnreadable(img), { once: true });
    });
  } catch (_) {
    host.outerHTML = '<section class="td-sec" id="tdPhotos"><h2>Progress photos</h2><p class="td-empty">Photos on this phone could not be opened</p></section>';
  }
}
function openTrainerDetail(id) {
  TRAINER_WHO = 'adnan';
  TV.tab = 'weight';
  TV.allWeeks = false;
  TV.allDays = false;
  TV.mealDay = weekdayOf(today());
  TV.plan = 'push';
  TV.pose = 'front';
  const person = localAthlete('adnan');
  const raw = TRAINER_SYNCED.adnan || (person && person.data) || TRAINER_DATA || {};
  const data = normalizeAthlete(raw);
  TD = { range: '3M', key: 'body', book: strengthBook(data, '') };
  const panel = $('#trainerDetail'); if (!panel) return;
  const kicker = panel.querySelector('.g-kicker');
  if (kicker) kicker.textContent = 'Adnan';
  const trainerPanel = $('#trainer'); if (trainerPanel) trainerPanel.hidden = true;
  panel.hidden = false;
  panel.scrollTop = 0;
  paintTrainerChart();
  paintTrainerHolds();
  paintTrainerPanes(data);
  const photos = $('#tdPhotos');
  if (photos) photos.outerHTML = '<section class="td-sec" id="tdPhotos"><h2>Progress photos</h2><p class="td-empty">Opening photos on this phone…</p></section>';
  paintTrainerPhotos(TRAINER_WHO);
}
function renderTrainer() {
  closeHv();
  closeTrainerDetail();
  const panel = $('#trainer'); if (!panel) return;
  document.body.classList.add('is-trainer');
  document.body.classList.remove('gate-wait');
  panel.hidden = false;
  $('#who').hidden = true;
  $('#signIn').hidden = true;
  if (SYNC && SYNC_USER && SYNC_USER.role === 'trainer' && navigator.onLine) { loadRoster(); return; }
  paintLocalRoster();
}
async function loadRoster() {
  const note = $('#trainerNote'), box = $('#trainerRoster');
  if (!box) return;
  if (!navigator.onLine) { paintLocalRoster(); return; }
  const data = await api('/api/roster');
  if (!data || !data.athletes) {
    if (note) { note.hidden = false; note.textContent = 'Can’t reach the server. Adnan’s progress fills in here once you are back online.'; }
    const person = localAdnan();
    TRAINER_DATA = person && person.data ? person.data : null;
    if (TRAINER_DATA) noteTrainerVisit(TRAINER_DATA);
    box.innerHTML = '';
    if (note) note.hidden = true;
    openTrainerDetail('adnan');
    return;
  }
  const athletes = data.athletes.filter(a => a && a.id === 'adnan').map(a => Object.assign({}, a, { id: 'adnan', name: a.name || 'Adnan', book: a.strength || null, logged: rosterLogged(a) }));
  TRAINER_SYNCED = { adnan: null, ali: null };
  const remote = athletes.find(a => a.id === 'adnan');
  if (remote) TRAINER_SYNCED.adnan = remote.data || null;
  const adnan = remote || localAthlete('adnan');
  TRAINER_DATA = adnan && adnan.data ? adnan.data : (localAthlete('adnan') || {}).data || null;
  if (TRAINER_DATA) noteTrainerVisit(TRAINER_DATA);
  if (note) note.hidden = true;
  box.innerHTML = '';
  TRAINER_WHO = 'adnan';
  openTrainerDetail('adnan');
}
function rememberOffline() {
  if (!STORE.picked || !ACTIVE || !STORE.profiles[ACTIVE]) return false;
  const p = STORE.profiles[ACTIVE];
  SYNC_USER = { id: p.id, username: p.id, name: p.name, role: p.role };
  setSyncStatus('Offline. Saved on this phone');
  if (p.role === 'trainer') renderTrainer();
  return true;
}
async function initSync() {
  let cfg = null;
  try {
    const res = await fetch('sync.json', { cache: 'no-store' });
    if (res.ok) cfg = await res.json();
  } catch (_) {}
  if (!cfg || !cfg.enabled || !cfg.workerUrl) {
    if (!STORE.picked) showWho();
    return;
  }
  SYNC = { workerUrl: String(cfg.workerUrl).replace(/\/$/, '') };
  window.addEventListener('online', () => {
    if (SYNC_USER && SYNC_USER.role === 'athlete') reconcile();
    if (SYNC_USER && SYNC_USER.role === 'trainer') loadRoster();
  });
  const token = syncToken();
  if (token && !navigator.onLine) {
    if (!rememberOffline() && !STORE.picked) showSignIn();
    return;
  }
  if (token && navigator.onLine) {
    const me = await api('/api/me');
    if (me && me.user) { await enterAccount(me.user); return; }
    if (me && me.status === 401) localStorage.removeItem('peakfit.sync.token');
    else if (rememberOffline()) return;
  }
  if (!STORE.picked) showSignIn();
}
$('#signInForm').addEventListener('submit', e => {
  e.preventDefault();
  const fd = new FormData(e.target);
  signIn(String(fd.get('username') || ''), String(fd.get('pin') || ''));
});
$('#signOutBtn').addEventListener('click', () => {
  const token = syncToken();
  localStorage.removeItem('peakfit.sync.token');
  SYNC_USER = null;
  if (token) api('/api/logout', { method: 'POST' });
  setSyncStatus('Not signed in');
  showSignIn({ cancel: true });
});
$('#who').addEventListener('click', e => { const b = e.target.closest('[data-profile]'); if (b) chooseProfile(b.dataset.profile); });
$('#whoTrainer').addEventListener('click', () => chooseProfile('ismail'));
$('#whoCancel').addEventListener('click', () => { $('#who').hidden = true; });
$('#signCancel').addEventListener('click', () => {
  $('#signIn').hidden = true;
  if (isTrainer()) renderTrainer();
});
$('#trainerSwitch').addEventListener('click', askSwitch);
if (STORE.picked) {
  applyTheme((STORE.profiles[ACTIVE] && STORE.profiles[ACTIVE].theme) || 'dark', false);
  paintProfile();
  if (isTrainer()) renderTrainer();
} else document.body.classList.add('gate-wait');
paintRest();
paintStrength();
bindChartScrub($('#mkt'));
$('#strengthBar').addEventListener('click', () => openMarket(strengthBook(S)));
$('#mktBack').addEventListener('click', closeMarket);
$('#mktRanges').addEventListener('click', e => { const b = e.target.closest('[data-range]'); if (!b) return; MKT.range = b.dataset.range; paintMarket(); });
$('#mktMore').addEventListener('click', e => { const b = e.target.closest('[data-lift]'); if (!b) return; MKT.key = b.dataset.lift; paintMarket(); });
$('#trainerRoster').addEventListener('click', e => { const card = e.target.closest('[data-open-detail]'); if (card) openTrainerDetail(card.dataset.openDetail); });
$('#trainerBack').addEventListener('click', closeTrainerDetail);
$('#trainerDetail').addEventListener('click', e => {
  const tab = e.target.closest('[data-td-tab]');
  if (tab) { TV.tab = tab.dataset.tdTab; paintTrainerTabs(); return; }
  const more = e.target.closest('[data-td-more]');
  if (more) {
    if (more.dataset.tdMore === 'weeks') TV.allWeeks = !TV.allWeeks;
    else TV.allDays = !TV.allDays;
    if ($('#tdWeightLists')) $('#tdWeightLists').innerHTML = trainerWeightHTML(trainerData()) + trainerBodyFatHTML(trainerData());
    return;
  }
  if (e.target.closest('[data-td-current]')) { clearTrainerPick(); return; }
  const range = e.target.closest('[data-td-range]');
  if (range) { TD.range = range.dataset.tdRange; paintTrainerChart(); return; }
  const lift = e.target.closest('[data-td-lift]');
  if (lift) { TD.key = lift.dataset.tdLift; paintTrainerChart(); return; }
  const meal = e.target.closest('[data-td-meal]');
  if (meal) {
    TV.mealDay = meal.dataset.tdMeal;
    const host = $('#tdMeals');
    const data = normalizeAthlete(TRAINER_SYNCED.adnan || (localAthlete('adnan') || {}).data || TRAINER_DATA || {});
    if (host) host.outerHTML = trainerMealPlanHTML(data);
    return;
  }
  const plan = e.target.closest('[data-td-plan]');
  if (plan) {
    TV.plan = plan.dataset.tdPlan;
    const host = $('#tdPlans');
    const data = normalizeAthlete(TRAINER_SYNCED.adnan || (localAthlete('adnan') || {}).data || TRAINER_DATA || {});
    if (host) host.outerHTML = trainerPlansHTML(data);
    return;
  }
  const pose = e.target.closest('[data-td-pose]');
  if (pose) {
    TV.pose = pose.dataset.tdPose;
    const dates = trainerPhotoDates(TV.pose);
    TV.left = dates[0] || '';
    TV.right = dates[dates.length - 1] || '';
    const host = $('#tdPhotos');
    if (host) host.outerHTML = trainerCompareHTML();
    return;
  }
  const step = e.target.closest('[data-td-photo]');
  if (step) {
    const dir = step.dataset.tdPhoto.endsWith('prev') ? -1 : 1;
    shiftTrainerPhoto(step.dataset.tdPhoto.startsWith('left') ? 'left' : 'right', dir);
  }
});
$('#trainerDetail').addEventListener('change', e => {
  const sel = e.target.closest('[data-td-photo-date]');
  if (!sel) return;
  if (sel.dataset.tdPhotoDate === 'left') TV.left = sel.value;
  else TV.right = sel.value;
  const host = $('#tdPhotos');
  if (host) host.outerHTML = trainerCompareHTML();
});
if ($('#trainerDetailSwitch')) $('#trainerDetailSwitch').addEventListener('click', askSwitch);
bindChartScrub($('#trainerDetail'));
$('#photos').addEventListener('click', e => {
  if (e.target.closest('[data-act=photos-save-library]')) {
    if (!photoPending) return;
    const sel = $('[data-photo-library-week]', $('#photos'));
    const week = (sel && sel.value) || weekSunday(today());
    const pending = photoPending;
    photoPending = null;
    PHOTO_UI.week = week;
    PHOTO_UI.mode = 'guide';
    PHOTO_UI.snapTop = true;
    savePhoto(week, pending.slot, pending.file);
    return;
  }
  if (e.target.closest('[data-act=photos-cancel-library]')) { photoPending = null; paintPhotos(); return; }
  if (e.target.closest('[data-act=photos-missed]')) { PHOTO_UI.pickMissed = true; paintPhotos(); return; }
  if (e.target.closest('[data-act=photos-missed-cancel]')) { PHOTO_UI.pickMissed = false; paintPhotos(); return; }
  if (e.target.closest('[data-act=photos-missed-open]')) {
    const sel = $('[data-photo-missed-week]', $('#photos'));
    const week = sel && sel.value;
    if (!week || !missedSundays().includes(week)) return;
    photoPending = null;
    PHOTO_UI.pickMissed = false;
    PHOTO_UI.mode = 'guide';
    PHOTO_UI.week = week;
    PHOTO_UI.snapTop = true;
    paintPhotos();
    return;
  }
  if (e.target.closest('[data-act=photos-back]')) {
    photoPending = null;
    if (PHOTO_UI.mode === 'compare' || PHOTO_UI.mode === 'guide' || PHOTO_UI.mode === 'show') { PHOTO_UI.mode = 'list'; PHOTO_UI.pickMissed = false; PHOTO_UI.adjust = null; PHOTO_UI.snapTop = true; paintPhotos(); }
    else closePhotos();
    return;
  }
  if (e.target.closest('[data-act=photos-current]')) { PHOTO_UI.week = weekSunday(today()); PHOTO_UI.mode = 'guide'; PHOTO_UI.snapTop = true; paintPhotos(); return; }
  if (e.target.closest('[data-act=photos-compare]')) {
    photoPending = null;
    const weeks = savedWeeks();
    PHOTO_UI.right = weeks.length ? weeks[0].week : null;
    PHOTO_UI.left = weeks.length > 1 ? weeks[1].week : PHOTO_UI.right;
    if (PHOTO_UI.mode === 'show') {
      const slides = weekSlides(weekBy(PHOTO_UI.week));
      const cur = slides[PHOTO_UI.slide || 0];
      if (cur && POSES.some(p => p.id === cur.id)) PHOTO_UI.pose = cur.id;
      else if (cur && cur.id === 'flex') PHOTO_UI.pose = 'bicep';
      else if (cur && cur.id === 'side') PHOTO_UI.pose = 'left';
    } else PHOTO_UI.pose = 'front';
    PHOTO_UI.split = 0.5;
    PHOTO_UI.mode = 'compare';
    PHOTO_UI.snapTop = true;
    paintPhotos();
    return;
  }
  if (e.target.closest('[data-act=photos-adjust]')) {
    PHOTO_UI.adjust = { boxes: {} };
    showAdjustChrome(true);
    return;
  }
  if (e.target.closest('[data-act=photos-adjust-cancel]')) {
    PHOTO_UI.adjust = null;
    showAdjustChrome(false);
    layoutFrames($('.wipe', $('#photos')));
    return;
  }
  if (e.target.closest('[data-act=photos-adjust-save]')) {
    const boxes = PHOTO_UI.adjust && PHOTO_UI.adjust.boxes;
    PHOTO_UI.adjust = null;
    const writes = boxes ? Object.keys(boxes).map(id => {
      const rec = boxes[id];
      const row = { id, iw: rec.iw, ih: rec.ih, box: { x: rec.box.x, y: rec.box.y, w: rec.box.w, h: rec.box.h }, source: 'manual', at: Date.now() };
      PHOTO_FRAMES.set(id, row);
      return framePut(row);
    }) : [];
    Promise.all(writes).then(() => { showAdjustChrome(false); layoutFrames($('.wipe', $('#photos'))); }).catch(() => showAdjustChrome(false));
    return;
  }
  if (e.target.closest('[data-act=photos-edit]')) {
    if (!isSunday(PHOTO_UI.week)) return;
    photoPending = null;
    PHOTO_UI.mode = 'guide';
    PHOTO_UI.snapTop = true;
    paintPhotos();
    return;
  }
  const dot = e.target.closest('[data-slide]');
  if (dot && PHOTO_UI.mode === 'show') { PHOTO_UI.slide = +dot.dataset.slide || 0; paintPhotos(); return; }
  const weekBtn = e.target.closest('[data-photo-week]');
  if (weekBtn) {
    photoPending = null;
    PHOTO_UI.week = weekBtn.dataset.photoWeek;
    PHOTO_UI.snapTop = true;
    if (weekCount(weekBy(PHOTO_UI.week)) > 0) { PHOTO_UI.mode = 'show'; PHOTO_UI.slide = 0; }
    else PHOTO_UI.mode = 'guide';
    paintPhotos();
    return;
  }
  const pose = e.target.closest('[data-photo-pose]');
  if (pose) { PHOTO_UI.pose = pose.dataset.photoPose; paintPhotos(); return; }
  const del = e.target.closest('[data-photo-del]');
  if (del) deletePhoto(PHOTO_UI.week, del.dataset.photoDel);
});
$('#photos').addEventListener('change', e => {
  const input = e.target.closest('input[type=file]');
  if (input && input.files && input.files[0]) {
    const file = input.files[0];
    const slot = input.dataset.photoSlot;
    const from = input.dataset.photoFrom;
    input.value = '';
    if (from === 'library') {
      const token = {};
      photoPending = { slot, file, hint: '', token };
      paintPhotos();
      photoDateHint(file).then(hint => {
        if (!photoPending || photoPending.token !== token) return;
        const sel = $('[data-photo-library-week]', $('#photos'));
        const chosen = sel && sel.value;
        photoPending.hint = hint;
        paintPhotos();
        const again = $('[data-photo-library-week]', $('#photos'));
        if (again && chosen) again.value = chosen;
      });
      return;
    }
    savePhoto(PHOTO_UI.week && isSunday(PHOTO_UI.week) ? PHOTO_UI.week : weekSunday(today()), slot, file);
    return;
  }
  const side = e.target.closest('[data-photo-side]');
  if (side) { PHOTO_UI[side.dataset.photoSide] = side.value; paintPhotos(); }
});
const APP_BUILD = 'peakfit-v72';
let UPDATE_REG = null;
let UPDATE_STATUS = "You're up to date";
let updateReloading = false;
function updateRowHTML(id) {
  return `<button type="button" class="update-row" data-act="check-update"><b>Check for updates</b><span id="${id}">${esc(APP_BUILD)} · ${esc(UPDATE_STATUS)}</span></button>`;
}
function paintUpdateStatus() {
  const text = APP_BUILD + ' · ' + UPDATE_STATUS;
  ['updateStateProgress', 'updateStateTrainer', 'updateStateTrainerDetail'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = text; });
  const banner = $('#updateBanner');
  if (banner) banner.hidden = UPDATE_STATUS !== 'Update available';
}
function offerUpdate() {
  UPDATE_STATUS = 'Update available';
  paintUpdateStatus();
}
function watchUpdates() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  const hadController = !!navigator.serviceWorker.controller;
  if (hadController) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (updateReloading) return;
      updateReloading = true;
      location.reload();
    });
  }
  const arm = reg => {
    UPDATE_REG = reg;
    const waiting = reg.waiting && navigator.serviceWorker.controller;
    if (waiting) offerUpdate();
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) offerUpdate();
      });
    });
  };
  const check = () => { if (UPDATE_REG) UPDATE_REG.update().catch(() => {}); };
  const start = () => navigator.serviceWorker.register('sw.js').then(reg => { arm(reg); check(); }).catch(() => {});
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  setInterval(check, 3 * 60 * 1000);
}
async function checkForUpdates() {
  if (!UPDATE_REG) { UPDATE_STATUS = "You're up to date"; paintUpdateStatus(); return; }
  UPDATE_STATUS = 'Checking…';
  paintUpdateStatus();
  try { await UPDATE_REG.update(); } catch (_) {}
  if (UPDATE_REG.waiting && navigator.serviceWorker.controller) offerUpdate();
  else { UPDATE_STATUS = "You're up to date"; paintUpdateStatus(); }
}
function applyUpdate() {
  const waiting = UPDATE_REG && UPDATE_REG.waiting;
  if (!waiting) return;
  waiting.postMessage({ type: 'SKIP_WAITING' });
}
watchUpdates();
document.addEventListener('click', e => {
  if (e.target.closest('#updateBanner')) applyUpdate();
  if (e.target.closest('[data-act=check-update]')) checkForUpdates();
});
initSync();

// Exposed for testing in the console
window.PEAK = { interpret: t => { const r = runCommand(t); return r; }, normalise, get data() { return S; },
  hints: at => computeHints(at ? new Date(at) : now()).map(h => h.id + ': ' + h.text),
  setClock: at => { CLOCK = at ? new Date(at).getTime() - Date.now() : 0; U.mealsDate = today(); U.gymDate = today(); bootDay = today(); render(); return now().toString(); },
  cycleDay, get rest() { return REST; }, restoreBackup: restoreBackupObject };
})();
