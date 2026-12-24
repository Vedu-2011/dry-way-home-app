"use client";
import Link from "next/link";
import { COPY } from "@/lib/copy";
import { day, schoolName } from "@/lib/format";
import { useLang } from "@/lib/store";
import { SchoolSearch } from "./SchoolSearch";

interface Row { id: string; name: string; inZone: number; corners: number; cross: number; around: number; read: string }

/** One city's schools, most crossings first, so the people who run them know which walks to go and look at. */
export function CityList({ city, state, schools, missing }: { city: string; state: string; schools: Row[]; missing: string[] }) {
  const [lang] = useLang();
  const t = COPY[lang].city;
  const listed = schools.filter((s) => s.corners > 0);
  const some = listed.filter((s) => s.cross + s.around > 0);
  const none = listed.filter((s) => s.cross + s.around === 0);
  const noCorner = schools.filter((s) => !s.corners);
  const outside = some.filter((s) => s.inZone === 0).length;
  return (
    <main className="mx-auto grid max-w-5xl gap-10 px-5 pt-24 pb-20 sm:px-8 lg:pt-32">
      <div className="grid gap-5">
        <h1 className="max-w-[19ch] font-display text-[clamp(2.6rem,7vw,5.2rem)] leading-[0.95] font-black tracking-tight text-balance">{t.title(some.length, schools.length, city)}</h1>
        <p className="max-w-[56ch] text-lg">{t.lead(outside, some.length)}</p>
        <a className="button second w-fit" href="/city.csv" download={`dry-way-home-${city.toLowerCase()}-${state.toLowerCase()}.csv`}>{t.download}</a>
      </div>

      <ol className="grid gap-x-10 gap-y-5 md:grid-cols-2">
        {some.map((s) => {
          const crossing = s.cross + s.around;
          return (
            <li key={s.id}>
              <Link href={`/school/${s.id}`} className="grid gap-1.5 rounded-lg p-2 -m-2 hover:bg-peach">
                <span className="font-semibold underline decoration-2 underline-offset-3">{schoolName(s.name)}</span>
                <span aria-hidden className="block h-4 overflow-hidden rounded-[4px] bg-land">
                  <span className="block h-full bg-wet" style={{ width: `${(100 * crossing) / s.corners}%` }} />
                </span>
                <span className="text-[15px]">{t.row(crossing, s.corners)} {t.ways(s.around, crossing)} {s.inZone === 1 && <strong>{t.inZone}</strong>}</span>
              </Link>
            </li>
          );
        })}
      </ol>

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
        {t.read(day(schools[0].read, lang)).map((p) => <p key={p}>{p}</p>)}
        <Link href="/method" className="link w-fit">{COPY[lang].methodLink}</Link>
      </section>
      <section className="grid max-w-2xl gap-3 rounded-xl bg-peach p-5">
        <h2 className="font-display text-2xl font-extrabold tracking-tight">{t.next}</h2>
        <SchoolSearch />
      </section>
    </main>
  );
}
