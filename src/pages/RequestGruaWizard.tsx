import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, MapPin, Truck, Car, Clock, Loader2, ShieldCheck, ChevronDown, LocateFixed } from "lucide-react";
import { reverseGeocode } from "@/lib/mapbox";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageMeta } from "@/components/PageMeta";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ServicePaymentCheckout } from "@/components/ServicePaymentCheckout";
import { OriginPickerMap } from "@/components/OriginPickerMap";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { quote } from "@/lib/services";

type TruckKind = "plataforma" | "arrastre";
type VehicleKind = "auto_chico" | "auto" | "camioneta";
type ServiceKind = "accidente_leve" | "accidente_grave" | "averia";
type Schedule = "diurno" | "nocturno";

const FACTOR_TRUCK: Record<TruckKind, number> = { plataforma: 1.15, arrastre: 1.0 };
const FACTOR_VEHICLE: Record<VehicleKind, number> = { auto_chico: 0.95, auto: 1.0, camioneta: 1.25 };
const FACTOR_SERVICE: Record<ServiceKind, number> = { averia: 1.0, accidente_leve: 1.2, accidente_grave: 1.4 };
const FACTOR_SCHEDULE: Record<Schedule, number> = { diurno: 1.0, nocturno: 1.2 };

export default function RequestGruaWizard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [origin, setOrigin] = useState("");
  const [originCoords, setOriginCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [destination, setDestination] = useState("");
  const [truck, setTruck] = useState<TruckKind>("plataforma");
  const [vehicle, setVehicle] = useState<VehicleKind>("auto");
  const [service, setService] = useState<ServiceKind>("accidente_leve");
  // Auto-detección de horario (22:00–06:00 = nocturno) con override manual
  const [schedule, setSchedule] = useState<Schedule>(() => {
    const h = new Date().getHours();
    return h >= 22 || h < 6 ? "nocturno" : "diurno";
  });
  const [scheduleAuto, setScheduleAuto] = useState(true);
  const [model, setModel] = useState("");
  const [distanceKm, setDistanceKm] = useState(12);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutId, setCheckoutId] = useState<string | null>(null);
  const [showBreakdown, setShowBreakdown] = useState(true);

  // Auto-localización al montar
  useEffect(() => {
    detectLocation(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-evaluar horario cada minuto si está en modo automático
  useEffect(() => {
    if (!scheduleAuto) return;
    const id = setInterval(() => {
      const h = new Date().getHours();
      setSchedule(h >= 22 || h < 6 ? "nocturno" : "diurno");
    }, 60_000);
    return () => clearInterval(id);
  }, [scheduleAuto]);

  function detectLocation(silent = false) {
    if (!("geolocation" in navigator)) {
      if (!silent) toast.error("Geolocalización no disponible");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        setOriginCoords({ lat, lng });
        const addr = await reverseGeocode(lat, lng);
        setOrigin(addr ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}`);
        setLocating(false);
        if (!silent) toast.success("Ubicación detectada");
      },
      () => {
        setLocating(false);
        if (!silent) toast.error("No se pudo obtener tu ubicación");
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  }

  const breakdown = useMemo(() => {
    const base = 900;
    const dist = Math.round(distanceKm * 25);
    const truckExtra = Math.round(base * (FACTOR_TRUCK[truck] - 1));
    const svcExtra = Math.round(base * (FACTOR_SERVICE[service] - 1));
    const schedExtra = Math.round(base * (FACTOR_SCHEDULE[schedule] - 1));
    const vehExtra = Math.round(base * (FACTOR_VEHICLE[vehicle] - 1));
    const total = base + dist + truckExtra + svcExtra + schedExtra + vehExtra;
    return { base, dist, truckExtra, svcExtra, schedExtra, vehExtra, total };
  }, [distanceKm, truck, service, schedule, vehicle]);

  async function submit() {
    if (!user) return toast.error("Inicia sesión");
    if (!origin || !destination) return toast.error("Completa origen y destino");
    if (!acceptedTerms) return toast.error("Acepta los términos");
    setSubmitting(true);
    try {
      const { data, error } = await supabase.from("service_requests").insert({
        client_id: user.id,
        service_type: "grua",
        origin_lat: originCoords?.lat ?? 0,
        origin_lng: originCoords?.lng ?? 0,
        origin_address: origin,
        destination_address: destination,
        estimated_distance_km: distanceKm,
        quoted_price: breakdown.total,
        payment_method: "card",
        notes: `Tipo grúa: ${truck} · Vehículo: ${vehicle} · Servicio: ${service} · Horario: ${schedule}${model ? ` · Modelo: ${model}` : ""}`,
        status: "pending",
      }).select().single();
      if (error) throw error;
      setCheckoutId(data.id);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageMeta title="Solicitar Grúa · Libra" description="Solicita asistencia de grúa" />
      <PaymentTestModeBanner />
      <div className="min-h-screen bg-background flex flex-col pb-32">
        <header className="bg-primary text-primary-foreground px-5 py-3 flex items-center gap-2 sticky top-0 z-10">
          <button onClick={() => nav(-1)} aria-label="Volver" className="p-1 rounded hover:bg-white/10">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-base font-semibold flex-1">Solicitar grúa</h1>
          <button className="text-xs px-3 py-1 rounded-full bg-white/15 flex items-center gap-1">
            <ShieldCheck className="h-3 w-3" />Ayuda
          </button>
        </header>

        <main className="flex-1 px-4 py-4 space-y-3">
          {/* Origen / destino */}
          <Card className="p-4 space-y-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs uppercase text-svc-towing flex items-center gap-1"><MapPin className="h-3 w-3" />Origen</Label>
                <button
                  type="button"
                  onClick={() => detectLocation(false)}
                  disabled={locating}
                  className="text-[11px] text-primary flex items-center gap-1 hover:underline disabled:opacity-50"
                >
                  {locating ? <Loader2 className="h-3 w-3 animate-spin" /> : <LocateFixed className="h-3 w-3" />}
                  {locating ? "Detectando…" : "Usar mi ubicación"}
                </button>
              </div>
              <Input value={origin} onChange={(e) => { setOrigin(e.target.value); setOriginCoords(null); }} placeholder="Detectando tu ubicación…" />
              {originCoords && (
                <>
                  <OriginPickerMap
                    lat={originCoords.lat}
                    lng={originCoords.lng}
                    onChange={async ({ lat, lng }) => {
                      setOriginCoords({ lat, lng });
                      const addr = await reverseGeocode(lat, lng);
                      setOrigin(addr ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}`);
                    }}
                  />
                  <p className="text-[10px] text-muted-foreground">📍 Arrastra el pin o toca el mapa para ajustar el punto exacto</p>
                </>
              )}
            </div>
            <div className="space-y-1">
              <Label className="text-xs uppercase text-success flex items-center gap-1"><MapPin className="h-3 w-3" />Destino</Label>
              <Input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Ingresa el destino" />
            </div>
          </Card>

          {/* Selectors grid */}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tipo de vehículo">
              <Select value={vehicle} onValueChange={(v) => setVehicle(v as VehicleKind)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto_chico">Auto chico</SelectItem>
                  <SelectItem value="auto">Auto</SelectItem>
                  <SelectItem value="camioneta">Camioneta</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Tipo de grúa">
              <Select value={truck} onValueChange={(v) => setTruck(v as TruckKind)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="plataforma">Plataforma</SelectItem>
                  <SelectItem value="arrastre">Arrastre</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Tipo de servicio">
              <Select value={service} onValueChange={(v) => setService(v as ServiceKind)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="averia">Avería</SelectItem>
                  <SelectItem value="accidente_leve">Accidente leve</SelectItem>
                  <SelectItem value="accidente_grave">Accidente grave</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label={`Horario ${scheduleAuto ? "(automático)" : "(manual)"}`}>
              <Select
                value={schedule}
                onValueChange={(v) => { setSchedule(v as Schedule); setScheduleAuto(false); }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="diurno">Diurno (06:00 – 22:00)</SelectItem>
                  <SelectItem value="nocturno">Nocturno (22:00 – 06:00)</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>

          <Card className="p-4 grid grid-cols-3 gap-3 text-center">
            <Stat icon={<MapPin className="h-4 w-4" />} label="Distancia" value={`${distanceKm} km`} />
            <Stat icon={<Clock className="h-4 w-4" />} label="Tiempo" value="15 min" />
            <Stat icon={<Truck className="h-4 w-4" />} label="Demanda" value="Alta" highlight />
          </Card>

          {/* Pricing */}
          <Card className="p-5 bg-primary text-primary-foreground space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs uppercase opacity-80">Total estimado</p>
                <p className="text-3xl font-extrabold tabular-nums">${breakdown.total.toLocaleString()} <span className="text-sm font-medium opacity-80">MXN</span></p>
                <p className="text-[11px] opacity-75 mt-1">Precio final, sin cargos ocultos</p>
              </div>
              <Truck className="h-14 w-14 opacity-90" />
            </div>
            <div className="grid grid-cols-3 gap-2 text-[10px] text-center border-t border-white/15 pt-3">
              <div className="space-y-1"><div className="h-7 w-7 mx-auto rounded-full bg-white/15 grid place-items-center"><Truck className="h-3.5 w-3.5" /></div><p className="opacity-90">Traslado de {distanceKm} km</p></div>
              <div className="space-y-1"><div className="h-7 w-7 mx-auto rounded-full bg-white/15 grid place-items-center">🛡️</div><p className="opacity-90">Servicio en {truck === "plataforma" ? "plataforma" : "arrastre"}</p></div>
              <div className="space-y-1"><div className="h-7 w-7 mx-auto rounded-full bg-white/15 grid place-items-center">⏰</div><p className="opacity-90">Atención por {service.replace("_", " ")}</p></div>
            </div>
            <button
              onClick={() => setShowBreakdown((v) => !v)}
              className="text-xs flex items-center gap-1 opacity-90 hover:opacity-100"
            >
              {showBreakdown ? "Ocultar" : "Ver"} desglose <ChevronDown className={`h-3 w-3 transition-transform ${showBreakdown ? "rotate-180" : ""}`} />
            </button>
            {showBreakdown && (
              <div className="text-xs space-y-1 border-t border-white/15 pt-3">
                <RowLine label="Tarifa base" value={breakdown.base} />
                <RowLine label={`Distancia (${distanceKm} km)`} value={breakdown.dist} />
                {breakdown.truckExtra !== 0 && <RowLine label="Tipo de grúa" value={breakdown.truckExtra} />}
                {breakdown.svcExtra !== 0 && <RowLine label="Tipo de servicio" value={breakdown.svcExtra} />}
                {breakdown.schedExtra !== 0 && <RowLine label="Horario nocturno" value={breakdown.schedExtra} />}
                {breakdown.vehExtra !== 0 && <RowLine label="Tipo de vehículo" value={breakdown.vehExtra} />}
                <div className="flex justify-between font-bold pt-2 border-t border-white/15">
                  <span>Total</span><span className="tabular-nums">${breakdown.total.toLocaleString()} MXN</span>
                </div>
              </div>
            )}
          </Card>

          <Field label="Marca y modelo del vehículo (opcional)">
            <Input value={model} onChange={(e) => setModel(e.target.value)} placeholder="Ej. Nissan Versa 2020" />
          </Field>

          {/* Operador asignado */}
          <Card className="p-3 flex items-center gap-3">
            <div className="h-12 w-12 rounded-full bg-primary/10 grid place-items-center text-primary font-bold">JP</div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1">
                <p className="text-sm font-semibold truncate">Juan Pérez</p>
                <span className="text-xs text-warning">★ 4.8</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-success/10 text-success font-medium ml-1">✓ Verificado</span>
              </div>
              <p className="text-[11px] text-muted-foreground truncate">Grúa {truck === "plataforma" ? "Plataforma" : "Arrastre"} · Unidad G-23</p>
              <p className="text-[11px] text-muted-foreground">Llegada estimada 15 min</p>
            </div>
          </Card>

          <label className="flex items-start gap-2 text-xs text-muted-foreground px-1">
            <Checkbox checked={acceptedTerms} onCheckedChange={(v) => setAcceptedTerms(!!v)} />
            <span>Acepto los términos del servicio y la tarifa estimada</span>
          </label>
        </main>

        <footer className="fixed bottom-0 left-0 right-0 bg-background border-t px-4 py-3 z-20">
          <Button
            size="lg"
            className="w-full bg-success hover:bg-success/90 text-success-foreground font-semibold"
            disabled={submitting || !origin || !destination || !acceptedTerms}
            onClick={submit}
          >
            {submitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Truck className="h-4 w-4 mr-2" />}
            SOLICITAR GRÚA
          </Button>
        </footer>
      </div>

      <Dialog open={!!checkoutId} onOpenChange={(o) => !o && setCheckoutId(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Confirma el pago</DialogTitle></DialogHeader>
          {checkoutId && (
            <ServicePaymentCheckout
              serviceKey="grua_basica"
              requestId={checkoutId}
              overrideAmountCents={breakdown.total * 100}
              returnUrl={`${window.location.origin}/pago/exitoso/${checkoutId}`}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function Stat({ icon, label, value, highlight }: { icon: React.ReactNode; label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className={`h-8 w-8 rounded-full grid place-items-center ${highlight ? "bg-success/10 text-success" : "bg-primary/10 text-primary"}`}>{icon}</div>
      <p className="text-[10px] uppercase text-muted-foreground">{label}</p>
      <p className="text-sm font-semibold">{value}</p>
    </div>
  );
}

function RowLine({ label, value }: { label: string; value: number }) {
  const sign = value >= 0 ? "+" : "−";
  return (
    <div className="flex justify-between">
      <span className="opacity-90">{label}</span>
      <span className="tabular-nums">{sign} ${Math.abs(value).toLocaleString()}</span>
    </div>
  );
}
