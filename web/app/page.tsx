import Link from "next/link";
import PostList from "@/components/PostList";

export default function Home() {
  return (
    <main>
      <section className="bg-gradient-to-br from-plum-950 via-plum-900 to-rose-700 text-white">
        <div className="mx-auto max-w-5xl px-5 py-16 md:py-20">
          <h1 className="max-w-2xl text-4xl font-extrabold leading-tight md:text-5xl">
            Creadoras curvy, contenido exclusivo y sin filtros.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-plum-100">
            Apoya directamente a las creadoras que te gustan y desbloquea lo que solo comparten aquí.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/entrar?modo=registro" className="rounded-full bg-white px-6 py-3 font-semibold text-plum-950 hover:bg-rose-50">
              Crear cuenta gratis
            </Link>
            <Link href="/entrar?modo=registro&tipo=creador" className="rounded-full border border-white/40 px-6 py-3 font-semibold text-white hover:bg-white/10">
              Soy creadora
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-2xl px-5 py-10">
        <h2 className="mb-6 text-xl font-bold">Lo más reciente</h2>
        <PostList path="/posts" empty="Todavía no hay publicaciones." />
      </section>
    </main>
  );
}
