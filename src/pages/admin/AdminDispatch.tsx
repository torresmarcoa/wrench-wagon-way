import { AdminPlaceholder } from "@/components/admin/AdminPlaceholder";
export default function AdminDispatch() {
  return (
    <AdminPlaceholder
      title="Centro de despacho"
      description="Asignación manual y monitoreo en tiempo real de servicios."
      roles={["super_admin", "operator"]}
    />
  );
}
