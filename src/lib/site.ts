import type { Metadata } from "next";
import city from "../../data/city.json";
import ready from "../../public/areas/index.json";
import { schoolName } from "./format";

export const SITE = "https://dry-way-home.vercel.app";
/** Every school whose map ships with the site, with its name. */
export const READY = new Map([...city.schools, ...ready].map(({ id, name }) => [id, schoolName(name)]));
const CARD = { url: "/opengraph-image.jpg", width: 1200, height: 630, alt: "The walk from a corner to Creekside Elementary School in Boulder, drawn on a scale model of its streets. 930 feet of it is in a flood zone." };
/** The pages that are the same for everyone. */
export const PAGES = ["/", "/city", "/method", "/privacy"];

interface Words {
  title: Metadata["title"];
  description: string;
}
/** The one web address of a page, for search engines, and the card shown when someone shares it. */
export const about = (path: string, words: Words): Metadata => ({
  ...words,
  // Next drops the slash at the end of the first page's address, so that page writes its own two lines.
  ...(path !== "/" && { alternates: { canonical: SITE + path } }),
  openGraph: { type: "website", siteName: "Dry Way Home", ...(path !== "/" && { url: SITE + path }), images: [CARD] },
});

/**
 * The pages of one school. An address that is not a school number has no page, so it gets no words or web address of its own.
 * Search engines may list only walks whose map ships with the site: any other school asks three public map servers for a
 * new one, and a search engine going through 100,000 schools would wear those out. A family's plan or letter is never listed.
 */
export const aboutSchool = async (kind: "school" | "plan" | "letter", params: Promise<{ id: string }>, words: (name: string | undefined) => Words): Promise<Metadata> => {
  const { id } = await params;
  const name = READY.get(id);
  const list = kind === "school" && !!name;
  return { ...(/^\d{12}$/.test(id) && about(`/${kind}/${id}`, words(name))), robots: { index: list } };
};
