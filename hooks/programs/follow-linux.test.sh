# Checks follow-linux.sh with made-up records. Usage: bash hooks/programs/follow-linux.test.sh
here=$(dirname "$(realpath "$0")")
dir=$(mktemp -d) || exit 1
trap 'rm -rf "$dir"' EXIT
cd "$dir" || exit 1
export CODEX_HOME=$dir/codex ANTIGRAVITY_CLI_HOME=$dir/agy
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
# Antigravity: 6 is named by the history, 7 by the list of the newest in each folder, 8 by where its process runs alone.
mkdir -p agy/cache agy/presence
transcript() { echo "agy/brain/$(id "$1")/.system_generated/logs/transcript.jsonl"; }
step() { echo "{\"step_index\":$1,\"source\":\"MODEL\",\"type\":\"$2\",\"status\":\"DONE\",\"created_at\":\"2026-01-01T00:00:00Z\"$3}"; }
for n in 6 7 8 9; do
  mkdir -p "$(dirname "$(transcript $n)")"
  { step 0 USER_INPUT ',"content":"<USER_REQUEST>\nGo\n</USER_REQUEST>"'; step 1 SYSTEM_MESSAGE; } >"$(transcript $n)"
done
step 2 PLANNER_RESPONSE ',"tool_calls":[{"name":"write_to_file","args":{"TargetFile":"\"a.ts\"","CodeContent":"\"a \\\"b\\\" \\\\\""}}]' >>"$(transcript 6)"
step 3 GENERIC ',"exit_code":0,"content":"long \"text\""' >>"$(transcript 6)"
echo "{\"display\":\"Go\",\"workspace\":\"$dir/game\",\"conversationId\":\"$(id 6)\"}" >agy/history.jsonl
printf '{\n  "%s": "%s",\n  "%s": "%s"\n}\n' "$dir/fix & me" "$(id 7)" "$dir/other" "$(id 9)" >agy/cache/last_conversations.json
# a was started by 6 in a worktree of its own, b by a, which says nothing of a folder.
helper() { mkdir -p "$(dirname "$(transcript $1)")"; step 0 SYSTEM_MESSAGE ",\"content\":\"<SYSTEM_MESSAGE>\\n[Message] timestamp=1 sender=$(id $2) priority=HIGH content=Go sender=x\"" >"$(transcript $1)"; }
helper a 6; helper b a
step 4 GENERIC ",\"content\":\"Created: {\\n \\\"conversationId\\\": \\\"$(id a)\\\",\\n \\\"workspaceUris\\\": [\\n \\\"file://$dir/fix%20&%20me\\\"\\n ]\\n}\"" >>"$(transcript 6)"
sleep 3 6>"agy/presence/$(id 6).lock" 7>"agy/presence/$(id 7).lock" &
(cd game && exec sleep 30 6>"../agy/presence/$(id 8).lock" 7>"../agy/presence/$(id 9).lock") &
agy=$!
# Codex has 1, 2, 3 and 5 open; 4 was over before. 1 and 2 are gone after three seconds.
sleep 3 7>>"$(record 1)" 8>>"$(record 2)" &
sleep 30 7>>"$(record 3)" 8>>"$(record 5)" &
holder=$!
(sleep 1; echo 'lete"}}' >>"$(record 1)"; started >>"$(record 4)") &
out=$(bash "$here/follow-linux.sh" game 4)
kill $holder $agy

fails=0
check() { if [[ $2 == "$3" ]]; then echo "(pass) $1"; else echo "(fail) $1: got '$2', not '$3'"; fails=1; fi; }
of() { grep -P "^$1\t$(id "$2")" <<<"$out" | grep -vcP '\tEND$'; }
ended() { grep -cP "^\w+\t$(id "$1")\t\tEND$" <<<"$out"; }
check 'a session in the folder is told, a line only once it is whole' "$(of codex 1)" 3
check 'so is one in another worktree of the repository' "$(of codex 2)" 1
check 'the worktree is named where it is not the own one' "$(grep '^codex' <<<"$out" | cut -f3 | sort -u | paste -sd,)" ',fix & me'
check 'one of another project is not' "$(of codex 3)" 0
check 'of one that was over before, only what is new' "$(of codex 4)" 1
check 'the end is told of those that are gone, and of no other' "$(ended 1)$(ended 2)$(ended 5)" 110
check 'what a command printed is left out' "$(grep -c '"aggregated_output":"","exit_code":0' <<<"$out")" 1
check 'a conversation of Antigravity is told, without what is long' "$(of antigravity 6)$(grep -c '"CodeContent":""' <<<"$out")$(grep -c 'long' <<<"$out")" 410
check 'the worktree of one is named as well' "$(grep "$(id 7)" <<<"$out" | cut -f3 | head -n 1)" 'fix & me'
check 'one that no file names is where its process runs' "$(of antigravity 8)" 1
check 'one of another project is not, here either' "$(of antigravity 9)" 0
check 'one that another started is told, in its own worktree or in that of the other' "$(of antigravity a)$(of antigravity b) $(grep -E "$(id a)|$(id b)" <<<"$out" | cut -f3 | sort -u | paste -sd,)" '11 ,fix & me'
check 'the end of these is told too' "$(ended 6)$(ended 7)$(ended 8)$(ended a)$(ended b)" 11011
check 'each record is JSON' "$(grep -vP '\tEND$' <<<"$out" | cut -f4 | python3 -c 'import json,sys; print(sum(1 for l in sys.stdin if json.loads(l)))')" 14
exit $fails
