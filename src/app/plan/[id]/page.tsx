"use client";
import { use } from "react";
import { AreaGate } from "@/components/AreaGate";
import { PlanSheet } from "@/components/PlanSheet";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <AreaGate key={id} id={id}>{(area) => <PlanSheet area={area} />}</AreaGate>;
}
