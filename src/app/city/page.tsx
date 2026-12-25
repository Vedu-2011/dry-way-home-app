import type { Metadata } from "next";
import { CityList } from "@/components/CityList";
import { about } from "@/lib/site";
import city from "../../../data/city.json";
import found from "../../../data/crossings.json";

export const metadata: Metadata = about("/city", {
  title: `Every public school in ${city.city}`,
  description: `For each public school in ${city.city}: the share of nearby street corners whose shortest walk crosses a FEMA high-risk flood zone, and five places the city could look at first.`,
});

const { stuck, stuckSchools, opened, schools } = found;
const picks = found.picks.map(({ name, meters, lat, lon, walks, schools }) => ({ name, meters, lat, lon, walks, schools: schools.map(({ id, name, walks }) => ({ id, name, walks })) }));

export default function Page() {
  return <CityList {...city} crossings={{ stuck, stuckSchools, opened, schools, picks }} />;
}
