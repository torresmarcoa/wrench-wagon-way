import { AdminPlaceholder } from "@/components/admin/AdminPlaceholder";
export default function AdminSupport() {
  return (
    <AdminPlaceholder
      title="Soporte"
      description="Bandeja de tickets, chats y agentes de soporte."
      roles={["super_admin", "support"]}
    />
  );
}
