// Hell oder dunkel. Ohne eigene Wahl gilt die Einstellung des Geräts.
// Läuft vor dem ersten Zeichnen, damit nichts aufblitzt.
{
  const geraet = matchMedia("(prefers-color-scheme: dark)");
  const vomGeraet = () => (geraet.matches ? "dunkel" : "hell");
  const lies = () => { try { return localStorage.getItem("thema"); } catch { return ""; } };
  let wahl = lies();
  const setze = () => {
    const thema = ["hell", "dunkel"].includes(wahl) ? wahl : vomGeraet();
    document.documentElement.dataset.thema = thema;
    document.querySelector("meta[name=theme-color]").content = thema === "dunkel" ? "#1c1d20" : "#ffffff";
  };
  globalThis.wechsleThema = () => {
    const neu = document.documentElement.dataset.thema === "dunkel" ? "hell" : "dunkel";
    // Wer zur Einstellung des Geräts zurückkehrt, folgt ihr wieder von selbst.
    wahl = neu === vomGeraet() ? "" : neu;
    try { localStorage.setItem("thema", wahl); } catch { /* gilt dann nur bis zum Neuladen */ }
    setze();
  };
  geraet.addEventListener("change", setze);
  addEventListener("storage", () => { wahl = lies(); setze(); });
  setze();
}
