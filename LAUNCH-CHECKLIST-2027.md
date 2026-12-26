# PYC 2027 launch checklist

Branch: `claude/pyc-2027-launch-fixes`. Nothing on this branch is live until it is merged.
Every step below can be done from an iPad (Netlify and Supabase dashboards in Safari).

## 0. Before anything
- [ ] Netlify: update the card on the account so the sites are no longer suspended (Netlify mail of Dec 13, 2026).

## 1. Close the database (no deploy needed)
- [ ] Supabase → SQL editor → run `sql/01-lock-down-database-rules.sql`.
- [ ] Open the live admin dashboard and md.html: registrations still load (the functions use the service key).
- If anything breaks: run `sql/01-undo-lock-down-database-rules.sql`.

## 2. Tables the new features need
- [ ] Run `sql/03-meal-redemptions.sql` (meal QR page).
- [ ] Run `add-volunteer-applications-table.sql` (volunteer sign-up page).
- [ ] Recommended: run `sql/04-login-attempts.sql` so the staff login limit holds across every copy of the server.

## 2b. Opening registration (now held)
`public/registration-switch.js` is set to `open: false`: prices show as TBA, the registration page
shows "Registration opens soon", and the server refuses new sign-ups except from a logged-in tester.
The home page, About, volunteer sign-up, resubmit and staff pages stay open.
- [ ] Set the prices, dates and 2027 payment accounts in `netlify/functions/registration-settings.js` (still the old ones).
- [ ] Remove the test sign-ups from the staff test page, then change `open` to `true`.
- [ ] Lodging pages have their own `lodgingOpen` switch and still hold 2026 rooms, prices, whitelists and closing dates (`submit-tent.js`, `upload-accommodation-proof.js`, `server-time.js`). The waiting list has no table.
- [ ] Exact venue: set `venue` in `index.html`, then search `public/`, `netlify/functions/` and `docs/policies/` for "enue to be announced" and "exact venue".
- [ ] Theme: set `theme`, `themeText`, `verse` and `verseRef` in `index.html`. The earlier "Abide" wording is in the git history (commit 07fb770).

## 3. Deploy preview test (register-v2 end to end)
The Netlify project `pyc2027` (pyc2027.netlify.app) builds from GitHub but, on Dec 26, 2026, had no
Supabase settings, so its pages open and nothing can be saved. The sign-up steps below need the
Supabase, Brevo, Telegram and admin login settings added there first (Project configuration →
Environment variables; the names are in `env.example`). With the real settings, every test below writes to the real database.

While registration is held, sign in on the staff test page first (admin login); the form then opens in
Testing mode and everything saved is marked as a test. On a phone:
- [ ] `/register` without signing in shows "Registration opens soon".
- [ ] Single registration, adult, vegan, GCash: confirmation email arrives, Telegram alert arrives, PYC number assigned.
- [ ] Group of 3 with one minor (waiver step shows), vegetarian + no meal, bank transfer.
- [ ] Tap Submit twice quickly: only one registration is saved.
- [ ] "Check my status" in the top bar with the email + PYC number from the test.
- [ ] Admin dashboard: log in, see the test registrants, screenshots open, meal stats show Vegan / Vegetarian / No Meal.
- [ ] Approve one test payment: approval email shows the QR code.
- [ ] Without logging in, open `/.netlify/functions/admin-list-all` in a private tab: it must say Unauthorized.
- [ ] `/checkin`: log in, tap "Scan QR code", scan the QR from the approval email, check in.
- [ ] `/meal`: log in, pick a meal, scan the same QR → green SERVE; scan again → red "Already had this meal".
- [ ] Reject one test payment, use the resubmit link, approve the resubmission.
- [ ] Log in to every staff page once with its own login (admin, check-in, lodging).
- [ ] Remove the test sign-ups with the button on the staff test page.

## 4. Go live
- [ ] philippineyouthforchrist.org is a different Netlify project that still serves PYC 2026: move the domain to `pyc2027`, or point that project at this repo.
- [ ] Merge the branch (production deploy).
- [ ] After the deploy finishes, run `sql/02-make-screenshots-private.sql`.
- [ ] Re-check that screenshots still open in the admin dashboard, md.html and ar.html.
- [ ] Use resend-emails for anyone approved before the QR code existed.

## Still waiting on decisions
- Meal slots for June 2–6 (placeholder list in `netlify/functions/meal-redeem.js`).
- Registration close date for 2027 (`REGISTRATION_CLOSE_AT` in `registration-settings.js`, now none).
- Exact venue in Davao, theme and banner (shown as to be announced), and prices (shown as TBA).
- Accommodation / tents (2026 halls don't apply). If the room assignment tool is used, it can send roommate names to an outside AI service: add that to the Data Privacy notice first.
- Payment receivers for 2027 (GCash A–D, BDO, BPI).
- Data Privacy (`docs/policies/data-privacy.html`): written from what the site collects, not legally reviewed. Still to add: a data protection officer or privacy contact, and how long records are kept.
- Code of Conduct (`docs/policies/code-of-conduct.html`): based on the January 2026 draft.
- Refund and transfer: no refunds, transfers allowed. The transfer deadline is not set.
- To change a policy, edit its source and run `python3 docs/policies/make-policy-pdfs.py`.
- 2027 minor waiver PDF (`public/PYC_2026_Minor_Waiver.pdf` is the 2026 one).
