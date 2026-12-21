"use client";

import { useParams } from 'next/navigation';
import { onAuthStateChanged } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { auth } from '@/lib/firebaseClient';

export default function BuyPage() {
  const params = useParams<{ id: string }>();
  const [loading, setLoading] = useState(false);
  const [customerEmail, setCustomerEmail] = useState('guest@demo.local');
  const postId = params.id;

  useEffect(() => {
    const saved = localStorage.getItem('gordifans_guest_email');
    const initialEmail = saved || 'guest@demo.local';
    setCustomerEmail(initialEmail);

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      const nextEmail = user?.email || initialEmail;
      setCustomerEmail(nextEmail);
      if (!user && nextEmail !== 'guest@demo.local') {
        localStorage.setItem('gordifans_guest_email', nextEmail);
      }
    });

    return () => unsubscribe();
  }, []);

  const handleBuy = async () => {
    const emailToUse = customerEmail.trim() || 'guest@demo.local';
    localStorage.setItem('gordifans_guest_email', emailToUse);
    setLoading(true);
    try {
      const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const body = { postId, amount: 499, currency: 'usd', customerEmail: emailToUse };
      const res = await fetch(`${base}/create-checkout-session`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        alert('Failed to create checkout session');
      }
    } catch (err) {
      console.error(err);
      alert('Error creating session');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="max-w-md w-full p-6 bg-white rounded shadow">
        <h2 className="text-xl font-semibold mb-4">Comprar acceso</h2>
        <p className="mb-4">Acceso al contenido exclusivo: <strong>{postId}</strong></p>
        <p className="mb-4">Precio: $4.99</p>
        <label className="block mb-3 text-sm font-medium text-zinc-700">
          Correo del comprador
          <input
            type="email"
            value={customerEmail}
            onChange={(event) => setCustomerEmail(event.target.value)}
            className="mt-1 w-full rounded border border-zinc-300 px-3 py-2"
            placeholder="tu@email.com"
          />
        </label>
        <button onClick={handleBuy} disabled={loading} className="px-4 py-2 bg-blue-600 text-white rounded">
          {loading ? 'Procesando...' : 'Comprar por $4.99'}
        </button>
      </div>
    </div>
  );
}
