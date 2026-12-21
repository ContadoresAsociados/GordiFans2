"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import PostList from "@/components/PostList";
import { API_BASE, type PublicProfile } from "@/lib/api";

export default function CreatorProfilePage() {
  const { uid } = useParams<{ uid: string }>();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE}/users/${encodeURIComponent(uid)}`)
      .then((res) => {
        if (!res.ok) throw new Error("not found");
        return res.json();
      })
      .then(setProfile)
      .catch(() => setNotFound(true));
  }, [uid]);

  if (notFound) {
    return <main className="mx-auto max-w-2xl px-5 py-20 text-center text-zinc-500">Este perfil no existe o ya no está disponible.</main>;
  }
  if (!profile) {
    return <main className="mx-auto max-w-2xl px-5 py-20 text-center text-zinc-500">Cargando perfil…</main>;
  }

  const name = profile.nombreMarca || profile.nombre || "Creadora";
  return (
    <main>
      <section className="h-40 bg-gradient-to-r from-plum-900 to-rose-600 md:h-52" />
      <section className="mx-auto max-w-2xl px-5">
        <div className="-mt-14 flex items-end gap-4">
          {profile.fotoPerfil ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.fotoPerfil} alt="" className="h-28 w-28 rounded-full border-4 border-white object-cover shadow" />
          ) : (
            <div className="flex h-28 w-28 items-center justify-center rounded-full border-4 border-white bg-rose-100 text-4xl shadow">
              {profile.emoji || name.slice(0, 1)}
            </div>
          )}
        </div>
        <h1 className="mt-4 text-3xl font-extrabold">{name}</h1>
        {profile.ubicacion && <p className="text-sm text-zinc-500">{profile.ubicacion}</p>}
        {profile.bio && <p className="mt-3 whitespace-pre-line text-zinc-700">{profile.bio}</p>}
        <div className="mt-4 flex gap-6 text-sm text-zinc-600">
          <span><strong className="text-plum-950">{profile.posts ?? 0}</strong> publicaciones</span>
          <span><strong className="text-plum-950">{profile.seguidores ?? 0}</strong> seguidores</span>
        </div>
        <button
          disabled
          title="Las suscripciones se activan muy pronto"
          className="mt-6 w-full cursor-not-allowed rounded-full bg-rose-600/60 px-6 py-3 font-semibold text-white"
        >
          Suscribirme (muy pronto)
        </button>
      </section>
      <section className="mx-auto max-w-2xl px-5 py-10">
        <PostList path={`/users/${encodeURIComponent(uid)}/posts`} empty="Esta creadora aún no ha publicado." />
      </section>
    </main>
  );
}
