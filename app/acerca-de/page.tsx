import Link from "next/link";

export default function AcercaDePage() {
  return (
    <div
      className="fade-in"
      style={{ textAlign: "center", padding: "96px 24px" }}
    >
      <div
        className="pixel neon-yellow"
        style={{ fontSize: 28, marginBottom: 16 }}
      >
        PRÓXIMAMENTE
      </div>
      <div
        className="pixel neon-cyan"
        style={{ fontSize: 14, marginBottom: 16 }}
      >
        ACERCA DE ARCADE VAULT
      </div>
      <p style={{ color: "var(--ink-faint)", marginBottom: 32 }}>
        Esta pantalla aún está en construcción.
      </p>
      <Link href="/" className="btn">
        VOLVER AL INICIO
      </Link>
    </div>
  );
}
