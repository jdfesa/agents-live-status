# Checks codex-linux.sh with made-up records. Usage: bash hooks/codex-linux.test.sh
here=$(dirname "$(realpath "$0")")
dir=$(mktemp -d) || exit 1
trap 'rm -rf "$dir"' EXIT
cd "$dir" || exit 1
export CODEX_HOME=$dir/codex
mkdir -p codex/sessions/2026/01/01 other
git init -q game && git -C game -c user.name=x -c user.email=x@x commit -q --allow-empty -m x && git -C game worktree add -q -b other '../fix & me'

at='{"timestamp":"2026-01-01T00:00:00.000Z","ordinal":0,"type":'
id() { printf '00000000-0000-0000-0000-00000000000%s' "$1"; }
record() { echo "codex/sessions/2026/01/01/rollout-2026-01-01T00-00-00-$(id "$1").jsonl"; }
started() { echo "$at\"event_msg\",\"payload\":{\"type\":\"task_started\",\"turn_id\":\"t\"}}"; }
begin() { { echo "$at\"session_meta\",\"payload\":{\"id\":\"x\",\"cwd\":\"$2\"}}"; started; } >"$(record "$1")"; }
begin 1 "$dir/game/src"
mkdir "$dir/fix & me/src"
begin 2 "$dir/fix & me/src"
begin 3 "$dir/other"
begin 4 "$dir/game"
begin 5 "$dir/game"
{
  echo "$at\"response_item\",\"payload\":{\"type\":\"message\",\"text\":\"\\\"type\\\":\\\"event_msg\\\"\"}}"
  echo "$at\"event_msg\",\"payload\":{\"type\":\"item_completed\",\"item\":{\"type\":\"CommandExecution\",\"aggregated_output\":\"a \\\"b\\\" \\\\\",\"exit_code\":0}}}"
  printf '%s' "$at\"event_msg\",\"payload\":{\"type\":\"task_comp"
} >>"$(record 1)"
# Codex has 1, 2, 3 and 5 open; 4 was over before. 1 and 2 are gone after three seconds.
sleep 3 7>>"$(record 1)" 8>>"$(record 2)" &
sleep 30 7>>"$(record 3)" 8>>"$(record 5)" &
holder=$!
(sleep 1; echo 'lete"}}' >>"$(record 1)"; started >>"$(record 4)") &
out=$(bash "$here/codex-linux.sh" game 4)
kill $holder

fails=0
check() { if [[ $2 == "$3" ]]; then echo "(pass) $1"; else echo "(fail) $1: got '$2', not '$3'"; fails=1; fi; }
of() { grep -c "^$1	$(id "$2")" <<<"$out"; }
check 'a session in the folder is told, a line only once it is whole' "$(of CODEX 1)" 3
check 'so is one in another worktree of the repository' "$(of CODEX 2)" 1
check 'the worktree is named where it is not the own one' "$(grep '^CODEX' <<<"$out" | cut -f3 | sort -u | paste -sd,)" ',fix & me'
check 'one of another project is not' "$(of CODEX 3)" 0
check 'of one that was over before, only what is new' "$(of CODEX 4)" 1
check 'the end is told of those that are gone, and of no other' "$(of ENDE 1)$(of ENDE 2)$(of ENDE 5)" 110
check 'what a command printed is left out' "$(grep -c '"aggregated_output":"","exit_code":0' <<<"$out")" 1
check 'each record is JSON' "$(grep '^CODEX' <<<"$out" | cut -f4 | python3 -c 'import json,sys; print(sum(1 for l in sys.stdin if json.loads(l)))')" 6
exit $fails
