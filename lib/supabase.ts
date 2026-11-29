import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Client-side / public Supabase client
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

let serviceClient: SupabaseClient<any, 'public', any> | null = null;

// Server-side admin Supabase client with Service Role Key (bypasses RLS) - Singleton to avoid client churn
export const getServiceSupabase = (): SupabaseClient<any, 'public', any> => {
  if (serviceClient) return serviceClient;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || supabaseAnonKey;
  serviceClient = createClient<any, 'public', any>(supabaseUrl, serviceKey, {
    auth: {
      persistSession: false,
    },
  });
  return serviceClient;
};
