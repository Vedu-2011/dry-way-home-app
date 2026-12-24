"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { COPY, verdict } from "@/lib/copy";
import { projector } from "@/lib/engine/geometry";
import { answer as solve, cornerMarks, exampleStart, prepare } from "@/lib/engine/route";
import { cityName, distance, schoolName } from "@/lib/format";
import { useLang, usePlan } from "@/lib/store";
import { HALF, type Area, type Pt } from "@/lib/types";
import { SchoolSearch } from "./SchoolSearch";
import { useClock } from "./useClock";
import { Mark } from "./WalkDots";
import { drawTime, frame, keep, MARK, WalkMap, ZoneKey, type View } from "./WalkMap";

/** A location that could be off by more than this many meters is not good enough to start a walk from. */
const ROUGH = 100;

/** On a phone the map is above the words, so a change to it is brought back into view, with no glide. */
const toMap = () => document.querySelector("[role=application]")?.scrollIntoView({ block: "nearest" });

const TONE = { "usual-dry": "text-ink", "dry-found": "text-dry", none: "text-wet", unknown: "text-ink" };

/** The map, the drawing and the answer. With `headline`, it waits behind the headline for one tap. */
export function WalkStage({ area, headline }: { area: Area; headline?: number }) {
  const [lang] = useLang();
  const t = COPY[lang];
  const { plan, save } = usePlan(area.school.id);
  const net = useMemo(() => prepare(area), [area]);
  const example = useMemo(() => exampleStart(net), [net]);
  const marks = useMemo(() => cornerMarks(net), [net]);
  const corners = { total: marks.length, crossing: marks.filter((m) => m.kind !== "clear").length, around: marks.filter((m) => m.kind === "around").length };
  const [showing, setShowing] = useState(false);
  // The front page always opens on its own example, so one tap shows the same walk to everybody.
  const [mine, setMine] = useState<Pt | null>(null);
  const saved = headline === undefined ? plan.start : null;
  const start = mine ?? saved ?? example?.at ?? null;
  const [sx, sy] = start ?? [NaN, NaN];
  const result = useMemo(() => (Number.isNaN(sx) ? null : solve(net, [sx, sy])), [net, sx, sy]);
  const { clock, start: draw, running, done } = useClock(result ? drawTime(result) : 0);
  const [moved, setMoved] = useState<View | null>(null);
  const [locating, setLocating] = useState<"" | "busy" | "no" | "far" | "rough">("");
  const [searching, setSearching] = useState(false);
  // The offline helper sends people here when the page they asked for was never saved on this device.
  const lost = useSyncExternalStore(() => () => {}, () => headline !== undefined && location.search === "?offline=1", () => false);
  const waiting = headline !== undefined && !running;

  const fit = useMemo(() => {
    const pts: Pt[] = [[0, 0]];
    if (!Number.isNaN(sx)) pts.push([sx, sy]);
    for (const r of [result?.usual, result?.dry, result?.maybe]) for (const p of r?.pieces ?? []) pts.push(...p.pts);
    if (!waiting) {
      // The front page's own walk: a little to the right, so a phone has room for the red sign beside the walk.
      const v = frame(pts);
      return keep(headline !== undefined ? { ...v, x: v.x - v.span * 0.07 } : v, area);
    }
    // 24 m to the left, so the phone's picture of the model reaches both edges of the screen.
    const open = frame(pts, 1.58, 0.055);
    return keep({ ...open, x: open.x - 24 }, area);
  }, [result, sx, sy, area, waiting, headline]);
  const view = moved ?? fit;

  useEffect(() => {
    const w = window as { earlyTap?: boolean };
    if (headline === undefined || w.earlyTap) draw();
    w.earlyTap = false;
  }, [headline, draw]);

  // The button goes away when the answer takes its place, so the keyboard and a screen reader move on to the answer.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (headline === undefined || !running) return;
    heading.current?.focus({ preventScroll: true });
    toMap();
  }, [headline, running]);

  const router = useRouter();
  const choose = (p: Pt) => {
    save({ start: p });
    // The front page carries a smaller map. A family's own start gets the full one, so the answer is the same everywhere.
    if (headline !== undefined) return router.push(`/school/${area.school.id}`);
    setMine(p);
    setMoved(null);
    draw();
    toMap();
  };
  const locate = () => {
    if (!navigator.geolocation) return setLocating("no");
    setLocating("busy");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const p = projector(area.school.lat, area.school.lon).toXY(coords.latitude, coords.longitude);
        if (Math.max(Math.abs(p[0]), Math.abs(p[1])) > HALF) return setLocating("far");
        if (coords.accuracy > ROUGH) return setLocating("rough");
        setLocating("");
        choose(p);
      },
      () => setLocating("no"),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };
  const zoom = (f: number) => setMoved(keep({ ...view, span: view.span * f }, area));
  const showAll = () => {
    setShowing(!showing);
    if (showing) return setMoved(null);
    setMoved(keep(frame([[0, 0], ...marks.map((m) => m.at)], 1.2), area));
    toMap();
  };
  const own = mine ?? saved;
  const words = result && verdict(result, lang);
  const id = area.school.id;
  const stays = result?.kind === "usual-dry" || result?.kind === "dry-found";

  return (
    <div className={waiting ? "hero relative flex min-h-svh flex-col overflow-hidden lg:min-h-[clamp(600px,100svh,1000px)]" : "stage"} data-done={done || undefined}>
      <div className={waiting ? "hero-map relative min-h-[250px] flex-1 overflow-hidden lg:absolute lg:inset-y-0 lg:right-0 lg:left-[calc(50%+12px)] lg:rounded-l-[28px]" : "relative h-[52svh] min-h-[300px] bg-land lg:h-svh"}>
        <WalkMap
          className={waiting ? "town-fill" : "h-full w-full bg-land"}
          area={area}
          start={start}
          answer={result}
          view={view}
          onView={setMoved}
          onStart={waiting ? undefined : choose}
          clock={running ? clock : 0}
          lang={lang}
          quiet={waiting}
          corners={showing ? marks : undefined}
          under={70}
        />
        {waiting && <ZoneKey area={area} lang={lang} className="absolute rounded bg-paper px-2 py-1 text-[13px] font-semibold max-lg:top-3 max-lg:right-3 sm:text-[15px] lg:bottom-6 lg:left-6" />}
        {!waiting && (
          <>
            <div className="absolute right-3 bottom-3 grid gap-2">
              <button type="button" className="square" aria-label={t.zoomIn} onClick={() => zoom(0.7)}>+</button>
              <button type="button" className="square" aria-label={t.zoomOut} onClick={() => zoom(1.4)}>−</button>
            </div>
            <div className="absolute bottom-3 left-3 grid justify-items-start gap-1.5">
              <ZoneKey area={area} lang={lang} className="max-lg:hidden rounded bg-paper px-2 py-1 text-[13px] font-semibold" />
              <a className="rounded bg-paper px-2 py-1 text-[13px]" href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>
            </div>
          </>
        )}
      </div>

      {waiting ? (
        <div className="hero-words relative order-first grid px-5 pt-[4.75rem] pb-4 sm:px-6 sm:pt-24 sm:pb-8 lg:order-none lg:min-h-[inherit] lg:content-center lg:py-20">
          {/* On a short phone screen the words shrink with the height, so the map still shows. */}
          <h1 className={`font-display ${lang === "es" ? "max-w-[15ch] text-[min(2.3rem,10vw,4.6svh)] sm:text-[3.4rem] lg:text-[min(4.4vw,8.2svh,4rem)]" : "max-w-[16ch] text-[min(2.6rem,11vw,5.2svh)] sm:text-[4rem] lg:max-w-[14ch] lg:text-[min(5vw,10svh,4.5rem)]"} leading-[0.98] font-black tracking-[-0.035em] text-balance`}>
            {t.headline(headline.toLocaleString("en-US")).map((s, i) => <span key={s} className={`block ${i ? "text-dry" : ""}`}>{s}</span>)}
          </h1>
          <p className="mt-3 max-w-[34ch] text-[min(18px,2.5svh)] leading-snug sm:text-[20px] lg:mt-6 lg:leading-normal">{t.lead}</p>
          {lost && <p role="alert" className="mt-4 max-w-md font-semibold">{t.areaError.offline}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-6 lg:mt-7">
            <button type="button" className="button lg:text-[20px]" onClick={draw}>{t.walkButton}</button>
            {/* A tap that lands before the page's code has loaded is remembered, not lost. */}
            <script dangerouslySetInnerHTML={{ __html: "document.currentScript.previousElementSibling.addEventListener('click',function(){window.earlyTap=true},{once:true})" }} />
            <button type="button" className="link" aria-expanded={searching} onClick={() => setSearching(!searching)}>{t.trySchool}</button>
          </div>
          {searching && <div className="mt-4 max-w-md"><SchoolSearch autoFocus /></div>}
          <p className="mt-2 text-[15px] text-balance max-sm:max-[350px]:text-[14px] sm:mt-5 sm:text-[16px]">{t.before}</p>
        </div>
      ) : (
        <div className="panel grid min-h-[48svh] lg:order-first content-start gap-4 p-5 pb-12 lg:overflow-y-auto lg:pt-28">
          <ZoneKey area={area} lang={lang} className="-mb-2 text-[15px] font-semibold lg:hidden" />
          <div>
            <h1 className="font-semibold">{schoolName(area.school.name)}</h1>
            <p>{cityName(area.school)}</p>
          </div>

          <div aria-live="polite" aria-atomic="true">
            {words ? (
              <div className="grid gap-2" data-testid="result" data-kind={result!.kind}>
                <h2 ref={heading} tabIndex={-1} className={`font-display text-[2.6rem] leading-[0.98] font-black tracking-tight text-balance ${TONE[result!.kind]}`}>{words.title}</h2>
                <p className="text-lg">{words.body}</p>
                {(result!.kind === "none" || (result!.kind === "unknown" && !!result!.usual?.wetLength)) && <p className="text-lg font-semibold">{t.noWay}</p>}
                {stays && <p><strong>{t.notAll.slice(0, t.notAll.indexOf(".") + 1)}</strong>{t.notAll.slice(t.notAll.indexOf(".") + 1)}</p>}
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link href={`/plan/${id}`} className="button">{t.makePlan}</Link>
            <button type="button" className="link" aria-expanded={searching} onClick={() => setSearching(!searching)}>{t.trySchool}</button>
          </div>
          {searching && <SchoolSearch autoFocus />}

          <div className="grid gap-2 rounded-xl bg-peach p-4 text-[16px]">
            <p>{own ? t.tapAgain : example ? t.example[example.picked] : ""}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <button type="button" className="link" onClick={locate} disabled={locating === "busy"}>{locating === "busy" ? t.locating : t.useLocation}</button>
              {result && drawTime(result) > 0 && <button type="button" className="link motion-reduce:hidden" onClick={() => (draw(), toMap())}>{t.again}</button>}
            </div>
            <p aria-live="polite" className={locating && locating !== "busy" ? "font-semibold" : "sr-only"}>
              {locating === "no" ? t.locationNo : locating === "far" ? t.locationFar : locating === "rough" ? t.locationRough : ""}
            </p>
            <p className="text-[15px]">{t.tapPrivate}</p>
          </div>

          <p className="text-[15px]" data-testid="safety">{stays ? t.safetyShort : t.safety}</p>

          {result?.usual && (
            <details>
              <summary className="link w-fit cursor-pointer">{t.streetByStreet}</summary>
              <Steps title={t.usualWalk} route={result.usual} />
              {result.kind === "dry-found" && <Steps title={t.dryWay} route={result.dry!} />}
              {result.maybe && <Steps title={t.maybeWay} route={result.maybe} />}
              {corners.total > 0 && !corners.crossing && <p className="mt-3">{t.corners(corners.crossing, corners.total)}</p>}
            </details>
          )}
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            <Link href={`/letter/${id}`} className="link">{t.writeSchool}</Link>
            <Link href="/method" className="link">{t.methodLink}</Link>
          </div>

          {corners.crossing > 0 && (
            <div className="grid gap-2">
              <p>{t.corners(corners.crossing, corners.total)} {(corners.around > 0 || result!.kind !== "dry-found") && t.around(corners.around, corners.crossing)}</p>
              {showing && (
                <ul className="grid gap-1 text-[15px]">
                  {(["cross", "around", "clear"] as const).map((k) => {
                    const n = marks.filter((m) => m.kind === k).length;
                    return n > 0 && (
                      <li key={k} className="flex items-baseline gap-2">
                        <svg viewBox="0 0 14 14" className="h-4 w-4 shrink-0 self-center" aria-hidden><Mark kind={MARK[k]} x={7} y={7} /></svg>
                        <span><strong className="tabular-nums">{n}</strong> {t.cornerKey[k]}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <button type="button" className="link w-fit" aria-pressed={showing} onClick={showAll}>{showing ? t.hideCorners : t.showCorners}</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Steps({ title, route }: { title: string; route: NonNullable<ReturnType<typeof solve>["usual"]> }) {
  const [lang] = useLang();
  const t = COPY[lang];
  const steps = route.pieces.filter((p) => p.length >= 3 || p.cls !== 0);
  return (
    <div className="mt-3">
      <h3 className="font-semibold">{title}</h3>
      <ol className="mt-1 grid gap-1">
        {steps.map((p, i) => (
          <li key={i} className={p.cls === 1 ? "font-semibold text-wet" : undefined}>
            {p.off ? t.offPath : (p.name ?? t.unnamed)}, {distance(p.length, lang)}, {t.cls[p.cls]}
          </li>
        ))}
      </ol>
    </div>
  );
}
