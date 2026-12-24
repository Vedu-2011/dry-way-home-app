"use client";
import { COPY } from "@/lib/copy";
import { schoolName } from "@/lib/format";
import { useLang } from "@/lib/store";
import picture from "../../data/crossing-map.json";

export interface Crossings {
  stuck: number;
  stuckSchools: number;
  opened: number;
  schools: number;
  picks: { name: string; meters: number; lat: number; lon: number; walks: number; schools: { id: string; name: string; walks: number }[] }[];
}
/** One campus in the federal list, two schools. Their corners are the same corners. */
const SHARED = ["080249001630", "080249001243"];
const feet = (m: number) => Math.round(m * 3.28084);

/** The few pieces of street that keep the most walks from having a way around. Made by scripts/crossings.ts. */
export function LookFirst({ stuck, stuckSchools, opened, schools, picks }: Crossings) {
  const [lang] = useLang();
  const t = COPY[lang].city.look;
  const [top, ...rest] = picks;
  const list = new Intl.ListFormat(lang, { type: "conjunction" });
  // Spanish turns "y" into "e" before an "i" sound. "High" is read in English, so it keeps "y".
  const names = (all: string[]) => list.format(all).replace(" e High", " y High");
  const street = (p: Crossings["picks"][number]) => (
    <a className="link w-fit" href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=18/${p.lat}/${p.lon}`} target="_blank" rel="noreferrer" aria-label={`${t.map}: ${p.name}, ${schoolName(p.schools[0].name)}`}>{t.map}</a>
  );
  return (
    <section id="look-first" className="grid scroll-mt-24 gap-x-14 gap-y-7 lg:grid-cols-[1fr_1.05fr] lg:grid-rows-[auto_1fr_auto]">
      <div className="grid content-start gap-5">
        <h2 className="max-w-[20ch] font-display text-[clamp(2rem,3.6vw,3.2rem)] leading-none font-black tracking-tight text-balance">{t.title}</h2>
        <p className="max-w-[56ch] text-lg">{t.lead(stuck, stuckSchools, opened, schools)}</p>
      </div>
      <figure className="grid content-start gap-3 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <div className="relative">
          <img src="/crossing.webp" width={picture.width} height={picture.height} loading="lazy" alt={t.picture(picture.open)} className="block w-full rounded-lg" />
          <span aria-hidden style={{ left: `${picture.school[0]}%`, top: `${picture.school[1]}%` }} className="absolute -translate-x-1/2 rounded-md bg-ink px-2 py-0.5 text-[14px] font-bold text-paper">{t.school}</span>
        </div>
        <ul className="flex flex-wrap gap-x-6 gap-y-1 text-[15px] font-semibold">
          <li className="flex items-center gap-2"><span aria-hidden className="h-4 w-4 rounded-full bg-ink" />{t.keys[0]}</li>
          <li className="flex items-center gap-2"><span aria-hidden className="h-4 w-4 rounded-full bg-wet" />{t.keys[1]}</li>
          <li className="flex items-center gap-2"><span aria-hidden className="h-4 w-4 rounded-full border-[3px] border-wet" />{t.keys[2]}</li>
        </ul>
        <figcaption className="text-[15px]">1. {top.name}. © OpenStreetMap, FEMA</figcaption>
      </figure>
      <ol className="grid content-start gap-5">
        <li className="grid gap-1.5">
          <h3 className="font-display text-2xl leading-tight font-extrabold tracking-tight">1. {t.top(feet(top.meters), picture.open, picture.stuck)}</h3>
          <p className="max-w-[56ch]">{t.topText}</p>
          {street(top)}
        </li>
        {rest.map((p, i) => (
          <li key={`${p.lat}`} className="grid gap-0.5">
            <h3 className="text-lg font-bold">{i + 2}. {t.row(feet(p.meters), p.name)}</h3>
            <p className="max-w-[56ch]">{t.opens(p.walks, names(p.schools.map((s) => schoolName(s.name))))} {p.schools.every((s) => SHARED.includes(s.id)) && t.campus}</p>
            {street(p)}
          </li>
        ))}
      </ol>
      <div className="grid gap-4 lg:col-span-2 lg:grid-cols-[1fr_auto] lg:items-end lg:gap-14">
        <p className="max-w-[75ch]">{t.limits(stuck - opened)}</p>
        <a className="button second w-fit" href="/crossings.csv" download="dry-way-home-boulder-five-places.csv">{t.download}</a>
      </div>
    </section>
  );
}
