const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const fastify = require('fastify')({ logger: true });
const cors = require('@fastify/cors');

fastify.register(cors, { origin: true });

fastify.addContentTypeParser('application/json', { parseAs: 'buffer' }, function (req, body, done) {
  try {
    req.rawBody = body;
    const json = JSON.parse(body.toString());
    done(null, json);
  } catch (err) {
    done(err, undefined);
  }
});

// ── Firebase Admin ────────────────────────────────────────
const { initializeApp: initAdmin, cert } = require('firebase-admin/app');
const { getFirestore }                   = require('firebase-admin/firestore');
const { getStorage }                     = require('firebase-admin/storage');
let adminInitialized = false;
const fs = require('fs');
const serviceAccountPath = path.resolve(__dirname, 'service-account.json');

let firebaseCredential = null;
if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  try {
    firebaseCredential = cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
  } catch (err) {
    console.error('❌ FIREBASE_SERVICE_ACCOUNT_JSON inválido:', err);
  }
} else if (fs.existsSync(serviceAccountPath)) {
  firebaseCredential = cert(require(serviceAccountPath));
}

if (firebaseCredential) {
  try {
    initAdmin({
      credential: firebaseCredential,
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
    });
    adminInitialized = true;
    console.log('✅ Firebase Admin inicializado correctamente');
  } catch (err) {
    console.error('❌ Error inicializando Firebase Admin:', err);
  }
}

// ── Stripe ────────────────────────────────────────────────
const Stripe = require('stripe');
const { validateUserPayload, validateAuthRegisterPayload, validatePostPayload, validateCheckoutPayload, validateEntitlementPayload, validateModerationDecisionPayload, isAdminForModeration } = require('./validators');
const { buildEntitlementKeys, normalizePlanTier } = require('../utils/customerIdentity');
const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

// Pagos simulados: solo en desarrollo local. En producción (NODE_ENV=production)
// nunca se aceptan webhooks sin firma ni se otorgan accesos por /simulate-checkout.
const devPaymentsEnabled = process.env.NODE_ENV !== 'production' && process.env.SIMULATE_CHECKOUT !== 'false';

// ── Helper: guardar entitlement cuando se completa un pago ──
async function handleCompletedSession(postId, customerId, sessionId, plan = 'premium') {
  fastify.log.info({ postId, customerId, sessionId, plan }, 'handleCompletedSession');
  if (!adminInitialized) {
    fastify.log.info('Firebase Admin no inicializado — modo dev');
  }
  try {
    const db = getFirestore();
    const keys = buildEntitlementKeys(customerId, postId);
    const normalizedPlan = normalizePlanTier(plan);
    const grantedAt = new Date().toISOString();

    for (const docId of keys) {
      await db.collection('entitlements').doc(docId).set({
        postId,
        customerId,
        sessionId,
        plan: normalizedPlan,
        tier: normalizedPlan,
        active: true,
        status: 'active',
        grantedAt,
        aliases: keys,
      }, { merge: true });
      fastify.log.info('Entitlement guardado', { docId, plan: normalizedPlan });
    }
  } catch (err) {
    fastify.log.error(err);
  }
}

// Devuelve el usuario de Firebase del header Authorization, o null.
async function getAuthUser(request) {
  const authHeader = request.headers && (request.headers.authorization || request.headers.Authorization);
  if (!adminInitialized || !authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  try {
    const { getAuth } = require('firebase-admin/auth');
    return await getAuth().verifyIdToken(authHeader.split(' ')[1]);
  } catch (err) {
    fastify.log.warn('Invalid Firebase ID token');
    return null;
  }
}

// Campos de un perfil que se pueden mostrar en público.
const PUBLIC_PROFILE_FIELDS = ['nombre', 'nombreMarca', 'userType', 'tipoUsuario', 'bio', 'link', 'ubicacion', 'fotoPerfil', 'emoji', 'seguidores', 'siguiendo', 'posts', 'isCreator', 'creadoEn'];
function toPublicProfile(id, data = {}) {
  const out = { id };
  for (const key of PUBLIC_PROFILE_FIELDS) {
    if (data[key] !== undefined) out[key] = data[key];
  }
  return out;
}

// Quita la imagen de los posts de pago antes de mandarlos al público.
function toPublicPost(post) {
  const premium = post.tipo === 'pagina' || post.isPremium === true || post.visibility === 'premium';
  return premium ? { ...post, imagen: null, mediaUrl: null, isPremium: true } : post;
}

// ── Rutas ─────────────────────────────────────────────────
fastify.get('/health', async () => ({ status: 'ok', firebase: adminInitialized }));

async function getAdminSessionFromRequest(request) {
  const authHeader = request.headers && (request.headers.authorization || request.headers.Authorization);
  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  if (!adminInitialized) {
    return null;
  }

  try {
    const { getAuth } = require('firebase-admin/auth');
    const idToken = authHeader.split(' ')[1];
    const decoded = await getAuth().verifyIdToken(idToken);
    const db = getFirestore();
    const profileSnap = await db.collection('usuarios').doc(decoded.uid).get();
    const profile = profileSnap.exists ? (profileSnap.data() || {}) : {};
    const claims = decoded || {};
    const email = String(decoded.email || profile.email || '').toLowerCase();
    const adminProfile = {
      ...profile,
      email,
      claims,
      role: profile.role || profile.tipoUsuario || profile.userType || claims.role || '',
      roles: Array.isArray(profile.roles) ? profile.roles : [],
    };

    if (!isAdminForModeration(adminProfile)) {
      return null;
    }

    return { uid: decoded.uid, email, claims, profile: adminProfile };
  } catch (err) {
    fastify.log.warn(err, 'failed to verify moderation admin token');
    return null;
  }
}

fastify.post('/auth/verify-token', async (request, reply) => {
  if (!adminInitialized) return reply.code(503).send({ error: 'firebase admin not initialized' });
  const { idToken } = request.body || {};
  if (!idToken) return reply.code(400).send({ error: 'idToken required' });
  try {
    const { getAuth } = require('firebase-admin/auth');
    const decoded = await getAuth().verifyIdToken(idToken);
    const db = getFirestore();
    const profileSnap = await db.collection('usuarios').doc(decoded.uid).get();
    const profile = profileSnap.exists ? (profileSnap.data() || {}) : {};
    const adminProfile = {
      ...profile,
      email: String(decoded.email || profile.email || '').toLowerCase(),
      claims: decoded || {},
      role: profile.role || profile.tipoUsuario || profile.userType || decoded.role || '',
      roles: Array.isArray(profile.roles) ? profile.roles : [],
    };
    const isAdmin = isAdminForModeration(adminProfile);
    return { uid: decoded.uid, email: adminProfile.email, isAdmin };
  } catch (err) {
    request.log.error(err);
    return reply.code(401).send({ error: 'invalid token' });
  }
});

fastify.get('/posts', async (request, reply) => {
  if (!adminInitialized) {
    return [{ id: 'dev-1', title: 'Post de prueba', content: 'Modo desarrollo', likes: 0 }];
  }
  try {
    const db   = getFirestore();
    const snap = await db.collection('posts').orderBy('creadoEn', 'desc').limit(50).get();
    return snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .filter(post => post.estado !== 'pendiente_aprobacion')
      .map(toPublicPost);
  } catch (err) {
    request.log.error(err);
    return reply.code(500).send({ error: 'failed to fetch posts' });
  }
});

fastify.get('/posts/pending', async (request, reply) => {
  if (!adminInitialized) {
    return [];
  }
  if (!(await getAdminSessionFromRequest(request))) {
    return reply.code(403).send({ error: 'admin access required' });
  }

  try {
    const db = getFirestore();
    const snap = await db.collection('posts').get();
    const pending = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .filter(post => {
        const status = String(post?.estado || post?.status || '').trim().toLowerCase();
        return ['pendiente_aprobacion', 'pending_review', 'pending', 'pendiente'].includes(status);
      })
      .sort((a, b) => new Date(b?.creadoEn || b?.createdAt || 0) - new Date(a?.creadoEn || a?.createdAt || 0));

    return pending;
  } catch (err) {
    request.log.error(err);
    return reply.code(500).send({ error: 'failed to fetch pending posts' });
  }
});

fastify.get('/me', async (request, reply) => {
  const authHeader = request.headers && (request.headers.authorization || request.headers.Authorization);
  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return reply.code(401).send({ error: 'auth required' });
  }

  const idToken = authHeader.split(' ')[1];
  if (!adminInitialized) {
    return reply.code(503).send({ error: 'firebase admin not initialized' });
  }

  try {
    const { getAuth } = require('firebase-admin/auth');
    const decoded = await getAuth().verifyIdToken(idToken);
    const db = getFirestore();
    const snap = await db.collection('usuarios').doc(decoded.uid).get();
    return snap.exists ? { id: snap.id, ...snap.data() } : { uid: decoded.uid, email: decoded.email || null };
  } catch (err) {
    request.log.error(err);
    return reply.code(401).send({ error: 'invalid token' });
  }
});

fastify.get('/users/:id', async (request, reply) => {
  const { id } = request.params || {};
  if (!id) return reply.code(400).send({ error: 'user id required' });

  if (!adminInitialized) {
    return { uid: id, nombre: 'Usuario demo', tipoUsuario: 'fan' };
  }

  try {
    const db = getFirestore();
    const snap = await db.collection('usuarios').doc(id).get();
    if (!snap.exists) return reply.code(404).send({ error: 'user not found' });
    return toPublicProfile(snap.id, snap.data());
  } catch (err) {
    request.log.error(err);
    return reply.code(500).send({ error: 'failed to fetch user' });
  }
});

fastify.get('/users/:id/posts', async (request, reply) => {
  const { id } = request.params || {};
  if (!id) return reply.code(400).send({ error: 'user id required' });
  if (!adminInitialized) return [];
  try {
    const db = getFirestore();
    const snap = await db.collection('posts').where('userId', '==', id).limit(100).get();
    return snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .filter(post => post.estado !== 'pendiente_aprobacion')
      .sort((a, b) => new Date(b.creadoEn || b.createdAt || 0) - new Date(a.creadoEn || a.createdAt || 0))
      .map(toPublicPost);
  } catch (err) {
    request.log.error(err);
    return reply.code(500).send({ error: 'failed to fetch user posts' });
  }
});

fastify.post('/posts', async (request, reply) => {
  const authUser = await getAuthUser(request);
  if (adminInitialized && !authUser) {
    return reply.code(401).send({ error: 'auth required' });
  }
  const body = { ...(request.body || {}) };
  if (authUser) {
    // El autor siempre es quien manda el token, no lo que diga el cuerpo.
    body.uid = authUser.uid;
    body.userId = authUser.uid;
  }
  try {
    const payload = validatePostPayload(body);

    if (!adminInitialized) {
      return {
        id: `dev-post-${Date.now()}`,
        ...payload,
        createdAt: new Date().toISOString(),
      };
    }

    const db = getFirestore();
    const postDoc = {
      ...payload,
      userId: payload.uid,
      authorName: body.authorName || 'Usuario',
      authorHandle: body.authorHandle || '@usuario',
      authorPhoto: body.authorPhoto || '',
      caption: payload.caption,
      status: body.status || 'published',
      approved: body.approved ?? true,
      likesCount: 0,
      commentsCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const ref = await db.collection('posts').add(postDoc);
    return reply.code(201).send({ id: ref.id, ...postDoc });
  } catch (err) {
    request.log.error(err);
    return reply.code(400).send({ error: err.message || 'invalid post payload' });
  }
});

fastify.post('/auth/register', async (request, reply) => {
  const body = request.body || {};

  try {
    const payload = validateAuthRegisterPayload(body);
    if (!adminInitialized) {
      return reply.code(503).send({ error: 'firebase admin not initialized' });
    }

    const { getAuth } = require('firebase-admin/auth');
    const userRecord = await getAuth().createUser({
      email: payload.email,
      password: payload.password,
      displayName: payload.nombre,
    });

    const db = getFirestore();
    await db.collection('usuarios').doc(userRecord.uid).set({
      uid: userRecord.uid,
      email: payload.email,
      nombre: payload.nombre,
      tipoUsuario: payload.tipoUsuario,
      fotoPerfil: '',
      bio: '',
      link: '',
      ubicacion: '',
      isCreator: payload.tipoUsuario === 'creador' || payload.tipoUsuario === 'marca',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }, { merge: true });

    return reply.code(201).send({
      uid: userRecord.uid,
      email: payload.email,
      nombre: payload.nombre,
      tipoUsuario: payload.tipoUsuario,
    });
  } catch (err) {
    request.log.error(err);
    return reply.code(400).send({ error: err.message || 'unable to register user' });
  }
});

fastify.patch('/posts/:id/moderation', async (request, reply) => {
  try {
    const adminSession = await getAdminSessionFromRequest(request);
    if (!adminSession) {
      return reply.code(403).send({ error: 'admin access required for moderation' });
    }

    const { id } = request.params || {};
    if (!id) return reply.code(400).send({ error: 'post id required' });

    const payload = validateModerationDecisionPayload(request.body || {});
    const nextStatus = payload.status;
    const nowIso = new Date().toISOString();
    const actingUserId = adminSession.uid || payload.userId || 'admin';

    if (!adminInitialized) {
      return {
        ok: true,
        id,
        status: nextStatus,
        decision: payload.decision,
        reason: payload.reason,
        reviewedBy: actingUserId,
      };
    }

    const db = getFirestore();
    const ref = db.collection('posts').doc(id);
    await ref.update({
      estado: nextStatus,
      status: nextStatus,
      revisadoEn: nowIso,
      updatedAt: nowIso,
      reviewedBy: actingUserId,
      reviewDecision: payload.decision,
      reviewReason: payload.reason,
    });

    await db.collection('moderationAudit').add({
      postId: id,
      decision: payload.decision,
      status: nextStatus,
      reason: payload.reason,
      userId: actingUserId,
      createdAt: nowIso,
    });

    return { ok: true, id, status: nextStatus, decision: payload.decision, reason: payload.reason, reviewedBy: actingUserId };
  } catch (err) {
    request.log.error(err);
    return reply.code(400).send({ error: err.message || 'invalid moderation payload' });
  }
});

fastify.post('/create-checkout-session', async (request, reply) => {
  try {
    const payload = validateCheckoutPayload(request.body || {});
    const { postId, amount, currency = 'mxn', customerEmail } = payload;
    const plan = normalizePlanTier(request.body?.plan || request.body?.tier || 'premium');
    const success_url = request.body?.success_url || `http://localhost:${process.env.PORT || 4000}/?checkout=success`;
    const cancel_url = request.body?.cancel_url || `http://localhost:${process.env.PORT || 4000}/?checkout=cancel`;

    if (stripe) {
      try {
        const session = await stripe.checkout.sessions.create({
          payment_method_types: ['card'],
          mode: 'payment',
          line_items: [{
            price_data: {
              currency,
              product_data: { name: `Acceso ${plan} a ${postId}` },
              unit_amount: amount * 100,
            },
            quantity: 1,
          }],
          metadata: { postId, plan, tier: plan },
          success_url,
          cancel_url,
          customer_email: customerEmail,
        });
        return { url: session.url, id: session.id, plan };
      } catch (err) {
        request.log.error(err);
        return reply.code(500).send({ error: 'failed to create stripe session' });
      }
    }

    if (!devPaymentsEnabled) {
      return reply.code(503).send({ error: 'payments not configured' });
    }

    const sessionId = `mock_${Date.now()}`;
    const base = `http://localhost:${process.env.PORT || 4000}`;
    const frontendBase = process.env.FRONTEND_URL || `http://localhost:${process.env.FRONTEND_PORT || 3000}`;
    const simulateUrl = `${base}/simulate-checkout?session_id=${encodeURIComponent(sessionId)}&postId=${encodeURIComponent(postId)}&customer=${encodeURIComponent(customerEmail || 'dev-user')}&plan=${encodeURIComponent(plan)}&redirect=${encodeURIComponent(`${frontendBase}/posts/${encodeURIComponent(postId)}/content?checkout=success`)}`;
    return { url: simulateUrl, id: sessionId, plan };
  } catch (err) {
    request.log.error(err);
    return reply.code(400).send({ error: err.message || 'invalid checkout payload' });
  }
});

fastify.post('/webhook', async (request, reply) => {
  let event;
  try {
    const hasRealSecret = process.env.STRIPE_WEBHOOK_SECRET && process.env.STRIPE_WEBHOOK_SECRET !== 'whsec_test_temporal';
    if (stripe && hasRealSecret) {
      const sig = request.headers['stripe-signature'];
      try {
        event = stripe.webhooks.constructEvent(request.rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET);
      } catch (err) {
        request.log.error({ err }, 'Webhook signature verification failed');
        return reply.code(400).send({ error: 'invalid signature' });
      }
    } else if (devPaymentsEnabled) {
      event = request.body || {};
    } else {
      request.log.error('Webhook rejected: no signing secret configured in production');
      return reply.code(400).send({ error: 'webhook signing not configured' });
    }
    if (event.type === 'checkout.session.completed' && event.data?.object) {
      const session  = event.data.object;
      const postId   = session.metadata?.postId;
      const customer = session.customer || session.customer_details?.email || session.customer_email || 'unknown';
      const plan = session.metadata?.plan || session.metadata?.tier || 'premium';
      await handleCompletedSession(postId, customer, session.id, plan);
    }
  } catch (err) {
    request.log.error(err);
    return reply.code(500).send({ error: 'webhook handling error' });
  }
  return { received: true };
});

fastify.get('/simulate-checkout', async (request, reply) => {
  if (!devPaymentsEnabled) return reply.code(404).send({ error: 'not found' });
  const { session_id: sessionId, postId, customer, plan } = request.query || {};
  if (!sessionId || !postId) return reply.code(400).send('missing session or postId');
  await handleCompletedSession(postId, customer || 'dev-user', sessionId, plan || 'premium');
  return { redirect: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/?checkout=success` };
});

fastify.get('/entitlements', async (request, reply) => {
  const customer = await getCustomerFromRequest(request);
  if (!customer) return reply.code(401).send({ error: 'auth required' });
  if (!adminInitialized) return [];
  try {
    const db   = getFirestore();
    const snap = await db.collection('entitlements').where('customerId', '==', customer).get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) {
    request.log.error(err);
    return reply.code(500).send({ error: 'failed to fetch entitlements' });
  }
});

fastify.get('/entitlement/check', async (request, reply) => {
  try {
    const customer = await getCustomerFromRequest(request);
    if (!customer) return reply.code(401).send({ error: 'auth required' });
    const payload = validateEntitlementPayload({ ...(request.query || {}), customer });
    const ok = await hasEntitlement(payload.customer, payload.postId);
    return { ok, customer: payload.customer, postId: payload.postId };
  } catch (err) {
    request.log.error(err);
    return reply.code(400).send({ error: err.message || 'invalid entitlement payload' });
  }
});

// Helper: check entitlement
async function hasEntitlement(customerId, postId) {
  if (!adminInitialized) {
    return customerId === 'dev-user' && postId === 'post-1';
  }
  try {
    const db = getFirestore();
    const keys = buildEntitlementKeys(customerId, postId);

    for (const docId of keys) {
      const doc = await db.collection('entitlements').doc(docId).get();
      if (doc.exists) {
        const data = doc.data() || {};
        if (data.active === false || data.status === 'expired' || data.status === 'cancelled') {
          continue;
        }
        return true;
      }
    }

    return false;
  } catch (err) {
    fastify.log.error(err, 'failed checking entitlement');
    return false;
  }
}

// Helper: extract customer email from Authorization Bearer token or query param
async function getCustomerFromRequest(request) {
  const authHeader = request.headers && (request.headers.authorization || request.headers.Authorization);
  if (authHeader && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const idToken = authHeader.split(' ')[1];
    if (adminInitialized) {
      try {
        const { getAuth } = require('firebase-admin/auth');
        const decoded = await getAuth().verifyIdToken(idToken);
        return decoded.email || decoded.uid;
      } catch (err) {
        fastify.log.warn('Invalid Firebase ID token', err);
        return null;
      }
    }
  }
  // Sin token: solo en desarrollo se acepta ?customer=, porque cualquiera podría
  // escribir el correo de otra persona y ver su contenido pagado.
  return devPaymentsEnabled ? (request.query && request.query.customer) : null;
}

// Serve protected content URL for a post if the customer has entitlement
fastify.get('/posts/:id/content', async (request, reply) => {
  const postId = request.params.id;
  const customer = await getCustomerFromRequest(request);
  if (!customer) return reply.code(401).send({ error: 'auth required' });
  const ok = await hasEntitlement(customer, postId);
  if (!ok) return reply.code(403).send({ error: 'not entitled' });

  // If Firebase Storage is configured, generate a signed URL
  if (adminInitialized && process.env.FIREBASE_STORAGE_BUCKET) {
    try {
      const storage = getStorage();
      const bucket = storage.bucket(process.env.FIREBASE_STORAGE_BUCKET);
      const filePath = `posts/${postId}/content.jpg`;
      const file = bucket.file(filePath);
      const expires = Date.now() + 60 * 60 * 1000;
      const [url] = await file.getSignedUrl({ action: 'read', expires });
      return { url };
    } catch (err) {
      request.log.error(err);
      return reply.code(500).send({ error: 'failed to create signed url' });
    }
  }

  // Dev fallback
  return { url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/mock-content/${postId}` };
});

// Alternate endpoint: query-style access for easier clients
fastify.get('/post-content', async (request, reply) => {
  const { postId } = request.query || {};
  if (!postId) return reply.code(400).send({ error: 'postId required' });
  const customer = await getCustomerFromRequest(request);
  if (!customer) return reply.code(401).send({ error: 'auth required' });
  const ok = await hasEntitlement(customer, postId);
  if (!ok) return reply.code(403).send({ error: 'not entitled' });

  if (adminInitialized && process.env.FIREBASE_STORAGE_BUCKET) {
    try {
      const storage = getStorage();
      const bucket = storage.bucket(process.env.FIREBASE_STORAGE_BUCKET);
      const filePath = `posts/${postId}/content.jpg`;
      const file = bucket.file(filePath);
      const expires = Date.now() + 60 * 60 * 1000;
      const [url] = await file.getSignedUrl({ action: 'read', expires });
      return { url };
    } catch (err) {
      request.log.error(err);
      return reply.code(500).send({ error: 'failed to create signed url' });
    }
  }

  return { url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/mock-content/${postId}` };
});

// ── Arrancar servidor ─────────────────────────────────────
const start = async () => {
  try {
    const port = parseInt(process.env.PORT) || 4000;
    await fastify.listen({ port, host: '0.0.0.0' });
    console.log(`🚀 Servidor corriendo en http://localhost:${port}`);
    try {
      await fastify.ready();
      console.log('\nRutas registradas:\n');
      console.log(fastify.printRoutes());
    } catch (err) {
      console.error('error printing routes', err);
    }
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();