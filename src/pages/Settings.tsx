import { useState } from "react";
import { Settings as SettingsIcon, Bell, Volume2, MapPin, Moon, Globe, ChevronRight } from "lucide-react";
import { InfoPage } from "@/components/InfoPage";
import { Switch } from "@/components/ui/switch";
import { useTheme } from "@/contexts/ThemeContext";

export default function Settings() {
  const { resolved, setMode } = useTheme();
  const [prefs, setPrefs] = useState({ notif: true, sound: true, location: true });

  const items = [
    { key: "notif" as const, icon: Bell, title: "Notificaciones", desc: "Recibir alertas y actualizaciones", checked: prefs.notif, onChange: (v: boolean) => setPrefs((p) => ({ ...p, notif: v })) },
    { key: "sound" as const, icon: Volume2, title: "Sonidos", desc: "Sonidos de la aplicación", checked: prefs.sound, onChange: (v: boolean) => setPrefs((p) => ({ ...p, sound: v })) },
    { key: "location" as const, icon: MapPin, title: "Ubicación", desc: "Compartir ubicación en tiempo real", checked: prefs.location, onChange: (v: boolean) => setPrefs((p) => ({ ...p, location: v })) },
    { key: "dark" as const, icon: Moon, title: "Modo Oscuro", desc: "Tema visual de la app", checked: resolved === "dark", onChange: (v: boolean) => setMode(v ? "dark" : "light") },
  ];

  return (
    <InfoPage title="Configuración" subtitle="Personaliza tu experiencia" icon={SettingsIcon}>
      <section className="space-y-2">
        <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-1">Preferencias</p>
        <div className="bg-card rounded-2xl border border-border/40 shadow-card divide-y divide-border/40">
          {items.map((it) => (
            <div key={it.key} className="flex items-center gap-3 p-4">
              <div className="h-9 w-9 rounded-xl bg-primary-soft text-primary grid place-items-center">
                <it.icon className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm">{it.title}</p>
                <p className="text-xs text-muted-foreground">{it.desc}</p>
              </div>
              <Switch checked={prefs[it.key]} onCheckedChange={(v) => setPrefs((p) => ({ ...p, [it.key]: v }))} />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-1">Aplicación</p>
        <div className="bg-card rounded-2xl border border-border/40 shadow-card divide-y divide-border/40">
          <button className="w-full flex items-center gap-3 p-4 hover:bg-accent/50 transition-smooth">
            <div className="h-9 w-9 rounded-xl bg-primary-soft text-primary grid place-items-center">
              <Globe className="h-4 w-4" />
            </div>
            <span className="flex-1 text-left font-semibold text-sm">Idioma</span>
            <span className="text-sm text-muted-foreground">Español</span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>
      </section>
    </InfoPage>
  );
}
