/**
 * Staff test sign-ups.
 *
 * A sign-up made while logged in on the staff test page is saved like any other, with
 * two marks: other_source = TEST_MARK (the public form never fills that column) and a
 * number from PYC-90001 up. It stays out of the counts, lists and number sequence, and
 * the staff test page can remove all of them together.
 */
const { validateAdminSession, extractSessionToken } = require('./admin-auth-helper');

const TEST_MARK = 'STAFF TEST';
const FIRST_TEST_NUMBER = 90001;
const REAL_NUMBERS_BELOW = 'PYC-90000'; // for .lt('confirmation_number', ...) when looking for the next real number

const isTest = r => !!r && r.other_source === TEST_MARK;

/** Put in front of an email subject, so nobody mistakes a test for a real one. */
const testTag = r => (isTest(r) ? 'TEST: ' : '');

/** True when the request carries a live session from the staff test page. */
async function isTester(event) {
  const token = extractSessionToken(event);
  if (!token) return false;
  const s = await validateAdminSession(token);
  return s.valid && s.role === 'tester';
}

module.exports = { TEST_MARK, FIRST_TEST_NUMBER, REAL_NUMBERS_BELOW, isTest, testTag, isTester };

// Netlify gives every file here an address. This one only helps the others, so it answers "not found".
module.exports.handler = async () => ({ statusCode: 404, body: 'Not found' });
