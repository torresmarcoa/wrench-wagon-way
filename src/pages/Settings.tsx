import { useState } from "react";
import { Settings as SettingsIcon, Bell, Volume2, MapPin, Moon, Globe } from "lucide-react";
import { useTranslation } from "react-i18next";
import { InfoPage } from "@/components/InfoPage";
import { Switch } from "@/components/ui/switch";
import { useTheme } from "@/contexts/ThemeContext";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

export default function Settings() {
  const { resolved, setMode } = useTheme();
  const { t, i18n } = useTranslation();
  const [prefs, setPrefs] = useState({ notif: true, sound: true, location: true });

  const items = [
    { key: "notif" as const, icon: Bell, title: t("settings.notifications"), desc: t("settings.notificationsDesc"), checked: prefs.notif, onChange: (v: boolean) => setPrefs((p) => ({ ...p, notif: v })) },
    { key: "sound" as const, icon: Volume2, title: t("settings.sounds"), desc: t("settings.soundsDesc"), checked: prefs.sound, onChange: (v: boolean) => setPrefs((p) => ({ ...p, sound: v })) },
    { key: "location" as const, icon: MapPin, title: t("settings.location"), desc: t("settings.locationDesc"), checked: prefs.location, onChange: (v: boolean) => setPrefs((p) => ({ ...p, location: v })) },
    { key: "dark" as const, icon: Moon, title: t("settings.darkMode"), desc: t("settings.darkModeDesc"), checked: resolved === "dark", onChange: (v: boolean) => setMode(v ? "dark" : "light") },
  ];

  const currentLng = (i18n.resolvedLanguage || i18n.language || "es").startsWith("en") ? "en" : "es";

  return (
    <InfoPage title={t("settings.title")} subtitle={t("settings.subtitle")} icon={SettingsIcon}>
      <section className="space-y-2">
        <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-1">{t("settings.preferences")}</p>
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
              <Switch checked={it.checked} onCheckedChange={it.onChange} />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-1">{t("settings.application")}</p>
        <div className="bg-card rounded-2xl border border-border/40 shadow-card divide-y divide-border/40">
          <div className="flex items-center gap-3 p-4">
            <div className="h-9 w-9 rounded-xl bg-primary-soft text-primary grid place-items-center">
              <Globe className="h-4 w-4" />
            </div>
            <span className="flex-1 text-left font-semibold text-sm">{t("settings.language")}</span>
            <Select value={currentLng} onValueChange={(v) => i18n.changeLanguage(v)}>
              <SelectTrigger className="h-9 w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="es">{t("common.spanish")}</SelectItem>
                <SelectItem value="en">{t("common.english")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>
    </InfoPage>
  );
}
