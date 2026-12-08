// Design and developed by https://www.mydesignnexus.in/
import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Download, Plus, Search, Tag } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import {
  AvatarInitials,
  EmptyState,
  PageHeader,
  StatusPill,
  TableSkeleton,
} from "@/components/SwagataUI";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

interface CustomerRow {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  preferredLanguage: string;
  reminderConsent: boolean;
  tags: string[];
  notes: string | null;
  createdAt: string;
}

export default function CustomersPage() {
  const { id } = useParams();
  const { activeOrg, terminology } = useAuth();
  const qc = useQueryClient();

  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [bulkTagOpen, setBulkTagOpen] = useState(false);
  const [newTag, setNewTag] = useState("");
  const [form, setForm] = useState({ fullName: "", phone: "", email: "", preferredLanguage: "en" });

  const { data: listData, isLoading } = useQuery({
    queryKey: ["customers", activeOrg?.id, q],
    queryFn: () =>
      apiFetch<{ data: CustomerRow[] }>(`/customers${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`),
    enabled: Boolean(activeOrg && !id),
  });

  const { data: detailData } = useQuery({
    queryKey: ["customers", "detail", id],
    queryFn: () =>
      apiFetch<{
        customer: CustomerRow;
        appointments: Array<{ id: string; startsAt: string; status: string; serviceName: string; staffName: string }>;
        conversations: Array<{ id: string; channel: string; status: string; lastMessagePreview: string }>;
      }>(`/customers/${id}`),
    enabled: Boolean(activeOrg && id),
  });

  const createCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/customers", { method: "POST", json: form });
      toast.success(`${terminology.customerSingular} added`);
      qc.invalidateQueries({ queryKey: ["customers"] });
      setAddOpen(false);
      setForm({ fullName: "", phone: "", email: "", preferredLanguage: "en" });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not add customer");
    }
  };

  const applyBulkTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTag.trim() || selected.length === 0) return;
    await apiFetch("/customers/bulk-tag", {
      method: "POST",
      json: { ids: selected, tag: newTag.trim() },
    });
    toast.success(`Tagged ${selected.length} ${terminology.customerPlural.toLowerCase()}`);
    setSelected([]);
    setNewTag("");
    setBulkTagOpen(false);
    qc.invalidateQueries({ queryKey: ["customers"] });
  };

  const toggleConsent = async (customer: CustomerRow, field: "whatsappOptIn" | "smsOptIn") => {
    await apiFetch(`/customers/${customer.id}`, {
      method: "PATCH",
      json: { reminderConsent: !customer.reminderConsent },
    });
    toast.success("Consent preference updated");
    qc.invalidateQueries({ queryKey: ["customers"] });
  };

  if (id && detailData) {
    const { customer, appointments, conversations } = detailData;
    return (
      <div className="max-w-5xl mx-auto">
        <div className="mb-4">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/app/customers">
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Back to {terminology.customerPlural.toLowerCase()}
            </Link>
          </Button>
        </div>

        <PageHeader
          title={customer.fullName}
          description={`${customer.phone}${customer.email ? ` · ${customer.email}` : ""} · Preferred language: ${customer.preferredLanguage.toUpperCase()}`}
        />

        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
              <h2 className="text-sm font-semibold">Reminder consent</h2>
              <label className="flex items-center justify-between text-sm">
                <span>WhatsApp & SMS reminders</span>
                <input
                  type="checkbox"
                  checked={customer.reminderConsent !== false}
                  onChange={() => toggleConsent(customer, "whatsappOptIn")}
                  className="accent-[var(--primary)] h-4 w-4"
                />
              </label>
            </div>

            <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <h2 className="text-sm font-semibold mb-2">Tags</h2>
              <div className="flex flex-wrap gap-1.5">
                {(customer.tags ?? []).length === 0 ? (
                  <span className="text-xs text-[var(--ink-2)]">No tags yet.</span>
                ) : (
                  customer.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-[6px] border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-xs font-medium"
                    >
                      {t}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-6">
            <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--border)] font-semibold text-sm">
                Appointment history ({appointments.length})
              </div>
              <div className="divide-y divide-[var(--border)]">
                {appointments.length === 0 ? (
                  <div className="p-6 text-center text-sm text-[var(--ink-2)]">No appointments yet.</div>
                ) : (
                  appointments.map((a) => (
                    <div key={a.id} className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                      <div>
                        <div className="font-medium">{a.serviceName}</div>
                        <div className="text-xs text-[var(--ink-2)] tabular-nums">
                          {new Date(a.startsAt).toLocaleString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          · {a.staffName}
                        </div>
                      </div>
                      <StatusPill status={a.status} />
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--border)] font-semibold text-sm">
                Conversations ({conversations.length})
              </div>
              <div className="divide-y divide-[var(--border)]">
                {conversations.length === 0 ? (
                  <div className="p-6 text-center text-sm text-[var(--ink-2)]">No conversations yet.</div>
                ) : (
                  conversations.map((c) => (
                    <Link
                      key={c.id}
                      to={`/app/inbox/${c.id}`}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--surface-2)] text-sm"
                    >
                      <span className="truncate text-[var(--ink-2)]">{c.lastMessagePreview}</span>
                      <StatusPill status={c.status} />
                    </Link>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const customers = listData?.data ?? [];

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader
        title={terminology.customerPlural}
        description={`Directory, reminder consent, and visit history for all ${terminology.customerPlural.toLowerCase()}.`}
        action={
          <>
            <Button variant="outline" size="sm" asChild>
              <a href="/api/v1/customers/export.csv" download>
                <Download className="h-4 w-4 mr-1.5" /> Export CSV
              </a>
            </Button>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4 mr-1.5" /> Add {terminology.customerSingular.toLowerCase()}
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="relative w-full sm:w-80">
          <Search className="h-4 w-4 text-[var(--ink-2)] absolute left-3 top-2.5" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Search ${terminology.customerPlural.toLowerCase()} by name or phone...`}
            className="w-full h-9 pl-9 pr-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-sm outline-none focus:border-[var(--primary)]"
          />
        </div>
        {selected.length > 0 && (
          <Button size="sm" variant="outline" onClick={() => setBulkTagOpen(true)}>
            <Tag className="h-3.5 w-3.5 mr-1.5" /> Tag {selected.length} selected
          </Button>
        )}
      </div>

      {isLoading ? (
        <TableSkeleton rows={8} />
      ) : customers.length === 0 ? (
        <EmptyState
          title={`No ${terminology.customerPlural.toLowerCase()} found`}
          description="Try clearing your search or add a new record."
        />
      ) : (
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]/60 text-left text-xs text-[var(--ink-2)]">
                <th className="py-2.5 px-4 w-10">
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={selected.length === customers.length && customers.length > 0}
                    onChange={(e) => setSelected(e.target.checked ? customers.map((c) => c.id) : [])}
                  />
                </th>
                <th className="py-2.5 px-4 font-medium">Name</th>
                <th className="py-2.5 px-4 font-medium">Phone</th>
                <th className="py-2.5 px-4 font-medium">Language</th>
                <th className="py-2.5 px-4 font-medium">Consent</th>
                <th className="py-2.5 px-4 font-medium">Tags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-[var(--surface-2)]/50">
                  <td className="py-3 px-4">
                    <input
                      type="checkbox"
                      aria-label={`Select ${c.fullName}`}
                      checked={selected.includes(c.id)}
                      onChange={(e) =>
                        setSelected((prev) =>
                          e.target.checked ? [...prev, c.id] : prev.filter((x) => x !== c.id)
                        )
                      }
                    />
                  </td>
                  <td className="py-3 px-4">
                    <Link
                      to={`/app/customers/${c.id}`}
                      className="inline-flex items-center gap-2.5 font-medium text-[var(--ink)] hover:text-[var(--primary)]"
                    >
                      <AvatarInitials name={c.fullName} size="sm" />
                      <span>{c.fullName}</span>
                    </Link>
                  </td>
                  <td className="py-3 px-4 tabular-nums text-[var(--ink-2)]">{c.phone}</td>
                  <td className="py-3 px-4 uppercase text-xs">{c.preferredLanguage}</td>
                  <td className="py-3 px-4 text-xs text-[var(--ink-2)]">
                    {c.reminderConsent !== false ? "Opted in" : "Opted out"}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex flex-wrap gap-1">
                      {(c.tags ?? []).slice(0, 3).map((t) => (
                        <span
                          key={t}
                          className="rounded-[6px] border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 text-[11px]"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Customer Modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add {terminology.customerSingular.toLowerCase()}</DialogTitle>
          </DialogHeader>
          <form onSubmit={createCustomer} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label>Full name</Label>
              <Input
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98450 12345"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Email (optional)</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Preferred language</Label>
              <select
                value={form.preferredLanguage}
                onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })}
                className="w-full h-9 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2.5 text-sm"
              >
                <option value="en">English</option>
                <option value="kn">Kannada</option>
                <option value="hi">Hindi</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Bulk Tag Modal */}
      <Dialog open={bulkTagOpen} onOpenChange={setBulkTagOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Add tag to {selected.length} selected</DialogTitle>
          </DialogHeader>
          <form onSubmit={applyBulkTag} className="space-y-4 mt-2">
            <Input
              required
              placeholder="e.g., VIP, Follow-up"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setBulkTagOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Apply tag</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
