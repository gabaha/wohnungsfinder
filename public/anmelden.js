// Der geteilte Link bringt den Schlüssel hinter dem # mit und öffnet die Seite von selbst.
// Das Eingabefeld erscheint nur, wenn der Schlüssel fehlt oder nicht mehr gilt.
const formular = document.getElementById("zugang");
const fehler = formular.querySelector(".fehler");

function zeigeFormular(text = "") {
  document.getElementById("warten").hidden = true;
  document.getElementById("ohne-link").hidden = false;
  fehler.textContent = text;
  fehler.hidden = !text;
}

// Nimmt den ganzen Link, nur den Teil hinter dem # und auch ältere Links mit "#code=".
function schluesselAus(eingabe) {
  const roh = String(eingabe).trim().replace(/^[^#]*#(?:code=)?/, "");
  try { return decodeURIComponent(roh).trim(); } catch { return roh; }
}

async function oeffne(code) {
  let antwort;
  try {
    antwort = await fetch("/api/anmelden", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
  } catch {
    return zeigeFormular("Keine Verbindung. Bitte Internet prüfen und noch einmal versuchen.");
  }
  if (antwort.ok) return location.reload();
  zeigeFormular((await antwort.json().catch(() => ({}))).fehler || "Das hat gerade nicht geklappt.");
}

formular.addEventListener("submit", (e) => {
  e.preventDefault();
  oeffne(schluesselAus(formular.elements.link.value));
});

const mitgebracht = location.pathname === "/" ? schluesselAus(location.hash) : "";
if (mitgebracht) {
  history.replaceState(null, "", "/" + location.search);
  oeffne(mitgebracht);
} else zeigeFormular();
