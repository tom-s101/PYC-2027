const { createClient } = require('@supabase/supabase-js');
const { isRateLimited } = require('./abuse-guard');
const { withLodgingOpen, findOwn } = require('./lodging-guard');

// Cancels a person's own roommate request. Needs their email + PYC number.
const headers = { 'Access-Control-Allow-Origin': 'https://philippineyouthforchrist.org', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const reply = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) });

exports.handler = withLodgingOpen(async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Method not allowed' });
  if (isRateLimited(event, 'roommate-cancel', 10, 10 * 60 * 1000)) return reply(429, { error: 'Too many tries. Please wait a few minutes.' });
  try {
    const b = JSON.parse(event.body || '{}');
    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
    const me = await findOwn(supabase, b.email, b.pycNumber);
    if (!me) return reply(403, { success: false, error: 'Email and PYC number do not match.' });
    const { data, error } = await supabase.from('roommate_requests')
      .update({ status: 'Cancelled', updated_at: new Date().toISOString() })
      .eq('requester_pyc', me.confirmation_number).eq('status', 'Active').select('id');
    if (error) throw new Error(error.message);
    if (!data || !data.length) return reply(200, { success: false, error: 'No active roommate request found.' });
    return reply(200, { success: true, message: 'Roommate request cancelled.' });
  } catch (err) {
    console.error('Cancel roommate request error:', err.message);
    return reply(500, { error: 'Server error.' });
  }
});
