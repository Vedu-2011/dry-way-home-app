import type { Metadata } from "next";
import { CityList } from "@/components/CityList";
import city from "../../../data/city.json";
import found from "../../../data/crossings.json";

export const metadata: Metadata = { title: `Every public school in ${city.city}` };

const { stuck, stuckSchools, opened, schools } = found;
const picks = found.picks.map(({ name, meters, lat, lon, walks, schools }) => ({ name, meters, lat, lon, walks, schools: schools.map(({ id, name, walks }) => ({ id, name, walks })) }));

export default function Page() {
  return <CityList {...city} crossings={{ stuck, stuckSchools, opened, schools, picks }} />;
}
