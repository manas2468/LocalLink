-- ============================================================
-- LocalLink — Seed Data (seed.sql)
-- Multi-Tenant Showcase: Aura Studio + 4 Universal Presets
-- ============================================================

-- 1. Aura Studio & Specialty Coffee (Podcast / Media Studio)
INSERT INTO public.tenants (
  id, name, slug, preset_id, category, address, city, country, phone, whatsapp_number, email,
  timezone, currency, brand_color, is_live, is_published, opening_hours, terminology
) VALUES (
  '11111111-1111-1111-1111-111111111111',
  'Aura Studio & Specialty Coffee',
  'aurastudio',
  'podcast_studio',
  'Podcast / Media Studio',
  '42 Creative Row, Indiranagar',
  'Bengaluru',
  'IN',
  '+91 98765 43210',
  '919876543210',
  'hello@aurastudio.in',
  'Asia/Kolkata',
  'INR',
  '#4F46E5',
  true,
  true,
  '{"mon":[{"open":"09:00","close":"21:00"}],"tue":[{"open":"09:00","close":"21:00"}],"wed":[{"open":"09:00","close":"21:00"}],"thu":[{"open":"09:00","close":"21:00"}],"fri":[{"open":"09:00","close":"21:00"}],"sat":[{"open":"09:00","close":"22:00"}],"sun":[{"open":"10:00","close":"20:00"}]}'::jsonb,
  '{"customer":"Creator","booking":"Session","bookings":"Studio Bookings","resource":"Studio Suite","service":"Recording Service","staff":"Sound Engineer","order":"Cafe Order","item":"Beverage / Snack","menu":"Cafe Menu","class":"Workshop","member":"Studio Member","enquiry":"Custom Booking","appointment":"Studio Slot","checkout_button":"Pay 50% Deposit & Reserve","book_cta":"Book Suite","order_cta":"Add Coffee","session":"Recording Session"}'::jsonb
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, slug = EXCLUDED.slug;

-- Aura Studio Modules
INSERT INTO public.tenant_modules (tenant_id, module_id, enabled, config) VALUES
('11111111-1111-1111-1111-111111111111', 'bookings', true, '{"slot_duration_minutes":60,"buffer_minutes":15,"advance_days":14}'::jsonb),
('11111111-1111-1111-1111-111111111111', 'catalog', true, '{}'::jsonb),
('11111111-1111-1111-1111-111111111111', 'ordering', true, '{"table_ordering":true,"pickup":true}'::jsonb),
('11111111-1111-1111-1111-111111111111', 'addons', true, '{}'::jsonb),
('11111111-1111-1111-1111-111111111111', 'payments', true, '{"deposit_required":true,"deposit_percent":50,"mode":"online_deposit"}'::jsonb),
('11111111-1111-1111-1111-111111111111', 'loyalty', true, '{"required_punches":5,"reward":"1 Hour Free Recording"}'::jsonb),
('11111111-1111-1111-1111-111111111111', 'reviews', true, '{}'::jsonb),
('11111111-1111-1111-1111-111111111111', 'push_campaigns', true, '{}'::jsonb),
('11111111-1111-1111-1111-111111111111', 'contact_chat', true, '{"whatsapp":"919876543210"}'::jsonb)
ON CONFLICT (tenant_id, module_id) DO UPDATE SET enabled = EXCLUDED.enabled, config = EXCLUDED.config;

-- Aura Studio Resources
INSERT INTO public.resources (id, tenant_id, type, name, description, rate, rate_unit, buffer_minutes, capacity, status) VALUES
('22222222-2222-2222-2222-222222222221', '11111111-1111-1111-1111-111111111111', 'space', 'Podcast Suite A (4K Multi-Cam)', 'Acoustically treated studio with 4x Shure SM7B mics, 3x Sony 4K cameras, and Blackmagic switcher.', 4500, 'hour', 15, 1, 'active'),
('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'space', 'Podcast Suite B (Solo / Dual Pod)', 'Compact broadcast setup with dual Shure MV7 mics and Rodecaster Pro II for quick conversations.', 3500, 'hour', 15, 1, 'active')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, rate = EXCLUDED.rate;

-- Aura Studio Products (Cafe)
INSERT INTO public.products (id, tenant_id, name, description, price, category, stock_status, track_inventory, stock_count) VALUES
('33333333-3333-3333-3333-333333333331', '11111111-1111-1111-1111-111111111111', 'Single Origin Espresso', 'Double shot of Ethiopian Yirgacheffe with floral jasmine and bergamot notes.', 450, 'Coffee', 'in_stock', false, 100),
('33333333-3333-3333-3333-333333333332', '11111111-1111-1111-1111-111111111111', 'Cold Brew Tonic', '18-hour steeped cold brew poured over artisanal citrus tonic water with orange peel.', 600, 'Coffee', 'in_stock', true, 42),
('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'Almond Croissant', 'Twice-baked butter croissant filled with velvety frangipane cream and toasted sliced almonds.', 350, 'Bakery', 'in_stock', true, 18)
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, price = EXCLUDED.price;

-- Aura Studio Addons
INSERT INTO public.addons (id, tenant_id, name, price, applies_to, description) VALUES
('44444444-4444-4444-4444-444444444441', '11111111-1111-1111-1111-111111111111', 'Sound Engineer On-Duty', 2500, 'space', 'Dedicated audio engineer live mixing, mastering audio levels, and monitoring peaks during your session.'),
('44444444-4444-4444-4444-444444444442', '11111111-1111-1111-1111-111111111111', '3 TikTok / Reels Vertical Edits', 4000, 'space', 'Fast turnaround 60s vertical clips with captions, zooms, and hook highlights ready for social media.')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, price = EXCLUDED.price;

-- Aura Studio Loyalty Program
INSERT INTO public.loyalty_programs (id, tenant_id, rule_text, required_count, reward_text) VALUES
('55555555-5555-5555-5555-555555555551', '11111111-1111-1111-1111-111111111111', 'Buy 5 Studio Hours, Get 1 Hour Free', 5, '1 Free Studio Hour')
ON CONFLICT (id) DO NOTHING;

-- 2. Dr. Smile Dental Clinic (Clinic / Healthcare preset)
INSERT INTO public.tenants (
  id, name, slug, preset_id, category, address, city, country, phone, whatsapp_number, email,
  timezone, currency, brand_color, is_live, is_published, terminology
) VALUES (
  '11111111-1111-1111-1111-111111111112',
  'Dr. Smile Dental Clinic',
  'drsmile',
  'clinic_dentist',
  'Clinic / Dentist / Physio',
  '104 Health Plaza, Outer Ring Rd',
  'Bengaluru',
  'IN',
  '+91 98765 11122',
  '919876511122',
  'care@drsmile.in',
  'Asia/Kolkata',
  'INR',
  '#0EA5E9',
  true,
  true,
  '{"customer":"Patient","booking":"Appointment","bookings":"Appointments","resource":"Dental Chair","service":"Consultation / Treatment","staff":"Doctor","order":"Prescription / Care","item":"Dental Product","menu":"Care Services","class":"Session","member":"Member","enquiry":"Consultation Request","appointment":"Dental Appointment","checkout_button":"Confirm Consultation","book_cta":"Book Slot","order_cta":"Request Care","session":"Checkup"}'::jsonb
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.tenant_modules (tenant_id, module_id, enabled) VALUES
('11111111-1111-1111-1111-111111111112', 'staff_services', true),
('11111111-1111-1111-1111-111111111112', 'queue_tokens', true),
('11111111-1111-1111-1111-111111111112', 'intake_forms', true),
('11111111-1111-1111-1111-111111111112', 'reviews', true),
('11111111-1111-1111-1111-111111111112', 'announcements', true),
('11111111-1111-1111-1111-111111111112', 'contact_chat', true)
ON CONFLICT (tenant_id, module_id) DO NOTHING;

-- 3. Apex Fitness & Conditioning (Gym / Studio preset)
INSERT INTO public.tenants (
  id, name, slug, preset_id, category, address, city, country, phone, whatsapp_number, email,
  timezone, currency, brand_color, is_live, is_published, terminology
) VALUES (
  '11111111-1111-1111-1111-111111111113',
  'Apex Fitness & Conditioning',
  'apexfitness',
  'gym_studio',
  'Gym / Yoga / Dance studio',
  '88 HSR Layout Sector 3',
  'Bengaluru',
  'IN',
  '+91 98765 22233',
  '919876522233',
  'hi@apexfitness.in',
  'Asia/Kolkata',
  'INR',
  '#E11D48',
  true,
  true,
  '{"customer":"Athlete","booking":"Class Pass","bookings":"Class Bookings","resource":"Studio Floor","service":"Group Class","staff":"Coach","order":"Membership","item":"Supplements","menu":"Classes & Plans","class":"Workout Class","member":"Member","enquiry":"Membership Enquiry","appointment":"PT Session","checkout_button":"Join & Pay","book_cta":"Book Class","order_cta":"Get Plan","session":"Workout"}'::jsonb
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.tenant_modules (tenant_id, module_id, enabled) VALUES
('11111111-1111-1111-1111-111111111113', 'classes', true),
('11111111-1111-1111-1111-111111111113', 'memberships', true),
('11111111-1111-1111-1111-111111111113', 'wallet_credits', true),
('11111111-1111-1111-1111-111111111113', 'payments', true),
('11111111-1111-1111-1111-111111111113', 'loyalty', true),
('11111111-1111-1111-1111-111111111113', 'intake_forms', true),
('11111111-1111-1111-1111-111111111113', 'contact_chat', true)
ON CONFLICT (tenant_id, module_id) DO NOTHING;

-- 4. QuickFix Home Services (Home Services preset)
INSERT INTO public.tenants (
  id, name, slug, preset_id, category, address, city, country, phone, whatsapp_number, email,
  timezone, currency, brand_color, is_live, is_published, terminology
) VALUES (
  '11111111-1111-1111-1111-111111111114',
  'QuickFix Plumbers & Electricians',
  'quickfix',
  'home_services',
  'Home services (plumber, electrician, cleaning)',
  'Koramangala 4th Block',
  'Bengaluru',
  'IN',
  '+91 98765 33344',
  '919876533344',
  'service@quickfix.in',
  'Asia/Kolkata',
  'INR',
  '#F59E0B',
  true,
  true,
  '{"customer":"Homeowner","booking":"Service Visit","bookings":"Dispatched Jobs","resource":"Technician Van","service":"Repair Job","staff":"Licensed Technician","order":"Job Order","item":"Part Replacement","menu":"Services","class":"Inspection","member":"Client","enquiry":"Quote Request","appointment":"Technician Visit","checkout_button":"Request Visit","book_cta":"Book Plumber","order_cta":"Add Service","session":"Service Call"}'::jsonb
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.tenant_modules (tenant_id, module_id, enabled) VALUES
('11111111-1111-1111-1111-111111111114', 'home_service_dispatch', true),
('11111111-1111-1111-1111-111111111114', 'quotes_leads', true),
('11111111-1111-1111-1111-111111111114', 'staff_services', true),
('11111111-1111-1111-1111-111111111114', 'reviews', true),
('11111111-1111-1111-1111-111111111114', 'contact_chat', true)
ON CONFLICT (tenant_id, module_id) DO NOTHING;

-- 5. Skyline Properties (Real Estate preset)
INSERT INTO public.tenants (
  id, name, slug, preset_id, category, address, city, country, phone, whatsapp_number, email,
  timezone, currency, brand_color, is_live, is_published, terminology
) VALUES (
  '11111111-1111-1111-1111-111111111115',
  'Skyline Luxury Real Estate',
  'skyline',
  'real_estate',
  'Real estate agent',
  'MG Road Financial District',
  'Bengaluru',
  'IN',
  '+91 98765 55566',
  '919876555566',
  'sales@skyline.in',
  'Asia/Kolkata',
  'INR',
  '#059669',
  true,
  true,
  '{"customer":"Client / Investor","booking":"Site Visit","bookings":"Site Visits","resource":"Property Listing","service":"Consultation","staff":"Agent","order":"Offer","item":"Property Unit","menu":"Exclusive Listings","class":"Tour","member":"VIP Investor","enquiry":"Visit Request","appointment":"Property Tour","checkout_button":"Schedule Inspection","book_cta":"Request Viewing","order_cta":"Enquire","session":"Viewing"}'::jsonb
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.tenant_modules (tenant_id, module_id, enabled) VALUES
('11111111-1111-1111-1111-111111111115', 'listings', true),
('11111111-1111-1111-1111-111111111115', 'quotes_leads', true),
('11111111-1111-1111-1111-111111111115', 'portfolio', true),
('11111111-1111-1111-1111-111111111115', 'contact_chat', true)
ON CONFLICT (tenant_id, module_id) DO NOTHING;
