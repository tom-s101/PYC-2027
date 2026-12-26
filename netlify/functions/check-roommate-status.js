const { createClient } = require('@supabase/supabase-js');
const { isRateLimited } = require('./abuse-guard');
const { withLodgingOpen, findOwn } = require('./lodging-guard');
const { up, membersOf, activeRequests } = require('./roommate-requests');

// Shows a person their own roommate request, or the one they are in. Needs their email + PYC number.
const headers = { 'Access-Control-Allow-Origin': 'https://philippineyouthforchrist.org', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const reply = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) });
const show = r => membersOf(r).map(m => ({ name: m.name, pycNumber: m.pycNumber }));

exports.handler = withLodgingOpen(async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Method not allowed' });
  if (isRateLimited(event, 'roommate-status', 20, 10 * 60 * 1000)) return reply(429, { error: 'Too many tries. Please wait a few minutes.' });
  try {
    const b = JSON.parse(event.body || '{}');
    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
    const me = await findOwn(supabase, b.email, b.pycNumber);
    if (!me) return reply(403, { error: 'Email and PYC number do not match.' });
    const pyc = up(me.confirmation_number);
    const { all } = await activeRequests(supabase);
    const own = all.find(r => up(r.requester_pyc) === pyc);
    if (own) return reply(200, { hasOwnRequest: true, requestedMembers: show(own) });
    const by = all.find(r => membersOf(r).some(m => up(m.pycNumber) === pyc));
    return reply(200, by
      ? { hasOwnRequest: false, requestedBy: true, requesterName: by.requester_name, requestedMembers: show(by) }
      : { hasOwnRequest: false, requestedBy: null, requesterName: null, requestedMembers: null });
  } catch (err) {
    console.error('Check roommate status error:', err.message);
    return reply(500, { error: 'Server error.' });
  }
});
