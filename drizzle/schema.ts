// Design and developed by https://www.mydesignnexus.in/
import {
  boolean,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

// ---------------------------------------------------------------------------
// 1. Identity & Tenancy
// ---------------------------------------------------------------------------

export const organizations = mysqlTable("organizations", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  type: mysqlEnum("type", ["clinic", "salon", "gym"]).notNull().default("clinic"),
  timezone: varchar("timezone", { length: 64 }).notNull().default("Asia/Kolkata"),
  phone: varchar("phone", { length: 32 }).notNull().default(""),
  email: varchar("email", { length: 255 }).notNull().default(""),
  address: text("address"),
  city: varchar("city", { length: 100 }).default(""),
  state: varchar("state", { length: 100 }).default("Karnataka"),
  postalCode: varchar("postal_code", { length: 20 }).default(""),
  mapsUrl: text("maps_url"),
  isDemo: boolean("is_demo").notNull().default(false),
  notificationSettings: json("notification_settings").$type<Record<string, unknown>>(),
  onboardingCompletedAt: timestamp("onboarding_completed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const users = mysqlTable("users", {
  id: varchar("id", { length: 36 }).primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  fullName: varchar("full_name", { length: 160 }).notNull(),
  isPlatformAdmin: boolean("is_platform_admin").notNull().default(false),
  themePreference: mysqlEnum("theme_preference", ["light", "dark", "system"]).notNull().default("light"),
  failedLoginCount: int("failed_login_count").notNull().default(0),
  lockedUntil: timestamp("locked_until"),
  lastLoginAt: timestamp("last_login_at"),
  emailVerifiedAt: timestamp("email_verified_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const memberships = mysqlTable(
  "memberships",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    role: mysqlEnum("role", ["owner", "manager", "front_desk", "practitioner"]).notNull(),
    staffId: varchar("staff_id", { length: 36 }),
    status: mysqlEnum("status", ["active", "invited", "disabled"]).notNull().default("active"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [
    uniqueIndex("memberships_org_user_uq").on(t.orgId, t.userId),
    index("memberships_user_idx").on(t.userId),
  ]
);

export const invitations = mysqlTable(
  "invitations",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    role: mysqlEnum("role", ["owner", "manager", "front_desk", "practitioner"]).notNull(),
    tokenHash: varchar("token_hash", { length: 128 }).notNull().unique(),
    invitedBy: varchar("invited_by", { length: 36 }).notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    acceptedAt: timestamp("accepted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("invitations_org_idx").on(t.orgId)]
);

export const sessions = mysqlTable(
  "sessions",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    tokenHash: varchar("token_hash", { length: 128 }).notNull(),
    activeOrgId: varchar("active_org_id", { length: 36 }),
    userAgent: varchar("user_agent", { length: 512 }),
    ip: varchar("ip", { length: 64 }),
    expiresAt: timestamp("expires_at").notNull(),
    revokedAt: timestamp("revoked_at"),
    lastSeenAt: timestamp("last_seen_at").defaultNow().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [
    index("sessions_token_hash_idx").on(t.tokenHash),
    index("sessions_user_idx").on(t.userId),
  ]
);

export const passwordResetTokens = mysqlTable(
  "password_reset_tokens",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    tokenHash: varchar("token_hash", { length: 128 }).notNull().unique(),
    expiresAt: timestamp("expires_at").notNull(),
    usedAt: timestamp("used_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("prt_user_idx").on(t.userId)]
);

// ---------------------------------------------------------------------------
// 2. Business Setup
// ---------------------------------------------------------------------------

export const businessHours = mysqlTable(
  "business_hours",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    weekday: int("weekday").notNull(), // 0 = Sun ... 6 = Sat
    isClosed: boolean("is_closed").notNull().default(false),
    opensAt: varchar("opens_at", { length: 8 }), // "09:30"
    closesAt: varchar("closes_at", { length: 8 }), // "19:30"
    breakStartsAt: varchar("break_starts_at", { length: 8 }),
    breakEndsAt: varchar("break_ends_at", { length: 8 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [uniqueIndex("bh_org_weekday_uq").on(t.orgId, t.weekday)]
);

export const holidays = mysqlTable(
  "holidays",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    date: varchar("date", { length: 10 }).notNull(), // YYYY-MM-DD
    label: varchar("label", { length: 160 }).notNull(),
    isClosed: boolean("is_closed").notNull().default(true),
    opensAt: varchar("opens_at", { length: 8 }),
    closesAt: varchar("closes_at", { length: 8 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("holidays_org_date_idx").on(t.orgId, t.date)]
);

export const services = mysqlTable(
  "services",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    name: varchar("name", { length: 160 }).notNull(),
    description: text("description"),
    aliases: json("aliases").$type<string[]>().notNull(),
    durationMinutes: int("duration_minutes").notNull().default(30),
    bufferMinutes: int("buffer_minutes").notNull().default(0),
    priceInr: int("price_inr").notNull().default(0),
    isBookableOnline: boolean("is_bookable_online").notNull().default(true),
    sortOrder: int("sort_order").notNull().default(0),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("services_org_idx").on(t.orgId)]
);

export const staff = mysqlTable(
  "staff",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    title: varchar("title", { length: 120 }).notNull().default(""),
    languages: json("languages").$type<string[]>().notNull(),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: int("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("staff_org_idx").on(t.orgId)]
);

export const staffHours = mysqlTable(
  "staff_hours",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    staffId: varchar("staff_id", { length: 36 }).notNull(),
    weekday: int("weekday").notNull(),
    startsAt: varchar("starts_at", { length: 8 }).notNull(),
    endsAt: varchar("ends_at", { length: 8 }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("staff_hours_org_staff_idx").on(t.orgId, t.staffId)]
);

export const staffTimeOff = mysqlTable(
  "staff_time_off",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    staffId: varchar("staff_id", { length: 36 }).notNull(),
    startsAt: timestamp("starts_at").notNull(),
    endsAt: timestamp("ends_at").notNull(),
    reason: varchar("reason", { length: 240 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("staff_time_off_org_staff_idx").on(t.orgId, t.staffId)]
);

export const staffServices = mysqlTable(
  "staff_services",
  {
    orgId: varchar("org_id", { length: 36 }).notNull(),
    staffId: varchar("staff_id", { length: 36 }).notNull(),
    serviceId: varchar("service_id", { length: 36 }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.staffId, t.serviceId] }),
    index("staff_services_org_idx").on(t.orgId),
  ]
);

// ---------------------------------------------------------------------------
// 3. Customers & Appointments
// ---------------------------------------------------------------------------

export const customers = mysqlTable(
  "customers",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    phone: varchar("phone", { length: 32 }).notNull(),
    email: varchar("email", { length: 255 }),
    preferredLanguage: mysqlEnum("preferred_language", ["en", "kn", "hi"]).notNull().default("en"),
    notes: text("notes"),
    tags: json("tags").$type<string[]>().notNull(),
    reminderConsent: boolean("reminder_consent").notNull().default(true),
    source: mysqlEnum("source", ["walk_in", "chat", "call", "manual"]).notNull().default("manual"),
    firstSeenAt: timestamp("first_seen_at").defaultNow().notNull(),
    lastVisitAt: timestamp("last_visit_at"),
    visitCount: int("visit_count").notNull().default(0),
    noShowCount: int("no_show_count").notNull().default(0),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [
    uniqueIndex("customers_org_phone_uq").on(t.orgId, t.phone),
    index("customers_org_name_idx").on(t.orgId, t.fullName),
  ]
);

export const appointments = mysqlTable(
  "appointments",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    customerId: varchar("customer_id", { length: 36 }).notNull(),
    serviceId: varchar("service_id", { length: 36 }).notNull(),
    staffId: varchar("staff_id", { length: 36 }).notNull(),
    startsAt: timestamp("starts_at").notNull(),
    endsAt: timestamp("ends_at").notNull(),
    status: mysqlEnum("status", [
      "booked",
      "confirmed",
      "checked_in",
      "completed",
      "cancelled",
      "no_show",
    ])
      .notNull()
      .default("booked"),
    source: mysqlEnum("source", ["ai_chat", "ai_call", "staff", "online"]).notNull().default("staff"),
    afterHours: boolean("after_hours").notNull().default(false),
    bookedByUserId: varchar("booked_by_user_id", { length: 36 }),
    conversationId: varchar("conversation_id", { length: 36 }),
    callId: varchar("call_id", { length: 36 }),
    priceInrSnapshot: int("price_inr_snapshot").notNull().default(0),
    notes: text("notes"),
    cancelReason: text("cancel_reason"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [
    index("appointments_org_starts_idx").on(t.orgId, t.startsAt),
    index("appointments_org_staff_starts_idx").on(t.orgId, t.staffId, t.startsAt),
    index("appointments_org_customer_idx").on(t.orgId, t.customerId),
  ]
);

export const appointmentEvents = mysqlTable(
  "appointment_events",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    appointmentId: varchar("appointment_id", { length: 36 }).notNull(),
    type: mysqlEnum("type", [
      "created",
      "rescheduled",
      "status_changed",
      "note_added",
      "reminder_sent",
    ]).notNull(),
    fromValue: text("from_value"),
    toValue: text("to_value"),
    actorType: mysqlEnum("actor_type", ["ai", "user", "system"]).notNull(),
    actorUserId: varchar("actor_user_id", { length: 36 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("appt_events_appt_idx").on(t.orgId, t.appointmentId)]
);

// ---------------------------------------------------------------------------
// 4. Conversations & Calls
// ---------------------------------------------------------------------------

export const conversations = mysqlTable(
  "conversations",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    customerId: varchar("customer_id", { length: 36 }),
    channel: mysqlEnum("channel", ["web_chat", "whatsapp", "instagram"]).notNull().default("web_chat"),
    status: mysqlEnum("status", ["open", "needs_human", "resolved"]).notNull().default("open"),
    priority: mysqlEnum("priority", ["normal", "high"]).notNull().default("normal"),
    handledBy: mysqlEnum("handled_by", ["ai", "human", "mixed"]).notNull().default("ai"),
    aiPaused: boolean("ai_paused").notNull().default(false),
    assignedUserId: varchar("assigned_user_id", { length: 36 }),
    language: mysqlEnum("language", ["en", "kn", "hi"]).notNull().default("en"),
    visitorTokenHash: varchar("visitor_token_hash", { length: 128 }),
    lastMessageAt: timestamp("last_message_at").defaultNow().notNull(),
    lastMessagePreview: varchar("last_message_preview", { length: 240 }).default(""),
    unreadCount: int("unread_count").notNull().default(0),
    aiState: json("ai_state").$type<Record<string, unknown>>(),
    outcome: mysqlEnum("outcome", [
      "booked",
      "rescheduled",
      "cancelled",
      "answered",
      "handed_off",
      "abandoned",
    ]),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [
    index("conversations_org_last_idx").on(t.orgId, t.lastMessageAt),
    index("conversations_org_status_idx").on(t.orgId, t.status),
  ]
);

export const messages = mysqlTable(
  "messages",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    conversationId: varchar("conversation_id", { length: 36 }).notNull(),
    direction: mysqlEnum("direction", ["inbound", "outbound", "internal"]).notNull(),
    authorType: mysqlEnum("author_type", ["customer", "ai", "user", "system", "note"]).notNull(),
    authorUserId: varchar("author_user_id", { length: 36 }),
    body: text("body").notNull(),
    language: mysqlEnum("language", ["en", "kn", "hi"]).notNull().default("en"),
    meta: json("meta").$type<Record<string, unknown>>(),
    deliveryStatus: mysqlEnum("delivery_status", ["sent", "delivered", "read"]).notNull().default("sent"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("messages_conv_created_idx").on(t.conversationId, t.createdAt)]
);

export const calls = mysqlTable(
  "calls",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    customerId: varchar("customer_id", { length: 36 }),
    fromNumber: varchar("from_number", { length: 32 }).notNull(),
    startedAt: timestamp("started_at").notNull(),
    durationSeconds: int("duration_seconds").notNull().default(0),
    answeredBy: mysqlEnum("answered_by", ["ai", "human", "missed"]).notNull().default("ai"),
    afterHours: boolean("after_hours").notNull().default(false),
    language: mysqlEnum("language", ["en", "kn", "hi"]).notNull().default("en"),
    outcome: mysqlEnum("outcome", [
      "booked",
      "rescheduled",
      "cancelled",
      "answered",
      "handed_off",
      "missed",
    ]).notNull(),
    summary: text("summary"),
    appointmentId: varchar("appointment_id", { length: 36 }),
    scenario: varchar("scenario", { length: 64 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("calls_org_started_idx").on(t.orgId, t.startedAt)]
);

export const callTurns = mysqlTable(
  "call_turns",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    callId: varchar("call_id", { length: 36 }).notNull(),
    speaker: mysqlEnum("speaker", ["caller", "ai", "staff"]).notNull(),
    text: text("text").notNull(),
    offsetSeconds: int("offset_seconds").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("call_turns_call_idx").on(t.callId, t.offsetSeconds)]
);

// ---------------------------------------------------------------------------
// 5. AI Receptionist Configuration
// ---------------------------------------------------------------------------

export const receptionistSettings = mysqlTable("receptionist_settings", {
  id: varchar("id", { length: 36 }).primaryKey(),
  orgId: varchar("org_id", { length: 36 }).notNull().unique(),
  displayName: varchar("display_name", { length: 120 }).notNull(),
  greetingEn: text("greeting_en").notNull(),
  greetingKn: text("greeting_kn").notNull(),
  greetingHi: text("greeting_hi").notNull(),
  tone: mysqlEnum("tone", ["warm", "formal", "brief"]).notNull().default("warm"),
  languagesEnabled: json("languages_enabled").$type<string[]>().notNull(),
  canBook: boolean("can_book").notNull().default(true),
  canReschedule: boolean("can_reschedule").notNull().default(true),
  canCancel: boolean("can_cancel").notNull().default(true),
  minLeadMinutes: int("min_lead_minutes").notNull().default(60),
  maxDaysAhead: int("max_days_ahead").notNull().default(30),
  handoffKeywords: json("handoff_keywords").$type<string[]>().notNull(),
  afterHoursMessage: text("after_hours_message").notNull(),
  emergencyMessage: text("emergency_message").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const faqs = mysqlTable(
  "faqs",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    question: varchar("question", { length: 240 }).notNull(),
    answerEn: text("answer_en").notNull(),
    answerKn: text("answer_kn").notNull(),
    answerHi: text("answer_hi").notNull(),
    keywords: json("keywords").$type<string[]>().notNull(),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: int("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("faqs_org_idx").on(t.orgId)]
);

// ---------------------------------------------------------------------------
// 6. Reminders, Outbox, Notifications, Audit & Jobs
// ---------------------------------------------------------------------------

export const reminderRules = mysqlTable(
  "reminder_rules",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    name: varchar("name", { length: 160 }).notNull(),
    trigger: mysqlEnum("trigger", [
      "before_appointment",
      "after_completed",
      "after_no_show",
    ]).notNull(),
    offsetMinutes: int("offset_minutes").notNull(),
    channel: mysqlEnum("channel", ["whatsapp", "sms", "email"]).notNull(),
    templateEn: text("template_en").notNull(),
    templateKn: text("template_kn").notNull(),
    templateHi: text("template_hi").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("reminder_rules_org_idx").on(t.orgId)]
);

export const reminders = mysqlTable(
  "reminders",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    ruleId: varchar("rule_id", { length: 36 }).notNull(),
    appointmentId: varchar("appointment_id", { length: 36 }).notNull(),
    customerId: varchar("customer_id", { length: 36 }).notNull(),
    channel: mysqlEnum("channel", ["whatsapp", "sms", "email"]).notNull(),
    scheduledFor: timestamp("scheduled_for").notNull(),
    sentAt: timestamp("sent_at"),
    status: mysqlEnum("status", ["scheduled", "sent", "skipped", "cancelled"])
      .notNull()
      .default("scheduled"),
    skipReason: varchar("skip_reason", { length: 120 }),
    renderedBody: text("rendered_body"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [
    index("reminders_status_sched_idx").on(t.status, t.scheduledFor),
    index("reminders_org_appt_idx").on(t.orgId, t.appointmentId),
  ]
);

export const outboxMessages = mysqlTable(
  "outbox_messages",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }),
    channel: mysqlEnum("channel", ["whatsapp", "sms", "email", "web_chat"]).notNull(),
    to: varchar("to_address", { length: 255 }).notNull(),
    subject: varchar("subject", { length: 255 }),
    body: text("body").notNull(),
    relatedType: varchar("related_type", { length: 64 }),
    relatedId: varchar("related_id", { length: 36 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("outbox_org_created_idx").on(t.orgId, t.createdAt)]
);

export const notifications = mysqlTable(
  "notifications",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    type: mysqlEnum("type", [
      "needs_human",
      "ai_booking",
      "cancellation",
      "no_show",
      "invitation_accepted",
    ]).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    body: text("body").notNull(),
    link: varchar("link", { length: 255 }),
    readAt: timestamp("read_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("notifications_org_user_idx").on(t.orgId, t.userId)]
);

export const auditLogs = mysqlTable(
  "audit_logs",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    actorUserId: varchar("actor_user_id", { length: 36 }),
    actorType: mysqlEnum("actor_type", ["user", "ai", "system"]).notNull().default("user"),
    action: varchar("action", { length: 120 }).notNull(),
    targetType: varchar("target_type", { length: 64 }),
    targetId: varchar("target_id", { length: 36 }),
    metadata: json("metadata").$type<Record<string, unknown>>(),
    ip: varchar("ip", { length: 64 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("audit_logs_org_created_idx").on(t.orgId, t.createdAt)]
);

export const jobRuns = mysqlTable(
  "job_runs",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    jobName: varchar("job_name", { length: 100 }).notNull(),
    startedAt: timestamp("started_at").notNull(),
    finishedAt: timestamp("finished_at"),
    status: mysqlEnum("status", ["ok", "error"]).notNull().default("ok"),
    itemsProcessed: int("items_processed").notNull().default(0),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("job_runs_name_started_idx").on(t.jobName, t.startedAt)]
);
