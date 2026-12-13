import { NextRequest, NextResponse } from "next/server";
import { expireOrderIfNeeded, toPublicOrder } from "@/lib/orders-server";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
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
    const publicOrder = await toPublicOrder(freshOrder, true);
    return NextResponse.json({ order: publicOrder });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal memuat status pesanan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
