import { FELD, STUFEN_WORT, TERMIN_ARTEN, anOrten, dachText, hake, hakenText, ortsListe, stockText, umbruch, warnungen, wertText } from "./gemeinsam.js";
import { createContext, html, useContext, useEffect, useRef, useState } from "./vendor/preact-htm.js";

export const Kontext = createContext(null);
export const useApp = () => useContext(Kontext);

const PFADE = {
  plus: "M12 5v14M5 12h14", minus: "M5 12h14", check: "M5 12.5l4.5 4.5L19 7.5", x: "M6 6l12 12M18 6L6 18",
  hoch: "M12 19V5M6 11l6-6 6 6", runter: "M12 5v14M6 13l6 6 6-6", links: "M15 5l-7 7 7 7", rechts: "M9 5l7 7-7 7",
  kalender: "M4 6.5h16V20H4zM4 10.5h16M8 3.5v5M16 3.5v5",
  telefon: "M6.5 3.5h3L11 8 9 9.5a12 12 0 0 0 5.5 5.5l1.5-2 4.5 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z",
  mail: "M3.5 6h17v12.5h-17zM4 6.5l8 6.5 8-6.5",
  ort: "M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2z",
  extern: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6", weg: "M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5",
  stift: "M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5l3.5 3.5",
  stern: "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z",
  bild: "M3.5 5h17v14h-17zM3.5 16l5-5 4 4 3-3 5 5M15 9h.01", plan: "M4 4h16v16H4zM4 12h6M14 12h6M14 4v8M10 12v3M10 18v2",
  drucken: "M7 8V3.5h10V8M7 17H4V8h16v9h-3M7 13.5h10v7H7z", regler: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5",
  funke: "M11 3l1.9 5.6L18.5 10.5l-5.6 1.9L11 18l-1.9-5.6L3.5 10.5l5.6-1.9zM18.5 16v5M16 18.5h5",
  laden: "M12 16V4M7 9l5-5 5 5M4 16v4h16v-4", archiv: "M3.5 4.5h17V9h-17zM5 9v11h14V9M10 13h4", zurueck: "M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  sonne: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4",
  schnee: "M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5",
  wind: "M3 8.5h10.5a2.7 2.7 0 1 0-2.5-3.7M3 12.5h15a2.9 2.9 0 1 1-2.7 3.9M3 16.5h7a2.2 2.2 0 1 1-2 3",
  flamme: "M12 3c.6 3.4 5.5 5.6 5.5 10.6a5.5 5.5 0 0 1-11 0c0-2 1-3.4 2.2-4.6.3 1.6 1 2.4 1.9 2.8C10.4 8.5 10.6 5.5 12 3z",
  dach: "M2.5 12.5L12 4l9.5 8.5M6 10.5V20h12v-9.5", mond: "M20 14.2A8.2 8.2 0 1 1 9.8 4a6.6 6.6 0 0 0 10.2 10.2z",
  liste: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01", tabelle: "M4 5h16v14H4zM4 10h16M4 14.5h16M10 5v14", warnung: "M12 4l9 16H3zM12 10v4.5M12 17.3h.01",
};

export function Icon({ name, size = 20, voll = false }) {
  return html`<svg aria-hidden="true" class="icon" width=${size} height=${size} viewBox="0 0 24 24" fill=${voll ? "currentColor" : "none"} stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d=${PFADE[name]} /></svg>`;
}

const tagLang = new Intl.DateTimeFormat("de-AT", { weekday: "long", day: "numeric", month: "long" });
const tagKurz = new Intl.DateTimeFormat("de-AT", { weekday: "short", day: "numeric", month: "short" });
const uhr = new Intl.DateTimeFormat("de-AT", { hour: "2-digit", minute: "2-digit" });
const stempel = new Intl.DateTimeFormat("de-AT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const zeitText = (iso) => stempel.format(new Date(iso));
export const terminText = (beginn, kurz = false) => `${(kurz ? tagKurz : tagLang).format(new Date(beginn))}, ${uhr.format(new Date(beginn))}`;
export function tagText(iso) {
  const tag = new Date(iso).toDateString();
  if (tag === new Date().toDateString()) return "Heute";
  if (tag === new Date(Date.now() - 864e5).toDateString()) return "Gestern";
  return tagLang.format(new Date(iso));
}
// "heute um 05:45 Uhr" oder "am Mo., 28. Dez. um 05:45 Uhr"
export function wannText(iso) {
  const tag = tagText(iso);
  return `${["Heute", "Gestern"].includes(tag) ? tag.toLowerCase() : `am ${tagKurz.format(new Date(iso))}`} um ${uhr.format(new Date(iso))} Uhr`;
}
export const naechsterTermin = (w) => w.termine.find((t) => !t.erledigt && new Date(t.beginn) > Date.now() - 2 * 36e5);
export const fotos = (w) => w.bilder.filter((b) => b.art === "foto");
export const plaene = (w) => w.bilder.filter((b) => b.art === "plan");
// Gezeichnete Skizzen lassen sich im dunklen Design umfärben, fotografierte Pläne nicht.
export const planArt = (b) => (b.typ === "image/svg+xml" ? "plan skizze" : "plan");
export const wirdAufbereitet = (w) => w.auftraege.some((a) => a.status === "offen" || a.status === "in_arbeit");

export function Link({ href, children, ...rest }) {
  const { gehe } = useApp();
  return html`<a href=${href} onClick=${(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); gehe(href); }} ...${rest}>${children}</a>`;
}

// Der Dialog selbst bekommt den Fokus, sonst zeichnet Safari beim Öffnen einen Rahmen um das X.
export function zeige(dialog) {
  dialog.tabIndex = -1;
  dialog.showModal();
  if (!dialog.querySelector("[autofocus]")) dialog.focus();
}

// Natives <dialog>: Esc, Fokus und Hintergrund kommen vom Browser.
export function Dialog({ titel, zu, breit = false, children }) {
  const ref = useRef();
  useEffect(() => { zeige(ref.current); }, []);
  return html`<dialog class=${breit ? "breit" : ""} ref=${ref} aria-label=${titel} onCancel=${(e) => { e.preventDefault(); zu(); }} onMouseDown=${(e) => { if (e.target === ref.current) zu(); }}>
    <div class="dialog-innen"><header><h2>${titel}</h2><button class="nur-icon" aria-label="Schließen" onClick=${zu}><${Icon} name="x" /></button></header>${children}</div>
  </dialog>`;
}

const STOCKWERKE = [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8];

// Ein Wert, der sich durch Antippen ändern lässt.
export function Wert({ w, name, leer = "eintragen", gross = false }) {
  const { aendern } = useApp();
  const feld = FELD[name] || { key: name, label: { titel: "Name", kurz: "Fazit", url: "Link zum Inserat" }[name] || name, art: "text", lang: name === "kurz" };
  const [offen, setOffen] = useState(false);
  const [fehler, setFehler] = useState("");
  const eingabe = useRef();
  const abbruch = useRef(false);
  const wert = w[name];
  useEffect(() => { if (offen) { eingabe.current?.focus(); eingabe.current?.select?.(); } }, [offen]);

  async function speichern(neu) {
    if (abbruch.current) { abbruch.current = false; return; }
    const alt = wert === undefined ? "" : feld.art === "zahl" && name !== "stock" ? String(wert).replace(".", ",") : String(wert);
    if (String(neu).trim() === alt) { setOffen(false); setFehler(""); return; }
    try {
      await aendern(w, { [name]: name === "stock" && neu !== "" ? Number(neu) : neu });
      setOffen(false);
      setFehler("");
    } catch (f) { setFehler(f.message); }
  }

  if (!offen) {
    const anzeige = FELD[name] ? wertText(feld, wert) : gross ? umbruch(wert) : wert;
    return html`<button type="button" class=${`wert ${anzeige ? "" : "leer"} ${gross ? "gross" : ""}`} aria-label=${`${feld.label}: ${gross ? wert : anzeige || "noch offen"}, ändern`} onClick=${() => setOffen(true)}><span>${anzeige || leer}</span><${Icon} name="stift" size=${15} /></button>`;
  }
  const tasten = (e) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); abbruch.current = true; setOffen(false); setFehler(""); }
    if (e.key === "Enter" && !(feld.lang && e.shiftKey)) { e.preventDefault(); e.target.blur(); }
  };
  const gemeinsam = { ref: eingabe, "aria-label": feld.label, onKeyDown: tasten };
  let feldEingabe;
  if (name === "stock") feldEingabe = html`<select ...${gemeinsam} onChange=${(e) => speichern(e.target.value)} onBlur=${() => setOffen(false)}><option value="">noch offen</option>${STOCKWERKE.map((n) => html`<option value=${n} selected=${n === wert}>${stockText(n)}</option>`)}</select>`;
  else if (feld.art === "auswahl") feldEingabe = html`<select ...${gemeinsam} onChange=${(e) => speichern(e.target.value)} onBlur=${() => setOffen(false)}><option value="">noch offen</option>${Object.entries(feld.optionen).map(([k, t]) => html`<option value=${k} selected=${k === wert}>${t}</option>`)}</select>`;
  else if (feld.lang) feldEingabe = html`<textarea ...${gemeinsam} rows="4" defaultValue=${wert || ""} onBlur=${(e) => speichern(e.target.value)} />`;
  else feldEingabe = html`<input ...${gemeinsam} type="text" inputmode=${feld.art === "zahl" ? "decimal" : "text"} placeholder=${feld.hilfe || ""} defaultValue=${feld.art === "zahl" && wert !== undefined ? String(wert).replace(".", ",") : wert || ""} onBlur=${(e) => speichern(e.target.value)} />`;
  return html`<span class="wert-eingabe">${feldEingabe}${fehler && html`<em role="alert">${fehler}</em>`}</span>`;
}

// Orte zum Anhaken. Die Auswahl gilt in allen Listen und bleibt auf diesem Gerät.
export function Orte({ liste }) {
  const { haken, setHaken, setTeileOffen, teileOffen } = useApp();
  const orte = ortsListe(liste, haken);
  const mitTeilen = orte.filter((o) => o.teile.length);
  if (orte.length < 2 && !mitTeilen.length && !haken.length) return null;
  const anzahl = anOrten(liste, haken).length;
  const feld = (o) => html`<label key=${o.key}><input type="checkbox" checked=${o.an} onChange=${() => setHaken(hake(haken, o.key))} /><span>${o.name}</span><small>${o.anzahl}</small></label>`;
  return html`<div class="orte nicht-drucken" role="group" aria-label="Orte zum Anhaken">
    <div>${orte.map(feld)}${!teileOffen && mitTeilen.flatMap((o) => o.teile.filter((t) => t.an)).map(feld)}${mitTeilen.length > 0 && html`<button type="button" class="textknopf auf" aria-expanded=${teileOffen} onClick=${() => setTeileOffen(!teileOffen)}>Stadtteile<${Icon} name="rechts" size=${16} /></button>`}</div>
    ${teileOffen && mitTeilen.map((o) => html`<div key=${o.key} role="group" aria-label=${`Stadtteile von ${o.name}`}><b>${o.name}:</b>${o.teile.map(feld)}</div>`)}
    ${haken.length > 0 && anzahl < liste.length && html`<p role="status"><span>${anzahl ? html`<b>${anzahl} von ${liste.length} Wohnungen</b>, nur ${hakenText(haken)}` : `Hier gibt es gerade keine Wohnung in ${hakenText(haken)}`}</span><button type="button" class="textknopf" onClick=${() => setHaken([])}>Alle Orte zeigen</button></p>`}
  </div>`;
}

// Dachgeschoss zuerst und eigens markiert, dann die übrigen Warnungen.
export function Warnungen({ w }) {
  const dach = dachText(w);
  const andere = warnungen(w, useApp().daten.einstellungen).filter((t) => t !== dach);
  if (!dach && !andere.length) return null;
  return html`<ul class="warnungen">${dach && html`<li class=${w.klima === "ja" ? "dach kuehl" : "dach"}><${Icon} name="dach" size=${18} />${dach}</li>`}${andere.map((t) => html`<li key=${t}><${Icon} name="warnung" size=${16} />${t}</li>`)}</ul>`;
}

// Zeilen mit Urteil in Worten und Begründung. Antippen öffnet die Angaben dahinter.
export function Pruefliste({ w, zeilen }) {
  const [offen, setOffen] = useState("");
  return html`<ul class="pruefliste">${zeilen.map((z) => html`<li key=${z.key} class=${`stufe-${z.stufe}`}>
    <button type="button" aria-expanded=${offen === z.key} onClick=${() => setOffen(offen === z.key ? "" : z.key)}><b>${z.icon && html`<${Icon} name=${z.icon} size=${22} />`}${z.titel}</b><em>${z.kurz || STUFEN_WORT[z.stufe]}</em><${Icon} name="rechts" size=${16} /><span>${z.text}</span></button>
    ${offen === z.key && html`<dl>${z.felder.map((k) => html`<div key=${k}><dt>${FELD[k].label}</dt><dd><${Wert} w=${w} name=${k} /></dd></div>`)}</dl>`}</li>`)}</ul>`;
}

// Vorteile und Nachteile: Zeile antippen zum Ändern, leeren zum Löschen.
export function Textliste({ w, name, neu, zeichen }) {
  const { aendern, melde, zuruecknehmen } = useApp();
  const liste = w[name] || [];
  const [aktiv, setAktiv] = useState(-1);
  const [entwurf, setEntwurf] = useState("");
  const setze = (naechste) => aendern(w, { [name]: naechste }).catch((f) => melde(f.message));
  function fertig(i, text) {
    setAktiv(-1);
    const sauber = text.trim();
    if (sauber !== liste[i]) setze(sauber ? liste.with(i, sauber) : liste.toSpliced(i, 1));
  }
  async function dazu(e) {
    e.preventDefault();
    if (!entwurf.trim()) return;
    await setze([...liste, entwurf.trim()]);
    setEntwurf("");
  }
  return html`<ul class=${`punkte-liste ${name}`}>
    ${liste.map((text, i) => html`<li key=${text}><${Icon} name=${zeichen} size=${18} />
      ${aktiv === i
        ? html`<textarea autofocus rows="2" aria-label="Text ändern" ref=${(el) => el?.focus()} defaultValue=${text} onBlur=${(e) => fertig(i, e.target.value)} onKeyDown=${(e) => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); e.target.value = text; e.target.blur(); } }} />`
        : html`<button type="button" class="zeile" onClick=${() => setAktiv(i)}>${text}</button><button type="button" class="nur-icon klein" aria-label=${`„${text}“ löschen`} onClick=${() => { setze(liste.toSpliced(i, 1)); melde("Gelöscht.", () => zuruecknehmen(w.id, { [name]: liste })); }}><${Icon} name="x" size=${16} /></button>`}
    </li>`)}
    <li class="dazu"><form onSubmit=${dazu}><input aria-label=${neu} placeholder=${neu} value=${entwurf} maxlength="400" onInput=${(e) => setEntwurf(e.target.value)} />${entwurf.trim() && html`<button class="knopf klein">Hinzufügen</button>`}</form></li>
  </ul>`;
}

export function Sterne({ w }) {
  const { aendern, daten, melde } = useApp();
  return html`<div class="sterne">${daten.einstellungen.personen.map((name) => {
    const n = w.sterne?.[name] || 0;
    const setze = (wert) => aendern(w, { sterne: { ...w.sterne, [name]: wert } }).catch((f) => melde(f.message));
    return html`<div key=${name} role="group" aria-label=${`Bewertung von ${name}`}><span>${name}</span>${[1, 2, 3, 4, 5].map((i) => html`<button type="button" class=${i <= n ? "an" : ""} aria-pressed=${i === n} aria-label=${`${i} von 5 Sternen`} onClick=${() => setze(i === n ? 0 : i)}><${Icon} name="stern" size=${26} voll=${i <= n} /></button>`)}</div>`;
  })}</div>`;
}

export function TerminFormular({ w, fertig }) {
  const { rufe, uebernimm } = useApp();
  const [fehler, setFehler] = useState("");
  async function senden(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      uebernimm(await rufe("POST", `/api/wohnungen/${w.id}/termine`, { art: f.get("art"), beginn: `${f.get("tag")}T${f.get("zeit")}`, notiz: f.get("notiz") }));
      e.target.reset();
      setFehler("");
      fertig?.();
    } catch (problem) { setFehler(problem.message); }
  }
  return html`<form class="termin-formular" onSubmit=${senden}>
    <label>Was<select name="art">${Object.entries(TERMIN_ARTEN).map(([k, t]) => html`<option value=${k}>${t}</option>`)}</select></label>
    <label>Tag<input type="date" name="tag" required /></label>
    <label>Uhrzeit<input type="time" name="zeit" required /></label>
    <label class="weit">Notiz<input name="notiz" maxlength="600" placeholder="z. B. Treffpunkt beim Eingang" /></label>
    <button class="knopf haupt">Termin eintragen</button>
    ${fehler && html`<p class="fehler" role="alert">${fehler}</p>`}
  </form>`;
}

export function Termin({ t, mitWohnung = null }) {
  const { melde, rufe, uebernimm } = useApp();
  const vorbei = t.erledigt || new Date(t.beginn) < Date.now() - 2 * 36e5;
  const aendere = async (methode, daten) => { try { uebernimm(await rufe(methode, `/api/termine/${t.id}`, daten)); } catch (f) { melde(f.message); } };
  async function loeschen() {
    await aendere("DELETE", {});
    melde("Termin gelöscht.", async () => uebernimm(await rufe("POST", `/api/wohnungen/${t.wohnungId}/termine`, { art: t.art, beginn: t.beginn, notiz: t.notiz })));
  }
  return html`<div class=${`termin ${vorbei ? "vorbei" : ""}`}>
    <${Icon} name="kalender" size=${22} />
    <div><strong>${terminText(t.beginn)} Uhr</strong><span>${TERMIN_ARTEN[t.art]}${mitWohnung ? html`: <${Link} href=${`/w/${mitWohnung.id}`}>${mitWohnung.titel}<//>` : ""}</span>${t.notiz && html`<p>${t.notiz}</p>`}</div>
    <div class="termin-knoepfe">
      ${!vorbei && html`<a class="knopf klein" href=${`/api/termine/${t.id}.ics`} download>In den Kalender</a>`}
      <label class="haken"><input type="checkbox" checked=${t.erledigt} onChange=${(e) => aendere("PATCH", { erledigt: e.target.checked })} />erledigt</label>
      <button class="nur-icon klein" aria-label="Termin löschen" onClick=${loeschen}><${Icon} name="weg" size=${18} /></button>
    </div>
  </div>`;
}
