const { validateAdminSession, extractSessionToken } = require('./admin-auth-helper');

// Lets a staff page ask whether its saved login still works.
exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': 'https://philippineyouthforchrist.org',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Cache-Control': 'no-store'
  };
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  const s = await validateAdminSession(extractSessionToken(event));
  return s.valid
    ? { statusCode: 200, headers, body: JSON.stringify({ valid: true, username: s.username, role: s.role, expiresAt: s.expiresAt }) }
    : { statusCode: 401, headers, body: JSON.stringify({ valid: false, error: 'Please log in again.' }) };
};
