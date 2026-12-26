const { createClient } = require('@supabase/supabase-js');
const { sendPendingEmail, sendPendingEmailBatch } = require('./accommodation-email-helper');

const { isRateLimited } = require('./abuse-guard');
const { withLodgingOpen, findOwn, fullName } = require('./lodging-guard');
const { readImage } = require('./image-check');

const ACCOUNTS = ['A', 'B', 'bank_bpi', 'bank_gotyme'];
// Same closing date as submit-tent.js. Set the 2027 date before opening lodging.
const ACCOMMODATION_CLOSE_AT = Date.UTC(2026, 4, 22, 15, 59, 59);

exports.handler = withLodgingOpen(async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': 'https://philippineyouthforchrist.org',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json'
  };

  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };

  try {
    // Rate limit
    if (isRateLimited(event, 'lodging-proof', 5, 10 * 60 * 1000)) {
      return { statusCode: 429, headers, body: JSON.stringify({ error: 'Too many uploads. Please wait.' }) };
    }

    let parsed;
    try { parsed = JSON.parse(event.body); } catch (e) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid request' }) };
    }

    let { reservationId, imageBase64, paymentMethod, paymentAccount, transactionReference, cartItems, registrantEmail, ownPyc } = parsed;

    // Checked first, so nothing is saved without a real screenshot and a reference number.
    const img = readImage(imageBase64);
    if (img.error) return { statusCode: img.status, headers, body: JSON.stringify({ error: img.error }) };
    const refTrimmed = String(transactionReference || '').replace(/[<>]/g, '').trim();
    if (!refTrimmed) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Transaction reference number is required.' }) };
    }
    // Re-pack the cleaned reference so the rest of the handler uses it
    transactionReference = refTrimmed;

    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
    let allReservationIds = [];

    // Cart-based submission: create reservations from cart items
    if (cartItems && Array.isArray(cartItems) && cartItems.length > 0 && !reservationId) {
      if (Date.now() >= ACCOMMODATION_CLOSE_AT) {
        return { statusCode: 403, headers, body: JSON.stringify({ error: 'Lodging reservations are closed. Please contact the PYC team if you need help.', accommodationClosed: true }) };
      }
      // Who is asking: email + PYC number must match. Name, price and limits come from the database.
      const me = await findOwn(supabase, registrantEmail, ownPyc);
      if (!me) return { statusCode: 403, headers, body: JSON.stringify({ error: 'Email and PYC number do not match.' }) };
      if (me.payment_status !== 'Paid' && me.payment_status !== 'Pending Review') {
        return { statusCode: 403, headers, body: JSON.stringify({ error: 'Please complete your conference registration payment first.' }) };
      }
      const items = cartItems.slice(0, 10).map(i => ({ type: String((i && i.accommodationType) || ''), spots: parseInt(i && i.spots, 10) }));
      if (items.some(i => !i.type || !(i.spots >= 1 && i.spots <= 30))) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: 'Please choose your lodging again.' }) };
      }

      // One person, one spot: spots already held plus new ones can't pass the number of
      // people registered under this email.
      const { data: people, error: e1 } = await supabase.from('registrations').select('id').eq('email', me.email);
      const { data: held, error: e2 } = await supabase.from('accommodation_reservations').select('spots_requested')
        .eq('registrant_email', me.email).in('payment_status', ['Pending Review', 'Resubmitted', 'Paid']);
      if (e1 || e2) throw new Error((e1 || e2).message);
      const memberCount = (people || []).length || 1;
      const existingSpots = (held || []).reduce((n, r) => n + (parseInt(r.spots_requested, 10) || 0), 0);
      const newSpots = items.reduce((n, i) => n + i.spots, 0);
      if (existingSpots + newSpots > memberCount) {
        return { statusCode: 409, headers, body: JSON.stringify({
          error: 'You have ' + memberCount + ' registered person(s) under this email and ' + existingSpots + ' spot(s) already reserved, so ' + newSpots + ' more is too many. Please reduce your cart.'
        }) };
      }

      // Check every item before saving any of them.
      const rows = [];
      for (const item of items) {
        const { data: avail, error: availErr } = await supabase
          .from('accommodation_availability')
          .select('spots_remaining, price_per_spot')
          .eq('id', item.type)
          .single();
        if (availErr || !avail) return { statusCode: 400, headers, body: JSON.stringify({ error: 'That lodging was not found. Please choose again.' }) };
        if (avail.spots_remaining < item.spots) {
          return { statusCode: 409, headers, body: JSON.stringify({
            error: "We're sorry, that lodging became fully booked while you were completing payment. Please contact us through our social media (Facebook: @Philippine Youth for Christ) to arrange a refund.",
            fullyBooked: true
          }) };
        }
        rows.push({
          registration_id: me.id,
          registrant_name: fullName(me),
          registrant_email: me.email,
          accommodation_type: item.type,
          spots_requested: item.spots,
          price_per_spot: avail.price_per_spot,
          total_amount: item.spots * avail.price_per_spot,
          payment_status: 'Pending Review',
          payment_account: ACCOUNTS.includes(paymentAccount) ? paymentAccount : 'A',
          payment_method: paymentMethod === 'Bank Transfer' ? 'Bank Transfer' : 'GCash'
        });
      }
      const { data: saved, error: resErr } = await supabase.from('accommodation_reservations').insert(rows).select('id');
      if (resErr) throw new Error(resErr.message);
      allReservationIds = saved.map(r => r.id);

      // Use first reservation as the primary for proof upload
      reservationId = allReservationIds[0];
    }

    if (!reservationId) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Reservation ID required' }) };
    }

    // Validate reservation ID format (UUID)
    if (typeof reservationId !== 'string' || reservationId.length > 50) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid reservation ID' }) };
    }

    // Verify reservation exists
    const { data: record, error: fetchError } = await supabase
      .from('accommodation_reservations')
      .select('*')
      .eq('id', reservationId)
      .single();

    if (fetchError || !record) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Reservation not found' }) };
    }
    if (!allReservationIds.length) {
      // A new screenshot for an earlier reservation: only its owner, and only while it is still open.
      const same = v => String(v || '').trim().toLowerCase();
      if (!same(registrantEmail) || same(registrantEmail) !== same(record.registrant_email)) {
        return { statusCode: 403, headers, body: JSON.stringify({ error: 'Email does not match the reservation.' }) };
      }
      if (!['Pending', 'Rejected', 'Resubmitted'].includes(record.payment_status)) {
        return { statusCode: 409, headers, body: JSON.stringify({ error: 'This reservation already has a payment screenshot. Please contact the PYC team if you need to change it.' }) };
      }
    }

    const timestamp = Date.now();
    const storagePath = `accommodation-proofs/${reservationId}_${timestamp}.${img.ext}`;

    // Upload to Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from('payment-proofs')
      .upload(storagePath, img.buffer, {
        contentType: img.mime,
        upsert: false
      });

    if (uploadError) {
      console.error('Upload error:', uploadError.message);
      return { statusCode: 500, headers, body: JSON.stringify({ error: 'Failed to upload image' }) };
    }

    const { data: urlData } = supabase.storage
      .from('payment-proofs')
      .getPublicUrl(storagePath);

    // Determine if this is a resubmission
    const isResubmission = record.payment_status === 'Rejected' || record.payment_status === 'Resubmitted';

    // Decrement spots only on first payment upload (not resubmissions - spot already claimed)
    // Also skip if cart-based — spots were already decremented during reservation creation above
    const isCartBased = allReservationIds.length > 0;
    if (!isResubmission && !isCartBased) {
      const { data: avail, error: availErr } = await supabase
        .from('accommodation_availability')
        .select('spots_remaining')
        .eq('id', record.accommodation_type)
        .single();

      if (availErr || !avail) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: 'Accommodation type not found' }) };
      }

      if (avail.spots_remaining < record.spots_requested) {
        return { statusCode: 409, headers, body: JSON.stringify({ 
          error: 'We\'re sorry — this accommodation became fully booked while you were completing payment. Please contact us through our social media (Facebook: @Philippine Youth for Christ) to arrange a refund.',
          fullyBooked: true
        }) };
      }

    }

    // Sanitize payment method
    const validMethods = ['GCash', 'Bank Transfer'];
    const cleanMethod = validMethods.includes(paymentMethod) ? paymentMethod : 'GCash';
    const validAccounts = ACCOUNTS;
    const cleanAccount = validAccounts.includes(paymentAccount) ? paymentAccount : record.payment_account;

    // Update reservation(s) with proof
    const updatePayload = {
        payment_proof_url: urlData.publicUrl,
        payment_proof_uploaded_at: new Date().toISOString(),
        payment_status: isResubmission ? 'Resubmitted' : 'Pending Review',
        payment_method: cleanMethod,
        transaction_reference: (transactionReference || '').substring(0, 100) || null,
        payment_account: cleanAccount,
        updated_at: new Date().toISOString()
    };

    // If cart-based, update ALL reservation IDs
    const idsToUpdate = allReservationIds.length > 0 ? allReservationIds : [reservationId];
    for (const rid of idsToUpdate) {
      const { error: updateError } = await supabase
        .from('accommodation_reservations')
        .update(updatePayload)
        .eq('id', rid);
      if (updateError) {
        console.error('Update error for', rid, ':', updateError.message);
      }
    }

    // Send pending email (non-blocking). For multi-item cart, send ONE combined email.
    try {
      if (idsToUpdate.length > 1) {
        // Multi-reservation cart: fetch all reservations and send one combined email
        const { data: allReservations } = await supabase
          .from('accommodation_reservations')
          .select('*')
          .in('id', idsToUpdate);
        if (allReservations && allReservations.length > 0) {
          await sendPendingEmailBatch(allReservations);
        } else {
          // Fallback: single email with primary record
          const updatedRecord = { ...record,
            payment_proof_url: urlData.publicUrl,
            payment_method: cleanMethod,
            payment_status: isResubmission ? 'Resubmitted' : 'Pending Review'
          };
          await sendPendingEmail(updatedRecord);
        }
      } else {
        const updatedRecord = { ...record,
          payment_proof_url: urlData.publicUrl,
          payment_method: cleanMethod,
          payment_status: isResubmission ? 'Resubmitted' : 'Pending Review'
        };
        await sendPendingEmail(updatedRecord);
      }
    } catch (emailErr) {
      console.error('Email send error (non-fatal):', emailErr.message);
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ success: true, isResubmission, message: isResubmission ? 'Payment proof resubmitted!' : 'Payment proof uploaded!' })
    };
  } catch (error) {
    console.error('Upload accommodation proof error:', error.message);
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'Server error' }) };
  }
});
