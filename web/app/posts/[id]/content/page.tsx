"use client";

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { auth } from '@/lib/firebaseClient';
import { signInWithPopup, GoogleAuthProvider, onAuthStateChanged } from 'firebase/auth';

type Props = { params: { id: string } };

export default function ProtectedContent({ params }: Props) {
  const postId = params.id;
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);
  const router = useRouter();

  const getCustomerIdentifier = () => {
    if (user?.email) return user.email;
    const stored = localStorage.getItem('gordifans_guest_email');
    return stored || 'guest@demo.local';
  };

  const checkAccess = async () => {
    setLoading(true);
    setError(null);
    setUrl(null);
    try {
      const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const headers: any = { 'Content-Type': 'application/json' };
      const customer = getCustomerIdentifier();
      if (user) {
        const idToken = await user.getIdToken();
        headers['Authorization'] = `Bearer ${idToken}`;
      }
      const query = new URLSearchParams({ postId });
      if (!user) query.set('customer', customer);
      const res = await fetch(`${base}/post-content?${query.toString()}`, { headers });
      if (res.status === 403) {
        setError('No tienes acceso. Puedes comprar el contenido.');
        return;
      }
      if (!res.ok) {
        setError('Error verificando acceso');
        return;
      }
      const data = await res.json();
      setUrl(data.url);
    } catch (err) {
      console.error(err);
      setError('Error de red');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u) {
        setUser(u);
        setEmail(u.email || '');
        checkAccess();
      } else {
        setUser(null);
        setEmail('');
        const stored = localStorage.getItem('gordifans_guest_email');
        if (stored) {
          setEmail(stored);
          checkAccess();
        }
      }
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signIn = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err) {
      console.error(err);
      setError('Error en sign-in');
    }
  };

  const signOut = async () => {
    await auth.signOut();
    setUser(null);
    setEmail('');
    setUrl(null);
  };

  return (
    <div className="min-h-screen flex items-center justify-center py-12">
      <div className="max-w-2xl w-full p-6 bg-white rounded shadow">
        <h2 className="text-xl font-semibold mb-4">Contenido protegido: {postId}</h2>

        {!user && (
          <div className="mb-4">
            <button onClick={signIn} className="px-4 py-2 bg-blue-600 text-white rounded">Iniciar sesión con Google</button>
          </div>
        )}
        {user && (
          <div className="flex items-center gap-2 mb-4">
            <div className="flex-1">Conectado como <strong>{email}</strong></div>
            <button onClick={checkAccess} disabled={loading} className="px-4 py-2 bg-blue-600 text-white rounded">{loading ? 'Comprobando...' : 'Comprobar acceso'}</button>
            <button onClick={signOut} className="px-3 py-2 bg-zinc-200 text-zinc-700 rounded">Cerrar sesión</button>
          </div>
        )}

        {error && (
          <div className="mb-4 text-red-600">{error}</div>
        )}

        {url && (
          <div>
            <p className="mb-2 text-zinc-600">Acceso concedido. Enlace al contenido:</p>
            <a className="text-blue-600 underline" href={url} target="_blank" rel="noreferrer">Abrir contenido</a>
            <div className="mt-4">
              <img src={url} alt="protected" className="max-w-full rounded" />
            </div>
          </div>
        )}

        {!url && !error && (
          <div className="mt-4 text-zinc-600">Introduce tu email y pulsa "Comprobar acceso".</div>
        )}

        {error && (
          <div className="mt-6">
            <button onClick={() => router.push(`/buy/${postId}`)} className="px-4 py-2 bg-green-600 text-white rounded">Comprar acceso</button>
          </div>
        )}
      </div>
    </div>
  );
}
