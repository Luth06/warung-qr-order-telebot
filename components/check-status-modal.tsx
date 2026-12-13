"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PublicOrder } from "@/lib/types";

interface CheckStatusModalProps {
  open: boolean;
  savedOrder: { id: string; order_code: string } | null;
  onClose: () => void;
  onOrderFound: (order: PublicOrder) => void;
}

export function CheckStatusModal({
  open,
  savedOrder,
  onClose,
  onOrderFound,
}: CheckStatusModalProps) {
  const [code, setCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const lookupByCode = async (searchCode: string) => {
    const trimmed = searchCode.trim();
    if (!trimmed) {
      setErrorMsg("Masukkan kode pesanan Anda (contoh: #NA-001).");
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/orders?code=${encodeURIComponent(trimmed)}`,
        { cache: "no-store" }
      );
      const data = (await res.json()) as {
        order?: PublicOrder;
        error?: string;
      };

      if (!res.ok || !data.order) {
        setErrorMsg(data.error ?? "Pesanan tidak ditemukan.");
        return;
      }

      onOrderFound(data.order);
      onClose();
    } catch {
      setErrorMsg("Gagal memeriksa status pesanan. Coba lagi.");
    } finally {
      setIsLoading(false);
    }
  };

  const openSavedOrder = async () => {
    if (!savedOrder) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/orders/${savedOrder.id}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        order?: PublicOrder;
        error?: string;
      };
      if (!res.ok || !data.order) {
        setErrorMsg(data.error ?? "Pesanan terakhir tidak ditemukan.");
        return;
      }
      onOrderFound(data.order);
      onClose();
    } catch {
      setErrorMsg("Gagal memuat pesanan terakhir.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="relative z-10 w-full max-w-sm bg-white rounded-2xl border border-zinc-200 p-5 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-zinc-900">
                Cek Status Pesanan
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-500 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {savedOrder && (
              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-zinc-500">Pesanan Terakhir di HP ini</p>
                  <p className="text-sm font-extrabold text-zinc-900">
                    {savedOrder.order_code}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isLoading}
                  onClick={() => void openSavedOrder()}
                >
                  Buka
                </Button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void lookupByCode(code);
              }}
              className="space-y-3"
            >
              <div>
                <label
                  htmlFor="search-order-code"
                  className="block text-xs font-bold text-zinc-700 mb-1.5"
                >
                  Cari dengan Kode Pesanan
                </label>
                <input
                  id="search-order-code"
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Contoh: #NA-012"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              {errorMsg && (
                <p className="text-xs font-semibold text-red-600">{errorMsg}</p>
              )}

              <Button type="submit" disabled={isLoading} className="w-full gap-2">
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mencari...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>Cek Status</span>
                  </>
                )}
              </Button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
