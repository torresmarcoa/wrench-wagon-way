import { AdminPlaceholder } from "@/components/admin/AdminPlaceholder";
export default function AdminAnalytics() {
  return (
    <AdminPlaceholder
      title="Analíticas"
      description="Métricas de negocio, embudo de servicios y reportes."
      roles={["super_admin", "finance"]}
    />
  );
}
