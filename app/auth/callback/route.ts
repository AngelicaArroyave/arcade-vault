import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/app/_lib/supabase/server";
import { usernameFromProvider } from "@/app/_lib/auth-validation";

// Solo rutas internas: empieza por "/" y no por "//" ni "/\" (open redirect).
function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) {
    return "/";
  }
  return raw;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // OAuth: si no hay username, se deriva del nombre/login del proveedor.
      const { data } = await supabase.auth.getUser();
      const meta = (data.user?.user_metadata ?? {}) as Record<string, unknown>;
      if (data.user && typeof meta.username !== "string") {
        const raw = [meta.user_name, meta.preferred_username, meta.full_name, meta.name].find(
          (v): v is string => typeof v === "string" && v.length > 0,
        );
        // Si falla, la sesión sigue válida: el nombre cae a "JUGADOR" y se edita en /perfil.
        await supabase.auth.updateUser({ data: { username: usernameFromProvider(raw) } });
      }
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/auth?error=callback`);
}
