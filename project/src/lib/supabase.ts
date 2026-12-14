import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createLocalClient } from '@/lib/localBackend';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

/**
 * True when no Supabase project is configured, in which case RoomRevive keeps
 * every project, photo and account on this device (IndexedDB + localStorage).
 */
export const isLocalMode = !supabaseUrl || !supabaseAnonKey;

export const storageModeLabel = isLocalMode ? 'On-device storage' : 'Cloud sync (Supabase)';

export const supabase: SupabaseClient = isLocalMode
  ? (createLocalClient() as unknown as SupabaseClient)
  : createClient(supabaseUrl as string, supabaseAnonKey as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
