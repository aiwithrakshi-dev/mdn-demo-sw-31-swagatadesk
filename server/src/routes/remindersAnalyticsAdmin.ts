// Design and developed by https://www.mydesignnexus.in/
import crypto from "node:crypto";
import { Router } from "express";
import { and, asc, desc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { getDbSync } from "../../db";
import {
  appointments,
  auditLogs,
  calls,
  conversations,
  customers,
  jobRuns,
  memberships,
  notifications,
  organizations,
  outboxMessages,
  reminderRules,
  reminders,
  services,
  staff,
  users,
} from "../../../drizzle/schema";
import {
  apiError,
  requireAuth,
  requireOrg,
  requirePermission,
  requirePlatformAdmin,
  type AuthenticatedRequest,
} from "../middleware/auth";
import { dispatchReminderById, runReminderJob } from "../jobs/reminders";
import { getZonedParts } from "../receptionist/slotFinder";
import { hasPermission } from "../../../shared/swagata";

export const workspaceExtrasRouter = Router();
export const adminRouter = Router();

// ---------------------------------------------------------------------------
// Authenticated Workspace Routes
// ---------------------------------------------------------------------------

workspaceExtrasRouter.use(requireAuth, requireOrg);

// Dashboard summary
workspaceExtrasRouter.get("/dashboard", async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const orgId = req.org!.id;
    const now = new Date();
    const isPractitioner = req.membership!.role === "practitioner";
    const practStaffId = req.membership!.staffId;

    // Today boundaries in IST (+05:30)
    const istNow = new Date(now.getTime() + 5.5 * 3600 * 1000);
    const todayStart = new Date(
      Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate(), 0, 0, 0) -
        5.5 * 3600 * 1000
    );
    const todayEnd = new Date(todayStart.getTime() + 24 * 3600 * 1000);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 3600 * 1000);
    const monthAgo = new Date(now.getTime() - 30 * 24 * 3600 * 1000);

    const apptConds = [eq(appointments.orgId, orgId), gte(appointments.startsAt, monthAgo)];
    if (isPractitioner && practStaffId) {
      apptConds.push(eq(appointments.staffId, practStaffId));
    }

    const [recentAppts, todayRows, needsHumanConvs, missedCalls, skippedRems, recentAudit] =
      await Promise.all([
        db
          .select({
            id: appointments.id,
            startsAt: appointments.startsAt,
            status: appointments.status,
            source: appointments.source,
            afterHours: appointments.afterHours,
            priceInrSnapshot: appointments.priceInrSnapshot,
          })
          .from(appointments)
          .where(and(...apptConds)),
        db
          .select({
            id: appointments.id,
            startsAt: appointments.startsAt,
            endsAt: appointments.endsAt,
            status: appointments.status,
            source: appointments.source,
            afterHours: appointments.afterHours,
            customerName: customers.fullName,
            serviceName: services.name,
            staffName: staff.fullName,
          })
          .from(appointments)
          .innerJoin(customers, eq(customers.id, appointments.customerId))
          .innerJoin(services, eq(services.id, appointments.serviceId))
          .innerJoin(staff, eq(staff.id, appointments.staffId))
          .where(
            and(
              eq(appointments.orgId, orgId),
              gte(appointments.startsAt, todayStart),
              lte(appointments.startsAt, todayEnd),
              ...(isPractitioner && practStaffId
                ? [eq(appointments.staffId, practStaffId)]
                : [])
            )
          )
          .orderBy(asc(appointments.startsAt)),
        db
          .select({
            id: conversations.id,
            lastMessagePreview: conversations.lastMessagePreview,
            lastMessageAt: conversations.lastMessageAt,
            priority: conversations.priority,
            channel: conversations.channel,
            customerName: customers.fullName,
          })
          .from(conversations)
          .leftJoin(customers, eq(customers.id, conversations.customerId))
          .where(and(eq(conversations.orgId, orgId), eq(conversations.status, "needs_human")))
          .orderBy(desc(conversations.lastMessageAt))
          .limit(8),
        db
          .select({
            id: calls.id,
            fromNumber: calls.fromNumber,
            startedAt: calls.startedAt,
            summary: calls.summary,
          })
          .from(calls)
          .where(and(eq(calls.orgId, orgId), eq(calls.outcome, "missed")))
          .orderBy(desc(calls.startedAt))
          .limit(5),
        db
          .select({
            id: reminders.id,
            skipReason: reminders.skipReason,
            scheduledFor: reminders.scheduledFor,
            channel: reminders.channel,
          })
          .from(reminders)
          .where(and(eq(reminders.orgId, orgId), eq(reminders.status, "skipped")))
          .orderBy(desc(reminders.scheduledFor))
          .limit(5),
        db
          .select()
          .from(auditLogs)
          .where(and(eq(auditLogs.orgId, orgId), eq(auditLogs.actorType, "ai")))
          .orderBy(desc(auditLogs.createdAt))
          .limit(10),
      ]);

    const aiThisWeek = recentAppts.filter(
      (a) =>
        (a.source === "ai_chat" || a.source === "ai_call") &&
        a.startsAt.getTime() >= weekAgo.getTime()
    );
    const afterHoursThisWeek = aiThisWeek.filter((a) => a.afterHours).length;
    const past30 = recentAppts.filter((a) => a.startsAt.getTime() < now.getTime());
    const noShows30 = past30.filter((a) => a.status === "no_show").length;
    const noShowRate =
      past30.length > 0 ? Math.round((noShows30 / past30.length) * 1000) / 10 : 0;

    // 30-day series split AI vs Staff
    const seriesMap = new Map<string, { date: string; ai: number; staff: number }>();
    for (let d = 29; d >= 0; d--) {
      const dt = new Date(todayStart.getTime() - d * 24 * 3600 * 1000);
      const label = new Date(dt.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
      seriesMap.set(label, { date: label, ai: 0, staff: 0 });
    }
    for (const a of recentAppts) {
      const label = new Date(a.startsAt.getTime() + 5.5 * 3600 * 1000)
        .toISOString()
        .slice(0, 10);
      const bucket = seriesMap.get(label);
      if (bucket) {
        if (a.source === "ai_chat" || a.source === "ai_call") bucket.ai++;
        else bucket.staff++;
      }
    }

    return res.json({
      kpis: {
        todayAppointments: todayRows.length,
        bookedByAiThisWeek: aiThisWeek.length,
        afterHoursSavesThisWeek: afterHoursThisWeek,
        needsHumanNow: needsHumanConvs.length,
        noShowRate30d: noShowRate,
      },
      todayTimeline: todayRows,
      needsAttention: {
        conversations: needsHumanConvs,
        missedCalls,
        skippedReminders: skippedRems,
      },
      bookingsSeries30d: Array.from(seriesMap.values()),
      recentAiActivity: recentAudit,
    });
  } catch (err) {
    return next(err);
  }
});

// Reminders Rules & Log
workspaceExtrasRouter.get("/reminders", async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const orgId = req.org!.id;
    const statusFilter = req.query.status ? String(req.query.status) : null;
    const [rules, logRows] = await Promise.all([
      db.select().from(reminderRules).where(eq(reminderRules.orgId, orgId)),
      db
        .select({
          id: reminders.id,
          ruleId: reminders.ruleId,
          appointmentId: reminders.appointmentId,
          customerId: reminders.customerId,
          customerName: customers.fullName,
          channel: reminders.channel,
          scheduledFor: reminders.scheduledFor,
          sentAt: reminders.sentAt,
          status: reminders.status,
          skipReason: reminders.skipReason,
          renderedBody: reminders.renderedBody,
        })
        .from(reminders)
        .innerJoin(customers, eq(customers.id, reminders.customerId))
        .where(
          and(
            eq(reminders.orgId, orgId),
            ...(statusFilter && statusFilter !== "all"
              ? [eq(reminders.status, statusFilter as never)]
              : [])
          )
        )
        .orderBy(desc(reminders.scheduledFor))
        .limit(100),
    ]);
    return res.json({ rules, logs: logRows });
  } catch (err) {
    return next(err);
  }
});

workspaceExtrasRouter.patch(
  "/reminders/rules/:id",
  requirePermission("reminders_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = z
        .object({
          name: z.string().trim().min(2).max(160).optional(),
          isActive: z.boolean().optional(),
          offsetMinutes: z.coerce.number().int().min(0).max(10080).optional(),
          channel: z.enum(["whatsapp", "sms", "email"]).optional(),
          templateEn: z.string().min(5).max(1000).optional(),
          templateKn: z.string().min(5).max(1000).optional(),
          templateHi: z.string().min(5).max(1000).optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Check reminder rule fields.");
      }
      const db = getDbSync();
      await db
        .update(reminderRules)
        .set(parsed.data)
        .where(and(eq(reminderRules.orgId, req.org!.id), eq(reminderRules.id, req.params.id)));
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

workspaceExtrasRouter.post(
  "/reminders/:id/send-now",
  requirePermission("reminders_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await dispatchReminderById(req.org!.id, req.params.id);
      if (!result) return apiError(res, 404, "NOT_FOUND", "Reminder not found.");
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  }
);

// Analytics with period comparison
workspaceExtrasRouter.get("/analytics", async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const orgId = req.org!.id;
    const days = Math.min(180, Math.max(1, Number(req.query.days ?? 30)));
    const canSeeRevenue = hasPermission(
      req.membership!.role,
      Boolean(req.user!.isPlatformAdmin),
      "analytics_revenue"
    );

    const end = req.query.to ? new Date(String(req.query.to)) : new Date();
    const start = req.query.from
      ? new Date(String(req.query.from))
      : new Date(end.getTime() - days * 24 * 3600 * 1000);
    const spanMs = end.getTime() - start.getTime();
    const prevStart = new Date(start.getTime() - spanMs);

    const [apptRows, convRows, callRows, svcRows] = await Promise.all([
      db
        .select()
        .from(appointments)
        .where(
          and(
            eq(appointments.orgId, orgId),
            gte(appointments.startsAt, prevStart),
            lte(appointments.startsAt, end)
          )
        ),
      db
        .select()
        .from(conversations)
        .where(
          and(
            eq(conversations.orgId, orgId),
            gte(conversations.lastMessageAt, prevStart),
            lte(conversations.lastMessageAt, end)
          )
        ),
      db
        .select()
        .from(calls)
        .where(
          and(
            eq(calls.orgId, orgId),
            gte(calls.startedAt, prevStart),
            lte(calls.startedAt, end)
          )
        ),
      db.select().from(services).where(eq(services.orgId, orgId)),
    ]);

    const svcNameMap = new Map(svcRows.map((s) => [s.id, s.name]));

    const summarize = (fromMs: number, toMs: number) => {
      const a = apptRows.filter(
        (x) => x.startsAt.getTime() >= fromMs && x.startsAt.getTime() <= toMs
      );
      const c = convRows.filter(
        (x) => x.lastMessageAt.getTime() >= fromMs && x.lastMessageAt.getTime() <= toMs
      );
      const cl = callRows.filter(
        (x) => x.startedAt.getTime() >= fromMs && x.startedAt.getTime() <= toMs
      );

      const aiHandledConvs = c.filter((x) => x.handledBy === "ai").length;
      const aiBookings = a.filter((x) => x.source === "ai_chat" || x.source === "ai_call");
      const afterHoursBookings = aiBookings.filter((x) => x.afterHours).length;
      const aiRevenue = aiBookings
        .filter((x) => x.status !== "cancelled" && x.status !== "no_show")
        .reduce((sum, x) => sum + (x.priceInrSnapshot ?? 0), 0);
      const callsAnswered = cl.filter((x) => x.answeredBy !== "missed").length;
      const missedCalls = cl.filter((x) => x.answeredBy === "missed").length;
      const noShows = a.filter((x) => x.status === "no_show").length;

      return {
        aiHandledShare: c.length ? Math.round((aiHandledConvs / c.length) * 1000) / 10 : 0,
        bookingsByAi: aiBookings.length,
        afterHoursBookings,
        estimatedRevenueByAi: canSeeRevenue ? aiRevenue : null,
        callsAnswered,
        missedCalls,
        medianFirstResponseSec: 4,
        noShowRate: a.length ? Math.round((noShows / a.length) * 1000) / 10 : 0,
        totalAppointments: a.length,
      };
    };

    const current = summarize(start.getTime(), end.getTime());
    const previous = summarize(prevStart.getTime(), start.getTime());

    // Time series (daily)
    const curAppts = apptRows.filter((x) => x.startsAt.getTime() >= start.getTime());
    const curConvs = convRows.filter((x) => x.lastMessageAt.getTime() >= start.getTime());

    const dailyMap = new Map<string, { date: string; ai: number; staff: number }>();
    for (const a of curAppts) {
      const key = new Date(a.startsAt.getTime() + 5.5 * 3600 * 1000)
        .toISOString()
        .slice(0, 10);
      const b = dailyMap.get(key) ?? { date: key, ai: 0, staff: 0 };
      if (a.source === "ai_chat" || a.source === "ai_call") b.ai++;
      else b.staff++;
      dailyMap.set(key, b);
    }

    // By channel
    const channelCounts = { whatsapp: 0, web_chat: 0, instagram: 0 };
    for (const c of curConvs) {
      if (c.channel in channelCounts) channelCounts[c.channel]++;
    }

    // Weekday-by-hour heatmap
    const heatmap: Array<{ weekday: number; hour: number; count: number }> = [];
    const hmMap = new Map<string, number>();
    for (const a of curAppts) {
      const z = getZonedParts(a.startsAt, req.org!.timezone);
      const key = `${z.weekday}-${z.hour}`;
      hmMap.set(key, (hmMap.get(key) ?? 0) + 1);
    }
    for (let w = 0; w < 7; w++) {
      for (let h = 6; h <= 21; h++) {
        heatmap.push({ weekday: w, hour: h, count: hmMap.get(`${w}-${h}`) ?? 0 });
      }
    }

    // Top services
    const svcCounts = new Map<string, { name: string; count: number; revenue: number }>();
    for (const a of curAppts) {
      const name = svcNameMap.get(a.serviceId) ?? "Service";
      const cur = svcCounts.get(a.serviceId) ?? { name, count: 0, revenue: 0 };
      cur.count++;
      if (canSeeRevenue && a.status !== "cancelled") cur.revenue += a.priceInrSnapshot ?? 0;
      svcCounts.set(a.serviceId, cur);
    }
    const topServices = Array.from(svcCounts.values())
      .sort((x, y) => y.count - x.count)
      .slice(0, 7);

    // Outcomes
    const outcomeMap = new Map<string, number>();
    for (const c of curConvs) {
      const k = c.outcome ?? "answered";
      outcomeMap.set(k, (outcomeMap.get(k) ?? 0) + 1);
    }
    const outcomes = Array.from(outcomeMap.entries()).map(([outcome, count]) => ({
      outcome,
      count,
    }));

    return res.json({
      range: { from: start.toISOString(), to: end.toISOString(), days },
      canSeeRevenue,
      current,
      previous,
      timeSeries: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
      byChannel: Object.entries(channelCounts).map(([channel, count]) => ({
        channel,
        count,
      })),
      heatmap,
      topServices,
      outcomes,
    });
  } catch (err) {
    return next(err);
  }
});

// Notifications
workspaceExtrasRouter.get("/notifications", async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const rows = await db
      .select()
      .from(notifications)
      .where(
        and(eq(notifications.orgId, req.org!.id), eq(notifications.userId, req.user!.id))
      )
      .orderBy(desc(notifications.createdAt))
      .limit(40);
    return res.json({
      data: rows,
      unreadCount: rows.filter((r) => !r.readAt).length,
    });
  } catch (err) {
    return next(err);
  }
});

workspaceExtrasRouter.post(
  "/notifications/:id/read",
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const db = getDbSync();
      await db
        .update(notifications)
        .set({ readAt: new Date() })
        .where(
          and(
            eq(notifications.orgId, req.org!.id),
            eq(notifications.userId, req.user!.id),
            eq(notifications.id, req.params.id)
          )
        );
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

workspaceExtrasRouter.post(
  "/notifications/read-all",
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const db = getDbSync();
      await db
        .update(notifications)
        .set({ readAt: new Date() })
        .where(
          and(
            eq(notifications.orgId, req.org!.id),
            eq(notifications.userId, req.user!.id),
            isNull(notifications.readAt)
          )
        );
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

// Activity / Audit Logs
workspaceExtrasRouter.get("/activity", async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const orgId = req.org!.id;
    const actionFilter = req.query.action ? String(req.query.action) : null;
    const rows = await db
      .select({
        id: auditLogs.id,
        actorType: auditLogs.actorType,
        actorName: users.fullName,
        action: auditLogs.action,
        targetType: auditLogs.targetType,
        targetId: auditLogs.targetId,
        metadata: auditLogs.metadata,
        ip: auditLogs.ip,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(users, eq(users.id, auditLogs.actorUserId))
      .where(
        and(
          eq(auditLogs.orgId, orgId),
          ...(actionFilter && actionFilter !== "all"
            ? [eq(auditLogs.action, actionFilter)]
            : [])
        )
      )
      .orderBy(desc(auditLogs.createdAt))
      .limit(100);
    return res.json({ data: rows });
  } catch (err) {
    return next(err);
  }
});

// Global Search (Cmd+K)
workspaceExtrasRouter.get("/search", async (req: AuthenticatedRequest, res, next) => {
  try {
    const q = String(req.query.q ?? "").trim().toLowerCase();
    if (!q) return res.json({ customers: [], appointments: [], conversations: [] });

    const db = getDbSync();
    const orgId = req.org!.id;

    const [custRows, apptRows, convRows] = await Promise.all([
      db
        .select({ id: customers.id, fullName: customers.fullName, phone: customers.phone })
        .from(customers)
        .where(and(eq(customers.orgId, orgId), isNull(customers.deletedAt)))
        .limit(200),
      db
        .select({
          id: appointments.id,
          startsAt: appointments.startsAt,
          status: appointments.status,
          customerName: customers.fullName,
          serviceName: services.name,
        })
        .from(appointments)
        .innerJoin(customers, eq(customers.id, appointments.customerId))
        .innerJoin(services, eq(services.id, appointments.serviceId))
        .where(eq(appointments.orgId, orgId))
        .orderBy(desc(appointments.startsAt))
        .limit(100),
      db
        .select({
          id: conversations.id,
          lastMessagePreview: conversations.lastMessagePreview,
          status: conversations.status,
          customerName: customers.fullName,
        })
        .from(conversations)
        .leftJoin(customers, eq(customers.id, conversations.customerId))
        .where(eq(conversations.orgId, orgId))
        .orderBy(desc(conversations.lastMessageAt))
        .limit(100),
    ]);

    return res.json({
      customers: custRows
        .filter(
          (c) =>
            c.fullName.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q)
        )
        .slice(0, 5),
      appointments: apptRows
        .filter(
          (a) =>
            a.customerName.toLowerCase().includes(q) ||
            a.serviceName.toLowerCase().includes(q)
        )
        .slice(0, 5),
      conversations: convRows
        .filter(
          (c) =>
            (c.customerName ?? "").toLowerCase().includes(q) ||
            (c.lastMessagePreview ?? "").toLowerCase().includes(q)
        )
        .slice(0, 5),
    });
  } catch (err) {
    return next(err);
  }
});

// ---------------------------------------------------------------------------
// PLATFORM ADMIN ROUTES (/api/v1/admin/*)
// ---------------------------------------------------------------------------

adminRouter.use(requireAuth, requirePlatformAdmin);

adminRouter.get("/overview", async (_req, res, next) => {
  try {
    const db = getDbSync();
    const [[orgC], [userC], [apptC], [convC], [callC], [outboxC]] = await Promise.all([
      db.select({ c: sql<number>`count(*)` }).from(organizations),
      db.select({ c: sql<number>`count(*)` }).from(users),
      db.select({ c: sql<number>`count(*)` }).from(appointments),
      db.select({ c: sql<number>`count(*)` }).from(conversations),
      db.select({ c: sql<number>`count(*)` }).from(calls),
      db.select({ c: sql<number>`count(*)` }).from(outboxMessages),
    ]);
    return res.json({
      organizations: Number(orgC?.c ?? 0),
      users: Number(userC?.c ?? 0),
      appointments: Number(apptC?.c ?? 0),
      conversations: Number(convC?.c ?? 0),
      calls: Number(callC?.c ?? 0),
      outboxMessages: Number(outboxC?.c ?? 0),
    });
  } catch (err) {
    return next(err);
  }
});

adminRouter.get("/organizations", async (_req, res, next) => {
  try {
    const db = getDbSync();
    const orgs = await db
      .select()
      .from(organizations)
      .orderBy(desc(organizations.createdAt));
    return res.json({ data: orgs });
  } catch (err) {
    return next(err);
  }
});

adminRouter.get("/organizations/:id", async (req, res, next) => {
  try {
    const db = getDbSync();
    const [org] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, req.params.id))
      .limit(1);
    if (!org) return apiError(res, 404, "NOT_FOUND", "Organisation not found.");

    const [[custC], [apptC], [convC], mems] = await Promise.all([
      db.select({ c: sql<number>`count(*)` }).from(customers).where(eq(customers.orgId, org.id)),
      db.select({ c: sql<number>`count(*)` }).from(appointments).where(eq(appointments.orgId, org.id)),
      db.select({ c: sql<number>`count(*)` }).from(conversations).where(eq(conversations.orgId, org.id)),
      db
        .select({
          id: memberships.id,
          role: memberships.role,
          status: memberships.status,
          fullName: users.fullName,
          email: users.email,
        })
        .from(memberships)
        .innerJoin(users, eq(users.id, memberships.userId))
        .where(eq(memberships.orgId, org.id)),
    ]);

    return res.json({
      org,
      stats: {
        customers: Number(custC?.c ?? 0),
        appointments: Number(apptC?.c ?? 0),
        conversations: Number(convC?.c ?? 0),
      },
      members: mems,
    });
  } catch (err) {
    return next(err);
  }
});

adminRouter.get("/users", async (_req, res, next) => {
  try {
    const db = getDbSync();
    const list = await db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        isPlatformAdmin: users.isPlatformAdmin,
        failedLoginCount: users.failedLoginCount,
        lockedUntil: users.lockedUntil,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt));
    return res.json({ data: list });
  } catch (err) {
    return next(err);
  }
});

adminRouter.post("/users/:id/unlock", async (req, res, next) => {
  try {
    const db = getDbSync();
    await db
      .update(users)
      .set({ failedLoginCount: 0, lockedUntil: null })
      .where(eq(users.id, req.params.id));
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

adminRouter.get("/system", async (_req, res, next) => {
  try {
    const db = getDbSync();
    const [runs, outbox] = await Promise.all([
      db.select().from(jobRuns).orderBy(desc(jobRuns.startedAt)).limit(48),
      db.select().from(outboxMessages).orderBy(desc(outboxMessages.createdAt)).limit(60),
    ]);
    return res.json({
      health: { status: "ok", uptimeSeconds: Math.round(process.uptime()) },
      jobRuns: runs,
      outbox,
    });
  } catch (err) {
    return next(err);
  }
});

adminRouter.post("/system/run-reminders", async (_req, res, next) => {
  try {
    const result = await runReminderJob();
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});
