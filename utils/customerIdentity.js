const DEFAULT_GUEST_CUSTOMER_EMAIL = 'guest@demo.local';

function sanitizeCustomerIdentifier(value) {
  if (typeof value === 'string') {
    return value.trim();
  }
  if (value == null) {
    return '';
  }
  if (typeof value === 'number') {
    return String(value).trim();
  }
  return '';
}

function resolveCustomerIdentifier(customer) {
  if (!customer) {
    return DEFAULT_GUEST_CUSTOMER_EMAIL;
  }

  if (typeof customer === 'string') {
    const normalized = sanitizeCustomerIdentifier(customer);
    return normalized || DEFAULT_GUEST_CUSTOMER_EMAIL;
  }

  if (customer.email) {
    const email = sanitizeCustomerIdentifier(customer.email);
    return email || DEFAULT_GUEST_CUSTOMER_EMAIL;
  }

  if (customer.uid) {
    const uid = sanitizeCustomerIdentifier(customer.uid);
    return uid || DEFAULT_GUEST_CUSTOMER_EMAIL;
  }

  if (customer.id) {
    const id = sanitizeCustomerIdentifier(customer.id);
    return id || DEFAULT_GUEST_CUSTOMER_EMAIL;
  }

  return DEFAULT_GUEST_CUSTOMER_EMAIL;
}

function normalizePlanTier(value) {
  const plan = sanitizeCustomerIdentifier(value || '')
    .toLowerCase()
    .replace(/['\"]+/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_');

  if (!plan) return 'premium';

  if (['vip', 'vip_plus', 'premium_vip'].includes(plan)) return 'vip';
  if (['fan', 'basic', 'starter', 'fan_plus'].includes(plan)) return 'fan';
  if (['premium', 'premium_plus', 'pro', 'pro_plus', 'plus'].includes(plan)) return 'premium';

  if (plan.includes('vip')) return 'vip';
  if (plan.includes('fan')) return 'fan';
  if (plan.includes('premium') || plan.includes('pro')) return 'premium';

  return 'premium';
}

function buildEntitlementKeys(customer, postId) {
  const normalizedPostId = sanitizeCustomerIdentifier(postId);
  if (!normalizedPostId) {
    return [];
  }

  const aliases = new Set();

  const pushAlias = (value) => {
    const normalized = sanitizeCustomerIdentifier(value);
    if (normalized) {
      aliases.add(normalized);
    }
  };

  if (typeof customer === 'string') {
    pushAlias(customer);
  } else if (customer && typeof customer === 'object') {
    pushAlias(customer.email);
    pushAlias(customer.uid);
    pushAlias(customer.id);
    pushAlias(customer.customerId);
    pushAlias(customer.customer);
  }

  if (aliases.size === 0) {
    pushAlias(resolveCustomerIdentifier(customer));
  }

  const keys = Array.from(aliases).map((alias) => `${alias}_${normalizedPostId}`);
  if (!keys.length) {
    return [`${resolveCustomerIdentifier(customer)}_${normalizedPostId}`];
  }

  return Array.from(new Set(keys));
}

module.exports = {
  DEFAULT_GUEST_CUSTOMER_EMAIL,
  resolveCustomerIdentifier,
  buildEntitlementKeys,
  normalizePlanTier,
};
