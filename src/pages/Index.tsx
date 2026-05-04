import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";
import ClientHome from "./ClientHome";
import ProviderDashboard from "./ProviderDashboard";
import AdminDashboard from "./AdminDashboard";

export default function Index() {
  const { user, role, loading } = useAuth();
  if (loading) return <div className="min-h-screen grid place-items-center"><Loader2 className="animate-spin" /></div>;
  if (!user) return <Navigate to="/auth" replace />;
  if (role === "admin") return <AdminDashboard />;
  if (role === "proveedor") return <ProviderDashboard />;
  return <ClientHome />;
}
