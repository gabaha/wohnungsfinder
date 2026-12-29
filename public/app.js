import { Archiv, EinstellungenDialog, Neu, NeuDialog, Rangliste, Termine, Vergleich } from "./ansichten.js";
import { Icon, Kontext, Link, wirdAufbereitet } from "./bausteine.js";
import { Detail, Drucken } from "./detail.js";
import { rangliste } from "./gemeinsam.js";
import { html, render, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "./vendor/preact-htm.js";

async function rufe(methode, weg, daten) {
  let antwort;
  try {
    antwort = await fetch(weg, { method: methode, headers: { "Content-Type": "application/json" }, body: methode === "GET" ? undefined : JSON.stringify(daten ?? {}) });
  } catch {
    throw new Error("Keine Verbindung. Bitte Internet prüfen und noch einmal versuchen.");
  }
  if (antwort.status === 401) location.reload();
  const inhalt = await antwort.json().catch(() => ({}));
  if (!antwort.ok) throw Object.assign(new Error(inhalt.fehler || "Das hat gerade nicht geklappt."), { status: antwort.status });
  return inhalt;
}

// Angehakte Orte merkt sich jedes Gerät für sich.
function gemerkteOrte() {
  try {
    const orte = JSON.parse(localStorage.getItem("orte"));
    return Array.isArray(orte) ? orte.filter((o) => typeof o === "string") : [];
  } catch { return []; }
}

const SEITEN = [["/", "Rangliste", "liste"], ["/vergleich", "Vergleich", "tabelle"], ["/neu", "Neu", "funke"], ["/termine", "Termine", "kalender"]];
const rollhoehen = new Map();

function App() {
  const [daten, setDaten] = useState(null);
  const [fehler, setFehler] = useState("");
  const [ort, setOrt] = useState(() => location.pathname + location.search);
  const [dialog, setDialog] = useState("");
  const [meldung, setMeldung] = useState(null);
  const [person, setPersonWert] = useState(() => localStorage.getItem("person") || "");
  const [haken, setHakenWert] = useState(gemerkteOrte);
  const [teileOffen, setTeileOffen] = useState(false);
  const uhr = useRef();
  const rolle = useRef(null);
  const aktuell = useRef(null);
  aktuell.current = daten;
  const kette = useRef(Promise.resolve());
  const ungespeichert = useRef(0);

  const neuLaden = useCallback(async () => {
    try {
      const neu = await rufe("GET", "/api/alles");
      if (ungespeichert.current) return;
      // Nur bei echten Änderungen neu zeichnen, damit niemand beim Tippen gestört wird.
      if (JSON.stringify(neu) !== JSON.stringify(aktuell.current)) setDaten(neu);
      setFehler("");
    } catch (f) { if (!aktuell.current) setFehler(f.message); }
  }, []);
  const uebernimm = useCallback(({ wohnung }) => {
    if (wohnung) setDaten((d) => ({ ...d, wohnungen: d.wohnungen.some((w) => w.id === wohnung.id) ? d.wohnungen.map((w) => (w.id === wohnung.id ? wohnung : w)) : [wohnung, ...d.wohnungen] }));
    return wohnung;
  }, []);
  const melde = useCallback((text, aktion = null, knopf = "Rückgängig") => {
    clearTimeout(uhr.current);
    setMeldung({ text, aktion, knopf });
    uhr.current = setTimeout(() => setMeldung(null), aktion ? 9000 : 5000);
  }, []);
  const aendern = useCallback(async (w, werte) => {
    const vorher = Object.fromEntries(Object.keys(werte).filter((k) => !["liste", "status"].includes(k)).map((k) => [k, w[k] ?? null]));
    try {
      return uebernimm(await rufe("PATCH", `/api/wohnungen/${w.id}`, { werte, vorher }));
    } catch (f) {
      if (f.status === 409) await neuLaden();
      throw f;
    }
  }, []);
  // Rückgängig muss vom jetzigen Stand ausgehen, nicht von dem beim Löschen.
  const zuruecknehmen = useCallback((id, werte) => aendern(aktuell.current.wohnungen.find((w) => w.id === id), werte), []);
  const einstellung = useCallback(async (werte) => {
    const { einstellungen } = await rufe("PATCH", "/api/einstellungen", werte);
    setDaten((d) => ({ ...d, einstellungen }));
  }, []);
  // Erst hier umsortieren, dann speichern: So reagiert die Liste sofort, auch wenn jemand schnell hintereinander tippt.
  const ordne = useCallback(async (ids) => {
    const platz = new Map(ids.map((id, i) => [id, i + 1]));
    setDaten((d) => ({ ...d, einstellungen: { ...d.einstellungen, reihenfolge: "eigen" }, wohnungen: d.wohnungen.map((w) => (platz.has(w.id) ? { ...w, position: platz.get(w.id) } : w)) }));
    ungespeichert.current += 1;
    const speichern = kette.current.then(() => rufe("POST", "/api/reihenfolge", { ids }));
    kette.current = speichern.catch(() => {});
    try { await speichern; } finally { ungespeichert.current -= 1; if (!ungespeichert.current) await neuLaden(); }
  }, []);
  const gehe = useCallback((ziel) => {
    rollhoehen.set(location.pathname, scrollY);
    history.pushState({ innen: true }, "", ziel);
    rolle.current = ziel.includes("#") ? ziel.split("#")[1] : 0;
    setOrt(location.pathname + location.search);
  }, []);
  const setHaken = useCallback((orte) => { localStorage.setItem("orte", JSON.stringify(orte)); setHakenWert(orte); }, []);
  const setPerson = useCallback((name) => { localStorage.setItem("person", name); setPersonWert(name); }, []);

  useEffect(() => {
    neuLaden();
    const zurueck = () => { rolle.current = rollhoehen.get(location.pathname) ?? 0; setOrt(location.pathname + location.search); };
    const sichtbar = () => { if (!document.hidden) neuLaden(); };
    history.scrollRestoration = "manual";
    // Schon angemeldet: den Schlüssel aus dem geteilten Link nicht in der Adresszeile stehen lassen.
    const ohneSchluessel = () => { if (location.pathname === "/" && location.hash) history.replaceState(history.state, "", "/" + location.search); };
    ohneSchluessel();
    addEventListener("hashchange", ohneSchluessel);
    if (location.hash) rolle.current = location.hash.slice(1);
    addEventListener("popstate", zurueck);
    document.addEventListener("visibilitychange", sichtbar);
    return () => { removeEventListener("popstate", zurueck); removeEventListener("hashchange", ohneSchluessel); document.removeEventListener("visibilitychange", sichtbar); };
  }, []);

  const arbeitet = Boolean(daten?.wohnungen.some(wirdAufbereitet) || daten?.auftraege.some((a) => ["offen", "in_arbeit"].includes(a.status)));
  useEffect(() => {
    const takt = setInterval(() => { if (!document.hidden) neuLaden(); }, arbeitet ? 6000 : 60000);
    return () => clearInterval(takt);
  }, [arbeitet]);

  useLayoutEffect(() => {
    if (rolle.current === null || !daten) return;
    if (typeof rolle.current === "string") document.getElementById(rolle.current)?.scrollIntoView();
    else scrollTo(0, rolle.current);
    rolle.current = null;
  }, [ort, Boolean(daten)]);

  const reihe = useMemo(() => (daten ? rangliste(daten.wohnungen, daten.einstellungen) : []), [daten]);
  const [pfad] = ort.split("?");
  const id = pfad.startsWith("/w/") ? pfad.slice(3) : "";
  const wohnung = id && (reihe.find((w) => w.id === id) || daten?.wohnungen.find((w) => w.id === id));
  useEffect(() => { if (daten) document.title = [wohnung?.titel || SEITEN.find(([p]) => p === pfad)?.[1], daten.einstellungen.titel].filter(Boolean).join(" | "); }, [daten, ort]);

  if (!daten) return html`<p class="laden">${fehler || "Wohnungen werden geladen …"}</p>`;
  const neue = daten.wohnungen.filter((w) => w.liste === "neu").length;
  let inhalt;
  if (id) inhalt = wohnung ? html`<${Detail} key=${id} w=${wohnung} rang=${wohnung.rang} />` : html`<section class="leer-seite"><h1>Nicht gefunden</h1><p>Diese Wohnung gibt es nicht mehr.</p><${Link} class="knopf haupt" href="/">Zur Rangliste<//></section>`;
  else if (pfad === "/vergleich") inhalt = html`<${Vergleich} reihe=${reihe} />`;
  else if (pfad === "/neu") inhalt = html`<${Neu} />`;
  else if (pfad === "/termine") inhalt = html`<${Termine} />`;
  else if (pfad === "/archiv") inhalt = html`<${Archiv} />`;
  else if (pfad === "/drucken") inhalt = html`<${Drucken} reihe=${reihe} nur=${new URLSearchParams(ort.split("?")[1]).get("nur")} />`;
  else inhalt = html`<${Rangliste} reihe=${reihe} />`;

  return html`<${Kontext.Provider} value=${{ aendern, daten, einstellung, gehe, haken, melde, neuLaden, oeffne: setDialog, ordne, person, rufe, setHaken, setPerson, setTeileOffen, teileOffen, uebernimm, zuruecknehmen }}>
    <header class="leiste"><div>
      <${Link} class="marke" href="/">${daten.einstellungen.titel}<//>
      <nav aria-label="Seiten">${SEITEN.map(([ziel, text, icon]) => html`<${Link} key=${ziel} href=${ziel} aria-current=${pfad === ziel ? "page" : null}><${Icon} name=${icon} size=${22} /><span>${text}</span>${ziel === "/neu" && neue > 0 && html`<b class="zahl">${neue}<span class="versteckt"> neue</span></b>`}<//>`)}</nav>
      <div class="leiste-rechts"><button class="nur-icon thema" aria-label="Zwischen hell und dunkel wechseln" title="Hell oder dunkel" onClick=${() => globalThis.wechsleThema()}><${Icon} name="mond" size=${21} /><${Icon} name="sonne" size=${21} /></button><button class="knopf haupt" aria-label="Wohnung hinzufügen" onClick=${() => setDialog("neu")}><${Icon} name="plus" /><span>Wohnung hinzufügen</span></button></div>
    </div></header>
    <main>${inhalt}</main>
    ${dialog === "neu" && html`<${NeuDialog} zu=${() => setDialog("")} />`}
    ${dialog === "einstellungen" && html`<${EinstellungenDialog} zu=${() => setDialog("")} />`}
    ${meldung && html`<div class="meldung" role="status"><span>${meldung.text}</span>${meldung.aktion && html`<button onClick=${() => { setMeldung(null); Promise.resolve(meldung.aktion()).catch((f) => melde(f.message)); }}>${meldung.knopf}</button>`}<button class="nur-icon klein" aria-label="Schließen" onClick=${() => setMeldung(null)}><${Icon} name="x" size=${18} /></button></div>`}
  <//>`;
}

render(html`<${App} />`, document.getElementById("app"));
