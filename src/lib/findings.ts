import type { FloodCheck, Floods, National, Walks } from "@/components/Method";
import near from "../../data/flood-check.json";
import f from "../../data/floods.json";
import us from "../../data/national.json";
import w from "../../data/walks.json";

/** Counted results. An unfinished count is null, so no page can show one. */
export const national = us as National | null;
export const floods: Floods = f;
export const floodCheck: FloodCheck = near;
const { rows, ...summary } = w; // the rows stay out of the page
/** Walks with no way around because an end of the walk is in the zone itself. */
const noneInside = rows.filter((r) => r.kind === "none" && (r.reason === "start-in-zone" || r.reason === "school-in-zone")).length;
export const walks = (w.complete ? { ...summary, noneInside } : null) as Walks | null;
