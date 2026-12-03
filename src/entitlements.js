// Feature entitlements. Safety, accessibility and basic moderation are FREE for everyone and
// can never be removed by a billing event (owner rule: never paywall basic safety).

export const FREE_FEATURES = Object.freeze([
  'chat.public_rooms',
  'chat.private_rooms_by_invitation',
  'rooms.create',
  'safety.block',
  'safety.report',
  'accessibility.all',
  'moderation.basic', // room owners can remove messages, mute/ban in their own rooms, appoint one moderator
]);

const TIER_FEATURES = Object.freeze({
  free: [],
  community_plus: ['profile.custom', 'collections.saved_rooms', 'perks.community', 'perks.early_access'],
  creator_studio: [
    'profile.custom', 'collections.saved_rooms', 'perks.community', 'perks.early_access',
    'creator.page', 'events.schedule', 'moderation.advanced', 'analytics.creator',
  ],
});

const PRODUCT_FEATURES = Object.freeze({
  creator_launch_kit: ['download.creator_launch_kit'],
});

export const EARLY_ACCESS_HOURS = 24;

/**
 * @param {{tier?: string, products?: Iterable<string>}} state active tier and owned products
 * @returns {Set<string>}
 */
export function featuresFor({ tier = 'free', products = [] } = {}) {
  const out = new Set(FREE_FEATURES);
  for (const f of TIER_FEATURES[tier] || []) out.add(f);
  for (const p of products) for (const f of PRODUCT_FEATURES[p] || []) out.add(f);
  return out;
}

export function isFreeFeature(feature) {
  return FREE_FEATURES.includes(feature);
}
