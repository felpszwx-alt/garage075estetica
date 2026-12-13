-- Prevent public API roles from reading private business contact details in app_settings.
-- The public catalog reads only max_advance_days through the trusted server-side client.
REVOKE ALL PRIVILEGES ON TABLE public.app_settings FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.app_settings FROM PUBLIC;
GRANT SELECT, UPDATE ON TABLE public.app_settings TO authenticated;
