"use client";
import { useEffect, useState, type ReactNode } from "react";
import { COPY } from "@/lib/copy";
import { useLang } from "@/lib/store";
import type { Area } from "@/lib/types";
import { SchoolSearch, seen } from "./SchoolSearch";
import { PlainTab } from "./useTab";

type Problem = keyof (typeof COPY)["en"]["areaError"];
const loaded = new Map<string, Area>();

// A line that goes silent never fails by itself, so the page has to stop waiting. The words on screen promise a minute,
// close to the server's own limit for one try. A second try shares that minute. A ready-made file needs no other server, so it gets less.
const FILE_WAIT = 30_000;
const WAIT = 60_000;

async function load(id: string, onRetry: () => void, tries = 1, until = Date.now() + WAIT): Promise<Area> {
  // The id comes from the address bar. Anything but a school number stays out of the web addresses below.
  if (!/^\d{12}$/.test(id)) throw "not-found";
  const had = loaded.get(id);
  if (had) return had;
  const began = Date.now();
  const get = async (url: string, most: number) => {
    const stop = new AbortController();
    const limit = setTimeout(() => stop.abort(), Math.min(most, until - Date.now()));
    try {
      const res = await fetch(url, { signal: stop.signal });
      // The line can also go silent halfway through the file.
      const data = await res.json().catch((e) => (res.ok ? Promise.reject(e) : { error: "unknown" }));
      return { ok: res.ok, status: res.status, data };
    } catch {
      return { ok: false, status: 0, data: { error: stop.signal.aborted ? "slow" : "offline" } };
    } finally {
      clearTimeout(limit);
    }
  };
  let res = await get(`/areas/${id}.json`, FILE_WAIT);
  if (!res.ok && res.status) res = await get(`/api/area/${id}`, WAIT);
  const { data } = res;
  if (!res.ok) {
    // FEMA, the street server or this device's own line is down. A plan saved on this device still opens.
    const kept = await (window.caches?.match(`/areas/${id}.json`) ?? Promise.resolve(undefined)).catch(() => undefined);
    if (kept) return kept.json();
    // These servers drop a request now and then, and a second try often works. After a slow failure they are down, so say so.
    if (res.status >= 500 && tries > 0 && Date.now() - began < 12_000) {
      onRetry();
      await new Promise((r) => setTimeout(r, 1500));
      return load(id, onRetry, tries - 1, until);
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
      <PlainTab />
      {state.problem ? (
        <>
          <h1 className="font-display text-4xl leading-none font-black tracking-tight text-balance"><span role="alert">{t.areaError[state.problem]}</span></h1>
          {state.problem !== "not-found" && (
            <button type="button" className="button w-fit" onClick={() => (setState({}), setTurn(turn + 1))}>{t.tryAgain}</button>
          )}
          <SchoolSearch />
        </>
      ) : (
        <>
          <h1 className="font-display text-4xl leading-none font-black tracking-tight text-balance">{seen.get(id) ?? "Dry Way Home"}</h1>
          {/* An empty board: the same ground, street and walk the map is about to show. */}
          <svg viewBox="0 0 300 130" className="w-full rounded-xl" aria-hidden fill="none">
            <path d="M0 0H300V130H0Z" fill="var(--land)" />
            <g strokeWidth="11">
              <path d="M-9 68H310M72-9V140M190-9V68M136 68V140" stroke="var(--shade)" transform="translate(2 3)" />
              <path d="M-9 68H310M72-9V140M190-9V68M136 68V140" stroke="var(--street)" />
            </g>
            <path d="M30 68H262" stroke="#fff" strokeWidth="11" strokeLinecap="round" />
            <path d="M30 68H262" stroke="var(--ink)" strokeWidth="6" strokeLinecap="round" strokeDasharray="0 13" />
            <circle cx="30" cy="68" r="9" fill="#fff" stroke="var(--ink)" strokeWidth="5" />
            <path d="M260 68V34h20l-5 7 5 7h-17V68z" fill="var(--ink)" stroke="#fff" strokeWidth="2" paintOrder="stroke" />
          </svg>
          <p role="status" className="text-lg">{state.retrying ? t.retrying : t.loadingArea}</p>
        </>
      )}
    </main>
  );
}
