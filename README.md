# LocalLink — Multi-Tenant White-Label PWA Platform
*Production-Quality, Modular White-Label Progressive Web App Platform for Local Businesses Worldwide*

---

## 1. What is LocalLink?
Small and medium local businesses (podcast studios, cafes, salons, clinics, gyms, tutors, car rentals, plumbers, NGOs, and custom operations) lose 15% to 30% of their revenue to delivery aggregators and booking platforms, and cannot afford $10,000+ native iOS/Android apps.

**LocalLink is a modular, multi-tenant white-label Progressive Web App platform.** A business signs up in 90 seconds, selects its industry preset or custom modules, and instantly receives an installable, branded PWA with a dedicated subdomain (`[slug].locallink.in`), scannable QR code, and downloadable acrylic table tent PDF. Customers open the app directly with **no passwords and no app store downloads**, book time slots or order items, and track live status. Merchants run live operations and push broadcasts from a real-time admin portal.

### Core Architectural Rules:
- **Ordering is completely optional**: Independent modules for bookings, catalog, ordering, add-ons, passes, and payments. An info-only storefront works seamlessly with zero transactional modules.
- **Universal capability**: 35 independent pluggable modules in 7 categories, 40+ industry presets, dynamic per-tenant terminology (`customer` -> `patient`, `booking` -> `appointment`), and a Custom Collections builder.
- **Design System (`design.md`)**: Light theme only. Solid colors only. **Zero gradients anywhere**. No dark mode.
- **Dual Operation Modes**:
  - **Demo Mode (`true`)**: Runs instantly out of the box with zero external API keys using an in-memory reactive store, mock phone OTP (`123456`), simulated Razorpay payment sheet, and persistent 10-screen demo switcher.
  - **Live Mode (`false`)**: Connects to real Supabase PostgreSQL with Row Level Security, Cloudflare R2 presigned storage, Firebase Cloud Messaging, and Razorpay online payments.

---

## 2. Architecture Diagram (Text)

```
                            [ Customer / Merchant Device ]
                                          |
                +-------------------------+-------------------------+
                |                                                   |
      [ Storefront PWA ]                                  [ Merchant Dashboard ]
    /store/[slug] (IndexedDB)                           /admin/live & /marketing
                |                                                   |
                +-------------------------+-------------------------+
                                          |
                               [ Next.js 14 App Router ]
                            (Strict TypeScript, Tailwind CSS)
                                          |
        +---------------------------------+---------------------------------+
        |                                 |                                 |
 [ Module Registry & Resolver ]  [ 5 Shared Engines ]             [ Service Factory ]
   - 35 Pluggable Modules          - Availability Engine            (Demo vs Live)
   - 40+ Industry Presets          - Pricing Engine (Minor Units)          |
   - Dynamic Terminology           - Cart & Order Engine            +------+------+
   - Custom Collections            - Form Engine (Zod)              |             |
                                   - Payment Engine (Idempotency)   v             v
                                                              [In-Memory DB] [Supabase PG]
                                                              (Demo Mode)    (Live Mode)
                                                                             - RLS Policies
                                                                             - Exclusion Constraints
                                                                             - Realtime Pub/Sub
```

---

## 3. Quick Start (Demo Mode in Under 2 Minutes)

LocalLink requires zero environment setup or external keys to run in Demo Mode:

```bash
# 1. Install dependencies
npm install

# 2. Run unit tests (Vitest)
npm test

# 3. Start development server
npm run dev
```

Open **`http://localhost:3000/demo`** in your browser to access the Reviewer Hub, launch any of the 5 pre-seeded universal businesses, or use the persistent floating top pill to switch between all 10 core screens.

---

## 4. Live Services Configuration Guide

To deploy LocalLink in production with live external services, set `NEXT_PUBLIC_DEMO_MODE=false` in `.env`:

### 4.1 Supabase Database & Migrations
1. Create a new Supabase project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase dashboard.
3. Run `supabase/migrations/001_initial_schema.sql` to create all tables, indexes, exclusion constraints, and triggers.
4. Run `supabase/migrations/002_rls_policies.sql` to apply strict Row Level Security and enable Realtime publications.
5. (Optional) Run `supabase/seed.sql` to populate sample data.
6. Copy your project URL and keys to `.env`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_publishable_anon_key
   SUPABASE_SERVICE_ROLE_KEY=your_secret_service_role_key
   ```

### 4.2 Cloudflare R2 Storage (S3-Compatible)
1. In Cloudflare Dashboard, navigate to **R2** and create a bucket named `locallink-assets`.
2. Generate an R2 API Token with Object Read & Write permissions.
3. Configure CORS on the bucket:
   ```json
   [
     {
       "AllowedOrigins": ["https://*.locallink.in", "http://localhost:3000"],
       "AllowedMethods": ["GET", "PUT", "HEAD"],
       "AllowedHeaders": ["*"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
4. Set credentials in `.env`:
   ```env
   R2_ACCOUNT_ID=your_cloudflare_account_id
   R2_ACCESS_KEY_ID=your_r2_access_key_id
   R2_SECRET_ACCESS_KEY=your_r2_secret_access_key
   R2_BUCKET=locallink-assets
   R2_PUBLIC_URL=https://assets.locallink.in
   ```

### 4.3 Firebase Cloud Messaging (Web Push)
1. Create a Firebase project at [console.firebase.google.com](https://console.firebase.google.com).
2. Under **Project Settings > Cloud Messaging**, generate a **Web Push certificate (VAPID key)**.
3. Generate a private service account key JSON and add to environment:
   ```env
   NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
   NEXT_PUBLIC_FIREBASE_VAPID_KEY=your_vapid_key
   ```

### 4.4 Razorpay Payments
1. Sign up at [dashboard.razorpay.com](https://dashboard.razorpay.com) and retrieve API Keys from **Settings > API Keys**.
2. Configure a webhook targeting `https://locallink.in/api/payments/webhook` listening for `order.paid`.
3. Set keys in `.env`:
   ```env
   NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_live_...
   RAZORPAY_KEY_SECRET=your_key_secret
   RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
   ```

---

## 5. Adding a Brand New Module (Worked Example)

LocalLink's modular engine is fully extensible. Adding a new module requires only creating a definition folder and registering it in `lib/modules/registry.ts`, with **zero modifications to core engines**:

### Step 1: Add definition to `lib/modules/registry.ts`
```ts
export const MODULE_REGISTRY: Record<string, ModuleDefinition> = {
  // ... existing modules ...
  pet_boarding: {
    id: 'pet_boarding',
    group: 'scheduling',
    name: 'Pet Boarding & Kennels',
    description: 'Overnight kennel suites with pet weight categories and dietary intake notes.',
    icon: 'Dog',
    dependsOn: [],
    recommendedWith: ['intake_forms', 'payments'],
    defaultConfig: { checkout_time: '11:00' },
    terminologyKeys: ['booking', 'resource'],
    greatFor: 'Veterinary clinics, pet resorts, dog kennels',
  },
};
```
Because the storefront and dashboard assemble themselves dynamically from `MODULE_REGISTRY` and `tenants.tenant_modules`, this new module immediately becomes available across onboarding, presets, storefront sections, and merchant settings without modifying core code.

---

## 6. Testing & Quality Verification

```bash
# Run unit tests
npm test

# Run TypeScript static type verification
npm run typecheck

# Build optimized production bundle
npm run build
```

---

## 7. Presenter Demo Script (5-Minute Tour)

1. **Start at `/demo`**: Show the review hub with the 5 universal pre-seeded businesses (Aura Studio, Dr. Smile, Apex Fitness, QuickFix, Skyline Properties).
2. **Launch Signup (`/auth/signup`)**: Show phone input with country code picker (+91 default). Enter `9876543210`, click "Send Verification Code", enter demo code `123456`, click "Verify & Get Started".
3. **Identity Setup (`/onboarding/identity`)**: Notice 33% emerald progress bar. Type "podcast recording studio" in the smart matcher to observe fuzzy preset recommendations.
4. **Feature Modules (`/onboarding/modules`)**: Highlight 35 modular cards with category chips. Show dependency badges.
5. **Catalog Setup (`/onboarding/catalog`)**: Demonstrate 16:9 space photo dropzone, hourly rates, and the 50% deposit slider. Click "Generate & Publish My App" to watch the step-by-step progress modal.
6. **Live Distribution (`/dashboard/publish`)**: Observe solid flat confetti celebration, real scannable QR code with centered logo, and download the printable A5 Table Tent PDF.
7. **Customer Storefront (`/store/aurastudio`)**: Pick a time slot, toggle the Sound Engineer add-on, click "+ Add" on Single Origin Espresso, and tap the floating cart pill.
8. **Guest Checkout (`/store/aurastudio/checkout`)**: Inspect the exact 50% deposit calculation ($37.25). Click "Pay & Confirm".
9. **Order & Session Tracker (`/store/aurastudio/order-status/demo-order-1`)**: Show the Boarding Pass ticket, tap "Tap to Reveal" to reveal door PIN `4821` (which auto-hides after 10s), and download the `.ics` calendar invite.
10. **Merchant Live Portal (`/admin/live`)**: Demonstrate the Store Live pause toggle, inspect Gross Sales ($840.00), click "Accept" on John Doe's booking, and mark cafe order "Ready for Pickup".
11. **Marketing Center (`/admin/marketing`)**: Type a push notification title, watch the real-time lock-screen preview update, dispatch the push broadcast, and inspect the 5-stamp digital loyalty card.
