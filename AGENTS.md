# AGENTS.md

## Language

- Everything here is in English: documentation, texts of the interface, names in the code, comments and tests. The original plugin is in German too: translate what you take over from it.

## File and directory names

- Write directory names and file names in English.
- Use lowercase, and kebab-case when a name has more than one word. Dot-separated suffixes such as `.test.tsx` are fine.
- Exception: files whose usual name is in capitals keep it, such as `AGENTS.md`, `README.md`, `CHANGELOG.md` and `LICENSE`.

| Good | Bad |
|------|-----|
| `photo-linux.sh` | `photoLinux.sh`, `photo_linux.sh` |
| `panel.test.tsx` | `Panel.test.tsx` |
| `sounds/` | `sonidos/`, `Sounds/` |

## Code

- One file, one job. Say that job in the comment at the top of the file. A file that needs an "and" there is two files.
- Aim for less than 200 lines a file. Split before you add to one that is longer. `hooks/clawd/` is the exception: it comes from another project, and is kept as it is there.
- Keep what is worked out (pure functions from values to values or drawings) apart from what talks to Claude Code (functions that take `$`).
- Put a test beside what it tests: `hooks/plan.ts` and `hooks/plan.test.tsx`. What tests share is in `hooks/test-kit.ts`.
- Run `claude plugin test .`, `bash hooks/photo-linux.test.sh`, `bash hooks/programs/follow-linux.test.sh`, `bash hooks/programs/quota-linux.test.sh` and `claude plugin validate .` before each commit.

Where things are, in `hooks/`:

| Path | Job |
|------|-----|
| `register.tsx` | names the parts, and nothing else |
| `state.ts` | what the session does right now: turn, calls, steps, agents, limits |
| `events/` | hears Claude Code, and changes that state |
| `agents/` | what an agent is, how far it is, and its figure |
| `panel/` | draws: `view.ts` gathers once, then `cards.tsx` or `text.tsx` |
| `programs/` | the agents of other programs: `brands.ts` has name, color and shirt, `follow.ts` hears `follow-linux.sh`, and each program has a reader (`codex.ts`) and its part of the script (`codex.sh`). `quotas.ts` asks `quota-linux.sh` what is left of their plans |
| `draw.ts` | the drawing helpers every card uses |

Two rules of the engine, or the plugin does not load:

- `$` may only be handed to a function declared with `function`, not to an arrow function.
- `read` and `update` take an atom declared in the same file. So the file that owns a value exports functions for it, such as `callsNow($)` and `changeCalls($, …)`.

## Branches

- Always work on a separate branch, never directly on `main`. Example: `linux-terminal-support`.

## Commits and pull requests

- Write commit messages in English, following [Conventional Commits](https://www.conventionalcommits.org/). Example: `fix: keep the picture card visible in narrow terminals`.
- Write pull request titles in English, following Conventional Commits too. Example: `feat: show pictures and play sounds in Linux terminals`.
- Sign the commits you had a part in: end the message with one line for each agent whose work is in it, and for no other. GitHub then lists them as contributors, with their logos. These are the accounts of the companies themselves:

| Agent | Line |
|-------|------|
| Claude | `Co-Authored-By: Claude <noreply@anthropic.com>`, with the model after the name |
| Codex | `Co-Authored-By: Codex <noreply@openai.com>` |
| Gemini, in Antigravity | `Co-Authored-By: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>` |
