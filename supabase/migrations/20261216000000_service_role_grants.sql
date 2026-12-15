-- Ensure the Supabase service_role can read and write all public tables and sequences.
grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
