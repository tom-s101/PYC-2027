const { createClient } = require('@supabase/supabase-js');
const { isRateLimited } = require('./abuse-guard');
const { withLodgingOpen, findOwn, fullName } = require('./lodging-guard');

/**
 * Finds the person's own registration for the lodging pages. They give their email AND
 * their PYC number; both must match the same registration. Returns only what those pages show.
 */
const headers = {
  'Access-Control-Allow-Origin': 'https://philippineyouthforchrist.org',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store'
};
const reply = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) });

exports.handler = withLodgingOpen(async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Method not allowed' });
  if (isRateLimited(event, 'lookup', 10, 5 * 60 * 1000)) return reply(429, { error: 'Too many requests. Please wait a few minutes.' });
  if (event.body && event.body.length > 1024) return reply(400, { error: 'Request too large' });

  let b;
  try { b = JSON.parse(event.body || '{}') || {}; } catch (e) { return reply(400, { error: 'Invalid request' }); }
  if (!b.email || !b.pycNumber) return reply(400, { error: 'Enter your email and your PYC number.' });

  try {
    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
    const me = await findOwn(supabase, b.email, b.pycNumber);
    if (!me) return reply(200, { found: false, message: 'We could not find a registration with that email and PYC number.' });

    let group = [me];
    if (me.registration_type === 'group' && me.group_id) {
      const { data, error } = await supabase.from('registrations')
        .select('id, first_name, last_name, gender, age, is_primary, confirmation_number, payment_status, region')
        .eq('group_id', me.group_id).order('is_primary', { ascending: false }).limit(30);
      if (error) throw new Error(error.message);
      if (data && data.length) group = data;
    }
    const primary = group.find(r => r.is_primary) || group[0];
    return reply(200, {
      found: true,
      registrationId: primary.id,
      name: fullName(primary),
      email: String(b.email).trim().toLowerCase(),
      paymentStatus: primary.payment_status || 'Pending',
      isGroup: group.length > 1,
      region: primary.region || null,
      members: group.map(m => ({
        name: fullName(m), gender: m.gender, age: m.age,
        isPrimary: m.id === primary.id, confirmationNumber: m.confirmation_number || null
      }))
    });
  } catch (error) {
    console.error('Lookup registration error:', error.message);
    return reply(500, { error: 'Server error' });
  }
});
