// Design and developed by https://www.mydesignnexus.in/
import React, { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, PhoneIncoming } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import {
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
import { formatRelativeTime } from "@shared/swagata";
import { toast } from "sonner";

interface CallRow {
  id: string;
  fromNumber: string;
  customerName: string | null;
  startedAt: string;
  durationSeconds: number;
  answeredBy: string;
  outcome: string;
  language: string;
  summary: string | null;
  scenario: string | null;
}

export default function CallsPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { activeOrg } = useAuth();
  const qc = useQueryClient();

  const [outcomeFilter, setOutcomeFilter] = useState("all");
  const [simOpen, setSimOpen] = useState(params.get("simulate") === "1");
  const [simPhone, setSimPhone] = useState("+91 98450 77889");
  const [simName, setSimName] = useState("Karthik Hegde");
  const [simLang, setSimLang] = useState<"en" | "kn" | "hi">("en");
  const [simScenario, setSimScenario] = useState<string>("missed_call");
  const [simSubmitting, setSimSubmitting] = useState(false);

  const { data: callsData, isLoading } = useQuery({
    queryKey: ["calls", activeOrg?.id, outcomeFilter],
    queryFn: () => {
      const qs = outcomeFilter !== "all" ? `?outcome=${outcomeFilter}` : "";
      return apiFetch<{ data: CallRow[] }>(`/calls${qs}`);
    },
    enabled: Boolean(activeOrg),
  });

  const { data: callDetail } = useQuery({
    queryKey: ["calls", "detail", id],
    queryFn: () =>
      apiFetch<{
        call: CallRow;
        turns: Array<{ id: string; speaker: string; body: string }>;
      }>(`/calls/${id}`),
    enabled: Boolean(activeOrg && id),
  });

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSimSubmitting(true);
    try {
      await apiFetch("/calls/simulate", {
        method: "POST",
        json: {
          fromNumber: simPhone,
          callerName: simName,
          language: simLang,
          scenario: simScenario,
        },
      });
      toast.success("Simulated call logged");
      qc.invalidateQueries({ queryKey: ["calls"] });
      qc.invalidateQueries({ queryKey: ["inbox"] });
      qc.invalidateQueries({ queryKey: ["appointments"] });
      setSimOpen(false);
      if (params.get("simulate")) {
        params.delete("simulate");
        setParams(params, { replace: true });
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not simulate call");
    } finally {
      setSimSubmitting(false);
    }
  };

  if (id && callDetail?.call) {
    const c = callDetail.call;
    const turns = callDetail.turns ?? [];
    return (
      <div className="max-w-4xl mx-auto">
        <div className="mb-4">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/app/calls">
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Back to calls
            </Link>
          </Button>
        </div>

        <PageHeader
          title={c.customerName || c.fromNumber}
          description={`Call recorded ${formatRelativeTime(c.startedAt)} · Duration ${c.durationSeconds}s · Language ${(c.language || "en").toUpperCase()}`}
          action={<StatusPill status={c.outcome} />}
        />

        <div className="grid gap-6">
          {c.summary && (
            <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <h2 className="text-sm font-semibold mb-1.5">AI summary</h2>
              <p className="text-sm text-[var(--ink-2)]">{c.summary}</p>
            </div>
          )}

          <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-sm font-semibold mb-4">Transcript</h2>
            {turns.length === 0 ? (
              <p className="text-sm text-[var(--ink-2)]">
                No spoken transcript (missed call). Automatic follow-up recovery was triggered.
              </p>
            ) : (
              <div className="space-y-3">
                {turns.map((line) => (
                  <div key={line.id} className="flex gap-3 text-sm">
                    <span className="w-20 shrink-0 font-semibold text-xs uppercase tracking-wider text-[var(--ink-2)] pt-0.5">
                      {line.speaker}
                    </span>
                    <p className="text-[var(--ink)]">{line.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const calls = callsData?.data ?? [];

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader
        title="Calls"
        description="Voice calls handled by your AI receptionist and missed-call follow-up recovery."
        action={
          <Button size="sm" onClick={() => setSimOpen(true)}>
            <PhoneIncoming className="h-4 w-4 mr-1.5" /> Simulate incoming call
          </Button>
        }
      />

      <div className="flex flex-wrap gap-1.5 mb-5">
        {["all", "booked", "answered", "missed", "handed_off"].map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => setOutcomeFilter(o)}
            className={`px-3 py-1.5 rounded-[8px] text-xs font-medium capitalize ${
              outcomeFilter === o
                ? "bg-[var(--primary)] text-[var(--primary-ink)]"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-2)] hover:text-[var(--ink)]"
            }`}
          >
            {o.replace("_", " ")}
          </button>
        ))}
      </div>

      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : calls.length === 0 ? (
        <EmptyState
          title="No calls in this filter"
          description="Use Simulate incoming call to test missed-call recovery or AI voice booking."
        />
      ) : (
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]/60 text-left text-xs text-[var(--ink-2)]">
                <th className="py-2.5 px-4 font-medium">Caller</th>
                <th className="py-2.5 px-4 font-medium">When</th>
                <th className="py-2.5 px-4 font-medium">Duration</th>
                <th className="py-2.5 px-4 font-medium">Language</th>
                <th className="py-2.5 px-4 font-medium">Handled by</th>
                <th className="py-2.5 px-4 font-medium">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {calls.map((c) => (
                <tr key={c.id} className="hover:bg-[var(--surface-2)]/50">
                  <td className="py-3 px-4">
                    <Link
                      to={`/app/calls/${c.id}`}
                      className="font-medium text-[var(--ink)] hover:text-[var(--primary)]"
                    >
                      {c.customerName || c.fromNumber}
                    </Link>
                    {c.customerName && (
                      <div className="text-xs text-[var(--ink-2)] tabular-nums">{c.fromNumber}</div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs text-[var(--ink-2)] whitespace-nowrap">
                    {formatRelativeTime(c.startedAt)}
                  </td>
                  <td className="py-3 px-4 text-xs tabular-nums">{c.durationSeconds}s</td>
                  <td className="py-3 px-4 text-xs uppercase">{c.language}</td>
                  <td className="py-3 px-4 text-xs capitalize text-[var(--ink-2)]">
                    {(c.answeredBy || "ai").replace("_", " ")}
                  </td>
                  <td className="py-3 px-4">
                    <StatusPill status={c.outcome} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={simOpen} onOpenChange={setSimOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Simulate incoming call</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSimulate} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label htmlFor="sim-name">Caller name</Label>
              <Input id="sim-name" required value={simName} onChange={(e) => setSimName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sim-phone">Caller phone</Label>
              <Input id="sim-phone" required value={simPhone} onChange={(e) => setSimPhone(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Language</Label>
                <select
                  value={simLang}
                  onChange={(e) => setSimLang(e.target.value as "en" | "kn" | "hi")}
                  className="w-full h-9 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2.5 text-sm"
                >
                  <option value="en">English</option>
                  <option value="kn">Kannada (ಕನ್ನಡ)</option>
                  <option value="hi">Hindi (हिन्दी)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Scenario</Label>
                <select
                  value={simScenario}
                  onChange={(e) => setSimScenario(e.target.value)}
                  className="w-full h-9 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2.5 text-sm"
                >
                  <option value="missed_call">Missed call + auto follow-up</option>
                  <option value="new_booking">AI books appointment</option>
                  <option value="after_hours_price">Asks hours & prices</option>
                  <option value="human_handoff">Urgent handoff to staff</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setSimOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={simSubmitting}>
                {simSubmitting ? "Simulating..." : "Run simulation"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
