import React, { useState } from 'react';
import { Building2, Eye, EyeOff, Plus, UserRound, Phone, MapPin } from 'lucide-react';
import { toast } from 'sonner';

export default function PartnerManager({ partners = [], hiddenPartnerIds = [], onHiddenPartnerIdsChange }) {
  const [selectedPartnerId, setSelectedPartnerId] = useState('');
  const hiddenIds = new Set(hiddenPartnerIds);
  const activePartners = partners.filter((partner) => !hiddenIds.has(String(partner.id)));
  const hiddenPartners = partners.filter((partner) => hiddenIds.has(String(partner.id)));

  const updateHiddenPartners = (nextIds, message) => {
    try {
      onHiddenPartnerIdsChange(nextIds);
      toast.success(message);
      return true;
    } catch (error) {
      toast.error(`Gagal memperbarui pilihan biro: ${error.message}`);
      return false;
    }
  };

  const hidePartner = (partner) => {
    updateHiddenPartners(
      [...hiddenPartnerIds, String(partner.id)],
      `${partner.name} disembunyikan dari pilihan reservasi baru.`
    );
  };

  const restorePartner = () => {
    if (!selectedPartnerId) return;
    const partner = hiddenPartners.find((item) => String(item.id) === selectedPartnerId);
    if (!partner) return;

    if (updateHiddenPartners(
      hiddenPartnerIds.filter((id) => id !== selectedPartnerId),
      `${partner.name} ditambahkan kembali ke pilihan reservasi.`
    )) {
      setSelectedPartnerId('');
    }
  };

  return (
    <div className="space-y-6 py-2 pb-16">
      <header className="space-y-2">
        <div className="inline-flex items-center gap-2 rounded-full bg-cobalt/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-cobalt">
          <Building2 className="h-3.5 w-3.5" />
          Mitra & Rekanan
        </div>
        <h2 className="font-display text-2xl font-extrabold tracking-tight text-obsidian sm:text-3xl">
          Manajemen Biro
        </h2>
        <p className="max-w-3xl text-sm text-slate-500">
          Kelola biro yang tersedia untuk reservasi baru. Data sumber di Google Sheet, riwayat reservasi, dan laporan tidak dihapus atau diubah.
        </p>
      </header>

      <section className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
        Perubahan daftar ini hanya tersimpan di browser ini. Biro tersembunyi tetap muncul pada riwayat dan rekap.
      </section>

      <section className="rounded-3xl border border-slate-200 bg-surface p-5 shadow-tactile sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="restore-partner" className="mb-1.5 block text-xs font-bold text-slate-700">
              Tambahkan kembali biro yang terdaftar di GSheet
            </label>
            <select
              id="restore-partner"
              value={selectedPartnerId}
              onChange={(event) => setSelectedPartnerId(event.target.value)}
              disabled={!hiddenPartners.length}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-obsidian disabled:bg-slate-100"
            >
              <option value="">
                {hiddenPartners.length ? '-- Pilih biro tersembunyi --' : 'Semua biro terdaftar sudah aktif'}
              </option>
              {hiddenPartners.map((partner) => (
                <option key={partner.id} value={String(partner.id)}>{partner.name}</option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={restorePartner}
            disabled={!selectedPartnerId}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-cobalt px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-cobalt/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Aktifkan biro
          </button>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <PartnerList
          title={`Biro aktif (${activePartners.length})`}
          partners={activePartners}
          emptyText="Belum ada biro aktif."
          actionLabel="Sembunyikan"
          actionIcon={EyeOff}
          onAction={hidePartner}
        />
        <PartnerList
          title={`Disembunyikan (${hiddenPartners.length})`}
          partners={hiddenPartners}
          emptyText="Belum ada biro yang disembunyikan."
          actionLabel="Aktifkan"
          actionIcon={Eye}
          onAction={(partner) => updateHiddenPartners(
            hiddenPartnerIds.filter((id) => id !== String(partner.id)),
            `${partner.name} ditambahkan kembali ke pilihan reservasi.`
          )}
        />
      </div>
    </div>
  );
}

function PartnerList({ title, partners, emptyText, actionLabel, actionIcon: ActionIcon, onAction }) {
  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200 bg-surface shadow-tactile">
      <div className="border-b border-slate-100 px-5 py-4">
        <h3 className="font-display text-base font-bold text-obsidian">{title}</h3>
      </div>
      {partners.length ? (
        <ul className="divide-y divide-slate-100">
          {partners.map((partner) => (
            <li key={partner.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="truncate text-sm font-bold text-obsidian">{partner.name}</div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                  {partner.pic && <span className="inline-flex items-center gap-1"><UserRound className="h-3 w-3" />{partner.pic}</span>}
                  {partner.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{partner.phone}</span>}
                  {partner.city && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{partner.city}</span>}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onAction(partner)}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition-colors hover:border-cobalt/30 hover:bg-cobalt/5 hover:text-cobalt"
              >
                <ActionIcon className="h-3.5 w-3.5" />
                {actionLabel}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-8 text-center text-sm text-slate-500">{emptyText}</p>
      )}
    </section>
  );
}
