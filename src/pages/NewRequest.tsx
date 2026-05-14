import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { SERVICES, ServiceType, quote, serviceKeyFor } from "@/lib/services";
import { toast } from "sonner";
import { Loader2, MapPin, AlertTriangle, Crosshair, Star } from "lucide-react";
import { markSosSent, getSosRemainingMs } from "@/lib/sos-cooldown";
import { MapSearch } from "@/components/MapSearch";
import { reverseGeocode, MAPBOX_TOKEN } from "@/lib/mapbox";
import { saveRecentLocation, toggleFavoriteLocation, isFavoriteLocation } from "@/lib/recent-locations";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { ServicePaymentCheckout } from "@/components/ServicePaymentCheckout";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";


export default function NewRequest() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const initial = (params.get("type") as ServiceType) || "librador";
  const isSOS = params.get("priority") === "sos";
  const [serviceType, setServiceType] = useState<ServiceType>(initial);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [address, setAddress] = useState("");
  const [destination, setDestination] = useState("");
  const [distanceKm, setDistanceKm] = useState(5);
  const [notes, setNotes] = useState(isSOS ? "🚨 SOS — Necesito asistencia inmediata. Por favor, contacten al número registrado." : "");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "mutualidad">("card");
  const [certificates, setCertificates] = useState<any[]>([]);
  const [certificateId, setCertificateId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [checkout, setCheckout] = useState<{ requestId: string; serviceKey: string; amountCents: number } | null>(null);
  const [cooldownMs, setCooldownMs] = useState(() => getSosRemainingMs());
  const [locating, setLocating] = useState(true);
  const [addressFromGPS, setAddressFromGPS] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Immutable snapshot of what the user is confirming. Frozen on open, used for both
  // the modal UI and the insert payload to prevent any drift mid-submit.
  type DispatchSnapshot = {
    serviceType: ServiceType;
    coords: { lat: number; lng: number };
    address: string;
    destination: string;
    distanceKm: number;
    notes: string;
    paymentMethod: "card" | "mutualidad";
    certificateId: string;
    price: number;
    isCovered: boolean;
  };
  const [snapshot, setSnapshot] = useState<DispatchSnapshot | null>(null);
  const [, setFavTick] = useState(0);

  // Live cooldown countdown
  useEffect(() => {
    if (cooldownMs <= 0) return;
    const id = window.setInterval(() => {
      const r = getSosRemainingMs();
      setCooldownMs(r);
      if (r <= 0) window.clearInterval(id);
    }, 500);
    return () => window.clearInterval(id);
  }, [cooldownMs > 0]);

  function detectLocation() {
    setLocating(true);
    navigator.geolocation?.getCurrentPosition(
      async (p) => {
        const c = { lat: p.coords.latitude, lng: p.coords.longitude };
        setCoords(c);
        const place = await reverseGeocode(c.lat, c.lng);
        if (place) {
          setAddress(place);
          setAddressFromGPS(true);
        }
        setLocating(false);
      },
      () => {
        setCoords({ lat: 19.4326, lng: -99.1332 });
        setLocating(false);
        toast.error("No pudimos obtener tu ubicación. Búscala manualmente.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  useEffect(() => {
    detectLocation();
    if (user) {
      supabase.from("certificates").select("*, mutualidades(name)").eq("user_id", user.id).eq("status", "active")
        .then(({ data }) => setCertificates(data ?? []));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  function handleLocationSelect(r: { id?: string; primary: string; secondary: string; lat: number; lng: number }) {
    setCoords({ lat: r.lat, lng: r.lng });
    setAddress(r.secondary ? `${r.primary}, ${r.secondary}` : r.primary);
    setAddressFromGPS(false);
    saveRecentLocation({
      id: r.id ?? `${r.lat.toFixed(5)},${r.lng.toFixed(5)}`,
      primary: r.primary,
      secondary: r.secondary,
      lat: r.lat,
      lng: r.lng,
    });
  }

  const price = quote(serviceType, distanceKm);
  const isCovered = paymentMethod === "mutualidad" && certificateId;

  async function submit(snap: DispatchSnapshot) {
    if (isSOS && cooldownMs > 0) return toast.error(`Espera ${Math.ceil(cooldownMs / 1000)}s antes de enviar otra emergencia`);
    // Sanity check: confirm the snapshot still matches what the user saw in the modal.
    if (
      !coords ||
      Math.abs(coords.lat - snap.coords.lat) > 1e-6 ||
      Math.abs(coords.lng - snap.coords.lng) > 1e-6
    ) {
      // Coords drifted between open and confirm — abort and ask user to re-confirm.
      // (Should never happen because the modal renders from the snapshot.)
      return toast.error("La ubicación cambió. Vuelve a confirmar.");
    }
    setSubmitting(true);
    try {
      const { data, error } = await supabase.from("service_requests").insert({
        client_id: user!.id,
        service_type: snap.serviceType,
        origin_lat: snap.coords.lat,
        origin_lng: snap.coords.lng,
        origin_address: snap.address || `${snap.coords.lat.toFixed(4)}, ${snap.coords.lng.toFixed(4)}`,
        destination_address: snap.destination || null,
        estimated_distance_km: snap.distanceKm,
        quoted_price: snap.isCovered ? 0 : snap.price,
        payment_method: snap.paymentMethod,
        certificate_id: snap.certificateId || null,
        notes: snap.notes || null,
        status: "pending",
      }).select().single();
      if (error) throw error;
      if (isSOS) markSosSent();
      toast.success(isSOS ? "🚨 SOS enviado. Buscando librador..." : "Emergencia enviada. Buscando proveedor...");

      // If chargeable service paid by card and not covered, open the embedded checkout for stage 1.
      const sk = serviceKeyFor(snap.serviceType);
      if (sk && snap.paymentMethod === "card" && !snap.isCovered) {
        setCheckout({ requestId: data.id, serviceKey: sk, amountCents: Math.round(snap.price * 100) });
      } else {
        nav(`/request/${data.id}`);
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  const sosBlocked = isSOS && cooldownMs > 0;

  return (
    <div className="min-h-screen bg-background">
      <AppHeader back title={isSOS ? "Emergencia SOS" : "Nueva solicitud"} />
      <main className="container max-w-2xl py-6 space-y-4">
        {isSOS && (
          <div className="flex items-start gap-3 rounded-2xl border border-emergency/30 bg-emergency/10 p-4">
            <div className="h-10 w-10 rounded-full bg-emergency text-emergency-foreground grid place-items-center shrink-0">
              <AlertTriangle className="h-5 w-5" strokeWidth={2.4} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-emergency">Modo SOS activado</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Hemos prellenado tu solicitud con prioridad máxima. Confirma para despachar al librador más cercano.
              </p>
              <div className="mt-2 rounded-lg bg-card/60 border border-border/40 px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Enviaremos al librador a</p>
                <p className="text-sm font-medium text-foreground truncate">
                  {locating ? "Obteniendo tu ubicación…" : address || "Sin dirección detectada"}
                </p>
              </div>
              {cooldownMs > 0 && (
                <p className="text-xs font-medium text-emergency mt-1.5 tabular-nums">
                  Cooldown activo: {Math.ceil(cooldownMs / 1000)}s
                </p>
              )}
            </div>
          </div>
        )}

        <h1 className="text-2xl font-bold">{isSOS ? "Confirmar emergencia" : "Nueva solicitud de emergencia"}</h1>

        <Card className="p-4 space-y-4">
          <div>
            <Label>Tipo de servicio</Label>
            <Select value={serviceType} onValueChange={(v) => setServiceType(v as ServiceType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {SERVICES.map((s) => <SelectItem key={s.type} value={s.type}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="flex items-center gap-2"><MapPin className="h-4 w-4 text-emergency" />Tu ubicación</Label>
            <div className="flex items-stretch gap-2">
              <div className="flex-1 min-w-0">
                <MapSearch
                  proximity={coords}
                  initialValue={address}
                  placeholder={locating ? "Obteniendo GPS…" : "Confirma o ajusta tu ubicación"}
                  onSelect={handleLocationSelect}
                />
              </div>
              <button
                type="button"
                onClick={detectLocation}
                aria-label="Usar mi ubicación actual"
                disabled={locating}
                className="h-11 w-11 rounded-full bg-card border border-border shadow-sm grid place-items-center hover:bg-muted/60 active:scale-95 transition-smooth disabled:opacity-50"
              >
                {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crosshair className="h-4 w-4" />}
              </button>
            </div>
            {address && addressFromGPS && (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5 pl-1">
                <MapPin className="h-3 w-3 text-success" /> Detectada por GPS · toca para cambiar
              </p>
            )}
          </div>

          {(serviceType === "grua" || serviceType === "taller") && (
            <>
              <div>
                <Label>Destino del traslado</Label>
                <Input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Ej. Taller Hermanos López" />
              </div>
              <div>
                <Label>Distancia estimada (km): {distanceKm}</Label>
                <input type="range" min={1} max={100} value={distanceKm} onChange={(e) => setDistanceKm(+e.target.value)} className="w-full" />
              </div>
            </>
          )}

          <div>
            <Label>Notas (opcional)</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} placeholder="Describe tu situación..." />
          </div>
        </Card>

        <Card className="p-4 space-y-4">
          <h3 className="font-semibold">Pago</h3>
          <RadioGroup value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as any)}>
            <div className="flex items-center gap-2"><RadioGroupItem value="card" id="card" /><Label htmlFor="card">Tarjeta (prepago)</Label></div>
            {certificates.length > 0 && (
              <div className="flex items-center gap-2"><RadioGroupItem value="mutualidad" id="mut" /><Label htmlFor="mut">Cobertura mutualidad</Label></div>
            )}
          </RadioGroup>

          {paymentMethod === "mutualidad" && (
            <Select value={certificateId} onValueChange={setCertificateId}>
              <SelectTrigger><SelectValue placeholder="Elige tu cobertura activa" /></SelectTrigger>
              <SelectContent>
                {certificates.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.mutualidades.name} — {c.certificate_number}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <div className="flex items-baseline justify-between border-t pt-3">
            <span className="text-sm text-muted-foreground">Cotización</span>
            <span className="text-2xl font-bold">{isCovered ? "Cubierto" : `$${price} MXN`}</span>
          </div>
        </Card>

        <Button
          size="lg"
          className="w-full bg-gradient-emergency hover:opacity-90 text-emergency-foreground"
          onClick={() => {
            if (!coords) return toast.error("Esperando ubicación...");
            if (paymentMethod === "mutualidad" && !certificateId) return toast.error("Selecciona tu cobertura");
            // Freeze a deep-copied snapshot of the user's choices.
            setSnapshot(Object.freeze({
              serviceType,
              coords: { lat: coords.lat, lng: coords.lng },
              address,
              destination,
              distanceKm,
              notes,
              paymentMethod,
              certificateId,
              price,
              isCovered: !!isCovered,
            }) as DispatchSnapshot);
            setConfirmOpen(true);
          }}
          disabled={submitting || !coords || sosBlocked || (isSOS && locating)}
        >
          {(submitting || (isSOS && locating)) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {sosBlocked ? `Espera ${Math.ceil(cooldownMs / 1000)}s` : isSOS && locating ? "Obteniendo tu ubicación…" : isSOS ? "Revisar y despachar SOS" : "Revisar y confirmar"}
        </Button>

        <Dialog
          open={confirmOpen && !!snapshot}
          onOpenChange={(o) => {
            // Block closing while submitting so the snapshot stays alive until done.
            if (submitting) return;
            setConfirmOpen(o);
            if (!o) setSnapshot(null);
          }}
        >
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {isSOS && <AlertTriangle className="h-5 w-5 text-emergency" />}
                {isSOS ? "Confirmar despacho SOS" : "Confirmar solicitud"}
              </DialogTitle>
              <DialogDescription>
                Revisa los datos antes de enviar. Esta acción notifica al proveedor de inmediato.
              </DialogDescription>
            </DialogHeader>
            {snapshot && (() => {
              const snap = snapshot;
              const favId = `${snap.coords.lat.toFixed(5)},${snap.coords.lng.toFixed(5)}`;
              const isFav = isFavoriteLocation({ id: favId, lat: snap.coords.lat, lng: snap.coords.lng });
              // Marker and center share the exact same lng/lat from the snapshot.
              const lng = snap.coords.lng;
              const lat = snap.coords.lat;
              const mapUrl = `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/pin-l-marker+ef4444(${lng},${lat})/${lng},${lat},15,0/640x280@2x?access_token=${MAPBOX_TOKEN}`;
              return (
                <>
                  <div className="space-y-3 py-2">
                    <div className="rounded-xl border border-border/60 bg-muted/30 p-3">
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Servicio</p>
                      <p className="text-sm font-semibold text-foreground">
                        {SERVICES.find((s) => s.type === snap.serviceType)?.label ?? snap.serviceType}
                      </p>
                    </div>
                    <div className="rounded-xl border border-border/60 bg-muted/30 overflow-hidden">
                      <div className="relative w-full h-36 bg-muted">
                        <img
                          src={mapUrl}
                          alt={`Ubicación ${lat.toFixed(5)}, ${lng.toFixed(5)}`}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      </div>
                      <div className="p-3 flex items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1">
                            <MapPin className="h-3 w-3" /> Ubicación seleccionada
                          </p>
                          <p className="text-sm font-medium text-foreground">{snap.address || "Sin dirección"}</p>
                          <p className="text-[10px] text-muted-foreground tabular-nums mt-0.5">
                            {lat.toFixed(5)}, {lng.toFixed(5)}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={isFav ? "Quitar de favoritos" : "Guardar como favorito"}
                          title={isFav ? "Quitar de favoritos" : "Guardar como favorito"}
                          disabled={submitting}
                          onClick={() => {
                            toggleFavoriteLocation({ id: favId, primary: snap.address || favId, secondary: "", lat, lng });
                            setFavTick((t) => t + 1);
                          }}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-full border border-border/60 hover:bg-muted/60 active:scale-95 transition-smooth disabled:opacity-50"
                        >
                          <Star className={`h-3.5 w-3.5 ${isFav ? "text-amber-500 fill-amber-500" : "text-muted-foreground"}`} />
                          <span className="text-[11px] font-medium">{isFav ? "Quitar" : "Favorito"}</span>
                        </button>
                      </div>
                    </div>
                    {snap.destination && (
                      <div className="rounded-xl border border-border/60 bg-muted/30 p-3">
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Destino</p>
                        <p className="text-sm font-medium text-foreground">{snap.destination}</p>
                      </div>
                    )}
                    <div className="flex items-baseline justify-between rounded-xl border border-border/60 bg-card p-3">
                      <span className="text-sm text-muted-foreground">Precio estimado</span>
                      <span className="text-xl font-bold">{snap.isCovered ? "Cubierto" : `$${snap.price} MXN`}</span>
                    </div>
                  </div>
                  <DialogFooter className="gap-2 sm:gap-2">
                    <Button variant="outline" onClick={() => { setConfirmOpen(false); setSnapshot(null); }} disabled={submitting}>
                      Cancelar
                    </Button>
                    <Button
                      className={isSOS ? "bg-gradient-emergency text-emergency-foreground hover:opacity-90" : ""}
                      onClick={async () => {
                        await submit(snap);
                        setConfirmOpen(false);
                        setSnapshot(null);
                      }}
                      disabled={submitting}
                    >
                      {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      {isSOS ? "Despachar ahora" : "Confirmar"}
                    </Button>
                  </DialogFooter>
                </>
              );
            })()}
          </DialogContent>
        </Dialog>
      </main>

      <Dialog
        open={!!checkout}
        onOpenChange={(o) => {
          if (!o && checkout) {
            const id = checkout.requestId;
            setCheckout(null);
            nav(`/request/${id}`);
          }
        }}
      >
        <DialogContent className="max-w-lg p-0 overflow-hidden">
          <DialogHeader className="px-4 pt-4">
            <DialogTitle>Confirma el pago de tu servicio</DialogTitle>
          </DialogHeader>
          <PaymentTestModeBanner />
          <div className="max-h-[80vh] overflow-y-auto">
            {checkout && (
              <ServicePaymentCheckout
                serviceKey={checkout.serviceKey}
                requestId={checkout.requestId}
                overrideAmountCents={checkout.amountCents}
                returnUrl={`${window.location.origin}/checkout/return?request_id=${checkout.requestId}&session_id={CHECKOUT_SESSION_ID}`}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
