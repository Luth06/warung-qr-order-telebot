import { generateQrisDataUrl } from "@/lib/qris";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { OrderStatus, PublicOrder, PublicOrderItem } from "@/lib/types";

interface DbOrderRow {
  id: string;
  order_code: string;
  order_date: string;
  service_type: "dine_in" | "take_away";
  customer_name: string;
  table_number: string | null;
  whatsapp_number: string | null;
  payment_method: "qris" | "cash";
  total_amount: number;
  status: OrderStatus;
  qris_payload: string | null;
  expires_at: string | null;
  telegram_messages: Array<{ chat_id: string; message_id: number }> | null;
  created_at: string;
  updated_at: string;
  order_items?: PublicOrderItem[];
}

export async function expireOrderIfNeeded(order: DbOrderRow): Promise<DbOrderRow> {
  if (
    order.status === "AWAITING_PAYMENT" &&
    order.expires_at &&
    new Date(order.expires_at).getTime() <= Date.now()
  ) {
    const supabase = getSupabaseAdmin();
    const nowIso = new Date().toISOString();
    await supabase
      .from("orders")
      .update({ status: "EXPIRED", updated_at: nowIso })
      .eq("id", order.id)
      .eq("status", "AWAITING_PAYMENT");

    return {
      ...order,
      status: "EXPIRED",
      updated_at: nowIso,
    };
  }
  return order;
}

export async function toPublicOrder(
  order: DbOrderRow,
  includeQrisImage = true
): Promise<PublicOrder> {
  let qrisDataUrl: string | null = null;
  if (
    includeQrisImage &&
    order.payment_method === "qris" &&
    order.status === "AWAITING_PAYMENT" &&
    order.qris_payload
  ) {
    qrisDataUrl = await generateQrisDataUrl(order.qris_payload);
  }

  return {
    id: order.id,
    order_code: order.order_code,
    order_date: order.order_date,
    service_type: order.service_type,
    customer_name: order.customer_name,
    table_number: order.table_number,
    payment_method: order.payment_method,
    total_amount: order.total_amount,
    status: order.status,
    qris_payload: order.status === "AWAITING_PAYMENT" ? order.qris_payload : null,
    qris_data_url: qrisDataUrl,
    expires_at: order.expires_at,
    created_at: order.created_at,
    updated_at: order.updated_at,
    items: (order.order_items ?? []).map((item) => ({
      id: item.id,
      menu_code: item.menu_code,
      menu_name: item.menu_name,
      category: item.category,
      unit_price: item.unit_price,
      quantity: item.quantity,
      sambal: item.sambal,
      spice_level: item.spice_level,
      extras: item.extras ?? [],
      extras_total: item.extras_total,
      note: item.note,
      subtotal: item.subtotal,
    })),
  };
}
