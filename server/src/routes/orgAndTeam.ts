// Design and developed by https://www.mydesignnexus.in/
import crypto from "node:crypto";
import { Router } from "express";
import { and, asc, eq, gt, isNull, notInArray } from "drizzle-orm";
import { z } from "zod";
import { getDbSync } from "../../db";
import {
  appointments,
  businessHours,
  holidays,
  invitations,
  memberships,
  organizations,
  services,
  staff,
  staffHours,
  staffServices,
  staffTimeOff,
  users,
} from "../../../drizzle/schema";
import { serviceUpsertSchema } from "../../../shared/swagata";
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
import { resetOrgDemoData } from "../db/seed";
import { SimulatedEmail } from "../channels/adapter";
import { config } from "../config";

export const orgAndTeamRouter = Router();
orgAndTeamRouter.use(requireAuth, requireOrg);

// ---------------------------------------------------------------------------
// Organisation settings, hours, holidays, onboarding, demo reset, delete
// ---------------------------------------------------------------------------

orgAndTeamRouter.get("/org", async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const orgId = req.org!.id;
    const [hours, hols] = await Promise.all([
      db
        .select()
        .from(businessHours)
        .where(eq(businessHours.orgId, orgId))
        .orderBy(asc(businessHours.weekday)),
      db
        .select()
        .from(holidays)
        .where(eq(holidays.orgId, orgId))
        .orderBy(asc(holidays.date)),
    ]);
    return res.json({ org: req.org, hours, holidays: hols });
  } catch (err) {
    return next(err);
  }
});

orgAndTeamRouter.patch(
  "/org",
  requirePermission("org_settings_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = z
        .object({
          name: z.string().trim().min(2).max(160).optional(),
          phone: z.string().trim().max(32).optional(),
          email: z.string().trim().email().optional().or(z.literal("")),
          address: z.string().max(500).optional().nullable(),
          city: z.string().max(100).optional(),
          state: z.string().max(100).optional(),
          postalCode: z.string().max(20).optional(),
          mapsUrl: z.string().max(500).optional().nullable(),
          timezone: z.string().max(64).optional(),
          notificationSettings: z.record(z.string(), z.unknown()).optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Check business details.");
      }
      const db = getDbSync();
      await db
        .update(organizations)
        .set(parsed.data)
        .where(eq(organizations.id, req.org!.id));
      await writeAuditLog({
        orgId: req.org!.id,
        actorUserId: req.user!.id,
        action: "organization.updated",
        targetType: "organization",
        targetId: req.org!.id,
        metadata: { after: parsed.data },
        ip: req.ip,
      });
      const [updated] = await db
        .select()
        .from(organizations)
        .where(eq(organizations.id, req.org!.id))
        .limit(1);
      return res.json({ org: updated });
    } catch (err) {
      return next(err);
    }
  }
);

orgAndTeamRouter.put(
  "/org/hours",
  requirePermission("org_settings_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = z
        .object({
          hours: z.array(
            z.object({
              weekday: z.number().int().min(0).max(6),
              isClosed: z.boolean(),
              opensAt: z.string().nullable(),
              closesAt: z.string().nullable(),
              breakStartsAt: z.string().nullable().optional(),
              breakEndsAt: z.string().nullable().optional(),
            })
          ),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Invalid business hours.");
      }
      const db = getDbSync();
      const orgId = req.org!.id;
      await db.delete(businessHours).where(eq(businessHours.orgId, orgId));
      await db.insert(businessHours).values(
        parsed.data.hours.map((h) => ({
          id: crypto.randomUUID(),
          orgId,
          weekday: h.weekday,
          isClosed: h.isClosed,
          opensAt: h.isClosed ? null : h.opensAt,
          closesAt: h.isClosed ? null : h.closesAt,
          breakStartsAt: h.isClosed ? null : h.breakStartsAt ?? null,
          breakEndsAt: h.isClosed ? null : h.breakEndsAt ?? null,
        }))
      );
      await writeAuditLog({
        orgId,
        actorUserId: req.user!.id,
        action: "organization.hours_updated",
        ip: req.ip,
      });
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

orgAndTeamRouter.post(
  "/org/holidays",
  requirePermission("org_settings_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = z
        .object({
          date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          label: z.string().trim().min(2).max(160),
          isClosed: z.boolean().default(true),
          opensAt: z.string().nullable().optional(),
          closesAt: z.string().nullable().optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Provide a valid date and label.");
      }
      const db = getDbSync();
      const id = crypto.randomUUID();
      await db.insert(holidays).values({
        id,
        orgId: req.org!.id,
        date: parsed.data.date,
        label: parsed.data.label,
        isClosed: parsed.data.isClosed,
        opensAt: parsed.data.isClosed ? null : parsed.data.opensAt ?? null,
        closesAt: parsed.data.isClosed ? null : parsed.data.closesAt ?? null,
      });
      return res.status(201).json({ id });
    } catch (err) {
      return next(err);
    }
  }
);

orgAndTeamRouter.delete(
  "/org/holidays/:id",
  requirePermission("org_settings_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const db = getDbSync();
      await db
        .delete(holidays)
        .where(and(eq(holidays.orgId, req.org!.id), eq(holidays.id, req.params.id)));
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

orgAndTeamRouter.post(
  "/org/onboarding/complete",
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const db = getDbSync();
      await db
        .update(organizations)
        .set({ onboardingCompletedAt: new Date() })
        .where(eq(organizations.id, req.org!.id));
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

orgAndTeamRouter.post(
  "/org/demo-reset",
  requirePermission("demo_reset"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.org!.isDemo) {
        return apiError(res, 400, "NOT_DEMO_ORG", "Only demo workspaces can be reset.");
      }
      await resetOrgDemoData(req.org!.id);
      await writeAuditLog({
        orgId: req.org!.id,
        actorUserId: req.user!.id,
        action: "organization.demo_reset",
        ip: req.ip,
      });
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

orgAndTeamRouter.delete(
  "/org",
  requirePermission("workspace_delete"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const body = z.object({ confirmName: z.string() }).safeParse(req.body);
      if (!body.success || body.data.confirmName !== req.org!.name) {
        return apiError(
          res,
          400,
          "CONFIRM_NAME_MISMATCH",
          "Type the exact workspace name to confirm deletion."
        );
      }
      if (req.org!.isDemo) {
        return apiError(
          res,
          400,
          "DEMO_PROTECTED",
          "Seeded demo workspaces cannot be permanently deleted. Use Reset demo data instead."
        );
      }
      const db = getDbSync();
      await db.delete(memberships).where(eq(memberships.orgId, req.org!.id));
      await db.delete(organizations).where(eq(organizations.id, req.org!.id));
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

// ---------------------------------------------------------------------------
// Services CRUD & Reorder
// ---------------------------------------------------------------------------

orgAndTeamRouter.get("/services", async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const orgId = req.org!.id;
    const [svcRows, ssRows] = await Promise.all([
      db
        .select()
        .from(services)
        .where(and(eq(services.orgId, orgId), isNull(services.deletedAt)))
        .orderBy(asc(services.sortOrder)),
      db.select().from(staffServices).where(eq(staffServices.orgId, orgId)),
    ]);
    return res.json({
      data: svcRows.map((s) => ({
        ...s,
        staffIds: ssRows.filter((ss) => ss.serviceId === s.id).map((ss) => ss.staffId),
      })),
    });
  } catch (err) {
    return next(err);
  }
});

orgAndTeamRouter.post(
  "/services",
  requirePermission("services_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = serviceUpsertSchema.safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid service.");
      }
      const db = getDbSync();
      const orgId = req.org!.id;
      const id = crypto.randomUUID();
      const existing = await db
        .select({ id: services.id })
        .from(services)
        .where(and(eq(services.orgId, orgId), isNull(services.deletedAt)));

      await db.insert(services).values({
        id,
        orgId,
        name: parsed.data.name,
        description: parsed.data.description ?? null,
        aliases: parsed.data.aliases,
        durationMinutes: parsed.data.durationMinutes,
        bufferMinutes: parsed.data.bufferMinutes,
        priceInr: parsed.data.priceInr,
        isBookableOnline: parsed.data.isBookableOnline,
        sortOrder: existing.length,
      });

      const staffIds = parsed.data.staffIds;
      if (staffIds && staffIds.length > 0) {
        await db.insert(staffServices).values(
          staffIds.map((stId) => ({ orgId, staffId: stId, serviceId: id }))
        );
      } else {
        // Assign all active staff by default
        const allStaff = await db
          .select({ id: staff.id })
          .from(staff)
          .where(eq(staff.orgId, orgId));
        if (allStaff.length > 0) {
          await db.insert(staffServices).values(
            allStaff.map((s) => ({ orgId, staffId: s.id, serviceId: id }))
          );
        }
      }

      await writeAuditLog({
        orgId,
        actorUserId: req.user!.id,
        action: "service.created",
        targetType: "service",
        targetId: id,
        metadata: { name: parsed.data.name, priceInr: parsed.data.priceInr },
        ip: req.ip,
      });

      return res.status(201).json({ id });
    } catch (err) {
      return next(err);
    }
  }
);

orgAndTeamRouter.patch(
  "/services/:id",
  requirePermission("services_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = serviceUpsertSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Invalid service update.");
      }
      const db = getDbSync();
      const orgId = req.org!.id;
      const [existing] = await db
        .select()
        .from(services)
        .where(and(eq(services.orgId, orgId), eq(services.id, req.params.id), isNull(services.deletedAt)))
        .limit(1);
      if (!existing) {
        return apiError(res, 404, "NOT_FOUND", "Service not found.");
      }

      const { staffIds, ...fields } = parsed.data;
      if (Object.keys(fields).length > 0) {
        await db
          .update(services)
          .set(fields)
          .where(and(eq(services.orgId, orgId), eq(services.id, existing.id)));
      }
      if (staffIds) {
        await db
          .delete(staffServices)
          .where(and(eq(staffServices.orgId, orgId), eq(staffServices.serviceId, existing.id)));
        if (staffIds.length > 0) {
          await db.insert(staffServices).values(
            staffIds.map((stId) => ({ orgId, staffId: stId, serviceId: existing.id }))
          );
        }
      }
      await writeAuditLog({
        orgId,
        actorUserId: req.user!.id,
        action: "service.updated",
        targetType: "service",
        targetId: existing.id,
        metadata: { before: { name: existing.name, priceInr: existing.priceInr }, after: fields },
        ip: req.ip,
      });
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

orgAndTeamRouter.post(
  "/services/reorder",
  requirePermission("services_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = z.object({ orderedIds: z.array(z.string().min(1)) }).safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Provide orderedIds.");
      }
      const db = getDbSync();
      const orgId = req.org!.id;
      for (let i = 0; i < parsed.data.orderedIds.length; i++) {
        await db
          .update(services)
          .set({ sortOrder: i })
          .where(and(eq(services.orgId, orgId), eq(services.id, parsed.data.orderedIds[i])));
      }
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

orgAndTeamRouter.delete(
  "/services/:id",
  requirePermission("services_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const db = getDbSync();
      const orgId = req.org!.id;
      const futureAppts = await db
        .select({ id: appointments.id })
        .from(appointments)
        .where(
          and(
            eq(appointments.orgId, orgId),
            eq(appointments.serviceId, req.params.id),
            gt(appointments.startsAt, new Date()),
            notInArray(appointments.status, ["cancelled", "no_show"])
          )
        )
        .limit(1);
      if (futureAppts.length > 0) {
        return apiError(
          res,
          409,
          "SERVICE_HAS_FUTURE_APPOINTMENTS",
          "Cannot delete this service while future appointments are booked for it."
        );
      }
      await db
        .update(services)
        .set({ deletedAt: new Date() })
        .where(and(eq(services.orgId, orgId), eq(services.id, req.params.id)));
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

// ---------------------------------------------------------------------------
// Team Members, Invitations & Bookable Staff
// ---------------------------------------------------------------------------

orgAndTeamRouter.get("/team", async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const orgId = req.org!.id;
    const [memRows, invRows, stRows, shRows, stoRows, ssRows] = await Promise.all([
      db
        .select({
          id: memberships.id,
          userId: memberships.userId,
          role: memberships.role,
          staffId: memberships.staffId,
          status: memberships.status,
          fullName: users.fullName,
          email: users.email,
          lastLoginAt: users.lastLoginAt,
        })
        .from(memberships)
        .innerJoin(users, eq(users.id, memberships.userId))
        .where(eq(memberships.orgId, orgId)),
      db
        .select()
        .from(invitations)
        .where(and(eq(invitations.orgId, orgId), isNull(invitations.acceptedAt))),
      db
        .select()
        .from(staff)
        .where(eq(staff.orgId, orgId))
        .orderBy(asc(staff.sortOrder)),
      db.select().from(staffHours).where(eq(staffHours.orgId, orgId)),
      db.select().from(staffTimeOff).where(eq(staffTimeOff.orgId, orgId)),
      db.select().from(staffServices).where(eq(staffServices.orgId, orgId)),
    ]);

    return res.json({
      members: memRows,
      invitations: invRows,
      staff: stRows.map((s) => ({
        ...s,
        hours: shRows.filter((h) => h.staffId === s.id),
        timeOff: stoRows.filter((t) => t.staffId === s.id),
        serviceIds: ssRows.filter((ss) => ss.staffId === s.id).map((ss) => ss.serviceId),
      })),
    });
  } catch (err) {
    return next(err);
  }
});

orgAndTeamRouter.post(
  "/team/invitations",
  requirePermission("invites_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = z
        .object({
          email: z.string().trim().email(),
          role: z.enum(["owner", "manager", "front_desk", "practitioner"]),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Enter a valid email and role.");
      }
      const db = getDbSync();
      const orgId = req.org!.id;
      const rawToken = generateToken();
      const id = crypto.randomUUID();
      await db.insert(invitations).values({
        id,
        orgId,
        email: parsed.data.email.toLowerCase(),
        role: parsed.data.role,
        tokenHash: hashToken(rawToken),
        invitedBy: req.user!.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });

      const invitePath = `/invite/${rawToken}`;
      await SimulatedEmail.send({
        orgId,
        channel: "email",
        to: parsed.data.email.toLowerCase(),
        subject: `You're invited to ${req.org!.name} on Swagata Desk`,
        body: `Accept your invitation as ${parsed.data.role}: ${invitePath}`,
        relatedType: "invitation",
        relatedId: id,
      });

      await writeAuditLog({
        orgId,
        actorUserId: req.user!.id,
        action: "invitation.created",
        targetType: "invitation",
        targetId: id,
        metadata: { email: parsed.data.email, role: parsed.data.role },
        ip: req.ip,
      });

      return res.status(201).json({
        id,
        ...(config.DEMO_MODE ? { demoInvitePath: invitePath } : {}),
      });
    } catch (err) {
      return next(err);
    }
  }
);

orgAndTeamRouter.delete(
  "/team/invitations/:id",
  requirePermission("invites_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const db = getDbSync();
      await db
        .delete(invitations)
        .where(and(eq(invitations.orgId, req.org!.id), eq(invitations.id, req.params.id)));
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

orgAndTeamRouter.patch(
  "/team/members/:id",
  requirePermission("invites_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = z
        .object({
          role: z.enum(["owner", "manager", "front_desk", "practitioner"]).optional(),
          status: z.enum(["active", "disabled"]).optional(),
          staffId: z.string().nullable().optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Invalid member update.");
      }
      const db = getDbSync();
      const [existing] = await db
        .select()
        .from(memberships)
        .where(and(eq(memberships.orgId, req.org!.id), eq(memberships.id, req.params.id)))
        .limit(1);
      if (!existing) return apiError(res, 404, "NOT_FOUND", "Member not found.");
      await db
        .update(memberships)
        .set(parsed.data)
        .where(eq(memberships.id, existing.id));
      await writeAuditLog({
        orgId: req.org!.id,
        actorUserId: req.user!.id,
        action: "member.role_changed",
        targetType: "membership",
        targetId: existing.id,
        metadata: { before: { role: existing.role, status: existing.status }, after: parsed.data },
        ip: req.ip,
      });
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

orgAndTeamRouter.post(
  "/staff",
  requirePermission("team_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = z
        .object({
          fullName: z.string().trim().min(2).max(160),
          title: z.string().trim().max(120).default(""),
          languages: z.array(z.enum(["en", "kn", "hi"])).default(["en"]),
          serviceIds: z.array(z.string()).optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Provide staff name and details.");
      }
      const db = getDbSync();
      const orgId = req.org!.id;
      const id = crypto.randomUUID();
      await db.insert(staff).values({
        id,
        orgId,
        fullName: parsed.data.fullName,
        title: parsed.data.title,
        languages: parsed.data.languages,
        isActive: true,
      });

      // Default staff hours match org business hours
      const bh = await db
        .select()
        .from(businessHours)
        .where(eq(businessHours.orgId, orgId));
      const sh = bh
        .filter((h) => !h.isClosed && h.opensAt && h.closesAt)
        .map((h) => ({
          id: crypto.randomUUID(),
          orgId,
          staffId: id,
          weekday: h.weekday,
          startsAt: h.opensAt!,
          endsAt: h.closesAt!,
        }));
      if (sh.length > 0) await db.insert(staffHours).values(sh);

      const svcIds =
        parsed.data.serviceIds ??
        (
          await db
            .select({ id: services.id })
            .from(services)
            .where(and(eq(services.orgId, orgId), isNull(services.deletedAt)))
        ).map((s) => s.id);
      if (svcIds.length > 0) {
        await db
          .insert(staffServices)
          .values(svcIds.map((serviceId) => ({ orgId, staffId: id, serviceId })));
      }
      return res.status(201).json({ id });
    } catch (err) {
      return next(err);
    }
  }
);

orgAndTeamRouter.patch(
  "/staff/:id",
  requirePermission("team_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = z
        .object({
          fullName: z.string().trim().min(2).max(160).optional(),
          title: z.string().trim().max(120).optional(),
          languages: z.array(z.enum(["en", "kn", "hi"])).optional(),
          isActive: z.boolean().optional(),
          serviceIds: z.array(z.string()).optional(),
          hours: z
            .array(
              z.object({
                weekday: z.number().int().min(0).max(6),
                startsAt: z.string(),
                endsAt: z.string(),
              })
            )
            .optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Invalid staff update.");
      }
      const db = getDbSync();
      const orgId = req.org!.id;
      const [existing] = await db
        .select()
        .from(staff)
        .where(and(eq(staff.orgId, orgId), eq(staff.id, req.params.id)))
        .limit(1);
      if (!existing) return apiError(res, 404, "NOT_FOUND", "Staff member not found.");

      const { serviceIds, hours, ...fields } = parsed.data;
      if (Object.keys(fields).length > 0) {
        await db.update(staff).set(fields).where(eq(staff.id, existing.id));
      }
      if (serviceIds) {
        await db
          .delete(staffServices)
          .where(and(eq(staffServices.orgId, orgId), eq(staffServices.staffId, existing.id)));
        if (serviceIds.length > 0) {
          await db.insert(staffServices).values(
            serviceIds.map((serviceId) => ({ orgId, staffId: existing.id, serviceId }))
          );
        }
      }
      if (hours) {
        await db
          .delete(staffHours)
          .where(and(eq(staffHours.orgId, orgId), eq(staffHours.staffId, existing.id)));
        if (hours.length > 0) {
          await db.insert(staffHours).values(
            hours.map((h) => ({
              id: crypto.randomUUID(),
              orgId,
              staffId: existing.id,
              weekday: h.weekday,
              startsAt: h.startsAt,
              endsAt: h.endsAt,
            }))
          );
        }
      }
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

orgAndTeamRouter.post(
  "/staff/:id/time-off",
  requirePermission("team_manage"),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = z
        .object({
          startsAt: z.string().datetime(),
          endsAt: z.string().datetime(),
          reason: z.string().max(240).optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        return apiError(res, 400, "VALIDATION_ERROR", "Provide valid time-off dates.");
      }
      const db = getDbSync();
      const id = crypto.randomUUID();
      await db.insert(staffTimeOff).values({
        id,
        orgId: req.org!.id,
        staffId: req.params.id,
        startsAt: new Date(parsed.data.startsAt),
        endsAt: new Date(parsed.data.endsAt),
        reason: parsed.data.reason ?? null,
      });
      return res.status(201).json({ id });
    } catch (err) {
      return next(err);
    }
  }
);
