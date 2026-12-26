const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');
const { clientIp } = require('./abuse-guard');
const { createSession } = require('./admin-auth-helper');

/**
 * Shared by every staff login page: checks the name and password against the site's
 * settings, limits wrong tries, and starts the session.
 *
 * Wrong tries are counted per address: 5, then a 15 minute wait. When the table from
 * sql/04-login-attempts.sql exists the count is kept there, so it holds across every copy
 * of the server. Without that table it falls back to memory, which resets when the
 * server restarts and isn't shared between copies.
 */
const MAX_TRIES = 5;
const WAIT_MS = 15 * 60 * 1000;
const memory = new Map();

const sameText = (a, b) => {
  const h = v => crypto.createHash('sha256').update(String(v)).digest();
  return crypto.timingSafeEqual(h(a), h(b));
};
const matches = (user, pass, userName, passName) => {
  const u = process.env[userName], p = process.env[passName];
  if (!u || !p) return false; // a login that isn't set up never matches
  const okUser = sameText(user, u), okPass = sameText(pass, p);
  return okUser && okPass;
};
const LOGINS = {
  admin: ['ADMIN_USERNAME', 'ADMIN_PASSWORD'],
  checkin: ['CHECKIN_USERNAME', 'CHECKIN_PASSWORD'],
  accommodation: ['ACCOMM_USERNAME', 'ACCOMM_PASSWORD']
};

const table = () => createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY).from('login_attempts');

async function triesSoFar(ip) {
  const since = Date.now() - WAIT_MS;
  const recent = (memory.get(ip) || []).filter(t => t > since);
  memory.set(ip, recent);
  let saved = 0;
  try {
    const { data, error } = await table().select('id').eq('ip_address', ip).gte('created_at', new Date(since).toISOString()).limit(MAX_TRIES);
    if (!error && data) saved = data.length;
  } catch (e) { /* no table yet: memory only */ }
  return Math.max(recent.length, saved);
}
async function noteWrongTry(ip) {
  memory.set(ip, (memory.get(ip) || []).concat(Date.now()));
  if (memory.size > 5000) memory.clear();
  try { await table().insert({ ip_address: ip }); } catch (e) { /* no table yet */ }
}
async function clearTries(ip) {
  memory.delete(ip);
  try { await table().delete().eq('ip_address', ip); } catch (e) { /* no table yet */ }
}

/**
 * allowed: { admin: 'admin', checkin: 'checkin' } = which login names work here and the role each one gets.
 * Returns { status, body } ready to send.
 */
async function login(event, allowed, hours) {
  let b;
  try { b = JSON.parse(event.body || '{}') || {}; } catch (e) { return { status: 400, body: { error: 'Invalid request' } }; }
  const { username, password } = b;
  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password || username.length > 200 || password.length > 200) {
    return { status: 400, body: { error: 'Username and password required' } };
  }
  const ip = clientIp(event);
  if (await triesSoFar(ip) >= MAX_TRIES) {
    return { status: 429, body: { success: false, error: 'Too many login attempts', message: 'Too many tries. Please wait 15 minutes and try again.' } };
  }
  const which = Object.keys(allowed).find(k => matches(username, password, LOGINS[k][0], LOGINS[k][1]));
  if (!which) {
    await noteWrongTry(ip);
    return { status: 401, body: { success: false, message: 'Invalid username or password' } };
  }
  await clearTries(ip);
  try {
    const role = allowed[which];
    const s = await createSession(event, { username, role, hours });
    return { status: 200, body: { success: true, sessionToken: s.sessionToken, expiresAt: s.expiresAt, username, role } };
  } catch (e) {
    console.error('Login could not be saved:', e.message);
    return { status: 500, body: { error: 'Login is not available right now. Please try again.' } };
  }
}

/** Builds a POST-only login function. */
function loginHandler(allowed, hours) {
  const headers = {
    'Access-Control-Allow-Origin': 'https://philippineyouthforchrist.org',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Cache-Control': 'no-store'
  };
  return async (event) => {
    if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
    if (event.httpMethod !== 'POST') return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
    const r = await login(event, allowed, hours);
    return { statusCode: r.status, headers, body: JSON.stringify(r.body) };
  };
}

module.exports = { login, loginHandler };

// Netlify gives every file here an address. This one only helps the others, so it answers "not found".
module.exports.handler = async () => ({ statusCode: 404, body: 'Not found' });
