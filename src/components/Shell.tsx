"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { COPY } from "@/lib/copy";
import { useLang, useLastPlan } from "@/lib/store";

export function Shell({ children }: { children: ReactNode }) {
  const [lang, setLang] = useLang();
  const t = COPY[lang];
  const plan = useLastPlan();
  const front = usePathname() === "/"; // the front page has a longer footer of its own
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return (
    <>
      <header className="no-print absolute inset-x-0 top-0 z-20">
        <nav className="menu wrap flex items-center justify-between gap-1 pt-3 text-[16px] font-semibold whitespace-nowrap max-sm:px-2 max-[400px]:text-[15px] max-[340px]:text-[14px] lg:pt-7" aria-label="Dry Way Home">
          <Link href="/" className="flex items-center gap-2 rounded-[10px] bg-paper px-3 pt-3 pb-2 text-[1.15em] max-[400px]:px-2 max-[400px]:text-[1.06em] -ml-3 max-[400px]:-ml-2 hover:bg-peach leading-[1.5] font-display font-black tracking-tight"><svg viewBox="96 82 312 226" className="-mt-1 h-5 w-7 max-[400px]:hidden" aria-hidden><path d="M118 292V250Q118 214 154 214H250" fill="none" stroke="var(--dry)" strokeWidth="42" strokeLinecap="round" /><path d="M250 236V96H394L362 141L394 186H290V236Z" fill="var(--ink)" /></svg>Dry Way Home</Link>
          <div className="flex items-center rounded-[10px] bg-paper p-1 max-sm:-mr-2 max-[400px]:p-0 lg:shadow-nav">
          {plan && <Link href={`/plan/${plan}`} prefetch={false} className="rounded-md px-3 py-2.5 max-[400px]:px-2 max-[340px]:px-1.5 hover:bg-peach">{t.myPlan}</Link>}
          <Link href="/method" className={`rounded-md px-3 py-2.5 max-[400px]:px-2 max-[340px]:px-1.5 hover:bg-peach ${plan ? "max-sm:hidden" : ""}`}>{t.methodLink}</Link>
          <button type="button" className="rounded-md px-3 py-2.5 max-[400px]:px-2 max-[340px]:px-1.5 hover:bg-peach" lang={lang === "en" ? "es" : "en"} onClick={() => setLang(lang === "en" ? "es" : "en")}>
            {t.otherLang}
          </button>
          </div>
        </nav>
      </header>
      {children}
      {!front && (
        <footer className="no-print wrap small py-5">
          <Link href="/privacy" className="link" prefetch={false}>{t.privacyLink}</Link>
        </footer>
      )}
    </>
  );
}
