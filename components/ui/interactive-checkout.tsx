"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Minus, Plus, ShoppingCart, X, CreditCard, Lock } from "lucide-react";
import Image from "next/image";
import NumberFlow from "@number-flow/react";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/format";
import type { CartItem, MenuCategory } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface Product {
  id: string;
  code: string;
  name: string;
  price: number;
  category: MenuCategory;
  image: string;
  isAvailable: boolean;
}

interface InteractiveCheckoutProps {
  products?: Product[];
  cart: CartItem[];
  isStoreOpen: boolean;
  onAddProduct: (product: Product) => void;
  onRemoveFromCart: (cartKey: string) => void;
  onUpdateQuantity: (cartKey: string, delta: number) => void;
  onProceedCheckout: () => void;
}

function getCartItemUnitTotal(item: CartItem): number {
  const extrasTotal = item.extras.reduce((sum, e) => sum + e.price, 0);
  return item.unitPrice + extrasTotal;
}

function InteractiveCheckout({
  products = [],
  cart,
  isStoreOpen,
  onAddProduct,
  onRemoveFromCart,
  onUpdateQuantity,
  onProceedCheckout,
}: InteractiveCheckoutProps) {
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = cart.reduce(
    (sum, item) => sum + getCartItemUnitTotal(item) * item.quantity,
    0
  );

  // Hitung total qty per menuId di keranjang untuk menampilkan badge "Di Keranjang"
  const qtyByMenuId = new Map<string, number>();
  for (const item of cart) {
    qtyByMenuId.set(item.menuId, (qtyByMenuId.get(item.menuId) ?? 0) + item.quantity);
  }

  return (
    <div className="w-full max-w-4xl mx-auto">
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Daftar Menu */}
        <div className="flex-1 space-y-3 pb-24 lg:pb-0">
          {products.length === 0 ? (
            <div className="p-8 rounded-xl bg-white border border-zinc-200 text-center text-sm text-zinc-500">
              Belum ada menu pada kategori ini.
            </div>
          ) : (
            products.map((product) => {
              const inCartQty = qtyByMenuId.get(product.id) ?? 0;
              const disabled = !product.isAvailable || !isStoreOpen;

              return (
                <motion.div
                  key={product.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={cn(
                    "group p-4 rounded-xl bg-white border transition-all duration-200",
                    product.isAvailable
                      ? inCartQty > 0
                        ? "border-red-300 ring-1 ring-red-100"
                        : "border-zinc-200 hover:border-zinc-300"
                      : "border-zinc-200 opacity-60 bg-zinc-50"
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-zinc-100 shrink-0">
                        <Image
                          src={product.image}
                          alt={product.name}
                          fill
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm sm:text-base font-bold text-zinc-900 leading-snug">
                            {product.name}
                          </h3>
                          {!product.isAvailable ? (
                            <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-red-100 text-red-700">
                              HABIS
                            </span>
                          ) : inCartQty > 0 ? (
                            <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-emerald-100 text-emerald-700">
                              {inCartQty} di keranjang
                            </span>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className="text-sm font-extrabold text-red-600">
                            {formatRupiah(product.price)}
                          </span>
                          <span className="text-xs text-zinc-400">•</span>
                          <span className="text-xs text-zinc-500">
                            {product.category}
                          </span>
                        </div>
                      </div>
                    </div>

                    <Button
                      size="sm"
                      variant={
                        !product.isAvailable || !isStoreOpen
                          ? "secondary"
                          : inCartQty > 0
                          ? "default"
                          : "outline"
                      }
                      disabled={disabled}
                      onClick={() => onAddProduct(product)}
                      className="min-h-[44px] px-3.5 shrink-0 gap-1.5"
                    >
                      {!product.isAvailable ? (
                        <span>Habis</span>
                      ) : !isStoreOpen ? (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>Tutup</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" />
                          <span>
                            {product.category === "Penyetan Utama"
                              ? "Pilih"
                              : "Tambah"}
                          </span>
                        </>
                      )}
                    </Button>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>

        {/* Panel Keranjang Desktop (sticky sidebar sesuai referensi Design System) */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className={cn(
            "hidden lg:flex lg:w-80 flex-col",
            "p-4 rounded-xl bg-white border border-zinc-200",
            "sticky top-20 max-h-[34rem] self-start"
          )}
        >
          <div className="flex items-center gap-2 mb-3">
            <ShoppingCart className="w-4 h-4 text-red-600" />
            <h2 className="text-sm font-bold text-zinc-900">
              Keranjang ({totalItems})
            </h2>
          </div>

          <motion.div className="flex-1 overflow-y-auto min-h-0 -mx-4 px-4 space-y-2.5">
            {cart.length === 0 ? (
              <p className="text-xs text-zinc-500 py-8 text-center">
                Belum ada menu dipilih.
              </p>
            ) : (
              <AnimatePresence initial={false} mode="popLayout">
                {cart.map((item) => {
                  const unitTotal = getCartItemUnitTotal(item);
                  return (
                    <motion.div
                      key={item.cartKey}
                      layout
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{
                        opacity: { duration: 0.2 },
                        layout: { duration: 0.2 },
                      }}
                      className="p-2.5 rounded-xl bg-zinc-50 border border-zinc-100"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-zinc-900 truncate">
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
                              + {item.extras.map((e) => e.name).join(", ")}
                            </p>
                          )}
                          {item.note && (
                            <p className="text-xs italic text-zinc-500">
                              &ldquo;{item.note}&rdquo;
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveFromCart(item.cartKey)}
                          aria-label={`Hapus ${item.name}`}
                          className="p-1.5 rounded-lg hover:bg-zinc-200 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.cartKey, -1)}
                            aria-label="Kurangi"
                            className="w-7 h-7 rounded-lg bg-white border border-zinc-200 flex items-center justify-center hover:bg-zinc-100 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-bold text-zinc-800 w-6 text-center">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.cartKey, 1)}
                            aria-label="Tambah"
                            className="w-7 h-7 rounded-lg bg-white border border-zinc-200 flex items-center justify-center hover:bg-zinc-100 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="text-xs font-bold text-zinc-900">
                          {formatRupiah(unitTotal * item.quantity)}
                        </span>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            )}
          </motion.div>

          <motion.div
            layout
            className="pt-3 mt-3 border-t border-zinc-200 bg-white"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-zinc-700">Total</span>
              <span className="text-base font-extrabold text-zinc-900">
                <NumberFlow
                  value={totalPrice}
                  locales="id-ID"
                  format={{
                    style: "currency",
                    currency: "IDR",
                    maximumFractionDigits: 0,
                  }}
                />
              </span>
            </div>
            <Button
              size="default"
              disabled={!isStoreOpen || cart.length === 0}
              onClick={onProceedCheckout}
              className="w-full gap-2"
            >
              <CreditCard className="w-4 h-4" />
              {isStoreOpen ? "Ringkasan Pesanan" : "Warung Tutup"}
            </Button>
          </motion.div>
        </motion.div>
      </div>

      {/* Floating Cart Bar Khusus Mobile (nyaman dioperasikan satu jempol) */}
      <AnimatePresence>
        {totalItems > 0 && isStoreOpen && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="lg:hidden fixed bottom-0 inset-x-0 z-30 p-3 bg-white/95 backdrop-blur border-t border-zinc-200"
          >
            <div className="max-w-md mx-auto">
              <Button
                size="lg"
                onClick={onProceedCheckout}
                className="w-full justify-between px-4 shadow-lg"
              >
                <span className="flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5" />
                  <span>{totalItems} item</span>
                </span>
                <span className="font-extrabold">
                  Pesan • {formatRupiah(totalPrice)}
                </span>
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export { InteractiveCheckout };
