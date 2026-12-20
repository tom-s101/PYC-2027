const { validateAdminSession, extractSessionToken } = require('./admin-auth-helper');
const { createClient } = require('@supabase/supabase-js');

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': 'https://philippineyouthforchrist.org',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json'
  };

  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'GET') return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };

  try {
    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

    // Without an admin session, only one entry can be read, by its exact ID
    // (the link emailed to that person for waitlist-payment.html).
    const session = await validateAdminSession(extractSessionToken(event));
    if (!session.valid) {
      const id = ((event.queryStringParameters || {}).id || '').trim();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        return { statusCode: 401, headers, body: JSON.stringify({ success: false, error: 'Unauthorized. Valid admin session required.' }) };
      }
      const { data: one, error: oneErr } = await supabase
        .from('accommodation_waitlist')
        .select('id, registrant_name, registrant_email, accommodation_type, spots_requested, status, notified_expires_at')
        .eq('id', id)
        .limit(1);
      if (oneErr) return { statusCode: 200, headers, body: JSON.stringify({ success: false, error: 'Lookup failed' }) };
      return { statusCode: 200, headers, body: JSON.stringify({ success: true, waitlist: one || [] }) };
    }

    const { data, error } = await supabase
      .from('accommodation_waitlist')
      .select('id, registrant_name, registrant_email, accommodation_type, spots_requested, status, created_at, notified_expires_at')
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Waitlist query error:', error);
      return { statusCode: 200, headers, body: JSON.stringify({ success: false, error: error.message }) };
    }

    return { statusCode: 200, headers, body: JSON.stringify({ success: true, waitlist: data || [] }) };
  } catch (err) {
    console.error('Waitlist list error:', err);
    return { statusCode: 200, headers, body: JSON.stringify({ success: false, error: err.message }) };
  }
};

// Turn payment-screenshot addresses into short-lived signed links (private bucket).
exports.handler = require('./proof-url-helper').withSignedProofUrls(exports.handler);
