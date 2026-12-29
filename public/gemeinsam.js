// Gemeinsame Regeln für Server, Browser und Kommandozeile: Felder, Anzeige, Punkte, Reihenfolge.

const zahl = (key, label, gruppe, einheit = "", extra = {}) => ({ key, label, gruppe, art: "zahl", einheit, ...extra });
const text = (key, label, gruppe, extra = {}) => ({ key, label, gruppe, art: "text", ...extra });
const auswahl = (key, label, gruppe, optionen, extra = {}) => ({ key, label, gruppe, art: "auswahl", optionen, ...extra });

export const GRUPPEN = [
  ["kosten", "Kosten"],
  ["wohnung", "Wohnung"],
  ["haus", "Haus"],
  ["klima", "Sommer und Winter"],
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
  auswahl("beihilfe", "Wohnbeihilfe, je nach Einkommen", "kosten", { ja: "möglich", nein: "nein, Miete pro m² zu hoch" }),

  zahl("flaeche", "Wohnfläche", "wohnung", "m²"),
  zahl("zimmer", "Zimmer", "wohnung"),
  auswahl("schlafzimmer", "Schlafzimmer", "wohnung", { eigenes: "eigenes Schlafzimmer", keines: "kein eigenes" }),
  text("raeume", "Räume", "wohnung", { lang: true }),
  auswahl("kueche", "Küche", "wohnung", { ja: "vorhanden", teilweise: "teilweise", nein: "keine" }),
  text("bad", "Bad", "wohnung"),
  auswahl("einstieg", "Dusche oder Wanne", "wohnung", { bodeneben: "Dusche, fast bodeneben", stufe: "Dusche mit kleiner Stufe", hoch: "Dusche mit hohem Einstieg", wanne: "nur Badewanne" }),
  auswahl("waschmaschine", "Waschmaschine", "wohnung", { ja: "Platz in der Wohnung", haus: "Waschküche im Haus", nein: "kein Platz" }),
  auswahl("frei", "Balkon oder Garten", "wohnung", { eigen: "eigener", gemeinsam: "gemeinsam", keiner: "keiner" }),
  text("freiInfo", "Balkon oder Garten, Details", "wohnung"),
  text("abstell", "Keller, Abstellraum", "wohnung"),

  zahl("stock", "Stockwerk", "haus", "", { hilfe: "0 = Erdgeschoss, −1 = Untergeschoss" }),
  text("stockInfo", "Stockwerk, Hinweis", "haus"),
  auswahl("lift", "Lift", "haus", { ja: "ja", nein: "nein" }),
  auswahl("stiegen", "Stufen bis zur Wohnungstür", "haus", { keine: "keine", wenige: "ein paar Stufen", viele: "eine Stiege oder mehr" }),
  auswahl("stufen", "Stufen in der Wohnung", "haus", { keine: "keine", wenige: "ein paar Stufen", treppe: "Treppe" }),
  auswahl("parken", "Parkplatz", "haus", { inklusive: "inklusive", mietbar: "mietbar", oeffentlich: "öffentlich", keiner: "keiner" }),
  text("parkenInfo", "Parkplatz, Details", "haus"),

  auswahl("dach", "Dachgeschoss", "klima", { ja: "ja, direkt unter dem Dach", oben: "oberster Stock, gerade Decke", nein: "nein" }),
  auswahl("klima", "Klimaanlage", "klima", { ja: "vorhanden", unerwaehnt: "nicht erwähnt", nein: "keine" }),
  auswahl("sonnenschutz", "Sonnenschutz", "klima", { aussen: "außen, z. B. Rollläden", innen: "nur innen", keiner: "außen keiner zu sehen" }),
  auswahl("bauart", "Bauart", "klima", { altbau: "Altbau, meist mit dicken Mauern", neubau: "Neubau", sonst: "anderes Haus" }),
  text("klimaInfo", "Sonne und Wärme, Hinweis", "klima", { lang: true }),
  text("heizung", "Heizung", "klima"),
  zahl("hwb", "Heizwärmebedarf (HWB)", "klima", "kWh/m²a"),
  text("energieklasse", "Energieklasse", "klima", { hilfe: "A++ bis G" }),

  text("ort", "Ort", "lage"),
  text("stadtteil", "Stadtteil", "lage"),
  text("adresse", "Adresse", "lage"),
  text("lageInfo", "Lage, Hinweis", "lage"),
  zahl("gehZentrum", "Zu Fuß ins Zentrum", "lage", "min"),
  zahl("bergauf", "Höhenmeter am Weg ins Zentrum", "lage", "m"),
  text("bergaufInfo", "Bergauf am Weg", "lage"),
  zahl("gehEinkauf", "Zu Fuß zum Supermarkt", "lage", "min"),
  text("einkaufInfo", "Nächster Supermarkt", "lage"),
  zahl("gehArzt", "Zu Fuß zum Hausarzt", "lage", "min"),
  text("arztInfo", "Nächster Hausarzt", "lage"),
  zahl("gehApotheke", "Zu Fuß zur Apotheke", "lage", "min"),
  zahl("gehBus", "Zu Fuß zum Bus", "lage", "min"),
  auswahl("hochwasser", "Hochwasserzone", "lage", { ja: "ja, oder direkt daneben", nein: "nein" }),

  text("freiAb", "Frei ab", "vertrag", { hilfe: "z. B. sofort, 01.03.2027, 2. Quartal 2028" }),
  text("befristung", "Befristung", "vertrag", { hilfe: "z. B. unbefristet, 5 Jahre" }),
  text("anbieter", "Vermieter", "vertrag"),
  text("kontakt", "Ansprechperson", "vertrag"),
  text("telefon", "Telefon", "vertrag"),
  text("email", "E-Mail", "vertrag"),
];

export const FELD = Object.fromEntries(FELDER.map((feld) => [feld.key, feld]));

// Steht selten im Inserat und zählt im Alter besonders: bei jeder Wohnung Text, Fotos und Plan daraufhin ansehen.
export const IMMER_PRUEFEN = ["dach", "klima", "sonnenschutz", "bauart", "einstieg", "stiegen", "waschmaschine"];

export const nochPruefen = (w) => IMMER_PRUEFEN.filter((key) => !w[key]);

// Das zeigt sich erst bei der Besichtigung.
export const VOR_ORT = [
  "Stufen vom Gehsteig bis zur Wohnungstür zählen",
  "Höhe der Duschkante messen und fragen, ob Haltegriffe erlaubt sind",
  "Schwellen bei Balkon, Bad und Eingang, Türen mindestens 80 cm breit",
  "Rollläden außen vorhanden oder erlaubt? Klimaanlage erlaubt?",
  "Wann scheint die Sonne in welches Zimmer?",
  "Empfang am Handy in jedem Zimmer, auch für einen Notruf",
  "Licht und Geländer im Stiegenhaus, Gegensprechanlage",
  "Ruhe im Schlafzimmer bei offenem Fenster",
  "Feuchte Ecken oder Schimmel",
];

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

function stockwerk(w) {
  if (typeof w.stock !== "number") return w.lift === "ja" ? 1 : null;
  if (w.stock <= 0) return w.stock === 0 ? 1 : 0.35;
  const ohne = [0.45, 0.15, 0][Math.min(w.stock, 3) - 1];
  return w.lift === "ja" ? 1 : w.lift === "nein" ? ohne : (1 + ohne) / 2;
}

function zugang(w) {
  const wert = { keine: 1, wenige: 0.75 }[w.stiegen] ?? stockwerk(w);
  return wert === null ? null : wert * ({ treppe: 0.5, wenige: 0.8 }[w.stufen] ?? 1);
}

// Ein Wort je Stufe, damit niemand Farben deuten muss.
export const STUFEN_WORT = { gut: "gut", mittel: "geht so", schlecht: "schwierig", offen: "noch offen" };
const stufe = (wert, gut, mittel) => (wert === null ? "offen" : wert >= gut ? "gut" : wert >= mittel ? "mittel" : "schlecht");
const satz = (teile) => teile.filter(Boolean).map((t) => `${t[0].toUpperCase()}${t.slice(1)}.`).join(" ");

// Wie heiß wird es im Sommer? Dach, Stockwerk, Sonnenschutz und Mauern entscheiden.
export function sommer(w) {
  const warum = [];
  let wert = null;
  if (w.dach === "ja") { wert = 0.15; warum.push("direkt unter dem Dach, das heizt sich stark auf"); }
  else if (w.dach === "oben") { wert = 0.45; warum.push("oberster Stock, durch das Dach kommt mehr Hitze"); }
  else if (w.stock < 0) { wert = 0.9; warum.push("halb im Keller bleibt es kühl"); }
  else if (w.stock === 0) { wert = 0.7; warum.push("im Erdgeschoss bleibt es meist kühler"); }
  else if (w.stock > 0 || w.dach === "nein") { wert = 0.55; warum.push(w.dach === "nein" ? "nicht direkt unter dem Dach" : "ob darüber noch ein Stock liegt, ist offen"); }
  if (wert !== null) {
    if (["ja", "oben"].includes(w.dach) && dichte(w) <= 50) { wert += 0.1; warum.push("das Haus ist gut gedämmt, das bremst die Hitze"); }
    if (w.bauart === "altbau" && w.dach !== "ja") { wert += 0.15; warum.push("Mauern im Altbau halten meist lange kühl"); }
    if (w.sonnenschutz === "aussen") { wert += 0.2; warum.push("Sonnenschutz außen hält die Hitze ab"); }
    if (w.sonnenschutz === "innen") warum.push("Sonnenschutz nur innen, da ist die Hitze schon im Raum");
    if (w.sonnenschutz === "keiner") { wert -= 0.05; warum.push("außen ist kein Sonnenschutz zu sehen"); }
    if (!w.sonnenschutz) warum.push("Rollläden sind noch offen");
  }
  if (w.klima === "ja") { wert = Math.max(wert ?? 0, 0.9); warum.push("die Klimaanlage hilft an heißen Tagen"); }
  if (wert === null) warum.push("Stockwerk und Lage im Haus fehlen im Inserat");
  const wie = stufe(wert === null ? null : Math.min(1, Math.max(0, wert)), 0.68, 0.45);
  return { wert: wert === null ? null : Math.min(1, Math.max(0, wert)), stufe: wie, kurz: { gut: "bleibt eher kühl", mittel: "wird warm", schlecht: "wird heiß", offen: "noch offen" }[wie], text: satz(warum) };
}

const KLASSEN = [["A++", 10], ["A+", 15], ["A", 25], ["B", 50], ["C", 100], ["D", 150], ["E", 200], ["F", 250], ["G", Infinity]];
// Heizwärmebedarf, notfalls die Mitte der Energieklasse. Werte unter 5 sind meist ein verwechselter fGEE.
function dichte(w) {
  if (w.hwb >= 5) return w.hwb;
  const i = KLASSEN.findIndex(([k]) => k === String(w.energieklasse || "").trim().toUpperCase());
  return i < 0 ? NaN : [8, 12, 20, 38, 75, 125, 175, 225, 280][i];
}

// Wie gut hält die Wohnung im Winter warm? Grundlage ist der Energieausweis.
export function winter(w) {
  const bedarf = dichte(w);
  if (Number.isNaN(bedarf)) return { wert: null, stufe: "offen", kurz: "noch offen", text: "Der Energieausweis fehlt im Inserat. Der Vermieter muss ihn vor dem Vertrag herzeigen." };
  // Die Klasse aus dem Energieausweis geht vor, sonst ergibt sie sich aus dem Heizwärmebedarf.
  const klasse = KLASSEN.find(([k]) => k === String(w.energieklasse || "").trim().toUpperCase())?.[0] || KLASSEN.find(([, bis]) => bedarf <= bis)[0];
  const wert = kurve(bedarf, [40, 1], [100, 0.5], [200, 0]);
  const wie = stufe(wert, 0.8, 0.42);
  const daemmung = klasse.startsWith("A") || klasse === "B" ? "gut gedämmt, wenig Heizkosten" : klasse === "C" ? "ordentlich gedämmt" : klasse === "D" ? "mäßig gedämmt, spürbare Heizkosten" : "schlecht gedämmt, Heizen wird teuer";
  return { wert, stufe: wie, kurz: { gut: "hält gut warm", mittel: "braucht mehr Heizung", schlecht: "eher kalt und teuer" }[wie], text: satz([`Energieklasse ${klasse}${w.hwb >= 5 ? ` (HWB ${dezimal.format(w.hwb)})` : ""}`, daemmung]) };
}

const therme = (w) => /etagenheizung|therme/i.test(w.heizung || "");

export function heizart(w) {
  const t = String(w.heizung || "").toLowerCase();
  if (/wärmepumpe|erdwärme|pellet|hackgut|biomasse|fernwärme|nahwärme/.test(t)) return { stufe: "gut", kurz: "klimafreundlich", text: `${w.heizung}. Besser für das Klima als Gas.` };
  if (/gas|\böl|heizöl/.test(t) || therme(w)) return { stufe: "mittel", kurz: "nicht klimafreundlich", text: `${w.heizung}. Schlechter für das Klima, und der Preis kann steigen.` };
  if (/strom|elektro|infrarot|nachtspeicher/.test(t)) return { stufe: "schlecht", kurz: "meist teuer", text: `${w.heizung}. Mit Strom zu heizen kostet meist viel.` };
  return { stufe: "offen", kurz: "noch offen", text: w.heizung ? `${w.heizung}. Ob mit Gas, Fernwärme oder etwas anderem, steht nicht im Inserat.` : "Steht nicht im Inserat." };
}

export function klimaanlage(w) {
  if (w.klima === "ja") return { stufe: "gut", kurz: "vorhanden", text: "Hilft an heißen Tagen. Nach Stromkosten und Wartung fragen." };
  const kurz = { nein: "keine", unerwaehnt: "nicht erwähnt" }[w.klima] || "noch offen";
  return { stufe: w.klima === "nein" || sommer(w).stufe === "schlecht" ? "schlecht" : "offen", kurz, text: therme(w) ? "Achtung, Gastherme: Mit einem mobilen Klimagerät kann giftiges Kohlenmonoxid in die Wohnung kommen. Vorher den Rauchfangkehrer fragen." : "Ein mobiles Gerät geht ohne Erlaubnis, ein fixes muss der Vermieter genehmigen." };
}

export const klimaListe = (w) => [
  { key: "sommer", icon: "sonne", titel: "Im Sommer", ...sommer(w), felder: ["dach", "sonnenschutz", "bauart"] },
  { key: "winter", icon: "schnee", titel: "Im Winter", ...winter(w), felder: ["hwb", "energieklasse"] },
  { key: "klima", icon: "wind", titel: "Klimaanlage", ...klimaanlage(w), felder: ["klima"] },
  { key: "heizung", icon: "flamme", titel: "Heizung", ...heizart(w), felder: ["heizung"] },
];

function tuer(w) {
  const lift = w.stock > 0 ? { ja: " mit Lift", nein: " ohne Lift" }[w.lift] || ", Lift nicht erwähnt" : "";
  const wo = w.stock === undefined ? (w.lift === "ja" ? "Lift vorhanden, Stockwerk offen" : "Stockwerk und Lift sind offen") : `${stockText(w.stock)}${lift}`;
  const wie = { keine: "gut", wenige: "mittel", viele: "schlecht" }[w.stiegen] || (w.stock === undefined && w.lift !== "ja" ? "offen" : w.stock < 0 || (w.stock > 0 && w.lift === "nein") ? "schlecht" : w.stock > 0 && !w.lift ? "offen" : "gut");
  return { stufe: wie, text: satz([wo, { keine: "ohne Stufen erreichbar", wenige: "ein paar Stufen", viele: "eine Stiege oder mehr" }[w.stiegen] || (wie === "gut" && "ob beim Eingang Stufen sind, ist offen"), w.stockInfo]) };
}

const minuten = (name, n) => typeof n === "number" && `${name} ${n} min`;

// Worauf es ankommt, wenn man hier alt werden möchte.
export function alltagListe(w) {
  const naehe = [w.gehEinkauf, w.gehArzt, w.gehApotheke].filter((n) => typeof n === "number");
  const weit = Math.max(...naehe);
  const dauer = jahre(w.befristung);
  const auswahlText = (key, sonst) => (w[key] ? `${wertText(FELD[key], w[key])}.`.replace(/^./, (z) => z.toUpperCase()) : sonst);
  return [
    { key: "tuer", titel: "Bis zur Wohnungstür", ...tuer(w), felder: ["stock", "lift", "stiegen"] },
    { key: "innen", titel: "In der Wohnung", stufe: { keine: "gut", wenige: "mittel", treppe: "schlecht" }[w.stufen] || "offen", text: { keine: "Keine Stufen.", wenige: "Ein paar Stufen, da kann man stolpern.", treppe: "Eine Treppe in der Wohnung." }[w.stufen] || "Ob es Stufen gibt, ist offen.", felder: ["stufen"] },
    { key: "bad", titel: "Bad", stufe: { bodeneben: "gut", stufe: "mittel", hoch: "schlecht", wanne: "schlecht" }[w.einstieg] || "offen", text: w.einstieg === "wanne" ? "Nur Badewanne, der hohe Einstieg wird später mühsam." : auswahlText("einstieg", "Dusche oder Wanne ist noch offen."), felder: ["einstieg"] },
    { key: "waesche", titel: "Waschmaschine", stufe: { ja: "gut", haus: "mittel", nein: "schlecht" }[w.waschmaschine] || "offen", text: auswahlText("waschmaschine", "Ob es einen Anschluss gibt, ist offen."), felder: ["waschmaschine"] },
    { key: "naehe", titel: "Einkauf, Arzt, Apotheke", stufe: !naehe.length ? "offen" : weit <= 10 ? "gut" : weit <= 16 ? "mittel" : "schlecht", text: [minuten("Supermarkt", w.gehEinkauf), minuten("Hausarzt", w.gehArzt), minuten("Apotheke", w.gehApotheke)].filter(Boolean).join(", ") || "Noch nicht berechnet.", felder: ["gehEinkauf", "gehArzt", "gehApotheke"] },
    { key: "weg", titel: "Weg ins Zentrum", stufe: typeof w.bergauf !== "number" ? "offen" : w.bergauf <= 12 ? "gut" : w.bergauf <= 35 ? "mittel" : "schlecht", text: typeof w.gehZentrum === "number" ? [`${w.gehZentrum} min`, w.bergaufInfo].filter(Boolean).join(", ") : "Noch nicht berechnet.", felder: ["gehZentrum", "bergauf", "bergaufInfo"] },
    { key: "bleiben", titel: "Lange bleiben können", stufe: dauer === null ? "offen" : dauer === Infinity ? "gut" : dauer >= 10 ? "mittel" : "schlecht", text: dauer === null ? `${w.befristung ? w.befristung[0].toUpperCase() + w.befristung.slice(1) : "Ob der Vertrag befristet ist, steht nicht im Inserat"}.` : dauer === Infinity ? "Unbefristet." : `Befristet auf ${dauer} Jahre, danach kann ein neuer Umzug nötig sein.`, felder: ["befristung"] },
    w.hochwasser === "ja" && { key: "hochwasser", titel: "Hochwasser", stufe: w.stock > 0 ? "mittel" : "schlecht", text: "Das Haus steht laut amtlicher Karte in einer Hochwasserzone oder direkt daneben. Nach Keller und Versicherung fragen.", felder: ["hochwasser"] },
    w.beihilfe && { key: "beihilfe", titel: "Wohnbeihilfe", stufe: w.beihilfe === "ja" ? "gut" : "mittel", kurz: w.beihilfe === "ja" ? "möglich" : "eher nicht", text: w.beihilfe === "ja" ? "Die Miete ist niedrig genug. Ob es Geld vom Land gibt, hängt noch vom Einkommen ab." : "Die Miete pro m² liegt über der Grenze des Landes.", felder: ["beihilfe"] },
  ].filter(Boolean);
}

// Wege vom Haus weg: Ziel, Minuten zu Fuß, Hinweis.
export const wegeListe = (w) => [["Zentrum", w.gehZentrum, w.bergaufInfo], ["Supermarkt", w.gehEinkauf, w.einkaufInfo], ["Hausarzt", w.gehArzt, w.arztInfo], ["Apotheke", w.gehApotheke], ["Bus", w.gehBus]].filter(([, n]) => typeof n === "number");

// Google findet das Haus über die Hausnummer, sonst zählt der Kartenpunkt.
const mitNummer = (w) => /\d/.test(w.adresse || "");
export const kartenLink = (w) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mitNummer(w) || !w.lat ? [w.adresse, !String(w.adresse).includes(w.ort) && w.ort].filter(Boolean).join(", ") : `${w.lat},${w.lon}`)}`;
export const kartenBild = (w) => (Number.isFinite(w.lat) && Number.isFinite(w.lon) ? `https://www.google.com/maps?q=${w.lat},${w.lon}&z=16&hl=de&output=embed` : "");
export const wegLink = (w, ziel) => `https://www.google.com/maps/dir/?api=1&origin=${w.lat},${w.lon}&destination=${ziel.join(",")}&travelmode=walking`;
export const zentrumVon = (w, einstellungen) => Object.entries(einstellungen.zentren || {}).find(([name]) => String(w.ort || "").includes(name))?.[1];
export const nurUngefaehr = (w) => Boolean(w.adresse || w.lat) && !mitNummer(w);

export function sterneSchnitt(w) {
  const werte = Object.values(w.sterne || {}).filter((s) => s > 0);
  return werte.length ? werte.reduce((a, b) => a + b, 0) / werte.length : null;
}

export const KRITERIEN = [
  { key: "miete", label: "Warmmiete", gewicht: 5, wert: (w, e) => (w.warm > 0 ? kurve(w.warm, [e.ideal * 0.8, 1], [e.ideal, 0.85], [e.maximal, 0.35], [e.maximal * 1.15, 0]) : null) },
  { key: "zugang", label: "Ohne Stiegen erreichbar", gewicht: 5, wert: zugang },
  { key: "schlafzimmer", label: "Eigenes Schlafzimmer", gewicht: 5, wert: (w) => tabelle({ eigenes: 1, keines: 0 })(w.schlafzimmer) },
  { key: "bad", label: "Dusche ohne hohen Einstieg", gewicht: 4, wert: (w) => tabelle({ bodeneben: 1, stufe: 0.7, hoch: 0.25, wanne: 0.2 })(w.einstieg) },
  { key: "sommer", label: "Kühl im Sommer", gewicht: 4, wert: (w) => sommer(w).wert },
  { key: "energie", label: "Warm im Winter", gewicht: 3, wert: (w) => winter(w).wert },
  { key: "lage", label: "Nähe zum Zentrum", gewicht: 4, wert: (w) => (typeof w.gehZentrum === "number" ? kurve(w.gehZentrum, [5, 1], [15, 0.75], [20, 0.5], [30, 0.15], [40, 0]) : null) },
  { key: "alltag", label: "Einkauf, Arzt und Apotheke nah", gewicht: 4, wert: (w) => { const n = [w.gehEinkauf, w.gehArzt, w.gehApotheke].filter((x) => typeof x === "number").map((x) => kurve(x, [5, 1], [10, 0.8], [15, 0.5], [25, 0])); return n.length ? n.reduce((a, b) => a + b, 0) / n.length : null; } },
  { key: "eben", label: "Ebener Weg ins Zentrum", gewicht: 2, wert: (w) => (typeof w.bergauf === "number" ? kurve(w.bergauf, [5, 1], [15, 0.75], [30, 0.4], [50, 0]) : null) },
  { key: "parken", label: "Parkplatz", gewicht: 3, wert: (w) => tabelle({ inklusive: 1, mietbar: 0.7, oeffentlich: 0.5, keiner: 0 })(w.parken) },
  { key: "frei", label: "Balkon oder Garten", gewicht: 3, wert: (w) => tabelle({ eigen: 1, gemeinsam: 0.5, keiner: 0 })(w.frei) },
  { key: "kueche", label: "Küche vorhanden", gewicht: 3, wert: (w) => tabelle({ ja: 1, teilweise: 0.5, nein: 0 })(w.kueche) },
  { key: "waesche", label: "Platz für die Waschmaschine", gewicht: 2, wert: (w) => tabelle({ ja: 1, haus: 0.5, nein: 0 })(w.waschmaschine) },
  { key: "vertrag", label: "Lange Mietdauer", gewicht: 3, wert: (w) => (jahre(w.befristung) === null ? null : kurve(Math.min(jahre(w.befristung), 99), [1, 0], [3, 0.2], [5, 0.45], [10, 0.75], [20, 1])) },
  { key: "einzug", label: "Bald frei", gewicht: 3, wert: (w) => (monateBis(w.freiAb) === null ? null : kurve(monateBis(w.freiAb), [2.5, 1], [6, 0.6], [12, 0.2], [15, 0])) },
  { key: "einmalig", label: "Niedrige Einmalkosten", gewicht: 2, wert: (w) => ((w.einmalig ?? w.kaution) > 0 ? kurve(w.einmalig ?? w.kaution, [1000, 1], [2000, 0.75], [3000, 0.4], [4500, 0]) : null) },
  { key: "groesse", label: "Passende Größe", gewicht: 2, wert: (w, e) => (w.flaeche > 0 ? kurve(w.flaeche, [30, 0.3], [45, 1], [60, 1], [e.flaecheMax, 0.7], [e.flaecheMax + 15, 0.2]) : null) },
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
  aerzte: [],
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

// Lange Straßennamen dürfen vor „straße“ oder „gasse“ umbrechen, nicht mitten im Wort.
export const umbruch = (name) => String(name || "").replace(/(\p{L}{4})(straße|gasse|platz|quartier)/gu, "$1\u00ad$2");

// Zahl und Einheit bleiben in einer Zeile.
export const ohneUmbruch = (t) => String(t).replace(/(\d) (?=(?:m²|€|min)(?![\wäöü]))/g, "$1\u00a0");

// "Preis gesenkt" oder "Preis erhöht", sobald sich das Inserat geändert hat.
export function preisText(w) {
  if (!(w.mieteAlt > 0) || !(w.inseratMiete > 0) || w.mieteAlt === w.inseratMiete) return "";
  return `Preis ${w.inseratMiete < w.mieteAlt ? "gesenkt" : "erhöht"}: ${euro(w.inseratMiete)} statt ${euro(w.mieteAlt)}`;
}

// Dachgeschoss bekommt eine eigene Markierung. Abzug gibt es nur ohne Klimaanlage.
export const dachText = (w) => (w.dach === "ja" ? { ja: "Dachgeschoss mit Klimaanlage", nein: "Dachgeschoss ohne Klimaanlage" }[w.klima] || "Dachgeschoss, keine Klimaanlage erwähnt" : "");

const tagMonat = new Intl.DateTimeFormat("de-AT", { day: "numeric", month: "short" });
export function warnungen(w, einstellungen = STANDARD) {
  const e = { ...STANDARD, ...einstellungen };
  const liste = [];
  if (w.inserat === "offline") liste.push(`Nicht mehr online${w.offlineSeit ? ` seit ${tagMonat.format(new Date(w.offlineSeit))}` : ""}`);
  if (w.schlafzimmer === "keines") liste.push("Kein eigenes Schlafzimmer");
  if (w.warm > e.maximal) liste.push(`Über ${euro(e.maximal)}`);
  if (w.dach === "ja" && w.klima !== "ja") liste.push(dachText(w));
  if (typeof w.stock === "number" && w.stock < 0) liste.push("Untergeschoss");
  if (w.hochwasser === "ja" && w.stock <= 0) liste.push("Hochwasserzone");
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
  // Der Platz bleibt gleich, auch wenn eine Liste nur einen Teil der Wohnungen zeigt.
  const mitRang = (reihe) => reihe.map((w, i) => ({ ...w, rang: i + 1 }));
  if (einstellungen.reihenfolge !== "eigen") return mitRang(liste);
  const fest = liste.filter((w) => typeof w.position === "number").sort((a, b) => a.position - b.position);
  // Neue Wohnungen reihen sich nach Punkten in die eigene Reihenfolge ein.
  for (const w of liste.filter((x) => typeof x.position !== "number")) {
    const stelle = fest.findIndex((x) => x.wertung.gesamt < w.wertung.gesamt);
    fest.splice(stelle < 0 ? fest.length : stelle, 0, w);
  }
  return mitRang(fest);
}

// Orte zum Anhaken: Ein Haken steht für einen ganzen Ort ("Musterstadt") oder einen Stadtteil ("Musterstadt|Altstadt").
// Ohne Haken sind alle Orte gemeint.
const ortVon = (w) => String(w.ort || "").replace(/^(?:A-)?\d{4} /, "").trim();
const teilVon = (w) => `${ortVon(w)}|${w.stadtteil || ""}`;
// Mancher Stadtteil heißt wirklich „Ort“.
const teilName = (teil) => (teil === "Ort" ? "Stadtteil Ort" : teil);
export const ortText = (w) => [w.ort, teilName(w.stadtteil)].filter(Boolean).join(", ");
export const anOrten = (liste, haken) => (haken.length ? liste.filter((w) => haken.includes(ortVon(w)) || haken.includes(teilVon(w))) : liste);

// Ein Stadtteil ersetzt den Haken beim ganzen Ort und umgekehrt.
export function hake(haken, key) {
  if (haken.includes(key)) return haken.filter((h) => h !== key);
  const [ort] = key.split("|");
  return [...haken.filter((h) => (key.includes("|") ? h !== ort : h.split("|")[0] !== ort)), key];
}

// Alle Orte einer Liste mit Anzahl. Angehaktes bleibt stehen, auch wenn es dort gerade nichts gibt.
export function ortsListe(liste, haken = []) {
  const zahl = new Map();
  const zaehle = (key, n) => zahl.set(key, (zahl.get(key) || 0) + n);
  for (const w of liste) { zaehle(ortVon(w), 1); zaehle(teilVon(w), 1); }
  for (const h of haken) { zaehle(h.split("|")[0], 0); zaehle(h, 0); }
  const eintrag = (key, name) => ({ key, name, anzahl: zahl.get(key), an: haken.includes(key) });
  const nachName = (a, b) => (!a.key.split("|").at(-1)) - (!b.key.split("|").at(-1)) || a.name.localeCompare(b.name, "de-AT");
  const keys = [...zahl.keys()];
  return keys.filter((k) => !k.includes("|")).map((ort) => {
    const teile = keys.filter((k) => k.includes("|") && k.split("|")[0] === ort).map((k) => eintrag(k, teilName(k.split("|")[1]) || "Stadtteil offen")).sort(nachName);
    // Ein einziger Stadtteil wäre dasselbe wie der ganze Ort.
    return { ...eintrag(ort, ort || "Ort offen"), teile: teile.length > 1 || teile.some((t) => t.an) ? teile : [] };
  }).sort(nachName);
}

const aufzaehlung = new Intl.ListFormat("de-AT", { type: "conjunction" });
// "Adorf und Hafen", leer ohne Haken.
export const hakenText = (haken) => aufzaehlung.format(ortsListe([], haken).flatMap((o) => [o, ...o.teile]).filter((x) => x.an).map((x) => x.name));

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
