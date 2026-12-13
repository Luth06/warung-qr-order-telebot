"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChefHat,
  Clock,
  RefreshCw,
  Utensils,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRupiah, formatTimeWib } from "@/lib/format";
import { getSupabaseBrowser } from "@/lib/supabase";
import { STORE_NAME } from "@/lib/store-config";
import type { OrderStatus, PublicOrder } from "@/lib/types";
import { cn } from "@/lib/utils";

interface OrderStatusStepperProps {
  initialOrder: PublicOrder;
  onOrderUpdated: (order: PublicOrder) => void;
  onOrderMore: () => void;
}

const STEPS: Array<{
  key: OrderStatus;
  title: string;
  description: string;
  icon: typeof Clock;
}> = [
  {
    key: "WAITING_CONFIRMATION",
    title: "Menunggu Konfirmasi",
    description: `Pesanan diterima & sedang dicek oleh ${STORE_NAME}.`,
    icon: Clock,
  },
  {
    key: "COOKING",
    title: "Sedang Dimasak",
    description: "Pesanan Anda valid dan sedang dimasak di dapur.",
    icon: ChefHat,
  },
  {
    key: "READY",
    title: "Makanan Siap!",
    description: "Pesanan sudah matang dan siap disajikan / diambil.",
    icon: Utensils,
  },
];

function getStepIndex(status: OrderStatus): number {
  if (status === "WAITING_CONFIRMATION") return 0;
  if (status === "COOKING") return 1;
  if (status === "READY") return 2;
  return -1;
}

export function OrderStatusStepper({
  initialOrder,
  onOrderUpdated,
  onOrderMore,
}: OrderStatusStepperProps) {
  const [order, setOrder] = useState<PublicOrder>(initialOrder);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    setOrder(initialOrder);
  }, [initialOrder]);

  const fetchLatestOrder = async () => {
    try {
      setIsRefreshing(true);
      const res = await fetch(`/api/orders/${order.id}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { order?: PublicOrder };
      if (data.order) {
        setOrder(data.order);
        onOrderUpdated(data.order);
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  // 1. Supabase Realtime listener pada tabel publik tanpa PII (order_status_live)
  useEffect(() => {
    if (
      order.status === "READY" ||
      order.status === "REJECTED" ||
      order.status === "EXPIRED"
    ) {
      return;
    }

    const supabase = getSupabaseBrowser();
    if (!supabase) return;

    const channel = supabase
      .channel(`order-status-${order.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "order_status_live",
          filter: `order_id=eq.${order.id}`,
        },
        (payload) => {
          const nextStatus = payload.new?.status as OrderStatus | undefined;
          if (nextStatus) {
            setOrder((prev) => {
              const updated = { ...prev, status: nextStatus };
              onOrderUpdated(updated);
              return updated;
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [order.id, order.status, onOrderUpdated]);

  // 2. Auto-polling tiap 8 detik sebagai fallback di sinyal seluler warung (PRD 6.1)
  useEffect(() => {
    if (
      order.status === "READY" ||
      order.status === "REJECTED" ||
      order.status === "EXPIRED"
    ) {
      return;
    }

    const interval = window.setInterval(() => {
      void fetchLatestOrder();
    }, 8000);

    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.id, order.status]);

  const currentStepIdx = getStepIndex(order.status);
  const isRejected = order.status === "REJECTED";
  const isExpired = order.status === "EXPIRED";
  const isReady = order.status === "READY";

  return (
    <div className="w-full max-w-md mx-auto space-y-4 pb-8">
      {/* Kartu Status Utama */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-zinc-500">Kode Antrean</p>
            <h2 className="text-2xl font-extrabold text-zinc-900 tracking-tight">
              {order.order_code}
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              {order.customer_name} •{" "}
              {order.service_type === "dine_in"
                ? `Dine-in Meja ${order.table_number ?? "-"}`
                : "Take Away"}{" "}
              • {formatTimeWib(order.created_at)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchLatestOrder()}
            disabled={isRefreshing}
            aria-label="Perbarui status"
            className="w-11 h-11 rounded-xl border border-zinc-200 flex items-center justify-center text-zinc-600 hover:bg-zinc-50 cursor-pointer shrink-0"
          >
            <RefreshCw
              className={cn("w-4 h-4", isRefreshing && "animate-spin")}
            />
          </button>
        </div>

        {/* State Khusus: Ditolak / Expired */}
        {isRejected ? (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 space-y-2">
            <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
              <XCircle className="w-5 h-5 shrink-0" />
              <span>Pesanan Ditolak</span>
            </div>
            <p className="text-xs text-red-700 leading-relaxed">
              Mohon maaf, pesanan Anda tidak dapat diproses. Jika Anda sudah
              terlanjur melakukan pembayaran QRIS, silakan langsung hubungi kasir
              {STORE_NAME} dengan menunjukkan kode{" "}
              <b>{order.order_code}</b>.
            </p>
          </div>
        ) : isExpired ? (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 space-y-2">
            <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>Pembayaran QRIS Expired</span>
            </div>
            <p className="text-xs text-red-700 leading-relaxed">
              Batas waktu pembayaran 15 menit telah habis. Silakan buat pesanan
              baru.
            </p>
          </div>
        ) : (
          /* Timeline 3 Tahap Sesuai PRD */
          <div className="space-y-4">
            {isReady && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-emerald-800 text-sm font-bold">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>
                  {order.service_type === "take_away"
                    ? "Makanan Siap! Silakan ambil pesanan Anda di warung."
                    : `Makanan Siap! Segera diantar ke Meja ${order.table_number ?? "-"}.`}
                </span>
              </div>
            )}

            <ol className="relative space-y-4">
              {STEPS.map((step, idx) => {
                const Icon = step.icon;
                const isDone = currentStepIdx > idx || (isReady && idx === 2);
                const isCurrent = currentStepIdx === idx && !isReady;

                return (
                  <li key={step.key} className="flex items-start gap-3">
                    <div
                      className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center shrink-0 border-2 transition-colors",
                        isDone
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : isCurrent
                          ? "bg-amber-50 border-amber-500 text-amber-600"
                          : "bg-zinc-50 border-zinc-200 text-zinc-400"
                      )}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="pt-0.5">
                      <p
                        className={cn(
                          "text-sm font-bold",
                          isDone
                            ? "text-emerald-700"
                            : isCurrent
                            ? "text-amber-700"
                            : "text-zinc-400"
                        )}
                      >
                        {step.title}
                      </p>
                      <p
                        className={cn(
                          "text-xs mt-0.5",
                          isDone || isCurrent
                            ? "text-zinc-600"
                            : "text-zinc-400"
                        )}
                      >
                        {step.description}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>

      {/* Ringkasan Item Pesanan */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-zinc-900">Detail Pesanan</h3>
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-700">
            {order.payment_method === "qris" ? "QRIS" : "Cash di Kasir"}
          </span>
        </div>
        <div className="divide-y divide-zinc-100">
          {order.items.map((item) => (
            <div key={item.id} className="py-2.5 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-zinc-900">
                    {item.menu_name} ×{item.quantity}
                  </p>
                  {(item.sambal || item.spice_level) && (
                    <p className="text-xs text-zinc-500">
                      {[item.sambal, item.spice_level]
                        .filter(Boolean)
                        .join(" • ")}
                    </p>
                  )}
                  {item.extras.length > 0 && (
                    <p className="text-xs text-zinc-500">
                      Ekstra: {item.extras.map((e) => e.name).join(", ")}
                    </p>
                  )}
                  {item.note && (
                    <p className="text-xs italic text-zinc-500">
                      Catatan: &ldquo;{item.note}&rdquo;
                    </p>
                  )}
                </div>
                <span className="text-sm font-bold text-zinc-900 shrink-0">
                  {formatRupiah(item.subtotal)}
                </span>
              </div>
            </div>
          ))}
        </div>
        <div className="pt-3 border-t border-zinc-200 flex items-center justify-between">
          <span className="text-sm font-semibold text-zinc-700">Total</span>
          <span className="text-base font-extrabold text-red-600">
            {formatRupiah(order.total_amount)}
          </span>
        </div>
      </div>

      <Button variant="outline" onClick={onOrderMore} className="w-full">
        Pesan Menu Lagi
      </Button>
    </div>
  );
}
