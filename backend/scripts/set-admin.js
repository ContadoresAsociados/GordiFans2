// Da (o quita) permisos de moderación a un usuario de Firebase.
// Uso, desde la carpeta backend:
//   node scripts/set-admin.js correo@dominio.com          -> lo hace admin
//   node scripts/set-admin.js correo@dominio.com --quitar -> le quita el permiso
// Necesita backend/service-account.json (o FIREBASE_SERVICE_ACCOUNT_JSON).
// El usuario debe cerrar sesión y volver a entrar para que el cambio aplique.
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const fs = require('fs');
const { initializeApp, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

const email = process.argv[2];
const remove = process.argv.includes('--quitar');
if (!email) {
  console.error('Uso: node scripts/set-admin.js correo@dominio.com [--quitar]');
  process.exit(1);
}

const localPath = path.resolve(__dirname, '..', 'service-account.json');
const svc = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
  ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
  : fs.existsSync(localPath) ? require(localPath) : null;
if (!svc) {
  console.error('No encontré credenciales de Firebase (service-account.json).');
  process.exit(1);
}
initializeApp({ credential: cert(svc) });

(async () => {
  const user = await getAuth().getUserByEmail(email);
  const claims = { ...(user.customClaims || {}) };
  if (remove) delete claims.admin; else claims.admin = true;
  await getAuth().setCustomUserClaims(user.uid, claims);
  console.log(`${remove ? 'Quitado' : 'Asignado'} permiso de admin a ${email} (uid ${user.uid}).`);
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
