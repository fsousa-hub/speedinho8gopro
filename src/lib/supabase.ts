import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.PUBLIC_SUPABASE_URL as string | undefined;
const key = import.meta.env.PUBLIC_SUPABASE_ANON_KEY as string | undefined;

export const configurado = Boolean(url && key);
// A chave "anon" é pública por design; a segurança vem das políticas RLS (supabase/schema.sql).
export const supabase = configurado ? createClient(url!, key!) : null;
