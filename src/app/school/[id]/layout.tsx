import type { ReactNode } from "react";
import { aboutSchool } from "@/lib/site";

export const generateMetadata = ({ params }: { params: Promise<{ id: string }> }) =>
  aboutSchool("school", params, (name) => ({
    title: name ?? "The walk to school",
    description: `See if a walk to ${name ?? "this school"} crosses a FEMA high-risk flood zone, and look for a way around it.`,
  }));

export default ({ children }: { children: ReactNode }) => children;
