// Gemeinsame Regeln für Server, Browser und Kommandozeile: Felder, Anzeige, Punkte, Reihenfolge.

const zahl = (key, label, gruppe, einheit = "", extra = {}) => ({ key, label, gruppe, art: "zahl", einheit, ...extra });
const text = (key, label, gruppe, extra = {}) => ({ key, label, gruppe, art: "text", ...extra });
const auswahl = (key, label, gruppe, optionen, extra = {}) => ({ key, label, gruppe, art: "auswahl", optionen, ...extra });

export const GRUPPEN = [
  ["kosten", "Kosten"],
  ["wohnung", "Wohnung"],
  ["haus", "Haus"],
  ["lage", "Lage"],
  ["vertrag", "Vertrag und Kontakt"],
];

export const FELDER = [
  zahl("warm", "Warmmiete im Monat", "kosten", "€"),
  auswahl("warmArt", "Warmmiete ist", "kosten", { inserat: "laut Inserat", geschaetzt: "geschätzt", unklar: "unklar" }),
  zahl("miete", "Miete im Inserat", "kosten", "€"),
  text("mieteInfo", "Was ist enthalten?", "kosten"),
  zahl("heizkosten", "Heizung und Warmwasser", "kosten", "€"),
  zahl("kaution", "Kaution", "kosten", "€"),
  zahl("einmalig", "Einmalig gesamt", "kosten", "€"),
  text("einmaligInfo", "Einmalig, Hinweis", "kosten"),

  zahl("flaeche", "Wohnfläche", "wohnung", "m²"),
  zahl("zimmer", "Zimmer", "wohnung"),
  auswahl("schlafzimmer", "Schlafzimmer", "wohnung", { eigenes: "eigenes Schlafzimmer", keines: "kein eigenes" }),
  text("raeume", "Räume", "wohnung", { lang: true }),
  auswahl("kueche", "Küche", "wohnung", { ja: "vorhanden", teilweise: "teilweise", nein: "keine" }),
  text("bad", "Bad", "wohnung"),
  auswahl("frei", "Balkon oder Garten", "wohnung", { eigen: "eigener", gemeinsam: "gemeinsam", keiner: "keiner" }),
  text("freiInfo", "Balkon oder Garten, Details", "wohnung"),
  text("abstell", "Keller, Abstellraum", "wohnung"),

  zahl("stock", "Stockwerk", "haus", "", { hilfe: "0 = Erdgeschoss, −1 = Untergeschoss" }),
  text("stockInfo", "Stockwerk, Hinweis", "haus"),
  auswahl("lift", "Lift", "haus", { ja: "ja", nein: "nein" }),
  auswahl("stufen", "Stufen in der Wohnung", "haus", { keine: "keine", wenige: "ein paar Stufen", treppe: "Treppe" }),
  auswahl("parken", "Parkplatz", "haus", { inklusive: "inklusive", mietbar: "mietbar", oeffentlich: "öffentlich", keiner: "keiner" }),
  text("parkenInfo", "Parkplatz, Details", "haus"),
  text("heizung", "Heizung", "haus"),
  zahl("hwb", "Heizwärmebedarf (HWB)", "haus", "kWh/m²a"),

  text("ort", "Ort", "lage"),
  text("stadtteil", "Stadtteil", "lage"),
  text("adresse", "Adresse", "lage"),
  zahl("gehZentrum", "Zu Fuß ins Zentrum", "lage", "min"),
  zahl("gehEinkauf", "Zu Fuß zum Supermarkt", "lage", "min"),
  text("einkaufInfo", "Nächster Supermarkt", "lage"),
  zahl("gehApotheke", "Zu Fuß zur Apotheke", "lage", "min"),
  zahl("gehBus", "Zu Fuß zum Bus", "lage", "min"),

  text("freiAb", "Frei ab", "vertrag", { hilfe: "z. B. sofort, 01.03.2027, 2. Quartal 2028" }),
  text("befristung", "Befristung", "vertrag", { hilfe: "z. B. unbefristet, 5 Jahre" }),
  text("anbieter", "Vermieter", "vertrag"),
  text("kontakt", "Ansprechperson", "vertrag"),
  text("telefon", "Telefon", "vertrag"),
  text("email", "E-Mail", "vertrag"),
];

export const FELD = Object.fromEntries(FELDER.map((feld) => [feld.key, feld]));

export const STATUS = {
  offen: "Noch nichts gemacht",
  angefragt: "Angefragt",
  termin: "Besichtigung vereinbart",
  besichtigt: "Besichtigt",
  beworben: "Beworben",
  zusage: "Zusage bekommen",
  keinInteresse: "Kein Interesse",
  absage: "Absage bekommen",
  vergeben: "Schon vergeben",
};
// Diese Wohnungen wandern ins Archiv.
export const STATUS_ENDE = new Set(["keinInteresse", "absage", "vergeben"]);

export const TERMIN_ARTEN = { besichtigung: "Besichtigung", telefonat: "Telefonat", frist: "Frist", sonstiges: "Sonstiges" };

const euroGenau = new Intl.NumberFormat("de-AT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const euroRund = new Intl.NumberFormat("de-AT", { maximumFractionDigits: 0 });
const dezimal = new Intl.NumberFormat("de-AT", { maximumFractionDigits: 2 });

export const euro = (wert) => `${euroRund.format(wert)} €`;
export const stockText = (stock) => (stock === undefined || stock === null ? "" : stock < 0 ? "Untergeschoss" : stock === 0 ? "Erdgeschoss" : `${stock}. Stock`);
export const stockKurz = (stock) => (stock === undefined || stock === null ? "" : stock < 0 ? "UG" : stock === 0 ? "EG" : `${stock}. OG`);

export function qmPreis(w) {
  return w.warm > 0 && w.flaeche > 0 ? w.warm / w.flaeche : null;
}
export const qmText = (w) => (qmPreis(w) ? `${euroGenau.format(qmPreis(w))} €/m²` : "");

// Lesbarer Wert eines Feldes; leer heißt: noch offen.
export function wertText(feld, wert) {
  if (wert === undefined || wert === null || wert === "") return "";
  if (feld.key === "stock") return stockText(wert);
  if (feld.art === "auswahl") return feld.optionen[wert] || "";
  if (feld.art === "zahl") {
    const zeichen = feld.einheit === "€" && !Number.isInteger(wert) ? euroGenau.format(wert) : dezimal.format(wert);
    return feld.einheit ? `${zeichen} ${feld.einheit}` : zeichen;
  }
  return String(wert);
}

// "1.234,50" und "1234.5" ergeben beide 1234.5.
export function leseZahl(eingabe) {
  if (typeof eingabe === "number") return Number.isFinite(eingabe) ? eingabe : null;
  let roh = String(eingabe ?? "").replace(/[^\d.,−-]/g, "").replace("−", "-").replace(/[,.]-*$/, "");
  if (/,\d{1,2}$/.test(roh)) roh = roh.replace(/\./g, "").replace(",", ".");
  else roh = roh.replace(/,/g, "").replace(/\.(?=\d{3}(\D|$))/g, "");
  const wert = Number.parseFloat(roh);
  return Number.isFinite(wert) ? wert : null;
}

const MONATE = ["jän|jan", "feb", "mär|mar", "apr", "mai", "jun", "jul", "aug", "sep", "okt", "nov", "dez"].map((m) => new RegExp(`^(${m})`, "i"));

// Monate bis zum Einzug; null, wenn der Text nichts hergibt.
export function monateBis(freiAb, heute = new Date()) {
  const roh = String(freiAb || "").trim();
  if (!roh) return null;
  if (/sofort/i.test(roh)) return 0;
  let datum = null;
  let treffer;
  if ((treffer = roh.match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/))) datum = new Date(+treffer[3], +treffer[2] - 1, +treffer[1]);
  else if ((treffer = roh.match(/(\d{4})-(\d{2})-(\d{2})/))) datum = new Date(+treffer[1], +treffer[2] - 1, +treffer[3]);
  else if ((treffer = roh.match(/(\d)\.\s*(?:Quartal|Q)\D*(\d{4})/i))) datum = new Date(+treffer[2], (+treffer[1] - 1) * 3, 1);
  else if ((treffer = roh.match(/([A-Za-zäÄ]{3,})\.?\s+(\d{4})/))) {
    const monat = MONATE.findIndex((m) => m.test(treffer[1]));
    if (monat >= 0) datum = new Date(+treffer[2], monat, 1);
  }
  return datum ? Math.max(0, (datum - heute) / (30.44 * 864e5)) : null;
}

function jahre(befristung) {
  const roh = String(befristung || "");
  if (/unbefristet/i.test(roh)) return Infinity;
  const treffer = roh.match(/(\d+)(?:[.,]0)?\s*Jahr/i);
  return treffer ? Number(treffer[1]) : null;
}

// Gerade Linien zwischen Stützpunkten: kurve(12, [5, 1], [20, 0.5]).
function kurve(x, ...punkte) {
  if (x <= punkte[0][0]) return punkte[0][1];
  for (let i = 1; i < punkte.length; i += 1) {
    const [x0, y0] = punkte[i - 1];
    const [x1, y1] = punkte[i];
    if (x <= x1) return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
  }
  return punkte.at(-1)[1];
}

const tabelle = (werte) => (wert) => (wert in werte ? werte[wert] : null);

function zugang(w) {
  if (typeof w.stock !== "number") return w.lift === "ja" ? 1 : null;
  let wert;
  if (w.stock === 0) wert = 1;
  else if (w.stock < 0) wert = 0.35;
  else {
    const ohne = [0.45, 0.15, 0][Math.min(w.stock, 3) - 1];
    wert = w.lift === "ja" ? 1 : w.lift === "nein" ? ohne : (1 + ohne) / 2;
  }
  return wert * ({ treppe: 0.5, wenige: 0.8 }[w.stufen] ?? 1);
}

export function sterneSchnitt(w) {
  const werte = Object.values(w.sterne || {}).filter((s) => s > 0);
  return werte.length ? werte.reduce((a, b) => a + b, 0) / werte.length : null;
}

export const KRITERIEN = [
  { key: "miete", label: "Warmmiete", gewicht: 5, wert: (w, e) => (w.warm > 0 ? kurve(w.warm, [e.ideal * 0.8, 1], [e.ideal, 0.85], [e.maximal, 0.35], [e.maximal * 1.15, 0]) : null) },
  { key: "zugang", label: "Ohne Stiegen erreichbar", gewicht: 5, wert: zugang },
  { key: "schlafzimmer", label: "Eigenes Schlafzimmer", gewicht: 5, wert: (w) => tabelle({ eigenes: 1, keines: 0 })(w.schlafzimmer) },
  { key: "lage", label: "Nähe zum Zentrum", gewicht: 4, wert: (w) => (typeof w.gehZentrum === "number" ? kurve(w.gehZentrum, [5, 1], [15, 0.75], [20, 0.5], [30, 0.15], [40, 0]) : null) },
  { key: "parken", label: "Parkplatz", gewicht: 3, wert: (w) => tabelle({ inklusive: 1, mietbar: 0.7, oeffentlich: 0.5, keiner: 0 })(w.parken) },
  { key: "frei", label: "Balkon oder Garten", gewicht: 3, wert: (w) => tabelle({ eigen: 1, gemeinsam: 0.5, keiner: 0 })(w.frei) },
  { key: "kueche", label: "Küche vorhanden", gewicht: 3, wert: (w) => tabelle({ ja: 1, teilweise: 0.5, nein: 0 })(w.kueche) },
  { key: "vertrag", label: "Lange Mietdauer", gewicht: 3, wert: (w) => (jahre(w.befristung) === null ? null : kurve(Math.min(jahre(w.befristung), 99), [1, 0], [3, 0.2], [5, 0.45], [10, 0.75], [20, 1])) },
  { key: "einzug", label: "Bald frei", gewicht: 3, wert: (w) => (monateBis(w.freiAb) === null ? null : kurve(monateBis(w.freiAb), [2.5, 1], [6, 0.6], [12, 0.2], [15, 0])) },
  { key: "einmalig", label: "Niedrige Einmalkosten", gewicht: 2, wert: (w) => ((w.einmalig ?? w.kaution) > 0 ? kurve(w.einmalig ?? w.kaution, [1000, 1], [2000, 0.75], [3000, 0.4], [4500, 0]) : null) },
  { key: "groesse", label: "Passende Größe", gewicht: 2, wert: (w, e) => (w.flaeche > 0 ? kurve(w.flaeche, [30, 0.3], [45, 1], [60, 1], [e.flaecheMax, 0.7], [e.flaecheMax + 15, 0.2]) : null) },
  { key: "energie", label: "Wenig Heizbedarf", gewicht: 2, wert: (w) => (w.hwb > 0 ? kurve(w.hwb, [40, 1], [100, 0.5], [200, 0]) : null) },
  // Zählt erst, wenn jemand Sterne vergeben hat.
  { key: "eindruck", label: "Unser Eindruck (Sterne)", gewicht: 4, freiwillig: true, wert: (w) => (sterneSchnitt(w) === null ? null : (sterneSchnitt(w) - 1) / 4) },
];

export const STANDARD = {
  titel: "Wohnungsfinder",
  helfer: "Assistent",
  personen: ["Ich"],
  ideal: 700,
  maximal: 800,
  flaecheMax: 70,
  reihenfolge: "punkte",
  gewichte: Object.fromEntries(KRITERIEN.map((k) => [k.key, k.gewicht])),
  zentren: {},
  ziele: [],
};

export const ABZUG = 10;

// Offene Angaben zählen halb: weder Bonus noch Ausschluss. Jede Warnung kostet zusätzlich Punkte.
export function punkte(w, einstellungen = STANDARD) {
  const e = { ...STANDARD, ...einstellungen, gewichte: { ...STANDARD.gewichte, ...einstellungen.gewichte } };
  let summe = 0;
  let gewichte = 0;
  const teile = [];
  for (const k of KRITERIEN) {
    const gewicht = Number(e.gewichte[k.key]) || 0;
    const wert = k.wert(w, e);
    if (wert === null && k.freiwillig) continue;
    teile.push({ key: k.key, label: k.label, gewicht, wert, offen: wert === null });
    summe += gewicht * (wert ?? 0.5);
    gewichte += gewicht;
  }
  const abzuege = warnungen(w, e);
  const gesamt = gewichte ? Math.max(0, Math.round((100 * summe) / gewichte) - ABZUG * abzuege.length) : 0;
  return { gesamt, teile, abzuege, offen: teile.filter((t) => t.offen && t.gewicht).length };
}

// Zahl und Einheit bleiben in einer Zeile.
export const ohneUmbruch = (t) => String(t).replace(/(\d) (?=(?:m²|€|min)(?![\wäöü]))/g, "$1\u00a0");

// "Preis gesenkt" oder "Preis erhöht", sobald sich das Inserat geändert hat.
export function preisText(w) {
  if (!(w.mieteAlt > 0) || !(w.inseratMiete > 0) || w.mieteAlt === w.inseratMiete) return "";
  return `Preis ${w.inseratMiete < w.mieteAlt ? "gesenkt" : "erhöht"}: ${euro(w.inseratMiete)} statt ${euro(w.mieteAlt)}`;
}

const tagMonat = new Intl.DateTimeFormat("de-AT", { day: "numeric", month: "short" });
export function warnungen(w, einstellungen = STANDARD) {
  const e = { ...STANDARD, ...einstellungen };
  const liste = [];
  if (w.inserat === "offline") liste.push(`Nicht mehr online${w.offlineSeit ? ` seit ${tagMonat.format(new Date(w.offlineSeit))}` : ""}`);
  if (w.schlafzimmer === "keines") liste.push("Kein eigenes Schlafzimmer");
  if (w.warm > e.maximal) liste.push(`Über ${euro(e.maximal)}`);
  if (typeof w.stock === "number" && w.stock < 0) liste.push("Untergeschoss");
  if (w.stock > 1 && w.lift === "nein") liste.push(`${w.stock}. Stock ohne Lift`);
  if (monateBis(w.freiAb) > 9) liste.push(`Erst ab ${w.freiAb}`);
  if (w.flaeche > e.flaecheMax) liste.push(`Größer als ${e.flaecheMax} m²`);
  return liste;
}

export function rangliste(wohnungen, einstellungen = STANDARD) {
  const liste = wohnungen
    .filter((w) => w.liste === "auswahl")
    .map((w) => ({ ...w, wertung: punkte(w, einstellungen) }))
    .sort((a, b) => b.wertung.gesamt - a.wertung.gesamt || (a.warm || 1e6) - (b.warm || 1e6) || a.titel.localeCompare(b.titel, "de-AT"));
  if (einstellungen.reihenfolge !== "eigen") return liste;
  const fest = liste.filter((w) => typeof w.position === "number").sort((a, b) => a.position - b.position);
  // Neue Wohnungen reihen sich nach Punkten in die eigene Reihenfolge ein.
  for (const w of liste.filter((x) => typeof x.position !== "number")) {
    const stelle = fest.findIndex((x) => x.wertung.gesamt < w.wertung.gesamt);
    fest.splice(stelle < 0 ? fest.length : stelle, 0, w);
  }
  return fest;
}

// Nummer der Wohnung aus dem Link, zum Beispiel ?id=123 oder ?apartment_id=123.
export const linkNummer = (url) => [...url.searchParams].find(([k, v]) => !/^(utm_|fbclid|gclid)/i.test(k) && (/(^|_)(id|expose)$/i.test(k) || /^\d{4,}$/.test(v)))?.[1] || "";

// Dasselbe Inserat bleibt dasselbe, auch mit anderem Titel oder angehängten Parametern.
export function inseratSchluessel(url) {
  try {
    const u = new URL(String(url));
    const willhaben = /(^|\.)willhaben\.at$/.test(u.hostname) && u.pathname.match(/(\d{6,})\/?$/);
    if (willhaben) return `willhaben:${willhaben[1]}`;
    const id = linkNummer(u);
    return `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/+$/, "")}${id ? `?id=${id}` : ""}`.toLowerCase();
  } catch {
    return "";
  }
}

// Findet Links auch in geteiltem Text ("Will teilen: … https://…").
export function linksAus(eingabe) {
  const links = String(eingabe || "").match(/https?:\/\/[^\s<>"')\]]+/g) || [];
  return [...new Set(links.map((l) => l.replace(/[.,;:!?]+$/, "")))];
}
