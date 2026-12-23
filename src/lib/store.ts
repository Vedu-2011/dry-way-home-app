"use client";
import { useCallback, useSyncExternalStore } from "react";
import type { Lang } from "./format";
import type { Pt } from "./types";

/** Everything a family types or taps lives here: this browser's own storage, and nowhere else. */
export interface Contact {
  who: string;
  phone: string;
}
export interface Plan {
  start: Pt | null;
  /** null: not chosen yet, so the plan suggests a place. */
  meet: string | null;
  second: string | null;
  office: string;
  contacts: Contact[];
}
export const EMPTY: Plan = { start: null, meet: null, second: null, office: "", contacts: [{ who: "", phone: "" }, { who: "", phone: "" }, { who: "", phone: "" }] };

const listeners = new Set<() => void>();
const memory = new Map<string, string>(); // keeps the page working when storage is blocked

function read(key: string) {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}
function write(key: string, value: string | null) {
  if (value === null) memory.delete(key);
  else memory.set(key, value);
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
  listeners.forEach((fn) => fn());
}
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
};
const useStored = (key: string) => useSyncExternalStore(subscribe, () => read(key), () => null);

export function useLang(): [Lang, (l: Lang) => void] {
  const lang = useStored("dwh:lang") === "es" ? "es" : "en";
  return [lang, (l) => write("dwh:lang", l)];
}

function parse(raw: string | null): Plan {
  try {
    const p = raw ? JSON.parse(raw) : null;
    return p ? { ...EMPTY, ...p } : EMPTY;
  } catch {
    return EMPTY;
  }
}
/** The last plan opened, so the menu can lead back to it. */
export const useLastPlan = () => useStored("dwh:last");
export const rememberPlan = (id: string | null) => write("dwh:last", id);

export function usePlan(id: string) {
  const key = `dwh:plan:${id}`;
  const plan = parse(useStored(key));
  const save = useCallback((change: Partial<Plan>) => write(key, JSON.stringify({ ...parse(read(key)), ...change })), [key]);
  const erase = useCallback(() => write(key, null), [key]);
  return { plan, save, erase };
}
