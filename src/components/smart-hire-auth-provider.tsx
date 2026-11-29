import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type AccountRole = Database["public"]["Enums"]["app_role"];
export type WorkspaceMode = "demo" | "real";

interface SmartHireAuthValue {
  user: User | null;
  roles: AccountRole[];
  role: AccountRole | null;
  loading: boolean;
  mode: WorkspaceMode;
  setMode: (mode: WorkspaceMode) => void;
  refreshRoles: () => Promise<void>;
  signOut: () => Promise<void>;
}

const SmartHireAuthContext = createContext<SmartHireAuthValue | null>(null);

export function SmartHireAuthProvider({
  user,
  loading,
  children,
}: {
  user: User | null;
  loading: boolean;
  children: ReactNode;
}) {
  const [roles, setRoles] = useState<AccountRole[]>([]);
  const [rolesLoading, setRolesLoading] = useState(true);
  const [selectedMode, setSelectedMode] = useState<WorkspaceMode>("real");
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const refreshRoles = useCallback(async () => {
    if (!user) {
      setRoles([]);
      setRolesLoading(false);
      return;
    }

    setRolesLoading(true);
    const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
    if (error) {
      setRoles([]);
    } else {
      setRoles(data.map((item) => item.role));
    }
    setRolesLoading(false);
  }, [user]);

  useEffect(() => {
    let active = true;
    if (!user) {
      setRoles([]);
      setRolesLoading(false);
      return () => {
        active = false;
      };
    }

    setRolesLoading(true);
    void supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .then(({ data, error }) => {
        if (!active) return;
        setRoles(error ? [] : data.map((item) => item.role));
        setRolesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const role = roles.includes("admin") ? "admin" : roles.includes("recruiter") ? "recruiter" : roles.includes("candidate") ? "candidate" : null;

  const setMode = useCallback((nextMode: WorkspaceMode) => {
    setSelectedMode(user ? nextMode : "demo");
  }, [user]);

  const signOut = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    setSelectedMode("demo");
    await navigate({ to: "/auth", replace: true });
    if (error) throw error;
  }, [navigate, queryClient]);

  const value = useMemo<SmartHireAuthValue>(() => ({
    user,
    roles,
    role,
    loading: loading || rolesLoading,
    mode: user ? selectedMode : "demo",
    setMode,
    refreshRoles,
    signOut,
  }), [loading, refreshRoles, role, roles, rolesLoading, selectedMode, setMode, signOut, user]);

  return <SmartHireAuthContext.Provider value={value}>{children}</SmartHireAuthContext.Provider>;
}

export function useSmartHireAuth(): SmartHireAuthValue {
  const context = useContext(SmartHireAuthContext);
  if (!context) throw new Error("useSmartHireAuth must be used inside SmartHireAuthProvider");
  return context;
}