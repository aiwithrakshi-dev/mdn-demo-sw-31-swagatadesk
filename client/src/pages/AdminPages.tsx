// Design and developed by https://www.mydesignnexus.in/
import React from "react";
import { Link, NavLink, Outlet, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { KpiTile, PageHeader, StatusPill, TableSkeleton } from "@/components/SwagataUI";
import { Button } from "@/components/ui/button";
import { formatRelativeTime } from "@shared/swagata";
import { toast } from "sonner";

export function AdminLayout() {
  const tabs = [
    { to: "/admin", label: "Overview", end: true },
    { to: "/admin/organizations", label: "Organisations" },
    { to: "/admin/users", label: "Users" },
    { to: "/admin/system", label: "System health" },
  ];
  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader
        title="Platform admin"
        description="Cross-tenant overview, organisation lifecycle, users, and background job health."
      />
      <div className="flex flex-wrap gap-1.5 border-b border-[var(--border)] pb-3 mb-6">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              `px-3 py-1.5 rounded-[8px] text-sm font-medium ${
                isActive
                  ? "bg-[var(--primary)]/12 text-[var(--primary)]"
                  : "text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </div>
      <Outlet />
    </div>
  );
}

export function AdminOverviewPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: () =>
      apiFetch<{
        organizations: number;
        users: number;
        appointments: number;
        conversations: number;
        calls: number;
        outboxMessages: number;
      }>("/admin/overview"),
  });

  if (isLoading || !data) return <TableSkeleton rows={4} />;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
      <KpiTile label="Organisations" value={data.organizations} />
      <KpiTile label="Users" value={data.users} />
      <KpiTile label="Appointments" value={data.appointments} highlight="primary" />
      <KpiTile label="Conversations" value={data.conversations} />
      <KpiTile label="Calls" value={data.calls} />
    </div>
  );
}

export function AdminOrgsPage() {
  const { id } = useParams();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "orgs"],
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          name: string;
          slug: string;
          type: string;
          isDemo: boolean;
          isActive: boolean;
          createdAt: string;
        }>;
      }>("/admin/organizations"),
  });

  const toggleActive = async (orgId: string, isActive: boolean) => {
    await apiFetch(`/admin/organizations/${orgId}`, {
      method: "PATCH",
      json: { isActive: !isActive },
    });
    toast.success(!isActive ? "Organisation reactivated" : "Organisation suspended");
    qc.invalidateQueries({ queryKey: ["admin", "orgs"] });
  };

  if (isLoading) return <TableSkeleton rows={5} />;

  const orgs = data?.data ?? [];
  if (id) {
    const org = orgs.find((o) => o.id === id);
    if (!org) return <div className="text-sm text-[var(--ink-2)]">Organisation not found.</div>;
    return (
      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4 max-w-xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">{org.name}</h2>
            <p className="text-xs text-[var(--ink-2)]">/{org.slug} · {org.type}</p>
          </div>
          <StatusPill status={org.isActive ? "confirmed" : "cancelled"} />
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => toggleActive(org.id, org.isActive)}>
            {org.isActive ? "Suspend workspace" : "Reactivate workspace"}
          </Button>
          <Button size="sm" variant="ghost" asChild>
            <Link to="/admin/organizations">Back</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]/60 text-left text-xs text-[var(--ink-2)]">
            <th className="py-2.5 px-4 font-medium">Organisation</th>
            <th className="py-2.5 px-4 font-medium">Type</th>
            <th className="py-2.5 px-4 font-medium">Demo</th>
            <th className="py-2.5 px-4 font-medium">Status</th>
            <th className="py-2.5 px-4 font-medium text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {orgs.map((o) => (
            <tr key={o.id}>
              <td className="py-3 px-4">
                <Link to={`/admin/organizations/${o.id}`} className="font-medium hover:text-[var(--primary)]">
                  {o.name}
                </Link>
                <div className="text-xs text-[var(--ink-2)]">/{o.slug}</div>
              </td>
              <td className="py-3 px-4 capitalize text-xs">{o.type}</td>
              <td className="py-3 px-4 text-xs">{o.isDemo ? "Demo" : "Live"}</td>
              <td className="py-3 px-4">
                <StatusPill status={o.isActive ? "confirmed" : "cancelled"} />
              </td>
              <td className="py-3 px-4 text-right">
                <Button size="sm" variant="outline" onClick={() => toggleActive(o.id, o.isActive)}>
                  {o.isActive ? "Suspend" : "Activate"}
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AdminUsersPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "users"],
    queryFn: () =>
      apiFetch<{
        data: Array<{ id: string; fullName: string; email: string; isPlatformAdmin: boolean; createdAt: string }>;
      }>("/admin/users"),
  });

  if (isLoading) return <TableSkeleton rows={6} />;

  return (
    <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]/60 text-left text-xs text-[var(--ink-2)]">
            <th className="py-2.5 px-4 font-medium">Name</th>
            <th className="py-2.5 px-4 font-medium">Email</th>
            <th className="py-2.5 px-4 font-medium">Admin</th>
            <th className="py-2.5 px-4 font-medium text-right">Joined</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {(data?.data ?? []).map((u) => (
            <tr key={u.id}>
              <td className="py-2.5 px-4 font-medium">{u.fullName}</td>
              <td className="py-2.5 px-4 text-[var(--ink-2)]">{u.email}</td>
              <td className="py-2.5 px-4 text-xs">{u.isPlatformAdmin ? "Platform admin" : "Standard"}</td>
              <td className="py-2.5 px-4 text-right text-xs text-[var(--ink-2)]">
                {formatRelativeTime(u.createdAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AdminSystemPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "system"],
    queryFn: () =>
      apiFetch<{
        jobRuns: Array<{
          id: string;
          jobName: string;
          status: string;
          itemsProcessed: number;
          startedAt: string;
        }>;
      }>("/admin/system"),
  });

  if (isLoading) return <TableSkeleton rows={6} />;

  return (
    <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
      <div className="px-4 py-3 border-b border-[var(--border)] font-semibold text-sm">
        Background reminder job runs
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]/60 text-left text-xs text-[var(--ink-2)]">
            <th className="py-2.5 px-4 font-medium">Job</th>
            <th className="py-2.5 px-4 font-medium">Status</th>
            <th className="py-2.5 px-4 font-medium text-right">Processed</th>
            <th className="py-2.5 px-4 font-medium text-right">Started</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {(data?.jobRuns ?? []).map((j) => (
            <tr key={j.id}>
              <td className="py-2.5 px-4 font-medium">{j.jobName}</td>
              <td className="py-2.5 px-4">
                <StatusPill status={j.status === "ok" || j.status === "completed" ? "completed" : "cancelled"} />
              </td>
              <td className="py-2.5 px-4 text-right tabular-nums">{j.itemsProcessed ?? 0}</td>
              <td className="py-2.5 px-4 text-right text-xs text-[var(--ink-2)]">
                {formatRelativeTime(j.startedAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
