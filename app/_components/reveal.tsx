"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Sección que aparece al entrar en el viewport (clase `.in`).
// Solo toca la clase dentro de useEffect: el HTML del servidor es idéntico al del cliente.
export function Reveal({
  className = "",
  as = "section",
  children,
  "aria-hidden": ariaHidden,
}: {
  className?: string;
  as?: "section" | "div";
  children: ReactNode;
  "aria-hidden"?: boolean | "true" | "false";
}) {
  const ref = useRef<HTMLElement>(null);
  const Tag = as;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (typeof IntersectionObserver === "undefined") {
      el.classList.add("in");
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as React.RefObject<HTMLDivElement>}
      className={("reveal " + className).trim()}
      aria-hidden={ariaHidden}
    >
      {children}
    </Tag>
  );
}
