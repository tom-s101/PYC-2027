const { requireAdmin } = require('./admin-auth-helper');
const { createClient } = require('@supabase/supabase-js');

// Waiting list for full lodging, shown on the lodging dashboards. Staff only.
exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': 'https://philippineyouthforchrist.org',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': 'application/json'
  };
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'GET') return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  const denied = await requireAdmin(event, ['admin', 'accommodation']);
  if (denied) return denied;
  try {
    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
    const { data, error } = await supabase
      .from('accommodation_waitlist')
      .select('id, registrant_name, registrant_email, accommodation_type, spots_requested, status, created_at, notified_expires_at')
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return { statusCode: 200, headers, body: JSON.stringify({ success: true, waitlist: data || [] }) };
  } catch (err) {
    console.error('Waitlist error:', err.message);
    return { statusCode: 200, headers, body: JSON.stringify({ success: false, error: 'The waiting list is not set up.' }) };
  }
};
