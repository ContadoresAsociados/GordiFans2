function normalizePostStatus(value = '') {
  const raw = String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[_\-\s]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const aliases = {
    published: ['publicado', 'published', 'approved', 'aprobado'],
    pending: ['pendiente_aprobacion', 'pending_review', 'pending', 'pendiente'],
    rejected: ['rechazada', 'rejected', 'denegada', 'declined'],
    draft: ['draft', 'borrador'],
  };

  for (const [canonical, values] of Object.entries(aliases)) {
    if (values.includes(raw)) {
      return canonical;
    }
  }

  return raw;
}

function normalizeReviewState(state = 'all') {
  const normalized = normalizePostStatus(state);
  if (normalized === 'pending' || normalized === 'pending_review') return 'pending';
  if (normalized === 'published' || normalized === 'approved') return 'published';
  if (normalized === 'rejected' || normalized === 'rejected') return 'rejected';
  if (normalized === 'all') return 'all';
  return normalized || 'all';
}

function getCreatorReviewSummary(posts = [], userId = null) {
  const ownerPosts = (Array.isArray(posts) ? posts : []).filter((post) => {
    if (!userId) return true;
    return String(post?.userId || post?.uid || '') === String(userId);
  });

  const approvedCount = ownerPosts.filter((post) => normalizePostStatus(post?.estado || post?.status) === 'published').length;
  const pendingCount = ownerPosts.filter((post) => normalizePostStatus(post?.estado || post?.status) === 'pending').length;

  return {
    totalCount: ownerPosts.length,
    approvedCount,
    pendingCount,
    hasPending: pendingCount > 0,
  };
}

function getModerationQueue(posts = [], userId = null) {
  const candidatePosts = (Array.isArray(posts) ? posts : []).filter((post) => {
    if (normalizePostStatus(post?.estado || post?.status) !== 'pending') return false;
    if (!userId) return true;
    return String(post?.userId || post?.uid || '') === String(userId);
  });

  return candidatePosts.sort((a, b) => new Date(b?.creadoEn || b?.createdAt || 0) - new Date(a?.creadoEn || a?.createdAt || 0));
}

function getVisiblePostsForUser(posts = [], userId = null) {
  const visiblePosts = (Array.isArray(posts) ? posts : []).filter((post) => {
    const status = normalizePostStatus(post?.estado || post?.status || 'publicado');
    const authorId = String(post?.userId || post?.uid || '');
    const isOwner = !!userId && authorId === String(userId);

    if (isOwner) {
      return ['published', 'pending', 'rejected', 'draft', ''].includes(status);
    }

    return ['published', ''].includes(status);
  });

  return visiblePosts.sort((a, b) => new Date(b?.creadoEn || b?.createdAt || 0) - new Date(a?.creadoEn || a?.createdAt || 0));
}

function getPostsByReviewState(posts = [], userId = null, state = 'all') {
  const safeState = normalizeReviewState(state);

  return (Array.isArray(posts) ? posts : []).filter((post) => {
    const authorId = String(post?.userId || post?.uid || '');
    const currentState = normalizePostStatus(post?.estado || post?.status || 'publicado');

    if (userId && authorId !== String(userId)) {
      return false;
    }

    if (safeState === 'all') {
      return true;
    }

    return currentState === safeState;
  });
}

function normalizePlanTierForAccess(value = '') {
  const normalized = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/['\"]+/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_');

  if (!normalized) return 'fan';
  if (['vip', 'vip_plus', 'premium_vip'].includes(normalized)) return 'vip';
  if (['fan', 'basic', 'starter', 'free', 'standard'].includes(normalized)) return 'fan';
  if (['premium', 'premium_plus', 'pro', 'pro_plus', 'plus'].includes(normalized)) return 'premium';
  if (normalized.includes('vip')) return 'vip';
  if (normalized.includes('fan')) return 'fan';
  if (normalized.includes('premium') || normalized.includes('pro')) return 'premium';
  return 'fan';
}

function canAccessPremiumContent({ userId = null, post = {}, entitlements = {} } = {}) {
  if (!post || !post.id) return false;

  const ownerId = String(post?.userId || post?.uid || '');
  const isOwner = userId && ownerId === String(userId);
  if (isOwner) return true;

  const postKey = String(post.id);
  const rawEntitlement = entitlements?.[postKey] ?? entitlements?.[String(post.id)] ?? null;

  if (!rawEntitlement) {
    return false;
  }

  const normalized = typeof rawEntitlement === 'object'
    ? rawEntitlement
    : { active: Boolean(rawEntitlement) };

  const status = String(normalized.status || normalized.state || '').toLowerCase();
  if (['cancelled', 'canceled', 'expired', 'inactive'].includes(status)) {
    return false;
  }

  const isActive = Boolean(normalized.active ?? normalized.enabled ?? normalized.granted ?? normalized.valid ?? rawEntitlement);
  if (!isActive) return false;

  const explicitTier = post?.tier || post?.plan || post?.premiumTier || post?.level;
  if (!explicitTier) return true;

  const requiredTier = normalizePlanTierForAccess(explicitTier);
  const entitlementTier = normalizePlanTierForAccess(normalized.plan || normalized.tier || normalized.level || normalized.subscription || 'fan');

  if (requiredTier === 'vip') {
    return entitlementTier === 'vip';
  }

  return ['fan', 'premium', 'vip'].includes(entitlementTier);
}

module.exports = {
  normalizePostStatus,
  normalizeReviewState,
  getCreatorReviewSummary,
  getModerationQueue,
  getVisiblePostsForUser,
  getPostsByReviewState,
  canAccessPremiumContent,
};
