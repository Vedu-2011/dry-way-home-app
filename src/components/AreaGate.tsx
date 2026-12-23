"use client";
import { useEffect, useState, type ReactNode } from "react";
import { COPY } from "@/lib/copy";
import { useLang } from "@/lib/store";
import type { Area } from "@/lib/types";
import { SchoolSearch, seen } from "./SchoolSearch";

type Problem = keyof (typeof COPY)["en"]["areaError"];
const loaded = new Map<string, Area>();

async function load(id: string, onRetry: () => void, tries = 1): Promise<Area> {
  const had = loaded.get(id);
  if (had) return had;
  const began = Date.now();
  const get = (url: string) => fetch(url).catch(() => Promise.reject("offline"));
  let res = await get(`/areas/${id}.json`);
  if (!res.ok) res = await get(`/api/area/${id}`);
  const data = await res.json().catch(() => ({ error: "unknown" }));
  if (!res.ok) {
    // FEMA or the street server is down. A plan saved on this device still opens.
    const kept = await (window.caches?.match(`/areas/${id}.json`) ?? Promise.resolve(undefined)).catch(() => undefined);
    if (kept) return kept.json();
    // These servers drop a request now and then, and a second try often works. After a slow failure they are down, so say so.
    if (res.status >= 500 && tries > 0 && Date.now() - began < 12_000) {
      onRetry();
      await new Promise((r) => setTimeout(r, 1500));
      return load(id, onRetry, tries - 1);
    }
    throw data.error;
  }
  loaded.set(id, data);
  return data;
}

/** Gets a school's map, and says plainly what went wrong when it can't. */
export function AreaGate({ id, children }: { id: string; children: (area: Area) => ReactNode }) {
  const [lang] = useLang();
  const t = COPY[lang];
  const [state, setState] = useState<{ area?: Area; problem?: Problem; retrying?: boolean }>({});
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let live = true;
    load(id, () => live && setState({ retrying: true })).then(
      (area) => live && setState({ area }),
      (e) => live && setState({ problem: typeof e === "string" && e in COPY.en.areaError ? (e as Problem) : "unknown" }),
    );
    return () => {
      live = false;
    };
  }, [id, turn]);

  if (state.area) return children(state.area);
  return (
    <main className="mx-auto grid max-w-xl gap-6 px-5 pt-28 pb-16">
      {state.problem ? (
        <>
          <h1 className="font-display text-3xl leading-tight font-extrabold tracking-tight"><span role="alert">{t.areaError[state.problem]}</span></h1>
          {state.problem !== "not-found" && (
            <button type="button" className="button w-fit" onClick={() => (setState({}), setTurn(turn + 1))}>{t.tryAgain}</button>
          )}
          <SchoolSearch />
        </>
      ) : (
        <>
          <h1 className="font-display text-3xl leading-tight font-extrabold tracking-tight">{seen.get(id) ?? "Dry Way Home"}</h1>
          <svg viewBox="0 0 300 40" className="waiting w-full" aria-hidden fill="none">
            <path d="M12 20H262" stroke="var(--ink)" strokeWidth="6" strokeLinecap="round" strokeDasharray="0 14" />
            <circle cx="12" cy="20" r="8" fill="#fff" stroke="var(--ink)" strokeWidth="5" />
            <path d="M280 36V4h16l-4 6 4 6h-13V36z" fill="var(--ink)" />
          </svg>
          <p role="status" className="text-lg">{state.retrying ? t.retrying : t.loadingArea}</p>
        </>
      )}
    </main>
  );
}
