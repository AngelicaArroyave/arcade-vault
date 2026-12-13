import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AuthForm } from "../_components/auth-form";
import { createClient } from "../_lib/supabase/server";

// La sesión se lee en servidor dentro de Suspense: el resto de la página
// sigue prerenderizada (cacheComponents).
async function AuthGate({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await connection(); // opta por render dinámico: getClaims usa Date.now()
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) redirect("/");

  const { error } = await searchParams;
  return <AuthForm callbackError={error === "callback"} />;
}

export default function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <AuthGate searchParams={searchParams} />
    </Suspense>
  );
}
