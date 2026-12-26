const REGISTRATION = require('../../public/registration-switch');
const S = require('./registration-settings');
const { isTester } = require('./test-mode');

// Gives the sign-up form its prices, dates and payment accounts, but only while
// registration is open or a staff tester is logged in.
exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': 'https://philippineyouthforchrist.org',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store'
  };
  const reply = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) });
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'GET') return reply(405, { error: 'Method not allowed' });

  const testing = await isTester(event);
  const now = Date.now();
  const closed = !!S.REGISTRATION_CLOSE_AT && now >= S.REGISTRATION_CLOSE_AT;
  if (!testing && (!REGISTRATION.open || closed)) return reply(403, { open: false, closed });
  return reply(200, {
    open: REGISTRATION.open && !closed,
    testing,
    now,
    earlyBirdDeadline: S.EARLY_BIRD_DEADLINE,
    prices: S.PRICE_TIERS,
    gcash: S.GCASH_ACCOUNTS,
    bank: S.BANK_ACCOUNTS
  });
};
