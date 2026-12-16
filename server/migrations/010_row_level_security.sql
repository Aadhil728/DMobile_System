-- Supabase (and any host that exposes the public schema through an HTTP API) lets anyone holding the public "anon" key read and write
-- every table that has Row Level Security OFF. This app never uses that API: only the Express server talks to the database, as the
-- table owner, and the owner is not affected by RLS. So switch RLS ON for every table and add no policies = the anon key sees nothing.
-- On a plain local PostgreSQL this changes nothing for the app.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;
