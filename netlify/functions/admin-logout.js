const { endSession, extractSessionToken } = require('./admin-auth-helper');

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': 'https://philippineyouthforchrist.org',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'POST, OPTIONS'
  };
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  try { await endSession(extractSessionToken(event)); } catch (e) { console.error('Logout error:', e.message); }
  return { statusCode: 200, headers, body: JSON.stringify({ success: true }) };
};
