"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { COPY, verdict } from "@/lib/copy";
import { projector } from "@/lib/engine/geometry";
import { answer as solve, cornerMarks, exampleStart, prepare } from "@/lib/engine/route";
import { cityName, distance, schoolName } from "@/lib/format";
import { useLang, usePlan } from "@/lib/store";
import { HALF, type Answer, type Area, type Pt } from "@/lib/types";
import { SchoolSearch } from "./SchoolSearch";
import { useClock } from "./useClock";
import { Mark } from "./WalkDots";
import { drawTime, frame, keep, MARK, progress, WalkMap, ZoneKey, type View } from "./WalkMap";

/** A location that could be off by more than this many meters is not good enough to start a walk from. */
const ROUGH = 100;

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
    return keep(waiting ? frame(pts, 1.62, 0.055) : frame(pts), area);
  }, [result, sx, sy, area, waiting]);
  const view = moved ?? fit;

  useEffect(() => {
    const w = window as { earlyTap?: boolean };
    if (headline === undefined || w.earlyTap) draw();
    w.earlyTap = false;
  }, [headline, draw]);

  const router = useRouter();
  const choose = (p: Pt) => {
    save({ start: p });
    // The front page carries a smaller map. A family's own start gets the full one, so the answer is the same everywhere.
    if (headline !== undefined) return router.push(`/school/${area.school.id}`);
    setMine(p);
    setMoved(null);
    draw();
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
    // On a phone the map is above the words.
    document.querySelector("[role=application]")?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const own = mine ?? saved;
  const words = result && verdict(result, lang);
  const id = area.school.id;

  return (
    <div className={waiting ? "hero relative flex min-h-svh flex-col overflow-hidden lg:min-h-[max(100svh,560px)]" : "stage"} data-done={done || undefined}>
      <div className={waiting ? "relative min-h-[270px] flex-1 lg:absolute lg:inset-y-0 lg:right-0 lg:left-[40%]" : "relative h-[52svh] min-h-[300px] bg-land lg:h-svh"}>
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
          corners={showing && done ? marks : undefined}
          under={70}
        />
        {!waiting && (
          <>
            <div className="absolute right-3 bottom-3 grid gap-2">
              <button type="button" className="square" aria-label={t.zoomIn} onClick={() => zoom(0.7)}>+</button>
              <button type="button" className="square" aria-label={t.zoomOut} onClick={() => zoom(1.4)}>−</button>
            </div>
            <div className="absolute bottom-3 left-3 grid justify-items-start gap-1.5">
              <ZoneKey area={area} lang={lang} className="max-lg:hidden rounded bg-paper px-2 py-1 text-[13px] font-semibold" />
              <a className="rounded bg-paper px-2 py-1 text-xs" href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>
            </div>
          </>
        )}
      </div>

      {waiting ? (
        <div className="relative -mt-2 grid content-end p-5 pt-0 pb-7 sm:p-10 sm:pt-0 lg:mt-0 lg:min-h-svh lg:w-[52%] lg:content-center lg:p-16">
          {/* On a short phone screen the words shrink with the height, so they never cover the "Start" label on the map. */}
          <h1 className={`font-display ${lang === "es" ? "max-w-[15ch] text-[min(2.3rem,10vw,5svh)] sm:text-[3.4rem] lg:text-[min(5.1vw,10svh)]" : "max-w-[16ch] text-[min(2.6rem,11vw,5.6svh)] sm:text-[4rem] lg:max-w-[13ch] lg:text-[min(6vw,11svh)]"} leading-[0.98] font-black tracking-[-0.035em] text-balance`}>
            {t.headline(headline.toLocaleString("en-US")).map((s, i) => <span key={s} className={`block rise ${i ? "text-dry" : ""}`}>{s}</span>)}
          </h1>
          <p className="mt-4 max-w-[34ch] text-[17px] leading-snug sm:text-xl lg:mt-6">{t.lead}</p>
          {lost && <p role="alert" className="mt-4 max-w-md font-semibold">{t.areaError.offline}</p>}
          <div className="mt-5 flex flex-wrap gap-3 lg:mt-7">
            <button type="button" className="button" onClick={draw}>{t.walkButton}</button>
            {/* A tap that lands before the page's code has loaded is remembered, not lost. */}
            <script dangerouslySetInnerHTML={{ __html: "document.currentScript.previousElementSibling.addEventListener('click',function(){window.earlyTap=true},{once:true})" }} />
            <button type="button" className="button second" aria-expanded={searching} onClick={() => setSearching(!searching)}>{t.trySchool}</button>
          </div>
          {searching && <div className="mt-4 max-w-md"><SchoolSearch autoFocus /></div>}
          <p className="mt-4 text-[15px]">{t.before}</p>
        </div>
      ) : (
        <div className="panel grid min-h-[48svh] content-start gap-5 p-5 pb-12 lg:overflow-y-auto lg:px-8 lg:pt-24 xl:pt-10">
          <ZoneKey area={area} lang={lang} className="-mb-2 text-[15px] font-semibold lg:hidden" />
          <div>
            <h1 className="font-semibold">{schoolName(area.school.name)}</h1>
            <p>{cityName(area.school)}</p>
          </div>

          <div aria-live="polite">
            {!done && result?.usual ? (
              <>
                <p className="sr-only">{t.drawing}</p>
                <Count {...progress(result, clock)} answer={result} />
                <p className="mt-5 text-[15px]">{t.safety}</p>
              </>
            ) : words ? (
              <div className="grid gap-2" data-testid="result" data-kind={result!.kind}>
                <h2 className={`font-display text-[2.6rem] leading-[0.98] font-black tracking-tight text-balance ${TONE[result!.kind]}`}>{words.title}</h2>
                <p className="text-lg">{words.body}</p>
                {(result!.kind === "none" || (result!.kind === "unknown" && !!result!.usual?.wetLength)) && <p className="text-lg font-semibold">{t.noWay}</p>}
                {(result!.kind === "usual-dry" || result!.kind === "dry-found") && <p className="font-semibold">{t.notAll}</p>}
              </div>
            ) : null}
          </div>

          {(done || !result?.usual) && (
            <>
              <div className="flex flex-wrap gap-3">
                <Link href={`/plan/${id}`} className="button">{t.makePlan}</Link>
                <button type="button" className="button second" aria-expanded={searching} onClick={() => setSearching(!searching)}>{t.trySchool}</button>
              </div>
              {searching && <SchoolSearch autoFocus />}

              <div className="grid gap-2 rounded-xl bg-peach p-4 text-[16px]">
                <p>{own ? t.tapAgain : example ? t.example[example.picked] : ""}</p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <button type="button" className="link" onClick={locate} disabled={locating === "busy"}>{locating === "busy" ? t.locating : t.useLocation}</button>
                  <button type="button" className="link" onClick={draw}>{t.again}</button>
                </div>
                <p aria-live="polite" className={locating && locating !== "busy" ? "font-semibold" : "sr-only"}>
                  {locating === "no" ? t.locationNo : locating === "far" ? t.locationFar : locating === "rough" ? t.locationRough : ""}
                </p>
                <p className="text-[15px]">{t.tapPrivate}</p>
              </div>

              <p className="text-[15px]" data-testid="safety">{t.safety}</p>

              {result?.usual && (
                <details>
                  <summary className="link w-fit cursor-pointer">{t.streetByStreet}</summary>
                  <Steps title={t.usualWalk} route={result.usual} />
                  {result.kind === "dry-found" && <Steps title={t.dryWay} route={result.dry!} />}
                  {result.maybe && <Steps title={t.maybeWay} route={result.maybe} />}
                  {corners.total > 0 && !corners.crossing && <p className="mt-3">{t.corners(corners.crossing, corners.total)}</p>}
                </details>
              )}
              <Link href={`/letter/${id}`} className="link w-fit">{t.writeSchool}</Link>
              <Link href="/method" className="link w-fit">{t.methodLink}</Link>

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
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** The big number that runs while the walk is drawn. */
function Count({ step, meters, dry, answer }: ReturnType<typeof progress> & { dry?: boolean; answer: Answer }) {
  const [lang] = useLang();
  const t = COPY[lang];
  const rows = streetsSoFar(answer, step, meters);
  return (
    <div aria-hidden className={`grid content-start rounded-xl p-5 text-paper transition-colors duration-300 lg:p-6 ${step === "wet" ? "bg-wet" : dry ? "bg-dry" : "bg-ink"}`}>
      <p className="font-display text-[clamp(3.6rem,5.4vw,7rem)] leading-none font-black tracking-tight tabular-nums">{distance(meters, lang)}</p>
      <p className="mt-1 text-lg font-semibold">{t.step[step]}</p>
      <Strip answer={answer} step={step} meters={meters} />
      <ol className="mt-5 grid gap-1 text-[17px] font-semibold max-lg:hidden">
        {rows.map((r, i) => (
          <li key={i} className={`street -mx-2.5 flex justify-between gap-4 rounded-md px-2.5 py-1.5 ${r.wet ? "bg-paper text-wet" : ""}`}>
            <span>{r.name ?? t.unnamed}</span>
            <span className="whitespace-nowrap tabular-nums">{distance(r.length, lang)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The whole walk as one line, filling as it is drawn. In the zone step only the stretches inside the zone stay lit. */
function Strip({ answer, step, meters }: { answer: Answer; step: ReturnType<typeof progress>["step"]; meters: number }) {
  const route = step === "detour" ? (answer.dry ?? answer.maybe) : answer.usual;
  if (!route?.length) return null;
  const spans = route.pieces.map((p, i) => ({ cls: p.cls, length: p.length, from: route.pieces.slice(0, i).reduce((sum, q) => sum + q.length, 0) }));
  return (
    <svg viewBox={`0 0 ${route.length} 10`} preserveAspectRatio="none" className="mt-5 h-2.5 w-full rounded-[3px]">
      <rect width={route.length} height="10" fill="var(--paper)" fillOpacity="0.24" />
      {step === "wet" ? spans.filter((s) => s.cls === 1).map((s) => <rect key={s.from} x={s.from} width={s.length} height="10" fill="var(--paper)" />) : <rect width={Math.min(meters, route.length)} height="10" fill="var(--paper)" />}
    </svg>
  );
}

/** The streets the drawing has reached, neighbors with one name joined. As many as fit beside the map. */
function streetsSoFar(a: Answer, step: ReturnType<typeof progress>["step"], meters: number) {
  const route = step === "detour" ? (a.dry ?? a.maybe) : a.usual;
  const rows: { name: string | null; wet: boolean; length: number }[] = [];
  let from = 0;
  for (const p of route?.pieces ?? []) {
    if (step !== "wet" && from >= meters) break;
    const length = step === "wet" ? p.length : Math.min(p.length, meters - from);
    from += p.length;
    if (p.off) continue;
    const wet = step === "wet" && p.cls === 1;
    const last = rows.at(-1);
    if (last && last.name === (p.name ?? null) && last.wet === wet) last.length += length;
    else if (length >= 3) rows.push({ name: p.name ?? null, wet, length });
  }
  return rows.slice(0, 9);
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
