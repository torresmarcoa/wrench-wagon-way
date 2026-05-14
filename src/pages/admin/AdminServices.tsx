import { AdminPlaceholder } from "@/components/admin/AdminPlaceholder";
export default function AdminServices() {
  return (
    <AdminPlaceholder
      title="Servicios"
      description="Catálogo de servicios, configuración y disponibilidad."
      roles={["super_admin", "operator"]}
    />
  );
}
