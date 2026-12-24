import type { Metadata } from "next";
import { CityList } from "@/components/CityList";
import city from "../../../data/city.json";

export const metadata: Metadata = { title: `Every public school in ${city.city}` };

export default function Page() {
  return <CityList {...city} />;
}
