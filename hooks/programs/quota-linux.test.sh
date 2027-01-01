# Checks quota-linux.sh with programs made up for it. Usage: bash hooks/programs/quota-linux.test.sh
here=$(dirname "$(realpath "$0")")
dir=$(mktemp -d) || exit 1
trap 'rm -rf "$dir"' EXIT
fails=0
check() { if [[ $2 == "$3" ]]; then echo "ok    $1"; else echo "FAIL  $1"; printf '  expected: %q\n  got:      %q\n' "$3" "$2"; fails=1; fi; }
make() { mkdir -p "$dir/$1"; cat >"$dir/$1/$2"; chmod +x "$dir/$1/$2"; }
ask() { PATH="$dir/$1:/usr/bin:/bin" bash "$here/quota-linux.sh" | sort; }

make in codex <<'X'
#!/bin/bash
while read -r line; do
  [[ $line == *'"id":1'* ]] && echo '{"id":1,"result":{}}'
  [[ $line == *rateLimits/read* ]] && { echo '{"method":"note"}'; echo '{"id":2,"result":{"rateLimits":{}}}'; }
done
X
make in agy <<'X'
#!/bin/bash
[[ $1 == usage ]] && printf 'Gemini Models\tWeekly Limit Remaining\t94%%\t2027-01-08T00:01:24Z\nA word of its own\n'
X
check 'both answer' "$(ask in)" $'antigravity\tGemini Models\tWeekly Limit Remaining\t94\t2027-01-08T00:01:24Z\ncodex\t{"id":2,"result":{"rateLimits":{}}}'

make out codex <<'X'
#!/bin/bash
echo 'Not signed in' >&2; exit 1
X
make out agy <<'X'
#!/bin/bash
echo 'Please sign in'; exit 1
X
check 'signed out, they say nothing' "$(ask out)" ''
check 'neither is there' "$(ask none)" ''
exit $fails
