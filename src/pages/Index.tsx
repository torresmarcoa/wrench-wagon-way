import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";
import ClientHome from "./ClientHome";
import ProviderHome from "./provider/ProviderHome";

export default function Index() {
  const { user, role, loading } = useAuth();
  if (loading) return <div className="min-h-screen grid place-items-center"><Loader2 className="animate-spin" /></div>;
  if (!user) return <Navigate to="/auth" replace />;
  if (role === "admin") return <Navigate to="/admin" replace />;
  if (role === "proveedor") return <Navigate to="/proveedor" replace />;
  return <ClientHome />;
}
