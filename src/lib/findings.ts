import type { Floods, National, Walks } from "@/components/Method";
import f from "../../data/floods.json";
import us from "../../data/national.json";
import w from "../../data/walks.json";

/** Counted results. An unfinished count is null, so no page can show one. */
export const national = us as National | null;
export const floods: Floods = f;
const { rows: _, ...summary } = w; // the rows stay out of the page
export const walks = (w.complete ? summary : null) as Walks | null;
