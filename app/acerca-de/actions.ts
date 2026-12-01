"use server";

import { sendContactEmail } from "@/app/_lib/send-contact-email";
import { validateContact, type ContactErrors, type ContactInput } from "@/app/_lib/contact-validation";

export type ContactState =
  | { status: "idle" }
  | { status: "success"; name: string }
  | { status: "invalid"; errors: ContactErrors }
  | { status: "error" };

function field(form: FormData, key: keyof ContactInput): string {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

export async function sendContactAction(
  _prev: ContactState,
  form: FormData,
): Promise<ContactState> {
  const input: ContactInput = {
    name: field(form, "name").trim(),
    email: field(form, "email").trim(),
    msg: field(form, "msg").trim(),
  };

  const errors = validateContact(input);
  if (Object.keys(errors).length > 0) {
    return { status: "invalid", errors };
  }

  try {
    await sendContactEmail(input);
  } catch {
    return { status: "error" };
  }

  return { status: "success", name: input.name };
}
