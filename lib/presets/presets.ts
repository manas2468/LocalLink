// ============================================================
// LocalLink — Industry Presets Catalog (lib/presets/presets.ts)
// 40+ Pre-Configured Industry Presets with Terminology & Sample Items
// ============================================================

import { TenantTerminology } from '@/types';

export interface PresetSampleItem {
  name: string;
  price: number; // minor units
  category: string;
  type: 'space' | 'service' | 'product' | 'class' | 'rental';
  description?: string;
}

export interface IndustryPreset {
  id: string;
  label: string;
  description: string;
  icon: string;
  searchKeywords: string[];
  modules: string[];
  terminology: Partial<TenantTerminology>;
  suggestedCategories: string[];
  sampleItems: PresetSampleItem[];
}

export const INDUSTRY_PRESETS: IndustryPreset[] = [
  {
    id: 'podcast_studio',
    label: 'Podcast / Media Studio',
    description: 'Acoustic suites, camera equipment, recording add-ons, and coffee bar.',
    icon: 'Mic',
    searchKeywords: ['podcast', 'recording', 'media', 'audio', 'video', 'broadcast', 'youtube', 'studio'],
    modules: ['bookings', 'addons', 'catalog', 'ordering', 'payments', 'loyalty', 'portfolio', 'contact_chat'],
    terminology: {
      customer: 'Creator',
      booking: 'Session',
      bookings: 'Studio Bookings',
      resource: 'Studio Suite',
      service: 'Recording',
      staff: 'Sound Engineer',
      order: 'Cafe Order',
      item: 'Beverage / Equipment',
      menu: 'Cafe Menu',
      class: 'Workshop',
      member: 'Studio Member',
      enquiry: 'Custom Production',
      appointment: 'Studio Session',
      checkout_button: 'Pay 50% Deposit & Reserve',
      book_cta: 'Book Suite',
      order_cta: 'Add Coffee',
      session: 'Session',
    },
    suggestedCategories: ['🎙️ Recording Suites', '☕ Specialty Cafe', '🎛️ Add-ons'],
    sampleItems: [
      { name: 'Podcast Suite A (4K Multi-Cam)', price: 4500, category: '🎙️ Recording Suites', type: 'space', description: '4x Shure SM7B mics with 3x 4K Sony cameras' },
      { name: 'Podcast Suite B (Solo / Dual)', price: 3500, category: '🎙️ Recording Suites', type: 'space', description: 'Dual mic podcast setup' },
      { name: 'Single Origin Espresso', price: 450, category: '☕ Specialty Cafe', type: 'product', description: 'Ethiopian double shot' },
      { name: 'Cold Brew Tonic', price: 600, category: '☕ Specialty Cafe', type: 'product', description: 'Slow steeped with artisanal tonic' },
    ],
  },
  {
    id: 'cafe_restaurant',
    label: 'Cafe / Restaurant',
    description: 'Dine-in table orders, table reservations, pickup cart, and loyalty cards.',
    icon: 'Coffee',
    searchKeywords: ['cafe', 'coffee', 'restaurant', 'bakery', 'food', 'dining', 'bistro', 'drinks'],
    modules: ['catalog', 'ordering', 'table_reservations', 'payments', 'loyalty', 'gift_coupons', 'reviews', 'push_campaigns', 'inventory', 'contact_chat'],
    terminology: {
      customer: 'Guest',
      booking: 'Table Reservation',
      bookings: 'Table Bookings',
      resource: 'Table Area',
      order: 'Food & Drink Order',
      item: 'Dish / Beverage',
      menu: 'Food Menu',
      checkout_button: 'Place Order',
      book_cta: 'Reserve Table',
      order_cta: 'Add to Order',
      session: 'Reservation',
    },
    suggestedCategories: ['☕ Hot Brews', '🧊 Cold Drinks', '🥐 Fresh Bakes', '🥪 Mains'],
    sampleItems: [
      { name: 'Artisan Flat White', price: 350, category: '☕ Hot Brews', type: 'product', description: 'Velvety micro-foam espresso' },
      { name: 'Truffle Mushroom Melt', price: 650, category: '🥪 Mains', type: 'product', description: 'Toasted sourdough with aged gruyère' },
    ],
  },
  {
    id: 'cloud_kitchen',
    label: 'Cloud Kitchen / Bakery',
    description: 'Online delivery dispatch, custom cake orders, order tracking, and coupons.',
    icon: 'UtensilsCrossed',
    searchKeywords: ['cloud kitchen', 'bakery', 'cake', 'delivery', 'takeaway', 'meal', 'catering'],
    modules: ['catalog', 'ordering', 'delivery', 'custom_orders', 'payments', 'loyalty', 'inventory', 'contact_chat'],
    terminology: {
      customer: 'Customer',
      order: 'Food Order',
      item: 'Dish / Cake',
      menu: 'Delivery Menu',
      checkout_button: 'Place Delivery Order',
      order_cta: 'Add to Cart',
    },
    suggestedCategories: ['🎂 Custom Cakes', '📦 Meal Combos', '🧁 Pastries'],
    sampleItems: [
      { name: 'Belgian Dark Chocolate Cake (1kg)', price: 140000, category: '🎂 Custom Cakes', type: 'product', description: 'Rich 70% dark cocoa ganache' },
    ],
  },
  {
    id: 'salon_spa',
    label: 'Salon / Barber / Spa',
    description: 'Stylist calendars, service menus, deposit bookings, and member cards.',
    icon: 'Scissors',
    searchKeywords: ['salon', 'barber', 'spa', 'hair', 'nails', 'massage', 'styling', 'beauty'],
    modules: ['staff_services', 'addons', 'payments', 'memberships', 'loyalty', 'reviews', 'portfolio', 'contact_chat'],
    terminology: {
      customer: 'Client',
      booking: 'Appointment',
      bookings: 'Appointments',
      resource: 'Styling Station',
      service: 'Treatment',
      staff: 'Stylist / Therapist',
      checkout_button: 'Book Appointment',
      book_cta: 'Book Slot',
      session: 'Treatment',
    },
    suggestedCategories: ['✂️ Haircare', '💆 Massage & Spa', '💅 Nails'],
    sampleItems: [
      { name: 'Precision Haircut & Blowdry', price: 1800, category: '✂️ Haircare', type: 'service', description: 'Wash, custom cut, and styled blowdry' },
      { name: 'Aromatherapy Full Body (60m)', price: 3200, category: '💆 Massage & Spa', type: 'service', description: 'Essential oils relaxation therapy' },
    ],
  },
  {
    id: 'clinic_dentist',
    label: 'Clinic / Dentist / Physio',
    description: 'Doctor appointments, digital intake forms, live queue tokens, and reviews.',
    icon: 'Stethoscope',
    searchKeywords: ['clinic', 'dentist', 'physio', 'doctor', 'health', 'medical', 'dental', 'therapy'],
    modules: ['staff_services', 'queue_tokens', 'intake_forms', 'payments', 'reviews', 'team_roles', 'announcements', 'contact_chat'],
    terminology: {
      customer: 'Patient',
      booking: 'Consultation',
      bookings: 'Appointments',
      resource: 'Treatment Room',
      service: 'Consultation / Care',
      staff: 'Doctor / Specialist',
      checkout_button: 'Confirm Consultation',
      book_cta: 'Book Consultation',
      session: 'Consultation',
    },
    suggestedCategories: ['🩺 Consultations', '🦷 Dental Procedures', '🧘 Physio Therapy'],
    sampleItems: [
      { name: 'Dental Checkup & Clean', price: 1500, category: '🦷 Dental Procedures', type: 'service', description: 'Complete oral scan and ultrasonic scale' },
      { name: 'Physiotherapy Assessment', price: 2000, category: '🧘 Physio Therapy', type: 'service', description: 'Posture and pain diagnosis session' },
    ],
  },
  {
    id: 'gym_studio',
    label: 'Gym / Yoga / Dance Studio',
    description: 'Class batches, monthly membership plans, prepaid wallet, and waiver forms.',
    icon: 'Dumbbell',
    searchKeywords: ['gym', 'yoga', 'fitness', 'dance', 'crossfit', 'workout', 'pilates', 'trainer'],
    modules: ['classes', 'memberships', 'wallet_credits', 'payments', 'loyalty', 'intake_forms', 'contact_chat'],
    terminology: {
      customer: 'Athlete',
      booking: 'Class Booking',
      bookings: 'Class Passes',
      resource: 'Studio Floor',
      service: 'Class',
      staff: 'Coach / Instructor',
      class: 'Class Batch',
      member: 'Member',
      checkout_button: 'Join Class / Get Pass',
      book_cta: 'Reserve Spot',
      session: 'Workout',
    },
    suggestedCategories: ['🏋️ Classes', '🎟️ Memberships'],
    sampleItems: [
      { name: 'HIIT & Functional Conditioning', price: 800, category: '🏋️ Classes', type: 'class', description: 'High intensity interval circuit' },
      { name: 'Morning Vinyasa Flow', price: 600, category: '🏋️ Classes', type: 'class', description: 'Guided breathing and flexibility yoga' },
    ],
  },
  {
    id: 'coaching_academy',
    label: 'Coaching / Tuition / Academy',
    description: 'Course batches, digital notes, video courses, and student intake forms.',
    icon: 'GraduationCap',
    searchKeywords: ['coaching', 'tuition', 'academy', 'classes', 'tutor', 'school', 'course', 'math'],
    modules: ['classes', 'digital_products', 'payments', 'intake_forms', 'announcements', 'reviews', 'contact_chat'],
    terminology: {
      customer: 'Student / Parent',
      booking: 'Class Seat',
      class: 'Course Batch',
      service: 'Tutoring',
      staff: 'Educator',
      checkout_button: 'Enroll Now',
      book_cta: 'Enroll in Batch',
    },
    suggestedCategories: ['📚 Courses', '📄 Study Materials'],
    sampleItems: [
      { name: 'Grade 10 Mathematics Masterclass', price: 450000, category: '📚 Courses', type: 'class', description: '12-week comprehensive board prep' },
    ],
  },
  {
    id: 'coworking_rooms',
    label: 'Coworking / Meeting Rooms',
    description: 'Desk & room hourly booking, monthly day passes, and automated tax invoices.',
    icon: 'Building2',
    searchKeywords: ['coworking', 'meeting room', 'office', 'desk', 'workspace', 'conference'],
    modules: ['bookings', 'memberships', 'passes', 'payments', 'invoicing_tax', 'contact_chat'],
    terminology: {
      customer: 'Member / Guest',
      booking: 'Room Booking',
      resource: 'Meeting Room',
      checkout_button: 'Book Room',
      book_cta: 'Reserve Room',
    },
    suggestedCategories: ['💼 Boardrooms', '💻 Flex Desks'],
    sampleItems: [
      { name: 'Executive Boardroom (8 Pax)', price: 2000, category: '💼 Boardrooms', type: 'space', description: '4K display and conference audio system' },
    ],
  },
  {
    id: 'turf_gaming',
    label: 'Sports Turf / Court / Gaming Zone',
    description: 'Hourly pitch/court slots, lighting add-ons, wallet top-ups, and cafe kiosk.',
    icon: 'Activity',
    searchKeywords: ['turf', 'cricket', 'football', 'badminton', 'gaming', 'arcade', 'court', 'play'],
    modules: ['bookings', 'wallet_credits', 'memberships', 'payments', 'catalog', 'ordering', 'contact_chat'],
    terminology: {
      customer: 'Player',
      booking: 'Slot Booking',
      resource: 'Pitch / Court',
      checkout_button: 'Book Court',
      book_cta: 'Book Slot',
    },
    suggestedCategories: ['⚽ Turfs & Courts', '🥤 Refreshments'],
    sampleItems: [
      { name: 'FIFA Certified Football Turf (7v7)', price: 160000, category: '⚽ Turfs & Courts', type: 'space', description: 'Floodlit artificial grass turf' },
    ],
  },
  {
    id: 'car_rental',
    label: 'Car / Bike / Equipment Rental',
    description: 'Hourly and daily rentals, driving license upload, security deposit, and inspection checklist.',
    icon: 'Car',
    searchKeywords: ['rental', 'car rental', 'bike rental', 'vehicle', 'equipment rental', 'camera rental'],
    modules: ['rentals', 'addons', 'intake_forms', 'payments', 'invoicing_tax', 'contact_chat'],
    terminology: {
      customer: 'Renter',
      booking: 'Rental Period',
      resource: 'Vehicle / Gear',
      checkout_button: 'Book & Pay Deposit',
      book_cta: 'Reserve Vehicle',
    },
    suggestedCategories: ['🚗 Vehicles', '🛡️ Insurance Add-ons'],
    sampleItems: [
      { name: 'Mahindra Thar 4x4 (Per Day)', price: 450000, category: '🚗 Vehicles', type: 'rental', description: 'Automatic transmission with GPS' },
    ],
  },
  {
    id: 'home_services',
    label: 'Home Services (Plumber, Electrician)',
    description: 'Service area dispatch, quote pipeline, technician assignment, and customer reviews.',
    icon: 'Wrench',
    searchKeywords: ['plumber', 'electrician', 'cleaning', 'carpenter', 'ac repair', 'mechanic', 'handyman'],
    modules: ['home_service_dispatch', 'quotes_leads', 'staff_services', 'payments', 'reviews', 'team_roles', 'contact_chat'],
    terminology: {
      customer: 'Homeowner',
      booking: 'Service Visit',
      bookings: 'Dispatched Jobs',
      resource: 'Technician',
      service: 'Repair Job',
      staff: 'Technician',
      enquiry: 'Quote Request',
      appointment: 'Service Visit',
      checkout_button: 'Request Visit',
      book_cta: 'Book Technician',
    },
    suggestedCategories: ['🔧 Plumbing', '⚡ Electrical', '❄️ AC Repair'],
    sampleItems: [
      { name: 'Plumber Diagnostic Visit (1 Hr)', price: 40000, category: '🔧 Plumbing', type: 'service', description: 'Leak inspection and pipe diagnosis' },
    ],
  },
  {
    id: 'real_estate',
    label: 'Real Estate Agent',
    description: 'Property listings, schedule site visits, callback enquiries, and portfolio showcase.',
    icon: 'Home',
    searchKeywords: ['real estate', 'property', 'flat', 'apartment', 'villa', 'broker', 'realtor', 'housing'],
    modules: ['listings', 'quotes_leads', 'portfolio', 'contact_chat', 'multilingual'],
    terminology: {
      customer: 'Client / Investor',
      booking: 'Site Visit',
      resource: 'Property Listing',
      service: 'Consultation',
      staff: 'Property Agent',
      enquiry: 'Visit Request',
      checkout_button: 'Schedule Inspection',
      book_cta: 'Request Viewing',
    },
    suggestedCategories: ['🏢 Luxury Apartments', '🏡 Villas', '📐 Plots'],
    sampleItems: [
      { name: '3BHK Penthouse - Indiranagar', price: 250000000, category: '🏢 Luxury Apartments', type: 'product', description: '2800 sq ft panoramic skyline view' },
    ],
  },
  {
    id: 'ngo_charity',
    label: 'NGO / Temple / Charity',
    description: 'Donation campaigns, goal progress bar, event passes, and announcements.',
    icon: 'Heart',
    searchKeywords: ['ngo', 'temple', 'charity', 'church', 'mosque', 'donation', 'fundraiser', 'non-profit'],
    modules: ['donations', 'announcements', 'passes', 'push_campaigns', 'multilingual', 'contact_chat'],
    terminology: {
      customer: 'Donor / Supporter',
      order: 'Donation Gift',
      item: 'Cause / Campaign',
      checkout_button: 'Complete Donation',
      order_cta: 'Donate Now',
    },
    suggestedCategories: ['❤️ Active Campaigns', '🎟️ Events'],
    sampleItems: [
      { name: 'Mid-day Meal Education Drive', price: 100000, category: '❤️ Active Campaigns', type: 'product', description: 'Provide meals for 10 school children' },
    ],
  },
  {
    id: 'info_only',
    label: 'Info-Only Storefront',
    description: 'Digital presence with business hours, address, phone, reviews, and installable PWA.',
    icon: 'Store',
    searchKeywords: ['info', 'brochure', 'directory', 'storefront', 'presence', 'website', 'card'],
    modules: ['announcements', 'reviews', 'contact_chat'],
    terminology: {
      customer: 'Visitor',
      booking: 'Inquiry',
      item: 'Highlight',
    },
    suggestedCategories: ['📢 Announcements', '💬 Reviews'],
    sampleItems: [],
  },
  {
    id: 'start_from_scratch',
    label: 'Start from Scratch',
    description: 'Pick and configure every module manually to build a unique bespoke solution.',
    icon: 'Sparkles',
    searchKeywords: ['custom', 'scratch', 'build', 'empty', 'blank', 'developer'],
    modules: ['contact_chat', 'reviews', 'announcements'],
    terminology: {},
    suggestedCategories: [],
    sampleItems: [],
  },
];
