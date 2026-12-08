// Design and developed by https://www.mydesignnexus.in/
import React, { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Briefcase,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Phone,
  Search,
  Settings,
  Shield,
  Sun,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { apiFetch } from "@/lib/api";
import { AvatarInitials, SwagataLogo } from "./SwagataUI";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatRelativeTime } from "@shared/swagata";

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
  end?: boolean;
}

export function AppShell() {
  const {
    user,
    memberships,
    activeOrg,
    activeMembership,
    terminology,
    switchOrg,
    logout,
  } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();

  const [collapsed, setCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [demoBannerDismissed, setDemoBannerDismissed] = useState(false);

  // Unread conversations count for Inbox badge
  const { data: inboxMeta } = useQuery({
    queryKey: ["inbox", "unread-count", activeOrg?.id],
    queryFn: async () => {
      const res = await apiFetch<{ data: Array<{ status: string; unreadCount: number }> }>(
        "/inbox/conversations"
      );
      return res.data.filter((c) => c.unreadCount > 0 || c.status === "needs_human").length;
    },
    enabled: Boolean(activeOrg),
    refetchInterval: 15_000,
  });

  // Notifications
  const { data: notifData } = useQuery({
    queryKey: ["notifications", activeOrg?.id],
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          title: string;
          body: string;
          link: string | null;
          readAt: string | null;
          createdAt: string;
        }>;
        unreadCount: number;
      }>("/notifications"),
    enabled: Boolean(activeOrg),
    refetchInterval: 20_000,
  });

  // Global search results
  const { data: searchResults } = useQuery({
    queryKey: ["global-search", activeOrg?.id, searchQ],
    queryFn: () =>
      apiFetch<{
        customers: Array<{ id: string; fullName: string; phone: string }>;
        appointments: Array<{ id: string; customerName: string; serviceName: string; startsAt: string }>;
        conversations: Array<{ id: string; customerName: string; lastMessagePreview: string }>;
      }>(`/search?q=${encodeURIComponent(searchQ)}`),
    enabled: cmdOpen && searchQ.trim().length >= 2 && Boolean(activeOrg),
  });

  // Cmd/Ctrl + K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const primaryNav: NavItem[] = [
    { to: "/app", label: "Dashboard", icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { to: "/app/inbox", label: "Inbox", icon: <Inbox className="h-4 w-4" />, badge: inboxMeta || 0 },
    { to: "/app/appointments", label: "Appointments", icon: <Calendar className="h-4 w-4" /> },
    { to: "/app/calls", label: "Calls", icon: <Phone className="h-4 w-4" /> },
    { to: "/app/customers", label: terminology.customerPlural, icon: <Users className="h-4 w-4" /> },
    { to: "/app/analytics", label: "Analytics", icon: <BarChart3 className="h-4 w-4" /> },
  ];

  const secondaryNav: NavItem[] = [
    { to: "/app/receptionist", label: "AI receptionist", icon: <Bot className="h-4 w-4" /> },
    { to: "/app/reminders", label: "Reminders", icon: <Clock className="h-4 w-4" /> },
    { to: "/app/services", label: "Services", icon: <Briefcase className="h-4 w-4" /> },
    { to: "/app/team", label: "Team", icon: <UserCog className="h-4 w-4" /> },
    { to: "/app/activity", label: "Activity", icon: <Activity className="h-4 w-4" /> },
    { to: "/app/settings/business", label: "Settings", icon: <Settings className="h-4 w-4" /> },
  ];

  const markAllRead = async () => {
    await apiFetch("/notifications/read-all", { method: "POST" });
    qc.invalidateQueries({ queryKey: ["notifications"] });
  };

  const handleSignOut = async () => {
    await logout();
    navigate("/login");
  };

  const renderNavLink = (item: NavItem, onClick?: () => void) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      onClick={onClick}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-[8px] px-3 py-2 text-sm font-medium transition-colors ${
          isActive
            ? "bg-[var(--primary)]/12 text-[var(--primary)]"
            : "text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
        }`
      }
    >
      <span className="shrink-0">{item.icon}</span>
      {!collapsed && <span className="truncate flex-1">{item.label}</span>}
      {!collapsed && item.badge && item.badge > 0 ? (
        <span className="rounded-full bg-[var(--attention)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--attention-ink)] tabular-nums">
          {item.badge}
        </span>
      ) : null}
    </NavLink>
  );

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col">
      {/* Slim Demo Workspace Banner */}
      {activeOrg?.isDemo && !demoBannerDismissed && (
        <div className="bg-[var(--surface-2)] border-b border-[var(--border)] px-4 py-1.5 text-xs text-[var(--ink-2)] flex items-center justify-between gap-2">
          <span>
            Demo workspace. Reset it any time in{" "}
            <Link to="/app/settings/data" className="font-medium text-[var(--primary)] underline underline-offset-2">
              Settings → Data
            </Link>
            .
          </span>
          <button
            type="button"
            aria-label="Dismiss demo banner"
            onClick={() => setDemoBannerDismissed(true)}
            className="p-1 rounded hover:bg-[var(--border)]/50 text-[var(--ink-2)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {/* Desktop Collapsible Sidebar */}
        <aside
          className={`hidden lg:flex flex-col border-r border-[var(--border)] bg-[var(--surface)] transition-[width] duration-150 shrink-0 ${
            collapsed ? "w-16" : "w-60"
          }`}
        >
          <div className="h-14 px-3 flex items-center justify-between border-b border-[var(--border)]">
            <Link to="/app" className="min-w-0">
              <SwagataLogo compact={collapsed} />
            </Link>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="p-1.5 rounded-[8px] text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          </div>

          <nav aria-label="Main navigation" className="flex-1 overflow-y-auto p-2.5 space-y-1">
            {primaryNav.map((i) => renderNavLink(i))}
            <div className="my-3 border-t border-[var(--border)]" />
            {secondaryNav.map((i) => renderNavLink(i))}
            {user?.isPlatformAdmin && (
              <>
                <div className="my-3 border-t border-[var(--border)]" />
                {renderNavLink({
                  to: "/admin",
                  label: "Platform admin",
                  icon: <Shield className="h-4 w-4" />,
                })}
              </>
            )}
          </nav>

          {!collapsed && (
            <div className="border-t border-[var(--border)] px-3 py-2.5 text-[11px] text-[var(--ink-2)] space-y-1">
              <div>
                Design &amp; developed by{" "}
                <a
                  href="https://www.mydesignnexus.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[var(--primary)] hover:underline"
                >
                  mydesignnexus
                </a>
              </div>
              <div>
                WhatsApp:{" "}
                <a
                  href="https://wa.me/918861241984"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[var(--ink)] hover:underline tabular-nums"
                >
                  +91 8861 241984
                </a>
              </div>
            </div>
          )}
        </aside>

        {/* Main Column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Bar */}
          <header className="h-14 border-b border-[var(--border)] bg-[var(--surface)] px-4 flex items-center justify-between gap-3 sticky top-0 z-30">
            <div className="flex items-center gap-2.5 min-w-0">
              <Link to="/app" className="lg:hidden">
                <SwagataLogo compact />
              </Link>

              {activeOrg && (
                memberships.length > 1 ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-2)] max-w-[240px]"
                      >
                        <span className="truncate">{activeOrg.name}</span>
                        <span className="rounded bg-[var(--surface-2)] px-1.5 py-0.5 text-[11px] text-[var(--ink-2)] capitalize shrink-0">
                          {activeOrg.type}
                        </span>
                        <ChevronDown className="h-3.5 w-3.5 text-[var(--ink-2)] shrink-0" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-64">
                      <DropdownMenuLabel>Switch workspace</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      {memberships.map((m) => (
                        <DropdownMenuItem
                          key={m.orgId}
                          onClick={() => switchOrg(m.orgId)}
                          className="flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">{m.orgName}</div>
                            <div className="text-xs text-[var(--ink-2)] capitalize">
                              {m.orgType} · {m.role.replace("_", " ")}
                            </div>
                          </div>
                          {m.orgId === activeOrg.id && <Check className="h-4 w-4 text-[var(--primary)]" />}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-sm truncate">{activeOrg.name}</span>
                    <span className="rounded-[6px] border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--ink-2)] capitalize shrink-0">
                      {activeOrg.type}
                    </span>
                  </div>
                )
              )}
            </div>

            <div className="flex items-center gap-2">
              {/* Global Search (Cmd+K) */}
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]"
              >
                <Search className="h-4 w-4" />
                <span className="hidden sm:inline">Search...</span>
                <kbd className="hidden md:inline-block rounded bg-[var(--surface-2)] px-1.5 py-0.5 text-[11px] border border-[var(--border)]">
                  ⌘K
                </kbd>
              </button>

              {/* Notifications Bell */}
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    aria-label="Notifications"
                    className="relative p-2 rounded-[8px] text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                  >
                    <Bell className="h-4 w-4" />
                    {(notifData?.unreadCount ?? 0) > 0 && (
                      <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-[var(--attention)]" />
                    )}
                  </button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-80 p-0">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)]">
                    <span className="text-sm font-semibold">Notifications</span>
                    {(notifData?.unreadCount ?? 0) > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs font-medium text-[var(--primary)] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border)]">
                    {(notifData?.data ?? []).length === 0 ? (
                      <div className="p-6 text-center text-sm text-[var(--ink-2)]">
                        You're all caught up.
                      </div>
                    ) : (
                      (notifData?.data ?? []).slice(0, 10).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/notifications/${n.id}/read`, { method: "POST" });
                            qc.invalidateQueries({ queryKey: ["notifications"] });
                            if (n.link) navigate(n.link);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-[var(--surface-2)] transition-colors ${
                            !n.readAt ? "bg-[var(--primary)]/5" : ""
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-[var(--ink)]">{n.title}</span>
                            <span className="text-[11px] text-[var(--ink-2)] shrink-0">
                              {formatRelativeTime(n.createdAt)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--ink-2)] line-clamp-2">{n.body}</p>
                        </button>
                      ))
                    )}
                  </div>
                </PopoverContent>
              </Popover>

              {/* User Menu */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="Account menu"
                    className="inline-flex items-center gap-2 rounded-[8px] p-1 hover:bg-[var(--surface-2)]"
                  >
                    <AvatarInitials name={user?.fullName ?? "User"} size="sm" />
                    <span className="hidden md:inline text-sm font-medium max-w-[130px] truncate">
                      {user?.fullName}
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>
                    <div className="text-sm font-medium">{user?.fullName}</div>
                    <div className="text-xs text-[var(--ink-2)] font-normal">{user?.email}</div>
                    {activeMembership && (
                      <div className="text-[11px] text-[var(--primary)] font-medium capitalize mt-0.5">
                        {activeMembership.role.replace("_", " ")}
                      </div>
                    )}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate("/app/settings/account")}>
                    <Settings className="h-4 w-4 mr-2" /> Account settings
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => toggleTheme?.()}>
                    {theme === "dark" ? (
                      <>
                        <Sun className="h-4 w-4 mr-2" /> Switch to light theme
                      </>
                    ) : (
                      <>
                        <Moon className="h-4 w-4 mr-2" /> Switch to dark theme
                      </>
                    )}
                  </DropdownMenuItem>
                  {user?.isPlatformAdmin && (
                    <DropdownMenuItem onClick={() => navigate("/admin")}>
                      <Shield className="h-4 w-4 mr-2" /> Platform admin
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleSignOut} className="text-[var(--danger)]">
                    <LogOut className="h-4 w-4 mr-2" /> Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          {/* Main Content Area */}
          <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 min-w-0">
            <Outlet />
          </main>
        </div>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t border-[var(--border)] bg-[var(--surface)] grid grid-cols-5"
      >
        {[
          { to: "/app", label: "Home", icon: <LayoutDashboard className="h-5 w-5" />, end: true },
          { to: "/app/inbox", label: "Inbox", icon: <Inbox className="h-5 w-5" /> },
          { to: "/app/appointments", label: "Calendar", icon: <Calendar className="h-5 w-5" /> },
          { to: "/app/customers", label: terminology.customerPlural, icon: <Users className="h-5 w-5" /> },
        ].map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                isActive ? "text-[var(--primary)]" : "text-[var(--ink-2)]"
              }`
            }
          >
            {item.icon}
            <span className="truncate max-w-[64px]">{item.label}</span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[var(--ink-2)]"
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile "More" Sheet */}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-[16px]">
          <SheetHeader>
            <SheetTitle>Workspace navigation</SheetTitle>
          </SheetHeader>
          <div className="grid grid-cols-2 gap-2 mt-4 pb-4">
            {[
              { to: "/app/calls", label: "Calls", icon: <Phone className="h-4 w-4" /> },
              { to: "/app/analytics", label: "Analytics", icon: <BarChart3 className="h-4 w-4" /> },
              ...secondaryNav,
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMoreOpen(false)}
                className={`flex items-center gap-2.5 rounded-[8px] border border-[var(--border)] px-3 py-2.5 text-sm font-medium ${
                  location.pathname.startsWith(item.to)
                    ? "bg-[var(--primary)]/10 text-[var(--primary)] border-[var(--primary)]/30"
                    : "bg-[var(--surface)] text-[var(--ink)]"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            ))}
          </div>
        </SheetContent>
      </Sheet>

      {/* Global Search Command Menu */}
      <Dialog open={cmdOpen} onOpenChange={setCmdOpen}>
        <DialogContent className="max-w-lg p-0 overflow-hidden">
          <DialogHeader className="sr-only">
            <DialogTitle>Search workspace</DialogTitle>
          </DialogHeader>
          <div className="flex items-center gap-2 px-4 py-3 border-b border-[var(--border)]">
            <Search className="h-4 w-4 text-[var(--ink-2)]" />
            <input
              autoFocus
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder={`Search ${terminology.customerPlural.toLowerCase()}, appointments, conversations...`}
              className="flex-1 bg-transparent text-sm outline-none text-[var(--ink)] placeholder:text-[var(--ink-2)]"
            />
          </div>
          <div className="max-h-96 overflow-y-auto p-2 space-y-3">
            {searchQ.trim().length < 2 ? (
              <div className="p-2 space-y-1">
                <div className="px-2 py-1 text-xs font-medium text-[var(--ink-2)]">Quick actions</div>
                {[
                  { label: "Book new appointment", to: "/app/appointments?book=1" },
                  { label: "Open AI receptionist test console", to: "/app/receptionist" },
                  { label: "Simulate incoming call", to: "/app/calls?simulate=1" },
                  ...(activeOrg
                    ? [{ label: "Open public booking chat", to: `/chat/${activeOrg.slug}` }]
                    : []),
                ].map((qa) => (
                  <button
                    key={qa.to}
                    type="button"
                    onClick={() => {
                      setCmdOpen(false);
                      navigate(qa.to);
                    }}
                    className="w-full text-left px-3 py-2 rounded-[8px] text-sm hover:bg-[var(--surface-2)]"
                  >
                    {qa.label}
                  </button>
                ))}
              </div>
            ) : (
              <>
                {(searchResults?.customers.length ?? 0) > 0 && (
                  <div>
                    <div className="px-2 py-1 text-xs font-medium text-[var(--ink-2)]">
                      {terminology.customerPlural}
                    </div>
                    {searchResults!.customers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setCmdOpen(false);
                          navigate(`/app/customers/${c.id}`);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-[8px] text-sm hover:bg-[var(--surface-2)]"
                      >
                        <span className="font-medium">{c.fullName}</span>
                        <span className="text-xs text-[var(--ink-2)] tabular-nums">{c.phone}</span>
                      </button>
                    ))}
                  </div>
                )}
                {(searchResults?.conversations.length ?? 0) > 0 && (
                  <div>
                    <div className="px-2 py-1 text-xs font-medium text-[var(--ink-2)]">Conversations</div>
                    {searchResults!.conversations.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setCmdOpen(false);
                          navigate(`/app/inbox/${c.id}`);
                        }}
                        className="w-full text-left px-3 py-2 rounded-[8px] text-sm hover:bg-[var(--surface-2)]"
                      >
                        <div className="font-medium">{c.customerName || "Visitor"}</div>
                        <div className="text-xs text-[var(--ink-2)] truncate">{c.lastMessagePreview}</div>
                      </button>
                    ))}
                  </div>
                )}
                {(searchResults?.customers.length ?? 0) === 0 &&
                  (searchResults?.conversations.length ?? 0) === 0 && (
                    <div className="p-6 text-center text-sm text-[var(--ink-2)]">
                      No matching records for "{searchQ}".
                    </div>
                  )}
              </>
            )}
          </div>
          <div className="px-4 py-2 border-t border-[var(--border)] flex justify-end">
            <Button variant="ghost" size="sm" onClick={() => setCmdOpen(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
