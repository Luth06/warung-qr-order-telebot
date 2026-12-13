import { NextRequest, NextResponse } from "next/server";
import { formatRupiah } from "@/lib/format";
import { generateDailyRecap } from "@/lib/recap";
import { getSupabaseAdmin } from "@/lib/supabase";
import { STORE_NAME } from "@/lib/store-config";
import {
  answerTelegramCallback,
  buildOrderInlineKeyboard,
  editTelegramMessageText,
  formatOrderTelegramText,
  isAllowedTelegramChatId,
  sendTelegramMessage,
  type TelegramMessageRef,
} from "@/lib/telegram";
import type { OrderStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

interface TelegramUpdate {
  message?: {
    chat: { id: number };
    text?: string;
  };
  callback_query?: {
    id: string;
    data?: string;
    message?: {
      chat: { id: number };
      message_id: number;
    };
  };
}

async function handleCommand(chatId: string, text: string) {
  const supabase = getSupabaseAdmin();
  const trimmed = text.trim();
  const parts = trimmed.split(/\s+/);
  const command = parts[0].toLowerCase().split("@")[0];

  if (command === "/buka") {
    await supabase
      .from("settings")
      .upsert({ id: true, is_open: true, updated_at: new Date().toISOString() });
    await sendTelegramMessage(
      chatId,
      `✅ ${STORE_NAME} sekarang BUKA. Pelanggan dapat memesan lewat QR.`
    );
    return;
  }

  if (command === "/tutup") {
    await supabase
      .from("settings")
      .upsert({ id: true, is_open: false, updated_at: new Date().toISOString() });
    await sendTelegramMessage(
      chatId,
      `🔒 ${STORE_NAME} sekarang TUTUP. Pemesanan baru dinonaktifkan.`
    );
    return;
  }

  if (command === "/menu") {
    const { data: menus, error } = await supabase
      .from("menus")
      .select("code, name, category, price, is_available")
      .order("sort_order", { ascending: true })
      .order("code", { ascending: true });

    if (error) {
      await sendTelegramMessage(chatId, `Gagal memuat daftar menu: ${error.message}`);
      return;
    }

    if (!menus || menus.length === 0) {
      await sendTelegramMessage(chatId, "Daftar menu masih kosong.");
      return;
    }

    const grouped = new Map<string, typeof menus>();
    for (const m of menus) {
      const list = grouped.get(m.category) ?? [];
      list.push(m);
      grouped.set(m.category, list);
    }

    const lines: string[] = [
      `📋 <b>DAFTAR MENU ${STORE_NAME.toUpperCase()}</b>`,
      "",
    ];
    for (const [category, list] of grouped.entries()) {
      lines.push(`<b>${category}</b>`);
      for (const m of list) {
        const status = m.is_available ? "✅ Tersedia" : "❌ Habis";
        lines.push(
          `• <code>${m.code}</code> — ${m.name} (${formatRupiah(m.price)}) • ${status}`
        );
      }
      lines.push("");
    }
    lines.push(
      "Perintah cepat:\n• <code>/habis M01</code>\n• <code>/ada M01</code>\n• <code>/harga M01 16000</code>"
    );

    await sendTelegramMessage(chatId, lines.join("\n"));
    return;
  }

  if (command === "/habis" || command === "/ada") {
    const code = parts[1]?.toUpperCase();
    if (!code) {
      await sendTelegramMessage(
        chatId,
        `Format salah. Contoh: <code>${command} M03</code>`
      );
      return;
    }

    const isAvailable = command === "/ada";
    const { data: updated, error } = await supabase
      .from("menus")
      .update({
        is_available: isAvailable,
        updated_at: new Date().toISOString(),
      })
      .eq("code", code)
      .select("code, name")
      .maybeSingle();

    if (error) {
      await sendTelegramMessage(chatId, `Gagal memperbarui menu: ${error.message}`);
      return;
    }
    if (!updated) {
      await sendTelegramMessage(
        chatId,
        `Menu dengan kode <code>${code}</code> tidak ditemukan. Cek daftar lewat /menu.`
      );
      return;
    }

    await sendTelegramMessage(
      chatId,
      isAvailable
        ? `✅ Menu <b>${updated.name}</b> (<code>${updated.code}</code>) sekarang <b>TERSEDIA</b> kembali.`
        : `❌ Menu <b>${updated.name}</b> (<code>${updated.code}</code>) ditandai <b>HABIS</b>.`
    );
    return;
  }

  if (command === "/harga") {
    const code = parts[1]?.toUpperCase();
    const rawPrice = parts[2]?.replace(/[^\d]/g, "");
    const nominal = rawPrice ? Number.parseInt(rawPrice, 10) : NaN;

    if (!code || Number.isNaN(nominal) || nominal <= 0) {
      await sendTelegramMessage(
        chatId,
        "Format salah. Contoh: <code>/harga M01 16000</code>"
      );
      return;
    }

    const { data: updated, error } = await supabase
      .from("menus")
      .update({
        price: nominal,
        updated_at: new Date().toISOString(),
      })
      .eq("code", code)
      .select("code, name, price")
      .maybeSingle();

    if (error) {
      await sendTelegramMessage(chatId, `Gagal mengubah harga: ${error.message}`);
      return;
    }
    if (!updated) {
      await sendTelegramMessage(
        chatId,
        `Menu dengan kode <code>${code}</code> tidak ditemukan. Cek daftar lewat /menu.`
      );
      return;
    }

    await sendTelegramMessage(
      chatId,
      `💰 Harga <b>${updated.name}</b> (<code>${updated.code}</code>) diperbarui menjadi <b>${formatRupiah(
        updated.price
      )}</b>.`
    );
    return;
  }

  if (command === "/rekap") {
    const recap = await generateDailyRecap({ isScheduled: false });
    await sendTelegramMessage(chatId, recap.text, recap.inlineKeyboard);
    return;
  }
}

async function handleCallbackQuery(
  callbackQueryId: string,
  chatId: string,
  messageId: number,
  data: string
) {
  const supabase = getSupabaseAdmin();

  if (data === "store:close") {
    await supabase
      .from("settings")
      .upsert({ id: true, is_open: false, updated_at: new Date().toISOString() });
    await answerTelegramCallback(callbackQueryId, "Warung berhasil ditutup.");
    await sendTelegramMessage(
      chatId,
      `🔒 ${STORE_NAME} sekarang TUTUP. Pemesanan baru dinonaktifkan.`
    );
    return;
  }

  const [prefix, action, orderId] = data.split(":");
  if (prefix !== "order" || !orderId) {
    await answerTelegramCallback(callbackQueryId);
    return;
  }

  let nextStatus: OrderStatus | null = null;
  let toastText = "";

  if (action === "valid") {
    nextStatus = "COOKING";
    toastText = "Status diubah: Sedang Dimasak";
  } else if (action === "reject") {
    nextStatus = "REJECTED";
    toastText = "Pesanan ditolak";
  } else if (action === "ready") {
    nextStatus = "READY";
    toastText = "Status diubah: Makanan Siap!";
  }

  if (!nextStatus) {
    await answerTelegramCallback(callbackQueryId);
    return;
  }

  const { data: order, error } = await supabase
    .from("orders")
    .update({
      status: nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", orderId)
    .select("*, order_items(*)")
    .maybeSingle();

  if (error || !order) {
    await answerTelegramCallback(
      callbackQueryId,
      "Pesanan tidak ditemukan atau gagal diperbarui."
    );
    return;
  }

  const orderForTg = {
    id: order.id,
    order_code: order.order_code,
    service_type: order.service_type,
    customer_name: order.customer_name,
    table_number: order.table_number,
    whatsapp_number: order.whatsapp_number,
    payment_method: order.payment_method,
    total_amount: order.total_amount,
    status: order.status as OrderStatus,
    created_at: order.created_at,
    items: order.order_items ?? [],
  };

  const newText = formatOrderTelegramText(orderForTg);
  const newKeyboard = buildOrderInlineKeyboard(orderForTg);

  const refs: TelegramMessageRef[] =
    Array.isArray(order.telegram_messages) && order.telegram_messages.length > 0
      ? order.telegram_messages
      : [{ chat_id: chatId, message_id: messageId }];

  for (const ref of refs) {
    try {
      await editTelegramMessageText(
        ref.chat_id,
        ref.message_id,
        newText,
        newKeyboard
      );
    } catch (editErr) {
      console.error("Gagal memperbarui pesan Telegram:", editErr);
    }
  }

  await answerTelegramCallback(callbackQueryId, toastText);
}

export async function POST(request: NextRequest) {
  try {
    // Validasi opsional secret header dari setWebhook
    const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
    if (expectedSecret) {
      const providedSecret = request.headers.get(
        "x-telegram-bot-api-secret-token"
      );
      if (providedSecret !== expectedSecret) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const update = (await request.json()) as TelegramUpdate;

    // 1. Proses perintah teks (hanya dari Chat ID whitelist)
    if (update.message?.text) {
      const chatId = String(update.message.chat.id);
      if (!isAllowedTelegramChatId(chatId)) {
        return NextResponse.json({ ok: true });
      }
      await handleCommand(chatId, update.message.text);
      return NextResponse.json({ ok: true });
    }

    // 2. Proses klik tombol interaktif (hanya dari Chat ID whitelist)
    if (update.callback_query?.message && update.callback_query.data) {
      const chatId = String(update.callback_query.message.chat.id);
      if (!isAllowedTelegramChatId(chatId)) {
        return NextResponse.json({ ok: true });
      }
      await handleCallbackQuery(
        update.callback_query.id,
        chatId,
        update.callback_query.message.message_id,
        update.callback_query.data
      );
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Telegram webhook error:", err);
    return NextResponse.json({ ok: true });
  }
}
