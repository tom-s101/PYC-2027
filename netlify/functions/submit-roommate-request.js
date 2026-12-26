const { createClient } = require('@supabase/supabase-js');
const { isRateLimited } = require('./abuse-guard');
const { withLodgingOpen, findOwn, findCompanion, fullName } = require('./lodging-guard');
const { activeRequests, isIn } = require('./roommate-requests');

/**
 * Saves a roommate request (up to 3 people). Needs the requester's email + PYC number, and
 * each roommate's full name + PYC number. Names, genders and ids are read from the
 * registrations, never taken from the browser.
 */
const headers = { 'Access-Control-Allow-Origin': 'https://philippineyouthforchrist.org', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const reply = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) });

exports.handler = withLodgingOpen(async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Method not allowed' });
  if (isRateLimited(event, 'roommate-submit', 10, 10 * 60 * 1000)) return reply(429, { error: 'Too many tries. Please wait a few minutes.' });
  try {
    const b = JSON.parse(event.body || '{}');
    const asked = Array.isArray(b.requestedMembers) ? b.requestedMembers : [];
    if (!asked.length) return reply(400, { error: 'Please add at least one roommate.' });
    if (asked.length > 3) return reply(400, { error: 'You can request a maximum of 3 roommates.' });

    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
    const me = await findOwn(supabase, b.requesterEmail, b.requesterPyc);
    if (!me) return reply(403, { error: 'Email and PYC number do not match.' });

    const people = [];
    for (const m of asked) {
      const r = await findCompanion(supabase, m && m.name, m && m.pycNumber);
      if (!r || r.id === me.id || people.some(p => p.id === r.id)) return reply(400, { error: 'Please check the names and PYC numbers of your roommates.' });
      if (me.gender && r.gender && me.gender !== r.gender) return reply(400, { error: 'Roommates must be the same gender.' });
      people.push(r);
    }

    const { all, blocking } = await activeRequests(supabase);
    if (all.some(r => r.requester_pyc === me.confirmation_number)) {
      return reply(400, { error: 'You already have an active roommate request. Cancel it first to make a new one.' });
    }
    if (blocking.some(r => isIn(r, me.confirmation_number))) {
      return reply(400, { error: 'Someone has already requested you as a roommate. You cannot make a separate request.' });
    }
    const taken = people.find(p => blocking.some(r => isIn(r, p.confirmation_number)));
    if (taken) return reply(400, { error: fullName(taken) + ' is already in a roommate group.' });

    const { data: saved, error } = await supabase.from('roommate_requests').insert({
      requester_registration_id: me.id,
      requester_name: fullName(me),
      requester_email: me.email,
      requester_pyc: me.confirmation_number,
      requester_gender: me.gender,
      requested_members: people.map(p => ({ name: fullName(p), pycNumber: p.confirmation_number, registrationId: p.id, gender: p.gender })),
      status: 'Active'
    }).select('id').single();
    if (error) throw new Error(error.message);
    return reply(200, { success: true, message: 'Roommate request submitted successfully!', requestId: saved.id });
  } catch (err) {
    console.error('Submit roommate request error:', err.message);
    return reply(500, { error: 'Server error.' });
  }
});
