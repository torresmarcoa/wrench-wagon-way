import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader } from "@/components/AppHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { CheckCircle2, XCircle, MapPin, Headphones, Image as ImageIcon, DollarSign, Webhook } from "lucide-react";
import { Link } from "react-router-dom";
import { REQUEST_STATUS_LABEL } from "@/lib/services";

export default function AdminDashboard() {
  const [providers, setProviders] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [stats, setStats] = useState({ pending: 0, active: 0, completed: 0, totalRevenue: 0 });

  useEffect(() => {
    load();
    const ch = supabase.channel("admin-feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "service_requests" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "providers" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  async function load() {
    const [{ data: prov }, { data: reqs }] = await Promise.all([
      supabase.from("providers").select("*"),
      supabase.from("service_requests").select("*").order("created_at", { ascending: false }).limit(50),
    ]);
    const provs = prov ?? [];
    if (provs.length) {
      const ids = provs.map(p => p.user_id);
      const { data: profs } = await supabase.from("profiles").select("id, full_name, phone").in("id", ids);
      provs.forEach((p: any) => { p.profiles = profs?.find(x => x.id === p.user_id); });
    }
    setProviders(provs);
    setRequests(reqs ?? []);
    const r = reqs ?? [];
    setStats({
      pending: r.filter(x => x.status === "pending").length,
      active: r.filter(x => !["pending", "completed", "cancelled"].includes(x.status)).length,
      completed: r.filter(x => x.status === "completed").length,
      totalRevenue: r.filter(x => x.status === "completed").reduce((s, x) => s + (Number(x.final_price) || Number(x.quoted_price) || 0), 0),
    });
  }

  async function setProviderStatus(id: string, status: "approved" | "pending" | "rejected" | "suspended") {
    await supabase.from("providers").update({ status }).eq("id", id);
    toast.success(`Proveedor ${status}`);
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="container py-6 space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h1 className="text-2xl font-bold">Panel de administración</h1>
          <div className="flex gap-2 flex-wrap">
            <Button asChild variant="outline">
              <Link to="/admin/agentes"><Headphones className="h-4 w-4 mr-2" />Equipo de soporte</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/admin/evidencia"><ImageIcon className="h-4 w-4 mr-2" />Evidencia</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/admin/pagos"><DollarSign className="h-4 w-4 mr-2" />Pagos</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/admin/webhooks"><Webhook className="h-4 w-4 mr-2" />Webhooks</Link>
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="p-4"><p className="text-xs text-muted-foreground">Pendientes</p><p className="text-2xl font-bold text-emergency">{stats.pending}</p></Card>
          <Card className="p-4"><p className="text-xs text-muted-foreground">Activos</p><p className="text-2xl font-bold text-warning">{stats.active}</p></Card>
          <Card className="p-4"><p className="text-xs text-muted-foreground">Completados</p><p className="text-2xl font-bold text-success">{stats.completed}</p></Card>
          <Card className="p-4"><p className="text-xs text-muted-foreground">Ingresos</p><p className="text-2xl font-bold">${stats.totalRevenue.toFixed(0)}</p></Card>
        </div>

        <Tabs defaultValue="requests">
          <TabsList>
            <TabsTrigger value="requests">Servicios</TabsTrigger>
            <TabsTrigger value="providers">Proveedores</TabsTrigger>
          </TabsList>

          <TabsContent value="requests" className="space-y-2 mt-4">
            {requests.map(r => (
              <Card key={r.id} className="p-3 flex items-center justify-between">
                <div>
                  <p className="font-semibold capitalize">{r.service_type}</p>
                  <p className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" />{r.origin_address}</p>
                </div>
                <div className="text-right">
                  <span className="text-xs px-2 py-1 rounded-full bg-accent">{REQUEST_STATUS_LABEL[r.status]}</span>
                  <p className="text-sm font-semibold mt-1">${r.quoted_price ?? 0}</p>
                </div>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="providers" className="space-y-2 mt-4">
            {providers.map(p => (
              <Card key={p.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{p.business_name}</p>
                    <p className="text-xs text-muted-foreground capitalize">{p.type} • {p.profiles?.full_name} • {p.profiles?.phone}</p>
                    <p className="text-xs">⭐ {p.rating} • {p.total_jobs} servicios</p>
                  </div>
                  <span className="text-xs px-2 py-1 rounded-full bg-accent capitalize">{p.status}</span>
                </div>
                {p.status === "pending" && (
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    <Button size="sm" onClick={() => setProviderStatus(p.id, "approved")}><CheckCircle2 className="h-4 w-4 mr-1" />Aprobar</Button>
                    <Button size="sm" variant="outline" onClick={() => setProviderStatus(p.id, "rejected")}><XCircle className="h-4 w-4 mr-1" />Rechazar</Button>
                  </div>
                )}
                {p.status === "approved" && (
                  <Button size="sm" variant="outline" className="mt-3 w-full" onClick={() => setProviderStatus(p.id, "suspended")}>Suspender</Button>
                )}
                {p.status === "suspended" && (
                  <Button size="sm" className="mt-3 w-full" onClick={() => setProviderStatus(p.id, "approved")}>Reactivar</Button>
                )}
              </Card>
            ))}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
