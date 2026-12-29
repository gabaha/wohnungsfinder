// Tägliche Prüfung: Ist das Inserat noch online, hat sich der Preis geändert?
import { euro, linkNummer } from "../public/gemeinsam.js";
import { bekanntesPortal, hole, holeInserat, kannSofort, klartext } from "./import.js";

const WEG = /(immobilie|objekt|inserat|anzeige|wohnung|seite) (wurde |ist |konnte )?(leider )?nicht (mehr )?(gefunden|verfügbar|online|aktiv)|existiert nicht( mehr)?\b|bereits (vermietet|vergeben)/;
const ZWISCHENSEITE = /consent|cookie|login|anmeld|captcha|challenge/i;
const PORTAL = { test: (host) => bekanntesPortal(`https://${host}/`) };

// Einheitliche Schreibweise, damit „Musterstr. 5“ und „Musterstraße 5“ zusammenpassen.
const einheitlich = (t) => String(t || "").replace(/\u00ad|&shy;/g, "").toLowerCase().replace(/stra(ß|ss)e|str\./g, "str").replace(/\s+/g, " ");

async function pruefeWillhaben(w, abruf) {
  const { offline, felder } = await holeInserat(w.url, abruf);
  return offline || felder.inserat === "offline" ? { stand: "offline" } : { stand: "online", miete: felder.miete };
}

// Andere Anbieter: Die Seite gilt nur als online, wenn dort noch die Straße der Wohnung steht.
async function pruefeSeite(w, abruf) {
  const start = new URL(w.url);
  const { antwort, ziel } = await hole(w.url, PORTAL, abruf);
  if ([404, 410].includes(antwort.status)) return { stand: "offline" };
  if (!antwort.ok) return { stand: "unklar" };
  const kennung = linkNummer(start) || start.pathname.split("/").filter(Boolean).at(-1) || start.hostname;
  if (!ziel.href.includes(kennung)) return { stand: ziel.hostname === start.hostname && !ZWISCHENSEITE.test(ziel.href) ? "offline" : "unklar" };
  const seite = einheitlich(klartext((await antwort.text()).replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, " ")));
  const strasse = einheitlich(w.adresse).replace(/[,\d].*$/, "").trim();
  const da = strasse.length > 3 && seite.includes(strasse);
  const weg = WEG.test(seite);
  return { stand: da && !weg ? "online" : weg && !da ? "offline" : "unklar" };
}

export async function pruefeInserate(store, { abruf = fetch, pause = 700 } = {}) {
  const warte = (ms) => new Promise((r) => setTimeout(r, pause ? ms : 0));
  const frage = async (w) => {
    try {
      if (kannSofort(w.url)) return await pruefeWillhaben(w, abruf);
      return bekanntesPortal(w.url) ? await pruefeSeite(w, abruf) : { stand: "unklar" };
    } catch {
      return { stand: "unklar" };
    }
  };

  const befunde = [];
  for (const w of [...store.liste("auswahl"), ...store.liste("neu")].filter((x) => x.url)) {
    let befund = await frage(w);
    // Neu verschwunden gilt erst, wenn es beim zweiten Versuch auch so ist.
    if (befund.stand === "offline" && w.inserat !== "offline") {
      await warte(5000);
      if ((await frage(w)).stand !== "offline") befund = { stand: "unklar" };
    }
    befunde.push({ id: w.id, ...befund });
    await warte(pause);
  }
  // Verschwindet auf einmal mehr als die Hälfte, stimmt eher mit der Prüfung etwas nicht.
  const frischWeg = befunde.filter((b) => b.stand === "offline" && store.wohnung(b.id).inserat !== "offline");
  if (frischWeg.length > 3 && frischWeg.length > befunde.length / 2) for (const b of frischWeg) b.stand = "unklar";

  const aenderungen = [];
  const unklar = [];
  for (const { id, stand, miete } of befunde) {
    const w = store.wohnung(id);
    const name = `${w.titel} (${w.liste === "neu" ? "Neu gefunden" : "Rangliste"})`;
    if (stand === "unklar") { unklar.push({ id, titel: w.titel, url: w.url }); continue; }
    const vorher = w.inserat;
    store.inseratStand(id, stand);
    if (stand === "offline" && vorher !== "offline") aenderungen.push(`${name}: Inserat ist nicht mehr online`);
    if (stand === "online" && vorher === "offline") aenderungen.push(`${name}: Inserat ist wieder online`);

    // Neue Preise übernehmen, ohne selbst eingetragene Werte zu überschreiben.
    const alt = w.inseratMiete;
    if (!(miete > 0) || miete === alt) continue;
    const werte = { inseratMiete: miete };
    if (alt > 0) {
      werte.mieteAlt = alt;
      if (w.miete === alt) werte.miete = miete;
      if (w.warm > 0) werte.warm = Math.round((w.warm + miete - alt) * 100) / 100;
      aenderungen.push(`${name}: Preis ${miete < alt ? "gesenkt" : "erhöht"} von ${euro(alt)} auf ${euro(miete)}`);
    }
    store.aendern(id, werte);
  }
  const zahl = (s) => befunde.filter((b) => b.stand === s).length;
  return { aenderungen, unklar, online: zahl("online"), offline: zahl("offline") };
}
