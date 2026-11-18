/**
 * Supabase browser client — uses the publishable key only.
 *
 * This module is safe for client-side use. It never touches
 * CIORA_API_KEY, SUPABASE_SERVICE_ROLE_KEY, or any server secret.
 */

import { createBrowserClient } from '@supabase/ssr';

export function createSupabaseBrowserClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
      'Supabase public configuration is missing. ' +
      'Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.'
    );
  }

  return createBrowserClient(supabaseUrl, supabasePublishableKey);
}
