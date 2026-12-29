import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { FELD, KRITERIEN, STANDARD, STATUS, STATUS_ENDE, TERMIN_ARTEN, inseratSchluessel, leseZahl } from "../public/gemeinsam.js";

export class Eingabefehler extends Error {
  constructor(meldung, status = 400) {
    super(meldung);
    this.status = status;
  }
}

const VERALTET_MIN = 25;
const MAX_VERSUCHE = 3;
const LISTEN = new Set(["auswahl", "neu", "archiv", "papierkorb"]);
const BILD_ENDUNG = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg", "application/pdf": "pdf" };

const jetzt = () => new Date().toISOString();
const neueId = () => crypto.randomBytes(5).toString("hex");
const zeile = (wert, max) => String(wert ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const absatz = (wert, max) => String(wert ?? "").replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").trim().slice(0, max);

export function datenOrdner() {
  return path.resolve(process.env.WOHNUNG_DATA_DIR || "daten");
}

function httpLink(wert) {
  try {
    const url = new URL(String(wert));
    return ["http:", "https:"].includes(url.protocol) ? url.href.slice(0, 2000) : "";
  } catch {
    return "";
  }
}

function textListe(wert, max = 40) {
  if (!Array.isArray(wert)) throw new Eingabefehler("Liste erwartet.");
  return wert.map((eintrag) => zeile(eintrag, 400)).filter(Boolean).slice(0, max);
}

// Prüft einen Wert für ein Feld; undefined löscht ihn.
function pruefe(key, wert) {
  const leer = wert === null || wert === undefined || wert === "";
  const feld = FELD[key];
  if (feld) {
    if (leer) return undefined;
    if (feld.art === "zahl") {
      const n = leseZahl(wert);
      if (n === null || Math.abs(n) > 1e7) throw new Eingabefehler(`${feld.label}: Bitte eine Zahl eingeben.`);
      return Math.round(n * 100) / 100;
    }
    if (feld.art === "auswahl") {
      if (!Object.hasOwn(feld.optionen, wert)) throw new Eingabefehler(`${feld.label}: unbekannte Auswahl.`);
      return wert;
    }
    return zeile(wert, 600) || undefined;
  }
  switch (key) {
    case "titel": {
      const titel = zeile(wert, 120);
      if (!titel) throw new Eingabefehler("Bitte einen Namen eingeben.");
      return titel;
    }
    case "kurz": return zeile(wert, 500) || undefined;
    case "inseratTitel": return zeile(wert, 240) || undefined;
    case "inseratText": return absatz(wert, 12000) || undefined;
    case "hinweis": return zeile(wert, 400) || undefined;
    case "url": {
      if (leer) return undefined;
      const url = httpLink(wert);
      if (!url) throw new Eingabefehler("Das ist kein gültiger Link.");
      return url;
    }
    case "inserat": return ["online", "offline"].includes(wert) ? wert : undefined;
    case "geprueft": return leer ? undefined : zeile(wert, 30);
    case "inseratMiete":
    case "mieteAlt": return leer ? undefined : leseZahl(wert) ?? undefined;
    case "lat":
    case "lon": return leer ? undefined : (Number.isFinite(Number(wert)) ? Number(wert) : undefined);
    case "vorteile":
    case "nachteile": return leer ? [] : textListe(wert);
    case "fragen":
      if (leer) return [];
      if (!Array.isArray(wert)) throw new Eingabefehler("Liste erwartet.");
      return wert.map((f) => (typeof f === "string" ? { text: f } : f))
        .map((f) => ({ text: zeile(f?.text, 400), antwort: zeile(f?.antwort, 600), erledigt: Boolean(f?.erledigt) }))
        .filter((f) => f.text).slice(0, 40);
    case "links":
      if (leer) return [];
      if (!Array.isArray(wert)) throw new Eingabefehler("Liste erwartet.");
      return wert.map((l) => ({ titel: zeile(l?.titel, 120) || "Link", url: httpLink(l?.url) })).filter((l) => l.url).slice(0, 20);
    case "extras":
      if (leer) return [];
      if (!Array.isArray(wert)) throw new Eingabefehler("Liste erwartet.");
      return wert.map((x) => ({ name: zeile(x?.name, 60), wert: zeile(x?.wert, 300) })).filter((x) => x.name).slice(0, 30);
    case "sterne": {
      if (leer) return {};
      const sterne = {};
      for (const [name, n] of Object.entries(wert)) if (Number.isInteger(n) && n >= 1 && n <= 5 && zeile(name, 40)) sterne[zeile(name, 40)] = n;
      return sterne;
    }
    default: throw new Eingabefehler(`Unbekanntes Feld: ${zeile(key, 40)}`);
  }
}

const TABELLEN = ["wohnungen", "bilder", "notizen", "termine", "auftraege", "einstellungen"];

export function createStore(ordner = datenOrdner()) {
  const bildOrdner = path.join(ordner, "bilder");
  fs.mkdirSync(bildOrdner, { recursive: true });
  const db = new DatabaseSync(path.join(ordner, "wohnungen.db"));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS wohnungen (
      id TEXT PRIMARY KEY, schluessel TEXT NOT NULL DEFAULT '', liste TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'offen',
      quelle TEXT NOT NULL DEFAULT 'hand', position REAL, daten TEXT NOT NULL, gefunden TEXT NOT NULL, geaendert TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS wohnungen_schluessel ON wohnungen (schluessel);
    CREATE TABLE IF NOT EXISTS bilder (
      id TEXT PRIMARY KEY, wohnung_id TEXT NOT NULL REFERENCES wohnungen(id) ON DELETE CASCADE, art TEXT NOT NULL,
      datei TEXT NOT NULL, typ TEXT NOT NULL, titel TEXT NOT NULL DEFAULT '', herkunft TEXT NOT NULL DEFAULT 'eigen',
      position REAL NOT NULL, geloescht INTEGER NOT NULL DEFAULT 0, erstellt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS bilder_wohnung ON bilder (wohnung_id, position);
    CREATE TABLE IF NOT EXISTS notizen (
      id TEXT PRIMARY KEY, wohnung_id TEXT NOT NULL REFERENCES wohnungen(id) ON DELETE CASCADE,
      autor TEXT NOT NULL DEFAULT '', text TEXT NOT NULL, erstellt TEXT NOT NULL, geaendert TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS termine (
      id TEXT PRIMARY KEY, wohnung_id TEXT NOT NULL REFERENCES wohnungen(id) ON DELETE CASCADE, art TEXT NOT NULL,
      beginn TEXT NOT NULL, notiz TEXT NOT NULL DEFAULT '', erledigt INTEGER NOT NULL DEFAULT 0, erstellt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS auftraege (
      id TEXT PRIMARY KEY, wohnung_id TEXT REFERENCES wohnungen(id) ON DELETE CASCADE, art TEXT NOT NULL, text TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'offen', antwort TEXT NOT NULL DEFAULT '', versuche INTEGER NOT NULL DEFAULT 0,
      erstellt TEXT NOT NULL, geaendert TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS einstellungen (key TEXT PRIMARY KEY, wert TEXT NOT NULL);
  `);

  const eine = (sql, ...werte) => db.prepare(sql).get(...werte);
  const viele = (sql, ...werte) => db.prepare(sql).all(...werte);
  const lauf = (sql, ...werte) => Number(db.prepare(sql).run(...werte).changes);

  function gemeinsam(aktion) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const ergebnis = aktion();
      db.exec("COMMIT");
      return ergebnis;
    } catch (fehler) {
      db.exec("ROLLBACK");
      throw fehler;
    }
  }

  const bildSatz = (b) => ({ id: b.id, art: b.art, url: `/bilder/${b.datei}`, typ: b.typ, titel: b.titel, herkunft: b.herkunft, position: b.position });
  const terminSatz = (t) => ({ id: t.id, wohnungId: t.wohnung_id, art: t.art, beginn: t.beginn, notiz: t.notiz, erledigt: Boolean(t.erledigt) });
  const auftragSatz = (a) => ({ id: a.id, wohnungId: a.wohnung_id, art: a.art, text: a.text, status: a.status, antwort: a.antwort, erstellt: a.erstellt, geaendert: a.geaendert });

  function satz(r) {
    if (!r) return null;
    return {
      ...JSON.parse(r.daten),
      id: r.id, liste: r.liste, status: r.status, quelle: r.quelle, position: r.position, gefunden: r.gefunden, geaendert: r.geaendert,
      bilder: viele("SELECT * FROM bilder WHERE wohnung_id = ? AND geloescht = 0 ORDER BY position, erstellt", r.id).map(bildSatz),
      notizen: viele("SELECT id, autor, text, erstellt, geaendert FROM notizen WHERE wohnung_id = ? ORDER BY erstellt DESC", r.id).map((n) => ({ ...n })),
      termine: viele("SELECT * FROM termine WHERE wohnung_id = ? ORDER BY beginn", r.id).map(terminSatz),
      auftraege: viele("SELECT * FROM auftraege WHERE wohnung_id = ? ORDER BY erstellt DESC LIMIT 6", r.id).map(auftragSatz),
    };
  }

  const zeileVon = (id) => eine("SELECT * FROM wohnungen WHERE id = ?", String(id || ""));
  const wohnung = (id) => satz(zeileVon(id));
  function muss(id) {
    const r = zeileVon(id);
    if (!r) throw new Eingabefehler("Diese Wohnung gibt es nicht mehr.", 404);
    return r;
  }
  const beruehrt = (id) => lauf("UPDATE wohnungen SET geaendert = ? WHERE id = ?", jetzt(), id);

  function findeLink(url) {
    const schluessel = inseratSchluessel(url);
    return schluessel ? satz(eine("SELECT * FROM wohnungen WHERE schluessel = ? ORDER BY liste = 'papierkorb', geaendert DESC", schluessel)) : null;
  }

  function anlegen({ liste = "auswahl", quelle = "hand", status = "offen", ...felder }) {
    if (!LISTEN.has(liste)) throw new Eingabefehler("Unbekannte Liste.");
    const daten = {};
    for (const [key, wert] of Object.entries({ titel: "Neue Wohnung", ...felder })) {
      const sauber = pruefe(key, wert);
      if (sauber !== undefined) daten[key] = sauber;
    }
    const id = neueId();
    db.prepare("INSERT INTO wohnungen (id, schluessel, liste, status, quelle, daten, gefunden, geaendert) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run(id, inseratSchluessel(daten.url), liste, status, zeile(quelle, 20), JSON.stringify(daten), jetzt(), jetzt());
    return wohnung(id);
  }

  // `vorher` enthält die Werte, die der Absender gesehen hat. Hat jemand anders inzwischen geändert, wird nichts überschrieben.
  function aendern(id, aenderungen, vorher = {}) {
    return gemeinsam(() => {
      const r = muss(id);
      const daten = JSON.parse(r.daten);
      let { liste, status, position } = r;
      for (const [key, wert] of Object.entries(aenderungen || {})) {
        if (Object.hasOwn(vorher || {}, key) && JSON.stringify(daten[key] ?? null) !== JSON.stringify(vorher[key] ?? null)) {
          throw new Eingabefehler("Jemand anders hat das gerade geändert. Die Seite zeigt jetzt den neuen Stand.", 409);
        }
        if (key === "liste") {
          if (!LISTEN.has(wert)) throw new Eingabefehler("Unbekannte Liste.");
          if (wert === "auswahl" && STATUS_ENDE.has(status)) status = "offen";
          if (wert !== "auswahl") position = null;
          liste = wert;
        } else if (key === "status") {
          if (!Object.hasOwn(STATUS, wert)) throw new Eingabefehler("Unbekannter Stand.");
          status = wert;
          if (STATUS_ENDE.has(wert)) { liste = "archiv"; position = null; } else if (liste === "archiv") liste = "auswahl";
        } else {
          const sauber = pruefe(key, wert);
          // Ein anderer Link muss neu geprüft werden.
          if (key === "url" && sauber !== daten.url) for (const k of ["inserat", "geprueft", "offlineSeit"]) delete daten[k];
          if (sauber === undefined) delete daten[key];
          else daten[key] = sauber;
        }
      }
      db.prepare("UPDATE wohnungen SET daten = ?, schluessel = ?, liste = ?, status = ?, position = ?, geaendert = ? WHERE id = ?")
        .run(JSON.stringify(daten), inseratSchluessel(daten.url), liste, status, position, jetzt(), id);
      return wohnung(id);
    });
  }

  // Ergebnis der täglichen Prüfung. „geändert“ bleibt stehen, solange sich am Inserat nichts tut.
  function inseratStand(id, stand) {
    if (!["online", "offline"].includes(stand)) throw new Eingabefehler("Möglich sind online und offline.");
    return gemeinsam(() => {
      const r = muss(id);
      const daten = JSON.parse(r.daten);
      const anders = daten.inserat !== stand;
      daten.inserat = stand;
      daten.geprueft = jetzt();
      if (stand === "offline") daten.offlineSeit ??= daten.geprueft; else delete daten.offlineSeit;
      db.prepare("UPDATE wohnungen SET daten = ?, geaendert = ? WHERE id = ?").run(JSON.stringify(daten), anders ? jetzt() : r.geaendert, id);
      return wohnung(id);
    });
  }

  function reihenfolge(ids) {
    if (!Array.isArray(ids) || ids.length > 500) throw new Eingabefehler("Ungültige Reihenfolge.");
    gemeinsam(() => {
      ids.forEach((id, i) => lauf("UPDATE wohnungen SET position = ? WHERE id = ? AND liste = 'auswahl'", i + 1, String(id)));
      setzeEinstellung("reihenfolge", "eigen");
    });
  }

  function bildNeu(wohnungId, inhalt, { art = "foto", typ, titel = "", herkunft = "eigen" }) {
    muss(wohnungId);
    const endung = BILD_ENDUNG[typ];
    if (!endung) throw new Eingabefehler("Bitte ein Bild (JPG, PNG, WebP) oder ein PDF wählen.", 415);
    // Volle Platte würde den ganzen Rechner stören.
    const platte = fs.statfsSync(bildOrdner);
    if (platte.bavail * platte.bsize < 2 * 1024 ** 3) throw new Eingabefehler("Am Server ist kaum noch Platz. Das Bild wurde nicht gespeichert.", 507);
    const id = neueId();
    const datei = `${id}.${endung}`;
    fs.writeFileSync(path.join(bildOrdner, datei), inhalt, { mode: 0o600 });
    const letzte = eine("SELECT MAX(position) AS p FROM bilder WHERE wohnung_id = ?", wohnungId).p ?? 0;
    db.prepare("INSERT INTO bilder (id, wohnung_id, art, datei, typ, titel, herkunft, position, erstellt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(id, wohnungId, endung === "pdf" ? "dokument" : art === "plan" ? "plan" : "foto", datei, typ, zeile(titel, 160), herkunft, letzte + 1, jetzt());
    beruehrt(wohnungId);
    return id;
  }

  function bildAendern(id, { art, titel, titelbild, geloescht }) {
    const bild = eine("SELECT * FROM bilder WHERE id = ?", String(id));
    if (!bild) throw new Eingabefehler("Dieses Bild gibt es nicht mehr.", 404);
    if (art !== undefined && ["foto", "plan"].includes(art) && bild.typ !== "application/pdf") lauf("UPDATE bilder SET art = ? WHERE id = ?", art, id);
    if (titel !== undefined) lauf("UPDATE bilder SET titel = ? WHERE id = ?", zeile(titel, 160), id);
    if (geloescht !== undefined) lauf("UPDATE bilder SET geloescht = ? WHERE id = ?", geloescht ? 1 : 0, id);
    // Vorne einreihen: das erste Bild jeder Art ist das Titelbild.
    if (titelbild) lauf("UPDATE bilder SET position = (SELECT MIN(position) - 1 FROM bilder WHERE wohnung_id = ?) WHERE id = ?", bild.wohnung_id, id);
    beruehrt(bild.wohnung_id);
    return wohnung(bild.wohnung_id);
  }

  function notizNeu(wohnungId, { autor, text }) {
    muss(wohnungId);
    const inhalt = absatz(text, 4000);
    if (!inhalt) throw new Eingabefehler("Bitte eine Notiz eingeben.");
    db.prepare("INSERT INTO notizen (id, wohnung_id, autor, text, erstellt, geaendert) VALUES (?, ?, ?, ?, ?, ?)").run(neueId(), wohnungId, zeile(autor, 40), inhalt, jetzt(), jetzt());
    beruehrt(wohnungId);
    return wohnung(wohnungId);
  }

  function notizAendern(id, { text }) {
    const notiz = eine("SELECT * FROM notizen WHERE id = ?", String(id));
    if (!notiz) throw new Eingabefehler("Diese Notiz gibt es nicht mehr.", 404);
    const inhalt = text === undefined ? "" : absatz(text, 4000);
    if (inhalt) lauf("UPDATE notizen SET text = ?, geaendert = ? WHERE id = ?", inhalt, jetzt(), id);
    else lauf("DELETE FROM notizen WHERE id = ?", id);
    beruehrt(notiz.wohnung_id);
    return wohnung(notiz.wohnung_id);
  }

  function terminWerte({ art, beginn, notiz }) {
    if (!Object.hasOwn(TERMIN_ARTEN, art)) throw new Eingabefehler("Bitte die Art des Termins wählen.");
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(beginn)) || Number.isNaN(Date.parse(beginn))) throw new Eingabefehler("Bitte Datum und Uhrzeit eingeben.");
    return [art, beginn, zeile(notiz, 600)];
  }

  function terminNeu(wohnungId, eingabe) {
    const r = muss(wohnungId);
    const werte = terminWerte(eingabe);
    db.prepare("INSERT INTO termine (id, wohnung_id, art, beginn, notiz, erstellt) VALUES (?, ?, ?, ?, ?, ?)").run(neueId(), wohnungId, ...werte, jetzt());
    if (werte[0] === "besichtigung" && ["offen", "angefragt"].includes(r.status)) lauf("UPDATE wohnungen SET status = 'termin' WHERE id = ?", wohnungId);
    beruehrt(wohnungId);
    return wohnung(wohnungId);
  }

  function terminAendern(id, eingabe) {
    const t = eine("SELECT * FROM termine WHERE id = ?", String(id));
    if (!t) throw new Eingabefehler("Diesen Termin gibt es nicht mehr.", 404);
    if (eingabe === null) lauf("DELETE FROM termine WHERE id = ?", id);
    else {
      const werte = terminWerte({ art: t.art, beginn: t.beginn, notiz: t.notiz, ...eingabe });
      const erledigt = eingabe.erledigt === undefined ? t.erledigt : eingabe.erledigt ? 1 : 0;
      lauf("UPDATE termine SET art = ?, beginn = ?, notiz = ?, erledigt = ? WHERE id = ?", ...werte, erledigt, id);
      if (erledigt && !t.erledigt && t.art === "besichtigung") lauf("UPDATE wohnungen SET status = 'besichtigt' WHERE id = ? AND status = 'termin'", t.wohnung_id);
    }
    beruehrt(t.wohnung_id);
    return wohnung(t.wohnung_id);
  }

  function auftragNeu(wohnungId, art, text = "") {
    if (wohnungId) muss(wohnungId);
    if (!["portfolio", "wunsch"].includes(art)) throw new Eingabefehler("Unbekannter Auftrag.");
    const inhalt = absatz(text, 2000);
    if (art === "wunsch" && !inhalt) throw new Eingabefehler("Bitte schreiben, was gemacht werden soll.");
    const offen = art === "portfolio" && eine("SELECT * FROM auftraege WHERE wohnung_id = ? AND art = 'portfolio' AND status IN ('offen','in_arbeit')", wohnungId);
    if (offen) return auftragSatz(offen);
    const id = neueId();
    db.prepare("INSERT INTO auftraege (id, wohnung_id, art, text, erstellt, geaendert) VALUES (?, ?, ?, ?, ?, ?)").run(id, wohnungId || null, art, inhalt, jetzt(), jetzt());
    return auftragSatz(eine("SELECT * FROM auftraege WHERE id = ?", id));
  }

  const auftraegeHeute = () => eine("SELECT COUNT(*) AS n FROM auftraege WHERE erstellt > ?", new Date(Date.now() - 864e5).toISOString()).n;

  // Für den Hintergrunddienst: offene Aufträge übernehmen. Abgebrochene Läufe kommen bis zu dreimal wieder.
  function auftraegeHolen(anzahl = 3) {
    return gemeinsam(() => {
      const grenze = new Date(Date.now() - VERALTET_MIN * 60000).toISOString();
      lauf("UPDATE auftraege SET status = 'fehler', antwort = 'Das hat automatisch nicht geklappt. Bitte die Angaben von Hand ergänzen oder später noch einmal versuchen.', geaendert = ? WHERE status = 'in_arbeit' AND geaendert < ? AND versuche >= ?", jetzt(), grenze, MAX_VERSUCHE);
      lauf("UPDATE auftraege SET status = 'offen', geaendert = ? WHERE status = 'in_arbeit' AND geaendert < ?", jetzt(), grenze);
      if (eine("SELECT 1 FROM auftraege WHERE status = 'in_arbeit'")) return [];
      const liste = viele("SELECT * FROM auftraege WHERE status = 'offen' ORDER BY erstellt LIMIT ?", anzahl);
      for (const a of liste) lauf("UPDATE auftraege SET status = 'in_arbeit', versuche = versuche + 1, geaendert = ? WHERE id = ?", jetzt(), a.id);
      return liste.map(auftragSatz);
    });
  }

  function auftragEnde(id, status, antwort) {
    if (!lauf("UPDATE auftraege SET status = ?, antwort = ?, geaendert = ? WHERE id = ?", status, absatz(antwort, 1000), jetzt(), String(id))) throw new Eingabefehler("Diesen Auftrag gibt es nicht.", 404);
  }

  function einstellungen() {
    const werte = Object.fromEntries(viele("SELECT * FROM einstellungen").map((r) => [r.key, JSON.parse(r.wert)]));
    return { ...STANDARD, ...werte, gewichte: { ...STANDARD.gewichte, ...werte.gewichte } };
  }

  function setzeEinstellung(key, wert) {
    let sauber;
    if (key === "titel" || key === "helfer") sauber = zeile(wert, 60) || STANDARD[key];
    else if (key === "personen") sauber = textListe(wert, 6).map((n) => n.slice(0, 40));
    else if (["ideal", "maximal", "flaecheMax"].includes(key)) {
      sauber = leseZahl(wert);
      if (!(sauber > 0)) throw new Eingabefehler("Bitte eine Zahl größer als null eingeben.");
    } else if (key === "reihenfolge") sauber = wert === "eigen" ? "eigen" : "punkte";
    else if (key === "gewichte") sauber = Object.fromEntries(KRITERIEN.map((k) => [k.key, Math.max(0, Math.min(5, Math.round(Number(wert?.[k.key] ?? k.gewicht))))]));
    else if (key === "zentren" && wert && typeof wert === "object") sauber = Object.fromEntries(Object.entries(wert).map(([n, p]) => [zeile(n, 60), [Number(p[0]), Number(p[1])]]));
    else if (key === "ziele" && Array.isArray(wert)) sauber = wert.map((z) => ({ name: zeile(z.name, 60), lat: Number(z.lat), lon: Number(z.lon), art: z.art === "foot" ? "foot" : "car" }));
    else if (key === "aerzte" && Array.isArray(wert)) sauber = wert.map((a) => ({ name: zeile(a.name, 80), lat: Number(a.lat), lon: Number(a.lon) })).filter((a) => a.name && Number.isFinite(a.lat) && Number.isFinite(a.lon));
    else throw new Eingabefehler("Unbekannte Einstellung.");
    db.prepare("INSERT OR REPLACE INTO einstellungen (key, wert) VALUES (?, ?)").run(key, JSON.stringify(sauber));
  }

  const liste = (name) => viele("SELECT * FROM wohnungen WHERE liste = ? ORDER BY gefunden DESC", name).map(satz);

  return {
    bildOrdner,
    db,
    alles: () => ({
      einstellungen: einstellungen(),
      wohnungen: viele("SELECT * FROM wohnungen ORDER BY gefunden DESC").map(satz),
      auftraege: viele("SELECT * FROM auftraege WHERE wohnung_id IS NULL ORDER BY erstellt DESC LIMIT 6").map(auftragSatz),
    }),
    aendern, anlegen, auftraegeHeute, auftraegeHolen, auftragEnde, auftragNeu, bildAendern, bildNeu, einstellungen, findeLink, inseratStand, liste,
    notizAendern, notizNeu, reihenfolge, setzeEinstellung, terminAendern, terminNeu, wohnung,
    termin: (id) => { const t = eine("SELECT * FROM termine WHERE id = ?", String(id)); return t ? terminSatz(t) : null; },
    sicherung() {
      const ziel = path.join(ordner, "sicherung");
      fs.mkdirSync(ziel, { recursive: true });
      const inhalt = Object.fromEntries(TABELLEN.map((t) => [t, viele(`SELECT * FROM ${t}`)]));
      const datei = path.join(ziel, `${jetzt().slice(0, 10)}.json`);
      fs.writeFileSync(`${datei}.neu`, JSON.stringify(inhalt), { mode: 0o600 });
      fs.renameSync(`${datei}.neu`, datei);
      for (const alt of fs.readdirSync(ziel).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().slice(0, -30)) fs.unlinkSync(path.join(ziel, alt));
    },
    // Nur in einen leeren Datenordner, damit nie etwas überschrieben wird. Der Ordner "bilder" wird dazu kopiert.
    wiederherstellen(inhalt) {
      if (eine("SELECT id FROM wohnungen LIMIT 1")) throw new Eingabefehler("Hier sind schon Wohnungen eingetragen. Wiederherstellen geht nur in einen leeren Datenordner.");
      gemeinsam(() => {
        for (const t of TABELLEN) {
          const bekannt = viele(`PRAGMA table_info(${t})`).map((s) => s.name);
          for (const reihe of inhalt[t] || []) {
            const spalten = bekannt.filter((s) => s in reihe);
            lauf(`INSERT OR REPLACE INTO ${t} (${spalten.join(", ")}) VALUES (${spalten.map(() => "?").join(", ")})`, ...spalten.map((s) => reihe[s]));
          }
        }
      });
      return viele("SELECT id FROM wohnungen").length;
    },
    close: () => db.close(),
  };
}
