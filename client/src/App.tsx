// Design and developed by https://www.mydesignnexus.in/
import React, { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import ErrorBoundary from "@/components/ErrorBoundary";
import { AppShell } from "@/components/AppShell";

// Public pages
import LandingPage from "@/pages/LandingPage";
import {
  AcceptInvitePage,
  ForgotPasswordPage,
  LoginPage,
  ResetPasswordPage,
  SignupPage,
} from "@/pages/AuthPages";
import { NotFoundPage, PrivacyPage, TermsPage } from "@/pages/LegalAndNotFound";

// Lazy-loaded feature pages
const PublicChatPage = lazy(() => import("@/pages/PublicChatPage"));
const OnboardingPage = lazy(() => import("@/pages/OnboardingPage"));
const DashboardPage = lazy(() => import("@/pages/DashboardPage"));
const InboxPage = lazy(() => import("@/pages/InboxPage"));
const AppointmentsPage = lazy(() => import("@/pages/AppointmentsPage"));
const CallsPage = lazy(() => import("@/pages/CallsPage"));
const CustomersPage = lazy(() => import("@/pages/CustomersPage"));
const ServicesPage = lazy(() =>
  import("@/pages/ServicesAndTeamPages").then((m) => ({ default: m.ServicesPage }))
);
const TeamPage = lazy(() =>
  import("@/pages/ServicesAndTeamPages").then((m) => ({ default: m.TeamPage }))
);
const ReceptionistPage = lazy(() =>
  import("@/pages/ReceptionistAndRemindersPages").then((m) => ({ default: m.ReceptionistPage }))
);
const RemindersPage = lazy(() =>
  import("@/pages/ReceptionistAndRemindersPages").then((m) => ({ default: m.RemindersPage }))
);
const AnalyticsPage = lazy(() =>
  import("@/pages/AnalyticsAndActivityPages").then((m) => ({ default: m.AnalyticsPage }))
);
const ActivityPage = lazy(() =>
  import("@/pages/AnalyticsAndActivityPages").then((m) => ({ default: m.ActivityPage }))
);
const SettingsLayout = lazy(() =>
  import("@/pages/SettingsPages").then((m) => ({ default: m.SettingsLayout }))
);
const SettingsBusinessPage = lazy(() =>
  import("@/pages/SettingsPages").then((m) => ({ default: m.SettingsBusinessPage }))
);
const SettingsHoursPage = lazy(() =>
  import("@/pages/SettingsPages").then((m) => ({ default: m.SettingsHoursPage }))
);
const SettingsNotificationsPage = lazy(() =>
  import("@/pages/SettingsPages").then((m) => ({ default: m.SettingsNotificationsPage }))
);
const SettingsAccountPage = lazy(() =>
  import("@/pages/SettingsPages").then((m) => ({ default: m.SettingsAccountPage }))
);
const SettingsDataPage = lazy(() =>
  import("@/pages/SettingsPages").then((m) => ({ default: m.SettingsDataPage }))
);
const AdminLayout = lazy(() =>
  import("@/pages/AdminPages").then((m) => ({ default: m.AdminLayout }))
);
const AdminOverviewPage = lazy(() =>
  import("@/pages/AdminPages").then((m) => ({ default: m.AdminOverviewPage }))
);
const AdminOrgsPage = lazy(() =>
  import("@/pages/AdminPages").then((m) => ({ default: m.AdminOrgsPage }))
);
const AdminUsersPage = lazy(() =>
  import("@/pages/AdminPages").then((m) => ({ default: m.AdminUsersPage }))
);
const AdminSystemPage = lazy(() =>
  import("@/pages/AdminPages").then((m) => ({ default: m.AdminSystemPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function PageLoader() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center text-sm text-[var(--ink-2)]">
      Loading...
    </div>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequirePlatformAdmin({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.isPlatformAdmin) return <Navigate to="/app" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider defaultTheme="light" switchable>
          <TooltipProvider>
            <AuthProvider>
              <BrowserRouter>
                <Toaster position="top-right" richColors />
                <Suspense fallback={<PageLoader />}>
                  <Routes>
                    <Route path="/" element={<LandingPage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/signup" element={<SignupPage />} />
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
                    <Route path="/invite/:token" element={<AcceptInvitePage />} />
                    <Route path="/chat/:orgSlug" element={<PublicChatPage />} />
                    <Route path="/privacy" element={<PrivacyPage />} />
                    <Route path="/terms" element={<TermsPage />} />

                    <Route
                      path="/app"
                      element={
                        <RequireAuth>
                          <AppShell />
                        </RequireAuth>
                      }
                    >
                      <Route index element={<DashboardPage />} />
                      <Route path="onboarding" element={<OnboardingPage />} />
                      <Route path="inbox" element={<InboxPage />} />
                      <Route path="inbox/:id" element={<InboxPage />} />
                      <Route path="calls" element={<CallsPage />} />
                      <Route path="calls/:id" element={<CallsPage />} />
                      <Route path="appointments" element={<AppointmentsPage />} />
                      <Route path="customers" element={<CustomersPage />} />
                      <Route path="customers/:id" element={<CustomersPage />} />
                      <Route path="services" element={<ServicesPage />} />
                      <Route path="team" element={<TeamPage />} />
                      <Route path="receptionist" element={<ReceptionistPage />} />
                      <Route path="reminders" element={<RemindersPage />} />
                      <Route path="analytics" element={<AnalyticsPage />} />
                      <Route path="activity" element={<ActivityPage />} />
                      <Route path="settings" element={<SettingsLayout />}>
                        <Route index element={<Navigate to="business" replace />} />
                        <Route path="business" element={<SettingsBusinessPage />} />
                        <Route path="hours" element={<SettingsHoursPage />} />
                        <Route path="notifications" element={<SettingsNotificationsPage />} />
                        <Route path="account" element={<SettingsAccountPage />} />
                        <Route path="data" element={<SettingsDataPage />} />
                      </Route>
                    </Route>

                    <Route
                      path="/admin"
                      element={
                        <RequirePlatformAdmin>
                          <AppShell />
                        </RequirePlatformAdmin>
                      }
                    >
                      <Route element={<AdminLayout />}>
                        <Route index element={<AdminOverviewPage />} />
                        <Route path="organizations" element={<AdminOrgsPage />} />
                        <Route path="organizations/:id" element={<AdminOrgsPage />} />
                        <Route path="users" element={<AdminUsersPage />} />
                        <Route path="system" element={<AdminSystemPage />} />
                      </Route>
                    </Route>

                    <Route path="/404" element={<NotFoundPage />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </AuthProvider>
          </TooltipProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
