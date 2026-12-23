"use client";
import { use } from "react";
import { AreaGate } from "@/components/AreaGate";
import { LetterSheet } from "@/components/LetterSheet";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <AreaGate key={id} id={id}>{(area) => <LetterSheet area={area} />}</AreaGate>;
}
