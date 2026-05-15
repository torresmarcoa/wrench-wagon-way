import { useEffect, useMemo, useState } from "react";
import { DispatchQueue } from "@/components/admin/dispatch/DispatchQueue";
import { DispatchMap } from "@/components/admin/dispatch/DispatchMap";
import { DispatchDetail } from "@/components/admin/dispatch/DispatchDetail";
import { useDispatchData, useNearbyProviders } from "@/lib/admin/useDispatch";
import { Radio } from "lucide-react";

export default function AdminDispatch() {
  const { requests, providers, loading, reload } = useDispatchData();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);

  // Auto-select highest-priority active request when none selected.
  useEffect(() => {
    if (selectedId && requests.find((r) => r.id === selectedId)) return;
    const emergency = requests.find((r) => r.service_type === "ambulancia" && r.status !== "completed");
    const pending = requests.find((r) => r.status === "pending");
    setSelectedId((emergency ?? pending ?? requests[0])?.id ?? null);
  }, [requests, selectedId]);

  const selected = useMemo(() => requests.find((r) => r.id === selectedId) ?? null, [requests, selectedId]);
  const nearby = useNearbyProviders(selected, providers);

  const onlineProviders = providers.filter((p) => p.is_online).length;
  const pendingCount = requests.filter((r) => r.status === "pending").length;
  const emergencyCount = requests.filter(
    (r) => r.service_type === "ambulancia" && r.status !== "completed" && r.status !== "cancelled"
  ).length;

  return (
    <div className="flex h-full min-h-[calc(100svh-7rem)] flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-[hsl(var(--admin-fg))]">
            <Radio className="h-5 w-5 text-[hsl(var(--admin-accent))]" />
            Centro de despacho
          </h1>
          <p className="text-xs text-[hsl(var(--admin-muted))]">
            Asignación, monitoreo y acciones rápidas en tiempo real.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <Pill label="Pendientes" value={pendingCount} tone="warning" />
          <Pill label="Emergencias" value={emergencyCount} tone="danger" />
          <Pill label="Proveedores en línea" value={onlineProviders} tone="success" />
        </div>
      </header>

      <div className="grid flex-1 grid-cols-1 gap-3 lg:grid-cols-[320px_minmax(0,1fr)_360px]">
        <DispatchQueue
          requests={requests}
          selectedId={selectedId}
          onSelect={(id) => {
            setSelectedId(id);
            setSelectedProviderId(null);
          }}
          loading={loading}
        />
        <DispatchMap
          request={selected}
          nearby={nearby}
          selectedProviderId={selectedProviderId}
          onSelectProvider={setSelectedProviderId}
        />
        <DispatchDetail
          request={selected}
          nearby={nearby}
          selectedProviderId={selectedProviderId}
          onSelectProvider={setSelectedProviderId}
          onChange={reload}
        />
      </div>
    </div>
  );
}

function Pill({ label, value, tone }: { label: string; value: number; tone: "warning" | "danger" | "success" }) {
  const toneClass =
    tone === "danger"
      ? "bg-[hsl(var(--admin-danger-soft))] text-[hsl(var(--admin-danger))]"
      : tone === "warning"
        ? "bg-[hsl(var(--admin-warning-soft))] text-[hsl(var(--admin-warning))]"
        : "bg-[hsl(var(--admin-success-soft))] text-[hsl(var(--admin-success))]";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium ${toneClass}`}>
      <span className="text-[10px] uppercase tracking-wide opacity-80">{label}</span>
      <span className="font-semibold">{value}</span>
    </span>
  );
}
