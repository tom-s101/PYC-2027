const { validateAdminSession, extractSessionToken } = require('./admin-auth-helper');
const { createClient } = require('@supabase/supabase-js');

exports.handler = async (event, context) => {
  const headers = {
    'Access-Control-Allow-Origin': 'https://philippineyouthforchrist.org',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json'
  };

  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };

  try {
    if (event.body && event.body.length > 2000) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Request too large' }) };
    }

    let parsed;
    try { parsed = JSON.parse(event.body); } catch (e) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid request' }) };
    }

    const query = (parsed.query || '').trim().substring(0, 200);
    const searchType = parsed.searchType || 'name';

    if (!query || query.length < 2) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Search query required (min 2 characters)' }) };
    }

    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
    let results;

    // Without an admin session, only the public resubmit page may use this:
    // an exact reservation ID lookup that returns just the fields that page shows.
    const session = await validateAdminSession(extractSessionToken(event));
    if (!session.valid) {
      const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (searchType !== 'id' || !UUID_RE.test(query)) {
        return { statusCode: 401, headers, body: JSON.stringify({ error: 'Unauthorized. Valid admin session required.' }) };
      }
      const { data } = await supabase
        .from('accommodation_reservations')
        .select('id, registrant_name, registrant_email, accommodation_type, spots_requested, total_amount, payment_account')
        .eq('id', query)
        .limit(1);
      return { statusCode: 200, headers, body: JSON.stringify({ success: true, results: data || [] }) };
    }

    if (searchType === 'email') {
      const { data } = await supabase
        .from('accommodation_reservations')
        .select('*')
        .ilike('registrant_email', `%${query}%`)
        .limit(50);
      results = data;
    } else if (searchType === 'id') {
      // Search by transaction reference or ID
      const { data } = await supabase
        .from('accommodation_reservations')
        .select('*')
        .or(`transaction_reference.ilike.%${query}%,id.eq.${query.substring(0, 50)}`)
        .limit(50);
      results = data;
    } else {
      const { data } = await supabase
        .from('accommodation_reservations')
        .select('*')
        .ilike('registrant_name', `%${query}%`)
        .limit(50);
      results = data;
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ success: true, results: results || [] })
    };
  } catch (error) {
    console.error('Accommodation search error:', error.message);
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'Server error' }) };
  }
};

// Turn payment-screenshot addresses into short-lived signed links (private bucket).
exports.handler = require('./proof-url-helper').withSignedProofUrls(exports.handler);
