-- Smart Cheap Kart: allow signed-in customers to use their own profile row.
-- Row-level security remains enabled; the existing own-row policies restrict access to auth.uid() = id.
GRANT SELECT, INSERT, UPDATE ON TABLE public.customer_profiles TO authenticated;
