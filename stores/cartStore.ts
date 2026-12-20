// ============================================================
// LocalLink — Cart Store with IndexedDB Persistence (stores/cartStore.ts)
// ============================================================

import { create } from 'zustand';
import { get, set as idbSet, del } from 'idb-keyval';
import { CartLineItem, CartState } from '@/types';

interface CartStore extends CartState {
  isInitialized: boolean;
  initCart: (tenantSlug: string) => Promise<void>;
  addItem: (item: CartLineItem) => void;
  removeItem: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  setCustomerDetails: (name: string, phone: string, table?: string, note?: string) => void;
  setCoupon: (code: string, discount: number) => void;
  clearCart: () => void;
}

const STORAGE_KEY_PREFIX = 'locallink_cart_';

export const useCartStore = create<CartStore>((set, getStore) => ({
  items: [],
  customer_name: '',
  customer_phone: '',
  table_label: '',
  note: '',
  coupon_code: '',
  discount_amount: 0,
  isInitialized: false,

  initCart: async (tenantSlug: string) => {
    try {
      if (typeof window !== 'undefined') {
        const saved = await get<CartLineItem[]>(`${STORAGE_KEY_PREFIX}${tenantSlug}`);
        if (saved && Array.isArray(saved)) {
          set({ items: saved, isInitialized: true });
          return;
        }
      }
    } catch (e) {
      console.warn('IndexedDB cart load fallback to memory', e);
    }
    set({ isInitialized: true });
  },

  addItem: (item) => {
    const current = getStore().items;
    const existingIndex = current.findIndex((i) => i.id === item.id);
    let next: CartLineItem[];

    if (existingIndex > -1) {
      next = [...current];
      next[existingIndex] = {
        ...next[existingIndex],
        quantity: next[existingIndex].quantity + (item.quantity || 1),
      };
    } else {
      next = [...current, { ...item, quantity: item.quantity || 1 }];
    }

    set({ items: next });
    if (typeof window !== 'undefined') {
      try {
        idbSet(`${STORAGE_KEY_PREFIX}current`, next).catch(() => {});
      } catch (e) {}
    }
  },

  removeItem: (itemId) => {
    const next = getStore().items.filter((i) => i.id !== itemId);
    set({ items: next });
    if (typeof window !== 'undefined') {
      try {
        idbSet(`${STORAGE_KEY_PREFIX}current`, next).catch(() => {});
      } catch (e) {}
    }
  },

  updateQuantity: (itemId, quantity) => {
    let next: CartLineItem[];
    if (quantity <= 0) {
      next = getStore().items.filter((i) => i.id !== itemId);
    } else {
      next = getStore().items.map((i) =>
        i.id === itemId ? { ...i, quantity: Math.min(20, quantity) } : i
      );
    }
    set({ items: next });
    if (typeof window !== 'undefined') {
      try {
        idbSet(`${STORAGE_KEY_PREFIX}current`, next).catch(() => {});
      } catch (e) {}
    }
  },

  setCustomerDetails: (customer_name, customer_phone, table_label, note) => {
    set({ customer_name, customer_phone, table_label, note });
  },

  setCoupon: (coupon_code, discount_amount) => {
    set({ coupon_code, discount_amount });
  },

  clearCart: () => {
    set({ items: [], coupon_code: '', discount_amount: 0 });
    if (typeof window !== 'undefined') {
      try {
        del(`${STORAGE_KEY_PREFIX}current`).catch(() => {});
      } catch (e) {}
    }
  },
}));
