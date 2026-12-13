"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "../_providers/session-provider";
import { UserAvatar } from "./user-avatar";

type Section = "inicio" | "biblioteca" | "salon" | "acerca" | "auth" | "perfil";

function sectionOf(pathname: string): Section | null {
  if (pathname === "/") return "inicio";
  if (pathname.startsWith("/acerca-de")) return "acerca";
  if (pathname.startsWith("/biblioteca") || pathname.startsWith("/juegos"))
    return "biblioteca";
  if (pathname.startsWith("/salon")) return "salon";
  if (pathname.startsWith("/auth")) return "auth";
  if (pathname.startsWith("/perfil")) return "perfil";
  return null;
}

export function Nav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { user, signOut } = useSession();

  const current = sectionOf(pathname);
  const cls = (s: Section) => (current === s ? "active" : undefined);
  const close = () => setOpen(false);

  return (
    <>
      <nav className="av-nav">
        <Link href="/" className="logo" onClick={close}>
          <div className="logo-mark"></div>
          <div className="logo-text neon-cyan">
            ARCADE <span className="neon-magenta">VAULT</span>
          </div>
        </Link>
        <div className="links">
          <Link href="/" className={cls("inicio")}>
            Inicio
          </Link>
          <Link href="/biblioteca" className={cls("biblioteca")}>
            Biblioteca
          </Link>
          <Link href="/salon" className={cls("salon")}>
            Salón de la Fama
          </Link>
          <Link href="/acerca-de" className={cls("acerca")}>
            Acerca de
          </Link>
        </div>
        <div className="spacer"></div>
        <div className="coin-counter">
          <span className="coin"></span>
          <span>CRÉDITOS · 03</span>
        </div>
        {user ? (
          <>
            <Link
              href="/perfil"
              className={"nav-avatar" + (current === "perfil" ? " active" : "")}
              aria-label={`Perfil de ${user.name}`}
              title={user.name}
            >
              <UserAvatar user={user} />
            </Link>
            <button className="btn ghost auth-btn logout" onClick={signOut}>
              SALIR
            </button>
          </>
        ) : (
          <Link href="/auth" className="btn auth-btn">
            Iniciar Sesión
          </Link>
        )}
        <button
          className="btn ghost hamburger"
          onClick={() => setOpen(true)}
          aria-label="Menú"
        >
          ≡
        </button>
      </nav>

      <div
        className={"av-mobile-backdrop" + (open ? " open" : "")}
        onClick={close}
      ></div>
      <aside className={"av-mobile-panel" + (open ? " open" : "")}>
        <div
          className="pixel neon-cyan"
          style={{ fontSize: 11, marginBottom: 16 }}
        >
          MENÚ
        </div>
        <Link href="/" className={cls("inicio")} onClick={close}>
          Inicio
        </Link>
        <Link href="/biblioteca" className={cls("biblioteca")} onClick={close}>
          Biblioteca
        </Link>
        <Link href="/salon" className={cls("salon")} onClick={close}>
          Salón de la Fama
        </Link>
        <Link href="/acerca-de" className={cls("acerca")} onClick={close}>
          Acerca de
        </Link>
        {user ? (
          <>
            <Link href="/perfil" className={cls("perfil")} onClick={close}>
              Perfil · {user.name}
            </Link>
            <a
              href="#salir"
              onClick={(e) => {
                e.preventDefault();
                close();
                void signOut();
              }}
            >
              Salir
            </a>
          </>
        ) : (
          <Link href="/auth" className={cls("auth")} onClick={close}>
            Iniciar Sesión
          </Link>
        )}
        <div style={{ flex: 1 }}></div>
        <div
          className="pixel"
          style={{
            fontSize: 9,
            color: "var(--ink-faint)",
            letterSpacing: "0.16em",
          }}
        >
          CRÉDITOS · 03
        </div>
      </aside>
    </>
  );
}
