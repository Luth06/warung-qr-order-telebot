import { formatRupiah, formatTimeWib, normalizeWhatsApp } from "@/lib/format";
import { STORE_NAME } from "@/lib/store-config";
import type { OrderStatus, PaymentMethod, SelectedExtra, ServiceType } from "@/lib/types";

export interface TelegramInlineButton {
  text: string;
  callback_data?: string;
  url?: string;
}

export interface TelegramMessageRef {
  chat_id: string;
  message_id: number;
}

export interface OrderForTelegram {
  id: string;
  order_code: string;
  service_type: ServiceType;
  customer_name: string;
  table_number: string | null;
  whatsapp_number: string | null;
  payment_method: PaymentMethod;
  total_amount: number;
  status: OrderStatus;
  created_at: string;
  items: Array<{
    menu_name: string;
    quantity: number;
    sambal: string | null;
    spice_level: string | null;
    extras: SelectedExtra[];
    note: string | null;
    subtotal: number;
  }>;
}

function getBotToken(): string {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN belum dikonfigurasi.");
  }
  return token;
}

export function getAllowedTelegramChatIds(): string[] {
  const raw = process.env.ALLOWED_TELEGRAM_CHAT_IDS ?? "";
  return raw
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

export function isAllowedTelegramChatId(chatId: string | number): boolean {
  const allowed = getAllowedTelegramChatIds();
  if (allowed.length === 0) return false;
  return allowed.includes(String(chatId));
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function telegramApi<T = unknown>(
  method: string,
  payload: Record<string, unknown>
): Promise<T> {
  const res = await fetch(
    `https://api.telegram.org/bot${getBotToken()}/${method}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );

  const data = (await res.json()) as {
    ok: boolean;
    result?: T;
    description?: string;
  };

  if (!res.ok || !data.ok) {
    throw new Error(
      `Telegram API ${method} gagal: ${data.description ?? res.statusText}`
    );
  }

  return data.result as T;
}

export async function sendTelegramMessage(
  chatId: string,
  text: string,
  inlineKeyboard?: TelegramInlineButton[][]
): Promise<{ message_id: number }> {
  return telegramApi<{ message_id: number }>("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    ...(inlineKeyboard
      ? { reply_markup: { inline_keyboard: inlineKeyboard } }
      : {}),
  });
}

export async function editTelegramMessageText(
  chatId: string,
  messageId: number,
  text: string,
  inlineKeyboard?: TelegramInlineButton[][]
): Promise<void> {
  await telegramApi("editMessageText", {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: inlineKeyboard
      ? { inline_keyboard: inlineKeyboard }
      : { inline_keyboard: [] },
  });
}

export async function answerTelegramCallback(
  callbackQueryId: string,
  text?: string
): Promise<void> {
  await telegramApi("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    ...(text ? { text } : {}),
  });
}

export async function sendTelegramPhoto(
  chatId: string,
  file: Blob,
  filename: string,
  caption: string
): Promise<void> {
  const formData = new FormData();
  formData.append("chat_id", chatId);
  formData.append("photo", file, filename);
  formData.append("caption", caption);
  formData.append("parse_mode", "HTML");

  const res = await fetch(
    `https://api.telegram.org/bot${getBotToken()}/sendPhoto`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Telegram sendPhoto gagal: ${body}`);
  }
}

export function buildOrderTelegramHeader(order: OrderForTelegram): string {
  switch (order.status) {
    case "WAITING_CONFIRMATION":
      if (order.payment_method === "qris") {
        return "⏳ <b>MENUNGGU VERIFIKASI QRIS</b>";
      }
      return `💵 <b>PESANAN CASH (MEJA ${escapeHtml(
        order.table_number ?? "-"
      )}) - MENUNGGU KONFIRMASI</b>`;
    case "COOKING":
      return "🍳 <b>SEDANG DIMASAK</b>";
    case "READY":
      return "🍽️ <b>MAKANAN SIAP!</b>";
    case "REJECTED":
      return "❌ <b>PESANAN DITOLAK</b>";
    case "EXPIRED":
      return "⌛ <b>PESANAN EXPIRED</b>";
    default:
      return "📋 <b>PESANAN BARU</b>";
  }
}

export function formatOrderTelegramText(order: OrderForTelegram): string {
  const header = buildOrderTelegramHeader(order);
  const serviceLabel =
    order.service_type === "dine_in"
      ? `Dine-in (Meja ${escapeHtml(order.table_number ?? "-")})`
      : "Take Away";
  const paymentLabel =
    order.payment_method === "qris" ? "QRIS (Nominal Otomatis)" : "Cash (Bayar di Kasir)";

  const itemLines = order.items.map((item, idx) => {
    const details: string[] = [];
    if (item.sambal) details.push(escapeHtml(item.sambal));
    if (item.spice_level) details.push(escapeHtml(item.spice_level));
    if (item.extras && item.extras.length > 0) {
      details.push(
        `Ekstra: ${item.extras.map((e) => escapeHtml(e.name)).join(", ")}`
      );
    }
    if (item.note) {
      details.push(`Catatan: "${escapeHtml(item.note)}"`);
    }

    const detailLine =
      details.length > 0 ? `\n   └ ${details.join(" • ")}` : "";
    return `${idx + 1}. <b>${escapeHtml(item.menu_name)}</b> ×${item.quantity} — ${formatRupiah(
      item.subtotal
    )}${detailLine}`;
  });

  return [
    header,
    `Kode: <b>${escapeHtml(order.order_code)}</b> • ${formatTimeWib(order.created_at)}`,
    `Layanan: ${serviceLabel}`,
    `Nama: <b>${escapeHtml(order.customer_name)}</b>`,
    `Bayar: ${paymentLabel}`,
    "",
    "<b>Rincian Pesanan:</b>",
    ...itemLines,
    "",
    `<b>Total: ${formatRupiah(order.total_amount)}</b>`,
  ].join("\n");
}

export function buildTakeAwayWhatsAppUrl(order: {
  customer_name: string;
  order_code: string;
  whatsapp_number: string;
}): string {
  const normalizedPhone = normalizeWhatsApp(order.whatsapp_number);
  const displayCode = order.order_code.startsWith("#")
    ? order.order_code
    : `#${order.order_code}`;
  const text = `Halo Kak ${order.customer_name}, pesanan Anda di ${STORE_NAME} dengan kode ${displayCode} sudah siap ya. Silakan langsung diambil di warung. Terima kasih!`;
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(text)}`;
}

export function buildOrderInlineKeyboard(
  order: OrderForTelegram
): TelegramInlineButton[][] | undefined {
  if (order.status === "WAITING_CONFIRMATION") {
    return [
      [
        { text: "✅ Valid & Masak", callback_data: `order:valid:${order.id}` },
        { text: "❌ Tolak Pesanan", callback_data: `order:reject:${order.id}` },
      ],
    ];
  }

  if (order.status === "COOKING") {
    return [
      [{ text: "🍽️ Makanan Siap", callback_data: `order:ready:${order.id}` }],
    ];
  }

  if (
    order.status === "READY" &&
    order.service_type === "take_away" &&
    order.whatsapp_number
  ) {
    return [
      [
        {
          text: "📲 Kabari Pembeli via WhatsApp",
          url: buildTakeAwayWhatsAppUrl({
            customer_name: order.customer_name,
            order_code: order.order_code,
            whatsapp_number: order.whatsapp_number,
          }),
        },
      ],
    ];
  }

  return undefined;
}

/**
 * Mengirim notifikasi pesanan baru ke seluruh Chat ID pemilik yang terdaftar di whitelist.
 */
export async function broadcastOrderToOwners(
  order: OrderForTelegram,
  proofPhoto?: { blob: Blob; filename: string } | null
): Promise<TelegramMessageRef[]> {
  const chatIds = getAllowedTelegramChatIds();
  if (chatIds.length === 0) {
    return [];
  }

  const text = formatOrderTelegramText(order);
  const keyboard = buildOrderInlineKeyboard(order);
  const refs: TelegramMessageRef[] = [];

  for (const chatId of chatIds) {
    if (proofPhoto) {
      await sendTelegramPhoto(
        chatId,
        proofPhoto.blob,
        proofPhoto.filename,
        `🧾 Bukti Bayar QRIS untuk <b>${escapeHtml(order.order_code)}</b> (${escapeHtml(
          order.customer_name
        )} — ${formatRupiah(order.total_amount)})`
      );
    }
    const sent = await sendTelegramMessage(chatId, text, keyboard);
    refs.push({ chat_id: chatId, message_id: sent.message_id });
  }

  return refs;
}
