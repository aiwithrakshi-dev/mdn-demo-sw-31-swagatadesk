// Design and developed by https://www.mydesignnexus.in/
import crypto from "node:crypto";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { and, asc, desc, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDbSync } from "../../db";
import {
  appointments,
  callTurns,
  calls,
  conversations,
  customers,
  faqs,
  messages,
  organizations,
  receptionistSettings,
  services,
} from "../../../drizzle/schema";
import {
  maskPhoneNumber,
  publicChatMessageSchema,
  shouldMaskPhone,
  simulateCallSchema,
  type LanguageCode,
} from "../../../shared/swagata";
import {
  apiError,
  generateToken,
  hashToken,
  requireAuth,
  requireOrg,
  requirePermission,
  writeAuditLog,
  type AuthenticatedRequest,
} from "../middleware/auth";
import {
  loadOrgSchedulingData,
  notifyOrgStaff,
  runReceptionistTurn,
} from "../receptionist/executor";
import { isOrgOpenAt } from "../receptionist/slotFinder";
import type { AiState } from "../receptionist/brain";
import { getChannelAdapter } from "../channels/adapter";

export const inboxCallsRouter = Router();
export const publicChatRouter = Router();

const publicChatLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: process.env.NODE_ENV === "test" ? 300 : 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: "RATE_LIMITED",
      message: "You're sending messages too quickly. Please pause for a minute.",
    },
  },
});

// ---------------------------------------------------------------------------
// PUBLIC CHAT ROUTES (No Auth, Visitor Token Guarded)
// ---------------------------------------------------------------------------

publicChatRouter.get("/public/orgs/:slug", async (req, res, next) => {
  try {
    const db = getDbSync();
    const [org] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.slug, req.params.slug))
      .limit(1);
    if (!org) return apiError(res, 404, "ORG_NOT_FOUND", "Business not found.");

    const [settings] = await db
      .select()
      .from(receptionistSettings)
      .where(eq(receptionistSettings.orgId, org.id))
      .limit(1);
    const svcRows = await db
      .select({
        id: services.id,
        name: services.name,
        durationMinutes: services.durationMinutes,
        priceInr: services.priceInr,
      })
      .from(services)
      .where(
        and(
          eq(services.orgId, org.id),
          eq(services.isBookableOnline, true),
          isNull(services.deletedAt)
        )
      )
      .orderBy(asc(services.sortOrder));

    return res.json({
      org: {
        id: org.id,
        name: org.name,
        slug: org.slug,
        type: org.type,
        city: org.city,
        phone: org.phone,
        address: org.address,
        timezone: org.timezone,
      },
      receptionist: settings
        ? {
            displayName: settings.displayName,
            greetingEn: settings.greetingEn,
            greetingKn: settings.greetingKn,
            greetingHi: settings.greetingHi,
            languagesEnabled: settings.languagesEnabled,
          }
        : null,
      services: svcRows,
    });
  } catch (err) {
    return next(err);
  }
});

publicChatRouter.post(
  "/public/orgs/:slug/conversations",
  publicChatLimiter,
  async (req, res, next) => {
    try {
      const parsed = z
        .object({
          channel: z.enum(["web_chat", "whatsapp"]).default("web_chat"),
          language: z.enum(["en", "kn", "hi"]).default("en"),
        })
        .safeParse(req.body ?? {});
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Invalid chat options.");
      }

      const db = getDbSync();
      const [org] = await db
        .select()
        .from(organizations)
        .where(eq(organizations.slug, req.params.slug))
        .limit(1);
      if (!org) return apiError(res, 404, "ORG_NOT_FOUND", "Business not found.");

      const [settings] = await db
        .select()
        .from(receptionistSettings)
        .where(eq(receptionistSettings.orgId, org.id))
        .limit(1);

      const convId = crypto.randomUUID();
      const visitorToken = generateToken();
      const lang = parsed.data.language;
      const greeting =
        lang === "kn"
          ? settings?.greetingKn ?? `ನಮಸ್ಕಾರ! ${org.name} ಗೆ ಸ್ವಾಗತ.`
          : lang === "hi"
          ? settings?.greetingHi ?? `नमस्ते! ${org.name} में आपका स्वागत है।`
          : settings?.greetingEn ?? `Namaste! Welcome to ${org.name}. How can I help you today?`;

      await db.insert(conversations).values({
        id: convId,
        orgId: org.id,
        channel: parsed.data.channel,
        status: "open",
        priority: "normal",
        handledBy: "ai",
        aiPaused: false,
        language: lang,
        visitorTokenHash: hashToken(visitorToken),
        lastMessageAt: new Date(),
        lastMessagePreview: greeting.slice(0, 220),
        unreadCount: 0,
        aiState: { step: "idle" },
      });

      const welcomeMsgId = crypto.randomUUID();
      await db.insert(messages).values({
        id: welcomeMsgId,
        orgId: org.id,
        conversationId: convId,
        direction: "outbound",
        authorType: "ai",
        body: greeting,
        language: lang,
        meta: {
          quickReplies:
            lang === "kn"
              ? ["ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಿ", "ದರಗಳು", "ಸಮಯ", "ಸಿಬ್ಬಂದಿಯೊಂದಿಗೆ ಮಾತನಾಡಿ"]
              : lang === "hi"
              ? ["अपॉइंटमेंट बुक करें", "दाम पूछें", "टाइमिंग", "स्टाफ से बात करें"]
              : ["Book appointment", "Prices", "Timings", "Talk to staff"],
        },
        deliveryStatus: "read",
      });

      return res.status(201).json({
        conversationId: convId,
        visitorToken,
      });
    } catch (err) {
      return next(err);
    }
  }
);

publicChatRouter.get(
  "/public/conversations/:id/messages",
  async (req, res, next) => {
    try {
      const visitorToken = String(req.headers["x-visitor-token"] ?? req.query.token ?? "");
      if (!visitorToken) return apiError(res, 401, "UNAUTHORIZED", "Missing visitor token.");

      const db = getDbSync();
      const [conv] = await db
        .select()
        .from(conversations)
        .where(
          and(
            eq(conversations.id, req.params.id),
            eq(conversations.visitorTokenHash, hashToken(visitorToken))
          )
        )
        .limit(1);
      if (!conv) return apiError(res, 404, "NOT_FOUND", "Conversation not found.");

      const afterStr = req.query.after ? String(req.query.after) : null;
      const conds = [
        eq(messages.conversationId, conv.id),
        eq(messages.orgId, conv.orgId),
      ];
      if (afterStr) conds.push(gt(messages.createdAt, new Date(afterStr)));

      const rows = await db
        .select()
        .from(messages)
        .where(and(...conds))
        .orderBy(asc(messages.createdAt));

      // Filter out internal staff notes from public customer view
      const visible = rows.filter((m) => m.authorType !== "note" && m.direction !== "internal");
      return res.json({
        conversation: {
          id: conv.id,
          status: conv.status,
          language: conv.language,
          channel: conv.channel,
          aiPaused: conv.aiPaused,
        },
        data: visible,
      });
    } catch (err) {
      return next(err);
    }
  }
);

publicChatRouter.post(
  "/public/conversations/:id/messages",
  publicChatLimiter,
  async (req, res, next) => {
    try {
      const visitorToken = String(req.headers["x-visitor-token"] ?? "");
      if (!visitorToken) return apiError(res, 401, "UNAUTHORIZED", "Missing visitor token.");

      const parsed = publicChatMessageSchema.safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid message.");
      }

      const db = getDbSync();
      const [conv] = await db
        .select()
        .from(conversations)
        .where(
          and(
            eq(conversations.id, req.params.id),
            eq(conversations.visitorTokenHash, hashToken(visitorToken))
          )
        )
        .limit(1);
      if (!conv) return apiError(res, 404, "NOT_FOUND", "Conversation not found.");

      const inboundId = crypto.randomUUID();
      await db.insert(messages).values({
        id: inboundId,
        orgId: conv.orgId,
        conversationId: conv.id,
        direction: "inbound",
        authorType: "customer",
        body: parsed.data.body,
        language: parsed.data.language ?? conv.language,
        deliveryStatus: "read",
      });

      await db
        .update(conversations)
        .set({
          lastMessageAt: new Date(),
          lastMessagePreview: parsed.data.body.slice(0, 220),
          unreadCount: (conv.unreadCount ?? 0) + 1,
        })
        .where(eq(conversations.id, conv.id));

      // If staff took over ("aiPaused"), AI stays silent until resolved
      if (conv.aiPaused) {
        return res.status(201).json({
          inboundMessageId: inboundId,
          aiPaused: true,
        });
      }

      const { brainResult, createdAppointmentId } = await runReceptionistTurn({
        orgId: conv.orgId,
        conversationId: conv.id,
        channel: conv.channel,
        source: "ai_chat",
        messageBody: parsed.data.body,
        forcedLanguage: parsed.data.language,
        currentLanguage: conv.language,
        aiState: (conv.aiState as unknown as AiState) ?? { step: "idle" },
        knownCustomerId: conv.customerId,
      });

      return res.status(201).json({
        inboundMessageId: inboundId,
        reply: brainResult.reply,
        language: brainResult.language,
        quickReplies: brainResult.quickReplies,
        createdAppointmentId: createdAppointmentId ?? null,
      });
    } catch (err) {
      return next(err);
    }
  }
);

// ---------------------------------------------------------------------------
// AUTHENTICATED INBOX, CALLS & RECEPTIONIST ROUTES
// ---------------------------------------------------------------------------

inboxCallsRouter.use(requireAuth, requireOrg);

inboxCallsRouter.get("/inbox/conversations", async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const orgId = req.org!.id;
    const status = req.query.status ? String(req.query.status) : null;
    const channel = req.query.channel ? String(req.query.channel) : null;
    const assignedToMe = req.query.assignedToMe === "true";
    const q = String(req.query.q ?? "").trim().toLowerCase();

    const conds = [eq(conversations.orgId, orgId)];
    if (status && status !== "all") conds.push(eq(conversations.status, status as never));
    if (channel && channel !== "all") conds.push(eq(conversations.channel, channel as never));
    if (assignedToMe || req.membership!.role === "practitioner") {
      conds.push(eq(conversations.assignedUserId, req.user!.id));
    }

    const rows = await db
      .select({
        id: conversations.id,
        customerId: conversations.customerId,
        customerName: customers.fullName,
        customerPhone: customers.phone,
        channel: conversations.channel,
        status: conversations.status,
        priority: conversations.priority,
        handledBy: conversations.handledBy,
        aiPaused: conversations.aiPaused,
        assignedUserId: conversations.assignedUserId,
        language: conversations.language,
        lastMessageAt: conversations.lastMessageAt,
        lastMessagePreview: conversations.lastMessagePreview,
        unreadCount: conversations.unreadCount,
        outcome: conversations.outcome,
      })
      .from(conversations)
      .leftJoin(customers, eq(customers.id, conversations.customerId))
      .where(and(...conds))
      .orderBy(desc(conversations.lastMessageAt))
      .limit(100);

    const mask = shouldMaskPhone(req.membership!.role);
    const filtered = q
      ? rows.filter(
          (r) =>
            (r.customerName ?? "").toLowerCase().includes(q) ||
            (r.lastMessagePreview ?? "").toLowerCase().includes(q)
        )
      : rows;

    return res.json({
      data: filtered.map((r) => ({
        ...r,
        customerName: r.customerName ?? "Website visitor",
        customerPhone: r.customerPhone
          ? mask
            ? maskPhoneNumber(r.customerPhone)
            : r.customerPhone
          : null,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

inboxCallsRouter.get("/inbox/conversations/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const orgId = req.org!.id;
    const [conv] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.orgId, orgId), eq(conversations.id, req.params.id)))
      .limit(1);
    if (!conv) return apiError(res, 404, "NOT_FOUND", "Conversation not found.");

    const [msgRows, custRows] = await Promise.all([
      db
        .select()
        .from(messages)
        .where(and(eq(messages.orgId, orgId), eq(messages.conversationId, conv.id)))
        .orderBy(asc(messages.createdAt)),
      conv.customerId
        ? db
            .select()
            .from(customers)
            .where(and(eq(customers.orgId, orgId), eq(customers.id, conv.customerId)))
            .limit(1)
        : Promise.resolve([]),
    ]);

    let nextAppointment = null;
    if (conv.customerId) {
      const [up] = await db
        .select({
          id: appointments.id,
          startsAt: appointments.startsAt,
          status: appointments.status,
          serviceName: services.name,
        })
        .from(appointments)
        .innerJoin(services, eq(services.id, appointments.serviceId))
        .where(
          and(
            eq(appointments.orgId, orgId),
            eq(appointments.customerId, conv.customerId),
            gt(appointments.startsAt, new Date())
          )
        )
        .orderBy(asc(appointments.startsAt))
        .limit(1);
      nextAppointment = up ?? null;
    }

    return res.json({
      conversation: conv,
      messages: msgRows,
      customer: custRows[0] ?? null,
      nextAppointment,
    });
  } catch (err) {
    return next(err);
  }
});

inboxCallsRouter.patch("/inbox/conversations/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = z
      .object({
        status: z.enum(["open", "needs_human", "resolved"]).optional(),
        aiPaused: z.boolean().optional(),
        assignedUserId: z.string().nullable().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return apiError(res, 400, "VALIDATION_ERROR", "Invalid conversation update.");
    }
    const db = getDbSync();
    const orgId = req.org!.id;
    const [existing] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.orgId, orgId), eq(conversations.id, req.params.id)))
      .limit(1);
    if (!existing) return apiError(res, 404, "NOT_FOUND", "Conversation not found.");

    const updates: Record<string, unknown> = { ...parsed.data };
    if (parsed.data.status === "resolved") {
      updates.aiPaused = false;
      updates.unreadCount = 0;
    }
    if (parsed.data.aiPaused === true) {
      updates.handledBy = "human";
    }
    await db.update(conversations).set(updates).where(eq(conversations.id, existing.id));
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

inboxCallsRouter.post(
  "/inbox/conversations/:id/read",
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const db = getDbSync();
      await db
        .update(conversations)
        .set({ unreadCount: 0 })
        .where(and(eq(conversations.orgId, req.org!.id), eq(conversations.id, req.params.id)));
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

inboxCallsRouter.post(
  "/inbox/conversations/:id/messages",
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = z
        .object({
          body: z.string().trim().min(1).max(1000),
          isNote: z.boolean().default(false),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Enter a message.");
      }

      const db = getDbSync();
      const orgId = req.org!.id;
      const [conv] = await db
        .select()
        .from(conversations)
        .where(and(eq(conversations.orgId, orgId), eq(conversations.id, req.params.id)))
        .limit(1);
      if (!conv) return apiError(res, 404, "NOT_FOUND", "Conversation not found.");

      const msgId = crypto.randomUUID();
      await db.insert(messages).values({
        id: msgId,
        orgId,
        conversationId: conv.id,
        direction: parsed.data.isNote ? "internal" : "outbound",
        authorType: parsed.data.isNote ? "note" : "user",
        authorUserId: req.user!.id,
        body: parsed.data.body,
        language: conv.language,
        deliveryStatus: "sent",
      });

      if (!parsed.data.isNote) {
        await db
          .update(conversations)
          .set({
            handledBy: "mixed",
            aiPaused: true,
            status: "open",
            lastMessageAt: new Date(),
            lastMessagePreview: parsed.data.body.slice(0, 220),
            unreadCount: 0,
          })
          .where(eq(conversations.id, conv.id));

        const adapter = getChannelAdapter(
          conv.channel === "whatsapp" ? "whatsapp" : "web_chat"
        );
        await adapter.send({
          orgId,
          channel: conv.channel === "whatsapp" ? "whatsapp" : "web_chat",
          to: conv.customerId ?? "visitor",
          body: parsed.data.body,
          relatedType: "conversation",
          relatedId: conv.id,
          messageId: msgId,
        });
      }

      return res.status(201).json({ id: msgId });
    } catch (err) {
      return next(err);
    }
  }
);

inboxCallsRouter.post(
  "/inbox/conversations/:id/suggest",
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const db = getDbSync();
      const orgId = req.org!.id;
      const [conv] = await db
        .select()
        .from(conversations)
        .where(and(eq(conversations.orgId, orgId), eq(conversations.id, req.params.id)))
        .limit(1);
      if (!conv) return apiError(res, 404, "NOT_FOUND", "Conversation not found.");

      const lastCustomerMsg = await db
        .select()
        .from(messages)
        .where(
          and(
            eq(messages.orgId, orgId),
            eq(messages.conversationId, conv.id),
            eq(messages.authorType, "customer")
          )
        )
        .orderBy(desc(messages.createdAt))
        .limit(1);

      const { brainResult } = await runReceptionistTurn({
        orgId,
        channel: conv.channel,
        source: "ai_chat",
        messageBody: lastCustomerMsg[0]?.body ?? "Hi",
        currentLanguage: conv.language,
        aiState: (conv.aiState as unknown as AiState) ?? { step: "idle" },
        knownCustomerId: conv.customerId,
        dryRun: true,
      });

      return res.json({ suggestion: brainResult.reply, intent: brainResult.intent });
    } catch (err) {
      return next(err);
    }
  }
);

// ---------------------------------------------------------------------------
// Calls Log & Simulate Incoming Call
// ---------------------------------------------------------------------------

inboxCallsRouter.get("/calls", async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const orgId = req.org!.id;
    const outcome = req.query.outcome ? String(req.query.outcome) : null;
    const answeredBy = req.query.answeredBy ? String(req.query.answeredBy) : null;
    const afterHours = req.query.afterHours === "true";

    const conds = [eq(calls.orgId, orgId)];
    if (outcome && outcome !== "all") conds.push(eq(calls.outcome, outcome as never));
    if (answeredBy && answeredBy !== "all") conds.push(eq(calls.answeredBy, answeredBy as never));
    if (afterHours) conds.push(eq(calls.afterHours, true));

    const rows = await db
      .select({
        id: calls.id,
        customerId: calls.customerId,
        customerName: customers.fullName,
        fromNumber: calls.fromNumber,
        startedAt: calls.startedAt,
        durationSeconds: calls.durationSeconds,
        answeredBy: calls.answeredBy,
        afterHours: calls.afterHours,
        language: calls.language,
        outcome: calls.outcome,
        summary: calls.summary,
        appointmentId: calls.appointmentId,
        scenario: calls.scenario,
      })
      .from(calls)
      .leftJoin(customers, eq(customers.id, calls.customerId))
      .where(and(...conds))
      .orderBy(desc(calls.startedAt))
      .limit(100);

    const mask = shouldMaskPhone(req.membership!.role);
    return res.json({
      data: rows.map((r) => ({
        ...r,
        fromNumber: mask ? maskPhoneNumber(r.fromNumber) : r.fromNumber,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

inboxCallsRouter.get("/calls/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const orgId = req.org!.id;
    const [call] = await db
      .select()
      .from(calls)
      .where(and(eq(calls.orgId, orgId), eq(calls.id, req.params.id)))
      .limit(1);
    if (!call) return apiError(res, 404, "NOT_FOUND", "Call not found.");

    const turns = await db
      .select()
      .from(callTurns)
      .where(and(eq(callTurns.orgId, orgId), eq(callTurns.callId, call.id)))
      .orderBy(asc(callTurns.offsetSeconds));

    let customer = null;
    if (call.customerId) {
      const [c] = await db
        .select()
        .from(customers)
        .where(eq(customers.id, call.customerId))
        .limit(1);
      customer = c ?? null;
    }

    return res.json({ call, turns, customer });
  } catch (err) {
    return next(err);
  }
});

inboxCallsRouter.post("/calls/simulate", async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = simulateCallSchema.safeParse(req.body);
    if (!parsed.success) {
      return apiError(res, 400, "VALIDATION_ERROR", "Select a valid call scenario.");
    }

    const db = getDbSync();
    const orgId = req.org!.id;
    const data = await loadOrgSchedulingData(orgId);
    const { scenario, language } = parsed.data;

    let customerRow = null;
    if (parsed.data.customerId) {
      const [c] = await db
        .select()
        .from(customers)
        .where(and(eq(customers.orgId, orgId), eq(customers.id, parsed.data.customerId)))
        .limit(1);
      customerRow = c ?? null;
    }
    if (!customerRow) {
      const [c] = await db
        .select()
        .from(customers)
        .where(and(eq(customers.orgId, orgId), isNull(customers.deletedAt)))
        .limit(1);
      customerRow = c ?? null;
    }

    const fromNumber = parsed.data.callerPhone || customerRow?.phone || "+919000009911";
    const callerName = parsed.data.callerName || customerRow?.fullName || "Caller";
    const callId = crypto.randomUUID();
    const now = new Date();
    const isAfterHours =
      scenario === "after_hours_price" ||
      !isOrgOpenAt(now, data.org.timezone, data.businessHours, data.holidays);

    // Missed call creates an open "Call back" conversation in Inbox
    if (scenario === "missed_call") {
      await db.insert(calls).values({
        id: callId,
        orgId,
        customerId: customerRow?.id ?? null,
        fromNumber,
        startedAt: now,
        durationSeconds: 0,
        answeredBy: "missed",
        afterHours: isAfterHours,
        language,
        outcome: "missed",
        summary: `Missed call from ${callerName} (${fromNumber}) — callback task opened in Inbox.`,
        scenario,
      });

      const convId = crypto.randomUUID();
      await db.insert(conversations).values({
        id: convId,
        orgId,
        customerId: customerRow?.id ?? null,
        channel: "whatsapp",
        status: "needs_human",
        priority: "high",
        handledBy: "human",
        aiPaused: true,
        language,
        lastMessageAt: now,
        lastMessagePreview: `Missed call from ${callerName} (${fromNumber}). Call back requested.`,
        unreadCount: 1,
        outcome: "handed_off",
      });
      await db.insert(messages).values({
        id: crypto.randomUUID(),
        orgId,
        conversationId: convId,
        direction: "internal",
        authorType: "system",
        body: `Missed incoming call from ${callerName} (${fromNumber}). Please call back.`,
        language,
        deliveryStatus: "read",
      });
      await notifyOrgStaff({
        orgId,
        type: "needs_human",
        title: "Missed call — callback needed",
        body: `${callerName} (${fromNumber})`,
        link: `/app/inbox/${convId}`,
        roles: ["owner", "manager", "front_desk"],
      });
      return res.status(201).json({ id: callId, outcome: "missed", conversationId: convId });
    }

    // Scripted caller lines fed through the REAL ReceptionistBrain!
    const primaryService = data.services[1]?.name ?? data.services[0]?.name ?? "consultation";
    const scripts: Record<string, Record<LanguageCode, string[]>> = {
      new_booking: {
        en: [`Hi, I need ${primaryService} tomorrow evening`, "1", "Confirm"],
        kn: [`ನಮಸ್ಕಾರ, ನಾಳೆ ಸಂಜೆ ${primaryService} ಬೇಕು`, "1", "ದೃಢೀಕರಿಸಿ"],
        hi: [`नमस्ते, मुझे कल शाम को ${primaryService} चाहिए`, "1", "कन्फर्म करें"],
      },
      reschedule: {
        en: ["Can I reschedule my appointment to tomorrow?", "1"],
        kn: ["ನನ್ನ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಸಮಯ ಬದಲಾಯಿಸಬೇಕು", "1"],
        hi: ["मुझे अपना अपॉइंटमेंट टाइम बदलना है", "1"],
      },
      cancel: {
        en: ["Please cancel my upcoming appointment", "Yes, cancel"],
        kn: ["ನನ್ನ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ರದ್ದು ಮಾಡಿ", "ಹೌದು"],
        hi: ["मेरा अपॉइंटमेंट कैंसिल कर दो", "हां"],
      },
      after_hours_price: {
        en: [`How much does ${primaryService} cost?`, "What are your timings?"],
        kn: [`${primaryService} ಎಷ್ಟು ಆಗುತ್ತೆ?`, "ಸಮಯ ಏನು?"],
        hi: [`${primaryService} का कितना लगेगा?`, "टाइमिंग क्या है?"],
      },
      faq: {
        en: ["Is parking available?", "How do I pay?"],
        kn: ["ಪಾರ್ಕಿಂಗ್ ಇದೆಯಾ?", "ಪಾವತಿ ಹೇಗೆ?"],
        hi: ["क्या पार्किंग उपलब्ध है?", "पेमेंट कैसे करना है?"],
      },
      human_handoff: {
        en: ["I need to talk to a person at the front desk please."],
        kn: ["ನಾನು ಸಿಬ್ಬಂದಿಯೊಂದಿಗೆ ಮಾತನಾಡಬೇಕು."],
        hi: ["मुझे किसी इंसान से बात करनी है।"],
      },
    };

    const callerLines = scripts[scenario]?.[language] ?? scripts.new_booking.en;
    const turns: Array<{ speaker: "caller" | "ai"; text: string; offsetSeconds: number }> = [
      {
        speaker: "ai",
        text:
          language === "kn"
            ? data.settings.greetingKn
            : language === "hi"
            ? data.settings.greetingHi
            : data.settings.greetingEn,
        offsetSeconds: 2,
      },
    ];

    let state: AiState = {
      step: "idle",
      customerName: callerName,
      customerPhone: fromNumber,
    };
    let createdAppointmentId: string | undefined;
    let finalOutcome: "booked" | "rescheduled" | "cancelled" | "answered" | "handed_off" =
      "answered";
    let offset = 8;

    for (const line of callerLines) {
      turns.push({ speaker: "caller", text: line, offsetSeconds: offset });
      offset += 7;
      const { brainResult, createdAppointmentId: apptId } = await runReceptionistTurn({
        orgId,
        callId,
        channel: "whatsapp",
        source: "ai_call",
        messageBody: line,
        forcedLanguage: language,
        currentLanguage: language,
        aiState: state,
        knownCustomerId: customerRow?.id ?? null,
      });
      turns.push({ speaker: "ai", text: brainResult.reply, offsetSeconds: offset });
      offset += 10;
      state = brainResult.newAiState;
      if (apptId) {
        createdAppointmentId = apptId;
        finalOutcome =
          scenario === "reschedule"
            ? "rescheduled"
            : scenario === "cancel"
            ? "cancelled"
            : "booked";
      } else if (brainResult.handoff) {
        finalOutcome = "handed_off";
      } else if (scenario === "cancel" && brainResult.intent === "cancel") {
        finalOutcome = "cancelled";
      }
    }

    const summary =
      finalOutcome === "booked"
        ? `Booked ${primaryService} for ${callerName} during simulated ${language.toUpperCase()} call.`
        : finalOutcome === "rescheduled"
        ? `Rescheduled appointment for ${callerName}.`
        : finalOutcome === "cancelled"
        ? `Processed cancellation request for ${callerName}.`
        : finalOutcome === "handed_off"
        ? `Caller requested human staff — escalated to front desk.`
        : `Answered ${scenario.replace("_", " ")} inquiry from ${callerName}.`;

    await db.insert(calls).values({
      id: callId,
      orgId,
      customerId: customerRow?.id ?? null,
      fromNumber,
      startedAt: now,
      durationSeconds: offset + 5,
      answeredBy: "ai",
      afterHours: isAfterHours,
      language,
      outcome: finalOutcome,
      summary,
      appointmentId: createdAppointmentId ?? null,
      scenario,
    });

    await db.insert(callTurns).values(
      turns.map((t) => ({
        id: crypto.randomUUID(),
        orgId,
        callId,
        speaker: t.speaker,
        text: t.text,
        offsetSeconds: t.offsetSeconds,
      }))
    );

    await writeAuditLog({
      orgId,
      actorUserId: req.user!.id,
      action: "call.simulated",
      targetType: "call",
      targetId: callId,
      metadata: { scenario, language, outcome: finalOutcome },
      ip: req.ip,
    });

    return res.status(201).json({
      id: callId,
      outcome: finalOutcome,
      appointmentId: createdAppointmentId ?? null,
    });
  } catch (err) {
    return next(err);
  }
});

// ---------------------------------------------------------------------------
// AI Receptionist Settings, FAQs & Live Test Console
// ---------------------------------------------------------------------------

inboxCallsRouter.get("/receptionist", async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const orgId = req.org!.id;
    const [[settings], faqList] = await Promise.all([
      db
        .select()
        .from(receptionistSettings)
        .where(eq(receptionistSettings.orgId, orgId))
        .limit(1),
      db
        .select()
        .from(faqs)
        .where(eq(faqs.orgId, orgId))
        .orderBy(asc(faqs.sortOrder)),
    ]);
    return res.json({ settings: settings ?? null, faqs: faqList });
  } catch (err) {
    return next(err);
  }
});

inboxCallsRouter.patch(
  "/receptionist",
  requirePermission("receptionist_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = z
        .object({
          displayName: z.string().trim().min(2).max(120).optional(),
          greetingEn: z.string().min(2).max(1000).optional(),
          greetingKn: z.string().min(2).max(1000).optional(),
          greetingHi: z.string().min(2).max(1000).optional(),
          tone: z.enum(["warm", "formal", "brief"]).optional(),
          languagesEnabled: z.array(z.enum(["en", "kn", "hi"])).min(1).optional(),
          canBook: z.boolean().optional(),
          canReschedule: z.boolean().optional(),
          canCancel: z.boolean().optional(),
          minLeadMinutes: z.coerce.number().int().min(0).max(1440).optional(),
          maxDaysAhead: z.coerce.number().int().min(1).max(180).optional(),
          handoffKeywords: z.array(z.string().max(60)).optional(),
          afterHoursMessage: z.string().max(1000).optional(),
          emergencyMessage: z.string().max(1000).optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Check receptionist settings.");
      }
      const db = getDbSync();
      await db
        .update(receptionistSettings)
        .set(parsed.data)
        .where(eq(receptionistSettings.orgId, req.org!.id));
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

inboxCallsRouter.post(
  "/receptionist/faqs",
  requirePermission("receptionist_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = z
        .object({
          question: z.string().trim().min(3).max(240),
          answerEn: z.string().trim().min(2).max(1000),
          answerKn: z.string().trim().max(1000).default(""),
          answerHi: z.string().trim().max(1000).default(""),
          keywords: z.array(z.string().max(60)).default([]),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Enter a question and answer.");
      }
      const db = getDbSync();
      const id = crypto.randomUUID();
      await db.insert(faqs).values({
        id,
        orgId: req.org!.id,
        question: parsed.data.question,
        answerEn: parsed.data.answerEn,
        answerKn: parsed.data.answerKn || parsed.data.answerEn,
        answerHi: parsed.data.answerHi || parsed.data.answerEn,
        keywords: parsed.data.keywords,
        isActive: true,
      });
      return res.status(201).json({ id });
    } catch (err) {
      return next(err);
    }
  }
);

inboxCallsRouter.delete(
  "/receptionist/faqs/:id",
  requirePermission("receptionist_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const db = getDbSync();
      await db
        .delete(faqs)
        .where(and(eq(faqs.orgId, req.org!.id), eq(faqs.id, req.params.id)));
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

inboxCallsRouter.post("/receptionist/test", async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = z
      .object({
        message: z.string().trim().min(1).max(1000),
        language: z.enum(["en", "kn", "hi"]).optional(),
        aiState: z.record(z.string(), z.unknown()).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return apiError(res, 400, "VALIDATION_ERROR", "Enter a test message.");
    }

    const { brainResult } = await runReceptionistTurn({
      orgId: req.org!.id,
      channel: "web_chat",
      source: "ai_chat",
      messageBody: parsed.data.message,
      forcedLanguage: parsed.data.language,
      aiState: (parsed.data.aiState as unknown as AiState) ?? { step: "idle" },
      dryRun: true,
    });

    return res.json({
      reply: brainResult.reply,
      quickReplies: brainResult.quickReplies,
      debug: {
        language: brainResult.language,
        intent: brainResult.intent,
        confidence: brainResult.confidence,
        entities: brainResult.entities,
        state: brainResult.newAiState,
        actions: brainResult.actions,
        handoff: brainResult.handoff ?? null,
      },
    });
  } catch (err) {
    return next(err);
  }
});
