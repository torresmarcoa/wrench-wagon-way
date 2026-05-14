import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Radio, Truck, Users, Building2, CreditCard, Wallet, Webhook,
  BarChart3, LifeBuoy, Crown, Map as MapIcon, Settings, ShieldCheck,
} from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import { Logo } from "@/components/Logo";

type Item = { title: string; url: string; icon: any; group: string };

const items: Item[] = [
  { title: "Dashboard",       url: "/admin",             icon: LayoutDashboard, group: "Operación" },
  { title: "Dispatch Center", url: "/admin/dispatch",    icon: Radio,           group: "Operación" },
  { title: "Servicios",       url: "/admin/servicios",   icon: Truck,           group: "Operación" },

  { title: "Usuarios",        url: "/admin/usuarios",    icon: Users,           group: "Personas" },
  { title: "Proveedores",     url: "/admin/proveedores", icon: Building2,       group: "Personas" },
  { title: "Soporte",         url: "/admin/soporte",     icon: LifeBuoy,        group: "Personas" },

  { title: "Stripe",          url: "/admin/pagos",       icon: CreditCard,      group: "Finanzas" },
  { title: "Payouts",         url: "/admin/payouts",     icon: Wallet,          group: "Finanzas" },
  { title: "Webhooks",        url: "/admin/webhooks",    icon: Webhook,         group: "Finanzas" },
  { title: "Membresías",      url: "/admin/membresias",  icon: Crown,           group: "Finanzas" },

  { title: "Analítica",       url: "/admin/analytica",   icon: BarChart3,       group: "Insights" },
  { title: "Cobertura",       url: "/admin/cobertura-admin", icon: MapIcon,     group: "Insights" },

  { title: "Equipo",          url: "/admin/agentes",     icon: ShieldCheck,     group: "Sistema" },
  { title: "Configuración",   url: "/admin/configuracion", icon: Settings,      group: "Sistema" },
];

const GROUPS = ["Operación", "Personas", "Finanzas", "Insights", "Sistema"];

export function AdminSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { pathname } = useLocation();
  const isActive = (url: string) => url === "/admin" ? pathname === "/admin" : pathname.startsWith(url);

  return (
    <Sidebar collapsible="icon" className="border-r border-border/60">
      <SidebarHeader className="border-b border-border/60 px-4 py-4">
        <div className="flex items-center gap-2">
          <Logo className="h-7 w-7 shrink-0" />
          {!collapsed && (
            <div className="leading-tight">
              <p className="text-sm font-semibold tracking-tight">LIBRA</p>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Operations</p>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="bg-sidebar">
        {GROUPS.map((g) => (
          <SidebarGroup key={g}>
            {!collapsed && <SidebarGroupLabel className="text-[10px] uppercase tracking-widest text-muted-foreground/70">{g}</SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu>
                {items.filter((i) => i.group === g).map((i) => {
                  const active = isActive(i.url);
                  return (
                    <SidebarMenuItem key={i.url}>
                      <SidebarMenuButton asChild isActive={active} tooltip={collapsed ? i.title : undefined}>
                        <NavLink
                          to={i.url}
                          end={i.url === "/admin"}
                          className={`flex items-center gap-3 rounded-md transition-colors ${
                            active ? "bg-primary/10 text-primary font-medium" : "text-foreground/80 hover:bg-accent/60"
                          }`}
                        >
                          <i.icon className="h-4 w-4 shrink-0" />
                          {!collapsed && <span className="truncate">{i.title}</span>}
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
    </Sidebar>
  );
}
