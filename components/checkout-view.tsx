"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Banknote,
  Loader2,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRupiah, isValidWhatsApp } from "@/lib/format";
import type { CartItem, PaymentMethod, ServiceType } from "@/lib/types";
import { cn } from "@/lib/utils";

interface CheckoutViewProps {
  cart: CartItem[];
  initialTableNumber?: string | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onBack: () => void;
  onUpdateQuantity: (cartKey: string, delta: number) => void;
  onRemoveFromCart: (cartKey: string) => void;
  onSubmitOrder: (payload: {
    serviceType: ServiceType;
    customerName: string;
    tableNumber?: string;
    whatsappNumber?: string;
    paymentMethod: PaymentMethod;
  }) => void;
}

function getCartItemUnitTotal(item: CartItem): number {
  return item.unitPrice + item.extras.reduce((sum, e) => sum + e.price, 0);
}

export function CheckoutView({
  cart,
  initialTableNumber,
  isSubmitting,
  errorMessage,
  onBack,
  onUpdateQuantity,
  onRemoveFromCart,
  onSubmitOrder,
}: CheckoutViewProps) {
  const [serviceType, setServiceType] = useState<ServiceType>(
    initialTableNumber ? "dine_in" : "dine_in"
  );
  const [customerName, setCustomerName] = useState("");
  const [tableNumber, setTableNumber] = useState(initialTableNumber ?? "");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("qris");
  const [localError, setLocalError] = useState<string | null>(null);

  // Proteksi PRD 6.3: Take Away wajib QRIS
  useEffect(() => {
    if (serviceType === "take_away" && paymentMethod === "cash") {
      setPaymentMethod("qris");
    }
  }, [serviceType, paymentMethod]);

  const totalAmount = cart.reduce(
    (sum, item) => sum + getCartItemUnitTotal(item) * item.quantity,
    0
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const trimmedName = customerName.trim();
    if (!trimmedName) {
      setLocalError("Mohon isi nama Anda terlebih dahulu.");
      return;
    }

    if (serviceType === "dine_in") {
      if (!tableNumber.trim()) {
        setLocalError("Mohon isi nomor meja untuk pesanan Dine-in.");
        return;
      }
    } else {
      if (!isValidWhatsApp(whatsappNumber)) {
        setLocalError(
          "Nomor WhatsApp tidak valid. Gunakan format 08xx atau 628xx."
        );
        return;
      }
    }

    onSubmitOrder({
      serviceType,
      customerName: trimmedName,
      tableNumber: serviceType === "dine_in" ? tableNumber.trim() : undefined,
      whatsappNumber:
        serviceType === "take_away" ? whatsappNumber.trim() : undefined,
      paymentMethod: serviceType === "take_away" ? "qris" : paymentMethod,
    });
  };

  return (
    <div className="w-full max-w-md mx-auto space-y-4 pb-8">
      {/* Header kembali */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className="w-11 h-11 rounded-xl bg-white border border-zinc-200 flex items-center justify-center text-zinc-700 hover:bg-zinc-50 cursor-pointer"
          aria-label="Kembali ke katalog"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-lg font-bold text-zinc-900">Ringkasan Pesanan</h2>
          <p className="text-xs text-zinc-500">
            Periksa pesanan dan lengkapi data di bawah ini
          </p>
        </div>
      </div>

      {/* Daftar Item di Keranjang */}
      <section className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
        <h3 className="text-sm font-bold text-zinc-900">Daftar Menu Dipilih</h3>
        {cart.length === 0 ? (
          <p className="text-sm text-zinc-500 py-4 text-center">
            Keranjang kosong. Kembali ke katalog untuk memilih menu.
          </p>
        ) : (
          <div className="divide-y divide-zinc-100">
            {cart.map((item) => {
              const unitTotal = getCartItemUnitTotal(item);
              return (
                <div key={item.cartKey} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-zinc-900">
                        {item.name}
                      </p>
                      {(item.sambal || item.spiceLevel) && (
                        <p className="text-xs text-zinc-500 mt-0.5">
                          {[item.sambal, item.spiceLevel]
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
                    <button
                      type="button"
                      onClick={() => onRemoveFromCart(item.cartKey)}
                      aria-label={`Hapus ${item.name}`}
                      className="p-2 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between mt-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.cartKey, -1)}
                        aria-label="Kurangi"
                        className="w-9 h-9 rounded-lg border border-zinc-200 flex items-center justify-center hover:bg-zinc-50 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center text-sm font-bold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.cartKey, 1)}
                        aria-label="Tambah"
                        className="w-9 h-9 rounded-lg border border-zinc-200 flex items-center justify-center hover:bg-zinc-50 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-extrabold text-zinc-900">
                      {formatRupiah(unitTotal * item.quantity)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="pt-3 border-t border-zinc-200 flex items-center justify-between">
          <span className="text-sm font-semibold text-zinc-700">Total Bayar</span>
          <span className="text-lg font-extrabold text-red-600">
            {formatRupiah(totalAmount)}
          </span>
        </div>
      </section>

      {/* Form Identitas & Pembayaran */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-4"
      >
        {/* Segmented Control: Dine-in vs Take Away */}
        <div>
          <label className="block text-sm font-bold text-zinc-900 mb-2">
            Jenis Layanan
          </label>
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-zinc-100">
            <button
              type="button"
              onClick={() => setServiceType("dine_in")}
              className={cn(
                "min-h-[44px] rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer",
                serviceType === "dine_in"
                  ? "bg-white text-red-600 shadow-sm"
                  : "text-zinc-600 hover:text-zinc-900"
              )}
            >
              <UtensilsCrossed className="w-4 h-4" />
              <span>Dine-in</span>
            </button>
            <button
              type="button"
              onClick={() => setServiceType("take_away")}
              className={cn(
                "min-h-[44px] rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer",
                serviceType === "take_away"
                  ? "bg-white text-red-600 shadow-sm"
                  : "text-zinc-600 hover:text-zinc-900"
              )}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Take Away</span>
            </button>
          </div>
        </div>

        {/* Nama */}
        <div>
          <label
            htmlFor="customer-name"
            className="block text-sm font-bold text-zinc-900 mb-1.5"
          >
            Nama Pemesan
          </label>
          <input
            id="customer-name"
            type="text"
            required
            maxLength={60}
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Masukkan nama Anda"
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-600"
          />
        </div>

        {/* Nomor Meja (Dine-in) atau Nomor WA (Take Away) */}
        {serviceType === "dine_in" ? (
          <div>
            <label
              htmlFor="table-number"
              className="block text-sm font-bold text-zinc-900 mb-1.5"
            >
              Nomor Meja
            </label>
            <input
              id="table-number"
              type="text"
              required
              maxLength={15}
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              placeholder="Contoh: 4"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>
        ) : (
          <div>
            <label
              htmlFor="wa-number"
              className="block text-sm font-bold text-zinc-900 mb-1.5"
            >
              Nomor WhatsApp Aktif
            </label>
            <input
              id="wa-number"
              type="tel"
              required
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="Contoh: 081234567890"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-600"
            />
            <p className="text-xs text-zinc-500 mt-1">
              Digunakan pemilik warung untuk mengabari saat makanan siap diambil.
            </p>
          </div>
        )}

        {/* Metode Pembayaran */}
        <div>
          <label className="block text-sm font-bold text-zinc-900 mb-2">
            Metode Pembayaran
          </label>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setPaymentMethod("qris")}
              className={cn(
                "w-full min-h-[52px] px-3.5 py-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer",
                paymentMethod === "qris"
                  ? "border-red-600 bg-red-50"
                  : "border-zinc-200 bg-white hover:bg-zinc-50"
              )}
            >
              <div className="flex items-center gap-3">
                <QrCode className="w-5 h-5 text-red-600 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-zinc-900">
                    QRIS (Nominal Otomatis)
                  </p>
                  <p className="text-xs text-zinc-500">
                    Scan lewat m-banking / e-wallet tanpa ketik nominal
                  </p>
                </div>
              </div>
              <span
                className={cn(
                  "w-4 h-4 rounded-full border flex items-center justify-center shrink-0",
                  paymentMethod === "qris"
                    ? "border-red-600 bg-red-600"
                    : "border-zinc-300"
                )}
              >
                {paymentMethod === "qris" && (
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                )}
              </span>
            </button>

            {/* Cash hanya muncul untuk Dine-in sesuai PRD 6.3 */}
            {serviceType === "dine_in" && (
              <button
                type="button"
                onClick={() => setPaymentMethod("cash")}
                className={cn(
                  "w-full min-h-[52px] px-3.5 py-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer",
                  paymentMethod === "cash"
                    ? "border-red-600 bg-red-50"
                    : "border-zinc-200 bg-white hover:bg-zinc-50"
                )}
              >
                <div className="flex items-center gap-3">
                  <Banknote className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <p className="text-sm font-bold text-zinc-900">
                      Cash (Bayar di Kasir)
                    </p>
                    <p className="text-xs text-zinc-500">
                      Khusus makan di tempat (Dine-in)
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    "w-4 h-4 rounded-full border flex items-center justify-center shrink-0",
                    paymentMethod === "cash"
                      ? "border-red-600 bg-red-600"
                      : "border-zinc-300"
                  )}
                >
                  {paymentMethod === "cash" && (
                    <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  )}
                </span>
              </button>
            )}
          </div>
        </div>

        {(localError || errorMessage) && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
            {localError ?? errorMessage}
          </div>
        )}

        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting || cart.length === 0}
          className="w-full"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Memproses Pesanan...</span>
            </>
          ) : paymentMethod === "cash" && serviceType === "dine_in" ? (
            <span>Kirim Pesanan (Bayar di Kasir)</span>
          ) : (
            <span>Lanjut Bayar QRIS • {formatRupiah(totalAmount)}</span>
          )}
        </Button>
      </form>
    </div>
  );
}
