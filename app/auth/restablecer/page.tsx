import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ResetForm } from "../../_components/reset-form";
import { createClient } from "../../_lib/supabase/server";

// Requiere la sesión de recuperación creada por /auth/callback.
async function ResetGate() {
  await connection(); // opta por render dinámico: getClaims usa Date.now()
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/auth");
  return <ResetForm />;
}

export default function ResetPage() {
  return (
    <Suspense fallback={null}>
      <ResetGate />
    </Suspense>
  );
}
