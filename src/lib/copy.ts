import { distance, type Lang } from "./format";
import type { PlanPlace } from "./engine/plan";
import { BRIDGE, UNMAPPED, type Answer, type PlaceKind, type Reason } from "./types";

/** All words on the site, English and Spanish side by side. */
const en = {
  methodLink: "How this works",
  privacyLink: "Privacy",
  myPlan: "My plan",
  otherLang: "Español",
  walkButton: "Show the way around",
  again: "Draw it again",
  headline: (n: string) => [`${n} feet of this walk to school is in a flood zone.`, "The school isn’t."],
  lead: "See if the walk to school crosses a flood zone, look for a way around it, and print a family plan.",
  before: "For planning before a flood, not directions during one.",
  start: "Start",
  school: "School",
  inZone: (d: string) => `In the flood zone: ${d}`,
  dryWay: "Outside the zone",
  usualWalk: "Usual walk",
  maybeWay: "Can’t tell",
  highZone: "FEMA high-risk flood zone",
  notMapped: "Not mapped by FEMA",
  home: {
    plan: {
      title: ["You leave with", "one page for the fridge."],
      text: "Who picks your child up, where you meet and who to call. In English or Spanish.",
      open: "Fill in this plan",
      note: "The people and phone numbers are made up. What you write stays on your device.",
      alt: "A printed family flood plan for Creekside Elementary: who picks the child up, where to meet, a map of the walk, phone numbers and four rules. The Spanish one is behind it.",
    },
    steps: {
      title: "Three steps for your own school.",
      list: (feet: string, way: string) => [
        ["Pick your corner", "Type the school’s name, then tap the map where the walk starts."],
        ["See the part in the zone", `Red is inside FEMA’s high-risk flood zone. Here it is ${feet} of the walk.`],
        ["Look for a way around", `Green stays outside the zone. It can still flood. Here it is ${way}. If I can’t confirm one, the page says so.`],
      ],
      alt: (school: string) => `A model of the streets near ${school}. The usual walk is dark, with a red part where it crosses the flood zone. A green walk goes around it.`,
      note: "Both walks on this page use real streets, from corners I picked because the usual walk crosses the zone and another way doesn’t. On a dry day, the walk home is the same streets in reverse.",
    },
    why: {
      chart: (none: number, near: number, inside: number) => `100 schools as circles: ${inside} in a high-risk zone, ${near} with one within 800 m, ${none} with none that close.`,
      key: ["in a zone", "near one", "neither"],
      note: (n: number) => `Out of 100 schools, ${n} have a zone that close`,
    },
    city: {
      title: (feet: number) => ["For your city:", `check these ${feet} feet.`],
      text: (stuck: number, open: number) => `From ${stuck} corners near Creekside Elementary, I can’t confirm a way around the zone. For ${open} of them, what blocks it on the map is one short piece of Martin Drive. Does the water really cover it in a flood? That is a question for the city’s flood staff, not a fix.`,
      link: "See the five places to look first",
      piece: (feet: number) => `Martin Drive, ${feet} feet`,
      keys: ["Would get a way around", "Still wouldn’t"],
      alt: (open: number) => `A model of the streets near Creekside Elementary. The walks from ${open} corners are green, and all of them go over one short piece of Martin Drive.`,
    },
    limits: {
      title: ["What the map", "can’t tell you."],
      count: (none: number, k: number) => `${none} of ${k}`,
      near: { title: "Near isn’t the same as crossing", text: (schools: number, k: number, of: number) => `I drew one walk near each of ${schools} random schools that have a street corner within a half-mile walk. Where I could tell, ${k} of ${of} (${((100 * k) / of).toFixed(1)}%) cross a zone.` },
      none: { title: "Sometimes there is no way around", count: "walks that crossed have none on the map.", text: "That is why the plan starts with who picks your child up." },
      out: { title: "Other streets can flood too", text: "FEMA maps largely leave out flash floods, and streets outside the zone can still flood. This is for planning, not directions." },
    },
    try: { title: "Now try your school.", label: "Which school is it?", note: "Any US public school. Your start point stays on this device.", data: "Flood zones from FEMA. Schools from the federal list." },
  },
  near: "of US public schools on FEMA’s flood map have a high-risk zone within about half a mile (800 m, straight line).",
  nearIn: (pct: number) => `Only ${pct}% sit in one.`,
  nearNone: "See a walk with no way around",
  city: {
    tab: (city: string) => `Every public school in ${city}`,
    title: (k: number, n: number, city: string) => `${k} of ${n} ${city} schools have walks through a flood zone`,
    lead: (out: number, of: number) => `Each bar is one public school. Red is the share of street corners within a half-mile walk whose shortest way to school crosses a FEMA high-risk flood zone. ${out} of these ${of} schools are outside the zone themselves. Where I don’t mention another way, I couldn’t confirm one.`,
    map: "Map of Boulder with each school’s number. Red means some walks cross.",
    key: ["Some walks cross a zone", "No crossing found"],
    mapNote: "Streets and zones are drawn within about a mile of each school. The numbers match the list. Marks that would overlap are moved apart.",
    download: "Download the list",
    row: (k: number, n: number) => `${k} of ${n} corners cross the zone.`,
    ways: (k: number, of: number) => (k === 0 ? "" : k === of ? "Another way stays out from all of them." : `Another way stays out from ${k}.`),
    inZone: "The school is in the zone too.",
    noneTitle: (n: number) => `${n} with no crossing found`,
    noCorner: (names: string) => `No street corner close enough to count: ${names}.`,
    missing: (names: string) => `The map servers didn’t answer for: ${names}.`,
    readTitle: "How to read this",
    read: (days: string[]) => [
      "Use it to pick which walks to go and look at first. It counts corners, not children, and nobody has walked these routes to check them.",
      "No crossing found is not a promise. Streets outside the zone can still flood, and some walks go over a bridge or ground the map can’t speak for.",
      `The schools come from the federal list for 2024-25. Closed and fully online schools are left out. The streets and the zones were read on ${days.join(" and ")}.`,
    ],
    next: "Now check your school",
    all: (n: number) => `Show all ${n}`,
    look: {
      title: "Five places a city could look at first",
      lead: (stuck: number, schools: number, opened: number, near: number) => `Around ${schools} schools, ${stuck} walks cross the zone and I can’t confirm a way around. I asked the map: what if one short piece of street were outside the zone? These five pieces would open another way for ${opened} of those walks, near ${near} schools.`,
      top: (feet: number, open: number, stuck: number) => `${feet} feet of Martin Drive. ${open} of ${stuck} walks.`,
      topText: "Bear Creek goes through a tunnel under the street here, by Creekside Elementary. Every one of those new ways goes over this one spot. So there is one question: in a big flood, does the water stay in the tunnel or come over the street? That is one for the city’s flood staff.",
      picture: (open: number) => `Map near Creekside Elementary. The ways to school from ${open} corners join and cross the flood zone at one ringed spot on Martin Drive.`,
      school: "School",
      keys: ["Corner that gets another way", "Corner still without one", "The piece of street"],
      row: (feet: number, name: string) => `${feet} feet of ${name}`,
      opens: (k: number, names: string) => `Opens another way from ${k} more corners, near ${names}.`,
      campus: "These two share a campus, so each corner counts twice.",
      map: "See it on a street map",
      download: "Download the five places",
      limits: (left: number) => `This is a list of places to go and look at, not what to build. It moves a line on a map. It doesn’t know how deep water gets, what a fix costs or how many children walk. A line on a flood map may be off by more than 26 feet. A way that opens can still flood. These five don’t help the other ${left} walks. A corner near two schools counts once for each.`,
      jump: "See five places to look first",
    },
  },
  trySchool: "Try your school",
  makePlan: "Make my family plan",
  writeSchool: "Write to the school",
  tapAgain: "This is the start you picked. Tap the map to move it.",
  tapPrivate: "Your start point stays on this device.",
  useLocation: "Use my location as the start",
  locating: "Finding you…",
  locationNo: "I couldn’t get your location. Tap the map instead.",
  locationFar: "You are off this map, which covers about a mile each way from the school. Tap the map where the walk starts.",
  locationRough: "Your device only knows roughly where you are. Tap the map instead.",
  example: {
    around: "This is an example corner. I picked it because its walk crosses the zone and another way doesn’t. Tap the map to use yours.",
    crossing: "This is an example corner. I picked it because its walk crosses the zone. Tap the map to use yours.",
    plain: "This is an example corner about a half mile away. Tap the map to use yours.",
  },
  mapLabel: "Map of the walk to school. Tap to set the start. With a keyboard, use the arrow keys to move the start.",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  searchLabel: "School name and city",
  searchPlaceholder: "Washington Elementary, Boise",
  searching: "Looking…",
  searchNone: "No public school matched. Try fewer words, or the city by itself.",
  searchUnfinished: "I couldn’t finish this search because the federal school list was slow. Your school may still be on it.",
  searchError: "The federal school list isn’t answering right now. Wait a minute and try again.",
  searchSlow: "Your connection or the federal school list isn’t answering. Try again in a minute.",
  searchBusy: "Too many searches came from your internet connection at once. Wait a minute and try again.",
  searchLoose: "No school matched every word. These match some of them, so check the city. The federal list may use a different town.",
  searchClose: "No exact match. These names are close to what you typed.",
  searchReady: "These schools are saved on this site, so they open now:",
  searchReadyNone: "None of the schools saved on this site match what you typed. These do open now:",
  retrying: "The map server dropped that request. Trying again now.",
  loadingArea: "Getting the streets and flood map around this school. This can take up to a minute.",
  areaError: {
    streets: "The street map server is busy. Your school is fine to try again in a minute.",
    flood: "FEMA’s flood map server isn’t answering. I won’t guess without it. Try again in a minute.",
    schools: "The federal school list isn’t answering right now. Wait a minute and try again.",
    "not-found": "I couldn’t find that school in the federal list. Search for it by name.",
    offline: "I can’t reach the internet. Plans you opened before still work without it.",
    busy: "Too many maps were asked for from your internet connection. Wait ten minutes, then try again.",
    slow: "Your connection or a map server isn’t answering. I won’t guess without the map. Try again in a minute.",
    unknown: "Something went wrong getting this map. Try again in a minute.",
  },
  tryAgain: "Try again",
  safety: "For planning before a flood, not directions during one. Never walk or drive through flood water. Follow officials. FEMA maps largely leave out flash floods, and streets outside the zone can still flood.",
  /** The same words without the last sentence, for a screen that has just said it in `notAll`. */
  safetyShort: "For planning before a flood, not directions during one. Never walk or drive through flood water. Follow officials.",
  streetByStreet: "Street by street",
  unnamed: "unnamed path",
  offPath: "straight across to the nearest street, with no path on the map",
  cls: ["outside the zone", "in the flood zone", "bridge over the zone", "not mapped by FEMA"],
  corners: (x: number, n: number) => `From ${x} of the ${n} street corners within a half-mile walk, the shortest way to school crosses the zone.`,
  showCorners: "Show every corner on the map",
  hideCorners: "Hide the corners",
  cornerKey: { cross: "the walk crosses, and I can’t confirm a way around", around: "the walk crosses, and another way stays out", clear: "I found no crossing" },
  around: (k: number, of: number): string => (k ? `From ${k} of those ${of}, another way stays out of it.` : "I can’t confirm a way around it from any of them."),
  noWay: "Don’t plan on walking when it floods. Plan a pickup, or waiting with school staff until officials say the streets are open.",
  notAll: "That is not a promise. FEMA’s high-risk zone leaves out some land behind levees and largely leaves out flash floods. Streets outside it can still flood.",
  planExample: "This map uses an example corner, not yours.",
  planSetStart: "Set your start",
  planWalk: "The walk",
  planTitle: "Our flood plan",
  stay: "If streets are flooded, stay with school staff until this person comes",
  stayWhy: "Tell the school office this name too. Ask who is allowed to pick up your child.",
  meet: "If the school closes early and the streets are dry, we meet at",
  second: "If that place doesn’t work, an adult will take you to",
  pick: "Choose a place",
  other: "Somewhere else",
  otherLabel: "Name of the place",
  spotWalk: (d: string) => `${d} walk from school, outside the zone. It can still flood.`,
  spotWet: (d: string) => `The shortest walk there has ${d} in the flood zone.`,
  spotBridge: "The shortest walk there uses a bridge over the zone. The map doesn’t say if it stays above water.",
  spotUnmapped: "Part of the shortest walk there is on ground FEMA hasn’t mapped.",
  spotNoWalk: "I found no walk there on this map.",
  spotAround: (d: string) => `The way around is ${d}.`,
  spotAroundGap: (d: string) => `The way that avoids it is ${d}.`,
  spotNoWay: "I found no walk there that stays out of it.",
  spotOwn: "I can’t check the walk to this place.",
  spotsWet: "I found no indoor place here whose shortest walk from school stays out of the zone, so I left these empty. Pick one yourself, and plan to be picked up at school.",
  spotsOne: "I found no other indoor place whose shortest walk from school stays out of the zone, so pick that one yourself.",
  spotsPick: "I found no indoor place here whose shortest walk from school stays out of the zone, so pick one yourself.",
  spotsNone: "I found no named public place outside the zone on this map. Write one in.",
  spotsCut: "This map has too many places for me to check them all, so there may be one I missed.",
  suggested: (n: number): string => (n > 1 ? "I filled in two indoor places outside the zone. Change them to yours." : "I filled in one indoor place outside the zone. Change it to yours."),
  askFirst: "Ask the place first if families can wait there.",
  avoid: "Streets with a part in the zone",
  avoidNone: "No named street near the school is in a high-risk zone on this map. Water can still cover other streets.",
  avoidMore: (n: number) => `and ${n} more. Look for blue on the map.`,
  avoidGaps: "FEMA hasn’t mapped some or all of the streets here, so nobody can say from this map which ones are high-risk.",
  avoidShared: (names: string, usual: boolean) => `${usual ? "This walk" : "The other way"} uses a part of ${names} that is outside the zone.`,
  notRoute: "Not a route to use in a flood.",
  call: "Who to call",
  who: "Name",
  farWho: "Out of town",
  farWhoLabel: "Out of town",
  phone: "Phone",
  office: "School office",
  rules: "The rules",
  rule: [
    "Never walk or drive through flood water, even if it looks shallow.",
    "If water is on the street, turn around and stay where it’s dry. Go back to school staff only if you don’t have to cross water, and call.",
    "If anyone is in danger, call 911.",
    "Do what officials, teachers and crossing guards say. Turn on emergency alerts on your phone.",
  ],
  print: "Print this plan",
  share: "Share as text",
  copied: "Copied. Paste it anywhere.",
  copyFail: "Copying didn’t work. Select the text and copy it.",
  deviceOnly: "What you write stays on this device.",
  offlineReady: "Saved. This plan opens on this device with no internet.",
  forget: "Erase what I wrote",
  forgot: "Erased.",
  shareFor: (school: string) => `Flood plan for ${school}`,
  notFound: "That page isn’t here. Find your school instead.",
  crashed: "Something broke on this page. What you wrote is still saved on this device.",
  backToWalk: "Back to the walk",
  madeWith: (fema: string) => `Made with Dry Way Home from FEMA and OpenStreetMap data read ${fema}.`,
  letterTitle: "Ask the school for its flood plan",
  letterLabel: "Your letter. Change anything you like.",
  copy: "Copy the letter",
  mail: "Open in my mail app",
  letterNote: "Add the school’s address yourself. Nothing is sent from this site.",
  place: {
    library: "library", community_centre: "community center", fire_station: "fire station", place_of_worship: "place of worship",
    school: "school", park: "park", townhall: "town hall",
  } as Record<PlaceKind, string>,
};
type Copy = typeof en;

const es: Copy = {
  methodLink: "Cómo funciona",
  privacyLink: "Privacidad",
  myPlan: "Mi plan",
  otherLang: "English",
  walkButton: "Ver el otro camino",
  again: "Dibujar otra vez",
  headline: (n) => [`${n} pies de este camino a la escuela están en zona de inundación.`, "La escuela no."],
  lead: "Vea si el camino a la escuela cruza una zona de alto riesgo de inundación, busque otro camino que la evite e imprima un plan familiar.",
  before: "Para planear antes de una inundación, no para guiarse durante una.",
  start: "Salida",
  school: "Escuela",
  inZone: (d) => `En la zona de inundación: ${d}`,
  dryWay: "Fuera de la zona",
  usualWalk: "Camino usual",
  maybeWay: "No se puede saber",
  highZone: "Zona de alto riesgo de inundación (FEMA)",
  notMapped: "Sin mapa de FEMA",
  home: {
    plan: {
      title: ["Al final tiene", "una hoja para el refrigerador."],
      text: "Quién recoge a su hijo o hija, dónde se encuentran y a quién llamar. En inglés o en español.",
      open: "Llenar este plan",
      note: "Las personas y los teléfonos son inventados. Lo que usted escribe se queda en su dispositivo.",
      alt: "Un plan familiar impreso para Creekside Elementary: quién recoge al niño, dónde encontrarse, un mapa del camino, teléfonos y cuatro reglas. Detrás está el plan en inglés.",
    },
    steps: {
      title: "Tres pasos para su propia escuela.",
      list: (feet, way) => [
        ["Elija su esquina", "Escriba el nombre de la escuela y toque el mapa donde empieza el camino."],
        ["Vea la parte en la zona", `Lo rojo está dentro de la zona de alto riesgo de inundación de FEMA. Aquí son ${feet} del camino.`],
        ["Busque otro camino", `Lo verde queda fuera de la zona. También se puede inundar. Aquí son ${way}. Si no puedo confirmar ninguno, la página lo dice.`],
      ],
      alt: (school) => `Un modelo de las calles cerca de ${school}. El camino de siempre es oscuro, con una parte roja donde cruza la zona de inundación. Un camino verde la rodea.`,
      note: "Los dos caminos de esta página usan calles reales, desde esquinas que elegí porque el camino de siempre cruza la zona y hay otro que no la cruza. En un día seco, el regreso a casa es por las mismas calles, en sentido contrario.",
    },
    why: {
      chart: (none, near, inside) => `100 escuelas como círculos: ${inside} dentro de una zona de alto riesgo, ${near} con una a 800 m o menos, ${none} sin ninguna tan cerca.`,
      key: ["en una zona", "cerca de una", "ninguna"],
      note: (n) => `De cada 100 escuelas, ${n} tienen una zona así de cerca`,
    },
    city: {
      title: (feet) => ["Para su ciudad:", `revisar estos ${feet} pies.`],
      text: (stuck, open) => `Desde ${stuck} esquinas cerca de Creekside Elementary no puedo confirmar otro camino que evite la zona. Para ${open} de ellas, lo que lo impide en el mapa es un tramo corto de Martin Drive. ¿De verdad lo cubre el agua en una inundación? Es una pregunta para el personal de inundaciones de la ciudad, no una solución.`,
      link: "Ver los cinco lugares",
      piece: (feet) => `Martin Drive, ${feet} pies`,
      keys: ["Tendría otro camino", "Seguiría sin otro"],
      alt: (open) => `Un modelo de las calles cerca de Creekside Elementary. Los caminos desde ${open} esquinas son verdes, y todos pasan por un tramo corto de Martin Drive.`,
    },
    limits: {
      title: ["Lo que el mapa", "no puede decirle."],
      count: (none, k) => `${none} de ${k}`,
      near: { title: "Estar cerca no es cruzar", text: (schools, k, of) => `Dibujé un camino cerca de cada una de ${schools} escuelas al azar que tienen una esquina a media milla o menos a pie. Donde pude saberlo, ${k} de ${of} (${((100 * k) / of).toFixed(1)}%) cruzan una zona de alto riesgo de inundación.` },
      none: { title: "A veces no hay otro camino", count: "caminos que cruzaron no tienen otro en el mapa que evite la zona.", text: "Por eso el plan empieza con quién recoge a su hijo o hija." },
      out: { title: "Otras calles también se inundan", text: "Los mapas de FEMA casi no incluyen las inundaciones repentinas, y las calles fuera de la zona también se pueden inundar. Esto es para planear, no para guiarse." },
    },
    try: { title: "Ahora, su escuela.", label: "¿Qué escuela es?", note: "Cualquier escuela pública de Estados Unidos. Su punto de inicio se queda en este dispositivo.", data: "Zonas de inundación de FEMA. Escuelas de la lista federal." },
  },
  near: "de las escuelas públicas de Estados Unidos en el mapa de FEMA tienen una zona de alto riesgo de inundación a cerca de media milla o menos (800 m en línea recta).",
  nearIn: (pct) => `Solo el ${pct}% está dentro de una.`,
  nearNone: "Ver un caso donde ningún camino evita la zona",
  city: {
    tab: (city) => `Todas las escuelas públicas de ${city}`,
    title: (k, n, city) => `${k} de ${n} escuelas de ${city} tienen caminos que cruzan una zona de inundación`,
    lead: (out, of) => `Cada barra es una escuela pública. El rojo es la parte de las esquinas a media milla o menos a pie cuyo camino más corto a la escuela cruza una zona de alto riesgo de inundación de FEMA. ${out} de estas ${of} escuelas están fuera de la zona. Donde no menciono otro camino, no pude confirmar ninguno.`,
    map: "Mapa de Boulder con el número de cada escuela. Rojo quiere decir que algunos caminos cruzan.",
    key: ["Algunos caminos cruzan una zona", "No encontré ningún cruce"],
    mapNote: "Las calles y las zonas se dibujan a una milla más o menos de cada escuela. Los números son los de la lista. Las marcas que quedarían encimadas están separadas.",
    download: "Descargar la lista",
    row: (k, n) => `${k} de ${n} esquinas cruzan la zona.`,
    ways: (k, of) => (k === 0 ? "" : k === of ? "Desde todas, otro camino queda fuera." : `Desde ${k}, otro camino queda fuera.`),
    inZone: "La escuela también está en la zona.",
    noneTitle: (n) => `${n} donde no encontré ningún cruce`,
    noCorner: (names) => `Sin una esquina lo bastante cerca para contar: ${names}.`,
    missing: (names) => `Los servidores de mapas no respondieron para: ${names}.`,
    readTitle: "Cómo leer esto",
    read: (days) => [
      "Sirve para decidir qué caminos ir a ver primero. Cuenta esquinas, no niños, y nadie ha recorrido estos caminos para revisarlos.",
      "No encontrar un cruce no es una promesa. Las calles fuera de la zona también se pueden inundar, y algunos caminos pasan por un puente o por terreno que el mapa no aclara.",
      `Las escuelas vienen de la lista federal de 2024-25. No cuento las escuelas cerradas ni las que son solo en línea. Las calles y las zonas se leyeron el ${days.join(" y el ")}.`,
    ],
    next: "Ahora revise su escuela",
    all: (n) => `Ver las ${n}`,
    look: {
      title: "Cinco lugares que una ciudad podría ir a ver primero",
      lead: (stuck, schools, opened, near) => `Cerca de ${schools} escuelas, ${stuck} caminos cruzan la zona y no puedo confirmar otro. Le pregunté al mapa: ¿y si un tramo corto de calle estuviera fuera de la zona? Estos cinco tramos abrirían otro camino para ${opened} de ellos, cerca de ${near} escuelas.`,
      top: (feet, open, stuck) => `${feet} pies de Martin Drive. ${open} de ${stuck} caminos.`,
      topText: "Aquí el arroyo Bear Creek pasa por un túnel debajo de la calle, junto a Creekside Elementary. Todos esos caminos nuevos pasan por este punto. Así que hay una sola pregunta: en una inundación grande, ¿el agua se queda en el túnel o sube a la calle? Es una pregunta para el personal de inundaciones de la ciudad.",
      picture: (open) => `Mapa cerca de Creekside Elementary. Los caminos a la escuela desde ${open} esquinas se juntan y cruzan la zona de inundación en un solo punto marcado de Martin Drive.`,
      school: "Escuela",
      keys: ["Esquina que gana otro camino", "Esquina que sigue sin otro", "El tramo de calle"],
      row: (feet, name) => `${feet} pies de ${name}`,
      opens: (k, names) => `Abre otro camino desde ${k} esquinas más, cerca de ${names}.`,
      campus: "Las dos comparten el terreno, así que cada esquina cuenta dos veces.",
      map: "Verlo en un mapa de calles",
      download: "Descargar los cinco lugares",
      limits: (left) => `Es una lista de lugares para ir a ver, no de qué construir. Mueve una línea en un mapa. No sabe qué tan hondo llega el agua, cuánto cuesta un arreglo ni cuántos niños caminan. Una línea en un mapa de inundación puede estar corrida más de 26 pies. Un camino que se abre también se puede inundar. Estos cinco tramos no resuelven los otros ${left} caminos. Una esquina cerca de dos escuelas cuenta una vez por cada una.`,
      jump: "Ver cinco lugares para ir a ver primero",
    },
  },
  trySchool: "Busque su escuela",
  makePlan: "Hacer mi plan familiar",
  writeSchool: "Escribir a la escuela",
  tapAgain: "Este es el punto de partida que eligió. Toque el mapa para moverlo.",
  tapPrivate: "Su punto de partida se queda en este dispositivo.",
  useLocation: "Usar mi ubicación como punto de partida",
  locating: "Buscando su ubicación…",
  locationNo: "No pude obtener su ubicación. Toque el mapa.",
  locationFar: "Está fuera de este mapa, que cubre más o menos una milla a cada lado de la escuela. Toque el mapa donde empieza el camino.",
  locationRough: "Su dispositivo solo sabe más o menos dónde está. Toque el mapa.",
  example: {
    around: "Esta es una esquina de ejemplo. La elegí porque su camino cruza la zona y hay otro que no la cruza. Toque el mapa para usar la suya.",
    crossing: "Esta es una esquina de ejemplo. La elegí porque su camino cruza la zona. Toque el mapa para usar la suya.",
    plain: "Esta es una esquina de ejemplo a media milla, más o menos. Toque el mapa para usar la suya.",
  },
  mapLabel: "Mapa del camino a la escuela. Toque para marcar el punto de partida. Con teclado, use las flechas para mover el punto de partida.",
  zoomIn: "Acercar",
  zoomOut: "Alejar",
  searchLabel: "Nombre de la escuela y ciudad",
  searchPlaceholder: "Washington Elementary, Boise",
  searching: "Buscando…",
  searchNone: "Ninguna escuela pública coincide. Use menos palabras o solo la ciudad.",
  searchUnfinished: "No pude terminar esta búsqueda porque la lista federal de escuelas tardó mucho. Es posible que su escuela sí esté en la lista.",
  searchError: "La lista federal de escuelas no responde. Espere un minuto e intente de nuevo.",
  searchSlow: "Su conexión o la lista federal de escuelas no responde. Intente de nuevo en un minuto.",
  searchBusy: "Llegaron demasiadas búsquedas a la vez desde su conexión a internet. Espere un minuto e intente de nuevo.",
  searchLoose: "Ninguna escuela coincide con todas las palabras. Estas coinciden con algunas, así que revise la ciudad. La lista federal puede usar otra ciudad.",
  searchClose: "Ninguna coincide exactamente. Estos nombres se parecen a lo que escribió.",
  searchReady: "Estas escuelas están guardadas en este sitio y se abren ahora:",
  searchReadyNone: "Ninguna escuela guardada en este sitio coincide con lo que escribió. Estas sí se abren ahora:",
  retrying: "El servidor de mapas no contestó. Intentando de nuevo.",
  loadingArea: "Buscando las calles y el mapa de inundación de esta escuela. Puede tardar hasta un minuto.",
  areaError: {
    streets: "El servidor del mapa de calles está ocupado. Intente de nuevo en un minuto.",
    flood: "El servidor de mapas de FEMA no responde. No voy a adivinar sin él. Intente de nuevo en un minuto.",
    schools: "La lista federal de escuelas no responde. Espere un minuto e intente de nuevo.",
    "not-found": "No encontré esa escuela en la lista federal. Búsquela por nombre.",
    offline: "No hay conexión a internet. Los planes que ya abrió sí funcionan sin ella.",
    busy: "Se pidieron demasiados mapas desde su conexión a internet. Espere diez minutos e intente de nuevo.",
    slow: "Su conexión o un servidor de mapas no responde. No voy a adivinar sin el mapa. Intente de nuevo en un minuto.",
    unknown: "Algo falló al preparar este mapa. Intente de nuevo en un minuto.",
  },
  tryAgain: "Intentar de nuevo",
  safety: "Para planear antes de una inundación, no para guiarse durante una. Nunca camine ni maneje a través de aguas de inundación. Siga las instrucciones de las autoridades. Los mapas de FEMA dejan fuera gran parte de las inundaciones repentinas, y las calles fuera de la zona también se pueden inundar.",
  /** The same words without the last sentence, for a screen that has just said it in `notAll`. */
  safetyShort: "Para planear antes de una inundación, no para guiarse durante una. Nunca camine ni maneje a través de aguas de inundación. Siga las instrucciones de las autoridades.",
  streetByStreet: "Calle por calle",
  unnamed: "camino sin nombre",
  offPath: "línea recta hasta la calle más cercana, sin camino en el mapa",
  cls: ["fuera de la zona", "en zona de inundación", "puente sobre la zona", "sin mapa de FEMA"],
  corners: (x, n) => `Desde ${x} de las ${n} esquinas de calles a media milla o menos a pie, el camino más corto a la escuela cruza la zona.`,
  showCorners: "Mostrar todas las esquinas en el mapa",
  hideCorners: "Ocultar las esquinas",
  cornerKey: { cross: "el camino cruza la zona, y no puedo confirmar cómo rodearla", around: "el camino cruza la zona, y otro queda fuera", clear: "no encontré ningún cruce" },
  around: (k, of) => (k ? `Desde ${k} de esas ${of}, otro camino queda fuera.` : "No puedo confirmar cómo rodearla desde ninguna de ellas."),
  noWay: "No planee ir a pie si hay una inundación. Planee que alguien recoja a los niños, o que ellos esperen con el personal de la escuela hasta que las autoridades digan que las calles están abiertas.",
  notAll: "Quedar fuera de la zona no es una garantía. La zona de alto riesgo de FEMA no incluye algunos terrenos detrás de diques y deja fuera gran parte de las inundaciones repentinas. Las calles fuera de ella también se pueden inundar.",
  planExample: "Este mapa usa una esquina de ejemplo, no la suya.",
  planSetStart: "Marcar su punto de partida",
  planWalk: "El camino",
  planTitle: "Nuestro plan para inundaciones",
  stay: "Si las calles están inundadas, espere con el personal de la escuela hasta que llegue esta persona",
  stayWhy: "Dé este nombre también a la oficina de la escuela. Pregunte quién está autorizado para recoger a su hijo o hija.",
  meet: "Si la escuela cierra temprano y las calles están secas, nos vemos en",
  second: "Si ese lugar no sirve, un adulto llevará a los niños a",
  pick: "Elija un lugar",
  other: "Otro lugar",
  otherLabel: "Nombre del lugar",
  spotWalk: (d) => `a ${d} a pie de la escuela, fuera de la zona. También se puede inundar.`,
  spotWet: (d) => `El camino más corto hasta allí tiene ${d} en la zona de inundación.`,
  spotBridge: "El camino más corto hasta allí pasa por un puente sobre la zona. El mapa no dice si queda por encima del agua.",
  spotUnmapped: "Parte del camino más corto hasta allí está en terreno sin mapa de FEMA.",
  spotNoWalk: "No encontré un camino a pie hasta allí en este mapa.",
  spotAround: (d) => `El otro camino, que rodea la zona, mide ${d}.`,
  spotAroundGap: (d) => `El camino que evita esa parte mide ${d}.`,
  spotNoWay: "Y no encontré un camino hasta allí que quede fuera de ella.",
  spotOwn: "No puedo revisar el camino hasta este lugar.",
  spotsWet: "No encontré aquí un edificio cuyo camino más corto desde la escuela quede fuera de la zona, así que dejé estos espacios vacíos. Elija uno usted, y planee que alguien recoja a los niños en la escuela.",
  spotsOne: "No encontré otro edificio cuyo camino más corto desde la escuela quede fuera de la zona, así que elija ese lugar usted.",
  spotsPick: "No encontré aquí un edificio cuyo camino más corto desde la escuela quede fuera de la zona, así que elija uno usted.",
  spotsNone: "No encontré un lugar público con nombre fuera de la zona en este mapa. Escriba uno.",
  spotsCut: "Este mapa tiene demasiados lugares para revisarlos todos, así que puede haber alguno que no vi.",
  suggested: (n) => (n > 1 ? "Puse dos edificios fuera de la zona. Cámbielos por los lugares que prefiera." : "Puse un edificio fuera de la zona. Cámbielo por el lugar que prefiera."),
  askFirst: "Pregunte antes si las familias pueden esperar allí.",
  avoid: "Calles con un tramo en la zona",
  avoidNone: "Ninguna calle con nombre cerca de la escuela está en zona de alto riesgo de inundación en este mapa. Aun así, el agua puede cubrir otras calles.",
  avoidMore: (n) => `y ${n} más. Busque el azul en el mapa.`,
  avoidGaps: "FEMA no tiene mapa de algunas o de todas las calles de aquí, así que este mapa no puede decir cuáles están en zona de alto riesgo de inundación.",
  avoidShared: (names, usual) => `${usual ? "Este camino" : "El otro camino"} usa un tramo de ${names} que está fuera de la zona.`,
  notRoute: "No use esta ruta durante una inundación.",
  call: "A quién llamar",
  who: "Nombre",
  /** Short, because it is a hint inside a half-width box on a phone. The label below says it in full. */
  farWho: "Alguien de lejos",
  farWhoLabel: "Alguien que viva en otra ciudad",
  phone: "Teléfono",
  office: "Oficina de la escuela",
  rules: "Las reglas",
  rule: [
    "Nunca camine ni maneje a través de aguas de inundación, aunque parezcan poco profundas.",
    "Si hay agua en la calle, dé la vuelta y quédese donde esté seco. Regrese con el personal de la escuela solo si no tiene que cruzar agua, y llame.",
    "Si alguien está en peligro, llame al 911.",
    "Haga lo que digan las autoridades, los maestros y los guardias escolares de cruce. Active las alertas de emergencia en su teléfono.",
  ],
  print: "Imprimir este plan",
  share: "Compartir como texto",
  copied: "Copiado. Péguelo donde quiera.",
  copyFail: "No se pudo copiar. Seleccione el texto y cópielo.",
  deviceOnly: "Lo que escribe se queda en este dispositivo.",
  offlineReady: "Guardado. Este plan se abre en este dispositivo sin internet.",
  forget: "Borrar lo que escribí",
  forgot: "Borrado.",
  shareFor: (school) => `Plan para inundaciones de ${school}`,
  notFound: "Esa página no existe. Busque la escuela de su hijo.",
  crashed: "Algo falló en esta página. Lo que escribió sigue guardado en este dispositivo.",
  backToWalk: "Volver al camino",
  madeWith: (fema) => `Hecho con Dry Way Home, con datos de FEMA y OpenStreetMap leídos el ${fema}.`,
  letterTitle: "Pídale a la escuela el plan que tiene para inundaciones",
  letterLabel: "Su carta. Cambie lo que quiera.",
  copy: "Copiar la carta",
  mail: "Abrir en mi correo",
  letterNote: "Agregue usted la dirección de la escuela. Este sitio no envía nada.",
  place: {
    library: "biblioteca", community_centre: "centro comunitario", fire_station: "estación de bomberos", place_of_worship: "lugar de culto",
    school: "escuela", park: "parque", townhall: "municipalidad",
  },
};

export const COPY: Record<Lang, Copy> = { en, es };

const REASONS: Record<Lang, Record<Reason, string>> = {
  en: {
    "school-in-zone": "The school itself sits in the zone, so every walk ends in it. Ask the school where children go when it floods.",
    "start-in-zone": "The start is in the zone, so every walk begins in it.",
    bridge: "The only way around uses a bridge over the zone. The flood map doesn’t say if the bridge stays above water.",
    unmapped: "Part of the way is on ground FEMA hasn’t mapped. No map is not the same as no risk.",
    "bridge-and-unmapped": "The only way around uses a bridge over the zone and ground FEMA hasn’t mapped.",
    "no-path-near-start": "From that start I found no mapped street or path nearby that you can reach without crossing water, a freeway or tracks. Tap closer to a street.",
    "no-path-near-school": "There is no mapped street or path near this school’s map pin.",
    "not-connected": "The mapped streets don’t connect this start to the school.",
    "outside-map": "That start is off the map. Tap within a mile of the school.",
  },
  es: {
    "school-in-zone": "La escuela misma está en la zona, así que todo camino termina en ella. Pregunte en la escuela a dónde van los niños cuando hay una inundación.",
    "start-in-zone": "El punto de partida está en la zona, así que todo camino empieza en ella.",
    bridge: "La única forma de rodear la zona es por un puente que pasa sobre ella. El mapa de inundación no dice si el puente queda por encima del agua.",
    unmapped: "Parte del camino está en terreno sin mapa de FEMA. Sin mapa no quiere decir sin riesgo.",
    "bridge-and-unmapped": "La única forma de rodear la zona es por un puente que pasa sobre ella y por terreno sin mapa de FEMA.",
    "no-path-near-start": "Desde ese punto de partida no encontré calle ni camino cercano en el mapa al que se llegue sin cruzar agua, una autopista o vías de tren. Toque más cerca de una calle.",
    "no-path-near-school": "No hay calle ni camino cerca de esta escuela en el mapa.",
    "not-connected": "Las calles del mapa no conectan este punto de partida con la escuela.",
    "outside-map": "Ese punto de partida está fuera del mapa. Toque a menos de una milla de la escuela.",
  },
};

/** What the plan says about the walk to a place. If its shortest walk goes into the zone, that comes first, with the feet. */
export function placeNote(p: PlanPlace, lang: Lang): string {
  const t = COPY[lang];
  const kind = t.place[p.kind];
  if (p.clear) return `${kind}, ${t.spotWalk(distance(p.usual!.length, lang))}`;
  if (!p.usual) return `${kind}. ${t.spotNoWalk}`;
  if (p.usual.wetLength) return `${kind}. ${t.spotWet(distance(p.usual.wetLength, lang))} ${p.walk === null ? t.spotNoWay : t.spotAround(distance(p.walk, lang))}`;
  const [bridge, gap] = [BRIDGE, UNMAPPED].map((c) => p.usual!.pieces.some((x) => x.cls === c));
  const around = p.walk !== null && (bridge ? t.spotAround : t.spotAroundGap)(distance(p.walk, lang));
  return [`${kind}.`, bridge && t.spotBridge, gap && t.spotUnmapped, around].filter(Boolean).join(" ");
}

export function verdict(a: Answer, lang: Lang): { title: string; body: string } {
  const d = (m: number) => distance(m, lang);
  const es = lang === "es";
  const why = a.reason ? REASONS[lang][a.reason] : "";
  const wet = a.usual?.wetLength ? (es ? `El camino usual tiene ${d(a.usual.wetLength)} dentro de la zona de alto riesgo de inundación. ` : `The usual walk spends ${d(a.usual.wetLength)} in the high-risk zone. `) : "";
  const over = !wet && a.usual?.pieces.some((p) => p.cls === 2) ? (es ? "El camino usual pasa por un puente sobre la zona. " : "The usual walk uses a bridge over the zone. ")
    : !wet && a.kind === "dry-found" && a.usual?.pieces.some((p) => p.cls === 3) ? (es ? "El camino usual pasa por terreno sin mapa de FEMA. " : "The usual walk is partly on ground FEMA hasn’t mapped. ") : "";
  switch (a.kind) {
    case "usual-dry":
      return es
        ? { title: "El camino usual queda fuera de la zona", body: `${d(a.usual!.length)}, sin entrar en una zona de alto riesgo de inundación en este mapa.` }
        : { title: "The usual walk stays out of the zone", body: `${d(a.usual!.length)}, never entering a high-risk zone on this map.` };
    case "dry-found": {
      const more = a.dry!.length - a.usual!.length;
      const total = d(a.dry!.length);
      // Within 15 meters, "longer" would be too exact for this map.
      const size = more > 15
        ? es ? `El otro camino es ${d(more)} más largo: ${total} en total.` : `This one is ${d(more)} longer: ${total} in all.`
        : more < -15
        ? es ? `El otro camino es ${d(-more)} más corto: ${total} en total.` : `This one is ${d(-more)} shorter: ${total} in all.`
        : es ? `El otro camino mide más o menos lo mismo: ${total} en total.` : `This one is about the same length: ${total} in all.`;
      const far = more > 1609 ? (es ? " Es un rodeo largo para ir a pie." : " That is a long way round on foot.") : "";
      return es
        ? { title: "Otro camino queda fuera de la zona", body: `${wet}${over}${size}${far} Revise usted las aceras y los cruces.` }
        : { title: "Another way stays out of the zone", body: `${wet}${over}${size}${far} Check its sidewalks and crossings yourself.` };
    }
    case "none":
      return es
        ? { title: "No encontré en este mapa un camino que evite la zona", body: `${wet}${why || "Probé con todas las calles y caminos de este mapa, y cada forma de llegar entra en la zona."}` }
        : { title: "No way around found on this map", body: `${wet}${why || "I tried every mapped street and path here, and each way goes into the zone."}` };
    case "unknown":
      return { title: es ? "No se puede saber" : "Can’t tell", body: wet + why };
  }
}

export function letter(o: { school: string; inZone: 0 | 1 | 2 | 3; total: number; crossing: number; avoid: string[]; date: string }, lang: Lang) {
  const streets = o.avoid.slice(0, 5).join(", ");
  if (lang === "es") {
    const fact =
      o.inZone === 1
        ? "Según el mapa de FEMA, la escuela está en una zona de alto riesgo de inundación."
        : o.inZone === 3
          ? "FEMA no tiene un mapa de inundación para el terreno de la escuela."
          : "Según el mapa de FEMA, la escuela está fuera de la zona de alto riesgo de inundación.";
    return `Asunto: ¿Cuál es el plan de la escuela para una inundación?

Estimado personal de la oficina de ${o.school}:

Mi familia va y vuelve de la escuela a pie. ${fact}${
      o.crossing && o.inZone !== 1 ? ` ${o.inZone === 3 ? "Desde" : "Pero desde"} ${o.crossing} de las ${o.total} esquinas de calles a media milla o menos a pie, el camino más corto a la escuela cruza esa zona.` : ""
    }${streets ? ` Las calles cercanas con tramos en la zona incluyen: ${streets}.` : ""}

Quisiera saber:
1. ¿Cómo avisan a las familias si la escuela cierra temprano o se retrasa la salida por una inundación?
2. ¿Dónde esperan los niños si no pueden irse a pie?
3. ¿Dónde podemos recogerlos si las calles alrededor de la escuela están cerradas?
4. ¿Hay un plan escrito que puedan compartir con las familias?

Los datos son del mapa de FEMA y de OpenStreetMap, leídos el ${o.date}. Los mapas de FEMA no muestran todas las inundaciones.

Gracias,
`;
  }
  const fact =
    o.inZone === 1
      ? "FEMA’s map puts the school in a high-risk flood zone."
      : o.inZone === 3
        ? "FEMA has no flood map for the school’s ground."
        : "FEMA’s map puts the school outside the high-risk flood zone.";
  return `Subject: What is the school’s plan for a flood?

Dear ${o.school} office,

My family walks to and from school. ${fact}${
    o.crossing && o.inZone !== 1 ? ` ${o.inZone === 3 ? "From" : "But from"} ${o.crossing} of the ${o.total} street corners within a half-mile walk, the shortest way to school crosses that zone.` : ""
  }${streets ? ` Nearby streets with a stretch in the zone include ${streets}.` : ""}

Could you tell me:
1. How do you reach families if school closes early or dismissal is held because of flooding?
2. Where do children wait if they can’t walk home?
3. Where can we pick them up if the streets around the school are closed?
4. Is there a written plan you can share with families?

This comes from FEMA’s flood map and OpenStreetMap, read ${o.date}. FEMA’s maps don’t show every flood.

Thank you,
`;
}
