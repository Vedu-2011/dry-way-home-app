"use client";
import { useLayoutEffect } from "react";
import { COPY } from "@/lib/copy";
import { distance } from "@/lib/format";
import { useLang } from "@/lib/store";
import { SchoolSearch } from "./SchoolSearch";
import { WalkDots } from "./WalkDots";

interface Share {
  k: number;
  n: number;
  pct: number;
  low: number;
  high: number;
}
export interface Walks {
  asked: number;
  read: number;
  states: number;
  dc: boolean;
  noCorner: number;
  cannotTell: number;
  crosses: Share;
  dryFound: Share;
  noneFound: number;
  crossCannotTell: number;
  schoolOutside: Share;
  /** Median: how much longer the dry walk is than the usual one. */
  extraMeters: number | null;
  allCorners: { schools: number; corners: number; meanPct: number };
}
export interface National {
  schools: number;
  mapped: number;
  unmapped: number;
  inZonePct: number;
  zoneNearPct: number;
}
export interface Floods { floods: number; from: number; to: number; spots: number; far: number; farPct: number }
/** Schools and this app's own walks, near places where crews marked flood water above the ground. */
export interface FloodCheck {
  floods: number;
  cases: Share;
  withoutIda: { k: number; n: number; pct: number };
  walks: Share & { picked: number; noCorner: number; cannotTell: number; noWay: { k: number; n: number } };
}
interface Score { k: number; pct: number; low: number; high: number }
interface Props {
  engine: { cases: number; passed: number };
  answerKey: { schools: number; settled: number; first: Score & { serverErrors: number }; retried: Score; falseDry: { n: number }; schoolOnly: { k: number }; rerun: { first: Score & { serverErrors: number }; retried: Score; falseDry: { n: number }; bridgeCannotTell: number } };
  crosscheck: { schools: number; same: number };
  /** Both stay null until the whole count is finished. */
  walks: Walks | null;
  national: National | null;
  floods: Floods;
  near: FloodCheck;
}
const n = (v: number) => v.toLocaleString("en-US");
const link = (href: string, text: string) => <a className="link" href={href}>{text}</a>;
const NCES = "https://nces.ed.gov/programs/edge/Geographic/SchoolLocations";
const FEMA = "https://www.fema.gov/flood-maps/national-flood-hazard-layer";
const USGS = "https://www.usgs.gov/tools/flood-event-viewer";
const OSM = "https://www.openstreetmap.org/copyright";

const en = ({ engine, answerKey: key, crosscheck, walks: w, national: us, floods: f, near: c }: Props) => ({
  title: "A flood map for the walk, not just the school",
  parts: [
    ...(w ? [{
      h: "What I found on real walks",
      p: [
        `I took ${w.read} US public schools at random, in ${w.states} states${w.dc ? " and DC" : ""}. Near ${w.read - w.noCorner} of them there is a street corner within a half-mile walk, and I took one at random for each. From ${w.crosses.k} of ${w.crosses.n} corners (${w.crosses.pct}%), the shortest walk goes through a high-risk zone. With a sample this size, the true share is likely between ${w.crosses.low}% and ${w.crosses.high}%.`,
        `For ${w.dryFound.k} of those ${w.crosses.k} walks (${w.dryFound.pct}%, likely ${w.dryFound.low}% to ${w.dryFound.high}%), there is another walk that stays out the whole way${w.extraMeters === null ? "" : `, and half of them are at least ${distance(w.extraMeters, "en")} longer`}. For ${w.noneFound} there is none on the map, and for ${w.crossCannotTell} I can’t tell.`,
        `Looking up only the school would miss ${w.schoolOutside.k} of the ${w.crosses.k}: there the school’s own point is outside the zone.`,
        `Left out of the first share: ${w.noCorner} schools with no street corner that close, and ${w.cannotTell} walks I can’t tell about: a bridge, ground FEMA hasn’t mapped, or no path the app could use. ${w.asked > w.read ? `${w.asked - w.read} more schools were picked, but their maps would not download. ` : ""}The schools and the rules were fixed before any walk was worked out. Afterwards I fixed two mistakes in the route code and ran it all again after each. The first fix let 5 more schools in; before it, the count was 25 of 251. The second changed none of these counts.`,
      ],
    }] : []),
    ...(us ? [{
      h: "Across the country",
      p: [`I checked ${n(us.schools)} open public schools. FEMA’s digital map covers ${n(us.mapped)} of them. Of those, ${us.inZonePct}% sit in a high-risk zone, and ${us.zoneNearPct}% have one within 800 m, straight line. That is about a half mile on a map, not a walk.`],
    }] : []),
    {
      h: "What real floods did",
      p: [
        `After ${f.floods} floods from ${f.from} to ${f.to}, US Geological Survey crews marked how high the water came. ${n(f.spots)} of the places they marked are on FEMA’s digital map. At ${n(f.far)} of them (${f.farPct}%), the water mark was more than 30 meters outside today’s high-risk zone.`,
        "That is not the share of floods FEMA misses. Crews choose where to look, and some floods are bigger than the one FEMA draws its zone for. It is why this app never promises that a walk outside the zone stays dry.",
      ],
    },
    {
      id: "flood-check",
      h: "Real floods near schools",
      p: [
        `I looked at ${c.cases.n} cases of a US school with surveyed flood water within 800 meters, across ${c.floods} real floods. In ${c.cases.k} of them (${c.cases.pct}%, likely ${c.cases.low}% to ${c.cases.high}%), some of that water was more than 30 meters outside today’s FEMA high-risk zone. Without Hurricane Ida it is ${c.withoutIda.k} of ${c.withoutIda.n} (${c.withoutIda.pct}%). Crews choose where to survey, so this is not a score for FEMA’s map.`,
        `Then I tried this app’s own walks. I took ${c.walks.picked} schools near such water at random, and one random street corner near each. ${c.walks.noCorner} had no corner close enough, and for ${c.walks.cannotTell} the app can’t tell. It called ${c.walks.n} of the walks outside the zone. ${c.walks.k} of them (${c.walks.pct}%, likely ${c.walks.low}% to ${c.walks.high}%) pass within 30 meters of a spot where crews marked water above the ground. Where it found no way around, it was ${c.walks.noWay.k} of ${c.walks.noWay.n}. So this check does not show that staying out of the zone keeps a walk away from flood water.`,
        "A mark nearby does not mean the school or the walk was under water. These schools were picked because crews marked water near them, so the numbers say nothing about an ordinary school.",
      ],
    },
    {
      h: "What it does",
      p: [
        "It finds the shortest walk on mapped streets and paths from your start to the school. It checks every stretch against FEMA’s high-risk flood zones. If the walk goes in, it looks for the shortest walk that stays out the whole way.",
        "No AI decides anything here. The same start always gives the same answer.",
      ],
    },
    {
      h: "What “can’t tell” means",
      p: [
        "FEMA hasn’t mapped every place. If the only way round uses unmapped ground, the answer is “can’t tell”. No map is not the same as no risk.",
        "A bridge over the zone also gets “can’t tell”. The map doesn’t say if the bridge stays above the water.",
        "“No way around found” means none on the streets in this map, about a mile around the school.",
      ],
    },
    {
      h: "What it can miss",
      p: [
        "“High-risk zone” here means FEMA’s 1% a year flood zone (A and V zones). Some land behind levees counts as outside it, and so do the areas FEMA gives a 0.2% chance a year (the 500-year flood). If a levee fails, the land behind it can flood.",
        "FEMA maps largely leave out flash floods, and streets outside the zone can still flood. A walk outside the zone can still be under water.",
        "The school is one point from the federal list, and that point can sit away from the door. Some paths, gates and sidewalks aren’t on the street map.",
        "Between your start and the nearest street it draws a straight line. That line never crosses mapped water, freeways or train tracks, but it can’t see fences or private yards.",
        "The first school you see is drawn as a small model. The streets, the zone and the shape of each building are from the maps. The roofs, and most of the heights, are made up. The ground is drawn flat, and it isn’t. The answer comes from the maps, never from the picture.",
        "“Usual walk” means the shortest one on the map. Your family may walk another way. The walk home is the same streets in reverse.",
      ],
    },
    {
      h: "How it was checked",
      p: [
        `${engine.passed} of ${engine.cases} checks on small made-up towns, each simple enough to work out by hand, gave the expected answer.`,
        `For ${crosscheck.schools} real schools, a second program written separately looked up the same FEMA map. Both agreed on ${crosscheck.same} about whether the school’s point is in the zone. This checks the code, not FEMA’s map.`,
        `Then another program, built for this project without looking at the route code, worked out ${key.schools} real school walks first. It could settle ${key.settled}. On the first try this app gave the same answer on ${key.first.k} (${key.first.pct}%, likely ${key.first.low}% to ${key.first.high}%). ${key.first.serverErrors} of the misses were map servers that didn’t answer. Asked again, it matched on ${key.retried.k} (${key.retried.pct}%, likely ${key.retried.low}% to ${key.retried.high}%). Of the ${key.falseDry.n} settled walks with no way that stays out, this app never said there was one once every map had loaded. It did on one of the walks left unsettled, with one longer than that program’s limit. Checking only the school matched on ${key.schoolOnly.k}.`,
        "One of those misses was a mistake in this app: footpaths inside a campus hid the street behind them. I fixed it after that check.",
        `I fixed the app after seeing those results, then ran the same ${key.settled} walks again. This second score is not a blind test. The first try got worse: ${key.rerun.first.k} matched (${key.rerun.first.pct}%, likely ${key.rerun.first.low}% to ${key.rerun.first.high}%), because map servers failed on ${key.rerun.first.serverErrors}. Asked again, ${key.rerun.retried.k} matched (${key.rerun.retried.pct}%, likely ${key.rerun.retried.low}% to ${key.rerun.retried.high}%). On the other ${key.rerun.bridgeCannotTell}, a bridge made this app say it can’t tell. On these settled walks it still never said a way stays out when the other program found none.`,
        "Not done: having people walk them, or finding out which streets on a walk were really under water in a flood.",
      ],
    },
    {
      h: "What stays with you",
      p: ["Your start point, contacts and notes stay in this browser. The school you search for does go to this site, and from there to the federal school list, FEMA and OpenStreetMap servers. If you share or email something, it goes where you send it."],
    },
  ],
  sources: "Where the data comes from",
  names: ["Public school locations 2024-25, National Center for Education Statistics", "National Flood Hazard Layer, FEMA", "Streets, paths and places, © OpenStreetMap contributors", "High-water marks, US Geological Survey"],
  next: "Now check your school",
  dots: { label: "One mark for each school", out: "the walk stays out of the zone", none: "crosses, and I found no way around", unsure: "crosses, and I can’t tell if there is a way around", around: "crosses, and another way stays out", left: "can’t tell, or no corner close enough" },
});
const es: typeof en = ({ engine, answerKey: key, crosscheck, walks: w, national: us, floods: f, near: c }) => ({
  title: "Un mapa de inundación para el camino, no solo para la escuela",
  parts: [
    ...(w ? [{
      h: "Qué encontré en caminos reales",
      p: [
        `Elegí al azar ${w.read} escuelas públicas de Estados Unidos, en ${w.states} estados${w.dc ? " y DC" : ""}. Hay una esquina a media milla o menos a pie de ${w.read - w.noCorner} de ellas, y tomé una al azar para cada una. Desde ${w.crosses.k} de ${w.crosses.n} esquinas (${w.crosses.pct}%), el camino más corto pasa por una zona de alto riesgo de inundación. Con una muestra de este tamaño, la proporción real está probablemente entre ${w.crosses.low}% y ${w.crosses.high}%.`,
        `Para ${w.dryFound.k} de esos ${w.crosses.k} caminos (${w.dryFound.pct}%, probablemente de ${w.dryFound.low}% a ${w.dryFound.high}%), hay otro que queda fuera de la zona en todo el recorrido${w.extraMeters === null ? "" : `, y la mitad son al menos ${distance(w.extraMeters, "es")} más largos`}. Para ${w.noneFound} no hay ninguno en el mapa, y para ${w.crossCannotTell} no se puede saber.`,
        `Revisar solo la escuela dejaría escapar ${w.schoolOutside.k} de los ${w.crosses.k}: ahí el punto de la escuela está fuera de la zona.`,
        `No cuentan en la primera proporción: ${w.noCorner} escuelas sin una esquina tan cerca, y ${w.cannotTell} caminos sobre los que no puedo dar una respuesta, porque hay un puente o terreno sin mapa de FEMA, o porque no hay ninguna calle ni sendero que la aplicación pudiera usar. ${w.asked > w.read ? `Otras ${w.asked - w.read} escuelas salieron elegidas, pero sus mapas no se pudieron descargar. ` : ""}Las escuelas y las reglas se fijaron antes de calcular ningún camino. Después corregí dos errores en el código y lo calculé todo otra vez tras cada uno. Con el primer arreglo entraron 5 escuelas más; antes eran 25 de 251. El segundo no cambió ninguno de estos conteos.`,
      ],
    }] : []),
    ...(us ? [{
      h: "En todo el país",
      p: [`Revisé ${n(us.schools)} escuelas públicas abiertas. El mapa digital de FEMA cubre ${n(us.mapped)}. De esas, el ${us.inZonePct}% está en una zona de alto riesgo de inundación, y el ${us.zoneNearPct}% tiene una a 800 m o menos, en línea recta. Es cerca de media milla en el mapa, no a pie.`],
    }] : []),
    {
      h: "Qué pasó en inundaciones reales",
      p: [
        `Después de ${f.floods} inundaciones entre ${f.from} y ${f.to}, equipos del Servicio Geológico de los Estados Unidos marcaron hasta dónde subió el agua. ${n(f.spots)} de los lugares que marcaron están en el mapa digital de FEMA. En ${n(f.far)} (${f.farPct}%), la marca quedó a más de 30 metros fuera de la zona actual de alto riesgo de inundación.`,
        "Eso no es la proporción de inundaciones que FEMA no ve. Los equipos eligen dónde medir, y algunas inundaciones son más grandes que la que FEMA usa para dibujar su zona. Por eso esta aplicación nunca promete que un camino fuera de la zona siga seco.",
      ],
    },
    {
      id: "flood-check",
      h: "Inundaciones reales cerca de escuelas",
      p: [
        `Miré ${c.cases.n} casos de una escuela de Estados Unidos con agua de inundación medida a 800 metros o menos, en ${c.floods} inundaciones reales. En ${c.cases.k} (${c.cases.pct}%, probablemente de ${c.cases.low}% a ${c.cases.high}%), parte de esa agua estaba a más de 30 metros fuera de la zona actual de alto riesgo de inundación de FEMA. Sin el huracán Ida son ${c.withoutIda.k} de ${c.withoutIda.n} (${c.withoutIda.pct}%). Los equipos eligen dónde medir, así que esto no es una calificación del mapa de FEMA.`,
        `Después probé los caminos de esta aplicación. Tomé al azar ${c.walks.picked} escuelas cerca de agua de inundación medida, y una esquina al azar cerca de cada una. ${c.walks.noCorner} no tenían una esquina tan cerca, y en ${c.walks.cannotTell} la aplicación no puede saber. Dijo que ${c.walks.n} de los caminos quedan fuera de la zona. ${c.walks.k} de ellos (${c.walks.pct}%, probablemente de ${c.walks.low}% a ${c.walks.high}%) pasan a 30 metros o menos de un punto donde los equipos marcaron agua por encima del suelo. Donde no encontró un camino que evite la zona, fueron ${c.walks.noWay.k} de ${c.walks.noWay.n}. Así que esta revisión no demuestra que quedar fuera de la zona mantenga un camino lejos del agua.`,
        "Una marca cerca no quiere decir que la escuela o el camino quedara bajo el agua. Elegí estas escuelas porque los equipos marcaron agua cerca, así que los números no dicen nada de una escuela cualquiera.",
      ],
    },
    {
      h: "Qué hace",
      p: [
        "Busca el camino más corto por calles y senderos del mapa, desde su punto de partida hasta la escuela. Compara cada tramo con las zonas de alto riesgo de inundación de FEMA. Si el camino entra en una, busca el más corto que quede fuera de la zona en todo el recorrido.",
        "Ninguna IA decide nada aquí. El mismo punto de partida siempre da la misma respuesta.",
      ],
    },
    {
      h: "Qué quiere decir “no se puede saber”",
      p: [
        "FEMA no tiene mapa de todos los lugares. Si la única forma de rodear la zona pasa por terreno sin mapa, la respuesta es “no se puede saber”. Sin mapa no quiere decir sin riesgo.",
        "Un puente sobre la zona también recibe “no se puede saber”. El mapa no dice si el puente queda por encima del agua.",
        "“No encontré en este mapa un camino que evite la zona” quiere decir que no hay ninguno en las calles de este mapa, más o menos una milla alrededor de la escuela.",
      ],
    },
    {
      h: "Qué se le puede escapar",
      p: [
        "Aquí, “zona de alto riesgo” quiere decir la zona de FEMA con 1% de probabilidad de inundación al año (zonas A y V). Algunos terrenos protegidos por diques cuentan como fuera de ella, y también las áreas a las que FEMA da 0.2% de probabilidad al año (la inundación de 500 años). Si un dique falla, el terreno que protege se puede inundar.",
        "Los mapas de FEMA dejan fuera gran parte de las inundaciones repentinas, y las calles fuera de la zona también se pueden inundar. Un camino fuera de la zona también puede quedar bajo el agua.",
        "La escuela es un solo punto de la lista federal, y ese punto puede estar lejos de la puerta. Faltan algunos senderos, portones y aceras en el mapa.",
        "Entre su punto de partida y la calle más cercana dibuja una línea recta. Esa línea nunca cruza agua, autopistas ni vías de tren del mapa, pero no puede ver cercas ni patios privados.",
        "La primera escuela que ve está dibujada como una maqueta. Las calles, la zona y la forma de cada edificio vienen de los mapas. Los techos, y casi todas las alturas, son inventados. El suelo se ve plano, y no lo es. La respuesta sale de los mapas, nunca del dibujo.",
        "“Camino usual” es el más corto del mapa. Su familia puede usar otro. El regreso a casa es por las mismas calles, en sentido contrario.",
      ],
    },
    {
      h: "Cómo se revisó",
      p: [
        `${engine.passed} de ${engine.cases} pruebas en pueblos inventados, tan simples que se pueden resolver a mano, dieron la respuesta esperada.`,
        `Para ${crosscheck.schools} escuelas reales, un segundo programa escrito por separado consultó el mismo mapa de FEMA. Los dos coincidieron en ${crosscheck.same} sobre si el punto de la escuela está en la zona. Esto revisa el código, no el mapa de FEMA.`,
        `Después, otro programa, hecho para este proyecto sin mirar el código de las rutas, resolvió primero ${key.schools} caminos reales a escuelas. Llegó a una respuesta clara en ${key.settled}. Al primer intento, esta aplicación dio la misma respuesta en ${key.first.k} (${key.first.pct}%, probablemente de ${key.first.low}% a ${key.first.high}%). ${key.first.serverErrors} de las fallas fueron servidores de mapas que no contestaron. Al preguntar otra vez, coincidió en ${key.retried.k} (${key.retried.pct}%, probablemente de ${key.retried.low}% a ${key.retried.high}%). En ${key.falseDry.n} de los caminos con respuesta clara, ninguna ruta queda fuera de la zona. En esos casos, con todos los mapas cargados, esta aplicación nunca dijo que hubiera una. Sí lo dijo en uno de los que quedaron sin respuesta clara, con una ruta más larga que el límite de ese programa. Revisar solo la escuela coincidió en ${key.schoolOnly.k}.`,
        "Una de esas fallas fue un error de esta aplicación: unos senderos dentro de la escuela tapaban la calle de atrás. Lo corregí después de esa revisión.",
        `Corregí la aplicación después de ver esos resultados y volví a probar los mismos ${key.settled} caminos. Este segundo resultado no es una prueba a ciegas. El primer intento salió peor: coincidieron ${key.rerun.first.k} (${key.rerun.first.pct}%, probablemente de ${key.rerun.first.low}% a ${key.rerun.first.high}%), porque los servidores de mapas fallaron en ${key.rerun.first.serverErrors}. Al preguntar otra vez, coincidieron ${key.rerun.retried.k} (${key.rerun.retried.pct}%, probablemente de ${key.rerun.retried.low}% a ${key.rerun.retried.high}%). En los otros ${key.rerun.bridgeCannotTell}, un puente hizo que esta aplicación dijera que no puede saber. En estos caminos con respuesta clara, sigue sin decir que uno queda fuera cuando el otro programa no encontró ninguno.`,
        "Falta que alguien los recorra a pie, y saber qué calles de un camino quedaron de verdad bajo el agua en una inundación.",
      ],
    },
    {
      h: "Qué se queda con usted",
      p: ["Su punto de partida, sus contactos y sus notas se quedan en este navegador. La escuela que busca sí llega a este sitio, y de ahí a la lista federal de escuelas y a los servidores de FEMA y OpenStreetMap. Si comparte o envía algo, va a donde usted lo mande."],
    },
  ],
  sources: "De dónde vienen los datos",
  names: ["Ubicación de escuelas públicas 2024-25, National Center for Education Statistics", "National Flood Hazard Layer, FEMA", "Calles, senderos y lugares, © colaboradores de OpenStreetMap", "Marcas del nivel máximo del agua, Servicio Geológico de los Estados Unidos (USGS)"],
  next: "Ahora revise su escuela",
  dots: { label: "Una marca por cada escuela", out: "el camino queda fuera de la zona", none: "el camino cruza la zona, y no encontré uno que la evite", unsure: "el camino cruza la zona, y no puedo saber si otro la evita", around: "el camino cruza la zona, y otro queda fuera", left: "no se puede saber, o no hay esquina cerca" },
});

/** On a laptop each heading sits beside its text and stays there while you read. */
const ROW = "grid items-start gap-3 lg:grid-cols-[1fr_1.7fr] lg:gap-14";
const HEAD = "font-display text-2xl leading-tight font-extrabold tracking-tight text-balance lg:sticky lg:top-24 lg:text-[1.9rem]";

export function Method(props: Props) {
  const [lang] = useLang();
  const t = (lang === "es" ? es : en)(props);
  // The server names the tab in English, sometimes a moment after this page opens. It does not know the language.
  useLayoutEffect(() => {
    const name = `${COPY[lang].methodLink} | Dry Way Home`;
    const set = () => {
      if (document.title !== name) document.title = name;
    };
    set();
    const late = new MutationObserver(set);
    late.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => late.disconnect();
  }, [lang]);
  return (
    <main className="mx-auto grid max-w-6xl gap-14 px-5 pt-24 pb-20 sm:px-8 lg:gap-20 lg:pt-32">
      <h1 className="max-w-[17ch] font-display text-[clamp(2.6rem,7vw,5.6rem)] leading-[0.92] font-black tracking-tight text-balance">{t.title}</h1>
      {t.parts.map((s, i) => (
        <section key={s.h} className={ROW} data-testid={"id" in s ? s.id : undefined}>
          <h2 className={HEAD}>{s.h}</h2>
          <div className="grid max-w-[62ch] gap-3">
            {i === 0 && props.walks && <WalkDots walks={props.walks} words={t.dots} />}
            {s.p.map((p) => <p key={p}>{p}</p>)}
          </div>
        </section>
      ))}
      <section className={ROW}>
        <h2 className={HEAD}>{t.sources}</h2>
        <ul className="grid gap-2">{[NCES, FEMA, OSM, USGS].map((u, i) => <li key={u}>{link(u, t.names[i])}</li>)}</ul>
      </section>
      <section className="grid gap-3 rounded-xl bg-peach p-5 sm:p-8 lg:grid-cols-[1fr_1.7fr] lg:items-center lg:gap-14">
        <h2 className={HEAD}>{t.next}</h2>
        <SchoolSearch />
      </section>
    </main>
  );
}
