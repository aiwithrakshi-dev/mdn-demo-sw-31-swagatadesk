// Design and developed by https://www.mydesignnexus.in/
import React, { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RotateCcw, Trash2 } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { PageHeader } from "@/components/SwagataUI";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export function SettingsLayout() {
  const tabs = [
    { to: "/app/settings/business", label: "Business" },
    { to: "/app/settings/hours", label: "Hours & holidays" },
    { to: "/app/settings/notifications", label: "Notifications" },
    { to: "/app/settings/account", label: "Account" },
    { to: "/app/settings/data", label: "Data & reset" },
  ];

  return (
    <div className="max-w-5xl mx-auto">
      <PageHeader
        title="Settings"
        description="Configure your workspace details, operating hours, account, and demo data."
      />

      <div className="flex flex-wrap gap-1.5 border-b border-[var(--border)] pb-3 mb-6">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            className={({ isActive }) =>
              `px-3 py-1.5 rounded-[8px] text-sm font-medium transition-colors ${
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

export function SettingsBusinessPage() {
  const { activeOrg, refresh } = useAuth();
  const [name, setName] = useState(activeOrg?.name ?? "");
  const [phone, setPhone] = useState(activeOrg?.phone ?? "");
  const [email, setEmail] = useState(activeOrg?.email ?? "");
  const [address, setAddress] = useState(activeOrg?.address ?? "");
  const [city, setCity] = useState(activeOrg?.city ?? "");
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/org", { method: "PATCH", json: { name, phone, email, address, city } });
      await refresh();
      toast.success("Business details saved");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not save changes");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={save}
      className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4 max-w-2xl"
    >
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>Business name</Label>
          <Input required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Public phone</Label>
          <Input required value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Public email</Label>
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>City</Label>
          <Input value={city} onChange={(e) => setCity(e.target.value)} />
        </div>
        <div className="sm:col-span-2 space-y-1.5">
          <Label>Address</Label>
          <Input value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
      </div>
      <Button type="submit" disabled={saving}>
        {saving ? "Saving..." : "Save changes"}
      </Button>
    </form>
  );
}

export function SettingsHoursPage() {
  const { activeOrg } = useAuth();
  const qc = useQueryClient();
  const [holidayDate, setHolidayDate] = useState("");
  const [holidayName, setHolidayName] = useState("");

  const { data: hoursData } = useQuery({
    queryKey: ["org-detail", activeOrg?.id],
    queryFn: () =>
      apiFetch<{
        hours: Array<{ weekday: number; isClosed: boolean; opensAt: string | null; closesAt: string | null }>;
        holidays: Array<{ id: string; date: string; label: string }>;
      }>("/org"),
    enabled: Boolean(activeOrg),
  });

  const addHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holidayDate || !holidayName) return;
    await apiFetch("/org/holidays", { method: "POST", json: { date: holidayDate, label: holidayName, isClosed: true } });
    setHolidayDate("");
    setHolidayName("");
    toast.success("Holiday added");
    qc.invalidateQueries({ queryKey: ["org-detail"] });
  };

  const removeHoliday = async (id: string) => {
    await apiFetch(`/org/holidays/${id}`, { method: "DELETE" });
    toast.success("Holiday removed");
    qc.invalidateQueries({ queryKey: ["org-detail"] });
  };

  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border)] font-semibold text-sm">Weekly operating hours</div>
        <div className="divide-y divide-[var(--border)]">
          {(hoursData?.hours ?? []).map((h) => (
            <div key={h.weekday} className="px-4 py-3 flex items-center justify-between text-sm">
              <span className="font-medium">{DAYS[h.weekday]}</span>
              <span className="text-[var(--ink-2)] tabular-nums">
                {!h.isClosed ? `${h.opensAt} – ${h.closesAt}` : "Closed"}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-5 space-y-4">
        <form
          onSubmit={addHoliday}
          className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3"
        >
          <h3 className="text-sm font-semibold">Add holiday closure</h3>
          <Input type="date" required value={holidayDate} onChange={(e) => setHolidayDate(e.target.value)} />
          <Input required placeholder="e.g., Kannada Rajyotsava" value={holidayName} onChange={(e) => setHolidayName(e.target.value)} />
          <Button type="submit" size="sm" className="w-full">Add holiday</Button>
        </form>

        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
          {(hoursData?.holidays ?? []).length === 0 ? (
            <div className="p-4 text-xs text-[var(--ink-2)]">No upcoming holidays configured.</div>
          ) : (
            (hoursData?.holidays ?? []).map((hol) => (
              <div key={hol.id} className="px-4 py-2.5 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium">{hol.label}</div>
                  <div className="text-xs text-[var(--ink-2)] tabular-nums">{hol.date}</div>
                </div>
                <button
                  type="button"
                  onClick={() => removeHoliday(hol.id)}
                  className="p-1 text-[var(--ink-2)] hover:text-[var(--danger)]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function SettingsNotificationsPage() {
  return (
    <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4 max-w-2xl">
      <h2 className="text-base font-semibold">Front desk alerts & quiet hours</h2>
      <p className="text-sm text-[var(--ink-2)]">
        Swagata Desk notifies staff in the top bar whenever the AI receptionist flags a conversation as{" "}
        <strong>Needs human</strong>, a missed call arrives, or a new appointment is booked.
      </p>
      <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-4 text-sm space-y-1">
        <div className="font-medium">Customer reminder quiet hours</div>
        <p className="text-xs text-[var(--ink-2)]">
          Automated WhatsApp and SMS reminders are paused between <strong>21:30 and 08:00</strong> local time and
          never sent to opted-out customers.
        </p>
      </div>
    </div>
  );
}

export function SettingsAccountPage() {
  const { user, refresh } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const updateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/auth/profile", { method: "PATCH", json: { fullName } });
    await refresh();
    toast.success("Profile updated");
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/auth/change-password", {
        method: "POST",
        json: { currentPassword, newPassword },
      });
      setCurrentPassword("");
      setNewPassword("");
      toast.success("Password changed");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not change password");
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <form
        onSubmit={updateProfile}
        className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4"
      >
        <h2 className="text-base font-semibold">Your profile</h2>
        <div className="space-y-1.5">
          <Label>Full name</Label>
          <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </div>
        <div className="flex items-center justify-between pt-2">
          <span className="text-sm text-[var(--ink-2)]">Current theme: <strong className="capitalize text-[var(--ink)]">{theme}</strong></span>
          <Button type="button" variant="outline" size="sm" onClick={() => toggleTheme?.()}>
            Toggle light / dark
          </Button>
        </div>
        <Button type="submit">Save profile</Button>
      </form>

      <form
        onSubmit={changePassword}
        className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4"
      >
        <h2 className="text-base font-semibold">Change password</h2>
        <div className="space-y-1.5">
          <Label>Current password</Label>
          <Input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>New password</Label>
          <Input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        </div>
        <Button type="submit" variant="outline">Update password</Button>
      </form>
    </div>
  );
}

export function SettingsDataPage() {
  const { activeOrg } = useAuth();
  const qc = useQueryClient();
  const [resetting, setResetting] = useState(false);

  const resetDemo = async () => {
    if (!window.confirm("Reset all demo data for this workspace back to a clean seeded state?")) return;
    setResetting(true);
    try {
      await apiFetch("/org/reset-demo", { method: "POST" });
      await qc.invalidateQueries();
      toast.success("Demo workspace reset complete");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Reset failed");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-3">
        <h2 className="text-base font-semibold">Export workspace data</h2>
        <p className="text-sm text-[var(--ink-2)]">
          Download your customer directory and activity logs as CSV files at any time.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <a href="/api/v1/customers/export.csv" download>Export customers CSV</a>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href="/api/v1/activity?format=csv" download>Export activity CSV</a>
          </Button>
        </div>
      </div>

      {activeOrg?.isDemo && (
        <div className="rounded-[12px] border border-[var(--danger)]/30 bg-[var(--surface)] p-6 space-y-3">
          <h2 className="text-base font-semibold text-[var(--danger)]">Reset demo workspace</h2>
          <p className="text-sm text-[var(--ink-2)]">
            Restore {activeOrg.name} back to its initial realistic 30-day seeded state. Any test bookings or messages
            you created will be replaced.
          </p>
          <Button variant="destructive" size="sm" onClick={resetDemo} disabled={resetting}>
            <RotateCcw className="h-4 w-4 mr-1.5" /> {resetting ? "Resetting..." : "Reset demo data"}
          </Button>
        </div>
      )}
    </div>
  );
}
