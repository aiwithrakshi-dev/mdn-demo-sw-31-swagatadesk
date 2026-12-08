// Design and developed by https://www.mydesignnexus.in/
import React, { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Calendar, CheckCircle2, MapPin, Phone, Send, Sparkles } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { SwagataLogo } from "@/components/SwagataUI";
import { Button } from "@/components/ui/button";
import { formatInr } from "@shared/swagata";

interface ChatMessage {
  id: string;
  senderType: "customer" | "ai" | "staff";
  body: string;
  createdAt: string;
}

const STARTER_CHIPS: Record<"en" | "kn" | "hi", string[]> = {
  en: ["Book an appointment", "See services and prices", "What are your hours?", "I need to reschedule"],
  kn: ["ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಬೇಕು", "ಸೇವೆಗಳು ಮತ್ತು ದರಗಳು", "ಸಮಯ ಎಷ್ಟು?", "ಬುಕಿಂಗ್ ಬದಲಾಯಿಸಬೇಕು"],
  hi: ["अपॉइंटमेंट बुक करना है", "सेवाएं और फीस बताएं", "आपका समय क्या है?", "बुकिंग बदलनी है"],
};

export default function PublicChatPage() {
  const { orgSlug } = useParams();
  const [lang, setLang] = useState<"en" | "kn" | "hi">("en");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [visitorToken, setVisitorToken] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [confirmedApptId, setConfirmedApptId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: orgInfo, isLoading, isError } = useQuery({
    queryKey: ["public-chat-info", orgSlug],
    queryFn: () =>
      apiFetch<{
        org: {
          name: string;
          slug: string;
          type: string;
          phone: string;
          address: string | null;
          city: string | null;
        };
        receptionist: {
          displayName: string;
          greetingEn: string;
          greetingKn: string;
          greetingHi: string;
        } | null;
        services: Array<{ id: string; name: string; durationMinutes: number; priceInr: number }>;
      }>(`/public/orgs/${orgSlug}`),
    enabled: Boolean(orgSlug),
    retry: false,
  });

  useEffect(() => {
    if (orgInfo && messages.length === 0) {
      const greeting =
        lang === "kn"
          ? orgInfo.receptionist?.greetingKn ?? "ನಮಸ್ಕಾರ! ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?"
          : lang === "hi"
          ? orgInfo.receptionist?.greetingHi ?? "नमस्ते! मैं आपकी कैसे मदद कर सकता हूँ?"
          : orgInfo.receptionist?.greetingEn ?? `Welcome to ${orgInfo.org.name}! How can I help today?`;
      setMessages([
        {
          id: "welcome",
          senderType: "ai",
          body: greeting,
          createdAt: new Date().toISOString(),
        },
      ]);
    }
  }, [orgInfo, lang, messages.length]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || !orgSlug || sending) return;
    setInput("");
    setMessages((prev) => [
      ...prev,
      { id: `local-${Date.now()}`, senderType: "customer", body: trimmed, createdAt: new Date().toISOString() },
    ]);
    setSending(true);
    try {
      let convId = conversationId;
      let token = visitorToken;

      if (!convId || !token) {
        const started = await apiFetch<{
          conversationId: string;
          visitorToken: string;
        }>(`/public/orgs/${orgSlug}/conversations`, {
          method: "POST",
          json: { channel: "web_chat", language: lang },
        });
        convId = started.conversationId;
        token = started.visitorToken;
        setConversationId(convId);
        setVisitorToken(token);
      }

      const res = await apiFetch<{
        reply?: string;
        language?: "en" | "kn" | "hi";
        createdAppointmentId?: string | null;
        aiPaused?: boolean;
      }>(`/public/conversations/${convId}/messages`, {
        method: "POST",
        headers: { "X-Visitor-Token": token },
        json: { body: trimmed, language: lang },
      });

      if (res.language) setLang(res.language);
      if (res.createdAppointmentId) setConfirmedApptId(res.createdAppointmentId);
      if (res.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            senderType: "ai",
            body: res.reply!,
            createdAt: new Date().toISOString(),
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          senderType: "ai",
          body: "Sorry, something went wrong sending that message. Please try again.",
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center text-sm text-[var(--ink-2)]">
        Loading booking desk...
      </div>
    );
  }

  if (isError || !orgInfo) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex flex-col items-center justify-center p-6 text-center">
        <SwagataLogo />
        <h1 className="mt-6 text-xl font-semibold">Workspace not found</h1>
        <p className="mt-1 text-sm text-[var(--ink-2)]">
          This booking chat link doesn't match an active business.
        </p>
        <Button className="mt-5" asChild>
          <Link to="/">Back to Swagata Desk</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] flex flex-col">
      <header className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
        <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-semibold text-[var(--ink)]">{orgInfo.org.name}</h1>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ink-2)] mt-0.5">
              {orgInfo.org.city && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {orgInfo.org.address ?? orgInfo.org.city}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3.5 w-3.5" /> {orgInfo.org.phone}
              </span>
            </div>
          </div>

          <div className="inline-flex rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-0.5">
            {(
              [
                { code: "en", label: "English" },
                { code: "kn", label: "ಕನ್ನಡ" },
                { code: "hi", label: "हिन्दी" },
              ] as const
            ).map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => {
                  setLang(l.code);
                  if (messages.length <= 1) {
                    const g =
                      l.code === "kn"
                        ? orgInfo.receptionist?.greetingKn ?? "ನಮಸ್ಕಾರ!"
                        : l.code === "hi"
                        ? orgInfo.receptionist?.greetingHi ?? "नमस्ते!"
                        : orgInfo.receptionist?.greetingEn ?? "Welcome!";
                    setMessages([{ id: "welcome", senderType: "ai", body: g, createdAt: new Date().toISOString() }]);
                  }
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-[6px] ${
                  lang === l.code
                    ? "bg-[var(--primary)] text-[var(--primary-ink)]"
                    : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="flex-1 max-w-3xl w-full mx-auto flex flex-col px-4 py-4 min-h-0">
        {confirmedApptId && (
          <div className="mb-3 rounded-[10px] border border-[var(--success)]/30 bg-[var(--success)]/10 px-4 py-3 flex items-center gap-2.5 text-sm text-[var(--success)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Your appointment is confirmed and saved to {orgInfo.org.name}'s live calendar.</span>
          </div>
        )}

        <div
          ref={scrollRef}
          className="flex-1 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 overflow-y-auto space-y-3 min-h-[360px] max-h-[60vh]"
        >
          {messages.map((m) => (
            <div key={m.id} className={`flex ${m.senderType === "customer" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[85%] rounded-[12px] px-3.5 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${
                  m.senderType === "customer"
                    ? "bg-[var(--primary)] text-[var(--primary-ink)] rounded-tr-[4px]"
                    : "bg-[var(--surface-2)] text-[var(--ink)] rounded-tl-[4px]"
                }`}
              >
                {m.senderType !== "customer" && (
                  <div className="text-[11px] font-medium text-[var(--primary)] mb-1 flex items-center gap-1">
                    <Sparkles className="h-3 w-3" /> {orgInfo.receptionist?.displayName ?? "Front desk AI"}
                  </div>
                )}
                {m.body}
              </div>
            </div>
          ))}
          {sending && (
            <div className="flex justify-start">
              <div className="rounded-[12px] bg-[var(--surface-2)] px-3.5 py-2 text-xs text-[var(--ink-2)]">
                Checking availability...
              </div>
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {STARTER_CHIPS[lang].map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => sendMessage(chip)}
              disabled={sending}
              className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
            >
              {chip}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="mt-3 flex items-center gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your message in English, ಕನ್ನಡ, or हिन्दी..."
            className="flex-1 h-11 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm outline-none focus:border-[var(--primary)]"
          />
          <Button type="submit" disabled={sending || !input.trim()} className="h-11 px-4">
            <Send className="h-4 w-4" />
          </Button>
        </form>

        {orgInfo.services.length > 0 && (
          <div className="mt-5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="text-xs font-medium text-[var(--ink-2)] mb-2 flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" /> Available services (click to book)
            </div>
            <div className="flex flex-wrap gap-2">
              {orgInfo.services.slice(0, 6).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => sendMessage(`I would like to book ${s.name}`)}
                  className="rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--ink)] hover:border-[var(--primary)] transition-colors"
                >
                  <span className="font-medium">{s.name}</span>{" "}
                  <span className="text-[var(--ink-2)] tabular-nums">
                    · {s.durationMinutes}m · {formatInr(s.priceInr)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 text-center text-xs text-[var(--ink-2)]">
          Powered by{" "}
          <Link to="/" className="font-medium text-[var(--primary)] hover:underline">
            Swagata Desk
          </Link>
        </div>
      </div>
    </div>
  );
}
