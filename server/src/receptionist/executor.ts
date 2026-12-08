// Design and developed by https://www.mydesignnexus.in/
import crypto from "node:crypto";
import { and, asc, desc, eq, gt, isNull, lte, notInArray } from "drizzle-orm";
import { getDbSync } from "../../db";
import {
  appointmentEvents,
  appointments,
  businessHours,
  conversations,
  customers,
  faqs,
  holidays,
  memberships,
  messages,
  notifications,
  organizations,
  receptionistSettings,
  services,
  staff,
  staffHours,
  staffServices,
  staffTimeOff,
} from "../../../drizzle/schema";
import { getChannelAdapter } from "../channels/adapter";
import { writeAuditLog } from "../middleware/auth";
import {
  cancelRemindersForAppointment,
  scheduleRemindersForAppointment,
} from "../jobs/reminders";
import {
  defaultBrain,
  type AiState,
  type BrainContext,
  type BrainResult,
} from "./brain";
import { findSlots, isOrgOpenAt, type SlotStaffMember } from "./slotFinder";
import { formatOrgDateTime, type LanguageCode } from "../../../shared/swagata";

export async function loadOrgSchedulingData(orgId: string) {
  const db = getDbSync();
  const [org] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1);
  if (!org) throw new Error("Organisation not found");

  const [settingsRow] = await db
    .select()
    .from(receptionistSettings)
    .where(eq(receptionistSettings.orgId, orgId))
    .limit(1);

  const [
    bhRows,
    holRows,
    svcRows,
    stRows,
    stHourRows,
    stOffRows,
    stSvcRows,
    faqRows,
    apptRows,
  ] = await Promise.all([
    db.select().from(businessHours).where(eq(businessHours.orgId, orgId)),
    db
      .select()
      .from(holidays)
      .where(eq(holidays.orgId, orgId))
      .orderBy(asc(holidays.date)),
    db
      .select()
      .from(services)
      .where(and(eq(services.orgId, orgId), isNull(services.deletedAt)))
      .orderBy(asc(services.sortOrder)),
    db
      .select()
      .from(staff)
      .where(eq(staff.orgId, orgId))
      .orderBy(asc(staff.sortOrder)),
    db.select().from(staffHours).where(eq(staffHours.orgId, orgId)),
    db.select().from(staffTimeOff).where(eq(staffTimeOff.orgId, orgId)),
    db.select().from(staffServices).where(eq(staffServices.orgId, orgId)),
    db
      .select()
      .from(faqs)
      .where(and(eq(faqs.orgId, orgId), eq(faqs.isActive, true)))
      .orderBy(asc(faqs.sortOrder)),
    db
      .select()
      .from(appointments)
      .where(
        and(
          eq(appointments.orgId, orgId),
          gt(appointments.endsAt, new Date(Date.now() - 2 * 3600 * 1000)),
          notInArray(appointments.status, ["cancelled", "no_show"])
        )
      ),
  ]);

  const serviceBufferMap = new Map(svcRows.map((s) => [s.id, s.bufferMinutes]));

  const staffList: SlotStaffMember[] = stRows.map((s) => ({
    id: s.id,
    fullName: s.fullName,
    isActive: s.isActive,
    serviceIds: stSvcRows.filter((ss) => ss.staffId === s.id).map((ss) => ss.serviceId),
    hours: stHourRows
      .filter((sh) => sh.staffId === s.id)
      .map((sh) => ({ weekday: sh.weekday, startsAt: sh.startsAt, endsAt: sh.endsAt })),
    timeOff: stOffRows
      .filter((to) => to.staffId === s.id)
      .map((to) => ({ startsAt: to.startsAt, endsAt: to.endsAt })),
  }));

  return {
    org,
    settings: settingsRow ?? {
      displayName: `Assistant from ${org.name}`,
      greetingEn: `Namaste! Welcome to ${org.name}. How can I help you today?`,
      greetingKn: `ನಮಸ್ಕಾರ! ${org.name} ಗೆ ಸ್ವಾಗತ.`,
      greetingHi: `नमस्ते! ${org.name} में आपका स्वागत है।`,
      canBook: true,
      canReschedule: true,
      canCancel: true,
      minLeadMinutes: 60,
      maxDaysAhead: 30,
      handoffKeywords: ["human", "person", "manager", "complaint"],
      afterHoursMessage: "We are currently closed, but I can still book your next slot.",
      emergencyMessage: "Please call 112 or 108 in an emergency.",
    },
    businessHours: bhRows,
    holidays: holRows,
    services: svcRows,
    staffList,
    faqs: faqRows,
    existingAppointments: apptRows.map((a) => ({
      id: a.id,
      staffId: a.staffId,
      startsAt: a.startsAt,
      endsAt: a.endsAt,
      status: a.status,
      bufferMinutes: serviceBufferMap.get(a.serviceId) ?? 0,
    })),
  };
}

export async function checkStaffOverlap(params: {
  orgId: string;
  staffId: string;
  startsAt: Date;
  endsAt: Date;
  ignoreAppointmentId?: string;
}): Promise<boolean> {
  const db = getDbSync();
  const rows = await db
    .select()
    .from(appointments)
    .where(
      and(
        eq(appointments.orgId, params.orgId),
        eq(appointments.staffId, params.staffId),
        notInArray(appointments.status, ["cancelled", "no_show"]),
        lte(appointments.startsAt, params.endsAt),
        gt(appointments.endsAt, params.startsAt)
      )
    );
  return rows.some(
    (r) =>
      (!params.ignoreAppointmentId || r.id !== params.ignoreAppointmentId) &&
      params.startsAt.getTime() < r.endsAt.getTime() &&
      r.startsAt.getTime() < params.endsAt.getTime()
  );
}

export async function notifyOrgStaff(params: {
  orgId: string;
  type: "needs_human" | "ai_booking" | "cancellation" | "no_show" | "invitation_accepted";
  title: string;
  body: string;
  link?: string;
  roles?: Array<"owner" | "manager" | "front_desk" | "practitioner">;
}) {
  const db = getDbSync();
  const mems = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.orgId, params.orgId), eq(memberships.status, "active")));
  const targetMems = params.roles
    ? mems.filter((m) => params.roles!.includes(m.role))
    : mems;
  for (const m of targetMems) {
    await db.insert(notifications).values({
      id: crypto.randomUUID(),
      orgId: params.orgId,
      userId: m.userId,
      type: params.type,
      title: params.title,
      body: params.body,
      link: params.link ?? "/app/inbox",
    });
  }
}

export async function runReceptionistTurn(params: {
  orgId: string;
  conversationId?: string | null;
  callId?: string | null;
  channel: "web_chat" | "whatsapp" | "instagram";
  source: "ai_chat" | "ai_call";
  messageBody: string;
  forcedLanguage?: LanguageCode;
  currentLanguage?: LanguageCode;
  aiState?: AiState;
  knownCustomerId?: string | null;
  dryRun?: boolean;
}): Promise<{
  brainResult: BrainResult;
  createdAppointmentId?: string;
  customerId?: string;
}> {
  const db = getDbSync();
  const data = await loadOrgSchedulingData(params.orgId);
  const now = new Date();

  let knownCustomer: BrainContext["knownCustomer"] = null;
  let upcomingCustomerAppointment: BrainContext["upcomingCustomerAppointment"] = null;

  if (params.knownCustomerId) {
    const [c] = await db
      .select()
      .from(customers)
      .where(and(eq(customers.orgId, params.orgId), eq(customers.id, params.knownCustomerId)))
      .limit(1);
    if (c) {
      knownCustomer = {
        id: c.id,
        fullName: c.fullName,
        phone: c.phone,
        preferredLanguage: c.preferredLanguage,
      };
      const [up] = await db
        .select()
        .from(appointments)
        .where(
          and(
            eq(appointments.orgId, params.orgId),
            eq(appointments.customerId, c.id),
            gt(appointments.startsAt, now),
            notInArray(appointments.status, ["cancelled", "no_show", "completed"])
          )
        )
        .orderBy(asc(appointments.startsAt))
        .limit(1);
      if (up) {
        const svc = data.services.find((s) => s.id === up.serviceId);
        const st = data.staffList.find((s) => s.id === up.staffId);
        upcomingCustomerAppointment = {
          id: up.id,
          serviceId: up.serviceId,
          serviceName: svc?.name ?? "Appointment",
          staffId: up.staffId,
          staffName: st?.fullName ?? "Staff",
          startsAt: up.startsAt,
        };
      }
    }
  }

  const ctx: BrainContext = {
    org: {
      id: data.org.id,
      name: data.org.name,
      type: data.org.type,
      timezone: data.org.timezone,
      phone: data.org.phone,
      address: `${data.org.address ?? ""}, ${data.org.city ?? ""}`.replace(/^,\s*/, ""),
      mapsUrl: data.org.mapsUrl ?? "",
    },
    settings: data.settings,
    services: data.services.map((s) => ({
      id: s.id,
      name: s.name,
      aliases: Array.isArray(s.aliases) ? s.aliases : [],
      durationMinutes: s.durationMinutes,
      bufferMinutes: s.bufferMinutes,
      priceInr: s.priceInr,
      isBookableOnline: s.isBookableOnline,
    })),
    staffList: data.staffList,
    businessHours: data.businessHours,
    holidays: data.holidays,
    existingAppointments: data.existingAppointments,
    faqs: data.faqs.map((f) => ({
      id: f.id,
      question: f.question,
      answerEn: f.answerEn,
      answerKn: f.answerKn,
      answerHi: f.answerHi,
      keywords: Array.isArray(f.keywords) ? f.keywords : [],
    })),
    knownCustomer,
    upcomingCustomerAppointment,
    aiState: params.aiState ?? { step: "idle" },
    currentLanguage: params.currentLanguage ?? knownCustomer?.preferredLanguage ?? "en",
    messageBody: params.messageBody,
    forcedLanguage: params.forcedLanguage,
    now,
  };

  let brainResult = await defaultBrain.respond(ctx);
  if (params.dryRun) {
    return { brainResult };
  }

  let createdAppointmentId: string | undefined;
  let linkedCustomerId: string | undefined = knownCustomer?.id;

  // Execute actions transactionally
  for (const action of brainResult.actions) {
    if (action.type === "book") {
      const svc = data.services.find((s) => s.id === action.serviceId);
      if (!svc) continue;
      const startsAt = new Date(action.startsAt);
      const endsAt = new Date(startsAt.getTime() + svc.durationMinutes * 60 * 1000);

      // Re-check conflict before inserting
      const hasOverlap = await checkStaffOverlap({
        orgId: params.orgId,
        staffId: action.staffId,
        startsAt,
        endsAt,
      });
      if (hasOverlap) {
        const fresh = findSlots({
          timezone: data.org.timezone,
          now,
          serviceId: svc.id,
          durationMinutes: svc.durationMinutes,
          bufferMinutes: svc.bufferMinutes,
          from: now,
          to: new Date(now.getTime() + 7 * 24 * 3600 * 1000),
          minLeadMinutes: data.settings.minLeadMinutes,
          maxDaysAhead: data.settings.maxDaysAhead,
          businessHours: data.businessHours,
          holidays: data.holidays,
          staffList: data.staffList,
          existingAppointments: data.existingAppointments,
          limit: 3,
        });
        brainResult = {
          ...brainResult,
          reply: `That time was just booked by someone else. Here are three fresh slots:\n${fresh
            .map((f, idx) => `${idx + 1}. ${formatOrgDateTime(f.startsAt, data.org.timezone)} (${f.staffName})`)
            .join("\n")}`,
          newAiState: {
            ...brainResult.newAiState,
            step: "choosing_slot",
            offeredSlots: fresh.map((f) => ({
              startsAt: f.startsAt.toISOString(),
              endsAt: f.endsAt.toISOString(),
              staffId: f.staffId,
              staffName: f.staffName,
            })),
          },
          quickReplies: fresh.map((f) => formatOrgDateTime(f.startsAt, data.org.timezone)),
        };
        continue;
      }

      // Upsert customer by phone
      let [cust] = await db
        .select()
        .from(customers)
        .where(
          and(eq(customers.orgId, params.orgId), eq(customers.phone, action.customerPhone))
        )
        .limit(1);

      if (!cust) {
        const newCustId = crypto.randomUUID();
        await db.insert(customers).values({
          id: newCustId,
          orgId: params.orgId,
          fullName: action.customerName,
          phone: action.customerPhone,
          preferredLanguage: brainResult.language,
          tags: [],
          reminderConsent: true,
          source: params.source === "ai_call" ? "call" : "chat",
          visitCount: 1,
        });
        [cust] = await db
          .select()
          .from(customers)
          .where(eq(customers.id, newCustId))
          .limit(1);
      }
      linkedCustomerId = cust.id;

      const apptId = crypto.randomUUID();
      const isOpen = isOrgOpenAt(now, data.org.timezone, data.businessHours, data.holidays);
      await db.insert(appointments).values({
        id: apptId,
        orgId: params.orgId,
        customerId: cust.id,
        serviceId: svc.id,
        staffId: action.staffId,
        startsAt,
        endsAt,
        status: "booked",
        source: params.source,
        afterHours: !isOpen,
        conversationId: params.conversationId ?? null,
        callId: params.callId ?? null,
        priceInrSnapshot: svc.priceInr,
        notes: `Booked via ${params.source === "ai_call" ? "AI call" : "AI chat"}`,
      });
      createdAppointmentId = apptId;

      await db.insert(appointmentEvents).values({
        id: crypto.randomUUID(),
        orgId: params.orgId,
        appointmentId: apptId,
        type: "created",
        fromValue: null,
        toValue: `${svc.name} booked by AI`,
        actorType: "ai",
      });

      await scheduleRemindersForAppointment(params.orgId, apptId);

      // Send confirmation via simulated channel
      const adapter = getChannelAdapter(
        params.channel === "whatsapp" ? "whatsapp" : "web_chat"
      );
      await adapter.send({
        orgId: params.orgId,
        channel: params.channel === "whatsapp" ? "whatsapp" : "web_chat",
        to: cust.phone,
        body: brainResult.reply,
        relatedType: "appointment",
        relatedId: apptId,
      });

      await notifyOrgStaff({
        orgId: params.orgId,
        type: "ai_booking",
        title: "Booked by AI",
        body: `${cust.fullName} booked ${svc.name} for ${formatOrgDateTime(startsAt, data.org.timezone)}`,
        link: "/app/appointments",
        roles: ["owner", "manager", "front_desk"],
      });

      await writeAuditLog({
        orgId: params.orgId,
        actorType: "ai",
        action: "appointment.created_by_ai",
        targetType: "appointment",
        targetId: apptId,
        metadata: { service: svc.name, startsAt: startsAt.toISOString(), source: params.source },
      });
    } else if (action.type === "reschedule") {
      const [existing] = await db
        .select()
        .from(appointments)
        .where(
          and(
            eq(appointments.orgId, params.orgId),
            eq(appointments.id, action.appointmentId)
          )
        )
        .limit(1);
      if (existing) {
        const durMs = existing.endsAt.getTime() - existing.startsAt.getTime();
        const newStart = new Date(action.startsAt);
        const newEnd = new Date(newStart.getTime() + durMs);
        await db
          .update(appointments)
          .set({ startsAt: newStart, endsAt: newEnd, staffId: action.staffId })
          .where(eq(appointments.id, existing.id));
        await db.insert(appointmentEvents).values({
          id: crypto.randomUUID(),
          orgId: params.orgId,
          appointmentId: existing.id,
          type: "rescheduled",
          fromValue: existing.startsAt.toISOString(),
          toValue: newStart.toISOString(),
          actorType: "ai",
        });
        await scheduleRemindersForAppointment(params.orgId, existing.id);
        createdAppointmentId = existing.id;
      }
    } else if (action.type === "cancel") {
      await db
        .update(appointments)
        .set({ status: "cancelled", cancelReason: action.reason })
        .where(
          and(
            eq(appointments.orgId, params.orgId),
            eq(appointments.id, action.appointmentId)
          )
        );
      await cancelRemindersForAppointment(params.orgId, action.appointmentId);
      await db.insert(appointmentEvents).values({
        id: crypto.randomUUID(),
        orgId: params.orgId,
        appointmentId: action.appointmentId,
        type: "status_changed",
        fromValue: "booked",
        toValue: "cancelled",
        actorType: "ai",
      });
      await notifyOrgStaff({
        orgId: params.orgId,
        type: "cancellation",
        title: "Appointment cancelled via chat",
        body: action.reason,
        link: "/app/appointments",
        roles: ["owner", "manager", "front_desk"],
      });
    }
  }

  // Handle handoff
  if (brainResult.handoff) {
    await notifyOrgStaff({
      orgId: params.orgId,
      type: "needs_human",
      title:
        brainResult.handoff.priority === "high"
          ? "Urgent: Needs human attention"
          : "Conversation needs human reply",
      body: brainResult.handoff.reason,
      link: params.conversationId ? `/app/inbox/${params.conversationId}` : "/app/inbox",
      roles:
        brainResult.handoff.priority === "high"
          ? ["owner", "manager", "front_desk"]
          : ["owner", "manager", "front_desk"],
    });
  }

  // Update conversation metadata if conversationId provided
  if (params.conversationId) {
    const outcome = createdAppointmentId
      ? "booked"
      : brainResult.handoff
      ? "handed_off"
      : undefined;

    await db
      .update(conversations)
      .set({
        customerId: linkedCustomerId ?? undefined,
        language: brainResult.language,
        aiState: brainResult.newAiState as unknown as Record<string, unknown>,
        status: brainResult.handoff
          ? "needs_human"
          : brainResult.resolveConversation
          ? "resolved"
          : "open",
        priority: brainResult.handoff?.priority ?? "normal",
        aiPaused: brainResult.handoff ? true : undefined,
        lastMessageAt: new Date(),
        lastMessagePreview: brainResult.reply.slice(0, 220),
        ...(outcome ? { outcome } : {}),
      })
      .where(
        and(
          eq(conversations.orgId, params.orgId),
          eq(conversations.id, params.conversationId)
        )
      );

    // Save AI reply message
    const aiMsgId = crypto.randomUUID();
    await db.insert(messages).values({
      id: aiMsgId,
      orgId: params.orgId,
      conversationId: params.conversationId,
      direction: "outbound",
      authorType: "ai",
      body: brainResult.reply,
      language: brainResult.language,
      meta: {
        intent: brainResult.intent,
        confidence: brainResult.confidence,
        entities: brainResult.entities,
        quickReplies: brainResult.quickReplies,
        appointmentId: createdAppointmentId ?? null,
      },
      deliveryStatus: "sent",
    });
  }

  return {
    brainResult,
    createdAppointmentId,
    customerId: linkedCustomerId,
  };
}

export async function getRecentConversationMessages(orgId: string, conversationId: string) {
  const db = getDbSync();
  return db
    .select()
    .from(messages)
    .where(and(eq(messages.orgId, orgId), eq(messages.conversationId, conversationId)))
    .orderBy(desc(messages.createdAt))
    .limit(50);
}
