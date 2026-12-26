const { requireAdmin } = require('./admin-auth-helper');
const { createClient } = require('@supabase/supabase-js');

exports.handler = async (event) => {
  // Staff login required; the list says which logins may use this (admin only when there is no list).
  if (event.httpMethod !== 'OPTIONS') {
    const denied = await requireAdmin(event, ['admin', 'accommodation']);
    if (denied) return denied;
  }
  const headers = {
    'Access-Control-Allow-Origin': 'https://philippineyouthforchrist.org',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': 'application/json'
  };

  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'GET') return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };

  try {
    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

    const { data: requests, error } = await supabase
      .from('roommate_requests')
      .select('*')
      .eq('status', 'Active')
      .order('created_at', { ascending: false });

    if (error) {
      return { statusCode: 500, headers, body: JSON.stringify({ error: 'Failed to load requests.' }) };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ success: true, requests: requests || [] })
    };
  } catch (err) {
    console.error('Get roommate requests error:', err && err.message);
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'Server error.' }) };
  }
};

// Turn payment-screenshot addresses into short-lived signed links (private bucket).
exports.handler = require('./proof-url-helper').withSignedProofUrls(exports.handler);
