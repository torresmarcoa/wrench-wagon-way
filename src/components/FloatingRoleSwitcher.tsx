import { useAuth } from "@/contexts/AuthContext";
import { RoleSwitcher } from "./RoleSwitcher";

/** Temporary global role switcher visible across all views for QA. */
export function FloatingRoleSwitcher() {
  const { user, roles } = useAuth();
  if (!user || roles.length < 2) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[100] rounded-full bg-background/90 backdrop-blur-md border border-border shadow-lg p-1">
      <RoleSwitcher />
    </div>
  );
}
