"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { COPY } from "@/lib/copy";
import { cityName, schoolName } from "@/lib/format";
import { useLang } from "@/lib/store";
import type { School } from "@/lib/types";

/** Names from the last search, so the next page can say which school it is getting. */
export const seen = new Map<string, string>();

/** A line that goes silent never fails by itself. The server gives up on the federal list after 15 seconds. */
const WAIT = 20_000;

type State = { q: string; list: School[]; loose?: boolean; close?: boolean; error?: boolean; busy?: boolean; slow?: boolean; unfinished?: boolean; matched?: boolean } | null;

export function SchoolSearch({ autoFocus, label }: { autoFocus?: boolean; label?: string }) {
  const [lang] = useLang();
  const t = COPY[lang];
  const id = useId();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<State>(null);
  const [again, setAgain] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const long = q.replace(/[^\p{L}\p{N}]/gu, "").length >= 3;

  useEffect(() => {
    if (autoFocus) input.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    if (!long) return;
    const stop = new AbortController();
    const wait = setTimeout(async () => {
      const limit = setTimeout(() => {
        setFound({ q, list: [], error: true, slow: true });
        stop.abort();
      }, WAIT);
      try {
        const res = await fetch(`/api/schools?q=${encodeURIComponent(q)}`, { signal: stop.signal });
        const data = await res.json();
        for (const s of (data.schools ?? []) as School[]) seen.set(s.id, `${schoolName(s.name)}, ${cityName(s)}`);
        setFound({ q, list: data.schools ?? [], loose: data.loose, close: data.close, error: !res.ok, busy: data.error === "busy", unfinished: data.unfinished, matched: data.matched });
      } catch {
        if (!stop.signal.aborted) setFound({ q, list: [], error: true });
      } finally {
        clearTimeout(limit);
      }
    }, 300);
    return () => {
      clearTimeout(wait);
      stop.abort();
    };
  }, [q, long, again]);

  const fresh = long && found?.q === q ? found : null;
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="font-semibold">{label ?? t.searchLabel}</label>
      <input
        ref={input}
        id={id}
        type="search"
        autoComplete="off"
        className="field text-lg"
        placeholder={t.searchPlaceholder}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div aria-live="polite">
        {long && !fresh && <p className="py-2">{t.searching}</p>}
        {(fresh?.error || fresh?.unfinished) && (
          <p className="py-2">
            {fresh.slow ? t.searchSlow : fresh.busy ? t.searchBusy : fresh.error ? t.searchError : t.searchUnfinished}{" "}
            <button type="button" className="link" onClick={() => (setFound(null), setAgain(again + 1))}>{t.tryAgain}</button>
          </p>
        )}
        {fresh?.error && !!fresh.list.length && <p className="py-2">{fresh.matched ? t.searchReady : t.searchReadyNone}</p>}
        {fresh?.close && <p className="py-2">{t.searchClose}</p>}
        {fresh?.loose && <p className="py-2">{t.searchLoose}</p>}
        {fresh && !fresh.error && !fresh.unfinished && !fresh.list.length && <p className="py-2">{t.searchNone}</p>}
      </div>
      {!!fresh?.list.length && (
        <ul className="grid gap-1">
          {fresh.list.map((s) => (
            <li key={s.id}>
              <Link href={`/school/${s.id}`} prefetch={false} className="block rounded-lg bg-paper px-3 py-2.5 hover:bg-white focus-visible:bg-white">
                <span className="block font-semibold">{schoolName(s.name)}</span>
                <span className="block text-[15px]">{cityName(s)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
