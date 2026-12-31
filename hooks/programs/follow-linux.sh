# Follows what other programs' agents do in this project, from the records those programs keep, and hands on what the
# panel shows, one line each:
#   <program> <tab> session <tab> its worktree, where that is not the project's own <tab> one record as JSON
#   <program> <tab> session <tab> its worktree <tab> END      once the program behind it is gone, whether it said so or not
# A session belongs to the project where its folder is within it, or is another worktree of the same repository.
# Only reads. Runs until the panel ends it, or until the program that started it is gone.
# Usage: bash follow-linux.sh <folder> [rounds]
#
# A program is known by four functions, in a file of its own beside this one:
#   <program>_files          its records of the last hours: session <tab> file
#   <program>_folder         session, file -> the folder that session works in, or nothing while that is not known
#   <program>_is_open        session, file -> whether the program still has it
#   <program>_lean           a filter: of the records only those the panel reads, without what is long
export LC_ALL=C

root=$(realpath -- "$1") || exit 1
rounds=${2:-0}
every=2
here=$(dirname -- "$(realpath -- "${BASH_SOURCE[0]}")")
programs=()
for program in codex antigravity; do
  . "$here/$program.sh" && programs+=("$program")
done
(( ${#programs[@]} )) || exit 0

trap 'kill $! 2>/dev/null; exit 0' INT TERM HUP
renice -n 10 $$ >/dev/null 2>&1

repo_of() { git -C "$1" rev-parse --path-format=absolute --git-common-dir 2>/dev/null; }
own=$(repo_of "$root")
top_of() { git -C "$1" rev-parse --show-toplevel 2>/dev/null; }
top=$(top_of "$root")

is_here() {
  [[ $1/ == "$root"/* ]] && return 0
  [[ -n $own && $(repo_of "$1") == "$own" ]]
}

# By program and session: how much of the file was told, whether it belongs here, whether it is under way, its worktree.
declare -A upto here_is alive tree
follow() {
  local program=$1 id=$2 file=$3 key="$1 $2" cwd at from size
  [[ $id =~ ^[0-9a-f-]{36}$ && ${here_is[$key]} != no ]] || return 0
  if [[ -z ${here_is[$key]} ]]; then
    cwd=$("${program}_folder" "$id" "$file")
    # Not written out yet: the next round takes it.
    [[ -n $cwd ]] || return 0
    if is_here "$cwd"; then here_is[$key]=yes; else here_is[$key]=no; return 0; fi
    at=$(top_of "$cwd")
    # Goes into a line, and there into a replacement of sed's.
    [[ $at == "$top" ]] || tree[$key]=$(basename -- "$at" | tr -d '\t\n' | sed 's/[\\/&]/\\&/g')
    # Over before the panel began to look: only what comes from now on counts.
    if (( round == 1 )) && ! "${program}_is_open" "$id" "$file"; then upto[$key]=$(stat -c %s "$file"); return 0; fi
  fi
  from=${upto[$key]:-0}
  size=$(stat -c %s "$file") || return 0
  # Whole lines only.
  if (( size > from )) && [[ $(tail -c "+$size" "$file" | head -c 1 | wc -l) == 1 ]]; then
    tail -c "+$((from + 1))" "$file" | head -c "$((size - from))" | "${program}_lean" | sed "s/^/$program\t$id\t${tree[$key]}\t/"
    upto[$key]=$size
    alive[$key]=yes
  elif [[ ${alive[$key]} == yes ]] && ! "${program}_is_open" "$id" "$file"; then
    printf '%s\t%s\t\tEND\n' "$program" "$id" || exit 0
    alive[$key]=no
  fi
}

for (( round = 1; ; round++ )); do
  for program in "${programs[@]}"; do
    while IFS=$'\t' read -r id file; do follow "$program" "$id" "$file"; done < <("${program}_files" 2>/dev/null)
  done
  (( round == rounds )) && break
  kill -0 "$PPID" 2>/dev/null || break
  sleep "$every" >/dev/null 2>&1 &
  wait $!
done
