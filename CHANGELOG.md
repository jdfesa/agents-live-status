# Changelog

## 1.16.4 (2026-12-31)

- **Fixed:** the roadmap could show 100% while its final phase was still running, once all its steps were checked off.

## 1.16.3 (2026-12-31)

- **Better:** the worktree an agent works in stands before its task, so that a narrow panel no longer cuts it off.

## 1.16.2 (2026-12-31)

- **Changed (Linux):** "Left in other tools" lists Codex and Gemini alone. The Claude and GPT models that Antigravity lends are left out.

## 1.16.1 (2026-12-31)

- **Fixed (Linux):** in kitty and Ghostty the panel could stay text, without figures, bars and pictures, until the next reload. It tried only once whether the terminal shows pictures, and that try could be broken off by the next drawing.

## 1.16.0 (2026-12-31)

- **New (Linux):** a card at the end of the panel says what is left of your plans in Codex and Antigravity, for 5 hours and for the week, whether they are at work or not. It shows the programs you are signed in to, and asks them every five minutes. Asking uses nothing of a plan.

## 1.15.0 (2026-12-31)

- **New:** every agent at work is listed, however many they are and whichever program they belong to; it used to stop at eight. In a terminal the mouse wheel scrolls the panel when they do not fit.
- **New:** each agent's line says which model it runs on and at what effort, Claude's own as well as those of Codex and Antigravity. Where room is short the effort stays.
- **New:** the agents of Codex and Antigravity show their trade, as Claude's do, and are Clawds too, each in the shirt of its program. The logos are gone.
- **Better:** each program's card is tinted in its color, bars are thinner, small gray text is easier to read, and the percentage stands beside the time left.
- **Changed (terminal):** the project's picture stays when the panel is full, since it now scrolls.

## 1.14.1 (2026-12-31)

- **Better:** new tones, two soft wooden notes in tune, in place of the bell that clanked. They were made for this plugin.

## 1.14.0 (2026-12-31)

- **Changed:** the plugin is called Agents Live Status, and its marketplace `agents-live-status`. The plugin itself is still `live-status`, and so is its command. If you had this fork before, run `claude plugin marketplace remove claude-live-status` and install it again.
- **New (Linux):** Antigravity's command line has a card of its own, as Codex has: each conversation in the project with its task, what it does and its worktree, and the agents it starts itself. The panel only reads the records in `~/.gemini/antigravity-cli`.
- **Fixed:** without a road map the project's picture was always cut to three fifths of its height.
- **Fixed:** when an agent reported back, its message was shown as Claude's task.
- **Changed:** the panel, the manual and the code are in English alone. `/live-status en`, `de` and `auto` are gone, and so are the German keys and file name of the road map: write `docs/roadmap.json` with `phases`, `name`, `state`, `hours` and `steps`.

## 1.13.0 (2026-12-31)

- **New (Linux):** Codex sessions at work in the project, or in another worktree of its repository, have a card of their own with the Codex logo: their task, what they do and the time left. The panel only reads the records Codex keeps in `~/.codex`.
- **New:** an agent that works in a git worktree of its own shows which one, Claude's agents as well as Codex sessions.

## 1.12.0 (2026-12-30)

- **New (Linux):** kitty and Ghostty show the cards of the desktop app instead of text, with their buttons and the project's pictures.
- **Fixed (Linux):** the tone is now heard.
- **New (terminal):** where the panel is text, "Tone on" beside "Agents" turns the tone off.
- **Better (terminal):** between 110 and 144 columns the panel opens with your first message; it used to wait unseen.
- **Fixed (terminal):** where the panel was waiting for a wider terminal, the first `/live-status` said "hidden" and showed nothing.

## 1.11.1 (2026-12-28)

- **Better (Windows):** a large folder is looked through less often for pictures, as on a Mac, and so takes far less of the processor.

## 1.11.0 (2026-12-28)

- **Changed (Windows and Mac):** the picture card now shows in every project, also without git or Unreal; where there is no picture it says so. The home folder itself and whole drives are not searched.
- **Fixed:** after a change to a folder without pictures, those of the folder before no longer stay.
- **Better (Mac):** a large folder is looked through less often.
- Linux is unchanged.

## 1.10.1 (2026-12-28)

- **Fixed (Windows):** the cards now fit the panel at any width. They were a little too wide, so that text could be cut off at the right, and on a very wide panel they stopped at 720 pixels.
- **Better (Windows):** the margins at the left and the right of the cards are now narrow and equally wide, and the small arrows stand on the card.
- Mac and Linux are unchanged.

## 1.10.0 (2026-12-28)

The plugin now has full Mac support.

- **New (Mac):** project pictures now show on a Mac too.
- **Fixed (Mac):** on a very wide panel the cards no longer stop at 720 pixels.
- Windows and Linux are unchanged.

## 1.9.2 (2026-12-28)

- **Fixed (Mac):** the cards left a wide gap to the right edge of the panel. Windows and Linux are unchanged.

## 1.9.1 (2026-12-28)

- **Fixed:** an agent that ended while the plugin was reloading stayed "at work" in the panel for ever, and the tone at the end of a task stayed silent. The panel now checks its list against the agents that really run, after each reload and with each new task.
- **Fixed:** a tool call that ended unheard no longer counts as running in the next task.
- **Faster:** the road map file is no longer looked for after calls that only read or search.
- Tidied up: less duplicate code, no more type warnings, and a new test for the first fix.

## 1.9.0 (2026-12-28)

- **Removed:** the file tree with its "Files" pane, the command `/filetree` and all of its settings. The panel never needed it. If you want it, install [filetree](https://github.com/data-goblin/claude-code-filetree) by Kurt Buhler.
