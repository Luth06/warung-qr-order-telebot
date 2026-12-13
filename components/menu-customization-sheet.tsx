"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Minus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/format";
import {
  SAMBAL_OPTIONS,
  SPICE_LEVEL_OPTIONS,
  type ExtraOption,
  type MenuItem,
  type SambalOption,
  type SelectedExtra,
  type SpiceLevelOption,
} from "@/lib/types";
import { cn } from "@/lib/utils";

interface MenuCustomizationSheetProps {
  menu: MenuItem | null;
  extras: ExtraOption[];
  onClose: () => void;
  onConfirm: (payload: {
    menu: MenuItem;
    quantity: number;
    sambal: SambalOption;
    spiceLevel: SpiceLevelOption;
    extras: SelectedExtra[];
    note: string;
  }) => void;
}

export function MenuCustomizationSheet({
  menu,
  extras,
  onClose,
  onConfirm,
}: MenuCustomizationSheetProps) {
  const [sambal, setSambal] = useState<SambalOption>("Sambal Bawang");
  const [spiceLevel, setSpiceLevel] = useState<SpiceLevelOption>("Sedang");
  const [selectedExtraCodes, setSelectedExtraCodes] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (menu) {
      setSambal("Sambal Bawang");
      setSpiceLevel("Sedang");
      setSelectedExtraCodes([]);
      setNote("");
      setQuantity(1);
    }
  }, [menu]);

  const toggleExtra = (code: string) => {
    setSelectedExtraCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const selectedExtras: SelectedExtra[] = extras
    .filter((e) => selectedExtraCodes.includes(e.code))
    .map((e) => ({ code: e.code, name: e.name, price: e.price }));

  const extrasTotal = selectedExtras.reduce((sum, e) => sum + e.price, 0);
  const totalPrice = menu ? (menu.price + extrasTotal) * quantity : 0;

  return (
    <AnimatePresence>
      {menu && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45"
          />

          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="relative z-10 w-full max-w-md bg-white rounded-t-2xl sm:rounded-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-4 py-3.5 border-b border-zinc-200">
              <div>
                <h2 className="text-base font-bold text-zinc-900">{menu.name}</h2>
                <p className="text-sm font-bold text-red-600 mt-0.5">
                  {formatRupiah(menu.price)}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="w-11 h-11 rounded-xl flex items-center justify-center text-zinc-500 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
              {/* Jenis Sambal (Wajib pilih 1) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-bold text-zinc-900">Jenis Sambal</h3>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-red-50 text-red-700">
                    Wajib pilih 1
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {SAMBAL_OPTIONS.map((option) => {
                    const active = sambal === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setSambal(option)}
                        className={cn(
                          "min-h-[44px] px-3 py-2 rounded-xl border text-sm font-medium text-left flex items-center justify-between gap-2 transition-colors cursor-pointer",
                          active
                            ? "border-red-600 bg-red-50 text-red-700 font-semibold"
                            : "border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50"
                        )}
                      >
                        <span>{option}</span>
                        <span
                          className={cn(
                            "w-4 h-4 rounded-full border flex items-center justify-center shrink-0",
                            active ? "border-red-600 bg-red-600" : "border-zinc-300"
                          )}
                        >
                          {active && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Level Pedas (Wajib pilih 1) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-bold text-zinc-900">Level Pedas</h3>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-red-50 text-red-700">
                    Wajib pilih 1
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {SPICE_LEVEL_OPTIONS.map((level) => {
                    const active = spiceLevel === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setSpiceLevel(level)}
                        className={cn(
                          "min-h-[44px] px-3 py-2 rounded-xl border text-sm font-medium text-center transition-colors cursor-pointer",
                          active
                            ? "border-red-600 bg-red-50 text-red-700 font-semibold"
                            : "border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50"
                        )}
                      >
                        {level}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tambahan / Ekstra (Opsional, multi-pilih) */}
              {extras.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-bold text-zinc-900">
                      Tambahan / Ekstra
                    </h3>
                    <span className="text-xs font-medium text-zinc-500">
                      Opsional
                    </span>
                  </div>
                  <div className="space-y-2">
                    {extras.map((extra) => {
                      const checked = selectedExtraCodes.includes(extra.code);
                      return (
                        <button
                          key={extra.code}
                          type="button"
                          onClick={() => toggleExtra(extra.code)}
                          className={cn(
                            "w-full min-h-[44px] px-3 py-2 rounded-xl border flex items-center justify-between gap-3 transition-colors cursor-pointer",
                            checked
                              ? "border-red-600 bg-red-50"
                              : "border-zinc-200 bg-white hover:bg-zinc-50"
                          )}
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={cn(
                                "w-5 h-5 rounded-md border flex items-center justify-center shrink-0",
                                checked
                                  ? "border-red-600 bg-red-600 text-white"
                                  : "border-zinc-300 bg-white"
                              )}
                            >
                              {checked && <Check className="w-3.5 h-3.5" />}
                            </span>
                            <span className="text-sm font-medium text-zinc-900">
                              {extra.name}
                            </span>
                          </div>
                          <span className="text-sm font-semibold text-zinc-700">
                            +{formatRupiah(extra.price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Catatan opsional */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="item-note"
                    className="text-sm font-bold text-zinc-900"
                  >
                    Catatan Singkat
                  </label>
                  <span className="text-xs text-zinc-500">Opsional</span>
                </div>
                <input
                  id="item-note"
                  type="text"
                  maxLength={140}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: paha atas, lalapan banyak, tanpa timun"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-white text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-zinc-200 bg-white flex items-center gap-3">
              <div className="flex items-center gap-1 border border-zinc-200 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Kurangi jumlah"
                  className="w-10 h-10 rounded-lg flex items-center justify-center hover:bg-zinc-100 cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-7 text-center text-sm font-bold text-zinc-900">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                  aria-label="Tambah jumlah"
                  className="w-10 h-10 rounded-lg flex items-center justify-center hover:bg-zinc-100 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <Button
                className="flex-1 min-h-[48px]"
                onClick={() =>
                  onConfirm({
                    menu,
                    quantity,
                    sambal,
                    spiceLevel,
                    extras: selectedExtras,
                    note: note.trim(),
                  })
                }
              >
                Tambah • {formatRupiah(totalPrice)}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
