"use client";
import { SchoolSearch } from "@/components/SchoolSearch";
import { COPY } from "@/lib/copy";
import { useLang } from "@/lib/store";

export default function NotFound() {
  const [lang] = useLang();
  return (
    <main className="mx-auto grid max-w-xl gap-6 px-5 pt-28 pb-16">
      <h1 className="font-display text-4xl leading-none font-black text-balance tracking-tight">{COPY[lang].notFound}</h1>
      <SchoolSearch />
    </main>
  );
}
