import { createClient } from '@supabase/supabase-js';

// Cliente para uso no servidor (Worker). Lê só a view pública `public_athletes`.
// PUBLIC_SUPABASE_* são embutidas no build: defina-as como "Build variables" no Cloudflare.
function cliente() {
  const url = import.meta.env.PUBLIC_SUPABASE_URL as string | undefined;
  const key = import.meta.env.PUBLIC_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function atletaPorSlug(slug: string) {
  const c = cliente();
  if (!c) return null;
  const { data } = await c.from('public_athletes').select('*').eq('slug', slug).maybeSingle();
  return data as any | null;
}

export async function listarPublicos() {
  const c = cliente();
  if (!c) return [] as { slug: string }[];
  const { data } = await c.from('public_athletes').select('slug').limit(2000);
  return (data ?? []) as { slug: string }[];
}
