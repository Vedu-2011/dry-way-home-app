import type { ReactNode } from "react";
import { aboutSchool } from "@/lib/site";

export const generateMetadata = ({ params }: { params: Promise<{ id: string }> }) =>
  aboutSchool("letter", params, (name) => ({
    title: name ? `Ask the school for its flood plan: ${name}` : "Ask the school for its flood plan",
    description: `A letter that asks ${name ?? "the school"} what it does when it floods, ready to change and send.`,
  }));

export default ({ children }: { children: ReactNode }) => children;
