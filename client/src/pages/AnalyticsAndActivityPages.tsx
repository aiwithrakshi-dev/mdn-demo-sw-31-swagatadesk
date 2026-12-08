// Design and developed by https://www.mydesignnexus.in/
import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Download, Table as TableIcon } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { KpiTile, PageHeader, TableSkeleton } from "@/components/SwagataUI";
import { Button } from "@/components/ui/button";
import { formatInr, formatRelativeTime } from "@shared/swagata";

interface AnalyticsResponse {
  canSeeRevenue?: boolean;
  current?: {
    aiHandledShare?: number;
    bookingsByAi?: number;
    afterHoursBookings?: number;
    estimatedRevenueByAi?: number;
    callsAnswered?: number;
    missedCalls?: number;
    noShowRate?: number;
    totalAppointments?: number;
  };
  timeSeries?: Array<{ date: string; ai: number; staff: number }>;
  byChannel?: Array<{ channel: string; count: number }>;
  topServices?: Array<{ serviceName?: string; name?: string; count: number; revenueInr?: number }>;
  heatmap?: Array<{ hour: number; count: number }>;
}

export function AnalyticsPage() {
  const { activeOrg } = useAuth();
  const [range, setRange] = useState<"7d" | "30d" | "90d">("30d");
  const [showTable, setShowTable] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["analytics", activeOrg?.id, range],
    queryFn: () => apiFetch<AnalyticsResponse>(`/analytics?range=${range}`),
    enabled: Boolean(activeOrg),
  });

  const cur = data?.current ?? {};
  const series = (data?.timeSeries ?? []).map((row) => ({
    ...row,
    total: (row.ai ?? 0) + (row.staff ?? 0),
  }));
  const topServices = data?.topServices ?? [];
  const byChannel = data?.byChannel ?? [];
  const maxChannel = Math.max(1, ...byChannel.map((c) => c.count));

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Analytics"
        description="Bookings saved by AI, no-show rates, channel mix, and service performance."
        action={
          <div className="inline-flex rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-0.5">
            {(["7d", "30d", "90d"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`px-3 py-1 rounded-[6px] text-xs font-medium ${
                  range === r
                    ? "bg-[var(--primary)] text-[var(--primary-ink)]"
                    : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        }
      />

      {isLoading || !data ? (
        <TableSkeleton rows={6} />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiTile label="Total appointments" value={cur.totalAppointments ?? 0} />
            <KpiTile
              label="Booked by AI"
              value={`${cur.bookingsByAi ?? 0} (${cur.aiHandledShare ?? 0}%)`}
              highlight="primary"
              sublabel={`${cur.afterHoursBookings ?? 0} after hours`}
            />
            <KpiTile label="No-show rate" value={`${cur.noShowRate ?? 0}%`} />
            <KpiTile
              label="Estimated revenue by AI"
              value={data.canSeeRevenue !== false ? formatInr(cur.estimatedRevenueByAi ?? 0) : "Restricted"}
              sublabel={`${cur.callsAnswered ?? 0} calls answered · ${cur.missedCalls ?? 0} missed`}
            />
          </div>

          <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold">Bookings over time</h2>
                <p className="text-xs text-[var(--ink-2)]">AI receptionist vs front desk</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => setShowTable((s) => !s)}>
                {showTable ? (
                  <>
                    <BarChart3 className="h-3.5 w-3.5 mr-1.5" /> Show as chart
                  </>
                ) : (
                  <>
                    <TableIcon className="h-3.5 w-3.5 mr-1.5" /> Show as table
                  </>
                )}
              </Button>
            </div>

            {showTable ? (
              <div className="overflow-x-auto max-h-72">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-left text-xs text-[var(--ink-2)]">
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3 text-right">AI</th>
                      <th className="py-2 px-3 text-right">Front desk</th>
                      <th className="py-2 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {series.map((row) => (
                      <tr key={row.date}>
                        <td className="py-2 px-3 tabular-nums">{row.date}</td>
                        <td className="py-2 px-3 text-right tabular-nums">{row.ai}</td>
                        <td className="py-2 px-3 text-right tabular-nums">{row.staff}</td>
                        <td className="py-2 px-3 text-right tabular-nums font-medium">{row.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={series}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: "var(--ink-2)" }}
                      tickFormatter={(v) => String(v).slice(5)}
                    />
                    <YAxis tick={{ fontSize: 11, fill: "var(--ink-2)" }} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--surface)",
                        border: "1px solid var(--border)",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="ai" stackId="a" name="Booked by AI" fill="var(--primary)" />
                    <Bar dataKey="staff" stackId="a" name="Front desk" fill="var(--attention)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          <div className="grid lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <h2 className="text-base font-semibold mb-3">Top services</h2>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] text-left text-xs text-[var(--ink-2)]">
                    <th className="py-2 font-medium">Service</th>
                    <th className="py-2 font-medium text-right">Bookings</th>
                    <th className="py-2 font-medium text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {topServices.map((s, idx) => (
                    <tr key={s.serviceName ?? s.name ?? idx}>
                      <td className="py-2.5 font-medium">{s.serviceName ?? s.name}</td>
                      <td className="py-2.5 text-right tabular-nums">{s.count}</td>
                      <td className="py-2.5 text-right tabular-nums font-semibold">
                        {formatInr(s.revenueInr ?? 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="lg:col-span-5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <h2 className="text-base font-semibold mb-3">Conversations by channel</h2>
              <div className="space-y-3">
                {byChannel.map((c) => {
                  const pct = Math.round((c.count / maxChannel) * 100);
                  return (
                    <div key={c.channel} className="flex items-center gap-3 text-xs">
                      <span className="w-20 capitalize text-[var(--ink-2)]">{c.channel.replace("_", " ")}</span>
                      <div className="flex-1 h-4 rounded bg-[var(--surface-2)] overflow-hidden">
                        <div className="h-full bg-[var(--primary)] rounded" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-8 text-right tabular-nums font-medium">{c.count}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

export function ActivityPage() {
  const { activeOrg } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ["activity", activeOrg?.id],
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          action: string;
          targetType: string | null;
          actorName: string | null;
          createdAt: string;
        }>;
      }>("/activity"),
    enabled: Boolean(activeOrg),
  });

  return (
    <div className="max-w-5xl mx-auto">
      <PageHeader
        title="Activity log"
        description="Audit trail of bookings, status updates, team changes, and configuration edits."
        action={
          <Button variant="outline" size="sm" asChild>
            <a href="/api/v1/activity?format=csv" download>
              <Download className="h-4 w-4 mr-1.5" /> Export
            </a>
          </Button>
        }
      />

      {isLoading ? (
        <TableSkeleton rows={8} />
      ) : (
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]/60 text-left text-xs text-[var(--ink-2)]">
                <th className="py-2.5 px-4 font-medium">Action</th>
                <th className="py-2.5 px-4 font-medium">Entity</th>
                <th className="py-2.5 px-4 font-medium">Actor</th>
                <th className="py-2.5 px-4 font-medium text-right">When</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {(data?.data ?? []).map((row) => (
                <tr key={row.id}>
                  <td className="py-2.5 px-4 font-medium">{row.action}</td>
                  <td className="py-2.5 px-4 text-xs text-[var(--ink-2)] capitalize">
                    {(row.targetType ?? "workspace").replace("_", " ")}
                  </td>
                  <td className="py-2.5 px-4 text-xs text-[var(--ink-2)]">{row.actorName ?? "System"}</td>
                  <td className="py-2.5 px-4 text-right text-xs text-[var(--ink-2)] whitespace-nowrap">
                    {formatRelativeTime(row.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
