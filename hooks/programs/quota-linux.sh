# Asks the other programs how much of their plans is used, one line for each answer:
#   codex <tab> the answer of its app server to account/rateLimits/read, as JSON
#   antigravity <tab> models <tab> limit <tab> what is left, in percent <tab> when it starts anew
# Each program asks its own company with the account it is signed in with. No model is called, so nothing of a plan is used.
# A program that is missing or signed out says nothing.
# Usage: bash quota-linux.sh
export LC_ALL=C
# Not in the project: nothing that runs here is an agent at work in it.
cd / || exit 1

codex_quota() {
  command -v codex >/dev/null || return
  local line
  coproc APP { exec timeout 20 codex app-server 2>/dev/null; }
  # It hangs up once its input ends, so that stays open until the answer is there.
  printf '%s\n' '{"id":1,"method":"initialize","params":{"clientInfo":{"name":"live-status","version":"1"}}}' '{"method":"initialized"}' '{"id":2,"method":"account/rateLimits/read"}' >&"${APP[1]}"
  while read -r -t 20 line <&"${APP[0]}"; do
    [[ $line == '{"id":2,'* ]] && { printf 'codex\t%s\n' "$line"; break; }
  done
  kill "$APP_PID" 2>/dev/null
}

antigravity_quota() {
  command -v agy >/dev/null || return
  timeout 20 agy usage </dev/null 2>/dev/null | sed -nE 's/^([^\t]+\t[^\t]+\t[0-9.]+)%(\t.*)$/antigravity\t\1\2/p'
}

codex_quota 2>/dev/null &
antigravity_quota &
wait
