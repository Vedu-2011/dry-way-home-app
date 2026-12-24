"use client";
import Link from "next/link";
import { useEffect, useRef, type CSSProperties } from "react";
import { COPY } from "@/lib/copy";
import { distance } from "@/lib/format";
import { useLang } from "@/lib/store";
import { SchoolSearch } from "./SchoolSearch";

/** A school with no way around, from the ones that ship with the site. */
const NO_WAY = "317122002477";
/** The school in the picture of the steps, from data/steps-walk.json. */
const STEPS_SCHOOL = "Bel Aire Park Elementary, Napa";
/** The school in the last picture, the same one the search box gives as its example. */
const TRY_SCHOOL = "Washington Elementary, Boise";
const PINS = ["bg-ink", "bg-wet", "bg-dry"];
/** Where each step is in its picture, in percent: the phone's picture is a closer crop. Made with scripts/hero/render.py. */
const SPOTS = [
  { wide: [24.2, 85.5], near: [15.4, 85.5] },
  { wide: [42.5, 70.8], near: [43.2, 70.8] },
  { wide: [35, 40.1], near: [31.8, 40.1] },
];

interface Props {
  near: number;
  inside: number;
  schools: number;
  none: number;
  crosses: { k: number; n: number };
  steps: { wet: number; dry: number };
  city: { feet: number; stuck: number; open: number };
}

/** Everything under the walk, in the order written down in docs/look-v3/ORDER.md. */
export function Below({ near, inside, schools, crosses, none, steps, city }: Props) {
  const [lang] = useLang();
  const t = COPY[lang];
  const h = t.home;
  const pages = lang === "es" ? ["es", "en"] : ["en", "es"];
  return (
    <>
      <section className="band overflow-hidden bg-[#f3d9a4]">
        <div className="wrap columns items-center gap-y-12">
          <div className="grid gap-6 lg:col-span-5">
            <h2 className="big">{h.plan.title.map((s) => <span key={s}>{s}</span>)}</h2>
            <p>{h.plan.text}</p>
            <Link href="/plan/080249000128" className="button w-fit">{h.plan.open}</Link>
            <p className="small">{h.plan.note}</p>
          </div>
          <div className="plan-pages relative lg:col-span-6 lg:col-start-7">
            <img src={`/plan-${pages[1]}.webp`} width={1428} height={1848} loading="lazy" alt="" className="back sheet-picture absolute top-0 right-[3%] w-[84%] rotate-[4.5deg]" />
            <img src={`/plan-${pages[0]}.webp`} width={1428} height={1848} loading="lazy" alt={h.plan.alt} className="front sheet-picture relative mt-8 w-[91%] -rotate-[1.5deg]" />
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap grid gap-8 lg:gap-10">
          <h2 className="big max-w-[14ch]">{h.steps.title}</h2>
          <div className="relative max-sm:-mx-5">
            <picture>
              <source media="(min-width: 640px)" srcSet="/model/steps.webp" width={2400} height={1152} />
              <img src="/model/steps-phone.webp" width={1000} height={727} loading="lazy" alt={h.steps.alt(STEPS_SCHOOL)} className="block h-auto w-full sm:rounded-[22px] sm:shadow-[0_24px_50px_rgb(92_62_14/0.28)]" />
            </picture>
            {SPOTS.map((s, i) => (["wide", "near"] as const).map((k) => (
              <span key={k + i} aria-hidden style={{ left: `${s[k][0]}%`, top: `${s[k][1]}%` }} className={`pin absolute -translate-1/2 ${PINS[i]} ${k === "wide" ? "max-sm:hidden" : "sm:hidden"}`}>{i + 1}</span>
            )))}
            <span aria-hidden className="tag absolute top-3 right-3 sm:top-[27%] sm:right-auto sm:left-[74.5%]">{STEPS_SCHOOL}</span>
          </div>
          <ol className="columns gap-y-8">
            {h.steps.list(distance(steps.wet, lang), distance(steps.dry, lang)).map(([title, text], i) => (
              <li key={title} className="grid grid-cols-[44px_1fr] content-start items-start gap-x-4 gap-y-1.5 lg:col-span-4">
                <span aria-hidden className={`pin ${PINS[i]}`}>{i + 1}</span>
                <h3 className="mid self-center">{title}</h3>
                <p className="col-start-2">{text}</p>
              </li>
            ))}
          </ol>
          <p className="small max-w-[88ch]">{h.steps.note}</p>
        </div>
      </section>

      <section data-testid="national" className="band bg-deep text-paper">
        <div className="wrap columns items-center gap-y-12">
          <h2 className="lg:col-span-6">
            <span className="count block">{near}%</span>{" "}
            <span className="mid mt-8 block max-w-[30ch]">{t.near} {t.nearIn(inside)}</span>
          </h2>
          <Circles near={near} inside={inside} />
        </div>
      </section>

      <section className="relative bg-[#e9c283] lg:aspect-[2400/1420]">
        <div className="relative lg:absolute lg:inset-0 max-lg:order-2">
          <picture>
            <source media="(min-width: 1024px)" srcSet="/model/aerial.webp" width={2400} height={1420} />
            <img src="/model/aerial-phone.webp" width={1000} height={1120} loading="lazy" alt={h.city.alt(city.open)} className="block h-auto w-full" />
          </picture>
          <div aria-hidden className="absolute inset-0 max-lg:hidden" style={{ background: "radial-gradient(ellipse 56% 82% at 17% 32%, #efcb8f 58%, transparent)" }} />
          <span aria-hidden className="absolute top-[50.24%] left-[68.15%] h-11 w-11 -translate-1/2 rounded-full border-4 border-white shadow-[0_0_0_4px_var(--ink)] lg:top-[69.63%] lg:left-[85.41%]" />
          <span aria-hidden className="tag absolute top-[50.24%] left-[68.15%] -translate-x-1/2 -translate-y-[calc(100%+36px)] lg:top-[69.63%] lg:left-[85.41%]">{h.city.piece(city.feet)}</span>
          <span aria-hidden className="tag absolute top-[72%] left-[61%] -translate-x-1/2 lg:top-[92%] lg:left-[80.4%]">{t.school}</span>
        </div>
        <div className="wrap columns relative max-lg:py-16 lg:pt-[clamp(64px,8vw,116px)]" style={{ fontSize: "clamp(18px, 1.4vw, 20px)" }}>
          <div className="grid gap-6 lg:col-span-5">
            <h2 className="big">{h.city.title.map((s) => <span key={s}>{s}</span>)}</h2>
            <p>{h.city.text(city.stuck, city.feet, city.open)}</p>
            <Link href="/city#look-first" className="button w-fit">{h.city.link}</Link>
            <ul className="small flex w-fit flex-wrap gap-x-6 gap-y-1 font-semibold max-lg:order-first max-lg:-mt-6 lg:rounded-[7px] lg:bg-paper lg:px-4 lg:py-2">
              {h.city.keys.map((k, i) => <li key={k} className="flex items-center gap-2"><span aria-hidden className={`h-4 w-4 rounded-full ${i ? "bg-wet" : "bg-dry"}`} />{k}</li>)}
            </ul>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap columns !gap-y-10 lg:grid-rows-[auto_auto_1fr]">
          <h2 className="big lg:col-span-5">{h.limits.title.map((s) => <span key={s}>{s}</span>)}</h2>
          <div className="grid content-start gap-3 lg:col-span-5 lg:col-start-1">
            <h3 className="mid">{h.limits.near.title}</h3>
            <p>{h.limits.near.text(schools, crosses.k, crosses.n)}</p>
          </div>
          {/* The walks from the sample that crossed, one small person each. The dark ones have a way around. */}
          <figure className="grid content-center gap-7 rounded-[22px] bg-wet p-6 text-paper shadow-[0_24px_50px_rgb(92_30_10/0.3)] sm:p-12 lg:col-span-6 lg:col-start-7 lg:row-span-3 lg:row-start-1">
            <p className="tally pt-2">{h.limits.count(none, crosses.k)} <span className="mid mt-5 block whitespace-normal">{h.limits.none.title}</span></p>
            <div aria-hidden className="walkers">
              {Array.from({ length: crosses.k }, (_, i) => <svg key={i} viewBox="-13 -22 28 41" className={i < none ? "text-paper" : "text-[#7c1403]"}><Walker /></svg>)}
            </div>
            <figcaption className="grid gap-3">
              <span className="text-balance">{h.limits.none.text}</span>
              <Link href={`/school/${NO_WAY}`} className="link w-fit text-balance">{t.nearNone}</Link>
            </figcaption>
          </figure>
          <div className="grid content-start gap-3 lg:col-span-5 lg:col-start-1">
            <h3 className="mid">{h.limits.out.title}</h3>
            <p>{h.limits.out.text}</p>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-[#e9c283] lg:aspect-[2400/1120]">
        <div className="relative lg:absolute lg:inset-0">
          <picture>
            <source media="(min-width: 1024px)" srcSet="/model/try.webp" width={2400} height={1120} />
            <img src="/model/try-phone.webp" width={1000} height={680} loading="lazy" alt="" className="block h-auto w-full" />
          </picture>
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-b from-transparent to-[#e9c283] lg:hidden" />
          <span aria-hidden className="tag absolute top-[66.5%] left-[50.95%] -translate-x-1/2 lg:top-[58%] lg:left-[75.8%]">{TRY_SCHOOL}</span>
        </div>
        <div className="wrap columns relative max-lg:-mt-9 max-lg:pb-16 lg:h-full lg:items-center" style={{ fontSize: "clamp(18px, 1.4vw, 20px)" }}>
          <div className="grid gap-6 rounded-[22px] bg-paper p-6 shadow-[0_30px_60px_rgb(60_38_4/0.4)] sm:p-12 lg:col-span-6">
            <h2 className="big">{h.try.title}</h2>
            <SchoolSearch label={h.try.label} />
            <p className="small">{h.try.note}</p>
          </div>
        </div>
      </section>
      <footer className="wrap small flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-8">
        <p>{h.try.data} <a className="link" href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a></p>
        <Link href="/method" className="link">{t.methodLink}</Link>
      </footer>
    </>
  );
}

/** A small person walking. */
function Walker() {
  return (
    <>
      <circle cx={2} cy={-15} r={4.6} fill="currentColor" />
      <path d="M1-7 0 3 6 9 7 17M0 3-4 10-10 16M1-6-6-3-8 3M1-6 6-1 12 0" fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

/** A small house on a circle. The dark circles get a pale one, so they can be told from the ground. */
const House = ({ kind }: { kind: number }) => <path d="M-10 9V-2L0-11 10-2V9H3V2H-3V9Z" fill={kind === 2 ? "#7fb0cc" : "#0c466b"} />;

/** 100 schools, colored once when they are first seen. */
function Circles({ near, inside }: { near: number; inside: number }) {
  const [lang] = useLang();
  const w = COPY[lang].home.why;
  const box = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = box.current!;
    const eye = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        el.removeAttribute("data-wait");
        eye.disconnect();
      } else el.setAttribute("data-wait", "");
    }, { threshold: 0.35 });
    eye.observe(el);
    return () => eye.disconnect();
  }, []);
  const inZone = Math.round(inside);
  const close = Math.round(near) - inZone;
  const colors = ["#ffb04d", "#62b8ea", "#093a5a"];
  const kind = (i: number) => (i < inZone ? 0 : i < inZone + close ? 1 : 2);
  return (
    <figure className="grid gap-6 lg:col-span-6">
      <svg ref={box} viewBox="0 0 588 588" className="circles w-full" role="img" aria-label={w.chart(100 - inZone - close, close, inZone)}>
        <defs><circle id="spot" r={25} /></defs>
        {Array.from({ length: 100 }, (_, i) => (
          <g key={i} transform={`translate(${(i % 10) * 59 + 28} ${Math.floor(i / 10) * 59 + 28})`}>
            <use href="#spot" style={{ "--c": colors[kind(i)], "--i": i } as CSSProperties} />
            <House kind={kind(i)} />
          </g>
        ))}
      </svg>
      <figcaption className="small flex flex-wrap items-center gap-x-6 gap-y-1.5 font-semibold max-sm:flex-col max-sm:items-start">
        <span className="sm:basis-full">{w.note}:</span>
        {[inZone, close, 100 - inZone - close].map((n, i) => (
          <span key={i} className="flex items-center gap-2"><svg viewBox="-26 -26 52 52" className="h-6 w-6" aria-hidden><circle r={25} fill={colors[i]} /><House kind={i} /></svg>{n} {w.key[i]}</span>
        ))}
      </figcaption>
    </figure>
  );
}
