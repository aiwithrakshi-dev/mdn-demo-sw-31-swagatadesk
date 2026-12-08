// Design and developed by https://www.mydesignnexus.in/
import React from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Calendar,
  Copy,
  ExternalLink,
  MessageCircle,
  PhoneMissed,
  Plus,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import {
  ChannelBadge,
  EmptyState,
  ErrorState,
  KpiTile,
  PageHeader,
  StatusPill,
  TableSkeleton,
} from "@/components/SwagataUI";
import { Button } from "@/components/ui/button";
import { formatInr, formatRelativeTime } from "@shared/swagata";
import { toast } from "sonner";

interface DashboardResponse {
  kpis?: {
    todayAppointments?: number;
    bookedByAiThisWeek?: number;
    afterHoursSavesThisWeek?: number;
    needsHumanNow?: number;
    noShowRate30d?: number;
  };
  todayTimeline?: Array<{
    id: string;
    startsAt: string;
    endsAt: string;
    status: string;
    source: string;
    afterHours?: boolean;
    customerName: string;
    serviceName: string;
    staffName: string;
  }>;
}

export default function DashboardPage() {
  const { activeOrg } = useAuth();
  const qc = useQueryClient();

  const {
    data: dashboard,
    isLoading: loadingDash,
    isError: errorDash,
    refetch: refetchDash,
  } = useQuery({
    queryKey: ["dashboard", activeOrg?.id],
    queryFn: () => apiFetch<DashboardResponse>("/dashboard"),
    enabled: Boolean(activeOrg),
  });

  const { data: analytics } = useQuery({
    queryKey: ["analytics", activeOrg?.id, "30d"],
    queryFn: () =>
      apiFetch<{
        canSeeRevenue?: boolean;
        current?: {
          bookingsByAi?: number;
          aiHandledShare?: number;
          estimatedRevenueByAi?: number;
          noShowRate?: number;
        };
      }>("/analytics?range=30d"),
    enabled: Boolean(activeOrg),
  });

  const { data: needsHuman } = useQuery({
    queryKey: ["inbox", "needs-human", activeOrg?.id],
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          channel: string;
          customerName: string;
          lastMessagePreview: string;
          lastMessageAt: string;
        }>;
      }>("/inbox/conversations?status=needs_human"),
    enabled: Boolean(activeOrg),
  });

  const { data: missedCalls } = useQuery({
    queryKey: ["calls", "missed", activeOrg?.id],
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          fromNumber: string;
          customerName: string | null;
          startedAt: string;
          outcome: string;
        }>;
      }>("/calls?outcome=missed"),
    enabled: Boolean(activeOrg),
  });

  const updateStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/appointments/${id}/status`, { method: "POST", json: { status } });
      toast.success(`Marked as ${status.replace("_", " ")}`);
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["appointments"] });
    } catch {
      toast.error("Could not update appointment status");
    }
  };

  const copyPublicLink = () => {
    if (!activeOrg) return;
    navigator.clipboard.writeText(`${window.location.origin}/chat/${activeOrg.slug}`);
    toast.success("Public booking link copied");
  };

  const appts = dashboard?.todayTimeline ?? [];
  const kpis = dashboard?.kpis;
  const handoffs = needsHuman?.data ?? [];
  const missed = (missedCalls?.data ?? []).slice(0, 5);
  const needsHumanCount = kpis?.needsHumanNow ?? handoffs.length;

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader
        title="Today's front desk"
        description={`Live schedule, handoffs, and AI receptionist activity for ${activeOrg?.name ?? "your workspace"}.`}
        action={
          <>
            <Button variant="outline" size="sm" onClick={copyPublicLink}>
              <Copy className="h-4 w-4 mr-1.5" /> Booking link
            </Button>
            <Button size="sm" asChild>
              <Link to="/app/appointments?book=1">
                <Plus className="h-4 w-4 mr-1.5" /> Book appointment
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiTile
          label="Today's appointments"
          value={kpis?.todayAppointments ?? appts.length}
          sublabel={`${appts.filter((a) => a.status === "confirmed" || a.status === "checked_in").length} confirmed or checked in`}
        />
        <KpiTile
          label="Needs human right now"
          value={needsHumanCount}
          highlight={needsHumanCount > 0 ? "attention" : undefined}
          sublabel={needsHumanCount > 0 ? "Open inbox to reply" : "AI handling everything smoothly"}
        />
        <KpiTile
          label="Booked by AI (7d)"
          value={kpis?.bookedByAiThisWeek ?? analytics?.current?.bookingsByAi ?? 0}
          highlight="primary"
          sublabel={`${kpis?.afterHoursSavesThisWeek ?? 0} booked after hours`}
        />
        <KpiTile
          label="Estimated revenue by AI (30d)"
          value={formatInr(analytics?.current?.estimatedRevenueByAi ?? 0)}
          sublabel={`No-show rate ${kpis?.noShowRate30d ?? analytics?.current?.noShowRate ?? 0}%`}
        />
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Today's schedule</h2>
            <Link
              to="/app/appointments"
              className="text-xs font-medium text-[var(--primary)] hover:underline inline-flex items-center gap-1"
            >
              Open full calendar <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loadingDash ? (
            <TableSkeleton rows={5} />
          ) : errorDash ? (
            <ErrorState onRetry={refetchDash} />
          ) : appts.length === 0 ? (
            <EmptyState
              title="No appointments scheduled for today"
              description="Book one manually or share your public booking chat link."
              action={
                <Button size="sm" asChild>
                  <Link to="/app/appointments?book=1">Book appointment</Link>
                </Button>
              }
            />
          ) : (
            <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
              {appts.map((a) => {
                const start = new Date(a.startsAt);
                const timeStr = start.toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true,
                });
                return (
                  <div
                    key={a.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="text-sm font-semibold tabular-nums text-[var(--ink)] w-20 shrink-0 pt-0.5">
                        {timeStr}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-sm text-[var(--ink)] truncate">
                            {a.customerName}
                          </span>
                          <StatusPill status={a.status} />
                          {a.source !== "staff" && <ChannelBadge channel={a.source} />}
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--ink-2)]">
                          {a.serviceName} · {a.staffName}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {a.status === "booked" && (
                        <Button size="sm" variant="outline" onClick={() => updateStatus(a.id, "confirmed")}>
                          Confirm
                        </Button>
                      )}
                      {(a.status === "booked" || a.status === "confirmed") && (
                        <Button size="sm" variant="outline" onClick={() => updateStatus(a.id, "checked_in")}>
                          Check in
                        </Button>
                      )}
                      {a.status === "checked_in" && (
                        <Button size="sm" onClick={() => updateStatus(a.id, "completed")}>
                          Complete
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageCircle className="h-4 w-4 text-[var(--attention)]" />
                <h2 className="text-sm font-semibold">Needs human attention</h2>
              </div>
              <Link to="/app/inbox" className="text-xs font-medium text-[var(--primary)] hover:underline">
                View inbox
              </Link>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {handoffs.length === 0 ? (
                <div className="p-6 text-center text-sm text-[var(--ink-2)]">
                  No conversations waiting for staff right now.
                </div>
              ) : (
                handoffs.slice(0, 5).map((c) => (
                  <Link
                    key={c.id}
                    to={`/app/inbox/${c.id}`}
                    className="block px-4 py-3 hover:bg-[var(--surface-2)] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[var(--ink)]">
                        {c.customerName || "Visitor"}
                      </span>
                      <span className="text-[11px] text-[var(--ink-2)]">
                        {formatRelativeTime(c.lastMessageAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--ink-2)] line-clamp-1">{c.lastMessagePreview}</p>
                  </Link>
                ))
              )}
            </div>
          </section>

          <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PhoneMissed className="h-4 w-4 text-[var(--danger)]" />
                <h2 className="text-sm font-semibold">Recent missed calls</h2>
              </div>
              <Link to="/app/calls" className="text-xs font-medium text-[var(--primary)] hover:underline">
                All calls
              </Link>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {missed.length === 0 ? (
                <div className="p-6 text-center text-sm text-[var(--ink-2)]">No missed calls logged.</div>
              ) : (
                missed.map((call) => (
                  <Link
                    key={call.id}
                    to={`/app/calls/${call.id}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--surface-2)] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">
                        {call.customerName || call.fromNumber}
                      </div>
                      <div className="text-xs text-[var(--ink-2)]">
                        {formatRelativeTime(call.startedAt)}
                      </div>
                    </div>
                    <StatusPill status={call.outcome} />
                  </Link>
                ))
              )}
            </div>
          </section>

          {activeOrg && (
            <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-[var(--primary)]" /> Public booking chat
                </div>
                <p className="text-xs text-[var(--ink-2)] truncate mt-0.5">/chat/{activeOrg.slug}</p>
              </div>
              <Button size="sm" variant="outline" asChild>
                <Link to={`/chat/${activeOrg.slug}`} target="_blank">
                  Open <ExternalLink className="h-3.5 w-3.5 ml-1" />
                </Link>
              </Button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
