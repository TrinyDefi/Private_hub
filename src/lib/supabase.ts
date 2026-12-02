import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | null = null

export function getSupabase(): SupabaseClient | null {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  if (!url || !key) return null
  if (!client) client = createClient(url, key)
  return client
}

export const isCloudEnabled = () =>
  Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)

export interface EncryptedRow {
  id: string
  user_id: string
  encrypted_content: string
  iv: string
  title_encrypted: string | null
  is_vault: boolean
  folder: string
  tags: string[]
  updated_at: string
}
