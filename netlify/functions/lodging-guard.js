const REGISTRATION = require('../../public/registration-switch');

/**
 * Shared by the public lodging functions (rooms, tents, roommates).
 *
 * withLodgingOpen: refuses every request while lodgingOpen is false in
 *   public/registration-switch.js, whatever page or address it comes from.
 * findOwn: PYC numbers run in order, so a number alone proves nothing. The email must
 *   match the same registration too.
 * findCompanion: a companion is only found by PYC number AND full name.
 */
function withLodgingOpen(handler) {
  return async (event, context) => {
    if (event.httpMethod !== 'OPTIONS' && !REGISTRATION.lodgingOpen) {
      return {
        statusCode: 403,
        headers: { 'Access-Control-Allow-Origin': 'https://philippineyouthforchrist.org', 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        body: JSON.stringify({ error: 'Lodging is not open yet. Please follow our Facebook page for updates.', lodgingClosed: true })
      };
    }
    return handler(event, context);
  };
}

const norm = v => String(v || '').trim().replace(/\s+/g, ' ').toLowerCase();
const FIELDS = 'id, first_name, last_name, email, gender, age, registration_type, group_id, is_primary, payment_status, confirmation_number, region';

async function byNumber(supabase, pyc) {
  const code = String(pyc || '').trim().toUpperCase();
  if (!/^PYC-\d{4,5}$/.test(code)) return null;
  const { data, error } = await supabase.from('registrations').select(FIELDS).eq('confirmation_number', code).limit(1);
  if (error) throw new Error(error.message);
  return (data && data[0]) || null;
}
async function findOwn(supabase, email, pyc) {
  if (!norm(email)) return null;
  const r = await byNumber(supabase, pyc);
  return r && norm(r.email) === norm(email) ? r : null;
}
async function findCompanion(supabase, name, pyc) {
  const r = await byNumber(supabase, pyc);
  if (!r) return null;
  const typed = norm(name).replace(/,/g, '');
  const full = norm(r.first_name + ' ' + r.last_name), reversed = norm(r.last_name + ' ' + r.first_name);
  return typed && (typed === full || typed === reversed) ? r : null;
}
const fullName = r => (r.first_name + ' ' + r.last_name).trim();

module.exports = { withLodgingOpen, findOwn, findCompanion, fullName };

// Netlify gives every file here an address. This one only helps the others, so it answers "not found".
module.exports.handler = async () => ({ statusCode: 404, body: 'Not found' });
