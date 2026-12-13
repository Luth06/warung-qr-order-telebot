export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Validasi nomor WhatsApp sesuai PRD: format 08xx atau 628xx (9–15 digit).
 */
export function isValidWhatsApp(raw: string): boolean {
  const cleaned = raw.replace(/[\s\-()+]/g, "");
  return /^(08|628)\d{7,13}$/.test(cleaned);
}

/**
 * Normalisasi nomor WhatsApp ke format internasional 628xxx untuk tautan wa.me.
 */
export function normalizeWhatsApp(raw: string): string {
  const cleaned = raw.replace(/[\s\-()+]/g, "");
  if (cleaned.startsWith("08")) {
    return `62${cleaned.slice(1)}`;
  }
  return cleaned;
}

/**
 * Tanggal hari ini dalam zona waktu WIB (Asia/Jakarta), format YYYY-MM-DD.
 */
export function getTodayWibDateString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * Format jam WIB, misal "14:35 WIB".
 */
export function formatTimeWib(isoString: string): string {
  const date = new Date(isoString);
  const formatted = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${formatted.replace(".", ":")} WIB`;
}

/**
 * Format tanggal lengkap WIB, misal "13 Des 2026".
 */
export function formatDateWib(isoOrDateString: string): string {
  const date = isoOrDateString.includes("T")
    ? new Date(isoOrDateString)
    : new Date(`${isoOrDateString}T00:00:00+07:00`);
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}
