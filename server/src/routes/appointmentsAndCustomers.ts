// Design and developed by https://www.mydesignnexus.in/
import crypto from "node:crypto";
import { Router } from "express";
import { and, asc, desc, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDbSync } from "../../db";
import {
  appointmentEvents,
  appointments,
  calls,
  conversations,
  customers,
  services,
  staff,
} from "../../../drizzle/schema";
import {
  appointmentStatusSchema,
  createAppointmentSchema,
  customerCreateSchema,
  formatOrgDateTime,
  maskPhoneNumber,
  normalizeIndianPhone,
  shouldMaskPhone,
  updateAppointmentSchema,
} from "../../../shared/swagata";
import {
  apiError,
  requireAuth,
  requireOrg,
  requirePermission,
  writeAuditLog,
  type AuthenticatedRequest,
} from "../middleware/auth";
import {
  checkStaffOverlap,
  loadOrgSchedulingData,
  notifyOrgStaff,
} from "../receptionist/executor";
import { findSlots, isOrgOpenAt } from "../receptionist/slotFinder";
import {
  cancelRemindersForAppointment,
  scheduleRemindersForAppointment,
} from "../jobs/reminders";
import { SimulatedWhatsApp } from "../channels/adapter";

export const apptCustRouter = Router();
apptCustRouter.use(requireAuth, requireOrg);

// ---------------------------------------------------------------------------
// Availability (SlotFinder)
// ---------------------------------------------------------------------------

apptCustRouter.get("/availability", async (req: AuthenticatedRequest, res, next) => {
  try {
    const serviceId = String(req.query.serviceId ?? "");
    const staffId = req.query.staffId ? String(req.query.staffId) : null;
    const dateStr = String(req.query.date ?? "");
    const ignoreId = req.query.ignoreAppointmentId
      ? String(req.query.ignoreAppointmentId)
      : undefined;

    if (!serviceId || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      return apiError(res, 400, "VALIDATION_ERROR", "Provide serviceId and date (YYYY-MM-DD).");
    }

    const data = await loadOrgSchedulingData(req.org!.id);
    const svc = data.services.find((s) => s.id === serviceId);
    if (!svc) return apiError(res, 404, "NOT_FOUND", "Service not found.");

    const [y, m, d] = dateStr.split("-").map(Number);
    const fromUtc = new Date(Date.UTC(y, m - 1, d, 0, 0, 0) - 5.5 * 3600 * 1000);
    const toUtc = new Date(Date.UTC(y, m - 1, d, 23, 59, 59) - 5.5 * 3600 * 1000);

    const slots = findSlots({
      timezone: data.org.timezone,
      now: new Date(),
      serviceId: svc.id,
      durationMinutes: svc.durationMinutes,
      bufferMinutes: svc.bufferMinutes,
      staffId,
      from: fromUtc,
      to: toUtc,
      minLeadMinutes: 0, // Staff booking dialog can book same-hour slots
      maxDaysAhead: 90,
      businessHours: data.businessHours,
      holidays: data.holidays,
      staffList: data.staffList,
      existingAppointments: data.existingAppointments,
      limit: 24,
      ignoreAppointmentId: ignoreId,
    });

    return res.json({
      data: slots.map((s) => ({
        startsAt: s.startsAt.toISOString(),
        endsAt: s.endsAt.toISOString(),
        staffId: s.staffId,
        staffName: s.staffName,
        label: formatOrgDateTime(s.startsAt, data.org.timezone),
      })),
    });
  } catch (err) {
    return next(err);
  }
});

// ---------------------------------------------------------------------------
// Appointments CRUD & Status Transitions
// ---------------------------------------------------------------------------

apptCustRouter.get("/appointments", async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const orgId = req.org!.id;
    const fromStr = req.query.from ? String(req.query.from) : null;
    const toStr = req.query.to ? String(req.query.to) : null;
    const staffIdFilter = req.query.staffId ? String(req.query.staffId) : null;
    const statusFilter = req.query.status ? String(req.query.status) : null;

    const conditions = [eq(appointments.orgId, orgId)];
    if (fromStr) conditions.push(gte(appointments.startsAt, new Date(fromStr)));
    if (toStr) conditions.push(lte(appointments.startsAt, new Date(toStr)));
    if (staffIdFilter) conditions.push(eq(appointments.staffId, staffIdFilter));
    if (statusFilter) {
      conditions.push(eq(appointments.status, statusFilter as never));
    }
    // Practitioners see only their own appointments
    if (req.membership!.role === "practitioner" && req.membership!.staffId) {
      conditions.push(eq(appointments.staffId, req.membership!.staffId));
    }

    const rows = await db
      .select({
        id: appointments.id,
        customerId: appointments.customerId,
        customerName: customers.fullName,
        customerPhone: customers.phone,
        serviceId: appointments.serviceId,
        serviceName: services.name,
        serviceDuration: services.durationMinutes,
        staffId: appointments.staffId,
        staffName: staff.fullName,
        startsAt: appointments.startsAt,
        endsAt: appointments.endsAt,
        status: appointments.status,
        source: appointments.source,
        afterHours: appointments.afterHours,
        priceInrSnapshot: appointments.priceInrSnapshot,
        notes: appointments.notes,
        cancelReason: appointments.cancelReason,
        conversationId: appointments.conversationId,
        callId: appointments.callId,
        createdAt: appointments.createdAt,
      })
      .from(appointments)
      .innerJoin(customers, eq(customers.id, appointments.customerId))
      .innerJoin(services, eq(services.id, appointments.serviceId))
      .innerJoin(staff, eq(staff.id, appointments.staffId))
      .where(and(...conditions))
      .orderBy(asc(appointments.startsAt))
      .limit(500);

    const mask = shouldMaskPhone(req.membership!.role);
    return res.json({
      data: rows.map((r) => ({
        ...r,
        customerPhone: mask ? maskPhoneNumber(r.customerPhone) : r.customerPhone,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

apptCustRouter.post(
  "/appointments",
  requirePermission("appointments_write"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = createAppointmentSchema.safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Check appointment fields.");
      }

      const db = getDbSync();
      const orgId = req.org!.id;
      const [svc] = await db
        .select()
        .from(services)
        .where(and(eq(services.orgId, orgId), eq(services.id, parsed.data.serviceId), isNull(services.deletedAt)))
        .limit(1);
      if (!svc) return apiError(res, 404, "NOT_FOUND", "Service not found.");

      const [cust] = await db
        .select()
        .from(customers)
        .where(and(eq(customers.orgId, orgId), eq(customers.id, parsed.data.customerId), isNull(customers.deletedAt)))
        .limit(1);
      if (!cust) return apiError(res, 404, "NOT_FOUND", "Customer not found.");

      const [st] = await db
        .select()
        .from(staff)
        .where(and(eq(staff.orgId, orgId), eq(staff.id, parsed.data.staffId)))
        .limit(1);
      if (!st) return apiError(res, 404, "NOT_FOUND", "Staff member not found.");

      const startsAt = new Date(parsed.data.startsAt);
      const endsAt = new Date(startsAt.getTime() + svc.durationMinutes * 60 * 1000);

      const overlaps = await checkStaffOverlap({
        orgId,
        staffId: st.id,
        startsAt,
        endsAt,
      });
      if (overlaps) {
        return apiError(
          res,
          409,
          "SLOT_TAKEN",
          "That slot overlaps an existing appointment for this staff member. Pick another time."
        );
      }

      const apptId = crypto.randomUUID();
      await db.insert(appointments).values({
        id: apptId,
        orgId,
        customerId: cust.id,
        serviceId: svc.id,
        staffId: st.id,
        startsAt,
        endsAt,
        status: "booked",
        source: parsed.data.source ?? "staff",
        afterHours: false,
        bookedByUserId: req.user!.id,
        priceInrSnapshot: svc.priceInr,
        notes: parsed.data.notes ?? null,
      });

      await db.insert(appointmentEvents).values({
        id: crypto.randomUUID(),
        orgId,
        appointmentId: apptId,
        type: "created",
        fromValue: null,
        toValue: `${svc.name} with ${st.fullName}`,
        actorType: "user",
        actorUserId: req.user!.id,
      });

      await scheduleRemindersForAppointment(orgId, apptId);
      await writeAuditLog({
        orgId,
        actorUserId: req.user!.id,
        action: "appointment.created",
        targetType: "appointment",
        targetId: apptId,
        metadata: { service: svc.name, startsAt: startsAt.toISOString() },
        ip: req.ip,
      });

      return res.status(201).json({ id: apptId });
    } catch (err) {
      return next(err);
    }
  }
);

apptCustRouter.patch(
  "/appointments/:id",
  requirePermission("appointments_write"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = updateAppointmentSchema.safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Invalid appointment update.");
      }

      const db = getDbSync();
      const orgId = req.org!.id;
      const [existing] = await db
        .select()
        .from(appointments)
        .where(and(eq(appointments.orgId, orgId), eq(appointments.id, req.params.id)))
        .limit(1);
      if (!existing) return apiError(res, 404, "NOT_FOUND", "Appointment not found.");

      const nextServiceId = parsed.data.serviceId ?? existing.serviceId;
      const nextStaffId = parsed.data.staffId ?? existing.staffId;
      const [svc] = await db
        .select()
        .from(services)
        .where(and(eq(services.orgId, orgId), eq(services.id, nextServiceId)))
        .limit(1);
      if (!svc) return apiError(res, 404, "NOT_FOUND", "Service not found.");

      const nextStartsAt = parsed.data.startsAt
        ? new Date(parsed.data.startsAt)
        : existing.startsAt;
      const nextEndsAt = new Date(nextStartsAt.getTime() + svc.durationMinutes * 60 * 1000);

      // Check business hours & conflicts if time or staff changed
      const timeOrStaffChanged =
        nextStartsAt.getTime() !== existing.startsAt.getTime() ||
        nextStaffId !== existing.staffId;

      if (timeOrStaffChanged) {
        const schedData = await loadOrgSchedulingData(orgId);
        const openAtStart = isOrgOpenAt(
          nextStartsAt,
          schedData.org.timezone,
          schedData.businessHours,
          schedData.holidays
        );
        if (!openAtStart) {
          return apiError(
            res,
            409,
            "OUT_OF_HOURS",
            "That time is outside business hours or during a break/holiday."
          );
        }

        const overlaps = await checkStaffOverlap({
          orgId,
          staffId: nextStaffId,
          startsAt: nextStartsAt,
          endsAt: nextEndsAt,
          ignoreAppointmentId: existing.id,
        });
        if (overlaps) {
          return apiError(
            res,
            409,
            "SLOT_TAKEN",
            "That slot conflicts with another booking for this staff member."
          );
        }
      }

      await db
        .update(appointments)
        .set({
          serviceId: nextServiceId,
          staffId: nextStaffId,
          startsAt: nextStartsAt,
          endsAt: nextEndsAt,
          priceInrSnapshot: svc.priceInr,
          notes: parsed.data.notes !== undefined ? parsed.data.notes : existing.notes,
        })
        .where(eq(appointments.id, existing.id));

      if (timeOrStaffChanged) {
        await db.insert(appointmentEvents).values({
          id: crypto.randomUUID(),
          orgId,
          appointmentId: existing.id,
          type: "rescheduled",
          fromValue: formatOrgDateTime(existing.startsAt, req.org!.timezone),
          toValue: formatOrgDateTime(nextStartsAt, req.org!.timezone),
          actorType: "user",
          actorUserId: req.user!.id,
        });
        await scheduleRemindersForAppointment(orgId, existing.id);

        const [cust] = await db
          .select()
          .from(customers)
          .where(eq(customers.id, existing.customerId))
          .limit(1);
        if (cust) {
          await SimulatedWhatsApp.send({
            orgId,
            channel: "whatsapp",
            to: cust.phone,
            body: `Hi ${cust.fullName.split(" ")[0]}, your ${svc.name} at ${req.org!.name} has been moved to ${formatOrgDateTime(nextStartsAt, req.org!.timezone)}.`,
            relatedType: "appointment",
            relatedId: existing.id,
          });
        }
      }

      await writeAuditLog({
        orgId,
        actorUserId: req.user!.id,
        action: timeOrStaffChanged ? "appointment.rescheduled" : "appointment.updated",
        targetType: "appointment",
        targetId: existing.id,
        metadata: {
          before: { startsAt: existing.startsAt.toISOString(), staffId: existing.staffId },
          after: { startsAt: nextStartsAt.toISOString(), staffId: nextStaffId },
        },
        ip: req.ip,
      });

      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

apptCustRouter.patch(
  "/appointments/:id/status",
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = appointmentStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Invalid status.");
      }

      const db = getDbSync();
      const orgId = req.org!.id;
      const [existing] = await db
        .select()
        .from(appointments)
        .where(and(eq(appointments.orgId, orgId), eq(appointments.id, req.params.id)))
        .limit(1);
      if (!existing) return apiError(res, 404, "NOT_FOUND", "Appointment not found.");

      if (
        req.membership!.role === "practitioner" &&
        req.membership!.staffId &&
        existing.staffId !== req.membership!.staffId
      ) {
        return apiError(res, 403, "FORBIDDEN", "You can only update status on your own appointments.");
      }

      await db
        .update(appointments)
        .set({
          status: parsed.data.status,
          cancelReason:
            parsed.data.status === "cancelled"
              ? parsed.data.cancelReason ?? "Cancelled by staff"
              : existing.cancelReason,
        })
        .where(eq(appointments.id, existing.id));

      await db.insert(appointmentEvents).values({
        id: crypto.randomUUID(),
        orgId,
        appointmentId: existing.id,
        type: "status_changed",
        fromValue: existing.status,
        toValue: parsed.data.status,
        actorType: "user",
        actorUserId: req.user!.id,
      });

      if (parsed.data.status === "cancelled") {
        await cancelRemindersForAppointment(orgId, existing.id);
        await notifyOrgStaff({
          orgId,
          type: "cancellation",
          title: "Appointment cancelled",
          body: `Status changed from ${existing.status} to cancelled.`,
          link: "/app/appointments",
          roles: ["owner", "manager"],
        });
      } else if (parsed.data.status === "completed" || parsed.data.status === "no_show") {
        await scheduleRemindersForAppointment(orgId, existing.id);
        if (parsed.data.status === "no_show") {
          await db
            .update(customers)
            .set({ noShowCount: sql`${customers.noShowCount} + 1` })
            .where(eq(customers.id, existing.customerId));
        } else {
          await db
            .update(customers)
            .set({
              visitCount: sql`${customers.visitCount} + 1`,
              lastVisitAt: new Date(),
            })
            .where(eq(customers.id, existing.customerId));
        }
      }

      await writeAuditLog({
        orgId,
        actorUserId: req.user!.id,
        action: "appointment.status_changed",
        targetType: "appointment",
        targetId: existing.id,
        metadata: { before: { status: existing.status }, after: { status: parsed.data.status } },
        ip: req.ip,
      });

      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

apptCustRouter.get("/appointments/:id/events", async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const events = await db
      .select()
      .from(appointmentEvents)
      .where(
        and(
          eq(appointmentEvents.orgId, req.org!.id),
          eq(appointmentEvents.appointmentId, req.params.id)
        )
      )
      .orderBy(desc(appointmentEvents.createdAt));
    return res.json({ data: events });
  } catch (err) {
    return next(err);
  }
});

// ---------------------------------------------------------------------------
// Customers CRUD, Bulk Tagging, Timeline & UTF-8 CSV Export
// ---------------------------------------------------------------------------

apptCustRouter.get("/customers", async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const orgId = req.org!.id;
    const q = String(req.query.q ?? "").trim().toLowerCase();
    const tag = String(req.query.tag ?? "").trim();
    const page = Math.max(1, Number(req.query.page ?? 1));
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize ?? 25)));

    const all = await db
      .select()
      .from(customers)
      .where(and(eq(customers.orgId, orgId), isNull(customers.deletedAt)))
      .orderBy(desc(customers.createdAt));

    let filtered = all;
    if (q) {
      filtered = filtered.filter(
        (c) =>
          c.fullName.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          (c.email ?? "").toLowerCase().includes(q)
      );
    }
    if (tag) {
      filtered = filtered.filter((c) => Array.isArray(c.tags) && c.tags.includes(tag));
    }

    const total = filtered.length;
    const slice = filtered.slice((page - 1) * pageSize, page * pageSize);
    const mask = shouldMaskPhone(req.membership!.role);

    return res.json({
      data: slice.map((c) => ({
        ...c,
        phone: mask ? maskPhoneNumber(c.phone) : c.phone,
      })),
      page,
      pageSize,
      total,
    });
  } catch (err) {
    return next(err);
  }
});

apptCustRouter.get(
  "/customers/export.csv",
  requirePermission("customers_delete_export"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const db = getDbSync();
      const orgId = req.org!.id;
      const rows = await db
        .select()
        .from(customers)
        .where(and(eq(customers.orgId, orgId), isNull(customers.deletedAt)))
        .orderBy(asc(customers.fullName));

      const escapeCsv = (val: unknown) => {
        const s = String(val ?? "");
        if (/[",\n\r]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
        return s;
      };

      const header = [
        "Full Name",
        "Phone",
        "Email",
        "Preferred Language",
        "Tags",
        "Reminder Consent",
        "Visits",
        "No-shows",
        "Source",
      ].join(",");

      const lines = rows.map((r) =>
        [
          escapeCsv(r.fullName),
          escapeCsv(r.phone),
          escapeCsv(r.email ?? ""),
          escapeCsv(r.preferredLanguage),
          escapeCsv(Array.isArray(r.tags) ? r.tags.join("; ") : ""),
          r.reminderConsent ? "Yes" : "No",
          r.visitCount,
          r.noShowCount,
          escapeCsv(r.source),
        ].join(",")
      );

      // UTF-8 BOM so Excel preserves Kannada and Hindi names cleanly
      const csv = "\uFEFF" + [header, ...lines].join("\r\n");

      await writeAuditLog({
        orgId,
        actorUserId: req.user!.id,
        action: "customers.exported_csv",
        metadata: { count: rows.length },
        ip: req.ip,
      });

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${req.org!.slug}-customers.csv"`
      );
      return res.send(csv);
    } catch (err) {
      return next(err);
    }
  }
);

apptCustRouter.get("/customers/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const orgId = req.org!.id;
    const [cust] = await db
      .select()
      .from(customers)
      .where(
        and(
          eq(customers.orgId, orgId),
          eq(customers.id, req.params.id),
          isNull(customers.deletedAt)
        )
      )
      .limit(1);
    if (!cust) return apiError(res, 404, "NOT_FOUND", "Customer not found.");

    const [custAppts, custConvs, custCalls] = await Promise.all([
      db
        .select({
          id: appointments.id,
          startsAt: appointments.startsAt,
          endsAt: appointments.endsAt,
          status: appointments.status,
          source: appointments.source,
          priceInrSnapshot: appointments.priceInrSnapshot,
          serviceName: services.name,
          staffName: staff.fullName,
        })
        .from(appointments)
        .innerJoin(services, eq(services.id, appointments.serviceId))
        .innerJoin(staff, eq(staff.id, appointments.staffId))
        .where(and(eq(appointments.orgId, orgId), eq(appointments.customerId, cust.id)))
        .orderBy(desc(appointments.startsAt))
        .limit(50),
      db
        .select()
        .from(conversations)
        .where(and(eq(conversations.orgId, orgId), eq(conversations.customerId, cust.id)))
        .orderBy(desc(conversations.lastMessageAt))
        .limit(25),
      db
        .select()
        .from(calls)
        .where(and(eq(calls.orgId, orgId), eq(calls.customerId, cust.id)))
        .orderBy(desc(calls.startedAt))
        .limit(25),
    ]);

    return res.json({
      customer: cust,
      appointments: custAppts,
      conversations: custConvs,
      calls: custCalls,
    });
  } catch (err) {
    return next(err);
  }
});

apptCustRouter.post(
  "/customers",
  requirePermission("customers_write"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = customerCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid customer data.");
      }
      const phone = normalizeIndianPhone(parsed.data.phone);
      if (!phone) {
        return apiError(res, 400, "INVALID_PHONE", "Enter a valid 10-digit Indian mobile number.");
      }
      const db = getDbSync();
      const orgId = req.org!.id;
      const existing = await db
        .select({ id: customers.id })
        .from(customers)
        .where(and(eq(customers.orgId, orgId), eq(customers.phone, phone)))
        .limit(1);
      if (existing.length > 0) {
        return apiError(res, 409, "PHONE_EXISTS", "A record with this phone number already exists.");
      }
      const id = crypto.randomUUID();
      await db.insert(customers).values({
        id,
        orgId,
        fullName: parsed.data.fullName,
        phone,
        email: parsed.data.email || null,
        preferredLanguage: parsed.data.preferredLanguage,
        notes: parsed.data.notes ?? null,
        tags: parsed.data.tags ?? [],
        reminderConsent: parsed.data.reminderConsent,
        source: parsed.data.source,
      });
      return res.status(201).json({ id, phone });
    } catch (err) {
      return next(err);
    }
  }
);

apptCustRouter.patch(
  "/customers/:id",
  requirePermission("customers_write"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = customerCreateSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Invalid customer update.");
      }
      const db = getDbSync();
      const orgId = req.org!.id;
      const [existing] = await db
        .select()
        .from(customers)
        .where(and(eq(customers.orgId, orgId), eq(customers.id, req.params.id), isNull(customers.deletedAt)))
        .limit(1);
      if (!existing) return apiError(res, 404, "NOT_FOUND", "Customer not found.");

      const updates: Record<string, unknown> = { ...parsed.data };
      if (parsed.data.phone) {
        const norm = normalizeIndianPhone(parsed.data.phone);
        if (!norm) return apiError(res, 400, "INVALID_PHONE", "Invalid Indian phone number.");
        updates.phone = norm;
      }
      await db.update(customers).set(updates).where(eq(customers.id, existing.id));
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

apptCustRouter.post(
  "/customers/bulk-tag",
  requirePermission("customers_write"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = z
        .object({
          customerIds: z.array(z.string().min(1)).min(1),
          tag: z.string().trim().min(1).max(40),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Provide customerIds and a tag.");
      }
      const db = getDbSync();
      const orgId = req.org!.id;
      const rows = await db
        .select()
        .from(customers)
        .where(and(eq(customers.orgId, orgId), inArray(customers.id, parsed.data.customerIds)));
      for (const r of rows) {
        const tags = Array.isArray(r.tags) ? Array.from(new Set([...r.tags, parsed.data.tag])) : [parsed.data.tag];
        await db.update(customers).set({ tags }).where(eq(customers.id, r.id));
      }
      return res.json({ ok: true, updated: rows.length });
    } catch (err) {
      return next(err);
    }
  }
);

apptCustRouter.delete(
  "/customers/:id",
  requirePermission("customers_delete_export"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const db = getDbSync();
      const [existing] = await db
        .select()
        .from(customers)
        .where(and(eq(customers.orgId, req.org!.id), eq(customers.id, req.params.id)))
        .limit(1);
      if (!existing) return apiError(res, 404, "NOT_FOUND", "Customer not found.");
      await db
        .update(customers)
        .set({ deletedAt: new Date() })
        .where(eq(customers.id, existing.id));
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

void or;
