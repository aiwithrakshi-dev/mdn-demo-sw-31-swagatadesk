// Design and developed by https://www.mydesignnexus.in/
import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, UserPlus } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { EmptyState, PageHeader, TableSkeleton } from "@/components/SwagataUI";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatInr } from "@shared/swagata";
import { toast } from "sonner";

export function ServicesPage() {
  const { activeOrg, can } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    durationMinutes: 30,
    bufferMinutes: 5,
    priceInr: 800,
    description: "",
  });

  const { data, isLoading } = useQuery({
    queryKey: ["services", activeOrg?.id],
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          name: string;
          description: string | null;
          durationMinutes: number;
          bufferMinutes: number;
          priceInr: number;
          isBookableOnline: boolean;
        }>;
      }>("/services"),
    enabled: Boolean(activeOrg),
  });

  const createService = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/services", { method: "POST", json: form });
      toast.success("Service created");
      qc.invalidateQueries({ queryKey: ["services"] });
      setOpen(false);
      setForm({ name: "", durationMinutes: 30, bufferMinutes: 5, priceInr: 800, description: "" });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not create service");
    }
  };

  const archiveService = async (id: string) => {
    await apiFetch(`/services/${id}`, { method: "DELETE" });
    toast.success("Service archived");
    qc.invalidateQueries({ queryKey: ["services"] });
  };

  const services = data?.data ?? [];

  return (
    <div className="max-w-5xl mx-auto">
      <PageHeader
        title="Services"
        description="Manage durations, buffer times, and prices used by your calendar and AI receptionist."
        action={
          can("services_manage") && (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4 mr-1.5" /> Add service
            </Button>
          )
        }
      />

      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : services.length === 0 ? (
        <EmptyState title="No services yet" description="Add your first service to accept bookings." />
      ) : (
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]/60 text-left text-xs text-[var(--ink-2)]">
                <th className="py-2.5 px-4 font-medium">Service</th>
                <th className="py-2.5 px-4 font-medium">Online booking</th>
                <th className="py-2.5 px-4 font-medium text-right">Duration</th>
                <th className="py-2.5 px-4 font-medium text-right">Buffer</th>
                <th className="py-2.5 px-4 font-medium text-right">Price</th>
                <th className="py-2.5 px-4 w-16" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {services.map((s) => (
                <tr key={s.id} className="hover:bg-[var(--surface-2)]/40">
                  <td className="py-3 px-4 font-medium">{s.name}</td>
                  <td className="py-3 px-4 text-xs text-[var(--ink-2)]">{s.isBookableOnline ? "Enabled" : "Staff only"}</td>
                  <td className="py-3 px-4 text-right tabular-nums">{s.durationMinutes} min</td>
                  <td className="py-3 px-4 text-right tabular-nums text-[var(--ink-2)]">{s.bufferMinutes} min</td>
                  <td className="py-3 px-4 text-right tabular-nums font-semibold">{formatInr(s.priceInr)}</td>
                  <td className="py-3 px-4 text-right">
                    {can("services_manage") && (
                      <button
                        type="button"
                        aria-label={`Archive ${s.name}`}
                        onClick={() => archiveService(s.id)}
                        className="p-1.5 rounded text-[var(--ink-2)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add service</DialogTitle>
          </DialogHeader>
          <form onSubmit={createService} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label>Service name</Label>
              <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Description (optional)</Label>
              <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Duration (m)</Label>
                <Input
                  type="number"
                  min={10}
                  max={240}
                  value={form.durationMinutes}
                  onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Buffer (m)</Label>
                <Input
                  type="number"
                  min={0}
                  max={60}
                  value={form.bufferMinutes}
                  onChange={(e) => setForm({ ...form, bufferMinutes: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Price (₹)</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.priceInr}
                  onChange={(e) => setForm({ ...form, priceInr: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit">Save service</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function TeamPage() {
  const { activeOrg, terminology, can } = useAuth();
  const qc = useQueryClient();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"manager" | "front_desk" | "practitioner">("front_desk");
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);

  const { data: teamData, isLoading } = useQuery({
    queryKey: ["team", activeOrg?.id],
    queryFn: () =>
      apiFetch<{
        members: Array<{ id: string; fullName: string; email: string; role: string; status: string }>;
        invitations: Array<{ id: string; email: string; role: string; expiresAt: string }>;
        staff: Array<{ id: string; fullName: string; roleTitle?: string | null; isActive: boolean }>;
      }>("/team"),
    enabled: Boolean(activeOrg),
  });

  const sendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ inviteUrl: string }>("/team/invitations", {
        method: "POST",
        json: { email: inviteEmail, role: inviteRole },
      });
      setInviteUrl(res.inviteUrl);
      setInviteEmail("");
      toast.success("Invitation created");
      qc.invalidateQueries({ queryKey: ["team"] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not send invite");
    }
  };

  const changeRole = async (memberId: string, role: string) => {
    await apiFetch(`/team/members/${memberId}`, { method: "PATCH", json: { role } });
    toast.success("Role updated");
    qc.invalidateQueries({ queryKey: ["team"] });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <PageHeader
        title="Team & staff"
        description={`Workspace members, roles, and bookable ${terminology.staffPlural.toLowerCase()}.`}
        action={
          can("team_manage") && (
            <Button size="sm" onClick={() => { setInviteUrl(null); setInviteOpen(true); }}>
              <UserPlus className="h-4 w-4 mr-1.5" /> Invite member
            </Button>
          )
        }
      />

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-base font-semibold">Workspace members</h2>
            <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]/60 text-left text-xs text-[var(--ink-2)]">
                    <th className="py-2.5 px-4 font-medium">Member</th>
                    <th className="py-2.5 px-4 font-medium">Email</th>
                    <th className="py-2.5 px-4 font-medium">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {(teamData?.members ?? []).map((m) => (
                    <tr key={m.id}>
                      <td className="py-3 px-4 font-medium">{m.fullName}</td>
                      <td className="py-3 px-4 text-[var(--ink-2)]">{m.email}</td>
                      <td className="py-3 px-4">
                        {can("team_manage") && m.role !== "owner" ? (
                          <select
                            value={m.role}
                            onChange={(e) => changeRole(m.id, e.target.value)}
                            className="h-8 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs"
                          >
                            <option value="manager">Manager</option>
                            <option value="front_desk">Front desk</option>
                            <option value="practitioner">Practitioner</option>
                          </select>
                        ) : (
                          <span className="capitalize text-xs font-medium">{m.role.replace("_", " ")}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-semibold">Bookable {terminology.staffPlural.toLowerCase()}</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(teamData?.staff ?? []).map((s) => (
                <div
                  key={s.id}
                  className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-medium text-sm">{s.fullName}</div>
                    <div className="text-xs text-[var(--ink-2)]">{s.roleTitle ?? terminology.staffSingular}</div>
                  </div>
                  <span className="rounded-[6px] bg-[var(--success)]/12 px-2 py-0.5 text-xs font-medium text-[var(--success)]">
                    {s.isActive ? "Bookable" : "Paused"}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Invite a team member</DialogTitle>
          </DialogHeader>
          {inviteUrl ? (
            <div className="space-y-4 mt-2">
              <p className="text-sm text-[var(--ink-2)]">
                Simulated invitation email dispatched. Share this link to test accepting the invite:
              </p>
              <code className="block rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs break-all text-[var(--primary)]">
                {window.location.origin}{inviteUrl}
              </code>
              <Button className="w-full" onClick={() => setInviteOpen(false)}>Done</Button>
            </div>
          ) : (
            <form onSubmit={sendInvite} className="space-y-4 mt-2">
              <div className="space-y-1.5">
                <Label>Email address</Label>
                <Input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="teammate@clinic.in"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Role</Label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as "manager" | "front_desk" | "practitioner")}
                  className="w-full h-9 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2.5 text-sm"
                >
                  <option value="front_desk">Front desk</option>
                  <option value="manager">Manager</option>
                  <option value="practitioner">Practitioner</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
                <Button type="submit">Send invite</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
