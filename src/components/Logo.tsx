import logoLibra from "@/assets/logo-libra.jpg";

export function Logo({ size = 32, withText = true }: { size?: number; withText?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <img
        src={logoLibra}
        alt="LIBRA"
        style={{ width: size, height: size }}
        className="object-contain"
      />
      {withText && <span className="font-bold text-xl tracking-tight">LIBRA</span>}
    </div>
  );
}
