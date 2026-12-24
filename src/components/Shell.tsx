"use client";
import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { COPY } from "@/lib/copy";
import { useLang, useLastPlan } from "@/lib/store";

export function Shell({ children }: { children: ReactNode }) {
  const [lang, setLang] = useLang();
  const t = COPY[lang];
  const plan = useLastPlan();
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return (
    <>
      <header className="no-print fixed inset-x-0 top-0 z-20 flex justify-center px-3 pt-3">
        <nav className="flex items-center gap-1 rounded-[10px] bg-paper px-2 py-1 text-[15px] font-semibold whitespace-nowrap shadow-nav max-[400px]:px-0.5 max-[400px]:text-[14px]" aria-label="Dry Way Home">
          <Link href="/" className="flex items-center gap-2 rounded-md px-3 pt-3 pb-2 text-[1.06em] leading-[1.5] font-display font-black tracking-tight"><svg viewBox="96 82 312 226" className="-mt-1 h-5 w-7 max-[400px]:hidden" aria-hidden><path d="M118 292V250Q118 214 154 214H250" fill="none" stroke="var(--dry)" strokeWidth="42" strokeLinecap="round" /><path d="M250 236V96H394L362 141L394 186H290V236Z" fill="var(--ink)" /></svg>Dry Way Home</Link>
          {plan && <Link href={`/plan/${plan}`} className="rounded-md px-3 py-2.5 hover:bg-peach">{t.myPlan}</Link>}
          <Link href="/method" className={`rounded-md px-3 py-2.5 hover:bg-peach ${plan ? "max-sm:hidden" : ""}`}>{t.methodLink}</Link>
          <button type="button" className="rounded-md px-3 py-2.5 hover:bg-peach" lang={lang === "en" ? "es" : "en"} onClick={() => setLang(lang === "en" ? "es" : "en")}>
            {t.otherLang}
          </button>
        </nav>
      </header>
      {children}
    </>
  );
}
