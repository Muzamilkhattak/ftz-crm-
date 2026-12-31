"use client";

export type NotificationTune = "chime" | "bell" | "pop";

const SOUND_ENABLED_KEY = "ftz-crm-sound-enabled";
const SOUND_TUNE_KEY = "ftz-crm-sound-tune";

let sharedCtx: AudioContext | null = null;
let unlocked = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  return sharedCtx;
}

/**
 * Unlock AudioContext on the first user interaction so browsers allow
 * notification chimes to play later without throwing autoplay errors.
 */
export function initNotificationAudioUnlock(): () => void {
  if (typeof window === "undefined" || unlocked) return () => {};
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    unlocked = true;
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
  return () => {
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
}

export function isNotificationSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const val = window.localStorage.getItem(SOUND_ENABLED_KEY);
    return val !== "false";
  } catch {
    return true;
  }
}

export function setNotificationSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_ENABLED_KEY, enabled ? "true" : "false");
  } catch {}
}

export function getNotificationTune(): NotificationTune {
  if (typeof window === "undefined") return "chime";
  try {
    const val = window.localStorage.getItem(SOUND_TUNE_KEY);
    if (val === "bell" || val === "pop" || val === "chime") return val;
  } catch {}
  return "chime";
}

export function setNotificationTune(tune: NotificationTune): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_TUNE_KEY, tune);
  } catch {}
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
  type: OscillatorType = "sine",
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/**
 * Play a crisp synthesized notification tune (no external MP3 needed).
 */
export function playNotificationSound(
  tuneOverride?: NotificationTune,
  force = false,
): void {
  if (!force && !isNotificationSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }

  const tune = tuneOverride ?? getNotificationTune();

  try {
    if (tune === "chime") {
      // Soft modern two-note rising chime (C6 → E6)
      playTone(ctx, 1046.5, 0, 0.22, 0.14, "sine");
      playTone(ctx, 1318.5, 0.11, 0.34, 0.12, "sine");
    } else if (tune === "bell") {
      // Warm glass bell ding (A5 + subtle harmonic overtone)
      playTone(ctx, 880, 0, 0.55, 0.14, "triangle");
      playTone(ctx, 1760, 0, 0.28, 0.05, "sine");
    } else {
      // Light crisp bubble pop (D5 → A5)
      playTone(ctx, 587.3, 0, 0.09, 0.14, "sine");
      playTone(ctx, 880, 0.06, 0.14, 0.11, "sine");
    }
  } catch {
    // Ignore audio context errors on restricted environments
  }
}

/**
 * Slightly richer 3-note chime for urgent CEO announcements.
 */
export function playAnnouncementSound(): void {
  if (!isNotificationSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }

  try {
    // G5 → B5 → D6 bright major chord arpeggio
    playTone(ctx, 783.99, 0, 0.24, 0.14, "triangle");
    playTone(ctx, 987.77, 0.12, 0.28, 0.13, "triangle");
    playTone(ctx, 1174.66, 0.24, 0.48, 0.14, "sine");
  } catch {
    // Ignore audio errors
  }
}
