const { requireAdmin } = require('./admin-auth-helper');
const { createClient } = require('@supabase/supabase-js');

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': 'https://philippineyouthforchrist.org',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, OPTIONS'
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method not allowed' })
    };
  }

  try {
    const denied = await requireAdmin(event); // admin login only
    if (denied) return denied;

    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_KEY
    );

    // Fetch all visitors
    const { data: visitors, error: visitorsError } = await supabase
      .from('visitor_analytics')
      .select('*')
      .order('visited_at', { ascending: false });

    if (visitorsError) {
      console.error('Error fetching visitors:', visitorsError.message);
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ error: 'Failed to fetch analytics' })
      };
    }


    // Process all visitors (even those with NULL location data)
    const validVisitors = visitors || [];
    
    // Calculate statistics
    const totalVisitors = validVisitors.length;
    
    // Count Philippines visitors
    const philippinesVisitors = validVisitors.filter(v => 
      v.country === 'Philippines' || v.country === 'PH'
    ).length;
    
    // Count international visitors
    const internationalVisitors = validVisitors.filter(v => 
      v.country && v.country !== 'Philippines' && v.country !== 'PH'
    ).length;
    
    // Count visitors WITHOUT location data
    const unknownLocationVisitors = validVisitors.filter(v => !v.country).length;
    
    // Unique countries (excluding null)
    const countries = new Set(validVisitors.filter(v => v.country).map(v => v.country));
    const uniqueCountries = countries.size;

    // Calculate today's visitors
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayVisitors = validVisitors.filter(v => new Date(v.visited_at) >= today).length;

    // Calculate this week's visitors
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const weekVisitors = validVisitors.filter(v => new Date(v.visited_at) >= weekAgo).length;

    // Get top countries (excluding null)
    const countryCount = {};
    validVisitors.forEach(v => {
      if (v.country) {
        countryCount[v.country] = (countryCount[v.country] || 0) + 1;
      }
    });
    
    const topCountries = Object.entries(countryCount)
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count);

    // Get recent visitors (last 100)
    const recentVisitors = validVisitors.slice(0, 100);

    const result = {
      totalVisitors,
      philippinesVisitors,
      internationalVisitors,
      unknownLocationVisitors,
      uniqueCountries,
      todayVisitors,
      weekVisitors,
      topCountries,
      visitors: validVisitors,
      recentVisitors
    };


    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(result)
    };

  } catch (error) {
    console.error('Visitor stats error:', error.message);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ 
        error: 'Internal server error'
      })
    };
  }
};
