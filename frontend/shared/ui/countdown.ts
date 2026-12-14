import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, PLATFORM_ID, Signal, computed, inject, signal } from '@angular/core';

export interface CountdownParts {
  days: number;
  hours: string;
  minutes: string;
  seconds: string;
  /** `Dd HH:MM:SS`, as in the prototype's top strip. */
  label: string;
  done: boolean;
}

const p2 = (n: number) => String(n).padStart(2, '0');

/**
 * Resolves the moment a countdown is counting to. With no end date the countdown restarts every
 * 24 hours from `cycleAnchor` (the old PromoBannerCycleAnchor behaviour).
 */
export function resolveCountdownEnd(now: number, endsAt?: string | null, cycleAnchor?: string | null): number {
  if (endsAt) return new Date(endsAt).getTime();
  const day = 86_400_000;
  const anchor = cycleAnchor ? new Date(cycleAnchor).getTime() : new Date(new Date(now).toDateString()).getTime();
  const elapsed = ((now - anchor) % day + day) % day;
  return now + (day - elapsed);
}

export function countdownParts(end: number, now: number): CountdownParts {
  let d = Math.max(0, Math.floor((end - now) / 1000));
  const days = Math.floor(d / 86400);
  d -= days * 86400;
  const hours = Math.floor(d / 3600);
  d -= hours * 3600;
  const minutes = Math.floor(d / 60);
  const seconds = d - minutes * 60;
  return {
    days,
    hours: p2(hours),
    minutes: p2(minutes),
    seconds: p2(seconds),
    label: `${days}d ${p2(hours)}:${p2(minutes)}:${p2(seconds)}`,
    done: end <= now,
  };
}

/**
 * A ticking "now" signal (1s), browser only — on the server it stays fixed so SSR output is stable.
 * Call from an injection context.
 */
export function injectNow(): Signal<number> {
  const now = signal(Date.now());
  if (isPlatformBrowser(inject(PLATFORM_ID))) {
    const id = setInterval(() => now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
  }
  return now.asReadonly();
}

/** Convenience: live countdown parts to a (possibly rolling) end. Call from an injection context. */
export function injectCountdown(endsAt: () => string | null | undefined, cycleAnchor?: () => string | null | undefined) {
  const now = injectNow();
  return computed(() => {
    const n = now();
    return countdownParts(resolveCountdownEnd(n, endsAt(), cycleAnchor?.()), n);
  });
}
