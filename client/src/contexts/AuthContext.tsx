// Design and developed by https://www.mydesignnexus.in/
import React, { createContext, useContext } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import {
  getTerminology,
  hasPermission,
  type BusinessType,
  type OrgRole,
  type Permission,
  type Terminology,
} from "@shared/swagata";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  isPlatformAdmin: boolean;
  themePreference: "light" | "dark" | "system";
}

export interface AuthMembership {
  id: string;
  orgId: string;
  role: OrgRole;
  staffId: string | null;
  status: string;
  orgName: string;
  orgSlug: string;
  orgType: BusinessType;
  isDemo: boolean;
}

export interface ActiveOrg {
  id: string;
  name: string;
  slug: string;
  type: BusinessType;
  timezone: string;
  phone: string;
  email: string;
  address: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  mapsUrl: string | null;
  isDemo: boolean;
  onboardingCompletedAt: string | null;
}

interface AuthMeResponse {
  user: AuthUser;
  memberships: AuthMembership[];
  activeOrg: ActiveOrg | null;
  activeMembership: AuthMembership | null;
  demoMode: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  memberships: AuthMembership[];
  activeOrg: ActiveOrg | null;
  activeMembership: AuthMembership | null;
  terminology: Terminology;
  demoMode: boolean;
  isLoading: boolean;
  can: (permission: Permission) => boolean;
  switchOrg: (orgId: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();

  const { data, isLoading, refetch } = useQuery<AuthMeResponse | null>({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      try {
        return await apiFetch<AuthMeResponse>("/auth/me");
      } catch {
        return null;
      }
    },
    retry: false,
    staleTime: 60_000,
  });

  const user = data?.user ?? null;
  const memberships = data?.memberships ?? [];
  const activeOrg = data?.activeOrg ?? null;
  const activeMembership = data?.activeMembership ?? null;
  const terminology = getTerminology(activeOrg?.type);

  const can = (permission: Permission) =>
    hasPermission(activeMembership?.role, Boolean(user?.isPlatformAdmin), permission);

  const switchOrg = async (orgId: string) => {
    await apiFetch("/auth/switch-org", { method: "POST", json: { orgId } });
    await qc.invalidateQueries();
  };

  const logout = async () => {
    await apiFetch("/auth/logout", { method: "POST" });
    qc.setQueryData(["auth", "me"], null);
    qc.clear();
  };

  const refresh = async () => {
    await refetch();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        memberships,
        activeOrg,
        activeMembership,
        terminology,
        demoMode: data?.demoMode ?? true,
        isLoading,
        can,
        switchOrg,
        logout,
        refresh,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
