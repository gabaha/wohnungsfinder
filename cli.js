#!/usr/bin/env node
// Werkzeug für den Hintergrunddienst und für Wartung.
//
//   cli.js gate                                 offene Aufträge übernehmen (oder {"wakeAgent": false})
//   cli.js liste [auswahl|neu|archiv]           kurze Übersicht mit Punkten
//   cli.js zeig <id>                            alle Angaben, Bilder und Dateipfade einer Wohnung
//   cli.js setz <id> <datei.json>               Felder ändern
//   cli.js neu <datei.json>                     Fund(e) der täglichen Suche in „Neu gefunden“ eintragen
//   cli.js pruefen                              Einmal am Tag: Sind die Inserate noch online? Hat sich der Preis geändert?
//   cli.js inserat <id> online|offline          Ergebnis einer Prüfung im Browser eintragen
//   cli.js laden <id>                           Eckdaten und Fotos von willhaben (nach)laden
//   cli.js bild <id> <datei|https-Link> [plan] [Titel]
//   cli.js bildart <bild-id> foto|plan|titelbild|weg
//   cli.js skizze <id> <plan.json> [Titel]      Grundriss-Skizze zeichnen und eintragen (Format: lib/grundriss.js)
//   cli.js wege <id>                            Lage, Gehzeiten, Steigung und Hochwasserzone berechnen
//   cli.js einstellung <name> <datei.json>      zentren, ziele oder aerzte eintragen
//   cli.js fertig|fehler <auftrag-id> "<Antwort>"
//   cli.js felder                               erlaubte Felder und Werte
//   cli.js wiederherstellen <sicherung.json>    Sicherung in einen leeren Datenordner einspielen
import fs from "node:fs";
import path from "node:path";

import { bildTyp, holeBilder, holeInserat, kannSofort } from "./lib/import.js";
import { zeichneGrundriss } from "./lib/grundriss.js";
import { pruefeInserate } from "./lib/pruefen.js";
import { createStore } from "./lib/store.js";
import { berechneWege, stadtteilVon, sucheAdresse } from "./lib/wege.js";
import { FELDER, euro, nochPruefen, punkte, qmText, rangliste, stockKurz, warnungen } from "./public/gemeinsam.js";

const [befehl, ...rest] = process.argv.slice(2);
const store = createStore();
const ausgabe = (wert) => console.log(typeof wert === "string" ? wert : JSON.stringify(wert, null, 1));
const liesJson = (datei) => JSON.parse(fs.readFileSync(datei === "-" ? 0 : datei, "utf8"));
const muss = (id) => { const w = store.wohnung(id); if (!w) throw new Error(`Wohnung ${id} nicht gefunden.`); return w; };
// „nochPruefen“ nennt, was im Alter besonders zählt und noch niemand in Text, Fotos und Plan nachgesehen hat.
const mitPfad = (w) => ({ ...w, nochPruefen: nochPruefen(w), bilder: w.bilder.map((b) => ({ ...b, datei: path.join(store.bildOrdner, path.basename(b.url)) })) });

async function laden(w) {
  if (!kannSofort(w.url)) throw new Error("Nur willhaben-Links lassen sich direkt laden. Andere Seiten bitte im Browser lesen.");
  const { offline, felder, bilder } = await holeInserat(w.url);
  if (offline) { store.inseratStand(w.id, "offline"); return "Inserat ist offline."; }
  // Schon Eingetragenes bleibt stehen.
  const neu = Object.fromEntries(Object.entries(felder).filter(([k]) => w[k] === undefined || k === "inserat" || (k === "titel" && /willhaben/.test(w.titel))));
  store.aendern(w.id, neu);
  const anzahl = w.bilder.some((b) => b.herkunft === "inserat") ? 0 : await holeBilder(store, w.id, bilder);
  return `${Object.keys(neu).length} Felder, ${anzahl} Fotos.`;
}

async function wege(w) {
  const e = store.einstellungen();
  const felder = {};
  const nurStrasse = w.adresse && !/\d/.test(w.adresse);
  const ort = w.adresse ? await sucheAdresse(w.adresse, w.ort) : null;
  // Ohne Hausnummer-Treffer liegt der Kartenpunkt des Inserats meist näher als die Straßenmitte.
  const karteBesser = ort && !ort.genau && Number.isFinite(w.lat) && Math.hypot((ort.lat - w.lat) * 111, (ort.lon - w.lon) * 74) < 1.5;
  const punkt = ort && !karteBesser ? [ort.lat, ort.lon] : [w.lat, w.lon];
  if (ort) Object.assign(felder, { lat: punkt[0], lon: punkt[1] });
  if (!punkt.every(Number.isFinite)) throw new Error("Weder Adresse noch Koordinaten bekannt.");
  // Ohne Stadtteil fehlt die Wohnung beim Anhaken der Orte.
  felder.stadtteil = w.stadtteil || (!karteBesser && ort?.stadtteil) || (await stadtteilVon(punkt).catch(() => "")) || undefined;
  const zentrum = e.zentren[w.ort] || Object.entries(e.zentren).find(([name]) => String(w.ort || "").includes(name))?.[1];
  const { felder: zeiten, extras } = await berechneWege(punkt, { zentrum, ziele: e.ziele, aerzte: e.aerzte });
  const andere = (w.extras || []).filter((x) => !extras.some((y) => y.name === x.name));
  store.aendern(w.id, { ...felder, ...zeiten, extras: [...andere, ...extras] });
  return { ...zeiten, extras, lage: ort && !karteBesser ? (ort.genau ? "genaue Adresse" : nurStrasse ? "nur Straße, Hausnummer fehlt" : "Adresse ungefähr") : "nur Kartenpunkt des Inserats, kann falsch liegen", stadtteil: felder.stadtteil };
}

async function neueFunde(eingabe) {
  const ergebnis = [];
  for (const fund of Array.isArray(eingabe) ? eingabe : [eingabe]) {
    const { bilder: bildLinks = [], ...felder } = fund;
    const bekannt = felder.url && store.findeLink(felder.url);
    if (bekannt) {
      ergebnis.push({ id: bekannt.id, titel: bekannt.titel, ergebnis: `schon bekannt (${bekannt.liste})` });
      continue;
    }
    let w = store.anlegen({ ...felder, liste: "neu", quelle: "täglich", titel: felder.titel || felder.adresse || "Neue Wohnung" });
    if (kannSofort(w.url)) { try { await laden(w); w = store.wohnung(w.id); } catch (f) { console.error(f.message); } }
    for (const url of bildLinks.slice(0, 12)) try { await bild(w.id, url); } catch (f) { console.error(f.message); }
    w = store.wohnung(w.id);
    ergebnis.push({ id: w.id, titel: w.titel, ergebnis: "eingetragen", bilder: w.bilder.length, achtung: warnungen(w, store.einstellungen()) });
  }
  return ergebnis;
}

async function pruefen() {
  const { aenderungen, unklar, online, offline } = await pruefeInserate(store);
  return [
    `Inserate geprüft: ${online} online, ${offline} nicht mehr online${unklar.length ? `, ${unklar.length} unklar` : ""}.`,
    aenderungen.length ? `Geändert:\n${aenderungen.map((z) => `- ${z}`).join("\n")}` : "Geändert: nichts.",
    unklar.length && `Bitte im Browser prüfen und mit "inserat <id> online|offline" eintragen:\n${unklar.map((u) => `- ${u.id} | ${u.titel} | ${u.url}`).join("\n")}`,
  ].filter(Boolean).join("\n");
}

async function bild(id, quelle, art = "foto", titel = "") {
  muss(id);
  let inhalt;
  if (/^https:\/\//.test(quelle)) {
    const antwort = await fetch(quelle, { headers: { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0 Safari/537.36" }, signal: AbortSignal.timeout(30000) });
    if (!antwort.ok) throw new Error(`Bild nicht erreichbar (HTTP ${antwort.status}).`);
    inhalt = Buffer.from(await antwort.arrayBuffer());
  } else inhalt = fs.readFileSync(quelle);
  if (inhalt.length > 15 * 1024 * 1024) throw new Error("Bild ist größer als 15 MB.");
  return store.bildNeu(id, inhalt, { typ: bildTyp(inhalt), art, titel, herkunft: "dienst" });
}

try {
  switch (befehl) {
    case "gate": {
      const auftraege = store.auftraegeHolen();
      if (!auftraege.length) ausgabe('{"wakeAgent": false}');
      else ausgabe(`Offene Aufträge von der Wohnungsseite (JSON):\n${JSON.stringify(auftraege.map((a) => ({ auftrag_id: a.id, art: a.art, text: a.text, wohnung_id: a.wohnungId, wohnung: a.wohnungId ? store.wohnung(a.wohnungId)?.titel : null, url: a.wohnungId ? store.wohnung(a.wohnungId)?.url : null })), null, 1)}`);
      break;
    }
    case "liste": {
      const e = store.einstellungen();
      const liste = (rest[0] || "auswahl") === "auswahl" ? rangliste(store.liste("auswahl"), e) : store.liste(rest[0]);
      liste.forEach((w, i) => ausgabe([`${i + 1}.`, w.id, `${(w.wertung || punkte(w, e)).gesamt} P`, w.titel, w.ort, w.warm ? euro(w.warm) : "-", w.flaeche ? `${w.flaeche} m²` : "-", qmText(w), stockKurz(w.stock), `${w.bilder.length} Bilder`, w.bilder.some((b) => b.art === "plan") ? "Plan" : "kein Plan"].join(" | ")));
      break;
    }
    case "zeig": ausgabe(mitPfad(muss(rest[0]))); break;
    case "setz": { const w = store.aendern(rest[0], liesJson(rest[1])); ausgabe(`ok: ${w.titel}, ${punkte(w, store.einstellungen()).gesamt} Punkte`); break; }
    case "neu": ausgabe(await neueFunde(liesJson(rest[0]))); break;
    case "pruefen": ausgabe(await pruefen()); break;
    case "inserat": ausgabe(`ok: ${store.inseratStand(rest[0], rest[1]).titel} ist ${rest[1]}`); break;
    case "laden": ausgabe(await laden(muss(rest[0]))); break;
    case "bild": ausgabe(await bild(rest[0], rest[1], rest[2] === "plan" ? "plan" : "foto", rest.slice(rest[2] === "plan" ? 3 : 2).join(" "))); break;
    case "bildart": store.bildAendern(rest[0], { foto: { art: "foto" }, plan: { art: "plan" }, titelbild: { titelbild: true }, weg: { geloescht: true } }[rest[1]]); ausgabe("ok"); break;
    case "skizze": {
      muss(rest[0]);
      ausgabe(store.bildNeu(rest[0], Buffer.from(zeichneGrundriss(liesJson(rest[1]))), { typ: "image/svg+xml", art: "plan", titel: rest.slice(2).join(" ") || "Skizze, Maße geschätzt", herkunft: "dienst" }));
      break;
    }
    case "wege": ausgabe(await wege(muss(rest[0]))); break;
    case "einstellung": store.setzeEinstellung(rest[0], liesJson(rest[1])); ausgabe("ok"); break;
    case "fertig": store.auftragEnde(rest[0], "erledigt", rest.slice(1).join(" ")); ausgabe("ok"); break;
    case "fehler": store.auftragEnde(rest[0], "fehler", rest.slice(1).join(" ")); ausgabe("ok"); break;
    case "wiederherstellen": ausgabe(`${store.wiederherstellen(liesJson(rest[0]))} Wohnungen wiederhergestellt.`); break;
    case "felder":
      ausgabe(FELDER.map((f) => `${f.key}: ${f.label}${f.optionen ? ` [${Object.keys(f.optionen).join(" | ")}]` : f.art === "zahl" ? ` (Zahl${f.einheit ? `, ${f.einheit}` : ""})` : ""}${f.hilfe ? `, ${f.hilfe}` : ""}`).join("\n"));
      ausgabe("titel, kurz (1–2 Sätze Fazit), url, inserat [online | offline]\nvorteile, nachteile: Liste kurzer Texte\nfragen: Liste von Texten oder {text, antwort, erledigt}\nlinks: [{titel, url}]\nextras: [{name, wert}] für alles, wofür es kein Feld gibt");
      break;
    default: ausgabe(fs.readFileSync(new URL(import.meta.url), "utf8").split("\n").filter((z) => z.startsWith("//")).map((z) => z.slice(3)).join("\n"));
  }
} catch (f) {
  console.error(`Fehler: ${f.message}`);
  process.exitCode = 1;
} finally {
  store.close();
}
