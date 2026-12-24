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
  /** who picks the child up at school when the streets are flooded */
  pickup: string;
  contacts: Contact[];
}
export const EMPTY: Plan = { start: null, meet: null, second: null, office: "", pickup: "", contacts: [{ who: "", phone: "" }, { who: "", phone: "" }, { who: "", phone: "" }] };

const PLAN = "dwh:plan:";
const listeners = new Set<() => void>();
const memory = new Map<string, string>(); // used only when storage is blocked or full

function read(key: string) {
  try {
    return memory.get(key) ?? localStorage.getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
}
function write(key: string, value: string | null) {
  memory.delete(key);
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    if (value !== null) memory.set(key, value);
  }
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

/** The language the family picked, or else the one the browser is set to. */
const readLang = (): Lang => ((read("dwh:lang") ?? navigator.language ?? "").startsWith("es") ? "es" : "en");
export function useLang(): [Lang, (l: Lang) => void] {
  const lang = useSyncExternalStore<Lang>(subscribe, readLang, () => "en");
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
export const rememberPlan = (id: string) => write("dwh:last", id);
/** After one plan is erased, the menu leads to another plan on this device, if there is one. */
export function forgetPlan(id: string) {
  write(PLAN + id, null);
  let other: string | null = null;
  try {
    other = Object.keys(localStorage).find((k) => k.startsWith(PLAN))?.slice(PLAN.length) ?? null;
  } catch {}
  write("dwh:last", other);
}

export function usePlan(id: string) {
  const key = PLAN + id;
  const plan = parse(useStored(key));
  const save = useCallback((change: Partial<Plan>) => write(key, JSON.stringify({ ...parse(read(key)), ...change })), [key]);
  return { plan, save };
}
