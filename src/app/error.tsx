"use client";
import { COPY } from "@/lib/copy";
import { useLang } from "@/lib/store";

export default function Problem({ reset }: { reset: () => void }) {
  const [lang] = useLang();
  const t = COPY[lang];
  return (
    <main className="mx-auto grid max-w-xl gap-6 px-5 pt-28 pb-16">
      <h1 className="font-display text-4xl leading-none font-black text-balance tracking-tight"><span role="alert">{t.crashed}</span></h1>
      <button type="button" className="button w-fit" onClick={reset}>{t.tryAgain}</button>
    </main>
  );
}
