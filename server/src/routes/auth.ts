// Design and developed by https://www.mydesignnexus.in/
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { getDbSync } from "../../db";
import {
  businessHours,
  faqs,
  invitations,
  memberships,
  organizations,
  passwordResetTokens,
  receptionistSettings,
  reminderRules,
  services,
  sessions,
  staff,
  staffHours,
  staffServices,
  users,
} from "../../../drizzle/schema";
import {
  forgotPasswordSchema,
  loginSchema,
  passwordSchema,
  resetPasswordSchema,
  signupSchema,
} from "../../../shared/swagata";
import {
  getDefaultFaqs,
  getDefaultHours,
  getDefaultReceptionistSettings,
  getDefaultReminderRules,
  getDefaultServices,
} from "../db/defaults";
import {
  apiError,
  clearSessionCookie,
  generateToken,
  hashToken,
  requireAuth,
  setSessionCookie,
  writeAuditLog,
  type AuthenticatedRequest,
} from "../middleware/auth";
import { SimulatedEmail } from "../channels/adapter";
import { config } from "../config";
import { z } from "zod";

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === "test" ? 100 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: "RATE_LIMITED",
      message: "Too many sign-in attempts. Please wait a few minutes.",
    },
  },
});

const signupLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: process.env.NODE_ENV === "test" ? 100 : 15,
  standardHeaders: true,
  legacyHeaders: false,
});

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `${base || "desk"}-${crypto.randomBytes(2).toString("hex")}`;
}

async function createSessionForUser(
  req: AuthenticatedRequest,
  userId: string,
  activeOrgId: string | null
) {
  const db = getDbSync();
  const rawToken = generateToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const sessionId = crypto.randomUUID();
  await db.insert(sessions).values({
    id: sessionId,
    userId,
    tokenHash,
    activeOrgId,
    userAgent: String(req.headers["user-agent"] ?? "").slice(0, 500),
    ip: req.ip ?? null,
    expiresAt,
  });
  return { rawToken, sessionId };
}

authRouter.post("/signup", signupLimiter, async (req, res, next) => {
  try {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        fields[issue.path.join(".")] = issue.message;
      }
      return apiError(res, 400, "VALIDATION_ERROR", "Please check the form fields.", fields);
    }

    const db = getDbSync();
    const email = parsed.data.email.toLowerCase();
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existing.length > 0) {
      return apiError(res, 409, "EMAIL_EXISTS", "An account with this email already exists.");
    }

    const userId = crypto.randomUUID();
    const orgId = crypto.randomUUID();
    const slug = slugify(parsed.data.businessName);
    const passwordHash = await bcrypt.hash(parsed.data.password, 10);

    await db.insert(users).values({
      id: userId,
      email,
      passwordHash,
      fullName: parsed.data.fullName,
      isPlatformAdmin: false,
      emailVerifiedAt: new Date(),
    });

    await db.insert(organizations).values({
      id: orgId,
      name: parsed.data.businessName,
      slug,
      type: parsed.data.businessType,
      timezone: config.DEFAULT_TIMEZONE,
      phone: "+91 90000 09900",
      email,
      city: "Bengaluru",
      state: "Karnataka",
      isDemo: false,
      notificationSettings: {
        needs_human: { inApp: true, email: true },
        ai_booking: { inApp: true, email: false },
      },
    });

    await db.insert(memberships).values({
      id: crypto.randomUUID(),
      orgId,
      userId,
      role: "owner",
      status: "active",
    });

    // Seed type-specific defaults (hours, services, staff member, FAQs, reminders, receptionist)
    const hoursList = getDefaultHours(parsed.data.businessType);
    await db.insert(businessHours).values(
      hoursList.map((h) => ({ id: crypto.randomUUID(), orgId, ...h }))
    );

    const svcDefaults = getDefaultServices(parsed.data.businessType);
    const svcRows = svcDefaults.map((s, i) => ({
      id: crypto.randomUUID(),
      orgId,
      ...s,
      isBookableOnline: true,
      sortOrder: i,
    }));
    await db.insert(services).values(svcRows);

    // Create owner as initial bookable staff member
    const staffId = crypto.randomUUID();
    await db.insert(staff).values({
      id: staffId,
      orgId,
      fullName: parsed.data.fullName,
      title:
        parsed.data.businessType === "clinic"
          ? "Lead doctor"
          : parsed.data.businessType === "salon"
          ? "Lead stylist"
          : "Head trainer",
      languages: ["en", "kn", "hi"],
      isActive: true,
      sortOrder: 0,
    });
    const stHours = hoursList
      .filter((h) => !h.isClosed && h.opensAt && h.closesAt)
      .map((h) => ({
        id: crypto.randomUUID(),
        orgId,
        staffId,
        weekday: h.weekday,
        startsAt: h.opensAt!,
        endsAt: h.closesAt!,
      }));
    if (stHours.length > 0) await db.insert(staffHours).values(stHours);
    await db.insert(staffServices).values(
      svcRows.map((s) => ({ orgId, staffId, serviceId: s.id }))
    );

    await db
      .insert(receptionistSettings)
      .values(
        getDefaultReceptionistSettings(
          orgId,
          parsed.data.businessName,
          parsed.data.businessType
        )
      );
    await db.insert(faqs).values(
      getDefaultFaqs(parsed.data.businessType, parsed.data.businessName).map((f, i) => ({
        id: crypto.randomUUID(),
        orgId,
        ...f,
        isActive: true,
        sortOrder: i,
      }))
    );
    await db.insert(reminderRules).values(getDefaultReminderRules(orgId));

    const { rawToken } = await createSessionForUser(req as AuthenticatedRequest, userId, orgId);
    setSessionCookie(res, req, rawToken);

    await writeAuditLog({
      orgId,
      actorUserId: userId,
      action: "auth.signup",
      targetType: "organization",
      targetId: orgId,
      ip: req.ip,
    });

    return res.status(201).json({
      user: {
        id: userId,
        email,
        fullName: parsed.data.fullName,
        isPlatformAdmin: false,
      },
      organization: {
        id: orgId,
        name: parsed.data.businessName,
        slug,
        type: parsed.data.businessType,
        onboardingCompletedAt: null,
      },
    });
  } catch (err) {
    return next(err);
  }
});

authRouter.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return apiError(res, 400, "VALIDATION_ERROR", "Enter your email and password.");
    }
    const db = getDbSync();
    const email = parsed.data.email.toLowerCase();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      return apiError(res, 401, "INVALID_CREDENTIALS", "Incorrect email or password.");
    }

    const now = new Date();
    if (user.lockedUntil && user.lockedUntil.getTime() > now.getTime()) {
      return apiError(
        res,
        423,
        "ACCOUNT_LOCKED",
        "Too many attempts. Try again in 15 minutes."
      );
    }

    const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!ok) {
      const nextCount = (user.failedLoginCount ?? 0) + 1;
      const shouldLock = nextCount >= 5;
      const lockedUntil = shouldLock
        ? new Date(now.getTime() + 15 * 60 * 1000)
        : null;

      await db
        .update(users)
        .set({
          failedLoginCount: nextCount,
          lockedUntil,
        })
        .where(eq(users.id, user.id));

      const mems = await db
        .select({ orgId: memberships.orgId })
        .from(memberships)
        .where(eq(memberships.userId, user.id))
        .limit(1);
      if (mems[0]) {
        await writeAuditLog({
          orgId: mems[0].orgId,
          actorUserId: user.id,
          action: "auth.login_failed",
          metadata: { attempt: nextCount, locked: shouldLock },
          ip: req.ip,
        });
      }

      if (shouldLock) {
        return apiError(
          res,
          423,
          "ACCOUNT_LOCKED",
          "Too many attempts. Try again in 15 minutes."
        );
      }
      return apiError(res, 401, "INVALID_CREDENTIALS", "Incorrect email or password.");
    }

    // Success: reset failed counter
    await db
      .update(users)
      .set({ failedLoginCount: 0, lockedUntil: null, lastLoginAt: now })
      .where(eq(users.id, user.id));

    const memRows = await db
      .select({
        orgId: memberships.orgId,
        role: memberships.role,
      })
      .from(memberships)
      .where(and(eq(memberships.userId, user.id), eq(memberships.status, "active")));

    const defaultOrgId = memRows[0]?.orgId ?? null;
    const { rawToken } = await createSessionForUser(
      req as AuthenticatedRequest,
      user.id,
      defaultOrgId
    );
    setSessionCookie(res, req, rawToken);

    if (defaultOrgId) {
      await writeAuditLog({
        orgId: defaultOrgId,
        actorUserId: user.id,
        action: "auth.login_success",
        ip: req.ip,
      });
    }

    return res.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        isPlatformAdmin: user.isPlatformAdmin,
        themePreference: user.themePreference,
      },
      activeOrgId: defaultOrgId,
    });
  } catch (err) {
    return next(err);
  }
});

authRouter.post("/logout", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    if (req.session) {
      await db
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(eq(sessions.id, req.session.id));
    }
    clearSessionCookie(res, req);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

authRouter.get("/me", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const activeOrgId =
      req.session?.activeOrgId ?? req.memberships?.[0]?.orgId ?? null;
    let activeOrg = null;
    if (activeOrgId) {
      const [o] = await db
        .select()
        .from(organizations)
        .where(eq(organizations.id, activeOrgId))
        .limit(1);
      activeOrg = o ?? null;
    }
    const activeMembership =
      req.memberships?.find((m) => m.orgId === activeOrgId) ?? null;

    return res.json({
      user: {
        id: req.user!.id,
        email: req.user!.email,
        fullName: req.user!.fullName,
        isPlatformAdmin: req.user!.isPlatformAdmin,
        themePreference: req.user!.themePreference,
      },
      memberships: req.memberships ?? [],
      activeOrg,
      activeMembership,
      demoMode: config.DEMO_MODE,
    });
  } catch (err) {
    return next(err);
  }
});

authRouter.post("/switch-org", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = z.object({ orgId: z.string().min(1) }).safeParse(req.body);
    if (!body.success) {
      return apiError(res, 400, "VALIDATION_ERROR", "Select a workspace to switch to.");
    }
    const mem = req.memberships?.find((m) => m.orgId === body.data.orgId);
    if (!mem) {
      return apiError(res, 403, "FORBIDDEN", "You do not belong to that workspace.");
    }
    const db = getDbSync();
    await db
      .update(sessions)
      .set({ activeOrgId: body.data.orgId })
      .where(eq(sessions.id, req.session!.id));
    return res.json({ ok: true, activeOrgId: body.data.orgId });
  } catch (err) {
    return next(err);
  }
});

authRouter.patch("/account", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = z
      .object({
        fullName: z.string().trim().min(2).max(120).optional(),
        themePreference: z.enum(["light", "dark", "system"]).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return apiError(res, 400, "VALIDATION_ERROR", "Invalid account update.");
    }
    const db = getDbSync();
    await db
      .update(users)
      .set(parsed.data)
      .where(eq(users.id, req.user!.id));
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

authRouter.get("/sessions", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const list = await db
      .select({
        id: sessions.id,
        userAgent: sessions.userAgent,
        ip: sessions.ip,
        lastSeenAt: sessions.lastSeenAt,
        createdAt: sessions.createdAt,
        expiresAt: sessions.expiresAt,
      })
      .from(sessions)
      .where(
        and(
          eq(sessions.userId, req.user!.id),
          isNull(sessions.revokedAt),
          gt(sessions.expiresAt, new Date())
        )
      )
      .orderBy(desc(sessions.lastSeenAt));
    return res.json({
      data: list.map((s) => ({ ...s, isCurrent: s.id === req.session!.id })),
    });
  } catch (err) {
    return next(err);
  }
});

authRouter.post("/sessions/revoke-others", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const db = getDbSync();
    const all = await db
      .select({ id: sessions.id })
      .from(sessions)
      .where(and(eq(sessions.userId, req.user!.id), isNull(sessions.revokedAt)));
    for (const s of all) {
      if (s.id !== req.session!.id) {
        await db
          .update(sessions)
          .set({ revokedAt: new Date() })
          .where(eq(sessions.id, s.id));
      }
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

authRouter.post("/forgot-password", async (req, res, next) => {
  try {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return apiError(res, 400, "VALIDATION_ERROR", "Enter a valid email address.");
    }
    const db = getDbSync();
    const email = parsed.data.email.toLowerCase();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    let demoResetPath: string | null = null;
    if (user) {
      const rawToken = generateToken();
      await db.insert(passwordResetTokens).values({
        id: crypto.randomUUID(),
        userId: user.id,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      });
      demoResetPath = `/reset-password/${rawToken}`;
      await SimulatedEmail.send({
        orgId: null,
        channel: "email",
        to: email,
        subject: "Reset your Swagata Desk password",
        body: `Open this link within 30 minutes to choose a new password: ${demoResetPath}`,
        relatedType: "password_reset",
        relatedId: user.id,
      });
    }

    return res.json({
      ok: true,
      message: "If an account exists for that email, a reset link has been sent.",
      ...(config.DEMO_MODE && demoResetPath ? { demoResetPath } : {}),
    });
  } catch (err) {
    return next(err);
  }
});

authRouter.post("/reset-password", async (req, res, next) => {
  try {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return apiError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid password.");
    }
    const db = getDbSync();
    const tokenHash = hashToken(parsed.data.token);
    const now = new Date();
    const [prt] = await db
      .select()
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.tokenHash, tokenHash),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, now)
        )
      )
      .limit(1);

    if (!prt) {
      return apiError(
        res,
        400,
        "INVALID_TOKEN",
        "This reset link has expired or was already used."
      );
    }

    const newHash = await bcrypt.hash(parsed.data.password, 10);
    await db
      .update(users)
      .set({ passwordHash: newHash, failedLoginCount: 0, lockedUntil: null })
      .where(eq(users.id, prt.userId));
    await db
      .update(passwordResetTokens)
      .set({ usedAt: now })
      .where(eq(passwordResetTokens.id, prt.id));

    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

authRouter.get("/invitations/:token", async (req, res, next) => {
  try {
    const db = getDbSync();
    const tokenHash = hashToken(req.params.token);
    const [inv] = await db
      .select({
        id: invitations.id,
        email: invitations.email,
        role: invitations.role,
        expiresAt: invitations.expiresAt,
        acceptedAt: invitations.acceptedAt,
        orgName: organizations.name,
        orgType: organizations.type,
      })
      .from(invitations)
      .innerJoin(organizations, eq(organizations.id, invitations.orgId))
      .where(eq(invitations.tokenHash, tokenHash))
      .limit(1);

    if (!inv || inv.acceptedAt || inv.expiresAt.getTime() < Date.now()) {
      return apiError(res, 404, "INVITE_INVALID", "This invitation is invalid or has expired.");
    }
    return res.json({ invitation: inv });
  } catch (err) {
    return next(err);
  }
});

authRouter.post("/invitations/:token/accept", async (req, res, next) => {
  try {
    const parsed = z
      .object({
        fullName: z.string().trim().min(2).max(120),
        password: passwordSchema,
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return apiError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Check your details.");
    }

    const db = getDbSync();
    const tokenHash = hashToken(req.params.token);
    const now = new Date();
    const [inv] = await db
      .select()
      .from(invitations)
      .where(
        and(
          eq(invitations.tokenHash, tokenHash),
          isNull(invitations.acceptedAt),
          gt(invitations.expiresAt, now)
        )
      )
      .limit(1);

    if (!inv) {
      return apiError(res, 404, "INVITE_INVALID", "This invitation is invalid or has expired.");
    }

    const email = inv.email.toLowerCase();
    let [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      const userId = crypto.randomUUID();
      const passwordHash = await bcrypt.hash(parsed.data.password, 10);
      await db.insert(users).values({
        id: userId,
        email,
        passwordHash,
        fullName: parsed.data.fullName,
        emailVerifiedAt: now,
      });
      [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    }

    await db
      .insert(memberships)
      .values({
        id: crypto.randomUUID(),
        orgId: inv.orgId,
        userId: user.id,
        role: inv.role,
        status: "active",
      })
      .onDuplicateKeyUpdate({ set: { role: inv.role, status: "active" } });

    await db
      .update(invitations)
      .set({ acceptedAt: now })
      .where(eq(invitations.id, inv.id));

    const { rawToken } = await createSessionForUser(
      req as AuthenticatedRequest,
      user.id,
      inv.orgId
    );
    setSessionCookie(res, req, rawToken);

    await writeAuditLog({
      orgId: inv.orgId,
      actorUserId: user.id,
      action: "invitation.accepted",
      targetType: "invitation",
      targetId: inv.id,
      ip: req.ip,
    });

    return res.json({ ok: true, orgId: inv.orgId });
  } catch (err) {
    return next(err);
  }
});
