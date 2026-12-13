import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ForgotForm } from "../../_components/forgot-form";
import { createClient } from "../../_lib/supabase/server";

async function ForgotGate() {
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
