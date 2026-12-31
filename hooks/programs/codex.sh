# Codex, for follow-linux.sh: one file for each session, below ~/.codex/sessions.
codex_home=${CODEX_HOME:-$HOME/.codex}
[[ -d $codex_home ]] || return 1

codex_files() { find "$codex_home/sessions" -name 'rollout-*.jsonl' -mmin -180 | sed -E 's/^(.*(.{36})\.jsonl)$/\2\t\1/'; }

codex_folder() { head -n 1 "$2" | sed -nE 's/^.{0,90}"type":"session_meta".*"cwd":"([^"\\]*)".*$/\1/p'; }

# Codex keeps the record of a session open for as long as it has the session.
codex_is_open() { [[ -n $(find /proc/[0-9]*/fd -lname "*$1.jsonl" -print -quit 2>/dev/null) ]]; }

# What a record is stands at its beginning. What a command printed and what a file held is long, and nobody sees it here.
codex_lean() {
  grep -E '^.{0,90}"type":"(turn_context"|event_msg","payload":\{"type":"(task_started|task_complete|turn_aborted|item_completed)")' |
    sed -E 's/"(aggregated_output|unified_diff|content|stdout|stderr)":"([^"\\]|\\.)*"/"\1":""/g'
}
