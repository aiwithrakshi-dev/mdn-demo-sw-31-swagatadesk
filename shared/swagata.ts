// Design and developed by https://www.mydesignnexus.in/
import { z } from "zod";

export const APP_NAME = "Swagata Desk";
export const SESSION_COOKIE_NAME = "sd_session";

export type BusinessType = "clinic" | "salon" | "gym";
export type OrgRole = "owner" | "manager" | "front_desk" | "practitioner";
export type LanguageCode = "en" | "kn" | "hi";
export type AppointmentStatus =
  | "booked"
  | "confirmed"
  | "checked_in"
  | "completed"
  | "cancelled"
  | "no_show";
export type AppointmentSource = "ai_chat" | "ai_call" | "staff" | "online";
export type ChannelType = "web_chat" | "whatsapp" | "instagram";
export type DeliveryChannel = "whatsapp" | "sms" | "email" | "web_chat";
export type ConversationStatus = "open" | "needs_human" | "resolved";
export type CallScenario =
  | "new_booking"
  | "reschedule"
  | "cancel"
  | "after_hours_price"
  | "faq"
  | "human_handoff"
  | "missed_call";

export interface Terminology {
  customerSingular: string;
  customerPlural: string;
  staffSingular: string;
  staffPlural: string;
  businessLabel: string;
}

export const TERMINOLOGY_MAP: Record<BusinessType, Terminology> = {
  clinic: {
    customerSingular: "Patient",
    customerPlural: "Patients",
    staffSingular: "Doctor",
    staffPlural: "Doctors",
    businessLabel: "Clinic",
  },
  salon: {
    customerSingular: "Client",
    customerPlural: "Clients",
    staffSingular: "Stylist",
    staffPlural: "Stylists",
    businessLabel: "Salon",
  },
  gym: {
    customerSingular: "Member",
    customerPlural: "Members",
    staffSingular: "Trainer",
    staffPlural: "Trainers",
    businessLabel: "Gym",
  },
};

export function getTerminology(type?: string | null): Terminology {
  if (type === "salon" || type === "gym" || type === "clinic") {
    return TERMINOLOGY_MAP[type];
  }
  return TERMINOLOGY_MAP.clinic;
}

// RBAC permission helpers matching Section 3.2
export type Permission =
  | "admin_console"
  | "dashboard_read"
  | "analytics_revenue"
  | "inbox_read"
  | "inbox_reply"
  | "appointments_write"
  | "appointments_status_own"
  | "customers_read"
  | "customers_write"
  | "customers_delete_export"
  | "services_manage"
  | "team_manage"
  | "receptionist_manage"
  | "reminders_manage"
  | "org_settings_manage"
  | "invites_manage"
  | "demo_reset"
  | "workspace_delete";

export function hasPermission(
  role: OrgRole | null | undefined,
  isPlatformAdmin: boolean,
  permission: Permission
): boolean {
  if (permission === "admin_console") {
    return isPlatformAdmin;
  }
  if (!role) return false;
  switch (permission) {
    case "dashboard_read":
    case "inbox_read":
    case "inbox_reply":
    case "appointments_status_own":
    case "customers_read":
      return true;
    case "analytics_revenue":
      return role === "owner" || role === "manager";
    case "appointments_write":
    case "customers_write":
      return role === "owner" || role === "manager" || role === "front_desk";
    case "customers_delete_export":
    case "services_manage":
    case "team_manage":
    case "receptionist_manage":
    case "reminders_manage":
      return role === "owner" || role === "manager";
    case "org_settings_manage":
    case "invites_manage":
    case "demo_reset":
    case "workspace_delete":
      return role === "owner";
    default:
      return false;
  }
}

export function shouldMaskPhone(role: OrgRole | null | undefined): boolean {
  return role === "front_desk";
}

export function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "••••";
  const last4 = digits.slice(-4);
  return `+91 ••••• •${last4}`;
}

export function normalizeIndianPhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-()]/g, "");
  if (/^\+91[6-9]\d{9}$/.test(cleaned)) return cleaned;
  if (/^91[6-9]\d{9}$/.test(cleaned)) return `+${cleaned}`;
  if (/^0[6-9]\d{9}$/.test(cleaned)) return `+91${cleaned.slice(1)}`;
  if (/^[6-9]\d{9}$/.test(cleaned)) return `+91${cleaned}`;
  // Also allow demo range +91900000XXXX
  if (/^\+91900000\d{4}$/.test(cleaned)) return cleaned;
  if (/^900000\d{4}$/.test(cleaned)) return `+91${cleaned}`;
  return null;
}

export function formatInr(amount: number | null | undefined): string {
  const value = Math.round(Number(amount ?? 0));
  if (value === 0) return "₹0";
  const isNeg = value < 0;
  const absStr = Math.abs(value).toString();
  if (absStr.length <= 3) return `${isNeg ? "-" : ""}₹${absStr}`;
  const last3 = absStr.slice(-3);
  const rest = absStr.slice(0, -3);
  const grouped = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${isNeg ? "-" : ""}₹${grouped},${last3}`;
}

export function formatOrgDateTime(
  dateInput: string | Date,
  timezone = "Asia/Kolkata"
): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "—";
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).formatToParts(d);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    const dayPeriod = get("dayPeriod").toLowerCase();
    return `${get("weekday")} ${get("day")} ${get("month")}, ${get("hour")}:${get("minute")} ${dayPeriod}`;
  } catch {
    return d.toLocaleString();
  }
}

export function formatOrgTime(
  dateInput: string | Date,
  timezone = "Asia/Kolkata"
): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
      .format(d)
      .toLowerCase();
  } catch {
    return d.toLocaleTimeString();
  }
}

export function formatRelativeTime(dateInput: string | Date): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const diffMs = Date.now() - d.getTime();
  const absSec = Math.floor(Math.abs(diffMs) / 1000);
  const future = diffMs < 0;
  if (absSec < 45) return future ? "in a moment" : "just now";
  const mins = Math.floor(absSec / 60);
  if (mins < 60) return future ? `in ${mins}m` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return future ? `in ${hrs}h` : `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return future ? `in ${days}d` : `${days}d ago`;
  return formatOrgDateTime(d);
}

// Common weak passwords rejected per Section 10.1
export const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "12345678",
  "123456789",
  "qwerty123",
  "welcome1",
  "admin123",
  "letmein1",
  "iloveyou1",
  "abc12345",
]);

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long")
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), {
    message: "Password must include at least one letter and one number",
  })
  .refine((v) => !COMMON_PASSWORDS.has(v.toLowerCase()), {
    message: "This password is too common. Choose a stronger one.",
  });

export const signupSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  email: z.string().trim().email("Enter a valid email address").max(255),
  password: passwordSchema,
  businessName: z.string().trim().min(2, "Enter your business name").max(120),
  businessType: z.enum(["clinic", "salon", "gym"]),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password: passwordSchema,
});

export const createAppointmentSchema = z.object({
  customerId: z.string().min(1),
  serviceId: z.string().min(1),
  staffId: z.string().min(1),
  startsAt: z.string().datetime(),
  notes: z.string().max(1000).optional().nullable(),
  source: z.enum(["ai_chat", "ai_call", "staff", "online"]).optional(),
});

export const updateAppointmentSchema = z.object({
  serviceId: z.string().min(1).optional(),
  staffId: z.string().min(1).optional(),
  startsAt: z.string().datetime().optional(),
  notes: z.string().max(1000).optional().nullable(),
});

export const appointmentStatusSchema = z.object({
  status: z.enum([
    "booked",
    "confirmed",
    "checked_in",
    "completed",
    "cancelled",
    "no_show",
  ]),
  cancelReason: z.string().max(500).optional().nullable(),
});

export const customerCreateSchema = z.object({
  fullName: z.string().trim().min(2, "Name is required").max(120),
  phone: z.string().trim().min(8, "Enter a valid phone number").max(24),
  email: z.string().trim().email().optional().or(z.literal("")).nullable(),
  preferredLanguage: z.enum(["en", "kn", "hi"]).default("en"),
  notes: z.string().max(2000).optional().nullable(),
  tags: z.array(z.string().max(40)).max(20).optional(),
  reminderConsent: z.boolean().default(true),
  source: z.enum(["walk_in", "chat", "call", "manual"]).default("manual"),
});

export const serviceUpsertSchema = z.object({
  name: z.string().trim().min(2, "Service name is required").max(120),
  description: z.string().max(1000).optional().nullable(),
  aliases: z.array(z.string().max(80)).max(30).default([]),
  durationMinutes: z.coerce.number().int().min(5).max(480),
  bufferMinutes: z.coerce.number().int().min(0).max(120).default(0),
  priceInr: z.coerce.number().int().min(0).max(500000),
  isBookableOnline: z.boolean().default(true),
  staffIds: z.array(z.string()).optional(),
});

export const publicChatMessageSchema = z.object({
  body: z.string().trim().min(1, "Message cannot be empty").max(1000, "Message is too long (max 1000 characters)"),
  language: z.enum(["en", "kn", "hi"]).optional(),
});

export const simulateCallSchema = z.object({
  scenario: z.enum([
    "new_booking",
    "reschedule",
    "cancel",
    "after_hours_price",
    "faq",
    "human_handoff",
    "missed_call",
  ]),
  language: z.enum(["en", "kn", "hi"]).default("en"),
  customerId: z.string().optional().nullable(),
  callerName: z.string().max(120).optional().nullable(),
  callerPhone: z.string().max(24).optional().nullable(),
});
