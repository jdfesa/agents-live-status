# Claude Live Status

Ein Seitenpanel für Claude Code: Es zeigt, wer gerade arbeitet, woran und wie lange noch. Auf Deutsch und Englisch. [English manual](README.md)

![Das Panel mit Claude allein und mit Claude und Codex bei der Arbeit](images/live-status.de.png)

*Beispieldaten. Ein Plugin aus der Community, nicht von Anthropic.*

Das hier ist ein Fork von [Claude Live Status](https://github.com/kromminga15-prog/Claude-Live-Status) von Cyberbot, gemacht für das Linux-Terminal. Neu darin:

- dieselben Karten in **kitty und Ghostty**, wo das Original unter Linux Text zeigt,
- die Agenten **anderer Anbieter** neben denen von Claude, jedes Programm mit eigener Karte, Farbe und Logo,
- der **Git-Worktree**, in dem ein Agent arbeitet, wenn er einen eigenen hat.

## Installieren

In Claude Code:

```
/plugin install live-status --marketplace jdfesa/agents-live-status
```

Unter Linux zuerst installieren, was Karten, Bilder und Ton brauchen. Unter Debian und Ubuntu:

```
sudo apt install libgdk-pixbuf2.0-bin librsvg2-common imagemagick pulseaudio-utils
```

Im Terminal:

```
claude plugin install live-status --marketplace jdfesa/agents-live-status
```

In der Desktop-App: **+** neben dem Eingabefeld → **Plugins** → **Add marketplace** → `jdfesa/agents-live-status` → **Add plugin**.

Ist das Original installiert, entferne es vorher, denn beide heißen gleich: `claude plugin marketplace remove claude-live-status`.

## Neu in 1.13.0

- Unter Linux haben Codex-Sitzungen, die im Projekt arbeiten, eine eigene Karte.
- Ein Agent, der in einem eigenen Git-Worktree arbeitet, zeigt, in welchem.
- Unter Linux zeigen kitty und Ghostty das Panel mit den Karten der Desktop-App, auch mit den Bildern des Projekts, und der Hinweiston ist zu hören.
- In einem schmalen Terminal zeigt schon das erste `/live-status` das Panel; bisher hieß es „ausgeblendet“.

![Das Panel in kitty, mit einer Karte für Claude und einer für Codex](images/kitty-codex.png)

Alle Änderungen: [CHANGELOG](CHANGELOG.md).

Zum Aktualisieren beide Befehle ausführen, danach Claude Code neu starten:

```
claude plugin marketplace update claude-live-status
claude plugin update live-status@claude-live-status
```

## Was das Panel zeigt

- **Nutzungslimit:** 5 Stunden und Woche, wann sie neu starten und ob sie bei deinem Tempo reichen.
- **Agenten:** für jedes Fach eine animierte Figur, was sie gerade tut, wie lange schon und ungefähr wie lange noch.
- **Agenten anderer Programme:** eine Karte für jedes Programm, das in diesem Projekt arbeitet. Bisher ist das Codex, unter Linux.
- **Worktrees:** Ein Agent in einem eigenen Git-Worktree zeigt, in welchem.
- **Schritte** der Aufgabe: geschafft, in Arbeit und noch offen.
- **Vorschläge**, die den Agenten unterwegs kamen. Was du auswählst, kommt ins Eingabefeld; abschicken musst du es selbst.
- **Das neueste Bild** aus deinem Projekt. Du kannst durch die letzten zwölf blättern, ein Klick öffnet ein Bild groß.
- **Fahrplan** für das ganze Projekt mit den Stunden, die noch kommen. Wartet eine Phase auf deine Abnahme, erscheint eine Karte mit Knopf.

Ein kurzer Ton erklingt, wenn Claude fertig ist oder dich braucht. Die Glocke oben auf Claudes Karte schaltet ihn aus.

## Selbst sortieren

Die zwei kleinen Pfeile rechts oben an jeder Karte schieben sie nach oben oder unten. Die Reihenfolge gilt für alle Sitzungen.

| Befehl | Was er tut |
|---|---|
| `/live-status` | blendet das Panel ein oder aus; auch `/reload-plugins` holt es zurück |
| `/live-status de`, `en`, `auto` | stellt die Sprache ein |
| `/live-status reset` | stellt die ursprüngliche Reihenfolge wieder her |

## Dein Fahrplan

Leg eine Datei `docs/roadmap.json` in dein Projekt, das Beispiel steht in der [englischen Anleitung](README.md#your-road-map). Auf Deutsch geht auch `Docs/fahrplan.json` mit `ziel`, `phasen`, `stand` (`fertig`, `abnahme`, `läuft`, `offen`), `stunden` und `schritte`. Ohne Datei fehlt die Karte.

## Gut zu wissen

- **Unter Linux** ist es für das Terminal gemacht. In kitty und Ghostty siehst du die Karten der Desktop-App, nur stehen die Figuren still, die Uhren gehen alle fünf Sekunden weiter, und Clawd über dem Eingabefeld fehlt; jedes andere Terminal zeigt den Text. Die Karten brauchen `gdk-pixbuf-thumbnailer` mit SVG-Unterstützung (unter Debian und Ubuntu die Pakete `libgdk-pixbuf2.0-bin` und `librsvg2-common`), die Bilder des Projekts ImageMagick und der Hinweiston `paplay`, `pw-play` oder `aplay`. Von selbst öffnet sich das Panel ab 144 Spalten, und ab 110 mit deiner ersten Nachricht; `/live-status` öffnet es bei jeder Breite.
- **Codex unter Linux:** Eine eigene Karte zeigt die Codex-Sitzungen, die im Ordner des Projekts oder in einem anderen Worktree seines Repositorys arbeiten, egal wie sie gestartet wurden. Dafür liest es die Aufzeichnungen, die Codex in `~/.codex/sessions` (oder `CODEX_HOME`) ablegt; es fragt Codex nichts und kostet keine Tokens. Was Codex tut, erscheint, sobald ein Schritt vorbei ist.
- In der **Desktop-App unter Windows und auf dem Mac** läuft es wie das Original. Das Terminal dort und andere Oberflächen zeigen denselben Inhalt als Text, ohne die Pfeile für die Reihenfolge.
- **Projektbilder** findet es in jedem Ordner außer deinem Benutzerordner und ganzen Laufwerken. Ein mitlaufendes Skript (PowerShell unter Windows, zsh auf dem Mac, bash unter Linux) sucht sie in deinem Projektordner. Die Bilder bleiben auf deinem Rechner.
- **Agenten werden um Auskunft gebeten.** Das Plugin hängt an jeden Auftrag eines Unteragenten eine kurze Notiz mit der Bitte um eine Fortschrittszeile und mögliche Vorschläge. Daher kommen die Prozente, und das kostet je Agent ein paar zusätzliche Tokens.
- Die Restzeit ist eine Schätzung.

## Was noch dabei ist

- **Clawd über dem Eingabefeld**, übernommen aus [busy-clawd 1.3.3](https://github.com/samyin999/busy-clawd) von samyin999.

Hast du busy-clawd schon installiert, schalte es aus, sonst ist Clawd doppelt da.

Den Dateibaum, der bis Version 1.8.0 dabei war, gibt es hier nicht mehr. Wer ihn möchte, installiert [filetree](https://github.com/data-goblin/claude-code-filetree) von Kurt Buhler.

## Lizenz

MIT, siehe [LICENSE](LICENSE). Auch Clawd und einige Hilfsfunktionen aus filetree (`hooks/system.ts`) stehen unter der MIT-Lizenz, siehe [licenses](licenses). Die Logos anderer Programme stammen aus [lobe-icons](https://github.com/lobehub/lobe-icons) (MIT); sie gehören ihren Inhabern und sagen nur, welches Programm gemeint ist. Die Töne sind aus „100 CC0 SFX“ von rubberduck geschnitten (OpenGameArt, CC0).
