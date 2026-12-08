// Design and developed by https://www.mydesignnexus.in/
import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Play, Plus, Send, Sparkles, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { PageHeader, StatusPill, TableSkeleton } from "@/components/SwagataUI";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { formatRelativeTime } from "@shared/swagata";

export function ReceptionistPage() {
  const { activeOrg } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"console" | "settings" | "faqs">("console");

  // Test console state
  const [testConvId, setTestConvId] = useState<string | null>(null);
  const [testInput, setTestInput] = useState("");
  const [testMessages, setTestMessages] = useState<
    Array<{ sender: "customer" | "ai"; text: string; debug?: unknown }>
  >([]);
  const [lastDebug, setLastDebug] = useState<Record<string, unknown> | null>(null);
  const [testing, setTesting] = useState(false);

  // FAQ form
  const [faqQ, setFaqQ] = useState("");
  const [faqA, setFaqA] = useState("");
  const [faqLang, setFaqLang] = useState<"en" | "kn" | "hi">("en");

  const { data: recData } = useQuery({
    queryKey: ["receptionist", activeOrg?.id],
    queryFn: () =>
      apiFetch<{
        settings: {
          displayName?: string;
          greetingEn: string;
          greetingKn: string;
          greetingHi: string;
          afterHoursMessage?: string;
          canBook?: boolean;
        };
        faqs: Array<{ id: string; question: string; answerEn: string; answerKn?: string; answerHi?: string }>;
      }>("/receptionist"),
    enabled: Boolean(activeOrg),
  });

  const [settingsDraft, setSettingsDraft] = useState<{
    displayName?: string;
    canBook?: boolean;
    greetingEn?: string;
    greetingKn?: string;
    greetingHi?: string;
    afterHoursMessage?: string;
  }>({});

  const settings = { ...recData?.settings, ...settingsDraft };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/receptionist", { method: "PATCH", json: settingsDraft });
    toast.success("AI receptionist settings saved");
    qc.invalidateQueries({ queryKey: ["receptionist"] });
  };

  const addFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!faqQ.trim() || !faqA.trim()) return;
    await apiFetch("/receptionist/faqs", {
      method: "POST",
      json: { question: faqQ, answerEn: faqA, answerKn: faqA, answerHi: faqA },
    });
    setFaqQ("");
    setFaqA("");
    toast.success("FAQ added");
    qc.invalidateQueries({ queryKey: ["receptionist"] });
  };

  const deleteFaq = async (id: string) => {
    await apiFetch(`/receptionist/faqs/${id}`, { method: "DELETE" });
    toast.success("FAQ deleted");
    qc.invalidateQueries({ queryKey: ["receptionist"] });
  };

  const runTestTurn = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || testing) return;
    setTestInput("");
    setTestMessages((prev) => [...prev, { sender: "customer", text: trimmed }]);
    setTesting(true);
    try {
      const res = await apiFetch<{
        conversationId: string;
        reply: string;
        debug: Record<string, unknown>;
      }>("/receptionist/test", {
        method: "POST",
        json: { conversationId: testConvId ?? undefined, message: trimmed },
      });
      setTestConvId(res.conversationId);
      setLastDebug(res.debug);
      setTestMessages((prev) => [...prev, { sender: "ai", text: res.reply, debug: res.debug }]);
    } catch {
      toast.error("Test turn failed");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto">
      <PageHeader
        title="AI receptionist"
        description="Test live multilingual conversations, manage greetings, and maintain business FAQs."
      />

      <div className="inline-flex rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-1 mb-6">
        {(
          [
            { k: "console", label: "Live test console" },
            { k: "settings", label: "Greetings & behaviour" },
            { k: "faqs", label: `FAQs (${recData?.faqs.length ?? 0})` },
          ] as const
        ).map((t) => (
          <button
            key={t.k}
            type="button"
            onClick={() => setTab(t.k)}
            className={`px-3.5 py-1.5 rounded-[8px] text-xs font-medium ${
              tab === t.k
                ? "bg-[var(--primary)] text-[var(--primary-ink)]"
                : "text-[var(--ink-2)] hover:text-[var(--ink)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "console" && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] flex flex-col min-h-[460px]">
            <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Bot className="h-4 w-4 text-[var(--primary)]" /> Test chat sandbox
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setTestConvId(null);
                  setTestMessages([]);
                  setLastDebug(null);
                }}
              >
                Reset chat
              </Button>
            </div>

            <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[360px]">
              {testMessages.length === 0 ? (
                <div className="text-center py-10 space-y-3">
                  <p className="text-sm text-[var(--ink-2)]">
                    Send a message in English, Kannada, or Hindi to inspect intent detection and live slot booking.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {[
                      "Book a checkup tomorrow morning",
                      "ನಾಳೆ ಬೆಳಗ್ಗೆ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬೇಕು",
                      "कल शाम को बुकिंग चाहिए",
                      "What are your hours and prices?",
                    ].map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => runTestTurn(sample)}
                        className="rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1 text-xs hover:border-[var(--primary)]"
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                testMessages.map((m, i) => (
                  <div key={i} className={`flex ${m.sender === "customer" ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[85%] rounded-[12px] px-3.5 py-2.5 text-sm whitespace-pre-wrap ${
                        m.sender === "customer"
                          ? "bg-[var(--primary)] text-[var(--primary-ink)]"
                          : "bg-[var(--surface-2)] text-[var(--ink)]"
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runTestTurn(testInput);
              }}
              className="p-3 border-t border-[var(--border)] flex gap-2"
            >
              <input
                value={testInput}
                onChange={(e) => setTestInput(e.target.value)}
                placeholder="Type a customer message..."
                className="flex-1 h-10 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-[var(--primary)]"
              />
              <Button type="submit" disabled={testing || !testInput.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </div>

          {/* Debug Inspector */}
          <div className="lg:col-span-5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-[var(--primary)]" /> Brain inspector
            </div>
            {lastDebug ? (
              <pre className="rounded-[8px] bg-[var(--surface-2)] p-3.5 text-xs overflow-x-auto leading-relaxed">
                {JSON.stringify(lastDebug, null, 2)}
              </pre>
            ) : (
              <p className="text-xs text-[var(--ink-2)]">
                Send a test message to see detected language, intent, extracted entities, and executed database action.
              </p>
            )}
          </div>
        </div>
      )}

      {tab === "settings" && recData && (
        <form
          onSubmit={saveSettings}
          className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4 max-w-2xl"
        >
          <label className="flex items-center justify-between">
            <span className="text-sm font-medium">Allow AI to book appointments</span>
            <input
              type="checkbox"
              checked={settings.canBook !== false}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, canBook: e.target.checked })}
              className="h-4 w-4 accent-[var(--primary)]"
            />
          </label>
          <div className="space-y-1.5">
            <Label>Greeting (English)</Label>
            <Input
              value={settings.greetingEn ?? ""}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, greetingEn: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Greeting (Kannada / ಕನ್ನಡ)</Label>
            <Input
              value={settings.greetingKn ?? ""}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, greetingKn: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Greeting (Hindi / हिन्दी)</Label>
            <Input
              value={settings.greetingHi ?? ""}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, greetingHi: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>After-hours message</Label>
            <Input
              value={settings.afterHoursMessage ?? ""}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, afterHoursMessage: e.target.value })}
            />
          </div>
          <Button type="submit">Save settings</Button>
        </form>
      )}

      {tab === "faqs" && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-2.5">
            {(recData?.faqs ?? []).map((f) => (
              <div
                key={f.id}
                className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{f.question}</span>
                  </div>
                  <p className="text-xs text-[var(--ink-2)]">{f.answerEn}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteFaq(f.id)}
                  className="p-1.5 text-[var(--ink-2)] hover:text-[var(--danger)]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={addFaq}
            className="lg:col-span-5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3 h-fit"
          >
            <h3 className="text-sm font-semibold">Add FAQ</h3>
            <div className="space-y-1">
              <Label>Language</Label>
              <select
                value={faqLang}
                onChange={(e) => setFaqLang(e.target.value as "en" | "kn" | "hi")}
                className="w-full h-9 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2.5 text-sm"
              >
                <option value="en">English</option>
                <option value="kn">Kannada</option>
                <option value="hi">Hindi</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label>Question</Label>
              <Input required value={faqQ} onChange={(e) => setFaqQ(e.target.value)} placeholder="Is parking available?" />
            </div>
            <div className="space-y-1">
              <Label>Answer</Label>
              <Input required value={faqA} onChange={(e) => setFaqA(e.target.value)} placeholder="Yes, free basement parking." />
            </div>
            <Button type="submit" size="sm" className="w-full">
              <Plus className="h-4 w-4 mr-1" /> Add FAQ
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}

export function RemindersPage() {
  const { activeOrg } = useAuth();
  const qc = useQueryClient();
  const [running, setRunning] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["reminders", activeOrg?.id],
    queryFn: () =>
      apiFetch<{
        rules: Array<{
          id: string;
          name: string;
          trigger: string;
          offsetMinutes: number;
          channel: string;
          isEnabled: boolean;
        }>;
        logs: Array<{
          id: string;
          channel: string;
          status: string;
          scheduledFor: string;
          sentAt: string | null;
          customerName?: string;
        }>;
      }>("/reminders"),
    enabled: Boolean(activeOrg),
  });

  const toggleRule = async (id: string, isActive: boolean) => {
    await apiFetch(`/reminders/rules/${id}`, { method: "PATCH", json: { isEnabled: !isActive } });
    toast.success(!isActive ? "Rule enabled" : "Rule paused");
    qc.invalidateQueries({ queryKey: ["reminders"] });
  };

  const runNow = async () => {
    setRunning(true);
    try {
      const res = await apiFetch<{ processed: number; sent: number; skipped: number }>("/reminders/run-now", {
        method: "POST",
      });
      toast.success(`Checked reminders: ${res.sent} sent, ${res.skipped} skipped`);
      qc.invalidateQueries({ queryKey: ["reminders"] });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Reminders"
        description="Automated 24-hour, 2-hour, and follow-up messages with quiet-hours protection (21:30–08:00)."
        action={
          <Button size="sm" variant="outline" onClick={runNow} disabled={running}>
            <Play className="h-3.5 w-3.5 mr-1.5" /> {running ? "Running..." : "Run check now"}
          </Button>
        }
      />

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-base font-semibold">Reminder rules</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(data?.rules ?? []).map((r) => (
                <div
                  key={r.id}
                  className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="font-medium text-sm">{r.name}</div>
                    <div className="text-xs text-[var(--ink-2)] mt-0.5 capitalize">
                      {r.channel} · {Math.abs(Math.round(r.offsetMinutes / 60))}h {(r.trigger || "").replace(/_/g, " ")}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    aria-label={`Toggle ${r.name}`}
                    checked={Boolean(r.isEnabled)}
                    onChange={() => toggleRule(r.id, Boolean(r.isEnabled))}
                    className="h-4 w-4 accent-[var(--primary)] mt-0.5"
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-semibold">Recent reminder deliveries</h2>
            <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]/60 text-left text-xs text-[var(--ink-2)]">
                    <th className="py-2.5 px-4 font-medium">Recipient</th>
                    <th className="py-2.5 px-4 font-medium">Channel</th>
                    <th className="py-2.5 px-4 font-medium">Scheduled</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {(data?.logs ?? []).slice(0, 25).map((rem) => (
                    <tr key={rem.id}>
                      <td className="py-2.5 px-4 font-medium">{rem.customerName || "Customer"}</td>
                      <td className="py-2.5 px-4 uppercase text-xs text-[var(--ink-2)]">{rem.channel}</td>
                      <td className="py-2.5 px-4 text-xs tabular-nums text-[var(--ink-2)]">
                        {formatRelativeTime(rem.scheduledFor)}
                      </td>
                      <td className="py-2.5 px-4">
                        <StatusPill status={rem.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
