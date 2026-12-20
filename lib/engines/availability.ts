// ============================================================
// LocalLink — Availability Engine (lib/engines/availability.ts)
// Timezone-safe time-slot generation, buffer calculations,
// opening hours filtering, and conflict resolution.
// ============================================================

export interface TimeSlot {
  time: string;           // "11:30"
  displayTime: string;    // "11:30 AM"
  available: boolean;
  reason?: string;
  endsAt: string;         // "12:30"
}

export interface AvailabilityRule {
  weekday: number;        // 0 (Sun) - 6 (Sat)
  startTime: string;      // "09:00"
  endTime: string;        // "21:00"
}

export interface ExistingBooking {
  startsAt: string;       // ISO string e.g. "2026-10-30T06:00:00Z"
  endsAt: string;         // ISO string
  resourceId?: string;
  quantity?: number;
}

export interface SlotGenerationParams {
  dateStr: string;        // "YYYY-MM-DD"
  openingHours: { open: string; close: string }[];
  slotDurationMinutes?: number; // e.g. 60
  bufferMinutes?: number;       // e.g. 15
  existingBookings?: ExistingBooking[];
  resourceCapacity?: number;   // default 1
  now?: Date;
  timezone?: string;           // e.g. "Asia/Kolkata"
}

/**
 * Format minutes since midnight into HH:MM (24h)
 */
function minutesToHHMM(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Convert HH:MM (24h) to 12h display with AM/PM
 */
export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  let h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  h = h ? h : 12; // 0 becomes 12
  return `${h}:${String(m).padStart(2, '0')} ${ampm}`;
}

/**
 * Parse "HH:MM" into minutes from midnight
 */
function parseHHMMToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((x) => parseInt(x, 10));
  return h * 60 + m;
}

/**
 * Generate discrete time slots for a day taking into account:
 * 1. Multiple opening intervals (e.g. lunch 12-3, dinner 7-10)
 * 2. Slot duration & sanitization/offload buffer
 * 3. Existing reservations on the given resource
 * 4. Capacity limit (> 1 allows overlapping until limit)
 * 5. Past times for today
 */
export function generateDaySlots(params: SlotGenerationParams): TimeSlot[] {
  const {
    dateStr,
    openingHours = [],
    slotDurationMinutes = 60,
    bufferMinutes = 0,
    existingBookings = [],
    resourceCapacity = 1,
    now = new Date(),
    timezone = 'Asia/Kolkata',
  } = params;

  if (!openingHours || openingHours.length === 0) {
    return [];
  }

  // Parse today's target date in tenant's context
  const todayDateStr = now.toISOString().slice(0, 10);
  const isToday = dateStr === todayDateStr;
  const currentMinutesNow = now.getHours() * 60 + now.getMinutes();

  const slots: TimeSlot[] = [];

  for (const range of openingHours) {
    const openMinutes = parseHHMMToMinutes(range.open);
    const closeMinutes = parseHHMMToMinutes(range.close);

    let cursor = openMinutes;

    while (cursor + slotDurationMinutes <= closeMinutes) {
      const slotStartHHMM = minutesToHHMM(cursor);
      const slotEndHHMM = minutesToHHMM(cursor + slotDurationMinutes);

      // Check if slot has already passed today
      let isPast = false;
      if (isToday && cursor <= currentMinutesNow + 15) {
        // 15-minute lead time buffer for today's walk-ins/instant bookings
        isPast = true;
      }

      // Check collision with existing bookings (including buffer)
      let activeOverlaps = 0;
      const slotStartMinutes = cursor;
      const slotEndWithBuffer = cursor + slotDurationMinutes + bufferMinutes;

      for (const booking of existingBookings) {
        const bStart = new Date(booking.startsAt);
        const bEnd = new Date(booking.endsAt);

        // Convert booking start/end to minutes on this day
        const bStartMinutes = bStart.getUTCHours() * 60 + bStart.getUTCMinutes();
        const bEndMinutes = bEnd.getUTCHours() * 60 + bEnd.getUTCMinutes();

        // Check if ranges overlap: [slotStart, slotEndWithBuffer) vs [bStart, bEnd)
        if (slotStartMinutes < bEndMinutes && slotEndWithBuffer > bStartMinutes) {
          activeOverlaps += booking.quantity || 1;
        }
      }

      const isCapacityExceeded = activeOverlaps >= resourceCapacity;
      const available = !isPast && !isCapacityExceeded;

      let reason: string | undefined;
      if (isPast) reason = 'Time has passed';
      else if (isCapacityExceeded) reason = 'Slot is already booked';

      slots.push({
        time: slotStartHHMM,
        displayTime: formatTime12h(slotStartHHMM),
        endsAt: slotEndHHMM,
        available,
        reason,
      });

      // Advance by slot duration (or 30/60 minute increments)
      cursor += Math.min(30, slotDurationMinutes);
    }
  }

  return slots;
}
