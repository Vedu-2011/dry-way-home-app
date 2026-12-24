"use client";
import Link from "next/link";
import { COPY } from "@/lib/copy";
import { useLang } from "@/lib/store";

/** A school with no way around, from the ones that ship with the site. */
const NO_WAY = "317122002477";

/** One scroll down: how common this is, on the flood zone's own color. */
export function Below({ near, inside, schools, crosses, none }: Record<"near" | "inside" | "schools" | "none", number> & { crosses: { k: number; n: number } }) {
  const [lang] = useLang();
  const t = COPY[lang];
  return (
    <section data-testid="national" className="grid gap-8 bg-deep px-5 text-paper py-16 sm:px-10 lg:grid-cols-[1.25fr_1fr] lg:items-end lg:gap-16 lg:px-16 lg:py-24">
      <h2>
        <span className="block font-display text-[clamp(6rem,21vw,19rem)] leading-[0.8] font-black tracking-[-0.05em] -ml-[0.055em]">{near}%</span>{" "}
        <span className="mt-6 block max-w-[24ch] font-display text-[clamp(1.6rem,3vw,3rem)] leading-[1.05] font-extrabold tracking-tight text-balance">{t.near} {t.nearIn(inside)}</span>
      </h2>
      <div className="grid max-w-prose gap-4 text-lg">
        <p>{t.nearWalks(schools, crosses.k, crosses.n, none)}</p>
        <Link href={`/school/${NO_WAY}`} className="link w-fit">{t.nearNone}</Link>
        <p>{t.nearExample}</p>
        <Link href="/city" className="link w-fit">{t.cityLink}</Link>
        <Link href="/method" className="link w-fit">{t.methodLink}</Link>
      </div>
    </section>
  );
}
