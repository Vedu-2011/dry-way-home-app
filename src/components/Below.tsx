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
  const keys = h.city.keys.map((k, i) => <li key={k} className="flex items-center gap-2"><span aria-hidden className={`h-4 w-4 shrink-0 rounded-full ${i ? "bg-wet" : "bg-dry"}`} />{k}</li>);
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
            {/* A pale road in a corner would melt into the page, so the edge is a little darker. */}
            <span aria-hidden className="absolute inset-0 rounded-[22px] shadow-[inset_0_0_44px_rgb(110_70_14/0.5)] max-sm:hidden" />
            {SPOTS.map((s, i) => (["wide", "near"] as const).map((k) => (
              <span key={k + i} aria-hidden style={{ left: `${s[k][0]}%`, top: `${s[k][1]}%` }} className={`pin absolute -translate-1/2 ${PINS[i]} ${k === "wide" ? "max-sm:hidden" : "sm:hidden"}`}>{i + 1}</span>
            )))}
            <span aria-hidden className="tag absolute top-3 right-3 lg:top-[27%] lg:right-auto lg:left-[74.5%]">{STEPS_SCHOOL}</span>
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

      <section data-testid="national" className="band night overflow-hidden bg-deep text-paper">
        <div className="wrap columns relative items-center gap-y-12">
          <h2 className="lg:col-span-6">
            <span className="count block">{near}%</span>{" "}
            <span className="mid mt-8 block max-w-[30ch]">{t.near} {t.nearIn(inside)}</span>
          </h2>
          <Circles near={near} inside={inside} />
        </div>
      </section>

      <section className="relative flex flex-col bg-[#e9c283] lg:block lg:aspect-[2400/1420]">
        <div className="relative lg:absolute lg:inset-0 max-lg:order-2">
          <picture>
            <source media="(min-width: 1024px)" srcSet="/model/aerial.webp" width={2400} height={1420} />
            <img src="/model/aerial-phone.webp" width={1000} height={1120} loading="lazy" alt={h.city.alt(city.open)} className="block h-auto w-full" />
          </picture>
          <div aria-hidden className="absolute inset-0 max-lg:hidden" style={{ background: "radial-gradient(ellipse 56% 82% at 17% 32%, #efcb8f 58%, transparent)" }} />
          <span aria-hidden className="pin absolute top-[50.24%] left-[68.15%] -translate-1/2 bg-ink lg:top-[69.63%] lg:left-[85.41%]">?</span>
          <span aria-hidden className="tag absolute top-[50.24%] left-[68.15%] -translate-x-1/2 -translate-y-[calc(100%+36px)] lg:top-[69.63%] lg:left-[85.41%]">{h.city.piece(city.feet)}</span>
          <span aria-hidden className="tag absolute top-[72%] left-[61%] -translate-x-1/2 lg:top-[92%] lg:left-[80.4%]">{t.school}</span>
          <ul className="absolute bottom-3 left-5 flex gap-x-4 rounded-[7px] bg-paper px-3 py-1.5 text-[15px] font-semibold whitespace-nowrap max-[350px]:left-2 max-[350px]:gap-x-2.5 max-[350px]:px-2 max-[350px]:text-[14px] lg:hidden">{keys}</ul>
        </div>
        <div className="wrap columns relative max-lg:py-16 lg:pt-[clamp(64px,8vw,116px)]" style={{ fontSize: "clamp(18px, 1.4vw, 20px)" }}>
          <div className="grid gap-6 lg:col-span-5">
            <h2 className="big">{h.city.title(city.feet).map((s) => <span key={s}>{s}</span>)}</h2>
            <p>{h.city.text(city.stuck, city.open)}</p>
            <Link href="/city#look-first" className="button w-fit">{h.city.link}</Link>
            <ul className="small flex w-fit flex-wrap gap-x-6 gap-y-1 rounded-[7px] bg-paper px-4 py-2 font-semibold max-lg:hidden">{keys}</ul>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap columns !gap-y-10 lg:grid-rows-[auto_auto_1fr]">
          <h2 className="big lg:col-span-5">{h.limits.title.map((s) => <span key={s}>{s}</span>)}</h2>
          <div className="limit lg:col-span-5 lg:col-start-1">
            <Scene />
            <h3 className="mid self-center">{h.limits.near.title}</h3>
            <p>{h.limits.near.text(schools, crosses.k, crosses.n)}</p>
          </div>
          {/* The walks from the sample that crossed, one small person each. The dark ones have a way around, or the map can’t tell. */}
          <figure className="grid content-center gap-7 rounded-[22px] bg-wet p-6 text-paper shadow-[0_24px_50px_rgb(92_30_10/0.3)] max-lg:order-last sm:p-12 lg:col-span-6 lg:col-start-7 lg:row-span-3 lg:row-start-1">
            <h3 className="mid">{h.limits.none.title}</h3>
            <p className="tally pt-2">{h.limits.count(none, crosses.k)} <span className="mid mt-5 block whitespace-normal">{h.limits.none.count}</span></p>
            <div aria-hidden className="walkers">
              {Array.from({ length: crosses.k }, (_, i) => <svg key={i} viewBox="-13 -22 28 41" className={i < none ? "text-paper" : "text-[#7c1403]"}><Walker /></svg>)}
            </div>
            <figcaption className="grid gap-3">
              <span className="text-balance">{h.limits.none.text}</span>
              <Link href={`/school/${NO_WAY}`} className="link w-fit text-balance">{t.nearNone}</Link>
            </figcaption>
          </figure>
          <div className="limit lg:col-span-5 lg:col-start-1">
            <Scene flooded />
            <h3 className="mid self-center">{h.limits.out.title}</h3>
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
        <p className="flex gap-x-6">
          <Link href="/method" className="link">{t.methodLink}</Link>
          <Link href="/privacy" className="link" prefetch={false}>{t.privacyLink}</Link>
        </p>
      </footer>
    </>
  );
}

/** A corner of a made-up map: a walk beside the zone, or water on a street the zone doesn't reach. */
function Scene({ flooded }: { flooded?: boolean }) {
  const roads = "M34-4V100M-4 62H100";
  return (
    <svg viewBox="0 0 96 96" aria-hidden className="w-full rounded-2xl shadow-[0_10px_22px_rgb(92_62_14/0.25)]">
      <path d="M0 0H96V96H0Z" fill="var(--land)" />
      <path d={flooded ? "M74-2C68 8 82 16 98 20V-2Z" : "M66-2C58 22 78 38 68 58S76 84 72 98H98V-2Z"} fill="var(--zone)" stroke="var(--bank)" strokeWidth={2} />
      <path d={roads} fill="none" stroke="var(--shade)" strokeWidth={13} transform="translate(1.5 2)" />
      <path d={roads} fill="none" stroke="var(--street)" strokeWidth={13} />
      {[[8, 10], [8, 32], [50, 12], [50, 34], [8, 76], [50, 76]].map(([x, y]) => (
        <g key={`${x} ${y}`}><path d={`M${x + 2} ${y + 3}h14v12h-14z`} fill="var(--shade)" /><path d={`M${x} ${y}h14v12h-14z`} fill="var(--paper)" /></g>
      ))}
      {flooded ? (
        <>
          <path d="M14 63C16 53 30 57 38 54S62 52 72 58 82 70 68 71 44 69 34 72 12 72 14 63Z" fill="#62b8ea" stroke="#fff" strokeWidth={2.5} />
          <path d="M24 63q4-4 8 0t8 0M48 63q4-4 8 0t8 0" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M8 62H34V10" fill="none" stroke="#fff" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8 62H34V10" fill="none" stroke="var(--ink)" strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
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
    }, { threshold: 0.15 });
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
        <span className="sm:basis-full">{w.note(inZone + close)}:</span>
        {[inZone, close, 100 - inZone - close].map((n, i) => (
          <span key={i} className="flex items-center gap-2"><svg viewBox="-26 -26 52 52" className="h-6 w-6" aria-hidden><circle r={25} fill={colors[i]} /><House kind={i} /></svg>{n} {w.key[i]}</span>
        ))}
      </figcaption>
    </figure>
  );
}
