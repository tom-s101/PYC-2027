-- 01-undo-lock-down-database-rules.sql
-- Puts back exactly what 01-lock-down-database-rules.sql removed (as read on Dec 14, 2026).
BEGIN;
CREATE POLICY "Enable all access for service role" ON public.registrations
  FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "Enable read access for all users" ON public.registrations
  FOR SELECT TO public USING (true);
ALTER TABLE public.accommodation_reservations DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.accommodation_types        DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_sessions             DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_assignments           DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.roommate_requests          DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.tent_reservations          DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_analytics          DISABLE ROW LEVEL SECURITY;
ALTER VIEW public.accommodation_availability RESET (security_invoker);
CREATE POLICY "Service role can upload w1pnpy_0" ON storage.objects
  FOR INSERT TO public WITH CHECK (bucket_id = 'payment-proofs');
COMMIT;
