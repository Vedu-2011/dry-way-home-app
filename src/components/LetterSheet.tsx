"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { COPY, letter } from "@/lib/copy";
import { cornersNearby, prepare, streetsToAvoid } from "@/lib/engine/route";
import { day, schoolName } from "@/lib/format";
import { useLang } from "@/lib/store";
import type { Area } from "@/lib/types";

export function LetterSheet({ area }: { area: Area }) {
  const [lang] = useLang();
  const t = COPY[lang];
  // The letter never mentions the family's start point.
  const first = useMemo(() => {
    const net = prepare(area);
    return letter({ school: schoolName(area.school.name), inZone: net.flood.at([0, 0]), ...cornersNearby(net), avoid: streetsToAvoid(net, null), date: day(area.builtAt, lang) }, lang);
  }, [area, lang]);
  const [edit, setEdit] = useState<{ lang: string; text: string } | null>(null);
  const [note, setNote] = useState("");
  const text = edit?.lang === lang ? edit.text : first;
  const [, subject = "", body = text] = text.match(/^(?:Subject|Asunto):\s*(.*)\n+([\s\S]*)$/) ?? [];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setNote(t.copied);
    } catch {
      setNote(t.copyFail);
    }
  };
  return (
    <main className="mx-auto grid max-w-3xl gap-5 px-5 pt-24 pb-16 sm:px-8">
      <h1 className="font-display text-[clamp(2.4rem,6.5vw,4rem)] leading-[0.95] font-black tracking-tight text-balance">{t.letterTitle}</h1>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="button" onClick={copy}>{t.copy}</button>
        <a className="button second" href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}>{t.mail}</a>
        <p role="status" className="w-full empty:hidden">{note}</p>
      </div>
      <label className="grid gap-2">
        <span className="font-semibold">{t.letterLabel}</span>
        <textarea className="field field-sizing-content min-h-[34rem] leading-relaxed" value={text} onChange={(e) => setEdit({ lang, text: e.target.value })} />
      </label>
      <p className="text-[15px]">{t.letterNote}</p>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <Link href={`/plan/${area.school.id}`} className="link">{t.makePlan}</Link>
        <Link href={`/school/${area.school.id}`} className="link">{t.backToWalk}</Link>
      </div>
    </main>
  );
}
