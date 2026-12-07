const LEGACY_STORAGE_KEY = 'trevel_hidden_partner_ids';

export function getVisiblePartners(partners = [], hiddenPartnerIds = [], archivedPartnerIds = []) {
  const unavailableIds = new Set([...hiddenPartnerIds, ...archivedPartnerIds].map(String));
  return partners.filter((partner) => !unavailableIds.has(String(partner.id)));
}

export function getLegacyHiddenPartnerIds() {
  const saved = window.localStorage.getItem(LEGACY_STORAGE_KEY);
  if (!saved) return [];
  const ids = JSON.parse(saved);
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string')) {
    throw new Error('Daftar biro tersembunyi lama di browser tidak valid.');
  }
  return [...new Set(ids)];
}

export function clearLegacyHiddenPartnerIds() {
  window.localStorage.removeItem(LEGACY_STORAGE_KEY);
}
