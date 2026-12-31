DROP POLICY IF EXISTS "Public reads site media" ON storage.objects;

CREATE POLICY "Admins read site media"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'site-media'::text
  AND public.has_role((select auth.uid()), 'admin'::app_role)
);