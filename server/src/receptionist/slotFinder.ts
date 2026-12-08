// Design and developed by https://www.mydesignnexus.in/
export interface SlotBusinessHour {
  weekday: number; // 0 = Sun ... 6 = Sat
  isClosed: boolean;
  opensAt: string | null; // "HH:MM"
  closesAt: string | null;
  breakStartsAt?: string | null;
  breakEndsAt?: string | null;
}

export interface SlotHoliday {
  date: string; // "YYYY-MM-DD"
  label: string;
  isClosed: boolean;
  opensAt?: string | null;
  closesAt?: string | null;
}

export interface SlotStaffMember {
  id: string;
  fullName: string;
  isActive: boolean;
  serviceIds: string[];
  hours: Array<{ weekday: number; startsAt: string; endsAt: string }>;
  timeOff: Array<{ startsAt: Date; endsAt: Date }>;
}

export interface SlotExistingAppointment {
  id?: string;
  staffId: string;
  startsAt: Date;
  endsAt: Date;
  status: string;
  bufferMinutes?: number;
}

export type PreferredWindow =
  | "morning"
  | "afternoon"
  | "evening"
  | "after_office"
  | "earliest"
  | { exactHour: number; exactMinute: number };

export interface SlotFinderInput {
  timezone: string;
  now: Date;
  serviceId: string;
  durationMinutes: number;
  bufferMinutes: number;
  staffId?: string | null;
  from: Date;
  to: Date;
  minLeadMinutes: number;
  maxDaysAhead: number;
  businessHours: SlotBusinessHour[];
  holidays: SlotHoliday[];
  staffList: SlotStaffMember[];
  existingAppointments: SlotExistingAppointment[];
  preferredWindow?: PreferredWindow;
  limit?: number;
  ignoreAppointmentId?: string;
}

export interface FoundSlot {
  startsAt: Date;
  endsAt: Date;
  staffId: string;
  staffName: string;
  matchesPreferredWindow: boolean;
}

function parseHHMM(val: string | null | undefined): number | null {
  if (!val) return null;
  const parts = val.split(":");
  if (parts.length < 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

export function getZonedParts(date: Date, timezone: string) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  let hour = Number(get("hour"));
  if (hour === 24) hour = 0;
  const minute = Number(get("minute"));
  return {
    dateStr: `${get("year")}-${get("month")}-${get("day")}`,
    weekday: weekdayMap[get("weekday")] ?? 0,
    hour,
    minute,
    minutesOfDay: hour * 60 + minute,
  };
}

export function isOrgOpenAt(
  date: Date,
  timezone: string,
  businessHours: SlotBusinessHour[],
  holidays: SlotHoliday[]
): boolean {
  const z = getZonedParts(date, timezone);
  const hol = holidays.find((h) => h.date === z.dateStr);
  if (hol) {
    if (hol.isClosed) return false;
    const o = parseHHMM(hol.opensAt);
    const c = parseHHMM(hol.closesAt);
    if (o !== null && c !== null) {
      return z.minutesOfDay >= o && z.minutesOfDay < c;
    }
    return false;
  }
  const bh = businessHours.find((b) => b.weekday === z.weekday);
  if (!bh || bh.isClosed) return false;
  const o = parseHHMM(bh.opensAt);
  const c = parseHHMM(bh.closesAt);
  if (o === null || c === null) return false;
  if (z.minutesOfDay < o || z.minutesOfDay >= c) return false;
  const bs = parseHHMM(bh.breakStartsAt);
  const be = parseHHMM(bh.breakEndsAt);
  if (bs !== null && be !== null && z.minutesOfDay >= bs && z.minutesOfDay < be) {
    return false;
  }
  return true;
}

function matchesWindow(minutesOfDay: number, win?: PreferredWindow): boolean {
  if (!win || win === "earliest") return true;
  if (win === "morning") return minutesOfDay < 12 * 60;
  if (win === "afternoon") return minutesOfDay >= 12 * 60 && minutesOfDay < 16 * 60;
  if (win === "evening") return minutesOfDay >= 16 * 60;
  if (win === "after_office") return minutesOfDay >= 18 * 60;
  const target = win.exactHour * 60 + win.exactMinute;
  return Math.abs(minutesOfDay - target) <= 45;
}

const BLOCKING_STATUSES = new Set(["booked", "confirmed", "checked_in"]);

export function findSlots(input: SlotFinderInput): FoundSlot[] {
  const limit = input.limit ?? 3;
  const earliestAllowedMs = input.now.getTime() + input.minLeadMinutes * 60 * 1000;
  const latestAllowedMs = input.now.getTime() + input.maxDaysAhead * 24 * 60 * 60 * 1000;

  const startMs = Math.max(input.from.getTime(), earliestAllowedMs);
  const endMs = Math.min(input.to.getTime(), latestAllowedMs);
  if (startMs >= endMs) return [];

  // Snap startMs up to the next 15-minute boundary
  const fifteenMinMs = 15 * 60 * 1000;
  const firstGridMs = Math.ceil(startMs / fifteenMinMs) * fifteenMinMs;

  const eligibleStaff = input.staffList.filter(
    (s) =>
      s.isActive &&
      s.serviceIds.includes(input.serviceId) &&
      (!input.staffId || s.id === input.staffId)
  );
  if (eligibleStaff.length === 0) return [];

  const activeAppts = input.existingAppointments.filter(
    (a) =>
      BLOCKING_STATUSES.has(a.status) &&
      (!input.ignoreAppointmentId || a.id !== input.ignoreAppointmentId)
  );

  const preferredCandidates: FoundSlot[] = [];
  const fallbackCandidates: FoundSlot[] = [];

  const durationMs = input.durationMinutes * 60 * 1000;
  const totalBlockMs = (input.durationMinutes + input.bufferMinutes) * 60 * 1000;

  for (let cur = firstGridMs; cur + durationMs <= endMs; cur += fifteenMinMs) {
    const slotStart = new Date(cur);
    const slotEnd = new Date(cur + durationMs);
    const slotBlockEndMs = cur + totalBlockMs;

    const zStart = getZonedParts(slotStart, input.timezone);
    const zEnd = getZonedParts(slotEnd, input.timezone);
    if (zStart.dateStr !== zEnd.dateStr) continue; // Do not cross midnight

    // Check holiday or business hours
    const hol = input.holidays.find((h) => h.date === zStart.dateStr);
    let openMin: number | null = null;
    let closeMin: number | null = null;
    let breakStartMin: number | null = null;
    let breakEndMin: number | null = null;

    if (hol) {
      if (hol.isClosed) continue;
      openMin = parseHHMM(hol.opensAt);
      closeMin = parseHHMM(hol.closesAt);
    } else {
      const bh = input.businessHours.find((b) => b.weekday === zStart.weekday);
      if (!bh || bh.isClosed) continue;
      openMin = parseHHMM(bh.opensAt);
      closeMin = parseHHMM(bh.closesAt);
      breakStartMin = parseHHMM(bh.breakStartsAt);
      breakEndMin = parseHHMM(bh.breakEndsAt);
    }

    if (openMin === null || closeMin === null) continue;
    if (zStart.minutesOfDay < openMin || zEnd.minutesOfDay > closeMin) continue;

    // Outside break
    if (
      breakStartMin !== null &&
      breakEndMin !== null &&
      zStart.minutesOfDay < breakEndMin &&
      zEnd.minutesOfDay > breakStartMin
    ) {
      continue;
    }

    const inPreferred = matchesWindow(zStart.minutesOfDay, input.preferredWindow);

    for (const st of eligibleStaff) {
      // Staff working hours
      const sh = st.hours.find((h) => h.weekday === zStart.weekday);
      if (!sh) continue;
      const stStart = parseHHMM(sh.startsAt);
      const stEnd = parseHHMM(sh.endsAt);
      if (stStart === null || stEnd === null) continue;
      if (zStart.minutesOfDay < stStart || zEnd.minutesOfDay > stEnd) continue;

      // Staff time off
      const offConflict = st.timeOff.some(
        (off) => cur < off.endsAt.getTime() && slotBlockEndMs > off.startsAt.getTime()
      );
      if (offConflict) continue;

      // Existing appointments including buffers
      const apptConflict = activeAppts.some((a) => {
        if (a.staffId !== st.id) return false;
        const aStart = a.startsAt.getTime();
        const aEnd = a.endsAt.getTime() + (a.bufferMinutes ?? 0) * 60 * 1000;
        return cur < aEnd && slotBlockEndMs > aStart;
      });
      if (apptConflict) continue;

      const found: FoundSlot = {
        startsAt: slotStart,
        endsAt: slotEnd,
        staffId: st.id,
        staffName: st.fullName,
        matchesPreferredWindow: inPreferred,
      };
      if (inPreferred) {
        preferredCandidates.push(found);
      } else {
        fallbackCandidates.push(found);
      }
    }

    // Early exit once we have plenty of preferred candidates to spread across staff
    if (preferredCandidates.length >= limit * 4) break;
  }

  const pool =
    preferredCandidates.length > 0 ? preferredCandidates : fallbackCandidates;

  // Spread suggestions across staff & distinct start times when no specific staff requested
  const chosen: FoundSlot[] = [];
  const usedTimes = new Set<number>();
  const usedStaff = new Set<string>();

  // Pass 1: prefer distinct times AND distinct staff
  for (const s of pool) {
    if (chosen.length >= limit) break;
    const t = s.startsAt.getTime();
    if (!usedTimes.has(t) && (!usedStaff.has(s.staffId) || input.staffId)) {
      chosen.push(s);
      usedTimes.add(t);
      usedStaff.add(s.staffId);
    }
  }
  // Pass 2: fill remaining with distinct times
  for (const s of pool) {
    if (chosen.length >= limit) break;
    const t = s.startsAt.getTime();
    if (!usedTimes.has(t)) {
      chosen.push(s);
      usedTimes.add(t);
    }
  }

  return chosen;
}
