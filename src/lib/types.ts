export const categories = [
  { slug: "consoles", path: "/consoles", name: "Consoles", blurb: "PlayStation, Xbox and Nintendo" },
  { slug: "phones", path: "/phones", name: "Smartphones", blurb: "Apple and Samsung" },
  { slug: "gaming-pcs", path: "/gaming-pcs", name: "Gaming PCs", blurb: "Budget to enthusiast builds" },
  { slug: "games", path: "/games", name: "Games", blurb: "PS4, PS5, Xbox and Nintendo" },
  { slug: "electronics", path: "/electronics", name: "Electronics", blurb: "Monitors, audio and accessories" },
] as const;

export type CategorySlug = (typeof categories)[number]["slug"];

export const conditions = ["new", "used", "refurbished"] as const;
export type Condition = (typeof conditions)[number];

export type Product = {
  id: string;
  slug: string;
  name: string;
  category: CategorySlug;
  subcategory: string;
  brand: string;
  model: string;
  condition: Condition;
  /** Original price before discount, in TT cents. */
  priceCents: number;
  /** 0 to 10. The sale price is always derived, never stored. */
  discountPercent: number;
  stock: number;
  stockVerified: boolean;
  available: boolean;
  colour: string | null;
  storage: string | null;
  batteryHealth: number | null;
  description: string;
  specs: Record<string, string>;
  images: string[];
  imageCredit: string | null;
  featured: boolean;
  popular: boolean;
  isNew: boolean;
  unitsSold: number;
  createdAt: string;
};

export const orderStatuses = ["pending", "processing", "shipped", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof orderStatuses)[number];
export type PaymentStatus = "unpaid" | "paid" | "simulated";
export type PaymentMethod = "card";

export const paymentLabels: Record<PaymentMethod, string> = {
  card: "Credit or Debit card",
};

export type OrderItem = {
  name: string;
  image: string | null;
  unit_cents: number;
  original_unit_cents: number;
  quantity: number;
};

export type Order = {
  id: string;
  order_number: string;
  access_token: string;
  full_name: string;
  email: string;
  phone: string;
  delivery_label: string;
  address: string | null;
  city: string | null;
  notes: string | null;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  status: OrderStatus;
  is_test: boolean;
  subtotal_cents: number;
  delivery_cents: number;
  total_cents: number;
  created_at: string;
  order_items: OrderItem[];
};

export type DeliveryOption = { id: string; label: string; feeCents: number; enabled: boolean };

export type Settings = {
  storeName: string;
  phone: string;
  email: string;
  address: string;
  social: { facebook: string; instagram: string; tiktok: string; whatsapp: string };
  delivery: DeliveryOption[];
  payments: { card: boolean; bank: boolean; cod: boolean; bankInstructions: string };
  vatRegistered: boolean;
};
