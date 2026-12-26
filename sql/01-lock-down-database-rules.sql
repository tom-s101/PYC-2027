-- 01-lock-down-database-rules.sql
-- Closes public access to the PYC database. Safe to run before any deploy:
-- every Netlify function uses the service key, which these rules don't apply to,
-- and no web page talks to the database directly (checked Dec 2026).
-- Undo with 01-undo-lock-down-database-rules.sql.
--
-- BEFORE RUNNING: a Google Apps Script reads /rest/v1/registrations every few
-- minutes with the PUBLIC (publishable) key (seen in Supabase logs, Dec 2026).
-- After this file runs it would get zero rows. Switch that script to the secret
-- key first, or it stops working.

BEGIN;

-- registrations: rules are already on, but two policies let anyone (the public
-- anon key that ships in any Supabase app) read, change and delete every row.
DROP POLICY IF EXISTS "Enable all access for service role" ON public.registrations;
DROP POLICY IF EXISTS "Enable read access for all users"   ON public.registrations;

-- Tables with no rules at all: switch rules on with no public policies.
ALTER TABLE public.accommodation_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accommodation_types        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_sessions             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_assignments           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roommate_requests          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tent_reservations          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_analytics          ENABLE ROW LEVEL SECURITY;

-- The availability view ran with its creator's rights, skipping the rules above.
ALTER VIEW public.accommodation_availability SET (security_invoker = true);

-- Storage is not touched here; see 02-make-screenshots-private.sql.

COMMIT;
