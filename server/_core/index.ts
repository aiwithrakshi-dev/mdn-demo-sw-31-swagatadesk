// Design and developed by https://www.mydesignnexus.in/
import "dotenv/config";
import crypto from "node:crypto";
import express, { type NextFunction, type Request, type Response } from "express";
import { createServer } from "http";
import helmet from "helmet";
import compression from "compression";
import { sql } from "drizzle-orm";
import { publicPlatformScript } from "./publicConfig";
import { serveStatic, setupVite } from "./vite";
import { closeDb, getDbSync } from "../db";
import { config, logger } from "../src/config";
import { ensureSeeded } from "../src/db/seed";
import { startCronJobs } from "../src/jobs/reminders";
import { requireCsrfHeader } from "../src/middleware/auth";
import { authRouter } from "../src/routes/auth";
import { orgAndTeamRouter } from "../src/routes/orgAndTeam";
import { apptCustRouter } from "../src/routes/appointmentsAndCustomers";
import {
  inboxCallsRouter,
  publicChatRouter,
} from "../src/routes/inboxCallsReceptionist";
import {
  adminRouter,
  workspaceExtrasRouter,
} from "../src/routes/remindersAnalyticsAdmin";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  // Security headers (allow Google Fonts & iframe embedding for Manus Preview)
  app.use(
    helmet({
      frameguard: false,
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
          imgSrc: ["'self'", "data:", "blob:", "https:"],
          connectSrc: ["'self'", "https:", "ws:", "wss:"],
          frameAncestors: ["*"],
        },
      },
    })
  );
  app.use(compression());
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true, limit: "2mb" }));

  // Attach request ID
  app.use((req: Request, res: Response, next: NextFunction) => {
    const rid = crypto.randomUUID().slice(0, 8);
    (req as Request & { requestId?: string }).requestId = rid;
    res.setHeader("X-Request-Id", rid);
    next();
  });

  // Health & Readiness
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/health/ready", async (_req, res) => {
    try {
      const db = getDbSync();
      await db.execute(sql`SELECT 1`);
      return res.json({ status: "ready", database: "ok" });
    } catch {
      return res.status(503).json({ status: "degraded", database: "unreachable" });
    }
  });
  app.get("/api/platform/config.js", (_req, res) => {
    res
      .set("Cache-Control", "no-store")
      .type("application/javascript")
      .send(publicPlatformScript());
  });

  // REST JSON API under /api/v1
  const apiV1 = express.Router();
  apiV1.use(requireCsrfHeader);
  apiV1.use("/auth", authRouter);
  apiV1.use("/", publicChatRouter);
  apiV1.use("/admin", adminRouter);
  apiV1.use("/", orgAndTeamRouter);
  apiV1.use("/", apptCustRouter);
  apiV1.use("/", inboxCallsRouter);
  apiV1.use("/", workspaceExtrasRouter);

  app.use("/api/v1", apiV1);

  // Structured API error handler (never leaks stack traces)
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const requestId = (req as Request & { requestId?: string }).requestId ?? "unknown";
    logger.error({ err, requestId, path: req.path }, "Unhandled API error");
    if (res.headersSent) return;
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Something went wrong on our side. Please try again.",
        requestId,
      },
    });
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const server = createServer(app);

  // Auto-seed on boot if database is empty so live deployment works immediately
  await ensureSeeded();
  startCronJobs();

  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = config.PORT;
  server.on("error", (error) => {
    logger.error({ error }, "Server failed to bind");
    process.exit(1);
  });

  server.listen(port, "0.0.0.0", () => {
    logger.info({ port }, "Swagata Desk server listening");
  });

  const shutdown = async () => {
    logger.info("Shutting down gracefully...");
    server.close();
    await closeDb();
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

const isTestEnv = process.env.NODE_ENV === "test" || process.env.VITEST === "true";
if (!isTestEnv) {
  startServer().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
