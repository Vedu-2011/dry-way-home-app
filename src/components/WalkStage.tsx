"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { COPY, verdict } from "@/lib/copy";
import { projector } from "@/lib/engine/geometry";
import { answer as solve, cornersNearby, exampleStart, prepare } from "@/lib/engine/route";
import { cityName, distance, schoolName } from "@/lib/format";
import { useLang, usePlan } from "@/lib/store";
import { HALF, type Area, type Pt } from "@/lib/types";
import { SchoolSearch } from "./SchoolSearch";
import { useClock } from "./useClock";
import { drawTime, frame, keep, progress, WalkMap, ZoneKey, type View } from "./WalkMap";

/** A location that could be off by more than this many meters is not good enough to start a walk from. */
const ROUGH = 100;

const MARK = { "usual-dry": "text-ink", "dry-found": "text-dry", none: "text-wet", unknown: "text-ink" };

/** The map, the drawing and the answer. With `headline`, it waits behind the headline for one tap. */
export function WalkStage({ area, headline, found }: { area: Area; headline?: number; found?: { schools: number; k: number; n: number; dry: number } | null }) {
  const [lang] = useLang();
  const t = COPY[lang];
  const { plan, save } = usePlan(area.school.id);
  const net = useMemo(() => prepare(area), [area]);
  const example = useMemo(() => exampleStart(net), [net]);
  const corners = useMemo(() => cornersNearby(net), [net]);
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
    return keep(waiting ? frame(pts, 1.6, 0.01) : frame(pts), area);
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
  const own = mine ?? saved;
  const words = result && verdict(result, lang);
  const id = area.school.id;

  return (
    <div className={waiting ? "relative h-svh min-h-[560px] overflow-hidden" : "stage"} data-done={done || undefined}>
      <div className={waiting ? "absolute inset-x-0 top-0 h-[50%] lg:left-[50%] lg:h-full" : "relative h-[52svh] min-h-[300px] bg-land lg:h-svh"}>
        <WalkMap
          className="block h-full w-full bg-land"
          area={area}
          start={start}
          answer={result}
          view={view}
          onView={setMoved}
          onStart={waiting ? undefined : choose}
          clock={running ? clock : 0}
          lang={lang}
          quiet={waiting}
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
        <div className="hero absolute inset-0 grid content-end p-5 pb-9 sm:p-10 lg:content-center lg:p-16">
          {/* On a short phone screen the words shrink with the height, so they never cover the "Start" label on the map. */}
          <h1 className={`max-w-[14ch] font-display ${lang === "es" ? "text-[clamp(min(2.9rem,6.2svh),7vw,8.2rem)] max-[340px]:text-[min(2.9rem,5.2svh)]" : "text-[clamp(3.1rem,8.6vw,10rem)] max-[392px]:text-[min(3.1rem,6.2svh)]"} leading-[0.92] font-black tracking-[-0.035em] text-balance`}>
            {t.headline(headline.toLocaleString("en-US")).map((s) => <span key={s} className="block rise">{s}</span>)}
          </h1>
          {lost && <p role="alert" className="mt-4 max-w-md font-semibold">{t.areaError.offline}</p>}
          <div className="mt-7">
            <button type="button" className="button text-[clamp(1.3rem,1.9vw,2.2rem)]" onClick={draw}>{t.walkButton}</button>
            {/* A tap that lands before the page's code has loaded is remembered, not lost. */}
            <script dangerouslySetInnerHTML={{ __html: "document.currentScript.previousElementSibling.addEventListener('click',function(){window.earlyTap=true},{once:true})" }} />
          </div>
        </div>
      ) : (
        <div className="grid content-start gap-5 p-5 pb-12 lg:overflow-y-auto lg:px-8 lg:pt-24">
          <ZoneKey area={area} lang={lang} className="-mb-2 text-[15px] font-semibold lg:hidden" />
          <div>
            <h1 className="font-semibold">{schoolName(area.school.name)}</h1>
            <p>{cityName(area.school)}</p>
          </div>

          <div aria-live="polite">
            {!done && result?.usual ? (
              <>
                <p className="sr-only">{t.drawing}</p>
                <Count {...progress(result, clock)} />
              </>
            ) : words ? (
              <div className="grid gap-2" data-testid="result" data-kind={result!.kind}>
                <h2 className={`font-display text-[2.4rem] leading-none font-black tracking-tight text-balance ${MARK[result!.kind]}`}>{words.title}</h2>
                <p className="text-lg">{words.body}</p>
                {(result!.kind === "none" || (result!.kind === "unknown" && !!result!.usual?.wetLength)) && <p className="text-lg font-semibold">{t.noWay}</p>}
                {(result!.kind === "usual-dry" || result!.kind === "dry-found") && <p className="text-lg font-semibold">{t.notAll}</p>}
                {corners.crossing > 0 && <p>{t.corners(corners.crossing, corners.total)} {(corners.around > 0 || result!.kind !== "dry-found") && t.around(corners.around, corners.crossing)}</p>}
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

              <div className="grid gap-2 rounded-xl bg-peach p-4">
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

              {found && (
                <p>
                  {t.found(found.schools, found.k, found.n, found.dry)} <Link href="/method" className="link">{t.foundLink}</Link>
                </p>
              )}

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
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** The big number that runs while the walk is drawn. */
function Count({ step, meters, dry }: ReturnType<typeof progress> & { dry?: boolean }) {
  const [lang] = useLang();
  return (
    <div aria-hidden className={step === "wet" ? "text-wet" : dry ? "text-dry" : undefined}>
      <p className="font-display text-[clamp(3.6rem,6vw,7rem)] leading-none font-black tracking-tight tabular-nums">{distance(meters, lang)}</p>
      <p className="mt-1 text-lg font-semibold">{COPY[lang].step[step]}</p>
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
