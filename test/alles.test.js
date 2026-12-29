import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";

import { zeichneGrundriss } from "../lib/grundriss.js";
import { felderAus, merkmaleAus } from "../lib/import.js";
import { pruefeInserate } from "../lib/pruefen.js";
import { createStore } from "../lib/store.js";
import { abstandZurFlaeche, hoehenmeter, steigungText } from "../lib/wege.js";
import { FELD, IMMER_PRUEFEN, STANDARD, alltagListe, anOrten, dachText, hake, hakenText, inseratSchluessel, kartenBild, kartenLink, klimaListe, leseZahl, linksAus, monateBis, nochPruefen, nurUngefaehr, ortText, ortsListe, preisText, punkte, rangliste, sommer, warnungen, wegeListe, winter } from "../public/gemeinsam.js";
import { createApp, wienNachUtc } from "../server.js";

const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "wohnung-"));
const store = createStore(ordner);
const inserat = {
  description: "Helle Wohnung", advertStatus: { id: "active" },
  advertImageList: { advertImage: [{ referenceImageUrl: "https://cache.willhaben.at/a.jpg", description: "Foto" }, { referenceImageUrl: "https://cache.willhaben.at/b.jpg", description: "Grundriss Top 6" }] },
  attributes: { attribute: Object.entries({
    "RENTAL_PRICE/PER_MONTH": "523,3", "RENTAL_PRICE/TOTAL_ENCUMBRANCE": "693,52", "ESTATE_SIZE/LIVING_AREA": "52,64", NO_OF_ROOMS: "2", FLOOR: "1", ESTATE_PREFERENCE: "Keller | Fahrstuhl",
    "LOCATION/ADDRESS_1": "Musterstrasse 8", "LOCATION/ADDRESS_2": "Musterstadt", COORDINATES: "48.03,14.41", AVAILABLE_DATE_FREETEXT: "2027-03-01", "DURATION/TERMLIMITTEXT": "5.0 Jahr(e)", "DURATION/HASTERMLIMIT": "befristet",
    "ADDITIONAL_COST/DEPOSIT": "2.000,-", "CONTACT/PHONE": "0043123456789", DESCRIPTION: "<p>Sch&ouml;n &amp; hell</p><ul><li>Loggia</li></ul>",
  }).map(([name, wert]) => ({ name, values: [wert] })) },
};
const seite = `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { advertDetails: inserat } } })}</script>`;
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const abruf = async (url) => (String(url).includes("cache.") ? new Response(jpg) : new Response(seite));

let offen, zu, adresse, adresseCode;
const starte = (app) => new Promise((r) => { const s = http.createServer(app).listen(0, "127.0.0.1", () => r(s)); });
before(async () => {
  offen = await starte(createApp({ store, abruf }));
  zu = await starte(createApp({ store, code: "geheimer-code", einladung: "https://example.org/#code=geheimer-code", abruf }));
  adresse = `http://127.0.0.1:${offen.address().port}`;
  adresseCode = `http://127.0.0.1:${zu.address().port}`;
});
after(() => { offen.close(); zu.close(); store.close(); fs.rmSync(ordner, { recursive: true }); });
const rufe = (methode, weg, daten, kopf = {}) => fetch(adresse + weg, { method: methode, headers: { Origin: adresse, "Content-Type": "application/json", ...kopf }, body: daten === undefined ? undefined : JSON.stringify(daten) });

test("Zahlen, Links und Einzugsdaten werden verstanden", () => {
  assert.deepEqual(["1.234,50", "693,52", "2122.6800000000003", "2.000,-", "750 €", "1.250", "abc", "-1"].map(leseZahl), [1234.5, 693.52, 2122.6800000000003, 2000, 750, 1250, null, -1]);
  assert.deepEqual(linksAus("Will teilen: Wohnung https://www.willhaben.at/iad/x-123456789/, und https://a.at/b."), ["https://www.willhaben.at/iad/x-123456789/", "https://a.at/b"]);
  assert.equal(inseratSchluessel("https://willhaben.at/iad/neuer-titel-1234567/?utm=1"), inseratSchluessel("https://www.willhaben.at/iad/alter-titel-1234567/"));
  assert.notEqual(inseratSchluessel("https://lebensraeume.at/details/?id=1"), inseratSchluessel("https://lebensraeume.at/details/?id=2"));
  const heute = new Date(2026, 11, 29);
  assert.deepEqual(["sofort", "01.03.2027", "März 2027", "2. Quartal 2028", "nach Absprache", ""].map((t) => { const m = monateBis(t, heute); return m === null ? null : Math.round(m); }), [0, 2, 2, 15, null, null]);
});

test("Punkte: Offenes zählt halb, Sterne nur wenn vergeben, eigene Reihenfolge nimmt Neue auf", () => {
  const gut = { warm: 600, stock: 0, stufen: "keine", schlafzimmer: "eigenes", gehZentrum: 5, parken: "inklusive", frei: "eigen", kueche: "ja", befristung: "unbefristet", freiAb: "sofort", kaution: 900, flaeche: 50, hwb: 30,
    dach: "nein", sonnenschutz: "aussen", einstieg: "bodeneben", waschmaschine: "ja", gehEinkauf: 4, gehArzt: 5, gehApotheke: 3, bergauf: 3 };
  assert.ok(punkte(gut).gesamt >= 95);
  assert.equal(punkte({}).gesamt, 50);
  assert.ok(punkte({ ...gut, sterne: { Mama: 1 } }).gesamt < punkte(gut).gesamt);
  assert.ok(punkte({ ...gut, stufen: "treppe" }).gesamt < punkte(gut).gesamt);
  assert.ok(punkte({ ...gut, stock: 3, lift: "nein" }).gesamt < punkte({ ...gut, stock: 3, lift: "ja" }).gesamt);
  assert.equal(punkte({ ...gut, inserat: "offline" }).gesamt, punkte(gut).gesamt - 10);
  const w = (id, position, warm) => ({ id, titel: id, liste: "auswahl", position, ...gut, warm });
  const reihe = [w("a", 1, 900), w("b", 2, 700), w("neu", null, 560)];
  assert.deepEqual(rangliste(reihe, STANDARD).map((x) => x.id), ["neu", "b", "a"]);
  assert.deepEqual(rangliste(reihe, { ...STANDARD, reihenfolge: "eigen" }).map((x) => x.id), ["neu", "a", "b"]);
  for (const reihenfolge of ["punkte", "eigen"]) assert.deepEqual(rangliste(reihe, { ...STANDARD, reihenfolge }).map((x) => x.rang), [1, 2, 3]);
});

test("Orte anhaken: ohne Haken alles, ganzer Ort oder Stadtteil, der Platz bleibt gleich", () => {
  const w = (id, ort, stadtteil) => ({ id, ort, stadtteil, liste: "auswahl", titel: id, warm: 500 + Number(id) });
  const reihe = rangliste([w("1", "Adorf"), w("2", "Bstadt", "Altstadt"), w("3", "Bstadt", "Hafen"), w("4", "4400 Bstadt", "Hafen"), w("5", "Bstadt"), w("6")]);
  const ids = (haken) => anOrten(reihe, haken).map((x) => x.id).join("");
  assert.deepEqual([[], ["Adorf"], ["Bstadt"], ["Bstadt|Hafen"], ["Adorf", "Bstadt|Altstadt"], ["Bstadt|"], [""], ["Nirgends"]].map(ids), ["123456", "1", "2345", "34", "12", "5", "6", ""]);
  assert.deepEqual(anOrten(reihe, ["Bstadt|Hafen"]).map((x) => x.rang), [3, 4]);
  // Ein Stadtteil ersetzt den ganzen Ort und umgekehrt, andere Orte bleiben angehakt.
  assert.deepEqual(hake([], "Bstadt"), ["Bstadt"]);
  assert.deepEqual(hake(["Adorf", "Bstadt"], "Bstadt|Hafen"), ["Adorf", "Bstadt|Hafen"]);
  assert.deepEqual(hake(["Adorf", "Bstadt|Hafen", "Bstadt|Altstadt"], "Bstadt"), ["Adorf", "Bstadt"]);
  assert.deepEqual(hake(["Adorf", "Bstadt|Hafen"], "Bstadt|Hafen"), ["Adorf"]);
  const kurz = (liste, haken) => ortsListe(liste, haken).map((o) => [o.name, o.anzahl, o.an, o.teile.map((t) => `${t.name} ${t.anzahl}${t.an ? " x" : ""}`).join(", ")]);
  assert.deepEqual(kurz(reihe, ["Adorf", "Bstadt|Hafen"]), [["Adorf", 1, true, ""], ["Bstadt", 4, false, "Altstadt 1, Hafen 2 x, Stadtteil offen 1"], ["Ort offen", 1, false, ""]]);
  // Angehaktes lässt sich auch dann noch abhaken, wenn dort keine Wohnung mehr ist.
  assert.deepEqual(kurz([reihe[0]], ["Cdorf", "Bstadt|Hafen"]), [["Adorf", 1, false, ""], ["Bstadt", 0, false, "Hafen 0 x"], ["Cdorf", 0, true, ""]]);
  assert.deepEqual([hakenText([]), hakenText(["Bstadt|Hafen", "Adorf"]), hakenText(["Bstadt|Ort"])], ["", "Adorf und Hafen", "Stadtteil Ort"]);
  assert.deepEqual([ortText({ ort: "Bstadt", stadtteil: "Ort" }), ortText({ ort: "Adorf" }), ortText({})], ["Bstadt, Stadtteil Ort", "Adorf", ""]);
});

test("Sommer: Dachgeschoss ist heiß, Klimaanlage und Rollläden helfen, der Grund steht dabei", () => {
  const dach = { stock: 3, dach: "ja", klima: "unerwaehnt", hwb: 90 };
  assert.deepEqual([sommer(dach).kurz, dachText(dach)], ["wird heiß", "Dachgeschoss, keine Klimaanlage erwähnt"]);
  assert.match(sommer(dach).text, /^Direkt unter dem Dach/);
  assert.ok(warnungen(dach).includes(dachText(dach)));
  const kuehl = { ...dach, klima: "ja" };
  assert.deepEqual([sommer(kuehl).kurz, dachText(kuehl), warnungen(kuehl)], ["bleibt eher kühl", "Dachgeschoss mit Klimaanlage", []]);
  assert.equal(punkte(dach).abzuege.length, 1);
  assert.equal(sommer({ stock: 0, sonnenschutz: "aussen" }).kurz, "bleibt eher kühl");
  assert.ok(sommer({ stock: 1, sonnenschutz: "aussen" }).wert > sommer({ stock: 1, sonnenschutz: "innen" }).wert);
  assert.deepEqual([sommer({}).stufe, sommer({}).wert], ["offen", null]);
});

test("Winter und Heizung: Energieausweis entscheidet, Gastherme und Klimagerät werden gewarnt", () => {
  assert.deepEqual([27, 103, 224].map((hwb) => winter({ hwb }).kurz), ["hält gut warm", "braucht mehr Heizung", "eher kalt und teuer"]);
  assert.match(winter({ hwb: 103, energieklasse: "C" }).text, /Energieklasse C \(HWB 103\)/);
  assert.equal(winter({ energieklasse: "b" }).stufe, "gut");
  assert.deepEqual([winter({}).stufe, winter({ hwb: 0.79 }).stufe], ["offen", "offen"]);
  const zeile = (w, key) => klimaListe(w).find((z) => z.key === key);
  assert.match(zeile({ heizung: "Gastherme im Bad" }, "klima").text, /Kohlenmonoxid/);
  assert.doesNotMatch(zeile({ heizung: "Fernwärme" }, "klima").text, /Kohlenmonoxid/);
  assert.deepEqual(["Fernwärme", "Gas-Zentralheizung", "Infrarot", "Zentralheizung", undefined].map((heizung) => zeile({ heizung }, "heizung").stufe), ["gut", "mittel", "schlecht", "offen", "offen"]);
});

test("Auch eine leere Wohnung wird angezeigt, jede Zeile nennt nur bekannte Felder", () => {
  for (const w of [{}, { stock: 2, lift: "nein", stufen: "treppe", einstieg: "wanne", waschmaschine: "nein", hochwasser: "ja", beihilfe: "ja", befristung: "3 Jahre", gehZentrum: 9, bergauf: 40 }]) {
    for (const z of [...klimaListe(w), ...alltagListe(w)]) {
      assert.ok(["gut", "mittel", "schlecht", "offen"].includes(z.stufe) && z.text.length > 3, z.key);
      assert.ok(z.felder.every((k) => FELD[k]), z.key);
    }
  }
  assert.ok([...klimaListe({}), ...alltagListe({})].every((z) => z.stufe === "offen"));
  assert.deepEqual([wegeListe({}), nochPruefen({})], [[], IMMER_PRUEFEN]);
  assert.equal(alltagListe({ stock: 2, lift: "nein" })[0].stufe, "schlecht");
  assert.equal(alltagListe({ stock: 2, lift: "ja" })[0].stufe, "gut");
});

test("Karte: Hausnummer vor Kartenpunkt, ohne beides kein Bild", () => {
  const w = { adresse: "Musterstraße 5", ort: "Musterstadt", lat: 48.1, lon: 14.2 };
  assert.match(kartenLink(w), /query=Musterstra%C3%9Fe%205%2C%20Musterstadt$/);
  assert.match(kartenLink({ ...w, adresse: "Musterstraße" }), /query=48\.1%2C14\.2$/);
  assert.match(kartenBild(w), /^https:\/\/www\.google\.com\/maps\?q=48\.1,14\.2&.*output=embed$/);
  assert.deepEqual([kartenBild({}), nurUngefaehr(w), nurUngefaehr({ ...w, adresse: "Musterstraße" })], ["", false, true]);
});

test("Weg: Steigung zählt Hügel, aber keine Brücken, Hochwasserzone nach Abstand", () => {
  const strecke = (hoehe) => Array.from({ length: 101 }, (_, i) => [i * 10, hoehe(i * 10)]);
  assert.deepEqual(hoehenmeter(strecke((m) => 300 - m * 0.03)), { auf: 0, ab: 30 });
  assert.deepEqual(hoehenmeter(strecke((m) => (m > 450 && m < 550 ? 285 : 300))), { auf: 0, ab: 0 });
  assert.deepEqual(hoehenmeter(strecke((m) => 300 + 20 * Math.sin((m / 1000) * Math.PI))), { auf: 20, ab: 20 });
  assert.deepEqual([{ auf: 0, ab: 3 }, { auf: 0, ab: 30 }, { auf: 12, ab: 9 }].map(steigungText), ["fast eben", "Heimweg 30 m bergauf, etwa wie 10 Stockwerke", "Hinweg 12 m und Heimweg 9 m bergauf"]);
  const punkt = (lat, lon) => [(lon * 20037508.34) / 180, (Math.log(Math.tan(((90 + lat) * Math.PI) / 360)) / Math.PI) * 20037508.34];
  const zone = { type: "Polygon", coordinates: [[punkt(48, 14), punkt(48, 14.01), punkt(48.01, 14.01), punkt(48.01, 14), punkt(48, 14)]] };
  assert.equal(abstandZurFlaeche([48.005, 14.005], zone), 0);
  assert.ok(Math.abs(abstandZurFlaeche([47.999, 14.005], zone) - 111) < 2);
});

test("Inserat: Dachgeschoss, Klimaanlage und Bad werden aus dem Text gelesen, Unklares bleibt offen", () => {
  const lies = (text, a) => Object.fromEntries(Object.entries(merkmaleAus(text, a)).filter(([, v]) => v));
  assert.deepEqual(lies("Schöne Wohnung mit Bad"), { klima: "unerwaehnt" });
  assert.deepEqual(lies("Helle Dachgeschoßwohnung mit Klimaanlage und Außenjalousien, Lift vorhanden"), { dach: "ja", klima: "ja", sonnenschutz: "aussen", lift: "ja" });
  assert.deepEqual(lies("2. Stock ohne Lift, Badezimmer mit Wanne, Waschküche im Haus, Rollläden", { BUILDING_TYPE: "Altbau" }), { klima: "unerwaehnt", sonnenschutz: "aussen", bauart: "altbau", einstieg: "wanne", waschmaschine: "haus", lift: "nein" });
  assert.deepEqual(lies("Neubau mit bodenebener Dusche und Waschmaschinenanschluss", { CONSTRUCTION_YEAR: "2024", PROPERTY_TYPE: "Penthouse" }), { dach: "oben", klima: "unerwaehnt", bauart: "neubau", einstieg: "bodeneben", waschmaschine: "ja" });
  assert.deepEqual([lies("Klimaanlage möglich").klima, lies("keine Klimaanlage").klima, lies("Vorbereitung für Klimaanlage").klima], ["unerwaehnt", "nein", "unerwaehnt"]);
  assert.deepEqual([lies("Badewanne mit Duschwand").einstieg, lies("Die Wohnung liegt unter dem Dachgeschoss").dach], [undefined, undefined]);
});

test("Preisänderung wird gemeldet", () => {
  assert.equal(preisText({ mieteAlt: 750, inseratMiete: 699 }), "Preis gesenkt: 699 € statt 750 €");
  assert.equal(preisText({ mieteAlt: 699, inseratMiete: 720 }), "Preis erhöht: 720 € statt 699 €");
  assert.equal(preisText({ inseratMiete: 699 }), "");
});

test("Tägliche Prüfung: online, verschwunden, unklar, neuer Preis", async () => {
  const s = createStore(path.join(ordner, "pruefung"));
  const willhaben = (n) => `https://www.willhaben.at/iad/immobilien/d/mietwohnungen/ort/wohnung-${n}/`;
  const zeile = "<h1>Musterstr. 5, Top 3</h1>";
  const weiter = (ziel) => new Response(null, { status: 301, headers: { location: ziel } });
  const antworten = {
    [willhaben(1000001)]: () => new Response(seite),
    [willhaben(1000002)]: () => new Response("", { status: 404 }),
    [willhaben(1000003)]: () => weiter("https://www.willhaben.at/iad/immobilien/?fromExpiredAdId=1000003"),
    "https://www.willhaben.at/iad/immobilien/?fromExpiredAdId=1000003": () => new Response("Liste"),
    [willhaben(1000004)]: () => new Response("", { status: 503 }),
    [willhaben(1000005)]: () => new Response("Bitte bestätigen, dass du kein Roboter bist"),
    "https://www.wag.at/wohnung/71": () => new Response(`${zeile}<script>"Seite nicht gefunden"</script>`),
    "https://www.wag.at/wohnung/72": () => weiter("/wohnungen/"),
    "https://www.wag.at/wohnungen/": () => new Response(zeile),
    "https://www.wag.at/wohnung/73": () => new Response("Immobilie nicht gefunden"),
    "https://www.wag.at/wohnung/74": () => new Response("Willkommen"),
    "https://www.wag.at/wohnung/75": () => weiter("/consent/"),
    "https://www.wag.at/consent/": () => new Response("Cookies"),
  };
  const gefragt = [];
  const netz = async (url) => { gefragt.push(String(url)); return antworten[String(url)](); };
  const soll = {
    [willhaben(1000001)]: "online", [willhaben(1000002)]: "offline", [willhaben(1000003)]: "offline", [willhaben(1000004)]: "unklar", [willhaben(1000005)]: "unklar",
    "https://www.wag.at/wohnung/71": "online", "https://www.wag.at/wohnung/72": "offline", "https://www.wag.at/wohnung/73": "offline", "https://www.wag.at/wohnung/74": "unklar", "https://www.wag.at/wohnung/75": "unklar",
    "https://fremde-seite.example/9": "unklar",
  };
  const ids = Object.fromEntries(Object.keys(soll).map((url) => [url, s.anlegen({ titel: url, url, adresse: "Musterstraße 5", inserat: "online", inseratMiete: 600, miete: 600, warm: 700 }).id]));
  s.anlegen({ titel: "Ohne Link" });
  const vorher = s.wohnung(ids["https://www.wag.at/wohnung/71"]).geaendert;
  const ergebnis = await pruefeInserate(s, { abruf: netz, pause: 0 });
  for (const [url, stand] of Object.entries(soll)) {
    const w = s.wohnung(ids[url]);
    assert.equal(w.inserat, stand === "offline" ? "offline" : "online", url);
    assert.equal(Boolean(w.geprueft), stand !== "unklar", url);
    assert.equal(Boolean(w.offlineSeit), stand === "offline", url);
  }
  assert.deepEqual([ergebnis.online, ergebnis.offline, ergebnis.unklar.length], [2, 4, 5]);
  assert.ok(!gefragt.some((u) => u.includes("fremde-seite")), "unbekannte Seiten ruft der Rechner nicht ab");
  assert.equal(s.wohnung(ids["https://www.wag.at/wohnung/71"]).geaendert, vorher, "eine Prüfung ist keine Änderung");
  const neu = s.wohnung(ids[willhaben(1000001)]);
  assert.deepEqual([neu.miete, neu.warm, neu.mieteAlt], [523.3, 623.3, 600]);
  assert.match(ergebnis.aenderungen.join(), /Preis gesenkt von 600 € auf 523 €/);
  assert.match(punkte(s.wohnung(ids[willhaben(1000002)])).abzuege.join(), /Nicht mehr online seit \d+\. /);

  // Am nächsten Tag: nichts doppelt melden, Zurückgekehrte erkennen.
  antworten[willhaben(1000002)] = () => new Response(seite);
  const zweites = await pruefeInserate(s, { abruf: netz, pause: 0 });
  assert.deepEqual(zweites.aenderungen.map((z) => z.split(": ").at(-1)).sort(), ["Inserat ist wieder online", "Preis gesenkt von 600 € auf 523 €"]);
  assert.equal(s.wohnung(ids[willhaben(1000002)]).offlineSeit, undefined);
  s.close();
});

test("Tägliche Prüfung: Ist plötzlich fast alles weg, bleibt alles stehen", async () => {
  const s = createStore(path.join(ordner, "ausfall"));
  for (let n = 1; n <= 5; n += 1) s.anlegen({ titel: `W${n}`, url: `https://www.willhaben.at/iad/immobilien/d/mietwohnungen/ort/w-200000${n}/`, inserat: "online" });
  const ergebnis = await pruefeInserate(s, { abruf: async () => new Response("", { status: 404 }), pause: 0 });
  assert.deepEqual([ergebnis.offline, ergebnis.unklar.length], [0, 5]);
  assert.ok(s.liste("auswahl").every((w) => w.inserat === "online"));
  s.close();
});

test("Links mit eigener Nummer sind verschiedene Wohnungen", () => {
  const liste = "https://www.isg-wohnen.at/wohnbau/freie-wohnungen/?apartment_id=";
  assert.notEqual(inseratSchluessel(`${liste}17286748`), inseratSchluessel(`${liste}16817665`));
  assert.equal(inseratSchluessel(`${liste}17286748&utm_source=mail&utm_id=9999`), inseratSchluessel(`${liste}17286748`));
  assert.equal(inseratSchluessel("https://example.org/details/?id=17263231"), "example.org/details?id=17263231");
});

test("Inserat wird in Felder übersetzt", () => {
  const { felder, bilder } = felderAus(inserat, new Date(2026, 11, 29));
  assert.deepEqual([felder.titel, felder.warm, felder.miete, felder.flaeche, felder.lift, felder.freiAb, felder.befristung, felder.kaution, felder.telefon], ["Musterstraße 8", 693.52, 523.3, 52.64, "ja", "01.03.2027", "5 Jahre", 2000, "+43 123456789"]);
  assert.match(felder.inseratText, /Schön & hell\n+• Loggia/);
  assert.deepEqual(bilder.map((b) => b.plan), [false, true]);
});

test("Link einfügen: Eckdaten sofort, Auftrag angelegt, zweites Mal kein Duplikat", async () => {
  const links = "Will teilen: https://www.willhaben.at/iad/immobilien/d/wohnung-123456789/";
  const erste = (await (await rufe("POST", "/api/wohnungen", { links })).json()).ergebnis[0];
  assert.deepEqual([erste.titel, erste.vorhanden], ["Musterstraße 8", false]);
  const zweite = (await (await rufe("POST", "/api/wohnungen", { links })).json()).ergebnis[0];
  assert.deepEqual([zweite.id, zweite.vorhanden], [erste.id, true]);
  for (let i = 0; i < 50 && store.wohnung(erste.id).bilder.length < 2; i += 1) await new Promise((r) => setTimeout(r, 20));
  const w = store.wohnung(erste.id);
  assert.deepEqual(w.bilder.map((b) => b.art), ["foto", "plan"]);
  assert.equal(w.auftraege.filter((a) => a.art === "portfolio").length, 1);
  assert.equal((await rufe("POST", "/api/wohnungen", { links: "kein Link" })).status, 400);
});

test("Gleichzeitiges Bearbeiten überschreibt nichts", async () => {
  const w = store.anlegen({ titel: "Test", vorteile: ["hell"] });
  assert.equal((await rufe("PATCH", `/api/wohnungen/${w.id}`, { werte: { vorteile: ["hell", "ruhig"] }, vorher: { vorteile: ["hell"] } })).status, 200);
  assert.equal((await rufe("PATCH", `/api/wohnungen/${w.id}`, { werte: { vorteile: [] }, vorher: { vorteile: ["hell"] } })).status, 409);
  assert.deepEqual(store.wohnung(w.id).vorteile, ["hell", "ruhig"]);
  assert.equal((await rufe("PATCH", `/api/wohnungen/${w.id}`, { werte: { warm: "viel" } })).status, 400);
  assert.equal((await rufe("PATCH", `/api/wohnungen/${w.id}`, { werte: { unfug: 1 } })).status, 400);
});

test("Status und Termine führen den Ablauf", () => {
  const w = store.anlegen({ titel: "Ablauf" });
  const mitTermin = store.terminNeu(w.id, { art: "besichtigung", beginn: "2027-01-02T15:00" });
  assert.equal(mitTermin.status, "termin");
  assert.equal(store.terminAendern(mitTermin.termine[0].id, { erledigt: true }).status, "besichtigt");
  assert.equal(store.aendern(w.id, { status: "absage" }).liste, "archiv");
  const zurueck = store.aendern(w.id, { liste: "auswahl" });
  assert.deepEqual([zurueck.liste, zurueck.status], ["auswahl", "offen"]);
  assert.throws(() => store.terminNeu(w.id, { art: "besichtigung", beginn: "morgen" }), /Datum/);
});

test("Kalenderzeit stimmt im Winter und im Sommer", () => {
  assert.equal(wienNachUtc("2027-01-02T15:00").toISOString(), "2027-01-02T14:00:00.000Z");
  assert.equal(wienNachUtc("2027-07-02T15:00").toISOString(), "2027-07-02T13:00:00.000Z");
});

test("Aufträge: nur einmal vergeben, hängengebliebene kommen zurück", () => {
  store.db.exec("DELETE FROM auftraege");
  const w = store.anlegen({ titel: "Auftrag" });
  const a = store.auftragNeu(w.id, "wunsch", "Bitte prüfen");
  assert.deepEqual(store.auftraegeHolen().map((x) => x.id), [a.id]);
  assert.deepEqual(store.auftraegeHolen(), []);
  store.db.prepare("UPDATE auftraege SET geaendert = '2020-01-01T00:00:00.000Z'").run();
  assert.equal(store.auftraegeHolen().length, 1);
  store.auftragEnde(a.id, "erledigt", "Fertig");
  assert.equal(store.wohnung(w.id).auftraege[0].antwort, "Fertig");
});

test("Schreiben nur von der eigenen Seite, Bilder nur echte Bilder", async () => {
  const w = store.anlegen({ titel: "Schutz" });
  assert.equal((await rufe("PATCH", `/api/wohnungen/${w.id}`, { werte: { titel: "x" } }, { Origin: "https://fremd.example" })).status, 403);
  const hoch = (inhalt, typ) => fetch(`${adresse}/api/wohnungen/${w.id}/bilder`, { method: "POST", headers: { Origin: adresse, "Content-Type": typ }, body: inhalt });
  assert.equal((await hoch("<script>alert(1)</script>", "image/svg+xml")).status, 415);
  const antwort = await hoch(jpg, "image/jpeg");
  assert.equal(antwort.status, 201);
  const bild = (await antwort.json()).wohnung.bilder[0];
  assert.equal((await fetch(adresse + bild.url)).headers.get("content-type"), "image/jpeg");
  assert.equal((await fetch(`${adresse}/bilder/..%2Fwohnungen.db`)).status, 404);
  assert.equal((await fetch(`${adresse}/w/${w.id}`)).status, fs.existsSync(new URL("../public/index.html", import.meta.url)) ? 200 : 404);
});

test("Mit Zugangscode ist ohne Code nichts zu sehen", async () => {
  assert.equal((await fetch(`${adresseCode}/api/alles`)).status, 401);
  assert.equal((await fetch(`${adresseCode}/bilder/x.jpg`)).status, 401);
  const melde = (code) => fetch(`${adresseCode}/api/anmelden`, { method: "POST", headers: { Origin: adresseCode }, body: JSON.stringify({ code }) });
  assert.equal((await melde("falsch")).status, 403);
  const cookie = (await melde("geheimer-code")).headers.get("set-cookie").split(";")[0];
  assert.equal((await fetch(`${adresseCode}/api/alles`, { headers: { Cookie: cookie } })).status, 200);
  // Das Symbol am Startbildschirm meldet sich selbst an, aber nur nach der Anmeldung verrät die Seite, womit.
  const start = async (kopf) => (await (await fetch(`${adresseCode}/app.webmanifest`, { headers: kopf })).json()).start_url;
  assert.deepEqual([await start({}), await start({ Cookie: cookie })], ["/", "/#geheimer-code"]);
});

test("Karten von Google sind erlaubt, sonst nichts Fremdes", async () => {
  const regeln = (await fetch(adresse)).headers.get("content-security-policy");
  assert.match(regeln, /default-src 'self'/);
  assert.match(regeln, /frame-src https:\/\/www\.google\.com;/);
  assert.match(regeln, /script-src 'self';/);
});

test("Über den geteilten Link: bearbeiten ja, freie Aufträge und fremde Seiten nein", async () => {
  const kopf = { Origin: adresseCode, "Content-Type": "application/json" };
  const angemeldet = await fetch(`${adresseCode}/api/anmelden`, { method: "POST", headers: kopf, body: JSON.stringify({ code: "geheimer-code" }) });
  kopf.Cookie = angemeldet.headers.get("set-cookie").split(";")[0];
  const aussen = async (methode, weg, daten) => {
    const antwort = await fetch(adresseCode + weg, { method: methode, headers: kopf, body: methode === "GET" ? undefined : JSON.stringify(daten) });
    return { status: antwort.status, ...(await antwort.json()) };
  };
  const alles = await aussen("GET", "/api/alles");
  assert.deepEqual([alles.aussen, alles.teilbar], [true, true]);
  assert.equal((await aussen("GET", "/api/teilen")).link, "https://example.org/#code=geheimer-code");
  assert.equal((await fetch(`${adresseCode}/api/teilen`)).status, 401);

  const [fremd] = (await aussen("POST", "/api/wohnungen", { links: "https://fremde-seite.example/wohnung/1" })).ergebnis;
  assert.equal(store.wohnung(fremd.id).auftraege.length, 0);
  assert.equal((await aussen("POST", `/api/wohnungen/${fremd.id}/portfolio`, {})).status, 403);
  assert.equal((await aussen("POST", `/api/wohnungen/${fremd.id}/wunsch`, { text: "x" })).status, 403);
  assert.equal((await aussen("POST", "/api/wunsch", { text: "x" })).status, 403);
  assert.equal((await aussen("PATCH", `/api/wohnungen/${fremd.id}`, { werte: { links: [] } })).status, 403);
  assert.equal((await aussen("PATCH", `/api/wohnungen/${fremd.id}`, { werte: { kurz: "Schön" } })).wohnung.kurz, "Schön");

  const [bekannt] = (await aussen("POST", "/api/wohnungen", { links: "https://www.wag.at/wohnung/7" })).ergebnis;
  assert.equal(store.wohnung(bekannt.id).auftraege[0].art, "portfolio");
  assert.equal((await aussen("PATCH", `/api/wohnungen/${bekannt.id}`, { werte: { url: "https://fremde-seite.example/" } })).status, 403);

  // Zu Hause freigeben geht.
  assert.equal((await rufe("POST", `/api/wohnungen/${fremd.id}/portfolio`, {})).status, 201);
});

test("Eingang ohne Code nimmt nichts aus dem Internet an, falsche Codes werden gebremst", async () => {
  assert.equal((await fetch(`${adresse}/api/alles`, { headers: { "Tailscale-Funnel-Request": "?1" } })).status, 403);
  const melde = (code, von) => fetch(`${adresseCode}/api/anmelden`, { method: "POST", headers: { Origin: adresseCode, "X-Forwarded-For": von }, body: JSON.stringify({ code }) });
  for (let i = 0; i < 10; i += 1) assert.equal((await melde("falsch", "192.0.2.1")).status, 403);
  assert.equal((await melde("geheimer-code", "192.0.2.1")).status, 429);
  assert.equal((await melde("geheimer-code", "192.0.2.2")).status, 200);
  const ueberHttps = await fetch(`${adresseCode}/api/anmelden`, { method: "POST", headers: { Origin: adresseCode, "X-Forwarded-For": "192.0.2.2", "X-Forwarded-Proto": "https" }, body: JSON.stringify({ code: "geheimer-code" }) });
  assert.match(ueberHttps.headers.get("set-cookie"), /HttpOnly; Secure; SameSite=Lax/);
});

test("Sicherung lässt sich vollständig zurückspielen", () => {
  store.sicherung();
  const [datei] = fs.readdirSync(path.join(ordner, "sicherung"));
  const inhalt = JSON.parse(fs.readFileSync(path.join(ordner, "sicherung", datei), "utf8"));
  const neu = createStore(path.join(ordner, "zurueck"));
  assert.ok(neu.wiederherstellen(inhalt) > 0);
  assert.deepEqual(neu.alles(), store.alles());
  assert.throws(() => neu.wiederherstellen(inhalt), /leeren Datenordner/);
  neu.close();
});

test("Grundriss-Skizze", () => {
  const svg = zeichneGrundriss({ raeume: [{ name: "Wohnen", x: 0, y: 0, b: 4, t: 5 }, { name: "Bad", x: 4, y: 0, b: 2, t: 2 }], tueren: [{ x: 4, y: 0.5, wand: "senkrecht", breite: 0.8, auf: "rechts" }] });
  assert.match(svg, />Wohnen<[\s\S]*ca\. 20 m²/);
  assert.match(svg, /Maße geschätzt/);
  assert.throws(() => zeichneGrundriss({ raeume: [{ name: "A", x: 0, y: 0, b: 4, t: 4 }, { name: "B", x: 1, y: 1, b: 4, t: 4 }] }), /überlappen/);
});
