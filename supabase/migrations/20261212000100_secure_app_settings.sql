-- Keep private business settings readable only by authenticated administrators.
-- The previous "read settings" policy used USING (true), exposing every row to anon users.
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "read settings" ON public.app_settings;
DROP POLICY IF EXISTS "Admins can read app settings" ON public.app_settings;

CREATE POLICY "Admins can read app settings"
ON public.app_settings
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));
