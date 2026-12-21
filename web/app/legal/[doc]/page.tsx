import { notFound } from "next/navigation";

const docs: Record<string, string> = {
  terminos: "Términos y condiciones",
  privacidad: "Aviso de privacidad",
  reembolsos: "Precios y reembolsos",
  quejas: "Quejas y retiro de contenido",
  contacto: "Contacto",
};

export function generateStaticParams() {
  return Object.keys(docs).map((doc) => ({ doc }));
}

export default async function LegalPage({ params }: PageProps<"/legal/[doc]">) {
  const { doc } = await params;
  const title = docs[doc];
  if (!title) notFound();

  return (
    <main className="mx-auto max-w-3xl px-5 py-14">
      <h1 className="text-3xl font-extrabold">{title}</h1>
      <p className="mt-6 text-zinc-600">
        Estamos terminando este documento y lo publicaremos aquí antes de abrir los pagos.
        Mientras tanto, si necesitas reportar contenido o tienes dudas, escríbenos a{" "}
        <a href="mailto:contacto@gordifans.com.mx" className="font-medium text-rose-600 underline">contacto@gordifans.com.mx</a>.
      </p>
    </main>
  );
}
