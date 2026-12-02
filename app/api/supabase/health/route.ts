import { getSupabaseEnv } from "@/app/_lib/supabase/env";
import { createClient } from "@/app/_lib/supabase/server";

// El body nunca incluye URL, llave ni el mensaje del error original.
export async function GET() {
  let env: ReturnType<typeof getSupabaseEnv>;
  try {
    env = getSupabaseEnv();
  } catch {
    return Response.json({ ok: false, error: "MISSING_ENV" }, { status: 503 });
  }

  try {
    // Crea el cliente de servidor por petición (valida el cableado con cookies()).
    await createClient();

    const res = await fetch(`${env.url}/auth/v1/health`, {
      headers: { apikey: env.publishableKey },
      cache: "no-store",
    });

    if (!res.ok) {
      return Response.json(
        { ok: false, error: "SUPABASE_UNREACHABLE" },
        { status: 502 },
      );
    }

    return Response.json({ ok: true });
  } catch {
    return Response.json(
      { ok: false, error: "SUPABASE_UNREACHABLE" },
      { status: 502 },
    );
  }
}
