import Link from "next/link";

const links = [
  { href: "/legal/terminos", label: "Términos y condiciones" },
  { href: "/legal/privacidad", label: "Aviso de privacidad" },
  { href: "/legal/reembolsos", label: "Precios y reembolsos" },
  { href: "/legal/quejas", label: "Quejas y retiro de contenido" },
  { href: "/legal/contacto", label: "Contacto" },
];

export default function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-plum-900/10 bg-plum-950 text-plum-100">
      <div className="mx-auto max-w-5xl px-5 py-10">
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-white hover:underline">
              {l.label}
            </Link>
          ))}
        </nav>
        <p className="mt-6 text-xs leading-relaxed text-plum-300">
          Sitio exclusivo para mayores de 18 años. Todas las personas que aparecen en el contenido son mayores de edad,
          verificaron su identidad y dieron su consentimiento. © {new Date().getFullYear()} GordiFans.
        </p>
      </div>
    </footer>
  );
}
