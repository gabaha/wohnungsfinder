# Wohnungsfinder

Eine kleine Website, mit der eine Familie gemeinsam eine Mietwohnung sucht. Alle Wohnungen stehen in einer Rangliste, jede mit Fotos, Grundriss, Kosten, Vor- und Nachteilen, Notizen und Besichtigungsterminen.

Die Seite läuft auf dem eigenen Rechner. Wohnungen, Fotos und Notizen liegen in einem eigenen Datenordner und gehören nicht zu diesem Projekt.

## Was sie kann

- **Rangliste** nach Punkten oder in eigener Reihenfolge, mit Platzwahl an jeder Wohnung. Wie wichtig Miete, Lift, Lage und die anderen Kriterien sind, lässt sich einstellen.
- **Karte** von Google Maps bei jeder Wohnung, ein Tipp öffnet die App. Dazu Gehzeiten zu Zentrum, Supermarkt, Hausarzt und Apotheke, die Steigung am Weg und die Hochwasserzone.
- **Sommer und Winter**: Wird es heiß, hält es warm, und warum? Ein Dachgeschoss ohne Klimaanlage ist eigens markiert.
- **Bequem und sicher**: Prüfliste für das Wohnen im Alter, von den Stufen bis zur Dusche, mit Merkzettel für die Besichtigung.
- **Orte zum Anhaken**: nur bestimmte Orte oder Stadtteile zeigen, in allen Listen und im Ausdruck. Die Auswahl merkt sich jedes Gerät für sich.
- **Vergleich** der Top 10 als Tabelle, mit Preis pro m² und Markierung des besten Werts.
- **Link einfügen**: Eckdaten und Fotos von willhaben sind sofort da.
- **Online-Prüfung**: einmal am Tag, ob die Inserate noch da sind und ob sich der Preis geändert hat.
- **Neu gefunden**: eigene Liste für die Funde einer automatischen Suche.
- **Alles bearbeitbar**: Werte antippen und ändern, eigene Felder, Fotos und Grundrisse hochladen, Löschen rückgängig machen.
- **Termine** mit Kalenderdatei und den offenen Fragen für die Besichtigung.
- **Hell und dunkel**: folgt der Einstellung des Geräts, ein Knopf oben schaltet um. Gedruckt wird immer hell.
- **Drucken**: eine Übersicht und danach jede Wohnung auf einer A4-Seite, auch als PDF.

## Starten

Benötigt wird nur Node.js ab Version 22.13. Es gibt keine weiteren Pakete und keinen Build.

```sh
npm start
```

Danach läuft die Seite auf http://127.0.0.1:3340.

| Variable | Bedeutung | Standard |
|---|---|---|
| `WOHNUNG_DATA_DIR` | Ordner für Datenbank, Fotos und Sicherungen | `./daten` |
| `PORT` | Port der Seite, nur auf diesem Rechner erreichbar | `3340` |
| `WOHNUNG_HOSTS` | erlaubte Adressen hinter einem Proxy, mit Beistrich getrennt | alle |
| `WOHNUNG_AUSSEN_PORT` | Port für den zweiten Eingang mit Zugangscode | aus |
| `WOHNUNG_CODE` | Zugangscode dafür, mindestens 8 Zeichen | aus |
| `WOHNUNG_AUSSEN_HOSTS` | erlaubte Adressen für den zweiten Eingang | alle |
| `WOHNUNG_LINK` | Adresse, die im geteilten Link steht | aus |

**Wichtig:** Der erste Eingang hat keine Anmeldung. Stelle ihn nur in ein privates Netz, etwa über Tailscale. Für einen Link nach außen ist der zweite Eingang mit Zugangscode gedacht.

## Mit der Familie teilen

Der zweite Eingang lässt nur Geräte mit Zugangscode herein. Er braucht eine öffentliche Adresse mit https, zum Beispiel über Tailscale Funnel oder einen Cloudflare Tunnel. Unter der Rangliste gibt es dann einen Knopf, der den Link verschickt. Der Link öffnet die Seite direkt, niemand muss etwas eintippen: Der Code steckt hinter dem `#`. Dieser Teil der Adresse wird beim Laden nicht übertragen, erst die Seite selbst meldet das Gerät damit an.

Über den geteilten Link kann man alles ansehen und bearbeiten. Zwei Dinge gehen nur im eigenen Netz, weil sie ein Dienst auf dem Rechner ausführt: freie Aufträge und Portfolios von unbekannten Seiten.

`deploy/github-pages/index.html` ist eine kleine Startseite für GitHub Pages. Sie prüft, ob der eigene Rechner erreichbar ist, und öffnet dann den Wohnungsfinder. So bleibt der Link gleich, auch wenn sich die Adresse dahinter ändert.

`deploy/wohnungsfinder.service` ist eine Vorlage für systemd.

## Automatische Aufbereitung

Eingefügte Links und Wünsche landen in einer Auftragsliste. Ein eigener Dienst oder Assistent kann sie über die Kommandozeile abarbeiten:

```sh
node cli.js gate                    # offene Aufträge holen
node cli.js zeig <id>               # alle Angaben einer Wohnung
node cli.js setz <id> felder.json   # Angaben eintragen
node cli.js skizze <id> plan.json   # Grundriss aus einer Raumliste zeichnen
node cli.js wege <id>               # Gehzeiten, Steigung und Hochwasserzone berechnen
node cli.js fertig <auftrag> "Fertig."
```

`node cli.js` zeigt alle Befehle, `node cli.js felder` alle Felder. Ohne diesen Dienst funktioniert die Seite genauso, dann ergänzt man Grundriss sowie Vor- und Nachteile selbst.

Die Wege brauchen ein Zentrum je Ort. `node cli.js einstellung zentren datei.json` trägt es ein, zum Beispiel `{"Musterstadt": [48.1, 14.2]}`. Hausärzte kommen aus OpenStreetMap, dort fehlen manche oder sind veraltet. Eine eigene geprüfte Liste geht vor: `node cli.js einstellung aerzte datei.json` mit `[{"name": "Dr. Muster", "lat": 48.1, "lon": 14.2}]`.

`zeig` nennt unter `nochPruefen`, was im Alter besonders zählt und noch niemand in Text, Fotos und Plan nachgesehen hat.

## Tägliche Prüfung

Am besten einmal am Tag über Cron:

```sh
45 5 * * * cd /opt/wohnungsfinder && WOHNUNG_DATA_DIR=/var/lib/wohnungsfinder node cli.js pruefen
```

Verschwundene Inserate bleiben in der Liste und werden rot markiert. Erkannt werden Fehlerseiten, Weiterleitungen auf die Übersicht und Hinweise wie „nicht gefunden“. Seiten, die sich so nicht eindeutig prüfen lassen, listet der Befehl zum Nachsehen auf.

## Sicherung

Alle sechs Stunden schreibt die Seite den Stand nach `sicherung/<Datum>.json` im Datenordner und behält die letzten 30 Tage. Zum Wiederherstellen den Ordner `bilder` in einen leeren Datenordner kopieren und die Sicherung einspielen:

```sh
WOHNUNG_DATA_DIR=./neu node cli.js wiederherstellen sicherung/2026-01-31.json
```

## Prüfen

```sh
npm test
```

## Quellen

Wege, Geschäfte und Adressen: © OpenStreetMap-Mitwirkende. Karte: Google Maps. Höhen: Geländemodell von geoland.at über voibos und basemap.at. Hochwasserzonen: Risikogebiete HQ300 des Bundes (INSPIRE). Steigung und Hochwasserzone gelten nur für Österreich. Oberfläche: Preact und htm (MIT beziehungsweise Apache 2.0). Fotos und Texte aus Inseraten gehören den Anbietern und sind nur für die private Suche gedacht.
