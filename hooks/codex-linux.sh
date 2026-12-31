# Follows what Codex does in this project, from the records it keeps of its sessions, and hands on what the panel shows:
#   CODEX <tab> session <tab> its worktree, where that is not the project's own <tab> one record as JSON
#   ENDE <tab> session          once the program behind it is gone, whether it said so or not
# A session belongs to the project where its folder is within it, or is another worktree of the same repository.
# Only reads. Runs until the panel ends it, or until the program that started it is gone.
# Usage: bash codex-linux.sh <folder> [rounds]
export LC_ALL=C

root=$(realpath -- "$1") || exit 1
rounds=${2:-0}
home=${CODEX_HOME:-$HOME/.codex}
every=2
[[ -d $home/sessions ]] || exit 0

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

# Codex keeps the record of a session open for as long as it has the session.
is_alive() { [[ -n $(find /proc/[0-9]*/fd -lname "*$1.jsonl" -print -quit 2>/dev/null) ]]; }

# What a record is stands at its beginning. What a command printed and what a file held is long, and nobody sees it here.
wanted='^.{0,90}"type":"(turn_context"|event_msg","payload":\{"type":"(task_started|task_complete|turn_aborted|item_completed)")'
lean='s/"(aggregated_output|unified_diff|content|stdout|stderr)":"([^"\\]|\\.)*"/"\1":""/g'

declare -A upto here alive tree
for (( round = 1; ; round++ )); do
  while IFS= read -r file; do
    id=${file%.jsonl}
    id=${id: -36}
    [[ $id =~ ^[0-9a-f-]{36}$ && ${here[$id]} != no ]] || continue
    if [[ -z ${here[$id]} ]]; then
      cwd=$(head -n 1 "$file" | sed -nE 's/^.{0,90}"type":"session_meta".*"cwd":"([^"\\]*)".*$/\1/p')
      # Not written out yet: the next round takes it.
      [[ -n $cwd ]] || continue
      if is_here "$cwd"; then here[$id]=yes; else here[$id]=no; continue; fi
      at=$(top_of "$cwd")
      # Goes into a line, and there into a replacement of sed's.
      [[ $at == "$top" ]] || tree[$id]=$(basename -- "$at" | tr -d '\t\n' | sed 's/[\\/&]/\\&/g')
      # Over before the panel began to look: only what comes from now on counts.
      if (( round == 1 )) && ! is_alive "$id"; then upto[$id]=$(stat -c %s "$file"); continue; fi
    fi
    from=${upto[$id]:-0}
    size=$(stat -c %s "$file") || continue
    # Whole lines only.
    if (( size > from )) && [[ $(tail -c "+$size" "$file" | head -c 1 | wc -l) == 1 ]]; then
      tail -c "+$((from + 1))" "$file" | head -c "$((size - from))" | grep -E "$wanted" | sed -E "$lean; s/^/CODEX\t$id\t${tree[$id]}\t/"
      upto[$id]=$size
      alive[$id]=yes
    elif [[ ${alive[$id]} == yes ]] && ! is_alive "$id"; then
      printf 'ENDE\t%s\n' "$id" || exit 0
      alive[$id]=no
    fi
  done < <(find "$home/sessions" -name 'rollout-*.jsonl' -mmin -180 2>/dev/null)
  (( round == rounds )) && break
  kill -0 "$PPID" 2>/dev/null || break
  sleep "$every" >/dev/null 2>&1 &
  wait $!
done
