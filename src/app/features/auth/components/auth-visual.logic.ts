/** Pure helpers for the auth visualizer (no DOM, easy to test). */

export type AuthStatus = 'idle' | 'success' | 'error';

/** Form progress 0-100 from per-field validity flags. */
export function formProgress(flags: readonly boolean[]): number {
  if (!flags.length) return 0;
  return Math.round((flags.filter(Boolean).length / flags.length) * 100);
}

/** Typing intensity 0-1: grows with text length and with the share of valid fields. */
export function typingIntensity(totalLength: number, progress: number): number {
  const len = Math.min(Math.max(totalLength, 0), 40) / 40;
  const p = Math.min(Math.max(progress, 0), 100) / 100;
  return Math.min(1, 0.3 + len * 0.4 + p * 0.3);
}

/** Exponential decay, frame-rate independent. */
export function decayLevel(level: number, dtMs: number, tauMs = 260): number {
  return level * Math.exp(-Math.max(dtMs, 0) / tauMs);
}

/** Deterministic per-bar peak for a keystroke pulse. */
export function peakFor(index: number, pulse: number, intensity: number): number {
  const shape = 0.45 + 0.55 * Math.abs(Math.sin(index * 1.7 + pulse * 2.3));
  return Math.min(1, intensity * shape);
}

/** Resting height of a bar: ambient wobble + raised group according to strength (0-4). */
export function baseLevel(index: number, count: number, tMs: number, strength: number | null): number {
  const wobble = 0.08 * Math.sin(tMs * 0.0009 + index * 0.55);
  if (strength === null) return 0.2 + wobble;
  const raised = Math.round((strength / 4) * count);
  return (index < raised ? 0.55 : 0.16) + wobble;
}

/** Delay before navigating after success (shorter with reduced motion). */
export function navigateDelay(reduced: boolean): number {
  return reduced ? 300 : 900;
}
