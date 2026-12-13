"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ImagePlus,
  Loader2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/format";
import type { PublicOrder } from "@/lib/types";

interface QrisPaymentCardProps {
  order: PublicOrder;
  onPaymentConfirmed: (updatedOrder: PublicOrder) => void;
  onCreateNewOrder: () => void;
}

function getRemainingSeconds(expiresAt: string | null): number {
  if (!expiresAt) return 0;
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  return Math.max(0, Math.floor(diffMs / 1000));
}

function formatCountdown(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function QrisPaymentCard({
  order,
  onPaymentConfirmed,
  onCreateNewOrder,
}: QrisPaymentCardProps) {
  const [remainingSec, setRemainingSec] = useState<number>(() =>
    getRemainingSeconds(order.expires_at)
  );
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isExpired = order.status === "EXPIRED" || remainingSec <= 0;

  useEffect(() => {
    setRemainingSec(getRemainingSeconds(order.expires_at));
    const timer = window.setInterval(() => {
      setRemainingSec(getRemainingSeconds(order.expires_at));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [order.expires_at]);

  const handleConfirmPaid = async () => {
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const formData = new FormData();
      if (proofFile) {
        formData.append("proof", proofFile);
      }

      const res = await fetch(`/api/orders/${order.id}/confirm-payment`, {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as {
        order?: PublicOrder;
        error?: string;
      };

      if (!res.ok) {
        if (data.order) {
          onPaymentConfirmed(data.order);
        }
        setErrorMsg(data.error ?? "Gagal mengonfirmasi pembayaran.");
        return;
      }

      if (data.order) {
        onPaymentConfirmed(data.order);
      }
    } catch {
      setErrorMsg("Koneksi terganggu. Silakan coba tekan tombol sekali lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isExpired) {
    return (
      <div className="w-full max-w-md mx-auto bg-white rounded-2xl border border-red-200 p-6 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div>
          <span className="inline-block px-2.5 py-1 rounded-full text-xs font-bold bg-red-100 text-red-700 mb-2">
            QRIS EXPIRED
          </span>
          <h2 className="text-lg font-bold text-zinc-900">
            Batas Waktu Bayar Habis
          </h2>
          <p className="text-sm text-zinc-600 mt-1">
            Pesanan <b>{order.order_code}</b> telah melewati batas waktu 15 menit.
            Silakan buat pesanan baru.
          </p>
        </div>
        <Button onClick={onCreateNewOrder} className="w-full">
          Kembali ke Menu
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto bg-white rounded-2xl border border-zinc-200 p-5 space-y-5">
      {/* Header & Countdown */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-zinc-500">Kode Pesanan</p>
          <p className="text-base font-extrabold text-zinc-900">
            {order.order_code}
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-700">
          <Clock className="w-4 h-4" />
          <span className="text-sm font-bold tabular-nums">
            {formatCountdown(remainingSec)}
          </span>
        </div>
      </div>

      {/* Nominal Total */}
      <div className="text-center py-3 px-4 rounded-xl bg-zinc-50 border border-zinc-200">
        <p className="text-xs font-medium text-zinc-500">
          Total Pembayaran (Nominal Terkunci Otomatis)
        </p>
        <p className="text-2xl font-extrabold text-red-600 mt-0.5">
          {formatRupiah(order.total_amount)}
        </p>
      </div>

      {/* Kotak Putih QRIS Ber-margin agar mudah dipindai */}
      <div className="flex flex-col items-center">
        <div className="p-4 bg-white rounded-2xl border-2 border-zinc-200 shadow-xs">
          {order.qris_data_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={order.qris_data_url}
              alt={`QRIS Pembayaran ${order.order_code}`}
              className="w-60 h-60 object-contain"
            />
          ) : (
            <div className="w-60 h-60 flex items-center justify-center text-xs text-zinc-500 text-center px-4">
              QRIS tidak tersedia. Pastikan QRIS_STATIC_PAYLOAD sudah dikonfigurasi.
            </div>
          )}
        </div>
        <p className="text-xs text-zinc-500 text-center mt-2.5 max-w-xs">
          Scan menggunakan m-banking atau e-wallet Anda. Nominal otomatis terisi{" "}
          <b>{formatRupiah(order.total_amount)}</b>.
        </p>
      </div>

      {/* Upload Bukti Bayar (Opsional) */}
      <div className="space-y-2">
        <label className="block text-xs font-bold text-zinc-700">
          Lampirkan Bukti Bayar (Opsional)
        </label>
        {proofFile ? (
          <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
            <span className="text-xs font-semibold text-emerald-800 truncate">
              {proofFile.name}
            </span>
            <button
              type="button"
              onClick={() => setProofFile(null)}
              aria-label="Hapus bukti bayar"
              className="p-1 rounded-lg text-emerald-700 hover:bg-emerald-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <label className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 hover:bg-zinc-100 flex items-center justify-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer transition-colors">
            <ImagePlus className="w-4 h-4 text-zinc-500" />
            <span>Pilih Screenshot Bukti Transfer</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setProofFile(file);
              }}
            />
          </label>
        )}
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Tombol Konfirmasi */}
      <Button
        size="lg"
        disabled={isSubmitting}
        onClick={handleConfirmPaid}
        className="w-full gap-2"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Mengirim Konfirmasi...</span>
          </>
        ) : (
          <>
            <CheckCircle2 className="w-5 h-5" />
            <span>Saya Sudah Bayar</span>
          </>
        )}
      </Button>
    </div>
  );
}
