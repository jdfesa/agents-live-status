# Antigravity's command line, for follow-linux.sh: a folder for each conversation, below ~/.gemini/antigravity-cli/brain.
antigravity_home=${ANTIGRAVITY_CLI_HOME:-$HOME/.gemini/antigravity-cli}
[[ -d $antigravity_home ]] || return 1

antigravity_files() {
  find "$antigravity_home/brain" -mindepth 4 -maxdepth 4 -path '*/.system_generated/logs/transcript.jsonl' -mmin -180 | sed -E 's#^(.*/brain/([^/]*)/.*)$#\2\t\1#'
}

antigravity_file() { printf '%s' "$antigravity_home/brain/$1/.system_generated/logs/transcript.jsonl"; }

# Who started a conversation, where that was another one: it sent the first message.
antigravity_parent() {
  head -n 1 "$(antigravity_file "$1")" 2>/dev/null | grep -E '^.{0,90}"type":"SYSTEM_MESSAGE"' | grep -oE 'sender=[0-9a-f-]{36}' | head -n 1 | cut -d= -f2
}

# A process has the lock of each conversation that a person began. One it started itself goes with that one.
antigravity_holder() {
  local id=$1 up
  for _ in 1 2 3 4 5; do
    up=$(antigravity_parent "$id")
    [[ -n $up ]] || break
    id=$up
  done
   find /proc/[0-9]*/fd -lname "*/presence/$id.lock" -print -quit 2>/dev/null | cut -d/ -f3
}

# The history names the folder of what was typed, the other file that of the newest conversation in each folder. For one
# that neither names, such as one of several started at once, it is where the process runs. One that another started has
# its folder, which may be a worktree of its own, in what that one was told as it began.
antigravity_folder() {
  local cwd up
  up=$(antigravity_parent "$1")
  if [[ -n $up ]]; then
    cwd=$(sed -nE "s/^.*$1[^[]*workspaceUris[^[]*\[[^/]*file:\/\/([^\"\\\\]*).*\$/\\1/p" "$(antigravity_file "$up")" 2>/dev/null | head -n 1)
    if [[ -n $cwd ]]; then printf '%b' "${cwd//%/\\x}"; else antigravity_folder "$up"; fi
    return
  fi
  cwd=$(grep -sF "\"$1\"" "$antigravity_home/history.jsonl" | sed -nE 's/^.*"workspace":"([^"\\]*)".*$/\1/p' | tail -n 1)
  [[ -n $cwd ]] || cwd=$(sed -nE "s/^ *\"([^\"\\\\]*)\": *\"$1\".*\$/\1/p" "$antigravity_home/cache/last_conversations.json" 2>/dev/null)
  [[ -n $cwd ]] || cwd=$(readlink "/proc/$(antigravity_holder "$1")/cwd" 2>/dev/null)
  printf '%s' "$cwd"
}

antigravity_is_open() { [[ -n $(antigravity_holder "$1") ]]; }

# What a tool gave back, what the model thought and what was written into a file is long, and nobody sees it here.
antigravity_lean() {
  grep -E '^.{0,90}"type":"(USER_INPUT|PLANNER_RESPONSE|GENERIC|ERROR_MESSAGE)"|^\{"step_index":0,.{0,70}"type":"SYSTEM_MESSAGE"' |
    sed -E '/^.{0,90}"type":"GENERIC"/s/"content":"([^"\\]|\\.)*"/"content":""/; s/"(thinking|CodeContent|ReplacementContent|TargetContent|ReplacementChunks)":"([^"\\]|\\.)*"/"\1":""/g'
}
