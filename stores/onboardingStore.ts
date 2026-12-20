// ============================================================
// LocalLink — Onboarding Store (stores/onboardingStore.ts)
// Manages merchant registration and configuration state.
// ============================================================

import { create } from 'zustand';
import { INDUSTRY_PRESETS, IndustryPreset } from '@/lib/presets/presets';
import { resolveModules } from '@/lib/modules/resolve';

export interface OnboardingState {
  // Step 1: Auth
  userId: string | null;
  email: string;
  phone: string;
  countryCode: string;
  isVerified: boolean;

  // Step 2: Identity
  storeName: string;
  slug: string;
  category: string;
  presetId: string;
  address: string;
  city: string;
  lat?: number;
  lng?: number;
  brandColor: string;
  coverUrl: string;

  // Step 3: Modules
  selectedModuleIds: string[];

  // Step 4: Catalog & Policies
  depositRequired: boolean;
  depositPercent: number;
  sampleItems: any[];

  // Actions
  setAuthUser: (data: { userId?: string | null; email?: string }) => void;
  setPhone: (phone: string, countryCode?: string) => void;
  setVerified: (verified: boolean) => void;
  setIdentity: (data: Partial<OnboardingState>) => void;
  applyPreset: (preset: IndustryPreset) => void;
  toggleModule: (moduleId: string) => void;
  enableModules: (moduleIds: string[]) => void;
  setDepositPolicy: (required: boolean, percent: number) => void;
  resetOnboarding: () => void;
}

const defaultPreset = INDUSTRY_PRESETS[0]; // Podcast Studio

export const useOnboardingStore = create<OnboardingState>((set, get) => ({
  userId: null,
  email: '',
  phone: '',
  countryCode: '+91',
  isVerified: false,

  storeName: '',
  slug: '',
  category: '',
  presetId: '',
  address: '',
  city: '',
  lat: undefined,
  lng: undefined,
  brandColor: '#0F0F0F',
  coverUrl: '',

  selectedModuleIds: ['catalog', 'ordering', 'payments', 'reviews', 'contact_chat'],

  depositRequired: true,
  depositPercent: 50,
  sampleItems: [],

  setAuthUser: (data) =>
    set((state) => ({
      userId: data.userId !== undefined ? data.userId : state.userId,
      email: data.email !== undefined ? data.email : state.email,
    })),

  setPhone: (phone, countryCode) =>
    set((state) => ({ phone, countryCode: countryCode || state.countryCode })),

  setVerified: (isVerified) => set({ isVerified }),

  setIdentity: (data) => set((state) => ({ ...state, ...data })),

  applyPreset: (preset) =>
    set({
      presetId: preset.id,
      category: preset.label,
      selectedModuleIds: [...preset.modules],
      sampleItems: [...preset.sampleItems],
    }),

  toggleModule: (moduleId) => {
    const current = get().selectedModuleIds;
    let next: string[];
    if (current.includes(moduleId)) {
      next = current.filter((id) => id !== moduleId);
    } else {
      next = [...current, moduleId];
    }
    set({ selectedModuleIds: next });
  },

  enableModules: (moduleIds) =>
    set((state) => ({
      selectedModuleIds: Array.from(new Set([...state.selectedModuleIds, ...moduleIds])),
    })),

  setDepositPolicy: (depositRequired, depositPercent) =>
    set({ depositRequired, depositPercent }),

  resetOnboarding: () =>
    set({
      phone: '',
      isVerified: false,
      storeName: '',
      slug: '',
      category: '',
      presetId: '',
      address: '',
      city: '',
      lat: undefined,
      lng: undefined,
      selectedModuleIds: ['catalog', 'ordering', 'payments', 'reviews', 'contact_chat'],
      sampleItems: [],
    }),
}));
