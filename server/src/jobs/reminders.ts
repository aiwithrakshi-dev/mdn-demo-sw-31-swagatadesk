// Design and developed by https://www.mydesignnexus.in/
import crypto from "node:crypto";
import cron from "node-cron";
import { and, eq, lte } from "drizzle-orm";
import { getDbSync } from "../../db";
import {
  appointmentEvents,
  appointments,
  customers,
  jobRuns,
  organizations,
  reminderRules,
  reminders,
  services,
  staff,
} from "../../../drizzle/schema";
import { getChannelAdapter } from "../channels/adapter";
import { formatOrgDateTime, formatOrgTime, type LanguageCode } from "../../../shared/swagata";
import { getZonedParts } from "../receptionist/slotFinder";
import { config, logger } from "../config";

export function renderReminderTemplate(
  template: string,
  vars: {
    customerFirstName: string;
    businessName: string;
    service: string;
    staff: string;
    date: string;
    time: string;
    chatLink: string;
  }
): string {
  return template
    .replaceAll("{customer_first_name}", vars.customerFirstName)
    .replaceAll("{business_name}", vars.businessName)
    .replaceAll("{service}", vars.service)
    .replaceAll("{staff}", vars.staff)
    .replaceAll("{date}", vars.date)
    .replaceAll("{time}", vars.time)
    .replaceAll("{chat_link}", vars.chatLink);
}

/** Quiet hours 9:30 pm to 8:00 am in org timezone shift forward to 8:00 am */
export function adjustForQuietHours(scheduledFor: Date, timezone: string): Date {
  const z = getZonedParts(scheduledFor, timezone);
  const mins = z.minutesOfDay;
  if (mins >= 21 * 60 + 30) {
    // Shift to next morning 08:00
    const deltaMins = 24 * 60 - mins + 8 * 60;
    return new Date(scheduledFor.getTime() + deltaMins * 60 * 1000);
  }
  if (mins < 8 * 60) {
    const deltaMins = 8 * 60 - mins;
    return new Date(scheduledFor.getTime() + deltaMins * 60 * 1000);
  }
  return scheduledFor;
}

export async function cancelRemindersForAppointment(orgId: string, appointmentId: string) {
  const db = getDbSync();
  await db
    .update(reminders)
    .set({ status: "cancelled", skipReason: "appointment_cancelled" })
    .where(
      and(
        eq(reminders.orgId, orgId),
        eq(reminders.appointmentId, appointmentId),
        eq(reminders.status, "scheduled")
      )
    );
}

export async function scheduleRemindersForAppointment(
  orgId: string,
  appointmentId: string
) {
  const db = getDbSync();
  await cancelRemindersForAppointment(orgId, appointmentId);

  const [appt] = await db
    .select()
    .from(appointments)
    .where(and(eq(appointments.orgId, orgId), eq(appointments.id, appointmentId)))
    .limit(1);
  if (!appt || appt.status === "cancelled") return;

  const [org] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1);
  const [cust] = await db
    .select()
    .from(customers)
    .where(and(eq(customers.orgId, orgId), eq(customers.id, appt.customerId)))
    .limit(1);
  const [svc] = await db
    .select()
    .from(services)
    .where(and(eq(services.orgId, orgId), eq(services.id, appt.serviceId)))
    .limit(1);
  const [st] = await db
    .select()
    .from(staff)
    .where(and(eq(staff.orgId, orgId), eq(staff.id, appt.staffId)))
    .limit(1);

  if (!org || !cust || !svc || !st) return;

  const rules = await db
    .select()
    .from(reminderRules)
    .where(and(eq(reminderRules.orgId, orgId), eq(reminderRules.isActive, true)));

  const now = new Date();
  const tz = org.timezone || "Asia/Kolkata";
  const lang = (cust.preferredLanguage as LanguageCode) || "en";
  const chatLink = `${config.APP_URL.replace(/\/$/, "")}/chat/${org.slug}`;

  for (const rule of rules) {
    let targetTime: Date | null = null;
    if (rule.trigger === "before_appointment" && ["booked", "confirmed"].includes(appt.status)) {
      if (rule.offsetMinutes === 0) {
        targetTime = now;
      } else {
        targetTime = new Date(appt.startsAt.getTime() - rule.offsetMinutes * 60 * 1000);
        if (targetTime.getTime() <= now.getTime()) continue;
        targetTime = adjustForQuietHours(targetTime, tz);
      }
    } else if (rule.trigger === "after_completed" && appt.status === "completed") {
      targetTime = adjustForQuietHours(
        new Date(appt.endsAt.getTime() + rule.offsetMinutes * 60 * 1000),
        tz
      );
    } else if (rule.trigger === "after_no_show" && appt.status === "no_show") {
      targetTime = adjustForQuietHours(
        new Date(appt.startsAt.getTime() + rule.offsetMinutes * 60 * 1000),
        tz
      );
    }

    if (!targetTime) continue;

    const template =
      lang === "kn"
        ? rule.templateKn
        : lang === "hi"
        ? rule.templateHi
        : rule.templateEn;

    const rendered = renderReminderTemplate(template, {
      customerFirstName: cust.fullName.split(" ")[0] || cust.fullName,
      businessName: org.name,
      service: svc.name,
      staff: st.fullName,
      date: formatOrgDateTime(appt.startsAt, tz).split(",")[0],
      time: formatOrgTime(appt.startsAt, tz),
      chatLink,
    });

    await db.insert(reminders).values({
      id: crypto.randomUUID(),
      orgId,
      ruleId: rule.id,
      appointmentId: appt.id,
      customerId: cust.id,
      channel: rule.channel,
      scheduledFor: targetTime,
      status: cust.reminderConsent ? "scheduled" : "skipped",
      skipReason: cust.reminderConsent ? null : "no_consent",
      renderedBody: rendered,
    });
  }
}

export async function dispatchReminderById(orgId: string, reminderId: string) {
  const db = getDbSync();
  const [rem] = await db
    .select()
    .from(reminders)
    .where(and(eq(reminders.orgId, orgId), eq(reminders.id, reminderId)))
    .limit(1);
  if (!rem) return null;

  const [cust] = await db
    .select()
    .from(customers)
    .where(and(eq(customers.orgId, orgId), eq(customers.id, rem.customerId)))
    .limit(1);
  const [appt] = await db
    .select()
    .from(appointments)
    .where(and(eq(appointments.orgId, orgId), eq(appointments.id, rem.appointmentId)))
    .limit(1);

  if (!appt || appt.status === "cancelled") {
    await db
      .update(reminders)
      .set({ status: "skipped", skipReason: "appointment_cancelled" })
      .where(eq(reminders.id, rem.id));
    return { status: "skipped" };
  }

  if (!cust || !cust.reminderConsent) {
    await db
      .update(reminders)
      .set({ status: "skipped", skipReason: "no_consent" })
      .where(eq(reminders.id, rem.id));
    return { status: "skipped" };
  }

  const adapter = getChannelAdapter(rem.channel);
  await adapter.send({
    orgId,
    channel: rem.channel,
    to: rem.channel === "email" ? cust.email ?? cust.phone : cust.phone,
    subject: rem.channel === "email" ? "Appointment reminder" : null,
    body: rem.renderedBody ?? "Appointment reminder",
    relatedType: "reminder",
    relatedId: rem.id,
  });

  const sentAt = new Date();
  await db
    .update(reminders)
    .set({ status: "sent", sentAt })
    .where(eq(reminders.id, rem.id));

  await db.insert(appointmentEvents).values({
    id: crypto.randomUUID(),
    orgId,
    appointmentId: rem.appointmentId,
    type: "reminder_sent",
    fromValue: null,
    toValue: `${rem.channel.toUpperCase()} reminder sent`,
    actorType: "system",
  });

  return { status: "sent", sentAt };
}

let isRunning = false;

export async function runReminderJob(): Promise<{ processed: number }> {
  if (isRunning) return { processed: 0 };
  isRunning = true;
  const startedAt = new Date();
  const db = getDbSync();
  let processed = 0;

  try {
    const now = new Date();
    const due = await db
      .select()
      .from(reminders)
      .where(and(eq(reminders.status, "scheduled"), lte(reminders.scheduledFor, now)))
      .limit(50);

    for (const rem of due) {
      // Atomic claim: only proceed if still scheduled
      const claim = await db
        .update(reminders)
        .set({ sentAt: now })
        .where(and(eq(reminders.id, rem.id), eq(reminders.status, "scheduled")));
      void claim;
      await dispatchReminderById(rem.orgId, rem.id);
      processed++;
    }

    await db.insert(jobRuns).values({
      id: crypto.randomUUID(),
      jobName: "reminder_dispatcher",
      startedAt,
      finishedAt: new Date(),
      status: "ok",
      itemsProcessed: processed,
    });
    return { processed };
  } catch (err) {
    logger.error({ err }, "Reminder job failed");
    await db
      .insert(jobRuns)
      .values({
        id: crypto.randomUUID(),
        jobName: "reminder_dispatcher",
        startedAt,
        finishedAt: new Date(),
        status: "error",
        itemsProcessed: processed,
        errorMessage: err instanceof Error ? err.message : String(err),
      })
      .catch(() => {});
    return { processed };
  } finally {
    isRunning = false;
  }
}

export function startCronJobs() {
  if (process.env.NODE_ENV === "test") return;
  cron.schedule("* * * * *", () => {
    runReminderJob().catch(() => {});
  });
}
