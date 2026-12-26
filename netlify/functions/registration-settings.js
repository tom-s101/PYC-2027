/**
 * Prices, dates and payment accounts for the 2027 sign-up form. ONE place to edit:
 * the server charges from it, and the form asks the server for it (registration-config.js)
 * once registration is open or a staff tester is logged in. Nothing here is in the page itself.
 *
 * STILL THE 2026 NUMBERS AND ACCOUNTS. Update them before opening registration.
 * If the accounts change, also update PAYMENT_ACCOUNT_LABELS in public/admin-dashboard.html.
 */
module.exports = {
  // Early bird ends 11:59 PM Philippine Time (UTC+8).
  EARLY_BIRD_DEADLINE: Date.parse('2027-04-15T23:59:59+08:00'),
  PRICE_TIERS: {
    early_bird: { vegan: 2100, vegetarian: 1750, none: 750 },
    regular:    { vegan: 2200, vegetarian: 1850, none: 850 }
  },
  // Set to a Date.parse('2027-05-20T23:59:59+08:00') style value to close public registration; null = no closing date yet.
  REGISTRATION_CLOSE_AT: null,
  GCASH_ACCOUNTS: {
    A: { name: 'Febie Gemere Gacusan', number: '0975-243-5839', qr: '/qr-gcash-a.jpeg' },
    B: { name: 'Alpha Beth Fofue', number: '0943-473-6234', qr: '/qr-gcash-b.jpeg' },
    C: { name: 'Ydjean Joy Dela Cruz', number: '0935-114-9442', qr: '/qr-gcash-c.jpeg' },
    D: { name: 'Dorothy Claire Manata', number: '0919-526-9551', qr: '/qr-gcash-d.jpeg' }
  },
  BANK_ACCOUNTS: {
    bank_bdo: { bank: 'BDO', name: 'Alpha Beth Fofue', number: '0068 9031 4963', qr: '/qr-bank-bdo.jpeg' },
    bank_bpi: { bank: 'BPI', name: 'Febie Gemere Gacusan', number: '8989382005', qr: '/qr-bank-bpi.jpeg' }
  }
};

// Netlify gives every file here an address. This one only helps the others, so it answers "not found".
module.exports.handler = async () => ({ statusCode: 404, body: 'Not found' });
