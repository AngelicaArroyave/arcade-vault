import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ForgotForm } from "../../_components/forgot-form";
import { createClient } from "../../_lib/supabase/server";

async function ForgotGate() {
  await connection(); // opta por render dinámico: getClaims usa Date.now()
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) redirect("/");
  return <ForgotForm />;
}

export default function ForgotPage() {
  return (
    <Suspense fallback={null}>
      <ForgotGate />
    </Suspense>
  );
}
