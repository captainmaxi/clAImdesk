# ClaimDesk

Webbasierter Prototyp für die Abwicklung von Gebäudeschäden als Tickets.

## Funktionen

- Dashboard mit synthetischen Schadensfällen und Ampel-Priorisierung
- Manuelle Anlage neuer Tickets
- Sechs unabhängig bearbeitbare Arbeitsschritte: Schadenmeldung, Leckortung, Reparatur, Trocknung, Wiederherstellung und Schadenabschluss
- Parallele Schritte mit eigenem Status, Startdatum, Gewerke, Kosten und Zahlungsstatus
- Universelle Fristen in den Einstellungen und individuelle Fristen pro Ticket und Schritt
- Kostenvoranschläge, Freigabeschwelle und Freigabestatus
- Lokale Speicherung der synthetischen Daten im Browser

## Start

```bash
npm start
```

Die Anwendung ist anschließend unter `http://127.0.0.1:8000` erreichbar. Es werden keine Pakete oder externen Dienste benötigt.

## Prüfungen

```bash
npm test
npm run check
```

## Fachlogik

Universelle Fristen werden als Tage ab dem Startdatum des jeweiligen Arbeitsschritts berechnet. Ein individueller Fristwert im Ticket überschreibt diesen Default. Die Ticket-Ampel zeigt Rot bei überfälligen Schritten oder abgelehnten Kostenvoranschlägen, Gelb bei bevorstehenden Fristen oder ausstehenden Kostenvoranschlägen und Grün bei keinen kritischen Punkten. Ab der konfigurierten Freigabeschwelle wird ein Kostenvoranschlag benötigt.

## Daten

Alle Inhalte sind synthetisch. Änderungen werden ausschließlich im `localStorage` des Browsers unter `claimdesk-state-v1` gespeichert.

## Standalone-Version

Die Datei `claimdesk-standalone.html` ist eine statische Momentaufnahme des aktuellen Prototyps ohne Node.js und Server. Auf GitHub herunterladen und direkt im Browser öffnen.
