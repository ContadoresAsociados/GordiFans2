const { DEFAULT_GUEST_CUSTOMER_EMAIL } = require('../utils/customerIdentity');

const allowedUserTypes = new Set(['fan', 'creador', 'marca', 'admin']);
const allowedVisibility = new Set(['public', 'premium', 'brand']);
const allowedMediaTypes = new Set(['image', 'video']);

function sanitizeText(value, fallback = '') {
  const text = String(value ?? '')
    .replace(/<script[^>]*>/gi, ' ')
    .replace(/<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return text || fallback;
}

function normalizeEmail(email) {
  const value = sanitizeText(email).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    throw new Error('email inválido');
  }
  return value;
}

function validateUserPayload(payload = {}) {
  const email = normalizeEmail(payload.email);
  const nombre = sanitizeText(payload.nombre || payload.name, '');
  const tipoUsuario = String(payload.tipoUsuario || payload.userType || '').trim().toLowerCase();

  if (!nombre) {
    throw new Error('nombre requerido');
  }

  if (!allowedUserTypes.has(tipoUsuario)) {
    throw new Error('tipoUsuario inválido');
  }

  return {
    email,
    nombre,
    tipoUsuario,
  };
}

function validateAuthRegisterPayload(payload = {}) {
  const { email, nombre, tipoUsuario } = validateUserPayload(payload);
  const password = String(payload.password || '').trim();

  if (password.length < 8) {
    throw new Error('password debe tener al menos 8 caracteres');
  }

  return {
    email,
    nombre,
    tipoUsuario,
    password,
  };
}

function validatePostPayload(payload = {}) {
  const uid = sanitizeText(payload.uid, '');
  const caption = sanitizeText(payload.caption || payload.content || '');
  const mediaType = String(payload.mediaType || 'image').trim().toLowerCase();
  const visibility = String(payload.visibility || 'public').trim().toLowerCase();
  const category = sanitizeText(payload.category || 'General');
  const isPremium = Boolean(payload.isPremium);
  const price = Number(payload.price || 0);

  if (!uid) {
    throw new Error('uid requerido');
  }

  if (!caption) {
    throw new Error('caption requerida');
  }

  if (!allowedMediaTypes.has(mediaType)) {
    throw new Error('mediaType inválido');
  }

  if (!allowedVisibility.has(visibility)) {
    throw new Error('visibility inválida');
  }

  return {
    uid,
    caption,
    mediaType,
    visibility,
    category,
    isPremium,
    price,
  };
}

function validateCheckoutPayload(payload = {}) {
  const postId = sanitizeText(payload.postId || payload.post_id || '', '');
  const amount = Number(payload.amount || 0);
  const currency = String(payload.currency || 'mxn').trim().toLowerCase();
  const rawCustomerEmail = payload.customerEmail ?? payload.customer_email ?? '';
  const customerEmail = sanitizeText(rawCustomerEmail, DEFAULT_GUEST_CUSTOMER_EMAIL);

  if (!postId) {
    throw new Error('postId requerido');
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('amount inválido');
  }

  if (!/^[a-z]{3}$/.test(currency)) {
    throw new Error('currency inválido');
  }

  if (customerEmail !== DEFAULT_GUEST_CUSTOMER_EMAIL && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    throw new Error('customerEmail inválido');
  }

  return {
    postId,
    amount,
    currency,
    customerEmail,
  };
}

function validateEntitlementPayload(payload = {}) {
  const customer = sanitizeText(payload.customer || payload.customerEmail || '', '');
  const postId = sanitizeText(payload.postId || payload.post_id || '', '');

  if (!customer) {
    throw new Error('customer requerido');
  }

  if (!postId) {
    throw new Error('postId requerido');
  }

  return {
    customer,
    postId,
  };
}

function validateModerationDecisionPayload(payload = {}) {
  const rawDecision = sanitizeText(payload.decision || payload.action || payload.status || '', '');
  const decision = rawDecision.toLowerCase();
  const userId = sanitizeText(payload.userId || payload.uid || 'admin', 'admin');
  const reason = sanitizeText(
    payload.reason || payload.notes || payload.message || 'Sin motivo especificado',
    'Sin motivo especificado'
  );

  if (!['approve', 'approved', 'reject', 'rejected', 'publish', 'published'].includes(decision)) {
    throw new Error('decision inválida');
  }

  const normalizedDecision = ['approve', 'approved', 'publish', 'published'].includes(decision) ? 'approve' : 'reject';
  const status = normalizedDecision === 'approve' ? 'published' : 'rejected';

  return {
    decision: normalizedDecision,
    status,
    userId,
    reason: reason.length > 500 ? reason.slice(0, 500) : reason,
  };
}

function isAdminForModeration(profile = {}) {
  const email = sanitizeText(profile.email || '', '').toLowerCase();
  const role = sanitizeText(profile.role || profile.tipoUsuario || profile.userType || '', '').toLowerCase();
  const roles = Array.isArray(profile.roles) ? profile.roles.map((value) => sanitizeText(value, '').toLowerCase()) : [];
  const claims = profile.claims || {};
  const claimRole = String(claims.role || '').toLowerCase();
  const adminFlags = [
    claims.admin,
    claims.isAdmin,
    claims.superadmin,
    claims.moderator,
    claims.role,
    profile.isAdmin,
    profile.esAdmin,
    profile.admin,
    profile.superadmin,
    profile.moderator,
  ];

  const allowedRoles = new Set(['admin', 'moderador', 'moderator', 'superadmin']);
  const allowedEmails = new Set(['admin@gordifans.com', 'gordifans.admin@gmail.com']);

  return Boolean(
    adminFlags.some(Boolean) ||
    allowedRoles.has(role) ||
    roles.some((value) => allowedRoles.has(value)) ||
    allowedRoles.has(claimRole) ||
    allowedEmails.has(email)
  );
}

module.exports = {
  sanitizeText,
  validateUserPayload,
  validateAuthRegisterPayload,
  validatePostPayload,
  validateCheckoutPayload,
  validateEntitlementPayload,
  validateModerationDecisionPayload,
  isAdminForModeration,
  allowedUserTypes,
  allowedVisibility,
  allowedMediaTypes,
};
