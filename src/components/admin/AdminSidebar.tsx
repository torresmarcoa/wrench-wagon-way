import { NavLink, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();
  const collapsed = state === "collapsed";
  const { pathname } = useLocation();

  const isActive = (to: string) =>
    to === "/admin" ? pathname === "/admin" : pathname === to || pathname.startsWith(to + "/");

  return (
    <Sidebar collapsible="icon" className="border-r border-[hsl(var(--admin-sidebar-border))] bg-[hsl(var(--admin-sidebar))]">
      <SidebarHeader className="border-b border-[hsl(var(--admin-sidebar-border))] bg-[hsl(var(--admin-sidebar))]">
        <div className="flex items-center gap-3 px-2 py-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[hsl(var(--admin-accent))] text-[hsl(var(--admin-accent-foreground))] shadow-[var(--admin-shadow-blue)]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          {!collapsed && (
            <div className="flex flex-col leading-tight">
              <span className="text-[13px] font-semibold text-[hsl(var(--admin-sidebar-fg))]">{t("admin.brand")}</span>
              <span className="text-[10.5px] uppercase tracking-wider text-[hsl(var(--admin-sidebar-muted))]">{t("admin.tagline")}</span>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="bg-[hsl(var(--admin-sidebar))] px-2 py-3">
        {ADMIN_NAV_GROUPS.map((group) => (
          <SidebarGroup key={group.key}>
            {!collapsed && (
              <SidebarGroupLabel className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--admin-sidebar-muted))]">
                {t(`admin.groups.${group.key}`)}
              </SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const Icon = ICONS[item.iconKey] ?? LayoutDashboard;
                  const active = isActive(item.to);
                  const label = t(`admin.nav.${item.label}`);
                  return (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={label}
                        className={cn(
                          "relative h-9 rounded-lg text-[13px] font-medium text-[hsl(var(--admin-sidebar-muted))] hover:bg-[hsl(var(--admin-sidebar-hover))] hover:text-[hsl(var(--admin-sidebar-fg))]",
                          active && "bg-[hsl(var(--admin-sidebar-active))] text-[hsl(var(--admin-sidebar-fg))] shadow-sm hover:bg-[hsl(var(--admin-sidebar-active))]",
                        )}
                      >
                        <NavLink to={item.to} end={item.to === "/admin"} className="flex items-center gap-2.5">
                          {active && !collapsed && (
                            <span className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-r bg-[hsl(var(--admin-accent))]" />
                          )}
                          <Icon className={cn("h-4 w-4", active && "text-[hsl(var(--admin-accent))]")} />
                          {!collapsed && <span className="truncate">{label}</span>}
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

      <SidebarFooter className="border-t border-[hsl(var(--admin-sidebar-border))] bg-[hsl(var(--admin-sidebar))] p-3">
        {!collapsed && (
          <div className="rounded-lg border border-[hsl(var(--admin-sidebar-border))] bg-[hsl(var(--admin-sidebar-active))] px-3 py-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-[hsl(var(--admin-sidebar-muted))]">{t("admin.footer.network")}</span>
              <span className="inline-flex items-center gap-1 text-[10px] text-[hsl(var(--admin-sidebar-muted))]">
                <span className="admin-pulse-dot" /> {t("admin.footer.live")}
              </span>
            </div>
            <div className="mt-2 h-1 rounded-full bg-[hsl(var(--admin-sidebar-border))]">
              <div className="h-full w-4/5 rounded-full bg-[hsl(var(--admin-accent))]" />
            </div>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
