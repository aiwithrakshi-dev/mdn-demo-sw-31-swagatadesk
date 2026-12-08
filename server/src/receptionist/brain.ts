// Design and developed by https://www.mydesignnexus.in/
import {
  formatInr,
  formatOrgDateTime,
  normalizeIndianPhone,
  type BusinessType,
  type LanguageCode,
} from "../../../shared/swagata";
import { RECEPTIONIST_I18N } from "./i18n";
import {
  findSlots,
  isOrgOpenAt,
  type FoundSlot,
  type PreferredWindow,
  type SlotBusinessHour,
  type SlotExistingAppointment,
  type SlotHoliday,
  type SlotStaffMember,
} from "./slotFinder";

export type IntentType =
  | "greeting"
  | "book"
  | "reschedule"
  | "cancel"
  | "price"
  | "hours"
  | "location"
  | "faq"
  | "human"
  | "emergency"
  | "complaint"
  | "thanks"
  | "unknown";

export type ConversationStep =
  | "idle"
  | "collecting_service"
  | "collecting_date"
  | "choosing_slot"
  | "collecting_name"
  | "collecting_phone"
  | "confirming"
  | "reschedule_phone"
  | "reschedule_slot"
  | "cancel_phone"
  | "cancel_confirm"
  | "done"
  | "handoff";

export interface AiState {
  step: ConversationStep;
  mode?: "book" | "reschedule" | "cancel";
  serviceId?: string;
  staffId?: string;
  targetDateIso?: string;
  preferredWindow?: PreferredWindow;
  offeredSlots?: Array<{ startsAt: string; endsAt: string; staffId: string; staffName: string }>;
  selectedSlot?: { startsAt: string; endsAt: string; staffId: string; staffName: string };
  customerName?: string;
  customerPhone?: string;
  targetAppointmentId?: string;
  unknownStreak?: number;
}

export interface BrainService {
  id: string;
  name: string;
  aliases: string[];
  durationMinutes: number;
  bufferMinutes: number;
  priceInr: number;
  isBookableOnline: boolean;
}

export interface BrainFaq {
  id: string;
  question: string;
  answerEn: string;
  answerKn: string;
  answerHi: string;
  keywords: string[];
}

export interface BrainContext {
  org: {
    id: string;
    name: string;
    type: BusinessType;
    timezone: string;
    phone: string;
    address: string;
    mapsUrl: string;
  };
  settings: {
    displayName: string;
    greetingEn: string;
    greetingKn: string;
    greetingHi: string;
    canBook: boolean;
    canReschedule: boolean;
    canCancel: boolean;
    minLeadMinutes: number;
    maxDaysAhead: number;
    handoffKeywords: string[];
    afterHoursMessage: string;
    emergencyMessage: string;
  };
  services: BrainService[];
  staffList: SlotStaffMember[];
  businessHours: SlotBusinessHour[];
  holidays: SlotHoliday[];
  existingAppointments: SlotExistingAppointment[];
  faqs: BrainFaq[];
  knownCustomer?: {
    id: string;
    fullName: string;
    phone: string;
    preferredLanguage: LanguageCode;
  } | null;
  upcomingCustomerAppointment?: {
    id: string;
    serviceId: string;
    serviceName: string;
    staffId: string;
    staffName: string;
    startsAt: Date;
  } | null;
  aiState: AiState;
  currentLanguage: LanguageCode;
  messageBody: string;
  forcedLanguage?: LanguageCode;
  now: Date;
}

export type BrainAction =
  | {
      type: "book";
      serviceId: string;
      staffId: string;
      startsAt: string;
      customerName: string;
      customerPhone: string;
      afterHours: boolean;
    }
  | {
      type: "reschedule";
      appointmentId: string;
      startsAt: string;
      staffId: string;
    }
  | {
      type: "cancel";
      appointmentId: string;
      reason: string;
    }
  | {
      type: "lookup_phone";
      phone: string;
    };

export interface BrainResult {
  reply: string;
  language: LanguageCode;
  intent: IntentType;
  confidence: number;
  entities: Record<string, unknown>;
  newAiState: AiState;
  actions: BrainAction[];
  quickReplies: string[];
  handoff?: { reason: string; priority: "normal" | "high" };
  resolveConversation?: boolean;
}

export interface ReceptionistBrain {
  respond(ctx: BrainContext): Promise<BrainResult>;
}

// ---------------------------------------------------------------------------
// Language, Entity & Intent Helpers (exported for unit tests)
// ---------------------------------------------------------------------------

export function detectLanguage(text: string, fallback: LanguageCode = "en"): LanguageCode {
  if (/[\u0C80-\u0CFF]/.test(text)) return "kn";
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  const lower = text.toLowerCase();
  if (/\b(beku|nale|naale|ivattu|namaskara|eshtu|raddu|samaya|hegiddira)\b/.test(lower)) {
    return "kn";
  }
  if (/\b(chahiye|kal|aaj|namaste|kitna|samay|badalna|parso|baje)\b/.test(lower)) {
    return "hi";
  }
  return fallback;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function matchService(text: string, servicesList: BrainService[]): BrainService | null {
  const lower = text.toLowerCase().trim();
  const tokens = lower.split(/[^a-z0-9\u0900-\u097F\u0C80-\u0CFF]+/).filter((t) => t.length >= 3);

  // 1. Exact substring match on name or alias
  for (const s of servicesList) {
    if (lower.includes(s.name.toLowerCase())) return s;
    for (const alias of s.aliases ?? []) {
      if (alias && lower.includes(alias.toLowerCase())) return s;
    }
  }
  // 2. Fuzzy match (Levenshtein <= 2) on tokens
  let best: { svc: BrainService; dist: number } | null = null;
  for (const s of servicesList) {
    const candidates = [s.name.toLowerCase(), ...(s.aliases ?? []).map((a) => a.toLowerCase())];
    for (const cand of candidates) {
      if (cand.length < 4) continue;
      for (const tok of tokens) {
        if (Math.abs(tok.length - cand.length) > 2) continue;
        const d = levenshtein(tok, cand);
        if (d <= 2 && (!best || d < best.dist)) {
          best = { svc: s, dist: d };
        }
      }
    }
  }
  return best?.svc ?? null;
}

export function parseDateExpression(
  text: string,
  now: Date,
  timezone = "Asia/Kolkata"
): { from: Date; to: Date; label: string } | null {
  const lower = text.toLowerCase();
  const istNow = new Date(now.getTime() + 5.5 * 3600 * 1000);
  const baseY = istNow.getUTCFullYear();
  const baseM = istNow.getUTCMonth();
  const baseD = istNow.getUTCDate();
  const baseW = istNow.getUTCDay();

  const makeDayRange = (offsetDays: number, label: string) => {
    const startUtc = Date.UTC(baseY, baseM, baseD + offsetDays, 0, 0, 0) - 5.5 * 3600 * 1000;
    const endUtc = Date.UTC(baseY, baseM, baseD + offsetDays, 23, 59, 59) - 5.5 * 3600 * 1000;
    return { from: new Date(startUtc), to: new Date(endUtc), label };
  };

  if (/\b(day after tomorrow|naadiddu|parso)\b/.test(lower) || /ನಾಡಿದ್ದು|परसों/.test(text)) {
    return makeDayRange(2, "day after tomorrow");
  }
  if (/\b(tomorrow|nale|naale|kal)\b/.test(lower) || /ನಾಳೆ|कल/.test(text)) {
    return makeDayRange(1, "tomorrow");
  }
  if (/\b(today|ivattu|aaj|earliest|asap)\b/.test(lower) || /ಇವತ್ತು|आज/.test(text)) {
    return makeDayRange(0, "today");
  }
  if (/\b(weekend|saturday|sunday)\b/.test(lower)) {
    const targetDay = lower.includes("sunday") ? 0 : 6;
    const diff = (targetDay - baseW + 7) % 7 || 7;
    return makeDayRange(diff, targetDay === 0 ? "Sunday" : "Saturday");
  }

  const weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  for (let i = 0; i < weekdays.length; i++) {
    if (lower.includes(weekdays[i])) {
      const diff = (i - baseW + 7) % 7 || 7;
      return makeDayRange(diff, weekdays[i]);
    }
  }

  // DD/MM or "Dec 15" or "15th"
  const slashMatch = lower.match(/\b(\d{1,2})\/(\d{1,2})\b/);
  if (slashMatch) {
    const d = Number(slashMatch[1]);
    const m = Number(slashMatch[2]) - 1;
    if (d >= 1 && d <= 31 && m >= 0 && m <= 11) {
      const startUtc = Date.UTC(baseY, m, d, 0, 0, 0) - 5.5 * 3600 * 1000;
      const endUtc = Date.UTC(baseY, m, d, 23, 59, 59) - 5.5 * 3600 * 1000;
      return { from: new Date(startUtc), to: new Date(endUtc), label: `${d}/${m + 1}` };
    }
  }

  void timezone;
  return null;
}

export function parseTimeWindow(text: string): PreferredWindow | undefined {
  const lower = text.toLowerCase();
  if (/\b(after office|after work|after 6)\b/.test(lower)) return "after_office";
  if (/\b(morning|am|beligge|subah)\b/.test(lower) || /ಬೆಳಿಗ್ಗೆ|सुबह/.test(text)) return "morning";
  if (/\b(afternoon|madhyahna|dopahar)\b/.test(lower) || /ಮಧ್ಯಾಹ್ನ|दोपहर/.test(text)) return "afternoon";
  if (/\b(evening|sanje|shaam|sham)\b/.test(lower) || /ಸಂಜೆ|शाम/.test(text)) return "evening";
  if (/\b(earliest|first available|soonest)\b/.test(lower)) return "earliest";

  const timeMatch = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
  if (timeMatch) {
    let h = Number(timeMatch[1]);
    const m = Number(timeMatch[2] ?? "0");
    const mer = timeMatch[3];
    if (mer === "pm" && h < 12) h += 12;
    if (mer === "am" && h === 12) h = 0;
    return { exactHour: h, exactMinute: m };
  }
  const milMatch = lower.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (milMatch) {
    return { exactHour: Number(milMatch[1]), exactMinute: Number(milMatch[2]) };
  }
  return undefined;
}

export function detectIntent(
  text: string,
  orgType: BusinessType,
  handoffKeywords: string[],
  faqsList: BrainFaq[]
): { intent: IntentType; confidence: number; matchedFaq?: BrainFaq } {
  const lower = text.toLowerCase().trim();

  // Emergency (clinic highest priority)
  if (
    orgType === "clinic" &&
    /(severe bleeding|heavy bleeding|accident|can't breathe|cannot breathe|unconscious|chest pain|emergency|ರಕ್ತಸ್ರಾವ|ತುರ್ತು|इमरजेंसी|खून बह)/.test(
      lower
    )
  ) {
    return { intent: "emergency", confidence: 0.99 };
  }

  // Complaint
  if (/(very bad|terrible|worst|rude|refund|cheated|complaint|ದೂರು|शिकायत|रिफंड)/.test(lower)) {
    return { intent: "complaint", confidence: 0.95 };
  }

  // Explicit human handoff
  const kwHit = handoffKeywords.some((kw) => kw && lower.includes(kw.toLowerCase()));
  if (
    kwHit ||
    /(talk to (a )?(person|human|staff|someone)|call me|real person|ಮನುಷ್ಯರ|ಸಿಬ್ಬಂದಿ|इंसान से बात|स्टाफ से बात)/.test(
      lower
    )
  ) {
    return { intent: "human", confidence: 0.96 };
  }

  // Cancel
  if (/(cancel|ರದ್ದು|कैंसिल|रद्द)/.test(lower)) {
    return { intent: "cancel", confidence: 0.94 };
  }

  // Reschedule
  if (/(reschedule|move my|change (my )?(time|slot|appointment)|ಬದಲಾಯಿಸ|बदलना|समय बदल)/.test(lower)) {
    return { intent: "reschedule", confidence: 0.94 };
  }

  // Book
  if (
    /(book|appointment|slot|schedule|visit|cleaning|haircut|facial|trial|yoga|consultation|ಬುಕ್|ಅಪಾಯಿಂಟ್|ಬೇಕ|अपॉइंटमेंट|बुक|चाहिए)/.test(
      lower
    )
  ) {
    return { intent: "book", confidence: 0.91 };
  }

  // Price
  if (/(price|cost|how much|fee|charges|rate|ದರ|ಎಷ್ಟು|कितना|दाम|फीस)/.test(lower)) {
    return { intent: "price", confidence: 0.92 };
  }

  // Hours
  if (/(open|timing|hours|sunday|close|ಸಮಯ|ಓಪನ್|ಭಾನುವಾರ|खुला|टाइमिंग|संडे)/.test(lower)) {
    return { intent: "hours", confidence: 0.9 };
  }

  // Location
  if (/(where|address|location|directions|maps|ವಿಳಾಸ|ಎಲ್ಲಿದೆ|पता|कहां)/.test(lower)) {
    return { intent: "location", confidence: 0.9 };
  }

  // FAQ match
  for (const f of faqsList) {
    if (f.keywords.some((k) => k && lower.includes(k.toLowerCase()))) {
      return { intent: "faq", confidence: 0.88, matchedFaq: f };
    }
  }

  // Greeting
  if (/^(hi|hello|hey|namaste|namaskara|good morning|good evening|ನಮಸ್ಕಾರ|नमस्ते)\b/.test(lower)) {
    return { intent: "greeting", confidence: 0.95 };
  }

  // Thanks / Bye
  if (/(thank|thanks|bye|ok great|ಧನ್ಯವಾದ|धन्यवाद|शुक्रिया)/.test(lower)) {
    return { intent: "thanks", confidence: 0.9 };
  }

  return { intent: "unknown", confidence: 0.35 };
}

// ---------------------------------------------------------------------------
// Deterministic RuleBrain
// ---------------------------------------------------------------------------

export class RuleBrain implements ReceptionistBrain {
  async respond(ctx: BrainContext): Promise<BrainResult> {
    const lang: LanguageCode =
      ctx.forcedLanguage ?? detectLanguage(ctx.messageBody, ctx.currentLanguage);
    const t = RECEPTIONIST_I18N[lang];
    const state: AiState = { ...(ctx.aiState ?? { step: "idle" }) };
    const text = ctx.messageBody.trim();
    const lower = text.toLowerCase();

    const matchedSvc = matchService(text, ctx.services);
    const parsedDate = parseDateExpression(text, ctx.now, ctx.org.timezone);
    const parsedWindow = parseTimeWindow(text);
    const parsedPhone = normalizeIndianPhone(text);
    const matchedStaff = ctx.staffList.find((s) =>
      lower.includes(s.fullName.toLowerCase().replace(/^dr\.\s*|^coach\s*/i, ""))
    );

    const { intent, confidence, matchedFaq } = detectIntent(
      text,
      ctx.org.type,
      ctx.settings.handoffKeywords,
      ctx.faqs
    );

    const entities: Record<string, unknown> = {
      service: matchedSvc?.name ?? null,
      date: parsedDate?.label ?? null,
      window: parsedWindow ?? null,
      phone: parsedPhone ?? null,
      staff: matchedStaff?.fullName ?? null,
    };

    const isOpenNow = isOrgOpenAt(
      ctx.now,
      ctx.org.timezone,
      ctx.businessHours,
      ctx.holidays
    );
    const afterHoursPrefix =
      !isOpenNow && state.step === "idle" ? `${ctx.settings.afterHoursMessage}\n\n` : "";

    // 1. Always-interrupt high-priority intents
    if (intent === "emergency") {
      return {
        reply: t.emergencyClinicReply,
        language: lang,
        intent,
        confidence,
        entities,
        newAiState: { step: "handoff" },
        actions: [],
        quickReplies: [],
        handoff: { reason: "Medical emergency reported", priority: "high" },
      };
    }

    if (intent === "complaint") {
      return {
        reply: t.complaintReply(ctx.org.name),
        language: lang,
        intent,
        confidence,
        entities,
        newAiState: { step: "handoff" },
        actions: [],
        quickReplies: [],
        handoff: { reason: "Customer complaint escalated", priority: "high" },
      };
    }

    if (intent === "human") {
      return {
        reply: t.handoffReply(ctx.org.name, ctx.org.phone),
        language: lang,
        intent,
        confidence,
        entities,
        newAiState: { step: "handoff" },
        actions: [],
        quickReplies: [],
        handoff: { reason: "Customer requested human staff", priority: "normal" },
      };
    }

    // 2. Side-questions answered WITHOUT losing active booking state
    const isSideQuestion =
      intent === "price" || intent === "hours" || intent === "location" || intent === "faq";
    if (isSideQuestion && !["collecting_name", "collecting_phone"].includes(state.step)) {
      if (intent === "price") {
        const list = matchedSvc
          ? `${matchedSvc.name}: ${formatInr(matchedSvc.priceInr)} (${matchedSvc.durationMinutes} min)`
          : ctx.services
              .slice(0, 6)
              .map((s) => `• ${s.name} — ${formatInr(s.priceInr)} (${s.durationMinutes} min)`)
              .join("\n");
        return {
          reply: `${list}\n\nWould you like to book one of these?`,
          language: lang,
          intent,
          confidence,
          entities,
          newAiState: state,
          actions: [],
          quickReplies: matchedSvc
            ? [`Book ${matchedSvc.name}`, "Timings"]
            : ctx.services.slice(0, 3).map((s) => `Book ${s.name}`),
        };
      }
      if (intent === "hours") {
        const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const lines = ctx.businessHours
          .slice()
          .sort((a, b) => a.weekday - b.weekday)
          .map((h) =>
            h.isClosed
              ? `${days[h.weekday]}: Closed`
              : `${days[h.weekday]}: ${h.opensAt}–${h.closesAt}${
                  h.breakStartsAt ? ` (break ${h.breakStartsAt}–${h.breakEndsAt})` : ""
                }`
          )
          .join("\n");
        const nextHol = ctx.holidays[0]
          ? `\nUpcoming holiday: ${ctx.holidays[0].label} (${ctx.holidays[0].date})`
          : "";
        return {
          reply: `${ctx.org.name} timings:\n${lines}${nextHol}`,
          language: lang,
          intent,
          confidence,
          entities,
          newAiState: state,
          actions: [],
          quickReplies: ["Book appointment", "Location"],
        };
      }
      if (intent === "location") {
        return {
          reply: t.locationReply(ctx.org.name, ctx.org.address, ctx.org.mapsUrl),
          language: lang,
          intent,
          confidence,
          entities,
          newAiState: state,
          actions: [],
          quickReplies: ["Book appointment", "Timings"],
        };
      }
      if (intent === "faq" && matchedFaq) {
        const ans =
          lang === "kn"
            ? matchedFaq.answerKn
            : lang === "hi"
            ? matchedFaq.answerHi
            : matchedFaq.answerEn;
        return {
          reply: ans,
          language: lang,
          intent,
          confidence,
          entities,
          newAiState: state,
          actions: [],
          quickReplies: ["Book appointment", "Prices"],
        };
      }
    }

    // 3. Active State Machine Transitions
    // Helper to search slots for a chosen service + date/window
    const proposeSlots = (svc: BrainService, dateRange: { from: Date; to: Date } | null, win?: PreferredWindow): BrainResult => {
      const from = dateRange?.from ?? ctx.now;
      const to =
        dateRange?.to ??
        new Date(ctx.now.getTime() + 7 * 24 * 60 * 60 * 1000);

      let found: FoundSlot[] = findSlots({
        timezone: ctx.org.timezone,
        now: ctx.now,
        serviceId: svc.id,
        durationMinutes: svc.durationMinutes,
        bufferMinutes: svc.bufferMinutes,
        staffId: state.staffId ?? matchedStaff?.id ?? null,
        from,
        to,
        minLeadMinutes: ctx.settings.minLeadMinutes,
        maxDaysAhead: ctx.settings.maxDaysAhead,
        businessHours: ctx.businessHours,
        holidays: ctx.holidays,
        staffList: ctx.staffList,
        existingAppointments: ctx.existingAppointments,
        preferredWindow: win,
        limit: 3,
      });

      // If chosen day had no slots, search the next 7 days as nearest alternatives
      let usedFallback = false;
      if (found.length === 0) {
        usedFallback = true;
        found = findSlots({
          timezone: ctx.org.timezone,
          now: ctx.now,
          serviceId: svc.id,
          durationMinutes: svc.durationMinutes,
          bufferMinutes: svc.bufferMinutes,
          staffId: state.staffId ?? matchedStaff?.id ?? null,
          from: ctx.now,
          to: new Date(ctx.now.getTime() + 10 * 24 * 60 * 60 * 1000),
          minLeadMinutes: ctx.settings.minLeadMinutes,
          maxDaysAhead: ctx.settings.maxDaysAhead,
          businessHours: ctx.businessHours,
          holidays: ctx.holidays,
          staffList: ctx.staffList,
          existingAppointments: ctx.existingAppointments,
          preferredWindow: win,
          limit: 3,
        });
      }

      if (found.length === 0) {
        return {
          reply: t.noSlots,
          language: lang,
          intent: "book",
          confidence: 0.9,
          entities,
          newAiState: { ...state, step: "collecting_date", serviceId: svc.id },
          actions: [],
          quickReplies: ["Talk to staff"],
        };
      }

      const offered = found.map((s) => ({
        startsAt: s.startsAt.toISOString(),
        endsAt: s.endsAt.toISOString(),
        staffId: s.staffId,
        staffName: s.staffName,
      }));
      const labels = offered.map(
        (s, idx) => `${idx + 1}. ${formatOrgDateTime(s.startsAt, ctx.org.timezone)} (${s.staffName})`
      );
      const anyMatched = found.some((f) => f.matchesPreferredWindow) && !usedFallback;
      const body = anyMatched
        ? t.slotsAvailable(svc.name, labels.join("\n"))
        : t.slotsFallback(svc.name, labels.join("\n"));

      return {
        reply: `${afterHoursPrefix}${body}`,
        language: lang,
        intent: "book",
        confidence: 0.93,
        entities,
        newAiState: {
          ...state,
          step: state.mode === "reschedule" ? "reschedule_slot" : "choosing_slot",
          serviceId: svc.id,
          offeredSlots: offered,
          unknownStreak: 0,
        },
        actions: [],
        quickReplies: offered.map((s) => formatOrgDateTime(s.startsAt, ctx.org.timezone)),
      };
    };

    // Choosing a slot
    if (
      (state.step === "choosing_slot" || state.step === "reschedule_slot") &&
      state.offeredSlots &&
      state.offeredSlots.length > 0
    ) {
      let picked = state.offeredSlots.find((s) =>
        lower.includes(formatOrgDateTime(s.startsAt, ctx.org.timezone).toLowerCase())
      );
      if (!picked) {
        if (/^(1|first|option 1)\b/.test(lower)) picked = state.offeredSlots[0];
        else if (/^(2|second|option 2)\b/.test(lower)) picked = state.offeredSlots[1];
        else if (/^(3|third|option 3)\b/.test(lower)) picked = state.offeredSlots[2];
        else {
          // Match by hour/minute substring e.g. "5:15"
          picked = state.offeredSlots.find((s) => {
            const label = formatOrgDateTime(s.startsAt, ctx.org.timezone).toLowerCase();
            const timePart = label.split(",")[1]?.trim() ?? "";
            return timePart && lower.includes(timePart.split(" ")[0]);
          });
        }
      }

      if (picked) {
        if (state.step === "reschedule_slot" && state.targetAppointmentId) {
          const svc = ctx.services.find((s) => s.id === state.serviceId);
          return {
            reply: t.rescheduledSuccess(
              svc?.name ?? "appointment",
              formatOrgDateTime(picked.startsAt, ctx.org.timezone)
            ),
            language: lang,
            intent: "reschedule",
            confidence: 0.96,
            entities,
            newAiState: { step: "done" },
            actions: [
              {
                type: "reschedule",
                appointmentId: state.targetAppointmentId,
                startsAt: picked.startsAt,
                staffId: picked.staffId,
              },
            ],
            quickReplies: [],
          };
        }

        const nextState: AiState = { ...state, selectedSlot: picked };
        const knownName = state.customerName ?? ctx.knownCustomer?.fullName;
        const knownPhone = state.customerPhone ?? ctx.knownCustomer?.phone;
        if (!knownName) {
          return {
            reply: t.askName,
            language: lang,
            intent: "book",
            confidence: 0.95,
            entities,
            newAiState: { ...nextState, step: "collecting_name" },
            actions: [],
            quickReplies: [],
          };
        }
        if (!knownPhone) {
          return {
            reply: t.askPhone(knownName),
            language: lang,
            intent: "book",
            confidence: 0.95,
            entities,
            newAiState: { ...nextState, customerName: knownName, step: "collecting_phone" },
            actions: [],
            quickReplies: [],
          };
        }
        const svc = ctx.services.find((s) => s.id === state.serviceId)!;
        return {
          reply: t.confirmBooking(
            svc.name,
            picked.staffName,
            formatOrgDateTime(picked.startsAt, ctx.org.timezone),
            formatInr(svc.priceInr)
          ),
          language: lang,
          intent: "book",
          confidence: 0.96,
          entities,
          newAiState: {
            ...nextState,
            customerName: knownName,
            customerPhone: knownPhone,
            step: "confirming",
          },
          actions: [],
          quickReplies: [...t.confirmButtons],
        };
      }
    }

    // Collecting name
    if (state.step === "collecting_name") {
      const cleaned = text.replace(/^(my name is|i am|this is|name is)\s+/i, "").trim();
      if (cleaned.length < 2 || /\d{5,}/.test(cleaned)) {
        return {
          reply: t.invalidName,
          language: lang,
          intent: "book",
          confidence: 0.85,
          entities,
          newAiState: state,
          actions: [],
          quickReplies: [],
        };
      }
      const titleName = cleaned
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(" ");
      return {
        reply: t.askPhone(titleName),
        language: lang,
        intent: "book",
        confidence: 0.95,
        entities: { ...entities, name: titleName },
        newAiState: { ...state, customerName: titleName, step: "collecting_phone" },
        actions: [],
        quickReplies: [],
      };
    }

    // Collecting phone
    if (state.step === "collecting_phone") {
      if (!parsedPhone) {
        return {
          reply: t.invalidPhone,
          language: lang,
          intent: "book",
          confidence: 0.85,
          entities,
          newAiState: state,
          actions: [],
          quickReplies: [],
        };
      }
      const svc = ctx.services.find((s) => s.id === state.serviceId) ?? ctx.services[0];
      const slot = state.selectedSlot!;
      return {
        reply: t.confirmBooking(
          svc.name,
          slot.staffName,
          formatOrgDateTime(slot.startsAt, ctx.org.timezone),
          formatInr(svc.priceInr)
        ),
        language: lang,
        intent: "book",
        confidence: 0.96,
        entities,
        newAiState: { ...state, customerPhone: parsedPhone, step: "confirming" },
        actions: [],
        quickReplies: [...t.confirmButtons],
      };
    }

    // Confirming booking
    if (state.step === "confirming" && state.selectedSlot && state.serviceId) {
      if (/(confirm|yes|ok|sure|book it|ದೃಢೀಕರಿಸಿ|ಹೌದು|कन्फर्म|हां)/.test(lower)) {
        const svc = ctx.services.find((s) => s.id === state.serviceId) ?? ctx.services[0];
        const when = formatOrgDateTime(state.selectedSlot.startsAt, ctx.org.timezone);
        return {
          reply: t.bookedSuccess(svc.name, state.selectedSlot.staffName, when),
          language: lang,
          intent: "book",
          confidence: 0.98,
          entities,
          newAiState: { step: "done" },
          actions: [
            {
              type: "book",
              serviceId: svc.id,
              staffId: state.selectedSlot.staffId,
              startsAt: state.selectedSlot.startsAt,
              customerName: state.customerName ?? ctx.knownCustomer?.fullName ?? "Guest",
              customerPhone: state.customerPhone ?? ctx.knownCustomer?.phone ?? "+919000009999",
              afterHours: !isOpenNow,
            },
          ],
          quickReplies: ["Timings", "Location"],
        };
      }
      if (/(change|no|other|different|ಬದಲಾಯಿಸಿ|बदलें)/.test(lower)) {
        const svc = ctx.services.find((s) => s.id === state.serviceId) ?? ctx.services[0];
        return {
          reply: t.askDate(svc.name),
          language: lang,
          intent: "book",
          confidence: 0.9,
          entities,
          newAiState: { ...state, step: "collecting_date", selectedSlot: undefined },
          actions: [],
          quickReplies: ["Tomorrow morning", "Tomorrow evening"],
        };
      }
    }

    // Cancel confirmation
    if (state.step === "cancel_confirm" && state.targetAppointmentId) {
      if (/(yes|confirm|cancel|ಹೌದು|ರದ್ದು|हां|कैंसिल)/.test(lower)) {
        return {
          reply: t.cancelledSuccess(ctx.upcomingCustomerAppointment?.serviceName ?? "appointment"),
          language: lang,
          intent: "cancel",
          confidence: 0.96,
          entities,
          newAiState: { step: "done" },
          actions: [
            {
              type: "cancel",
              appointmentId: state.targetAppointmentId,
              reason: "Cancelled by customer via chat",
            },
          ],
          quickReplies: ["Book appointment"],
        };
      }
    }

    // Reschedule / Cancel phone lookup
    if (state.step === "reschedule_phone" || state.step === "cancel_phone") {
      if (parsedPhone) {
        return {
          reply: t.noUpcomingFound,
          language: lang,
          intent: state.step === "cancel_phone" ? "cancel" : "reschedule",
          confidence: 0.9,
          entities,
          newAiState: { ...state, customerPhone: parsedPhone, step: "idle" },
          actions: [{ type: "lookup_phone", phone: parsedPhone }],
          quickReplies: ["Book appointment"],
        };
      }
    }

    // Collecting service or date in progress
    if (state.step === "collecting_service" && matchedSvc) {
      if (parsedDate || parsedWindow) {
        return proposeSlots(matchedSvc, parsedDate, parsedWindow);
      }
      return {
        reply: t.askDate(matchedSvc.name),
        language: lang,
        intent: "book",
        confidence: 0.92,
        entities,
        newAiState: { ...state, step: "collecting_date", serviceId: matchedSvc.id },
        actions: [],
        quickReplies: ["Tomorrow morning", "Tomorrow evening", "Earliest"],
      };
    }

    if (state.step === "collecting_date" && state.serviceId) {
      const svc = ctx.services.find((s) => s.id === state.serviceId) ?? ctx.services[0];
      if (parsedDate || parsedWindow) {
        return proposeSlots(svc, parsedDate, parsedWindow);
      }
    }

    // 4. Fresh intents from idle/done
    if (intent === "greeting") {
      const greeting =
        lang === "kn"
          ? ctx.settings.greetingKn
          : lang === "hi"
          ? ctx.settings.greetingHi
          : ctx.settings.greetingEn;
      return {
        reply: `${afterHoursPrefix}${greeting}`,
        language: lang,
        intent,
        confidence,
        entities,
        newAiState: { step: "idle" },
        actions: [],
        quickReplies: t.quickRepliesDefault,
      };
    }

    if (intent === "reschedule") {
      if (ctx.upcomingCustomerAppointment) {
        const svc =
          ctx.services.find((s) => s.id === ctx.upcomingCustomerAppointment!.serviceId) ??
          ctx.services[0];
        state.mode = "reschedule";
        state.targetAppointmentId = ctx.upcomingCustomerAppointment.id;
        return proposeSlots(svc, parsedDate, parsedWindow);
      }
      return {
        reply: t.askPhoneToFind,
        language: lang,
        intent,
        confidence,
        entities,
        newAiState: { step: "reschedule_phone", mode: "reschedule" },
        actions: [],
        quickReplies: [],
      };
    }

    if (intent === "cancel") {
      if (ctx.upcomingCustomerAppointment) {
        const when = formatOrgDateTime(
          ctx.upcomingCustomerAppointment.startsAt,
          ctx.org.timezone
        );
        return {
          reply: t.confirmCancel(ctx.upcomingCustomerAppointment.serviceName, when),
          language: lang,
          intent,
          confidence,
          entities,
          newAiState: {
            step: "cancel_confirm",
            mode: "cancel",
            targetAppointmentId: ctx.upcomingCustomerAppointment.id,
          },
          actions: [],
          quickReplies: ["Yes, cancel", "Keep booking"],
        };
      }
      return {
        reply: t.askPhoneToFind,
        language: lang,
        intent,
        confidence,
        entities,
        newAiState: { step: "cancel_phone", mode: "cancel" },
        actions: [],
        quickReplies: [],
      };
    }

    if (intent === "book" || matchedSvc) {
      const svc = matchedSvc ?? null;
      if (!svc) {
        return {
          reply: `${afterHoursPrefix}${t.askService}`,
          language: lang,
          intent: "book",
          confidence: 0.9,
          entities,
          newAiState: {
            step: "collecting_service",
            mode: "book",
            targetDateIso: parsedDate?.from.toISOString(),
            preferredWindow: parsedWindow,
          },
          actions: [],
          quickReplies: ctx.services
            .filter((s) => s.isBookableOnline)
            .slice(0, 4)
            .map((s) => s.name),
        };
      }
      if (parsedDate || parsedWindow) {
        return proposeSlots(svc, parsedDate, parsedWindow);
      }
      return {
        reply: `${afterHoursPrefix}${t.askDate(svc.name)}`,
        language: lang,
        intent: "book",
        confidence: 0.92,
        entities,
        newAiState: { step: "collecting_date", mode: "book", serviceId: svc.id },
        actions: [],
        quickReplies: ["Tomorrow morning", "Tomorrow evening", "Earliest"],
      };
    }

    if (intent === "thanks") {
      return {
        reply: t.thanksReply(ctx.org.name),
        language: lang,
        intent,
        confidence,
        entities,
        newAiState: { step: "done" },
        actions: [],
        quickReplies: [],
        resolveConversation: true,
      };
    }

    // Unknown handling: 1 clarifying question, then hand off after 2 unknowns in a row
    const streak = (state.unknownStreak ?? 0) + 1;
    if (streak >= 2) {
      return {
        reply: t.unknownHandoff(ctx.org.name, ctx.org.phone),
        language: lang,
        intent: "unknown",
        confidence: 0.3,
        entities,
        newAiState: { step: "handoff", unknownStreak: streak },
        actions: [],
        quickReplies: [],
        handoff: { reason: "Repeated unresolved customer queries", priority: "normal" },
      };
    }

    return {
      reply: t.unknownFirst,
      language: lang,
      intent: "unknown",
      confidence: 0.35,
      entities,
      newAiState: { ...state, unknownStreak: streak },
      actions: [],
      quickReplies: t.quickRepliesDefault,
    };
  }
}

export const defaultBrain: ReceptionistBrain = new RuleBrain();
