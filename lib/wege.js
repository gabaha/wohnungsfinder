// Gehzeiten aus OpenStreetMap: Adresse suchen, Wege rechnen, nächste Geschäfte finden.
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

export async function weg(von, nach, art = "foot") {
  const r = (await json(`https://routing.openstreetmap.de/routed-${art}/route/v1/${art}/${von[1]},${von[0]};${nach[1]},${nach[0]}?overview=false`)).routes?.[0];
  return r ? { meter: Math.round(r.distance), minuten: Math.max(1, Math.round(r.duration / 60)) } : null;
}

async function inDerNaehe([lat, lon]) {
  const frage = `[out:json][timeout:40];(nwr(around:1600,${lat},${lon})[shop=supermarket];nwr(around:2200,${lat},${lon})[amenity=pharmacy];node(around:700,${lat},${lon})[highway=bus_stop];);out center tags;`;
  for (const url of [...OVERPASS, ...OVERPASS]) {
    try {
      const { elements } = await json(url, { method: "POST", body: new URLSearchParams({ data: frage }) });
      return elements.map((e) => {
        const ort = [e.lat ?? e.center?.lat, e.lon ?? e.center?.lon];
        return { ort, name: e.tags.name || e.tags.brand || "", art: e.tags.shop ? "einkauf" : e.tags.amenity ? "apotheke" : "bus", luft: Math.hypot((ort[0] - lat) * 111000, (ort[1] - lon) * 74000) };
      }).sort((a, b) => a.luft - b.luft);
    } catch {
      await warte(3000);
    }
  }
  return [];
}

// Liefert nur, was sich berechnen ließ.
export async function berechneWege(punkt, { zentrum, ziele = [] }) {
  const felder = {};
  const extras = [];
  if (zentrum) { const w = await weg(punkt, zentrum); if (w) felder.gehZentrum = w.minuten; }
  const orte = await inDerNaehe(punkt);
  for (const [art, feld] of [["einkauf", "gehEinkauf"], ["apotheke", "gehApotheke"], ["bus", "gehBus"]]) {
    let bester = null;
    const passend = orte.filter((o) => o.art === art);
    const grosse = passend.filter((o) => KETTEN.test(o.name));
    for (const ort of (art === "einkauf" && grosse.length ? grosse : passend).slice(0, 3)) {
      const w = await weg(punkt, ort.ort).catch(() => null);
      if (w && (!bester || w.minuten < bester.minuten)) bester = { ...w, name: ort.name };
    }
    if (!bester) continue;
    felder[feld] = bester.minuten;
    if (art === "einkauf" && bester.name) felder.einkaufInfo = `${bester.name}, ${bester.meter} m`;
  }
  for (const ziel of ziele) {
    const w = await weg(punkt, [ziel.lat, ziel.lon], ziel.art).catch(() => null);
    if (w) extras.push({ name: ziel.name, wert: `${w.minuten} min${ziel.art === "car" ? " mit dem Auto" : " zu Fuß"}` });
  }
  return { felder, extras };
}
