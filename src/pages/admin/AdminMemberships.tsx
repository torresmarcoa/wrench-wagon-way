import { AdminPlaceholder } from "@/components/admin/AdminPlaceholder";
export default function AdminMemberships() {
  return (
    <AdminPlaceholder
      title="Membresías"
      description="Planes, suscripciones y beneficios."
      roles={["super_admin", "finance"]}
    />
  );
}
