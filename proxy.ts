import type { NextRequest } from "next/server";
import { updateSession } from "@/app/_lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Excluye estáticos, imágenes optimizadas, favicon y assets de public/.
    "/((?!_next/static|_next/image|favicon.ico|games/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp3|ogg|wav|ico)$).*)",
  ],
};
