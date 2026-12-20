// ============================================================
// LocalLink Domain & System Types
// ============================================================

export type TenantRole = 'merchant' | 'customer';

export interface OpeningHourSlot {
  open: string;  // "09:00"
  close: string; // "21:00"
}

export type WeekdayOpeningHours = Record<string, OpeningHourSlot[]>;

export interface TenantTerminology {
  customer: string;
  booking: string;
  bookings: string;
  resource: string;
  service: string;
  staff: string;
  order: string;
  item: string;
  menu: string;
  class: string;
  member: string;
  enquiry: string;
  appointment: string;
  checkout_button: string;
  book_cta: string;
  order_cta: string;
  session: string;
  [key: string]: string;
}

export interface TaxSettings {
  tax_id: string | null;
  tax_name: string;
  rate_percent: number;
  inclusive: boolean;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  preset_id?: string;
  category: string;
  address: string;
  city: string;
  region?: string;
  country: string;
  lat?: number;
  lng?: number;
  phone: string;
  whatsapp_number?: string;
  email: string;
  timezone: string;
  currency: string;
  default_language: string;
  languages: string[];
  logo_url?: string;
  cover_url?: string;
  brand_color: string;
  opening_hours: WeekdayOpeningHours;
  terminology: TenantTerminology;
  layout: string[];
  tax_settings: TaxSettings;
  is_live: boolean;
  is_published: boolean;
  approval_status?: 'pending' | 'approved' | 'rejected';
  rejection_reason?: string | null;
  approved_at?: string | null;
  price_starting?: string;
  min_price_inr?: number;
  rating?: number;
  reviews_count?: number;
  highlights?: string[];
  category_key?: string;
  owner_id?: string;
  created_at: string;
  updated_at: string;
}

export interface TenantModule {
  id: string;
  tenant_id: string;
  module_id: string;
  enabled: boolean;
  config: Record<string, any>;
  sort_order: number;
}

export type ResourceType =
  | 'space'
  | 'staff'
  | 'table'
  | 'vehicle'
  | 'equipment'
  | 'court'
  | 'room'
  | 'seat'
  | 'custom';

export type RateUnit = 'hour' | 'day' | 'week' | 'session' | 'fixed';

export interface Resource {
  id: string;
  tenant_id: string;
  type: ResourceType;
  name: string;
  description?: string;
  image_url?: string;
  rate: number; // minor units (paise or cents)
  rate_unit: RateUnit;
  buffer_minutes: number;
  capacity: number;
  status: 'active' | 'maintenance';
  attributes: Record<string, any>;
  sort_order: number;
}

export interface Service {
  id: string;
  tenant_id: string;
  name: string;
  description?: string;
  duration_minutes: number;
  price: number; // minor units
  required_resource_type?: string;
  category?: string;
  image_url?: string;
  is_active: boolean;
}

export type ReservationKind = 'booking' | 'appointment' | 'table' | 'rental' | 'class_seat';
export type ReservationStatus = 'pending' | 'confirmed' | 'declined' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';

export interface Reservation {
  id: string;
  tenant_id: string;
  kind: ReservationKind;
  resource_id?: string;
  service_id?: string;
  customer_id?: string;
  customer_name: string;
  customer_phone: string;
  starts_at: string; // ISO UTC
  ends_at: string;   // ISO UTC
  party_size: number;
  status: ReservationStatus;
  total: number;
  deposit_paid: number;
  access_pin?: string;
  order_id?: string;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  tenant_id: string;
  name: string;
  description?: string;
  price: number; // minor units
  image_url?: string;
  category: string;
  stock_status: 'in_stock' | 'out_of_stock';
  track_inventory: boolean;
  stock_count: number;
  sort_order: number;
}

export interface Addon {
  id: string;
  tenant_id: string;
  name: string;
  price: number; // minor units
  applies_to: 'space' | 'product' | 'all';
  description?: string;
}

export type OrderStatus = 'pending' | 'accepted' | 'preparing' | 'ready' | 'completed' | 'declined' | 'cancelled';
export type PaymentStatus = 'unpaid' | 'partial' | 'paid' | 'refunded';

export interface OrderItem {
  id: string;
  order_id: string;
  item_type: 'booking' | 'product' | 'addon' | 'custom' | 'pass' | 'class' | 'rental';
  reference_id?: string;
  name_snapshot: string;
  unit_price_snapshot: number;
  quantity: number;
}

export interface PaymentReceipt {
  receiptNumber: string;
  paymentId: string | null;
  razorpayOrderId: string | null;
  provider: string;
  method: string | null;
  cardLast4: string | null;
  vpa: string | null;
  bank?: string | null;
  wallet?: string | null;
  verified: boolean;
  amountPaid: number;
  totalAmount: number;
  balanceDue: number;
  currency: string;
  status: PaymentStatus;
  paidAt: string;
}

export interface Order {
  id: string;
  tenant_id: string;
  customer_name: string;
  customer_phone: string;
  status: OrderStatus;
  subtotal: number;
  deposit_due: number;
  deposit_paid: number;
  total: number;
  payment_status: PaymentStatus;
  table_label?: string;
  note?: string;
  public_token: string;
  items?: OrderItem[];
  created_at: string;
  updated_at: string;
}

export interface CartLineItem {
  id: string; // unique cart item id
  type: 'booking' | 'product' | 'addon' | 'class' | 'rental' | 'pass';
  reference_id: string;
  name: string;
  unit_price: number; // minor units
  quantity: number;
  details?: {
    resource_id?: string;
    resource_name?: string;
    date?: string; // YYYY-MM-DD
    time_slot?: string; // "11:30"
    duration_hours?: number;
    ends_at?: string;
    addons?: { id: string; name: string; price: number }[];
    party_size?: number;
  };
}

export interface CartState {
  items: CartLineItem[];
  customer_name: string;
  customer_phone: string;
  table_label?: string;
  note?: string;
  coupon_code?: string;
  discount_amount: number;
}

export interface LoyaltyProgram {
  id: string;
  tenant_id: string;
  rule_text: string;
  required_count: number;
  reward_text: string;
}

export interface LoyaltyCard {
  id: string;
  tenant_id: string;
  program_id: string;
  customer_phone: string;
  punches: number;
  redeemed_count: number;
}

export interface PushCampaign {
  id: string;
  tenant_id: string;
  title: string;
  body: string;
  send_mode: 'now' | 'scheduled';
  scheduled_for?: string;
  status: string;
  sent_count: number;
  created_at: string;
}

export interface Review {
  id: string;
  tenant_id: string;
  order_or_reservation_ref?: string;
  customer_name: string;
  rating: number; // 1 to 5
  text: string;
  photo_urls: string[];
  status: 'pending' | 'published' | 'hidden';
  merchant_reply?: string;
  created_at: string;
}

export interface QueueToken {
  id: string;
  tenant_id: string;
  service_id?: string;
  token_number: number;
  customer_name: string;
  customer_phone: string;
  status: 'waiting' | 'called' | 'serving' | 'done' | 'skipped';
  joined_at: string;
  called_at?: string;
}

export interface CustomCollectionField {
  id: string;
  name: string;
  type: 'text' | 'longtext' | 'number' | 'price' | 'dropdown' | 'tags' | 'date' | 'image' | 'boolean';
  options?: string[];
  required: boolean;
  filterable: boolean;
  sortable: boolean;
  show_on_card: boolean;
}

export interface CustomCollection {
  id: string;
  tenant_id: string;
  slug: string;
  singular_label: string;
  plural_label: string;
  schema: CustomCollectionField[];
  attach: {
    enquiry: boolean;
    booking: boolean;
    order: boolean;
  };
  is_public: boolean;
}

export interface CollectionItem {
  id: string;
  tenant_id: string;
  collection_id: string;
  data: Record<string, any>;
  media: string[];
  status: 'draft' | 'published' | 'archived';
  sort_order: number;
  created_at: string;
}
