# Supabase Setup for Samriddhi

1. Create a new Supabase project at https://supabase.com.
2. Open the **SQL Editor** in your Supabase dashboard and run these migration files **in order**:
   - `supabase/migrations/001_schema.sql`
   - `supabase/migrations/002_rls_policies.sql`
   - `supabase/migrations/003_overview_rpc.sql`
   - `supabase/migrations/004_table_grants.sql`
   - `supabase/migrations/005_refinements.sql`
   - `supabase/migrations/006_savings_vault.sql`
   - `supabase/migrations/007_expand_categories.sql`
   - `supabase/migrations/008_reclassify_legacy_other.sql`
3. In **Authentication -> Providers -> Email**:
   - Enable Email provider (OTP / Magic Link).
   - Set Site URL to `http://localhost:3000` (and add your production domain when deployed).
4. Copy `.env.local.example` to `.env.local` in `D:\samriddhi\.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY`
   - `RESEND_API_KEY` (or `SMTP_*` credentials for Gmail/SMTP email OTP delivery)
