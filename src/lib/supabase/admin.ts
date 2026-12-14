import { createClient } from "@supabase/supabase-js";

/**
 * Service-role Supabase client.
 * STRICTLY restricted to server-side security flows:
 * - Household creation / member slot claiming
 * - PIN verification & rate-limiting
 * - Email OTP generation, verification, and temp_view_grants issuance
 * NEVER use this client to read expenses on behalf of a user (use RLS user client instead).
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local"
    );
  }

  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
