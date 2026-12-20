-- ============================================================
-- LocalLink Marketplace — Supabase Database Schema & Seed Data
-- Run this in your Supabase Dashboard:
-- https://supabase.com/dashboard/project/nsmetumurrapsabrufhm/sql/new
-- ============================================================

-- 1. Businesses Table
CREATE TABLE IF NOT EXISTS public.businesses (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  cat TEXT NOT NULL,
  area TEXT NOT NULL,
  hue INT DEFAULT 120,
  open_time TEXT DEFAULT '08:00',
  close_time TEXT DEFAULT '20:00',
  phone TEXT,
  closed BOOLEAN DEFAULT false,
  description TEXT,
  services JSONB DEFAULT '[]'::jsonb,
  reviews JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Products Table
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  biz_id TEXT REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  cat TEXT NOT NULL,
  price NUMERIC(10,2) NOT NULL,
  stock INT DEFAULT 10,
  description TEXT,
  available BOOLEAN DEFAULT true,
  hot BOOLEAN DEFAULT false,
  img TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Orders Table
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  biz_id TEXT REFERENCES public.businesses(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_address TEXT,
  mode TEXT NOT NULL DEFAULT 'delivery',
  payment_method TEXT NOT NULL DEFAULT 'Cash on Delivery',
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  total NUMERIC(10,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Bookings Table
CREATE TABLE IF NOT EXISTS public.bookings (
  id TEXT PRIMARY KEY,
  biz_id TEXT REFERENCES public.businesses(id) ON DELETE CASCADE,
  service_id TEXT NOT NULL,
  service_name TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  appointment_date DATE NOT NULL,
  appointment_time TEXT NOT NULL,
  price NUMERIC(10,2) DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Customer Reviews Table
CREATE TABLE IF NOT EXISTS public.reviews (
  id TEXT PRIMARY KEY,
  biz_id TEXT REFERENCES public.businesses(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  review_text TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Merchant Accounts Table
CREATE TABLE IF NOT EXISTS public.accounts (
  email TEXT PRIMARY KEY,
  password TEXT NOT NULL,
  biz_id TEXT REFERENCES public.businesses(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- Row Level Security (RLS) & Permissive Policies
-- ============================================================
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  DROP POLICY IF EXISTS "Public read businesses" ON public.businesses;
  CREATE POLICY "Public read businesses" ON public.businesses FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Public all businesses" ON public.businesses;
  CREATE POLICY "Public all businesses" ON public.businesses FOR ALL USING (true);

  DROP POLICY IF EXISTS "Public read products" ON public.products;
  CREATE POLICY "Public read products" ON public.products FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Public all products" ON public.products;
  CREATE POLICY "Public all products" ON public.products FOR ALL USING (true);

  DROP POLICY IF EXISTS "Public read orders" ON public.orders;
  CREATE POLICY "Public read orders" ON public.orders FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Public insert orders" ON public.orders;
  CREATE POLICY "Public insert orders" ON public.orders FOR INSERT WITH CHECK (true);
  DROP POLICY IF EXISTS "Public update orders" ON public.orders;
  CREATE POLICY "Public update orders" ON public.orders FOR UPDATE USING (true);

  DROP POLICY IF EXISTS "Public read bookings" ON public.bookings;
  CREATE POLICY "Public read bookings" ON public.bookings FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Public insert bookings" ON public.bookings;
  CREATE POLICY "Public insert bookings" ON public.bookings FOR INSERT WITH CHECK (true);
  DROP POLICY IF EXISTS "Public update bookings" ON public.bookings;
  CREATE POLICY "Public update bookings" ON public.bookings FOR UPDATE USING (true);

  DROP POLICY IF EXISTS "Public read reviews" ON public.reviews;
  CREATE POLICY "Public read reviews" ON public.reviews FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Public insert reviews" ON public.reviews;
  CREATE POLICY "Public insert reviews" ON public.reviews FOR INSERT WITH CHECK (true);

  DROP POLICY IF EXISTS "Public all accounts" ON public.accounts;
  CREATE POLICY "Public all accounts" ON public.accounts FOR ALL USING (true);
END $$;

-- Enable Realtime
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.bookings;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.reviews;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- ============================================================
-- Seed Data
-- ============================================================
INSERT INTO public.businesses (id, name, cat, area, hue, open_time, close_time, phone, closed, description, services, reviews)
VALUES
('choco', 'Choco Bliss', 'Bakery', 'Riverside Road', 28, '08:00', '21:00', '+1 555 014 2288', false,
 'A family-run neighbourhood bakery where everything is mixed, proved and baked fresh each morning. Famous for the triple chocolate cake and honestly good coffee.',
 '[{"id":"sv1","name":"Custom Cake Consultation","desc":"Tastings and design chat for weddings, birthdays and events.","price":0,"duration":30}]'::jsonb,
 '[{"name":"Ayesha K.","rating":5,"text":"Moist, rich and not too sweet.","date":"2026-10-25T00:00:00Z"},{"name":"Marco D.","rating":4,"text":"The brownies are dangerous!","date":"2026-10-23T00:00:00Z"}]'::jsonb
),
('fresh', 'Fresh Mart', 'Groceries', 'Market Square', 130, '07:00', '22:00', '+1 555 014 3390', false,
 'Your daily market run without the queue — seasonal fruit and vegetables, dairy, pantry staples and snacks from local suppliers.',
 '[]'::jsonb,
 '[{"name":"Daniel R.","rating":4,"text":"Produce is genuinely fresh and prices beat supermarket.","date":"2026-10-24T00:00:00Z"}]'::jsonb
),
('style', 'Style Hub', 'Clothing', 'Grand Mall Road', 330, '10:00', '20:30', '+1 555 014 4120', false,
 'A curated clothing boutique for everyday wardrobes: honest fabrics, fair prices and free alterations on everything we sell.',
 '[]'::jsonb,
 '[{"name":"Jules R.","rating":4,"text":"Found a linen shirt I love. Honest sizing advice.","date":"2026-10-23T00:00:00Z"}]'::jsonb
),
('gadget', 'Gadget Grove', 'Electronics', 'Tech Park Lane', 215, '10:00', '20:00', '+1 555 014 5511', false,
 'Small electronics and accessories, tested on the counter before they reach the shelf. We help you choose, set up and repair.',
 '[]'::jsonb,
 '[{"name":"Omar F.","rating":4,"text":"Fair prices and they test what they sell.","date":"2026-10-21T00:00:00Z"}]'::jsonb
),
('glow', 'Glow Beauty Studio', 'Beauty & Wellness', 'Lakeview Street', 285, '09:00', '19:00', '+1 555 014 6677', false,
 'A calm, spotless studio for hair, skin and nail care. Book a slot online and skip the waiting room.',
 '[{"id":"sv2","name":"Haircut & Styling","desc":"Precision cut and finish that lasts days.","price":18,"duration":45},{"id":"sv3","name":"Signature Facial","desc":"Deep cleanse, exfoliation and mask with vitamin-C serum.","price":30,"duration":60}]'::jsonb,
 '[{"name":"Emma W.","rating":5,"text":"Best facial I have had in years.","date":"2026-10-25T00:00:00Z"}]'::jsonb
),
('fixit', 'FixIt Home Services', 'Home Services', 'City-wide', 16, '08:00', '18:00', '+1 555 014 7788', false,
 'Licensed plumbers, electricians and cleaning crews for homes around the city. Transparent pricing, booked by the hour or by the job.',
 '[{"id":"sv6","name":"Plumbing Visit (1 hr)","desc":"Leak diagnosis, tap, flush or pipe repairs. Parts at cost.","price":20,"duration":60},{"id":"sv7","name":"AC Deep Service","desc":"Filter wash, coil cleaning, gas pressure check.","price":35,"duration":90}]'::jsonb,
 '[{"name":"Ravi P.","rating":5,"text":"Booked online at 9pm, plumber arrived at 9am.","date":"2026-10-25T00:00:00Z"}]'::jsonb
),
('spice', 'Spice Kitchen', 'Food & Dining', 'Old Town', 8, '11:00', '23:00', '+1 555 014 8899', false,
 'Slow-cooked classics from a home-style kitchen. Fresh naan, thick lassi, and a thali that actually fills you up.',
 '[]'::jsonb,
 '[{"name":"Marco D.","rating":5,"text":"The butter chicken tastes like a home kitchen.","date":"2026-10-26T00:00:00Z"}]'::jsonb
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  cat = EXCLUDED.cat,
  area = EXCLUDED.area,
  hue = EXCLUDED.hue,
  open_time = EXCLUDED.open_time,
  close_time = EXCLUDED.close_time,
  phone = EXCLUDED.phone,
  description = EXCLUDED.description;

-- Seed Accounts
INSERT INTO public.accounts (email, password, biz_id) VALUES
('choco@demo.com', 'demo123', 'choco'),
('fresh@demo.com', 'demo123', 'fresh'),
('style@demo.com', 'demo123', 'style'),
('gadget@demo.com', 'demo123', 'gadget'),
('glow@demo.com', 'demo123', 'glow'),
('fixit@demo.com', 'demo123', 'fixit'),
('spice@demo.com', 'demo123', 'spice')
ON CONFLICT (email) DO NOTHING;
