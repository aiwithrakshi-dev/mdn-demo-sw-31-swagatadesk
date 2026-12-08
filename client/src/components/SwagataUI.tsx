// Design and developed by https://www.mydesignnexus.in/
import React from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Instagram,
  LogIn,
  Mail,
  MessageCircle,
  MessageSquare,
  Phone,
  RefreshCw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@shared/swagata";

export function SwagataLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" fill="var(--primary)" />
        <path
          d="M9 17.5C9 12.8 12.2 9.5 16.5 9.5C19.6 9.5 21.8 11.2 22.6 13.6M23 14.5C23 19.2 19.8 22.5 15.5 22.5C12.4 22.5 10.2 20.8 9.4 18.4"
          stroke="var(--primary-ink)"
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="16" cy="16" r="2.4" fill="var(--attention)" />
      </svg>
      {!compact && (
        <span className="font-semibold text-[16px] tracking-[-0.015em] text-[var(--ink)]">
          {APP_NAME}
        </span>
      )}
    </div>
  );
}

export function AvatarInitials({
  name,
  size = "md",
}: {
  name: string;
  size?: "sm" | "md" | "lg";
}) {
  const initials = (name || "?")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
  const sizeClass =
    size === "sm"
      ? "h-7 w-7 text-xs"
      : size === "lg"
      ? "h-11 w-11 text-sm"
      : "h-9 w-9 text-xs";
  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] border border-[var(--border)] font-semibold text-[var(--ink)]`}
    >
      {initials || "?"}
    </span>
  );
}

export function StatusPill({ status }: { status: string }) {
  const styles: Record<string, { cls: string; icon: React.ReactNode; label: string }> = {
    booked: {
      cls: "bg-[var(--primary)]/12 text-[var(--primary)] border-[var(--primary)]/25",
      icon: <Clock className="h-3.5 w-3.5" />,
      label: "Booked",
    },
    confirmed: {
      cls: "bg-[var(--success)]/12 text-[var(--success)] border-[var(--success)]/25",
      icon: <Check className="h-3.5 w-3.5" />,
      label: "Confirmed",
    },
    checked_in: {
      cls: "bg-[var(--info)]/12 text-[var(--info)] border-[var(--info)]/25",
      icon: <LogIn className="h-3.5 w-3.5" />,
      label: "Checked in",
    },
    completed: {
      cls: "bg-[var(--surface-2)] text-[var(--ink-2)] border-[var(--border)]",
      icon: <CheckCircle2 className="h-3.5 w-3.5" />,
      label: "Completed",
    },
    cancelled: {
      cls: "bg-[var(--danger)]/10 text-[var(--danger)] border-[var(--danger)]/25 line-through",
      icon: <XCircle className="h-3.5 w-3.5" />,
      label: "Cancelled",
    },
    no_show: {
      cls: "bg-transparent text-[var(--danger)] border-[var(--danger)]",
      icon: <AlertCircle className="h-3.5 w-3.5" />,
      label: "No-show",
    },
    needs_human: {
      cls: "bg-[var(--attention)]/20 text-[var(--ink)] dark:text-[var(--attention)] border-[var(--attention)]/50",
      icon: <AlertCircle className="h-3.5 w-3.5" />,
      label: "Needs human",
    },
    open: {
      cls: "bg-[var(--primary)]/12 text-[var(--primary)] border-[var(--primary)]/25",
      icon: <MessageCircle className="h-3.5 w-3.5" />,
      label: "Open",
    },
    resolved: {
      cls: "bg-[var(--surface-2)] text-[var(--ink-2)] border-[var(--border)]",
      icon: <CheckCircle2 className="h-3.5 w-3.5" />,
      label: "Resolved",
    },
    sent: {
      cls: "bg-[var(--success)]/12 text-[var(--success)] border-[var(--success)]/25",
      icon: <Check className="h-3.5 w-3.5" />,
      label: "Sent",
    },
    scheduled: {
      cls: "bg-[var(--info)]/12 text-[var(--info)] border-[var(--info)]/25",
      icon: <Clock className="h-3.5 w-3.5" />,
      label: "Scheduled",
    },
    skipped: {
      cls: "bg-[var(--surface-2)] text-[var(--ink-2)] border-[var(--border)]",
      icon: <AlertCircle className="h-3.5 w-3.5" />,
      label: "Skipped",
    },
    missed: {
      cls: "bg-[var(--danger)]/12 text-[var(--danger)] border-[var(--danger)]/30",
      icon: <Phone className="h-3.5 w-3.5" />,
      label: "Missed",
    },
    handed_off: {
      cls: "bg-[var(--attention)]/20 text-[var(--ink)] dark:text-[var(--attention)] border-[var(--attention)]/50",
      icon: <AlertCircle className="h-3.5 w-3.5" />,
      label: "Handed off",
    },
    answered: {
      cls: "bg-[var(--surface-2)] text-[var(--ink-2)] border-[var(--border)]",
      icon: <Check className="h-3.5 w-3.5" />,
      label: "Answered",
    },
    rescheduled: {
      cls: "bg-[var(--info)]/12 text-[var(--info)] border-[var(--info)]/25",
      icon: <RefreshCw className="h-3.5 w-3.5" />,
      label: "Rescheduled",
    },
  };

  const entry = styles[status] ?? {
    cls: "bg-[var(--surface-2)] text-[var(--ink-2)] border-[var(--border)]",
    icon: null,
    label: status.replace(/_/g, " "),
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[8px] border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${entry.cls}`}
    >
      {entry.icon}
      <span>{entry.label}</span>
    </span>
  );
}

export function ChannelBadge({ channel }: { channel: string }) {
  const map: Record<string, { icon: React.ReactNode; label: string }> = {
    whatsapp: { icon: <MessageCircle className="h-3.5 w-3.5 text-[var(--success)]" />, label: "WhatsApp" },
    web_chat: { icon: <MessageSquare className="h-3.5 w-3.5 text-[var(--primary)]" />, label: "Web chat" },
    instagram: { icon: <Instagram className="h-3.5 w-3.5 text-[var(--info)]" />, label: "Instagram" },
    sms: { icon: <MessageSquare className="h-3.5 w-3.5 text-[var(--ink-2)]" />, label: "SMS" },
    email: { icon: <Mail className="h-3.5 w-3.5 text-[var(--ink-2)]" />, label: "Email" },
    ai_chat: { icon: <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />, label: "Booked by AI" },
    ai_call: { icon: <Phone className="h-3.5 w-3.5 text-[var(--primary)]" />, label: "AI call" },
    staff: { icon: <Check className="h-3.5 w-3.5 text-[var(--ink-2)]" />, label: "Front desk" },
  };
  const info = map[channel] ?? { icon: <MessageSquare className="h-3.5 w-3.5" />, label: channel };
  return (
    <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-xs font-medium text-[var(--ink)]">
      {info.icon}
      <span>{info.label}</span>
    </span>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-[var(--border)] mb-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--ink)]">
          {title}
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-2)]">{description}</p>
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}

export function KpiTile({
  label,
  value,
  sublabel,
  highlight,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  highlight?: "attention" | "primary";
}) {
  return (
    <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col justify-between gap-2">
      <div className="text-sm text-[var(--ink-2)]">{label}</div>
      <div
        className={`text-2xl font-semibold tabular-nums tracking-[-0.02em] ${
          highlight === "attention"
            ? "text-[var(--attention)]"
            : highlight === "primary"
            ? "text-[var(--primary)]"
            : "text-[var(--ink)]"
        }`}
      >
        {value}
      </div>
      {sublabel && <div className="text-xs text-[var(--ink-2)]">{sublabel}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-[12px] border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center max-w-lg mx-auto my-8">
      <h3 className="text-base font-semibold text-[var(--ink)]">{title}</h3>
      <p className="mt-1.5 text-sm text-[var(--ink-2)]">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message = "We couldn't load this data.",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-[12px] border border-[var(--danger)]/30 bg-[var(--danger)]/5 p-6 text-center max-w-md mx-auto my-8"
    >
      <AlertCircle className="h-6 w-6 text-[var(--danger)] mx-auto" />
      <p className="mt-2 text-sm font-medium text-[var(--ink)]">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-4">
          Try again
        </Button>
      )}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      <div className="h-10 bg-[var(--surface-2)] border-b border-[var(--border)]" />
      <div className="divide-y divide-[var(--border)]">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 p-4">
            <div className="h-4 w-1/4 rounded bg-[var(--surface-2)] animate-pulse" />
            <div className="h-4 w-1/5 rounded bg-[var(--surface-2)] animate-pulse" />
            <div className="h-4 w-1/6 rounded bg-[var(--surface-2)] animate-pulse" />
            <div className="h-4 w-1/6 rounded bg-[var(--surface-2)] animate-pulse ml-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}
