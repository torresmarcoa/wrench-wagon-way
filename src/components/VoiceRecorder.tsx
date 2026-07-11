import { useEffect, useRef, useState } from "react";
import { Mic, Square, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Props = {
  disabled?: boolean;
  /** Duración máxima permitida en segundos. Default: 20 min (1200s). */
  maxSeconds?: number;
  onComplete: (file: File, durationSeconds: number) => Promise<void> | void;
};

/**
 * Grabador de notas de voz en tiempo real con MediaRecorder.
 * Muestra cronómetro y un medidor de amplitud (visual) mientras se graba.
 * Se detiene automáticamente al alcanzar `maxSeconds` (por defecto 20 minutos).
 */
export function VoiceRecorder({ disabled, onComplete, maxSeconds = 20 * 60 }: Props) {

  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const [busy, setBusy] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);

  useEffect(() => () => stopAll(), []);

  function stopAll() {
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    timerRef.current = null;
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    analyserRef.current = null;
    recorderRef.current = null;
  }

  function pickMime(): string {
    const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
    for (const m of candidates) {
      if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported?.(m)) return m;
    }
    return "";
  }

  async function start() {
    if (disabled || busy) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Visualizer
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);
      analyserRef.current = analyser;
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        setLevel(Math.min(1, Math.sqrt(sum / data.length) * 2));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();

      // Recorder
      const mime = pickMime();
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunksRef.current = [];
      rec.ondataavailable = (e) => e.data.size > 0 && chunksRef.current.push(e.data);
      rec.onstop = async () => {
        const dur = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        const type = rec.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type });
        const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
        const file = new File([blob], `nota-voz-${Date.now()}.${ext}`, { type });
        stopAll();
        setRecording(false);
        setLevel(0);
        setSeconds(0);
        setBusy(true);
        try {
          await onComplete(file, dur);
        } finally {
          setBusy(false);
        }
      };
      recorderRef.current = rec;
      startedAtRef.current = Date.now();
      rec.start(250);
      setRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => {
        const elapsed = Math.round((Date.now() - startedAtRef.current) / 1000);
        setSeconds(elapsed);
        if (elapsed >= maxSeconds) {
          toast.info(`Se alcanzó el máximo de ${Math.floor(maxSeconds / 60)} min. Guardando…`);
          try { recorderRef.current?.stop(); } catch {}
        }
      }, 250);

    } catch (e: any) {
      toast.error(e?.message ?? "No pudimos acceder al micrófono");
      stopAll();
      setRecording(false);
    }
  }

  function stop() {
    try {
      recorderRef.current?.stop();
    } catch {
      stopAll();
      setRecording(false);
    }
  }

  function cancel() {
    chunksRef.current = [];
    try {
      recorderRef.current?.stop();
    } catch {}
    stopAll();
    setRecording(false);
    setSeconds(0);
    setLevel(0);
  }

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  if (busy) {
    return (
      <div className="rounded-2xl border border-border bg-card p-4 flex items-center gap-3 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Subiendo nota de voz…
      </div>
    );
  }

  if (!recording) {
    return (
      <button
        type="button"
        onClick={start}
        disabled={disabled}
        className="rounded-2xl border border-border bg-card p-3 flex flex-col items-center gap-2 hover:bg-muted/40 active:scale-[0.98] transition disabled:opacity-50 w-full"
      >
        <span className="h-11 w-11 rounded-xl bg-muted/60 grid place-items-center">
          <Mic className="h-5 w-5 text-accent-electric" />
        </span>
        <span className="text-xs font-semibold">Grabar nota</span>
        <span className="text-[10px] text-muted-foreground">Hasta {Math.floor(maxSeconds / 60)} min</span>

      </button>
    );
  }

  return (
    <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-3 flex items-center gap-3">
      <button
        type="button"
        onClick={cancel}
        aria-label="Cancelar"
        className="h-10 w-10 rounded-full grid place-items-center text-muted-foreground hover:bg-muted/60 shrink-0"
      >
        <Trash2 className="h-4 w-4" />
      </button>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-destructive animate-pulse" />
          <span className="text-xs font-bold text-destructive tabular-nums">REC {mm}:{ss}</span>
        </div>
        <div className="mt-1.5 flex items-center gap-[2px] h-5">
          {Array.from({ length: 24 }).map((_, i) => {
            const t = i / 23;
            const peak = Math.max(0.08, level * (0.6 + 0.4 * Math.sin(Date.now() / 90 + i)));
            const h = Math.max(2, Math.round(20 * peak * (1 - Math.abs(0.5 - t) * 0.6)));
            return <span key={i} className={cn("w-[3px] rounded-sm bg-destructive/70")} style={{ height: `${h}px` }} />;
          })}
        </div>
      </div>
      <Button
        type="button"
        size="sm"
        variant="destructive"
        onClick={stop}
        className="rounded-full h-10 px-4 shrink-0"
      >
        <Square className="h-4 w-4 mr-1.5 fill-current" /> Detener
      </Button>
    </div>
  );
}
