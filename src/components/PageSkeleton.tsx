/** Minimal full-screen skeleton for lazy route fallbacks. */
export function PageSkeleton() {
  return (
    <div
      className="min-h-screen grid place-items-center bg-background"
      role="status"
      aria-label="Cargando"
    >
      <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin motion-reduce:animate-none" />
    </div>
  );
}
