import { formatDateWib, formatRupiah, getTodayWibDateString } from "@/lib/format";
import { getSupabaseAdmin } from "@/lib/supabase";
import { STORE_NAME } from "@/lib/store-config";
import type { TelegramInlineButton } from "@/lib/telegram";

export interface DailyRecapPayload {
  text: string;
  inlineKeyboard?: TelegramInlineButton[][];
}

export async function generateDailyRecap(options?: {
  isScheduled?: boolean;
}): Promise<DailyRecapPayload> {
  const supabase = getSupabaseAdmin();
  const todayWib = getTodayWibDateString();

  // Pastikan QRIS yang lewat 15 menit ditandai EXPIRED terlebih dahulu
  await supabase
    .from("orders")
    .update({ status: "EXPIRED", updated_at: new Date().toISOString() })
    .eq("status", "AWAITING_PAYMENT")
    .lt("expires_at", new Date().toISOString());

  const [{ data: setting }, { data: orders, error: ordersError }] =
    await Promise.all([
      supabase.from("settings").select("is_open").eq("id", true).single(),
      supabase
        .from("orders")
        .select(
          "id, payment_method, total_amount, status, order_items(menu_name, quantity)"
        )
        .eq("order_date", todayWib),
    ]);

  if (ordersError) {
    throw new Error(`Gagal memuat data rekap: ${ordersError.message}`);
  }

  const allOrders = orders ?? [];
  const validOrders = allOrders.filter(
    (o) => o.status === "COOKING" || o.status === "READY"
  );
  const rejectedOrders = allOrders.filter((o) => o.status === "REJECTED");

  let totalQris = 0;
  let totalCash = 0;
  const menuCounter = new Map<string, number>();

  for (const order of validOrders) {
    if (order.payment_method === "qris") {
      totalQris += order.total_amount;
    } else if (order.payment_method === "cash") {
      totalCash += order.total_amount;
    }

    const items = (order.order_items ?? []) as Array<{
      menu_name: string;
      quantity: number;
    }>;
    for (const item of items) {
      menuCounter.set(
        item.menu_name,
        (menuCounter.get(item.menu_name) ?? 0) + item.quantity
      );
    }
  }

  const totalOmzet = totalQris + totalCash;
  const topMenus = Array.from(menuCounter.entries()).sort((a, b) => b[1] - a[1]);

  const title = options?.isScheduled
    ? "📊 <b>REKAP OTOMATIS HARIAN (21.00 WIB)</b>"
    : "📊 <b>REKAP TRANSAKSI HARI INI</b>";

  const menuLines =
    topMenus.length > 0
      ? topMenus.map(([name, qty], i) => `${i + 1}. ${name}: <b>${qty} porsi</b>`)
      : ["Belum ada menu terjual hari ini."];

  const isOpen = setting?.is_open ?? true;

  const lines = [
    title,
    `${STORE_NAME} — ${formatDateWib(todayWib)}`,
    "",
    `• Order Valid: <b>${validOrders.length} pesanan</b>`,
    `• Order Ditolak: <b>${rejectedOrders.length} pesanan</b>`,
    "",
    "<b>Total Porsi per Menu Terlaris:</b>",
    ...menuLines,
    "",
    "<b>Rincian Pembayaran:</b>",
    `• Total QRIS: <b>${formatRupiah(totalQris)}</b>`,
    `• Total Cash: <b>${formatRupiah(totalCash)}</b>`,
    `• <b>Total Omzet: ${formatRupiah(totalOmzet)}</b>`,
    "",
    `Status Warung saat ini: <b>${isOpen ? "BUKA" : "TUTUP"}</b>`,
  ];

  const inlineKeyboard: TelegramInlineButton[][] | undefined =
    options?.isScheduled && isOpen
      ? [[{ text: "🔒 Tutup Warung Sekarang", callback_data: "store:close" }]]
      : undefined;

  return {
    text: lines.join("\n"),
    inlineKeyboard,
  };
}
