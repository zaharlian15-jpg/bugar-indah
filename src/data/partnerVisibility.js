import { useEffect, useState } from 'react';

const STORAGE_KEY = 'trevel_hidden_partner_ids';
const VISIBILITY_EVENT = 'trevel_partner_visibility_updated';

function readHiddenPartnerIds() {
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (!saved) return [];

  const ids = JSON.parse(saved);
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string')) {
    throw new Error('Daftar biro tersembunyi di browser tidak valid.');
  }
  return [...new Set(ids)];
}

export function useHiddenPartnerIds() {
  const [hiddenPartnerIds, setHiddenPartnerIds] = useState(readHiddenPartnerIds);

  useEffect(() => {
    const refresh = () => setHiddenPartnerIds(readHiddenPartnerIds());
    window.addEventListener('storage', refresh);
    window.addEventListener(VISIBILITY_EVENT, refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener(VISIBILITY_EVENT, refresh);
    };
  }, []);

  const saveHiddenPartnerIds = (ids) => {
    const normalizedIds = [...new Set(ids.map(String))];
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizedIds));
    setHiddenPartnerIds(normalizedIds);
    window.dispatchEvent(new Event(VISIBILITY_EVENT));
  };

  return [hiddenPartnerIds, saveHiddenPartnerIds];
}

export function getVisiblePartners(partners, hiddenPartnerIds) {
  const hiddenIds = new Set(hiddenPartnerIds);
  return partners.filter((partner) => !hiddenIds.has(String(partner.id)));
}
