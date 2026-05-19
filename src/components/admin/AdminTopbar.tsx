import { useEffect, useState } from "react";
import { useLocation, Link, useNavigate } from "react-router-dom";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import {
  Bell, LogOut, ExternalLink, Search, RefreshCw, Command,
} from "lucide-react";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { ADMIN_NAV } from "./adminNav";
import { useAdminAlerts } from "@/lib/admin/useAdminAlerts";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { RoleSwitcher } from "@/components/RoleSwitcher";
import { useTranslation } from "react-i18next";

function findNavKey(pathname: string): string | null {
  const match = [...ADMIN_NAV]
    .sort((a, b) => b.to.length - a.to.length)
    .find((i) => (i.to === "/admin" ? pathname === "/admin" : pathname.startsWith(i.to)));
  return match?.label ?? null;
}

interface SearchHit {
  kind: "service" | "provider" | "customer";
  id: string;
  label: string;
  sub?: string;
  href: string;
}

type SearchServiceRow = { id: string; service_type: string | null; status: string | null; origin_address: string | null };
type SearchProviderRow = { id: string; business_name: string | null; type: string | null; status: string | null };
type SearchProfileRow = { id: string; full_name: string | null; phone: string | null };

export function AdminTopbar() {
  const { pathname } = useLocation();
  const { user, signOut } = useAuth();
  const alerts = useAdminAlerts();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const titleKey = findNavKey(pathname);
  const title = titleKey ? t(`admin.nav.${titleKey}`) : t("admin.brand");

  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);

  // ⌘K shortcut
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  useEffect(() => {
    if (!searchOpen || q.trim().length < 2) { setHits([]); return; }
    const term = q.trim();
    setSearching(true);
    const id = setTimeout(async () => {
      const [reqs, provs, profs] = await Promise.all([
        supabase.from("service_requests")
          .select("id, service_type, status, origin_address")
          .or(`id.ilike.%${term}%,origin_address.ilike.%${term}%`)
          .limit(5),
        supabase.from("providers")
          .select("id, business_name, type, status")
          .ilike("business_name", `%${term}%`)
          .limit(5),
        supabase.from("profiles")
          .select("id, full_name, phone")
          .or(`full_name.ilike.%${term}%,phone.ilike.%${term}%`)
          .limit(5),
      ]);
      const next: SearchHit[] = [];
      ((reqs.data ?? []) as SearchServiceRow[]).forEach((r) => next.push({
        kind: "service", id: r.id,
        label: `${r.service_type} · ${r.id.slice(0, 8)}`,
        sub: r.origin_address ?? r.status,
        href: `/admin/servicios?id=${r.id}`,
      }));
      ((provs.data ?? []) as SearchProviderRow[]).forEach((p) => next.push({
        kind: "provider", id: p.id, label: p.business_name ?? "Proveedor",
        sub: `${p.type} · ${p.status}`,
        href: `/admin/proveedores?id=${p.id}`,
      }));
      ((profs.data ?? []) as SearchProfileRow[]).forEach((p) => next.push({
        kind: "customer", id: p.id, label: p.full_name ?? "Sin nombre",
        sub: p.phone ?? "—",
        href: `/admin/clientes/${p.id}`,
      }));
      setHits(next);
      setSearching(false);
    }, 200);
    return () => clearTimeout(id);
  }, [q, searchOpen]);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-surface))]/92 px-3 shadow-[var(--admin-shadow-xs)] backdrop-blur-xl md:px-5">
      <SidebarTrigger className="text-[hsl(var(--admin-muted))] hover:text-[hsl(var(--admin-fg))]" />
      <div className="hidden flex-col leading-tight md:flex">
        <span className="text-[9.5px] font-semibold uppercase tracking-wider text-[hsl(var(--admin-muted))]">Admin console</span>
        <h1 className="text-[14px] font-semibold text-[hsl(var(--admin-fg))]">{title}</h1>
      </div>

      {/* Search trigger */}
      <Popover open={searchOpen} onOpenChange={setSearchOpen}>
        <PopoverTrigger asChild>
          <button
            className="ml-2 hidden h-9 flex-1 max-w-xl items-center gap-2 rounded-lg border border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-subtle))] px-3 text-[12.5px] text-[hsl(var(--admin-muted))] shadow-inner hover:bg-[hsl(var(--admin-subtle-2))] md:flex"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="flex-1 text-left">Buscar servicio, cliente o proveedor…</span>
            <span className="hidden items-center gap-0.5 rounded border border-[hsl(var(--admin-border-strong))] bg-white px-1 py-0.5 text-[10px] font-medium text-[hsl(var(--admin-muted))] lg:inline-flex">
              <Command className="h-2.5 w-2.5" /> K
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[min(560px,calc(100vw-2rem))] p-0">
          <div className="flex items-center gap-2 border-b border-[hsl(var(--admin-border))] px-3 py-2">
            <Search className="h-3.5 w-3.5 text-[hsl(var(--admin-muted))]" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar por ID, nombre, teléfono, dirección…"
              className="flex-1 bg-transparent text-[13px] outline-none placeholder:text-[hsl(var(--admin-muted))]"
            />
          </div>
          <div className="max-h-80 overflow-y-auto py-1">
            {q.trim().length < 2 && (
              <p className="px-3 py-6 text-center text-xs text-[hsl(var(--admin-muted))]">Escribe al menos 2 caracteres.</p>
            )}
            {q.trim().length >= 2 && !searching && hits.length === 0 && (
              <p className="px-3 py-6 text-center text-xs text-[hsl(var(--admin-muted))]">Sin resultados.</p>
            )}
            {hits.map((h) => (
              <button
                key={`${h.kind}-${h.id}`}
                onClick={() => { setSearchOpen(false); navigate(h.href); }}
                className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-[13px] hover:bg-[hsl(var(--admin-subtle))]"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-[hsl(var(--admin-fg))]">{h.label}</p>
                  {h.sub && <p className="truncate text-[11px] text-[hsl(var(--admin-muted))]">{h.sub}</p>}
                </div>
                <span className="rounded bg-[hsl(var(--admin-subtle))] px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-[hsl(var(--admin-muted))]">
                  {h.kind === "service" ? "servicio" : h.kind === "provider" ? "proveedor" : "cliente"}
                </span>
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>

      <div className="ml-auto flex items-center gap-1.5">
        {/* System status pill */}
        <div className="hidden h-8 items-center gap-1.5 rounded-full border border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-surface-elevated))] px-3 text-[11px] font-medium text-[hsl(var(--admin-muted))] shadow-[var(--admin-shadow-xs)] lg:flex">
          <span className="admin-pulse-dot" />
          <span>Operativo</span>
        </div>

        <RoleSwitcher />

        <Button
          variant="ghost" size="icon"
          onClick={() => window.location.reload()}
          aria-label="Refrescar"
          className="h-8 w-8 text-[hsl(var(--admin-muted))] hover:text-[hsl(var(--admin-fg))]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </Button>

        {/* Notifications popover */}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" className="relative h-8 w-8 text-[hsl(var(--admin-muted))] hover:text-[hsl(var(--admin-fg))]" aria-label="Notificaciones">
              <Bell className="h-3.5 w-3.5" />
              {alerts.length > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[hsl(var(--admin-danger))] px-1 text-[9px] font-semibold text-white">
                  {alerts.length}
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 p-0">
            <div className="flex items-center justify-between border-b border-[hsl(var(--admin-border))] px-3 py-2">
              <span className="text-[12px] font-semibold">Alertas operativas</span>
              <span className="text-[10px] uppercase tracking-wider text-[hsl(var(--admin-muted))]">{alerts.length} activas</span>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {alerts.length === 0 && (
                <p className="p-6 text-center text-xs text-[hsl(var(--admin-muted))]">Todo en orden.</p>
              )}
              {alerts.map((a) => (
                <Link
                  key={a.id} to={a.href ?? "#"}
                  className="flex items-start gap-2 border-b border-[hsl(var(--admin-border))] px-3 py-2.5 last:border-0 hover:bg-[hsl(var(--admin-subtle))]"
                >
                  <span className={cn(
                    "mt-1 h-1.5 w-1.5 shrink-0 rounded-full",
                    a.severity === "critical" && "bg-[hsl(var(--admin-danger))]",
                    a.severity === "warning" && "bg-[hsl(var(--admin-warning))]",
                    a.severity === "info" && "bg-[hsl(var(--admin-accent))]",
                  )} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-medium text-[hsl(var(--admin-fg))]">{a.title}</p>
                    {a.detail && <p className="truncate text-[11px] text-[hsl(var(--admin-muted))]">{a.detail}</p>}
                  </div>
                  {typeof a.count === "number" && (
                    <span className="rounded-full bg-[hsl(var(--admin-subtle))] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[hsl(var(--admin-fg-soft))]">
                      {a.count}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </PopoverContent>
        </Popover>

        <Button asChild variant="ghost" size="sm" className="hidden h-8 text-[12px] sm:inline-flex">
          <Link to="/">
            <ExternalLink className="mr-1.5 h-3 w-3" />
            Ver app
          </Link>
        </Button>

        {/* Profile */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="ml-1 flex h-8 items-center gap-2 rounded-md border border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-surface))] px-2 hover:bg-[hsl(var(--admin-subtle))]">
              <div className="flex h-6 w-6 items-center justify-center rounded bg-[hsl(var(--admin-navy))] text-[10px] font-semibold uppercase text-white">
                {(user?.email ?? "?").slice(0, 1)}
              </div>
              <span className="hidden max-w-[160px] truncate text-[12px] text-[hsl(var(--admin-fg-soft))] md:inline">
                {user?.email}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="text-[11px] uppercase tracking-wider text-[hsl(var(--admin-muted))]">
              Cuenta admin
            </DropdownMenuLabel>
            <DropdownMenuItem disabled className="opacity-100">
              <span className="truncate text-[12px]">{user?.email}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/admin/ajustes" className="text-[12.5px]">Ajustes</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/" className="text-[12.5px]">Volver a la app</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={signOut} className="text-[12.5px] text-[hsl(var(--admin-danger))] focus:text-[hsl(var(--admin-danger))]">
              <LogOut className="mr-2 h-3.5 w-3.5" />
              Cerrar sesión
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
