"use client";
import { use } from "react";
import { AreaGate } from "@/components/AreaGate";
import { useTab } from "@/components/useTab";
import { WalkStage } from "@/components/WalkStage";
import { schoolName } from "@/lib/format";
import type { Area } from "@/lib/types";

function Walk({ area }: { area: Area }) {
  useTab(schoolName(area.school.name));
  return <main><WalkStage area={area} /></main>;
}

export default function SchoolPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <AreaGate key={id} id={id}>{(area) => <Walk area={area} />}</AreaGate>;
}
