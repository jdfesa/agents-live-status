# AGENTS.md

## File and directory names

- Write directory names and file names in English.
- Use lowercase, and kebab-case when a name has more than one word. Dot-separated suffixes such as `.test.tsx` or a language code (`README.de.md`) are fine.
- Exception: files whose usual name is in capitals keep it, such as `AGENTS.md`, `README.md`, `CHANGELOG.md` and `LICENSE`.

| Good | Bad |
|------|-----|
| `photo-linux.sh` | `photoLinux.sh`, `photo_linux.sh` |
| `register.test.tsx` | `Register.test.tsx` |
| `sounds/` | `sonidos/`, `Sounds/` |

## Branches

- Always work on a separate branch, never directly on `main`. Example: `linux-terminal-support`.

## Commits and pull requests

- Write commit messages in English, following [Conventional Commits](https://www.conventionalcommits.org/). Example: `fix: keep the picture card visible in narrow terminals`.
- Write pull request titles in English, following Conventional Commits too. Example: `feat: show pictures and play sounds in Linux terminals`.
