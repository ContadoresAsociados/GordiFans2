import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyCok54hIXIdlEJgbOlzP3PWZ1RznGXS3e8",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "gordifans-63fe2.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "gordifans-63fe2",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "gordifans-63fe2.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "930608412080",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:930608412078:web:06107eb0e67401d833443f",
};

if (!getApps().length) initializeApp(firebaseConfig);

export const auth = getAuth();
export const db = getFirestore();
