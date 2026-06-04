import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Download,
  Home,
  ShieldCheck,
  Clock,
  Truck,
  Ambulance,
  Gavel,
  ClipboardCheck,
  CheckCircle2,
  Mail,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PageMeta } from "@/components/PageMeta";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

type Policy = {
  id: string;
  policy_number: string;
  plan_type: "semestral" | "anual";
  vehicle_type: string;
  holder_name: string;
  holder_email: string;
  starts_at: string;
  ends_at: string;
  status: string;
  amount_cents: number;
};

const BENEFITS = [
  { icon: Clock, label: "Asistencia vial 24/7" },
  { icon: Truck, label: "Grúa a tu ubicación" },
  { icon: Ambulance, label: "Ambulancia médica" },
  { icon: Gavel, label: "Asesoría legal telefónica" },
  { icon: ClipboardCheck, label: "Ajustador de siniestros" },
];

export default function MiPoliza() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const q = supabase
        .from("policies")
        .select("id, policy_number, plan_type, vehicle_type, holder_name, holder_email, starts_at, ends_at, status, amount_cents")
        .eq("user_id", user.id);
      const { data, error } = id
        ? await q.eq("id", id).maybeSingle()
        : await q.order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (error) toast.error(error.message);
      setPolicy((data as Policy) ?? null);
      setLoading(false);
    })();
  }, [id, user]);

  const downloadPolicy = () => {
    if (!policy) return;
    const text = `LIBRA — Póliza ${policy.policy_number}
Titular: ${policy.holder_name}
Plan: ${policy.plan_type === "anual" ? "Anual" : "Semestral"}
Vigencia: ${new Date(policy.starts_at).toLocaleDateString("es-MX")} al ${new Date(policy.ends_at).toLocaleDateString("es-MX")}
Cobertura: Nacional
Estado: ${policy.status.toUpperCase()}
`;
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${policy.policy_number}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-[100dvh] bg-background pb-10">
      <PageMeta title="Mi póliza LIBRA" description="Tu póliza de asistencia vial LIBRA." />

      <header className="sticky top-0 z-30 bg-card/95 backdrop-blur border-b border-border">
        <div className="max-w-xl mx-auto flex items-center gap-3 px-4 py-3">
          <button onClick={() => nav("/")} className="h-9 w-9 rounded-full grid place-items-center bg-secondary">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h1 className="font-semibold text-[15px]">Mi póliza</h1>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 pt-5">
        {loading ? (
          <p className="text-center text-muted-foreground py-10">Cargando…</p>
        ) : !policy ? (
          <EmptyState onCotizar={() => nav("/cotizar")} />
        ) : (
          <>
            <div className="text-center mb-5">
              <div className="inline-flex h-12 w-12 rounded-full bg-success/15 text-success items-center justify-center mb-2">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="text-[20px] font-bold text-accent-electric">Póliza generada</h2>
              <p className="text-[13px] text-muted-foreground">Tu póliza ha sido generada correctamente.</p>
            </div>

            {/* Policy card */}
            <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-card mb-5">
              <div className="bg-gradient-primary text-white px-4 py-4 flex items-center justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-wider opacity-80">No. Póliza</p>
                  <p className="font-bold text-[16px]">{policy.policy_number}</p>
                </div>
                <span className="inline-flex items-center gap-1 bg-success text-success-foreground rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider">
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  {policy.status}
                </span>
              </div>

              <div className="px-4 py-3 border-b border-border">
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                  Póliza de servicio
                </p>
              </div>

              <div className="divide-y divide-border">
                <Row label="Titular" value={policy.holder_name} />
                <Row label="Plan" value={policy.plan_type === "anual" ? "Anual" : "Semestral"} />
                <Row label="Vigencia" value={`${new Date(policy.starts_at).toLocaleDateString("es-MX")} al ${new Date(policy.ends_at).toLocaleDateString("es-MX")}`} />
                <Row label="Cobertura" value="Nacional" />
              </div>

              <div className="flex justify-center py-5 bg-secondary/40 border-t border-border">
                <div className="bg-white p-2 rounded-lg border border-border">
                  <QRCodeSVG value={`LIBRA|${policy.policy_number}|${policy.holder_name}`} size={120} />
                </div>
              </div>
            </div>

            {/* Benefits */}
            <div className="bg-card border border-border rounded-2xl p-4 shadow-card mb-5">
              <h3 className="font-bold text-accent-electric text-[15px] mb-3">Con tu plan LIBRA tienes:</h3>
              <ul className="space-y-3">
                {BENEFITS.map((b) => (
                  <li key={b.label} className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-accent-electric-soft grid place-items-center shrink-0">
                      <b.icon className="h-5 w-5 text-accent-electric" />
                    </div>
                    <span className="text-[13.5px] text-foreground/85">{b.label}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 pt-3 border-t border-border text-center">
                <p className="text-[13px] font-bold text-accent-electric">Tu seguridad, nuestro compromiso.</p>
                <p className="text-[12px] text-accent-electric/80">Estamos contigo en cada kilómetro.</p>
              </div>
            </div>

            {/* Email confirmation */}
            <div className="rounded-xl bg-accent-electric-soft border border-accent-electric/20 px-3 py-3 flex items-center gap-3 mb-5">
              <Mail className="h-5 w-5 text-accent-electric shrink-0" />
              <div className="text-[12px] text-foreground/85">
                Hemos enviado tu póliza a <span className="font-semibold">{policy.holder_email}</span>.
                Revisa tu bandeja de entrada y carpeta de spam.
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button onClick={downloadPolicy} variant="outline" className="gap-1.5">
                <Download className="h-4 w-4" /> Descargar
              </Button>
              <Button onClick={() => nav("/")} className="gap-1.5 bg-accent-electric hover:bg-accent-electric/90 text-accent-electric-foreground">
                <Home className="h-4 w-4" /> Ir al inicio
              </Button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-center px-4 py-2.5">
      <span className="text-[12.5px] text-muted-foreground">{label}</span>
      <span className="text-[13.5px] font-medium text-right max-w-[60%] truncate">{value}</span>
    </div>
  );
}

function EmptyState({ onCotizar }: { onCotizar: () => void }) {
  return (
    <div className="text-center py-10">
      <div className="inline-flex h-14 w-14 rounded-full bg-accent-electric-soft items-center justify-center mb-3">
        <ShieldCheck className="h-7 w-7 text-accent-electric" />
      </div>
      <h2 className="text-[18px] font-bold mb-1">Aún no tienes una póliza</h2>
      <p className="text-[13px] text-muted-foreground mb-4">Cotiza tu plan LIBRA en menos de 2 minutos.</p>
      <Button onClick={onCotizar} className="bg-accent-electric hover:bg-accent-electric/90 text-accent-electric-foreground">
        Cotizar mi plan
      </Button>
    </div>
  );
}
