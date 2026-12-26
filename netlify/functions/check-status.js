const { createClient } = require('@supabase/supabase-js');
const { isRateLimited } = require('./abuse-guard');

/**
 * "Check my status" on /register: the person gives their email AND their
 * PYC number; both must match the same registration. Returns only that
 * person's first name, PYC number and payment status.
 */
const headers = {
  'Access-Control-Allow-Origin': 'https://philippineyouthforchrist.org',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store'
};
const reply = (statusCode, obj) => ({ statusCode, headers, body: JSON.stringify(obj) });

const STATUS_TEXT = {
  'pending review': 'We received your payment screenshot and it is waiting for review. You will get an email once it is approved.',
  'resubmitted': 'We received your new payment screenshot and it is waiting for review.',
  'paid': 'Your payment is approved. Your QR code is in the approval email; bring it to check-in.',
  'volunteer': 'You are registered as a volunteer.',
  'rejected': 'We could not verify your payment. Please check your email for how to send a new screenshot.',
  'cancelled': 'This registration was cancelled. Please contact the PYC team if this is a mistake.'
};

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Method not allowed' });
  if (isRateLimited(event, 'check-status', 10, 10 * 60 * 1000)) {
    return reply(429, { error: 'Too many tries. Please wait a few minutes.' });
  }
  if (event.body && event.body.length > 1024) return reply(400, { error: 'Invalid request.' });

  let b;
  try { b = JSON.parse(event.body || '{}') || {}; } catch (e) { return reply(400, { error: 'Invalid request.' }); }
  const email = String(b.email || '').trim().toLowerCase();
  const m = /(\d{1,5})/.exec(String(b.pycNumber || ''));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !m) {
    return reply(400, { error: 'Enter the email you registered with and your PYC number.' });
  }
  const code = 'PYC-' + String(parseInt(m[1], 10)).padStart(4, '0');

  try {
    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
    const { data, error } = await supabase.from('registrations')
      .select('first_name, confirmation_number, payment_status, email')
      .eq('confirmation_number', code).limit(1);
    if (error) throw error;
    const r = data && data[0];
    if (!r || String(r.email || '').trim().toLowerCase() !== email) {
      return reply(200, { found: false, message: 'We could not find a registration with that email and PYC number. Check both and try again.' });
    }
    const st = String(r.payment_status || 'Pending Review');
    return reply(200, {
      found: true,
      firstName: r.first_name,
      confirmationNumber: r.confirmation_number,
      status: st,
      message: STATUS_TEXT[st.toLowerCase()] || 'Your registration is on file.'
    });
  } catch (err) {
    console.error('check-status error:', err && err.message);
    return reply(500, { error: 'Something went wrong. Please try again.' });
  }
};
