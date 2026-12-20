# GordiFans — Web + Backend Stack

Arquitectura escalable con **Next.js** (web), **Fastify** (backend) y **Firebase** (auth + Firestore).

## Estructura

```
GordiFans2/
├── App.js                 # App Expo (Android/iOS/Web)
├── backend/               # Servidor Fastify (Node.js)
│   ├── index.js
│   ├── package.json
│   ├── .env.example
│   └── node_modules/
├── web/                   # Frontend Next.js (TypeScript)
│   ├── app/
│   ├── lib/
│   ├── utils/
│   ├── package.json
│   ├── .env.local.example
│   └── node_modules/
├── utils/
│   └── socialLogic.js     # Utilidades compartidas
└── package.json           # Root (Expo)
```

---

## Desarrollo Local

### 1. Backend (Fastify)

**Instalación:**
```bash
cd backend
npm install
```

**Variables de entorno (.env):**
```
PORT=4000
# GOOGLE_APPLICATION_CREDENTIALS=./service-account.json
```

**Desarrollo:**
```bash
cd backend
node index.js
```

**Endpoints:**
- `GET /health` — estado del servidor
- `GET /posts` — lista de posts (retorna `[]` si Firebase no está configurado)
- `POST /auth/verify-token` — verifica `idToken` de Firebase (requiere `GOOGLE_APPLICATION_CREDENTIALS`)

---

### 2. Frontend (Next.js + TypeScript)

**Instalación:**
```bash
cd web
npm install
```

**Variables de entorno (.env.local):**
```
NEXT_PUBLIC_API_URL=http://localhost:4000

# Firebase client (opcional, con valores por defecto de GordiFans)
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

**Desarrollo:**
```bash
cd web
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

**Build:**
```bash
npm run build
npm start
```

---

## Configurar Firebase Admin (opcional)

Para usar Firestore en el backend:

1. Descarga el JSON de la cuenta de servicio desde Firebase Console → Project Settings → Service Accounts.
2. Copia a `backend/service-account.json`.
3. Actualiza `backend/.env`:
   ```
   GOOGLE_APPLICATION_CREDENTIALS=./service-account.json
   ```
4. Reinicia el backend.

---

## Despliegue

### Frontend: Vercel

```bash
cd web
npx vercel
# O copia el código a un repo GitHub y vincula a Vercel
```

**Env vars en Vercel:**
- `NEXT_PUBLIC_API_URL=https://tu-backend.railway.app` (o tu dominio)

### Backend: Railway / Render

**Railway:**
```bash
cd backend
npm install -g railway
railway login
railway init
railway up
```

**Render:**
1. Vincula tu repo GitHub.
2. Crea un "Web Service" apuntando a `backend/`.
3. Build command: `npm install`
4. Start command: `node index.js`
5. Add env var: `GOOGLE_APPLICATION_CREDENTIALS` (si aplica).

---

## Scripts útiles

**Desde raíz (GordiFans2/):**

```bash
# Arrancar todo (dev Android + backend + web)
expo start --android &
cd backend && node index.js &
cd ../web && npm run dev

# O en tabs separadas:
# Tab 1: expo start --android
# Tab 2: cd backend && node index.js
# Tab 3: cd web && npm run dev
```

---

## Stack

| Componente | Tech | Versión |
|------------|------|---------|
| **App** | Expo + React Native | 54.x + 19.x |
| **Web** | Next.js + React + TypeScript | 16.x + 19.x + 5.x |
| **Backend** | Fastify + firebase-admin | 5.x + 14.x |
| **Auth/DB** | Firebase | SDKv12.x |

---

## Próximos pasos

- [ ] Implementar rutas de posts (`POST /posts`, `PATCH /posts/:id`, `DELETE /posts/:id`)
- [ ] Implementar autenticación en web con Firebase Auth
- [ ] Sincronización en tiempo real (Firestore listeners)
- [ ] Compartir utilidades (`socialLogic.js`) entre app/web/backend
- [ ] Tests (Jest + Playwright)
- [ ] CI/CD (GitHub Actions)
