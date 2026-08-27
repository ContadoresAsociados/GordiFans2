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
const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

// ── Helper: guardar entitlement cuando se completa un pago ──
async function handleCompletedSession(postId, customerId, sessionId) {
  fastify.log.info({ postId, customerId, sessionId }, 'handleCompletedSession');
  if (!adminInitialized) {
    fastify.log.info('Firebase Admin no inicializado — modo dev');
  }
  try {
    const db    = getFirestore();
    const docId = `${customerId}_${postId}`;
    await db.collection('entitlements').doc(docId).set({
      postId, customerId, sessionId,
      grantedAt: new Date().toISOString(),
    });
    fastify.log.info('Entitlement guardado', { docId });
  } catch (err) {
    fastify.log.error(err);
  }
}

// ── Rutas ─────────────────────────────────────────────────
fastify.get('/health', async () => ({ status: 'ok', firebase: adminInitialized }));

fastify.post('/auth/verify-token', async (request, reply) => {
  if (!adminInitialized) return reply.code(503).send({ error: 'firebase admin not initialized' });
  const { idToken } = request.body || {};
  if (!idToken) return reply.code(400).send({ error: 'idToken required' });
  try {
    const { getAuth } = require('firebase-admin/auth');
    const decoded = await getAuth().verifyIdToken(idToken);
    return { uid: decoded.uid, email: decoded.email };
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
      .map(post => post.tipo === 'pagina' ? { ...post, imagen: null } : post);
  } catch (err) {
    request.log.error(err);
    return reply.code(500).send({ error: 'failed to fetch posts' });
  }
});

fastify.post('/create-checkout-session', async (request, reply) => {
  const { postId, amount, currency = 'mxn', success_url, cancel_url, customerEmail } = request.body || {};
  if (!postId || !amount) return reply.code(400).send({ error: 'postId y amount requeridos' });
  if (stripe) {
    try {
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        mode: 'payment',
        line_items: [{
          price_data: {
            currency,
            product_data: { name: `Acceso a ${postId}` },
            unit_amount: amount,
          },
          quantity: 1,
        }],
        metadata: { postId },
        success_url: success_url || `http://localhost:${process.env.PORT || 4000}/?checkout=success`,
        cancel_url:  cancel_url  || `http://localhost:${process.env.PORT || 4000}/?checkout=cancel`,
        customer_email: customerEmail,
      });
      return { url: session.url, id: session.id };
    } catch (err) {
      request.log.error(err);
      return reply.code(500).send({ error: 'failed to create stripe session' });
    }
  }
  // Modo dev sin Stripe
  const sessionId   = `mock_${Date.now()}`;
  const base        = `http://localhost:${process.env.PORT || 4000}`;
  const frontendBase = process.env.FRONTEND_URL || `http://localhost:${process.env.FRONTEND_PORT || 3000}`;
  const simulateUrl = `${base}/simulate-checkout?session_id=${encodeURIComponent(sessionId)}&postId=${encodeURIComponent(postId)}&customer=${encodeURIComponent(customerEmail || 'dev-user')}&redirect=${encodeURIComponent(`${frontendBase}/posts/${encodeURIComponent(postId)}/content?checkout=success`)}`;
  return { url: simulateUrl, id: sessionId };
});

fastify.post('/webhook', async (request, reply) => {
  let event;
  try {
    if (process.env.STRIPE_WEBHOOK_SECRET && stripe && process.env.STRIPE_WEBHOOK_SECRET !== 'whsec_test_temporal') {
      const sig = request.headers['stripe-signature'];
      try {
        event = stripe.webhooks.constructEvent(request.rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET);
      } catch (err) {
        request.log.error({ err }, 'Webhook signature verification failed');
        return reply.code(400).send({ error: 'invalid signature' });
      }
    } else {
      event = request.body || {};
    }
    if (event.type === 'checkout.session.completed' && event.data?.object) {
      const session  = event.data.object;
      const postId   = session.metadata?.postId;
      const customer = session.customer || session.customer_details?.email || session.customer_email || 'unknown';
      await handleCompletedSession(postId, customer, session.id);
    }
  } catch (err) {
    request.log.error(err);
    return reply.code(500).send({ error: 'webhook handling error' });
  }
  return { received: true };
});

fastify.get('/simulate-checkout', async (request, reply) => {
  const { session_id: sessionId, postId, customer } = request.query || {};
  if (!sessionId || !postId) return reply.code(400).send('missing session or postId');
  await handleCompletedSession(postId, customer || 'dev-user', sessionId);
  return { redirect: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/?checkout=success` };
});

fastify.get('/entitlements', async (request, reply) => {
  const { customer } = request.query || {};
  if (!customer) return reply.code(400).send({ error: 'customer query required' });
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

// Helper: check entitlement
async function hasEntitlement(customerId, postId) {
  if (!adminInitialized) {
    return customerId === 'dev-user' && postId === 'post-1';
  }
  try {
    const db = getFirestore();
    const docId = `${customerId}_${postId}`;
    const doc = await db.collection('entitlements').doc(docId).get();
    return doc.exists;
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
  // fallback to query param
  return request.query && request.query.customer;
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