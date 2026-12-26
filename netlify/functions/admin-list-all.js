const { isTest } = require('./test-mode');
const { requireAdmin, forRole } = require('./admin-auth-helper');
const { createClient } = require('@supabase/supabase-js');

exports.handler = async (event, context) => {
  // Staff login required; the list says which logins may use this (admin only when there is no list).
  if (event.httpMethod !== 'OPTIONS') {
    const denied = await requireAdmin(event, ['admin', 'checkin', 'accommodation']);
    if (denied) return denied;
  }
  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method not allowed' })
    };
  }

  try {
    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_KEY
    );

    // Supabase/PostgREST returns at most 1000 rows per request. A plain select('*')
    // therefore SILENTLY drops everyone past the first 1000 — which previously caused
    // registrations to be missing from the dashboard, export, stats, and counter.
    // We page through in batches until we've fetched every row.
    const PAGE = 1000;
    let all = [];
    let from = 0;
    while (true) {
      const { data, error } = await supabase
        .from('registrations')
        .select('*')
        .order('created_at', { ascending: false })
        .range(from, from + PAGE - 1);

      if (error) {
        console.error('List all error:', error && error.message);
        throw new Error('Failed to fetch registrations: ' + error.message);
      }

      const batch = data || [];
      all = all.concat(batch);

      // Stop when the last page returned fewer than a full page (no more rows).
      if (batch.length < PAGE) break;
      from += PAGE;

      // Hard safety stop (well above any realistic registration count) to avoid an
      // infinite loop if something unexpected happens.
      if (from > 100000) break;
    }

    // Staff test sign-ups stay out of every list and count. The payment review tabs ask for
    // them with ?tests=1 (admin login), so a test can be approved like a real one.
    const withTests = event.staffRole === 'admin' && (event.queryStringParameters || {}).tests === '1';
    const rows = withTests ? all.map(r => (isTest(r) ? Object.assign({ is_test: true }, r) : r)) : all.filter(r => !isTest(r));

    return {
      statusCode: 200,
      body: JSON.stringify(forRole(event, rows))
    };

  } catch (error) {
    console.error('Admin list all error:', error && error.message);
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: 'Failed to fetch registrations'
      })
    };
  }
};

// Turn payment-screenshot addresses into short-lived signed links (private bucket).
exports.handler = require('./proof-url-helper').withSignedProofUrls(exports.handler);
