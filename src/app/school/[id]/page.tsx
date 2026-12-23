"use client";
import { use } from "react";
import { AreaGate } from "@/components/AreaGate";
import { WalkStage } from "@/components/WalkStage";

export default function SchoolPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <AreaGate key={id} id={id}>{(area) => <WalkStage area={area} />}</AreaGate>;
}
