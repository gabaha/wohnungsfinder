const formular = document.getElementById("zugang");
const fehler = formular.querySelector(".fehler");
formular.addEventListener("submit", async (e) => {
  e.preventDefault();
  fehler.hidden = true;
  try {
    const antwort = await fetch("/api/anmelden", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: new FormData(formular).get("code") }) });
    if (antwort.ok) location.reload();
    else throw new Error((await antwort.json()).fehler);
  } catch (f) {
    fehler.textContent = f.message;
    fehler.hidden = false;
  }
});

// Der geteilte Link bringt den Code mit: gleich anmelden und ihn aus der Adresszeile entfernen.
const ausLink = new URLSearchParams(location.hash.slice(1)).get("code");
if (ausLink) {
  history.replaceState(null, "", location.pathname + location.search);
  formular.elements.code.value = ausLink;
  formular.requestSubmit();
}
