import { AdminPlaceholder } from "@/components/admin/AdminPlaceholder";
export default function AdminProviders() {
  return (
    <AdminPlaceholder
      title="Proveedores"
      description="Red de proveedores, comisiones y desempeño."
      roles={["super_admin", "provider_manager"]}
    />
  );
}
