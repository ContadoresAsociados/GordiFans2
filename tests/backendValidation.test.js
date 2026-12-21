const {
  validateUserPayload,
  validateAuthRegisterPayload,
  validatePostPayload,
  validateCheckoutPayload,
  validateEntitlementPayload,
  validateModerationDecisionPayload,
  sanitizeText,
  isAdminForModeration,
} = require('../backend/validators');
const {
  DEFAULT_GUEST_CUSTOMER_EMAIL,
  resolveCustomerIdentifier,
  buildEntitlementKeys,
  normalizePlanTier,
} = require('../utils/customerIdentity');
const { getCreatorReviewSummary, getModerationQueue, getVisiblePostsForUser, getPostsByReviewState, canAccessPremiumContent } = require('../utils/postReviewStatus');

describe('backend validators', () => {
  it('validates a basic user payload', () => {
    const payload = {
      email: 'maria@example.com',
      nombre: 'María',
      tipoUsuario: 'creador',
    };

    expect(validateUserPayload(payload)).toEqual({
      email: 'maria@example.com',
      nombre: 'María',
      tipoUsuario: 'creador',
    });
  });

  it('rejects invalid user payloads', () => {
    expect(() => validateUserPayload({ email: '', tipoUsuario: 'x' })).toThrow();
  });

  it('validates auth registration payloads', () => {
    const payload = {
      email: 'maria@example.com',
      nombre: 'María',
      tipoUsuario: 'creador',
      password: 'StrongPass!1',
    };

    expect(validateAuthRegisterPayload(payload)).toEqual({
      email: 'maria@example.com',
      nombre: 'María',
      tipoUsuario: 'creador',
      password: 'StrongPass!1',
    });
  });

  it('validates post payload and strips unsafe text', () => {
    const payload = {
      uid: 'u-1',
      caption: '  Hola <script>alert(1)</script> mundo  ',
      mediaType: 'image',
      visibility: 'public',
      isPremium: false,
      category: 'Lifestyle',
    };

    expect(validatePostPayload(payload)).toEqual({
      uid: 'u-1',
      caption: 'Hola alert(1) mundo',
      mediaType: 'image',
      visibility: 'public',
      isPremium: false,
      category: 'Lifestyle',
      price: 0,
    });
  });

  it('validates checkout payloads', () => {
    expect(validateCheckoutPayload({
      postId: 'post-1',
      amount: 129,
      currency: 'mxn',
      customerEmail: 'fan@example.com',
    })).toEqual({
      postId: 'post-1',
      amount: 129,
      currency: 'mxn',
      customerEmail: 'fan@example.com',
    });
  });

  it('allows guest checkout when no customer email is provided', () => {
    expect(validateCheckoutPayload({
      postId: 'post-1',
      amount: 129,
      currency: 'mxn',
      customerEmail: null,
    })).toEqual({
      postId: 'post-1',
      amount: 129,
      currency: 'mxn',
      customerEmail: 'guest@demo.local',
    });
  });

  it('resolves a consistent customer identity for guest and logged users', () => {
    expect(resolveCustomerIdentifier(null)).toBe(DEFAULT_GUEST_CUSTOMER_EMAIL);
    expect(resolveCustomerIdentifier({ uid: 'abc-123' })).toBe('abc-123');
    expect(resolveCustomerIdentifier({ email: ' fan@example.com ' })).toBe('fan@example.com');
  });

  it('summarizes creator review status correctly', () => {
    const summary = getCreatorReviewSummary([
      { userId: 'u-1', estado: 'publicado' },
      { userId: 'u-1', estado: 'pendiente_aprobacion' },
      { userId: 'u-1', estado: 'publicado' },
      { userId: 'u-2', estado: 'publicado' },
    ], 'u-1');

    expect(summary.pendingCount).toBe(1);
    expect(summary.approvedCount).toBe(2);
    expect(summary.totalCount).toBe(3);
  });

  it('builds a moderation queue for pending posts', () => {
    const queue = getModerationQueue([
      { id: 'p-1', userId: 'u-1', estado: 'pendiente_aprobacion', caption: 'Pendiente' },
      { id: 'p-2', userId: 'u-1', estado: 'publicado', caption: 'Publicado' },
      { id: 'p-3', userId: 'u-2', estado: 'pendiente_aprobacion', caption: 'Otro' },
    ], 'u-1');

    expect(queue).toHaveLength(1);
    expect(queue[0].id).toBe('p-1');
  });

  it('shows pending posts only to their owner', () => {
    const visible = getVisiblePostsForUser([
      { id: 'p-1', userId: 'u-1', estado: 'pendiente_aprobacion', caption: 'Pendiente' },
      { id: 'p-2', userId: 'u-2', estado: 'pendiente_aprobacion', caption: 'Otro' },
      { id: 'p-3', userId: 'u-3', estado: 'publicado', caption: 'Público' },
    ], 'u-1');

    expect(visible.map(post => post.id)).toEqual(['p-1', 'p-3']);
  });

  it('filters creator posts by moderation state', () => {
    const posts = [
      { id: 'p-1', userId: 'u-1', estado: 'pendiente_aprobacion', caption: 'Pendiente' },
      { id: 'p-2', userId: 'u-1', estado: 'publicado', caption: 'Publicado' },
      { id: 'p-3', userId: 'u-1', estado: 'rechazada', caption: 'Rechazada' },
    ];

    expect(getPostsByReviewState(posts, 'u-1', 'pendiente_aprobacion').map(post => post.id)).toEqual(['p-1']);
    expect(getPostsByReviewState(posts, 'u-1', 'publicado').map(post => post.id)).toEqual(['p-2']);
  });

  it('normalizes mixed post status variants across app and firestore', () => {
    const posts = [
      { id: 'p-1', userId: 'u-1', status: 'pending_review', caption: 'Pendiente' },
      { id: 'p-2', userId: 'u-1', status: 'approved', caption: 'Aprobado' },
      { id: 'p-3', userId: 'u-1', estado: 'rechazada', caption: 'Rechazada' },
      { id: 'p-4', userId: 'u-2', estado: 'publicado', caption: 'Otro' },
    ];

    const summary = getCreatorReviewSummary(posts, 'u-1');
    expect(summary).toMatchObject({ totalCount: 3, approvedCount: 1, pendingCount: 1 });
    expect(getModerationQueue(posts, 'u-1').map(post => post.id)).toEqual(['p-1']);
    expect(getVisiblePostsForUser(posts, 'u-1').map(post => post.id)).toEqual(['p-1', 'p-2', 'p-3', 'p-4']);
    expect(getPostsByReviewState(posts, 'u-1', 'pending_review').map(post => post.id)).toEqual(['p-1']);
  });

  it('validates moderation decisions', () => {
    expect(validateModerationDecisionPayload({ decision: 'approve', userId: 'admin' })).toEqual({
      decision: 'approve',
      status: 'published',
      userId: 'admin',
      reason: 'Sin motivo especificado',
    });
    expect(validateModerationDecisionPayload({ action: 'reject', reason: 'No cumple normas' })).toEqual({
      decision: 'reject',
      status: 'rejected',
      userId: 'admin',
      reason: 'No cumple normas',
    });
  });

  it('validates entitlement checks', () => {
    expect(validateEntitlementPayload({
      customer: 'fan@example.com',
      postId: 'post-1',
    })).toEqual({
      customer: 'fan@example.com',
      postId: 'post-1',
    });
  });

  it('recognizes Firebase custom claims and admin roles for moderation access', () => {
    expect(isAdminForModeration({
      email: 'moderator@brand.com',
      claims: { admin: true },
      role: 'fan',
      roles: ['creator'],
    })).toBe(true);

    expect(isAdminForModeration({
      email: 'super@brand.com',
      claims: { role: 'superadmin' },
      role: 'fan',
      roles: ['moderator'],
    })).toBe(true);

    expect(isAdminForModeration({
      email: 'fan@example.com',
      claims: { admin: false },
      role: 'fan',
      roles: ['creator'],
    })).toBe(false);
  });

  it('ignores profile fields and emails when deciding moderation access', () => {
    expect(isAdminForModeration({ email: 'admin@gordifans.com', role: 'admin', isAdmin: true, roles: ['admin'] })).toBe(false);
    expect(isAdminForModeration({ claims: { role: 'fan' } })).toBe(false);
  });

  it('builds entitlement keys for both Stripe customer IDs and email/uid aliases', () => {
    expect(buildEntitlementKeys('cus_123', 'post-1')).toContain('cus_123_post-1');
    expect(buildEntitlementKeys({ email: 'fan@example.com', uid: 'uid-7' }, 'post-1')).toEqual(expect.arrayContaining([
      'fan@example.com_post-1',
      'uid-7_post-1',
    ]));
  });

  it('normalizes premium plan tiers consistently across the app and checkout flow', () => {
    expect(normalizePlanTier('VIP')).toBe('vip');
    expect(normalizePlanTier('fan')).toBe('fan');
    expect(normalizePlanTier('Premium Plus')).toBe('premium');
  });

  it('allows premium access only to owners and entitled subscribers', () => {
    const post = { id: 'premium-1', userId: 'creator-1', tipo: 'pagina', visibility: 'premium' };

    expect(canAccessPremiumContent({ userId: 'creator-1', post, entitlements: {} })).toBe(true);
    expect(canAccessPremiumContent({ userId: 'fan-1', post, entitlements: { 'premium-1': true } })).toBe(true);
    expect(canAccessPremiumContent({ userId: 'fan-1', post, entitlements: { 'premium-1': { active: true, plan: 'premium' } } })).toBe(true);
    expect(canAccessPremiumContent({ userId: 'fan-2', post, entitlements: {} })).toBe(false);
    expect(canAccessPremiumContent({ userId: 'fan-2', post, entitlements: { 'premium-1': { active: false, plan: 'premium' } } })).toBe(false);
  });

  it('requires VIP access for VIP-only premium posts', () => {
    const vipPost = { id: 'vip-1', userId: 'creator-1', tipo: 'pagina', visibility: 'premium', tier: 'vip' };
    const fanPost = { id: 'fan-1', userId: 'creator-1', tipo: 'pagina', visibility: 'premium', tier: 'fan' };

    expect(canAccessPremiumContent({ userId: 'fan-1', post: vipPost, entitlements: { 'vip-1': { active: true, plan: 'fan' } } })).toBe(false);
    expect(canAccessPremiumContent({ userId: 'fan-1', post: vipPost, entitlements: { 'vip-1': { active: true, plan: 'vip' } } })).toBe(true);
    expect(canAccessPremiumContent({ userId: 'fan-2', post: fanPost, entitlements: { 'fan-1': { active: true, plan: 'fan' } } })).toBe(true);
  });

  it('rejects cancelled or expired entitlements even when the object remains truthy', () => {
    const post = { id: 'premium-2', userId: 'creator-1', tipo: 'pagina', visibility: 'premium' };

    expect(canAccessPremiumContent({ userId: 'fan-1', post, entitlements: { 'premium-2': { active: true, status: 'cancelled' } } })).toBe(false);
    expect(canAccessPremiumContent({ userId: 'fan-1', post, entitlements: { 'premium-2': { active: true, status: 'expired' } } })).toBe(false);
    expect(canAccessPremiumContent({ userId: 'fan-1', post, entitlements: { 'premium-2': { active: true, status: 'active' } } })).toBe(true);
  });

  it('sanitizes text consistently', () => {
    expect(sanitizeText('  Café María  ')).toBe('Café María');
  });
});
