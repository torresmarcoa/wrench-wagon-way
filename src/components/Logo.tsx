import { ShieldCheck } from "lucide-react";

export function Logo({ size = 32, withText = true }: { size?: number; withText?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <div
        className="flex items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-card"
        style={{ width: size, height: size }}
      >
        <ShieldCheck size={size * 0.6} strokeWidth={2.5} />
      </div>
      {withText && <span className="font-bold text-xl tracking-tight">LIORA</span>}
    </div>
  );
}
