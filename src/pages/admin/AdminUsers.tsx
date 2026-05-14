import { AdminPlaceholder } from "@/components/admin/AdminPlaceholder";
export default function AdminUsers() {
  return (
    <AdminPlaceholder
      title="Usuarios"
      description="Clientes registrados, perfiles y roles."
      roles={["super_admin", "support"]}
    />
  );
}
