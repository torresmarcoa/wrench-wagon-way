import logoLibra from "@/assets/logo-libra.png";

export function Logo({ size = 32, withText = true }: { size?: number; withText?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <img
        src={logoLibra}
        alt="LIBRA"
        style={{ width: size, height: size }}
        className="object-contain select-none"
        draggable={false}
      />
      {withText && (
        <span className="font-semibold text-base tracking-[0.18em] text-foreground">
          LIBRA
        </span>
      )}
    </div>
  );
}
