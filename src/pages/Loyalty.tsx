import { Award, Star, Battery, Percent, Truck, Crown, Loader2 } from "lucide-react";
import { InfoPage } from "@/components/InfoPage";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { useLoyalty, nextTierInfo, type LoyaltyReward, type LoyaltyTransaction } from "@/hooks/useLoyalty";

const tiers = [
  {
    key: "bronce",
    name: "Bronce",
    range: "0 - 499 pts",
    icon: "B",
    color: "from-amber-700 to-amber-900",
    benefits: ["Sin descuento", "Prioridad estándar", "1 punto por cada $10 MXN"],
  },
  {
    key: "plata",
    name: "Plata",
    range: "500 - 1499 pts",
    icon: "S",
    color: "from-slate-400 to-slate-600",
    benefits: [
      "10% de descuento en servicios",
      "Prioridad media",
      "1.5 puntos por cada $10 MXN",
      "Acceso a promociones exclusivas",
    ],
  },
  {
    key: "oro",
    name: "Oro",
    range: "1500+ pts",
    icon: "G",
    color: "from-yellow-400 to-yellow-600",
    benefits: [
      "15% de descuento en servicios",
      "Prioridad alta",
      "2 puntos por cada $10 MXN",
      "1 servicio gratuito al mes",
      "Soporte 24/7 preferencial",
    ],
  },
] as const;

const rewardIconMap: Record<string, typeof Battery> = {
  battery: Battery,
  percent: Percent,
  truck: Truck,
};

function txIcon(t: LoyaltyTransaction) {
  if (t.kind === "redeemed") return Crown;
  if (t.source === "grua") return Truck;
  return Star;
}

export default function Loyalty() {
  const { account, transactions, rewards, redeem } = useLoyalty();

  const acc = account.data;
  const balance = acc?.points_balance ?? 0;
  const lifetime = acc?.lifetime_points ?? 0;
  const userTier = acc?.tier ?? "bronce";
  const tierInfo = nextTierInfo(lifetime);

  const handleRedeem = (r: LoyaltyReward) => {
    if (balance < r.cost_points) {
      toast.error("Puntos insuficientes para esta recompensa");
      return;
    }
    redeem.mutate(r.id, {
      onSuccess: () => toast.success(`Canjeaste: ${r.title}`),
      onError: (e: any) => toast.error(e?.message ?? "No se pudo canjear"),
    });
  };

  return (
    <InfoPage title="Programa de Lealtad" subtitle="Gana puntos y obtén recompensas" icon={Award}>
      {/* Points hero */}
      <section className="bg-gradient-emergency text-emergency-foreground rounded-2xl p-5 shadow-emergency relative overflow-hidden">
        <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
        <p className="text-[11px] uppercase tracking-wider opacity-90 font-semibold">Tienes</p>
        {account.isLoading ? (
          <Skeleton className="h-10 w-32 mt-1 bg-white/20" />
        ) : (
          <p className="text-4xl font-bold mt-1">
            {balance.toLocaleString()}{" "}
            <span className="text-base font-medium opacity-90">puntos</span>
          </p>
        )}
        <div className="mt-4 h-2 rounded-full bg-white/20 overflow-hidden">
          <div
            className="h-full bg-white rounded-full transition-all"
            style={{ width: `${Math.min(100, Math.round(tierInfo.progress * 100))}%` }}
          />
        </div>
        <p className="text-xs opacity-95 mt-2">
          {tierInfo.next
            ? `Faltan ${tierInfo.needed.toLocaleString()} puntos para ${tierInfo.next}`
            : "¡Has alcanzado el nivel máximo!"}
        </p>
      </section>

      {/* Tiers */}
      <section className="space-y-3">
        <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-1">
          Niveles de membresía
        </p>
        {tiers.map((t) => (
          <div key={t.name} className="bg-card rounded-2xl border border-border/40 shadow-card overflow-hidden">
            <div className="flex items-center gap-3 p-4 border-b border-border/40">
              <div className={`h-10 w-10 rounded-xl bg-gradient-to-br ${t.color} text-white grid place-items-center font-bold`}>
                {t.icon}
              </div>
              <div className="flex-1">
                <p className="font-bold">{t.name}</p>
                <p className="text-xs text-muted-foreground">{t.range}</p>
              </div>
              {t.key === userTier && (
                <span className="text-[11px] px-2.5 py-1 rounded-full bg-warning-soft text-warning font-semibold">
                  Nivel actual
                </span>
              )}
            </div>
            <ul className="p-4 space-y-1.5 text-sm text-muted-foreground">
              {t.benefits.map((b) => (
                <li key={b} className="flex items-start gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary mt-1.5 shrink-0" /> {b}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {/* Rewards */}
      <section className="space-y-2">
        <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-1">
          Canjear puntos
        </p>
        <div className="space-y-3">
          {rewards.isLoading
            ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)
            : (rewards.data ?? []).map((r) => {
                const Icon = rewardIconMap[r.icon ?? ""] ?? Award;
                const insufficient = balance < r.cost_points;
                const isPending = redeem.isPending && redeem.variables === r.id;
                return (
                  <div
                    key={r.id}
                    className="bg-card rounded-2xl border border-border/40 shadow-card p-4 flex items-center gap-3"
                  >
                    <div className="h-11 w-11 rounded-xl bg-emergency-soft text-emergency grid place-items-center shrink-0">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{r.title}</p>
                      <p className="text-xs text-muted-foreground truncate">{r.description}</p>
                      <p className="text-[11px] text-emergency font-semibold mt-0.5">
                        {r.cost_points.toLocaleString()} pts
                      </p>
                    </div>
                    <Button
                      size="sm"
                      className="rounded-full bg-emergency hover:bg-emergency/90"
                      disabled={insufficient || isPending}
                      onClick={() => handleRedeem(r)}
                    >
                      {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Canjear"}
                    </Button>
                  </div>
                );
              })}
          {!rewards.isLoading && (rewards.data ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-6">
              No hay recompensas disponibles por ahora.
            </p>
          )}
        </div>
      </section>

      {/* Activity */}
      <section className="space-y-2">
        <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-1">
          Actividad reciente
        </p>
        <div className="bg-card rounded-2xl border border-border/40 shadow-card divide-y divide-border/40">
          {transactions.isLoading ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10" />)}
            </div>
          ) : (transactions.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              Aún no tienes actividad. ¡Contrata un servicio para empezar a ganar puntos!
            </p>
          ) : (
            transactions.data!.map((a) => {
              const Icon = txIcon(a);
              const positive = a.delta >= 0;
              return (
                <div key={a.id} className="flex items-center gap-3 p-4">
                  <div className="h-9 w-9 rounded-xl bg-primary-soft text-primary grid place-items-center">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">
                      {a.description ?? (a.kind === "earned" ? "Puntos ganados" : "Movimiento")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(a.created_at).toLocaleDateString("es-MX", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <span className={`text-sm font-bold ${positive ? "text-success" : "text-destructive"}`}>
                    {positive ? "+" : ""}
                    {a.delta}{" "}
                    <span className="text-[10px] text-muted-foreground font-normal">puntos</span>
                  </span>
                </div>
              );
            })
          )}
        </div>
      </section>

      <section className="bg-primary-soft rounded-2xl p-5 border border-primary/10">
        <p className="font-semibold text-primary mb-2">¿Cómo ganar puntos?</p>
        <ul className="space-y-1.5 text-sm text-muted-foreground">
          <li>• Contrata servicios y gana puntos automáticamente</li>
          <li>• Refiere a amigos y obtén puntos especiales</li>
          <li>
            • Aprovecha <strong className="text-foreground">promociones</strong> y eventos para
            ganar muchos más puntos
          </li>
        </ul>
      </section>
    </InfoPage>
  );
}
