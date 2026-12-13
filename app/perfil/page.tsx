import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ProfileForm } from "../_components/profile-form";
import { createClient } from "../_lib/supabase/server";

// Requiere sesión; sin ella va a /auth.
async function ProfileGate() {
  await connection(); // opta por render dinámico: getClaims usa Date.now()
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/auth");

  const meta = (claims.user_metadata ?? {}) as { username?: unknown };
  const username = typeof meta.username === "string" ? meta.username : "";
  return <ProfileForm email={claims.email ?? ""} initialUsername={username} />;
}

export default function ProfilePage() {
  return (
    <Suspense fallback={null}>
      <ProfileGate />
    </Suspense>
  );
}
