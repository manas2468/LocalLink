'use client';

import React, { useEffect, useState } from 'react';
import {
  Award,
  Bell,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  Database,
  Download,
  FileText,
  Gift,
  Globe,
  Heart,
  Image as ImageIcon,
  Layers,
  ListOrdered,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket,
  Truck,
  UserCheck,
  Utensils,
  Wallet,
  Wrench,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CartLineItem, LoyaltyProgram, Review, Tenant, TenantModule } from '@/types';
import { resolveModuleConfig } from '@/lib/modules/defaults';
import {
  CustomModuleBlueprint,
  computeRowMetric,
  isCustomModuleConfig,
} from '@/lib/modules/custom-builder';
import { subscribeToStorePushAlerts } from '@/lib/firebase/client';
import { isVideoAssetUrl } from '@/lib/utils/media';
import { formatCurrency } from '@/lib/utils/cn';
import {
  buildExactMapEmbedUrl,
  buildGoogleMapsDirectionsUrl,
  calculateDistanceKm,
  formatDistanceAndEta,
  isPlaceholderBengaluruCoord,
  isValidCoordinates,
} from '@/lib/utils/location';
import { toast } from '@/stores/toastStore';

interface ModuleProps {
  tenant: Tenant;
  enabledModuleIds: string[];
  modules?: TenantModule[];
  onAddCartItem: (item: CartLineItem) => void;
}

export function StaffAppointmentsSection({ tenant, modules, onAddCartItem }: ModuleProps) {
  const cfg = resolveModuleConfig(modules, 'staff_services', tenant);
  const rawStaff = Array.isArray(cfg.staff) && cfg.staff.length > 0 ? cfg.staff : [];
  const staffMembers = rawStaff
    .filter((st: any) => cfg.allow_any_staff !== false || st.id !== 'staff-3')
    .map((st: any, i: number) => ({
      id: st.id || `staff-${i + 1}`,
      name: st.name || 'Specialist',
      role: st.role || 'Consultant',
      exp: st.exp || '',
      rate: Math.max(0, Math.round(Number(st.rateInr ?? 500) * 100)),
    }));
  const slots: string[] =
    Array.isArray(cfg.slots) && cfg.slots.length > 0
      ? cfg.slots
      : ['10:00 AM', '11:30 AM', '02:00 PM', '04:30 PM', '06:00 PM'];

  const [selectedStaffIdx, setSelectedStaffIdx] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState(slots[0]);

  useEffect(() => {
    if (selectedStaffIdx >= staffMembers.length) setSelectedStaffIdx(0);
  }, [staffMembers.length, selectedStaffIdx]);

  useEffect(() => {
    if (!slots.includes(selectedSlot) && slots[0]) setSelectedSlot(slots[0]);
  }, [slots, selectedSlot]);

  if (staffMembers.length === 0) return null;
  const selectedStaff = staffMembers[selectedStaffIdx] || staffMembers[0];

  return (
    <section id="mod-staff" className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-[#0F0F0F]" />
          <span>Book {tenant.terminology.staff || 'Specialist'} {tenant.terminology.appointment || 'Appointment'}</span>
        </h2>
        <Badge variant="indigo">{cfg.badge_text || 'Instant Slot'}</Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {staffMembers.map((st: any, idx: number) => {
          const active = selectedStaff.id === st.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setSelectedStaffIdx(idx)}
              className={`p-3 rounded-2xl border text-left transition-all ${
                active ? 'bg-[#C8F53C] border-[1.5px] border-[#0F0F0F]' : 'bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/20 hover:border-[#0F0F0F]'
              }`}
            >
              <div className="text-xs font-bold text-slate-900">{st.name}</div>
              <div className="text-[11px] text-slate-500">
                {st.role}
                {st.exp ? ` • ${st.exp}` : ''}
              </div>
              <div className="text-xs font-bold text-[#0F0F0F] mt-1">
                {formatCurrency(st.rate, tenant.currency)}
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        {slots.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSelectedSlot(s)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
              selectedSlot === s
                ? 'bg-[#0F0F0F] border-[1.5px] border-[#0F0F0F] text-[#C8F53C]'
                : 'bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/20 text-[#0F0F0F] hover:border-[#0F0F0F]'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <Button
        variant="primary"
        onClick={() => {
          onAddCartItem({
            id: `staff-${Date.now()}`,
            type: 'booking',
            reference_id: selectedStaff.id,
            name: `${selectedStaff.name} (${selectedSlot})`,
            unit_price: selectedStaff.rate,
            quantity: 1,
            details: { date: new Date().toISOString().slice(0, 10), time_slot: selectedSlot },
          });
          toast.success(`Added ${selectedStaff.name} at ${selectedSlot} to cart!`);
        }}
        className="w-full justify-between"
      >
        <span>Book {selectedStaff.name} ({selectedSlot})</span>
        <span className="font-mono">{formatCurrency(selectedStaff.rate, tenant.currency)}</span>
      </Button>
    </section>
  );
}

export function TableReservationSection({ tenant, modules, onAddCartItem }: ModuleProps) {
  const cfg = resolveModuleConfig(modules, 'table_reservations', tenant);
  const zones: string[] =
    Array.isArray(cfg.seating_zones) && cfg.seating_zones.length > 0
      ? cfg.seating_zones
      : ['Indoor AC', 'Outdoor Patio', 'Window Booth'];
  const slots: string[] =
    Array.isArray(cfg.slots) && cfg.slots.length > 0
      ? cfg.slots
      : ['01:00 PM', '07:30 PM', '08:30 PM', '09:30 PM'];
  const maxParty = Math.max(1, Number(cfg.max_party_size ?? 12));
  const partyOptions = [1, 2, 3, 4, 6, 8, 10, 12, 16, 20].filter((n) => n <= maxParty);
  if (partyOptions.length === 0) partyOptions.push(maxParty);

  const [partySize, setPartySize] = useState(partyOptions.includes(4) ? 4 : partyOptions[0]);
  const [area, setArea] = useState(zones[0]);
  const [time, setTime] = useState(slots[0]);

  useEffect(() => {
    if (!zones.includes(area) && zones[0]) setArea(zones[0]);
  }, [zones, area]);

  useEffect(() => {
    if (!slots.includes(time) && slots[0]) setTime(slots[0]);
  }, [slots, time]);

  return (
    <section id="mod-tables" className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
          <Utensils className="w-4 h-4 text-[#0F0F0F]" />
          <span>{cfg.heading || 'Table Reservations'}</span>
        </h2>
        <Badge variant="emerald">{cfg.badge_text || 'Free Table Hold'}</Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="text-[11px] font-bold text-slate-500 uppercase">Party Size</label>
          <select
            value={partySize}
            onChange={(e) => setPartySize(Number(e.target.value))}
            className="mt-1 w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 text-xs font-bold"
          >
            {partyOptions.map((n) => (
              <option key={n} value={n}>{n} Guests</option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[11px] font-bold text-slate-500 uppercase">Seating Zone</label>
          <select
            value={area}
            onChange={(e) => setArea(e.target.value)}
            className="mt-1 w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 text-xs font-bold"
          >
            {zones.map((z) => (
              <option key={z} value={z}>{z}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[11px] font-bold text-slate-500 uppercase">Time Slot</label>
          <select
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="mt-1 w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 text-xs font-bold"
          >
            {slots.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      <Button
        variant="primary"
        onClick={() => {
          onAddCartItem({
            id: `table-${Date.now()}`,
            type: 'booking',
            reference_id: `table-${partySize}`,
            name: `Table for ${partySize} (${area} • ${time})`,
            unit_price: 0,
            quantity: 1,
            details: { party_size: partySize, time_slot: time },
          });
          toast.success(`Table for ${partySize} (${area}) at ${time} added to reservation!`);
        }}
      >
        Reserve Table for {partySize} ({time})
      </Button>
    </section>
  );
}

export function RentalsClassesPassesSection({ tenant, enabledModuleIds, modules, onAddCartItem }: ModuleProps) {
  const showRentals = enabledModuleIds.includes('rentals');
  const showClasses = enabledModuleIds.includes('classes');
  const showPasses = enabledModuleIds.includes('passes');
  const showMemberships = enabledModuleIds.includes('memberships');

  if (!showRentals && !showClasses && !showPasses && !showMemberships) return null;

  const rentalCfg = resolveModuleConfig(modules, 'rentals', tenant);
  const classCfg = resolveModuleConfig(modules, 'classes', tenant);
  const passCfg = resolveModuleConfig(modules, 'passes', tenant);
  const memberCfg = resolveModuleConfig(modules, 'memberships', tenant);

  const rentalItems: any[] = Array.isArray(rentalCfg.items) ? rentalCfg.items : [];
  const classItems: any[] = Array.isArray(classCfg.items) ? classCfg.items : [];
  const passItems: any[] = Array.isArray(passCfg.items) ? passCfg.items : [];
  const memberPlans: any[] = Array.isArray(memberCfg.plans) ? memberCfg.plans : [];

  if (
    (!showRentals || rentalItems.length === 0) &&
    (!showClasses || classItems.length === 0) &&
    (!showPasses || passItems.length === 0) &&
    (!showMemberships || memberPlans.length === 0)
  ) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {showRentals && rentalItems.length > 0 && (
        <section className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-[#0F0F0F]" />
                <span>{rentalCfg.heading || 'Equipment & Item Rentals'}</span>
              </h3>
              <Badge variant="orange">{rentalCfg.badge_text || 'Refundable Deposit'}</Badge>
            </div>
            <p className="text-xs text-slate-600 mt-1.5">
              {rentalCfg.subtitle || 'Rent verified equipment with instant pickup checklist.'}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            {rentalItems.map((item: any, idx: number) => {
              const priceMinor = Math.max(0, Math.round(Number(item.rateInr ?? 800) * 100));
              return (
                <Button
                  key={item.id || idx}
                  variant="outline"
                  onClick={() => {
                    onAddCartItem({
                      id: `rental-${Date.now()}-${idx}`,
                      type: 'rental',
                      reference_id: item.id || `rental-${idx}`,
                      name: `${item.name} (${item.unit || 'day'})`,
                      unit_price: priceMinor,
                      quantity: 1,
                    });
                    toast.success(`${item.name} added to cart!`);
                  }}
                  className="w-full justify-between"
                >
                  <span className="truncate mr-2">{item.name} / {item.unit || 'day'}</span>
                  <span className="font-mono shrink-0">{formatCurrency(priceMinor, tenant.currency)}</span>
                </Button>
              );
            })}
          </div>
        </section>
      )}

      {showClasses && classItems.length > 0 && (
        <section className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#0F0F0F]" />
              <span>{classCfg.heading || 'Live Classes & Batches'}</span>
            </h3>
            <Badge variant="emerald">
              {classItems[0]?.seatsLeft ?? 0} Seats Left
            </Badge>
          </div>
          <div className="flex flex-col gap-2.5">
            {classItems.map((cls: any, idx: number) => {
              const priceMinor = Math.max(0, Math.round(Number(cls.priceInr ?? 450) * 100));
              return (
                <div key={cls.id || idx} className="flex flex-col gap-1.5">
                  {cls.schedule && <p className="text-xs text-slate-600">{cls.schedule}</p>}
                  <Button
                    variant="outline"
                    onClick={() => {
                      onAddCartItem({
                        id: `class-${Date.now()}-${idx}`,
                        type: 'class',
                        reference_id: cls.id || `class-${idx}`,
                        name: cls.name,
                        unit_price: priceMinor,
                        quantity: 1,
                      });
                      toast.success(`${cls.name} reserved in cart!`);
                    }}
                    className="w-full justify-between"
                  >
                    <span className="truncate mr-2">{cls.name}</span>
                    <span className="font-mono shrink-0">{formatCurrency(priceMinor, tenant.currency)}</span>
                  </Button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {showPasses && passItems.length > 0 && (
        <section className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <Ticket className="w-4 h-4 text-[#0F0F0F]" />
                <span>{passCfg.heading || 'Event Passes & QR Tickets'}</span>
              </h3>
              <Badge variant="indigo">{passCfg.badge_text || 'Gate QR Included'}</Badge>
            </div>
            <p className="text-xs text-slate-600 mt-1.5">
              {passCfg.subtitle || 'Instant scannable digital entry pass delivered right after confirmation.'}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            {passItems.map((pass: any, idx: number) => {
              const priceMinor = Math.max(0, Math.round(Number(pass.priceInr ?? 499) * 100));
              return (
                <Button
                  key={pass.id || idx}
                  variant="outline"
                  onClick={() => {
                    onAddCartItem({
                      id: `pass-${Date.now()}-${idx}`,
                      type: 'pass',
                      reference_id: pass.id || `pass-${idx}`,
                      name: pass.name,
                      unit_price: priceMinor,
                      quantity: 1,
                    });
                    toast.success(`${pass.name} added to cart!`);
                  }}
                  className="w-full justify-between"
                >
                  <span className="truncate mr-2">{pass.name}</span>
                  <span className="font-mono shrink-0">{formatCurrency(priceMinor, tenant.currency)}</span>
                </Button>
              );
            })}
          </div>
        </section>
      )}

      {showMemberships && memberPlans.length > 0 && (
        <section className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[#0F0F0F]" />
              <span>{memberCfg.heading || 'Memberships & Plans'}</span>
            </h3>
            <Badge variant="emerald">{memberCfg.badge_text || 'Save 25%'}</Badge>
          </div>
          <div className="flex flex-col gap-2.5">
            {memberPlans.map((plan: any, idx: number) => {
              const priceMinor = Math.max(0, Math.round(Number(plan.priceInr ?? 1999) * 100));
              return (
                <div key={plan.id || idx} className="flex flex-col gap-1.5">
                  {plan.perks && (
                    <p className="text-xs text-slate-600">
                      <b>{plan.billingCycle || 'Monthly'}:</b> {plan.perks}
                    </p>
                  )}
                  <Button
                    variant="outline"
                    onClick={() => {
                      onAddCartItem({
                        id: `member-${Date.now()}-${idx}`,
                        type: 'pass',
                        reference_id: plan.id || `plan-${idx}`,
                        name: plan.name,
                        unit_price: priceMinor,
                        quantity: 1,
                      });
                      toast.success(`${plan.name} added to cart!`);
                    }}
                    className="w-full justify-between"
                  >
                    <span className="truncate mr-2">{plan.name}</span>
                    <span className="font-mono shrink-0">{formatCurrency(priceMinor, tenant.currency)}</span>
                  </Button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

export function QueueTokenSection({ tenant, modules }: { tenant: Tenant; modules?: TenantModule[] }) {
  const cfg = resolveModuleConfig(modules, 'queue_tokens', tenant);
  const waitPerToken = Math.max(1, Number(cfg.avg_wait_per_token_min ?? 8));
  const prefix = cfg.token_prefix || 'Q-';
  const [tokenNumber, setTokenNumber] = useState<string | null>(null);
  const [aheadCount, setAheadCount] = useState(Number(cfg.initial_ahead_count ?? 0));

  useEffect(() => {
    setAheadCount(Number(cfg.initial_ahead_count ?? 0));
  }, [cfg.initial_ahead_count]);

  return (
    <section id="mod-queue" className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] flex items-center justify-center text-[#0F0F0F] shrink-0">
          <ListOrdered className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-display font-bold text-sm text-slate-900">
            {cfg.heading || 'Live Walk-In Queue Tokens'}
          </h3>
          {tokenNumber ? (
            <p className="text-xs text-emerald-700 font-semibold mt-0.5">
              Your Token: <span className="font-mono font-extrabold text-sm">{tokenNumber}</span> • Est. wait ~{aheadCount * waitPerToken} mins
            </p>
          ) : (
            <p className="text-xs text-slate-500 mt-0.5">
              Currently {aheadCount} {tenant.terminology.customer || 'guests'} in queue • Est. wait ~{aheadCount * waitPerToken} mins
            </p>
          )}
        </div>
      </div>

      <Button
        variant={tokenNumber ? 'outline' : 'primary'}
        size="sm"
        onClick={() => {
          const nextNum = `${prefix}${Math.floor(104 + Math.random() * 80)}`;
          setTokenNumber(nextNum);
          setAheadCount((c) => c + 1);
          toast.success(`Walk-in token ${nextNum} issued for ${tenant.name}!`);
        }}
      >
        {tokenNumber ? 'Issue Another Token' : 'Get Walk-In Token'}
      </Button>
    </section>
  );
}

export function EnquiryAndFormsSection({
  tenant,
  enabledModuleIds,
  modules,
}: {
  tenant: Tenant;
  enabledModuleIds: string[];
  modules?: TenantModule[];
}) {
  const needsEnquiry = enabledModuleIds.some((m) =>
    ['quotes_leads', 'custom_orders', 'home_service_dispatch', 'listings'].includes(m)
  );
  const needsIntake = enabledModuleIds.includes('intake_forms');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [details, setDetails] = useState('');
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [intakeSaved, setIntakeSaved] = useState(false);

  if (!needsEnquiry && !needsIntake) return null;

  const enquirySource =
    enabledModuleIds.includes('custom_orders')
      ? 'custom_orders'
      : enabledModuleIds.includes('home_service_dispatch')
      ? 'home_service_dispatch'
      : 'quotes_leads';
  const enquiryCfg = resolveModuleConfig(modules, enquirySource, tenant);
  const dispatchCfg = enabledModuleIds.includes('home_service_dispatch')
    ? resolveModuleConfig(modules, 'home_service_dispatch', tenant)
    : null;
  const intakeCfg = resolveModuleConfig(modules, 'intake_forms', tenant);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {needsEnquiry && (
        <section id="mod-enquiry" className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <Wrench className="w-4 h-4 text-[#0F0F0F]" />
              <span>{enquiryCfg.heading || `Request Custom Quote / ${tenant.terminology.enquiry || 'Enquiry'}`}</span>
            </h3>
            <Badge variant="indigo">{enquiryCfg.badge_text || 'Fast Reply'}</Badge>
          </div>

          {dispatchCfg && (
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-600">
              <b>Coverage:</b> {dispatchCfg.service_areas} • <b>Hours:</b> {dispatchCfg.dispatch_hours} •{' '}
              <b>Visit Fee:</b> {formatCurrency(Math.round(Number(dispatchCfg.visit_fee_inr ?? 199) * 100), tenant.currency)}
            </div>
          )}

          {ticketId ? (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex flex-col gap-1">
              <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Request Submitted ({ticketId})
              </span>
              <span className="text-xs text-emerald-700">
                {tenant.name} received your request and will contact {phone} shortly.
              </span>
              <button
                type="button"
                onClick={() => setTicketId(null)}
                className="text-xs font-bold text-emerald-900 underline self-start mt-1"
              >
                Send another enquiry
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!name.trim() || !phone.trim()) {
                  toast.error('Please enter your name and phone number');
                  return;
                }
                const id = `ENQ-${Math.floor(1000 + Math.random() * 8999)}`;
                setTicketId(id);
                toast.success(`Enquiry ${id} sent to ${tenant.name}!`);
              }}
              className="flex flex-col gap-2.5"
            >
              <input
                required
                placeholder="Your Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="px-3.5 py-2.5 rounded-2xl border-[1.5px] border-[#0F0F0F]/20 text-xs bg-[#F5F3EE] outline-none focus:border-[#0F0F0F]"
              />
              <input
                required
                placeholder="Phone / WhatsApp (+91 ...)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="px-3.5 py-2.5 rounded-2xl border-[1.5px] border-[#0F0F0F]/20 text-xs bg-[#F5F3EE] outline-none focus:border-[#0F0F0F]"
              />
              <textarea
                rows={2}
                placeholder={enquiryCfg.placeholder || 'Describe what you need (date, budget, custom requirements)...'}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className="px-3.5 py-2.5 rounded-2xl border-[1.5px] border-[#0F0F0F]/20 text-xs bg-[#F5F3EE] outline-none focus:border-[#0F0F0F]"
              />
              <Button type="submit" variant="primary" size="sm" className="w-full">
                <Send className="w-3.5 h-3.5 mr-1.5" />
                <span>Submit Request</span>
              </Button>
            </form>
          )}
        </section>
      )}

      {needsIntake && (
        <section className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[#0F0F0F]" />
              <span>{intakeCfg.title || 'Digital Intake & Consent Form'}</span>
            </h3>
            <Badge variant={intakeSaved ? 'emerald' : 'orange'}>
              {intakeSaved ? 'Completed' : 'Pre-Visit'}
            </Badge>
          </div>
          <p className="text-xs text-slate-500">
            {intakeCfg.description || 'Save time at arrival by completing your intake notes & safety consent digitally.'}
          </p>
          <textarea
            rows={2}
            placeholder={intakeCfg.field_placeholder || 'Allergies, preferences, or medical/equipment notes...'}
            className="px-3.5 py-2.5 rounded-2xl border-[1.5px] border-[#0F0F0F]/20 text-xs bg-[#F5F3EE] outline-none focus:border-[#0F0F0F]"
          />
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="w-4 h-4 accent-[#0F0F0F]"
            />
            <span>{intakeCfg.consent_text || 'I confirm details are accurate & accept service guidelines.'}</span>
          </label>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (!consentChecked) {
                toast.error('Please accept the consent checkbox first');
                return;
              }
              setIntakeSaved(true);
              toast.success('Digital intake form saved for your visit!');
            }}
          >
            {intakeSaved ? 'Intake Saved ✓' : 'Save Intake Form'}
          </Button>
        </section>
      )}
    </div>
  );
}

export function EngagementModulesSection({
  tenant,
  enabledModuleIds,
  modules,
  loyaltyProgram,
  onAddCartItem,
}: ModuleProps & { loyaltyProgram: LoyaltyProgram | null }) {
  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [alertsSubscribed, setAlertsSubscribed] = useState(false);

  const showLoyalty = enabledModuleIds.includes('loyalty');
  const showCoupons = enabledModuleIds.includes('gift_coupons');
  const showWallet = enabledModuleIds.includes('wallet_credits');
  const showDonations = enabledModuleIds.includes('donations');
  const showDigital = enabledModuleIds.includes('digital_products');
  const showPush = enabledModuleIds.includes('push_campaigns');
  const showPortfolio = enabledModuleIds.includes('portfolio');

  const portfolioCfg = resolveModuleConfig(modules, 'portfolio', tenant);
  const loyaltyCfg = resolveModuleConfig(modules, 'loyalty', tenant);
  const couponsCfg = resolveModuleConfig(modules, 'gift_coupons', tenant);
  const walletCfg = resolveModuleConfig(modules, 'wallet_credits', tenant);
  const digitalCfg = resolveModuleConfig(modules, 'digital_products', tenant);
  const donationCfg = resolveModuleConfig(modules, 'donations', tenant);
  const pushCfg = resolveModuleConfig(modules, 'push_campaigns', tenant);

  const requiredStamps = loyaltyProgram?.required_count || Number(loyaltyCfg.required_count ?? 5);
  const loyaltyRule = loyaltyProgram?.rule_text || loyaltyCfg.rule_text || 'Complete 5 Visits & Unlock 1 Free Reward';
  const couponsList: any[] = Array.isArray(couponsCfg.coupons) ? couponsCfg.coupons : [];
  const giftCardsList: any[] = Array.isArray(couponsCfg.gift_cards) ? couponsCfg.gift_cards : [];
  const donationGoal = Math.max(0, Number(donationCfg.goal_inr ?? 0));
  const donationRaised = Math.max(0, Number(donationCfg.raised_inr ?? 0));
  const donationPct = donationGoal > 0 ? Math.min(100, Math.round((donationRaised / donationGoal) * 100)) : 0;
  const donationPresets: number[] =
    Array.isArray(donationCfg.presets) && donationCfg.presets.length > 0
      ? donationCfg.presets
      : [100, 500, 1000];

  return (
    <div className="flex flex-col gap-4">
      {showPortfolio && Array.isArray(portfolioCfg.items) && portfolioCfg.items.length > 0 && (
        <section className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col gap-3">
          <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
            <ImageIcon className="w-4 h-4 text-[#0F0F0F]" />
            <span>{portfolioCfg.heading || 'Portfolio & Work Gallery'}</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(Array.isArray(portfolioCfg.items) ? portfolioCfg.items : []).map((item: any, i: number) => (
              <div key={item.id || i} className="flex flex-col gap-1">
                {isVideoAssetUrl(item.imageUrl) ? (
                  <video
                    src={item.imageUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full h-28 sm:h-32 object-cover rounded-xl border border-slate-200 bg-slate-900"
                  />
                ) : (
                  <img
                    src={item.imageUrl}
                    alt={item.title || `${tenant.name} showcase ${i + 1}`}
                    className="w-full h-28 sm:h-32 object-cover rounded-xl border border-slate-200"
                  />
                )}
                {item.title && <span className="text-[11px] font-semibold text-slate-600 truncate">{item.title}</span>}
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {showLoyalty && (
          <section className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#0F0F0F]" />
                <span>{loyaltyCfg.heading || 'Digital Loyalty Stamp Card'}</span>
              </h3>
              <Badge variant="emerald">0 / {requiredStamps} Stamps</Badge>
            </div>
            <p className="text-xs text-slate-600">{loyaltyRule}</p>
            <div className="flex items-center flex-wrap gap-2">
              {Array.from({ length: Math.min(requiredStamps, 12) }).map((_, i) => (
                <div
                  key={i}
                  className="w-9 h-9 rounded-xl border flex items-center justify-center text-xs font-bold bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/20 text-[#8E8C84]"
                >
                  {i + 1}
                </div>
              ))}
            </div>
          </section>
        )}

        {showCoupons && (couponsList.length > 0 || giftCardsList.length > 0) && (
          <section className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <Gift className="w-4 h-4 text-[#0F0F0F]" />
                <span>{couponsCfg.heading || 'Coupons & Gift Vouchers'}</span>
              </h3>
              {couponsList[0]?.code && (
                <span className="text-[11px] font-mono font-bold text-[#0F0F0F]">
                  Try {couponsList[0].code}
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Enter promo code"
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono bg-slate-50 outline-none"
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const matched = couponsList.find(
                    (c: any) => String(c.code || '').toUpperCase() === couponInput.trim()
                  );
                  if (matched) {
                    setCouponMsg(
                      `Code ${matched.code} (${matched.percentOff}% off) verified — ${matched.description || 'applies at checkout!'}`
                    );
                    toast.success(`Promo code ${matched.code} applied!`);
                  } else {
                    const hint = couponsList[0]?.code || '';
                    setCouponMsg(`Try code ${hint} for a special discount on your direct order.`);
                  }
                }}
              >
                Apply
              </Button>
            </div>
            {couponMsg && <p className="text-xs font-semibold text-emerald-700">{couponMsg}</p>}
            {giftCardsList.map((gc: any, idx: number) => {
              const amtMinor = Math.max(0, Math.round(Number(gc.amountInr ?? 500) * 100));
              return (
                <Button
                  key={gc.id || idx}
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    onAddCartItem({
                      id: `gift-${Date.now()}-${idx}`,
                      type: 'product',
                      reference_id: gc.id || `gift-${idx}`,
                      name: gc.name,
                      unit_price: amtMinor,
                      quantity: 1,
                    });
                    toast.success(`${gc.name} added to cart!`);
                  }}
                  className="w-full justify-between"
                >
                  <span className="truncate mr-2">{gc.name}</span>
                  <span className="font-mono shrink-0">{formatCurrency(amtMinor, tenant.currency)}</span>
                </Button>
              );
            })}
          </section>
        )}

        {showWallet && Array.isArray(walletCfg.packs) && walletCfg.packs.length > 0 && (
          <section className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-[#0F0F0F]" />
                <span>{walletCfg.heading || 'Customer Prepaid Wallet'}</span>
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                {walletCfg.subtitle || 'Preload credits for 1-tap checkout and bonus rewards.'}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              {(Array.isArray(walletCfg.packs) ? walletCfg.packs : []).map((pack: any, idx: number) => {
                const payMinor = Math.max(0, Math.round(Number(pack.payInr ?? 1000) * 100));
                return (
                  <Button
                    key={pack.id || idx}
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onAddCartItem({
                        id: `wallet-${Date.now()}-${idx}`,
                        type: 'product',
                        reference_id: pack.id || `wallet-${idx}`,
                        name: pack.name,
                        unit_price: payMinor,
                        quantity: 1,
                      });
                      toast.success(`${pack.name} added to cart!`);
                    }}
                    className="w-full justify-between"
                  >
                    <span className="truncate mr-2">{pack.name}</span>
                    <span className="font-mono shrink-0">{formatCurrency(payMinor, tenant.currency)}</span>
                  </Button>
                );
              })}
            </div>
          </section>
        )}

        {showDigital && Array.isArray(digitalCfg.items) && digitalCfg.items.length > 0 && (
          <section className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <Download className="w-4 h-4 text-[#0F0F0F]" />
                <span>{digitalCfg.heading || 'Digital Downloads'}</span>
              </h3>
            </div>
            <div className="flex flex-col gap-2">
              {(Array.isArray(digitalCfg.items) ? digitalCfg.items : []).map((item: any, idx: number) => {
                const priceMinor = Math.max(0, Math.round(Number(item.priceInr ?? 199) * 100));
                return (
                  <div key={item.id || idx} className="flex flex-col gap-1">
                    {item.description && <p className="text-xs text-slate-600">{item.description}</p>}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        onAddCartItem({
                          id: `digital-${Date.now()}-${idx}`,
                          type: 'product',
                          reference_id: item.id || `digital-${idx}`,
                          name: item.name,
                          unit_price: priceMinor,
                          quantity: 1,
                        });
                        toast.success(`${item.name} added to cart!`);
                      }}
                      className="w-full justify-between"
                    >
                      <span className="truncate mr-2">{item.name}</span>
                      <span className="font-mono shrink-0">{formatCurrency(priceMinor, tenant.currency)}</span>
                    </Button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {showDonations && donationGoal > 0 && (
          <section className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-red-500" />
                <span>{donationCfg.campaign_title || 'Community Fund Campaign'}</span>
              </h3>
              <span className="text-xs font-bold text-emerald-700">{donationPct}% Funded</span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                style={{ width: `${donationPct}%` }}
                className="h-full bg-emerald-500 rounded-full"
              />
            </div>
            <div className="text-[11px] text-slate-500">
              {formatCurrency(donationRaised * 100, tenant.currency)} raised of {formatCurrency(donationGoal * 100, tenant.currency)} goal
            </div>
            <div className="flex gap-2">
              {donationPresets.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    onAddCartItem({
                      id: `donate-${amt}-${Date.now()}`,
                      type: 'product',
                      reference_id: `donate-${amt}`,
                      name: `${donationCfg.campaign_title || 'Community Contribution'} (₹${amt})`,
                      unit_price: amt * 100,
                      quantity: 1,
                    });
                    toast.success(`₹${amt} contribution added!`);
                  }}
                  className="flex-1 py-2 rounded-full border-[1.5px] border-[#0F0F0F]/25 hover:border-[#0F0F0F] bg-[#F5F3EE] text-xs font-bold text-[#0F0F0F]"
                >
                  + ₹{amt}
                </button>
              ))}
            </div>
          </section>
        )}

        {showPush && (
          <section className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Bell className="w-5 h-5 text-[#0F0F0F] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display font-bold text-sm text-slate-900">
                  {pushCfg.headline || 'Instant Store Alerts'}
                </h3>
                <p className="text-xs text-slate-500">
                  {pushCfg.subtitle || `Get flash offers and live slot openings from ${tenant.name}.`}
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant={alertsSubscribed ? 'outline' : 'primary'}
              onClick={async () => {
                const res = await subscribeToStorePushAlerts(tenant.id);
                setAlertsSubscribed(true);
                toast.success(
                  res.mode === 'fcm'
                    ? `Enabled live FCM lock-screen alerts for ${tenant.name}!`
                    : `Subscribed to updates from ${tenant.name}!`
                );
              }}
            >
              {alertsSubscribed ? 'Subscribed ✓' : pushCfg.button_text || 'Notify Me'}
            </Button>
          </section>
        )}
      </div>
    </div>
  );
}

export function ReviewsInteractiveSection({
  tenant,
  reviews,
  modules,
  onAddReview,
}: {
  tenant: Tenant;
  reviews: Review[];
  modules?: TenantModule[];
  onAddReview: (rev: Review) => void;
}) {
  const cfg = resolveModuleConfig(modules, 'reviews', tenant);
  const [showForm, setShowForm] = useState(false);
  const [reviewer, setReviewer] = useState('');
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');

  return (
    <section id="mod-reviews" className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-1.5">
          <Star className="w-4 h-4 text-orange-400 fill-orange-400" />
          <span>{cfg.heading || 'Customer Reviews'} ({reviews.length})</span>
        </h2>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="text-xs font-bold text-[#0F0F0F] hover:underline"
        >
          {showForm ? 'Cancel' : '+ Write a Review'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!reviewer.trim() || !text.trim()) return;
            onAddReview({
              id: `rev-${Date.now()}`,
              tenant_id: tenant.id,
              customer_name: reviewer.trim(),
              rating,
              text: text.trim(),
              photo_urls: [],
              status: 'published',
              created_at: new Date().toISOString(),
            });
            setReviewer('');
            setText('');
            setShowForm(false);
            toast.success('Review published!');
          }}
          className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col gap-2.5"
        >
          <div className="flex gap-2">
            <input
              required
              placeholder="Your Name"
              value={reviewer}
              onChange={(e) => setReviewer(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white outline-none"
            />
            <select
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>{n} ★</option>
              ))}
            </select>
          </div>
          <textarea
            required
            rows={2}
            placeholder="Share your experience..."
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white outline-none"
          />
          <Button type="submit" size="sm" variant="primary">
            Post Review
          </Button>
        </form>
      )}

      {reviews.length === 0 ? (
        <p className="text-xs text-slate-500">
          Verified reviews appear here as customers complete bookings and orders.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">{rev.customer_name}</span>
                <div className="flex items-center gap-0.5 text-orange-400">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-orange-400" />
                  ))}
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{rev.text}</p>
              {rev.merchant_reply && (
                <div className="p-2.5 bg-[#EDE9DE] border-l-[3px] border-[#0F0F0F] rounded-r-xl text-[11px] text-[#0F0F0F] mt-1">
                  <b className="text-slate-800">Owner Reply:</b> {rev.merchant_reply}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function ContactAndCapabilitiesFooter({
  tenant,
  enabledModuleIds,
  modules,
}: {
  tenant: Tenant;
  enabledModuleIds: string[];
  modules?: TenantModule[];
}) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mapMode, setMapMode] = useState<'google' | 'osm'>('google');
  const [travelMode, setTravelMode] = useState<'driving' | 'walking'>('driving');
  const [customerCoords, setCustomerCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingCustomer, setLocatingCustomer] = useState(false);

  const contactCfg = resolveModuleConfig(modules, 'contact_chat', tenant);
  const payCfg = resolveModuleConfig(modules, 'payments', tenant);
  const taxCfg = resolveModuleConfig(modules, 'invoicing_tax', tenant);
  const faqs: any[] = Array.isArray(contactCfg.faqs) ? contactCfg.faqs : [];

  const whatsappNum = contactCfg.whatsapp_number || tenant.whatsapp_number || tenant.phone;
  const hasRealPinnedCoords =
    isValidCoordinates(tenant.lat, tenant.lng) &&
    !isPlaceholderBengaluruCoord(tenant.lat, tenant.lng, tenant.city);

  const distanceText =
    customerCoords && hasRealPinnedCoords
      ? formatDistanceAndEta(
          calculateDistanceKm(
            customerCoords.lat,
            customerCoords.lng,
            Number(tenant.lat),
            Number(tenant.lng)
          )
        )
      : null;

  const directionsUrl = buildGoogleMapsDirectionsUrl({
    lat: tenant.lat,
    lng: tenant.lng,
    name: tenant.name,
    address: tenant.address,
    city: tenant.city,
    originLat: customerCoords?.lat,
    originLng: customerCoords?.lng,
    travelMode,
  });

  const embedUrl = buildExactMapEmbedUrl({
    lat: tenant.lat,
    lng: tenant.lng,
    name: tenant.name,
    address: tenant.address,
    city: tenant.city,
    mode: mapMode,
    zoom: 16,
  });

  const handleLocateCustomer = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error('Geolocation is not supported on this device');
      return;
    }
    setLocatingCustomer(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingCustomer(false);
        setCustomerCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        toast.success('Your GPS detected! Live distance and route ready.');
      },
      () => {
        setLocatingCustomer(false);
        toast.info('Could not read GPS location. Opening directions with destination prefilled.');
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  return (
    <section id="mod-contact" className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 sm:p-6 flex flex-col gap-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        <div className="flex flex-col gap-3">
          <h2 className="font-display font-bold text-base text-[#0F0F0F] flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#0F0F0F]" />
            <span>Exact Location, Map &amp; Contact</span>
          </h2>
          <p className="text-xs font-semibold text-[#0F0F0F]">
            {tenant.address}, {tenant.city}
          </p>
          <div className="flex items-center gap-2 text-xs text-[#5E5C56]">
            <Clock className="w-3.5 h-3.5 text-emerald-700" />
            <span>{contactCfg.hours_label || 'Open Today • Direct Support Available'}</span>
          </div>

          {hasRealPinnedCoords && (
            <div className="text-[11px] font-mono text-[#5E5C56] bg-[#F5F3EE] border border-[#0F0F0F]/15 rounded-xl px-3 py-1.5 w-fit">
              GPS Pin: {Number(tenant.lat).toFixed(5)}° N, {Number(tenant.lng).toFixed(5)}° E
            </div>
          )}

          {distanceText && (
            <div className="p-2.5 bg-[#BFF0D4] border-[1.5px] border-[#0F0F0F] rounded-2xl text-xs font-bold text-[#0F0F0F] flex items-center justify-between gap-2">
              <span>From your GPS: {distanceText}</span>
            </div>
          )}

          {/* Customer GPS + Travel Mode Row */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleLocateCustomer}
              disabled={locatingCustomer}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border-[1.5px] border-[#0F0F0F] text-xs font-bold transition-all ${
                customerCoords
                  ? 'bg-[#D9D2FF] text-[#0F0F0F]'
                  : 'bg-[#F5F3EE] hover:bg-[#EDE9DE] text-[#0F0F0F]'
              }`}
            >
              <LocateFixed className="w-3.5 h-3.5" />
              <span>
                {locatingCustomer
                  ? 'Locating...'
                  : customerCoords
                  ? 'GPS Origin Active'
                  : 'Route from My GPS'}
              </span>
            </button>

            <div className="inline-flex items-center bg-[#F5F3EE] border border-[#0F0F0F]/30 rounded-full p-0.5">
              {(['driving', 'walking'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setTravelMode(m)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all ${
                    travelMode === m
                      ? 'bg-[#0F0F0F] text-[#C8F53C]'
                      : 'text-[#5E5C56] hover:text-[#0F0F0F]'
                  }`}
                >
                  {m === 'driving' ? 'Drive' : 'Walk'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] hover:bg-[#D5FF52] text-xs font-bold text-[#0F0F0F]"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Get Turn-by-Turn Directions ↗</span>
            </a>

            <a
              href={`tel:${tenant.phone}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border-[1.5px] border-[#0F0F0F] hover:bg-[#EDE9DE] text-xs font-bold text-[#0F0F0F]"
            >
              <Phone className="w-3.5 h-3.5 text-[#0F0F0F]" />
              <span>Call {tenant.phone}</span>
            </a>

            <a
              href={`https://wa.me/${whatsappNum.replace(/\D/g, '')}?text=Hi%20${encodeURIComponent(tenant.name)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#BFF0D4] border-[1.5px] border-[#0F0F0F] text-xs font-bold text-[#0F0F0F] hover:bg-[#a6e7c2]"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp Chat</span>
            </a>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-2">
            {enabledModuleIds.includes('payments') && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5F3EE] border border-[#0F0F0F]/15 text-[11px] font-semibold text-[#0F0F0F]">
                <CreditCard className="w-3 h-3 text-[#0F0F0F]" />
                {payCfg.mode === 'pay_at_venue'
                  ? 'Pay at Venue Enabled'
                  : payCfg.mode === 'full_online'
                  ? '100% Online UPI & Card'
                  : `UPI & ${payCfg.deposit_percent ?? 50}% Deposit Checkout`}
              </span>
            )}
            {enabledModuleIds.includes('invoicing_tax') && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5F3EE] border border-[#0F0F0F]/15 text-[11px] font-semibold text-[#0F0F0F]">
                <ShieldCheck className="w-3 h-3 text-emerald-700" />
                {taxCfg.tax_name || 'GST'} ({taxCfg.rate_percent ?? 5}%) Invoice Ready
              </span>
            )}
            {enabledModuleIds.includes('custom_collections') && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5F3EE] border border-[#0F0F0F]/15 text-[11px] font-semibold text-[#0F0F0F]">
                <Database className="w-3 h-3 text-[#0F0F0F]" /> Custom Collections Active
              </span>
            )}
            {enabledModuleIds.includes('multi_location') && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5F3EE] border border-[#0F0F0F]/15 text-[11px] font-semibold text-[#0F0F0F]">
                <Layers className="w-3 h-3 text-[#0F0F0F]" /> Multi-Branch Enabled
              </span>
            )}
          </div>
        </div>

        {/* Live Interactive Business Location Map inside Customer Panel */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold text-[#0F0F0F] flex items-center gap-1.5">
              <MapIcon className="w-3.5 h-3.5" />
              <span>Exact Business Pin</span>
            </span>
            <div className="inline-flex items-center bg-[#F5F3EE] border border-[#0F0F0F] rounded-full p-0.5">
              <button
                type="button"
                onClick={() => setMapMode('google')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all ${
                  mapMode === 'google'
                    ? 'bg-[#C8F53C] border border-[#0F0F0F] text-[#0F0F0F]'
                    : 'text-[#5E5C56]'
                }`}
              >
                <MapIcon className="w-3 h-3" /> Google Map
              </button>
              <button
                type="button"
                onClick={() => setMapMode('osm')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all ${
                  mapMode === 'osm'
                    ? 'bg-[#C8F53C] border border-[#0F0F0F] text-[#0F0F0F]'
                    : 'text-[#5E5C56]'
                }`}
              >
                <Globe className="w-3 h-3" /> Street Tiles
              </button>
            </div>
          </div>

          <div className="w-full h-56 sm:h-64 rounded-[20px] border-[1.5px] border-[#0F0F0F] overflow-hidden relative bg-[#EDE9DE]">
            <iframe
              key={`${tenant.slug}-${mapMode}-${tenant.lat}-${tenant.lng}`}
              title={`Exact map location for ${tenant.name}`}
              src={embedUrl}
              className="w-full h-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0F0F0F] text-[#C8F53C] border border-[#0F0F0F] text-[11px] font-bold shadow-md hover:bg-[#232320]"
            >
              <Navigation className="w-3 h-3" />
              <span>Navigate ↗</span>
            </a>
          </div>
        </div>
      </div>

      {faqs.length > 0 && (
        <div className="flex flex-col gap-2 pt-3 border-t border-[#0F0F0F]/15">
          <h3 className="font-display font-bold text-sm text-[#0F0F0F]">
            Frequently Asked Questions
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {faqs.map((faq: any, idx: number) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.id || idx} className="border-[1.5px] border-[#0F0F0F]/20 rounded-2xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-3.5 py-2.5 bg-[#F5F3EE] flex items-center justify-between text-left text-xs font-bold text-[#0F0F0F]"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#5E5C56] transition-transform shrink-0 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-3.5 py-2.5 bg-white text-xs text-[#5E5C56] border-t border-[#0F0F0F]/10">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

export function ExtraCapabilityModulesSection({
  tenant,
  enabledModuleIds,
  modules,
  onAddCartItem,
}: ModuleProps) {
  const showListings = enabledModuleIds.includes('listings');
  const showCollections = enabledModuleIds.includes('custom_collections');
  const showTeam = enabledModuleIds.includes('team_roles');
  const showMultiLoc = enabledModuleIds.includes('multi_location');

  const multiLocCfg = resolveModuleConfig(modules, 'multi_location', tenant);
  const listingsCfg = resolveModuleConfig(modules, 'listings', tenant);
  const colCfg = resolveModuleConfig(modules, 'custom_collections', tenant);
  const teamCfg = resolveModuleConfig(modules, 'team_roles', tenant);

  const branches: any[] = Array.isArray(multiLocCfg.branches) ? multiLocCfg.branches : [];
  const [selectedBranch, setSelectedBranch] = useState(
    branches[0]?.name || `${tenant.address}, ${tenant.city}`
  );

  useEffect(() => {
    if (branches.length > 0 && !branches.some((b) => b.name === selectedBranch)) {
      setSelectedBranch(branches[0].name);
    }
  }, [branches, selectedBranch]);

  if (!showListings && !showCollections && !showTeam && !showMultiLoc) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4">
      {showMultiLoc && branches.length > 0 && (
        <section className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#0F0F0F]" />
              <span>{multiLocCfg.heading || 'Select Store Branch / Outlet'}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Active branch: <b className="text-slate-800">{selectedBranch}</b>
            </p>
          </div>
          <select
            value={selectedBranch}
            onChange={(e) => {
              setSelectedBranch(e.target.value);
              toast.info(`Switched branch to ${e.target.value}`);
            }}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800"
          >
            {branches.map((b: any, i: number) => (
              <option key={b.id || i} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>
        </section>
      )}

      {showListings && Array.isArray(listingsCfg.items) && listingsCfg.items.length > 0 && (
        <section className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#0F0F0F]" />
              <span>{listingsCfg.heading || 'Featured Showcase Listings'}</span>
            </h3>
            <Badge variant="indigo">{listingsCfg.badge_text || 'Verified'}</Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(Array.isArray(listingsCfg.items) ? listingsCfg.items : []).map((item: any, idx: number) => {
              const priceMinor = Math.max(0, Math.round(Number(item.priceInr ?? 999) * 100));
              return (
                <div
                  key={item.id || idx}
                  className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between gap-2"
                >
                  <div>
                    {item.tag && (
                      <span className="text-[10px] font-bold uppercase text-[#0F0F0F] bg-[#BFE3FF] border border-[#0F0F0F] px-2 py-0.5 rounded-full">
                        {item.tag}
                      </span>
                    )}
                    <div className="text-xs font-bold text-slate-900 mt-1">{item.title}</div>
                    {item.details && <div className="text-[11px] text-slate-500">{item.details}</div>}
                    <div className="text-xs font-mono font-bold text-[#0F0F0F] mt-0.5">
                      {formatCurrency(priceMinor, tenant.currency)}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onAddCartItem({
                        id: `listing-${idx}-${Date.now()}`,
                        type: 'product',
                        reference_id: item.id || `listing-${idx}`,
                        name: item.title,
                        unit_price: priceMinor,
                        quantity: 1,
                      });
                      toast.success(`Added ${item.title} to enquiry cart!`);
                    }}
                  >
                    Select
                  </Button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {showCollections && Array.isArray(colCfg.items) && colCfg.items.length > 0 && (
        <section className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <Database className="w-4 h-4 text-[#0F0F0F]" />
              <span>{colCfg.heading || "Chef's Specials & Custom Collections"}</span>
            </h3>
            <Badge variant="emerald">{colCfg.badge_text || 'Updated Daily'}</Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(Array.isArray(colCfg.items) ? colCfg.items : []).map((col: any, idx: number) => {
              const priceMinor = Math.max(0, Math.round(Number(col.priceInr ?? 249) * 100));
              return (
                <div
                  key={col.id || idx}
                  className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900">{col.name}</div>
                    {col.note && <div className="text-[11px] text-slate-500">{col.note}</div>}
                    <div className="text-xs font-mono font-bold text-[#0F0F0F] mt-1">
                      {formatCurrency(priceMinor, tenant.currency)}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      onAddCartItem({
                        id: `col-${idx}-${Date.now()}`,
                        type: 'product',
                        reference_id: col.id || `col-${idx}`,
                        name: col.name,
                        unit_price: priceMinor,
                        quantity: 1,
                      });
                      toast.success(`Added ${col.name} to cart!`);
                    }}
                  >
                    + Add
                  </Button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {showTeam && Array.isArray(teamCfg.members) && teamCfg.members.length > 0 && (
        <section className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col gap-3">
          <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
            <UserCheck className="w-4 h-4 text-[#0F0F0F]" />
            <span>{teamCfg.heading || 'Our Team & Specialists'}</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(Array.isArray(teamCfg.members) ? teamCfg.members : []).map((m: any, i: number) => (
              <div key={m.id || i} className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="text-xs font-bold text-slate-900">{m.name}</div>
                <div className="text-[11px] text-slate-500">{m.role}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function CustomStorefrontModulesSection({
  tenant,
  modules,
}: {
  tenant: Tenant;
  modules?: TenantModule[];
}) {
  const [formValues, setFormValues] = useState<Record<string, Record<string, any>>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [submittedIds, setSubmittedIds] = useState<Record<string, boolean>>({});

  const publicCustomModules = (modules || []).filter(
    (m) =>
      m.enabled &&
      isCustomModuleConfig(m.config) &&
      (m.config.visibility === 'storefront_display' || m.config.visibility === 'storefront_form')
  );

  if (publicCustomModules.length === 0) return null;

  const setFieldValue = (moduleId: string, key: string, val: any) => {
    setFormValues((prev) => ({
      ...prev,
      [moduleId]: { ...(prev[moduleId] || {}), [key]: val },
    }));
  };

  const handleSubmitForm = async (e: React.FormEvent, modId: string, bp: CustomModuleBlueprint) => {
    e.preventDefault();
    const values = formValues[modId] || {};
    setSubmittingId(modId);
    try {
      const res = await fetch('/api/modules/custom-submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: tenant.slug,
          moduleId: modId,
          values,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit request');
      }
      setFormValues((prev) => ({ ...prev, [modId]: {} }));
      setSubmittedIds((prev) => ({ ...prev, [modId]: true }));
      toast.success(data.message || `${bp.name} submitted to ${tenant.name}!`);
    } catch (err: any) {
      toast.error(err?.message || 'Submission failed');
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {publicCustomModules.map((mod) => {
        const bp = mod.config as CustomModuleBlueprint;
        const formFields = bp.fields.filter((f) => f.key !== 'status');

        if (bp.visibility === 'storefront_form') {
          return (
            <section
              key={mod.module_id}
              className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#0F0F0F]" />
                    <span>{bp.name}</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{bp.description}</p>
                </div>
                {submittedIds[mod.module_id] && <Badge variant="emerald">Submitted ✓</Badge>}
              </div>

              <form
                onSubmit={(e) => void handleSubmitForm(e, mod.module_id, bp)}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              >
                {formFields.map((field) => {
                  const val = formValues[mod.module_id]?.[field.key] ?? '';
                  const cls =
                    'w-full px-3.5 py-2.5 rounded-2xl border-[1.5px] border-[#0F0F0F]/20 focus:border-[#0F0F0F] text-xs bg-[#F5F3EE] outline-none';
                  return (
                    <div
                      key={field.key}
                      className={field.type === 'textarea' ? 'sm:col-span-2' : ''}
                    >
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        {field.label}
                        {field.required && <span className="text-red-500 ml-0.5">*</span>}
                      </label>
                      {field.type === 'select' && field.options?.length ? (
                        <select
                          value={val || field.options[0]}
                          onChange={(e) => setFieldValue(mod.module_id, field.key, e.target.value)}
                          className={cls}
                        >
                          {field.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : field.type === 'textarea' ? (
                        <textarea
                          rows={2}
                          value={val}
                          onChange={(e) => setFieldValue(mod.module_id, field.key, e.target.value)}
                          placeholder={field.placeholder || field.label}
                          className={cls}
                        />
                      ) : (
                        <input
                          type={
                            field.type === 'date'
                              ? 'date'
                              : field.type === 'number' || field.type === 'currency'
                              ? 'number'
                              : 'text'
                          }
                          value={val}
                          onChange={(e) => setFieldValue(mod.module_id, field.key, e.target.value)}
                          placeholder={field.placeholder || field.label}
                          className={cls}
                        />
                      )}
                    </div>
                  );
                })}
                <div className="sm:col-span-2 flex justify-end pt-1">
                  <Button
                    type="submit"
                    size="sm"
                    variant="primary"
                    isLoading={submittingId === mod.module_id}
                  >
                    <Send className="w-3.5 h-3.5 mr-1.5" />
                    <span>{bp.ctaLabel || `Submit ${bp.itemLabel || 'Request'}`}</span>
                  </Button>
                </div>
              </form>
            </section>
          );
        }

        // storefront_display
        const entries = Array.isArray(bp.entries) ? bp.entries : [];
        return (
          <section
            key={mod.module_id}
            className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col gap-3"
          >
            <div>
              <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#0F0F0F]" />
                <span>{bp.name}</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{bp.description}</p>
            </div>
            {entries.length === 0 ? (
              <div className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-200">
                No entries published yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {entries.map((row, idx) => (
                  <div
                    key={row.id || idx}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col gap-1"
                  >
                    {bp.fields.map((f) => {
                      const raw = row[f.key];
                      const val =
                        f.type === 'currency'
                          ? `₹${Number(raw || 0).toLocaleString('en-IN')}`
                          : f.type === 'checkbox'
                          ? raw
                            ? 'Yes'
                            : 'No'
                          : String(raw ?? '—') || '—';
                      return (
                        <div key={f.key} className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-slate-500 font-semibold">{f.label}</span>
                          <span className="text-slate-900 font-bold truncate">{val}</span>
                        </div>
                      );
                    })}
                    {bp.computedColumn && (
                      <div className="flex items-center justify-between gap-2 text-xs pt-1 border-t border-slate-200">
                        <span className="text-[#0F0F0F] font-bold">{bp.computedColumn.label}</span>
                        <span className="text-[#0F0F0F] font-mono font-extrabold">
                          {bp.computedColumn.prefix || '₹'}
                          {computeRowMetric(row, bp.computedColumn).toLocaleString('en-IN')}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
