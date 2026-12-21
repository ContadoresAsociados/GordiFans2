"use client";

import Link from "next/link";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebaseClient";

export default function SiteHeader() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u);
        setReady(true);
      }),
    [],
  );

  return (
    <header className="sticky top-0 z-40 border-b border-plum-900/10 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
        <Link href="/" className="text-2xl font-extrabold tracking-tight text-plum-950">
          Gordi<span className="text-rose-600">Fans</span>
        </Link>
        <nav className="flex items-center gap-3 text-sm">
          {ready && !user && (
            <>
              <Link href="/entrar" className="rounded-full px-4 py-2 font-medium text-plum-900 hover:bg-plum-50">
                Iniciar sesión
              </Link>
              <Link href="/entrar?modo=registro" className="rounded-full bg-rose-600 px-4 py-2 font-semibold text-white hover:bg-rose-500">
                Crear cuenta
              </Link>
            </>
          )}
          {ready && user && (
            <>
              <Link href={`/c/${user.uid}`} className="rounded-full px-4 py-2 font-medium text-plum-900 hover:bg-plum-50">
                Mi perfil
              </Link>
              <button onClick={() => signOut(auth)} className="rounded-full border border-plum-900/20 px-4 py-2 font-medium text-plum-900 hover:bg-plum-50">
                Salir
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
