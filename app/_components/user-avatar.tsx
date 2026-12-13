"use client";

import { useState } from "react";
import type { User } from "../_providers/session-provider";

function initialsOf(name: string): string {
  const parts = name.split("_").filter(Boolean);
  const raw =
    parts.length > 1 ? parts[0][0] + parts[1][0] : (parts[0] ?? "").slice(0, 2);
  return raw.toUpperCase() || "?";
}

export function UserAvatar({ user }: { user: User }) {
  // Guarda la URL que falló: si cambia la foto, se reintenta.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showPhoto = user.avatarUrl && failedUrl !== user.avatarUrl;

  if (showPhoto) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={user.avatarUrl!}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(user.avatarUrl)}
      />
    );
  }
  return <span aria-hidden="true">{initialsOf(user.name)}</span>;
}
