// Design and developed by https://www.mydesignnexus.in/
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { faker } from "@faker-js/faker";
import { eq, sql } from "drizzle-orm";
import { getDbSync } from "../../db";
import {
  appointmentEvents,
  appointments,
  auditLogs,
  businessHours,
  callTurns,
  calls,
  conversations,
  customers,
  faqs,
  holidays,
  jobRuns,
  memberships,
  messages,
  notifications,
  organizations,
  outboxMessages,
  receptionistSettings,
  reminderRules,
  reminders,
  services,
  staff,
  staffHours,
  staffServices,
  staffTimeOff,
  users,
} from "../../../drizzle/schema";
import {
  getDefaultFaqs,
  getDefaultHours,
  getDefaultReceptionistSettings,
  getDefaultReminderRules,
  getDefaultServices,
} from "./defaults";
import type { BusinessType, LanguageCode } from "../../../shared/swagata";

// Stable UUIDs for demo orgs & users so seed is 100% idempotent
export const DEMO_IDS = {
  orgs: {
    kaveri: "11111111-1111-4111-8111-111111111101",
    mallige: "11111111-1111-4111-8111-111111111102",
    ironline: "11111111-1111-4111-8111-111111111103",
  },
  users: {
    admin: "22222222-2222-4222-8222-222222222201",
    ownerKaveri: "22222222-2222-4222-8222-222222222202",
    managerKaveri: "22222222-2222-4222-8222-222222222203",
    deskKaveri: "22222222-2222-4222-8222-222222222204",
    ananyaKaveri: "22222222-2222-4222-8222-222222222205",
    ownerMallige: "22222222-2222-4222-8222-222222222206",
    deskMallige: "22222222-2222-4222-8222-222222222207",
    ownerIronline: "22222222-2222-4222-8222-222222222208",
  },
  staff: {
    ananya: "33333333-3333-4333-8333-333333333301",
  },
};

const KARNATAKA_FIRST_NAMES = [
  "Shreya", "Mohammed", "Lakshmi", "Rahul", "Pooja", "Vikram", "Ayesha", "Sunil",
  "Deepa", "Karthik", "Nandini", "Pradeep", "Divya", "Ramesh", "Sneha", "Farhan",
  "Megha", "Vinay", "Anusha", "Suresh", "Kavitha", "Nikhil", "Sahana", "Harish",
  "Roshni", "Manoj", "Vidya", "Arvind", "Chaitra", "Imran", "Keerthi", "Chetan",
  "Bhavana", "Naveen", "Pallavi", "Rakesh", "Sowmya", "Girish", "Swathi", "Sandeep",
  "Lavanya", "Yogesh", "Archana", "Pavan", "Sindhu", "Mahesh", "Tejaswini", "Abhishek",
];

const KARNATAKA_LAST_NAMES = [
  "Hegde", "Irfan", "Narayan", "Deshpande", "Gowda", "Patil", "Khan", "Kumar",
  "Kulkarni", "Rao", "Shetty", "Bhat", "Joshi", "Murthy", "Naik", "Reddy",
  "Kamath", "Prasad", "Shenoy", "Acharya", "Shastry", "Menon", "Nair", "Ahmed",
  "Prabhu", "Karanth", "Subramanya", "Nagaraj", "Srinivas", "Venkatesh",
];

const TAGS_BY_TYPE: Record<BusinessType, string[]> = {
  clinic: ["VIP", "Insurance", "Braces patient", "Regular", "Referral", "Senior citizen"],
  salon: ["VIP", "Bridal 2027", "Colour regular", "Referral", "Weekend client"],
  gym: ["Morning batch", "Evening batch", "PT client", "VIP", "Referral", "Trial"],
};

interface OrgSpec {
  id: string;
  name: string;
  slug: string;
  type: BusinessType;
  phone: string;
  email: string;
  address: string;
  city: string;
  postalCode: string;
  mapsUrl: string;
  ownerUserId: string;
  phoneOffset: number;
  staffList: Array<{
    id?: string;
    fullName: string;
    title: string;
    languages: string[];
  }>;
}

const ORG_SPECS: OrgSpec[] = [
  {
    id: DEMO_IDS.orgs.kaveri,
    name: "Kaveri Dental Studio",
    slug: "kaveri-dental",
    type: "clinic",
    phone: "+91 90000 01001",
    email: "hello@kaveri.demo",
    address: "2nd Floor, BM Road, Near Hemavathi Circle",
    city: "Hassan",
    postalCode: "573201",
    mapsUrl: "https://maps.google.com/?q=Hassan+Karnataka",
    ownerUserId: DEMO_IDS.users.ownerKaveri,
    phoneOffset: 1000,
    staffList: [
      { id: DEMO_IDS.staff.ananya, fullName: "Dr. Ananya Rao", title: "Dentist", languages: ["en", "kn"] },
      { fullName: "Dr. Imran Sheikh", title: "Orthodontist", languages: ["en", "hi"] },
      { fullName: "Dr. Meghana Gowda", title: "Dentist", languages: ["en", "kn"] },
      { fullName: "Lakshmi N", title: "Hygienist", languages: ["kn", "en"] },
    ],
  },
  {
    id: DEMO_IDS.orgs.mallige,
    name: "Mallige Hair and Skin Lounge",
    slug: "mallige-lounge",
    type: "salon",
    phone: "+91 90000 02001",
    email: "hello@mallige.demo",
    address: "11th Main, 4th Block, Jayanagar",
    city: "Bengaluru",
    postalCode: "560011",
    mapsUrl: "https://maps.google.com/?q=Jayanagar+Bengaluru",
    ownerUserId: DEMO_IDS.users.ownerMallige,
    phoneOffset: 3000,
    staffList: [
      { fullName: "Priya Shetty", title: "Senior stylist", languages: ["en", "kn"] },
      { fullName: "Arjun Rao", title: "Stylist", languages: ["en", "kn", "hi"] },
      { fullName: "Kavya M", title: "Skin therapist", languages: ["kn", "en"] },
      { fullName: "Neha Kulkarni", title: "Bridal artist", languages: ["en", "hi", "kn"] },
      { fullName: "Ravi Kumar", title: "Barber", languages: ["kn", "hi", "en"] },
    ],
  },
  {
    id: DEMO_IDS.orgs.ironline,
    name: "Ironline Fitness Hub",
    slug: "ironline-fitness",
    type: "gym",
    phone: "+91 90000 03001",
    email: "hello@ironline.demo",
    address: "Kalidasa Road, VV Mohalla",
    city: "Mysuru",
    postalCode: "570002",
    mapsUrl: "https://maps.google.com/?q=VV+Mohalla+Mysuru",
    ownerUserId: DEMO_IDS.users.ownerIronline,
    phoneOffset: 5000,
    staffList: [
      { fullName: "Coach Kiran Bhat", title: "Strength", languages: ["en", "kn"] },
      { fullName: "Coach Sana Ali", title: "Yoga and mobility", languages: ["en", "hi"] },
      { fullName: "Coach Darshan P", title: "Personal trainer", languages: ["kn", "en"] },
      { fullName: "Coach Rekha S", title: "Nutrition", languages: ["en", "kn", "hi"] },
    ],
  },
];

function istDateAt(dayOffset: number, hour: number, minute: number): Date {
  // Construct date in Asia/Kolkata (+05:30) relative to today
  const now = new Date();
  const istNow = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const y = istNow.getUTCFullYear();
  const m = istNow.getUTCMonth();
  const d = istNow.getUTCDate() + dayOffset;
  const utcMs = Date.UTC(y, m, d, hour, minute, 0, 0) - 5.5 * 60 * 60 * 1000;
  return new Date(utcMs);
}

async function batchInsert<T extends Record<string, unknown>>(
  table: Parameters<ReturnType<typeof getDbSync>["insert"]>[0],
  rows: T[],
  chunkSize = 150
) {
  if (rows.length === 0) return;
  const db = getDbSync();
  for (let i = 0; i < rows.length; i += chunkSize) {
    const slice = rows.slice(i, i + chunkSize);
    await db.insert(table).values(slice as never[]);
  }
}

async function clearOrgOperationalData(orgId: string) {
  const db = getDbSync();
  await db.delete(reminders).where(eq(reminders.orgId, orgId));
  await db.delete(reminderRules).where(eq(reminderRules.orgId, orgId));
  await db.delete(appointmentEvents).where(eq(appointmentEvents.orgId, orgId));
  await db.delete(appointments).where(eq(appointments.orgId, orgId));
  await db.delete(messages).where(eq(messages.orgId, orgId));
  await db.delete(conversations).where(eq(conversations.orgId, orgId));
  await db.delete(callTurns).where(eq(callTurns.orgId, orgId));
  await db.delete(calls).where(eq(calls.orgId, orgId));
  await db.delete(customers).where(eq(customers.orgId, orgId));
  await db.delete(faqs).where(eq(faqs.orgId, orgId));
  await db.delete(receptionistSettings).where(eq(receptionistSettings.orgId, orgId));
  await db.delete(holidays).where(eq(holidays.orgId, orgId));
  await db.delete(businessHours).where(eq(businessHours.orgId, orgId));
  await db.delete(staffServices).where(eq(staffServices.orgId, orgId));
  await db.delete(staffTimeOff).where(eq(staffTimeOff.orgId, orgId));
  await db.delete(staffHours).where(eq(staffHours.orgId, orgId));
  await db.delete(staff).where(eq(staff.orgId, orgId));
  await db.delete(services).where(eq(services.orgId, orgId));
  await db.delete(notifications).where(eq(notifications.orgId, orgId));
  await db.delete(auditLogs).where(eq(auditLogs.orgId, orgId));
  await db.delete(outboxMessages).where(eq(outboxMessages.orgId, orgId));
}

async function seedSingleOrgData(spec: OrgSpec, seedOffset: number) {
  faker.seed(42 + seedOffset * 100);
  const db = getDbSync();

  // 1. Business hours
  const hoursList = getDefaultHours(spec.type);
  await batchInsert(
    businessHours,
    hoursList.map((h) => ({
      id: crypto.randomUUID(),
      orgId: spec.id,
      ...h,
    }))
  );

  // 2. Holidays (1 upcoming holiday 18 days out)
  const holidayDate = istDateAt(18, 9, 0);
  const holidayStr = new Date(holidayDate.getTime() + 5.5 * 3600 * 1000)
    .toISOString()
    .slice(0, 10);
  await db.insert(holidays).values({
    id: crypto.randomUUID(),
    orgId: spec.id,
    date: holidayStr,
    label: "Regional festival holiday",
    isClosed: true,
    opensAt: null,
    closesAt: null,
  });

  // 3. Services
  const defaultServices = getDefaultServices(spec.type);
  const serviceRows = defaultServices.map((s, idx) => ({
    id: crypto.randomUUID(),
    orgId: spec.id,
    name: s.name,
    description: s.description,
    aliases: s.aliases,
    durationMinutes: s.durationMinutes,
    bufferMinutes: s.bufferMinutes,
    priceInr: s.priceInr,
    isBookableOnline: true,
    sortOrder: idx,
  }));
  await batchInsert(services, serviceRows);

  // 4. Staff, staff_hours, staff_services
  const staffRows = spec.staffList.map((st, idx) => ({
    id: st.id ?? crypto.randomUUID(),
    orgId: spec.id,
    fullName: st.fullName,
    title: st.title,
    languages: st.languages,
    isActive: true,
    sortOrder: idx,
  }));
  await batchInsert(staff, staffRows);

  const staffHourRows: Array<typeof staffHours.$inferInsert> = [];
  const staffServiceRows: Array<typeof staffServices.$inferInsert> = [];
  for (const st of staffRows) {
    for (const h of hoursList) {
      if (!h.isClosed && h.opensAt && h.closesAt) {
        staffHourRows.push({
          id: crypto.randomUUID(),
          orgId: spec.id,
          staffId: st.id,
          weekday: h.weekday,
          startsAt: h.opensAt,
          endsAt: h.closesAt,
        });
      }
    }
    for (const svc of serviceRows) {
      staffServiceRows.push({
        orgId: spec.id,
        staffId: st.id,
        serviceId: svc.id,
      });
    }
  }
  await batchInsert(staffHours, staffHourRows);
  await batchInsert(staffServices, staffServiceRows);

  // 5. Receptionist settings & 10 FAQs & 5 reminder rules
  await db
    .insert(receptionistSettings)
    .values(getDefaultReceptionistSettings(spec.id, spec.name, spec.type));

  const faqRows = getDefaultFaqs(spec.type, spec.name).map((f, idx) => ({
    id: crypto.randomUUID(),
    orgId: spec.id,
    ...f,
    isActive: true,
    sortOrder: idx,
  }));
  await batchInsert(faqs, faqRows);

  const ruleRows = getDefaultReminderRules(spec.id);
  await batchInsert(reminderRules, ruleRows);

  // 6. Customers (170 per org)
  const customerCount = 170;
  const customerRows: Array<typeof customers.$inferInsert> = [];
  const tagsPool = TAGS_BY_TYPE[spec.type];
  for (let i = 0; i < customerCount; i++) {
    const first = KARNATAKA_FIRST_NAMES[i % KARNATAKA_FIRST_NAMES.length];
    const last =
      KARNATAKA_LAST_NAMES[
        (i * 7 + seedOffset * 3) % KARNATAKA_LAST_NAMES.length
      ];
    const fullName = `${first} ${last}`;
    const numSuffix = String(spec.phoneOffset + i + 10).padStart(4, "0");
    const phone = `+91900000${numSuffix}`;
    const langRoll = i % 20;
    const preferredLanguage: LanguageCode =
      langRoll < 11 ? "en" : langRoll < 17 ? "kn" : "hi";
    const consent = i % 7 !== 0; // ~85% consent
    const tagCount = i % 3 === 0 ? 2 : i % 2 === 0 ? 1 : 0;
    const tags = Array.from(
      new Set(
        Array.from({ length: tagCount }, (_, t) => tagsPool[(i + t) % tagsPool.length])
      )
    );
    const srcRoll = i % 4;
    const source = (["chat", "call", "walk_in", "manual"] as const)[srcRoll];

    customerRows.push({
      id: crypto.randomUUID(),
      orgId: spec.id,
      fullName,
      phone,
      email: `${first.toLowerCase()}.${last.toLowerCase()}${i}@customer.demo`,
      preferredLanguage,
      notes: i % 5 === 0 ? "Prefers evening slots after 5 pm." : null,
      tags,
      reminderConsent: consent,
      source,
      firstSeenAt: istDateAt(-(10 + (i % 85)), 11, 0),
      lastVisitAt: i % 3 === 0 ? istDateAt(-(1 + (i % 25)), 15, 0) : null,
      visitCount: (i % 6) + 1,
      noShowCount: i % 13 === 0 ? 1 : 0,
    });
  }
  await batchInsert(customers, customerRows);

  // 7. Appointments: last 90 days + next 30 days, ZERO overlaps per staff
  const apptRows: Array<typeof appointments.$inferInsert> = [];
  const apptEventRows: Array<typeof appointmentEvents.$inferInsert> = [];
  const reminderRows: Array<typeof reminders.$inferInsert> = [];
  const outboxRows: Array<typeof outboxMessages.$inferInsert> = [];

  const rule24h = ruleRows.find((r) => r.offsetMinutes === 1440) ?? ruleRows[0];
  const rule2h = ruleRows.find((r) => r.offsetMinutes === 120) ?? ruleRows[0];

  // Track occupied intervals per staff to guarantee 0 overlaps
  const staffBusy = new Map<string, Array<{ start: number; end: number }>>();
  for (const st of staffRows) staffBusy.set(st.id, []);

  let apptCounter = 0;
  for (let dayOffset = -88; dayOffset <= 28; dayOffset++) {
    const sampleDate = istDateAt(dayOffset, 12, 0);
    const istWeekday = new Date(sampleDate.getTime() + 5.5 * 3600 * 1000).getUTCDay();
    const bh = hoursList.find((h) => h.weekday === istWeekday);
    if (!bh || bh.isClosed || !bh.opensAt || !bh.closesAt) continue;

    const openH = Number(bh.opensAt.split(":")[0]);
    const closeH = Number(bh.closesAt.split(":")[0]);
    const dailyTarget = dayOffset === 0 ? 10 : Math.abs(dayOffset) <= 7 ? 8 : 6;

    for (let slotIdx = 0; slotIdx < dailyTarget; slotIdx++) {
      const st = staffRows[(slotIdx + Math.abs(dayOffset)) % staffRows.length];
      const svc = serviceRows[(apptCounter + slotIdx) % serviceRows.length];
      const cust = customerRows[(apptCounter * 3 + slotIdx) % customerRows.length];

      // Pick a clean hour avoiding clinic lunch 13:30-14:30
      const span = Math.max(2, closeH - openH - 1);
      let hour = openH + ((slotIdx * 2 + (Math.abs(dayOffset) % 2)) % span);
      if (spec.type === "clinic" && hour === 13) hour = 15;
      const minute = (slotIdx % 2) * 30;
      const startsAt = istDateAt(dayOffset, hour, minute);
      const endsAt = new Date(startsAt.getTime() + svc.durationMinutes * 60 * 1000);
      const bufferedEnd = endsAt.getTime() + svc.bufferMinutes * 60 * 1000;

      // Verify zero overlap for this staff member
      const busyList = staffBusy.get(st.id)!;
      const overlaps = busyList.some(
        (b) => startsAt.getTime() < b.end && bufferedEnd > b.start
      );
      if (overlaps) continue;
      busyList.push({ start: startsAt.getTime(), end: bufferedEnd });

      const isPast = dayOffset < 0;
      let status: "booked" | "confirmed" | "checked_in" | "completed" | "cancelled" | "no_show";
      if (isPast) {
        const r = apptCounter % 25;
        status = r < 20 ? "completed" : r < 23 ? "cancelled" : "no_show";
      } else if (dayOffset === 0) {
        status = slotIdx < 2 ? "completed" : slotIdx < 4 ? "checked_in" : slotIdx < 7 ? "confirmed" : "booked";
      } else {
        status = slotIdx % 2 === 0 ? "confirmed" : "booked";
      }

      const aiRoll = apptCounter % 20;
      const source = aiRoll < 5 ? "ai_chat" : aiRoll < 7 ? "ai_call" : aiRoll < 18 ? "staff" : "online";
      const isAi = source === "ai_chat" || source === "ai_call";
      const afterHours = isAi && apptCounter % 5 < 2; // ~40% of AI bookings after hours

      const apptId = crypto.randomUUID();
      apptRows.push({
        id: apptId,
        orgId: spec.id,
        customerId: cust.id,
        serviceId: svc.id,
        staffId: st.id,
        startsAt,
        endsAt,
        status,
        source,
        afterHours,
        bookedByUserId: isAi ? null : spec.ownerUserId,
        priceInrSnapshot: svc.priceInr,
        notes: slotIdx % 4 === 0 ? "Requested quick confirmation on WhatsApp." : null,
        cancelReason: status === "cancelled" ? "Customer requested reschedule" : null,
      });

      if (Math.abs(dayOffset) <= 14) {
        apptEventRows.push({
          id: crypto.randomUUID(),
          orgId: spec.id,
          appointmentId: apptId,
          type: "created",
          fromValue: null,
          toValue: `${svc.name} (${status})`,
          actorType: isAi ? "ai" : "user",
          actorUserId: isAi ? null : spec.ownerUserId,
          createdAt: new Date(startsAt.getTime() - 24 * 3600 * 1000),
        });
      }

      // Schedule reminders for upcoming & recent appointments
      if (dayOffset >= -5 && dayOffset <= 14 && status !== "cancelled") {
        const sched24 = new Date(startsAt.getTime() - 24 * 3600 * 1000);
        const alreadyPast = sched24.getTime() < Date.now();
        const remStatus = !cust.reminderConsent
          ? "skipped"
          : alreadyPast
          ? "sent"
          : "scheduled";
        const body = `Hi ${cust.fullName.split(" ")[0]}, reminder for your ${svc.name} with ${st.fullName} at ${spec.name}.`;
        reminderRows.push({
          id: crypto.randomUUID(),
          orgId: spec.id,
          ruleId: rule24h.id,
          appointmentId: apptId,
          customerId: cust.id,
          channel: "whatsapp",
          scheduledFor: sched24,
          sentAt: remStatus === "sent" ? sched24 : null,
          status: remStatus,
          skipReason: !cust.reminderConsent ? "no_consent" : null,
          renderedBody: body,
        });

        if (dayOffset >= 0 && dayOffset <= 7) {
          const sched2 = new Date(startsAt.getTime() - 2 * 3600 * 1000);
          reminderRows.push({
            id: crypto.randomUUID(),
            orgId: spec.id,
            ruleId: rule2h.id,
            appointmentId: apptId,
            customerId: cust.id,
            channel: "sms",
            scheduledFor: sched2,
            sentAt: null,
            status: cust.reminderConsent ? "scheduled" : "skipped",
            skipReason: cust.reminderConsent ? null : "no_consent",
            renderedBody: `Reminder: ${svc.name} with ${st.fullName} at ${spec.name} today.`,
          });
        }
      }

      apptCounter++;
    }
  }

  await batchInsert(appointments, apptRows);
  await batchInsert(appointmentEvents, apptEventRows);
  await batchInsert(reminders, reminderRows);

  // 8. Conversations (250 per org: ~12 open, 5 needs_human, rest resolved; en/kn/hi)
  const convRows: Array<typeof conversations.$inferInsert> = [];
  const msgRows: Array<typeof messages.$inferInsert> = [];
  const sampleScripts: Record<LanguageCode, Array<{ cust: string; ai: string }>> = {
    en: [
      {
        cust: `Hi, I'd like to book ${serviceRows[1]?.name ?? "an appointment"} tomorrow evening.`,
        ai: `Namaste! I have 3 slots tomorrow evening: 4:30 pm, 5:15 pm, and 6:00 pm. Which works best for you?`,
      },
      {
        cust: "5:15 pm works well. Please confirm.",
        ai: "Confirmed! Your booking is set for 5:15 pm tomorrow. We've sent a confirmation on WhatsApp.",
      },
    ],
    kn: [
      {
        cust: `ನಮಸ್ಕಾರ, ನಾಳೆ ಸಂಜೆ ${serviceRows[1]?.name ?? "ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್"} ಬೇಕು.`,
        ai: "ನಮಸ್ಕಾರ! ನಾಳೆ ಸಂಜೆ 4:30, 5:15 ಮತ್ತು 6:00 ಕ್ಕೆ ಸಮಯ ಲಭ್ಯವಿದೆ. ಯಾವುದು ಅನುಕೂಲ?",
      },
      {
        cust: "5:15 ಕ್ಕೆ ಬುಕ್ ಮಾಡಿ.",
        ai: "ದೃಢೀಕರಿಸಲಾಗಿದೆ! ನಾಳೆ ಸಂಜೆ 5:15 ಕ್ಕೆ ನಿಮ್ಮ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಆಗಿದೆ.",
      },
    ],
    hi: [
      {
        cust: `नमस्ते, मुझे कल शाम को ${serviceRows[1]?.name ?? "अपॉइंटमेंट"} चाहिए।`,
        ai: "नमस्ते! कल शाम 4:30, 5:15 और 6:00 बजे स्लॉट उपलब्ध हैं। कौन सा समय ठीक रहेगा?",
      },
      {
        cust: "5:15 बजे कन्फर्म कर दीजिए।",
        ai: "कन्फर्म हो गया! कल शाम 5:15 बजे आपकी बुकिंग पक्की है।",
      },
    ],
  };

  for (let i = 0; i < 250; i++) {
    const cust = customerRows[i % customerRows.length];
    const channel = i % 10 < 5 ? "whatsapp" : i % 10 < 9 ? "web_chat" : "instagram";
    const lang: LanguageCode = i % 20 < 15 ? "en" : i % 20 < 18 ? "kn" : "hi";
    const status =
      i < 5 ? "needs_human" : i < 17 ? "open" : "resolved";
    const priority = i < 2 ? "high" : "normal";
    const handledBy = status === "needs_human" ? "mixed" : i % 5 === 0 ? "human" : "ai";
    const outcome =
      status === "needs_human"
        ? "handed_off"
        : i % 3 === 0
        ? "booked"
        : i % 5 === 0
        ? "rescheduled"
        : "answered";

    const dayBack = i < 17 ? 0 : Math.floor((i - 17) / 3);
    const lastAt = istDateAt(-dayBack, 10 + (i % 9), (i * 7) % 60);
    const convId = crypto.randomUUID();

    const script = sampleScripts[lang];
    const lastPreview =
      status === "needs_human"
        ? i === 0
          ? "I need to speak with someone at the front desk about my bill."
          : "Can a staff member call me back regarding an urgent slot?"
        : script[1].ai;

    convRows.push({
      id: convId,
      orgId: spec.id,
      customerId: cust.id,
      channel,
      status,
      priority,
      handledBy,
      aiPaused: status === "needs_human",
      assignedUserId: status === "needs_human" ? spec.ownerUserId : null,
      language: lang,
      lastMessageAt: lastAt,
      lastMessagePreview: lastPreview.slice(0, 220),
      unreadCount: status === "resolved" ? 0 : (i % 3) + 1,
      aiState: { step: status === "needs_human" ? "handoff" : "done" },
      outcome,
    });

    // Populate full multi-turn messages for the most recent 60 conversations (plus summary turns for the rest)
    const turnPairs = i < 60 ? 2 : 1;
    for (let t = 0; t < turnPairs; t++) {
      const pair = script[t % script.length];
      msgRows.push({
        id: crypto.randomUUID(),
        orgId: spec.id,
        conversationId: convId,
        direction: "inbound",
        authorType: "customer",
        body: t === 0 && status === "needs_human" ? lastPreview : pair.cust,
        language: lang,
        deliveryStatus: "read",
        createdAt: new Date(lastAt.getTime() - (turnPairs - t) * 120000),
      });
      msgRows.push({
        id: crypto.randomUUID(),
        orgId: spec.id,
        conversationId: convId,
        direction: "outbound",
        authorType: "ai",
        body:
          status === "needs_human" && t === turnPairs - 1
            ? `I've alerted our team at ${spec.name} and someone will reply shortly. You can also reach us at ${spec.phone}.`
            : pair.ai,
        language: lang,
        meta: { intent: outcome === "booked" ? "book" : "faq", confidence: 0.92 },
        deliveryStatus: "read",
        createdAt: new Date(lastAt.getTime() - (turnPairs - t) * 120000 + 25000),
      });
    }
  }
  await batchInsert(conversations, convRows);
  await batchInsert(messages, msgRows);

  // 9. Calls (310 per org, ~30% after hours, ~4% missed, transcripts for recent 50)
  const callRows: Array<typeof calls.$inferInsert> = [];
  const turnRows: Array<typeof callTurns.$inferInsert> = [];
  for (let i = 0; i < 310; i++) {
    const cust = customerRows[(i * 2) % customerRows.length];
    const isMissed = i % 25 === 0;
    const afterHours = i % 10 < 3;
    const lang: LanguageCode = i % 10 < 6 ? "en" : i % 10 < 9 ? "kn" : "hi";
    const outcome = isMissed
      ? "missed"
      : i % 3 === 0
      ? "booked"
      : i % 7 === 0
      ? "rescheduled"
      : i % 11 === 0
      ? "handed_off"
      : "answered";
    const callId = crypto.randomUUID();
    const startedAt = istDateAt(-Math.floor(i / 4), afterHours ? 21 : 11 + (i % 7), (i * 11) % 60);
    const linkedAppt = outcome === "booked" ? apptRows[i % apptRows.length]?.id ?? null : null;

    callRows.push({
      id: callId,
      orgId: spec.id,
      customerId: cust.id,
      fromNumber: cust.phone,
      startedAt,
      durationSeconds: isMissed ? 0 : 48 + (i % 95),
      answeredBy: isMissed ? "missed" : i % 6 === 0 ? "human" : "ai",
      afterHours,
      language: lang,
      outcome,
      summary: isMissed
        ? "Missed incoming call — callback task queued in inbox."
        : outcome === "booked"
        ? `Booked ${serviceRows[i % serviceRows.length].name} via AI voice receptionist.`
        : "Answered timings and pricing inquiry.",
      appointmentId: linkedAppt,
      scenario: isMissed ? "missed_call" : outcome === "booked" ? "new_booking" : "faq",
    });

    if (!isMissed && i < 50) {
      turnRows.push(
        {
          id: crypto.randomUUID(),
          orgId: spec.id,
          callId,
          speaker: "ai",
          text: `Namaste, thank you for calling ${spec.name}. How can I help you today?`,
          offsetSeconds: 2,
        },
        {
          id: crypto.randomUUID(),
          orgId: spec.id,
          callId,
          speaker: "caller",
          text: `Hi, I wanted to book ${serviceRows[i % serviceRows.length].name} for tomorrow.`,
          offsetSeconds: 9,
        },
        {
          id: crypto.randomUUID(),
          orgId: spec.id,
          callId,
          speaker: "ai",
          text: "I have slots at 11:00 am, 4:30 pm, and 5:30 pm. I've reserved 4:30 pm and sent your WhatsApp confirmation.",
          offsetSeconds: 18,
        }
      );
    }
  }
  await batchInsert(calls, callRows);
  await batchInsert(callTurns, turnRows);

  // 10. Notifications (20 per owner, half unread)
  const notifRows: Array<typeof notifications.$inferInsert> = [];
  for (let i = 0; i < 20; i++) {
    const type = (["needs_human", "ai_booking", "cancellation", "no_show", "ai_booking"] as const)[i % 5];
    notifRows.push({
      id: crypto.randomUUID(),
      orgId: spec.id,
      userId: spec.ownerUserId,
      type,
      title:
        type === "needs_human"
          ? "Conversation needs human reply"
          : type === "ai_booking"
          ? "New AI booking confirmed"
          : type === "cancellation"
          ? "Appointment cancelled"
          : "Customer marked no-show",
      body: `${customerRows[i].fullName} — ${serviceRows[i % serviceRows.length].name}`,
      link: type === "needs_human" ? "/app/inbox?status=needs_human" : "/app/appointments",
      readAt: i >= 10 ? istDateAt(-1, 10, 0) : null,
      createdAt: istDateAt(-Math.floor(i / 4), 9 + (i % 8), 15),
    });
  }
  await batchInsert(notifications, notifRows);

  // 11. Audit logs (~120 per org)
  const auditRows: Array<typeof auditLogs.$inferInsert> = [];
  const actions = [
    "appointment.created",
    "appointment.confirmed",
    "appointment.rescheduled",
    "conversation.handed_off",
    "reminder.sent",
    "service.updated",
  ];
  for (let i = 0; i < 120; i++) {
    auditRows.push({
      id: crypto.randomUUID(),
      orgId: spec.id,
      actorUserId: i % 3 === 0 ? null : spec.ownerUserId,
      actorType: i % 3 === 0 ? "ai" : "user",
      action: actions[i % actions.length],
      targetType: "appointment",
      targetId: apptRows[i % apptRows.length]?.id ?? null,
      metadata: {
        before: { status: "booked" },
        after: { status: "confirmed" },
        note: "Automated front-desk action",
      },
      ip: "127.0.0.1",
      createdAt: istDateAt(-Math.floor(i / 4), 10 + (i % 8), i % 60),
    });
  }
  await batchInsert(auditLogs, auditRows);

  // 12. Sample outbox messages
  for (let i = 0; i < 12; i++) {
    const c = customerRows[i];
    outboxRows.push({
      id: crypto.randomUUID(),
      orgId: spec.id,
      channel: i % 3 === 0 ? "sms" : "whatsapp",
      to: c.phone,
      subject: null,
      body: `Hi ${c.fullName.split(" ")[0]}, your visit at ${spec.name} is confirmed.`,
      relatedType: "reminder",
      relatedId: reminderRows[i]?.id ?? null,
      createdAt: istDateAt(-Math.floor(i / 3), 10 + i, 0),
    });
  }
  await batchInsert(outboxMessages, outboxRows);
}

export async function resetOrgDemoData(orgId: string) {
  const specIdx = ORG_SPECS.findIndex((o) => o.id === orgId);
  if (specIdx === -1) {
    throw new Error("Only seeded demo organisations can be reset to demo defaults");
  }
  await clearOrgOperationalData(orgId);
  await seedSingleOrgData(ORG_SPECS[specIdx], specIdx + 1);
}

export async function seedDatabase(force = false) {
  const db = getDbSync();

  const existing = await db
    .select({ count: sql<number>`count(*)` })
    .from(organizations);
  if (!force && Number(existing[0]?.count ?? 0) >= 3) {
    return { skipped: true };
  }

  const demoPasswordHash = await bcrypt.hash("Demo@12345", 10);

  // 1. Upsert demo users
  const demoUsers: Array<typeof users.$inferInsert> = [
    {
      id: DEMO_IDS.users.admin,
      email: "admin@swagata.demo",
      passwordHash: demoPasswordHash,
      fullName: "Swagata Platform Admin",
      isPlatformAdmin: true,
      emailVerifiedAt: new Date(),
    },
    {
      id: DEMO_IDS.users.ownerKaveri,
      email: "owner@kaveri.demo",
      passwordHash: demoPasswordHash,
      fullName: "Dr. Raghavendra Rao",
      isPlatformAdmin: false,
      emailVerifiedAt: new Date(),
    },
    {
      id: DEMO_IDS.users.managerKaveri,
      email: "manager@kaveri.demo",
      passwordHash: demoPasswordHash,
      fullName: "Kavya Deshpande",
      isPlatformAdmin: false,
      emailVerifiedAt: new Date(),
    },
    {
      id: DEMO_IDS.users.deskKaveri,
      email: "desk@kaveri.demo",
      passwordHash: demoPasswordHash,
      fullName: "Nethra Gowda",
      isPlatformAdmin: false,
      emailVerifiedAt: new Date(),
    },
    {
      id: DEMO_IDS.users.ananyaKaveri,
      email: "ananya@kaveri.demo",
      passwordHash: demoPasswordHash,
      fullName: "Dr. Ananya Rao",
      isPlatformAdmin: false,
      emailVerifiedAt: new Date(),
    },
    {
      id: DEMO_IDS.users.ownerMallige,
      email: "owner@mallige.demo",
      passwordHash: demoPasswordHash,
      fullName: "Meenakshi Shetty",
      isPlatformAdmin: false,
      emailVerifiedAt: new Date(),
    },
    {
      id: DEMO_IDS.users.deskMallige,
      email: "desk@mallige.demo",
      passwordHash: demoPasswordHash,
      fullName: "Rakshitha M",
      isPlatformAdmin: false,
      emailVerifiedAt: new Date(),
    },
    {
      id: DEMO_IDS.users.ownerIronline,
      email: "owner@ironline.demo",
      passwordHash: demoPasswordHash,
      fullName: "Vikramaditya Bhat",
      isPlatformAdmin: false,
      emailVerifiedAt: new Date(),
    },
  ];

  for (const u of demoUsers) {
    await db
      .insert(users)
      .values(u)
      .onDuplicateKeyUpdate({ set: { fullName: u.fullName } });
  }

  // 2. Upsert demo organizations & seed their data
  for (let i = 0; i < ORG_SPECS.length; i++) {
    const spec = ORG_SPECS[i];
    await db
      .insert(organizations)
      .values({
        id: spec.id,
        name: spec.name,
        slug: spec.slug,
        type: spec.type,
        timezone: "Asia/Kolkata",
        phone: spec.phone,
        email: spec.email,
        address: spec.address,
        city: spec.city,
        state: "Karnataka",
        postalCode: spec.postalCode,
        mapsUrl: spec.mapsUrl,
        isDemo: true,
        notificationSettings: {
          needs_human: { inApp: true, email: true },
          ai_booking: { inApp: true, email: false },
          cancellation: { inApp: true, email: true },
          no_show: { inApp: true, email: false },
        },
        onboardingCompletedAt: new Date(),
      })
      .onDuplicateKeyUpdate({ set: { name: spec.name } });

    await clearOrgOperationalData(spec.id);
    await seedSingleOrgData(spec, i + 1);
  }

  // 3. Memberships (owner@kaveri.demo is also Manager at Mallige to show org switcher!)
  const demoMemberships: Array<typeof memberships.$inferInsert> = [
    { id: crypto.randomUUID(), orgId: DEMO_IDS.orgs.kaveri, userId: DEMO_IDS.users.ownerKaveri, role: "owner", status: "active" },
    { id: crypto.randomUUID(), orgId: DEMO_IDS.orgs.mallige, userId: DEMO_IDS.users.ownerKaveri, role: "manager", status: "active" },
    { id: crypto.randomUUID(), orgId: DEMO_IDS.orgs.kaveri, userId: DEMO_IDS.users.managerKaveri, role: "manager", status: "active" },
    { id: crypto.randomUUID(), orgId: DEMO_IDS.orgs.kaveri, userId: DEMO_IDS.users.deskKaveri, role: "front_desk", status: "active" },
    { id: crypto.randomUUID(), orgId: DEMO_IDS.orgs.kaveri, userId: DEMO_IDS.users.ananyaKaveri, role: "practitioner", staffId: DEMO_IDS.staff.ananya, status: "active" },
    { id: crypto.randomUUID(), orgId: DEMO_IDS.orgs.mallige, userId: DEMO_IDS.users.ownerMallige, role: "owner", status: "active" },
    { id: crypto.randomUUID(), orgId: DEMO_IDS.orgs.mallige, userId: DEMO_IDS.users.deskMallige, role: "front_desk", status: "active" },
    { id: crypto.randomUUID(), orgId: DEMO_IDS.orgs.ironline, userId: DEMO_IDS.users.ownerIronline, role: "owner", status: "active" },
  ];

  for (const m of demoMemberships) {
    await db
      .insert(memberships)
      .values(m)
      .onDuplicateKeyUpdate({ set: { role: m.role, staffId: m.staffId ?? null, status: "active" } });
  }

  // 4. 48 hours of reminder job_runs
  const existingJobs = await db.select({ count: sql<number>`count(*)` }).from(jobRuns);
  if (Number(existingJobs[0]?.count ?? 0) === 0) {
    const jobRows: Array<typeof jobRuns.$inferInsert> = [];
    for (let h = 48; h >= 1; h--) {
      const started = new Date(Date.now() - h * 3600 * 1000);
      jobRows.push({
        id: crypto.randomUUID(),
        jobName: "reminder_dispatcher",
        startedAt: started,
        finishedAt: new Date(started.getTime() + 180),
        status: "ok",
        itemsProcessed: h % 4 === 0 ? 3 : h % 2,
      });
    }
    await batchInsert(jobRuns, jobRows);
  }

  return { skipped: false };
}

export async function ensureSeeded() {
  try {
    await seedDatabase(false);
  } catch (err) {
    console.error("[Seed] Auto-seed failed:", err);
  }
}

// Allow direct CLI execution via `tsx server/src/db/seed.ts`
const isDirectRun =
  process.argv[1] && process.argv[1].endsWith("seed.ts");
if (isDirectRun) {
  import("dotenv/config").then(async () => {
    const force = process.argv.includes("--force");
    const res = await seedDatabase(force);
    console.log("Seed complete:", res);
    process.exit(0);
  });
}
