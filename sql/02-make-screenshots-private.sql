-- 02-make-screenshots-private.sql
-- Run ONLY AFTER the signed-link code (proof-url-helper.js) is live on Netlify,
-- otherwise the dashboards stop showing payment screenshots.
BEGIN;
DROP POLICY IF EXISTS "Public can view payment proofs w1pnpy_0" ON storage.objects;
DROP POLICY IF EXISTS "Service role can upload w1pnpy_0" ON storage.objects;  -- uploads use the secret key, which skips this
UPDATE storage.buckets SET public = false WHERE id = 'payment-proofs';
COMMIT;
-- Undo:
-- UPDATE storage.buckets SET public = true WHERE id = 'payment-proofs';
-- CREATE POLICY "Public can view payment proofs w1pnpy_0" ON storage.objects
--   FOR SELECT TO public USING (bucket_id = 'payment-proofs');
-- CREATE POLICY "Service role can upload w1pnpy_0" ON storage.objects
--   FOR INSERT TO public WITH CHECK (bucket_id = 'payment-proofs');
