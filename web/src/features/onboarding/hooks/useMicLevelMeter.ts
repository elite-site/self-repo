import { useEffect, useRef, useState } from 'react';

export interface MicLevelMeterState {
  level: number;
  error: string | null;
}

export function useMicLevelMeter(active: boolean): MicLevelMeterState {
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    if (!active || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setLevel(0);
      if (active && (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia)) {
        setError('Microphone unavailable—you can still upload a recorded video file.');
      }
      return;
    }

    setError(null);
    let cancelled = false;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        ctx = new AudioContext();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.8;
        // Connect strictly to analyser (never ctx.destination) to prevent feedback echo.
        source.connect(analyser);

        const bins = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (cancelled) return;
          analyser.getByteFrequencyData(bins);
          let sum = 0;
          for (let i = 0; i < bins.length; i += 1) {
            sum += bins[i];
          }
          setLevel(Math.min(1, sum / (bins.length * 128)));
          rafRef.current = window.requestAnimationFrame(tick);
        };
        rafRef.current = window.requestAnimationFrame(tick);
      } catch {
        if (!cancelled) {
          setError('Microphone unavailable—you can still upload a recorded video file.');
        }
      }
    }

    void start();

    return () => {
      cancelled = true;
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      stream?.getTracks().forEach((t) => t.stop());
      if (ctx) {
        void ctx.close().catch(() => {
          // Non-fatal: AudioContext may already be closed during rapid unmount.
        });
      }
    };
  }, [active]);

  return { level, error };
}
