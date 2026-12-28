/**
 * PEAK Fitness sync. PIN-free sync for Adnan, Ali and Ismail.
 */

const USERS = [
  { id: 'adnan', name: 'Adnan', role: 'athlete' },
  { id: 'adam', name: 'Ali', role: 'athlete' },
  { id: 'ismail', name: 'Ismail', role: 'trainer' },
];
const SESSION_DAYS = 30;
const PBKDF2_ITERS = 100000;
const MAX_BODY = 900000;

export default {
  async fetch(request, env) {
    const origin = allowOrigin(request, env);
    if (origin === false) return json({ error: 'This site is not allowed to sync.' }, 403, request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    const url = new URL(request.url);
    try {
      if (url.pathname === '/api/health' && request.method === 'GET') return json({ ok: true }, 200, request, env);
      if (url.pathname === '/api/login' && request.method === 'POST') return login(request, env);
      if (url.pathname === '/api/steps' && request.method === 'POST') return handleSteps(request, env, url);
      const user = await userFromRequest(request, env);
      if (!user) return json({ error: 'Sign in again.' }, 401, request, env);
      if (url.pathname === '/api/me' && request.method === 'GET') return json({ user: publicUser(user) }, 200, request, env);
      if (url.pathname === '/api/logout' && request.method === 'POST') return logout(request, env);
      if (url.pathname === '/api/state' && request.method === 'GET') return getState(user, env, request);
      if (url.pathname === '/api/state' && request.method === 'PUT') return putState(user, request, env);
      if (url.pathname === '/api/roster' && request.method === 'GET') return roster(user, env, request);
      if (url.pathname === '/api/compete' && request.method === 'GET') return compete(user, env, request);
      if (url.pathname === '/api/photos' && request.method === 'GET') return listPhotos(user, url, env, request);
      if (url.pathname === '/api/photos/file' && request.method === 'GET') return getPhoto(user, url, env, request);
      if (url.pathname === '/api/photos' && request.method === 'PUT') return putPhoto(user, request, env);
      if (url.pathname === '/api/photos' && request.method === 'DELETE') return deletePhoto(user, url, env, request);
      return json({ error: 'Not found.' }, 404, request, env);
    } catch (err) {
      console.error(err);
      return json({ error: 'Something went wrong.' }, 500, request, env);
    }
  },
};

function allowOrigin(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return true;
  const list = String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  return list.includes(origin) ? origin : false;
}

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin');
  const allowed = allowOrigin(request, env);
  const headers = {
    'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
  if (origin && allowed && allowed !== true) headers['Access-Control-Allow-Origin'] = origin;
  else if (!origin) headers['Access-Control-Allow-Origin'] = '*';
  return headers;
}

function json(body, status, request, env) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders(request, env) },
  });
}

function publicUser(user) {
  return { id: user.id, username: user.username, name: user.name, role: user.role };
}

async function ensureUsers(env) {
  for (const spec of USERS) {
    const existing = await env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(spec.id).first();
    if (existing) {
      await env.DB.prepare('UPDATE users SET name = ? WHERE id = ?').bind(spec.name, spec.id).run();
      continue;
    }
    await env.DB.prepare('INSERT INTO users (id, username, name, role, pin_hash, pin_salt, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(spec.id, spec.id, spec.name, spec.role, 'pinless', 'pinless', new Date().toISOString()).run();
  }
}

async function login(request, env) {
  await ensureUsers(env);
  const body = await readJson(request);
  const typed = String(body.username || '').trim().toLowerCase();
  const username = typed === 'ali' ? 'adam' : typed;
  if (!username) return json({ error: 'Enter your name.' }, 400, request, env);
  const user = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(username).first();
  if (!user) return json({ error: 'Unknown user.' }, 404, request, env);
  await env.DB.prepare('DELETE FROM login_attempts WHERE username = ?').bind(username).run();
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(await sha256(token), user.id, expires).run();
  return json({ token, user: publicUser(user) }, 200, request, env);
}

async function logout(request, env) {
  const token = bearer(request);
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
  return json({ ok: true }, 200, request, env);
}

async function userFromRequest(request, env) {
  const token = bearer(request);
  if (!token) return null;
  const row = await env.DB.prepare(`SELECT users.id, users.username, users.name, users.role, sessions.expires_at
    FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token_hash = ?`).bind(await sha256(token)).first();
  if (!row || Date.parse(row.expires_at) < Date.now()) return null;
  return row;
}

async function getState(user, env, request) {
  if (user.role !== 'athlete') return json({ error: 'Athletes only.' }, 403, request, env);
  const row = await env.DB.prepare('SELECT rev, updated_at, local_date, theme, data_json FROM athlete_state WHERE user_id = ?').bind(user.id).first();
  if (!row) return json({ state: null }, 200, request, env);
  return json({ state: stateFromRow(row) }, 200, request, env);
}

async function putState(user, request, env) {
  if (user.role !== 'athlete') return json({ error: 'The trainer view is read-only.' }, 403, request, env);
  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ error: 'That save is too large to sync.' }, 413, request, env);
  let body;
  try { body = JSON.parse(raw); } catch (_) { return json({ error: 'Bad save.' }, 400, request, env); }
  const baseRev = Number(body.baseRev);
  if (!Number.isInteger(baseRev) || baseRev < 0) return json({ error: 'Bad revision.' }, 400, request, env);
  if (!body.data || typeof body.data !== 'object') return json({ error: 'Missing data.' }, 400, request, env);
  const current = await env.DB.prepare('SELECT rev, updated_at, local_date, theme, data_json FROM athlete_state WHERE user_id = ?').bind(user.id).first();
  if (current && current.rev !== baseRev) return json({ conflict: true, state: stateFromRow(current) }, 409, request, env);
  if (current) {
    let storedData = {};
    try { storedData = JSON.parse(current.data_json); } catch (_) {}
    body.data.steps = mergeSteps(storedData.steps, body.data.steps);
  }
  const rev = current ? current.rev + 1 : 1;
  const updatedAt = new Date().toISOString();
  const dataJson = JSON.stringify(body.data);
  const localDate = typeof body.localDate === 'string' ? body.localDate.slice(0, 10) : '';
  const theme = body.theme === 'light' ? 'light' : 'dark';
  if (current) {
    await env.DB.prepare('UPDATE athlete_state SET rev = ?, updated_at = ?, local_date = ?, theme = ?, data_json = ? WHERE user_id = ?')
      .bind(rev, updatedAt, localDate, theme, dataJson, user.id).run();
  } else {
    await env.DB.prepare('INSERT INTO athlete_state (user_id, rev, updated_at, local_date, theme, data_json) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(user.id, rev, updatedAt, localDate, theme, dataJson).run();
  }
  return json({ rev, updatedAt }, 200, request, env);
}

async function roster(user, env, request) {
  if (user.role !== 'trainer') return json({ error: 'Trainer only.' }, 403, request, env);
  const rows = await env.DB.prepare(`SELECT users.id, users.name, athlete_state.updated_at, athlete_state.local_date, athlete_state.data_json
    FROM users LEFT JOIN athlete_state ON athlete_state.user_id = users.id
    WHERE users.id = 'adnan'`).all();
  const athletes = (rows.results || []).map(row => {
    let data = {};
    try { data = row.data_json ? JSON.parse(row.data_json) : {}; } catch (_) {}
    const summary = summarize(data, row.local_date || '');
    return { id: row.id, name: row.name, updatedAt: row.updated_at || null, data, ...summary };
  });
  return json({ athletes }, 200, request, env);
}

async function compete(user, env, request) {
  if (user.role !== 'athlete') return json({ error: 'Athletes only.' }, 403, request, env);
  const rows = await env.DB.prepare(`SELECT users.id, users.name, athlete_state.updated_at, athlete_state.local_date, athlete_state.data_json
    FROM users LEFT JOIN athlete_state ON athlete_state.user_id = users.id
    WHERE users.id = 'adnan' OR users.id = 'adam'`).all();
  const athletes = (rows.results || []).map(row => {
    let data = {};
    try { data = row.data_json ? JSON.parse(row.data_json) : {}; } catch (_) {}
    const summary = summarize(data, row.local_date || '');
    return { id: row.id === 'adam' ? 'ali' : row.id, name: row.id === 'adam' ? 'Ali' : row.name, updatedAt: row.updated_at || null, data, ...summary };
  });
  return json({ athletes }, 200, request, env);
}

const PHOTO_MAX = 700000;

function athleteOwner(user) {
  if (!user || user.role !== 'athlete') return '';
  if (user.id === 'adnan') return 'adnan';
  if (user.id === 'adam' || user.id === 'ali') return 'ali';
  return '';
}

function photoOwnerFromId(id, profile) {
  const prefix = String(id || '').split('|')[0];
  if (prefix === 'adnan') return 'adnan';
  if (prefix === 'ali' || prefix === 'adam') return 'ali';
  if (profile === 'adnan') return 'adnan';
  if (profile === 'ali' || profile === 'adam') return 'ali';
  return '';
}

function requestedAthlete(user, url) {
  if (user.role === 'trainer') {
    const asked = String(url.searchParams.get('athlete') || '');
    if (asked === 'adnan') return 'adnan';
    return '';
  }
  return athleteOwner(user);
}

async function listPhotos(user, url, env, request) {
  const owner = requestedAthlete(user, url);
  if (!owner) return json({ error: user.role === 'trainer' ? 'Choose Adnan or Ali.' : 'Athletes only.' }, 403, request, env);
  const rows = await env.DB.prepare('SELECT id, owner, week, slot, mime, updated_at, length(data) AS bytes FROM progress_photos WHERE owner = ? ORDER BY week DESC, slot').bind(owner).all();
  return json({ photos: (rows.results || []).map(row => ({ id: row.id, owner: row.owner, week: row.week, slot: row.slot, mime: row.mime, updatedAt: row.updated_at, bytes: row.bytes })) }, 200, request, env);
}

async function getPhoto(user, url, env, request) {
  const owner = requestedAthlete(user, url);
  if (!owner) return json({ error: user.role === 'trainer' ? 'Choose Adnan or Ali.' : 'Athletes only.' }, 403, request, env);
  const id = String(url.searchParams.get('id') || '');
  if (!id) return json({ error: 'Missing photo.' }, 400, request, env);
  const row = await env.DB.prepare('SELECT id, owner, week, slot, mime, data, updated_at FROM progress_photos WHERE id = ?').bind(id).first();
  if (!row || row.owner !== owner) return json({ error: 'Photo not found.' }, 404, request, env);
  const bytes = row.data instanceof ArrayBuffer ? new Uint8Array(row.data) : new Uint8Array(row.data || []);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return json({ id: row.id, owner: row.owner, week: row.week, slot: row.slot, mime: row.mime, updatedAt: row.updated_at, data: btoa(bin) }, 200, request, env);
}

async function putPhoto(user, request, env) {
  const owner = athleteOwner(user);
  if (!owner) return json({ error: 'The trainer view is read-only.' }, 403, request, env);
  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ error: 'That photo is too large to sync.' }, 413, request, env);
  let body;
  try { body = JSON.parse(raw); } catch (_) { return json({ error: 'Bad photo.' }, 400, request, env); }
  const id = String(body.id || '');
  const week = String(body.week || '');
  const slot = String(body.slot || '');
  const mime = String(body.mime || 'image/jpeg').slice(0, 80);
  const data = String(body.data || '');
  if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(week) || !slot || !data) return json({ error: 'Bad photo.' }, 400, request, env);
  if (photoOwnerFromId(id, body.profile) !== owner) return json({ error: 'That photo belongs to someone else.' }, 403, request, env);
  let bytes;
  try {
    const bin = atob(data);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  } catch (_) { return json({ error: 'Bad photo.' }, 400, request, env); }
  if (!bytes.length || bytes.length > PHOTO_MAX) return json({ error: 'That photo is too large to sync.' }, 413, request, env);
  const existing = await env.DB.prepare('SELECT owner FROM progress_photos WHERE id = ?').bind(id).first();
  if (existing && existing.owner !== owner) return json({ error: 'That photo belongs to someone else.' }, 403, request, env);
  const updatedAt = new Date().toISOString();
  await env.DB.prepare(`INSERT INTO progress_photos (id, owner, week, slot, mime, data, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET week = excluded.week, slot = excluded.slot, mime = excluded.mime, data = excluded.data, updated_at = excluded.updated_at
    WHERE progress_photos.owner = ?`).bind(id, owner, week, slot, mime, bytes, updatedAt, owner).run();
  return json({ ok: true, id, owner, updatedAt }, 200, request, env);
}

async function deletePhoto(user, url, env, request) {
  const owner = athleteOwner(user);
  if (!owner) return json({ error: 'The trainer view is read-only.' }, 403, request, env);
  const id = String(url.searchParams.get('id') || '');
  if (!id) return json({ error: 'Missing photo.' }, 400, request, env);
  const existing = await env.DB.prepare('SELECT owner FROM progress_photos WHERE id = ?').bind(id).first();
  if (!existing) return json({ ok: true }, 200, request, env);
  if (existing.owner !== owner) return json({ error: 'That photo belongs to someone else.' }, 403, request, env);
  await env.DB.prepare('DELETE FROM progress_photos WHERE id = ? AND owner = ?').bind(id, owner).run();
  return json({ ok: true }, 200, request, env);
}

function londonToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());
}

function isValidDate(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function weekTotalForDate(steps, dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = dt.getUTCDay() || 7;
  const mon = new Date(dt);
  mon.setUTCDate(mon.getUTCDate() - dow + 1);
  let total = 0;
  for (let i = 0; i < 7; i++) {
    const day = new Date(mon);
    day.setUTCDate(day.getUTCDate() + i);
    const key = day.toISOString().slice(0, 10);
    total += (steps[key] || 0);
  }
  return total;
}

function sanitizeSteps(raw) {
  if (raw == null) return { ok: false, error: 'Missing steps.' };
  if (typeof raw === 'number') {
    if (!isFinite(raw) || raw < 0) return { ok: false, error: 'Invalid step count.' };
    const v = Math.round(raw);
    if (v > 200000) return { ok: false, error: 'Step count too large.' };
    return { ok: true, value: v };
  }
  let s = String(raw).replace(/,/g, '').trim();
  const parts = s.split(/[\n\r\s]+/).filter(Boolean);
  if (parts.length > 1) {
    let sum = 0;
    for (const p of parts) {
      const n = Number(p);
      if (!isFinite(n) || n < 0) return { ok: false, error: 'Invalid step count.' };
      sum += n;
    }
    const v = Math.round(sum);
    if (v > 200000) return { ok: false, error: 'Step count too large.' };
    return { ok: true, value: Math.max(0, v) };
  }
  const n = Number(s);
  if (!isFinite(n) || n < 0) return { ok: false, error: 'Invalid step count.' };
  const v = Math.round(n);
  if (v > 200000) return { ok: false, error: 'Step count too large.' };
  return { ok: true, value: v };
}

function resolveAthlete(raw) {
  if (!raw) return null;
  const a = String(raw).trim().toLowerCase();
  if (a === 'adnan') return { userId: 'adnan', display: 'adnan' };
  if (a === 'ali' || a === 'adam') return { userId: 'adam', display: 'ali' };
  return null;
}

async function parseStepsBody(request, url) {
  const ct = (request.headers.get('Content-Type') || '').toLowerCase();
  let bodyFields = {};
  const rawText = await request.text();
  if (rawText && rawText.length <= 50000) {
    try {
      bodyFields = JSON.parse(rawText);
    } catch (_) {
      if (ct.includes('urlencoded') || ct.includes('multipart') || rawText.includes('=')) {
        try {
          const params = new URLSearchParams(rawText);
          for (const [k, v] of params) bodyFields[k] = v;
        } catch (_2) {}
      }
    }
  }
  const athlete = bodyFields.athlete || url.searchParams.get('athlete') || '';
  const steps = bodyFields.steps != null ? bodyFields.steps : url.searchParams.get('steps');
  const date = bodyFields.date != null ? bodyFields.date : url.searchParams.get('date');
  const days = Array.isArray(bodyFields.days) ? bodyFields.days : null;
  return { athlete, steps, date, days };
}

async function handleSteps(request, env, url) {
  const input = await parseStepsBody(request, url);
  const athleteInfo = resolveAthlete(input.athlete);
  if (!athleteInfo) return json({ ok: false, error: 'Unknown athlete.' }, 400, request, env);
  const { userId, display } = athleteInfo;

  let entries = [];
  if (input.days && input.days.length > 0) {
    for (const entry of input.days) {
      if (!entry || typeof entry !== 'object') return json({ ok: false, error: 'Invalid entry in days.' }, 400, request, env);
      const stepResult = sanitizeSteps(entry.steps);
      if (!stepResult.ok) return json({ ok: false, error: stepResult.error }, 400, request, env);
      const dateStr = entry.date ? String(entry.date) : londonToday();
      if (!isValidDate(dateStr)) return json({ ok: false, error: 'Invalid date: ' + dateStr }, 400, request, env);
      entries.push({ date: dateStr, steps: stepResult.value });
    }
  } else {
    const stepResult = sanitizeSteps(input.steps);
    if (!stepResult.ok) return json({ ok: false, error: stepResult.error }, 400, request, env);
    const dateStr = input.date ? String(input.date) : londonToday();
    if (!isValidDate(dateStr)) return json({ ok: false, error: 'Invalid date: ' + dateStr }, 400, request, env);
    entries.push({ date: dateStr, steps: stepResult.value });
  }

  const maxRetries = 3;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const row = await env.DB.prepare('SELECT rev, updated_at, local_date, theme, data_json FROM athlete_state WHERE user_id = ?').bind(userId).first();
    let data = {};
    let rev, localDate, theme;
    if (row) {
      try { data = JSON.parse(row.data_json); } catch (_) { data = {}; }
      rev = row.rev;
      localDate = row.local_date || '';
      theme = row.theme || 'dark';
    }
    if (!data.steps || typeof data.steps !== 'object') data.steps = {};
    for (const e of entries) {
      data.steps[e.date] = e.steps;
    }
    const updatedAt = new Date().toISOString();
    const dataJson = JSON.stringify(data);
    if (row) {
      const nextRev = rev + 1;
      const result = await env.DB.prepare('UPDATE athlete_state SET rev = ?, updated_at = ?, data_json = ? WHERE user_id = ? AND rev = ?')
        .bind(nextRev, updatedAt, dataJson, userId, rev).run();
      if (!result.meta.changes) continue;
      const lastEntry = entries[entries.length - 1];
      return json({ ok: true, athlete: display, date: lastEntry.date, steps: lastEntry.steps, weeklyTotal: weekTotalForDate(data.steps, lastEntry.date), weeklyGoal: 70000, dailyGoal: 10000, rev: nextRev }, 200, request, env);
    } else {
      await env.DB.prepare('INSERT INTO athlete_state (user_id, rev, updated_at, local_date, theme, data_json) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(userId, 1, updatedAt, '', 'dark', dataJson).run();
      const lastEntry = entries[entries.length - 1];
      return json({ ok: true, athlete: display, date: lastEntry.date, steps: lastEntry.steps, weeklyTotal: weekTotalForDate(data.steps, lastEntry.date), weeklyGoal: 70000, dailyGoal: 10000, rev: 1 }, 200, request, env);
    }
  }
  return json({ ok: false, error: 'Busy, try again.' }, 409, request, env);
}

function mergeSteps(existing, incoming) {
  const merged = {};
  if (existing && typeof existing === 'object') {
    Object.keys(existing).forEach(k => {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k)) merged[k] = existing[k];
    });
  }
  if (incoming && typeof incoming === 'object') {
    Object.keys(incoming).forEach(k => {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k)) {
        const iv = Number(incoming[k]) || 0;
        const ev = merged[k] || 0;
        merged[k] = iv >= ev ? iv : ev;
      }
    });
  }
  return merged;
}

function stateFromRow(row) {
  let data = {};
  try { data = JSON.parse(row.data_json); } catch (_) {}
  return { rev: row.rev, updatedAt: row.updated_at, localDate: row.local_date || '', theme: row.theme || 'dark', data };
}

function summarize(data, localDate) {
  const days = data.days && typeof data.days === 'object' ? data.days : {};
  const meals = localDate && days[localDate] && Array.isArray(days[localDate].meals) ? days[localDate].meals : [];
  let streak = 0;
  let cursor = dayComplete(days, localDate) ? localDate : prevDate(localDate);
  while (cursor && dayComplete(days, cursor) && streak < 60) { streak++; cursor = prevDate(cursor); }
  const workouts = recentWorkouts(data.workouts);
  return {
    streak,
    meals: { done: meals.filter(m => m && m.done).length, total: meals.length },
    workouts, lastWorkout: workouts[0] || null, bodyweight: latestWeight(data.bodyweight),
    strength: strengthBook(data, localDate),
  };
}

function dayComplete(days, date) {
  const meals = days[date] && Array.isArray(days[date].meals) ? days[date].meals : [];
  return meals.length > 0 && meals.every(m => m && m.done);
}

function prevDate(iso) {
  if (!iso || typeof iso !== 'string') return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

function recentWorkouts(workouts) {
  if (!workouts || typeof workouts !== 'object') return [];
  const out = [];
  const dates = Object.keys(workouts).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse();
  for (const date of dates) {
    const w = workouts[date];
    if (!w || !Array.isArray(w.exercises)) continue;
    let sets = 0, volume = 0;
    w.exercises.forEach(ex => (ex.sets || []).forEach(s => {
      if (!s || (!s.done && !(Number(s.weight) > 0))) return;
      sets++;
      volume += (Number(s.reps) || 0) * (Number(s.weight) || 0);
    }));
    if (sets || w.end) out.push({ date, day: w.day || '', sets, volume: Math.round(volume) });
    if (out.length >= 4) break;
  }
  return out;
}

function latestWeight(list) {
  if (!Array.isArray(list)) return null;
  const rows = list.filter(b => b && b.date && Number(b.value) > 0).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  if (!rows.length) return null;
  const last = rows[rows.length - 1];
  return { value: Number(last.value), date: String(last.date).slice(0, 10) };
}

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
  return null;
}
function addDaysIso(iso, n) {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}
function scoreChange(points, asOf) {
  if (!points || points.length < 2) return null;
  const cur = points[points.length - 1];
  const cut = addDaysIso(asOf || cur.date, -7);
  const prior = points.filter(p => p.date <= cut);
  const base = prior.length ? prior[prior.length - 1] : points[0];
  if (!base || !(base.value > 0)) return null;
  if (base === cur) return { pct: 0, week: true, baseDate: base.date };
  return { pct: (cur.value - base.value) / base.value * 100, week: base.date <= cut, baseDate: base.date };
}
function strengthBook(data, asOf) {
  const scoreKeys = new Set(['smith', 'pulldown', 'tbar', 'legpress', 'sldl']);
  const mains = ['smith', 'pulldown', 'tbar', 'dsrow', 'legpress', 'sldl', 'fly', 'mdip', 'latraise', 'dblat', 'preacher', 'curl', 'cablerow', 'rope', 'ohrope', 'revfly', 'legext', 'legcurl', 'adduct', 'calf', 'abcrunch'];
  const names = { smith: 'Incline press', pulldown: 'Lat pulldown', tbar: 'T-bar row', dsrow: 'Diverging seated row', legpress: 'Leg press', sldl: 'Straight leg deadlift', fly: 'Pec deck', mdip: 'Seated dip', latraise: 'Lateral raise', dblat: 'Dumbbell lateral raise', preacher: 'Preacher curl', curl: 'Standing curl', cablerow: 'Cable row', rope: 'Rope extension', ohrope: 'Overhead rope extension', revfly: 'Reverse fly', legext: 'Leg extension', legcurl: 'Leg curl', adduct: 'Hip adduction', calf: 'Calf press', abcrunch: 'Ab crunch' };
  const workouts = data && data.workouts && typeof data.workouts === 'object' ? data.workouts : {};
  const latest = {}, liftPoints = {};
  mains.forEach(k => { liftPoints[k] = []; });
  const points = [];
  Object.keys(workouts).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().forEach(date => {
    const w = workouts[date];
    if (!w || !Array.isArray(w.exercises)) return;
    const dayBest = {};
    w.exercises.forEach(ex => {
      if (!ex || ex.kind === 'warmup' || ex.kind === 'down') return;
      const key = mainOf(ex.name);
      if (!key) return;
      let best = 0;
      (ex.sets || []).forEach(s => {
        if (!s || (!s.done && !(Number(s.weight) > 0))) return;
        best = Math.max(best, epley(Number(s.weight), Number(s.reps)));
      });
      if (best > 0) dayBest[key] = Math.max(dayBest[key] || 0, best);
    });
    if (!Object.keys(dayBest).length) return;
    let scored = false;
    Object.keys(dayBest).forEach(key => {
      latest[key] = dayBest[key];
      liftPoints[key].push({ date, value: Math.round(dayBest[key] * 10) / 10 });
      if (scoreKeys.has(key)) scored = true;
    });
    if (!scored) return;
    const total = Object.keys(latest).reduce((a, k) => a + (scoreKeys.has(k) ? latest[k] : 0), 0);
    points.push({ date, value: Math.round(total * 10) / 10 });
  });
  const when = asOf || (points.length ? points[points.length - 1].date : '');
  const list = Array.isArray(data && data.bodyweight) ? data.bodyweight.filter(b => b && Number(b.value) > 0).slice().sort((a, b) => a.date < b.date ? -1 : 1) : [];
  const bw = list.map(b => ({ date: String(b.date).slice(0, 10), value: Number(b.value) }));
  const start = addDaysIso(when, -6);
  let sessions = 0;
  Object.keys(workouts).forEach(d => {
    if (!start || d < start || d > when) return;
    const w = workouts[d];
    const hit = w && Array.isArray(w.exercises) && w.exercises.some(ex => ex && ex.kind !== 'warmup' && ex.kind !== 'down' && (ex.sets || []).some(s => s && (s.done || Number(s.weight) > 0)));
    if (hit || (w && w.end)) sessions++;
  });
  const days = data && data.days && typeof data.days === 'object' ? data.days : {};
  let done = 0, totalMeals = 0;
  Object.keys(days).forEach(d => {
    if (!start || d < start || d > when) return;
    const meals = days[d] && days[d].meals;
    if (!Array.isArray(meals) || !meals.length) return;
    totalMeals += meals.length;
    done += meals.filter(m => m && m.done).length;
  });
  return {
    points,
    change: scoreChange(points, when),
    lifts: mains.map(key => ({ key, name: names[key], points: liftPoints[key], value: liftPoints[key].length ? liftPoints[key][liftPoints[key].length - 1].value : 0, change: scoreChange(liftPoints[key], when) })),
    body: bw.length ? { points: bw, value: bw[bw.length - 1].value, date: bw[bw.length - 1].date, change: scoreChange(bw, when) } : null,
    consistency: { sessions, mealsPct: totalMeals ? Math.round(100 * done / totalMeals) : null },
  };
}

async function lockedOut(env, username) {
  const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_attempts WHERE username = ? AND attempted_at > ?').bind(username, since).first();
  return row && row.n >= 8;
}

function bearer(request) {
  const h = request.headers.get('Authorization') || '';
  const m = h.match(/^Bearer\s+([a-f0-9]{64})$/i);
  return m ? m[1] : '';
}

async function readJson(request) {
  const text = await request.text();
  if (text.length > 10000) return {};
  try { return JSON.parse(text); } catch (_) { return {}; }
}

async function hashPin(pin, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: PBKDF2_ITERS, hash: 'SHA-256' }, key, 256);
  return toHex(new Uint8Array(bits));
}

async function sha256(value) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return toHex(new Uint8Array(buf));
}

function toHex(bytes) {
  return [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
