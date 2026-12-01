import type { ContactInput } from "./contact-validation";

// Envío simulado. Único punto a reemplazar al integrar un proveedor real.
export async function sendContactEmail(input: ContactInput): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 1200));

  const domain = input.email.split("@").pop()?.toLowerCase();
  if (domain === "fail.test") {
    throw new Error("SIMULATED_SEND_FAILURE");
  }

  if (process.env.NODE_ENV !== "production") {
    const { name, email, msg } = input;
    console.log("[contact:simulated]", { name, email, msg });
  }
}
