import { NextRequest, NextResponse } from "next/server";
import {
  getTodayWibDateString,
  isValidWhatsApp,
  normalizeWhatsApp,
} from "@/lib/format";
import { expireOrderIfNeeded, toPublicOrder } from "@/lib/orders-server";
import { buildDynamicQrisPayload } from "@/lib/qris";
import { getSupabaseAdmin } from "@/lib/supabase";
import { STORE_NAME } from "@/lib/store-config";
import { broadcastOrderToOwners } from "@/lib/telegram";
import {
  SAMBAL_OPTIONS,
  SPICE_LEVEL_OPTIONS,
  type PaymentMethod,
  type SelectedExtra,
  type ServiceType,
} from "@/lib/types";

export const dynamic = "force-dynamic";

interface CreateOrderItemInput {
  menuCode: string;
  quantity: number;
  sambal?: string;
  spiceLevel?: string;
  extraCodes?: string[];
  note?: string;
}

interface CreateOrderBody {
  serviceType: ServiceType;
  customerName: string;
  tableNumber?: string;
  whatsappNumber?: string;
  paymentMethod: PaymentMethod;
  items: CreateOrderItemInput[];
}

function normalizeSearchCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase();
  if (cleaned.startsWith("#NA-")) return cleaned;
  if (cleaned.startsWith("NA-")) return `#${cleaned}`;
  if (/^\d{1,4}$/.test(cleaned)) {
    return `#NA-${cleaned.padStart(3, "0")}`;
  }
  return cleaned.startsWith("#") ? cleaned : `#${cleaned}`;
}

export async function GET(request: NextRequest) {
  try {
    const rawCode = request.nextUrl.searchParams.get("code");
    if (!rawCode || !rawCode.trim()) {
      return NextResponse.json(
        { error: "Masukkan kode pesanan (contoh: #NA-001)." },
        { status: 400 }
      );
    }

    const orderCode = normalizeSearchCode(rawCode);
    const supabase = getSupabaseAdmin();
    const todayWib = getTodayWibDateString();

    // Cari pesanan hari ini terlebih dahulu, jika tidak ada cari terbaru dengan kode sama
    let { data: order, error } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .eq("order_code", orderCode)
      .eq("order_date", todayWib)
      .maybeSingle();

    if (!order && !error) {
      const fallback = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("order_code", orderCode)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      order = fallback.data;
      error = fallback.error;
    }

    if (error) throw new Error(error.message);
    if (!order) {
      return NextResponse.json(
        { error: `Pesanan dengan kode ${orderCode} tidak ditemukan.` },
        { status: 404 }
      );
    }

    const freshOrder = await expireOrderIfNeeded(order);
    const publicOrder = await toPublicOrder(freshOrder, true);
    return NextResponse.json({ order: publicOrder });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal mencari pesanan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateOrderBody;
    const supabase = getSupabaseAdmin();

    // 1. Cek status warung tepat sebelum checkout (PRD 6.1)
    const { data: setting, error: settingErr } = await supabase
      .from("settings")
      .select("is_open")
      .eq("id", true)
      .single();

    if (settingErr && settingErr.code !== "PGRST116") {
      throw new Error(settingErr.message);
    }

    if (setting && !setting.is_open) {
      return NextResponse.json(
        { error: `Maaf, ${STORE_NAME} sedang tutup.` },
        { status: 403 }
      );
    }

    // 2. Validasi input dasar
    const serviceType = body.serviceType;
    if (serviceType !== "dine_in" && serviceType !== "take_away") {
      return NextResponse.json(
        { error: "Jenis layanan tidak valid." },
        { status: 400 }
      );
    }

    const customerName = (body.customerName ?? "").trim();
    if (!customerName || customerName.length > 60) {
      return NextResponse.json(
        { error: "Nama pemesan wajib diisi (maksimal 60 karakter)." },
        { status: 400 }
      );
    }

    const tableNumber =
      serviceType === "dine_in" ? (body.tableNumber ?? "").trim() : null;
    if (serviceType === "dine_in" && !tableNumber) {
      return NextResponse.json(
        { error: "Nomor meja wajib diisi untuk layanan Dine-in." },
        { status: 400 }
      );
    }

    let normalizedWa: string | null = null;
    if (serviceType === "take_away") {
      const rawWa = (body.whatsappNumber ?? "").trim();
      if (!isValidWhatsApp(rawWa)) {
        return NextResponse.json(
          {
            error:
              "Nomor WhatsApp tidak valid. Gunakan format 08xx atau 628xx.",
          },
          { status: 400 }
        );
      }
      normalizedWa = normalizeWhatsApp(rawWa);
    }

    // Proteksi edge case PRD 6.3: Take Away wajib QRIS
    const paymentMethod = body.paymentMethod;
    if (paymentMethod !== "qris" && paymentMethod !== "cash") {
      return NextResponse.json(
        { error: "Metode pembayaran tidak valid." },
        { status: 400 }
      );
    }
    if (serviceType === "take_away" && paymentMethod !== "qris") {
      return NextResponse.json(
        { error: "Pesanan Take Away wajib menggunakan pembayaran QRIS." },
        { status: 400 }
      );
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        { error: "Keranjang pesanan masih kosong." },
        { status: 400 }
      );
    }

    // 3. Ambil data menu & ekstra aktual dari database (cegah manipulasi harga & cek HABIS)
    const [{ data: menus, error: menusErr }, { data: extras, error: extrasErr }] =
      await Promise.all([
        supabase
          .from("menus")
          .select("code, name, category, price, is_available"),
        supabase
          .from("extras")
          .select("code, name, price, is_available")
          .eq("is_available", true),
      ]);

    if (menusErr) throw new Error(menusErr.message);
    if (extrasErr) throw new Error(extrasErr.message);

    const menuMap = new Map((menus ?? []).map((m) => [m.code, m]));
    const extraMap = new Map((extras ?? []).map((e) => [e.code, e]));

    const preparedItems: Array<{
      menu_code: string;
      menu_name: string;
      category: string;
      unit_price: number;
      quantity: number;
      sambal: string | null;
      spice_level: string | null;
      extras: SelectedExtra[];
      extras_total: number;
      note: string | null;
      subtotal: number;
    }> = [];

    let totalAmount = 0;

    for (const item of body.items) {
      const menu = menuMap.get(item.menuCode);
      if (!menu) {
        return NextResponse.json(
          { error: `Menu ${item.menuCode} tidak ditemukan.` },
          { status: 400 }
        );
      }
      if (!menu.is_available) {
        return NextResponse.json(
          { error: `Maaf, menu "${menu.name}" sedang HABIS.` },
          { status: 409 }
        );
      }

      const qty = Math.floor(Number(item.quantity));
      if (!Number.isFinite(qty) || qty <= 0 || qty > 50) {
        return NextResponse.json(
          { error: `Jumlah pesanan untuk ${menu.name} tidak valid.` },
          { status: 400 }
        );
      }

      let sambal: string | null = null;
      let spiceLevel: string | null = null;
      let selectedExtras: SelectedExtra[] = [];
      let extrasTotal = 0;
      let note: string | null = null;

      if (menu.category === "Penyetan Utama") {
        if (
          !item.sambal ||
          !(SAMBAL_OPTIONS as readonly string[]).includes(item.sambal)
        ) {
          return NextResponse.json(
            { error: `Pilih jenis sambal untuk ${menu.name}.` },
            { status: 400 }
          );
        }
        if (
          !item.spiceLevel ||
          !(SPICE_LEVEL_OPTIONS as readonly string[]).includes(item.spiceLevel)
        ) {
          return NextResponse.json(
            { error: `Pilih level pedas untuk ${menu.name}.` },
            { status: 400 }
          );
        }

        sambal = item.sambal;
        spiceLevel = item.spiceLevel;

        const uniqueExtraCodes = Array.from(new Set(item.extraCodes ?? []));
        selectedExtras = uniqueExtraCodes
          .map((code) => extraMap.get(code))
          .filter((e): e is NonNullable<typeof e> => Boolean(e))
          .map((e) => ({ code: e.code, name: e.name, price: e.price }));

        extrasTotal = selectedExtras.reduce((sum, e) => sum + e.price, 0);
        const trimmedNote = (item.note ?? "").trim();
        note = trimmedNote ? trimmedNote.slice(0, 140) : null;
      }

      const subtotal = (menu.price + extrasTotal) * qty;
      totalAmount += subtotal;

      preparedItems.push({
        menu_code: menu.code,
        menu_name: menu.name,
        category: menu.category,
        unit_price: menu.price,
        quantity: qty,
        sambal,
        spice_level: spiceLevel,
        extras: selectedExtras,
        extras_total: extrasTotal,
        note,
        subtotal,
      });
    }

    // 4. Generate kode antrean harian (#NA-001, reset tiap 00:00 WIB)
    const { data: codeRows, error: rpcErr } = await supabase.rpc(
      "next_order_code"
    );
    if (rpcErr || !codeRows || codeRows.length === 0) {
      throw new Error(rpcErr?.message ?? "Gagal membuat kode antrean.");
    }
    const { order_code, order_date } = codeRows[0] as {
      order_code: string;
      order_date: string;
    };

    // 5. Bangun payload QRIS dinamis jika metode QRIS
    let qrisPayload: string | null = null;
    let expiresAt: string | null = null;
    const initialStatus =
      paymentMethod === "qris" ? "AWAITING_PAYMENT" : "WAITING_CONFIRMATION";

    if (paymentMethod === "qris") {
      const staticQris = process.env.QRIS_STATIC_PAYLOAD ?? "";
      qrisPayload = buildDynamicQrisPayload(staticQris, totalAmount);
      expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    }

    // 6. Simpan order & order_items ke Supabase
    const { data: insertedOrder, error: orderErr } = await supabase
      .from("orders")
      .insert({
        order_code,
        order_date,
        service_type: serviceType,
        customer_name: customerName,
        table_number: tableNumber,
        whatsapp_number: normalizedWa,
        payment_method: paymentMethod,
        total_amount: totalAmount,
        status: initialStatus,
        qris_payload: qrisPayload,
        expires_at: expiresAt,
      })
      .select("*")
      .single();

    if (orderErr || !insertedOrder) {
      throw new Error(orderErr?.message ?? "Gagal menyimpan pesanan.");
    }

    const { data: insertedItems, error: itemsErr } = await supabase
      .from("order_items")
      .insert(
        preparedItems.map((it) => ({
          ...it,
          order_id: insertedOrder.id,
        }))
      )
      .select("*");

    if (itemsErr) {
      throw new Error(itemsErr.message);
    }

    const fullOrder = {
      ...insertedOrder,
      order_items: insertedItems ?? [],
    };

    // 7. Khusus Cash (Dine-in), langsung kirim ke Bot Telegram pemilik
    if (paymentMethod === "cash") {
      try {
        const refs = await broadcastOrderToOwners({
          id: fullOrder.id,
          order_code: fullOrder.order_code,
          service_type: fullOrder.service_type,
          customer_name: fullOrder.customer_name,
          table_number: fullOrder.table_number,
          whatsapp_number: fullOrder.whatsapp_number,
          payment_method: fullOrder.payment_method,
          total_amount: fullOrder.total_amount,
          status: fullOrder.status,
          created_at: fullOrder.created_at,
          items: fullOrder.order_items,
        });
        if (refs.length > 0) {
          await supabase
            .from("orders")
            .update({ telegram_messages: refs })
            .eq("id", fullOrder.id);
        }
      } catch (tgErr) {
        console.error("Gagal kirim notifikasi Telegram (Cash):", tgErr);
      }
    }

    const publicOrder = await toPublicOrder(fullOrder, true);
    return NextResponse.json({ order: publicOrder }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal memproses pesanan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
