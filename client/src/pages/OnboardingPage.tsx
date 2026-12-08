// Design and developed by https://www.mydesignnexus.in/
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronRight } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { PageHeader } from "@/components/SwagataUI";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { formatInr } from "@shared/swagata";

const STEPS = [
  "Business details",
  "Working hours",
  "Services",
  "Team",
  "AI receptionist",
];

export default function OnboardingPage() {
  const { activeOrg, terminology, refresh } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const [phone, setPhone] = useState(activeOrg?.phone ?? "");
  const [address, setAddress] = useState(activeOrg?.address ?? "");
  const [city, setCity] = useState(activeOrg?.city ?? "Bengaluru");

  const { data: servicesData } = useQuery({
    queryKey: ["services", activeOrg?.id],
    queryFn: () => apiFetch<{ data: Array<{ id: string; name: string; durationMinutes: number; priceInr: number }> }>("/services"),
    enabled: Boolean(activeOrg),
  });

  const { data: teamData } = useQuery({
    queryKey: ["team", activeOrg?.id],
    queryFn: () => apiFetch<{ staff: Array<{ id: string; fullName: string; roleTitle?: string | null }> }>("/team"),
    enabled: Boolean(activeOrg),
  });

  const { data: hoursData } = useQuery({
    queryKey: ["org-detail", activeOrg?.id],
    queryFn: () => apiFetch<{ hours: Array<{ weekday: number; isClosed: boolean; opensAt: string | null; closesAt: string | null }> }>("/org"),
    enabled: Boolean(activeOrg),
  });

  const saveBusinessStep = async () => {
    setSaving(true);
    try {
      await apiFetch("/org", {
        method: "PATCH",
        json: { phone: phone || "+91 80 4123 4567", address, city },
      });
      await refresh();
      setStep(1);
    } finally {
      setSaving(false);
    }
  };

  const finishOnboarding = async () => {
    setSaving(true);
    try {
      await apiFetch("/org/onboarding/complete", { method: "POST" });
      await qc.invalidateQueries();
      toast.success("Workspace is ready");
      navigate("/app");
    } finally {
      setSaving(false);
    }
  };

  const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader
        title="Set up your front desk"
        description="Review your workspace defaults. You can change any of these later in Settings."
        action={
          <Button variant="ghost" size="sm" onClick={finishOnboarding}>
            Skip to dashboard
          </Button>
        }
      />

      {/* Stepper */}
      <ol className="grid grid-cols-5 gap-2 mb-8">
        {STEPS.map((label, idx) => (
          <li key={label}>
            <button
              type="button"
              onClick={() => setStep(idx)}
              className={`w-full text-left rounded-[8px] border p-2.5 transition-colors ${
                idx === step
                  ? "border-[var(--primary)] bg-[var(--primary)]/8"
                  : idx < step
                  ? "border-[var(--border)] bg-[var(--surface)]"
                  : "border-[var(--border)] bg-[var(--bg)] opacity-75"
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                {idx < step ? (
                  <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                ) : (
                  <span className="tabular-nums text-[var(--primary)]">0{idx + 1}</span>
                )}
                <span className="truncate">{label}</span>
              </div>
            </button>
          </li>
        ))}
      </ol>

      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5">
        {step === 0 && (
          <>
            <h2 className="text-lg font-semibold">Business details</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="ob-phone">Public phone number</Label>
                <Input id="ob-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 80 4123 4567" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ob-city">City</Label>
                <Input id="ob-city" value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="ob-addr">Street address</Label>
                <Input id="ob-addr" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="12th Main, Indiranagar" />
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={saveBusinessStep} disabled={saving}>
                Continue <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h2 className="text-lg font-semibold">Working hours</h2>
            <p className="text-sm text-[var(--ink-2)]">
              Pre-configured for your business type. Fine-tune anytime in Settings → Hours.
            </p>
            <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-[10px]">
              {(hoursData?.hours ?? []).map((h) => (
                <div key={h.weekday} className="px-4 py-2.5 flex items-center justify-between text-sm">
                  <span className="font-medium w-16">{DAY_NAMES[h.weekday]}</span>
                  <span className="text-[var(--ink-2)] tabular-nums">
                    {!h.isClosed ? `${h.opensAt} – ${h.closesAt}` : "Closed"}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(0)}>Back</Button>
              <Button onClick={() => setStep(2)}>Continue</Button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="text-lg font-semibold">Services menu</h2>
            <p className="text-sm text-[var(--ink-2)]">
              We added starter services for your {activeOrg?.type}. Add or edit services later under Services.
            </p>
            <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-[10px]">
              {(servicesData?.data ?? []).map((s) => (
                <div key={s.id} className="px-4 py-2.5 flex items-center justify-between text-sm">
                  <span className="font-medium">{s.name}</span>
                  <span className="text-[var(--ink-2)] tabular-nums">
                    {s.durationMinutes} min · {formatInr(s.priceInr)}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
              <Button onClick={() => setStep(3)}>Continue</Button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h2 className="text-lg font-semibold">{terminology.staffPlural}</h2>
            <p className="text-sm text-[var(--ink-2)]">
              Active {terminology.staffPlural.toLowerCase()} ready to receive bookings. Invite additional team members under Team.
            </p>
            <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-[10px]">
              {(teamData?.staff ?? []).map((s) => (
                <div key={s.id} className="px-4 py-2.5 flex items-center justify-between text-sm">
                  <span className="font-medium">{s.fullName}</span>
                  <span className="text-[var(--ink-2)]">{s.roleTitle ?? terminology.staffSingular}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
              <Button onClick={() => setStep(4)}>Continue</Button>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h2 className="text-lg font-semibold">AI receptionist ready</h2>
            <p className="text-sm text-[var(--ink-2)]">
              Your AI receptionist is pre-loaded with greetings in English, Kannada, and Hindi, plus default FAQs and 24h/2h reminders.
            </p>
            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-4 text-sm space-y-2">
              <div className="font-medium">Public booking chat URL</div>
              <code className="block text-xs text-[var(--primary)]">
                {window.location.origin}/chat/{activeOrg?.slug}
              </code>
            </div>
            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(3)}>Back</Button>
              <Button onClick={finishOnboarding} disabled={saving}>
                {saving ? "Finishing..." : "Go to dashboard"}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
