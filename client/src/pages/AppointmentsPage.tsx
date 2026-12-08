// Design and developed by https://www.mydesignnexus.in/
import React, { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  List,
  Plus,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import {
  ChannelBadge,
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
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatInr } from "@shared/swagata";
import { toast } from "sonner";

interface ApptItem {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  serviceId: string;
  serviceName: string;
  staffId: string;
  staffName: string;
  startsAt: string;
  endsAt: string;
  status: string;
  source: string;
  priceInrSnapshot: number;
  notes: string | null;
}

function startOfWeek(date: Date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = (day === 0 ? -6 : 1) - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export default function AppointmentsPage() {
  const { activeOrg, terminology } = useAuth();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();

  const [view, setView] = useState<"week" | "day" | "list">("week");
  const [cursor, setCursor] = useState(() => new Date());
  const [staffFilter, setStaffFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedAppt, setSelectedAppt] = useState<ApptItem | null>(null);
  const [bookOpen, setBookOpen] = useState(params.get("book") === "1");
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const rangeStart = useMemo(() => {
    if (view === "week") return startOfWeek(cursor);
    const d = new Date(cursor);
    d.setHours(0, 0, 0, 0);
    return d;
  }, [cursor, view]);

  const rangeEnd = useMemo(() => {
    const days = view === "week" ? 7 : view === "day" ? 1 : 30;
    return addDays(rangeStart, days);
  }, [rangeStart, view]);

  const { data: apptsData, isLoading } = useQuery({
    queryKey: ["appointments", activeOrg?.id, rangeStart.toISOString(), rangeEnd.toISOString(), staffFilter, statusFilter],
    queryFn: () => {
      const qs = new URLSearchParams({
        from: rangeStart.toISOString(),
        to: rangeEnd.toISOString(),
      });
      if (staffFilter !== "all") qs.set("staffId", staffFilter);
      if (statusFilter !== "all") qs.set("status", statusFilter);
      return apiFetch<{ data: ApptItem[] }>(`/appointments?${qs.toString()}`);
    },
    enabled: Boolean(activeOrg),
  });

  const { data: staffData } = useQuery({
    queryKey: ["team", activeOrg?.id],
    queryFn: () => apiFetch<{ staff: Array<{ id: string; fullName: string }> }>("/team"),
    enabled: Boolean(activeOrg),
  });

  const { data: servicesData } = useQuery({
    queryKey: ["services", activeOrg?.id],
    queryFn: () =>
      apiFetch<{ data: Array<{ id: string; name: string; durationMinutes: number; priceInr: number }> }>("/services"),
    enabled: Boolean(activeOrg),
  });

  const appts = apptsData?.data ?? [];
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(rangeStart, i)), [rangeStart]);

  const updateStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/appointments/${id}/status`, { method: "POST", json: { status } });
      toast.success(`Appointment marked ${status.replace("_", " ")}`);
      setSelectedAppt((prev) => (prev && prev.id === id ? { ...prev, status } : prev));
      qc.invalidateQueries({ queryKey: ["appointments"] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not update status");
    }
  };

  const handleDropOnDay = async (targetDay: Date, hour: number) => {
    if (!draggingId) return;
    const appt = appts.find((a) => a.id === draggingId);
    setDraggingId(null);
    if (!appt) return;
    const newStart = new Date(targetDay);
    newStart.setHours(hour, 0, 0, 0);
    try {
      await apiFetch(`/appointments/${appt.id}`, {
        method: "PATCH",
        json: { startsAt: newStart.toISOString() },
      });
      toast.success("Appointment rescheduled");
      qc.invalidateQueries({ queryKey: ["appointments"] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "That slot is not available");
    }
  };

  const openBookDialog = (open: boolean) => {
    setBookOpen(open);
    if (!open && params.get("book")) {
      params.delete("book");
      setParams(params, { replace: true });
    }
  };

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader
        title="Appointments"
        description={`Schedule, confirm, and reschedule ${terminology.customerPlural.toLowerCase()} visits. Drag cards in Week view to reschedule.`}
        action={
          <Button size="sm" onClick={() => openBookDialog(true)}>
            <Plus className="h-4 w-4 mr-1.5" /> New booking
          </Button>
        }
      />

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-0.5">
            {(
              [
                { k: "week", label: "Week", icon: <CalendarIcon className="h-3.5 w-3.5" /> },
                { k: "day", label: "Day", icon: <CalendarIcon className="h-3.5 w-3.5" /> },
                { k: "list", label: "List", icon: <List className="h-3.5 w-3.5" /> },
              ] as const
            ).map((v) => (
              <button
                key={v.k}
                type="button"
                onClick={() => setView(v.k)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-xs font-medium ${
                  view === v.k
                    ? "bg-[var(--primary)] text-[var(--primary-ink)]"
                    : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                }`}
              >
                {v.icon}
                {v.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setCursor((c) => addDays(c, view === "week" ? -7 : -1))}
              aria-label="Previous"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="outline" onClick={() => setCursor(new Date())}>
              Today
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setCursor((c) => addDays(c, view === "week" ? 7 : 1))}
              aria-label="Next"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter by staff"
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            className="h-9 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs"
          >
            <option value="all">All {terminology.staffPlural.toLowerCase()}</option>
            {(staffData?.staff ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs"
          >
            <option value="all">All statuses</option>
            <option value="booked">Booked</option>
            <option value="confirmed">Confirmed</option>
            <option value="checked_in">Checked in</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="no_show">No-show</option>
          </select>
        </div>
      </div>

      {/* Views */}
      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : view === "week" ? (
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
          <div className="min-w-[840px] grid grid-cols-7 divide-x divide-[var(--border)]">
            {weekDays.map((day) => {
              const dayKey = day.toDateString();
              const isToday = dayKey === new Date().toDateString();
              const dayAppts = appts.filter((a) => new Date(a.startsAt).toDateString() === dayKey);

              return (
                <div
                  key={dayKey}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropOnDay(day, 10)}
                  className="min-h-[460px] flex flex-col"
                >
                  <div
                    className={`p-3 border-b border-[var(--border)] text-center ${
                      isToday ? "bg-[var(--primary)]/10" : "bg-[var(--surface-2)]/50"
                    }`}
                  >
                    <div className="text-[11px] uppercase tracking-wider text-[var(--ink-2)]">
                      {day.toLocaleDateString("en-IN", { weekday: "short" })}
                    </div>
                    <div className={`text-sm font-semibold tabular-nums mt-0.5 ${isToday ? "text-[var(--primary)]" : ""}`}>
                      {day.getDate()} {day.toLocaleDateString("en-IN", { month: "short" })}
                    </div>
                  </div>

                  <div className="p-2 space-y-2 flex-1">
                    {dayAppts.length === 0 ? (
                      <div className="py-8 text-center text-[11px] text-[var(--ink-2)]/60">No bookings</div>
                    ) : (
                      dayAppts.map((a) => (
                        <div
                          key={a.id}
                          draggable
                          onDragStart={() => setDraggingId(a.id)}
                          onClick={() => setSelectedAppt(a)}
                          className="cursor-pointer rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-2.5 text-xs hover:border-[var(--primary)] transition-colors space-y-1"
                        >
                          <div className="font-semibold tabular-nums text-[var(--primary)]">
                            {new Date(a.startsAt).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                              hour12: true,
                            })}
                          </div>
                          <div className="font-medium text-[var(--ink)] truncate">{a.customerName}</div>
                          <div className="text-[11px] text-[var(--ink-2)] truncate">{a.serviceName}</div>
                          <div className="pt-1">
                            <StatusPill status={a.status} />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : view === "day" ? (
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
          <div className="px-4 py-3 bg-[var(--surface-2)]/50 font-semibold text-sm">
            {rangeStart.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </div>
          {appts.length === 0 ? (
            <EmptyState
              title="No appointments on this day"
              description="Click New booking to schedule a visit."
            />
          ) : (
            appts.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setSelectedAppt(a)}
                className="w-full text-left p-4 hover:bg-[var(--surface-2)]/60 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <span className="text-sm font-semibold tabular-nums w-20 shrink-0">
                    {new Date(a.startsAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}
                  </span>
                  <div className="min-w-0">
                    <div className="font-medium text-sm truncate">{a.customerName}</div>
                    <div className="text-xs text-[var(--ink-2)]">
                      {a.serviceName} · {a.staffName}
                    </div>
                  </div>
                </div>
                <StatusPill status={a.status} />
              </button>
            ))
          )}
        </div>
      ) : (
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]/60 text-left text-xs text-[var(--ink-2)]">
                <th className="py-2.5 px-4 font-medium">Date & time</th>
                <th className="py-2.5 px-4 font-medium">{terminology.customerSingular}</th>
                <th className="py-2.5 px-4 font-medium">Service</th>
                <th className="py-2.5 px-4 font-medium">{terminology.staffSingular}</th>
                <th className="py-2.5 px-4 font-medium">Source</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Fee</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {appts.map((a) => (
                <tr
                  key={a.id}
                  onClick={() => setSelectedAppt(a)}
                  className="hover:bg-[var(--surface-2)]/60 cursor-pointer"
                >
                  <td className="py-3 px-4 tabular-nums whitespace-nowrap">
                    {new Date(a.startsAt).toLocaleString("en-IN", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td className="py-3 px-4 font-medium">{a.customerName}</td>
                  <td className="py-3 px-4 text-[var(--ink-2)]">{a.serviceName}</td>
                  <td className="py-3 px-4 text-[var(--ink-2)]">{a.staffName}</td>
                  <td className="py-3 px-4">
                    <ChannelBadge channel={a.source} />
                  </td>
                  <td className="py-3 px-4">
                    <StatusPill status={a.status} />
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums font-medium">{formatInr(a.priceInrSnapshot ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Event Drawer */}
      <Sheet open={Boolean(selectedAppt)} onOpenChange={(o) => !o && setSelectedAppt(null)}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          {selectedAppt && (
            <>
              <SheetHeader>
                <SheetTitle>{selectedAppt.serviceName}</SheetTitle>
              </SheetHeader>
              <div className="mt-5 space-y-5 text-sm">
                <div className="flex items-center gap-2 flex-wrap">
                  <StatusPill status={selectedAppt.status} />
                  <ChannelBadge channel={selectedAppt.source} />
                </div>

                <dl className="grid grid-cols-2 gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-4 text-xs">
                  <div>
                    <dt className="text-[var(--ink-2)]">{terminology.customerSingular}</dt>
                    <dd className="font-semibold text-sm mt-0.5">{selectedAppt.customerName}</dd>
                    <dd className="text-[var(--ink-2)] tabular-nums">{selectedAppt.customerPhone}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--ink-2)]">{terminology.staffSingular}</dt>
                    <dd className="font-semibold text-sm mt-0.5">{selectedAppt.staffName}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--ink-2)]">When</dt>
                    <dd className="font-medium mt-0.5 tabular-nums">
                      {new Date(selectedAppt.startsAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--ink-2)]">Fee</dt>
                    <dd className="font-semibold mt-0.5 tabular-nums">{formatInr(selectedAppt.priceInrSnapshot ?? 0)}</dd>
                  </div>
                </dl>

                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-2)]">
                    Update status
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button size="sm" variant="outline" onClick={() => updateStatus(selectedAppt.id, "confirmed")}>
                      Confirm
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => updateStatus(selectedAppt.id, "checked_in")}>
                      Check in
                    </Button>
                    <Button size="sm" onClick={() => updateStatus(selectedAppt.id, "completed")}>
                      Complete
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => updateStatus(selectedAppt.id, "no_show")}>
                      Mark no-show
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      className="col-span-2"
                      onClick={() => updateStatus(selectedAppt.id, "cancelled")}
                    >
                      Cancel appointment
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* New Booking Dialog with Live SlotFinder */}
      <NewBookingDialog
        open={bookOpen}
        onOpenChange={openBookDialog}
        services={servicesData?.data ?? []}
        staff={staffData?.staff ?? []}
      />
    </div>
  );
}

function NewBookingDialog({
  open,
  onOpenChange,
  services,
  staff,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  services: Array<{ id: string; name: string; durationMinutes: number; priceInr: number }>;
  staff: Array<{ id: string; fullName: string }>;
}) {
  const qc = useQueryClient();
  const [serviceId, setServiceId] = useState("");
  const [staffId, setStaffId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedSlot, setSelectedSlot] = useState<{ startsAt: string; staffId: string } | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const effectiveServiceId = serviceId || services[0]?.id || "";

  const { data: slotsData, isFetching: loadingSlots } = useQuery({
    queryKey: ["availability", effectiveServiceId, staffId, date],
    queryFn: () => {
      const qs = new URLSearchParams({ serviceId: effectiveServiceId, date });
      if (staffId) qs.set("staffId", staffId);
      return apiFetch<{ data: Array<{ startsAt: string; staffId: string; staffName: string }> }>(
        `/availability?${qs.toString()}`
      );
    },
    enabled: open && Boolean(effectiveServiceId && date),
  });

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot || !effectiveServiceId) {
      toast.error("Please select an available time slot");
      return;
    }
    setSubmitting(true);
    try {
      const cust = await apiFetch<{ id: string }>("/customers", {
        method: "POST",
        json: { fullName: customerName, phone: customerPhone, preferredLanguage: "en" },
      });
      await apiFetch("/appointments", {
        method: "POST",
        json: {
          customerId: cust.id,
          serviceId: effectiveServiceId,
          staffId: selectedSlot.staffId,
          startsAt: selectedSlot.startsAt,
          source: "staff",
        },
      });
      toast.success("Appointment booked");
      qc.invalidateQueries({ queryKey: ["appointments"] });
      onOpenChange(false);
      setCustomerName("");
      setCustomerPhone("");
      setSelectedSlot(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not book slot");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Book an appointment</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleBook} className="space-y-4 mt-2">
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Service</Label>
              <select
                value={effectiveServiceId}
                onChange={(e) => {
                  setServiceId(e.target.value);
                  setSelectedSlot(null);
                }}
                className="w-full h-9 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2.5 text-sm"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.durationMinutes}m · {formatInr(s.priceInr)})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Date</Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setSelectedSlot(null);
                }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Staff preference</Label>
            <select
              value={staffId}
              onChange={(e) => {
                setStaffId(e.target.value);
                setSelectedSlot(null);
              }}
              className="w-full h-9 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2.5 text-sm"
            >
              <option value="">Any available staff</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label>Available slots</Label>
            {loadingSlots ? (
              <div className="text-xs text-[var(--ink-2)] py-2">Finding open slots...</div>
            ) : (slotsData?.data ?? []).length === 0 ? (
              <div className="text-xs text-[var(--ink-2)] py-2">No open slots on this date. Try another day.</div>
            ) : (
              <div className="grid grid-cols-3 gap-2 max-h-40 overflow-y-auto p-0.5">
                {(slotsData?.data ?? []).slice(0, 18).map((slot) => {
                  const isPicked =
                    selectedSlot?.startsAt === slot.startsAt && selectedSlot?.staffId === slot.staffId;
                  return (
                    <button
                      key={`${slot.startsAt}-${slot.staffId}`}
                      type="button"
                      onClick={() => setSelectedSlot({ startsAt: slot.startsAt, staffId: slot.staffId })}
                      className={`rounded-[8px] border px-2 py-1.5 text-xs text-left transition-colors ${
                        isPicked
                          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-ink)]"
                          : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--primary)]"
                      }`}
                    >
                      <div className="font-semibold tabular-nums">
                        {new Date(slot.startsAt).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                          hour12: true,
                        })}
                      </div>
                      <div className="truncate opacity-80 text-[11px]">{slot.staffName}</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border)]">
            <div className="space-y-1.5">
              <Label htmlFor="bk-name">Customer name</Label>
              <Input
                id="bk-name"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Priya Shetty"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bk-phone">Phone number</Label>
              <Input
                id="bk-phone"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+91 98450 12345"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || !selectedSlot}>
              {submitting ? "Booking..." : "Confirm booking"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
