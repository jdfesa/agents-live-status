# Agents Live Status

A side panel for Claude Code, the lead of your agents. It shows who is working, on what, and how long it will take: Claude's own agents, and those of Codex and Antigravity.

![The panel with Claude alone, and with Claude, Codex and Antigravity building a game together](images/live-status.png)

*Drawn by the plugin's own code from example data; the scenes of the game were made with Antigravity. A community plugin, not made by Anthropic.*

This is a fork of [Claude Live Status](https://github.com/kromminga15-prog/Claude-Live-Status) by Cyberbot, made for the Linux terminal. It adds:

- the same cards in **kitty and Ghostty**, where the original shows text on Linux,
- the agents of **other companies** beside Claude's, each program with its own card and color, and Clawd in its shirt,
- the **git worktree** each agent works in, when it has one of its own.

## Install

In Claude Code:

```
/plugin install live-status --marketplace jdfesa/agents-live-status
```

On Linux, first install what the cards, the pictures and the tone need. On Debian and Ubuntu:

```
sudo apt install libgdk-pixbuf2.0-bin librsvg2-common imagemagick pulseaudio-utils
```

In a terminal:

```
claude plugin install live-status --marketplace jdfesa/agents-live-status
```

In the desktop app: **+** next to the prompt box → **Plugins** → **Add marketplace** → `jdfesa/agents-live-status` → **Add plugin**.

If you have the original installed, remove it first, since both are the plugin `live-status`: `claude plugin marketplace remove claude-live-status`.

## What's new in 1.16

- Every agent at work is listed, however many they are and whichever program they belong to. In a terminal the mouse wheel scrolls the panel when they do not fit.
- Each agent shows its trade, its model and its effort, those of Codex and Antigravity too.
- The agents of Codex and Antigravity are Clawds as well, each in the shirt of its program, and each card is tinted in its program's color.
- On Linux, a card at the end says what is left of your plans for Codex and Gemini, even while you do not use them.
- On Linux, the panel in kitty and Ghostty no longer stays plain text after a reload.

<img src="images/kitty-agents.png" width="450" alt="The panel as kitty shows it: Claude with two agents, Codex with three and Antigravity with two, each with its trade, model, effort and worktree, and at the end what is left of Codex and Gemini">

All changes: [CHANGELOG](CHANGELOG.md).

To update, run both commands, then restart Claude Code:

```
claude plugin marketplace update agents-live-status
claude plugin update live-status@agents-live-status
```

## What the panel shows

- **Usage limits:** 5 hours and week, when they reset, and whether they last at your pace.
- **Agents:** everyone at work, each with an animated figure for its trade, what it is doing, the model and its effort, for how long, and an estimate of the time left. When they do not fit, scroll.
- **Other programs' agents:** a card for each program with sessions in this project. Today these are Codex and Antigravity, on Linux.
- **Left in other tools:** how much of your plans for Codex and for Gemini in Antigravity is left and when it starts anew, even while you do not use them. On Linux, for the programs you are signed in to.
- **Worktrees:** an agent in a git worktree of its own shows which one.
- **Steps** of the current task: done, running and still to come.
- **Suggestions** the agents had along the way. Pick some and they go into your prompt box; you send them yourself.
- **The newest picture** of your project. Leaf through the last twelve, or click one to open it in full size.
- **Road map** of the whole project, with the hours still ahead. When a phase waits for your approval, a card with a button shows up.

A short tone sounds when Claude is done or needs you. The bell at the top of Claude's card turns it off.

## Arrange it your way

The two small arrows at the top right of each card move it up or down. The order is kept for all sessions.

| Command | What it does |
|---|---|
| `/live-status` | shows or hides the panel; `/reload-plugins` brings it back too |
| `/live-status reset` | puts the cards back in their first order |

## Your road map

Put a file `docs/roadmap.json` into your project. The panel follows it as it changes.

```json
{
  "goal": "A playable demo of 30 minutes",
  "phases": [
    { "name": "Phase 1: Movement", "state": "done" },
    { "name": "Phase 2: Combat", "state": "review" },
    {
      "name": "Phase 3: Open world",
      "state": "running",
      "hours": [4, 6],
      "steps": [{ "name": "Terrain", "done": true }, { "name": "Castle" }]
    },
    { "name": "Phase 4: Release", "state": "open", "hours": [2, 3] }
  ]
}
```

`state` is `done`, `review` (waits for your approval), `running` or `open`. Without such a file the card is left out.

## Good to know

- **On Linux** it is made for the terminal. In kitty and Ghostty you see the cards of the desktop app, except that the figures stand still, the clocks go on every five seconds and Clawd above the prompt box is missing; any other terminal shows the text. The cards need `gdk-pixbuf-thumbnailer` with SVG support (on Debian and Ubuntu the packages `libgdk-pixbuf2.0-bin` and `librsvg2-common`), the project's pictures ImageMagick, and the tone `paplay`, `pw-play` or `aplay`. The panel opens by itself from 144 columns, and from 110 with your first message; `/live-status` opens it at any width.
- **Codex on Linux:** a card of its own shows the Codex sessions that work in the project's folder or in another worktree of its repository, however they were started. For that it reads the records Codex keeps in `~/.codex/sessions` (or `CODEX_HOME`); it asks nothing of Codex and costs no tokens. What Codex does appears once each step is over.
- **What is left in other tools:** every five minutes the plugin runs `codex app-server` and `agy usage`, which ask their own companies with the account you are signed in with. No model is called, so nothing of your plans is used. Only the limits are kept, and only while the session runs.
- **Antigravity on Linux:** the same for its command line, `agy`, from the records in `~/.gemini/antigravity-cli`. The agents a conversation starts are listed too, each with its worktree. Its desktop app is not followed.
- In the **desktop app on Windows and on a Mac** it works as the original does. Terminals there and other surfaces show the same content as text, without the arrows for the order.
- **Project pictures** are found in every folder but your home folder and whole drives. A small script that runs along (PowerShell on Windows, zsh on a Mac, bash on Linux) looks for them in your project folder. The pictures stay on your computer.
- **Agents are asked to report.** The plugin adds a short note to each subagent's task, asking for a progress line and optional suggestions. That is where the percentages come from, and it costs a few extra tokens for each agent.
- The time left is an estimate.

## What else is in it

- **The look of the cards**, tinted in the color of each program, after a design by Gemini in Antigravity, which also drew the scenes of the game in the pictures above.
- **Clawd above the prompt box**, taken from [busy-clawd 1.3.3](https://github.com/samyin999/busy-clawd) by samyin999.

If you already have busy-clawd installed, turn it off, or Clawd will be there twice.

The file tree that came with it up to version 1.8.0 is gone. If you want it, install [filetree](https://github.com/data-goblin/claude-code-filetree) by Kurt Buhler.
