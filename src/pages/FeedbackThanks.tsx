import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { PageMeta } from "@/components/PageMeta";

export default function FeedbackThanks() {
  const nav = useNavigate();
  useEffect(() => {
    const t = setTimeout(() => nav("/", { replace: true }), 2500);
    return () => clearTimeout(t);
  }, [nav]);

  return (
    <>
      <PageMeta title="¡Gracias! · Libra" description="Gracias por tu feedback" />
      <div className="min-h-screen grid place-items-center px-6" style={{ background: "hsl(195 85% 55%)" }}>
        <div className="text-center text-white space-y-5 max-w-xs">
          <div className="mx-auto h-20 w-20 rounded-full border-4 border-white/80 grid place-items-center">
            <CheckCircle2 className="h-12 w-12 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold">¡Gracias por tu Feedback!</h1>
            <p className="text-sm opacity-90 mt-2">Tu opinión nos ayuda a mejorar</p>
          </div>
        </div>
      </div>
    </>
  );
}
