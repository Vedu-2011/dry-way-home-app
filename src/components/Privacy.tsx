"use client";
import type { ReactNode } from "react";
import { COPY } from "@/lib/copy";
import { useLang } from "@/lib/store";
import { useTab } from "./useTab";

/**
 * Every line here was written from the code. If one of these files changes what it keeps or sends, this page changes too:
 * lib/store.ts and lib/offline.ts (what stays), api/schools, api/area and lib/sources.ts (what goes out), lib/limit.ts (the count).
 */
const ISSUES = "https://github.com/Vedu-2011/dry-way-home-app/issues";
const VERCEL = "https://vercel.com/legal/privacy-notice";
const link = (href: string, text: string) => <a className="link" href={href}>{text}</a>;

interface Words {
  title: string;
  stays: string;
  staysList: string[];
  goes: string;
  goesList: string[];
  none: string;
  parts: { h: string; p: ReactNode[] }[];
  updated: string;
}
const en: Words = {
  title: "What stays on your device, and what doesn’t",
  stays: "Stays in your browser",
  staysList: ["Where your walk starts", "Your meeting places", "Who picks up your child", "The names and phone numbers in your plan"],
  goes: "Goes out",
  goesList: ["What you type in the school search", "Which school you open", "Your internet address, as on any website"],
  none: "No accounts, no cookies, no ads, and no tracking of who visits.",
  parts: [
    {
      h: "When you search for a school",
      p: [
        "From the third letter on, what you type goes to this site. From there it can go to the federal list of public schools, run by the National Center for Education Statistics. So type a school or a city, not a person’s name or your home address.",
        "To answer the next person faster, the site’s host keeps the answer to a search for up to one day, and your browser keeps it for up to an hour. For a short time, the host’s log can also show me the words people searched for and the schools they opened.",
      ],
    },
    {
      h: "When you open a school",
      p: [
        "Some schools come with the site, and their maps are already here. For any other school, this site’s server asks for the map: the school’s number goes to the federal school list, and a square about two miles wide around the school goes to FEMA and to a street map server.",
        "The first street map server asked is overpass-api.de. If it fails or is slow, the next is maps.mail.ru, which belongs to VK, a Russian company, and then overpass.private.coffee. None of these services gets your start point or your internet address from this site.",
        "The host keeps a finished map for up to 7 days, and your browser for up to one day.",
      ],
    },
    {
      h: "Your location",
      p: ["This site only asks for it when you tap “Use my location as the start”. Your device works out where you are, sometimes with help from the company that made it or its browser. The answer stays in your browser, like a start you tap on the map."],
    },
    {
      h: "Your internet address",
      p: [
        <>Vercel hosts this site. Like any host, it gets your internet (IP) address and the name of your browser. {link(VERCEL, "Vercel’s privacy notice")} says what it does with them.</>,
        "The school list and the map servers are free and shared, so this site counts how many searches and new maps each internet connection asks for. It scrambles your address first and keeps the count in the server’s memory, never in a database. A count lasts one minute for searches and ten minutes for maps. Then it is deleted, or as soon as the server wakes up if it was asleep.",
      ],
    },
    {
      h: "What your browser keeps",
      p: [
        "For each plan: the start, the meeting places, who picks up your child, the names and phone numbers, and the school office’s number. It also keeps your language and which plan you opened last.",
        "When you open a plan, your browser also saves that school’s pages and map, so the plan opens with no internet.",
        "All of this has no end date. It stays until you erase it or your browser clears it, and anyone who uses the same browser can open it. The letter to the school isn’t saved at all.",
      ],
    },
    {
      h: "How to erase it",
      p: [
        "Open the plan and tap “Erase what I wrote”. That removes what you wrote and the saved pages for that school. Your language and a general copy of this site stay. To remove those too, clear this site’s data in your browser’s settings.",
        "There is no plan for me to delete, because I never get it.",
      ],
    },
    {
      h: "When you share, or leave this site",
      p: ["If you share, copy, print or email a plan or a letter, it goes to the app or person you pick. A link to another site, like OpenStreetMap or FEMA, opens that site, and its own rules count there."],
    },
    {
      h: "Children",
      p: ["Nobody has to give a name or an age to use this site. The plan has boxes for names and phone numbers, so it is best for a child to fill it in with a parent."],
    },
    {
      h: "Questions",
      p: [<>Ask on {link(ISSUES, "this project’s page on GitHub")}. You need a GitHub account, and everyone can read what you post. Please leave out names, phone numbers and addresses.</>],
    },
  ],
  updated: "Last updated December 24, 2026. If the site starts to keep or send something else, I will change this page.",
};
const es: Words = {
  title: "Qué se queda en su dispositivo y qué no",
  stays: "Se queda en su navegador",
  staysList: ["Dónde empieza su camino", "Sus puntos de encuentro", "Quién recoge a su hijo o hija", "Los nombres y teléfonos de su plan"],
  goes: "Sale de su dispositivo",
  goesList: ["Lo que escribe al buscar una escuela", "Qué escuela abre", "Su dirección de internet, como en cualquier sitio web"],
  none: "No hay cuentas, ni cookies, ni anuncios, ni seguimiento de quién visita el sitio.",
  parts: [
    {
      h: "Cuando busca una escuela",
      p: [
        "Desde la tercera letra, lo que escribe llega a este sitio. De ahí puede ir a la lista federal de escuelas públicas, del National Center for Education Statistics. Por eso, escriba una escuela o una ciudad, no el nombre de una persona ni la dirección de su casa.",
        "Para contestar más rápido a la siguiente persona, el servicio que aloja este sitio guarda la respuesta de una búsqueda hasta un día, y su navegador hasta una hora. Por poco tiempo, el registro de ese servicio también me puede mostrar las palabras que se buscaron y las escuelas que se abrieron.",
      ],
    },
    {
      h: "Cuando abre una escuela",
      p: [
        "Algunas escuelas vienen con el sitio y sus mapas ya están aquí. Para cualquier otra, el servidor de este sitio pide el mapa: el número de la escuela va a la lista federal, y un cuadro de unas dos millas de ancho alrededor de la escuela va a FEMA y a un servidor de mapas de calles.",
        "El primer servidor de calles es overpass-api.de. Si falla o tarda, sigue maps.mail.ru, que es de VK, una empresa rusa, y después overpass.private.coffee. Ninguno de estos servicios recibe de este sitio su punto de partida ni su dirección de internet.",
        "El servicio que aloja el sitio guarda un mapa terminado hasta 7 días, y su navegador hasta un día.",
      ],
    },
    {
      h: "Su ubicación",
      p: ["Este sitio solo la pide cuando toca “Usar mi ubicación como punto de partida”. Su dispositivo calcula dónde está, a veces con ayuda de la empresa que lo hizo o que hizo el navegador. La respuesta se queda en su navegador, igual que un punto de partida que toca en el mapa."],
    },
    {
      h: "Su dirección de internet",
      p: [
        <>Vercel aloja este sitio. Como cualquier servicio así, recibe su dirección de internet (IP) y el nombre de su navegador. {link(VERCEL, "El aviso de privacidad de Vercel")} (en inglés) dice qué hace con ellos.</>,
        "La lista de escuelas y los servidores de mapas son gratis y compartidos, así que este sitio cuenta cuántas búsquedas y cuántos mapas nuevos pide cada conexión a internet. Primero revuelve su dirección para que no se pueda leer, y guarda la cuenta en la memoria del servidor, nunca en una base de datos. La cuenta dura un minuto para las búsquedas y diez minutos para los mapas. Después se borra, o en cuanto el servidor despierta si estaba dormido.",
      ],
    },
    {
      h: "Qué guarda su navegador",
      p: [
        "De cada plan: el punto de partida, los puntos de encuentro, quién recoge a su hijo o hija, los nombres y teléfonos, y el teléfono de la oficina de la escuela. También guarda su idioma y cuál fue el último plan que abrió.",
        "Cuando abre un plan, su navegador también guarda las páginas y el mapa de esa escuela, para que el plan se abra sin internet.",
        "Nada de esto tiene fecha de vencimiento. Se queda hasta que usted lo borre o su navegador lo limpie, y cualquiera que use el mismo navegador lo puede abrir. La carta a la escuela no se guarda.",
      ],
    },
    {
      h: "Cómo borrarlo",
      p: [
        "Abra el plan y toque “Borrar lo que escribí”. Eso quita lo que escribió y las páginas guardadas de esa escuela. Se quedan su idioma y una copia general de este sitio. Para quitarlos también, borre los datos de este sitio en los ajustes de su navegador.",
        "Yo no tengo ningún plan que borrar, porque nunca lo recibo.",
      ],
    },
    {
      h: "Cuando comparte, o sale de este sitio",
      p: ["Si comparte, copia, imprime o envía un plan o una carta, va a la aplicación o a la persona que usted elija. Un enlace a otro sitio, como OpenStreetMap o FEMA, abre ese sitio, y ahí valen sus propias reglas."],
    },
    {
      h: "Niños y niñas",
      p: ["Nadie tiene que dar su nombre ni su edad para usar este sitio. El plan tiene espacios para nombres y teléfonos, así que es mejor que un niño o una niña lo llene con su mamá, su papá o quien le cuide."],
    },
    {
      h: "Preguntas",
      p: [<>Pregunte en {link(ISSUES, "la página de este proyecto en GitHub")}. Necesita una cuenta de GitHub, y todos pueden leer lo que publique. No ponga nombres, teléfonos ni direcciones.</>],
    },
  ],
  updated: "Última actualización: 24 de diciembre de 2026. Si el sitio empieza a guardar o enviar algo más, cambiaré esta página.",
};

const HEAD = "font-display text-2xl leading-tight font-extrabold tracking-tight text-balance lg:text-[1.9rem]";

export function Privacy() {
  const [lang] = useLang();
  const t = lang === "es" ? es : en;
  useTab(COPY[lang].privacyLink);
  return (
    <main className="mx-auto grid max-w-6xl gap-12 px-5 pt-24 pb-16 sm:px-8 lg:gap-16 lg:pt-32">
      <h1 className="max-w-[17ch] font-display text-[clamp(2.6rem,7vw,5.6rem)] leading-[0.92] font-black tracking-tight text-balance">{t.title}</h1>
      <section className="grid gap-x-14 gap-y-8 text-lg sm:grid-cols-2">
        {[[t.stays, t.staysList] as const, [t.goes, t.goesList] as const].map(([h, list]) => (
          <div key={h} className="grid content-start gap-3">
            <h2 className={HEAD}>{h}</h2>
            <ul className="grid list-disc gap-1.5 pl-5">{list.map((one) => <li key={one}>{one}</li>)}</ul>
          </div>
        ))}
        <p className="font-semibold sm:col-span-2">{t.none}</p>
      </section>
      {t.parts.map((s) => (
        <section key={s.h} className="grid items-start gap-3 lg:grid-cols-[1fr_1.7fr] lg:gap-x-14">
          <h2 className={HEAD}>{s.h}</h2>
          <div className="grid max-w-[62ch] gap-3">{s.p.map((p, i) => <p key={i}>{p}</p>)}</div>
        </section>
      ))}
      <p>{t.updated}</p>
    </main>
  );
}
