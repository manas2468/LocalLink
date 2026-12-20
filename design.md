# LocalLink Design System Specification (`design.md`)
*The Single Source of Truth for Visual Design, Layout, and Component Interaction*

---

## 1. Non-Negotiable Hard Rules
1. **Light Theme Only**: No dark mode anywhere.
2. **Solid Colors Only**: Zero gradients anywhere (no gradient buttons, no gradient backgrounds, no gradient text, no gradient shimmers).
3. **No Placeholders or Dead Buttons**: Every control, tab, switch, counter, and action has a working handler.
4. **Mobile-First Container**: All primary screens render inside a dedicated mobile container:
   - Classes: `max-w-md mx-auto min-h-screen bg-slate-50 border-x border-slate-200 shadow-2xl relative flex flex-col`
5. **No Shimmer Gradients**: Use solid flat opacity pulsing for skeletons (`animate-pulse` with solid background `bg-slate-200`).

---

## 2. Color Palette & Design Tokens
Implemented in Tailwind CSS configuration without arbitrary scattered hexes:

| Role | Color Name | Hex Code | Tailwind Token | Usage |
|---|---|---|---|---|
| Primary Action | Electric Indigo | `#4F46E5` | `indigo-600` | Primary CTA buttons, active radio pills, brand accents |
| Primary Hover | Indigo Hover | `#4338CA` | `indigo-700` | Hover & active state on primary buttons |
| Primary Soft | Indigo Light | `#EEF2FF` | `indigo-50` | Active card borders/fills, badges, light highlights |
| Success / Live | Emerald | `#10B981` | `emerald-500` | "Open Now" status, Accept order, 100% progress, live nodes |
| Success Soft | Emerald Light | `#ECFDF5` | `emerald-50` | Success badges, verified checks, completed highlights |
| Alert / Promotion | Sunset Orange | `#F97316` | `orange-500` | Store paused warning, pending badge, special offers |
| Alert Soft | Orange Light | `#FFF7ED` | `orange-50` | Warning container fill, order flash notification |
| Destructive | Crimson Red | `#EF4444` | `red-500` | Decline order, remove item, cancellation |
| Neutral Canvas | Pure White | `#FFFFFF` | `white` | Cards, modals, floating pills, sheets |
| Neutral Light | Slate Tint 50 | `#F8FAFC` | `slate-50` | App container background |
| Neutral Muted | Slate Tint 100 | `#F1F5F9` | `slate-100` | Disabled buttons, secondary card backgrounds |
| Neutral Line | Slate Border | `#E2E8F0` | `slate-200` | Borders, divider lines, slot chip outlines |
| Text Primary | Dark Slate | `#0F172A` | `slate-900` | Main headlines, body copy, active labels |
| Text Secondary | Slate Slate | `#64748B` | `slate-500` | Subtitles, helper text, timestamps, captions |

---

## 3. Typography Hierarchy
Loaded via `next/font/google`:
- **Display**: `Plus Jakarta Sans`, sans-serif (Weights: 600, 700, 800)
- **UI / Body**: `Inter`, sans-serif (Weights: 400, 500, 600)
- **Monospace / Codes**: `JetBrains Mono`, monospace (Door PIN, OTP boxes, invoice numbers, order tokens)

### Type Scale:
- Headline 1: `text-2xl font-bold tracking-tight text-slate-900` (Screen titles)
- Headline 2: `text-xl font-bold text-slate-900` (Section headings)
- Headline 3: `text-lg font-semibold text-slate-900` (Card headers)
- Body Large: `text-base font-normal text-slate-700`
- Body Regular: `text-sm font-normal text-slate-600`
- Caption: `text-xs font-medium text-slate-500`
- Micro Label: `text-[11px] font-bold uppercase tracking-wider text-slate-500`

---

## 4. Spacing, Radii, and Shadows
- **Border Radius**:
  - Small elements (chips, mini badges): `rounded-lg` (8px)
  - Interactive inputs & buttons: `rounded-xl` (12px)
  - Cards & bottom sheets: `rounded-2xl` (16px)
  - Full pills: `rounded-full` (9999px)
- **Shadows**:
  - Floating pills & sheets: `shadow-lg shadow-slate-900/5`
  - Cards: `shadow-sm border border-slate-200`
  - Mobile frame: `shadow-2xl`
- **Touch Targets**:
  - Minimum 44px × 44px for every tappable element.

---

## 5. Persistent Demo Screen Switcher
- Fixed persistent pill positioned at `top-2 left-1/2 -translate-x-1/2 z-50`
- Pill style: `bg-white/95 backdrop-blur-md border border-slate-200 shadow-md rounded-full px-3 py-1.5 flex items-center gap-2 text-xs font-semibold text-slate-800`
- Left & right arrow chevrons for fast cycling.
- Dropdown select offering all 10 screens:
  1. Signup (`/auth/signup`)
  2. Identity (`/onboarding/identity`)
  3. Modules (`/onboarding/modules`)
  4. Catalog (`/onboarding/catalog`)
  5. Published (`/dashboard/publish`)
  6. Storefront (`/store/aurastudio`)
  7. Checkout (`/store/aurastudio/checkout`)
  8. Ticket / Tracker (`/store/aurastudio/order-status/demo-order-1`)
  9. Admin Live (`/admin/live`)
  10. Marketing (`/admin/marketing`)
