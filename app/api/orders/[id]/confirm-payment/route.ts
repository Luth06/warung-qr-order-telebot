import { NextRequest, NextResponse } from "next/server";
import { expireOrderIfNeeded, toPublicOrder } from "@/lib/orders-server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { broadcastOrderToOwners } from "@/lib/telegram";

export const dynamic = "force-dynamic";

const MAX_PROOF_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = getSupabaseAdmin();

    const { data: order, error } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .eq("id", id)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!order) {
      return NextResponse.json(
        { error: "Pesanan tidak ditemukan." },
        { status: 404 }
      );
    }

    const freshOrder = await expireOrderIfNeeded(order);

    if (freshOrder.status === "EXPIRED") {
      return NextResponse.json(
        {
          error:
            "Batas waktu pembayaran QRIS (15 menit) telah habis. Silakan buat pesanan baru.",
          order: await toPublicOrder(freshOrder, false),
        },
        { status: 410 }
      );
    }

    if (freshOrder.status !== "AWAITING_PAYMENT") {
      return NextResponse.json({
        order: await toPublicOrder(freshOrder, false),
      });
    }

    // Cek opsional lampiran foto bukti bayar (dikirim langsung ke Telegram pemilik)
    let proofPhoto: { blob: Blob; filename: string } | null = null;
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("proof");
      if (file instanceof File && file.size > 0) {
        if (!file.type.startsWith("image/")) {
          return NextResponse.json(
            { error: "Bukti bayar harus berupa file gambar (JPG/PNG/WebP)." },
            { status: 400 }
          );
        }
        if (file.size > MAX_PROOF_SIZE_BYTES) {
          return NextResponse.json(
            { error: "Ukuran foto bukti bayar maksimal 5 MB." },
            { status: 400 }
          );
        }
        proofPhoto = {
          blob: file,
          filename: file.name || "bukti-qris.jpg",
        };
      }
    }

    const nowIso = new Date().toISOString();
    const { data: updated, error: updateErr } = await supabase
      .from("orders")
      .update({
        status: "WAITING_CONFIRMATION",
        updated_at: nowIso,
      })
      .eq("id", freshOrder.id)
      .eq("status", "AWAITING_PAYMENT")
      .select("*, order_items(*)")
      .single();

    if (updateErr || !updated) {
      throw new Error(updateErr?.message ?? "Gagal mengonfirmasi pembayaran.");
    }

    // Kirim notifikasi QRIS + bukti bayar (jika ada) ke Bot Telegram pemilik
    try {
      const refs = await broadcastOrderToOwners(
        {
          id: updated.id,
          order_code: updated.order_code,
          service_type: updated.service_type,
          customer_name: updated.customer_name,
          table_number: updated.table_number,
          whatsapp_number: updated.whatsapp_number,
          payment_method: updated.payment_method,
          total_amount: updated.total_amount,
          status: updated.status,
          created_at: updated.created_at,
          items: updated.order_items ?? [],
        },
        proofPhoto
      );

      if (refs.length > 0) {
        await supabase
          .from("orders")
          .update({ telegram_messages: refs })
          .eq("id", updated.id);
      }
    } catch (tgErr) {
      console.error("Gagal kirim notifikasi Telegram (QRIS):", tgErr);
    }

    return NextResponse.json({
      order: await toPublicOrder(updated, false),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal mengonfirmasi pembayaran.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
