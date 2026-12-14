const SFX_PREF_KEY = 'elite:onboarding:sfx';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  const webkitCtor = (window as unknown as { webkitAudioContext?: typeof AudioContext })
    .webkitAudioContext;
  const Ctx = window.AudioContext || webkitCtor;
  if (!Ctx) return null;

  try {
    if (!sharedCtx) {
      sharedCtx = new Ctx();
    }
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => {
        // Non-fatal: browser autoplay policy blocks resume until a user gesture occurs.
      });
    }
    return sharedCtx;
  } catch {
    // Non-fatal: AudioContext construction can fail in restricted browser contexts or jsdom.
    return null;
  }
}

export function isSfxEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SFX_PREF_KEY) !== 'off';
  } catch {
    // Non-fatal: private browsing or sandboxed iframes may deny localStorage access.
    return true;
  }
}

export function setSfxEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SFX_PREF_KEY, enabled ? 'on' : 'off');
  } catch {
    // Non-fatal: private browsing or storage quota exhaustion cannot persist SFX preference.
  }
}

function playNotes(frequencies: readonly number[], stepMs: number, peakGain = 0.06): void {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    frequencies.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + (idx * stepMs) / 1000;
      const stop = start + 0.14;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peakGain, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, stop);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(stop);
    });
  } catch {
    // Non-fatal: ignore Web Audio scheduling errors in partial browser mocks or closed contexts.
  }
}

export const onboardingSfx = {
  chipTap: (): void => playNotes([523.25, 659.25], 45, 0.05),
  stepAdvance: (): void => playNotes([523.25, 659.25, 783.99], 65, 0.06),
  syncComplete: (): void => playNotes([783.99, 987.77, 1174.66], 70, 0.06),
  gentleError: (): void => playNotes([220, 174.61], 75, 0.04),
  launchFanfare: (): void => playNotes([523.25, 659.25, 783.99, 1046.5], 85, 0.07),
};
