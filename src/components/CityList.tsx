"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { COPY } from "@/lib/copy";
import { day, schoolName } from "@/lib/format";
import { useLang } from "@/lib/store";
import { SchoolSearch } from "./SchoolSearch";
import { LookFirst, type Crossings } from "./LookFirst";
import { useTab } from "./useTab";
import picture from "../../data/city-map.json";

const SPOTS = picture.spots as unknown as Record<string, [number, number]>;
/** Where each mark sits. Two schools close together would hide each other, so the later mark moves right. */
function marks(ids: string[]) {
  const placed: [number, number][] = [];
  for (const id of ids) {
    let [x, y] = SPOTS[id];
    while (placed.some(([a, b]) => Math.hypot(a - x, b - y) < 6.5)) x += 1;
    placed.push([x, y]);
  }
  return placed;
}

/** How many show before "Show all". */
const FIRST = 6;
interface Row { id: string; name: string; inZone: number; corners: number; cross: number; around: number; read: string }

/** One city's schools, most crossings first, so the people who run them know which walks to go and look at. */
export function CityList({ city, state, schools, missing, crossings }: { city: string; state: string; schools: Row[]; missing: string[]; crossings: Crossings }) {
  const [lang] = useLang();
  const t = COPY[lang].city;
  useTab(t.tab(city));
  const [all, setAll] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  // The button goes away once it is pressed, so the keyboard moves on to the first school it uncovered.
  const showAll = () => {
    flushSync(() => setAll(true));
    list.current?.querySelectorAll("a")[FIRST]?.focus({ preventScroll: true });
  };
  const dates = schools.map((s) => s.read).sort();
  const days = [...new Set([dates[0], dates[dates.length - 1]])].map((d) => day(d, lang));
  const listed = schools.filter((s) => s.corners > 0);
  const some = listed.filter((s) => s.cross + s.around > 0);
  const none = listed.filter((s) => s.cross + s.around === 0);
  const noCorner = schools.filter((s) => !s.corners);
  const outside = some.filter((s) => s.inZone === 0).length;
  const spots = marks([...some, ...none].map((s) => s.id));
  return (
    <main className="mx-auto grid max-w-6xl gap-12 px-5 pt-24 pb-20 sm:px-8 lg:pt-32">
      <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
      <div className="grid gap-5">
        <h1 className="max-w-[19ch] font-display text-[clamp(2.6rem,5.4vw,4.9rem)] leading-[0.95] font-black tracking-tight text-balance">{t.title(some.length, schools.length, city)}</h1>
        <p className="max-w-[56ch] text-lg">{t.lead(outside, some.length)}</p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <a className="button" href="#look-first">{t.look.jump}</a>
          <a className="link" href="/city.csv" download={`dry-way-home-${city.toLowerCase()}-${state.toLowerCase()}.csv`}>{t.download}</a>
        </div>
      </div>
      <figure className="grid gap-2">
        <div className="relative">
          <img src="/city-map.webp" width={picture.width} height={picture.height} alt={t.map} className="block w-full rounded-lg" />
          {[...some, ...none].map((s, i) => (
            <span key={s.id} aria-hidden style={{ left: `${spots[i][0]}%`, top: `${spots[i][1]}%` }} className={`absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full font-bold tabular-nums ${i < some.length ? "h-5 w-5 bg-wet text-[11px] text-paper ring-2 ring-[#fff] sm:h-7 sm:w-7 sm:text-[14px]" : "h-3 w-3 bg-ink ring-2 ring-[#fff] sm:h-4 sm:w-4"}`}>{i < some.length ? i + 1 : ""}</span>
          ))}
        </div>
        <ul className="mt-1 flex flex-wrap gap-x-6 gap-y-1 text-[15px] font-semibold">
          <li className="flex items-center gap-2"><span aria-hidden className="h-4 w-4 rounded-full bg-wet" />{t.key[0]}</li>
          <li className="flex items-center gap-2"><span aria-hidden className="h-4 w-4 rounded-full bg-ink" />{t.key[1]}</li>
        </ul>
        <figcaption className="text-[15px]">{t.mapNote} © OpenStreetMap</figcaption>
      </figure>
      </div>

      <LookFirst {...crossings} />

      <section className="grid gap-3 rounded-xl bg-peach p-5 sm:p-8 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:gap-14">
        <h2 className="font-display text-2xl leading-tight font-extrabold tracking-tight lg:text-[1.9rem]">{t.next}</h2>
        <SchoolSearch />
      </section>

      <ol ref={list} className="grid gap-x-14 gap-y-6 md:grid-cols-2">
        {some.map((s, i) => {
          const crossing = s.cross + s.around;
          return (
            <li key={s.id} className={!all && i >= FIRST ? "hidden" : undefined}>
              <Link href={`/school/${s.id}`} className="grid gap-1.5 rounded-lg p-2 -m-2 hover:bg-peach">
                <span className="flex items-start gap-2.5 font-semibold"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-wet text-[14px] font-bold text-paper tabular-nums">{i + 1}</span><span className="pt-0.5 underline decoration-2 underline-offset-3">{schoolName(s.name)}</span></span>
                <span aria-hidden className="block h-4 overflow-hidden rounded-[4px] bg-land">
                  <span className="block h-full bg-wet" style={{ width: `${(100 * crossing) / s.corners}%` }} />
                </span>
                <span className="text-[15px]">{t.row(crossing, s.corners)} {t.ways(s.around, crossing)} {s.inZone === 1 && <strong>{t.inZone}</strong>}</span>
              </Link>
            </li>
          );
        })}
      </ol>
      {!all && some.length > FIRST && <div className="-mt-4"><button type="button" className="button second" onClick={showAll}>{t.all(some.length)}</button></div>}

      <section className="grid gap-3">
        <h2 className="font-display text-2xl font-extrabold tracking-tight">{t.noneTitle(none.length)}</h2>
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          {none.map((s) => <li key={s.id}><Link href={`/school/${s.id}`} className="link inline-block">{schoolName(s.name)}</Link></li>)}
        </ul>
        {noCorner.length > 0 && <p>{t.noCorner(noCorner.map((s) => schoolName(s.name)).join(", "))}</p>}
        {missing.length > 0 && <p>{t.missing(missing.map(schoolName).join(", "))}</p>}
      </section>

      <section className="grid max-w-[62ch] gap-3">
        <h2 className="font-display text-2xl font-extrabold tracking-tight">{t.readTitle}</h2>
        {t.read(days).map((p) => <p key={p}>{p}</p>)}
        <Link href="/method" className="link w-fit">{COPY[lang].methodLink}</Link>
      </section>
    </main>
  );
}
