"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";

const KEY = "gf_mayor_de_edad";
const EVENT = "gf-age-change";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(EVENT, callback);
  };
}

// Aviso obligatorio de mayoría de edad antes de mostrar el sitio.
export default function AgeGate() {
  // En el servidor se muestra siempre el aviso, para que nadie vea el sitio sin confirmar;
  // en el navegador se lee la confirmación guardada.
  const accepted = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY) === "1",
    () => false,
  );

  useEffect(() => {
    document.body.style.overflow = accepted ? "" : "hidden";
  }, [accepted]);

  if (accepted) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-plum-950/95 p-6 backdrop-blur" role="dialog" aria-modal="true" aria-labelledby="age-title">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-2xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-rose-600">Solo mayores de 18 años</p>
        <h2 id="age-title" className="mt-3 text-2xl font-bold text-plum-950">Este sitio tiene contenido para adultos</h2>
        <p className="mt-4 text-sm leading-relaxed text-zinc-600">
          GordiFans contiene material para adultos. Para entrar confirma que tienes 18 años o más y que el contenido
          para adultos es legal donde vives. Al continuar aceptas los{" "}
          <Link href="/legal/terminos" className="underline">Términos</Link> y el{" "}
          <Link href="/legal/privacidad" className="underline">Aviso de Privacidad</Link>.
        </p>
        <div className="mt-8 flex flex-col gap-3">
          <button
            onClick={() => {
              localStorage.setItem(KEY, "1");
              window.dispatchEvent(new Event(EVENT));
            }}
            className="rounded-full bg-rose-600 px-6 py-3 font-semibold text-white hover:bg-rose-500"
          >
            Tengo 18 años o más, entrar
          </button>
          <a href="https://www.google.com" className="rounded-full border border-zinc-300 px-6 py-3 font-semibold text-zinc-700 hover:bg-zinc-50">
            Soy menor de edad, salir
          </a>
        </div>
      </div>
    </div>
  );
}
