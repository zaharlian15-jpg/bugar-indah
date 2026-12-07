import { FLEET_DATA, PARTNERS_DATA, BOOKING_STATUSES } from './data/catalog';

export { FLEET_DATA, PARTNERS_DATA, BOOKING_STATUSES };

const TIMEOUT_MS = 8000;
// Login hashes the password server-side and may hit an Apps Script cold start.
const LOGIN_TIMEOUT_MS = 30000;
const PARTNER_SAVE_TIMEOUT_MS = 30000;
const FLEET_SAVE_TIMEOUT_MS = 120000;
const ADMIN_TOKEN_KEY = 'trevel_admin_token';
const GAS_ENDPOINT = 'https://script.google.com/macros/s/AKfycbyC_HL9OCpFFWSvKDbIEs9DP8Eewu-zjZk7kQrZALf6QghwewCF_n8yZQcnY8OYDJSo/exec';

// Error kinds let the UI tell a slow backend, a blocked request and bad credentials apart.
export const API_ERROR = {
  TIMEOUT: 'timeout',
  NETWORK: 'network',
  BAD_RESPONSE: 'bad_response',
  AUTH: 'auth',
  SERVER: 'server',
};

const AUTH_CODES = ['AUTH_INVALID', 'AUTH_THROTTLED', 'AUTH_NOT_CONFIGURED', 'SESSION_EXPIRED'];

function apiError(message, kind, extra = {}) {
  const err = new Error(message);
  err.kind = kind;
  Object.assign(err, extra);
  return err;
}

async function fetchDatabase({ method = 'GET', body, queryParams = '', timeout = TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const url = queryParams
      ? `${GAS_ENDPOINT}${queryParams.startsWith('?') ? '' : '?'}${queryParams}`
      : GAS_ENDPOINT;
    const res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'text/plain;charset=utf-8' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw apiError(
        'Google Apps Script mengembalikan respons yang bukan JSON. Pastikan Web app di-deploy dengan akses "Anyone" dan URL /exec sudah benar.',
        API_ERROR.BAD_RESPONSE,
        { status: res.status },
      );
    }
    if (!res.ok) throw apiError(data.error || `HTTP ${res.status}`, API_ERROR.SERVER, { status: res.status });
    if (data.ok === false || data.error) {
      const code = data.code || '';
      const kind = AUTH_CODES.includes(code) || /password admin salah|sesi admin habis/i.test(data.error || '')
        ? API_ERROR.AUTH
        : API_ERROR.SERVER;
      throw apiError(data.error || 'Permintaan ke Apps Script gagal.', kind, { code });
    }
    return data;
  } catch (err) {
    if (err.kind) throw err;
    if (err.name === 'AbortError') {
      throw apiError(
        `Google Apps Script tidak menjawab dalam ${Math.round(timeout / 1000)} detik. Ini bukan tanda kata sandi salah: backend sedang lambat atau belum memakai versi kode terbaru.`,
        API_ERROR.TIMEOUT,
      );
    }
    if (err instanceof TypeError) {
      throw apiError(
        'Browser tidak dapat menghubungi Google Apps Script (koneksi terputus atau diblokir CORS). Periksa internet Anda dan pastikan Web app di-deploy dengan akses "Anyone".',
        API_ERROR.NETWORK,
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function adminAction(action, values = {}, timeout = TIMEOUT_MS) {
  return fetchDatabase({
    method: 'POST',
    body: { action, ...values, adminToken: sessionStorage.getItem(ADMIN_TOKEN_KEY) },
    timeout,
  });
}

function parseFacilities(value, fallback = []) {
  if (Array.isArray(value)) return value;
  if (!value) return fallback;
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed;
  } catch { /* Treat plain cell text as a list. */ }
  return String(value).split(/[\n;]/).map((item) => item.trim()).filter(Boolean);
}

function parseFleetImages(value, fallbackImage = '') {
  if (Array.isArray(value)) return value.map((image) => String(image || '').trim()).filter(Boolean);
  if (value) {
    const raw = String(value).trim();
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map((image) => String(image || '').trim()).filter(Boolean);
    } catch {
      return [raw];
    }
    return [raw];
  }
  return fallbackImage ? [String(fallbackImage)] : [];
}

function busIdFromSheet(value) {
  const byId = FLEET_DATA.find((bus) => String(bus.id) === String(value));
  if (byId) return byId.id;
  const numericIndex = Number(value) - 1;
  return FLEET_DATA[numericIndex]?.id || FLEET_DATA[0].id;
}

function mapDatabaseResponse(data) {
  const fleet = (data.armada || []).map((row, index) => {
    const template = FLEET_DATA.find((bus) => bus.name.toLowerCase() === String(row.Nama_Bus || '').toLowerCase())
      || FLEET_DATA[index % FLEET_DATA.length];
    const images = parseFleetImages(row.Images, row.Image || template.image);
    return {
      ...template,
      id: ['zotopia', 'cocomelon'].includes(template.id) && template.name.toLowerCase() === String(row.Nama_Bus || '').toLowerCase()
        ? template.id
        : `bus-${row.ID_Armada ?? index + 1}`,
      name: row.Nama_Bus || template.name,
      capacity: Number(row.Kapasitas) || template.capacity,
      plateNumber: row.Plat_Nomor || template.plateNumber,
      status: row.Status || template.status,
      dailyRate: Number(row.Tarif_Per_Hari) || template.dailyRate,
      bodyType: row.Body_Type || template.bodyType,
      chassis: row.Chassis || template.chassis,
      year: Number(row.Year) || template.year,
      tagline: row.Tagline || template.tagline,
      colorHex: row.Color_Hex || template.colorHex,
      image: images[0] || '',
      images,
      facilities: parseFacilities(row.Facilities, template.facilities),
      databaseId: row.ID_Armada,
    };
  });
  const allPartners = (data.penyewa || []).map((row) => ({
    id: String(row.ID_Penyewa),
    name: row.Nama_Biro || 'Penyewa',
    pic: row.Nama_PIC || '',
    phone: row.No_Telepon || '',
    email: row.Email || '',
    city: row.Alamat || '',
    tier: row.Kategori_Mitra !== undefined ? row.Kategori_Mitra || '' : row.Tier || '',
    totalTrips: 0,
    rating: 0,
  }));
  const managedPartnerIds = Array.isArray(data.managedPartnerIds)
    ? new Set(data.managedPartnerIds.map(String))
    : null;
  const partners = managedPartnerIds
    ? allPartners.filter((partner) => managedPartnerIds.has(partner.id))
    : allPartners;
  const partnerById = new Map(allPartners.map((partner) => [partner.id, partner]));
  const bookings = (data.booking || []).map((row) => {
    const bus = fleet.find((item) => String(item.databaseId) === String(row.ID_Armada))
      || fleet.find((item) => item.id === busIdFromSheet(row.ID_Armada))
      || FLEET_DATA[0];
    const partner = partnerById.get(String(row.ID_Penyewa));
    const startDate = row.Tgl_Mulai;
    const endDate = row.Tgl_Selesai || startDate;
    const days = Math.max(1, Math.floor((Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86400000) + 1);
    const id = String(row.ID_Booking);
    return {
      id,
      bookingCode: row.Kode_Booking || `TRV-${id.padStart(6, '0')}`,
      partnerId: partner?.id || String(row.ID_Penyewa || ''),
      partnerName: row.Nama_Biro || partner?.name || 'Belum ditentukan',
      picName: row.Nama_PIC || partner?.pic || '',
      picPhone: row.No_Telepon || partner?.phone || '',
      picEmail: row.Email || '',
      busId: bus.id,
      busName: bus.name,
      plateNumber: bus.plateNumber,
      destination: row.Tujuan || '',
      startDate,
      endDate,
      days,
      passengers: Number(row.Jumlah_Penumpang) || 1,
      baseRate: Number(bus.dailyRate) * days,
      tollFuelEstimate: 0,
      dealPrice: Number(row.Harga) || 0,
      status: row.Status || 'Terkonfirmasi',
      source: row.Sumber || 'publik',
      notes: row.Catatan || '',
      adminNotes: row.Catatan_Admin || '',
    };
  });
  return {
    fleet: fleet.length ? fleet : FLEET_DATA,
    partners,
    bookings,
    hiddenPartnerIds: Array.isArray(data.hiddenPartnerIds) ? data.hiddenPartnerIds.map(String) : [],
    archivedPartnerIds: Array.isArray(data.archivedPartnerIds) ? data.archivedPartnerIds.map(String) : [],
    partnerVisibilityInitialized: data.partnerVisibilityInitialized === true,
    lastSync: new Date().toISOString(),
  };
}

function getDayNumber(value) {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  return Math.floor(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86400000);
}

function getPublicStats(data) {
  const fleet = data.armada || [];
  const bookings = data.booking || [];
  const now = new Date();
  const today = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  const occupiedDays = new Set();

  bookings.forEach((booking) => {
    if (booking.Status === 'Dibatalkan') return;
    const start = getDayNumber(booking.Tgl_Mulai);
    const end = getDayNumber(booking.Tgl_Selesai || booking.Tgl_Mulai);
    if (start === null || end === null || end < start) return;
    const firstDay = Math.max(start, today);
    const lastDay = Math.min(end, today + 29);
    for (let day = firstDay; day <= lastDay; day += 1) {
      occupiedDays.add(`${booking.ID_Armada}:${day}`);
    }
  });

  const capacity = fleet.length * 30;
  return {
    readyFleet: fleet.filter((bus) => String(bus.Status || '').trim().toLowerCase() === 'siap dinas').length,
    completedTrips: bookings.filter((booking) => booking.Status === 'Selesai').length,
    partnerCount: (data.penyewa || []).length,
    utilization: capacity ? Math.min(100, Math.round((occupiedDays.size / capacity) * 100)) : 0,
  };
}

function requireAdmin() {
  if (!sessionStorage.getItem(ADMIN_TOKEN_KEY)) {
    const error = new Error('Silakan masuk ke panel admin.');
    error.status = 401;
    throw error;
  }
}

async function createSheetBooking(payload, source) {
  const data = source === 'admin'
    ? await adminAction('admin.data')
    : await fetchDatabase();
  const mapped = mapDatabaseResponse(data);
  const bus = mapped.fleet.find((item) => item.id === payload.busId);
  if (!bus?.databaseId) throw new Error('ID armada tidak ditemukan di sheet Armada.');

  const partner = source === 'admin'
    ? mapped.partners.find((item) => item.id === String(payload.partnerId))
      || mapped.partners.find((item) => item.name.trim().toLowerCase() === String(payload.partnerName || '').trim().toLowerCase())
    : null;
  if (!partner && source === 'admin' && (payload.partnerId || String(payload.partnerName || '').trim())) {
    throw new Error('Biro belum dikelola sebagai rekanan. Tambahkan biro di Manajemen Biro sebelum membuat booking.');
  }

  const bookingFields = {
      ID_Armada: bus.databaseId,
      ID_Penyewa: partner?.id || payload.partnerId || '',
      Tgl_Mulai: payload.startDate,
      Tgl_Selesai: payload.endDate || payload.startDate,
      Tujuan: payload.destination,
      Jumlah_Penumpang: Number(payload.passengers),
      Harga: Number(payload.dealPrice),
      Nama_Biro: source === 'admin'
        ? partner?.name || String(payload.partnerName || '').trim()
        : String(payload.partnerName || '').trim().slice(0, 120),
      Nama_PIC: payload.picName || partner?.pic || '',
      No_Telepon: payload.picPhone || partner?.phone || '',
      Email: payload.picEmail || '',
      Status: payload.status || (source === 'admin' ? 'Terkonfirmasi' : 'Menunggu Konfirmasi'),
      Sumber: source,
      Catatan: payload.notes || '',
      Catatan_Admin: payload.adminNotes || '',
  };
  const result = source === 'admin'
    ? await adminAction('booking.create', bookingFields)
    : await fetchDatabase({ method: 'POST', body: { action: 'booking.create', ...bookingFields } });

  const id = String(result.ID_Booking);
  return {
    ...payload,
    id,
    bookingCode: `TRV-${id.padStart(6, '0')}`,
    trackingToken: result.trackingToken,
    partnerId: partner?.id || String(result.ID_Penyewa || payload.partnerId || ''),
    partnerName: partner?.name || payload.partnerName || 'Belum ditentukan',
    busId: bus.id,
    busName: bus.name,
  };
}

// ------------------------------------------------------------------
// Public – backed by the same bookings database as the admin panel
// ------------------------------------------------------------------

export async function fetchPublicData() {
  const raw = await fetchDatabase();
  const result = mapDatabaseResponse(raw);
  return {
    fleet: result.fleet,
    blocked: result.bookings.map(({ busId, startDate, endDate, status }) => ({
      busId,
      startDate,
      endDate,
      status,
    })),
    homeContent: raw.homeContent,
    publicStats: raw.publicStats || getPublicStats(raw),
  };
}

export async function submitPublicBooking(payload) {
  const booking = await createSheetBooking(payload, 'publik');
  const fullBooking = {
    ...payload,
    ...booking,
    bookingCode: booking.bookingCode,
    status: 'Menunggu Konfirmasi',
  };
  return fullBooking;
}

export async function trackPublicBooking(token) {
  const normalized = String(token || '').trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(normalized)) {
    throw new Error('Token pelacakan tidak valid. Buka tautan pelacakan yang dikirim setelah pemesanan.');
  }

  const result = await fetchDatabase({
    method: 'POST',
    body: { action: 'booking.track', trackingToken: normalized },
  });
  if (!result.booking) throw new Error('Apps Script tidak mengembalikan data reservasi.');
  return result.booking;
}

// ------------------------------------------------------------------
// Admin – local panel session; reservation data stays in Google Apps Script
// ------------------------------------------------------------------

export async function loginAdmin(email, password) {
  const result = await fetchDatabase({ method: 'POST', body: { action: 'auth.login', email, password }, timeout: LOGIN_TIMEOUT_MS });
  if (!result.token || !result.user) throw new Error('Apps Script tidak memberikan sesi admin.');
  sessionStorage.setItem(ADMIN_TOKEN_KEY, result.token);
  return { id: result.user.email, ...result.user, roles: ['admin'] };
}

export async function logoutAdmin() {
  try {
    await adminAction('auth.logout');
  } finally {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  }
}

export function clearLocalAdminSession() {
  sessionStorage.removeItem(ADMIN_TOKEN_KEY);
}

export function hasLocalAdminSession() {
  return Boolean(sessionStorage.getItem(ADMIN_TOKEN_KEY));
}

export async function fetchAdminMe() {
  const result = await adminAction('admin.me');
  return { id: result.user.email, ...result.user, roles: ['admin'] };
}

export async function fetchAdminData() {
  const raw = await adminAction('admin.data');
  return {
    ...mapDatabaseResponse(raw),
    homeContent: raw.homeContent,
  };
}

export async function updateAdminHomeContent(homeContent) {
  const result = await adminAction('home.update', { homeContent });
  return result.homeContent;
}

export async function createAdminBooking(payload) {
  return createSheetBooking(payload, 'admin');
}

export async function updateAdminBooking(id, updates) {
  const result = await adminAction('booking.update', {
    ID_Booking: id,
    ...(updates.status !== undefined ? { Status: updates.status } : {}),
    ...(updates.dealPrice !== undefined ? { Harga: updates.dealPrice } : {}),
    ...(updates.adminNotes !== undefined ? { Catatan_Admin: updates.adminNotes } : {}),
    ...(Object.prototype.hasOwnProperty.call(updates, 'partnerId')
      ? { ID_Penyewa: updates.partnerId, Nama_Biro: updates.partnerName || '' }
      : {}),
  });
  return mapDatabaseResponse({ armada: [], penyewa: [], booking: [result.booking] }).bookings[0];
}

export async function deleteAdminBooking(id) {
  return adminAction('booking.delete', { ID_Booking: id });
}

export async function createAdminPartner(partner) {
  return adminAction('partner.create', partner, PARTNER_SAVE_TIMEOUT_MS);
}

export async function updateAdminPartner(id, partner) {
  return adminAction(
    'partner.update',
    { ID_Penyewa: id, ...partner },
    PARTNER_SAVE_TIMEOUT_MS
  );
}

export async function updateAdminPartnerVisibility(hiddenPartnerIds) {
  return adminAction('partner.visibility.update', { hiddenPartnerIds }, PARTNER_SAVE_TIMEOUT_MS);
}

export async function updateAdminPartnerArchive(archivedPartnerIds) {
  return adminAction('partner.archive.update', { archivedPartnerIds }, PARTNER_SAVE_TIMEOUT_MS);
}

function toSheetFleet(bus) {
  const images = Array.isArray(bus.images) ? bus.images : (bus.image ? [{ url: bus.image }] : []);
  return {
    Nama_Bus: bus.name,
    Plat_Nomor: bus.plateNumber,
    Kapasitas: Number(bus.capacity),
    Status: bus.status,
    Tarif_Per_Hari: Number(bus.dailyRate),
    Body_Type: bus.bodyType,
    Chassis: bus.chassis,
    Year: Number(bus.year),
    Tagline: bus.tagline,
    Color_Hex: bus.colorHex,
    Image: images[0]?.url || bus.image || '',
    Images: images.map((image) => String(image.url || '')),
    ImageUploads: images.flatMap((image, slot) => (
      image.upload ? [{ slot, ...image.upload }] : []
    )),
    ImageData: bus.imageUpload ? {
      base64: bus.imageUpload.base64,
      mimeType: bus.imageUpload.mimeType,
      name: bus.imageUpload.name,
    } : undefined,
    Facilities: JSON.stringify(bus.facilities || []),
  };
}

export async function createAdminFleet(bus) {
  return adminAction('fleet.create', toSheetFleet(bus), FLEET_SAVE_TIMEOUT_MS);
}

export async function updateAdminFleet(id, bus) {
  return adminAction(
    'fleet.update',
    { ID_Armada: id, ...toSheetFleet(bus) },
    FLEET_SAVE_TIMEOUT_MS
  );
}

export async function deleteAdminFleet(id) {
  return adminAction('fleet.delete', { ID_Armada: id }, FLEET_SAVE_TIMEOUT_MS);
}
