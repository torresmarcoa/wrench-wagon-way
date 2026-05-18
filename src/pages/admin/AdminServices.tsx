import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Wrench } from "lucide-react";
import { ServicesTable } from "@/components/admin/services/ServicesTable";
import { ServiceDetailDrawer } from "@/components/admin/services/ServiceDetailDrawer";
import { ServiceRow } from "@/lib/admin/useServicesQuery";
import { supabase } from "@/integrations/supabase/client";

export default function AdminServices() {
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<ServiceRow | null>(null);
  const [open, setOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  // Open via ?id= deep link from global search.
  useEffect(() => {
    const id = params.get("id");
    if (!id || selected?.id === id) return;
    (async () => {
      const { data } = await supabase.from("service_requests").select("*").eq("id", id).maybeSingle();
      if (data) { setSelected(data as any); setOpen(true); }
    })();
  }, [params]);

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-[17px] font-semibold tracking-tight text-[hsl(var(--admin-fg))]">
            <Wrench className="h-4 w-4 text-[hsl(var(--admin-accent))]" />
            Servicios
          </h1>
          <p className="mt-0.5 text-[12.5px] text-[hsl(var(--admin-muted))]">
            Tabla operativa de solicitudes — clic en una fila para ver detalle, evidencias y acciones.
          </p>
        </div>
      </header>

      <ServicesTable
        key={reloadKey}
        selectedId={selected?.id}
        onRowClick={(r) => { setSelected(r); setOpen(true); }}
      />

      <ServiceDetailDrawer
        row={selected}
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) { setSelected(null); params.delete("id"); setParams(params, { replace: true }); }
        }}
        onChanged={() => setReloadKey((k) => k + 1)}
      />
    </div>
  );
}
