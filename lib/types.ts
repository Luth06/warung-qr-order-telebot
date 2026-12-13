export type MenuCategory = "Penyetan Utama" | "Lauk Tambahan" | "Minuman";

export const MENU_CATEGORIES: MenuCategory[] = [
  "Penyetan Utama",
  "Lauk Tambahan",
  "Minuman",
];

export const SAMBAL_OPTIONS = [
  "Sambal Bawang",
  "Sambal Tomat",
  "Sambal Ijo",
  "Pisah Sambal",
] as const;

export type SambalOption = (typeof SAMBAL_OPTIONS)[number];

export const SPICE_LEVEL_OPTIONS = [
  "Tidak Pedas",
  "Sedang",
  "Pedas",
] as const;

export type SpiceLevelOption = (typeof SPICE_LEVEL_OPTIONS)[number];

export interface MenuItem {
  id: string;
  code: string;
  name: string;
  category: MenuCategory;
  price: number;
  image_url: string;
  is_available: boolean;
  sort_order: number;
}

export interface ExtraOption {
  id: string;
  code: string;
  name: string;
  price: number;
  is_available: boolean;
  sort_order: number;
}

export interface SelectedExtra {
  code: string;
  name: string;
  price: number;
}

export interface CartItem {
  cartKey: string;
  menuId: string;
  menuCode: string;
  name: string;
  category: MenuCategory;
  unitPrice: number;
  image: string;
  quantity: number;
  sambal?: SambalOption;
  spiceLevel?: SpiceLevelOption;
  extras: SelectedExtra[];
  note?: string;
}

export type ServiceType = "dine_in" | "take_away";
export type PaymentMethod = "qris" | "cash";

export type OrderStatus =
  | "AWAITING_PAYMENT"
  | "WAITING_CONFIRMATION"
  | "COOKING"
  | "READY"
  | "REJECTED"
  | "EXPIRED";

export interface PublicOrderItem {
  id: string;
  menu_code: string;
  menu_name: string;
  category: MenuCategory;
  unit_price: number;
  quantity: number;
  sambal: string | null;
  spice_level: string | null;
  extras: SelectedExtra[];
  extras_total: number;
  note: string | null;
  subtotal: number;
}

/**
 * Representasi order yang aman untuk dikirim ke browser pelanggan.
 * Nomor WhatsApp tidak pernah disertakan di sini sesuai aturan privasi PRD.
 */
export interface PublicOrder {
  id: string;
  order_code: string;
  order_date: string;
  service_type: ServiceType;
  customer_name: string;
  table_number: string | null;
  payment_method: PaymentMethod;
  total_amount: number;
  status: OrderStatus;
  qris_payload: string | null;
  qris_data_url?: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
  items: PublicOrderItem[];
}

export interface StoreDataResponse {
  is_open: boolean;
  menus: MenuItem[];
  extras: ExtraOption[];
}
