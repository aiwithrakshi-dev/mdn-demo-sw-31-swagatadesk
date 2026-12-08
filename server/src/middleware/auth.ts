// Design and developed by https://www.mydesignnexus.in/
import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDbSync } from "../../db";
import {
  auditLogs,
  memberships,
  organizations,
  sessions,
  users,
} from "../../../drizzle/schema";
import {
  hasPermission,
  SESSION_COOKIE_NAME,
  type OrgRole,
  type Permission,
} from "../../../shared/swagata";

export interface AuthenticatedRequest extends Request {
  user?: typeof users.$inferSelect;
  session?: typeof sessions.$inferSelect;
  memberships?: Array<{
    id: string;
    orgId: string;
    role: OrgRole;
    staffId: string | null;
    status: "active" | "invited" | "disabled";
    orgName: string;
    orgSlug: string;
    orgType: "clinic" | "salon" | "gym";
    isDemo: boolean;
  }>;
  org?: typeof organizations.$inferSelect;
  membership?: {
    id: string;
    orgId: string;
    role: OrgRole;
    staffId: string | null;
    status: "active" | "invited" | "disabled";
  };
}

export function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export function generateToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers["x-forwarded-proto"];
  if (typeof proto === "string" && proto.split(",")[0].trim() === "https") {
    return true;
  }
  const origin = req.headers.origin;
  if (typeof origin === "string" && origin.startsWith("https://")) {
    return true;
  }
  return false;
}

export function setSessionCookie(res: Response, req: Request, rawToken: string) {
  const https = isHttpsRequest(req);
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: https,
    sameSite: https ? "none" : "lax",
    path: "/",
    maxAge: 14 * 24 * 60 * 60 * 1000,
  });
}

export function clearSessionCookie(res: Response, req: Request) {
  const https = isHttpsRequest(req);
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: https,
    sameSite: https ? "none" : "lax",
    path: "/",
  });
}

function extractSessionToken(req: Request): string | null {
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    for (const part of cookieHeader.split(";")) {
      const idx = part.indexOf("=");
      if (idx === -1) continue;
      const k = part.slice(0, idx).trim();
      if (k === SESSION_COOKIE_NAME) {
        return decodeURIComponent(part.slice(idx + 1).trim());
      }
    }
  }
  return null;
}

export function apiError(
  res: Response,
  status: number,
  code: string,
  message: string,
  fields?: Record<string, string>
) {
  return res.status(status).json({
    error: {
      code,
      message,
      ...(fields ? { fields } : {}),
    },
  });
}

export function requireCsrfHeader(req: Request, res: Response, next: NextFunction) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  // Public chat endpoints are protected by visitor token & rate limits
  if (req.path.startsWith("/public/")) return next();
  const header = req.headers["x-requested-with"];
  if (!header) {
    return apiError(res, 403, "CSRF_REQUIRED", "Missing X-Requested-With header.");
  }
  return next();
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const rawToken = extractSessionToken(req);
    if (!rawToken) {
      return apiError(res, 401, "UNAUTHORIZED", "Please sign in to continue.");
    }
    const db = getDbSync();
    const tokenHash = hashToken(rawToken);
    const now = new Date();
    const found = await db
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.tokenHash, tokenHash),
          isNull(sessions.revokedAt),
          gt(sessions.expiresAt, now)
        )
      )
      .limit(1);

    const session = found[0];
    if (!session) {
      return apiError(res, 401, "UNAUTHORIZED", "Your session has expired. Please sign in again.");
    }

    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.id, session.userId))
      .limit(1);
    const user = userRows[0];
    if (!user) {
      return apiError(res, 401, "UNAUTHORIZED", "Account not found.");
    }

    const memRows = await db
      .select({
        id: memberships.id,
        orgId: memberships.orgId,
        role: memberships.role,
        staffId: memberships.staffId,
        status: memberships.status,
        orgName: organizations.name,
        orgSlug: organizations.slug,
        orgType: organizations.type,
        isDemo: organizations.isDemo,
      })
      .from(memberships)
      .innerJoin(organizations, eq(organizations.id, memberships.orgId))
      .where(and(eq(memberships.userId, user.id), eq(memberships.status, "active")));

    // Sliding renewal if lastSeen > 15 min ago
    if (now.getTime() - new Date(session.lastSeenAt).getTime() > 15 * 60 * 1000) {
      const nextExpires = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
      await db
        .update(sessions)
        .set({ lastSeenAt: now, expiresAt: nextExpires })
        .where(eq(sessions.id, session.id));
    }

    req.user = user;
    req.session = session;
    req.memberships = memRows;
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function requireOrg(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.user || !req.session) {
      return apiError(res, 401, "UNAUTHORIZED", "Please sign in to continue.");
    }
    const activeOrgId =
      req.session.activeOrgId ?? req.memberships?.[0]?.orgId ?? null;
    if (!activeOrgId) {
      return apiError(res, 403, "NO_ORGANIZATION", "No active workspace selected.");
    }
    const mem = req.memberships?.find((m) => m.orgId === activeOrgId);
    if (!mem) {
      return apiError(res, 403, "FORBIDDEN", "You do not have access to this workspace.");
    }
    const db = getDbSync();
    const orgRows = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, activeOrgId))
      .limit(1);
    if (!orgRows[0]) {
      return apiError(res, 404, "ORG_NOT_FOUND", "Workspace not found.");
    }
    req.org = orgRows[0];
    req.membership = {
      id: mem.id,
      orgId: mem.orgId,
      role: mem.role,
      staffId: mem.staffId,
      status: mem.status,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requirePermission(permission: Permission) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const allowed = hasPermission(
      req.membership?.role,
      Boolean(req.user?.isPlatformAdmin),
      permission
    );
    if (!allowed) {
      return apiError(
        res,
        403,
        "FORBIDDEN",
        "Your role does not have permission to perform this action."
      );
    }
    return next();
  };
}

export function requirePlatformAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  if (!req.user?.isPlatformAdmin) {
    return apiError(
      res,
      403,
      "ADMIN_ONLY",
      "Platform administrator access is required."
    );
  }
  return next();
}

export async function writeAuditLog(params: {
  orgId: string;
  actorUserId?: string | null;
  actorType?: "user" | "ai" | "system";
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
  ip?: string | null;
}) {
  try {
    const db = getDbSync();
    await db.insert(auditLogs).values({
      id: crypto.randomUUID(),
      orgId: params.orgId,
      actorUserId: params.actorUserId ?? null,
      actorType: params.actorType ?? "user",
      action: params.action,
      targetType: params.targetType ?? null,
      targetId: params.targetId ?? null,
      metadata: params.metadata ?? {},
      ip: params.ip ?? null,
    });
  } catch {
    // Audit logging should never crash primary business transactions
  }
}
