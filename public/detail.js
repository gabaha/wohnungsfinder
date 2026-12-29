import { Preis, Punkte, StatusWahl, eckdaten, warmHinweis } from "./ansichten.js";
import { Icon, Link, Orte, Pruefliste, Sterne, Termin, TerminFormular, Textliste, Warnungen, Wert, fotos, plaene, planArt, useApp, wannText, wirdAufbereitet, zeige, zeitText } from "./bausteine.js";
import { ABZUG, FELD, FELDER, GRUPPEN, VOR_ORT, alltagListe, anOrten, euro, hakenText, kartenBild, kartenLink, klimaListe, nurUngefaehr, ortText, punkte, qmText, wegLink, wegeListe, wertText, zentrumVon } from "./gemeinsam.js";
import { html, useEffect, useLayoutEffect, useRef, useState } from "./vendor/preact-htm.js";

async function verkleinern(datei) {
  if (datei.type === "application/pdf") return datei;
  const url = URL.createObjectURL(datei);
  try {
    const bild = await new Promise((gut, schlecht) => { const i = new Image(); i.onload = () => gut(i); i.onerror = schlecht; i.src = url; });
    const faktor = Math.min(1, 2000 / Math.max(bild.naturalWidth, bild.naturalHeight));
    const flaeche = document.createElement("canvas");
    flaeche.width = Math.round(bild.naturalWidth * faktor);
    flaeche.height = Math.round(bild.naturalHeight * faktor);
    const stift = flaeche.getContext("2d");
    stift.fillStyle = "#fff";
    stift.fillRect(0, 0, flaeche.width, flaeche.height);
    stift.drawImage(bild, 0, 0, flaeche.width, flaeche.height);
    return await new Promise((r) => flaeche.toBlob(r, "image/jpeg", 0.87));
  } catch {
    return datei;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Hochladen({ w, art, text }) {
  const { melde, uebernimm } = useApp();
  const [laeuft, setLaeuft] = useState(0);
  async function lade(e) {
    const dateien = [...e.target.files];
    e.target.value = "";
    setLaeuft(dateien.length);
    for (const datei of dateien) {
      try {
        const inhalt = await verkleinern(datei);
        const antwort = await fetch(`/api/wohnungen/${w.id}/bilder?art=${art}&titel=${encodeURIComponent(datei.type === "application/pdf" ? datei.name : "")}`, { method: "POST", headers: { "Content-Type": inhalt.type || "image/jpeg" }, body: inhalt });
        const daten = await antwort.json();
        if (!antwort.ok) throw new Error(daten.fehler);
        uebernimm(daten);
      } catch (f) { melde(`${datei.name}: ${f.message}`); }
      setLaeuft((n) => n - 1);
    }
  }
  return html`<label class=${`knopf ${laeuft ? "aus" : ""}`}><${Icon} name="laden" size=${18} /><span>${laeuft ? `Noch ${laeuft} …` : html`${text}<span> hinzufügen</span>`}</span><input class="versteckt" type="file" multiple accept=${art === "plan" ? "image/*,application/pdf" : "image/*"} disabled=${laeuft > 0} onChange=${lade} /></label>`;
}

function Lichtkasten({ w, start, zu }) {
  const { melde, rufe, uebernimm } = useApp();
  const ref = useRef();
  const [id, setId] = useState(start);
  const rahmen = useRef();
  const geoeffnet = useRef(performance.now());
  const [nah, setNah] = useState(null);
  const bilder = w.bilder.filter((b) => b.art !== "dokument");
  const i = Math.max(0, bilder.findIndex((b) => b.id === id));
  const bild = bilder[i];
  const wisch = useRef(null);
  useEffect(() => { if (ref.current) zeige(ref.current); }, []);
  useEffect(() => { if (!bild) zu(); }, [bild]);
  // Vergrößert wird dort, wo getippt wurde.
  useLayoutEffect(() => {
    const r = rahmen.current;
    if (nah) r.scrollTo(nah.x * (r.scrollWidth / r.clientWidth - 1), nah.y * (r.scrollHeight / r.clientHeight - 1));
  }, [nah]);
  if (!bild) return null;
  // Wer das kleine Bild doppelt antippt, trifft mit dem zweiten Tipp sonst schon das große Bild oder einen Knopf.
  const zuFrueh = (e) => { if (performance.now() - geoeffnet.current < 500) e.stopPropagation(); };
  const tippe = (e) => {
    const r = rahmen.current.getBoundingClientRect();
    setNah(nah ? null : { x: e.clientX - r.left, y: e.clientY - r.top });
  };
  const weiter = (n) => { setNah(null); setId(bilder[(i + n + bilder.length) % bilder.length].id); };
  const mach = async (methode, daten, text, undo) => { try { uebernimm(await rufe(methode, `/api/bilder/${bild.id}`, daten)); if (text) melde(text, undo); } catch (f) { melde(f.message); } };
  const loesche = () => { const weg = bild; const naechstes = bilder[i + 1] || bilder[i - 1]; if (naechstes) setId(naechstes.id); mach("DELETE", {}, "Bild gelöscht.", async () => uebernimm(await rufe("PATCH", `/api/bilder/${weg.id}`, { geloescht: false }))); };
  return html`<dialog ref=${ref} class="lichtkasten" aria-label="Bilder" onClickCapture=${zuFrueh} onCancel=${(e) => { e.preventDefault(); zu(); }} onKeyDown=${(e) => { if (e.key === "ArrowRight") weiter(1); if (e.key === "ArrowLeft") weiter(-1); }}>
    <header><span>${i + 1} von ${bilder.length}${bild.titel ? `: ${bild.titel}` : ""}</span><button class="nur-icon" aria-label="Schließen" onClick=${zu}><${Icon} name="x" size=${26} /></button></header>
    <div ref=${rahmen} class=${`lk-bild ${nah ? "nah" : ""} ${bild.art === "plan" ? `hell ${planArt(bild)}` : ""}`} onTouchStart=${(e) => { wisch.current = e.touches.length === 1 && !nah ? e.touches[0].clientX : null; }} onTouchEnd=${(e) => { if (wisch.current === null) return; const weg = e.changedTouches[0].clientX - wisch.current; if (Math.abs(weg) > 60) weiter(weg < 0 ? 1 : -1); }}>
      <img src=${bild.url} alt=${bild.titel || (bild.art === "plan" ? "Grundriss" : `Foto ${i + 1}`)} onClick=${tippe} />
    </div>
    ${bilder.length > 1 && html`<button class="nur-icon lk-links" aria-label="Voriges Bild" onClick=${() => weiter(-1)}><${Icon} name="links" size=${30} /></button><button class="nur-icon lk-rechts" aria-label="Nächstes Bild" onClick=${() => weiter(1)}><${Icon} name="rechts" size=${30} /></button>`}
    <footer><button onClick=${() => mach("PATCH", { titelbild: true }, bild.art === "plan" ? "Das ist jetzt der Haupt-Grundriss." : "Das ist jetzt das Titelbild.")}>Als Titelbild</button><button onClick=${() => mach("PATCH", { art: bild.art === "plan" ? "foto" : "plan" }, bild.art === "plan" ? "Zählt jetzt als Foto." : "Zählt jetzt als Grundriss.")}>${bild.art === "plan" ? "Ist kein Grundriss" : "Ist ein Grundriss"}</button><button onClick=${loesche}>Löschen</button></footer>
  </dialog>`;
}

function Bilder({ w }) {
  const [offen, setOffen] = useState(null);
  const bilder = fotos(w);
  const risse = plaene(w);
  const dokumente = w.bilder.filter((b) => b.art === "dokument");
  return html`<div class="bilder">
    <div class="bild-gross">${bilder[0] ? html`<button onClick=${() => setOffen(bilder[0].id)} aria-label="Foto vergrößern"><img src=${bilder[0].url} alt=${`Foto von ${w.titel}`} /></button>` : html`<span class="kein-bild"><${Icon} name="bild" size=${36} />Noch kein Foto</span>`}</div>
    <div class=${`riss-gross ${risse[0] ? planArt(risse[0]) : ""}`} id="grundriss">${risse[0] ? html`<button onClick=${() => setOffen(risse[0].id)} aria-label="Grundriss vergrößern"><img src=${risse[0].url} alt=${`Grundriss von ${w.titel}`} /></button>${risse[0].titel && risse[0].typ !== "image/svg+xml" && html`<p>${risse[0].titel}</p>`}` : html`<span class="kein-bild"><${Icon} name="plan" size=${36} />Noch kein Grundriss</span>`}</div>
    ${bilder.length + risse.length > 2 && html`<div class="streifen">${[...bilder.slice(1), ...risse.slice(1)].map((b) => html`<button key=${b.id} class=${b.art === "plan" ? planArt(b) : "foto"} onClick=${() => setOffen(b.id)} aria-label=${b.art === "plan" ? "Weiterer Grundriss" : "Weiteres Foto"}><img src=${b.url} alt="" loading="lazy" /></button>`)}</div>`}
    <div class="knoepfe"><${Hochladen} w=${w} art="foto" text="Fotos" /><${Hochladen} w=${w} art="plan" text="Grundriss" />${dokumente.map((d) => html`<a key=${d.id} href=${d.url} target="_blank" rel="noopener">${d.titel || "PDF"}<${Icon} name="extern" size=${16} /></a>`)}</div>
    ${offen && html`<${Lichtkasten} w=${w} start=${offen} zu=${() => setOffen(null)} />`}
  </div>`;
}

// Die Karte ist ein Bild zum Antippen: Jeder Tipp öffnet Google Maps, und beim Blättern bleibt niemand darin hängen.
function Lage({ w }) {
  const { daten } = useApp();
  const bild = kartenBild(w);
  const zentrum = zentrumVon(w, daten.einstellungen);
  const wege = [...wegeListe(w), ...daten.einstellungen.ziele.map((z) => w.extras?.find((x) => x.name === z.name)).filter(Boolean).map((x) => [x.name, parseInt(x.wert, 10)])];
  if (!bild && !w.adresse) return null;
  return html`<section class="block lage" id="lage">
    ${bild && html`<a class="karten-bild" href=${kartenLink(w)} target="_blank" rel="noopener" aria-label="Lage in Google Maps öffnen"><iframe src=${bild} title="Karte von Google" loading="lazy" tabindex="-1" aria-hidden="true"></iframe></a>`}
    <div><h2>Lage</h2>
      <p>${[w.adresse, !String(w.adresse).includes(w.ort) && w.ort].filter(Boolean).join(", ")}</p>
      ${nurUngefaehr(w) && html`<p class="ungefaehr">Der Punkt ist nur ungefähr, im Inserat fehlt die Hausnummer.</p>`}
      ${w.lageInfo && html`<p class="ungefaehr">${w.lageInfo}</p>`}
      <dl class="wege">${wege.map(([ziel, minuten, info]) => html`<div key=${ziel}><dt>${ziel}${info && html`<small>${info}</small>`}</dt><dd>${minuten} min</dd></div>`)}</dl>
      <div class="knoepfe"><a class="knopf haupt" href=${kartenLink(w)} target="_blank" rel="noopener"><${Icon} name="ort" size=${18} />In Google Maps öffnen</a>${bild && zentrum && html`<a class="knopf" href=${wegLink(w, zentrum)} target="_blank" rel="noopener">Weg ins Zentrum</a>`}</div>
    </div></section>`;
}

function Angaben({ w }) {
  const { aendern, melde, zuruecknehmen } = useApp();
  const [alle, setAlle] = useState(false);
  const extras = w.extras || [];
  const offen = FELDER.filter((f) => !wertText(f, w[f.key])).length;
  const setzeExtras = (liste) => aendern(w, { extras: liste }).catch((f) => melde(f.message));
  function dazu(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    if (!String(f.get("name")).trim()) return;
    setzeExtras([...extras, { name: f.get("name"), wert: f.get("wert") }]);
    e.target.reset();
  }
  return html`<section class="block" id="angaben"><div class="block-kopf"><h2>Alle Angaben</h2><button class="textknopf" aria-expanded=${alle} onClick=${() => setAlle(!alle)}>${alle ? "Leere ausblenden" : `${offen} leere zeigen`}</button></div>
    <p class="hinweis">Zum Ändern auf einen Wert tippen.</p>
    <div class="gruppen">${GRUPPEN.map(([key, titel]) => {
      const felder = FELDER.filter((f) => f.gruppe === key && (alle || wertText(f, w[f.key])));
      if (!felder.length) return null;
      return html`<div key=${key}><h3>${titel}</h3><dl>${felder.map((f) => html`<div key=${f.key}><dt>${f.label}</dt><dd><${Wert} w=${w} name=${f.key} /></dd></div>`)}</dl></div>`;
    })}
    <div><h3>Eigene Felder</h3><dl>${extras.map((x, i) => html`<div key=${x.name}><dt>${x.name}</dt><dd class="extra"><input aria-label=${x.name} defaultValue=${x.wert} onBlur=${(e) => { if (e.target.value !== x.wert) setzeExtras(extras.with(i, { ...x, wert: e.target.value })); }} /><button class="nur-icon klein" aria-label=${`${x.name} löschen`} onClick=${() => { setzeExtras(extras.toSpliced(i, 1)); melde("Feld gelöscht.", () => zuruecknehmen(w.id, { extras })); }}><${Icon} name="x" size=${16} /></button></dd></div>`)}</dl>
      <form class="extra-neu" onSubmit=${dazu}><input name="name" maxlength="60" aria-label="Name des Feldes" placeholder="Feld, z. B. Haustiere" /><input name="wert" maxlength="300" aria-label="Wert" placeholder="Wert, z. B. erlaubt" /><button class="knopf klein">Hinzufügen</button></form></div>
    </div></section>`;
}

function Fragen({ w }) {
  const { aendern, melde, zuruecknehmen } = useApp();
  const fragen = w.fragen || [];
  const [entwurf, setEntwurf] = useState("");
  const setze = (liste) => aendern(w, { fragen: liste }).catch((f) => melde(f.message));
  return html`<section class="block" id="fragen"><h2>Noch zu klären</h2>
    <ul class="fragen">${fragen.map((f, i) => html`<li key=${f.text} class=${f.erledigt ? "erledigt" : ""}>
      <label><input type="checkbox" checked=${f.erledigt} onChange=${(e) => setze(fragen.with(i, { ...f, erledigt: e.target.checked }))} /><span>${f.text}</span></label>
      <input class="antwort" aria-label=${`Antwort zu: ${f.text}`} placeholder="Antwort eintragen" defaultValue=${f.antwort} onBlur=${(e) => { const antwort = e.target.value.trim(); if (antwort !== f.antwort) setze(fragen.with(i, { ...f, antwort, erledigt: Boolean(antwort) || f.erledigt })); }} onKeyDown=${(e) => { if (e.key === "Enter") e.target.blur(); }} />
      <button class="nur-icon klein" aria-label=${`Frage löschen: ${f.text}`} onClick=${() => { setze(fragen.toSpliced(i, 1)); melde("Frage gelöscht.", () => zuruecknehmen(w.id, { fragen })); }}><${Icon} name="x" size=${16} /></button></li>`)}
      <li class="dazu"><form onSubmit=${async (e) => { e.preventDefault(); if (!entwurf.trim()) return; await setze([...fragen, { text: entwurf.trim(), antwort: "", erledigt: false }]); setEntwurf(""); }}><input aria-label="Neue Frage" placeholder="Neue Frage" maxlength="400" value=${entwurf} onInput=${(e) => setEntwurf(e.target.value)} />${entwurf.trim() && html`<button class="knopf klein">Hinzufügen</button>`}</form></li></ul></section>`;
}

function Notizen({ w }) {
  const { daten, melde, person, rufe, setPerson, uebernimm } = useApp();
  const [text, setText] = useState("");
  const [aktiv, setAktiv] = useState("");
  const personen = daten.einstellungen.personen;
  const autor = personen.includes(person) ? person : personen[0] || "";
  const mach = async (methode, weg, inhalt) => { try { uebernimm(await rufe(methode, weg, inhalt)); return true; } catch (f) { melde(f.message); return false; } };
  return html`<section class="block" id="notizen"><h2>Notizen</h2>
    <form class="notiz-neu" onSubmit=${async (e) => { e.preventDefault(); if (text.trim() && await mach("POST", `/api/wohnungen/${w.id}/notizen`, { autor, text })) setText(""); }}>
      <textarea rows="3" maxlength="4000" aria-label="Neue Notiz" placeholder="Eindruck, Telefonat, Ideen …" value=${text} onInput=${(e) => setText(e.target.value)} />
      <div class="knoepfe">${personen.length > 1 && html`<label class="von">Von<select value=${autor} onChange=${(e) => setPerson(e.target.value)}>${personen.map((n) => html`<option key=${n} value=${n} selected=${n === autor}>${n}</option>`)}</select></label>`}<button class="knopf haupt" disabled=${!text.trim()}>Notiz speichern</button></div>
    </form>
    ${w.notizen.map((n) => html`<article key=${n.id} class="notiz"><header><b>${n.autor || "Notiz"}</b><time>${zeitText(n.erstellt)}</time><button class="nur-icon klein" aria-label="Notiz ändern" onClick=${() => setAktiv(aktiv === n.id ? "" : n.id)}><${Icon} name="stift" size=${16} /></button><button class="nur-icon klein" aria-label="Notiz löschen" onClick=${async () => { if (await mach("DELETE", `/api/notizen/${n.id}`, {})) melde("Notiz gelöscht.", () => mach("POST", `/api/wohnungen/${w.id}/notizen`, { autor: n.autor, text: n.text })); }}><${Icon} name="weg" size=${16} /></button></header>
      ${aktiv === n.id ? html`<form onSubmit=${async (e) => { e.preventDefault(); if (await mach("PATCH", `/api/notizen/${n.id}`, { text: new FormData(e.target).get("text") })) setAktiv(""); }}><textarea name="text" rows="4" aria-label="Notiz ändern" defaultValue=${n.text} ref=${(el) => el?.focus()} /><button class="knopf klein">Speichern</button></form>` : html`<p>${n.text}</p>`}</article>`)}
  </section>`;
}

const AUFTRAG = { offen: "Wartet", in_arbeit: "In Arbeit", erledigt: "Erledigt", fehler: "Nicht geschafft" };
function Auftraege({ w }) {
  const { daten, melde, rufe, uebernimm } = useApp();
  const helfer = daten.einstellungen.helfer;
  const [text, setText] = useState("");
  const senden = async (weg, inhalt) => { try { uebernimm(await rufe("POST", `/api/wohnungen/${w.id}/${weg}`, inhalt)); setText(""); } catch (f) { melde(f.message); } };
  return html`<section class="block nicht-drucken" id="auftrag"><h2>${daten.aussen ? "Portfolio" : `Auftrag an ${helfer}`}</h2>
    ${daten.aussen ? html`<button type="button" class="knopf" disabled=${wirdAufbereitet(w)} onClick=${() => senden("portfolio", {})}><${Icon} name="funke" size=${18} />Neu erstellen lassen</button>` : html`<form class="notiz-neu" onSubmit=${(e) => { e.preventDefault(); if (text.trim()) senden("wunsch", { text }); }}><textarea rows="2" maxlength="2000" aria-label=${`Auftrag an ${helfer}`} placeholder="z. B. Skizze mit Möbeln zeichnen, Heizkosten schätzen, Weg zum Hausarzt berechnen" value=${text} onInput=${(e) => setText(e.target.value)} />
      <div class="knoepfe"><button class="knopf haupt" disabled=${!text.trim()}><${Icon} name="funke" size=${18} />Auftrag senden</button><button type="button" class="textknopf" disabled=${wirdAufbereitet(w)} onClick=${() => senden("portfolio", {})}>Portfolio neu erstellen</button></div></form>`}
    ${w.auftraege.length > 0 && html`<ul class="auftraege">${w.auftraege.map((a) => html`<li key=${a.id}><b class=${a.status}>${AUFTRAG[a.status]}</b><time>${zeitText(a.erstellt)}</time><p>${a.art === "portfolio" ? "Portfolio erstellen" : a.text}</p>${a.antwort && html`<p class="antwort-text">${a.antwort}</p>`}</li>`)}</ul>`}
  </section>`;
}

function PunkteDetail({ wertung }) {
  const { oeffne } = useApp();
  return html`<section class="block" id="punkte"><div class="block-kopf"><h2>Punkte</h2><button class="textknopf" onClick=${() => oeffne("einstellungen")}><${Icon} name="regler" size=${18} />Was ist wichtig?</button></div>
    <ul class="wertung">${wertung.teile.filter((t) => t.gewicht).map((t) => html`<li key=${t.key}><span>${t.label}${t.gewicht >= 4 && html`<small>zählt stark</small>`}</span><progress max="1" value=${t.wert ?? 0.5} class=${t.offen ? "offen" : t.wert < 0.4 ? "schwach" : ""} /><b>${t.offen ? "offen" : `${Math.round(t.wert * 100)} %`}</b></li>`)}${wertung.abzuege.map((t) => html`<li key=${t} class="abzug"><span>${t}</span><b>−${ABZUG} Punkte</b></li>`)}</ul>
    ${wertung.offen > 0 && html`<p class="hinweis">Offene Angaben zählen zur Hälfte, bis ihr sie eintragt.</p>`}</section>`;
}

// Vieles steht nicht im Inserat und ist nur von Fotos und Plan abgelesen.
const WOHER = "Eingeschätzt nach Inserat, Fotos und Plan. Stimmt etwas nicht, tippe die Zeile an.";

export function Detail({ w, rang }) {
  const { aendern, daten, gehe, melde, rufe, uebernimm } = useApp();
  const wertung = w.wertung || punkte(w, daten.einstellungen);
  const letzter = w.auftraege[0];
  async function loesche() {
    try { uebernimm(await rufe("DELETE", `/api/wohnungen/${w.id}`, {})); gehe("/"); melde(`„${w.titel}“ gelöscht.`, () => aendern(w, { liste: "auswahl" })); } catch (f) { melde(f.message); }
  }
  const wartet = w.quelle === "link" && !w.auftraege.some((a) => a.art === "portfolio");
  async function starte() { try { uebernimm(await rufe("POST", `/api/wohnungen/${w.id}/portfolio`, {})); } catch (f) { melde(f.message); } }
  async function nimm() { try { uebernimm(await rufe("POST", `/api/wohnungen/${w.id}/uebernehmen`, {})); } catch (f) { melde(f.message); } }
  return html`<article class="detail">
    <button class="zurueck" onClick=${() => (history.state?.innen ? history.back() : gehe(w.liste === "neu" ? "/neu" : "/"))}><${Icon} name="links" />Zurück</button>
    <header class="detail-kopf">
      <div>${rang && html`<p class="rang-text">Platz ${rang}</p>`}<h1><${Wert} w=${w} name="titel" gross /></h1><p class="ort">${ortText(w)}</p></div>
      <div class="detail-zahlen"><${Preis} w=${w} /><${Punkte} wertung=${wertung} /></div>
    </header>
    ${w.liste === "neu" && html`<div class="meldung-block"><p>Diese Wohnung ist ein neuer Fund und noch nicht in der Rangliste.</p><button class="knopf haupt" onClick=${nimm}><${Icon} name="plus" />In die Rangliste</button></div>`}
    ${["archiv", "papierkorb"].includes(w.liste) && html`<div class="meldung-block"><p>Diese Wohnung ist im Archiv.</p><button class="knopf haupt" onClick=${() => aendern(w, { liste: "auswahl" })}><${Icon} name="zurueck" />Zurückholen</button></div>`}
    ${wirdAufbereitet(w) && html`<div class="meldung-block arbeit" role="status"><${Icon} name="funke" size=${24} /><p><b>${daten.einstellungen.helfer} arbeitet daran.</b> Neue Angaben erscheinen hier von selbst.</p></div>`}
    ${wartet && html`<div class="meldung-block"><p>${daten.aussen ? "Diese Seite ist noch nicht freigegeben. Das Portfolio startet, sobald es jemand zu Hause bestätigt." : `Dieser Link kam über die geteilte Seite. Soll ${daten.einstellungen.helfer} das Portfolio erstellen?`}</p>${!daten.aussen && html`<button class="knopf haupt" onClick=${starte}><${Icon} name="funke" size=${18} />Portfolio erstellen</button>`}</div>`}
    ${letzter?.status === "fehler" && html`<div class="meldung-block schlecht"><p><b>Nicht geschafft:</b> ${letzter.antwort}</p></div>`}
    <div class="detail-leiste"><${StatusWahl} w=${w} /><div class="aktionen">${w.url && html`<a class="knopf" href=${w.url} target="_blank" rel="noopener"><${Icon} name="extern" size=${17} />Inserat</a>`}${w.telefon && html`<a class="knopf" href=${`tel:${w.telefon.replace(/[^\d+]/g, "")}`}><${Icon} name="telefon" size=${18} />Anrufen</a>`}${w.email && html`<a class="knopf" href=${`mailto:${w.email}?subject=${encodeURIComponent(`Anfrage: ${w.inseratTitel || w.titel}`)}`}><${Icon} name="mail" size=${18} />E-Mail</a>`}${(w.adresse || w.lat) && html`<a class="knopf" href=${kartenLink(w)} target="_blank" rel="noopener"><${Icon} name="ort" size=${18} /><span><span>Google </span>Maps</span></a>`}<button class="knopf" onClick=${() => gehe(`/drucken?nur=${w.id}`)}><${Icon} name="drucken" size=${18} />Drucken</button></div></div>
    ${w.url && w.geprueft && html`<p class="pruefung">${w.inserat === "offline" ? "Das Inserat ist nicht mehr online, die Wohnung kann schon vergeben sein. Zuletzt geprüft" : "Das Inserat ist online, geprüft"} ${wannText(w.geprueft)}.</p>`}
    <${Warnungen} w=${w} />
    <p class="fazit"><${Wert} w=${w} name="kurz" leer="Kurzes Fazit eintragen" /></p>
    <ul class="eckdaten gross">${eckdaten(w).map((t) => html`<li key=${t}>${t}</li>`)}</ul>
    <${Bilder} w=${w} />
    <${Lage} w=${w} />
    <div class="zwei-spalten"><div>
      <section class="block"><h2>Vorteile</h2><${Textliste} w=${w} name="vorteile" neu="Vorteil hinzufügen" zeichen="plus" /></section>
      <section class="block"><h2>Nachteile</h2><${Textliste} w=${w} name="nachteile" neu="Nachteil hinzufügen" zeichen="minus" /></section>
    </div><div>
      <section class="block" id="klima"><h2>Sommer und Winter</h2><p class="woher">${WOHER}</p><${Pruefliste} w=${w} zeilen=${klimaListe(w)} /><p class="klima-info"><${Wert} w=${w} name="klimaInfo" leer="Hinweis zu Sonne und Wärme" /></p></section>
    </div></div>
    <div class="zwei-spalten"><div>
      <section class="block" id="alltag"><h2>Bequem und sicher</h2><p class="woher">${WOHER}</p><${Pruefliste} w=${w} zeilen=${alltagListe(w)} />
        <details class="vor-ort"><summary>Bei der Besichtigung anschauen</summary><ul class="kasten">${VOR_ORT.map((t) => html`<li key=${t}>${t}</li>`)}</ul></details></section>
      <${Fragen} w=${w} />
    </div><div>
      <section class="block" id="termine"><h2>Termine</h2>${w.termine.map((t) => html`<${Termin} key=${t.id} t=${t} />`)}<${TerminFormular} w=${w} /></section>
      <section class="block"><h2>Eure Sterne</h2><${Sterne} w=${w} /></section>
      <${Notizen} w=${w} />
    </div></div>
    <${Angaben} w=${w} />
    <div class="zwei-spalten"><${PunkteDetail} wertung=${wertung} /><${Auftraege} w=${w} /></div>
    ${(w.links || []).length > 0 && html`<section class="block"><h2>Unterlagen</h2><ul class="unterlagen">${w.links.map((l) => html`<li key=${l.url}><a href=${l.url} target="_blank" rel="noopener">${l.titel}<${Icon} name="extern" size=${16} /></a></li>`)}</ul></section>`}
    ${w.inseratText && html`<details class="block"><summary>Originaltext aus dem Inserat</summary><p class="originaltext">${w.inseratText}</p></details>`}
    <footer class="detail-fuss"><span>Eingetragen ${zeitText(w.gefunden)}, geändert ${zeitText(w.geaendert)}</span><button class="textknopf rot" onClick=${loesche}><${Icon} name="weg" size=${18} />Wohnung löschen</button></footer>
  </article>`;
}

function Blatt({ w, rang }) {
  const zeige = ["warm", "mieteInfo", "einmalig", !w.einmalig && "kaution", "flaeche", "raeume", "kueche", "bad", "einstieg", "waschmaschine", "freiInfo", "abstell", "stock", "lift", "parkenInfo", "heizung", "adresse", "zuFuss", "bergaufInfo", "freiAb", "befristung", "anbieter", "telefon", "email"].filter(Boolean)
    .map((k) => (k === "zuFuss" ? ["Zu Fuß", wegeListe(w).map(([ziel, n]) => `${ziel} ${n} min`).join(", ")] : [FELD[k].label, wertText(FELD[k], w[k])])).filter(([, wert]) => wert);
  return html`<article class="blatt"><header><span class="rang">${rang}</span><div><h2>${w.titel}</h2><p>${ortText(w)}</p></div><div class="preis"><strong>${w.warm ? euro(w.warm) : "Preis offen"}</strong><span>${[warmHinweis(w), qmText(w)].filter(Boolean).join(", ")}</span></div></header>
    ${w.kurz && html`<p class="fazit">${w.kurz}</p>`}
    <ul class="blatt-klima">${klimaListe(w).slice(0, 3).map((z) => html`<li key=${z.key}><b>${z.titel}: ${z.kurz}.</b> ${z.key !== "klima" && z.text}</li>`)}</ul>
    <div class="blatt-bilder">${fotos(w)[0] && html`<img src=${fotos(w)[0].url} alt="" />`}${plaene(w)[0] ? html`<img class="plan" src=${plaene(w)[0].url} alt="" />` : fotos(w)[1] && html`<img src=${fotos(w)[1].url} alt="" />`}</div>
    <div class="blatt-spalten"><div><h3>Vorteile</h3><ul class="plus">${(w.vorteile || []).map((t) => html`<li key=${t}>${t}</li>`)}</ul><h3>Nachteile</h3><ul class="minus">${(w.nachteile || []).map((t) => html`<li key=${t}>${t}</li>`)}</ul><h3>Noch zu klären</h3><ul class="kasten">${(w.fragen || []).filter((f) => !f.erledigt).map((f) => html`<li key=${f.text}>${f.text}</li>`)}</ul></div>
      <dl>${zeige.map(([name, wert]) => html`<div key=${name}><dt>${name}</dt><dd>${wert}</dd></div>`)}${(w.extras || []).map((x) => html`<div key=${x.name}><dt>${x.name}</dt><dd>${x.wert}</dd></div>`)}</dl></div></article>`;
}

// Zum Mitnehmen: abhaken und dazuschreiben.
const Merkzettel = ({ w }) => html`<article class="blatt merkzettel"><h2>Zur Besichtigung mitnehmen: ${w.titel}</h2><p>${[w.adresse, w.ort, w.kontakt, w.telefon].filter(Boolean).join(", ")}</p>
    <h3>Anschauen</h3><ul class="kasten">${VOR_ORT.map((t) => html`<li key=${t}>${t}</li>`)}</ul>
    <h3>Fragen</h3><ul class="kasten">${(w.fragen || []).filter((f) => !f.erledigt).map((f) => html`<li key=${f.text}>${f.text}</li>`)}</ul></article>`;

export function Drucken({ reihe, nur }) {
  const { daten, haken } = useApp();
  const auswahl = nur ? daten.wohnungen.filter((w) => w.id === nur).map((w) => ({ ...w, wertung: punkte(w, daten.einstellungen) })) : anOrten(reihe, haken).slice(0, 10);
  const wo = haken.length ? ` in ${hakenText(haken)}` : "";
  return html`<section class="drucken"><div class="kopfzeile nicht-drucken"><${Link} class="zurueck" href=${nur ? `/w/${nur}` : "/"}><${Icon} name="links" />Zurück<//><button class="knopf haupt" onClick=${() => print()}><${Icon} name="drucken" />Drucken oder als PDF sichern</button></div>
    ${!nur && html`<div class="filter"><${Orte} liste=${reihe} /></div>`}
    ${!nur && auswahl.length > 0 && html`<div class="blatt deckblatt"><h1>${daten.einstellungen.titel}</h1><p>${auswahl.length === 1 ? "Eine Wohnung" : `Die ${auswahl.length} besten Wohnungen`}${wo}, Stand ${new Date().toLocaleDateString("de-AT", { day: "numeric", month: "long", year: "numeric" })}</p>
      <table><thead><tr><th>Wohnung</th><th>Punkte</th><th>Warmmiete</th><th>Fläche</th><th>Pro m²</th><th>Stock</th><th>Sommer</th><th>Winter</th><th>Zentrum</th><th>Frei ab</th></tr></thead><tbody>${auswahl.map((w) => html`<tr key=${w.id}><th>${w.rang}. ${w.titel}<small>${ortText(w)}</small></th><td>${w.wertung.gesamt}</td><td>${w.warm ? euro(w.warm) : "offen"}</td><td>${w.flaeche ? `${w.flaeche.toLocaleString("de-AT")} m²` : "offen"}</td><td>${qmText(w).replace("/m²", "") || "offen"}</td><td>${wertText(FELD.stock, w.stock) || "offen"}</td>${klimaListe(w).slice(0, 2).map((z) => html`<td key=${z.key}>${z.kurz}</td>`)}<td>${w.gehZentrum ? `${w.gehZentrum} min` : "offen"}</td><td>${w.freiAb || "offen"}</td></tr>`)}</tbody></table></div>`}
    ${auswahl.map((w) => html`<${Blatt} key=${w.id} w=${w} rang=${reihe.findIndex((x) => x.id === w.id) + 1 || "–"} />${nur && html`<${Merkzettel} w=${w} />`}`)}</section>`;
}
