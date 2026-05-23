import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AppRole = "cliente" | "proveedor" | "admin" | "agente";

const SWITCHABLE_ROLES: AppRole[] = ["cliente", "proveedor", "admin"];

interface AuthCtx {
  user: User | null;
  session: Session | null;
  role: AppRole | null;
  roles: AppRole[];
  setActiveRole: (r: AppRole) => void;
  loading: boolean;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({
  user: null, session: null, role: null, roles: [], setActiveRole: () => {}, loading: true, signOut: async () => {},
});

const ROLE_KEY = "libra_active_role";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [role, setRole] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        setTimeout(() => fetchRoles(s.user.id), 0);
      } else {
        setRoles([]); setRole(null);
        localStorage.removeItem(ROLE_KEY);
      }
    });

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) fetchRoles(data.session.user.id);
      else setLoading(false);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  async function fetchRoles(uid: string) {
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", uid);
    const list = (data ?? []).map((r) => r.role as AppRole);
    setRoles(list);
    const stored = localStorage.getItem(ROLE_KEY) as AppRole | null;
    const canPreviewAsAdmin = list.includes("admin") && !!stored && SWITCHABLE_ROLES.includes(stored);
    const active = stored && (list.includes(stored) || canPreviewAsAdmin) ? stored : list[0] ?? null;
    setRole(active);
    setLoading(false);
  }

  function setActiveRole(r: AppRole) {
    if (!roles.includes(r) && !roles.includes("admin")) return;
    localStorage.setItem(ROLE_KEY, r);
    setRole(r);
  }

  const signOut = async () => {
    await supabase.auth.signOut();
    setRoles([]); setRole(null);
    localStorage.removeItem(ROLE_KEY);
  };

  return <Ctx.Provider value={{ user, session, role, roles, setActiveRole, loading, signOut }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
