"use client";

import { useSyncExternalStore } from "react";
import { FORMATS, TOPICS, type Format, type Sound, type Topic } from "@/video/schema";

/**
 * The viewer's briefing choices (topics + format), kept in localStorage.
 * Exposed through useSyncExternalStore so the server renders the defaults and the
 * client switches to saved choices without hydration mismatches. If storage is
 * unavailable (private mode, blocked), choices live in memory for the session.
 */

export interface Choices {
  topics: Topic[];
  format: Format;
  sound: Sound;
}

const KEY = "daybreak.briefing.v1";
export const DEFAULT_CHOICES: Choices = { topics: ["market", "bitcoin", "sentiment", "flows", "movers"], format: "landscape", sound: { music: true, effects: true } };

const listeners = new Set<() => void>();
let memory: string | null = null;
let cachedRaw: string | null | undefined;
let cachedValue: Choices = DEFAULT_CHOICES;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return memory;
  }
}

export function parseChoices(raw: string | null): Choices {
  if (!raw) return DEFAULT_CHOICES;
  try {
    const v = JSON.parse(raw) as { topics?: unknown; format?: unknown; sound?: { music?: unknown; effects?: unknown } };
    const topics = Array.isArray(v.topics) ? TOPICS.filter((t) => (v.topics as unknown[]).includes(t)) : DEFAULT_CHOICES.topics;
    const format = typeof v.format === "string" && v.format in FORMATS ? (v.format as Format) : DEFAULT_CHOICES.format;
    const sound = {
      music: typeof v.sound?.music === "boolean" ? v.sound.music : DEFAULT_CHOICES.sound.music,
      effects: typeof v.sound?.effects === "boolean" ? v.sound.effects : DEFAULT_CHOICES.sound.effects,
    };
    return { topics, format, sound };
  } catch {
    return DEFAULT_CHOICES;
  }
}

function getSnapshot(): Choices {
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedValue = parseChoices(raw);
  }
  return cachedValue;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function setChoices(next: Choices) {
  const raw = JSON.stringify(next);
  memory = raw;
  try {
    window.localStorage.setItem(KEY, raw);
  } catch {
    // storage unavailable: keep in memory only
  }
  listeners.forEach((l) => l());
}

export function useChoices(): Choices {
  return useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_CHOICES);
}
