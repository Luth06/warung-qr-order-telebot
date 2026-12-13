"use client";

import { AlertTriangle, ClipboardList, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { STORE_NAME } from "@/lib/store-config";

interface StoreHeaderProps {
  isStoreOpen: boolean;
  tableFromQr?: string | null;
  lastOrderCode?: string | null;
  onOpenCheckStatus: () => void;
}

export function StoreHeader({
  isStoreOpen,
  tableFromQr,
  lastOrderCode,
  onOpenCheckStatus,
}: StoreHeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-white border-b border-zinc-200">
      <div className="w-full max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0">
            <Store className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold text-zinc-900 truncate leading-tight">
              {STORE_NAME}
            </h1>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span
                className={
                  isStoreOpen
                    ? "inline-flex items-center gap-1 text-xs font-semibold text-emerald-700"
                    : "inline-flex items-center gap-1 text-xs font-semibold text-red-600"
                }
              >
                <span
                  className={
                    isStoreOpen
                      ? "w-2 h-2 rounded-full bg-emerald-500"
                      : "w-2 h-2 rounded-full bg-red-500"
                  }
                />
                {isStoreOpen ? "Buka" : "Tutup"}
              </span>
              {tableFromQr ? (
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                  Meja {tableFromQr}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={onOpenCheckStatus}
          className="shrink-0 min-h-[44px] gap-1.5"
        >
          <ClipboardList className="w-4 h-4 text-red-600" />
          <span>{lastOrderCode ? `Status ${lastOrderCode}` : "Cek Status Pesanan"}</span>
        </Button>
      </div>

      {!isStoreOpen && (
        <div className="bg-red-50 border-t border-red-200">
          <div className="w-full max-w-4xl mx-auto px-4 py-2.5 flex items-center gap-2.5 text-sm text-red-700 font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
            <span>
              Maaf, {STORE_NAME} sedang tutup. Anda tetap dapat melihat daftar menu.
            </span>
          </div>
        </div>
      )}
    </header>
  );
}
