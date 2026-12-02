// Acceso estático a process.env: Next solo inlinea NEXT_PUBLIC_* en el cliente
// si se leen así (no con process.env[name]).
export function getSupabaseEnv(): { url: string; publishableKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  const missing: string[] = [];
  if (!url) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!publishableKey) missing.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");

  if (!url || !publishableKey) {
    throw new Error(
      `Faltan variables de entorno de Supabase: ${missing.join(", ")}. Defínelas en .env.local (ver .env.example).`,
    );
  }

  return { url, publishableKey };
}
