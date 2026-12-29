// Zeichnet aus einer einfachen Raumliste (Maße in Metern) einen Grundriss als SVG.
//
// {
//   "hinweis": "Skizze nach Fotos, Maße geschätzt",
//   "raeume":  [{ "name": "Wohnküche", "x": 0, "y": 0, "b": 4.2, "t": 5, "flaeche": 21 }],   b = Breite, t = Tiefe; mehrere Teile mit gleichem Namen verbinden sich
//   "aussen":  [{ "name": "Loggia", "x": 0, "y": -1.5, "b": 4.2, "t": 1.5 }],
//   "tueren":  [{ "x": 4.2, "y": 1, "wand": "senkrecht", "breite": 0.8, "auf": "rechts" }],     x/y = Anfang der Öffnung; auf: rechts|links|oben|unten|offen
//   "fenster": [{ "x": 0, "y": 1.5, "wand": "senkrecht", "breite": 1.4 }],
//   "stufen":  [{ "x": 1, "y": 3, "b": 1, "t": 0.5, "text": "2 Stufen" }],
//   "eingang": { "x": 2, "y": 6.2 }
// }
const s = (wert) => String(wert ?? "").replace(/[&<>"]/g, (z) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[z]);
const n = (wert) => Number(Number(wert).toFixed(3));
const TINTE = "#14201b";

function pruefe(plan) {
  if (!plan || !Array.isArray(plan.raeume) || !plan.raeume.length) throw new Error("Es fehlt die Raumliste „raeume“.");
  for (const r of [...plan.raeume, ...(plan.aussen || [])]) if (![r.x, r.y, r.b, r.t].every(Number.isFinite) || r.b <= 0 || r.t <= 0) throw new Error(`Raum „${r.name}“: x, y, b und t müssen Zahlen in Metern sein.`);
  const gross = plan.raeume;
  for (let i = 0; i < gross.length; i += 1) for (let j = i + 1; j < gross.length; j += 1) {
    const [a, b] = [gross[i], gross[j]];
    const breite = Math.min(a.x + a.b, b.x + b.b) - Math.max(a.x, b.x);
    const tiefe = Math.min(a.y + a.t, b.y + b.t) - Math.max(a.y, b.y);
    if (breite > 0.15 && tiefe > 0.15) throw new Error(`„${a.name}“ und „${b.name}“ überlappen sich.`);
  }
}

export function zeichneGrundriss(plan) {
  pruefe(plan);
  const alle = [...plan.raeume, ...(plan.aussen || [])];
  const x0 = Math.min(...alle.map((r) => r.x)) - 0.7;
  const y0 = Math.min(...alle.map((r) => r.y)) - 0.7;
  const x1 = Math.max(...alle.map((r) => r.x + r.b)) + 0.7;
  const y1 = Math.max(...alle.map((r) => r.y + r.t)) + 1.5;
  const breite = x1 - x0;
  const hinweis = String(plan.hinweis || "Skizze, Maße geschätzt");
  const klein = Math.min(0.3, breite / 32, (breite - 0.7) / (hinweis.length * 0.53));
  const eingang = plan.eingang && { x: Math.min(x1 - 0.65, Math.max(x0 + 0.65, plan.eingang.x)), y: plan.eingang.y };
  const rechteck = (r, attr) => `<rect x="${n(r.x)}" y="${n(r.y)}" width="${n(r.b)}" height="${n(r.t)}" ${attr}/>`;

  const namen = [...new Set(alle.map((r) => r.name))];
  const beschriftung = namen.filter(Boolean).map((name) => {
    const teile = alle.filter((r) => r.name === name);
    const haupt = teile.toSorted((a, b) => b.b * b.t - a.b * a.t)[0];
    const flaeche = haupt.flaeche ?? teile.reduce((summe, r) => summe + r.b * r.t, 0);
    const zeilen = String(name).split("|");
    const laengste = Math.max(...zeilen.map((z) => z.length), 7);
    const hochkant = haupt.t > haupt.b * 1.5 && haupt.b < 1.7;
    const platz = hochkant ? haupt.t : haupt.b;
    const groesse = Math.max(0.16, Math.min(0.36, (platz - 0.25) / (laengste * 0.56), (hochkant ? haupt.b : haupt.t) / (zeilen.length + 1.6)));
    const mx = haupt.x + haupt.b / 2 + (haupt.dx || 0);
    const my = haupt.y + haupt.t / 2 + (haupt.dy || 0);
    const start = my - ((zeilen.length - 1) * groesse * 1.15 + groesse * 1.05) / 2 + groesse * 0.35;
    const texte = zeilen.map((z, i) => `<text x="${n(mx)}" y="${n(start + i * groesse * 1.15)}" font-size="${n(groesse)}" font-weight="700">${s(z)}</text>`);
    texte.push(`<text x="${n(mx)}" y="${n(start + zeilen.length * groesse * 1.15)}" font-size="${n(groesse * 0.88)}">${haupt.exakt ? "" : "ca. "}${Number(flaeche).toLocaleString("de-AT", { maximumFractionDigits: 1 })} m²</text>`);
    return `<g${hochkant ? ` transform="rotate(-90 ${n(mx)} ${n(my)})"` : ""}>${texte.join("")}</g>`;
  });

  const oeffnung = (o, dicke) => (o.wand === "senkrecht"
    ? `<rect x="${n(o.x - dicke / 2)}" y="${n(o.y)}" width="${dicke}" height="${n(o.breite)}" fill="#fff"/>`
    : `<rect x="${n(o.x)}" y="${n(o.y - dicke / 2)}" width="${n(o.breite)}" height="${dicke}" fill="#fff"/>`);
  const tuer = (o) => {
    const b = o.breite;
    if (!o.auf || o.auf === "offen") return oeffnung(o, 0.34);
    const senkrecht = o.wand === "senkrecht";
    const seite = { rechts: 1, unten: 1, links: -1, oben: -1 }[o.auf] ?? 1;
    const blatt = senkrecht ? [o.x + seite * b, o.y] : [o.x, o.y + seite * b];
    const ende = senkrecht ? [o.x, o.y + b] : [o.x + b, o.y];
    const drehung = (senkrecht ? seite > 0 : seite < 0) ? 1 : 0;
    return `${oeffnung(o, 0.34)}<path d="M${n(o.x)} ${n(o.y)}L${n(blatt[0])} ${n(blatt[1])}A${b} ${b} 0 0 ${drehung} ${n(ende[0])} ${n(ende[1])}" fill="none" stroke="${TINTE}" stroke-width=".03"/>`;
  };
  const fenster = (o) => `${oeffnung(o, 0.3)}${[-0.1, 0, 0.1].map((v) => (o.wand === "senkrecht"
    ? `<path d="M${n(o.x + v)} ${n(o.y)}v${n(o.breite)}"/>` : `<path d="M${n(o.x)} ${n(o.y + v)}h${n(o.breite)}"/>`)).join("")}`;
  const stufe = (r) => {
    const linien = Math.max(2, Math.round(Math.max(r.b, r.t) / 0.28));
    const quer = r.b >= r.t;
    const striche = Array.from({ length: linien + 1 }, (_, i) => (quer ? `M${n(r.x + (i * r.b) / linien)} ${n(r.y)}v${n(r.t)}` : `M${n(r.x)} ${n(r.y + (i * r.t) / linien)}h${n(r.b)}`)).join("");
    return `<path d="${striche}" stroke="#a8321f" stroke-width=".04"/>${r.text ? `<text x="${n(r.x + r.b / 2)}" y="${n(r.y + r.t + 0.3)}" font-size=".26" font-weight="700" fill="#a8321f">${s(r.text)}</text>` : ""}`;
  };

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x0)} ${n(y0)} ${n(breite)} ${n(y1 - y0)}" width="${Math.round(breite * 100)}" height="${Math.round((y1 - y0) * 100)}" font-family="Archivo, Helvetica, Arial, sans-serif" text-anchor="middle" fill="${TINTE}">
<rect x="${n(x0)}" y="${n(y0)}" width="${n(breite)}" height="${n(y1 - y0)}" fill="#fff"/>
<g>${(plan.aussen || []).map((r) => rechteck(r, `fill="#ddefe8" stroke="${TINTE}" stroke-width=".05" stroke-dasharray=".18 .1"`)).join("")}</g>
<g stroke="${TINTE}" stroke-width=".34" stroke-linejoin="miter">${plan.raeume.map((r) => rechteck(r, "")).join("")}</g>
<g>${plan.raeume.map((r) => rechteck(r, 'fill="#fff"')).join("")}</g>
<g fill="none" stroke="${TINTE}" stroke-width=".11">${plan.raeume.map((r) => rechteck(r, "")).join("")}</g>
<g>${plan.raeume.flatMap((a, i) => plan.raeume.slice(i + 1).filter((b) => b.name === a.name).map((b) => verbindung(a, b))).join("")}</g>
<g>${(plan.tueren || []).map(tuer).join("")}</g>
<g stroke="#0c5a48" stroke-width=".035" fill="none">${(plan.fenster || []).map(fenster).join("")}</g>
<g>${(plan.stufen || []).map(stufe).join("")}</g>
${eingang ? `<text x="${n(eingang.x)}" y="${n(eingang.y)}" font-size=".26" font-weight="700" fill="#0c5a48">Eingang</text>` : ""}
<g paint-order="stroke" stroke="#fff" stroke-width=".14" stroke-linejoin="round">${beschriftung.join("\n")}</g>
<g font-size="${n(Math.min(0.3, breite / 32))}"><path d="M${n(x0 + 0.5)} ${n(y1 - 0.95)}h1M${n(x0 + 0.5)} ${n(y1 - 1.03)}v.16M${n(x0 + 1.5)} ${n(y1 - 1.03)}v.16" stroke="${TINTE}" stroke-width=".04"/><text x="${n(x0 + 1.7)}" y="${n(y1 - 0.86)}" text-anchor="start">1 m</text>
<text x="${n(x0 + 0.5)}" y="${n(y1 - 0.35)}" text-anchor="start" font-size="${n(klein)}" font-weight="700" fill="#a8321f">${s(hinweis)}</text></g>
</svg>`;
}

// Entfernt die Wand zwischen zwei Teilen desselben Raums.
function verbindung(a, b) {
  const x = Math.max(a.x, b.x) + 0.055;
  const y = Math.max(a.y, b.y) + 0.055;
  const breite = Math.min(a.x + a.b, b.x + b.b) - 0.055 - x;
  const tiefe = Math.min(a.y + a.t, b.y + b.t) - 0.055 - y;
  if (breite > 0.2 && Math.abs(tiefe) < 0.2) return `<rect x="${n(x)}" y="${n(y - 0.17)}" width="${n(breite)}" height=".24" fill="#fff"/>`;
  if (tiefe > 0.2 && Math.abs(breite) < 0.2) return `<rect x="${n(x - 0.17)}" y="${n(y)}" width=".24" height="${n(tiefe)}" fill="#fff"/>`;
  return "";
}
