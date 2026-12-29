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
