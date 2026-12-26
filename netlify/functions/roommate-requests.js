/**
 * Shared reads for the roommate functions. A request only blocks other people when its
 * requester has a lodging reservation with a payment screenshot; abandoned ones don't.
 */
const up = v => String(v || '').trim().toUpperCase();
const membersOf = r => (Array.isArray(r.requested_members) ? r.requested_members : []);

async function activeRequests(supabase) {
  const { data: res, error: e1 } = await supabase.from('accommodation_reservations')
    .select('registration_id').in('payment_status', ['Pending Review', 'Resubmitted', 'Paid']);
  const { data: all, error: e2 } = await supabase.from('roommate_requests').select('*').eq('status', 'Active');
  if (e1 || e2) throw new Error((e1 || e2).message);
  const booked = new Set((res || []).map(r => r.registration_id).filter(Boolean));
  return { all: all || [], blocking: (all || []).filter(r => booked.has(r.requester_registration_id)) };
}
const isIn = (request, pyc) => up(request.requester_pyc) === up(pyc) || membersOf(request).some(m => up(m.pycNumber) === up(pyc));

module.exports = { up, membersOf, activeRequests, isIn };

// Netlify gives every file here an address. This one only helps the others, so it answers "not found".
module.exports.handler = async () => ({ statusCode: 404, body: 'Not found' });
