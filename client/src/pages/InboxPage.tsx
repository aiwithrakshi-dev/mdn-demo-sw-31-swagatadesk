// Design and developed by https://www.mydesignnexus.in/
import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  CheckCircle2,
  ExternalLink,
  Search,
  Send,
  Sparkles,
  StickyNote,
  UserCheck,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import {
  AvatarInitials,
  ChannelBadge,
  EmptyState,
  PageHeader,
  StatusPill,
} from "@/components/SwagataUI";
import { Button } from "@/components/ui/button";
import { formatRelativeTime } from "@shared/swagata";
import { toast } from "sonner";

interface ConversationListItem {
  id: string;
  channel: string;
  status: string;
  aiPaused: boolean;
  handledBy: string;
  language: string;
  unreadCount: number;
  lastMessageAt: string;
  lastMessagePreview: string;
  customerId: string | null;
  customerName: string | null;
  customerPhone: string | null;
}

interface ConversationDetail {
  conversation: ConversationListItem;
  customer: {
    id: string;
    fullName: string;
    phone: string;
    email: string | null;
    preferredLanguage: string;
    reminderConsent?: boolean;
  } | null;
  messages: Array<{
    id: string;
    authorType: "customer" | "ai" | "staff" | "internal_note" | "system";
    body: string;
    createdAt: string;
  }>;
  nextAppointment: {
    id: string;
    startsAt: string;
    status: string;
    serviceName?: string;
  } | null;
}

export default function InboxPage() {
  const { id: selectedId } = useParams();
  const navigate = useNavigate();
  const { activeOrg } = useAuth();
  const qc = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [channelFilter, setChannelFilter] = useState<string>("all");
  const [q, setQ] = useState("");
  const [composer, setComposer] = useState("");
  const [isNote, setIsNote] = useState(false);
  const [sending, setSending] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const queryParams = new URLSearchParams();
  if (statusFilter !== "all") queryParams.set("status", statusFilter);
  if (channelFilter !== "all") queryParams.set("channel", channelFilter);
  if (q.trim()) queryParams.set("q", q.trim());

  const { data: listData, isLoading: loadingList } = useQuery({
    queryKey: ["inbox", "list", activeOrg?.id, statusFilter, channelFilter, q],
    queryFn: () =>
      apiFetch<{ data: ConversationListItem[] }>(`/inbox/conversations?${queryParams.toString()}`),
    enabled: Boolean(activeOrg),
    refetchInterval: 10_000,
  });

  const threads = listData?.data ?? [];
  const activeId = selectedId ?? threads[0]?.id ?? null;

  const { data: detail } = useQuery({
    queryKey: ["inbox", "detail", activeOrg?.id, activeId],
    queryFn: () => apiFetch<ConversationDetail>(`/inbox/conversations/${activeId}`),
    enabled: Boolean(activeOrg && activeId),
    refetchInterval: 8_000,
  });

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [detail?.messages?.length]);

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !composer.trim() || sending) return;
    setSending(true);
    try {
      await apiFetch(`/inbox/conversations/${activeId}/messages`, {
        method: "POST",
        json: { body: composer.trim(), isInternalNote: isNote },
      });
      setComposer("");
      setIsNote(false);
      qc.invalidateQueries({ queryKey: ["inbox"] });
    } catch {
      toast.error("Could not send message");
    } finally {
      setSending(false);
    }
  };

  const toggleAi = async (pauseAi: boolean) => {
    if (!activeId) return;
    await apiFetch(`/inbox/conversations/${activeId}`, {
      method: "PATCH",
      json: { aiPaused: pauseAi, status: pauseAi ? "needs_human" : "open" },
    });
    toast.success(pauseAi ? "You took over this conversation" : "Handed back to AI");
    qc.invalidateQueries({ queryKey: ["inbox"] });
  };

  const setStatus = async (status: "open" | "resolved") => {
    if (!activeId) return;
    await apiFetch(`/inbox/conversations/${activeId}`, {
      method: "PATCH",
      json: { status },
    });
    toast.success(status === "resolved" ? "Conversation resolved" : "Conversation reopened");
    qc.invalidateQueries({ queryKey: ["inbox"] });
  };

  const draftWithAi = async () => {
    if (!activeId || drafting) return;
    setDrafting(true);
    try {
      const res = await apiFetch<{ draft: string }>(`/inbox/conversations/${activeId}/draft`, {
        method: "POST",
      });
      setComposer(res.draft ?? "");
      setIsNote(false);
    } catch {
      toast.error("Could not draft reply");
    } finally {
      setDrafting(false);
    }
  };

  const activeName =
    detail?.customer?.fullName || detail?.conversation?.customerName || "Visitor";

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader
        title="Unified inbox"
        description="WhatsApp, web chat, and Instagram conversations handled by AI or your front desk."
      />

      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] grid lg:grid-cols-12 min-h-[640px] overflow-hidden">
        <div className="lg:col-span-4 xl:col-span-3 border-b lg:border-b-0 lg:border-r border-[var(--border)] flex flex-col">
          <div className="p-3 border-b border-[var(--border)] space-y-2.5">
            <div className="relative">
              <Search className="h-4 w-4 text-[var(--ink-2)] absolute left-2.5 top-2.5" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search conversations..."
                className="w-full h-9 pl-8 pr-3 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] text-sm outline-none focus:border-[var(--primary)]"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {[
                { key: "all", label: "All" },
                { key: "needs_human", label: "Needs human" },
                { key: "open", label: "Open" },
                { key: "resolved", label: "Resolved" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-2 py-1 rounded-[6px] text-xs font-medium ${
                    statusFilter === tab.key
                      ? "bg-[var(--primary)] text-[var(--primary-ink)]"
                      : "bg-[var(--surface-2)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by channel"
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="w-full h-8 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--ink)]"
            >
              <option value="all">All channels</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="web_chat">Web chat</option>
              <option value="instagram">Instagram</option>
            </select>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[var(--border)] max-h-[560px]">
            {loadingList ? (
              <div className="p-6 text-center text-xs text-[var(--ink-2)]">Loading threads...</div>
            ) : threads.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--ink-2)]">No matching conversations.</div>
            ) : (
              threads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => navigate(`/app/inbox/${t.id}`)}
                  className={`w-full text-left p-3.5 transition-colors hover:bg-[var(--surface-2)] ${
                    t.id === activeId ? "bg-[var(--primary)]/8 border-l-2 border-l-[var(--primary)]" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[var(--ink)] truncate">
                      {t.customerName || "Visitor"}
                    </span>
                    <span className="text-[11px] text-[var(--ink-2)] shrink-0">
                      {formatRelativeTime(t.lastMessageAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--ink-2)] line-clamp-1">
                    {t.lastMessagePreview}
                  </p>
                  <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                    <ChannelBadge channel={t.channel} />
                    {t.status === "needs_human" && <StatusPill status="needs_human" />}
                    {t.unreadCount > 0 && (
                      <span className="ml-auto rounded-full bg-[var(--primary)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--primary-ink)] tabular-nums">
                        {t.unreadCount}
                      </span>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-8 xl:col-span-6 flex flex-col border-b xl:border-b-0 xl:border-r border-[var(--border)]">
          {!detail ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <EmptyState
                title="Select a conversation"
                description="Choose a thread from the left to read messages, draft an AI reply, or take over."
              />
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <AvatarInitials name={activeName} size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{activeName}</div>
                    <div className="text-xs text-[var(--ink-2)] flex items-center gap-2">
                      <span>{detail.customer?.phone || detail.conversation.customerPhone || "Web visitor"}</span>
                      <span>·</span>
                      <span className="uppercase">{detail.conversation.language}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {!detail.conversation.aiPaused ? (
                    <Button size="sm" variant="outline" onClick={() => toggleAi(true)}>
                      <UserCheck className="h-3.5 w-3.5 mr-1" /> Take over
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => toggleAi(false)}>
                      <Bot className="h-3.5 w-3.5 mr-1" /> Hand back to AI
                    </Button>
                  )}
                  {detail.conversation.status !== "resolved" ? (
                    <Button size="sm" variant="outline" onClick={() => setStatus("resolved")}>
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Resolve
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => setStatus("open")}>
                      Reopen
                    </Button>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[440px]">
                {(detail.messages ?? []).map((m) => {
                  const isNoteMsg = m.authorType === "internal_note";
                  const isCustomer = m.authorType === "customer";
                  return (
                    <div
                      key={m.id}
                      className={`flex ${
                        isNoteMsg ? "justify-center" : isCustomer ? "justify-start" : "justify-end"
                      }`}
                    >
                      <div
                        className={`max-w-[82%] rounded-[12px] px-3.5 py-2.5 text-sm whitespace-pre-wrap ${
                          isNoteMsg
                            ? "bg-[var(--attention)]/15 border border-[var(--attention)]/40 text-[var(--ink)] w-full max-w-full"
                            : isCustomer
                            ? "bg-[var(--surface-2)] text-[var(--ink)] rounded-tl-[4px]"
                            : m.authorType === "ai"
                            ? "bg-[var(--primary)]/12 border border-[var(--primary)]/25 text-[var(--ink)] rounded-tr-[4px]"
                            : "bg-[var(--primary)] text-[var(--primary-ink)] rounded-tr-[4px]"
                        }`}
                      >
                        <div className="text-[11px] opacity-75 mb-1 flex items-center justify-between gap-4">
                          <span className="font-medium">
                            {isNoteMsg
                              ? "Internal note (staff only)"
                              : isCustomer
                              ? activeName
                              : m.authorType === "ai"
                              ? "Swagata Desk AI"
                              : "Front desk"}
                          </span>
                          <span>{formatRelativeTime(m.createdAt)}</span>
                        </div>
                        {m.body}
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              <form onSubmit={sendReply} className="p-3 border-t border-[var(--border)] bg-[var(--bg)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setIsNote(false)}
                      className={`px-2.5 py-1 rounded-[6px] font-medium ${
                        !isNote ? "bg-[var(--primary)] text-[var(--primary-ink)]" : "text-[var(--ink-2)]"
                      }`}
                    >
                      Reply
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsNote(true)}
                      className={`px-2.5 py-1 rounded-[6px] font-medium inline-flex items-center gap-1 ${
                        isNote ? "bg-[var(--attention)] text-[var(--attention-ink)]" : "text-[var(--ink-2)]"
                      }`}
                    >
                      <StickyNote className="h-3 w-3" /> Internal note
                    </button>
                  </div>
                  <Button type="button" size="sm" variant="ghost" onClick={draftWithAi} disabled={drafting}>
                    <Sparkles className="h-3.5 w-3.5 mr-1 text-[var(--primary)]" />
                    {drafting ? "Drafting..." : "Draft with AI"}
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    value={composer}
                    onChange={(e) => setComposer(e.target.value)}
                    placeholder={isNote ? "Add a private note for your team..." : "Type a reply to the customer..."}
                    className="flex-1 h-10 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:border-[var(--primary)]"
                  />
                  <Button type="submit" disabled={sending || !composer.trim()}>
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            </>
          )}
        </div>

        <div className="hidden xl:flex xl:col-span-3 flex-col p-4 space-y-5 bg-[var(--bg)]/40">
          {detail?.customer ? (
            <>
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-2)]">
                    Customer details
                  </h3>
                  <Link
                    to={`/app/customers/${detail.customer.id}`}
                    className="text-xs text-[var(--primary)] hover:underline inline-flex items-center gap-1"
                  >
                    Profile <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
                <div className="mt-3 space-y-1.5 text-sm">
                  <div className="font-semibold">{detail.customer.fullName}</div>
                  <div className="text-xs text-[var(--ink-2)] tabular-nums">{detail.customer.phone}</div>
                  {detail.customer.email && (
                    <div className="text-xs text-[var(--ink-2)]">{detail.customer.email}</div>
                  )}
                  <div className="pt-2">
                    <span className="rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[11px]">
                      Reminders: {detail.customer.reminderConsent !== false ? "Opted in" : "Opted out"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="border-t border-[var(--border)] pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-2)] mb-2.5">
                  Next appointment
                </h3>
                {!detail.nextAppointment ? (
                  <p className="text-xs text-[var(--ink-2)]">No upcoming appointment on file.</p>
                ) : (
                  <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs space-y-1">
                    <div className="font-medium text-[var(--ink)]">
                      {detail.nextAppointment.serviceName ?? "Booked visit"}
                    </div>
                    <div className="text-[var(--ink-2)] tabular-nums">
                      {new Date(detail.nextAppointment.startsAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                    <StatusPill status={detail.nextAppointment.status} />
                  </div>
                )}
              </div>

              <Button size="sm" variant="outline" className="w-full" asChild>
                <Link to="/app/appointments?book=1">Book appointment</Link>
              </Button>
            </>
          ) : (
            <div className="text-xs text-[var(--ink-2)]">Select a conversation to view customer context.</div>
          )}
        </div>
      </div>
    </div>
  );
}
