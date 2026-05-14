import { AdminPlaceholder } from "@/components/admin/AdminPlaceholder";
export default function AdminSettings() {
  return (
    <AdminPlaceholder
      title="Ajustes"
      description="Configuración global del panel y de la plataforma."
      roles={["super_admin"]}
    />
  );
}
