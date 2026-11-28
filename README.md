# Moos & Holz

Ein dunkler Look für die Claude-Desktop-App: ein Fluss im Wald bei Sonnenuntergang als Hintergrund, dazu Nachtblau, Blaugrün und das Orange des Abendhimmels für die Oberfläche.

Das Hintergrundbild ist eine eigene Illustration des Besitzers, in Farbflächen umgewandelt (`hooks/bild.ts`).

## Was der Mod macht

- **Farben und Schrift:** dunkle grüne Flächen, helle Schrift, Akzente in Holz-Honig. Deine Nachrichten liegen auf dunklem Nussbaum, Claudes Antworten auf einer ruhigen grünen Karte.
- **Tageszeiten:** Morgennebel (5–10 Uhr), Waldlicht (10–17 Uhr), Laternenabend (17–22 Uhr) und Kaminnacht (22–5 Uhr), nach deutscher Uhrzeit. Alle bleiben dunkel und warm.
- **Statuszeile über dem Eingabefeld:** begrüßt dich zur Tageszeit, zeigt beim Arbeiten ein wechselndes Wort wie „Clauding“ mit der Zeit und zählt den Fokus-Timer herunter.
- **Wald-Wörter:** Die Arbeitszeile der App sagt „Schnitzt“, „Zählt Jahresringe“ oder „Schürt das Feuer“, wo sie sonst keine Worte hat.
- **Sonnenlauf und Jahreszeiten:** Das Licht wandert über den Tag von links nach rechts, und jede Jahreszeit legt einen eigenen Schimmer über den Raum; im Winter liegt Reif auf dem Holz.
- **Rechtsklick-Menü:** Tageszeit wechseln, Fokus-Modus und Fokus-Timer ohne Befehl.
- **Fokus-Modus:** schaltet jede Bewegung und das Kaminknistern ab.
- **Klänge:** leises Kaminknistern und kurze Holztöne beim Senden, bei Rückfragen, am Ende und bei Fehlern. Sie spielen nur, wenn du den Lautsprecher im Fenstertitel einschaltest.
- **Seitenleiste:** Schalter für Tageszeit und Fokus.

## Befehle

| Befehl | Wirkung |
| --- | --- |
| `/holz` | zeigt, was gerade eingestellt ist |
| `/holz morgen`, `tag`, `abend`, `nacht` | legt eine Tageszeit fest |
| `/holz auto` | folgt wieder der Uhrzeit |
| `/holz fokus` | Fokus-Modus an oder aus (`fokus an`, `fokus aus`) |
| `/holz timer 25` | Fokus-Timer in Minuten (`timer aus` stoppt ihn) |
| `/holz jahreszeit herbst` | legt die Jahreszeit fest (`frühling`, `sommer`, `winter`, `auto`) |
| `/holz name Alex` | Name für die Begrüßung |
| `/holz panel` | öffnet die Seitenleiste |

## Installation

Am Prompt einer Terminal-Sitzung:

```
/plugin install moos-und-holz --marketplace julianhoffmeyer-cell/Moos-Holz-Claude-look
```

In der Desktop-App: auf + neben dem Eingabefeld klicken, dann Plugins, Add marketplace mit `julianhoffmeyer-cell/Moos-Holz-Claude-look`, dann Add plugin.

Der Look zeichnet in der Desktop- und der Mobil-App. Im Terminal erscheint nur die Statusleiste.
