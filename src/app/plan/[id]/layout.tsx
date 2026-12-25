import type { ReactNode } from "react";
import { aboutSchool } from "@/lib/site";

export const generateMetadata = ({ params }: { params: Promise<{ id: string }> }) =>
  aboutSchool("plan", params, (name) => ({
    title: name ? `Our flood plan: ${name}` : "Our flood plan",
    description: `A one-page family flood plan for ${name ?? "this school"}, with room for two places to meet. What you write stays on your device.`,
  }));

export default ({ children }: { children: ReactNode }) => children;
