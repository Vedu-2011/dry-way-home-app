"use client";
import Link from "next/link";
import { useEffect, useId, useMemo, useState } from "react";
import { COPY, placeNote, verdict } from "@/lib/copy";
import { planList, planStreets, suggested, type PlanPlace } from "@/lib/engine/plan";
import { answer, exampleStart, gapsNearby, prepare } from "@/lib/engine/route";
import { cityName, day, schoolName } from "@/lib/format";
import { forgetOffline, keepOffline, onErased } from "@/lib/offline";
import { forgetPlan, rememberPlan, useLang, usePlan } from "@/lib/store";
import type { Area } from "@/lib/types";
import { frame, keep, WalkMap, ZoneKey } from "./WalkMap";
import { useTab } from "./useTab";

/** A chosen place is stored by name. A written-in place starts with this mark. */
const OWN = "other:";
const said = (v: string) => (v.startsWith(OWN) ? v.slice(OWN.length) : v);

export function PlanSheet({ area }: { area: Area }) {
  const [lang] = useLang();
  const t = COPY[lang];
  const { plan, save } = usePlan(area.school.id);
  const [note, setNote] = useState("");
  const [kept, setKept] = useState(false);
  useEffect(() => {
    let live = true;
    rememberPlan(area.school.id);
    keepOffline(area).then((ok) => live && setKept(ok));
    const off = onErased((id) => id === area.school.id && setKept(false));
    return () => {
      live = false;
      off();
    };
  }, [area]);
  const net = useMemo(() => prepare(area), [area]);
  const start = plan.start ?? exampleStart(net)?.at ?? null;
  const [sx, sy] = start ?? [NaN, NaN];
  const result = useMemo(() => (Number.isNaN(sx) ? null : answer(net, [sx, sy])), [net, sx, sy]);
  const { places: spots, cut } = useMemo(() => planList(net), [net]);
  // A first plan, ready to print. A place is filled in only if its own shortest walk stays outside the zone.
  const indoor = useMemo(() => suggested(spots), [spots]);
  const meet = plan.meet ?? indoor.find((s) => s.name !== plan.second)?.name ?? "";
  const second = plan.second ?? indoor.find((s) => s.name !== meet)?.name ?? "";
  const filled = +(plan.meet === null && !!meet) + +(plan.second === null && !!second);
  const lacking = (plan.meet === null && !meet) || (plan.second === null && !second);
  const streets = useMemo(() => planStreets(net, result), [net, result]);
  const gaps = useMemo(() => gapsNearby(net), [net]);
  const shared = streets.shared.length > 0 && t.avoidShared(streets.shared.join(", "), result?.kind === "usual-dry");
  const view = useMemo(() => {
    const routes = [result?.usual, result?.dry, result?.maybe];
    return keep(frame([[0, 0], ...(start ? [start] : []), ...routes.flatMap((r) => r?.pieces.flatMap((p) => p.pts) ?? [])], 1.45, -0.03), area);
  }, [result, start, area]);
  const words = result && verdict(result, lang);
  const school = schoolName(area.school.name);
  useTab(`${t.planTitle}: ${school}`);

  const share = async () => {
    const contacts = plan.contacts.filter((c) => c.who || c.phone).map((c) => `${c.who} ${c.phone}`.trim());
    // A place whose shortest walk crosses, or that I can't check, never leaves this page without saying so.
    const named = (v: string) => {
      const spot = spots.find((s) => s.name === v);
      return !said(v) ? "____" : spot?.clear ? v : `${said(v)} (${spot ? placeNote(spot, lang) : t.spotOwn})`;
    };
    const text = [
      t.shareFor(school),
      `${t.stay}: ${plan.pickup || "____"}`,
      `${t.meet}: ${named(meet)}`,
      `${t.second}: ${named(second)}`,
      ...(streets.all.length ? [`${t.avoid}: ${streets.all.join(", ")}`] : gaps ? [] : [t.avoidNone]),
      ...(shared ? [shared] : []),
      ...(gaps ? [t.avoidGaps] : []),
      ...(plan.office ? [`${t.office}: ${plan.office}`] : []),
      ...contacts,
      ...t.rule,
      t.safety,
    ].join("\n");
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setNote(t.copied);
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setNote(t.copyFail);
    }
  };
  const contact = (i: number, change: { who?: string; phone?: string }) =>
    save({ contacts: plan.contacts.map((c, j) => (i === j ? { ...c, ...change } : c)) });

  return (
    <main className="sheet mx-auto grid max-w-3xl gap-7 px-5 pt-24 pb-16 sm:px-8 lg:max-w-6xl lg:grid-cols-[1.1fr_1fr] lg:gap-x-14 lg:pt-28">
      <div className="lg:col-span-2">
        <h1 className="font-display text-[clamp(3rem,8vw,6.5rem)] leading-[0.92] font-black tracking-[-0.035em] print:text-[26pt]">{t.planTitle}</h1>
        <p className="mt-2 text-lg font-semibold print:mt-1 print:text-[12pt]">{school}, {cityName(area.school)}</p>
      </div>

      <div className="no-print flex flex-wrap gap-3 lg:col-span-2">
        <button type="button" className="button" onClick={() => window.print()}>{t.print}</button>
        <button type="button" className="button second" onClick={share}>{t.share}</button>
        <p role="status" className="w-full empty:hidden">{note}</p>
        <p role="status" className="w-full font-semibold empty:hidden" data-testid="offline">{kept && t.offlineReady}</p>
      </div>

      <section className="lg:col-start-2">
        <label className="grid gap-2 print:gap-0">
          <span className="heading">{t.stay}</span>
          <input className="field" autoComplete="off" placeholder={t.who} value={plan.pickup} onChange={(e) => save({ pickup: e.target.value })} />
        </label>
        <p className="mt-2 text-[15px] print:mt-0 print:text-[9.5pt]">{t.stayWhy}</p>
      </section>

      <section className="grid gap-5 lg:col-start-2 print:grid-cols-2 print:gap-4">
        <Place label={t.meet} value={meet} spots={spots} onChange={(meet) => save({ meet })} />
        <Place label={t.second} value={second} spots={spots} onChange={(second) => save({ second })} />
        <p className="text-[15px] print:col-span-2 print:text-[9.5pt]">{filled > 0 && `${t.suggested(filled)} `}{!spots.length ? t.spotsNone : lacking && !meet && !second ? t.spotsWet : `${lacking ? `${indoor.length ? t.spotsOne : t.spotsPick} ` : ""}${t.askFirst}`}{cut && (lacking || !spots.length) && ` ${t.spotsCut}`}</p>
      </section>

      <section className="grid content-start gap-5 sm:grid-cols-[3fr_2fr] lg:col-start-1 lg:row-span-6 lg:row-start-3 lg:grid-cols-1 print:grid-cols-2 print:gap-4">
        <div className="grid content-start gap-2 print:gap-1">
          <WalkMap className="aspect-[5/4] w-full lg:aspect-square rounded-xl bg-land print:h-[68mm]" area={area} start={start} answer={result} view={view} clock={Infinity} lang={lang} flat />
          <ZoneKey area={area} lang={lang} className="text-[15px] print:text-[9.5pt]" />
          <p className="text-[15px] font-semibold print:text-[9.5pt]">{t.notRoute}</p>
        </div>
        <div className="grid content-start gap-4 print:gap-2">
          <div>
            <h2 className="heading">{t.planWalk}</h2>
            {words && <p><strong>{words.title}.</strong> {words.body}</p>}
            {(result?.kind === "none" || (result?.kind === "unknown" && !!result.usual?.wetLength)) && <p className="font-semibold">{t.noWay}</p>}
            {!plan.start && (
              <p className="mt-2 rounded-lg bg-peach px-3 py-2 print:p-0">
                {t.planExample} <Link href={`/school/${area.school.id}`} className="link no-print">{t.planSetStart}</Link>
              </p>
            )}
          </div>
          <div>
            <h2 className="heading">{t.avoid}</h2>
            {streets.shown.length ? <p className="font-semibold">{streets.shown.join(", ")}</p> : !gaps && <p>{t.avoidNone}</p>}
            {streets.more > 0 && <p>{t.avoidMore(streets.more)}</p>}
            {shared && <p>{shared}</p>}
            {gaps && <p>{t.avoidGaps}</p>}
          </div>
        </div>
      </section>

      <section className="lg:col-start-2">
        <h2 className="heading">{t.call}</h2>
        <div className="mt-2 grid gap-3 print:gap-1">
          <label className="grid items-center gap-1 sm:grid-cols-[1fr_1fr] sm:gap-3 print:grid-cols-2">
            <span className="font-semibold">{t.office}</span>
            <input className="field" type="tel" autoComplete="off" value={plan.office} placeholder={t.phone} onChange={(e) => save({ office: e.target.value })} />
          </label>
          {plan.contacts.map((c, i) => (
            <div key={i} className="grid grid-cols-2 gap-3">
              <input className={i === 2 ? "field role" : "field"} autoComplete="off" aria-label={i === 2 ? t.farWhoLabel : `${t.who} ${i + 1}`} placeholder={i === 2 ? t.farWho : t.who} value={c.who} onChange={(e) => contact(i, { who: e.target.value })} />
              <input className="field" type="tel" autoComplete="off" aria-label={`${t.phone} ${i + 1}`} placeholder={t.phone} value={c.phone} onChange={(e) => contact(i, { phone: e.target.value })} />
            </div>
          ))}
        </div>
        <p className="no-print mt-3 text-[15px]">
          {t.deviceOnly}{" "}
          <button type="button" className="link" onClick={() => (forgetPlan(area.school.id), setKept(false), void forgetOffline(area.school.id), setNote(t.forgot))}>{t.forget}</button>
        </p>
      </section>

      <section className="lg:col-start-2">
        <h2 className="heading">{t.rules}</h2>
        <ol className="mt-1 grid list-decimal gap-1 pl-6 print:gap-0">{t.rule.map((r) => <li key={r}>{r}</li>)}</ol>
      </section>

      <div className="grid gap-2 text-[15px] lg:col-start-2 print:gap-1 print:text-[8.5pt]">
        <p data-testid="safety">{t.safety}</p>
        <p>{t.madeWith(day(area.builtAt, lang))} © OpenStreetMap</p>
      </div>

      <div className="no-print flex flex-wrap gap-x-6 gap-y-2 lg:col-start-2">
        <Link href={`/letter/${area.school.id}`} className="link">{t.writeSchool}</Link>
        <Link href={`/school/${area.school.id}`} className="link">{t.backToWalk}</Link>
        <Link href="/method" className="link">{t.methodLink}</Link>
      </div>
    </main>
  );
}

function Place({ label, value, spots, onChange }: { label: string; value: string; spots: PlanPlace[]; onChange: (v: string) => void }) {
  const [lang] = useLang();
  const t = COPY[lang];
  const id = useId();
  const own = value.startsWith(OWN);
  const spot = spots.find((s) => s.name === value);
  const typing = own || !spots.length;
  return (
    <div className="grid content-start gap-2 print:gap-0">
      <label htmlFor={id} className="heading">{label}</label>
      {spots.length > 0 && (
        <select id={id} className="field no-print" value={own ? OWN : spot ? value : ""} onChange={(e) => onChange(e.target.value)}>
          <option value="">{t.pick}</option>
          {spots.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
          <option value={OWN}>{t.other}</option>
        </select>
      )}
      {typing && (
        <input id={spots.length ? undefined : id} aria-label={spots.length ? `${label}: ${t.otherLabel}` : undefined} className="field no-print" placeholder={t.otherLabel} value={said(value)} onChange={(e) => onChange(OWN + e.target.value)} />
      )}
      <p className="print-only written">{said(value)}</p>
      {said(value) && <p className={`text-[15px] first-letter:uppercase print:text-[9.5pt] ${spot && !spot.clear ? "font-semibold" : ""}`}>{spot ? placeNote(spot, lang) : t.spotOwn}</p>}
    </div>
  );
}
