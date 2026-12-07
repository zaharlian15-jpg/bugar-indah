import React, { useState } from 'react';
import { Building2, Eye, EyeOff, Mail, MapPin, Pencil, Phone, Plus, RotateCcw, Save, Trash2, UserRound, X } from 'lucide-react';
import { toast } from 'sonner';

const EMPTY_FORM = {
  name: '',
  pic: '',
  phone: '',
  email: '',
  address: '',
  tier: '',
};

export default function PartnerManager({
  partners = [],
  hiddenPartnerIds = [],
  archivedPartnerIds = [],
  onHiddenPartnerIdsChange,
  onArchivePartnerIdsChange,
  onCreatePartner,
  onUpdatePartner,
}) {
  const [activeSection, setActiveSection] = useState('active');
  const [editingPartnerId, setEditingPartnerId] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const hiddenIds = new Set(hiddenPartnerIds);
  const archivedIds = new Set(archivedPartnerIds);
  const activePartners = partners.filter((partner) => (
    !hiddenIds.has(String(partner.id)) && !archivedIds.has(String(partner.id))
  ));
  const hiddenPartners = partners.filter((partner) => (
    hiddenIds.has(String(partner.id)) && !archivedIds.has(String(partner.id))
  ));
  const archivedPartners = partners.filter((partner) => archivedIds.has(String(partner.id)));

  const updateHiddenPartners = async (nextIds, message) => {
    try {
      await onHiddenPartnerIdsChange(nextIds);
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
      `${partner.name} disembunyikan dari pilihan reservasi baru. Data GSheet tetap utuh.`
    );
  };

  const archivePartner = async (partner) => {
    if (!window.confirm(`Arsipkan ${partner.name}? Data GSheet dan riwayat tetap utuh, tetapi biro tidak tersedia untuk reservasi baru.`)) return;
    try {
      await onArchivePartnerIdsChange([...archivedPartnerIds, String(partner.id)]);
      toast.success(`${partner.name} diarsipkan tanpa menghapus data GSheet.`);
    } catch (error) {
      toast.error(`Gagal mengarsipkan biro: ${error.message}`);
    }
  };

  const restoreArchivedPartner = async (partner) => {
    try {
      await onArchivePartnerIdsChange(archivedPartnerIds.filter((id) => id !== String(partner.id)));
      toast.success(`${partner.name} dipulihkan dari arsip.`);
    } catch (error) {
      toast.error(`Gagal memulihkan biro: ${error.message}`);
    }
  };

  const startCreate = () => {
    setEditingPartnerId('');
    setForm(EMPTY_FORM);
    setFormError('');
    setFormOpen(true);
  };

  const startEdit = (partner) => {
    setEditingPartnerId(String(partner.id));
    setForm({
      name: partner.name || '',
      pic: partner.pic || '',
      phone: partner.phone || '',
      email: partner.email || '',
      address: partner.city || '',
      tier: partner.tier || '',
    });
    setFormError('');
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingPartnerId('');
    setForm(EMPTY_FORM);
    setFormError('');
  };

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const savePartner = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    const payload = {
      Nama_Biro: form.name.trim(),
      Nama_PIC: form.pic.trim(),
      No_Telepon: form.phone.trim(),
      Email: form.email.trim(),
      Alamat: form.address.trim(),
      Kategori_Mitra: form.tier.trim(),
    };

    try {
      if (editingPartnerId) {
        await onUpdatePartner(editingPartnerId, payload);
        toast.success('Data biro berhasil diperbarui.');
      } else {
        await onCreatePartner(payload);
        toast.success('Biro berhasil ditambahkan ke daftar rekanan.');
      }
      closeForm();
    } catch (error) {
      setFormError(error.message || 'Data biro gagal disimpan.');
    } finally {
      setSaving(false);
    }
  };

  const sections = [
    {
      id: 'active',
      label: 'Aktif',
      heading: 'Biro rekanan aktif',
      partners: activePartners,
      emptyText: 'Belum ada biro rekanan. Tambahkan hanya biro yang benar-benar dikelola PO Anda.',
      actionLabel: 'Sembunyikan',
      actionIcon: EyeOff,
      onAction: hidePartner,
      onArchive: archivePartner,
    },
    {
      id: 'hidden',
      label: 'Disembunyikan',
      heading: 'Biro disembunyikan',
      partners: hiddenPartners,
      emptyText: 'Belum ada biro yang disembunyikan.',
      actionLabel: 'Aktifkan',
      actionIcon: Eye,
      onAction: (partner) => updateHiddenPartners(
        hiddenPartnerIds.filter((id) => id !== String(partner.id)),
        `${partner.name} ditambahkan kembali ke pilihan reservasi.`
      ),
      onArchive: archivePartner,
    },
    {
      id: 'archived',
      label: 'Arsip',
      heading: 'Arsip biro',
      partners: archivedPartners,
      emptyText: 'Belum ada biro yang diarsipkan.',
      actionLabel: 'Pulihkan',
      actionIcon: RotateCcw,
      onAction: restoreArchivedPartner,
    },
  ];
  const currentSection = sections.find((section) => section.id === activeSection) || sections[0];

  return (
    <div className="space-y-6 py-2 pb-16">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-cobalt/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-cobalt">
            <Building2 className="h-3.5 w-3.5" />
            Mitra & Rekanan
          </div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-obsidian sm:text-3xl">
            Manajemen Biro
          </h2>
          <p className="max-w-3xl text-sm text-slate-500">
            Kelola hanya biro rekanan PO Anda. Baris lama di GSheet tidak otomatis dianggap sebagai rekanan.
          </p>
        </div>
        <button
          type="button"
          onClick={startCreate}
          disabled={formOpen || saving}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-cobalt px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-cobalt/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          Tambah biro
        </button>
      </header>

      <section className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
        Hanya biro yang ditambahkan admin akan muncul di daftar rekanan dan pilihan reservasi. Baris GSheet lama tetap utuh; jika nama sudah ada, penambahan mengelola baris tersebut tanpa membuat duplikat.
      </section>

      {formOpen && (
        <form onSubmit={savePartner} className="space-y-4 rounded-3xl border border-slate-200 bg-surface p-5 shadow-tactile sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-lg font-bold text-obsidian">
              {editingPartnerId ? 'Ubah data biro' : 'Tambah ke daftar rekanan'}
            </h3>
            <button type="button" onClick={closeForm} disabled={saving} aria-label="Tutup form biro" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50">
              <X className="h-4 w-4" />
            </button>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-slate-700">Nama biro <span className="text-alert">*</span></span>
            <input
              name="name"
              value={form.name}
              onChange={updateField}
              maxLength={120}
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              placeholder="Contoh: Bugar Indah"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-700">Nama PIC</span>
              <input name="pic" value={form.pic} onChange={updateField} maxLength={120} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-700">Nomor telepon / WhatsApp</span>
              <input name="phone" type="tel" value={form.phone} onChange={updateField} maxLength={40} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-700">Email</span>
              <input name="email" type="email" value={form.email} onChange={updateField} maxLength={160} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-700">Kota / alamat</span>
              <input name="address" value={form.address} onChange={updateField} maxLength={200} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-700">Kategori rekanan</span>
              <input
                name="tier"
                value={form.tier}
                onChange={updateField}
                maxLength={80}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                placeholder="Contoh: Mitra Prioritas"
              />
            </label>
          </div>

          {formError && <p role="alert" className="text-sm font-medium text-alert">{formError}</p>}

          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={closeForm} disabled={saving} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 disabled:opacity-50">
              Batal
            </button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-cobalt px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
              <Save className="h-4 w-4" />
              {saving ? 'Menyimpan...' : editingPartnerId ? 'Simpan perubahan' : 'Simpan biro'}
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-3 sm:grid-cols-3" role="tablist" aria-label="Status biro rekanan">
        {sections.map((section) => (
          <button
            key={section.id}
            type="button"
            role="tab"
            aria-selected={activeSection === section.id}
            onClick={() => setActiveSection(section.id)}
            className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-left transition-colors ${
              activeSection === section.id
                ? 'border-cobalt bg-cobalt/5 text-cobalt shadow-sm'
                : 'border-slate-200 bg-white text-slate-600 hover:border-cobalt/30 hover:bg-slate-50'
            }`}
          >
            <span className="text-sm font-bold">{section.label}</span>
            <span className="rounded-full bg-white px-2.5 py-1 text-xs font-extrabold text-obsidian">
              {section.partners.length}
            </span>
          </button>
        ))}
      </div>

      <PartnerList
        title={`${currentSection.heading} (${currentSection.partners.length})`}
        partners={currentSection.partners}
        emptyText={currentSection.emptyText}
        actionLabel={currentSection.actionLabel}
        actionIcon={currentSection.actionIcon}
        onAction={currentSection.onAction}
        onArchive={currentSection.onArchive}
        onEdit={startEdit}
      />
    </div>
  );
}

function PartnerList({ title, partners, emptyText, actionLabel, actionIcon: ActionIcon, onAction, onEdit, onArchive }) {
  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200 bg-surface shadow-tactile">
      <div className="border-b border-slate-100 px-5 py-4">
        <h3 className="font-display text-base font-bold text-obsidian">{title}</h3>
      </div>
      {partners.length ? (
        <ul className="divide-y divide-slate-100">
          {partners.map((partner) => (
            <li key={partner.id} className="px-4 py-4 sm:px-6 sm:py-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="break-words text-sm font-bold text-obsidian">{partner.name}</span>
                    {partner.tier && (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        {partner.tier}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    {partner.pic && <span className="inline-flex items-center gap-1"><UserRound className="h-3 w-3" />{partner.pic}</span>}
                    {partner.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{partner.phone}</span>}
                    {partner.email && <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" />{partner.email}</span>}
                    {partner.city && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{partner.city}</span>}
                  </div>
                </div>
                <div className="flex w-full flex-wrap gap-2 lg:w-auto lg:justify-end">
                  <button
                    type="button"
                    onClick={() => onEdit(partner)}
                    aria-label={`Ubah data ${partner.name}`}
                    className="inline-flex min-w-[92px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition-colors hover:border-cobalt/30 hover:bg-cobalt/5 hover:text-cobalt sm:flex-none"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => onAction(partner)}
                    className="inline-flex min-w-[108px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition-colors hover:border-cobalt/30 hover:bg-cobalt/5 hover:text-cobalt sm:flex-none"
                  >
                    <ActionIcon className="h-3.5 w-3.5" />
                    {actionLabel}
                  </button>
                  {onArchive && (
                    <button
                      type="button"
                      onClick={() => onArchive(partner)}
                      aria-label={`Arsipkan ${partner.name}`}
                      className="inline-flex min-w-[92px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-red-100 px-3 py-2 text-xs font-bold text-red-600 transition-colors hover:bg-red-50 sm:flex-none"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Arsip
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-8 text-center text-sm text-slate-500">{emptyText}</p>
      )}
    </section>
  );
}
