import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { bekanntesPortal, bildTyp, holeBilder, holeInserat, kannSofort } from "./lib/import.js";
import { Eingabefehler, createStore } from "./lib/store.js";
import { TERMIN_ARTEN, linksAus } from "./public/gemeinsam.js";

const OEFFENTLICH = path.join(path.dirname(fileURLToPath(import.meta.url)), "public");
const TYPEN = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".pdf": "application/pdf", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".txt": "text/plain; charset=utf-8" };
const MAX_JSON = 512 * 1024;
const MAX_BILD = 15 * 1024 * 1024;
const AUFTRAEGE_AUSSEN = 40;
const SEITEN = /^\/(?:|vergleich|neu|termine|archiv|drucken|w\/[a-z0-9]+)$/;

const erster = (wert) => String(Array.isArray(wert) ? wert[0] : wert || "").split(",")[0].trim();

function lies(req, grenze) {
  return new Promise((fertig, fehler) => {
    const teile = [];
    let laenge = 0;
    req.on("data", (teil) => {
      laenge += teil.length;
      if (laenge > grenze) {
        fehler(new Eingabefehler("Die Datei ist zu groß (höchstens 15 MB).", 413));
        req.resume();
        return;
      }
      teile.push(teil);
    });
    req.on("end", () => fertig(Buffer.concat(teile)));
    req.on("error", fehler);
  });
}

// Wiener Ortszeit in UTC umrechnen, damit jeder Kalender den Termin richtig einträgt.
export function wienNachUtc(ortszeit) {
  const alsUtc = Date.parse(`${ortszeit}:00Z`);
  const versatz = (zeit) => {
    const t = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Vienna", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(zeit)).map((p) => [p.type, p.value]));
    return Date.parse(`${t.year}-${t.month}-${t.day}T${t.hour}:${t.minute}:00Z`) - zeit;
  };
  return new Date(alsUtc - versatz(alsUtc - versatz(alsUtc)));
}

function kalenderDatei(termin, w, adresse) {
  const text = (s) => String(s || "").replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n");
  const zeit = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const beginn = wienNachUtc(termin.beginn);
  const fragen = (w.fragen || []).filter((f) => !f.erledigt).map((f) => `• ${f.text}`);
  const info = [termin.notiz, [w.kontakt, w.telefon].filter(Boolean).join(", "), fragen.length && `Fragen:\n${fragen.join("\n")}`, adresse].filter(Boolean).join("\n\n");
  const zeilen = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Wohnungsfinder//DE", "BEGIN:VEVENT", `UID:${termin.id}@wohnungsfinder`, `DTSTAMP:${zeit(new Date())}`,
    `DTSTART:${zeit(beginn)}`, `DTEND:${zeit(new Date(+beginn + 45 * 60000))}`, `SUMMARY:${text(`${TERMIN_ARTEN[termin.art]}: ${w.titel}`)}`,
    `LOCATION:${text([w.adresse, w.ort].filter(Boolean).join(", "))}`, `DESCRIPTION:${text(info)}`, "END:VEVENT", "END:VCALENDAR"];
  // Zeilen über 75 Byte müssen nach RFC 5545 umbrochen werden.
  return zeilen.map((z) => z.match(/.{1,60}/gsu).join("\r\n ")).join("\r\n") + "\r\n";
}

// Ohne Code ist es der Eingang für das private Netz, mit Code der Eingang von außen.
// Von außen geht alles außer freien Aufträgen, denn die führt ein Dienst auf diesem Rechner aus.
export function createApp({ store, code = "", hosts = [], einladung = "", abruf = fetch } = {}) {
  const aussen = Boolean(code);
  const schluessel = code ? crypto.createHash("sha256").update(`wohnungsfinder:${code}`).digest() : null;
  const ausweis = schluessel ? crypto.createHmac("sha256", schluessel).update("zugang").digest("hex") : "";
  const fehlversuche = new Map();
  const erlaubteHosts = new Set(hosts.map((h) => h.toLowerCase()));

  const gleich = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
  const darf = (req) => !ausweis || String(req.headers.cookie || "").split(/;\s*/).some((c) => c.startsWith("zugang=") && gleich(c.slice(7), ausweis));

  function sende(res, status, inhalt, typ = "application/json; charset=utf-8", kopf = {}) {
    const daten = typ.startsWith("application/json") ? JSON.stringify(inhalt) : inhalt;
    res.writeHead(status, {
      "Content-Type": typ, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Frame-Options": "SAMEORIGIN", "X-Robots-Tag": "noindex, nofollow",
      "Content-Security-Policy": "default-src 'self'; img-src 'self' blob: data:; style-src 'self'; script-src 'self'; frame-src https://www.google.com; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'",
      ...kopf,
    });
    res.end(daten);
  }

  function sendeDatei(req, res, basis, name, kopf = {}) {
    const datei = path.join(basis, name);
    if (!datei.startsWith(basis + path.sep) || !fs.existsSync(datei) || !fs.statSync(datei).isFile()) return sende(res, 404, { fehler: "Nicht gefunden." });
    const marke = `"${name.replace(/\W/g, "")}-${fs.statSync(datei).mtimeMs.toString(36)}"`;
    if (req.headers["if-none-match"] === marke) { res.writeHead(304, { ETag: marke, ...kopf }); return res.end(); }
    return sende(res, 200, fs.readFileSync(datei), TYPEN[path.extname(datei)] || "application/octet-stream", { "Cache-Control": "no-cache", ETag: marke, ...kopf });
  }

  function eigeneHerkunft(req) {
    try {
      const host = erster(req.headers["x-forwarded-host"]) || erster(req.headers.host);
      return new URL(req.headers.origin).host === host.toLowerCase();
    } catch {
      return false;
    }
  }

  async function anmelden(req, res) {
    const jetzt = Date.now();
    const wer = erster(req.headers["x-forwarded-for"]) || req.socket.remoteAddress;
    for (const [k, zeiten] of fehlversuche) {
      const frisch = zeiten.filter((t) => t > jetzt - 15 * 60000);
      if (frisch.length) fehlversuche.set(k, frisch); else fehlversuche.delete(k);
    }
    const alle = [...fehlversuche.values()].reduce((n, z) => n + z.length, 0);
    if ((fehlversuche.get(wer)?.length || 0) >= 10 || alle >= 300) return sende(res, 429, { fehler: "Zu viele Versuche. Bitte in 15 Minuten noch einmal." });
    const { code: eingabe } = JSON.parse((await lies(req, 2000)).toString("utf8") || "{}");
    const probe = crypto.createHmac("sha256", crypto.createHash("sha256").update(`wohnungsfinder:${String(eingabe || "").trim()}`).digest()).update("zugang").digest("hex");
    if (!gleich(probe, ausweis)) {
      fehlversuche.set(wer, [...(fehlversuche.get(wer) || []), jetzt]);
      return sende(res, 403, { fehler: "Dieser Link stimmt nicht oder gilt nicht mehr." });
    }
    const sicher = erster(req.headers["x-forwarded-proto"]) === "https" ? " Secure;" : "";
    return sende(res, 200, { ok: true }, undefined, { "Set-Cookie": `zugang=${ausweis}; Path=/; Max-Age=31536000; HttpOnly;${sicher} SameSite=Lax` });
  }

  const darfPortfolio = (url) => !aussen || (bekanntesPortal(url) && store.auftraegeHeute() < AUFTRAEGE_AUSSEN);
  function portfolio(w) {
    if (!darfPortfolio(w.url)) throw new Eingabefehler("Das geht über den geteilten Link nur bei bekannten Immobilienseiten.", 403);
    store.auftragNeu(w.id, "portfolio");
  }
  function nurInnen() {
    if (aussen) throw new Eingabefehler("Das geht nur im eigenen Netz, nicht über den geteilten Link.", 403);
  }
  // Was der Dienst später liest, lässt sich von außen nicht umlenken.
  function pruefeAussen(werte) {
    if (!aussen) return;
    if (["links", "inseratText", "inseratTitel"].some((k) => Object.hasOwn(werte || {}, k))) nurInnen();
    if (werte?.url && !bekanntesPortal(werte.url)) throw new Eingabefehler("Über den geteilten Link gehen nur Links zu bekannten Immobilienseiten.", 403);
  }

  async function ausLinks(links) {
    const ergebnis = [];
    for (const url of links.slice(0, 10)) {
      const bekannt = store.findeLink(url);
      if (bekannt) {
        if (bekannt.liste !== "auswahl") uebernehmen(bekannt);
        ergebnis.push({ id: bekannt.id, titel: bekannt.titel, vorhanden: true });
        continue;
      }
      const w = store.anlegen({ liste: "auswahl", quelle: "link", url, titel: new URL(url).hostname.replace(/^www\./, "") });
      if (kannSofort(url)) {
        try {
          const { offline, felder, bilder } = await holeInserat(url, abruf);
          store.aendern(w.id, offline ? { titel: "Inserat nicht mehr online" } : felder);
          if (offline) store.inseratStand(w.id, "offline");
          // Die Fotos kommen nach, die Eckdaten sind schon sichtbar.
          if (bilder.length) holeBilder(store, w.id, bilder, abruf).catch((f) => console.error("Fotos:", f.message));
        } catch (f) {
          console.error("Sofort-Import:", f.message);
        }
      }
      if (darfPortfolio(url)) store.auftragNeu(w.id, "portfolio");
      ergebnis.push({ id: w.id, titel: store.wohnung(w.id).titel, vorhanden: false });
    }
    return ergebnis;
  }

  function uebernehmen(w) {
    store.aendern(w.id, { liste: "auswahl" });
    const erledigt = store.db.prepare("SELECT 1 FROM auftraege WHERE wohnung_id = ? AND art = 'portfolio' AND status = 'erledigt'").get(w.id);
    if (!erledigt && darfPortfolio(w.url)) store.auftragNeu(w.id, "portfolio");
  }

  async function api(req, res, url) {
    const teile = url.pathname.split("/").slice(2).map(decodeURIComponent);
    const [bereich, id, unter] = teile;
    if (req.method === "GET") {
      if (bereich === "alles") {
        const daten = JSON.stringify({ ...store.alles(), aussen, teilbar: Boolean(einladung) });
        const marke = `"${crypto.createHash("sha1").update(daten).digest("base64url")}"`;
        if (req.headers["if-none-match"] === marke) { res.writeHead(304, { ETag: marke, "Cache-Control": "no-cache" }); return res.end(); }
        return sende(res, 200, JSON.parse(daten), undefined, { ETag: marke, "Cache-Control": "no-cache" });
      }
      if (bereich === "teilen" && einladung) return sende(res, 200, { link: einladung });
      if (bereich === "termine" && id?.endsWith(".ics")) {
        const termin = store.termin(id.slice(0, -4));
        if (!termin) return sende(res, 404, { fehler: "Diesen Termin gibt es nicht mehr." });
        const w = store.wohnung(termin.wohnungId);
        const adresse = `${url.origin}/w/${w.id}`;
        return sende(res, 200, kalenderDatei(termin, w, adresse), "text/calendar; charset=utf-8", { "Content-Disposition": `attachment; filename="termin-${termin.id}.ics"` });
      }
      return sende(res, 404, { fehler: "Nicht gefunden." });
    }

    if (!eigeneHerkunft(req)) return sende(res, 403, { fehler: "Ungültige Herkunft." });
    const typ = String(req.headers["content-type"] || "").toLowerCase();

    if (req.method === "POST" && bereich === "wohnungen" && unter === "bilder") {
      if (!/^(image\/|application\/pdf)/.test(typ)) return sende(res, 415, { fehler: "Bitte ein Bild oder ein PDF wählen." });
      const inhalt = await lies(req, MAX_BILD);
      store.bildNeu(id, inhalt, { typ: bildTyp(inhalt), art: url.searchParams.get("art") || "foto", titel: url.searchParams.get("titel") || "" });
      return sende(res, 201, { wohnung: store.wohnung(id) });
    }

    if (!typ.startsWith("application/json")) return sende(res, 400, { fehler: "JSON erforderlich." });
    let daten;
    try {
      daten = JSON.parse((await lies(req, MAX_JSON)).toString("utf8") || "{}");
    } catch (f) {
      if (f instanceof Eingabefehler) throw f;
      return sende(res, 400, { fehler: "Ungültige Daten." });
    }
    if (!daten || typeof daten !== "object" || Array.isArray(daten)) return sende(res, 400, { fehler: "Ungültige Daten." });
    const weg = `${req.method} ${bereich}${id ? "/:id" : ""}${unter ? `/${unter}` : ""}`;

    switch (weg) {
      case "POST wohnungen": {
        if (daten.links !== undefined) {
          const links = linksAus(daten.links);
          if (!links.length) throw new Eingabefehler("Darin ist kein Link zu finden. Er beginnt mit https://");
          return sende(res, 201, { ergebnis: await ausLinks(links) });
        }
        const w = store.anlegen({ liste: "auswahl", quelle: "hand", titel: daten.titel, adresse: daten.adresse, ort: daten.ort, warm: daten.warm, flaeche: daten.flaeche });
        return sende(res, 201, { ergebnis: [{ id: w.id, titel: w.titel, vorhanden: false }] });
      }
      case "PATCH wohnungen/:id": pruefeAussen(daten.werte); return sende(res, 200, { wohnung: store.aendern(id, daten.werte, daten.vorher) });
      case "DELETE wohnungen/:id": return sende(res, 200, { wohnung: store.aendern(id, { liste: "papierkorb" }) });
      case "POST wohnungen/:id/uebernehmen": {
        const w = store.wohnung(id);
        if (!w) throw new Eingabefehler("Diese Wohnung gibt es nicht mehr.", 404);
        uebernehmen(w);
        return sende(res, 200, { wohnung: store.wohnung(id) });
      }
      case "POST wohnungen/:id/portfolio": portfolio(store.wohnung(id) || {}); return sende(res, 201, { wohnung: store.wohnung(id) });
      case "POST wohnungen/:id/wunsch": nurInnen(); store.auftragNeu(id, "wunsch", daten.text); return sende(res, 201, { wohnung: store.wohnung(id) });
      case "POST wunsch": nurInnen(); store.auftragNeu(null, "wunsch", daten.text); return sende(res, 201, { ok: true });
      case "POST wohnungen/:id/notizen": return sende(res, 201, { wohnung: store.notizNeu(id, daten) });
      case "PATCH notizen/:id": return sende(res, 200, { wohnung: store.notizAendern(id, daten) });
      case "DELETE notizen/:id": return sende(res, 200, { wohnung: store.notizAendern(id, {}) });
      case "POST wohnungen/:id/termine": return sende(res, 201, { wohnung: store.terminNeu(id, daten) });
      case "PATCH termine/:id": return sende(res, 200, { wohnung: store.terminAendern(id, daten) });
      case "DELETE termine/:id": return sende(res, 200, { wohnung: store.terminAendern(id, null) });
      case "PATCH bilder/:id": return sende(res, 200, { wohnung: store.bildAendern(id, daten) });
      case "DELETE bilder/:id": return sende(res, 200, { wohnung: store.bildAendern(id, { geloescht: true }) });
      case "POST reihenfolge": store.reihenfolge(daten.ids); return sende(res, 200, { ok: true });
      case "PATCH einstellungen": for (const [key, wert] of Object.entries(daten)) store.setzeEinstellung(key, wert); return sende(res, 200, { einstellungen: store.einstellungen() });
      default: return sende(res, 404, { fehler: "Nicht gefunden." });
    }
  }

  return async function handler(req, res) {
    try {
      const host = (erster(req.headers["x-forwarded-host"]) || erster(req.headers.host)).toLowerCase();
      if (erlaubteHosts.size && !erlaubteHosts.has(host)) return sende(res, 421, { fehler: "Unbekannte Adresse." });
      const url = new URL(req.url, `${erster(req.headers["x-forwarded-proto"]) || "http"}://${host || "localhost"}`);
      // Schutz vor falscher Einrichtung: Der Eingang ohne Code nimmt nie Anfragen aus dem Internet an.
      if (!aussen && req.headers["tailscale-funnel-request"]) return sende(res, 403, { fehler: "Nicht erlaubt." });
      if (url.pathname === "/gesund") return sende(res, 200, { ok: true });
      if (ausweis && url.pathname === "/api/anmelden" && req.method === "POST") return eigeneHerkunft(req) ? await anmelden(req, res) : sende(res, 403, { fehler: "Ungültige Herkunft." });

      // Ein Symbol am Startbildschirm hat am iPhone einen eigenen Speicher und muss sich selbst anmelden können.
      if (ausweis && url.pathname === "/app.webmanifest" && darf(req)) {
        const manifest = JSON.parse(fs.readFileSync(path.join(OEFFENTLICH, "app.webmanifest"), "utf8"));
        return sende(res, 200, JSON.stringify({ ...manifest, start_url: `/#${encodeURIComponent(code)}` }), "application/manifest+json");
      }
      const datei = url.pathname.match(/^\/((?:fonts|vendor|symbole)\/[\w.-]+|[\w-]+\.(?:js|css|webmanifest|svg|png))$/);
      if (req.method === "GET" && datei) return sendeDatei(req, res, OEFFENTLICH, datei[1], datei[1].startsWith("fonts/") ? { "Cache-Control": "public, max-age=31536000, immutable" } : {});
      if (!darf(req)) {
        if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/bilder/")) return sende(res, 401, { fehler: "Bitte zuerst den Link der Familie öffnen." });
        return sendeDatei(req, res, OEFFENTLICH, "anmelden.html");
      }
      if (url.pathname.startsWith("/api/")) return await api(req, res, url);
      if (req.method !== "GET") return sende(res, 405, { fehler: "Nicht erlaubt." });
      const bild = url.pathname.match(/^\/bilder\/([\w]+\.\w+)$/);
      if (bild) return sendeDatei(req, res, store.bildOrdner, bild[1], { "Cache-Control": "private, max-age=31536000, immutable", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" });
      if (SEITEN.test(url.pathname)) return sendeDatei(req, res, OEFFENTLICH, "index.html");
      return sende(res, 404, { fehler: "Nicht gefunden." });
    } catch (f) {
      if (f instanceof Eingabefehler) return sende(res, f.status, { fehler: f.message });
      console.error("Fehler:", f.message);
      return res.headersSent ? res.end() : sende(res, 500, { fehler: "Das hat gerade nicht geklappt. Bitte noch einmal versuchen." });
    }
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const store = createStore();
  const port = Number(process.env.PORT || 3340);
  const aussen = Number(process.env.WOHNUNG_AUSSEN_PORT || 0);
  const code = String(process.env.WOHNUNG_CODE || "").trim();
  const hosts = (name, p) => { const h = String(process.env[name] || "").split(",").map((x) => x.trim()).filter(Boolean); return h.length ? [...h, `localhost:${p}`, `127.0.0.1:${p}`] : []; };
  // Der Teil nach # bleibt im Browser und wird nie an einen Server übertragen.
  const einladung = aussen && code.length >= 8 && process.env.WOHNUNG_LINK ? `${process.env.WOHNUNG_LINK}#${encodeURIComponent(code)}` : "";
  http.createServer(createApp({ store, einladung, hosts: hosts("WOHNUNG_HOSTS", port) })).listen(port, "127.0.0.1", () => console.log(`Wohnungsfinder: http://127.0.0.1:${port}`));
  // Zweiter Eingang für einen Link nach außen: nur mit Zugangscode.
  if (aussen && code.length >= 8) http.createServer(createApp({ store, code, einladung, hosts: hosts("WOHNUNG_AUSSEN_HOSTS", aussen) })).listen(aussen, "127.0.0.1", () => console.log(`Mit Zugangscode: http://127.0.0.1:${aussen}`));
  const sichere = () => { try { store.sicherung(); } catch (f) { console.error("Sicherung:", f.message); } };
  sichere();
  setInterval(sichere, 6 * 3600 * 1000).unref();
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => { store.close(); process.exit(0); });
}
