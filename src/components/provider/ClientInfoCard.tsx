import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { User, Phone, IdCard, Eye, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

type ClientInfo = {
  client_id: string;
  full_name: string | null;
  phone: string | null;
  ine_url: string | null;
};

export function ClientInfoCard({ requestId }: { requestId: string }) {
  const [info, setInfo] = useState<ClientInfo | null>(null);
  const [signed, setSigned] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [ineOpen, setIneOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase.rpc("get_request_client_info", { _request_id: requestId });
      if (!alive) return;
      if (error) { toast.error("No se pudo cargar los datos del cliente"); setLoading(false); return; }
      const row = (data as any[])?.[0] ?? null;
      setInfo(row);
      if (row?.ine_url) {
        const { data: s } = await supabase.storage.from("client-docs").createSignedUrl(row.ine_url, 600);
        if (alive) setSigned(s?.signedUrl ?? null);
      }
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [requestId]);

  if (loading) {
    return (
      <div className="op-panel-2 p-3 text-xs" style={{ color: "hsl(var(--op-muted))" }}>
        Cargando datos del cliente…
      </div>
    );
  }
  if (!info) return null;

  const initials = (info.full_name ?? "C").split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="op-panel-2 p-3 space-y-3">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-3.5 w-3.5" style={{ color: "hsl(var(--op-blue))" }} />
        <p className="text-[10.5px] font-bold uppercase tracking-wider" style={{ color: "hsl(var(--op-muted))" }}>
          Datos del cliente
        </p>
      </div>

      <div className="flex items-center gap-3">
        <span
          className="h-10 w-10 rounded-full grid place-items-center font-bold text-sm shrink-0"
          style={{ background: "hsl(var(--op-blue-soft))", color: "hsl(var(--op-blue))" }}
        >
          {initials}
        </span>
        <div className="flex-1 min-w-0">
          <p className="font-semibold truncate flex items-center gap-1.5" style={{ color: "hsl(var(--op-fg))" }}>
            <User className="h-3.5 w-3.5 opacity-70" />
            {info.full_name ?? "Cliente"}
          </p>
          <p className="text-xs truncate" style={{ color: "hsl(var(--op-muted))" }}>
            {info.phone ?? "Sin teléfono registrado"}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {info.phone ? (
          <a href={`tel:${info.phone}`} className="op-action op-action--amber text-[12px]">
            <Phone className="h-4 w-4" /> Llamar
          </a>
        ) : (
          <button disabled className="op-action op-action--ghost text-[12px] opacity-60">
            <Phone className="h-4 w-4" /> Sin tel.
          </button>
        )}
        {signed ? (
          <button
            type="button"
            onClick={() => setIneOpen(true)}
            className="op-action op-action--ghost text-[12px]"
          >
            <IdCard className="h-4 w-4" /> Ver INE
          </button>
        ) : (
          <button disabled className="op-action op-action--ghost text-[12px] opacity-60">
            <IdCard className="h-4 w-4" /> Sin INE
          </button>
        )}
      </div>

      {ineOpen && signed && (
        <div
          className="fixed inset-0 z-[100] bg-black/85 flex flex-col items-center justify-center p-4"
          onClick={() => setIneOpen(false)}
        >
          <img
            src={signed}
            alt="INE del cliente"
            className="max-w-full max-h-[80vh] rounded-xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
          <div className="mt-4 flex gap-2">
            <a
              href={signed}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="px-4 py-2 rounded-lg bg-white/10 text-white text-sm font-semibold flex items-center gap-2"
            >
              <Eye className="h-4 w-4" /> Abrir en pestaña
            </a>
            <button
              onClick={() => setIneOpen(false)}
              className="px-4 py-2 rounded-lg bg-white text-black text-sm font-semibold"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
