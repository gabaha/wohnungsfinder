import { Dialog, Icon, Link, Termin, Warnungen, fotos, naechsterTermin, plaene, tagText, terminText, useApp, wannText, wirdAufbereitet } from "./bausteine.js";
import { KRITERIEN, STATUS, STATUS_ENDE, VOR_ORT, euro, kartenLink, klimaListe, monateBis, ohneUmbruch, preisText, punkte, qmPreis, qmText, sommer, sterneSchnitt, stockKurz, wertText, winter, FELD } from "./gemeinsam.js";
import { html, useEffect, useLayoutEffect, useRef, useState } from "./vendor/preact-htm.js";

const komma = (n) => String(Math.round(n * 10) / 10).replace(".", ",");
export const warmHinweis = (w) => (w.warm ? { geschaetzt: "warm, geschätzt", unklar: "Heizung unklar", inserat: "warm" }[w.warmArt] || "warm" : "");
const zentrumText = (w) => (typeof w.gehZentrum === "number" ? `${w.gehZentrum} min zu Fuß ins Zentrum` : "");
const stockLift = (w) => [stockKurz(w.stock), w.stock > 0 && w.lift === "ja" ? "mit Lift" : w.stock > 0 && w.lift === "nein" ? "ohne Lift" : ""].filter(Boolean).join(" ");

export function eckdaten(w) {
  return [
    w.flaeche && `${komma(w.flaeche)} m²`,
    w.zimmer && `${komma(w.zimmer)} Zimmer`,
    stockLift(w),
    w.frei === "eigen" ? ohneUmbruch(w.freiInfo || "Balkon oder Garten") : w.frei === "gemeinsam" ? "Garten gemeinsam" : "",
    { inklusive: "Parkplatz inklusive", mietbar: "Parkplatz mietbar", oeffentlich: "Parken öffentlich" }[w.parken],
    w.freiAb && `frei ab ${w.freiAb}`.replace("ab ab", "ab").replace("frei ab sofort", "sofort frei"),
  ].filter(Boolean);
}

export function Bildpaar({ w, rang = null }) {
  const foto = fotos(w)[0];
  const plan = plaene(w)[0];
  return html`<${Link} class="bildpaar" href=${`/w/${w.id}`} aria-label=${`${w.titel} öffnen`}>
    ${rang && html`<span class="rang">${rang}</span>`}
    ${foto ? html`<img class="foto" src=${foto.url} alt="" loading="lazy" />` : html`<span class="kein-bild"><${Icon} name="bild" size=${28} />Noch kein Foto</span>`}
    ${plan ? html`<img class="plan" src=${plan.url} alt="Grundriss" loading="lazy" />` : html`<span class="kein-bild"><${Icon} name="plan" size=${28} />Noch kein Grundriss</span>`}
  <//>`;
}

export function Punkte({ wertung }) {
  return html`<div class="punkte" title="Zusammensetzung in der Wohnung unter „Punkte“"><strong>${wertung.gesamt}</strong><span>von 100 Punkten</span><progress max="100" value=${wertung.gesamt} aria-label="Punkte" /></div>`;
}

export function Preis({ w }) {
  return html`<div class="preis"><strong>${w.warm ? euro(w.warm) : "Preis offen"}</strong><span>${warmHinweis(w)}</span><span>${qmText(w)}</span>${preisText(w) && html`<b class="preis-neu">${preisText(w)}</b>`}</div>`;
}

export function StatusWahl({ w }) {
  const { aendern, melde } = useApp();
  async function setze(e) {
    const vorher = w.status;
    const neu = e.target.value;
    try {
      await aendern(w, { status: neu });
      if (STATUS_ENDE.has(neu) && w.liste !== "archiv") melde(`„${w.titel}“ ist jetzt im Archiv.`, () => aendern({ ...w, status: neu }, { liste: "auswahl", status: vorher }));
    } catch (f) { melde(f.message); }
  }
  return html`<label class=${`stand stand-${w.status}`}><span class="versteckt">Stand</span><select value=${w.status} onChange=${setze}>${Object.entries(STATUS).map(([k, t]) => html`<option value=${k} selected=${k === w.status}>${t}</option>`)}</select></label>`;
}

// "Im Sommer: wird heiß" und "Im Winter: hält gut warm", solange dazu etwas bekannt ist.
function KlimaKurz({ w }) {
  const zeilen = klimaListe(w).slice(0, 2).filter((z) => z.stufe !== "offen");
  return zeilen.length > 0 && html`<ul class="klima-kurz">${zeilen.map((z) => html`<li key=${z.key} class=${`stufe-${z.stufe}`}><${Icon} name=${z.icon} size=${19} />${z.titel}: ${z.kurz}</li>`)}</ul>`;
}
const KartenKnopf = ({ w }) => (w.adresse || w.lat) && html`<a href=${kartenLink(w)} target="_blank" rel="noopener"><${Icon} name="ort" size=${17} />Google Maps</a>`;

// Eigene Reihenfolge: Platz auswählen oder Schritt für Schritt schieben.
function Platz({ w, rang, platz }) {
  return html`<div class="platz">
    <select aria-label=${`Platz von ${w.titel}`} value=${rang} onChange=${(e) => platz.waehle(Number(e.target.value))}>${Array.from({ length: platz.anzahl }, (_, i) => html`<option key=${i} value=${i + 1} selected=${i + 1 === rang}>Platz ${i + 1}</option>`)}</select>
    <button class="knopf" disabled=${platz.erste} aria-label=${`${w.titel} nach oben`} onClick=${() => platz.schiebe(-1)}><${Icon} name="hoch" /></button>
    <button class="knopf" disabled=${platz.letzte} aria-label=${`${w.titel} nach unten`} onClick=${() => platz.schiebe(1)}><${Icon} name="runter" /></button>
  </div>`;
}

function Karte({ w, rang, platz }) {
  const termin = naechsterTermin(w);
  const offen = (w.fragen || []).filter((f) => !f.erledigt).length;
  return html`<article class=${platz ? "karte mit-platz" : "karte"} id=${`karte-${w.id}`}>
    ${platz && html`<${Platz} w=${w} rang=${rang} platz=${platz} />`}
    <${Bildpaar} w=${w} rang=${platz ? null : rang} />
    <div class="karte-text">
      <h2><${Link} href=${`/w/${w.id}`}>${w.titel}<//></h2>
      <p class="ort">${[w.ort, w.stadtteil].filter(Boolean).join(", ")}${zentrumText(w) && html`<span> ${zentrumText(w)}</span>`}</p>
      <ul class="eckdaten">${eckdaten(w).map((t) => html`<li key=${t}>${t}</li>`)}</ul>
      ${wirdAufbereitet(w) && html`<p class="arbeit" role="status"><${Icon} name="funke" size=${18} />Wird gerade aufbereitet</p>`}
      <${KlimaKurz} w=${w} />
      <${Warnungen} w=${w} />
      ${((w.vorteile || []).length > 0 || (w.nachteile || []).length > 0) && html`<div class="kurzliste">
        <ul>${(w.vorteile || []).slice(0, 2).map((t) => html`<li key=${t}><${Icon} name="plus" size=${17} />${t}</li>`)}</ul>
        <ul class="minus">${(w.nachteile || []).slice(0, 2).map((t) => html`<li key=${t}><${Icon} name="minus" size=${17} />${t}</li>`)}</ul>
      </div>`}
    </div>
    <div class="karte-zahlen"><${Preis} w=${w} /><${Punkte} wertung=${w.wertung} /></div>
    <footer>
      <${StatusWahl} w=${w} />
      ${termin && html`<${Link} class="termin-marke" href=${`/w/${w.id}#termine`}><${Icon} name="kalender" size=${18} />${terminText(termin.beginn, true)} Uhr<//>`}
      ${offen > 0 && html`<${Link} href=${`/w/${w.id}#fragen`}>${offen} ${offen === 1 ? "Frage" : "Fragen"} offen<//>`}
      ${w.notizen.length > 0 && html`<${Link} href=${`/w/${w.id}#notizen`}>${w.notizen.length} ${w.notizen.length === 1 ? "Notiz" : "Notizen"}<//>`}
      <${KartenKnopf} w=${w} />
    </footer>
  </article>`;
}

// Einladung für die Familie: Der Link öffnet die Seite auf jedem Handy, der Schlüssel steckt darin.
function Teilen() {
  const { daten, melde, rufe } = useApp();
  const [link, setLink] = useState("");
  // Vorab laden, weil Safari das Teilen nur direkt beim Tippen erlaubt.
  useEffect(() => { rufe("GET", "/api/teilen").then((x) => setLink(x.link)).catch(() => {}); }, []);
  const kopiere = async () => { try { await navigator.clipboard.writeText(link); melde("Link kopiert."); } catch { melde("Kopieren hat nicht geklappt."); } };
  const teile = () => navigator.share({ title: daten.einstellungen.titel, url: link }).catch((f) => { if (f.name !== "AbortError") kopiere(); });
  return html`<section class="block teilen nicht-drucken"><div><h2>Mit der Familie teilen</h2><p>Der Link öffnet diese Seite auf jedem Handy, ohne App und ohne Anmeldung. Wer ihn hat, sieht und ändert alles mit. Schick ihn deshalb nur an die Familie.</p></div>
    <div class="knoepfe">${navigator.share && html`<button class="knopf haupt" disabled=${!link} onClick=${teile}><${Icon} name="laden" size=${18} />Link schicken</button>`}<button class=${`knopf ${navigator.share ? "" : "haupt"}`} disabled=${!link} onClick=${kopiere}>Link kopieren</button></div></section>`;
}

// Eine Zeile zur täglichen Prüfung. Älter als gut ein Tag heißt: Dieses Inserat ließ sich zuletzt nicht prüfen.
function Pruefstand({ reihe }) {
  const mitLink = reihe.filter((w) => w.url);
  const zeiten = mitLink.map((w) => w.geprueft).filter(Boolean).sort();
  if (!zeiten.length) return "";
  const frisch = zeiten.filter((t) => Date.now() - Date.parse(t) < 26 * 36e5);
  if (!frisch.length) return html`<p class="hinweis">Inserate zuletzt geprüft: ${wannText(zeiten.at(-1))}.</p>`;
  const weg = mitLink.filter((w) => w.inserat === "offline").length;
  const offen = mitLink.length - frisch.length;
  const ergebnis = [
    weg > 0 && `${weg} ${weg === 1 ? "ist" : "sind"} nicht mehr online`,
    offen > 0 && `${offen} ${offen === 1 ? "ließ" : "ließen"} sich nicht prüfen`,
    !weg && (offen ? "der Rest ist online" : "Alle sind online"),
  ].filter(Boolean).join(", ");
  return html`<p class="hinweis">Inserate geprüft: ${wannText(frisch[0])}. ${ergebnis}.</p>`;
}

export function Rangliste({ reihe }) {
  const { daten, einstellung, gehe, melde, oeffne, ordne } = useApp();
  const [ort, setOrt] = useState("");
  const eigen = daten.einstellungen.reihenfolge === "eigen";
  const orte = [...new Set(reihe.map((w) => w.ort).filter(Boolean))];
  const sichtbar = ort ? reihe.filter((w) => w.ort === ort) : reihe;
  const termin = reihe.map((w) => ({ w, t: naechsterTermin(w) })).filter((x) => x.t).sort((a, b) => a.t.beginn.localeCompare(b.t.beginn))[0];
  const neue = daten.wohnungen.filter((w) => w.liste === "neu").length;

  // Die verschobene Wohnung bleibt unter dem Finger, die anderen rücken um sie herum.
  const folge = useRef(null);
  useLayoutEffect(() => {
    const f = folge.current;
    folge.current = null;
    const karte = f && document.getElementById(`karte-${f.id}`);
    if (!karte) return;
    scrollBy(0, karte.getBoundingClientRect().top - f.oben);
    f.fokus?.focus({ preventScroll: true });
  }, [reihe.map((w) => w.id).join()]);
  function setze(w, platz) {
    const vorher = reihe.map((x) => x.id);
    const ids = vorher.filter((id) => id !== w.id);
    ids.splice(platz - 1, 0, w.id);
    folge.current = { id: w.id, oben: document.getElementById(`karte-${w.id}`).getBoundingClientRect().top, fokus: document.activeElement };
    ordne(ids).catch((f) => melde(f.message));
    return vorher;
  }
  function waehle(w, platz) {
    const vorher = setze(w, platz);
    melde(`„${w.titel}“ ist jetzt auf Platz ${platz}.`, () => ordne(vorher));
  }

  if (!reihe.length) return html`<section class="leer-seite"><h1>Rangliste</h1><p>Noch keine Wohnung in der Rangliste. Füge den Link zu einem Inserat ein, Fotos und Eckdaten kommen von selbst.</p><button class="knopf haupt" onClick=${() => oeffne("neu")}><${Icon} name="plus" />Wohnung hinzufügen</button></section>`;
  return html`<section>
    <div class="kopfzeile"><h1>Rangliste</h1><div><button class="textknopf" onClick=${() => oeffne("einstellungen")}><${Icon} name="regler" size=${18} />Was ist wichtig?</button><button class="knopf" aria-label="Rangliste drucken" onClick=${() => gehe("/drucken")}><${Icon} name="drucken" /><span>Drucken</span></button></div></div>
    <div class="ueberblick">
      ${termin && html`<${Link} class="naechster" href=${`/w/${termin.w.id}#termine`}><${Icon} name="kalender" size=${24} /><span><b>${terminText(termin.t.beginn)} Uhr</b>${termin.w.titel}, ${termin.w.ort}</span><//>`}
      ${neue > 0 && html`<${Link} class="neue" href="/neu"><${Icon} name="funke" size=${24} /><span><b>${neue} neue ${neue === 1 ? "Wohnung" : "Wohnungen"} gefunden</b>Ansehen und auswählen</span><//>`}
    </div>
    <div class="filter">
      <div class="umschalter" role="group" aria-label="Reihenfolge"><button aria-pressed=${!eigen} onClick=${() => einstellung({ reihenfolge: "punkte" })}>Nach Punkten</button><button aria-pressed=${eigen} onClick=${() => einstellung({ reihenfolge: "eigen" })}>Eigene Reihenfolge</button></div>
      ${orte.length > 1 && html`<div class="umschalter" role="group" aria-label="Ort"><button aria-pressed=${!ort} onClick=${() => setOrt("")}>Alle ${reihe.length}</button>${orte.map((o) => html`<button key=${o} aria-pressed=${ort === o} onClick=${() => setOrt(o)}>${o} ${reihe.filter((w) => w.ort === o).length}</button>`)}</div>`}
    </div>
    ${eigen && html`<p class="hinweis">Tippe auf den Platz und wähle einen neuen, oder schiebe mit den Pfeilen. Das gilt für euch alle.</p>`}
    <${Pruefstand} reihe=${reihe} />
    <div class="karten">${sichtbar.map((w, i) => {
      const platz = eigen && { anzahl: reihe.length, erste: i === 0, letzte: i === sichtbar.length - 1, waehle: (n) => waehle(w, n), schiebe: (r) => setze(w, reihe.indexOf(sichtbar[i + r]) + 1) };
      return html`<${Karte} key=${w.id} w=${w} rang=${reihe.indexOf(w) + 1} platz=${platz} />`;
    })}</div>
    ${daten.teilbar && html`<${Teilen} />`}
  </section>`;
}

// Spalten der Vergleichstabelle: Anzeige, Sortierwert und welche Richtung besser ist.
const SPALTEN = [
  { key: "punkte", kopf: "Punkte", zeige: (w) => html`<b>${w.wertung.gesamt}</b>`, wert: (w) => w.wertung.gesamt, besser: "hoch" },
  { key: "warm", kopf: "Warmmiete", zeige: (w) => (w.warm ? html`<b>${euro(w.warm)}</b>${w.warmArt !== "inserat" && html`<small>${w.warmArt === "geschaetzt" ? "geschätzt" : "Heizung unklar"}</small>`}` : ""), wert: (w) => w.warm, besser: "tief" },
  { key: "flaeche", kopf: "Fläche", zeige: (w) => w.flaeche && `${komma(w.flaeche)} m²`, wert: (w) => w.flaeche },
  { key: "qm", kopf: "Preis pro m²", zeige: qmText, wert: qmPreis, besser: "tief" },
  { key: "zimmer", kopf: "Zimmer", zeige: (w) => w.zimmer && html`${komma(w.zimmer)}<small>${w.schlafzimmer === "keines" ? "kein eigenes Schlafzimmer" : ""}</small>`, wert: (w) => w.zimmer },
  { key: "stock", kopf: "Stock und Lift", zeige: stockLift, wert: (w) => w.stock },
  { key: "parken", kopf: "Parkplatz", zeige: (w) => wertText(FELD.parken, w.parken), wert: (w) => ({ inklusive: 3, mietbar: 2, oeffentlich: 1, keiner: 0 })[w.parken] },
  { key: "frei", kopf: "Balkon, Garten", zeige: (w) => (w.frei === "keiner" ? "keiner" : ohneUmbruch(w.freiInfo || wertText(FELD.frei, w.frei))), wert: (w) => ({ eigen: 2, gemeinsam: 1, keiner: 0 })[w.frei] },
  { key: "kueche", kopf: "Küche", zeige: (w) => wertText(FELD.kueche, w.kueche), wert: (w) => ({ ja: 2, teilweise: 1, nein: 0 })[w.kueche] },
  { key: "bad", kopf: "Dusche, Wanne", zeige: (w) => wertText(FELD.einstieg, w.einstieg), wert: (w) => ({ bodeneben: 3, stufe: 2, hoch: 1, wanne: 0 })[w.einstieg] },
  { key: "waesche", kopf: "Waschmaschine", zeige: (w) => wertText(FELD.waschmaschine, w.waschmaschine), wert: (w) => ({ ja: 2, haus: 1, nein: 0 })[w.waschmaschine] },
  { key: "sommer", kopf: "Im Sommer", zeige: (w) => sommer(w).stufe !== "offen" && html`${sommer(w).kurz}${w.dach === "ja" && html`<small>Dachgeschoss${w.klima === "ja" ? " mit Klimaanlage" : ""}</small>`}`, wert: (w) => sommer(w).wert, besser: "hoch" },
  { key: "winter", kopf: "Im Winter", zeige: (w) => winter(w).stufe !== "offen" && html`${winter(w).kurz}<small>${w.hwb >= 5 ? `HWB ${komma(w.hwb)}` : `Klasse ${w.energieklasse}`}</small>`, wert: (w) => winter(w).wert, besser: "hoch" },
  { key: "zentrum", kopf: "Ins Zentrum", zeige: (w) => typeof w.gehZentrum === "number" && `${w.gehZentrum} min`, wert: (w) => w.gehZentrum, besser: "tief" },
  { key: "einkauf", kopf: "Supermarkt", zeige: (w) => typeof w.gehEinkauf === "number" && `${w.gehEinkauf} min`, wert: (w) => w.gehEinkauf, besser: "tief" },
  { key: "eben", kopf: "Bergauf", zeige: (w) => typeof w.bergauf === "number" && `${w.bergauf} m`, wert: (w) => w.bergauf, besser: "tief" },
  { key: "arzt", kopf: "Hausarzt", zeige: (w) => typeof w.gehArzt === "number" && `${w.gehArzt} min`, wert: (w) => w.gehArzt, besser: "tief" },
  { key: "freiAb", kopf: "Frei ab", zeige: (w) => w.freiAb, wert: (w) => monateBis(w.freiAb) },
  { key: "befristung", kopf: "Befristung", zeige: (w) => w.befristung, wert: (w) => (/unbefristet/i.test(w.befristung || "") ? 99 : parseInt(w.befristung, 10) || undefined) },
  { key: "einmalig", kopf: "Einmalig", zeige: (w) => (w.einmalig ?? w.kaution) && euro(w.einmalig ?? w.kaution), wert: (w) => w.einmalig ?? w.kaution, besser: "tief" },
  { key: "sterne", kopf: "Sterne", zeige: (w) => sterneSchnitt(w) && `${komma(sterneSchnitt(w))} von 5`, wert: sterneSchnitt, besser: "hoch" },
  { key: "inserat", kopf: "Inserat", zeige: (w) => (w.url ? { online: "online", offline: "nicht mehr online" }[w.inserat] : "kein Link"), wert: (w) => ({ online: 1, offline: 0 })[w.inserat] },
  { key: "stand", kopf: "Stand", zeige: (w) => STATUS[w.status], wert: (w) => Object.keys(STATUS).indexOf(w.status) },
];

export function Tabelle({ reihe, fest = false }) {
  const [sort, setSort] = useState(null);
  const eigene = [...new Set(reihe.flatMap((w) => (w.extras || []).map((x) => x.name)))].map((name) => ({ key: `x:${name}`, kopf: name, zeige: (w) => w.extras?.find((x) => x.name === name)?.wert, wert: (w) => parseFloat(w.extras?.find((x) => x.name === name)?.wert) || undefined }));
  const spalten = [...SPALTEN, ...eigene];
  const beste = Object.fromEntries(spalten.filter((s) => s.besser).map((s) => {
    const werte = reihe.map(s.wert).filter((n) => typeof n === "number");
    return [s.key, werte.length > 1 ? Math[s.besser === "hoch" ? "max" : "min"](...werte) : null];
  }));
  const spalte = sort && spalten.find((s) => s.key === sort.key);
  const zeilen = spalte ? reihe.toSorted((a, b) => {
    const [x, y] = [spalte.wert(a), spalte.wert(b)];
    if (typeof x !== "number") return 1;
    if (typeof y !== "number") return -1;
    return sort.auf ? x - y : y - x;
  }) : reihe;
  const sortiere = (s) => setSort(sort?.key !== s.key ? { key: s.key, auf: s.besser !== "hoch" } : sort.auf === (s.besser !== "hoch") ? { key: s.key, auf: !sort.auf } : null);
  return html`<div class="tabelle" tabindex="0" role="region" aria-label="Vergleichstabelle, seitlich scrollbar"><table>
    <thead><tr><th scope="col">Wohnung</th>${spalten.map((s) => html`<th key=${s.key} scope="col" aria-sort=${sort?.key === s.key ? (sort.auf ? "ascending" : "descending") : "none"}>${fest ? s.kopf : html`<button onClick=${() => sortiere(s)}>${s.kopf}${sort?.key === s.key && html`<${Icon} name=${sort.auf ? "hoch" : "runter"} size=${14} />`}</button>`}</th>`)}</tr></thead>
    <tbody>${zeilen.map((w) => html`<tr key=${w.id}><th scope="row"><div><span class="rang">${reihe.indexOf(w) + 1}</span><span><${Link} href=${`/w/${w.id}`}>${w.titel}<//><small>${w.ort}</small></span></div></th>
      ${spalten.map((s) => { const best = beste[s.key] !== null && beste[s.key] !== undefined && s.wert(w) === beste[s.key]; return html`<td key=${s.key} class=${best ? "bester" : ""}>${s.zeige(w) || html`<span class="offen">offen</span>`}${best && html`<span class="versteckt"> (bester Wert)</span>`}</td>`; })}</tr>`)}</tbody>
  </table></div>`;
}

export function Vergleich({ reihe }) {
  const [alle, setAlle] = useState(false);
  return html`<section class="weit">
    <div class="kopfzeile"><h1>Vergleich</h1>${reihe.length > 10 && html`<div class="umschalter" role="group" aria-label="Umfang"><button aria-pressed=${!alle} onClick=${() => setAlle(false)}>Top 10</button><button aria-pressed=${alle} onClick=${() => setAlle(true)}>Alle ${reihe.length}</button></div>`}</div>
    <p class="hinweis">Grün ist jeweils der beste Wert. Zum Sortieren auf eine Überschrift tippen, für mehr Spalten seitlich schieben.</p>
    ${reihe.length ? html`<${Tabelle} reihe=${alle ? reihe : reihe.slice(0, 10)} />` : html`<p>Sobald Wohnungen in der Rangliste stehen, kannst du sie hier vergleichen.</p>`}
  </section>`;
}

export function Neu() {
  const { daten, gehe, melde, rufe, uebernimm, aendern } = useApp();
  const liste = daten.wohnungen.filter((w) => w.liste === "neu").map((w) => ({ ...w, wertung: punkte(w, daten.einstellungen) }));
  const tage = Object.entries(Object.groupBy(liste, (w) => new Date(w.gefunden).toDateString()));
  async function nimm(w) {
    try {
      uebernimm(await rufe("POST", `/api/wohnungen/${w.id}/uebernehmen`, {}));
      melde(`„${w.titel}“ steht jetzt in der Rangliste. Grundriss, Vor- und Nachteile werden ergänzt.`, () => gehe(`/w/${w.id}`), "Ansehen");
    } catch (f) { melde(f.message); }
  }
  async function verwirf(w) {
    try {
      await aendern(w, { status: "keinInteresse" });
      melde(`„${w.titel}“ ist jetzt im Archiv.`, () => aendern(w, { status: "offen", liste: "neu" }));
    } catch (f) { melde(f.message); }
  }
  return html`<section>
    <div class="kopfzeile"><h1>Neu gefunden</h1><${Link} class="knopf" href="/archiv"><${Icon} name="archiv" />Archiv<//></div>
    <p class="hinweis">Hier landen jeden Morgen die neuen Wohnungen aus der täglichen Suche. Was euch gefällt, kommt mit einem Tipp in die Rangliste.</p>
    ${!liste.length && html`<p class="ruhig">Gerade gibt es nichts Neues. Die nächste Suche läuft morgen früh.</p>`}
    ${tage.map(([tag, wohnungen]) => html`<div key=${tag}><h2 class="tag">${tagText(wohnungen[0].gefunden)}<small>${wohnungen.length} ${wohnungen.length === 1 ? "Wohnung" : "Wohnungen"}</small></h2>
      <div class="karten">${wohnungen.sort((a, b) => b.wertung.gesamt - a.wertung.gesamt).map((w) => html`<article key=${w.id} class="karte fund">
        <${Bildpaar} w=${w} />
        <div class="karte-text"><h2><${Link} href=${`/w/${w.id}`}>${w.titel}<//></h2>
          <p class="ort">${[w.ort, w.stadtteil].filter(Boolean).join(", ")}${zentrumText(w) && html`<span> ${zentrumText(w)}</span>`}</p>
          <ul class="eckdaten">${eckdaten(w).map((t) => html`<li key=${t}>${t}</li>`)}</ul>
          <${KlimaKurz} w=${w} />
          <${Warnungen} w=${w} />
          ${w.hinweis && html`<p>${w.hinweis}</p>`}</div>
        <div class="karte-zahlen"><${Preis} w=${w} /><${Punkte} wertung=${w.wertung} /></div>
        <footer><button class="knopf haupt" onClick=${() => nimm(w)}><${Icon} name="plus" />In die Rangliste</button><button class="knopf" onClick=${() => verwirf(w)}>Nicht interessant</button>${w.url && html`<a href=${w.url} target="_blank" rel="noopener">Inserat<${Icon} name="extern" size=${16} /></a>`}<${KartenKnopf} w=${w} /></footer>
      </article>`)}</div></div>`)}
  </section>`;
}

export function Termine() {
  const { daten } = useApp();
  const alle = daten.wohnungen.filter((w) => w.liste !== "papierkorb").flatMap((w) => w.termine.map((t) => ({ t, w }))).sort((a, b) => a.t.beginn.localeCompare(b.t.beginn));
  const kommend = alle.filter(({ t }) => !t.erledigt && new Date(t.beginn) > Date.now() - 2 * 36e5);
  const vorbei = alle.filter((x) => !kommend.includes(x)).reverse();
  return html`<section>
    <div class="kopfzeile"><h1>Termine</h1></div>
    ${!kommend.length && html`<p class="ruhig">Noch kein Termin geplant. Öffne eine Wohnung und trage unter „Termine“ die Besichtigung ein.</p>`}
    ${kommend.map(({ t, w }) => html`<article key=${t.id} class="termin-karte"><${Termin} t=${t} mitWohnung=${w} />
      <div class="termin-info">
        <p>${(w.adresse || w.lat) && html`<a href=${kartenLink(w)} target="_blank" rel="noopener"><${Icon} name="ort" size=${18} />${[w.adresse, w.ort].filter(Boolean).join(", ")}</a>`}${w.telefon && html`<a href=${`tel:${w.telefon.replace(/[^\d+]/g, "")}`}><${Icon} name="telefon" size=${18} />${w.telefon}</a>`}</p>
        ${(w.fragen || []).some((f) => !f.erledigt) && html`<h3>Dort fragen</h3><ul class="fragen-kurz">${w.fragen.filter((f) => !f.erledigt).map((f) => html`<li key=${f.text}>${f.text}</li>`)}</ul>`}
        ${t.art === "besichtigung" && html`<h3>Dort anschauen</h3><ul class="fragen-kurz">${VOR_ORT.map((x) => html`<li key=${x}>${x}</li>`)}</ul><${Link} class="knopf" href=${`/drucken?nur=${w.id}`}><${Icon} name="drucken" size=${18} />Merkzettel drucken<//>`}
      </div></article>`)}
    ${vorbei.length > 0 && html`<h2 class="tag">Vorbei</h2>${vorbei.map(({ t, w }) => html`<article key=${t.id} class="termin-karte"><${Termin} t=${t} mitWohnung=${w} /></article>`)}`}
  </section>`;
}

export function Archiv() {
  const { aendern, daten, melde } = useApp();
  const gruppen = [["archiv", "Archiv"], ["papierkorb", "Gelöscht"]];
  return html`<section><div class="kopfzeile"><h1>Archiv</h1></div><p class="hinweis">Nichts geht verloren: Jede Wohnung lässt sich zurückholen.</p>
    ${gruppen.map(([liste, titel]) => { const reihe = daten.wohnungen.filter((w) => w.liste === liste); return html`<div key=${liste}><h2 class="tag">${titel}<small>${reihe.length}</small></h2>${reihe.length ? html`<ul class="archiv">${reihe.map((w) => html`<li key=${w.id}><span><${Link} href=${`/w/${w.id}`}>${w.titel}<//><small>${[w.ort, w.warm && euro(w.warm), STATUS[w.status]].filter(Boolean).join(", ")}</small></span><button class="knopf klein" onClick=${() => aendern(w, { liste: "auswahl" }).then(() => melde(`„${w.titel}“ ist wieder in der Rangliste.`), (f) => melde(f.message))}><${Icon} name="zurueck" size=${17} />Zurückholen</button></li>`)}</ul>` : html`<p class="ruhig">Leer.</p>`}</div>`; })}
  </section>`;
}

export function NeuDialog({ zu }) {
  const { gehe, neuLaden, rufe } = useApp();
  const [vonHand, setVonHand] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState("");
  async function senden(e) {
    e.preventDefault();
    setLaeuft(true);
    setFehler("");
    try {
      const { ergebnis } = await rufe("POST", "/api/wohnungen", Object.fromEntries(new FormData(e.target)));
      await neuLaden();
      zu();
      gehe(ergebnis.length === 1 ? `/w/${ergebnis[0].id}` : "/");
    } catch (f) { setFehler(f.message); setLaeuft(false); }
  }
  return html`<${Dialog} titel="Wohnung hinzufügen" zu=${zu}><form class="formular" onSubmit=${senden}>
    ${vonHand ? html`
      <label>Name oder Adresse<input name="titel" required maxlength="120" placeholder="z. B. Hauptplatz 5" /></label>
      <label>Ort<input name="ort" maxlength="60" placeholder="z. B. Bad Hall" /></label>
      <div class="zwei"><label>Warmmiete in €<input name="warm" inputmode="decimal" /></label><label>Fläche in m²<input name="flaeche" inputmode="decimal" /></label></div>`
    : html`<label>Link zum Inserat<textarea name="links" rows="4" required placeholder="https://www.willhaben.at/…" ref=${(el) => el?.focus()} /></label>
      <p class="hinweis">Der geteilte Text darf dabeibleiben, auch mehrere Links auf einmal gehen. Fotos, Eckdaten, Grundriss, Wege sowie Vor- und Nachteile werden automatisch ergänzt.</p>`}
    ${fehler && html`<p class="fehler" role="alert">${fehler}</p>`}
    <div class="knoepfe"><button class="knopf haupt" disabled=${laeuft}>${laeuft ? "Wird geladen …" : "Hinzufügen"}</button><button type="button" class="textknopf" onClick=${() => { setVonHand(!vonHand); setFehler(""); }}>${vonHand ? "Lieber einen Link einfügen" : "Ohne Link eintragen"}</button></div>
  </form><//>`;
}

const STUFEN = ["egal", "wenig wichtig", "etwas wichtig", "wichtig", "sehr wichtig", "entscheidend"];
export function EinstellungenDialog({ zu }) {
  const { daten, einstellung, melde } = useApp();
  const e = daten.einstellungen;
  const [gewichte, setGewichte] = useState(e.gewichte);
  async function senden(ereignis) {
    ereignis.preventDefault();
    const f = new FormData(ereignis.target);
    try {
      await einstellung({ gewichte, titel: f.get("titel"), ideal: f.get("ideal"), maximal: f.get("maximal"), flaecheMax: f.get("flaecheMax"), personen: String(f.get("personen")).split(",").map((n) => n.trim()).filter(Boolean) });
      zu();
      melde("Gespeichert. Die Rangliste ist neu berechnet.");
    } catch (problem) { melde(problem.message); }
  }
  return html`<${Dialog} titel="Was ist wichtig?" zu=${zu} breit><form class="formular" onSubmit=${senden}>
    <p class="hinweis">Je wichtiger ein Punkt, desto stärker zählt er in der Rangliste.</p>
    <div class="gewichte">${KRITERIEN.map((k) => html`<label key=${k.key}><span>${k.label}<b>${STUFEN[gewichte[k.key]]}</b></span><input type="range" min="0" max="5" step="1" value=${gewichte[k.key]} onInput=${(x) => setGewichte({ ...gewichte, [k.key]: Number(x.target.value) })} /></label>`)}</div>
    <div class="drei"><label>Gute Warmmiete bis €<input name="ideal" inputmode="decimal" defaultValue=${e.ideal} /></label><label>Höchstens €<input name="maximal" inputmode="decimal" defaultValue=${e.maximal} /></label><label>Höchstens m²<input name="flaecheMax" inputmode="decimal" defaultValue=${e.flaecheMax} /></label></div>
    <div class="zwei"><label>Name der Seite<input name="titel" maxlength="60" defaultValue=${e.titel} /></label><label>Wer bewertet mit? (mit Beistrich trennen)<input name="personen" defaultValue=${e.personen.join(", ")} /></label></div>
    <div class="knoepfe"><button class="knopf haupt">Speichern</button></div>
  </form><//>`;
}
