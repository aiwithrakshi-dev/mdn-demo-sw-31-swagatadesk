// Design and developed by https://www.mydesignnexus.in/
import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Building2, Dumbbell, Scissors, Stethoscope } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { SwagataLogo } from "@/components/SwagataUI";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import type { BusinessType } from "@shared/swagata";

const DEMO_ACCOUNTS = [
  { label: "Clinic owner", email: "owner@kaveri.demo", key: "clinic" },
  { label: "Clinic front desk", email: "desk@kaveri.demo", key: "desk" },
  { label: "Salon owner", email: "owner@mallige.demo", key: "salon" },
  { label: "Gym owner", email: "owner@ironline.demo", key: "gym" },
  { label: "Platform admin", email: "admin@swagata.demo", key: "admin" },
];

function AuthFrame({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[var(--bg)] flex flex-col justify-center px-4 py-10">
      <div className="w-full max-w-md mx-auto">
        <div className="mb-6 flex justify-center">
          <Link to="/">
            <SwagataLogo />
          </Link>
        </div>
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
          <h1 className="text-xl font-semibold tracking-[-0.015em] text-[var(--ink)]">{title}</h1>
          <p className="mt-1 text-sm text-[var(--ink-2)]">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const demoKey = params.get("demo");
    if (demoKey) {
      const found = DEMO_ACCOUNTS.find((a) => a.key === demoKey);
      if (found) {
        setEmail(found.email);
        setPassword("Demo@12345");
      }
    }
  }, [params]);

  const submitLogin = async (loginEmail: string, loginPassword: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ user: { isPlatformAdmin: boolean } }>("/auth/login", {
        method: "POST",
        json: { email: loginEmail, password: loginPassword, rememberMe },
      });
      await refresh();
      toast.success("Signed in");
      navigate(res.user.isPlatformAdmin && loginEmail.startsWith("admin@") ? "/admin" : "/app");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFrame title="Sign in to Swagata Desk" subtitle="Manage your inbox, calendar, and AI receptionist.">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitLogin(email, password);
        }}
        className="space-y-4"
      >
        {error && (
          <div
            role="alert"
            className="rounded-[8px] border border-[var(--danger)]/30 bg-[var(--danger)]/8 px-3 py-2.5 text-sm text-[var(--danger)]"
          >
            {error}
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="login-email">Email</Label>
          <Input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@clinic.in"
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="login-password">Password</Label>
            <Link to="/forgot-password" className="text-xs font-medium text-[var(--primary)] hover:underline">
              Forgot password?
            </Link>
          </div>
          <Input
            id="login-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-[var(--ink-2)] select-none">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="rounded border-[var(--border)] accent-[var(--primary)]"
          />
          Keep me signed in for 14 days
        </label>
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? "Signing in..." : "Sign in"}
        </Button>
      </form>

      {/* One-click Demo Login Chips */}
      <div className="mt-6 pt-5 border-t border-[var(--border)]">
        <div className="text-xs font-medium text-[var(--ink-2)] mb-2.5">
          Quick demo sign-in (password: Demo@12345)
        </div>
        <div className="flex flex-wrap gap-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              disabled={submitting}
              onClick={() => {
                setEmail(acc.email);
                setPassword("Demo@12345");
                submitLogin(acc.email, "Demo@12345");
              }}
              className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
            >
              {acc.label}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-6 text-center text-sm text-[var(--ink-2)]">
        New to Swagata Desk?{" "}
        <Link to="/signup" className="font-medium text-[var(--primary)] hover:underline">
          Create a workspace
        </Link>
      </p>
    </AuthFrame>
  );
}

export function SignupPage() {
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState<BusinessType>("clinic");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch("/auth/signup", {
        method: "POST",
        json: { businessName, businessType, fullName, email, password },
      });
      await refresh();
      toast.success("Workspace created");
      navigate("/app/onboarding");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create account.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFrame
      title="Create your workspace"
      subtitle="Free during early access. Ready in five minutes."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-[8px] border border-[var(--danger)]/30 bg-[var(--danger)]/8 px-3 py-2.5 text-sm text-[var(--danger)]"
          >
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <Label>Business type</Label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { value: "clinic", label: "Clinic", icon: <Stethoscope className="h-4 w-4" /> },
                { value: "salon", label: "Salon", icon: <Scissors className="h-4 w-4" /> },
                { value: "gym", label: "Gym", icon: <Dumbbell className="h-4 w-4" /> },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setBusinessType(opt.value)}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-[10px] border p-3 text-xs font-medium transition-colors ${
                  businessType === opt.value
                    ? "border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]"
                    : "border-[var(--border)] bg-[var(--bg)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                }`}
              >
                {opt.icon}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="signup-biz">Business name</Label>
          <Input
            id="signup-biz"
            required
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="e.g., Indiranagar Dental Care"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="signup-name">Your full name</Label>
          <Input
            id="signup-name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g., Dr. Ananya Rao"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="signup-email">Work email</Label>
          <Input
            id="signup-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ananya@clinic.in"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="signup-pass">Password</Label>
          <Input
            id="signup-pass"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
          />
        </div>

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? "Creating workspace..." : "Create workspace"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-[var(--ink-2)]">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-[var(--primary)] hover:underline">
          Sign in
        </Link>
      </p>
    </AuthFrame>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ ok: boolean; devResetUrl?: string }>("/auth/forgot-password", {
        method: "POST",
        json: { email },
      });
      setDone(true);
      if (res.devResetUrl) setDevResetUrl(res.devResetUrl);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFrame
      title="Reset your password"
      subtitle="Enter your email and we will send a password reset link."
    >
      {done ? (
        <div className="space-y-4">
          <p className="text-sm text-[var(--ink)]">
            If an account exists for <strong>{email}</strong>, a reset link has been dispatched.
          </p>
          {devResetUrl && (
            <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs space-y-1">
              <div className="font-medium text-[var(--ink)]">Simulated email preview</div>
              <Link to={devResetUrl} className="text-[var(--primary)] underline break-all">
                Open reset link ({devResetUrl})
              </Link>
            </div>
          )}
          <Button variant="outline" className="w-full" asChild>
            <Link to="/login">Back to sign in</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="fp-email">Email</Label>
            <Input
              id="fp-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? "Sending link..." : "Send reset link"}
          </Button>
          <p className="text-center text-sm text-[var(--ink-2)]">
            <Link to="/login" className="hover:underline">
              Back to sign in
            </Link>
          </p>
        </form>
      )}
    </AuthFrame>
  );
}

export function ResetPasswordPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch("/auth/reset-password", {
        method: "POST",
        json: { token, password },
      });
      toast.success("Password updated. Please sign in.");
      navigate("/login");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Reset failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFrame title="Choose a new password" subtitle="Use at least 8 characters.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-[8px] border border-[var(--danger)]/30 bg-[var(--danger)]/8 px-3 py-2 text-sm text-[var(--danger)]">
            {error}
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="rp-pass">New password</Label>
          <Input
            id="rp-pass"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? "Updating..." : "Update password"}
        </Button>
      </form>
    </AuthFrame>
  );
}

export function AcceptInvitePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["invite", token],
    queryFn: () =>
      apiFetch<{ email: string; role: string; orgName: string }>(`/auth/invite/${token}`),
    enabled: Boolean(token),
    retry: false,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch(`/auth/invite/${token}/accept`, {
        method: "POST",
        json: { fullName, password },
      });
      await refresh();
      toast.success("Invitation accepted");
      navigate("/app");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not accept invitation.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFrame
      title="Join your team"
      subtitle={data ? `You've been invited to ${data.orgName} as ${data.role.replace("_", " ")}.` : "Checking invitation..."}
    >
      {isLoading ? (
        <div className="py-6 text-center text-sm text-[var(--ink-2)]">Loading invitation...</div>
      ) : isError || !data ? (
        <div className="space-y-4 text-center">
          <p className="text-sm text-[var(--danger)]">This invitation is invalid or has expired.</p>
          <Button variant="outline" asChild>
            <Link to="/login">Go to sign in</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5 flex items-center gap-2.5 text-sm">
            <Building2 className="h-4 w-4 text-[var(--primary)]" />
            <div>
              <div className="font-medium">{data.orgName}</div>
              <div className="text-xs text-[var(--ink-2)]">{data.email}</div>
            </div>
          </div>
          {error && (
            <div className="rounded-[8px] border border-[var(--danger)]/30 bg-[var(--danger)]/8 px-3 py-2 text-sm text-[var(--danger)]">
              {error}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="inv-name">Full name</Label>
            <Input
              id="inv-name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inv-pass">Password</Label>
            <Input
              id="inv-pass"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? "Joining..." : "Accept invitation"}
          </Button>
        </form>
      )}
    </AuthFrame>
  );
}
