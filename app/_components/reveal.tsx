"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Sección que aparece al entrar en el viewport (clase `.in`).
// Solo toca la clase dentro de useEffect: el HTML del servidor es idéntico al del cliente.
export function Reveal({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);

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
    <section ref={ref} className={("reveal " + className).trim()}>
      {children}
    </section>
  );
}
