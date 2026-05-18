import { Outlet } from "react-router-dom";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AdminSidebar } from "./AdminSidebar";
import { AdminTopbar } from "./AdminTopbar";
import { AdminProtected } from "./AdminProtected";
import "./admin.css";

export default function AdminLayout() {
  return (
    <AdminProtected>
      <SidebarProvider defaultOpen>
        <div className="admin-shell flex min-h-svh w-full bg-[hsl(var(--admin-bg))] text-[hsl(var(--admin-fg))]">
          <AdminSidebar />
          <SidebarInset className="flex min-w-0 flex-1 flex-col bg-transparent">
            <AdminTopbar />
            <main className="flex-1 px-3 py-5 md:px-6 md:py-6 xl:px-8">
              <Outlet />
            </main>
          </SidebarInset>
        </div>
      </SidebarProvider>
    </AdminProtected>
  );
}
