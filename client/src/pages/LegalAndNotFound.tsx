// Design and developed by https://www.mydesignnexus.in/
import React from "react";
import { Link } from "react-router-dom";
import { SwagataLogo } from "@/components/SwagataUI";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@shared/swagata";

function LegalShell({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <header className="border-b border-[var(--border)] bg-[var(--surface)] h-16 px-4 flex items-center">
        <div className="max-w-3xl mx-auto w-full flex items-center justify-between">
          <Link to="/">
            <SwagataLogo />
          </Link>
          <Button variant="outline" size="sm" asChild>
            <Link to="/login">Sign in</Link>
          </Button>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-12">
        <h1 className="text-3xl font-semibold tracking-[-0.02em]">{title}</h1>
        <p className="mt-1 text-xs text-[var(--ink-2)]">Last updated: {updated}</p>
        <div className="mt-8 space-y-5 text-sm leading-relaxed text-[var(--ink-2)]">{children}</div>
      </main>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <LegalShell title="Privacy policy" updated="December 2026">
      <p>
        {APP_NAME} processes business schedules, staff availability, customer contact details, and booking
        conversations strictly on behalf of the clinic, salon, or gym workspace that owns those records.
      </p>
      <h2 className="text-base font-semibold text-[var(--ink)]">Data isolation and access</h2>
      <p>
        Every workspace is strictly isolated by organisation identifier. Team members only see records belonging to
        their workspace, according to their assigned role (Owner, Manager, Front desk, or Staff).
      </p>
      <h2 className="text-base font-semibold text-[var(--ink)]">Reminder consent and quiet hours</h2>
      <p>
        Automated reminders respect each customer's WhatsApp and SMS opt-in preferences as well as quiet hours
        (21:30–08:00 local time). Customers can opt out at any time, and workspace owners can export or delete
        customer records on request.
      </p>
      <h2 className="text-base font-semibold text-[var(--ink)]">Security</h2>
      <p>
        Passwords are hashed using bcrypt, sessions use HttpOnly secure cookies with rotation on login, and
        sensitive changes are recorded in an immutable workspace audit log.
      </p>
    </LegalShell>
  );
}

export function TermsPage() {
  return (
    <LegalShell title="Terms of service" updated="December 2026">
      <p>
        By creating a workspace on {APP_NAME}, you agree to use the platform for legitimate appointment scheduling,
        front-desk messaging, and customer reminders for your business.
      </p>
      <h2 className="text-base font-semibold text-[var(--ink)]">Early access</h2>
      <p>
        During early access, all plans are provided free of charge with no credit card required. Demo workspaces are
        provided for evaluation and may be reset at any time from Settings → Data.
      </p>
      <h2 className="text-base font-semibold text-[var(--ink)]">Workspace responsibility</h2>
      <p>
        Workspace owners are responsible for keeping their service menus, staff hours, and FAQ information accurate,
        and for obtaining appropriate customer consent before sending appointment reminders.
      </p>
    </LegalShell>
  );
}

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] flex flex-col items-center justify-center p-6 text-center">
      <SwagataLogo />
      <p className="mt-8 text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">404</p>
      <h1 className="mt-2 text-2xl font-semibold text-[var(--ink)]">We couldn't find that page</h1>
      <p className="mt-1.5 text-sm text-[var(--ink-2)] max-w-md">
        The link may have moved or the workspace URL may be incorrect.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Button asChild>
          <Link to="/app">Go to dashboard</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link to="/">Back to home</Link>
        </Button>
      </div>
    </div>
  );
}
