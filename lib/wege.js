// Lage einer Wohnung: Gehzeiten aus OpenStreetMap, Steigung aus dem amtlichen Höhenmodell, Hochwasserzonen des Bundes.
const KOPF = { "User-Agent": "Wohnungsfinder/1.0 (private Wohnungssuche)" };
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
// Hofläden sind in OpenStreetMap auch „supermarket“; für den Wocheneinkauf zählen die großen Ketten.
const KETTEN = /spar|billa|hofer|lidl|penny|unimarkt|mpreis|nah ?& ?frisch|adeg|norma|maximarkt/i;
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

async function json(url, optionen = {}) {
  const antwort = await fetch(url, { ...optionen, headers: { ...KOPF, ...optionen.headers }, signal: AbortSignal.timeout(45000) });
  if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`);
  return antwort.json();
}

export async function sucheAdresse(adresse, ort) {
  await warte(1100); // Nominatim erlaubt eine Anfrage pro Sekunde.
  const treffer = await json(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q: [adresse, ort].filter(Boolean).join(", "), format: "json", addressdetails: "1", limit: "1", countrycodes: "at" })}`);
  if (!treffer.length) return null;
  const a = treffer[0].address || {};
  return { lat: Number(treffer[0].lat), lon: Number(treffer[0].lon), genau: Boolean(a.house_number), stadtteil: a.suburb || a.neighbourhood || a.quarter || "" };
}

// Stadtteil zu einem Kartenpunkt, leer außerhalb von Städten.
export async function stadtteilVon([lat, lon]) {
  await warte(1100);
  return (await json(`https://nominatim.openstreetmap.org/reverse?${new URLSearchParams({ lat, lon, format: "json", zoom: "18", addressdetails: "1" })}`)).address?.suburb || "";
}

export async function weg(von, nach, art = "foot") {
  const r = (await json(`https://routing.openstreetmap.de/routed-${art}/route/v1/${art}/${von[1]},${von[0]};${nach[1]},${nach[0]}?overview=false`)).routes?.[0];
  return r ? { meter: Math.round(r.distance), minuten: Math.max(1, Math.round(r.duration / 60)) } : null;
}

// "110 m" oder "1,1 km"
const entfernung = (m) => (m < 995 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`);
const luftlinie = (a, b) => Math.hypot((a[0] - b[0]) * 111200, (a[1] - b[1]) * 111320 * Math.cos((a[0] * Math.PI) / 180));

async function inDerNaehe([lat, lon]) {
  const frage = `[out:json][timeout:40];(nwr(around:1600,${lat},${lon})[shop=supermarket];nwr(around:2200,${lat},${lon})[amenity=pharmacy];nwr(around:2200,${lat},${lon})[amenity=doctors]["healthcare:speciality"~"general"];node(around:700,${lat},${lon})[highway=bus_stop];);out center tags;`;
  for (const url of [...OVERPASS, ...OVERPASS]) {
    try {
      const { elements } = await json(url, { method: "POST", body: new URLSearchParams({ data: frage }) });
      return elements.map((e) => {
        const ort = [e.lat ?? e.center?.lat, e.lon ?? e.center?.lon];
        return { ort, name: e.tags.name || e.tags.brand || "", art: e.tags.shop ? "einkauf" : { pharmacy: "apotheke", doctors: "arzt" }[e.tags.amenity] || "bus", luft: luftlinie([lat, lon], ort) };
      }).sort((a, b) => a.luft - b.luft);
    } catch {
      await warte(3000);
    }
  }
  return [];
}

// Auf- und Abstieg entlang eines Höhenprofils [[Meter, Höhe], …].
// Unter Brücken misst das Geländemodell den Fluss, deshalb zählen schmale Täler nicht. Wellen unter 2 m auch nicht.
export function hoehenmeter(profil, bruecke = 130) {
  const fenster = (reihe, wie) => reihe.map(([m]) => [m, wie(...reihe.filter(([n]) => Math.abs(n - m) <= bruecke / 2).map(([, h]) => h))]);
  // Vor dem Start und nach dem Ziel geht es eben weiter, sonst fehlen die ersten Meter eines Hügels.
  const n = Math.ceil(bruecke / 10);
  const eben = ([m, h], r) => Array.from({ length: n }, (_, i) => [m + r * 10 * (i + 1), h]);
  const rand = [...eben(profil[0], -1).reverse(), ...profil, ...eben(profil.at(-1), 1)];
  const glatt = fenster(fenster(rand, Math.max), Math.min).slice(n, -n);
  // Von Wendepunkt zu Wendepunkt: `basis` ist der letzte, `extrem` der äußerste Punkt seither.
  let [auf, ab, basis, extrem, richtung] = [0, 0, glatt[0][1], glatt[0][1], 0];
  const zaehle = (hoehe) => { if (hoehe > 0) auf += hoehe; else ab -= hoehe; };
  for (const [, h] of glatt) {
    if (!richtung) { if (Math.abs(h - basis) >= 2) [richtung, extrem] = [Math.sign(h - basis), h]; }
    else if ((h - extrem) * richtung > 0) extrem = h;
    else if ((extrem - h) * richtung >= 2) { zaehle(extrem - basis); [basis, extrem, richtung] = [extrem, h, -richtung]; }
  }
  if (richtung) zaehle(extrem - basis);
  return { auf: Math.round(auf), ab: Math.round(ab) };
}

// "Heimweg 26 m bergauf, etwa wie 9 Stockwerke". Ein Stockwerk hat rund 3 m.
export function steigungText({ auf, ab }) {
  const stockwerke = (m) => `etwa wie ${Math.round(m / 3)} Stockwerke`;
  if (Math.max(auf, ab) < 6) return "fast eben";
  if (Math.min(auf, ab) >= 6) return `Hinweg ${auf} m und Heimweg ${ab} m bergauf`;
  return ab > auf ? `Heimweg ${ab} m bergauf, ${stockwerke(ab)}` : `Hinweg ${auf} m bergauf, ${stockwerke(auf)}`;
}

export async function steigung(von, nach) {
  const route = (await json(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${von[1]},${von[0]};${nach[1]},${nach[0]}?overview=full&geometries=geojson`)).routes?.[0];
  if (!route) return null;
  const { stuetzpunkte } = await json("https://voibos.rechenraum.com/voibos/voibos", { method: "POST", body: new URLSearchParams({ name: "profilservice", beschriftung: "Weg", polygonzug: `LINESTRING(${route.geometry.coordinates.map((p) => p.join(" ")).join(",")})`, CRS: "4326", stuetzpunktabstand: "10", ueberhoehung: "1", hintergrund: "geolandbasemap", Output: "JSONDownload" }) });
  const profil = stuetzpunkte.map((s) => [Number(s["horizontale distanz"]), Number(s.hoeheDTM)]).filter((p) => p.every(Number.isFinite));
  return profil.length > 1 ? hoehenmeter(profil) : null;
}

// Abstand in Metern zur Fläche; 0 heißt mittendrin.
export function abstandZurFlaeche([lat, lon], { type, coordinates }) {
  const k = Math.cos((lat * Math.PI) / 180);
  const [x, y] = mercator(lat, lon);
  let naechster = Infinity;
  for (const flaeche of type === "MultiPolygon" ? coordinates : [coordinates]) {
    let innen = false;
    for (const ring of flaeche) {
      for (let i = 1; i < ring.length; i += 1) {
        const [[ax, ay], [bx, by]] = [ring[i - 1], ring[i]];
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) innen = !innen;
        const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
        naechster = Math.min(naechster, Math.hypot(ax + t * (bx - ax) - x, ay + t * (by - ay) - y) * k);
      }
    }
    if (innen) return 0;
  }
  return naechster;
}

const mercator = (lat, lon) => [(lon * 20037508.34) / 180, (Math.log(Math.tan(((90 + lat) * Math.PI) / 360)) / Math.PI) * 20037508.34];

// Liegt das Haus in der Zone eines seltenen, sehr großen Hochwassers (HQ300) oder direkt daneben?
export async function hochwasser(punkt) {
  const [x, y] = mercator(...punkt);
  const ebene = "Hochwasserrisikogebiete HQ300";
  const { features } = await json(`https://inspire.lfrz.gv.at/000801/wms?${new URLSearchParams({ SERVICE: "WMS", VERSION: "1.3.0", REQUEST: "GetFeatureInfo", LAYERS: ebene, QUERY_LAYERS: ebene, STYLES: "", CRS: "EPSG:3857", BBOX: [x - 300, y - 300, x + 300, y + 300].join(), WIDTH: "3", HEIGHT: "3", I: "1", J: "1", FORMAT: "image/png", INFO_FORMAT: "application/json", FEATURE_COUNT: "50" })}`);
  return Math.min(...features.map((f) => abstandZurFlaeche(punkt, f.geometry)), Infinity) <= 10 ? "ja" : "nein";
}

// Liefert nur, was sich berechnen ließ. `aerzte` ist eine eigene, geprüfte Liste; ohne sie zählt OpenStreetMap.
export async function berechneWege(punkt, { zentrum, ziele = [], aerzte = [] }) {
  const felder = {};
  const extras = [];
  if (zentrum) {
    const w = await weg(punkt, zentrum);
    if (w) felder.gehZentrum = w.minuten;
    const s = await steigung(punkt, zentrum).catch(() => null);
    if (s) Object.assign(felder, { bergauf: Math.max(s.auf, s.ab), bergaufInfo: steigungText(s) });
  }
  const wasser = await hochwasser(punkt).catch(() => null);
  if (wasser) felder.hochwasser = wasser;
  let orte = await inDerNaehe(punkt);
  if (aerzte.length) {
    const eigene = aerzte.map((a) => ({ ort: [a.lat, a.lon], name: a.name, art: "arzt", luft: luftlinie(punkt, [a.lat, a.lon]) })).filter((a) => a.luft < 3000).sort((a, b) => a.luft - b.luft);
    orte = [...orte.filter((o) => o.art !== "arzt"), ...eigene];
  }
  for (const [art, feld] of [["einkauf", "gehEinkauf"], ["arzt", "gehArzt"], ["apotheke", "gehApotheke"], ["bus", "gehBus"]]) {
    let bester = null;
    const passend = orte.filter((o) => o.art === art);
    const grosse = passend.filter((o) => KETTEN.test(o.name));
    for (const ort of (art === "einkauf" && grosse.length ? grosse : passend).slice(0, 3)) {
      const w = await weg(punkt, ort.ort).catch(() => null);
      if (w && (!bester || w.minuten < bester.minuten)) bester = { ...w, name: ort.name };
    }
    if (!bester) continue;
    felder[feld] = bester.minuten;
    if (["einkauf", "arzt"].includes(art) && bester.name) felder[`${art}Info`] = `${bester.name}, ${entfernung(bester.meter)}`;
  }
  for (const ziel of ziele) {
    const w = await weg(punkt, [ziel.lat, ziel.lon], ziel.art).catch(() => null);
    if (w) extras.push({ name: ziel.name, wert: `${w.minuten} min${ziel.art === "car" ? " mit dem Auto" : " zu Fuß"}` });
  }
  return { felder, extras };
}
