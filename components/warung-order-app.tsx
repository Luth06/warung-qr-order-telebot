"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { CategoryTabs, type CategoryFilter } from "@/components/category-tabs";
import { CheckStatusModal } from "@/components/check-status-modal";
import { CheckoutView } from "@/components/checkout-view";
import { MenuCustomizationSheet } from "@/components/menu-customization-sheet";
import { OrderStatusStepper } from "@/components/order-status-stepper";
import { QrisPaymentCard } from "@/components/qris-payment-card";
import { StoreHeader } from "@/components/store-header";
import { Button } from "@/components/ui/button";
import {
  InteractiveCheckout,
  type Product,
} from "@/components/ui/interactive-checkout";
import { STORE_NAME } from "@/lib/store-config";
import type {
  CartItem,
  ExtraOption,
  MenuItem,
  PaymentMethod,
  PublicOrder,
  SambalOption,
  SelectedExtra,
  ServiceType,
  SpiceLevelOption,
  StoreDataResponse,
} from "@/lib/types";

type ActiveScreen = "catalog" | "checkout" | "qris" | "status";

const LAST_ORDER_STORAGE_KEY = "warung_qr_order_last_order";

interface SavedOrderRef {
  id: string;
  order_code: string;
}

function getDefaultImageForCategory(category: MenuItem["category"]): string {
  if (category === "Penyetan Utama") return "/images/menu-penyetan.svg";
  if (category === "Lauk Tambahan") return "/images/menu-lauk.svg";
  return "/images/menu-minuman.svg";
}

function buildCartKey(
  menuCode: string,
  sambal?: string,
  spiceLevel?: string,
  extras: SelectedExtra[] = [],
  note = ""
): string {
  const extraKey = extras
    .map((e) => e.code)
    .sort()
    .join(",");
  return `${menuCode}|${sambal ?? ""}|${spiceLevel ?? ""}|${extraKey}|${note
    .trim()
    .toLowerCase()}`;
}

export function WarungOrderApp() {
  const searchParams = useSearchParams();
  const tableFromQr = searchParams.get("meja")?.trim() || null;

  const [screen, setScreen] = useState<ActiveScreen>("catalog");
  const [isLoadingStore, setIsLoadingStore] = useState(true);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [isStoreOpen, setIsStoreOpen] = useState(true);
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [extras, setExtras] = useState<ExtraOption[]>([]);

  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("Semua");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customizingMenu, setCustomizingMenu] = useState<MenuItem | null>(null);

  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const [activeOrder, setActiveOrder] = useState<PublicOrder | null>(null);
  const [savedOrder, setSavedOrder] = useState<SavedOrderRef | null>(null);
  const [isCheckStatusOpen, setIsCheckStatusOpen] = useState(false);

  const loadStore = useCallback(async () => {
    setIsLoadingStore(true);
    setStoreError(null);
    try {
      const res = await fetch("/api/store", { cache: "no-store" });
      const data = (await res.json()) as StoreDataResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Gagal memuat data warung.");
      }
      setIsStoreOpen(data.is_open);
      setMenus(data.menus);
      setExtras(data.extras);
    } catch (err) {
      setStoreError(
        err instanceof Error ? err.message : "Gagal memuat katalog menu."
      );
    } finally {
      setIsLoadingStore(false);
    }
  }, []);

  useEffect(() => {
    void loadStore();
  }, [loadStore]);

  // Baca kode pesanan terakhir dari localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LAST_ORDER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedOrderRef;
        if (parsed?.id && parsed?.order_code) {
          setSavedOrder(parsed);
        }
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
  }, []);

  const persistLastOrder = useCallback((order: PublicOrder) => {
    const ref: SavedOrderRef = { id: order.id, order_code: order.order_code };
    setSavedOrder(ref);
    try {
      window.localStorage.setItem(LAST_ORDER_STORAGE_KEY, JSON.stringify(ref));
    } catch {
      // Abaikan error kuota/privasi
    }
  }, []);

  const filteredProducts: Product[] = useMemo(() => {
    const list =
      activeCategory === "Semua"
        ? menus
        : menus.filter((m) => m.category === activeCategory);

    return list.map((m) => ({
      id: m.id,
      code: m.code,
      name: m.name,
      price: m.price,
      category: m.category,
      image: m.image_url || getDefaultImageForCategory(m.category),
      isAvailable: m.is_available,
    }));
  }, [menus, activeCategory]);

  const handleAddProduct = (product: Product) => {
    if (!isStoreOpen || !product.isAvailable) return;

    const fullMenu = menus.find((m) => m.id === product.id);
    if (!fullMenu) return;

    // Hanya Penyetan Utama yang membuka Bottom Sheet kustomisasi
    if (fullMenu.category === "Penyetan Utama") {
      setCustomizingMenu(fullMenu);
      return;
    }

    // Lauk Tambahan & Minuman langsung masuk keranjang
    const cartKey = buildCartKey(fullMenu.code);
    setCart((current) => {
      const existing = current.find((item) => item.cartKey === cartKey);
      if (existing) {
        return current.map((item) =>
          item.cartKey === cartKey
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [
        ...current,
        {
          cartKey,
          menuId: fullMenu.id,
          menuCode: fullMenu.code,
          name: fullMenu.name,
          category: fullMenu.category,
          unitPrice: fullMenu.price,
          image: fullMenu.image_url || getDefaultImageForCategory(fullMenu.category),
          quantity: 1,
          extras: [],
        },
      ];
    });
  };

  const handleConfirmCustomization = (payload: {
    menu: MenuItem;
    quantity: number;
    sambal: SambalOption;
    spiceLevel: SpiceLevelOption;
    extras: SelectedExtra[];
    note: string;
  }) => {
    const cartKey = buildCartKey(
      payload.menu.code,
      payload.sambal,
      payload.spiceLevel,
      payload.extras,
      payload.note
    );

    setCart((current) => {
      const existing = current.find((item) => item.cartKey === cartKey);
      if (existing) {
        return current.map((item) =>
          item.cartKey === cartKey
            ? { ...item, quantity: item.quantity + payload.quantity }
            : item
        );
      }
      return [
        ...current,
        {
          cartKey,
          menuId: payload.menu.id,
          menuCode: payload.menu.code,
          name: payload.menu.name,
          category: payload.menu.category,
          unitPrice: payload.menu.price,
          image:
            payload.menu.image_url ||
            getDefaultImageForCategory(payload.menu.category),
          quantity: payload.quantity,
          sambal: payload.sambal,
          spiceLevel: payload.spiceLevel,
          extras: payload.extras,
          note: payload.note || undefined,
        },
      ];
    });

    setCustomizingMenu(null);
  };

  const handleRemoveFromCart = (cartKey: string) => {
    setCart((current) => current.filter((item) => item.cartKey !== cartKey));
  };

  const handleUpdateQuantity = (cartKey: string, delta: number) => {
    setCart((current) =>
      current
        .map((item) =>
          item.cartKey === cartKey
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleSubmitOrder = async (payload: {
    serviceType: ServiceType;
    customerName: string;
    tableNumber?: string;
    whatsappNumber?: string;
    paymentMethod: PaymentMethod;
  }) => {
    setIsSubmittingOrder(true);
    setCheckoutError(null);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceType: payload.serviceType,
          customerName: payload.customerName,
          tableNumber: payload.tableNumber,
          whatsappNumber: payload.whatsappNumber,
          paymentMethod: payload.paymentMethod,
          items: cart.map((item) => ({
            menuCode: item.menuCode,
            quantity: item.quantity,
            sambal: item.sambal,
            spiceLevel: item.spiceLevel,
            extraCodes: item.extras.map((e) => e.code),
            note: item.note,
          })),
        }),
      });

      const data = (await res.json()) as {
        order?: PublicOrder;
        error?: string;
      };

      if (!res.ok || !data.order) {
        setCheckoutError(data.error ?? "Gagal mengirim pesanan.");
        // Jika warung baru saja ditutup atau menu baru habis, muat ulang katalog
        if (res.status === 403 || res.status === 409) {
          void loadStore();
        }
        return;
      }

      persistLastOrder(data.order);
      setActiveOrder(data.order);
      setCart([]);
      setScreen(
        data.order.status === "AWAITING_PAYMENT" ? "qris" : "status"
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setCheckoutError("Gagal terhubung ke server. Periksa koneksi Anda.");
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handleOpenFoundOrder = (order: PublicOrder) => {
    persistLastOrder(order);
    setActiveOrder(order);
    setScreen(order.status === "AWAITING_PAYMENT" ? "qris" : "status");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50">
      <StoreHeader
        isStoreOpen={isStoreOpen}
        tableFromQr={tableFromQr}
        lastOrderCode={savedOrder?.order_code ?? null}
        onOpenCheckStatus={() => setIsCheckStatusOpen(true)}
      />

      <main className="flex-1 w-full px-4 py-5">
        {screen === "catalog" && (
          <div className="w-full max-w-4xl mx-auto space-y-4">
            {isLoadingStore ? (
              <div className="py-16 flex flex-col items-center justify-center gap-3 text-zinc-500">
                <Loader2 className="w-6 h-6 animate-spin text-red-600" />
                <p className="text-sm font-medium">Memuat menu {STORE_NAME}...</p>
              </div>
            ) : storeError ? (
              <div className="max-w-md mx-auto bg-white rounded-2xl border border-red-200 p-6 text-center space-y-3">
                <AlertTriangle className="w-8 h-8 text-red-600 mx-auto" />
                <h2 className="text-base font-bold text-zinc-900">
                  Gagal Memuat Menu
                </h2>
                <p className="text-xs text-zinc-600">{storeError}</p>
                <Button
                  variant="outline"
                  onClick={() => void loadStore()}
                  className="gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  Coba Lagi
                </Button>
              </div>
            ) : (
              <>
                <CategoryTabs
                  activeCategory={activeCategory}
                  onSelectCategory={setActiveCategory}
                />

                <InteractiveCheckout
                  products={filteredProducts}
                  cart={cart}
                  isStoreOpen={isStoreOpen}
                  onAddProduct={handleAddProduct}
                  onRemoveFromCart={handleRemoveFromCart}
                  onUpdateQuantity={handleUpdateQuantity}
                  onProceedCheckout={() => {
                    setCheckoutError(null);
                    setScreen("checkout");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                />
              </>
            )}
          </div>
        )}

        {screen === "checkout" && (
          <CheckoutView
            cart={cart}
            initialTableNumber={tableFromQr}
            isSubmitting={isSubmittingOrder}
            errorMessage={checkoutError}
            onBack={() => setScreen("catalog")}
            onUpdateQuantity={handleUpdateQuantity}
            onRemoveFromCart={handleRemoveFromCart}
            onSubmitOrder={handleSubmitOrder}
          />
        )}

        {screen === "qris" && activeOrder && (
          <QrisPaymentCard
            order={activeOrder}
            onPaymentConfirmed={(updated) => {
              setActiveOrder(updated);
              persistLastOrder(updated);
              setScreen("status");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onCreateNewOrder={() => {
              setActiveOrder(null);
              setScreen("catalog");
              void loadStore();
            }}
          />
        )}

        {screen === "status" && activeOrder && (
          <OrderStatusStepper
            initialOrder={activeOrder}
            onOrderUpdated={(updated) => {
              setActiveOrder(updated);
            }}
            onOrderMore={() => {
              setScreen("catalog");
              void loadStore();
            }}
          />
        )}
      </main>

      <MenuCustomizationSheet
        menu={customizingMenu}
        extras={extras}
        onClose={() => setCustomizingMenu(null)}
        onConfirm={handleConfirmCustomization}
      />

      <CheckStatusModal
        open={isCheckStatusOpen}
        savedOrder={savedOrder}
        onClose={() => setIsCheckStatusOpen(false)}
        onOrderFound={handleOpenFoundOrder}
      />
    </div>
  );
}
