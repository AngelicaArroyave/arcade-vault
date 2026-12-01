import { sendContactEmail } from "@/app/_lib/send-contact-email";
import { validateContact, type ContactInput } from "@/app/_lib/contact-validation";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, errors: { name: "ESCRIBE TU NOMBRE", email: "ESCRIBE TU CORREO", msg: "ESCRIBE TU MENSAJE" } },
      { status: 400 },
    );
  }

  const raw = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const input: ContactInput = {
    name: typeof raw.name === "string" ? raw.name : "",
    email: typeof raw.email === "string" ? raw.email : "",
    msg: typeof raw.msg === "string" ? raw.msg : "",
  };

  const errors = validateContact(input);
  if (Object.keys(errors).length > 0) {
    return Response.json({ ok: false, errors }, { status: 400 });
  }

  try {
    await sendContactEmail({
      name: input.name.trim(),
      email: input.email.trim(),
      msg: input.msg.trim(),
    });
  } catch {
    return Response.json({ ok: false, error: "SEND_FAILED" }, { status: 502 });
  }

  return Response.json({ ok: true });
}
