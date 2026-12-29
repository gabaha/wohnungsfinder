// Holt Eckdaten und Fotos eines willhaben-Inserats sofort. Andere Portale übernimmt der Hintergrunddienst.
import { leseZahl } from "../public/gemeinsam.js";

const KOPF = {
  "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
  "Accept-Language": "de-AT,de;q=0.9",
};
const SEITE = /^(www\.)?willhaben\.at$/;
const BILDER = /^cache\.willhaben\.at$/;
const MAX_BILD = 15 * 1024 * 1024;

export const kannSofort = (url) => {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && SEITE.test(u.hostname) && /\d{6,}\/?$/.test(u.pathname);
  } catch {
    return false;
  }
};

// Nur für diese Seiten startet der Hintergrunddienst auch dann von selbst, wenn der Link von außen kommt.
const PORTALE = ["willhaben.at", "immobilienscout24.at", "immowelt.at", "derstandard.at", "immokurier.at", "kurier.at", "immobilien.net", "findmyhome.at", "immmo.at", "flatbee.at", "ohne-makler.at", "nachrichten.at", "remax.at", "sreal.at", "raiffeisen-immobilien.at", "era.at", "justimmo.at", "realmanager.at", "gwg-steyr.at", "gwg-linz.at", "lawog.at", "familie-linz.at", "wag.at", "wsg.at", "nho.at", "neue-heimat-ooe.at", "lebensraeume.at", "isg-wohnen.at", "styria-wohnbau.at", "ooewohnbau.at", "brw.at"];
export const bekanntesPortal = (url) => {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !u.port && PORTALE.some((p) => u.hostname === p || u.hostname.endsWith(`.${p}`));
  } catch {
    return false;
  }
};

const ENTITAETEN = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", euro: "€", auml: "ä", ouml: "ö", uuml: "ü", Auml: "Ä", Ouml: "Ö", Uuml: "Ü", szlig: "ß", sup2: "²", ndash: "–", mdash: "–" };

export function klartext(html) {
  return String(html || "")
    .replace(/<(br|\/p|\/li|\/h\d|\/div)\b[^>]*>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&(\w+);/g, (alles, name) => ENTITAETEN[name] ?? alles)
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function telefon(nummer) {
  return String(nummer || "").replace(/^0043/, "+43 ").replace(/^(\+43 )0/, "$1").trim();
}

function datum(roh) {
  const iso = String(roh || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return iso ? `${iso[3]}.${iso[2]}.${iso[1]}` : String(roh || "");
}

// Liest aus dem Text, was im Alter besonders zählt. Es gilt nur, was ausdrücklich dasteht; der Rest bleibt offen.
export function merkmaleAus(text, a = {}) {
  const hat = (muster) => muster.test(text);
  const erste = (...paare) => paare.find(([, ja]) => ja)?.[0];
  const baujahr = leseZahl(a.CONSTRUCTION_YEAR);
  const typ = a.PROPERTY_TYPE || "";
  return {
    dach: erste(
      ["ja", /dachgescho/i.test(typ) || hat(/(?<!(?:kein|unter dem|unterm|über dem|nicht im) )dachgescho|dachschräge|dachflächenfenster|mansarde/i)],
      ["oben", /penthouse/i.test(typ) || hat(/penthouse|(?:obersten|letzten) (?:stock|geschoss|etage)/i)],
    ),
    klima: erste(
      ["nein", hat(/(?:keine|ohne|nicht) (?:\S+ )?(?:klimaanlage|klimagerät|klimatisiert)/i)],
      ["unerwaehnt", hat(/klimaanlage[^.\n]{0,40}(?:möglich|vorbereit|nachrüst)|(?:vorbereit|anschluss|möglichkeit)[^.\n]{0,30}klimaanlage/i)],
      ["ja", hat(/klimaanlage|klimagerät|klimatisiert/i)],
      ["unerwaehnt", true],
    ),
    sonnenschutz: erste(
      ["aussen", hat(/(?<!keine )(?:roll{2,3}[äa]den|raffstore)|außen(?:liegend\S*)?[ -]*(?:rollo|jalousie|sonnenschutz|beschattung)/i)],
      ["innen", hat(/innen(?:rollo|jalousie)|plissee/i)],
    ),
    bauart: erste(
      ["neubau", a.BUILDING_TYPE === "Neubau" || baujahr >= 2000 || hat(/neubau(?:wohnung|projekt)|erstbezug im neubau/i)],
      ["altbau", a.BUILDING_TYPE === "Altbau" || (baujahr > 0 && baujahr <= 1945) || hat(/altbau|gewölbe|gründerzeit|denkmalgeschützt/i)],
      ["sonst", baujahr > 0],
    ),
    einstieg: erste(
      ["bodeneben", hat(/(?:bodeneben|bodengleich|ebenerdig|begehbar|barrierefrei|schwellenlos)\S* (?:\S+ )?dusche|walk-?in-?dusche|dusche[^.\n]{0,25}(?:bodeneben|bodengleich|begehbar|barrierefrei)/i)],
      ["wanne", hat(/wanne/i) && !hat(/dusch/i)],
    ),
    waschmaschine: erste(
      ["ja", hat(/waschmaschinen?[ -]*(?:anschl|platz|stellplatz)|(?:anschl\S*|platz) für (?:die |eine |ihre )?waschmaschine/i)],
      ["haus", hat(/waschküche|waschraum/i)],
    ),
    lift: erste(
      ["nein", hat(/(?:kein|ohne) (?:lift|aufzug|fahrstuhl)/i)],
      ["ja", /Fahrstuhl/.test(a.ESTATE_PREFERENCE || "") || hat(/(?:aufzug|lift|fahrstuhl)(?:sanlage| ist| im haus|\s*vorhanden)|(?:mit|per) (?:dem )?(?:aufzug|lift|fahrstuhl)/i)],
    ),
  };
}

// Übersetzt die Attribute eines Inserats in unsere Felder. Unsicheres bleibt offen.
export function felderAus(inserat, heute = new Date()) {
  const a = Object.fromEntries((inserat.attributes?.attribute || []).map((x) => [x.name, x.values.join(" | ")]));
  const merkmale = a.ESTATE_PREFERENCE || "";
  const zahl = (...namen) => { for (const n of namen) { const z = leseZahl(a[n]); if (z !== null) return z; } return undefined; };
  const strasse = String(a["LOCATION/ADDRESS_1"] || "").replace(/strasse\b/, "straße").replace(/Strasse\b/, "Straße").trim();
  const miete = zahl("RENTAL_PRICE/PER_MONTH", "PRICE");
  const gesamt = zahl("RENTAL_PRICE/TOTAL_ENCUMBRANCE");
  const [lat, lon] = String(a.COORDINATES || "").split(",").map(Number);
  const text = Object.entries(a)
    .filter(([name]) => name === "DESCRIPTION" || name.startsWith("GENERAL_TEXT"))
    .sort(([x], [y]) => (y === "DESCRIPTION") - (x === "DESCRIPTION"))
    .map(([name, wert]) => (name === "DESCRIPTION" ? klartext(wert) : `${name.split("/").pop()}\n${klartext(wert)}`)).join("\n\n");

  let freiAb = a.AVAILABLE_NOW ? "sofort" : datum(a.AVAILABLE_DATE_FREETEXT || a.AVAILABLE_DATE);
  const tag = freiAb.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (tag && new Date(+tag[3], +tag[2] - 1, +tag[1]) < heute) freiAb = "sofort";
  const dauer = String(a["DURATION/TERMLIMITTEXT"] || "").match(/(\d+)(?:[.,]0)?\s*Jahr/i);
  const befristung = dauer ? `${dauer[1]} Jahre` : /^unbefristet/i.test(a["DURATION/HASTERMLIMIT"] || "") ? "unbefristet" : a["DURATION/HASTERMLIMIT"] ? "befristet, Dauer offen" : undefined;
  const abstell = [/Keller/.test(merkmale) && "Kellerabteil", /Abstellraum/.test(merkmale) && "Abstellraum"].filter(Boolean).join(", ");
  const stellplatz = ["Garage", "Carport", "Parkplatz"].filter((p) => merkmale.includes(p)).join(", ");
  const frei = String(a["FREE_AREA/FREE_AREA_TYPE_AND_AREA"] || a["FREE_AREA/FREE_AREA_TYPE"] || "").replace(/ \| /g, ", ");
  const einheiten = [["INFOLINK/URL", "Unterlage"]].flatMap(([name, titel]) => String(a[name] || "").split(" | ").filter((u) => /^https?:/.test(u)).map((url, i) => ({ titel: `${titel} ${i + 1}`, url })));

  const felder = {
    titel: strasse || inserat.description,
    inseratTitel: inserat.description,
    inseratText: text,
    inserat: inserat.advertStatus?.id && inserat.advertStatus.id !== "active" ? "offline" : "online",
    warm: gesamt ?? miete,
    warmArt: "unklar",
    miete,
    inseratMiete: miete,
    heizkosten: zahl("RENTAL_PRICE/HEATINGCOSTSNET"),
    kaution: zahl("ADDITIONAL_COST/DEPOSIT"),
    flaeche: zahl("ESTATE_SIZE/LIVING_AREA", "ESTATE_SIZE"),
    zimmer: zahl("NO_OF_ROOMS"),
    stock: zahl("FLOOR"),
    ...merkmaleAus(`${inserat.description || ""}\n${text}`, a),
    kueche: /Einbauküche/.test(merkmale) ? "ja" : undefined,
    frei: frei ? "eigen" : undefined,
    freiInfo: frei || undefined,
    abstell: abstell || undefined,
    parkenInfo: stellplatz ? `${stellplatz} laut Inserat, Kosten prüfen` : undefined,
    heizung: String(a.HEATING || "").replace(/ \| /g, ", ") || undefined,
    // Unter 5 steht im Feld meist ein anderer Kennwert (fGEE).
    hwb: zahl("ENERGY_HWB") >= 5 ? zahl("ENERGY_HWB") : undefined,
    energieklasse: a.ENERGY_HWB_CLASS,
    ort: a["LOCATION/ADDRESS_2"],
    adresse: strasse || undefined,
    lat: Number.isFinite(lat) ? lat : undefined,
    lon: Number.isFinite(lon) ? lon : undefined,
    freiAb: freiAb || undefined,
    befristung,
    anbieter: a["CONTACT/COMPANYNAME"],
    kontakt: a["CONTACT/NAME"],
    telefon: telefon(a["CONTACT/PHONE"]) || undefined,
    links: einheiten,
  };
  for (const [k, v] of Object.entries(felder)) if (v === undefined || v === "") delete felder[k];

  const bilder = (inserat.advertImageList?.advertImage || []).slice(0, 25).map((b) => ({
    url: b.referenceImageUrl || b.mainImageUrl,
    plan: /grundriss|\bplan|^GR[_ -]/i.test(b.description || ""),
  })).filter((b) => b.url);
  return { felder, bilder };
}

export async function hole(url, erlaubt, abruf = fetch) {
  let ziel = new URL(url);
  for (let i = 0; i < 4; i += 1) {
    if (ziel.protocol !== "https:" || !erlaubt.test(ziel.hostname)) throw new Error("Der Link führt auf eine fremde Seite.");
    const antwort = await abruf(ziel, { headers: KOPF, redirect: "manual", signal: AbortSignal.timeout(15000) });
    if (antwort.status < 300 || antwort.status >= 400) return { antwort, ziel };
    ziel = new URL(antwort.headers.get("location"), ziel);
  }
  throw new Error("Zu viele Weiterleitungen.");
}

export async function holeInserat(url, abruf = fetch) {
  const { antwort, ziel } = await hole(url, SEITE, abruf);
  if (ziel.searchParams.has("fromExpiredAdId") || [404, 410].includes(antwort.status)) return { offline: true, felder: {}, bilder: [] };
  if (!antwort.ok) throw new Error(`willhaben antwortet mit ${antwort.status}.`);
  const skript = (await antwort.text()).match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  const inserat = skript && JSON.parse(skript[1]).props?.pageProps?.advertDetails;
  // Ohne Inseratsdaten war die Seite nur nicht lesbar. Weg ist das Inserat deshalb noch nicht.
  if (!inserat) throw new Error("Das Inserat war nicht lesbar.");
  const { felder, bilder } = felderAus(inserat);
  return { offline: false, felder: { ...felder, geprueft: new Date().toISOString() }, bilder };
}

export function bildTyp(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  if (/^GIF8[79]a/.test(b.subarray(0, 6).toString("latin1"))) return "image/gif";
  if (b.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  return "";
}

export async function holeBilder(store, wohnungId, bilder, abruf = fetch) {
  let anzahl = 0;
  for (const bild of bilder) {
    try {
      const { antwort } = await hole(bild.url, BILDER, abruf);
      const inhalt = Buffer.from(await antwort.arrayBuffer());
      const typ = bildTyp(inhalt);
      if (!antwort.ok || !typ.startsWith("image/") || inhalt.length > MAX_BILD) continue;
      store.bildNeu(wohnungId, inhalt, { typ, art: bild.plan ? "plan" : "foto", herkunft: "inserat" });
      anzahl += 1;
    } catch {
      // Ein fehlendes Foto hält den Rest nicht auf.
    }
  }
  return anzahl;
}
