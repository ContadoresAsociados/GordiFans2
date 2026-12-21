"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebaseClient";

type Tipo = "fan" | "creador";

// Crea el perfil con la misma forma que usa la app, si todavía no existe.
async function ensureProfile(user: User, nombre: string, tipo: Tipo) {
  const ref = doc(db, "usuarios", user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return;
  await setDoc(ref, {
    nombre: nombre || user.displayName || "Usuario",
    email: user.email || "",
    userType: "Usuario",
    tipoUsuario: tipo,
    isCreator: tipo === "creador",
    bio: "",
    link: "",
    ubicacion: "",
    fotoPerfil: user.photoURL || "",
    emoji: "👤",
    seguidores: 0,
    siguiendo: 0,
    posts: 0,
    ganado: 0,
    capa1Active: false,
    capa2Active: false,
    aceptoTerminosEn: new Date().toISOString(),
    creadoEn: new Date().toISOString(),
    origen: "web",
  });
}

function mensajeDeError(code: string): string {
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Correo o contraseña incorrectos.";
    case "auth/email-already-in-use":
      return "Ya existe una cuenta con ese correo. Inicia sesión.";
    case "auth/weak-password":
      return "La contraseña debe tener al menos 8 caracteres.";
    case "auth/invalid-email":
      return "El correo no es válido.";
    case "auth/popup-closed-by-user":
      return "";
    default:
      return "Algo salió mal. Intenta de nuevo.";
  }
}

function EntrarForm() {
  const params = useSearchParams();
  const router = useRouter();
  const [modo, setModo] = useState<"entrar" | "registro">(params.get("modo") === "registro" ? "registro" : "entrar");
  const [tipo, setTipo] = useState<Tipo>(params.get("tipo") === "creador" ? "creador" : "fan");
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acepto, setAcepto] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const registro = modo === "registro";

  const terminar = (user: User) => router.push(tipo === "creador" && registro ? `/c/${user.uid}` : "/");

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (registro && !acepto) {
      setError("Debes confirmar que eres mayor de edad y aceptar los términos.");
      return;
    }
    if (registro && password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    setBusy(true);
    try {
      if (registro) {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: nombre.trim() });
        await ensureProfile(cred.user, nombre.trim(), tipo);
        terminar(cred.user);
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        terminar(cred.user);
      }
    } catch (err) {
      setError(mensajeDeError((err as { code?: string }).code || ""));
    } finally {
      setBusy(false);
    }
  };

  const conGoogle = async () => {
    setError("");
    if (registro && !acepto) {
      setError("Debes confirmar que eres mayor de edad y aceptar los términos.");
      return;
    }
    setBusy(true);
    try {
      const cred = await signInWithPopup(auth, new GoogleAuthProvider());
      await ensureProfile(cred.user, cred.user.displayName || "", tipo);
      terminar(cred.user);
    } catch (err) {
      setError(mensajeDeError((err as { code?: string }).code || ""));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-md px-5 py-14">
      <h1 className="text-3xl font-extrabold">{registro ? "Crea tu cuenta" : "Inicia sesión"}</h1>
      <p className="mt-2 text-zinc-600">
        {registro ? "¿Ya tienes cuenta? " : "¿Aún no tienes cuenta? "}
        <button className="font-semibold text-rose-600 underline" onClick={() => { setModo(registro ? "entrar" : "registro"); setError(""); }}>
          {registro ? "Inicia sesión" : "Regístrate"}
        </button>
      </p>

      {registro && (
        <div className="mt-8 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Tipo de cuenta">
          {([
            ["fan", "Soy fan", "Sigo y apoyo a creadoras"],
            ["creador", "Soy creadora", "Publico y cobro por mi contenido"],
          ] as const).map(([value, label, desc]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={tipo === value}
              onClick={() => setTipo(value)}
              className={`rounded-2xl border p-4 text-left ${tipo === value ? "border-rose-600 bg-rose-50" : "border-zinc-200 bg-white"}`}
            >
              <span className="block font-semibold">{label}</span>
              <span className="mt-1 block text-xs text-zinc-500">{desc}</span>
            </button>
          ))}
        </div>
      )}

      <form onSubmit={enviar} className="mt-6 space-y-4">
        {registro && (
          <label className="block text-sm font-medium">
            Nombre o nombre artístico
            <input required value={nombre} onChange={(e) => setNombre(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3" />
          </label>
        )}
        <label className="block text-sm font-medium">
          Correo
          <input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3" />
        </label>
        <label className="block text-sm font-medium">
          Contraseña
          <input required type="password" autoComplete={registro ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3" />
        </label>

        {registro && (
          <label className="flex items-start gap-3 text-sm text-zinc-700">
            <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} className="mt-1 h-4 w-4" />
            <span>
              Confirmo que tengo 18 años o más y acepto los <Link href="/legal/terminos" className="underline">Términos</Link> y el{" "}
              <Link href="/legal/privacidad" className="underline">Aviso de Privacidad</Link>.
              {tipo === "creador" && " Para publicar contenido de pago tendré que verificar mi identidad."}
            </span>
          </label>
        )}

        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        <button disabled={busy} className="w-full rounded-full bg-rose-600 px-6 py-3 font-semibold text-white hover:bg-rose-500 disabled:opacity-60">
          {busy ? "Un momento…" : registro ? "Crear cuenta" : "Entrar"}
        </button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs text-zinc-400">
        <span className="h-px flex-1 bg-zinc-200" /> o <span className="h-px flex-1 bg-zinc-200" />
      </div>
      <button onClick={conGoogle} disabled={busy} className="w-full rounded-full border border-zinc-300 bg-white px-6 py-3 font-semibold hover:bg-zinc-50 disabled:opacity-60">
        Continuar con Google
      </button>
    </main>
  );
}

export default function EntrarPage() {
  return (
    <Suspense>
      <EntrarForm />
    </Suspense>
  );
}
