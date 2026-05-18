import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Radio, Wrench, Users, Truck, CreditCard, Webhook, BarChart3,
  LifeBuoy, BadgeCheck, Settings, ShieldCheck, UserRound, Camera,
} from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { ADMIN_NAV_GROUPS } from "./adminNav";
import { cn } from "@/lib/utils";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard, dispatch: Radio, services: Wrench, users: Users,
  customers: UserRound, providers: Truck, payments: CreditCard, webhooks: Webhook,
  analytics: BarChart3, support: LifeBuoy, memberships: BadgeCheck, settings: Settings,
  evidence: Camera,
};

export function AdminSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { pathname } = useLocation();

  const isActive = (to: string) =>
    to === "/admin" ? pathname === "/admin" : pathname === to || pathname.startsWith(to + "/");

  return (
    <Sidebar collapsible="icon" className="border-r border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-surface))]">
      <SidebarHeader className="border-b border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-surface))]">
        <div className="flex items-center gap-2 px-2 py-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[hsl(var(--admin-navy))] text-white">
            <ShieldCheck className="h-4 w-4" />
          </div>
          {!collapsed && (
            <div className="flex flex-col leading-tight">
              <span className="text-[13px] font-semibold text-[hsl(var(--admin-fg))]">LIBRA Admin</span>
              <span className="text-[10.5px] uppercase tracking-wider text-[hsl(var(--admin-muted))]">Operations</span>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="bg-[hsl(var(--admin-surface))]">
        {ADMIN_NAV_GROUPS.map((group) => (
          <SidebarGroup key={group.label}>
            {!collapsed && (
              <SidebarGroupLabel className="px-3 text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--admin-muted))]">
                {group.label}
              </SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const Icon = ICONS[item.iconKey] ?? LayoutDashboard;
                  const active = isActive(item.to);
                  return (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={item.label}
                        className={cn(
                          "relative h-8 rounded-md text-[13px] font-medium text-[hsl(var(--admin-fg-soft))] hover:bg-[hsl(var(--admin-subtle))] hover:text-[hsl(var(--admin-fg))]",
                          active && "bg-[hsl(var(--admin-accent-soft))] text-[hsl(var(--admin-accent-2))] hover:bg-[hsl(var(--admin-accent-soft))]",
                        )}
                      >
                        <NavLink to={item.to} end={item.to === "/admin"} className="flex items-center gap-2.5">
                          {active && !collapsed && (
                            <span className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-r bg-[hsl(var(--admin-accent))]" />
                          )}
                          <Icon className={cn("h-4 w-4", active && "text-[hsl(var(--admin-accent))]")} />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-surface))]">
        {!collapsed && (
          <div className="flex items-center justify-between px-2 py-1.5">
            <span className="text-[10px] uppercase tracking-wider text-[hsl(var(--admin-muted))]">v1 · ops</span>
            <span className="inline-flex items-center gap-1 text-[10px] text-[hsl(var(--admin-muted))]">
              <span className="admin-pulse-dot" /> live
            </span>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
